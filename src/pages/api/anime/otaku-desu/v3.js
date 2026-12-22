import axios from "axios";
import * as cheerio from "cheerio";

const BASE = "https://otakudesuku.com";
const MIRROR = "https://otakudesuku.net";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36";

const GENRES = [
  "Action", "Adventure", "Comedy", "Demons", "Drama", "Ecchi", "Fantasy", "Game",
  "Harem", "Historical", "Horror", "Isekai", "Josei", "Magic", "Martial Arts",
  "Mecha", "Military", "Music", "Mystery", "Psychological", "Romance", "Samurai",
  "School", "Sci-Fi", "Seinen", "Shoujo", "Shounen", "Slice of Life", "Space",
  "Sports", "Super Power", "Supernatural", "Thriller", "Vampire",
];

const DAYS = [
  ["monday", "Senin"],
  ["tuesday", "Selasa"],
  ["wednesday", "Rabu"],
  ["thursday", "Kamis"],
  ["friday", "Jumat"],
  ["saturday", "Sabtu"],
  ["sunday", "Minggu"],
];

const SEASONS = {
  winter: [1, 2, 3],
  spring: [4, 5, 6],
  summer: [7, 8, 9],
  fall: [10, 11, 12],
};

let cachedCatalogue = null;

class Otakudesu {
  constructor() {
    this.base = BASE;
    this.mirror = MIRROR;
    this.ua = UA;
    this.client = axios.create({
      baseURL: this.base,
      timeout: 25_000,
      headers: {
        "user-agent": this.ua,
        accept: "application/json,text/html",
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

  async _request(path) {
    const res = await this.client.get(path);
    const text = typeof res.data === "string" ? res.data : String(res.data ?? "");
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`HTTP ${res.status} for ${path}; egress mungkin terblokir, gunakan egress lain.`);
    }
    return text;
  }

  async _requestJson(path) {
    const text = await this._request(path);
    return JSON.parse(text);
  }

  _clean(a) {
    return {
      id: a.id,
      dbId: a.db_id ?? null,
      slug: a.slug,
      title: a.title,
      titleJp: a.title_jp || null,
      type: a.type,
      status: a.status,
      statusName: a.status === "current" ? "Ongoing" : a.status === "finished" ? "Complete" : a.status,
      episodes: a.episodes ?? null,
      readyEpisodes: a.ready_episodes ?? null,
      playableEpisodes: a.playable_episodes ?? null,
      latestEpisode: a.latest_episode_number ?? null,
      score: a.score ?? null,
      members: a.members ?? null,
      favorites: a.favs ?? null,
      year: a.year ?? null,
      start: a.start || null,
      durationMinutes: a.duration ?? null,
      age: a.age || null,
      synopsis: a.synopsis || null,
      poster: a.poster || null,
      cover: a.cover || null,
      day: a.day || null,
      dayName: (DAYS.find(([k]) => k === a.day) || [])[1] || null,
      airTime: a.air_time || null,
      trailer: a.trailer ? `https://www.youtube.com/watch?v=${a.trailer}` : null,
      nsfw: !!a.nsfw,
      genres: a.genres || null,
      url: `${this.base}/anime/${a.slug}/`,
    };
  }

  async _catalogueRaw(refresh = false) {
    if (!cachedCatalogue || refresh) {
      cachedCatalogue = await this._requestJson("/api/catalogue.php");
    }
    return cachedCatalogue;
  }

  async _allRaw(refresh = false) {
    const d = await this._catalogueRaw(refresh);
    const seen = new Set();
    return [...(d.ongoing || []), ...(d.top || []), ...(d.movies || []), ...(d.upcoming || [])].filter((a) => {
      if (seen.has(String(a.id))) return false;
      seen.add(String(a.id));
      return true;
    });
  }

  appInfo() {
    return {
      status: true,
      result: this._snake({
        name: "Otakudesu",
        base: this.base,
        mirror: this.mirror,
        accountsCreated: 0,
      }),
    };
  }

  async catalogue({ refresh = false } = {}) {
    console.log("[Otakudesu] Menjalankan 'catalogue'...");
    try {
      const ref = refresh === true || refresh === "true";
      const d = await this._catalogueRaw(ref);
      const all = await this._allRaw(false);
      return {
        status: true,
        result: this._snake({
          source: d.source,
          fetchedAt: d.fetched_at,
          total: all.length,
          ongoing: (d.ongoing || []).map((a) => this._clean(a)),
          top: (d.top || []).map((a) => this._clean(a)),
          movies: (d.movies || []).map((a) => this._clean(a)),
          upcoming: (d.upcoming || []).map((a) => this._clean(a)),
        }),
      };
    } catch (e) {
      console.error("[Otakudesu][ERR] catalogue:", e.message);
      return { status: false, result: e.message };
    }
  }

  async home() {
    console.log("[Otakudesu] Menjalankan 'home'...");
    try {
      const d = await this._catalogueRaw();
      const schedRes = await this.schedule();
      return {
        status: true,
        result: this._snake({
          ongoing: (d.ongoing || []).map((a) => this._clean(a)),
          complete: (d.top || []).filter((a) => a.status === "finished").map((a) => this._clean(a)),
          movies: (d.movies || []).map((a) => this._clean(a)),
          schedule: schedRes.status ? schedRes.result : {},
          genres: GENRES,
        }),
      };
    } catch (e) {
      console.error("[Otakudesu][ERR] home:", e.message);
      return { status: false, result: e.message };
    }
  }

  async ongoing() {
    console.log("[Otakudesu] Menjalankan 'ongoing'...");
    try {
      const d = await this._catalogueRaw();
      return { status: true, result: this._snake((d.ongoing || []).map((a) => this._clean(a))) };
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  async complete() {
    console.log("[Otakudesu] Menjalankan 'complete'...");
    try {
      const all = await this._allRaw();
      return {
        status: true,
        result: this._snake(all.filter((a) => a.status === "finished").map((a) => this._clean(a))),
      };
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  async movies() {
    console.log("[Otakudesu] Menjalankan 'movies'...");
    try {
      const d = await this._catalogueRaw();
      return { status: true, result: this._snake((d.movies || []).map((a) => this._clean(a))) };
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  async upcoming() {
    console.log("[Otakudesu] Menjalankan 'upcoming'...");
    try {
      const d = await this._catalogueRaw();
      return { status: true, result: this._snake((d.upcoming || []).map((a) => this._clean(a))) };
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  async top() {
    console.log("[Otakudesu] Menjalankan 'top'...");
    try {
      const d = await this._catalogueRaw();
      return { status: true, result: this._snake((d.top || []).map((a) => this._clean(a))) };
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  async listAll() {
    console.log("[Otakudesu] Menjalankan 'list_all'...");
    try {
      const all = await this._allRaw();
      return { status: true, result: this._snake(all.map((a) => this._clean(a))) };
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  async search({ q = "", query = "", keyword = "", limit = 36 } = {}) {
    console.log("[Otakudesu] Menjalankan 'search'...");
    try {
      const kw = String(q || query || keyword || "").trim().toLowerCase();
      if (!kw) throw new Error("Parameter 'q' (atau 'query') wajib diisi.");
      const all = await this._allRaw();
      const lim = Number(limit) || 36;
      const matched = all
        .filter((a) => `${a.title} ${a.title_jp || ""}`.toLowerCase().includes(kw))
        .slice(0, lim)
        .map((a) => this._clean(a));
      return { status: true, result: this._snake(matched) };
    } catch (e) {
      console.error("[Otakudesu][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async schedule({ day = "" } = {}) {
    console.log("[Otakudesu] Menjalankan 'schedule'...");
    try {
      const d = await this._catalogueRaw();
      const rawDay = String(day || "").trim().toLowerCase();
      if (rawDay) {
        const found = DAYS.find(([en, id]) => en === rawDay || id.toLowerCase() === rawDay);
        const key = found ? found[0] : rawDay;
        return {
          status: true,
          result: this._snake({
            day: key,
            dayName: found ? found[1] : null,
            items: ((d.schedule || {})[key] || []).map((a) => this._clean(a)),
          }),
        };
      }
      const week = Object.fromEntries(
        DAYS.map(([k, name]) => [k, { dayName: name, items: ((d.schedule || {})[k] || []).map((a) => this._clean(a)) }])
      );
      return { status: true, result: this._snake(week) };
    } catch (e) {
      console.error("[Otakudesu][ERR] schedule:", e.message);
      return { status: false, result: e.message };
    }
  }

  genres() {
    return {
      status: true,
      result: GENRES.map((name) => ({ name, slug: name.toLowerCase().replace(/\s+/g, "-") })),
    };
  }

  async genre({ name = "", genre = "", q = "" } = {}) {
    console.log("[Otakudesu] Menjalankan 'genre'...");
    try {
      const target = String(name || genre || q || "").trim();
      if (!target) throw new Error("Parameter 'name' (atau 'genre') wajib diisi.");
      const slug = target.toLowerCase().replace(/\s+/g, "-");

      const res = await axios.get(
        `https://kitsu.io/api/edge/anime?filter%5Bcategories%5D=${encodeURIComponent(slug)}&page%5Blimit%5D=20&sort=-userCount`,
        {
          headers: { "user-agent": this.ua, accept: "application/vnd.api+json" },
          timeout: 20_000,
          validateStatus: () => true,
        }
      );
      if (res.status >= 400) throw new Error(`Kitsu genre HTTP ${res.status}`);

      const json = res.data;
      return {
        status: true,
        result: this._snake({
          genre: target,
          source: "kitsu.io third-party, same as site genre page",
          items: (json.data || []).map((row) => ({
            id: String(row.id),
            slug: row.attributes?.slug || String(row.id),
            title: row.attributes?.canonicalTitle || null,
            type: (row.attributes?.subtype || "TV").toUpperCase(),
            score: row.attributes?.averageRating ? Math.round(Number(row.attributes.averageRating)) / 10 : null,
            poster: row.attributes?.posterImage?.large || null,
          })),
        }),
      };
    } catch (e) {
      console.error("[Otakudesu][ERR] genre:", e.message);
      return { status: false, result: e.message };
    }
  }

  async season({ year = "", name = "", season = "" } = {}) {
    console.log("[Otakudesu] Menjalankan 'season'...");
    try {
      const targetYear = Number(year);
      const seasonName = String(season || name || "").trim().toLowerCase();
      const months = SEASONS[seasonName];
      if (!targetYear || !months) {
        throw new Error("Parameter 'year' dan 'season' (winter, spring, summer, fall) wajib diisi.");
      }
      const all = await this._allRaw();
      const items = all
        .filter((a) => a.start && Number(a.start.slice(0, 4)) === targetYear && months.includes(Number(a.start.slice(5, 7))))
        .map((a) => this._clean(a));
      return { status: true, result: this._snake(items) };
    } catch (e) {
      console.error("[Otakudesu][ERR] season:", e.message);
      return { status: false, result: e.message };
    }
  }

  async detail({ id = "", slug = "", ref = "", q = "", url = "" } = {}) {
    console.log("[Otakudesu] Menjalankan 'detail'...");
    try {
      let target = String(id || slug || ref || q || "").trim();
      if (!target && url) {
        const m = String(url).match(/\/anime\/([^/]+)/);
        target = m ? m[1] : String(url).trim();
      }
      if (!target) throw new Error("Parameter 'id' atau 'slug' wajib diisi.");

      if (!/^(local-)?\d+$/.test(target)) {
        const hit = (await this._allRaw()).find((a) => a.slug === target);
        if (!hit) throw new Error(`Anime slug tidak ditemukan di katalog: ${target}`);
        target = String(hit.id);
      }

      const a = await this._requestJson(`/api/anime.php?id=${encodeURIComponent(target)}`);
      if (a.error) throw new Error(a.error);

      return {
        status: true,
        result: this._snake({
          ...this._clean(a),
          episodesList: (a.episode_rows || []).map((e) => ({
            id: e.id,
            animeId: e.anime_id,
            episodeNumber: e.episode_number,
            title: e.title,
            status: e.status,
            sourceCount: e.source_count,
            watchUrl: `${this.base}${e.watch_url}`,
          })),
        }),
      };
    } catch (e) {
      console.error("[Otakudesu][ERR] detail:", e.message);
      return { status: false, result: e.message };
    }
  }

  async episodes(params = {}) {
    console.log("[Otakudesu] Menjalankan 'episodes'...");
    const res = await this.detail(params);
    if (!res.status) return res;
    return { status: true, result: res.result.episodes_list || [] };
  }

  async episode({ url = "", watch_url = "", path = "" } = {}) {
    console.log("[Otakudesu] Menjalankan 'episode'...");
    try {
      const target = String(watch_url || url || path || "").trim();
      if (!target) throw new Error("Parameter 'url' (watch_url) wajib diisi.");
      const reqPath = target.startsWith("http") ? new URL(target).pathname + new URL(target).search : target;
      const html = await this._request(reqPath);
      const $ = cheerio.load(html);

      const title = $("title").first().text().trim() || null;
      const servers = [];
      $("[data-source-index]").each((_, el) => {
        const idx = Number($(el).attr("data-source-index"));
        const name = $(el).text().trim();
        if (!Number.isNaN(idx)) servers.push({ index: idx, name });
      });

      let sources = [];
      const watchDataRaw = $("#watchData").html();
      if (watchDataRaw) {
        try {
          sources = JSON.parse(watchDataRaw).sources || [];
        } catch {}
      }
      const embeds = sources.map((x) => x.url).filter(Boolean);
      const iframes = [];
      $("iframe[src]").each((_, el) => {
        const src = $(el).attr("src");
        if (src) iframes.push(src);
      });

      return {
        status: true,
        result: this._snake({
          url: `${this.base}${reqPath}`,
          title,
          servers,
          sources,
          embeds,
          iframes,
          truncatedBySiteError: html.includes("Fatal error"),
        }),
      };
    } catch (e) {
      console.error("[Otakudesu][ERR] episode:", e.message);
      return { status: false, result: e.message };
    }
  }

  async stream(params = {}) {
    console.log("[Otakudesu] Menjalankan 'stream'...");
    const epRes = await this.episode(params);
    if (!epRes.status) return epRes;
    const ep = epRes.result;
    const streamUrl = ep.embeds?.[0] || ep.iframes?.[0] || null;
    if (!streamUrl) {
      return { status: false, result: "Halaman tonton tidak mengekspos source URL." };
    }
    return {
      status: true,
      result: { ...ep, stream_url: streamUrl },
    };
  }

  async sitemap() {
    console.log("[Otakudesu] Menjalankan 'sitemap'...");
    try {
      const xml = await this._request("/sitemap.xml");
      const $ = cheerio.load(xml, { xmlMode: true });
      const locs = [];
      $("loc").each((_, el) => {
        const loc = $(el).text().trim();
        if (loc) locs.push(loc);
      });
      return { status: true, result: { total: locs.length, urls: locs } };
    } catch (e) {
      console.error("[Otakudesu][ERR] sitemap:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "otakudesu",
  aliases: ["otakudesuku", "otaku"],
  description: "Otakudesu Anime Catalog, Schedule, Detail & Stream API (sumber: otakudesuku.com)",
  category: "anime",
  example: "/api/anime/otaku-desu/v3?action=search&q=rakudai",
  required: ["action"],
  options: {
    action: [
      "home",
      "catalogue",
      "ongoing",
      "complete",
      "movies",
      "upcoming",
      "top",
      "list_all",
      "search",
      "schedule",
      "genres",
      "genre",
      "season",
      "detail",
      "episodes",
      "episode",
      "stream",
      "sitemap",
      "app_info",
    ],
  },
  methods: ["GET", "POST"],
  path: "/api/anime/otaku-desu/v3",
  async execute({ action, req, res, ...params }) {
    const valid = [
      "home",
      "catalogue",
      "ongoing",
      "complete",
      "movies",
      "upcoming",
      "top",
      "list_all",
      "search",
      "schedule",
      "genres",
      "genre",
      "season",
      "detail",
      "episodes",
      "episode",
      "stream",
      "sitemap",
      "app_info",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new Otakudesu();
    try {
      let response;
      switch (action) {
        case "home":
          response = await api.home();
          break;
        case "catalogue":
          response = await api.catalogue(params);
          break;
        case "ongoing":
          response = await api.ongoing();
          break;
        case "complete":
          response = await api.complete();
          break;
        case "movies":
          response = await api.movies();
          break;
        case "upcoming":
          response = await api.upcoming();
          break;
        case "top":
          response = await api.top();
          break;
        case "list_all":
          response = await api.listAll();
          break;
        case "search":
          response = await api.search(params);
          break;
        case "schedule":
          response = await api.schedule(params);
          break;
        case "genres":
          response = api.genres();
          break;
        case "genre":
          response = await api.genre(params);
          break;
        case "season":
          response = await api.season(params);
          break;
        case "detail":
          response = await api.detail(params);
          break;
        case "episodes":
          response = await api.episodes(params);
          break;
        case "episode":
          response = await api.episode(params);
          break;
        case "stream":
          response = await api.stream(params);
          break;
        case "sitemap":
          response = await api.sitemap();
          break;
        case "app_info":
          response = api.appInfo();
          break;
        default:
          return res.status(400).json({
            status: false,
            error: `Action tidak valid: ${action}`,
            valid_actions: valid,
          });
      }

      if (response.status && (params.raw === true || params.raw === "true") && action === "stream" && response.result?.stream_url) {
        const range = params.range || req?.headers?.range;
        const videoRes = await axios.get(response.result.stream_url, {
          headers: { "user-agent": api.ua, ...(range ? { Range: range } : {}) },
          responseType: "stream",
          timeout: 60_000,
          validateStatus: () => true,
        });
        res.setHeader("Content-Type", videoRes.headers["content-type"] || "video/mp4");
        if (videoRes.headers["content-length"]) res.setHeader("Content-Length", videoRes.headers["content-length"]);
        if (videoRes.headers["accept-ranges"]) res.setHeader("Accept-Ranges", videoRes.headers["accept-ranges"]);
        if (videoRes.headers["content-range"]) res.setHeader("Content-Range", videoRes.headers["content-range"]);
        return videoRes.data.pipe(res.status(videoRes.status || 200));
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