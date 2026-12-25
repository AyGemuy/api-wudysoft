import axios from "axios";

const BASE = "https://new.hatsu.to";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

class Hatsu {
  constructor() {
    this.base = BASE;
    this.ua = UA;
    this.client = axios.create({
      baseURL: this.base,
      timeout: 25_000,
      headers: {
        "User-Agent": this.ua,
        Accept: "application/json",
      },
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

  async _api(path, query = {}) {
    const cleanParams = {};
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        cleanParams[key] = String(value);
      }
    }

    let res;
    try {
      res = await this.client.get(path, { params: cleanParams });
    } catch {
      throw new Error("Hatsu tidak terjangkau dari jaringan ini.");
    }

    const body = res.data;
    if (!body || typeof body !== "object") {
      throw new Error("Respons Hatsu bukan JSON.");
    }
    if (body.success !== true) {
      throw new Error(body.message || "Permintaan Hatsu gagal.");
    }
    return body.data;
  }

  _text(html) {
    if (!html) return null;
    const clean = String(html)
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/\s+/g, " ")
      .trim();
    return clean || null;
  }

  _genreList(list) {
    return Array.isArray(list) ? list.map((g) => ({ name: g.name, slug: g.slug })) : [];
  }

  _chapterRef(ch) {
    if (!ch) return null;
    return {
      id: ch.id || null,
      number: ch.number ?? null,
      title: ch.title || null,
      slug: ch.slug || null,
      createdAt: ch.createdAt || null,
    };
  }

  _card(item) {
    if (!item) return null;
    const manga = item.manga || item;
    const metadata = manga.metadata || item.metadata || {};
    return {
      id: manga.id || null,
      slug: manga.slug,
      title: manga.title,
      url: `${this.base}/manga/${manga.slug}`,
      cover: manga.featuredImage || null,
      type: manga.type || null,
      status: manga.status || null,
      isAdult: manga.isAdult ?? null,
      score: metadata.score ?? item.score ?? null,
      views: metadata.views ?? null,
      genres: this._genreList(metadata.genre || item.genre),
      latestChapter: Array.isArray(manga.chapter) && manga.chapter.length ? this._chapterRef(manga.chapter[0]) : null,
      chaptersCount: manga.chaptersCount ?? null,
      createdAt: manga.createdAt || null,
      updatedAt: manga.updatedAt || manga.lastUpdated || null,
    };
  }

  _cards(list) {
    return Array.isArray(list) ? list.map((i) => this._card(i)).filter(Boolean) : [];
  }

