import axios from "axios";

const BASE = "https://www.kuroanime.net";
const API = `${BASE}/api`;
const ANILIST = "https://graphql.anilist.co";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const APP_HEADER = "kuro-app-2026";
const HEADERS = { "user-agent": UA, accept: "application/json" };

const GENRES = [
  "Action", "Adventure", "Comedy", "Drama", "Ecchi", "Fantasy", "Horror",
  "Mahou Shoujo", "Mecha", "Music", "Mystery", "Psychological", "Romance",
  "Sci-Fi", "Slice of Life", "Sports", "Supernatural", "Thriller",
];
const FORMATS = ["TV", "MOVIE", "ONA", "OVA", "SPECIAL", "TV_SHORT"];
const STATUSES = ["RELEASING", "FINISHED", "NOT_YET_RELEASED"];
const SEASONS = ["WINTER", "SPRING", "SUMMER", "FALL"];
const SORTS = [
  "POPULARITY_DESC", "TRENDING_DESC", "SCORE_DESC", "START_DATE_DESC",
  "FAVOURITES_DESC", "UPDATED_AT_DESC", "START_DATE", "SEARCH_MATCH",
];
const TAG_NOT_IN = ["Boys' Love", "Yaoi", "Yuri", "Shoujo Ai", "Shounen Ai", "Erotica"];
const BROWSE_KINDS = {
  trending: { label: "Trending Now", sort: "TRENDING_DESC" },
  popular: { label: "Most Popular", sort: "POPULARITY_DESC" },
  latest: { label: "Latest Episodes", status: "RELEASING", sort: "UPDATED_AT_DESC" },
  airing: { label: "Airing / Ongoing", status: "RELEASING", sort: "POPULARITY_DESC" },
  completed: { label: "Completed", status: "FINISHED", sort: "POPULARITY_DESC" },
  top: { label: "Top Rated", sort: "SCORE_DESC" },
  upcoming: { label: "Coming Soon", status: "NOT_YET_RELEASED", sort: "START_DATE" },
  movies: { label: "Movies", format: "MOVIE", sort: "POPULARITY_DESC" },
};
const MEDIA_FIELDS =
  "id idMal title { romaji english native } synonyms coverImage { large extraLarge } bannerImage description(asHtml: false) genres status season seasonYear episodes averageScore format duration countryOfOrigin startDate { year month day } studios(isMain: true) { nodes { name } } nextAiringEpisode { episode airingAt } trailer { id site thumbnail }";

const MANGA_SOURCES = [
  { id: "mangaplus", name: "MangaPlus", prefix: "mp:", plane: "/api/manga/mplus", status: "LIVE" },
  { id: "azora", name: "AzoraMoon (Arabic manhwa)", prefix: "azora:", plane: "/api/manga/azora", status: "LIVE_BROWSE_SEARCH_DETAIL_CHAPTERS_PAGES_AUTH_GATED_401" },
  { id: "webtoon", name: "Webtoon", prefix: "wt:", plane: "/api/manga/wt", status: "LIVE" },
  { id: "mangadex", name: "MangaDex", prefix: "mdx:", plane: "/api/manga/mdx", status: "LIVE" },
  { id: "reimanga", name: "ReiManga", prefix: "rei:", plane: "/api/manga/rei", status: "LIVE" },
  { id: "webtoonclub", name: "WebtoonClub", prefix: "wtc:", plane: "/api/manga/wtc", status: "UPSTREAM_502" },
  { id: "mangadar", name: "MangaDar (Arabic)", prefix: "d:", plane: "/api/manga/mangadar", status: "UPSTREAM_BLOCKED_403" },
  { id: "asq", name: "3asq (Arabic)", prefix: "s:", plane: "/api/manga/asq", status: "LIVE" },
  { id: "rawkuma", name: "RawKuma (raws)", prefix: "r:", plane: "/api/manga/rawkuma", status: "LIVE" },
  { id: "nihonkuni", name: "Nihonkuni (raws)", prefix: "n:", plane: "/api/manga/nihon", status: "LIVE" },
  { id: "baozi", name: "BaoziMH (manhua)", prefix: "b:", plane: "/api/manga/baozi", status: "UPSTREAM_BLOCKED_403" },
  { id: "manhuagui", name: "Manhuagui (manhua)", prefix: "g:", plane: "/api/manga/mhgui", status: "UPSTREAM_502" },
  { id: "naver", name: "Naver Webtoon (Korean raws)", prefix: "w:", plane: "/api/manga/naver", status: "LIVE" },
];

