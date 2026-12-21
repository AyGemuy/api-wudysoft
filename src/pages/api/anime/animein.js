import http2 from "node:http2";
import { URL, URLSearchParams } from "node:url";

const DEFAULT_BASE = "https://alpha-api.animein.net";
const DEFAULT_ASSET_BASE = "https://xyz-api.animein.net";
const DEFAULT_UA =
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

const DEMO_ACCOUNT = {
  username: "ujirvjm5u",
  password: "Ujirvjm5u!9x",
};

const TLS_OPTIONS = {
  ciphers:
    "TLS_AES_128_GCM_SHA256:TLS_AES_256_GCM_SHA384:TLS_CHACHA20_POLY1305_SHA256:ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-ECDSA-CHACHA20-POLY1305:ECDHE-RSA-CHACHA20-POLY1305:ECDHE-RSA-AES128-SHA:ECDHE-RSA-AES256-SHA:AES128-GCM-SHA256:AES256-GCM-SHA384:AES128-SHA:AES256-SHA",
  sigalgs:
    "ecdsa_secp256r1_sha256:rsa_pss_rsae_sha256:rsa_pkcs1_sha256:ecdsa_secp384r1_sha384:rsa_pss_rsae_sha384:rsa_pkcs1_sha384:rsa_pss_rsae_sha512:rsa_pkcs1_sha512",
  ecdhCurve: "X25519:P-256:P-384",
  minVersion: "TLSv1.2",
  maxVersion: "TLSv1.3",
};

const state = {
  baseUrl: DEFAULT_BASE,
  assetBase: DEFAULT_ASSET_BASE,
  userAgent: DEFAULT_UA,
  timeout: 20_000,
  appId: "animein-apk",
  packageName: "okeko.animein.stream",
  client: null,
  clientOrigin: "",
  guestToken: "",
  guestExpiresAt: 0,
  guestRefreshAt: 0,
  guestPromise: null,
  accessToken: "",
  refreshToken: "",
  accessExpiresAt: 0,
};

class Animein {
  constructor() {
    this.base = state.baseUrl;
    this.ua = state.userAgent;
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

  _getClient() {
    const origin = new URL(state.baseUrl).origin;
    if (state.client && !state.client.closed && !state.client.destroyed && state.clientOrigin === origin) {
      return state.client;
    }
    if (state.client) {
      try {
        state.client.close();
      } catch {}
    }
    const client = http2.connect(origin, TLS_OPTIONS);
    client.on("error", () => {});
    client.on("goaway", () => {
      if (state.client === client) {
        state.client = null;
        state.clientOrigin = "";
      }
    });
    client.on("close", () => {
      if (state.client === client) {
        state.client = null;
        state.clientOrigin = "";
      }
    });
    state.client = client;
    state.clientOrigin = origin;
    return client;
  }

  _buildPath(path, query) {
    let out = path.startsWith("/") ? path : `/${path}`;
    if (query && Object.keys(query).length) {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(query)) {
        if (value === undefined || value === null) continue;
        params.append(key, String(value));
      }
      const serialized = params.toString();
      if (serialized) out += (out.includes("?") ? "&" : "?") + serialized;
    }
    return out;
  }

  _headersFor({ json, form, guest, access, extra, retry }) {
    const headers = {
      ":method": "GET",
      accept: "application/json",
      "accept-language": "en-US,en;q=0.9",
      "user-agent": state.userAgent,
      "sec-ch-ua": '"Chromium";v="131", "Not_A Brand";v="24"',
      "sec-ch-ua-mobile": "?1",
      "sec-ch-ua-platform": '"Android"',
      "cache-control": "no-cache",
      "x-requested-with": "okeko.animein.stream",
    };
    if (retry) headers["x-retry"] = "1";
    if (json !== undefined) headers["content-type"] = "application/json; charset=utf-8";
    if (form !== undefined) headers["content-type"] = "application/x-www-form-urlencoded";
    if (guest) headers["x-guest-token"] = guest;
    if (access) headers.authorization = `Bearer ${access}`;
    if (extra) Object.assign(headers, extra);
    return headers;
  }

