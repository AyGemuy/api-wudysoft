import axios from "axios";
import * as cheerio from "cheerio";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

const CHANNELS = [
  { slug: "news", name: "News", url: "https://news.kompas.com/", site: "news" },
  { slug: "nasional", name: "Nasional", url: "https://nasional.kompas.com/", site: "nasional" },
  { slug: "megapolitan", name: "Megapolitan", url: "https://megapolitan.kompas.com/", site: "megapolitan" },
  { slug: "regional", name: "Regional", url: "https://regional.kompas.com/", site: "regional" },
  { slug: "global", name: "Global", url: "https://www.kompas.com/global", site: "global" },
  { slug: "money", name: "Money", url: "https://money.kompas.com/", site: "money" },
  { slug: "tekno", name: "Tekno", url: "https://tekno.kompas.com/", site: "tekno" },
  { slug: "sains", name: "Sains", url: "https://www.kompas.com/sains", site: "sains" },
  { slug: "bola", name: "Bola", url: "https://bola.kompas.com/", site: "bola" },
  { slug: "sports", name: "Sports", url: "https://www.kompas.com/sports", site: "bola" },
  { slug: "otomotif", name: "Otomotif", url: "https://otomotif.kompas.com/", site: "otomotif" },
  { slug: "lifestyle", name: "Lifestyle", url: "https://lifestyle.kompas.com/", site: "lifestyle" },
  { slug: "health", name: "Health", url: "https://health.kompas.com/", site: "health" },
  { slug: "food", name: "Food", url: "https://www.kompas.com/food", site: "food" },
  { slug: "travel", name: "Travel", url: "https://travel.kompas.com/", site: "travel" },
  { slug: "properti", name: "Properti", url: "https://properti.kompas.com/", site: "properti" },
  { slug: "edukasi", name: "Edukasi", url: "https://edukasi.kompas.com/", site: "edukasi" },
  { slug: "tren", name: "Tren", url: "https://www.kompas.com/tren", site: "tren" },
  { slug: "hype", name: "Hype", url: "https://www.kompas.com/hype", site: "hype" },
  { slug: "kolom", name: "Kolom", url: "https://kolom.kompas.com/", site: "news" },
  { slug: "lestari", name: "Lestari", url: "https://lestari.kompas.com/", site: "lestari" },
  { slug: "video", name: "Video", url: "https://video.kompas.com/", site: "all" },
  { slug: "foto", name: "Foto", url: "https://foto.kompas.com/", site: "all" },
];

