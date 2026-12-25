import axios from "axios";
import * as cheerio from "cheerio";

const BASE = "https://anime-play.com";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

class AnimePlay {
  constructor() {
    this.base = BASE;
    this.ua = UA;
    this.client = axios.create({
      baseURL: this.base,
      timeout: 25_000,
      headers: {
        "user-agent": this.ua,
        "accept-language": "id-ID,id;q=0.9,en;q=0.8",
      },
      responseType: "text",
      transformResponse: [(data) => data],
      validateStatus: () => true,
    });
  }

  _snake(obj) {
    if (obj === null || obj === undefined) return obj;
    if (Array.isArray(obj)) {
      return obj.map((item) => this._snake(item));
    }
    if (typeof obj === "object" && obj.constructor === Object) {
      const result = {};
      for (const key of Object.keys(obj)) {
        const snakeKey = key
          .replace(/([a-z])([A-Z])/g, "$1_$2")
          .replace(/@/g, "at_")
          .toLowerCase();
        result[snakeKey] = this._snake(obj[key]);
      }
      return result;
    }
    return obj;
  }

  _decode(text) {
    return String(text || "")
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&#x27;|&#39;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&nbsp;/g, " ")
      .trim();
  }

  _strip(html) {
    return this._decode(
      String(html || "")
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
    );
  }

  _absolute(url) {
    if (!url) return null;
    return url.startsWith("http") ? url : `${this.base}${url.startsWith("/") ? url : `/${url}`}`;
  }

  _extractSlug(input) {
    const raw = String(input || "").trim();
    if (!raw) return "";
    if (/^https?:\/\//i.test(raw)) {
      try {
        const pathname = new URL(raw).pathname.replace(/^\/+|\/+$/g, "");
        return pathname.split("/")[0] || "";
      } catch {}
    }
    return raw.replace(/^\/+|\/+$/g, "").split("/")[0];
  }

  async _get(path) {
    const res = await this.client.get(path);
    if (res.status === 404) throw new Error(`NOT_FOUND: AnimePlay page not found: ${path}`);
    if (res.status >= 400) throw new Error(`NOT_LIVE: AnimePlay HTTP ${res.status} for ${path}`);
    return String(res.data || "");
  }