  _slugOf(input) {
    const raw = String(input || "").trim();
    const match = raw.match(/\/manga\/([^/?#]+)/);
    const slug = (match ? match[1] : raw).replace(/^\/+|\/+$/g, "");
    if (!slug) throw new Error("Parameter 'slug' (atau 'url') komik wajib diisi.");
    return decodeURIComponent(slug);
  }

  async featured() {
    console.log("[Hatsu] Menjalankan 'featured'...");
    try {
      const data = await this._api("/api/public/manga/featured");
      return { status: true, result: this._snake(this._cards(data)) };
    } catch (e) {
      console.error("[Hatsu][ERR] featured:", e.message);
      return { status: false, result: e.message };
    }
  }

  async newReleases() {
    console.log("[Hatsu] Menjalankan 'new'...");
    try {
      const data = await this._api("/api/public/manga/new");
      return { status: true, result: this._snake(this._cards(data)) };
    } catch (e) {
      console.error("[Hatsu][ERR] new:", e.message);
      return { status: false, result: e.message };
    }
  }

  async updated() {
    console.log("[Hatsu] Menjalankan 'updated'...");
    try {
      const data = await this._api("/api/public/manga/updated");
      return { status: true, result: this._snake(this._cards(data)) };
    } catch (e) {
      console.error("[Hatsu][ERR] updated:", e.message);
      return { status: false, result: e.message };
    }
  }

  async project({ limit = 12 } = {}) {
    console.log("[Hatsu] Menjalankan 'project'...");
    try {
      const data = await this._api("/api/public/manga/project", {
        layout: "vertical",
        limit: Number(limit) || 12,
      });
      return {
        status: true,
        result: this._snake({
          total: data?.total ?? null,
          items: this._cards(data?.project),
        }),
      };
    } catch (e) {
      console.error("[Hatsu][ERR] project:", e.message);
      return { status: false, result: e.message };
    }
  }

  async genres() {
    console.log("[Hatsu] Menjalankan 'genres'...");
    try {
      const data = await this._api("/api/user/genres");
      const list = (data?.allGenres || []).map((g) => ({
        id: g.id,
        name: g.name,
        slug: g.slug,
        count: g.count ?? null,
        url: `${this.base}/genre/${g.slug}`,
      }));
      return { status: true, result: this._snake(list) };
    } catch (e) {
      console.error("[Hatsu][ERR] genres:", e.message);
      return { status: false, result: e.message };
    }
  }

  async home() {
    console.log("[Hatsu] Menjalankan 'home'...");
    try {
      const [featRes, newRes, updRes, projRes, genreRes] = await Promise.all([
        this.featured(),
        this.newReleases(),
        this.updated(),
        this.project({ limit: 12 }),
        this.genres(),
      ]);

      for (const r of [featRes, newRes, updRes, projRes, genreRes]) {
        if (!r.status) return r;
      }

      return {
        status: true,
        result: this._snake({
          featured: featRes.result,
          new: newRes.result,
          updated: updRes.result,
          project: projRes.result,
          genres: genreRes.result.slice(0, 12),
          totalGenres: genreRes.result.length,
        }),
      };
    } catch (e) {
      console.error("[Hatsu][ERR] home:", e.message);
      return { status: false, result: e.message };
    }
  }

  async quickSearch({ q = "", query = "", keyword = "" } = {}) {
    console.log("[Hatsu] Menjalankan 'quick_search'...");
    try {
      const kw = String(q || query || keyword || "").trim();
      if (kw.length < 3) throw new Error("Parameter 'q' minimal 3 karakter.");
      const data = await this._api("/api/public/quick-search", { query: kw });
      return { status: true, result: this._snake(this._cards(data)) };
    } catch (e) {
      console.error("[Hatsu][ERR] quick_search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async search({ q = "", query = "", keyword = "", page = 1 } = {}) {
    console.log("[Hatsu] Menjalankan 'search'...");
    try {
      const kw = String(q || query || keyword || "").trim();
      if (kw.length < 3) throw new Error("Parameter 'q' minimal 3 karakter.");
      const pg = Number(page) || 1;
      const items = this._cards(await this._api("/api/public/manga/search", { q: kw, page: pg }));
      return {
        status: true,
        result: this._snake({ query: kw, page: pg, total: items.length, items }),
      };
    } catch (e) {
      console.error("[Hatsu][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async catalog({
    q = "",
    query = "",
    keyword = "",
    genre = "",
    author = "",
    artist = "",
    type = "",
    status = "",
    year_from = "",
    yearFrom = "",
    year_to = "",
    yearTo = "",
    sort_by = "",
    sortBy = "",
    sort = "",
    page = 1,
  } = {}) {
    console.log("[Hatsu] Menjalankan 'catalog'...");
    try {
      const params = { page: Number(page) || 1 };
      const kw = String(q || query || keyword || "").trim();
      if (kw.length >= 3) params.query = kw;

      if (genre) {
        const wanted = String(genre).trim().toLowerCase();
        const genresRes = await this.genres();
        if (!genresRes.status) return genresRes;
        const found = genresRes.result.find(
          (g) => g.slug === wanted || String(g.id) === String(genre) || g.name.toLowerCase() === wanted
        );
        if (!found) throw new Error(`Genre tidak ditemukan: ${genre}`);
        params.genre = found.id;
      }

      if (author) params.author = author;
      if (artist) params.artist = artist;
      if (type) params.type = String(type).toUpperCase();
      if (status) params.status = String(status).toUpperCase();
      if (year_from || yearFrom) params.yearFrom = year_from || yearFrom;
      if (year_to || yearTo) params.yearTo = year_to || yearTo;
      if (sort_by || sortBy) params.sortBy = sort_by || sortBy;
      if (sort) params.sort = sort;

      const data = await this._api("/api/public/library/search", params);
      return {
        status: true,
        result: this._snake({
          page: params.page,
          total: data?.total ?? 0,
          items: this._cards(data?.mangas),
        }),
      };
    } catch (e) {
      console.error("[Hatsu][ERR] catalog:", e.message);
      return { status: false, result: e.message };
    }
  }

  async byGenre({ slug = "", genre = "", id = "", page = 1, limit = 24, type = "", status = "", sort = "popular" } = {}) {
    console.log("[Hatsu] Menjalankan 'genre'...");
    try {
      const clean = String(slug || genre || id || "").trim().toLowerCase();
      if (!clean) throw new Error("Parameter 'slug' (atau 'genre') wajib diisi.");

      const data = await this._api("/api/public/group/genre", {
        slug: clean,
        page: Number(page) || 1,
        limit: Number(limit) || 24,
        type: type ? String(type).toUpperCase() : undefined,
        status: status ? String(status).toUpperCase() : undefined,
        sort: sort || "popular",
      });

      return {
        status: true,
        result: this._snake({
          genre: data?.genre
            ? { name: data.genre.name, slug: data.genre.slug, description: data.genre.description || null }
            : null,
          page: data?.page ?? (Number(page) || 1),
          total: data?.total ?? 0,
          totalPages: data?.totalPages ?? null,
          items: this._cards(data?.items),
        }),
      };
    } catch (e) {
      console.error("[Hatsu][ERR] genre:", e.message);
      return { status: false, result: e.message };
    }
  }

  async detail({ slug = "", url = "", id = "", q = "" } = {}) {
    console.log("[Hatsu] Menjalankan 'detail'...");
    try {
      const targetSlug = this._slugOf(slug || url || id || q);
      const data = await this._api(`/api/public/manga/${encodeURIComponent(targetSlug)}`);
      const metadata = data.metadata || {};
      const chapterList = data.chapters?.chapters || [];

      return {
        status: true,
        result: this._snake({
          id: data.id,
          slug: data.slug,
          title: data.title,
          url: `${this.base}/manga/${data.slug}`,
          synopsis: this._text(data.description),
          cover: data.featuredImage || null,
          background: data.backgroundImage || null,
          type: data.type || null,
          status: data.status || null,
          isProject: data.isProject ?? null,
          isAdult: data.isAdult ?? null,
          alternateTitles: metadata.alternateTitles || [],
          genres: this._genreList(metadata.genre),
          authors: (metadata.author || []).map((p) => ({ name: p.name, slug: p.slug })),
          artists: (metadata.artist || []).map((p) => ({ name: p.name, slug: p.slug })),
          score: metadata.score ?? null,
          views: metadata.views ?? null,
          rank: metadata.rank ?? null,
          chaptersCount: data.chaptersCount ?? chapterList.length,
          firstChapter: this._chapterRef(data.firstChapter),
          latestChapter: this._chapterRef(data.latestChapter),
          chapters: chapterList.map((c) => this._chapterRef(c)),
          createdAt: data.createdAt || null,
          updatedAt: data.updatedAt || data.lastUpdated || null,
        }),
      };
    } catch (e) {
      console.error("[Hatsu][ERR] detail:", e.message);
      return { status: false, result: e.message };
    }
  }

  async chapters({ slug = "", url = "", id = "", q = "" } = {}) {
    console.log("[Hatsu] Menjalankan 'chapters'...");
    try {
      const targetSlug = this._slugOf(slug || url || id || q);
      const data = await this._api(`/api/public/manga/${encodeURIComponent(targetSlug)}/chapter`, { all: true });
      const list = (data?.chapters || []).map((c) => this._chapterRef(c));
      return {
        status: true,
        result: this._snake({ slug: targetSlug, total: list.length, items: list }),
      };
    } catch (e) {
      console.error("[Hatsu][ERR] chapters:", e.message);
      return { status: false, result: e.message };
    }
  }

  async chapter({ slug = "", url = "", id = "", number = "", chapter = "", ch = "" } = {}) {
    console.log("[Hatsu] Menjalankan 'chapter'...");
    try {
      const rawUrl = String(url || "").trim();
      const urlMatch = rawUrl.match(/\/manga\/([^/?#]+)\/chapter-([^/?#]+)/i);

      const targetSlug = urlMatch ? decodeURIComponent(urlMatch[1]) : this._slugOf(slug || rawUrl || id);
      const rawNum = urlMatch ? urlMatch[2] : number !== "" ? number : chapter !== "" ? chapter : ch;
      const num = rawNum === undefined || rawNum === null ? "" : String(rawNum).replace(/^chapter-/i, "").trim();
      if (!num) throw new Error("Parameter 'number' (atau 'chapter') wajib diisi.");

      const data = await this._api(`/api/public/chapter/${encodeURIComponent(num)}`, {
        mangaSlug: targetSlug,
      });
      const pages = (data.medias || [])
        .slice()
        .sort((a, b) => (a.pageNumber || 0) - (b.pageNumber || 0))
        .map((media) => ({ page: media.pageNumber ?? null, image: media.filePath }));

      return {
        status: true,
        result: this._snake({
          id: data.id,
          slug: data.slug,
          title: data.title,
          number: data.number,
          url: `${this.base}/manga/${targetSlug}/chapter-${data.number}`,
          manga: data.manga
            ? {
                id: data.manga.id,
                slug: data.manga.slug,
                title: data.manga.title,
                cover: data.manga.featuredImage || null,
                isAdult: data.manga.isAdult ?? null,
              }
            : null,
          isAdult: data.isAdult ?? null,
          totalPages: pages.length,
          pages,
          prevChapter: this._chapterRef(data.prevChapter),
          nextChapter: this._chapterRef(data.nextChapter),
          createdAt: data.createdAt || null,
          updatedAt: data.updatedAt || null,
        }),
      };
    } catch (e) {
      console.error("[Hatsu][ERR] chapter:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "hatsu",
  aliases: ["/api/komik/hatsu", "/api/anime/hatsukomik", "/api/anime/hatsu"],
  description: "Hatsu Komik Search, Catalog, Detail & Chapter Reader API (new.hatsu.to)",
  example: "?action=search&q=blue+lock",
  required: ["action"],
  options: {
    action: [
      "home",
      "featured",
      "new",
      "updated",
      "project",
      "genres",
      "quick_search",
      "search",
      "catalog",
      "genre",
      "detail",
      "chapters",
      "chapter",
    ],
  },
  methods: ["GET", "POST"],
  async execute({ action, req, res, ...params }) {
    const valid = [
      "home",
      "featured",
      "new",
      "updated",
      "project",
      "genres",
      "quick_search",
      "search",
      "catalog",
      "genre",
      "detail",
      "chapters",
      "chapter",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new Hatsu();
    try {
      let response;
      switch (action) {
        case "home":
          response = await api.home();
          break;
        case "featured":
          response = await api.featured();
          break;
        case "new":
          response = await api.newReleases();
          break;
        case "updated":
          response = await api.updated();
          break;
        case "project":
          response = await api.project(params);
          break;
        case "genres":
          response = await api.genres();
          break;
        case "quick_search":
          response = await api.quickSearch(params);
          break;
        case "search":
          response = await api.search(params);
          break;
        case "catalog":
          response = await api.catalog(params);
          break;
        case "genre":
          response = await api.byGenre(params);
          break;
        case "detail":
          response = await api.detail(params);
          break;
        case "chapters":
          response = await api.chapters(params);
          break;
        case "chapter":
          response = await api.chapter(params);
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