const ADULT_GENRES = [
  "adult", "ecchi", "hentai", "smut", "mature", "pornographic", "erotica", "yuri", "yaoi",
  "shoujo ai", "shounen ai", "shounen-ai", "lolicon", "shotacon", "doujin", "nsfw", "18+",
  "r18", "r-18", "sexual", "يوري", "ياوي", "شونين آي", "شونين اي", "شوجو آي", "بالغ", "للكبار", "للبالغين", "إيتشي", "ايتشي",
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class KuroAnime {
  constructor() {
    this.base = BASE;
    this.apiBase = API;
    this.anilistUrl = ANILIST;
    this.ua = UA;
    this.client = axios.create({
      timeout: 30_000,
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

  _parseBool(val, def = false) {
    if (val === undefined || val === null || val === "") return def;
    if (typeof val === "boolean") return val;
    const s = String(val).trim().toLowerCase();
    return s === "true" || s === "1" || s === "yes";
  }

  _prune(value) {
    if (Array.isArray(value)) return value.map((i) => this._prune(i)).filter((i) => i !== undefined);
    if (value && typeof value === "object") {
      const out = {};
      for (const [k, v] of Object.entries(value)) {
        const cleaned = this._prune(v);
        if (cleaned !== undefined) out[k] = cleaned;
      }
      return Object.keys(out).length ? out : undefined;
    }
    if (value === null || value === undefined || value === "") return undefined;
    return value;
  }

  _clean(value) {
    return this._prune(value) ?? {};
  }

  _fail(code, message) {
    const err = new Error(message);
    err.code = code;
    throw err;
  }

  _positiveId(value, name) {
    const id = Number(value);
    if (!Number.isInteger(id) || id <= 0) this._fail("INVALID_ID", `${name} must be a positive integer`);
    return id;
  }

  _pageOf(value) {
    const page = Number(value ?? 1);
    if (!Number.isInteger(page) || page < 1) this._fail("INVALID_PAGE", "page must be a positive integer");
    return page;
  }

  async _request(url, options = {}, attempt = 0) {
    let res;
    try {
      res = await this.client({
        method: options.method || "GET",
        url,
        headers: { ...HEADERS, ...(options.headers || {}) },
        data: options.body,
        timeout: options.timeout || 30_000,
        responseType: options.responseType || "text",
      });
    } catch (error) {
      if (attempt < 1 && !options.noRetry && (!options.method || options.method === "GET")) {
        return this._request(url, options, attempt + 1);
      }
      this._fail("NETWORK_ERROR", `KuroAnime request failed: ${error.message}`);
    }

    if ([502, 503, 504, 522].includes(res.status) && attempt < 2 && (!options.method || options.method === "GET")) {
      await sleep(1500 * (attempt + 1));
      return this._request(url, options, attempt + 1);
    }
    return res;
  }

  async _requestJson(url, options = {}) {
    const res = await this._request(url, options);
    const text = typeof res.data === "string" ? res.data : String(res.data ?? "");
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      this._fail("INVALID_RESPONSE", `KuroAnime returned non-JSON for ${new URL(url).pathname} (HTTP ${res.status})`);
    }
    if (res.status >= 400 || data?.ok === false) {
      const message = data?.error || `KuroAnime HTTP ${res.status}`;
      const code =
        res.status === 401 ? "AUTH_REQUIRED" : res.status === 404 ? "NOT_FOUND" : res.status === 403 ? "FORBIDDEN" : "API_ERROR";
      this._fail(code, message);
    }
    return data?.data ?? data;
  }

  _api(path, options) {
    return this._requestJson(API + path, options);
  }

  async _anilist(query, variables = {}, attempt = 0) {
    const res = await this._request(ANILIST, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query, variables }),
      timeout: 30_000,
    });
    const text = typeof res.data === "string" ? res.data : String(res.data ?? "");
    if (res.status === 403) {
      this._fail(
        "ANILIST_EGRESS_BLOCKED",
        "AniList GraphQL returned 403 from this egress (datacenter IPs are blocked; needs non-datacenter egress)"
      );
    }
    if (res.status === 429 && attempt < 2) {
      const wait = Math.min(Number(res.headers["retry-after"] || 2) * 1000, 10_000);
      await sleep(wait);
      return this._anilist(query, variables, attempt + 1);
    }
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      this._fail("INVALID_RESPONSE", `AniList returned non-JSON (HTTP ${res.status})`);
    }
    if (res.status >= 400 || data.errors?.length) {
      this._fail("ANILIST_ERROR", data.errors?.[0]?.message || `AniList HTTP ${res.status}`);
    }
    return data.data;
  }

  _cleanAnime(media) {
    const arabicTitle = (media.synonyms || []).find((t) => /[\u0600-\u06FF]/.test(t || ""));
    const d = media.startDate;
    const startDate = d?.year
      ? [d.year, d.month, d.day].filter(Boolean).map((p, i) => (i ? String(p).padStart(2, "0") : p)).join(".")
      : undefined;

    return this._clean({
      id: media.id,
      malId: media.idMal,
      title: media.title?.english || media.title?.romaji || media.title?.native,
      titleRomaji: media.title?.romaji,
      titleEnglish: media.title?.english,
      titleNative: media.title?.native,
      titleArabic: arabicTitle,
      cover: media.coverImage?.extraLarge || media.coverImage?.large,
      banner: media.bannerImage,
      description: media.description ? media.description.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : undefined,
      genres: media.genres,
      status: media.status,
      season: media.season,
      seasonYear: media.seasonYear,
      episodes: media.episodes,
      averageScore: media.averageScore,
      format: media.format,
      durationMinutes: media.duration,
      countryOfOrigin: media.countryOfOrigin,
      startDate,
      studios: (media.studios?.nodes || []).map((n) => n.name),
      nextAiringEpisode: media.nextAiringEpisode
        ? {
            episode: media.nextAiringEpisode.episode,
            airingAt: media.nextAiringEpisode.airingAt,
            airingAtIso: new Date(media.nextAiringEpisode.airingAt * 1000).toISOString(),
          }
        : undefined,
      trailer: media.trailer?.id
        ? { id: media.trailer.id, site: media.trailer.site, thumbnail: media.trailer.thumbnail }
        : undefined,
      url: `${BASE}/Anime/${media.id}`,
    });
  }

  _clientFilter(items) {
    return items.filter((media) => {
      if (!media || media.format === "MUSIC") return false;
      if (["SPECIAL", "ONA", "OVA"].includes(media.format) && (media.episodes || 1) <= 1 && (media.duration || 99) <= 3) {
        return false;
      }
      const title = `${media.title?.romaji || ""} ${media.title?.english || ""}`;
      return !/\b(PV|CM|promo|teaser|trailer|preview|commercial|recap)\b/i.test(title);
    });
  }

  _enumArg(value, allowed, name) {
    if (value === undefined || value === null || value === "") return undefined;
    const upper = String(value).toUpperCase();
    if (!allowed.includes(upper)) this._fail("INVALID_FILTER", `${name} must be one of ${allowed.join(", ")}`);
    return upper;
  }

  _discoverQuery(filters) {
    const args = [
      "type: ANIME",
      "isAdult: false",
      "format_not_in: [MUSIC]",
      "genre_not_in: $genreNotIn",
      "tag_not_in: $tagNotIn",
    ];
    const vars = { genreNotIn: ["Hentai"], tagNotIn: TAG_NOT_IN };
    const declarations = ["$page: Int", "$perPage: Int", "$genreNotIn: [String]", "$tagNotIn: [String]"];
    const add = (arg, decl, key, value) => {
      if (value === undefined) return;
      args.push(arg);
      declarations.push(decl);
      vars[key] = value;
    };

    add("search: $search", "$search: String", "search", filters.search || undefined);
    add("genre_in: $genreIn", "$genreIn: [String]", "genreIn", filters.genre ? [].concat(filters.genre) : undefined);
    add("tag_in: $tagIn", "$tagIn: [String]", "tagIn", filters.tag ? [].concat(filters.tag) : undefined);
    add("season: $season", "$season: MediaSeason", "season", this._enumArg(filters.season, SEASONS, "season"));
    add("seasonYear: $seasonYear", "$seasonYear: Int", "seasonYear", filters.year ? this._positiveId(filters.year, "year") : undefined);
    add("status: $status", "$status: MediaStatus", "status", this._enumArg(filters.status, STATUSES, "status"));
    add("format: $format", "$format: MediaFormat", "format", this._enumArg(filters.format, [...FORMATS, "MUSIC"], "format"));
    const sort = this._enumArg(filters.sort || (filters.search ? "SEARCH_MATCH" : "POPULARITY_DESC"), SORTS, "sort");
    args.push(`sort: ${sort}`);

    return {
      query: `query (${declarations.join(", ")}) { Page(page: $page, perPage: $perPage) { pageInfo { hasNextPage } media(${args.join(
        ", "
      )}) { ${MEDIA_FIELDS} } } }`,
      vars,
      sort,
    };
  }

  appInfo() {
    return {
      status: true,
      result: this._snake({
        name: "KuroAnime",
        base: BASE,
        genres: GENRES,
        formats: FORMATS,
        statuses: STATUSES,
        seasons: SEASONS,
        sorts: SORTS,
        browseKinds: Object.keys(BROWSE_KINDS),
      }),
    };
  }

  async siteStatus() {
    try {
      return { status: true, result: this._snake(this._clean(await this._api("/site/status"))) };
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  async discover(filters = {}) {
    console.log("[KuroAnime] Menjalankan 'discover'...");
    try {
      const page = this._pageOf(filters.page);
      const perPage = Math.min(Math.max(Number(filters.per_page || filters.perPage || filters.limit || 34), 1), 50);
      const built = this._discoverQuery(filters);
      const data = await this._anilist(built.query, { ...built.vars, page, perPage });
      const items = this._clientFilter(data.Page.media || []).map((m) => this._cleanAnime(m));
      return {
        status: true,
        result: this._snake(
          this._clean({
            source: "AniList GraphQL (third-party plane)",
            sort: built.sort,
            page,
            perPage,
            hasNextPage: data.Page.pageInfo?.hasNextPage ?? false,
            count: items.length,
            items,
          })
        ),
      };
    } catch (e) {
      console.error("[KuroAnime][ERR] discover:", e.message);
      return { status: false, result: e.message };
    }
  }

  async browse({ kind = "trending", page = 1, per_page = 34, perPage, limit } = {}) {
    console.log("[KuroAnime] Menjalankan 'browse'...");
    try {
      const key = String(kind || "trending").toLowerCase();
      const pp = perPage || per_page || limit || 34;
      if (key.startsWith("genre-")) {
        const gName = GENRES.find((name) => name.toLowerCase() === key.slice(6).replace(/-/g, " "));
        if (!gName) this._fail("INVALID_FILTER", `unknown genre kind: ${kind}`);
        const res = await this.discover({ genre: gName, page, perPage: pp, sort: "POPULARITY_DESC" });
        if (!res.status) return res;
        return { status: true, result: this._snake({ kind: key, label: `Genre: ${gName}`, ...res.result }) };
      }
      const preset = BROWSE_KINDS[key];
      if (!preset) {
        this._fail("INVALID_FILTER", `kind must be one of ${Object.keys(BROWSE_KINDS).join(", ")}, genre-<name>`);
      }
      const res = await this.discover({ ...preset, page, perPage: pp });
      if (!res.status) return res;
      return { status: true, result: this._snake({ kind: key, label: preset.label, ...res.result }) };
    } catch (e) {
      console.error("[KuroAnime][ERR] browse:", e.message);
      return { status: false, result: e.message };
    }
  }

  async search({ q = "", query = "", keyword = "", page = 1, per_page = 24, limit } = {}) {
    const kw = String(q || query || keyword || "").trim();
    if (!kw) return { status: false, result: "Parameter 'q' (atau 'query') wajib diisi." };
    return this.discover({ search: kw, page, perPage: limit || per_page, sort: "SEARCH_MATCH" });
  }

  async home({ per_page = 20, limit } = {}) {
    console.log("[KuroAnime] Menjalankan 'home'...");
    try {
      const pp = limit || per_page || 20;
      const nowDate = new Date();
      const now = { season: SEASONS[Math.floor(nowDate.getMonth() / 3)], year: nowDate.getFullYear() };
      const previous =
        now.season === "WINTER"
          ? { season: "FALL", year: now.year - 1 }
          : { season: SEASONS[SEASONS.indexOf(now.season) - 1], year: now.year };

      const [trending, popular, latest, thisSeason, lastSeason] = await Promise.all([
        this.browse({ kind: "trending", page: 1, per_page: pp }),
        this.browse({ kind: "popular", page: 1, per_page: pp }),
        this.browse({ kind: "latest", page: 1, per_page: pp }),
        this.discover({ season: now.season, year: now.year, perPage: pp, sort: "POPULARITY_DESC" }),
        this.discover({ season: previous.season, year: previous.year, perPage: pp, sort: "POPULARITY_DESC" }),
      ]);

      for (const r of [trending, popular, latest, thisSeason, lastSeason]) {
        if (!r.status) return r;
      }

      return {
        status: true,
        result: this._snake(
          this._clean({
            source: trending.result.source,
            season: now,
            previousSeason: previous,
            trending: trending.result.items,
            popular: popular.result.items,
            latest: latest.result.items,
            thisSeason: thisSeason.result.items,
            lastSeason: lastSeason.result.items,
          })
        ),
      };
    } catch (e) {
      console.error("[KuroAnime][ERR] home:", e.message);
      return { status: false, result: e.message };
    }
  }

  async detail({ id = "", anilist_id = "" } = {}) {
    console.log("[KuroAnime] Menjalankan 'detail'...");
    try {
      const animeId = this._positiveId(anilist_id || id, "anilistId");
      const data = await this._anilist(`query ($id: Int) { Media(id: $id, type: ANIME) { ${MEDIA_FIELDS} } }`, {
        id: animeId,
      });
      if (!data.Media) this._fail("NOT_FOUND", `AniList anime not found: ${animeId}`);
      const anime = this._cleanAnime(data.Media);
      const aired = data.Media.nextAiringEpisode
        ? Math.max(0, data.Media.nextAiringEpisode.episode - 1)
        : data.Media.status === "NOT_YET_RELEASED"
        ? 0
        : data.Media.episodes || 1;
      return {
        status: true,
        result: this._snake({ ...anime, airedEpisodes: aired, watchUrl: aired ? `${BASE}/watch/${animeId}/1` : undefined }),
      };
    } catch (e) {
      console.error("[KuroAnime][ERR] detail:", e.message);
      return { status: false, result: e.message };
    }
  }

  async detailFull({ id = "", anilist_id = "" } = {}) {
    console.log("[KuroAnime] Menjalankan 'detail_full'...");
    try {
      const animeId = this._positiveId(anilist_id || id, "anilistId");
      const query = `query ($id: Int) { Media(id: $id, type: ANIME) { ${MEDIA_FIELDS} characters(sort: ROLE, perPage: 24) { edges { role voiceActors(language: JAPANESE, sort: RELEVANCE) { name { full } } node { id name { full native } image { large } } } } relations { edges { relationType(version: 2) node { id type format title { romaji english } coverImage { large } } } } recommendations(sort: RATING_DESC, perPage: 16) { nodes { mediaRecommendation { ${MEDIA_FIELDS} } } } } }`;
      const [data, baseDet] = await Promise.all([
        this._anilist(query, { id: animeId }),
        this.detail({ id: animeId }),
      ]);
      if (!baseDet.status) return baseDet;
      if (!data.Media) this._fail("NOT_FOUND", `AniList anime not found: ${animeId}`);

      const media = data.Media;
      const characters = (media.characters?.edges || []).map((edge) =>
        this._clean({
          id: edge.node?.id,
          name: edge.node?.name?.full,
          nameNative: edge.node?.name?.native,
          image: edge.node?.image?.large,
          role: edge.role,
          voiceActor: edge.voiceActors?.[0]?.name?.full,
        })
      );
      const relations = (media.relations?.edges || [])
        .filter((edge) => edge.node?.type === "ANIME" && edge.node?.format !== "MUSIC" && !["CHARACTER", "OTHER"].includes(edge.relationType))
        .slice(0, 14)
        .map((edge) =>
          this._clean({
            id: edge.node.id,
            title: edge.node.title?.english || edge.node.title?.romaji,
            cover: edge.node.coverImage?.large,
            format: edge.node.format,
            relationType: edge.relationType,
            type: edge.node.type,
          })
        );
      const recommendations = this._clientFilter(
        (media.recommendations?.nodes || []).map((n) => n.mediaRecommendation).filter(Boolean)
      ).map((m) => this._cleanAnime(m));

      return {
        status: true,
        result: this._snake({ ...baseDet.result, characters, relations, recommendations }),
      };
    } catch (e) {
      console.error("[KuroAnime][ERR] detail_full:", e.message);
      return { status: false, result: e.message };
    }
  }

  async related({ id = "", anilist_id = "" } = {}) {
    const res = await this.detailFull({ id, anilist_id });
    if (!res.status) return res;
    return {
      status: true,
      result: this._snake(
        this._clean({
          id: res.result.id,
          title: res.result.title,
          relations: res.result.relations,
          recommendations: res.result.recommendations,
        })
      ),
    };
  }

  async schedule({ week_offset = 0, from, to, max_pages = 8 } = {}) {
    console.log("[KuroAnime] Menjalankan 'schedule'...");
    try {
      const now = new Date();
      const monday = new Date(now);
      monday.setHours(0, 0, 0, 0);
      monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) + Number(week_offset || 0) * 7);
      const fromTs = from ? Number(from) : Math.floor(monday.getTime() / 1000);
      const toTs = to ? Number(to) : fromTs + 7 * 86400;
      const maxPages = Math.min(Math.max(Number(max_pages || 8), 1), 8);
      const items = [];

      for (let page = 1; page <= maxPages; page++) {
        const data = await this._anilist(
          `query ($from: Int, $to: Int, $page: Int) { Page(page: $page, perPage: 50) { pageInfo { hasNextPage } airingSchedules(airingAt_greater: $from, airingAt_lesser: $to, sort: TIME) { airingAt episode media { ${MEDIA_FIELDS} isAdult } } } }`,
          { from: fromTs, to: toTs, page }
        );
        for (const row of data.Page.airingSchedules || []) {
          if (!row.media || row.media.isAdult || (row.media.genres || []).includes("Hentai") || (row.media.duration || 99) < 3) {
            continue;
          }
          items.push(
            this._clean({
              anime: this._cleanAnime(row.media),
              episode: row.episode,
              airingAt: row.airingAt,
              airingAtIso: new Date(row.airingAt * 1000).toISOString(),
              dayNameUtc: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][
                new Date(row.airingAt * 1000).getUTCDay()
              ],
              aired: row.airingAt * 1000 <= Date.now(),
            })
          );
        }
        if (!data.Page.pageInfo?.hasNextPage) break;
      }

      return {
        status: true,
        result: this._snake(
          this._clean({
            source: "AniList GraphQL airingSchedules (third-party plane)",
            from: fromTs,
            to: toTs,
            fromIso: new Date(fromTs * 1000).toISOString(),
            toIso: new Date(toTs * 1000).toISOString(),
            count: items.length,
            items,
          })
        ),
      };
    } catch (e) {
      console.error("[KuroAnime][ERR] schedule:", e.message);
      return { status: false, result: e.message };
    }
  }

  async episodeInfo({ id = "", anilist_id = "", mal_id = "" } = {}) {
    console.log("[KuroAnime] Menjalankan 'episode_info'...");
    try {
      const aid = this._positiveId(anilist_id || id, "anilistId");
      const qs = mal_id ? `?anilistId=${aid}&malId=${this._positiveId(mal_id, "malId")}` : `?anilistId=${aid}`;
      const data = await this._api(`/legacy/episode-info${qs}`, { timeout: 30_000 });
      const episodes = (data.episodes || []).map((ep) =>
        this._clean({
          number: ep.number,
          title: ep.title,
          thumbnail: ep.thumbnail,
          synopsis: ep.synopsis,
          airdate: ep.airdate,
          durationSeconds: ep.duration,
          filler: ep.filler,
        })
      );
      return {
        status: true,
        result: this._snake(
          this._clean({
            anilistId: data.anilistId,
            kitsuId: data.kitsuId,
            sources: data.sources,
            episodeCount: episodes.length,
            episodes,
          })
        ),
      };
    } catch (e) {
      console.error("[KuroAnime][ERR] episode_info:", e.message);
      return { status: false, result: e.message };
    }
  }

  async characters({ id = "", anime_id = "", page = 1 } = {}) {
    console.log("[KuroAnime] Menjalankan 'characters'...");
    try {
      const aid = this._positiveId(anime_id || id, "animeId");
      const pg = this._pageOf(page);
      const data = await this._api(`/users/characters?animeId=${aid}&page=${pg}`);
      const rows = (data.characters || []).map((c) => this._clean({ id: c.id, name: c.name, image: c.image }));
      return { status: true, result: this._snake(this._clean({ animeId: aid, page: pg, count: rows.length, characters: rows })) };
    } catch (e) {
      console.error("[KuroAnime][ERR] characters:", e.message);
      return { status: false, result: e.message };
    }
  }

  _cleanSubtitle(sub) {
    return this._clean({ lang: sub.lang, format: sub.format, url: sub.url, referer: sub.referer });
  }

  _streamKey(s) {
    let path = s.embed || s.url || "";
    try {
      const p = new URL(path);
      path = `${p.host}${p.pathname}`;
    } catch {}
    return `${s.source}|${s.type}|${s.lang || ""}|${path}`;
  }

  _cleanStream(s) {
    return this._clean({
      source: s.source,
      sourceName: s.sourceName,
      type: s.type,
      typeName:
        s.type === "softsub"
          ? "SoftSub"
          : s.type === "sub"
          ? "HardSub"
          : s.type === "dub"
          ? "EN-Dub"
          : s.type === "raw"
          ? "Raw"
          : s.type,
      lang: s.lang,
      kind: s.kind,
      url: s.url || undefined,
      embed: s.embed,
      referer: s.headers?.Referer,
      origin: s.headers?.Origin,
      skip: s.skip,
      thumbnails: s.thumbnails,
      subtitleCount: (s.subtitles || []).length,
      subtitles: (s.subtitles || []).map((sub) => this._cleanSubtitle(sub)),
    });
  }

  async stream({ titles = "", title = "", q = "", episode = 1, ep = "", anilist_id = "", id = "", max_polls = 20, full = false } = {}) {
    console.log("[KuroAnime] Menjalankan 'stream'...");
    try {
      const rawTitles = titles || title || q;
      const titleList = Array.isArray(rawTitles)
        ? rawTitles.map((t) => String(t || "").trim()).filter(Boolean)
        : String(rawTitles || "")
            .split(/\|\||,/)
            .map((t) => t.trim())
            .filter(Boolean);
      if (!titleList.length) this._fail("INVALID_QUERY", "Parameter 'titles' (atau 'title'/'q') wajib diisi.");

      const epNum = this._positiveId(ep || episode, "episode");
      const aid = anilist_id || id ? this._positiveId(anilist_id || id, "anilistId") : null;
      const maxPolls = Math.min(Math.max(Number(max_polls || 20), 1), 40);
      let useFull = this._parseBool(full, false);

      const streamsMap = new Map();
      const subtitlesMap = new Map();
      let have = 0;
      let partial = true;
      let settled = 0;
      let total = 0;
      let polls = 0;

      while (partial && polls < maxPolls) {
        const params = new URLSearchParams({ ep: String(epNum), titles: titleList.join("||"), have: String(have) });
        if (aid) params.set("anilistId", String(aid));
        if (useFull && polls === 0) params.set("full", "1");

        const data = await this._api(`/aggregate?${params}`, {
          headers: { "x-kuro-app": APP_HEADER },
          timeout: 65_000,
        });
        polls++;

        for (const row of data.streams || []) streamsMap.set(this._streamKey(row), this._cleanStream(row));
        for (const row of data.subtitles || []) {
          subtitlesMap.set(`${row.lang}|${row.format}|${row.url}`, this._cleanSubtitle(row));
        }

        settled = data.settled ?? settled;
        total = data.total ?? total;
        partial = Boolean(data.partial);
        if (partial && data.settled === undefined) {
          if (useFull) break;
          useFull = true;
          have = 0;
        } else {
          have = settled;
        }
      }

      const rows = [...streamsMap.values()];
      const shared = [...subtitlesMap.values()];
      return {
        status: true,
        result: this._snake(
          this._clean({
            titles: titleList,
            episode: epNum,
            anilistId: aid || undefined,
            polls,
            partial,
            settled,
            total,
            streamCount: rows.length,
            subtitleCount: shared.length,
            sources: [...new Set(rows.map((r) => r.sourceName).filter(Boolean))],
            types: [...new Set(rows.map((r) => r.type).filter(Boolean))],
            streams: rows,
            subtitles: shared,
          })
        ),
      };
    } catch (e) {
      console.error("[KuroAnime][ERR] stream:", e.message);
      return { status: false, result: e.message };
    }
  }

  async flixOpen({ embed = "", url = "", audio = "" } = {}) {
    console.log("[KuroAnime] Menjalankan 'flix_open'...");
    try {
      const embedUrl = String(embed || url || "").trim();
      if (!embedUrl) this._fail("INVALID_URL", "Parameter 'embed' (atau 'url') wajib diisi.");
      const params = new URLSearchParams({ embed: embedUrl, pfx: "/api" });
      if (audio) params.set("audio", String(audio));
      const data = await this._api(`/flix/open?${params}`);
      if (!data.master) this._fail("NOT_FOUND", "flix/open returned no master playlist");
      return {
        status: true,
        result: this._snake({
          master: data.master.startsWith("http") ? data.master : BASE + data.master,
          audio: audio || "default",
        }),
      };
    } catch (e) {
      console.error("[KuroAnime][ERR] flix_open:", e.message);
      return { status: false, result: e.message };
    }
  }

  async fetchSubtitle({ url = "", src = "", format = "vtt", referer = "", lang = "" } = {}) {
    console.log("[KuroAnime] Menjalankan 'subtitle'...");
    try {
      const srcUrl = String(src || url || "").trim();
      if (!srcUrl) this._fail("INVALID_URL", "Parameter 'url' (atau 'src') subtitle wajib diisi.");
      const kind = String(format || "vtt").toLowerCase() === "ass" ? "ass" : "vtt";
      const params = new URLSearchParams({ src: srcUrl });
      if (referer) params.set("referer", referer);
      const subUrl = `${API}/subs/${kind}?${params}`;

      const res = await this._request(subUrl, { headers: { accept: "*/*" }, timeout: 30_000 });
      const text = String(res.data || "");
      if (res.status !== 200) this._fail("API_ERROR", `subtitle fetch HTTP ${res.status}`);

      return {
        status: true,
        result: this._snake({
          lang: lang || undefined,
          format: kind,
          url: subUrl,
          contentType: res.headers["content-type"],
          bytes: Buffer.byteLength(text),
          text,
        }),
      };
    } catch (e) {
      console.error("[KuroAnime][ERR] subtitle:", e.message);
      return { status: false, result: e.message };
    }
  }

  async autoTranslateSubtitleCache({ id = "", anilist_id = "", episode = 1, ep = "" } = {}) {
    console.log("[KuroAnime] Menjalankan 'subtitle_cache'...");
    try {
      const aid = this._positiveId(anilist_id || id, "anilistId");
      const epNum = this._positiveId(ep || episode, "episode");
      const url = `${API}/subs/ar/${aid}/${epNum}`;
      const res = await this._request(url, { headers: { accept: "*/*" }, timeout: 30_000 });
      const text = String(res.data || "");
      if (res.status !== 200) this._fail("NOT_FOUND", `no cached auto-translate subtitle (HTTP ${res.status})`);
      return {
        status: true,
        result: this._snake({
          url,
          contentType: res.headers["content-type"],
          bytes: Buffer.byteLength(text),
          head: text.slice(0, 300),
        }),
      };
    } catch (e) {
      console.error("[KuroAnime][ERR] subtitle_cache:", e.message);
      return { status: false, result: e.message };
    }
  }

  async mediaMeta({ id = "", anilist_id = "", episode = 1, ep = "" } = {}) {
    console.log("[KuroAnime] Menjalankan 'media_meta'...");
    try {
      const aid = this._positiveId(anilist_id || id, "anilistId");
      const epNum = this._positiveId(ep || episode, "episode");
      return { status: true, result: this._snake(this._clean(await this._api(`/media/meta?id=${aid}&ep=${epNum}`))) };
    } catch (e) {
      console.error("[KuroAnime][ERR] media_meta:", e.message);
      return { status: false, result: e.message };
    }
  }

  async probeStream({ url = "", embed = "", referer = "", type = "softsub" } = {}) {
    console.log("[KuroAnime] Menjalankan 'probe_stream'...");
    try {
      let masterUrl;
      if (embed) {
        const flix = await this.flixOpen({ embed, audio: type === "dub" ? "en" : "" });
        if (!flix.status) return flix;
        masterUrl = flix.result.master;
      } else if (url) {
        const params = new URLSearchParams({ url, pfx: "/api/proxy" });
        if (referer) params.set("referer", referer);
        masterUrl = `${API}/proxy?${params}`;
      } else {
        this._fail("INVALID_URL", "Parameter 'url' atau 'embed' wajib diisi.");
      }

      const masterRes = await this._request(masterUrl, { headers: { accept: "*/*" }, timeout: 30_000 });
      const masterText = String(masterRes.data || "");
      if (masterRes.status !== 200 || !masterText.includes("#EXTM3U")) {
        this._fail("API_ERROR", `master playlist HTTP ${masterRes.status}`);
      }

      const parseMaster = (text, baseUrl) => {
        const lines = text.split(/\r?\n/);
        const variants = [];
        let encrypted = false;
        for (let i = 0; i < lines.length; i++) {
          if (lines[i].includes("#EXT-X-KEY")) encrypted = true;
          if (!lines[i].startsWith("#EXT-X-STREAM-INF")) continue;
          const resolution = (lines[i].match(/RESOLUTION=([0-9x]+)/) || [])[1];
          const bandwidth = Number((lines[i].match(/BANDWIDTH=(\d+)/) || [])[1]) || undefined;
          const next = lines.slice(i + 1).find((l) => l && !l.startsWith("#"));
          if (next) variants.push(this._clean({ resolution, bandwidth, url: new URL(next, baseUrl).href }));
        }
        const segments = lines.filter((l) => l && !l.startsWith("#")).map((l) => new URL(l, baseUrl).href);
        return { variants, segments, encrypted };
      };

      const parsed = parseMaster(masterText, masterUrl);
      const variant = [...parsed.variants].sort((a, b) => (b.bandwidth || 0) - (a.bandwidth || 0))[0];
      let segmentUrl = parsed.segments[0];
      let segmentCount;
      let encrypted = parsed.encrypted;

      if (variant) {
        const varRes = await this._request(variant.url, { headers: { accept: "*/*" }, timeout: 30_000 });
        const varParsed = parseMaster(String(varRes.data || ""), variant.url);
        segmentUrl = varParsed.segments[0];
        segmentCount = varParsed.segments.length;
        encrypted = encrypted || varParsed.encrypted;
      }

      let range;
      if (segmentUrl) {
        const segRes = await this._request(segmentUrl, {
          headers: { accept: "*/*", range: "bytes=0-1023" },
          responseType: "arraybuffer",
          timeout: 30_000,
        });
        const bytes = Buffer.from(segRes.data || "");
        range = this._clean({
          status: segRes.status,
          contentRange: segRes.headers["content-range"],
          contentType: segRes.headers["content-type"],
          bytesReceived: bytes.length,
          firstByteHex: bytes.length ? bytes[0].toString(16).padStart(2, "0") : undefined,
          mpegTsSync: bytes[0] === 0x47,
        });
      }

      return {
        status: true,
        result: this._snake(
          this._clean({
            masterHost: new URL(masterUrl).host,
            masterStatus: masterRes.status,
            qualities: parsed.variants.map((v) => this._clean({ resolution: v.resolution, bandwidth: v.bandwidth })),
            segmentCount,
            encrypted,
            range,
          })
        ),
      };
    } catch (e) {
      console.error("[KuroAnime][ERR] probe_stream:", e.message);
      return { status: false, result: e.message };
    }
  }

  async comments({ id = "", anilist_id = "", episode = 1, ep = "" } = {}) {
    console.log("[KuroAnime] Menjalankan 'comments'...");
    try {
      const aid = this._positiveId(anilist_id || id, "anilistId");
      const epNum = this._positiveId(ep || episode, "episode");
      const data = await this._api(`/comments?id=${aid}&ep=${epNum}`);
      const rows = (data.comments || []).map((c) =>
        this._clean({
          id: c.id,
          userId: c.userId,
          displayName: c.displayName,
          avatar: c.avatar,
          authorRole: c.authorRole,
          text: c.text,
          createdAt: c.createdAt,
          likeCount: Array.isArray(c.likes) ? c.likes.length : c.likes,
          replies: c.replies,
        })
      );
      return {
        status: true,
        result: this._snake(this._clean({ anilistId: aid, episode: epNum, enabled: data.enabled, count: rows.length, comments: rows })),
      };
    } catch (e) {
      console.error("[KuroAnime][ERR] comments:", e.message);
      return { status: false, result: e.message };
    }
  }

  async journal() {
    console.log("[KuroAnime] Menjalankan 'journal'...");
    try {
      const data = await this._api("/journal");
      const posts = (data.posts || []).map((p) =>
        this._clean({
          id: p.id,
          slug: p.slug,
          title: p.title,
          topics: p.topics,
          cover: p.cover,
          createdAt: p.createdAt || p.date,
          updatedAt: p.updatedAt,
          url: p.slug ? `${BASE}/journal/${p.slug}` : undefined,
        })
      );
      return { status: true, result: this._snake(this._clean({ count: posts.length, note: data.note, posts })) };
    } catch (e) {
      console.error("[KuroAnime][ERR] journal:", e.message);
      return { status: false, result: e.message };
    }
  }

  async journalPost({ slug = "", q = "" } = {}) {
    console.log("[KuroAnime] Menjalankan 'journal_post'...");
    try {
      const key = String(slug || q || "").trim();
      if (!key) this._fail("INVALID_QUERY", "journal slug is required");
      const data = await this._api(`/journal/post/${encodeURIComponent(key)}`);
      const post = data.post || data;
      return {
        status: true,
        result: this._snake(
          this._clean({
            id: post.id,
            slug: post.slug || key,
            title: post.title,
            topics: post.topics,
            cover: post.cover,
            createdAt: post.createdAt || post.date,
            body:
              typeof post.body === "string"
                ? post.body.slice(0, 4000)
                : post.body && typeof post.body === "object"
                ? Object.fromEntries(
                    Object.entries(post.body).map(([lang, text]) => [
                      lang,
                      typeof text === "string" ? text.slice(0, 4000) : text,
                    ])
                  )
                : undefined,
            content: typeof post.content === "string" ? post.content.slice(0, 4000) : undefined,
            url: `${BASE}/journal/${post.slug || key}`,
          })
        ),
      };
    } catch (e) {
      console.error("[KuroAnime][ERR] journal_post:", e.message);
      return { status: false, result: e.message };
    }
  }

  async chatRooms() {
    console.log("[KuroAnime] Menjalankan 'chat_rooms'...");
    try {
      const data = await this._requestJson(`${BASE}/chat/rooms`);
      const rooms = (data.rooms || []).map((r) =>
        this._clean({
          id: r.id,
          kind: r.kind,
          general: r.general,
          title: r.title,
          cover: r.cover,
          banner: r.banner,
          messageCount: r.count,
          lastAt: r.lastAt,
          online: r.online,
          last: r.last ? { name: r.last.name, text: r.last.text } : undefined,
        })
      );
      return { status: true, result: this._snake(this._clean({ count: rooms.length, rooms })) };
    } catch (e) {
      console.error("[KuroAnime][ERR] chat_rooms:", e.message);
      return { status: false, result: e.message };
    }
  }

  async recentUsers({ hours = 24 } = {}) {
    console.log("[KuroAnime] Menjalankan 'recent_users'...");
    try {
      const hrs = this._positiveId(hours, "hours");
      const data = await this._api(`/users/recent?hours=${hrs}`);
      const users = (data.users || []).map((u) => this._clean({ id: u.id, displayName: u.displayName }));
      return { status: true, result: this._snake(this._clean({ hours: hrs, count: users.length, users })) };
    } catch (e) {
      console.error("[KuroAnime][ERR] recent_users:", e.message);
      return { status: false, result: e.message };
    }
  }

  // ============ MANGA PLANE ============

  mangaSources() {
    return { status: true, result: this._snake(MANGA_SOURCES) };
  }

  _mangaSource(source) {
    const key = String(source || "mangaplus").toLowerCase();
    const found = MANGA_SOURCES.find((r) => r.id === key);
    if (!found) this._fail("INVALID_SOURCE", `manga source must be one of ${MANGA_SOURCES.map((r) => r.id).join(", ")}`);
    if (!found.status.startsWith("LIVE")) {
      this._fail("NOT_LIVE", `${found.name} is ${found.status}; live: mangaplus, azora, webtoon, mangadex, reimanga, asq, rawkuma, nihonkuni, naver`);
    }
    return found;
  }

  _mangaApi(path) {
    return this._requestJson(`${API}/manga${path}`, { timeout: 60_000 });
  }

  async _mangaText(path) {
    const res = await this._request(`${API}/manga${path}`, { headers: { accept: "text/html,*/*" }, timeout: 60_000 });
    if (res.status >= 400) {
      this._fail(
        res.status === 403 ? "UPSTREAM_BLOCKED_403" : res.status === 502 ? "UPSTREAM_502" : "API_ERROR",
        `manga upstream HTTP ${res.status}`
      );
    }
    return String(res.data || "");
  }

  async _mangaRawJson(path) {
    const res = await this._request(`${API}/manga${path}`, { timeout: 60_000 });
    let data;
    try {
      data = JSON.parse(String(res.data || ""));
    } catch {
      this._fail("INVALID_RESPONSE", `manga upstream returned non-JSON (HTTP ${res.status})`);
    }
    if (res.status >= 400) {
      this._fail(
        res.status === 403 ? "UPSTREAM_BLOCKED_403" : res.status === 502 ? "UPSTREAM_502" : "API_ERROR",
        `manga upstream HTTP ${res.status}`
      );
    }
    return data;
  }

  _stripPrefix(id, prefix) {
    return String(id).replace(new RegExp(`^${prefix.replace(":", "\\:")}`), "");
  }

  _isAdultCard(item) {
    return (
      item?.adult === true ||
      (item?.genres || []).some((g) => ADULT_GENRES.some((a) => String(g).toLowerCase().includes(a)))
    );
  }

  _adultFilter(items) {
    return items.filter((item) => !this._isAdultCard(item));
  }

  _decodeEntities(value = "") {
    return String(value)
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&apos;|&#0?39;/g, "'")
      .replace(/&nbsp;/g, " ")
      .replace(/&hellip;/g, "…")
      .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
      .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
      .trim();
  }

  _stripHtml(value = "") {
    return this._decodeEntities(String(value).replace(/<[^>]*>/g, " ").replace(/\s+/g, " "));
  }

  _rimg(url) {
    return url ? `${API}/manga/rimg?u=${encodeURIComponent(url)}` : "";
  }

  _pageSlice(items, page, perPage = 24) {
    return { items: items.slice((page - 1) * perPage, page * perPage), total: items.length };
  }

  _cleanMangaCard(source, item) {
    return this._clean({
      id: item.id,
      title: item.title,
      altTitles: item.alt_titles || item.alt,
      cover: item.cover_url || item.cover,
      genres: item.genres || (item.genre ? [item.genre] : undefined),
      type: item.type,
      status: item.status,
      rating: item.rating,
      author: item.author,
      chaptersCount: item.chapters_count ?? item.count,
      latestChapter: item.latestChapter || item.chapterInfo,
      description: item.description || item.overview,
      source: source.id,
      sourceName: source.name,
    });
  }

  _mplusCard(item) {
    return { id: `mp:${item.id}`, title: item.title, cover_url: item.cover, genres: item.author ? [item.author] : [], type: "Manga", author: item.author };
  }

  _wtCard(item) {
    return { id: `wt:${item.id}`, title: item.title, cover_url: item.cover ? this._rimg(item.cover) : "", genres: item.genre ? [item.genre] : [], type: item.genre || "Manhwa", status: item.completed ? "completed" : "ongoing" };
  }

  _mdxCard(item) {
    return { id: `mdx:${item.id}`, title: item.title, alt: item.alt, cover_url: item.cover ? `${API}/manga/mdx/img?u=${encodeURIComponent(item.cover)}` : "", genres: item.tags, chapters_count: item.count, type: item.genre || "Manhwa", status: item.completed ? "completed" : "ongoing" };
  }

  _reiCard(item, kind) {
    return { id: `rei:${item.id}`, title: item.title, cover_url: item.cover, genres: item.genres || (item.genre ? [item.genre] : []), type: kind, status: item.completed ? "completed" : "ongoing", alt: item.alt, rating: item.rating, chapterInfo: item.chapterInfo };
  }

  _azoraCard(post) {
    return this._clean({
      id: `${post.slug}--${post.id}`,
      slug: post.slug,
      title: post.postTitle,
      cover_url: post.featuredImage,
      genres: (post.genres || []).map((g) => g.name),
      rating: post.averageRating,
      status: post.seriesStatus,
      type: post.seriesType,
      chapters_count: post.chapters?.length || post.chaptersCount,
      description: post.postContent ? post.postContent.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 500) : undefined,
      latestChapter: post.chapters?.[0] ? `Chapter ${post.chapters[0].number}` : undefined,
    });
  }

  _asqTitle(value = "") {
    return this._decodeEntities(value)
      .replace(/^\s*مانجا\s+/, "")
      .replace(/\s+مترجم[ةه]?\b[\s\S]*$/, "")
      .replace(/\s+على\s+موقع[\s\S]*$/, "")
      .replace(/\s*[-–|»].*$/, "")
      .trim();
  }

  _asqImg(url) {
    return url ? `${API}/manga/asq/img?u=${encodeURIComponent(url.replace(/-\d+x\d+(\.\w+)(\?|$)/, "$1$2"))}` : "";
  }

  _asqCards(html) {
    const items = [];
    for (const block of html.split(/class="page-item-detail/).slice(1)) {
      const link = block.match(/<a href="https?:\/\/3asq\.(?:org|online)\/manga\/([^/"]+)\/"[^>]*title="([^"]+)"/);
      if (!link) continue;
      const postId = (block.match(/data-post-id="(\d+)"/) || [])[1] || "";
      const img = (block.match(/<img\b[^>]*>/) || [""])[0];
      const cover =
        (img.match(/\bdata-src="([^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"/) ||
          img.match(/\bsrc="([^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"/) ||
          [])[1] || "";
      const chapter = block.match(/chapter-item[\s\S]*?\/manga\/[^/"]+\/([^/"]+)\/"[^>]*>\s*([\s\S]*?)<\/a>/);
      const rating = block.match(/total_votes">\s*([\d.]+)/) || block.match(/score[^0-9]*([\d.]+)/);
      items.push({
        id: `s:${link[1]}~${postId}`,
        title: this._asqTitle(link[2]),
        cover_url: this._asqImg(cover),
        genres: [],
        rating: rating ? parseFloat(rating[1]) : undefined,
        status: "ongoing",
        type: "Manga (Arabic)",
        latestChapter: chapter ? `Chapter ${chapter[1].replace(/^chapter-/, "")}` : undefined,
      });
    }
    return items;
  }

  async _asqDetail(id) {
    const slug = String(id).replace(/^s:/, "").split("~")[0];
    const html = await this._mangaText(`/asq/get?path=${encodeURIComponent(`manga/${slug}/`)}&method=GET`);
    const postId = (html.match(/manga-chapters-holder"[^>]*data-id="(\d+)"/) || html.match(/"manga_id"\s*:\s*"?(\d+)/) || html.match(/data-id="(\d+)"/) || [])[1] || "";
    const titleMatch = html.match(/<div class="post-title">[\s\S]*?<h1[^>]*>([\s\S]*?)<\/h1>/) || html.match(/<meta property="og:title" content="([^"]+)"/);
    const cover = (html.match(/<meta property="og:image" content="([^"]+)"/) || [])[1] || "";
    const excerpt = html.match(/<div class="manga-excerpt[^"]*"[^>]*>([\s\S]*?)<\/div>/) || html.match(/<div class="(?:summary__content|description-summary)[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/);
    const genres = [...new Set([...html.matchAll(/<a href="https?:\/\/3asq\.(?:org|online)\/manga-genre\/[^"]+\/"[^>]*>([^<]+)<\/a>/g)].map((m) => this._decodeEntities(m[1])))]
      .filter((g) => g && !/^[\d%.]+$/.test(g) && !/^3asq$/i.test(g) && g.length > 1)
      .slice(0, 8);
    let author;
    let status = "ongoing";
    for (const block of html.matchAll(/<div class="post-content_item[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/g)) {
      const label = (block[1].match(/<h5>([^<]+)<\/h5>/) || [])[1] || "";
      const value = this._stripHtml((block[1].match(/<div class="summary-content[^"]*"[^>]*>([\s\S]*?)<\/div>/) || [])[1] || "");
      if (label.includes("المؤلف")) author = value;
      if (label.includes("الحالة")) status = /مكتمل|complete/i.test(value) ? "completed" : /متوقف|cancel|ملغ/i.test(value) ? "paused" : "ongoing";
    }
    let chaptersHtml = await this._mangaText(`/asq/get?path=${encodeURIComponent(`manga/${slug}/ajax/chapters/`)}&method=POST`).catch(() => "");
    if (!/wp-manga-chapter/.test(chaptersHtml)) chaptersHtml = html;
    const seen = new Set();
    const chapters = [];
    for (const block of chaptersHtml.matchAll(/<li[^>]*class="wp-manga-chapter[^"]*"[^>]*>([\s\S]*?)<\/li>/g)) {
      const link = block[1].match(/<a href="https?:\/\/3asq\.(?:org|online)\/manga\/([^/]+)\/([^/]+)\/"[^>]*>([\s\S]*?)<\/a>/);
      if (!link || /^(feed|0?chapter)$/i.test(link[2])) continue;
      const nm = link[2].match(/(\d+(?:[.\-]\d+)?)/);
      if (!nm) continue;
      const number = nm[1].replace("-", ".");
      if (seen.has(number)) continue;
      seen.add(number);
      const date = block[1].match(/<i[^>]*>([^<]+)<\/i>/) || block[1].match(/class="chapter-release-date"[^>]*>\s*<i>([^<]+)/);
      chapters.push({ id: `s:${slug}~${number}~${postId}`, number, title: `Chapter ${number}`, date: date ? date[1].trim() : undefined });
    }
    chapters.sort((a, b) => parseFloat(a.number) - parseFloat(b.number));
    const rating = html.match(/property="ratingValue"[^>]*>([\d.]+)</) || html.match(/total_votes">\s*([\d.]+)/);
    return {
      id: `s:${slug}~${postId}`,
      title: titleMatch ? this._asqTitle(this._stripHtml(titleMatch[1])) : slug.replace(/-/g, " "),
      cover_url: this._asqImg(cover),
      genres,
      rating: rating ? parseFloat(rating[1]) : undefined,
      status,
      type: "Manga (Arabic)",
      author,
      description: excerpt ? this._stripHtml(excerpt[1]).replace(/\s*(مشاهدة المزيد|الفصل الأول|الفصل الأحدث|عرض المزيد)[\s\S]*$/, "").trim() : undefined,
      chapters,
    };
  }

  async _asqPages(id, chapterId) {
    const chParts = String(chapterId).replace(/^s:/, "").split("~");
    const idParts = String(id).replace(/^s:/, "").split("~");
    const chapter = chParts.length >= 2 ? chParts[1] : String(chapterId);
    const postId = chParts[2] || idParts[1] || "";
    if (!postId) this._fail("INVALID_ID", "3asq pages need s:<slug>~<number>~<postId>");
    const params = new URLSearchParams({ postID: postId, "manga-paged": "1", chapter, style: "list" });
    const res = await this._request(`${API}/manga/asq/ajax?${params}`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: "action=chapter_navigate_page",
      timeout: 60_000,
    });
    let data = null;
    try { data = JSON.parse(String(res.data || "")); } catch {}
    const content = data?.success ? data.data?.data?.content || "" : "";
    const pages = [];
    const seen = new Set();
    for (const pattern of [
      /<img[^>]*\bsrc="([^"]+)"[^>]*\bclass="[^"]*wp-manga-chapter-img/g,
      /<img[^>]*\bclass="[^"]*wp-manga-chapter-img[^"]*"[^>]*\bsrc="([^"]+)"/g,
    ]) {
      for (const m of content.matchAll(pattern)) {
        const u = m[1].replace(/\s+/g, "").trim();
        if (u && !seen.has(u)) { seen.add(u); pages.push(this._asqImg(u)); }
      }
    }
    return pages;
  }

  _rawkumaCard(row) {
    const media = row._embedded?.["wp:featuredmedia"]?.[0];
    const sizes = media?.media_details?.sizes;
    const cover = media?.source_url || sizes?.["card-thumbnail"]?.source_url || sizes?.medium?.source_url || sizes?.full?.source_url || "";
    const statusClass = (row.class_list || []).find((n) => n.startsWith("status-"))?.slice(7) || "";
    return {
      id: `r:${row.slug}~${row.id}`,
      title: this._decodeEntities(row.title?.rendered || row.slug),
      cover_url: this._rimg(cover),
      genres: (row.class_list || []).filter((n) => n.startsWith("genre-")).map((n) => n.slice(6).replace(/-/g, " ")),
      status: ["completed", "end"].includes(statusClass) ? "completed" : ["hiatus", "cancelled", "dropped"].includes(statusClass) ? "paused" : "ongoing",
      type: "Manga (raw)",
      description: this._stripHtml(row.content?.rendered || row.excerpt?.rendered || "").slice(0, 500),
    };
  }

  async _rawkumaList(page, orderby, search) {
    let path = `wp-json/wp/v2/manga?per_page=24&page=${page}&_embed=1&orderby=${orderby}&order=desc`;
    if (search) path += `&search=${encodeURIComponent(search)}`;
    const rows = await this._mangaRawJson(`/rawkuma/json?path=${encodeURIComponent(path)}`);
    const items = this._adultFilter((Array.isArray(rows) ? rows : []).map((r) => this._rawkumaCard(r)));
    return { items, more: (Array.isArray(rows) ? rows.length : 0) >= 24 };
  }

  async _rawkumaDetail(id) {
    const slug = String(id).replace(/^r:/, "").split("~")[0];
    const rows = await this._mangaRawJson(`/rawkuma/json?path=${encodeURIComponent(`wp-json/wp/v2/manga?slug=${encodeURIComponent(slug)}&_embed=1`)}`).catch(() => []);
    const card = Array.isArray(rows) && rows[0] ? this._rawkumaCard(rows[0]) : { id: `r:${slug}`, title: slug, genres: [], status: "ongoing", type: "Manga (raw)" };
    const html = await this._mangaText(`/rawkuma/get?path=${encodeURIComponent(`manga/${slug}/`)}`);
    const seen = new Set();
    const chapters = [];
    for (const m of html.matchAll(/href="https:\/\/rawkuma\.net\/manga\/[^"/]+\/chapter-([0-9.]+)\.(\d+)\/?"/g)) {
      if (seen.has(m[2])) continue;
      seen.add(m[2]);
      chapters.push({ id: m[2], number: m[1], title: `Chapter ${m[1]}` });
    }
    chapters.sort((a, b) => parseFloat(a.number) - parseFloat(b.number));
    return { ...card, chapters };
  }

  async _rawkumaPages(chapterId) {
    const data = await this._mangaRawJson(`/rawkuma/json?path=${encodeURIComponent(`wp-json/wp/v2/chapter/${encodeURIComponent(chapterId)}`)}`);
    const images = [...String(data?.content?.rendered || "").matchAll(/<img[^>]+src="(https?:\/\/[^"]+\.(?:webp|jpg|jpeg|png))"/gi)].map((m) => m[1]);
    const cdn = images.filter((u) => /kumacdn|cdn\.|uploads\/src/i.test(u));
    return (cdn.length ? cdn : images).map((u) => this._rimg(u));
  }

  _nihonCards(html) {
    const items = [];
    const seen = new Set();
    for (const m of html.matchAll(/background-image:\s*url\('([^']+)'[^>]*>[\s\S]{0,400}?<a class="manga-title" href="(manga-[a-z0-9\-]+\.html)">([^<]+)<\/a>/g)) {
      const slug = m[2].replace(/^manga-/, "").replace(/\.html$/, "");
      if (seen.has(slug)) continue;
      seen.add(slug);
      items.push({ id: `n:${slug}`, title: this._decodeEntities(m[3]), cover_url: this._rimg(m[1].replace(/\?imgmax=\d+/, "")), genres: [], status: "ongoing", type: "Manga (raw)" });
    }
    if (!items.length) {
      for (const m of html.matchAll(/<a class="manga-title" href="(manga-[a-z0-9\-]+\.html)">([^<]+)<\/a>/g)) {
        const slug = m[1].replace(/^manga-/, "").replace(/\.html$/, "");
        if (seen.has(slug)) continue;
        seen.add(slug);
        items.push({ id: `n:${slug}`, title: this._decodeEntities(m[2]), genres: [], status: "ongoing", type: "Manga (raw)" });
      }
    }
    return items;
  }

  async _nihonDetail(id) {
    const slug = String(id).replace(/^n:/, "");
    const html = await this._mangaText(`/nihon/get?path=${encodeURIComponent(`manga-${slug}.html`)}`);
    const title = (html.match(/<h1 class="manga-main-title">([^<]+)<\/h1>/) || [])[1];
    const cover = (html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/) || [])[1] || "";
    const genres = [...((html.match(/"genre"\s*:\s*\[([^\]]*)\]/) || [])[1] || "").matchAll(/"([^"]+)"/g)].map((m) => m[1].replace(/-/g, " "));
    const description = (html.match(/<meta[^>]+name="description"[^>]+content="([^"]+)"/) || [])[1] || "";
    const seen = new Set();
    const chapters = [];
    const escaped = slug.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    for (const m of html.matchAll(new RegExp(`href="/?(read-${escaped}-chapter-([0-9.]+)\\.html)"`, "g"))) {
      if (seen.has(m[2])) continue;
      seen.add(m[2]);
      chapters.push({ id: `ch:${m[1]}`, number: m[2], title: `Chapter ${m[2]}` });
    }
    chapters.sort((a, b) => parseFloat(a.number) - parseFloat(b.number));
    return {
      id: `n:${slug}`,
      title: title ? this._decodeEntities(title) : slug,
      cover_url: this._rimg(cover.replace(/\?imgmax=\d+/, "")),
      genres,
      status: "ongoing",
      type: "Manga (raw)",
      description: this._decodeEntities(description),
      chapters,
    };
  }

  async _nihonPages(id, chapterId) {
    const slug = String(id).replace(/^n:/, "");
    const file = String(chapterId).startsWith("ch:")
      ? String(chapterId).slice(3)
      : /\.html$/.test(String(chapterId))
      ? String(chapterId)
      : `read-${slug}-chapter-${chapterId}.html`;
    const html = await this._mangaText(`/nihon/get?path=${encodeURIComponent(file)}`);
    const images = [...html.matchAll(/<img[^>]+(?:data-src|src)="(https?:\/\/[^"]*ihlv1\.xyz\/[^"]+\.(?:jpg|jpeg|png|webp))"/gi)].map((m) => m[1]);
    return [...new Set(images)].map((u) => this._rimg(u));
  }

  _naverCard(row) {
    const genres = (row.genreTypes || row.gfpAdCustomParam?.genreTypes || []).map((g) => String(g).toLowerCase().replace(/_/g, " "));
    const age = row.age?.type || row.ageType || "";
    return {
      id: `w:${row.titleId}`,
      title: row.titleName || String(row.titleId),
      cover_url: this._rimg(row.thumbnailUrl || row.posterThumbnailUrl || ""),
      genres,
      rating: Number(row.starScore) || undefined,
      status: row.finished || row.finish ? "completed" : "ongoing",
      type: "Manhwa (Korean raw)",
      description: row.synopsis,
      author: row.author,
      adult: row.adult === true || /18/.test(age),
    };
  }

  async _naverCatalog() {
    const data = await this._mangaRawJson(`/naver/json?path=${encodeURIComponent("api/webtoon/titlelist/weekday?order=user")}`);
    const seen = new Set();
    const items = [];
    for (const rows of Object.values(data.titleListMap || {})) {
      for (const row of rows || []) {
        const card = this._naverCard(row);
        if (seen.has(card.id) || this._isAdultCard(card)) continue;
        seen.add(card.id);
        items.push(card);
      }
    }
    return items;
  }

  async _naverDetail(id) {
    const titleId = String(id).replace(/^w:/, "");
    const info = await this._mangaRawJson(`/naver/json?path=${encodeURIComponent(`api/article/list/info?titleId=${encodeURIComponent(titleId)}`)}`);
    const first = await this._mangaRawJson(`/naver/json?path=${encodeURIComponent(`api/article/list?titleId=${encodeURIComponent(titleId)}&page=1`)}`);
    const total = first.totalCount || (first.articleList || []).length;
    const perPage = (first.articleList || []).length || 1;
    const pageCount = Math.min(60, Math.ceil(total / perPage) || 1);
    const rest =
      pageCount > 1
        ? await Promise.all(
            Array.from({ length: pageCount - 1 }, (_, i) =>
              this._mangaRawJson(`/naver/json?path=${encodeURIComponent(`api/article/list?titleId=${encodeURIComponent(titleId)}&page=${i + 2}`)}`).catch(() => null)
            )
          )
        : [];
    const seen = new Set();
    const chapters = [];
    for (const data of [first, ...rest]) {
      for (const row of data?.articleList || []) {
        if (seen.has(row.no)) continue;
        seen.add(row.no);
        chapters.push({
          id: String(row.no),
          number: row.no,
          title: row.subtitle || `Episode ${row.no}`,
          date: row.serviceDateDescription,
          thumb: this._rimg(row.thumbnailUrl || ""),
        });
      }
    }
    chapters.sort((a, b) => a.number - b.number);
    return { ...this._naverCard({ ...info, titleId }), chapters };
  }

  async _naverPages(id, chapterId) {
    const titleId = String(id).replace(/^w:/, "");
    const html = await this._mangaText(`/naver/get?path=${encodeURIComponent(`webtoon/detail?titleId=${encodeURIComponent(titleId)}&no=${encodeURIComponent(chapterId)}`)}`);
    const images = html.match(/https:\/\/image-comic\.pstatic\.net\/webtoon\/\d+\/\d+\/[^"'\s]+_IMAG0[0-9]+_[^"'\s]+\.(?:jpg|jpeg|png)/gi) || [];
    return [...new Set(images)].map((u) => this._rimg(u));
  }

  async mangaBrowse({ source = "mangaplus", page = 1, sort = "latest", kind = "manhwa" } = {}) {
    console.log("[KuroAnime] Menjalankan 'manga_browse'...");
    try {
      const src = this._mangaSource(source);
      const pg = this._pageOf(page);
      const srt = String(sort || "latest").toLowerCase();
      let result;

      if (src.id === "mangaplus") {
        const path = srt === "popular" ? "/mplus/ranking?type=hottest" : srt === "completed" ? "/mplus/list?type=completed" : srt === "ongoing" ? "/mplus/list?type=serializing" : "/mplus/ranking?type=trending";
        result = this._pageSlice((await this._mangaApi(path)).map((i) => this._mplusCard(i)), pg);
      } else if (src.id === "azora") {
        const orderBy = srt === "popular" ? "totalViews" : "lastChapterAddedAt";
        const data = await this._mangaApi(`/azora/api/query?page=${pg}&perPage=24&searchTerm=&orderBy=${orderBy}&orderDirection=desc`);
        result = { items: (data.posts || []).filter((p) => !p.isNovel).map((p) => this._azoraCard(p)), total: data.totalCount };
      } else if (src.id === "webtoon") {
        const data = await this._mangaApi(`/wt/${srt === "popular" ? "popular" : "latest"}?page=${pg}`);
        result = { items: (data.items || []).map((i) => this._wtCard(i)), total: data.total };
      } else if (src.id === "mangadex") {
        const data = await this._mangaApi(`/mdx/${srt === "popular" ? "popular" : "latest"}?page=${pg}`);
        result = { items: (data.items || []).map((i) => this._mdxCard(i)), more: data.more };
      } else if (src.id === "reimanga") {
        const data = await this._mangaApi(`/rei/${srt === "popular" ? "popular" : "latest"}?page=${pg}&kind=${encodeURIComponent(kind)}`);
        result = { items: (data.items || []).map((i) => this._reiCard(i, kind)), total: data.total, more: data.more };
      } else if (src.id === "asq") {
        const order = srt === "popular" ? "views" : "latest";
        const path = (pg > 1 ? `manga/page/${pg}/` : "manga/") + `?m_orderby=${order}`;
        const items = this._adultFilter(this._asqCards(await this._mangaText(`/asq/get?path=${encodeURIComponent(path)}&method=GET`)));
        result = { items, more: items.length > 0 };
      } else if (src.id === "rawkuma") {
        result = await this._rawkumaList(pg, srt === "popular" ? "date" : "modified");
      } else if (src.id === "nihonkuni") {
        const order = srt === "popular" ? "views" : "last_update";
        const items = this._adultFilter(this._nihonCards(await this._mangaText(`/nihon/get?path=${encodeURIComponent(`manga-list.html?page=${pg}&sort=${order}&sort_type=DESC`)}`)));
        result = { items, more: items.length > 0 };
      } else {
        result = this._pageSlice(await this._naverCatalog(), pg);
      }

      const items = result.items.map((i) => this._cleanMangaCard(src, i));
      return {
        status: true,
        result: this._snake(this._clean({ source: src.id, sourceName: src.name, sort: srt, page: pg, total: result.total, more: result.more, count: items.length, items })),
      };
    } catch (e) {
      console.error("[KuroAnime][ERR] manga_browse:", e.message);
      return { status: false, result: e.message };
    }
  }

  async mangaSearch({ source = "mangaplus", q = "", query = "", page = 1, kind = "manhwa" } = {}) {
    console.log("[KuroAnime] Menjalankan 'manga_search'...");
    try {
      const src = this._mangaSource(source);
      const pg = this._pageOf(page);
      const kw = String(q || query || "").trim();
      if (!kw) this._fail("INVALID_QUERY", "Parameter 'q' wajib diisi.");
      let result;

      if (src.id === "mangaplus") {
        result = this._pageSlice((await this._mangaApi(`/mplus/search?q=${encodeURIComponent(kw)}`)).map((i) => this._mplusCard(i)), pg);
      } else if (src.id === "azora") {
        const data = await this._mangaApi(`/azora/api/query?page=${pg}&perPage=24&searchTerm=${encodeURIComponent(kw)}&orderBy=totalViews&orderDirection=desc`);
        result = { items: (data.posts || []).filter((p) => !p.isNovel).map((p) => this._azoraCard(p)), total: data.totalCount };
      } else if (src.id === "webtoon") {
        const data = await this._mangaApi(`/wt/search?q=${encodeURIComponent(kw)}&page=${pg}`);
        result = { items: (data.items || []).map((i) => this._wtCard(i)), total: data.total };
      } else if (src.id === "mangadex") {
        const data = await this._mangaApi(`/mdx/search?q=${encodeURIComponent(kw)}&page=${pg}`);
        result = { items: (data.items || []).map((i) => this._mdxCard(i)), more: data.more };
      } else if (src.id === "reimanga") {
        const data = await this._mangaApi(`/rei/search?q=${encodeURIComponent(kw)}&page=${pg}&kind=${encodeURIComponent(kind)}`);
        result = { items: (data.items || []).map((i) => this._reiCard(i, kind)), total: data.total, more: data.more };
      } else if (src.id === "asq") {
        const res = await this._request(`${API}/manga/asq/ajax`, {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded" },
          body: `action=wp-manga-search-manga&title=${encodeURIComponent(kw)}`,
          timeout: 60_000,
        });
        let data = null;
        try { data = JSON.parse(String(res.data || "")); } catch {}
        const rows = (data?.success && Array.isArray(data.data) ? data.data : []).filter((r) => r.type === "manga");
        const items = rows.map((r) => {
          const slug = (String(r.url || "").match(/\/manga\/([^/]+)\/?/) || [])[1] || r.url;
          return { id: `s:${slug}~`, title: this._asqTitle(r.title), genres: [], status: "ongoing", type: "Manga (Arabic)" };
        });
        result = this._pageSlice(this._adultFilter(items), pg);
      } else if (src.id === "rawkuma") {
        result = await this._rawkumaList(pg, "relevance", kw);
      } else if (src.id === "nihonkuni") {
        const items = this._adultFilter(this._nihonCards(await this._mangaText(`/nihon/get?path=${encodeURIComponent(`manga-list.html?name=${encodeURIComponent(kw)}&page=${pg}`)}`)));
        result = { items, total: items.length, more: items.length >= 30 };
      } else {
        const catalog = await this._naverCatalog();
        const needle = kw.toLowerCase();
        result = this._pageSlice(catalog.filter((i) => i.title.toLowerCase().includes(needle)), pg);
      }

      const items = result.items.map((i) => this._cleanMangaCard(src, i));
      return {
        status: true,
        result: this._snake(this._clean({ source: src.id, sourceName: src.name, query: kw, page: pg, total: result.total, more: result.more, count: items.length, items })),
      };
    } catch (e) {
      console.error("[KuroAnime][ERR] manga_search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async mangaDetail({ source = "mangaplus", id = "", kind = "manhwa" } = {}) {
    console.log("[KuroAnime] Menjalankan 'manga_detail'...");
    try {
      if (!id) throw new Error("Parameter 'id' manga wajib diisi.");
      const src = this._mangaSource(source);
      let detailRow;

      if (src.id === "mangaplus") {
        const data = await this._mangaApi(`/mplus/title?id=${encodeURIComponent(this._stripPrefix(id, "mp:"))}`);
        detailRow = {
          id: `mp:${data.id}`,
          title: data.title,
          cover_url: data.cover,
          description: data.overview,
          genres: data.author ? [data.author] : [],
          author: data.author,
          type: "Manga",
          chapters: (data.chapters || []).map((c) => ({
            id: c.id,
            number: Number((String(c.name || "").match(/(\d+(?:\.\d+)?)/) || [])[1]) || c.name,
            title: c.subTitle || c.name,
            thumb: c.thumb,
            createdAt: c.start ? new Date(c.start).toISOString() : undefined,
          })),
          similar: (data.recommended || []).map((i) => this._mplusCard(i)),
        };
      } else if (src.id === "azora") {
        const slug = String(id).replace(/^azora:/, "").split("--")[0];
        const data = await this._mangaApi(`/azora/api/post?postSlug=${encodeURIComponent(slug)}`);
        if (!data.post) this._fail("NOT_FOUND", `Azora manga not found: ${slug}`);
        let chapterRows = data.post.chapters || [];
        if (!chapterRows.length && data.post.id) {
          const extra = await this._mangaApi(`/azora/api/chapters?postId=${encodeURIComponent(data.post.id)}`);
          chapterRows = extra.post?.chapters || [];
        }
        detailRow = {
          ...this._azoraCard(data.post),
          description: data.post.postContent ? data.post.postContent.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : undefined,
          author: data.post.author,
          chapters: chapterRows
            .filter((c) => c.isAccessible !== false)
            .map((c) => ({ id: c.id, number: c.number, title: c.title, createdAt: c.createdAt }))
            .sort((a, b) => parseFloat(a.number) - parseFloat(b.number)),
        };
      } else if (src.id === "webtoon") {
        const data = await this._mangaApi(`/wt/title?id=${encodeURIComponent(this._stripPrefix(id, "wt:"))}`);
        detailRow = {
          id: `wt:${data.id}`,
          title: data.title,
          cover_url: data.cover ? this._rimg(data.cover) : "",
          description: data.overview,
          genres: data.genre ? [data.genre] : [],
          type: "Manhwa",
          status: data.completed ? "completed" : "ongoing",
          chapters: (data.chapters || []).map((c) => ({
            id: c.id,
            number: c.number,
            title: c.title,
            createdAt: c.date ? new Date(c.date).toISOString() : undefined,
            thumb: c.thumb ? this._rimg(c.thumb) : undefined,
          })),
        };
      } else if (src.id === "mangadex") {
        const data = await this._mangaApi(`/mdx/title?id=${encodeURIComponent(this._stripPrefix(id, "mdx:"))}`);
        detailRow = {
          id: `mdx:${data.id}`,
          title: data.title,
          alt: data.alt,
          cover_url: data.cover ? `${API}/manga/mdx/img?u=${encodeURIComponent(data.cover)}` : "",
          description: data.overview,
          genres: data.tags,
          type: "Manhwa",
          status: data.completed ? "completed" : "ongoing",
          chapters: (data.chapters || []).map((c) => ({
            id: c.id,
            number: c.number,
            title: c.title,
            createdAt: c.date ? new Date(c.date).toISOString() : undefined,
          })),
        };
      } else if (src.id === "asq") {
        detailRow = await this._asqDetail(id);
      } else if (src.id === "rawkuma") {
        detailRow = await this._rawkumaDetail(id);
      } else if (src.id === "nihonkuni") {
        detailRow = await this._nihonDetail(id);
      } else if (src.id === "naver") {
        detailRow = await this._naverDetail(id);
      } else {
        const data = await this._mangaApi(`/rei/title?id=${encodeURIComponent(this._stripPrefix(id, "rei:"))}&kind=${encodeURIComponent(kind)}`);
        detailRow = {
          id: `rei:${data.id}`,
          title: data.title,
          alt: data.alt,
          rating: data.rating,
          cover_url: data.cover,
          description: data.overview,
          genres: data.genre ? String(data.genre).split(/,\s*/).filter(Boolean) : [],
          author: data.author,
          type: kind,
          status: data.completed ? "completed" : "ongoing",
          chapters: (data.chapters || []).map((c) => ({
            id: c.id,
            number: c.number,
            title: c.title,
            createdAt: c.date ? new Date(c.date).toISOString() : undefined,
          })),
        };
      }

      if (this._isAdultCard(detailRow)) {
        this._fail("ADULT_FILTERED", `${src.name} title is adult-filtered and not returned`);
      }

      const chapters = (detailRow.chapters || []).map((c) =>
        this._clean({ id: c.id, number: c.number, title: c.title, date: c.createdAt || c.date, thumb: c.thumb || c.still })
      );

      return {
        status: true,
        result: this._snake(
          this._clean({
            ...this._cleanMangaCard(src, detailRow),
            chapterCount: chapters.length,
            chapters,
            similar: detailRow.similar ? detailRow.similar.map((i) => this._cleanMangaCard(src, i)) : undefined,
          })
        ),
      };
    } catch (e) {
      console.error("[KuroAnime][ERR] manga_detail:", e.message);
      return { status: false, result: e.message };
    }
  }

  async mangaChapters(params = {}) {
    const res = await this.mangaDetail(params);
    if (!res.status) return res;
    const d = res.result;
    return {
      status: true,
      result: this._snake(
        this._clean({
          source: d.source,
          sourceName: d.source_name,
          id: d.id,
          title: d.title,
          chapterCount: d.chapter_count,
          chapters: d.chapters,
        })
      ),
    };
  }

  async mangaPages({ source = "mangaplus", id = "", chapter_id = "", chapterId = "" } = {}) {
    console.log("[KuroAnime] Menjalankan 'manga_pages'...");
    try {
      const src = this._mangaSource(source);
      const cid = String(chapter_id || chapterId || "").trim();
      if (!cid) this._fail("INVALID_ID", "Parameter 'chapter_id' wajib diisi.");
      let pages;

      if (src.id === "mangaplus") {
        const data = await this._mangaApi(`/mplus/viewer?chapter=${encodeURIComponent(cid)}`);
        pages = (data.pages || []).map((p) => `${API}/manga/mplus/img?u=${encodeURIComponent(p.url)}&k=${p.key || ""}`);
      } else if (src.id === "azora") {
        const data = await this._mangaApi(`/azora/api/chapter?chapterId=${encodeURIComponent(cid)}`);
        pages = [...(data.chapter?.images || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((i) => i.url);
      } else if (src.id === "webtoon") {
        const data = await this._mangaApi(`/wt/viewer?id=${encodeURIComponent(this._stripPrefix(id, "wt:"))}&ep=${encodeURIComponent(cid)}`);
        pages = (data.pages || []).map((p) => this._rimg(p));
      } else if (src.id === "mangadex") {
        const data = await this._mangaApi(`/mdx/viewer?ch=${encodeURIComponent(cid)}`);
        pages = (data.pages || []).map((p) => `${API}/manga/mdx/img?u=${encodeURIComponent(p)}`);
      } else if (src.id === "reimanga") {
        const data = await this._mangaApi(`/rei/viewer?id=${encodeURIComponent(this._stripPrefix(id, "rei:"))}&ch=${encodeURIComponent(cid)}`);
        pages = (data.pages || []).map((p) => (p.startsWith("http") ? p : BASE + String(p).replace(/^\/manga/, "/api/manga")));
      } else if (src.id === "asq") {
        pages = await this._asqPages(id, cid);
      } else if (src.id === "rawkuma") {
        pages = await this._rawkumaPages(cid);
      } else if (src.id === "nihonkuni") {
        pages = await this._nihonPages(id, cid);
      } else {
        pages = await this._naverPages(id, cid);
      }

      return {
        status: true,
        result: this._snake(
          this._clean({ source: src.id, sourceName: src.name, id: String(id), chapterId: cid, pageCount: pages.length, pages })
        ),
      };
    } catch (e) {
      console.error("[KuroAnime][ERR] manga_pages:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "kuroanime",
  aliases: ["kuro", "kuro_anime"],
  description: "KuroAnime Anime, Stream, Subtitles & Manga API (sumber: kuroanime.net / graphql.anilist.co)",
  example: "?action=episode_info&id=154587&mal_id=52991",
  required: ["action"],
  options: {
    action: [
      "home",
      "browse",
      "discover",
      "search",
      "detail",
      "detail_full",
      "related",
      "schedule",
      "episode_info",
      "stream",
      "flix_open",
      "subtitle",
      "subtitle_cache",
      "media_meta",
      "probe_stream",
      "characters",
      "comments",
      "journal",
      "journal_post",
      "chat_rooms",
      "recent_users",
      "site_status",
      "app_info",
      "manga_sources",
      "manga_browse",
      "manga_search",
      "manga_detail",
      "manga_chapters",
      "manga_pages",
    ],
  },
  methods: ["GET", "POST"],
  async execute({ action, req, res, ...params }) {
    const valid = [
      "home",
      "browse",
      "discover",
      "search",
      "detail",
      "detail_full",
      "related",
      "schedule",
      "episode_info",
      "stream",
      "flix_open",
      "subtitle",
      "subtitle_cache",
      "media_meta",
      "probe_stream",
      "characters",
      "comments",
      "journal",
      "journal_post",
      "chat_rooms",
      "recent_users",
      "site_status",
      "app_info",
      "manga_sources",
      "manga_browse",
      "manga_search",
      "manga_detail",
      "manga_chapters",
      "manga_pages",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new KuroAnime();
    try {
      let response;
      switch (action) {
        case "home":
          response = await api.home(params);
          break;
        case "browse":
          response = await api.browse(params);
          break;
        case "discover":
          response = await api.discover(params);
          break;
        case "search":
          response = await api.search(params);
          break;
        case "detail":
          response = await api.detail(params);
          break;
        case "detail_full":
          response = await api.detailFull(params);
          break;
        case "related":
          response = await api.related(params);
          break;
        case "schedule":
          response = await api.schedule(params);
          break;
        case "episode_info":
        case "episodes":
          response = await api.episodeInfo(params);
          break;
        case "stream":
          response = await api.stream(params);
          break;
        case "flix_open":
          response = await api.flixOpen(params);
          break;
        case "subtitle":
          response = await api.fetchSubtitle(params);
          break;
        case "subtitle_cache":
          response = await api.autoTranslateSubtitleCache(params);
          break;
        case "media_meta":
          response = await api.mediaMeta(params);
          break;
        case "probe_stream":
          response = await api.probeStream(params);
          break;
        case "characters":
          response = await api.characters(params);
          break;
        case "comments":
          response = await api.comments(params);
          break;
        case "journal":
          response = await api.journal();
          break;
        case "journal_post":
          response = await api.journalPost(params);
          break;
        case "chat_rooms":
          response = await api.chatRooms();
          break;
        case "recent_users":
          response = await api.recentUsers(params);
          break;
        case "site_status":
          response = await api.siteStatus();
          break;
        case "app_info":
          response = api.appInfo();
          break;
        case "manga_sources":
          response = api.mangaSources();
          break;
        case "manga_browse":
          response = await api.mangaBrowse(params);
          break;
        case "manga_search":
          response = await api.mangaSearch(params);
          break;
        case "manga_detail":
          response = await api.mangaDetail(params);
          break;
        case "manga_chapters":
          response = await api.mangaChapters(params);
          break;
        case "manga_pages":
          response = await api.mangaPages(params);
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