  _parseCards(html) {
    const $ = cheerio.load(html);
    const cards = [];
    const seen = new Set();

    $("article.anime-card").each((_, el) => {
      const $el = $(el);
      const $title = $el.find("a.card-title").first();
      const href = ($title.attr("href") || "").replace(/^\//, "");
      if (!href || seen.has(href)) return;
      seen.add(href);

      const title = this._decode($title.attr("title") || $title.text());
      const posterSrc = $el.find("img").first().attr("src");
      const scoreText = $el.find(".card-score").first().text();
      const scoreMatch = scoreText.match(/([\d.]+)/);
      const episodeText = $el.find(".episode-label").first().text().trim();
      const metaParts = [];
      $el.find(".card-meta span").each((__, sp) => {
        metaParts.push(this._decode($(sp).text()));
      });

      cards.push({
        slug: href,
        title,
        score: scoreMatch ? Number(scoreMatch[1]) : null,
        episodeLabel: episodeText ? this._decode(episodeText) : null,
        type: metaParts[0] || null,
        year: metaParts[1] ? Number(metaParts[1]) || metaParts[1] : null,
        posterUrl: posterSrc ? this._absolute(this._decode(posterSrc)) : null,
        url: `${this.base}/${href}`,
      });
    });

    return cards;
  }

  _parseTotal(html) {
    const match = html.match(/dari <strong>([\d.]+)<\/strong> anime/);
    return match ? Number(match[1].replace(/\./g, "")) : null;
  }

  _detailField(text, label) {
    const match = text.match(
      new RegExp(`${label} ([^ ]+(?: [^ ]+)?) (?:Format|Status|Episode|Durasi|Tahun|Studio|Bahasa) `)
    );
    return match ? match[1].trim() : null;
  }

  _parseSources(html) {
    const unescaped = String(html || "")
      .replace(/\\\\"/g, '"')
      .replace(/\\"/g, '"');
    const sources = [];
    for (const match of unescaped.matchAll(
      /\{"id":"[a-f0-9]+","label":"([^"]+)","quality":"([^"]+)","mode":"([^"]+)","url":"([^"]+)"(?:,"worker":(true))?\}/g
    )) {
      sources.push({
        label: match[1],
        quality: match[2],
        mode: match[3],
        url: match[4].replace(/\\\//g, "/"),
        worker: match[5] === "true",
      });
    }
    return sources;
  }

  async home() {
    console.log("[AnimePlay] Menjalankan 'home'...");
    try {
      const html = await this._get("/");
      const sections = [];
      const parts = html.split(/<h2[^>]*>([\s\S]*?)<\/h2>/);
      for (let i = 1; i < parts.length; i += 2) {
        const title = this._strip(parts[i]);
        const items = this._parseCards(parts[i + 1] || "");
        if (title && items.length) sections.push({ title, items });
      }

      const hero = [...html.matchAll(/href="\/([a-z0-9-]+)\/episode-1"/g)]
        .map((m) => m[1])
        .filter((slug, idx, list) => list.indexOf(slug) === idx)
        .map((slug) => ({
          slug,
          url: `${this.base}/${slug}`,
          watchUrl: `${this.base}/${slug}/episode-1`,
        }));

      return { status: true, result: this._snake({ hero, sections }) };
    } catch (e) {
      console.error("[AnimePlay][ERR] home:", e.message);
      return { status: false, result: e.message };
    }
  }

  async catalog({ q = "", genre = "", status = "", type = "", year = "", season = "", sort = "", page = 1 } = {}) {
    console.log("[AnimePlay] Menjalankan 'catalog'...");
    try {
      const params = new URLSearchParams();
      if (q) params.set("q", String(q).trim());
      if (genre) params.set("genre", String(genre).trim());
      if (status) params.set("status", String(status).trim());
      if (type) params.set("type", String(type).trim());
      if (year) params.set("tahun", String(year).trim());
      if (season) params.set("musim", String(season).trim());
      if (sort) params.set("sort", String(sort).trim());
      const pg = Number(page) || 1;
      if (pg > 1) params.set("page", String(pg));

      const qs = params.toString();
      const html = await this._get(`/anime${qs ? `?${qs}` : ""}`);
      const items = this._parseCards(html);

      return {
        status: true,
        result: this._snake({
          page: pg,
          total: this._parseTotal(html),
          items,
          hasNext: items.length >= 24,
        }),
      };
    } catch (e) {
      console.error("[AnimePlay][ERR] catalog:", e.message);
      return { status: false, result: e.message };
    }
  }

  async search({ q = "", query = "", keyword = "", page = 1 } = {}) {
    console.log("[AnimePlay] Menjalankan 'search'...");
    const kw = String(q || query || keyword || "").trim();
    if (!kw) {
      return { status: false, result: "Parameter 'q' (atau 'query') wajib diisi." };
    }
    return this.catalog({ q: kw, page });
  }

  async genres() {
    console.log("[AnimePlay] Menjalankan 'genres'...");
    try {
      const html = await this._get("/anime");
      const $ = cheerio.load(html);
      const list = [];
      $('select[name="genre"] option').each((_, el) => {
        const val = $(el).attr("value");
        if (!val) return;
        list.push({
          slug: val,
          name: this._decode($(el).text()),
          url: `${this.base}/genre/${val}`,
        });
      });
      return { status: true, result: this._snake({ count: list.length, genres: list }) };
    } catch (e) {
      console.error("[AnimePlay][ERR] genres:", e.message);
      return { status: false, result: e.message };
    }
  }

  async byGenre({ slug = "", genre = "", id = "", page = 1 } = {}) {
    console.log("[AnimePlay] Menjalankan 'by_genre'...");
    try {
      const target = String(slug || genre || id || "").trim();
      if (!target) throw new Error("Parameter 'slug' (atau 'genre') wajib diisi.");
      const pg = Number(page) || 1;
      const qs = pg > 1 ? `?page=${pg}` : "";
      const html = await this._get(`/genre/${encodeURIComponent(target)}${qs}`);
      const items = this._parseCards(html);
      return {
        status: true,
        result: this._snake({
          genre: target,
          page: pg,
          items,
          hasNext: items.length >= 24,
        }),
      };
    } catch (e) {
      console.error("[AnimePlay][ERR] by_genre:", e.message);
      return { status: false, result: e.message };
    }
  }

  async best({ page = 1 } = {}) {
    console.log("[AnimePlay] Menjalankan 'best'...");
    try {
      const pg = Number(page) || 1;
      const qs = pg > 1 ? `?page=${pg}` : "";
      const html = await this._get(`/anime-terbaik${qs}`);
      const items = this._parseCards(html);
      return {
        status: true,
        result: this._snake({
          page: pg,
          items,
          hasNext: items.length >= 24,
        }),
      };
    } catch (e) {
      console.error("[AnimePlay][ERR] best:", e.message);
      return { status: false, result: e.message };
    }
  }

  async detail({ slug = "", url = "", id = "", q = "" } = {}) {
    console.log("[AnimePlay] Menjalankan 'detail'...");
    try {
      const targetSlug = this._extractSlug(slug || url || id || q);
      if (!targetSlug) throw new Error("Parameter 'slug' (atau 'url') wajib diisi.");

      const html = await this._get(`/${encodeURIComponent(targetSlug)}`);
      const $ = cheerio.load(html);
      const text = this._strip(html);
      const title = this._decode((html.match(/<title>Nonton (.+?) Sub Indo/) || [])[1] || $("h1").first().text());
      const score = text.match(/([\d.]+) \/ 10 Skor/);
      const poster = $('meta[property="og:image"]').attr("content") || null;
      const genreBlock = html.match(/<h1[^>]*>[\s\S]*?<\/h1>([\s\S]*?)Nonton episode/);

      const episodes = [];
      $('a[href*="/episode-"]').each((_, el) => {
        const $a = $(el);
        const href = $a.attr("href") || "";
        const m = href.match(/^\/([^/]+)\/episode-(\d+)$/);
        if (!m) return;
        const epTitle = this._decode($a.attr("aria-label") || $a.attr("title") || $a.text());
        episodes.push({
          number: Number(m[2]),
          title: epTitle,
          url: `${this.base}/${m[1]}/episode-${m[2]}`,
        });
      });

      const uniqueEps = [...new Map(episodes.map((e) => [e.number, e])).values()].sort((a, b) => a.number - b.number);
      const synopsisMatch = text.match(/Bagikan (.+?) (?:Series yang sama|Bookmark dan riwayat|Episode \d+ Dari awal)/);

      return {
        status: true,
        result: this._snake({
          slug: targetSlug,
          title: title || null,
          score: score ? Number(score[1]) : null,
          format: this._detailField(text, "Format"),
          status: this._detailField(text, "Status"),
          episodeCount: uniqueEps.length || null,
          duration: (text.match(/Durasi ([\d]+ menit)/) || [])[1] || null,
          year: Number((text.match(/Tahun (\d{4})/) || [])[1]) || null,
          studio: this._detailField(text, "Studio"),
          genres: genreBlock ? this._strip(genreBlock[1]).split(" ").filter(Boolean) : [],
          synopsis: synopsisMatch ? synopsisMatch[1].trim() : null,
          posterUrl: poster ? this._decode(poster) : null,
          episodes: uniqueEps,
          url: `${this.base}/${targetSlug}`,
        }),
      };
    } catch (e) {
      console.error("[AnimePlay][ERR] detail:", e.message);
      return { status: false, result: e.message };
    }
  }

  async episodes(params = {}) {
    console.log("[AnimePlay] Menjalankan 'episodes'...");
    const res = await this.detail(params);
    if (!res.status) return res;
    return {
      status: true,
      result: {
        slug: res.result.slug,
        title: res.result.title,
        episode_count: res.result.episode_count,
        episodes: res.result.episodes,
      },
    };
  }

  async stream({ slug = "", url = "", id = "", q = "", episode = 1, ep = "" } = {}) {
    console.log("[AnimePlay] Menjalankan 'stream'...");
    try {
      const rawInput = String(url || slug || id || q || "").trim();
      let targetSlug = this._extractSlug(rawInput);
      let number = Number(ep !== "" ? ep : episode) || 1;

      const epUrlMatch = rawInput.match(/\/([^/]+)\/episode-(\d+)/i);
      if (epUrlMatch) {
        targetSlug = epUrlMatch[1];
        number = Number(epUrlMatch[2]) || number;
      }

      if (!targetSlug) throw new Error("Parameter 'slug' (atau 'url') wajib diisi.");

      const html = await this._get(`/${encodeURIComponent(targetSlug)}/episode-${number}`);
      const title = this._decode((html.match(/<h2>([^<]*Episode \d+)<\/h2>/) || [])[1] || "");
      const sources = this._parseSources(html);
      if (!sources.length) {
        throw new Error(`Tidak ada sumber stream untuk ${targetSlug} episode ${number}`);
      }

      return {
        status: true,
        result: this._snake({
          slug: targetSlug,
          episode: number,
          title,
          servers: sources.filter((s) => s.mode === "video"),
          embeds: sources.filter((s) => s.mode === "embed"),
          downloads: sources.filter((s) => s.mode === "external"),
          url: `${this.base}/${targetSlug}/episode-${number}`,
        }),
      };
    } catch (e) {
      console.error("[AnimePlay][ERR] stream:", e.message);
      return { status: false, result: e.message };
    }
  }

  async random() {
    console.log("[AnimePlay] Menjalankan 'random'...");
    try {
      const res = await this.client.get("/api/random", { maxRedirects: 0 });
      const location = res.headers?.location;
      if (!location) {
        throw new Error(`Random endpoint mengembalikan HTTP ${res.status} tanpa redirect.`);
      }
      const slug = location.replace(/^\//, "").split(/[?#]/)[0];
      return {
        status: true,
        result: { slug, url: this._absolute(location) },
      };
    } catch (e) {
      console.error("[AnimePlay][ERR] random:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "anime-play",
  aliases: ["/api/anime/anime-play", "anime_play", "animeplay_id"],
  description: "AnimePlay Sub Indo Scraper & MP4 Stream API (sumber: anime-play.com)",
  example: "?action=search&q=frieren", // opsional: menimpa contoh otomatis
  required: ["action"],
  options: {
    action: ["home", "search", "catalog", "genres", "by_genre", "best", "detail", "episodes", "stream", "random"],
  },
  methods: ["GET", "POST"],
  async execute({ action, req, res, ...params }) {
    const valid = ["home", "search", "catalog", "genres", "by_genre", "best", "detail", "episodes", "stream", "random"];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new AnimePlay();
    try {
      let response;
      switch (action) {
        case "home":
          response = await api.home();
          break;
        case "search":
          response = await api.search(params);
          break;
        case "catalog":
          response = await api.catalog(params);
          break;
        case "genres":
          response = await api.genres();
          break;
        case "by_genre":
        case "genre":
          response = await api.byGenre(params);
          break;
        case "best":
          response = await api.best(params);
          break;
        case "detail":
          response = await api.detail(params);
          break;
        case "episodes":
          response = await api.episodes(params);
          break;
        case "stream":
          response = await api.stream(params);
          break;
        case "random":
          response = await api.random();
          break;
        default:
          return res.status(400).json({
            status: false,
            error: `Action tidak valid: ${action}`,
            valid_actions: valid,
          });
      }

      return res.status(200).json({
        action,
        ...response,
      });
    } catch (error) {
      console.error(`[FATAL ERROR] Gagal pada action '${action}':`, error);
      return res.status(500).json({
        status: false,
        message: "Terjadi kesalahan internal.",
        error: error.message || "Unknown Error",
      });
    }
  },
};