  async _transport(method, path, options = {}) {
    const { query, json, form, guest, access, extra, retry, rawPath } = options;
    const target = rawPath || this._buildPath(path, query);
    const body =
      json !== undefined
        ? JSON.stringify(json)
        : form !== undefined
        ? new URLSearchParams(form).toString()
        : undefined;
    const headers = this._headersFor({ json, form, guest, access, extra, retry });
    headers[":method"] = method.toUpperCase();
    headers[":path"] = target;

    const client = this._getClient();
    return await new Promise((resolve, reject) => {
      let settled = false;
      let status = 0;
      let responseHeaders = null;
      const chunks = [];
      const finish = (fn, value) => {
        if (settled) return;
        settled = true;
        fn(value);
      };

      let stream;
      try {
        stream = client.request(headers);
      } catch (error) {
        finish(reject, new Error(`TRANSPORT_ERROR: ${error.message}`));
        return;
      }

      stream.setTimeout(state.timeout, () => {
        try {
          stream.close(http2.constants.NGHTTP2_CANCEL);
        } catch {}
        finish(reject, new Error(`TIMEOUT: Request timeout after ${state.timeout} ms`));
      });

      stream.on("response", (incoming) => {
        responseHeaders = incoming;
        status = Number(incoming[":status"]) || 0;
      });
      stream.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
      stream.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        let parsed = null;
        try {
          parsed = text ? JSON.parse(text) : null;
        } catch {}
        finish(resolve, { status, headers: responseHeaders, text, json: parsed });
      });
      stream.on("error", (error) => {
        finish(reject, new Error(`TRANSPORT_ERROR: ${error.message}`));
      });

      if (body !== undefined) stream.end(body);
      else stream.end();
    });
  }

  _parseGuestTokens(payload) {
    const tokens = payload?.data?.tokens;
    if (!tokens || !tokens.guest_token) {
      throw new Error("GUEST_AUTH_INVALID: Respons token tamu tidak valid");
    }
    const now = Date.now();
    const expiresIn = Number(tokens.expires_in) || 600;
    const refreshAfter = Number(tokens.refresh_after) || Math.max(1, expiresIn - 60);
    state.guestToken = String(tokens.guest_token);
    state.guestExpiresAt = Number(tokens.expires_at) ? Number(tokens.expires_at) * 1000 : now + expiresIn * 1000;
    state.guestRefreshAt = now + refreshAfter * 1000;
    return state.guestToken;
  }

  async _fetchGuestToken() {
    console.log("[Animein] Mengambil guest token baru...");
    const response = await this._transport("POST", "/auth/guest", {
      json: {
        app_id: state.appId,
        package_name: state.packageName,
        timestamp: Math.floor(Date.now() / 1000),
      },
    });
    if (!response.json || response.json.error) {
      const code = response.json?.code || "GUEST_AUTH_FAILED";
      const message = response.json?.message || "Gagal mengambil token tamu";
      throw new Error(`${code} [${response.status}]: ${message}`);
    }
    return this._parseGuestTokens(response.json);
  }

  async _ensureGuest(force = false) {
    const now = Date.now();
    if (!force && state.guestToken && now < state.guestRefreshAt) return state.guestToken;
    if (state.guestPromise) return state.guestPromise;
    state.guestPromise = (async () => {
      try {
        return await this._fetchGuestToken();
      } finally {
        state.guestPromise = null;
      }
    })();
    return state.guestPromise;
  }

  _parseAccessTokens(payload) {
    const tokens = payload?.data?.tokens || payload?.data;
    if (!tokens || !tokens.access_token) {
      throw new Error("AUTH_INVALID: Respons token akses tidak valid");
    }
    const now = Date.now();
    const expiresIn = Number(tokens.expires_in) || 0;
    state.accessToken = String(tokens.access_token);
    if (tokens.refresh_token) state.refreshToken = String(tokens.refresh_token);
    state.accessExpiresAt = Number(tokens.access_expires_at)
      ? Number(tokens.access_expires_at) * 1000
      : expiresIn
      ? now + expiresIn * 1000
      : 0;
    return {
      access_token: state.accessToken,
      refresh_token: state.refreshToken,
      expires_at: state.accessExpiresAt,
    };
  }

  _envelopeError(response, fallbackCode) {
    const json = response.json;
    if (!json || typeof json !== "object") {
      const snippet = String(response.text || "").replace(/\s+/g, " ").slice(0, 180);
      return new Error(`NON_JSON [${response.status}]: ${snippet}`);
    }
    const code = json.code || json.error_code || fallbackCode || "API_ERROR";
    const message = json.message || json.error_message || json.msg || `HTTP ${response.status}`;
    return new Error(`${code} [${response.status}]: ${message}`);
  }

  async _refreshAccess() {
    if (!state.refreshToken) {
      throw new Error("NO_REFRESH_TOKEN: Refresh token belum tersedia");
    }
    const response = await this._transport("POST", "/auth/refresh", {
      json: { refresh_token: state.refreshToken },
      guest: state.guestToken || undefined,
    });
    if (!response.json || response.json.error === true) {
      state.accessToken = "";
      state.refreshToken = "";
      state.accessExpiresAt = 0;
      throw this._envelopeError(response, "INVALID_REFRESH_TOKEN");
    }
    return this._parseAccessTokens(response.json);
  }

  async _req({ method = "GET", url, query, json, form, guest = true, access = false, headers } = {}) {
    const needsGuest = guest !== false;
    let guestTok = needsGuest ? await this._ensureGuest() : "";
    let accessTok = access ? state.accessToken : "";
    if (access && !accessTok) {
      throw new Error("AUTH_REQUIRED [401]: Endpoint ini memerlukan login");
    }

    const send = (retry) =>
      this._transport(method, url, {
        query,
        json,
        form,
        guest: guestTok,
        access: accessTok,
        extra: headers,
        retry,
      });

    let response = await send(false);
    if (response.status === 401 && response.json) {
      const code = response.json.code;
      if (needsGuest && (code === "GUEST_TOKEN_REQUIRED" || code === "INVALID_GUEST_TOKEN")) {
        guestTok = await this._ensureGuest(true);
        response = await send(true);
      } else if (access && (code === "AUTH_REQUIRED" || code === "INVALID_ACCESS_TOKEN") && state.refreshToken) {
        await this._refreshAccess();
        accessTok = state.accessToken;
        response = await send(true);
      }
    }

    if (!response.json || response.json.error === true) {
      throw this._envelopeError(response, access ? "AUTH_REQUIRED" : "API_ERROR");
    }
    return response.json;
  }

  async login({ username = "", email = "", username_or_email = "", password = "", device_name = "animein-node" } = {}) {
    console.log("[Animein] Menjalankan 'login'...");
    try {
      const user = (username_or_email || username || email || "").trim();
      const pass = String(password || "");
      if (!user || !pass) {
        throw new Error("Parameter 'username' dan 'password' wajib diisi.");
      }
      await this._ensureGuest();
      const response = await this._transport("POST", "/auth/login", {
        form: {
          username_or_email: user,
          password: pass,
          device_name: String(device_name || "animein-node"),
        },
        guest: state.guestToken || undefined,
      });
      if (!response.json || response.json.error === true) {
        throw this._envelopeError(response, "INVALID_CREDENTIALS");
      }
      const tokens = this._parseAccessTokens(response.json);
      return {
        status: true,
        result: this._snake(tokens),
      };
    } catch (e) {
      console.error("[Animein][ERR] login:", e.message);
      return { status: false, result: e.message };
    }
  }

  async home({ limit = 10, day = "RANDOM" } = {}) {
    console.log("[Animein] Menjalankan 'home'...");
    try {
      const res = await this._req({ url: "/data/home/list", query: { limit, day } });
      return { status: true, result: this._snake(res.data) };
    } catch (e) {
      console.error("[Animein][ERR] home:", e.message);
      return { status: false, result: e.message };
    }
  }

  async popular({ limit = 27, genre_in = "", genreIn = "" } = {}) {
    return this._movieSection("/3/2/home/popular", { limit, genreIn: genre_in || genreIn });
  }

  async hot({ limit = 27, genre_in = "", genreIn = "" } = {}) {
    return this._movieSection("/3/2/home/hot", { limit, genreIn: genre_in || genreIn });
  }

  async newReleases({ limit = 27, genre_in = "", genreIn = "" } = {}) {
    return this._movieSection("/3/2/home/new", { limit, genreIn: genre_in || genreIn });
  }

  async random({ limit = 27, genre_in = "", genreIn = "" } = {}) {
    return this._movieSection("/3/2/home/random", { limit, genreIn: genre_in || genreIn });
  }

  async _movieSection(path, { limit = 27, genreIn = "" } = {}) {
    try {
      const genre = Array.isArray(genreIn) ? genreIn.join(",") : genreIn;
      const res = await this._req({ url: path, query: { limit, genre_in: genre } });
      return { status: true, result: this._snake(res.data?.movie || []) };
    } catch (e) {
      console.error(`[Animein][ERR] ${path}:`, e.message);
      return { status: false, result: e.message };
    }
  }

  async latestEpisodes({ page = 1, limit = 10 } = {}) {
    console.log("[Animein] Menjalankan 'latest'...");
    try {
      const res = await this._req({ url: "/data/home/list_new_episode", query: { page, limit } });
      return { status: true, result: this._snake(res.data?.movie || []) };
    } catch (e) {
      console.error("[Animein][ERR] latest:", e.message);
      return { status: false, result: e.message };
    }
  }

  async trailers({ page = 1, limit = "" } = {}) {
    console.log("[Animein] Menjalankan 'trailers'...");
    try {
      const query = { page };
      if (limit !== "") query.limit = limit;
      const res = await this._req({ url: "/data/trailer/list", query });
      return { status: true, result: this._snake(res.data?.movie || []) };
    } catch (e) {
      console.error("[Animein][ERR] trailers:", e.message);
      return { status: false, result: e.message };
    }
  }

  async movies({
    keyword = "",
    q = "",
    query = "",
    search = "",
    genre_in = "",
    genreIn = "",
    genre = "",
    page = 1,
    sort = "",
    year = "",
    studio = "",
    type = "",
    season = "",
  } = {}) {
    console.log("[Animein] Menjalankan 'movies/search'...");
    try {
      if (year) return this.byYear({ year, page, sort, season });
      if (studio) return this.byStudio({ studio, page, sort });
      if (type) return this.byType({ type, page, sort });

      const kw = keyword || q || query || search || "";
      const rawGenre = genre_in || genreIn || genre || "";
      const g = Array.isArray(rawGenre) ? rawGenre.join(",") : rawGenre;

      const res = await this._req({
        url: "/3/2/explore/movie",
        query: { keyword: kw, genre_in: g, page, sort },
      });
      return { status: true, result: this._snake(res.data?.movie || []) };
    } catch (e) {
      console.error("[Animein][ERR] movies:", e.message);
      return { status: false, result: e.message };
    }
  }

  async search(params = {}) {
    return this.movies(params);
  }

  async byGenre({ id = "", genre_id = "", id_genre = "", genre = "", page = 1, sort = "" } = {}) {
    console.log("[Animein] Menjalankan 'genre'...");
    try {
      const gid = id_genre || genre_id || id || genre;
      if (!gid) throw new Error("Parameter 'id_genre' (atau 'id') wajib diisi.");
      const res = await this._req({
        url: "/3/2/explore/movie_genre",
        query: { id_genre: gid, page, sort },
      });
      return { status: true, result: this._snake(res.data?.movie || []) };
    } catch (e) {
      console.error("[Animein][ERR] byGenre:", e.message);
      return { status: false, result: e.message };
    }
  }

  async byYear({ year = "", page = 1, sort = "", season = "" } = {}) {
    console.log("[Animein] Menjalankan 'year'...");
    try {
      if (!year) throw new Error("Parameter 'year' wajib diisi.");
      const res = await this._req({
        url: "/3/2/explore/movie_year",
        query: { year, season, page, sort },
      });
      return { status: true, result: this._snake(res.data?.movie || []) };
    } catch (e) {
      console.error("[Animein][ERR] byYear:", e.message);
      return { status: false, result: e.message };
    }
  }

  async byStudio({ studio = "", page = 1, sort = "" } = {}) {
    console.log("[Animein] Menjalankan 'studio'...");
    try {
      if (!studio) throw new Error("Parameter 'studio' wajib diisi.");
      const res = await this._req({
        url: "/3/2/explore/movie_studio",
        query: { studio, page, sort },
      });
      return { status: true, result: this._snake(res.data?.movie || []) };
    } catch (e) {
      console.error("[Animein][ERR] byStudio:", e.message);
      return { status: false, result: e.message };
    }
  }

  async byType({ type = "", page = 1, sort = "" } = {}) {
    console.log("[Animein] Menjalankan 'type'...");
    try {
      if (!type) throw new Error("Parameter 'type' wajib diisi (SERIES, ONA, SPECIAL, OVA, MOVIE).");
      const res = await this._req({
        url: "/3/2/explore/movie_type",
        query: { type, page, sort },
      });
      return { status: true, result: this._snake(res.data?.movie || []) };
    } catch (e) {
      console.error("[Animein][ERR] byType:", e.message);
      return { status: false, result: e.message };
    }
  }

  async movie({ id = "", movie_id = "" } = {}) {
    console.log("[Animein] Menjalankan 'detail'...");
    try {
      const targetId = String(id || movie_id || "").trim();
      if (!targetId) throw new Error("Parameter 'id' movie wajib diisi.");
      const res = await this._req({ url: `/3/2/movie/detail/${encodeURIComponent(targetId)}` });
      return { status: true, result: this._snake(res.data?.movie || null) };
    } catch (e) {
      console.error("[Animein][ERR] detail:", e.message);
      return { status: false, result: e.message };
    }
  }

  async episodes({ id = "", movie_id = "", page = 1, search = "", q = "" } = {}) {
    console.log("[Animein] Menjalankan 'episodes'...");
    try {
      const targetId = String(id || movie_id || "").trim();
      if (!targetId) throw new Error("Parameter 'id' movie wajib diisi.");
      const res = await this._req({
        url: `/3/2/movie/episode/${encodeURIComponent(targetId)}`,
        query: { page, search: search || q },
      });
      return { status: true, result: this._snake(res.data?.episode || []) };
    } catch (e) {
      console.error("[Animein][ERR] episodes:", e.message);
      return { status: false, result: e.message };
    }
  }

  async stream({
    id = "",
    episode_id = "",
    episodeId = "",
    access_token = "",
    token = "",
    username = "",
    password = "",
  } = {}) {
    console.log("[Animein] Menjalankan 'stream'...");
    try {
      const epId = String(episode_id || episodeId || id || "").trim();
      if (!epId) throw new Error("Parameter 'id' (atau 'episode_id') wajib diisi.");

      const customToken = (access_token || token || "").trim();
      if (customToken) {
        state.accessToken = customToken;
      } else if (!state.accessToken) {
        const user = (username || DEMO_ACCOUNT.username).trim();
        const pass = password || DEMO_ACCOUNT.password;
        const loginRes = await this.login({ username: user, password: pass });
        if (!loginRes.status) {
          throw new Error(`Auto-login gagal: ${loginRes.result}`);
        }
      }

      const res = await this._req({
        url: `/3/2/episode/streamnew/${encodeURIComponent(epId)}`,
        access: true,
      });
      return { status: true, result: this._snake(res.data || null) };
    } catch (e) {
      console.error("[Animein][ERR] stream:", e.message);
      return { status: false, result: e.message };
    }
  }

  async schedule({ day = "SENIN", page = 1 } = {}) {
    console.log("[Animein] Menjalankan 'schedule'...");
    try {
      const res = await this._req({
        url: "/3/2/schedule/data",
        query: { day: String(day || "SENIN").toUpperCase(), page },
      });
      return { status: true, result: this._snake(res.data?.movie || []) };
    } catch (e) {
      console.error("[Animein][ERR] schedule:", e.message);
      return { status: false, result: e.message };
    }
  }

  async genres() {
    console.log("[Animein] Menjalankan 'genres'...");
    try {
      const res = await this._req({ url: "/3/2/explore/genre" });
      return { status: true, result: this._snake(res.data?.genre || []) };
    } catch (e) {
      console.error("[Animein][ERR] genres:", e.message);
      return { status: false, result: e.message };
    }
  }

  async years() {
    console.log("[Animein] Menjalankan 'years'...");
    try {
      const res = await this._req({ url: "/3/2/explore/year" });
      return { status: true, result: this._snake(res.data?.year || []) };
    } catch (e) {
      console.error("[Animein][ERR] years:", e.message);
      return { status: false, result: e.message };
    }
  }

  async setup() {
    console.log("[Animein] Menjalankan 'setup'...");
    try {
      const res = await this._req({ url: "/data/setup/data" });
      return { status: true, result: this._snake(res.data) };
    } catch (e) {
      console.error("[Animein][ERR] setup:", e.message);
      return { status: false, result: e.message };
    }
  }

  async maintenance() {
    console.log("[Animein] Menjalankan 'maintenance'...");
    try {
      const response = await this._transport("GET", "/maintenance", {});
      if (!response.json) {
        return { status: true, result: { maintenance: null, http_status: response.status } };
      }
      return {
        status: true,
        result: this._snake({
          maintenance: response.json.error === true,
          message: response.json.message,
          data: response.json.data,
          http_status: response.status,
        }),
      };
    } catch (e) {
      console.error("[Animein][ERR] maintenance:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "animein",
  aliases: ["/api/anime/animein_v5"],
  description: "Animein API v5.2.3 (sumber: alpha-api.animein.net)",
  category: "anime",
  example: "/api/anime/animein?action=home&limit=10",
  required: ["action"],
  options: {
    action: [
      "home",
      "popular",
      "hot",
      "new",
      "random",
      "latest",
      "trailers",
      "search",
      "movies",
      "genre",
      "year",
      "studio",
      "type",
      "detail",
      "episodes",
      "stream",
      "schedule",
      "genres",
      "years",
      "setup",
      "maintenance",
      "login",
    ],
  },
  methods: ["GET", "POST"],
  path: "/api/anime/animein",
  async execute({ action, req, res, ...params }) {
    const valid = [
      "home",
      "popular",
      "hot",
      "new",
      "random",
      "latest",
      "trailers",
      "search",
      "movies",
      "genre",
      "year",
      "studio",
      "type",
      "detail",
      "episodes",
      "stream",
      "schedule",
      "genres",
      "years",
      "setup",
      "maintenance",
      "login",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new Animein();
    try {
      let response;
      switch (action) {
        case "home":
          response = await api.home(params);
          break;
        case "popular":
          response = await api.popular(params);
          break;
        case "hot":
          response = await api.hot(params);
          break;
        case "new":
          response = await api.newReleases(params);
          break;
        case "random":
          response = await api.random(params);
          break;
        case "latest":
          response = await api.latestEpisodes(params);
          break;
        case "trailers":
          response = await api.trailers(params);
          break;
        case "search":
        case "movies":
          response = await api.movies(params);
          break;
        case "genre":
          response = await api.byGenre(params);
          break;
        case "year":
          response = await api.byYear(params);
          break;
        case "studio":
          response = await api.byStudio(params);
          break;
        case "type":
          response = await api.byType(params);
          break;
        case "detail":
          response = await api.movie(params);
          break;
        case "episodes":
          response = await api.episodes(params);
          break;
        case "stream":
          response = await api.stream(params);
          break;
        case "schedule":
          response = await api.schedule(params);
          break;
        case "genres":
          response = await api.genres();
          break;
        case "years":
          response = await api.years();
          break;
        case "setup":
          response = await api.setup();
          break;
        case "maintenance":
          response = await api.maintenance();
          break;
        case "login":
          response = await api.login(params);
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