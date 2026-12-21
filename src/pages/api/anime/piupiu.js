import axios from "axios";

const BASE = "https://go.dashbursanime.my.id/api/v3";
const PACKAGE_NAME = "dev.piupiu.intl";
const UA =
  "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";

const DAYS = ["senin", "selasa", "rabu", "kamis", "jumat", "sabtu", "minggu"];
const BOARD_TYPES = {
  leaderboard: "Leaderboard",
  relations: "Relations",
  squads: "Squads",
  givers: "Givers",
};
const SAFE_REMOTE = new Set([
  "monetisasi",
  "select_ads",
  "negara",
  "paksa_update",
  "versi",
  "versilast",
  "premium_manual",
  "notifpopup",
  "judulpopup",
  "btnpopup",
  "maintenance",
  "maintenance_title",
  "maintenance_pesan",
  "maintenance_estimasi",
  "watermarkplayer",
  "adult_genre_ids",
]);

let genreNamesCache = null;

class PiuPiu {
  constructor() {
    this.base = BASE;
    this.ua = UA;
    this.headers = {
      "user-agent": this.ua,
      accept: "application/json",
    };
    this.client = axios.create({
      baseURL: this.base,
      timeout: 20_000,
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

  _positiveId(value, name) {
    const id = Number(value);
    if (!Number.isInteger(id) || id <= 0) {
      throw new Error(`${name} harus berupa bilangan bulat positif.`);
    }
    return id;
  }

  _pageOf(value) {
    const page = Number(value ?? 1);
    if (!Number.isInteger(page) || page < 1) {
      throw new Error("Parameter 'page' harus berupa bilangan bulat positif.");
    }
    return page;
  }

  async _req(path, body = null, attempt = 0, allowFailure = false) {
    let res;
    try {
      res = await this.client({
        method: body === null ? "GET" : "POST",
        url: path,
        headers: body === null ? this.headers : { ...this.headers, "content-type": "application/json" },
        data: body === null ? undefined : JSON.stringify(body),
      });
    } catch (error) {
      if (attempt < 1) return this._req(path, body, attempt + 1, allowFailure);
      throw new Error(`PiuPiu request failed: ${error.message}`);
    }

    const text = typeof res.data === "string" ? res.data : String(res.data ?? "");
    if (res.status === 403 && text.includes("error code: 1010")) {
      throw new Error("Cloudflare rejected the client signature (error 1010)");
    }
    if (!text) {
      throw new Error(`PiuPiu returned an empty response for ${path}`);
    }

    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(`PiuPiu returned non-JSON for ${path} (HTTP ${res.status})`);
    }

    if (!allowFailure && (res.status < 200 || res.status >= 300 || data?.success === false)) {
      const message = data?.message || data?.error || `PiuPiu HTTP ${res.status}`;
      throw new Error(message);
    }
    return data;
  }

  _num(value) {
    const parsed = Number(value);
    return value === null || value === undefined || value === "" || Number.isNaN(parsed) ? null : parsed;
  }

  _typeName(type) {
    return type === "serie" ? "Serie" : type === "movie" ? "Movie" : type || null;
  }

  _labelName(label) {
    return (
      {
        Ong: "Ongoing",
        Ongoing: "Ongoing",
        End: "Ended",
        Ended: "Ended",
        Mov: "Movie",
        Movie: "Movie",
      }[label] ||
      label ||
      null
    );
  }

  _playIdOf(url) {
    const match = String(url || "").match(/[?&]id=(\d+)/);
    return match ? Number(match[1]) : null;
  }

  _cleanSource(source) {
    if (!source) return null;
    return {
      id: source.id ?? null,
      type: source.type || null,
      typeName: source.type === "embed" ? "Embed" : source.type === "video" ? "Video" : source.type || null,
      url: source.url || null,
      playId: this._playIdOf(source.url),
    };
  }

  _cleanPoster(poster) {
    return {
      id: poster.id ?? null,
      title: poster.title || null,
      type: poster.type || null,
      typeName: this._typeName(poster.type),
      label: this._labelName(poster.label),
      sublabel: poster.sublabel || null,
      year: this._num(poster.year ?? poster.years),
      score: this._num(poster.score ?? poster.rating),
      isOngoing: poster.is_ongoing ?? null,
      image: poster.image || poster.poster_url || null,
      day: poster.day || null,
      totalLikes: poster.total_likes ?? null,
      sources: Array.isArray(poster.sources) ? poster.sources.map((s) => this._cleanSource(s)) : [],
    };
  }

  _cleanGenre(genre) {
    return {
      id: genre.id ?? null,
      name: genre.title || genre.name || null,
      adult: genre.adult ?? false,
    };
  }

  _cleanSection(section) {
    if (!section) return null;
    return {
      id: section.id ?? null,
      name: section.title || null,
      description: section.description || null,
      posters: (section.posters || section.items || []).map((p) => this._cleanPoster(p)),
    };
  }

  _cleanFlashItem(item) {
    return {
      id: item.id ?? null,
      packageId: item.package_id ?? null,
      packageName: item.package_name || item.name || null,
      durationDays: item.duration_days ?? null,
      originalPrice: item.original_price ?? null,
      flashPrice: item.flash_price ?? null,
      discountPercent: item.discount_percent ?? null,
      stockAvailable: item.stock_available ?? null,
      stockTotal: item.stock_total ?? item.stock ?? null,
      sold: item.sold ?? null,
      bonusPoints: item.bonus_points ?? null,
      isAvailable: item.is_available ?? null,
    };
  }

  _cleanFlashSale(sale) {
    if (!sale) return null;
    return {
      id: sale.id ?? null,
      title: sale.title || null,
      description: sale.description || null,
      startTime: sale.start_time || null,
      endTime: sale.end_time || null,
      timeLeftSeconds: sale.time_left_seconds ?? null,
      isLive: sale.is_live ?? null,
      itemsCount: sale.items_count ?? sale.items?.length ?? 0,
      items: (sale.items || []).map((i) => this._cleanFlashItem(i)),
    };
  }

  async _genreNameOf(id) {
    try {
      if (!genreNamesCache) {
        const res = await this.genres();
        if (!res.status) return null;
        genreNamesCache = new Map(res.result.genres.map((g) => [g.id, g.name]));
      }
      return genreNamesCache.get(id) || null;
    } catch {
      genreNamesCache = null;
      return null;
    }
  }

  async home() {
    console.log("[PiuPiu] Menjalankan 'home'...");
    try {
      const data = await this._req("/content/home");
      return {
        status: true,
        result: this._snake({
          flashSale: this._cleanFlashSale(data.flash_sale),
          slides: (data.slides || []).map((slide) => ({
            id: slide.id ?? null,
            title: slide.title || null,
            description: slide.description || null,
            type: slide.type || null,
            image: slide.image || null,
            imageDesktop: slide.imageDesktop || null,
            logo: slide.logo || null,
            poster: slide.poster ? this._cleanPoster(slide.poster) : null,
          })),
          latest: (data.list || []).map((s) => this._cleanSection(s)),
          genreSections: (data.genres || []).map((s) => this._cleanSection(s)),
          genreList: (data.genre_list || []).map((g) => this._cleanGenre(g)),
          customLists: (data.custom_lists || []).map((s) => this._cleanSection(s)),
          upcoming: this._cleanSection(data.upcoming),
        }),
      };
    } catch (e) {
      console.error("[PiuPiu][ERR] home:", e.message);
      return { status: false, result: e.message };
    }
  }

  async search({ q = "", query = "", keyword = "", page = 1 } = {}) {
    console.log("[PiuPiu] Menjalankan 'search'...");
    try {
      const term = String(q || query || keyword || "").trim();
      if (!term) throw new Error("Parameter 'q' (atau 'query') wajib diisi.");
      const currentPage = this._pageOf(page);
      const data = await this._req(`/content/search?q=${encodeURIComponent(term)}&page=${currentPage}`);
      const results = (Array.isArray(data) ? data : []).map((p) => this._cleanPoster(p));
      return {
        status: true,
        result: this._snake({
          query: term,
          page: currentPage,
          count: results.length,
          returned: results.length,
          pageSize: 24,
          hasMore: results.length === 24,
          results,
        }),
      };
    } catch (e) {
      console.error("[PiuPiu][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async suggest({ q = "", query = "", keyword = "" } = {}) {
    console.log("[PiuPiu] Menjalankan 'suggest'...");
    try {
      const term = String(q || query || keyword || "").trim();
      if (!term) throw new Error("Parameter 'q' (atau 'query') wajib diisi.");
      const data = await this._req(`/content/search/suggest?q=${encodeURIComponent(term)}`);
      const found = data.suggestion || null;
      return {
        status: true,
        result: this._snake({
          query: term,
          suggestion: found
            ? {
                id: found.id ?? null,
                title: found.title || null,
                type: found.type || null,
                typeName: this._typeName(found.type),
              }
            : null,
        }),
      };
    } catch (e) {
      console.error("[PiuPiu][ERR] suggest:", e.message);
      return { status: false, result: e.message };
    }
  }

  async details({ id = "", poster_id = "" } = {}) {
    console.log("[PiuPiu] Menjalankan 'details'...");
    try {
      const posterId = this._positiveId(id || poster_id, "poster id");
      const data = await this._req(`/content/details?id=${posterId}`);
      const detail = data.data;
      if (!detail?.poster) throw new Error(data.message || "Poster not found");
      const poster = detail.poster;

      return {
        status: true,
        result: this._snake({
          id: poster.id ?? posterId,
          title: poster.title || null,
          type: poster.type || null,
          typeName: this._typeName(poster.type),
          label: this._labelName(poster.label),
          sublabel: poster.sublabel || null,
          description: poster.description || null,
          year: this._num(poster.year),
          imdb: this._num(poster.imdb),
          rating: this._num(poster.rating),
          duration: poster.duration || null,
          classification: poster.classification || null,
          created: poster.created || null,
          poster: poster.poster_url || null,
          cover: poster.cover_url || null,
          coverDesktop: poster.cover_url_desktop || null,
          trailerId: poster.trailer_id ?? null,
          logo: poster.logo_url || null,
          earlyAccess: {
            isEarlyAccess: poster.early_access ?? false,
            since: poster.early_access_since || null,
            hours: poster.early_access_hours ?? null,
          },
          genres: (detail.genres || []).map((g) => this._cleanGenre(g)),
          actors: (detail.actors || []).map((actor) => ({
            roleId: actor.role_id ?? null,
            actorId: actor.actor_id ?? null,
            actorName: actor.name || null,
            character: actor.character || null,
            photo: actor.photo_url || null,
          })),
          characters: (detail.characters || []).map((ch) => ({
            roleId: ch.role_id ?? null,
            characterId: ch.character_id ?? null,
            name: ch.name || null,
            role: ch.role || null,
            about: ch.about || null,
            age: ch.age || null,
            height: ch.height || null,
            hairColor: ch.hair_color || null,
            photo: ch.photo_url || null,
          })),
          seasons: (detail.seasons || []).map((s) => ({
            id: s.id ?? null,
            name: s.title || null,
            position: s.position ?? null,
          })),
          movieSource: this._cleanSource(detail.movie_source),
          similar: (detail.similar || []).map((p) => this._cleanPoster(p)),
          rev: detail.rev || null,
        }),
      };
    } catch (e) {
      console.error("[PiuPiu][ERR] details:", e.message);
      return { status: false, result: e.message };
    }
  }

  async season({ id = "", season_id = "" } = {}) {
    console.log("[PiuPiu] Menjalankan 'season'...");
    try {
      const seasonId = this._positiveId(id || season_id, "season id");
      const data = await this._req(`/content/season?id=${seasonId}`);
      const episodes = (data.data || []).map((ep) => ({
        id: ep.id ?? null,
        title: ep.title || null,
        created: ep.created || null,
        sources: (ep.sources || []).map((s) => this._cleanSource(s)),
      }));
      return {
        status: true,
        result: this._snake({ seasonId, episodeCount: episodes.length, episodes }),
      };
    } catch (e) {
      console.error("[PiuPiu][ERR] season:", e.message);
      return { status: false, result: e.message };
    }
  }

  async genres() {
    console.log("[PiuPiu] Menjalankan 'genres'...");
    try {
      const data = await this._req("/content/genres");
      const list = (Array.isArray(data) ? data : []).map((g) => this._cleanGenre(g));
      genreNamesCache = new Map(list.map((g) => [g.id, g.name]));
      return {
        status: true,
        result: this._snake({ count: list.length, genres: list }),
      };
    } catch (e) {
      console.error("[PiuPiu][ERR] genres:", e.message);
      return { status: false, result: e.message };
    }
  }

  async genre({ id = "", genre_id = "", page = 1 } = {}) {
    console.log("[PiuPiu] Menjalankan 'genre'...");
    try {
      const genreId = this._positiveId(id || genre_id, "genre id");
      const currentPage = this._pageOf(page);
      const [data, genreName] = await Promise.all([
        this._req(`/content/genre?id=${genreId}&page=${currentPage}`),
        this._genreNameOf(genreId),
      ]);
      const results = (Array.isArray(data) ? data : []).map((p) => this._cleanPoster(p));
      return {
        status: true,
        result: this._snake({
          genreId,
          genreName,
          page: currentPage,
          count: results.length,
          returned: results.length,
          pageSize: 24,
          hasMore: results.length === 24,
          results,
        }),
      };
    } catch (e) {
      console.error("[PiuPiu][ERR] genre:", e.message);
      return { status: false, result: e.message };
    }
  }

  async list({ genre_id = null, genreId = null, id = null, page = 1, order = null, q = null, query = null, mode = null } = {}) {
    console.log("[PiuPiu] Menjalankan 'list'...");
    try {
      const currentPage = this._pageOf(page);
      const cleanOrder = order === null || order === undefined || order === "" ? null : String(order).toLowerCase();
      if (cleanOrder !== null && !["asc", "desc"].includes(cleanOrder)) {
        throw new Error('Parameter "order" harus "asc" atau "desc".');
      }
      const cleanMode = mode === null || mode === undefined || mode === "" ? null : String(mode).toLowerCase();
      if (cleanMode !== null && !["serie", "movie"].includes(cleanMode)) {
        throw new Error('Parameter "mode" harus "serie" atau "movie".');
      }

      const term = String(q || query || "").trim() || null;
      const params = new URLSearchParams({ page: String(currentPage) });

      let cleanGenreId = null;
      const rawGid = genre_id ?? genreId ?? id;
      if (rawGid !== null && rawGid !== undefined && rawGid !== "") {
        cleanGenreId = this._positiveId(rawGid, "genre id");
        params.set("id", String(cleanGenreId));
      }
      if (cleanMode) params.set("mode", cleanMode);
      if (term) params.set("q", term);
      if (cleanOrder) params.set("order", cleanOrder);

      const [data, genreName] = await Promise.all([
        this._req(`/content/list?${params}`),
        cleanGenreId ? this._genreNameOf(cleanGenreId) : Promise.resolve(null),
      ]);
      const results = (data.data || []).map((p) => this._cleanPoster(p));

      return {
        status: true,
        result: this._snake({
          genreId: cleanGenreId,
          genreName,
          mode: cleanMode,
          modeName: cleanMode === "movie" ? "Movie" : cleanMode === "serie" ? "Serie" : null,
          query: term,
          page: currentPage,
          order: cleanOrder || "desc",
          count: data.count ?? results.length,
          returned: results.length,
          pageSize: 45,
          hasMore: results.length === 45,
          filter: data.filter || null,
          results,
        }),
      };
    } catch (e) {
      console.error("[PiuPiu][ERR] list:", e.message);
      return { status: false, result: e.message };
    }
  }

  async jadwal({ day = null, page = 1 } = {}) {
    console.log("[PiuPiu] Menjalankan 'jadwal'...");
    try {
      const currentPage = this._pageOf(page);
      const params = new URLSearchParams({ page: String(currentPage) });
      let cleanDay = null;
      if (day !== null && day !== undefined && day !== "") {
        cleanDay = String(day).trim().toLowerCase();
        if (!DAYS.includes(cleanDay)) {
          throw new Error(`Parameter 'day' harus salah satu dari: ${DAYS.join(", ")}`);
        }
        params.set("day", cleanDay);
      }

      const data = await this._req(`/content/jadwal?${params}`);
      const results = (Array.isArray(data) ? data : []).map((p) => this._cleanPoster(p));
      return {
        status: true,
        result: this._snake({
          day: cleanDay ? cleanDay[0].toUpperCase() + cleanDay.slice(1) : null,
          page: currentPage,
          count: results.length,
          returned: results.length,
          pageSize: 24,
          hasMore: results.length === 24,
          results,
        }),
      };
    } catch (e) {
      console.error("[PiuPiu][ERR] jadwal:", e.message);
      return { status: false, result: e.message };
    }
  }

  async actor({ id = "", slug = "", q = "" } = {}) {
    console.log("[PiuPiu] Menjalankan 'actor'...");
    try {
      const idOrSlug = String(id || slug || q || "").trim();
      const numeric = Number(idOrSlug);
      const byId = Number.isInteger(numeric) && numeric > 0 && idOrSlug === String(numeric);
      const cleanSlug = byId ? null : idOrSlug.toLowerCase();
      if (!byId && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanSlug)) {
        throw new Error("Parameter 'id' atau 'slug' actor wajib valid.");
      }

      const data = await this._req(
        byId ? `/content/actor?id=${numeric}` : `/content/actor?slug=${encodeURIComponent(cleanSlug)}`
      );
      const person = data.data?.actor;
      if (!person) throw new Error(data.message || "Actor not found");

      const cleanFilmo = (items) =>
        (items || []).map((item) => ({
          ...this._cleanPoster(item),
          role: item.role || null,
        }));
      const filmography = cleanFilmo(data.data?.filmografi?.all);
      const filmographySerie = cleanFilmo(data.data?.filmografi?.serie);
      const filmographyMovie = cleanFilmo(data.data?.filmografi?.movie);

      return {
        status: true,
        result: this._snake({
          id: person.id ?? (byId ? numeric : null),
          name: person.name || null,
          born: person.born || null,
          height: person.height || null,
          type: person.type || null,
          bio: person.bio || null,
          slug: person.slug || cleanSlug,
          photo: person.photo_url || null,
          filmographyCount: filmography.length,
          filmographyCounts: {
            all: filmography.length,
            serie: filmographySerie.length,
            movie: filmographyMovie.length,
          },
          filmography,
          filmographySerie,
          filmographyMovie,
        }),
      };
    } catch (e) {
      console.error("[PiuPiu][ERR] actor:", e.message);
      return { status: false, result: e.message };
    }
  }

  async status({ id = "", poster_id = "" } = {}) {
    console.log("[PiuPiu] Menjalankan 'status'...");
    try {
      const posterId = this._positiveId(id || poster_id, "poster id");
      const data = await this._req(`/content/status?id=${posterId}`, null, 0, true);
      return {
        status: true,
        result: this._snake({
          posterId,
          found: data.success === true,
          label: this._labelName(data.label),
          lastEpisodeId: data.last_episode_id ?? null,
          lastEpisodeTitle: data.last_episode_title || null,
          seasonId: data.season_id ?? null,
          seasonTitle: data.season_title || null,
          rev: data.rev || null,
        }),
      };
    } catch (e) {
      console.error("[PiuPiu][ERR] status:", e.message);
      return { status: false, result: e.message };
    }
  }

  async spill({ token = "", text = "", q = "" } = {}) {
    console.log("[PiuPiu] Menjalankan 'spill'...");
    try {
      const raw = String(token || text || q || "").trim();
      const match = raw.match(/\[spill:(\d+)(?::s:(\d+))?(?::ep:(\d+))?\]/);
      if (!match) {
        throw new Error("Format token harus [spill:<posterId>[:s:<seasonId>][:ep:<episodeId>]]");
      }
      const posterId = Number(match[1]);
      const seasonId = match[2] ? Number(match[2]) : null;
      const episodeId = match[3] ? Number(match[3]) : null;

      const detRes = await this.details({ id: posterId });
      if (!detRes.status) return detRes;
      const seaRes = seasonId ? await this.season({ id: seasonId }) : null;
      if (seaRes && !seaRes.status) return seaRes;

      const seasonData = seaRes?.result || null;
      return {
        status: true,
        result: this._snake({
          posterId,
          seasonId,
          episodeId,
          details: detRes.result,
          season: seasonData,
          episode:
            seasonData && episodeId
              ? seasonData.episodes.find((ep) => ep.id === episodeId) || null
              : null,
        }),
      };
    } catch (e) {
      console.error("[PiuPiu][ERR] spill:", e.message);
      return { status: false, result: e.message };
    }
  }

  async stream({ id = "", play_id = "", url = "" } = {}) {
    console.log("[PiuPiu] Menjalankan 'stream'...");
    try {
      const raw = play_id || id || url;
      const extracted = typeof raw === "string" && raw.includes("id=") ? this._playIdOf(raw) : raw;
      const playId = this._positiveId(extracted, "stream play id");

      const data = await this._req(`/stream/play?id=${playId}`);
      const entry = data.Source?.[0] || {};
      const serverNames = [
        ...new Set([...Object.keys(entry.server?.play || {}), ...Object.keys(entry.server?.download || {})]),
      ];

      const cleanQualities = (qualities) =>
        Object.entries(qualities || {}).map(([quality, item]) => ({
          quality,
          qualityName: quality ? quality.toUpperCase() : null,
          url: item?.url || null,
          size: item?.size || null,
        }));

      const servers = serverNames.map((name) => ({
        name,
        serverName: name.replace(/^server(\d+)$/i, "Server $1"),
        play: cleanQualities(entry.server?.play?.[name]),
        download: cleanQualities(entry.server?.download?.[name]),
      }));

      if (!servers.some((s) => s.play.length || s.download.length)) {
        throw new Error("No stream source for this id");
      }

      return {
        status: true,
        result: this._snake({
          playId,
          servers,
          subtitles: Object.entries(entry.subtitles || {}).map(([language, subUrl]) => ({ language, url: subUrl })),
          learn: entry.learn
            ? {
                sourceId: entry.learn.source_id ?? null,
                language: entry.learn.language || null,
                subtitleName: entry.learn.subtitle_name || null,
                translationName: entry.learn.translation_name || null,
                available: entry.learn.available ?? null,
              }
            : null,
          alternatives: entry.alternatives ?? null,
        }),
      };
    } catch (e) {
      console.error("[PiuPiu][ERR] stream:", e.message);
      return { status: false, result: e.message };
    }
  }

  async packages() {
    console.log("[PiuPiu] Menjalankan 'packages'...");
    try {
      const data = await this._req("/subscription/packages");
      const list = (data.data?.packages || []).map((item) => ({
        id: item.id ?? null,
        name: item.name || null,
        durationDays: item.duration_days ?? null,
        durationText: item.duration_text || null,
        price: item.price ?? null,
        priceFormatted: item.price_formatted || null,
        pricePerDay: item.price_per_day ?? null,
        bonusPoints: item.bonus_points ?? null,
        status: item.status || null,
        currency: "IDR",
        createdAt: item.created_at || null,
      }));
      return { status: true, result: this._snake({ total: data.data?.total ?? list.length, packages: list }) };
    } catch (e) {
      console.error("[PiuPiu][ERR] packages:", e.message);
      return { status: false, result: e.message };
    }
  }

  async flashSales() {
    console.log("[PiuPiu] Menjalankan 'flash_sales'...");
    try {
      const data = await this._req("/subscription/flash_sales");
      const list = (data.data?.flash_sales || []).map((s) => this._cleanFlashSale(s));
      return { status: true, result: this._snake({ total: data.data?.total ?? list.length, flashSales: list }) };
    } catch (e) {
      console.error("[PiuPiu][ERR] flash_sales:", e.message);
      return { status: false, result: e.message };
    }
  }

  _cleanBoardUser(user) {
    return {
      rank: user.rank ?? null,
      userId: user.user_id ?? user.id ?? null,
      name: user.name || null,
      image: user.image || user.avatar || null,
      badge: user.badge || null,
      xp: user.xp ?? user.xp_bulanan ?? null,
      giftCount: user.gift_count ?? null,
      isPremium: user.is_premium ?? null,
    };
  }

  _cleanBoardEntry(type, entry) {
    if (type === "relations") {
      return {
        rank: entry.rank ?? null,
        type: entry.type || null,
        label: entry.label || null,
        totalXp: entry.total_xp ?? null,
        days: entry.days ?? null,
        acceptedAt: entry.accepted_at || null,
        userA: entry.user_a ? this._cleanBoardUser(entry.user_a) : null,
        userB: entry.user_b ? this._cleanBoardUser(entry.user_b) : null,
      };
    }
    if (type === "squads") {
      return {
        rank: entry.rank ?? null,
        squadId: entry.squad_id ?? null,
        name: entry.name || null,
        icon: entry.icon_url || null,
        memberCount: entry.member_count ?? null,
        xp: entry.xp ?? null,
      };
    }
    return this._cleanBoardUser(entry);
  }

  async leaderboard() {
    console.log("[PiuPiu] Menjalankan 'leaderboard'...");
    try {
      const data = await this._req("/user/leaderboard");
      const users = (data.data?.list || []).map((user) => ({
        rank: user.rank ?? null,
        userId: user.id ?? null,
        name: user.name || null,
        monthlyXp: user.xp_bulanan ?? null,
        progress: user.progress ?? null,
        avatar: user.avatar || null,
      }));
      return { status: true, result: this._snake({ title: data.title || null, count: users.length, users }) };
    } catch (e) {
      console.error("[PiuPiu][ERR] leaderboard:", e.message);
      return { status: false, result: e.message };
    }
  }

  async topBoard({ type = "leaderboard", limit = 50 } = {}) {
    console.log("[PiuPiu] Menjalankan 'top_board'...");
    try {
      const cleanType = String(type || "leaderboard").trim();
      if (!BOARD_TYPES[cleanType]) {
        throw new Error(`type harus salah satu dari: ${Object.keys(BOARD_TYPES).join(", ")}`);
      }
      const cleanLimit = this._positiveId(limit, "limit");
      const data = await this._req(`/user/top-board?type=${cleanType}&limit=${cleanLimit}`);
      const entries = (data.data || []).map((e) => this._cleanBoardEntry(cleanType, e));
      return {
        status: true,
        result: this._snake({
          type: cleanType,
          typeName: BOARD_TYPES[cleanType],
          limit: cleanLimit,
          count: entries.length,
          entries,
        }),
      };
    } catch (e) {
      console.error("[PiuPiu][ERR] top_board:", e.message);
      return { status: false, result: e.message };
    }
  }

  async topBoards() {
    console.log("[PiuPiu] Menjalankan 'top_boards'...");
    try {
      const data = await this._req("/user/top-boards");
      const boards = Object.fromEntries(
        Object.keys(BOARD_TYPES).map((t) => [t, (data.data?.[t] || []).map((e) => this._cleanBoardEntry(t, e))])
      );
      return {
        status: true,
        result: this._snake({
          ...boards,
          counts: Object.fromEntries(Object.entries(boards).map(([t, entries]) => [t, entries.length])),
        }),
      };
    } catch (e) {
      console.error("[PiuPiu][ERR] top_boards:", e.message);
      return { status: false, result: e.message };
    }
  }

  async topBoardRewards({ type = "leaderboard" } = {}) {
    console.log("[PiuPiu] Menjalankan 'top_board_rewards'...");
    try {
      const cleanType = String(type || "leaderboard").trim();
      if (!BOARD_TYPES[cleanType]) {
        throw new Error(`type harus salah satu dari: ${Object.keys(BOARD_TYPES).join(", ")}`);
      }
      const data = await this._req(`/user/top-board/rewards?type=${cleanType}`);
      return {
        status: true,
        result: this._snake({
          type: cleanType,
          typeName: BOARD_TYPES[cleanType],
          rewards: (data.data || []).map((r) => ({
            id: r.id ?? null,
            name: r.name || null,
            image: r.image_url || null,
            requirement: r.requirement || null,
            note: r.note || null,
            premiumOnly: r.premium_only ?? null,
            maxClaims: r.max_claims ?? null,
            totalClaimed: r.total_claimed ?? null,
          })),
          prizes: data.prizes || [],
        }),
      };
    } catch (e) {
      console.error("[PiuPiu][ERR] top_board_rewards:", e.message);
      return { status: false, result: e.message };
    }
  }

  async badges({ user_id = "", userId = "", id = "" } = {}) {
    console.log("[PiuPiu] Menjalankan 'badges'...");
    try {
      const uid = this._positiveId(user_id || userId || id, "user id");
      const data = await this._req(`/user/badges?user_id=${uid}`);
      const list = (data.badges || []).map((b) => ({
        id: b.id ?? null,
        name: b.name || null,
        image: b.image_url || null,
        premiumOnly: b.premium_only ?? null,
        ruleType: b.rule_type || null,
        ruleValue: b.rule_value ?? null,
        locked: b.locked ?? null,
        maxClaims: b.max_claims ?? null,
        totalClaimed: b.total_claimed ?? null,
        exhausted: b.exhausted ?? null,
        progress: b.progress || null,
        requirement: b.requirement || null,
        pricePoints: b.price_points ?? null,
        priceRupiah: b.price_rupiah ?? null,
      }));
      return {
        status: true,
        result: this._snake({
          userId: uid,
          count: list.length,
          unlocked: list.filter((b) => b.locked === false).length,
          badges: list,
        }),
      };
    } catch (e) {
      console.error("[PiuPiu][ERR] badges:", e.message);
      return { status: false, result: e.message };
    }
  }

  async remote() {
    console.log("[PiuPiu] Menjalankan 'remote'...");
    try {
      const data = await this._req(`/control/remote?package_name=${PACKAGE_NAME}`);
      const values = (data.values || []).map((item) => {
        const safe = SAFE_REMOTE.has(item.name);
        return {
          name: item.name,
          value: safe ? item.value ?? null : null,
          present:
            item.value !== null &&
            item.value !== undefined &&
            item.value !== "" &&
            !(Array.isArray(item.value) && item.value.length === 0),
          redacted: !safe,
        };
      });
      return {
        status: true,
        result: this._snake({
          packageName: PACKAGE_NAME,
          count: values.length,
          values,
          config: Object.fromEntries(values.filter((i) => !i.redacted).map((i) => [i.name, i.value])),
        }),
      };
    } catch (e) {
      console.error("[PiuPiu][ERR] remote:", e.message);
      return { status: false, result: e.message };
    }
  }

  async _controlList(kind) {
    try {
      const data = await this._req(`/control/${kind}`, { action: "list" });
      const items = (data.data || []).map((item) => ({
        id: item.id ?? null,
        title: item.title || null,
        excerpt: item.excerpt || null,
        publishDate: item.publish_date || null,
        publishDateFormatted: item.publish_date_formatted || null,
      }));
      return { status: true, result: this._snake({ count: items.length, items }) };
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  async _controlDetail(kind, id) {
    try {
      const itemId = this._positiveId(id, `${kind} id`);
      const data = await this._req(`/control/${kind}`, { action: "detail", id: itemId });
      const item = data.data || {};
      return {
        status: true,
        result: this._snake({
          id: item.id ?? itemId,
          title: item.title || null,
          contentHtml: item.content || null,
          publishDate: item.publish_date || null,
          publishDateFormatted: item.publish_date_formatted || null,
        }),
      };
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  events() {
    return this._controlList("event");
  }

  eventDetail({ id = "" } = {}) {
    return this._controlDetail("event", id);
  }

  info() {
    return this._controlList("info");
  }

  infoDetail({ id = "" } = {}) {
    return this._controlDetail("info", id);
  }

  async learnLanguages() {
    console.log("[PiuPiu] Menjalankan 'learn_languages'...");
    try {
      const data = await this._req("/learn/languages");
      const payload = data.data || {};
      const languages = (payload.languages || []).map((l) => ({
        code: l.code || null,
        name: l.name || null,
        nativeName: l.native_name || null,
        flag: l.flag || null,
        subtitleName: l.subtitle_name || null,
        readingName: l.reading_name || null,
        ttsLocale: l.tts_locale || null,
      }));
      const games = (payload.games || []).map((g) => ({
        mode: g.mode || null,
        title: g.title || null,
        description: g.desc || null,
        usesTts: g.tts ?? null,
        usesMic: g.mic ?? null,
      }));
      const guide = (payload.guide || []).map((s) => ({
        key: s.key || null,
        icon: s.icon || null,
        title: s.title || null,
        body: s.body || null,
        action: s.action || null,
      }));
      const plans = (payload.plans || []).map((p) => ({
        feature: p.feature || null,
        name: p.name || null,
        free: p.free || null,
        premium: p.premium || null,
      }));
      return {
        status: true,
        result: this._snake({
          counts: { languages: languages.length, games: games.length, guide: guide.length, plans: plans.length },
          languages,
          games,
          guide,
          plans,
        }),
      };
    } catch (e) {
      console.error("[PiuPiu][ERR] learn_languages:", e.message);
      return { status: false, result: e.message };
    }
  }

  _premiumActive(premiumUntil) {
    const match = String(premiumUntil || "").match(/^(\d{2})-(\d{2})-(\d{4})$/);
    if (!match) return Boolean(premiumUntil);
    return new Date(`${match[3]}-${match[2]}-${match[1]}T23:59:59Z`).getTime() >= Date.now();
  }

  _cleanPartner(partner) {
    if (!partner) return null;
    if (typeof partner !== "object") return { userId: null, name: String(partner), avatar: null };
    return {
      userId: partner.user_id ?? partner.id ?? null,
      name: partner.name || partner.nama || null,
      avatar: partner.image || partner.avatar || null,
    };
  }

  async profile({ user_id = "", userId = "", id = "" } = {}) {
    console.log("[PiuPiu] Menjalankan 'profile'...");
    try {
      const uid = this._positiveId(user_id || userId || id, "user id");
      const data = await this._req(`/user/profile?user_id=${uid}`);
      const user = data.values;
      if (!user || Array.isArray(user)) throw new Error(data.message || "User not found");

      const isPrivate = user.is_private ?? false;
      const premiumUntil = user.premium || null;

      return {
        status: true,
        result: this._snake({
          userId: uid,
          name: user.nama || null,
          avatar: user.image || null,
          cover: isPrivate ? null : user.bgcover || null,
          createdAt: isPrivate ? null : user.created || null,
          xp: user.xp ?? null,
          level: user.level ?? null,
          watchCount: isPrivate ? null : user.menonton ?? null,
          commentCount: isPrivate ? null : user.komentar ?? null,
          favoriteCount: isPrivate ? null : user.favorit ?? null,
          isPremium: isPrivate ? null : this._premiumActive(premiumUntil),
          verified: user.verified ?? null,
          badge: user.badge || null,
          partner: isPrivate ? null : this._cleanPartner(user.partner),
          isPrivate,
          relations: isPrivate
            ? []
            : (user.relations || [])
                .filter((rel) => rel.show_on_profile !== false)
                .map((rel) => ({
                  relationshipId: rel.relationship_id ?? null,
                  userId: rel.user_id ?? null,
                  name: rel.name || null,
                  avatar: rel.image || null,
                  badge: rel.badge || null,
                  type: rel.type || null,
                  label: rel.label || null,
                  since: rel.since || null,
                  days: rel.days ?? null,
                  isPremium: rel.is_premium ?? null,
                  showOnProfile: rel.show_on_profile ?? null,
                })),
        }),
      };
    } catch (e) {
      console.error("[PiuPiu][ERR] profile:", e.message);
      return { status: false, result: e.message };
    }
  }

  async achievements({ user_id = "", userId = "", id = "" } = {}) {
    console.log("[PiuPiu] Menjalankan 'achievements'...");
    try {
      const uid = this._positiveId(user_id || userId || id, "user id");
      const data = await this._req(`/user/achievements?user_id=${uid}`);
      const payload = data.data || {};
      const frames = (payload.frames || []).map((f) => ({
        id: f.id ?? null,
        name: f.name || null,
        image: f.image_url || null,
        source: f.source || null,
        requirement: f.requirement || null,
        equipped: f.equipped ?? null,
        obtainedAt: f.obtained_at || null,
      }));
      const boards = (payload.boards || []).map((b) => ({
        board: b.board || null,
        boardName: BOARD_TYPES[b.board] || b.title || null,
        title: b.title || null,
        bestRank: b.best_rank ?? null,
        currentRank: b.current_rank ?? null,
        months: b.months ?? null,
        history: (b.history || []).map((entry) => ({
          period: entry.period || null,
          rank: entry.rank ?? null,
        })),
      }));

      return {
        status: true,
        result: this._snake({
          userId: uid,
          role: payload.role || null,
          counts: { frames: frames.length, boards: boards.length },
          frames,
          boards,
        }),
      };
    } catch (e) {
      console.error("[PiuPiu][ERR] achievements:", e.message);
      return { status: false, result: e.message };
    }
  }

  async roomList() {
    console.log("[PiuPiu] Menjalankan 'room_list'...");
    try {
      const data = await this._req("/user/room?action=list");
      const rooms = (data.rooms || [])
        .filter((room) => room.room_type === "public")
        .map((room) => ({
          roomId: room.room_id ?? null,
          roomCode: room.room_code || null,
          roomType: room.room_type || null,
          roomTypeName:
            room.room_type === "public" ? "Public" : room.room_type === "private" ? "Private" : room.room_type || null,
          posterTitle: room.poster_title || null,
          posterImage: room.poster_image || null,
          posterType: room.poster_type || null,
          posterTypeName: this._typeName(room.poster_type),
          tmdbId: room.tmdb_id ?? null,
          seasonTitle: room.season_title || null,
          episodeTitle: room.episode_title || null,
          episodeExternal: room.episode_external ?? null,
          creatorName: room.creator_name || null,
          maxParticipants: room.max_participants ?? null,
          currentParticipants: room.current_participants ?? null,
          createdAt: room.created_at || null,
        }));
      return { status: true, result: this._snake({ count: rooms.length, rooms }) };
    } catch (e) {
      console.error("[PiuPiu][ERR] room_list:", e.message);
      return { status: false, result: e.message };
    }
  }

  _cleanChat(chat) {
    if (!chat) return null;
    return {
      id: chat.id ?? null,
      userId: chat.user_id ?? null,
      name: chat.name || null,
      image: chat.image || null,
      message: chat.message || null,
      level: chat.level ?? null,
      verified: chat.verified ?? null,
      created: chat.created || null,
      createdRaw: chat.created_raw || null,
      totalReactions: chat.total_reactions ?? null,
      reactions: chat.reactions ?? null,
      parentChatId: chat.parent_chat_id ?? null,
      replyTo: chat.reply_to ? this._cleanChat(chat.reply_to) : null,
      isPinned: chat.is_pinned ?? null,
    };
  }

  async livechat({ page = 1 } = {}) {
    console.log("[PiuPiu] Menjalankan 'livechat'...");
    try {
      const currentPage = this._pageOf(page);
      const data = await this._req(`/user/livechat?page=${currentPage}`);
      const messages = (data.data || []).map((c) => this._cleanChat(c));
      const pagination = data.pagination || {};
      return {
        status: true,
        result: this._snake({
          page: pagination.current_page ?? currentPage,
          perPage: pagination.per_page ?? messages.length,
          totalMessages: pagination.total_messages ?? null,
          totalPages: pagination.total_pages ?? null,
          hasMore: pagination.has_more ?? false,
          serverTime: data.server_time || null,
          count: messages.length,
          messages,
        }),
      };
    } catch (e) {
      console.error("[PiuPiu][ERR] livechat:", e.message);
      return { status: false, result: e.message };
    }
  }

  async stickers() {
    console.log("[PiuPiu] Menjalankan 'stickers'...");
    try {
      const data = await this._req("/action/stiker");
      const list = (data.data || []).map((s) => ({
        id: s.id ?? null,
        name: s.name || null,
        fileUrl: s.file_url || null,
        category: s.category || null,
      }));
      return { status: true, result: this._snake({ count: list.length, stickers: list }) };
    } catch (e) {
      console.error("[PiuPiu][ERR] stickers:", e.message);
      return { status: false, result: e.message };
    }
  }

  async bgCovers() {
    console.log("[PiuPiu] Menjalankan 'bg_covers'...");
    try {
      const data = await this._req("/user/bgcovers");
      const covers = (data.covers || []).filter((c) => typeof c === "string");
      return { status: true, result: this._snake({ count: covers.length, covers }) };
    } catch (e) {
      console.error("[PiuPiu][ERR] bg_covers:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "piupiu",
  aliases: ["piupiu_intl", "piupiu_v3"],
  description: "PiuPiu Anime & Donghua API v3 (sumber: go.dashbursanime.my.id)",
  category: "anime",
  example: "/api/anime/piupiu?action=search&q=naruto&page=1",
  required: ["action"],
  options: {
    action: [
      "home",
      "search",
      "suggest",
      "details",
      "season",
      "genres",
      "genre",
      "list",
      "jadwal",
      "actor",
      "status",
      "spill",
      "stream",
      "packages",
      "flash_sales",
      "leaderboard",
      "top_board",
      "top_boards",
      "top_board_rewards",
      "badges",
      "remote",
      "events",
      "event_detail",
      "info",
      "info_detail",
      "learn_languages",
      "profile",
      "achievements",
      "room_list",
      "livechat",
      "stickers",
      "bg_covers",
    ],
  },
  methods: ["GET", "POST"],
  path: "/api/anime/piupiu",
  async execute({ action, req, res, ...params }) {
    const valid = [
      "home",
      "search",
      "suggest",
      "details",
      "season",
      "genres",
      "genre",
      "list",
      "jadwal",
      "actor",
      "status",
      "spill",
      "stream",
      "packages",
      "flash_sales",
      "leaderboard",
      "top_board",
      "top_boards",
      "top_board_rewards",
      "badges",
      "remote",
      "events",
      "event_detail",
      "info",
      "info_detail",
      "learn_languages",
      "profile",
      "achievements",
      "room_list",
      "livechat",
      "stickers",
      "bg_covers",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new PiuPiu();
    try {
      let response;
      switch (action) {
        case "home":
          response = await api.home();
          break;
        case "search":
          response = await api.search(params);
          break;
        case "suggest":
          response = await api.suggest(params);
          break;
        case "details":
        case "detail":
          response = await api.details(params);
          break;
        case "season":
        case "episodes":
          response = await api.season(params);
          break;
        case "genres":
          response = await api.genres();
          break;
        case "genre":
          response = await api.genre(params);
          break;
        case "list":
          response = await api.list(params);
          break;
        case "jadwal":
        case "schedule":
          response = await api.jadwal(params);
          break;
        case "actor":
          response = await api.actor(params);
          break;
        case "status":
          response = await api.status(params);
          break;
        case "spill":
          response = await api.spill(params);
          break;
        case "stream":
          response = await api.stream(params);
          break;
        case "packages":
          response = await api.packages();
          break;
        case "flash_sales":
          response = await api.flashSales();
          break;
        case "leaderboard":
          response = await api.leaderboard();
          break;
        case "top_board":
          response = await api.topBoard(params);
          break;
        case "top_boards":
          response = await api.topBoards();
          break;
        case "top_board_rewards":
          response = await api.topBoardRewards(params);
          break;
        case "badges":
          response = await api.badges(params);
          break;
        case "remote":
          response = await api.remote();
          break;
        case "events":
          response = await api.events();
          break;
        case "event_detail":
          response = await api.eventDetail(params);
          break;
        case "info":
          response = await api.info();
          break;
        case "info_detail":
          response = await api.infoDetail(params);
          break;
        case "learn_languages":
          response = await api.learnLanguages();
          break;
        case "profile":
          response = await api.profile(params);
          break;
        case "achievements":
          response = await api.achievements(params);
          break;
        case "room_list":
        case "rooms":
          response = await api.roomList();
          break;
        case "livechat":
          response = await api.livechat(params);
          break;
        case "stickers":
          response = await api.stickers();
          break;
        case "bg_covers":
          response = await api.bgCovers();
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