class Kompas {
  constructor() {
    this.ua = UA;
    this.client = axios.create({
      timeout: 25_000,
      headers: {
        "User-Agent": this.ua,
        "Accept-Language": "id-ID,id;q=0.9",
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

  _decode(s) {
    return String(s || "")
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&nbsp;/g, " ")
      .replace(/&deg;/g, "°")
      .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));
  }

  _text(s) {
    return this._decode(
      String(s || "")
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]+>/g, " ")
    )
      .replace(/\s+/g, " ")
      .trim();
  }

  _cleanUrl(u) {
    try {
      const x = new URL(this._decode(u));
      x.search = "";
      x.hash = "";
      return x.href;
    } catch {
      return this._decode(u);
    }
  }

  _articleMeta(url) {
    const m = String(url).match(
      /https?:\/\/([a-z0-9-]+)\.kompas\.com\/read\/(\d{4})\/(\d{2})\/(\d{2})\/(\d{6})(\d+)\/([^/?#]+)/
    );
    if (!m) return {};
    return {
      channel: m[1],
      publishedAt: `${m[2]}-${m[3]}-${m[4]}T${m[5].slice(0, 2)}:${m[5].slice(2, 4)}:${m[5].slice(4, 6)}+07:00`,
      id: m[6],
      slug: m[7],
    };
  }

  async _get(url, allow404 = false) {
    const res = await this.client.get(url);
    const body = typeof res.data === "string" ? res.data : String(res.data ?? "");
    if (!allow404 && res.status === 404) throw new Error(`Not found: ${url}`);
    if (!allow404 && res.status >= 400) throw new Error(`HTTP ${res.status}: ${url}`);
    return {
      status: res.status,
      url: res.request?.res?.responseUrl || url,
      html: body,
    };
  }

  _parseCards(html) {
    const $ = cheerio.load(html || "");
    const items = [];
    const seen = new Set();

    $("article.articleItem, div.articleItem").each((_, el) => {
      const $el = $(el);
      const rawHref = $el.find('a[href*="/read/"]').first().attr("href");
      if (!rawHref) return;
      const url = this._cleanUrl(rawHref);
      if (seen.has(url)) return;
      seen.add(url);

      const source = (this._decode(rawHref).match(/[?&]source=([^&"]+)/) || [])[1] || null;
      const title =
        this._text($el.find(".articleTitle").first().text()) ||
        this._text($el.find("img").first().attr("alt"));
      const $img = $el.find("img").first();
      const img = $img.attr("data-src") || $img.attr("src") || null;

      items.push({
        title,
        url,
        image: img ? this._decode(img) : null,
        channelLabel: this._text($el.find(".articlePost-subtitle").first().text()) || null,
        dateLabel: this._text($el.find(".articlePost-date").first().text()) || null,
        readTime: this._text($el.find(".articlePost-view").first().text()) || null,
        source,
        ...this._articleMeta(url),
      });
    });

    $('a.article__link[href*="/read/"]').each((_, el) => {
      const $a = $(el);
      const url = this._cleanUrl($a.attr("href"));
      if (!url || seen.has(url)) return;
      seen.add(url);
      items.push({
        title: this._text($a.text()),
        url,
        image: null,
        channelLabel: null,
        dateLabel: null,
        readTime: null,
        source: null,
        ...this._articleMeta(url),
      });
    });

    return items;
  }

  _parseMost(html) {
    const $ = cheerio.load(html || "");
    const items = [];
    $("article.mostItem").each((_, el) => {
      const $el = $(el);
      const rawHref = $el.find('a[href*="/read/"]').first().attr("href");
      if (!rawHref) return;
      const url = this._cleanUrl(rawHref);
      const countText = this._text($el.find(".mostItem-count").first().text());
      const title = this._text($el.find(".mostItem-title, .mostTitle").first().text());
      const subtitle = this._text($el.find(".mostItem-subtitle").first().text()) || null;
      items.push({
        rank: Number(countText) || items.length + 1,
        title,
        channelLabel: subtitle,
        url,
        ...this._articleMeta(url),
      });
    });
    return items;
  }

  _findChannel(name) {
    const key = String(name || "").toLowerCase().trim();
    const c = CHANNELS.find((x) => x.slug === key || x.name.toLowerCase() === key);
    if (!c) throw new Error(`Channel tidak dikenal: ${name}`);
    return c;
  }

  _jsonLd(html) {
    const $ = cheerio.load(html || "");
    const out = [];
    $('script[type="application/ld+json"]').each((_, el) => {
      try {
        out.push(JSON.parse($(el).html() || ""));
      } catch {}
    });
    return out;
  }

  channels() {
    return {
      status: true,
      result: this._snake(CHANNELS.map((c) => ({ ...c }))),
    };
  }

  async home() {
    console.log("[Kompas] Menjalankan 'home'...");
    try {
      const { html } = await this._get("https://www.kompas.com/");
      const cards = this._parseCards(html);
      const by = (s) => cards.filter((c) => c.source === s);

      const $ = cheerio.load(html);
      const tagSet = new Set();
      $('a[href*="https://www.kompas.com/tag/"][href*="source=trending"]').each((_, el) => {
        const href = $(el).attr("href") || "";
        const m = href.match(/\/tag\/([^"?]+)/);
        if (m?.[1]) tagSet.add(decodeURIComponent(m[1]));
      });

      return {
        status: true,
        result: this._snake({
          headline: by("headline"),
          terpopuler: this._parseMost(html),
          sorotan: by("sorotan"),
          beritaTerbaru: by("wp_berita_terbaru"),
          terkini: by("wp_terkini"),
          kolom: by("kolom"),
          trendingTags: [...tagSet],
          totalCards: cards.length,
        }),
      };
    } catch (e) {
      console.error("[Kompas][ERR] home:", e.message);
      return { status: false, result: e.message };
    }
  }

  async channel({ name = "news", channel = "" } = {}) {
    console.log("[Kompas] Menjalankan 'channel'...");
    try {
      const c = this._findChannel(channel || name || "news");
      const { html, url } = await this._get(c.url);
      const items = this._parseCards(html);
      if (!items.length) throw new Error(`Artikel tidak ditemukan pada channel: ${c.slug}`);
      return {
        status: true,
        result: this._snake({
          channel: c.slug,
          name: c.name,
          url,
          terpopuler: this._parseMost(html),
          items,
          total: items.length,
        }),
      };
    } catch (e) {
      console.error("[Kompas][ERR] channel:", e.message);
      return { status: false, result: e.message };
    }
  }

  async subchannel({ channel = "news", sub = "", name = "", page = 1 } = {}) {
    console.log("[Kompas] Menjalankan 'subchannel'...");
    try {
      const c = this._findChannel(channel);
      const subName = String(sub || name || "").trim();
      if (!subName) throw new Error("Parameter 'sub' (subchannel) wajib diisi.");
      const base = c.url.replace(/\/$/, "");
      const p = Math.max(1, Number(page) || 1);
      const url = p > 1 ? `${base}/${encodeURIComponent(subName)}/${p}` : `${base}/${encodeURIComponent(subName)}`;
      const { html } = await this._get(url);
      const items = this._parseCards(html);
      if (!items.length) throw new Error(`Artikel tidak ditemukan: ${c.slug}/${subName}`);

      const $ = cheerio.load(html);
      const pageNums = [];
      $(".paging__link").each((_, el) => {
        const n = Number($(el).text().trim());
        if (Number.isInteger(n)) pageNums.push(n);
      });
      const last = Math.max(p, ...pageNums, 1);

      return {
        status: true,
        result: this._snake({
          channel: c.slug,
          subchannel: subName,
          page: p,
          lastPage: last,
          items,
          total: items.length,
        }),
      };
    } catch (e) {
      console.error("[Kompas][ERR] subchannel:", e.message);
      return { status: false, result: e.message };
    }
  }

  async indeks({ category = "", site = "all", date = "", page = 1 } = {}) {
    console.log("[Kompas] Menjalankan 'indeks'...");
    try {
      const cat = category ? `/${String(category).replace(/^\/|\/$/g, "")}` : "/";
      const q = new URLSearchParams();
      if (site && site !== "all") q.set("site", site);
      if (date) q.set("date", date);
      const p = Math.max(1, Number(page) || 1);
      if (p > 1) q.set("page", String(p));

      const url = `https://indeks.kompas.com${cat}${q.toString() ? `?${q}` : ""}`;
      const { html } = await this._get(url);
      const items = this._parseCards(html);
      const last = Math.max(p, ...[...html.matchAll(/[?&]page=(\d+)/g)].map((m) => +m[1]), 1);

      return {
        status: true,
        result: this._snake({
          category: category || "terkini",
          site,
          date: date || null,
          page: p,
          lastPage: last,
          items,
          total: items.length,
        }),
      };
    } catch (e) {
      console.error("[Kompas][ERR] indeks:", e.message);
      return { status: false, result: e.message };
    }
  }

  async search({ q = "", query = "", keyword = "", page = 1, sort = "" } = {}) {
    console.log("[Kompas] Menjalankan 'search'...");
    try {
      const kw = String(q || query || keyword || "").trim();
      if (!kw) throw new Error("Parameter 'q' (atau 'query') wajib diisi.");
      const p = Math.max(1, Number(page) || 1);
      const url = `https://search.kompas.com/search/?q=${encodeURIComponent(kw)}${
        sort ? `&sort=${encodeURIComponent(sort)}` : ""
      }${p > 1 ? `&page=${p}` : ""}`;

      const { html } = await this._get(url);
      const items = this._text(html).includes("tidak ditemukan") ? [] : this._parseCards(html);
      return {
        status: true,
        result: this._snake({
          query: kw,
          page: p,
          sort: sort || "relevance",
          items,
          total: items.length,
        }),
      };
    } catch (e) {
      console.error("[Kompas][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async tag({ slug = "", q = "", page = 1 } = {}) {
    console.log("[Kompas] Menjalankan 'tag'...");
    try {
      const s = String(slug || q || "")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "-");
      if (!s) throw new Error("Parameter 'slug' tag wajib diisi.");
      const p = Math.max(1, Number(page) || 1);
      const { html } = await this._get(`https://www.kompas.com/tag/${encodeURIComponent(s)}${p > 1 ? `?page=${p}` : ""}`);
      const items = this._text(html).includes("tidak ditemukan") ? [] : this._parseCards(html);
      if (!items.length) throw new Error(`Tag tidak ditemukan atau kosong: ${s}`);
      return {
        status: true,
        result: this._snake({ tag: s, page: p, items, total: items.length }),
      };
    } catch (e) {
      console.error("[Kompas][ERR] tag:", e.message);
      return { status: false, result: e.message };
    }
  }

  async detail({ url = "", q = "" } = {}) {
    console.log("[Kompas] Menjalankan 'detail'...");
    try {
      const u = String(url || q || "").trim();
      if (!/kompas\.com\/(read|watch)\//.test(u)) {
        throw new Error("Parameter 'url' harus berupa URL artikel (/read/) atau video (/watch/) kompas.com.");
      }

      const cleaned = this._cleanUrl(u);
      const { html, url: finalUrl } = await this._get(cleaned + (cleaned.includes("/read/") ? "?page=all" : ""));
      if (/Halaman (anda )?tidak ditemukan/.test(html) && !html.includes("read__content")) {
        throw new Error(`Artikel tidak ditemukan: ${u}`);
      }

      const $ = cheerio.load(html);
      const title =
        this._text($("h1").first().text()) ||
        this._decode($('meta[property="og:title"]').attr("content") || "");
      if (!title) throw new Error(`Artikel tidak ditemukan: ${u}`);

      const ld = this._jsonLd(html).flatMap((x) => x["@graph"] || [x]);
      const article = ld.find((x) => /Article/.test(x["@type"] || "")) || {};

      const paragraphs = [];
      $(".read__content p").each((_, el) => {
        const p = this._text($(el).text());
        if (p.length > 1) paragraphs.push(p);
      });

      const tagSet = new Set();
      $('a[href^="https://www.kompas.com/tag/"]').each((_, el) => {
        const href = $(el).attr("href") || "";
        const m = href.match(/\/tag\/([^"?]+)/);
        if (m?.[1]) tagSet.add(decodeURIComponent(m[1]));
      });

      const authors = []
        .concat(article.author || [])
        .map((a) => ({ name: a.name || null, jobTitle: a.jobTitle || null, url: a.url || null }))
        .filter((a) => a.name);

      const related = this._parseCards(html)
        .filter((c) => c.url !== this._cleanUrl(finalUrl))
        .slice(0, 10);

      return {
        status: true,
        result: this._snake({
          title,
          url: this._cleanUrl(finalUrl),
          summary: this._decode($('meta[property="og:description"]').attr("content") || "") || null,
          image: this._decode($('meta[property="og:image"]').attr("content") || "") || null,
          publishedAt: article.datePublished || this._articleMeta(finalUrl).publishedAt || null,
          modifiedAt: article.dateModified || null,
          authors,
          tags: [...tagSet],
          paragraphs,
          content: paragraphs.join("\n\n"),
          related,
          ...this._articleMeta(finalUrl),
        }),
      };
    } catch (e) {
      console.error("[Kompas][ERR] detail:", e.message);
      return { status: false, result: e.message };
    }
  }

  _parseWatch(html) {
    const $ = cheerio.load(html || "");
    const items = [];
    const byUrl = new Map();

    $('a[href*="video.kompas.com/watch/"]').each((_, el) => {
      const $a = $(el);
      const rawHref = $a.attr("href") || "";
      const m = rawHref.match(/https:\/\/video\.kompas\.com\/watch\/(\d+)\/([^"?]+)/);
      if (!m) return;
      const url = this._cleanUrl(rawHref);
      const title =
        this._text($a.text())
          .replace(/^\d{1,2}:\d{2}\s+/, "")
          .replace(/\s+(Video|Klip)\s+\d{1,2} [A-Za-z]+ \d{4}$/, "")
          .trim() || null;

      if (byUrl.has(url)) {
        const existing = byUrl.get(url);
        if (!existing.title && title) existing.title = title;
        return;
      }
      const entry = { id: m[1], slug: m[2], url, title };
      byUrl.set(url, entry);
      items.push(entry);
    });

    return { items, cards: this._parseCards(html) };
  }

  async videos({ category = "" } = {}) {
    console.log("[Kompas] Menjalankan 'videos'...");
    try {
      const { html } = await this._get(`https://video.kompas.com/${category ? encodeURIComponent(category) : ""}`);
      const { items, cards } = this._parseWatch(html);
      const titles = new Map(cards.map((c) => [c.url, c]));
      const merged = items.map((v) => ({
        ...v,
        title: v.title || titles.get(v.url)?.title || null,
        image: titles.get(v.url)?.image || null,
      }));
      return { status: true, result: this._snake({ items: merged, total: merged.length }) };
    } catch (e) {
      console.error("[Kompas][ERR] videos:", e.message);
      return { status: false, result: e.message };
    }
  }

  async clips() {
    console.log("[Kompas] Menjalankan 'clips'...");
    try {
      const { html } = await this._get("https://video.kompas.com/klip");
      const { items } = this._parseWatch(html);
      return { status: true, result: this._snake({ items, total: items.length }) };
    } catch (e) {
      console.error("[Kompas][ERR] clips:", e.message);
      return { status: false, result: e.message };
    }
  }

  async videoDetail({ url = "", id = "" } = {}) {
    console.log("[Kompas] Menjalankan 'video_detail'...");
    try {
      const raw = String(url || id || "").trim();
      const targetUrl = /^\d+$/.test(raw) ? `https://video.kompas.com/watch/${raw}/video` : this._cleanUrl(raw);
      if (!/video\.kompas\.com\/watch\//.test(targetUrl)) {
        throw new Error("Parameter 'url' atau 'id' video watch Kompas wajib valid.");
      }

      const { html, url: finalUrl } = await this._get(targetUrl);
      const $ = cheerio.load(html);
      const title =
        this._text($("h1").first().text()) ||
        this._decode($('meta[property="og:title"]').attr("content") || "");
      if (!title || /Halaman (anda )?tidak ditemukan/.test(title)) {
        throw new Error(`Video tidak ditemukan: ${raw}`);
      }

      const streams = [
        ...new Set([...html.matchAll(/https?:\/\/[^"'\\ ]+\.(?:mp4|m3u8)(?:\?[^"'\\ ]*)?/g)].map((m) => this._decode(m[0]))),
      ].map((u) => ({
        url: u,
        type: u.includes(".m3u8") ? "hls" : "mp4",
        quality: (u.match(/_(\d+p)\.mp4/) || [])[1] || null,
      }));

      return {
        status: true,
        result: this._snake({
          title,
          url: this._cleanUrl(finalUrl),
          image: this._decode($('meta[property="og:image"]').attr("content") || "") || null,
          summary: this._decode($('meta[property="og:description"]').attr("content") || "") || null,
          streams,
        }),
      };
    } catch (e) {
      console.error("[Kompas][ERR] video_detail:", e.message);
      return { status: false, result: e.message };
    }
  }

  async photos() {
    console.log("[Kompas] Menjalankan 'photos'...");
    try {
      const { html } = await this._get("https://foto.kompas.com/");
      const items = this._parseCards(html);
      const $ = cheerio.load(html);
      const linkSet = new Set();
      $('a[href^="https://foto.kompas.com/"]').each((_, el) => {
        const u = this._cleanUrl($(el).attr("href"));
        if (u && u !== "https://foto.kompas.com/") linkSet.add(u);
      });
      const links = [...linkSet];
      return {
        status: true,
        result: this._snake({ items, links, total: items.length || links.length }),
      };
    } catch (e) {
      console.error("[Kompas][ERR] photos:", e.message);
      return { status: false, result: e.message };
    }
  }

  async photoDetail({ url = "" } = {}) {
    console.log("[Kompas] Menjalankan 'photo_detail'...");
    try {
      const u = this._cleanUrl(String(url || "").trim());
      if (!/foto\.kompas\.com\//.test(u)) {
        throw new Error("Parameter 'url' harus berupa URL foto.kompas.com.");
      }

      const { html } = await this._get(u, true);
      const $ = cheerio.load(html);
      const title = this._text($("h1").first().text());
      if (!title) throw new Error(`Foto tidak ditemukan: ${u}`);

      const images = [
        ...new Set(
          [...html.matchAll(/https:\/\/asset\.kompas\.com\/[^"' ]+\.(?:jpg|jpeg|png)/g)].map((m) => this._decode(m[0]))
        ),
      ].filter((img) => img.includes("/p_") || img.includes("/data/photo/"));

      const caption = this._decode($('meta[property="og:description"]').attr("content") || "") || null;
      return {
        status: true,
        result: this._snake({ title, url: u, caption, images }),
      };
    } catch (e) {
      console.error("[Kompas][ERR] photo_detail:", e.message);
      return { status: false, result: e.message };
    }
  }

  async cuaca({ city = "jakarta", q = "" } = {}) {
    console.log("[Kompas] Menjalankan 'cuaca'...");
    try {
      const slug = String(city || q || "jakarta")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "-");
      const url = slug === "jakarta" ? "https://www.kompas.com/cuaca" : `https://www.kompas.com/cuaca/${encodeURIComponent(slug)}`;
      const { html } = await this._get(url);
      const t = this._text(html);

      const cur = t.match(
        /Cuaca ([A-Za-z ]+?) Hari Ini ([^,]+), ([\d.]+) WIB, update ([^ ]+(?: [^ ]+)?) \1 ([\d]+) °C ([A-Za-z ]+?) Terasa seperti ([\d]+)°/
      );
      const hourly = [
        ...t.matchAll(
          /(Saat ini|\d{2}:\d{2}) (\d+) ° ([A-Za-z][A-Za-z ]+?)(?= (?:\d{2}:\d{2} \d+ °|Prakiraan cuaca|Peringatan|Indeks Kualitas))/g
        ),
      ].map((m) => ({ time: m[1], tempC: +m[2], condition: m[3].trim() }));
      const daily = [
        ...t.matchAll(/(Senin|Selasa|Rabu|Kamis|Jumat|Sabtu|Minggu), (\d{1,2} [A-Za-z]+) ([A-Za-z][A-Za-z ]+?) (\d+) °/g),
      ].map((m) => ({ day: m[1], date: m[2], condition: m[3].trim(), tempC: +m[4] }));
      const aqi = t.match(/Indeks Kualitas Udara (\d+) ([A-Za-z]+)/);

      if (!cur && !hourly.length) throw new Error(`Data cuaca tidak ditemukan untuk: ${slug}`);

      return {
        status: true,
        result: this._snake({
          city: cur ? cur[1] : slug,
          dateLabel: cur ? cur[2] : null,
          updatedLabel: cur ? cur[4] : null,
          tempC: cur ? +cur[5] : hourly[0]?.tempC ?? null,
          condition: cur ? cur[6].trim() : hourly[0]?.condition ?? null,
          feelsLikeC: cur ? +cur[7] : null,
          hourly,
          daily,
          airQuality: aqi ? { index: +aqi[1], label: aqi[2] } : null,
          url,
        }),
      };
    } catch (e) {
      console.error("[Kompas][ERR] cuaca:", e.message);
      return { status: false, result: e.message };
    }
  }

  async jadwalSholat({ city = "jakarta", q = "" } = {}) {
    console.log("[Kompas] Menjalankan 'jadwal_sholat'...");
    try {
      const slug = String(city || q || "jakarta")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "-");
      const url = `https://www.kompas.com/jadwal-sholat/kota-${encodeURIComponent(slug)}`;
      const { html } = await this._get(url);
      const t = this._text(html);

      const today = t.match(
        /Subuh (\d{2}:\d{2}) Terbit (\d{2}:\d{2}) Dzuhur (\d{2}:\d{2}) Ashar (\d{2}:\d{2}) Maghrib (\d{2}:\d{2}) Isya (\d{2}:\d{2})/
      );
      if (!today) throw new Error(`Jadwal sholat tidak ditemukan untuk: ${slug}`);

      const monthly = [
        ...t.matchAll(
          /(Senin|Selasa|Rabu|Kamis|Jumat|Sabtu|Minggu) (\d{2}\/\d{2}\/\d{4}) (\d{2}:\d{2}) (\d{2}:\d{2}) (\d{2}:\d{2}) (\d{2}:\d{2}) (\d{2}:\d{2}) (\d{2}:\d{2})/g
        ),
      ].map((m) => ({
        day: m[1],
        date: m[2],
        subuh: m[3],
        terbit: m[4],
        dzuhur: m[5],
        ashar: m[6],
        maghrib: m[7],
        isya: m[8],
      }));

      return {
        status: true,
        result: this._snake({
          city: slug,
          today: {
            subuh: today[1],
            terbit: today[2],
            dzuhur: today[3],
            ashar: today[4],
            maghrib: today[5],
            isya: today[6],
          },
          monthly,
          url,
        }),
      };
    } catch (e) {
      console.error("[Kompas][ERR] jadwal_sholat:", e.message);
      return { status: false, result: e.message };
    }
  }

  async sitemap() {
    console.log("[Kompas] Menjalankan 'sitemap'...");
    try {
      const { html } = await this._get("https://www.kompas.com/sitemap.xml");
      const $ = cheerio.load(html, { xmlMode: true });
      const urls = [];
      $("loc").each((_, el) => {
        const u = this._decode($(el).text().trim());
        if (u) urls.push(u);
      });
      return { status: true, result: this._snake({ urls, total: urls.length }) };
    } catch (e) {
      console.error("[Kompas][ERR] sitemap:", e.message);
      return { status: false, result: e.message };
    }
  }

  async authorProfile({ id = "", url = "", name = "" } = {}) {
    console.log("[Kompas] Menjalankan 'author_profile'...");
    try {
      const raw = String(url || id || "").trim();
      if (!raw) throw new Error("Parameter 'id' atau 'url' profil penulis wajib diisi.");
      const targetUrl = raw.startsWith("http")
        ? this._cleanUrl(raw)
        : `https://indeks.kompas.com/profile/${encodeURIComponent(raw)}/${encodeURIComponent(name || "profile")}`;
      const { html } = await this._get(targetUrl);
      const items = this._parseCards(html);
      const $ = cheerio.load(html);
      const title = this._text($("title").first().text())
        .replace(/^Timeline Berita Terbaru /, "")
        .replace(/ - Kompas\.com$/, "");
      if (!items.length && !title) throw new Error(`Author tidak ditemukan: ${raw}`);

      return {
        status: true,
        result: this._snake({ name: title || name || null, url: targetUrl, items, total: items.length }),
      };
    } catch (e) {
      console.error("[Kompas][ERR] author_profile:", e.message);
      return { status: false, result: e.message };
    }
  }

  async kolumnis({ page = 1 } = {}) {
    console.log("[Kompas] Menjalankan 'kolumnis'...");
    try {
      const p = Math.max(1, Number(page) || 1);
      const { html } = await this._get(`https://kolom.kompas.com/kolumnis${p > 1 ? `?page=${p}` : ""}`);
      const $ = cheerio.load(html);
      const items = [];
      $(".opinion__author").each((_, el) => {
        const $el = $(el);
        const $a = $el.find('a[href*="kolom.kompas.com/"]').first();
        const href = $a.attr("href") || "";
        const m = href.match(/https:\/\/kolom\.kompas\.com\/(\d+)\//);
        if (!m) return;
        const authTitle = $el.next(".opinion__authortitle").text();
        items.push({
          id: m[1],
          name: this._text($a.text()),
          title: this._text(authTitle) || null,
          url: this._cleanUrl(href),
        });
      });

      const lastPage = Math.max(p, ...[...html.matchAll(/[?&]page=(\d+)/g)].map((m) => +m[1]), 1);
      return {
        status: true,
        result: this._snake({ page: p, lastPage, items, total: items.length }),
      };
    } catch (e) {
      console.error("[Kompas][ERR] kolumnis:", e.message);
      return { status: false, result: e.message };
    }
  }

  async mostCommented() {
    console.log("[Kompas] Menjalankan 'most_commented'...");
    try {
      const res = await this.client.get("https://apiscomment.kompas.com/most-commented", {
        responseType: "json",
        transformResponse: axios.defaults.transformResponse,
      });
      if (res.status >= 400) throw new Error(`HTTP ${res.status} most-commented`);
      const items = (res.data?.data || []).map((x) => ({
        title: x.title || null,
        url: x.url_page ? this._cleanUrl(x.url_page) : null,
        comments: x.total ?? null,
        image: x.thumbnail || null,
        channelLabel: x.kanal || null,
      }));
      return { status: true, result: this._snake({ items, total: items.length }) };
    } catch (e) {
      console.error("[Kompas][ERR] most_commented:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "kompas",
  aliases: ["/api/news/kompas", "/api/berita/kompas"],
  description:
    "Kompas.com Scraper API: Home, Kanal, Indeks, Search, Detail, Video, Foto, Cuaca & Jadwal Sholat (kompas.com)",
  example: "?action=home",
  required: ["action"],
  options: {
    action: [
      "channels",
      "home",
      "channel",
      "subchannel",
      "indeks",
      "terpopuler",
      "headline",
      "latest",
      "topik_pilihan",
      "search",
      "tag",
      "detail",
      "videos",
      "clips",
      "video_detail",
      "photos",
      "photo_detail",
      "kolom",
      "kolumnis",
      "author_profile",
      "cuaca",
      "jadwal_sholat",
      "sitemap",
      "most_commented",
    ],
  },
  methods: ["GET", "POST"],
  async execute({ action, req, res, ...params }) {
    const valid = [
      "channels",
      "home",
      "channel",
      "subchannel",
      "indeks",
      "terpopuler",
      "headline",
      "latest",
      "topik_pilihan",
      "search",
      "tag",
      "detail",
      "videos",
      "clips",
      "video_detail",
      "photos",
      "photo_detail",
      "kolom",
      "kolumnis",
      "author_profile",
      "cuaca",
      "jadwal_sholat",
      "sitemap",
      "most_commented",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new Kompas();
    try {
      let response;
      switch (action) {
        case "channels":
          response = api.channels();
          break;
        case "home":
          response = await api.home();
          break;
        case "channel":
          response = await api.channel(params);
          break;
        case "subchannel":
          response = await api.subchannel(params);
          break;
        case "indeks":
        case "latest":
          response = await api.indeks(params);
          break;
        case "terpopuler":
          response = await api.indeks({ ...params, category: "terpopuler" });
          break;
        case "headline":
          response = await api.indeks({ ...params, category: "headline" });
          break;
        case "topik_pilihan":
          response = await api.indeks({ ...params, category: "topik-pilihan" });
          break;
        case "search":
          response = await api.search(params);
          break;
        case "tag":
          response = await api.tag(params);
          break;
        case "detail":
          response = await api.detail(params);
          break;
        case "videos":
          response = await api.videos(params);
          break;
        case "clips":
          response = await api.clips();
          break;
        case "video_detail":
          response = await api.videoDetail(params);
          break;
        case "photos":
          response = await api.photos();
          break;
        case "photo_detail":
          response = await api.photoDetail(params);
          break;
        case "kolom":
          response = await api.channel({ name: "kolom" });
          break;
        case "kolumnis":
          response = await api.kolumnis(params);
          break;
        case "author_profile":
          response = await api.authorProfile(params);
          break;
        case "cuaca":
          response = await api.cuaca(params);
          break;
        case "jadwal_sholat":
          response = await api.jadwalSholat(params);
          break;
        case "sitemap":
          response = await api.sitemap();
          break;
        case "most_commented":
          response = await api.mostCommented();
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