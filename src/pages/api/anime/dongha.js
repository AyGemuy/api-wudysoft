import axios from "axios";
import { createDecipheriv, hkdfSync } from "node:crypto";
import { gunzipSync } from "node:zlib";

const DEFAULT_BASE_URL = "https://gateway.dongha.id";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SETTINGS_TTL = 300_000;

const SERIES_SEARCH_FIELDS = [
  "id",
  "title",
  "title_english",
  "title_native",
  "title_romaji",
  "slug",
  "synopsis",
  "poster_image.filename_disk",
  "backdrop_image.filename_disk",
  "content_rating",
  "status",
  "category.id",
  "category.name",
  "category.slug",
  "genres.genres_id.id",
  "genres.genres_id.name",
  "genres.genres_id.slug",
  "seasons.id",
  "seasons.season_number",
  "seasons.release_year",
  "seasons.mal_score",
  "seasons.airing_status",
  "seasons.type.name",
  "date_created",
];

const SERIES_FIELDS = [
  "id",
  "title",
  "title_english",
  "title_native",
  "title_romaji",
  "slug",
  "synopsis",
  "synopsis_id",
  "poster_image.filename_disk",
  "backdrop_image.filename_disk",
  "logo_image.filename_disk",
  "trailer_url",
  "content_rating",
  "original_language",
  "is_featured",
  "status",
  "category.id",
  "category.name",
  "category.slug",
  "genres.id",
  "genres.genres_id.id",
  "genres.genres_id.name",
  "genres.genres_id.slug",
  "seasons.id",
  "seasons.season_number",
  "seasons.title",
  "seasons.synopsis",
  "seasons.synopsis_id",
  "seasons.poster_image.filename_disk",
  "seasons.airing_status",
  "seasons.broadcast_day",
  "seasons.broadcast_time",
  "seasons.mal_score",
  "seasons.studio.name",
  "seasons.release_year",
  "seasons.type.name",
  "seasons.total_episodes",
  "seasons.is_premium",
  "seasons.status",
];

const SUBTITLE_FIELDS = [
  "id",
  "subtitles.id",
  "subtitles.language",
  "subtitles.label",
  "subtitles.format",
  "subtitles.file.filename_disk",
  "subtitles.file.filename_download",
  "subtitles.file.type",
  "subtitles.file_url",
  "subtitles.is_default",
  "subtitles.sort",
];

const EPISODE_LIST_FIELDS = [
  "id",
  "number",
  "title",
  "title_id",
  "thumbnail.filename_disk",
  "duration",
  "air_date",
  "is_filler",
  "is_premium",
  "season_id.id",
  "season_id.season_number",
  "series_id.id",
  "series_id.title",
];

const EPISODE_FIELDS = [
  "id",
  "number",
  "title",
  "title_id",
  "synopsis",
  "thumbnail.filename_disk",
  "duration",
  "air_date",
  "series_id.id",
  "series_id.title",
  "season_id.id",
  "season_id.season_number",
  "season_id.poster_image.filename_disk",
  "season_id.type.name",
  "season_id.title",
  "season_id.title_english",
  "season_id.title_romaji",
  "is_filler",
  "is_premium",
  "subtitle_offset_percent",
  "season_id.subtitle_offset_percent",
  "series_id.subtitle_offset_percent",
  "videos.id",
  "videos.quality",
  "videos.file_size",
  "videos.codec",
  "videos.status",
  "segments.id",
  "segments.type",
  "segments.start_time",
  "segments.end_time",
  "subtitles.id",
  "subtitles.language",
  "subtitles.label",
  "subtitles.format",
  "subtitles.file.filename_disk",
  "subtitles.file.filename_download",
  "subtitles.file.type",
  "subtitles.file_url",
  "subtitles.is_default",
  "subtitles.sort",
];

const JIKAN_FIELDS = `
  id
  mal_id
  title
  title_english
  title_japanese
  title_synonyms
  titles
  synopsis
  background
  score
  scored_by
  rank
  popularity
  members
  favorites
  type
  source
  status
  airing
  episodes
  duration
  rating
  season
  year
  aired
  broadcast
  images
  trailer
  genres
  explicit_genres
  themes
  demographics
  studios
  producers
  licensors
  url
  relations
  streaming
`;

const sessionCache = new Map();
let settingsCache = { value: null, at: 0 };

class Dongha {
  constructor({ baseUrl = DEFAULT_BASE_URL, accessToken = null } = {}) {
    this.base = String(baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.accessToken = accessToken || null;
    this.client = axios.create({
      baseURL: this.base,
      responseType: "arraybuffer",
      headers: {
        accept: "application/json",
        "accept-encoding": "identity",
      },
      timeout: 30_000,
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

  _parseBool(val, def = true) {
    if (val === undefined || val === null || val === "") return def;
    if (typeof val === "boolean") return val;
    const s = String(val).trim().toLowerCase();
    return s !== "false" && s !== "0" && s !== "no";
  }

  _sessionValid(value) {
    if (!value || !value.session_id || !value.kid || !value.session_secret) return false;
    if (!value.expires_at) return true;
    const now = Math.floor(Date.now() / 1000);
    return now < Number(value.expires_at) - 30;
  }

  async _bootstrap(token = null, force = false) {
    const cacheKey = token || "__guest__";
    const existing = sessionCache.get(cacheKey);
    if (!force && existing && this._sessionValid(existing.session)) {
      return existing;
    }
    if (!force && existing?.inflight) {
      return existing.inflight;
    }

    const entry = existing || { session: null, keyCache: new Map(), inflight: null };
    sessionCache.set(cacheKey, entry);

    entry.inflight = (async () => {
      try {
        console.log(`[Dongha] Bootstrap gateway session (${token ? "user" : "guest"})...`);
        const headers = { "content-type": "application/json" };
        if (token) headers.authorization = `Bearer ${token}`;

        const res = await this.client({
          method: "POST",
          url: "/gateway/session/bootstrap",
          headers,
          data: JSON.stringify({ platform: "android" }),
          validateStatus: () => true,
        });

        const text = Buffer.from(res.data || "").toString("utf8");
        let json = null;
        try {
          json = JSON.parse(text);
        } catch {
          throw new Error(`Gateway bootstrap returned invalid JSON [${res.status}]`);
        }

        const data = json && json.data ? json.data : json;
        if (res.status >= 400 || !data || !data.session_id) {
          throw new Error(data?.message || data?.error || `Gateway bootstrap failed (${res.status})`);
        }

        if (data.expires_at && Number(data.expires_at) > 1e12) {
          data.expires_at = Math.floor(Number(data.expires_at) / 1000);
        }

        entry.session = data;
        entry.keyCache.clear();
        return entry;
      } finally {
        entry.inflight = null;
      }
    })();

    return entry.inflight;
  }

  _deriveKey(entry) {
    const sess = entry.session;
    const cached = entry.keyCache.get(sess.kid);
    if (cached) return cached;

    const key = Buffer.from(
      hkdfSync(
        "sha256",
        Buffer.from(sess.session_secret, "base64"),
        Buffer.from(sess.session_id, "utf8"),
        Buffer.from(`dongha-gateway|v1|${sess.scope}|${sess.kid}`, "utf8"),
        32
      )
    );
    entry.keyCache.set(sess.kid, key);
    return key;
  }

  _decryptEnvelope(envelope, method, pathname, entry) {
    const nonce = Buffer.from(envelope.nonce || "", "base64");
    const raw = Buffer.from(envelope.ciphertext || "", "base64");
    if (nonce.length !== 12 || raw.length < 17) {
      throw new Error("Gateway envelope has an invalid nonce or ciphertext");
    }

    const tag = raw.subarray(raw.length - 16);
    const ciphertext = raw.subarray(0, raw.length - 16);
    const aad = Buffer.from(
      [
        method.toUpperCase(),
        pathname,
        envelope.upstream,
        String(envelope.status),
        envelope.content_type,
        envelope.kid,
      ].join("\n"),
      "utf8"
    );

    try {
      const decipher = createDecipheriv("chacha20-poly1305", this._deriveKey(entry), nonce, {
        authTagLength: 16,
      });
      decipher.setAAD(aad);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    } catch {
      throw new Error("Gateway envelope authentication failed (DECRYPT_FAILED)");
    }
  }

  _maybeGunzip(buffer) {
    if (buffer.length >= 2 && buffer[0] === 0x1f && buffer[1] === 0x8b) {
      try {
        return gunzipSync(buffer);
      } catch {
        return buffer;
      }
    }
    return buffer;
  }

  _decodeBody(buffer, contentType) {
    const unpacked = this._maybeGunzip(buffer);
    const type = String(contentType || "").toLowerCase();
    if (type.includes("json") || unpacked[0] === 0x7b || unpacked[0] === 0x5b) {
      try {
        return JSON.parse(unpacked.toString("utf8"));
      } catch {
        return unpacked.toString("utf8");
      }
    }
    return unpacked.toString("utf8");
  }

  _buildQuery(params = {}) {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null || value === "") continue;
      if (Array.isArray(value)) search.set(key, value.join(","));
      else if (typeof value === "object") search.set(key, JSON.stringify(value));
      else search.set(key, String(value));
    }
    const text = search.toString();
    return text ? `?${text}` : "";
  }

  async _req({ method = "GET", url, body = null, headers = {}, auth = true, token = null, retry = true } = {}) {
    const activeToken = auth === false ? null : token ?? this.accessToken;
    const entry = await this._bootstrap(activeToken, false);
    const current = entry.session;

    const target = /^https?:/i.test(url) ? url : `${this.base}${url.startsWith("/") ? url : `/${url}`}`;
    const parsedUrl = new URL(target);

    const reqHeaders = {
      "x-gateway-kid": current.kid,
      ...headers,
    };
    if (activeToken) {
      reqHeaders.authorization = `Bearer ${activeToken}`;
    }

    let payload = body;
    if (payload !== undefined && payload !== null) {
      const isRaw =
        Buffer.isBuffer(payload) ||
        payload instanceof ArrayBuffer ||
        payload instanceof Uint8Array ||
        payload instanceof URLSearchParams;
      if (isRaw) {
        payload = payload instanceof URLSearchParams ? payload.toString() : payload;
      } else {
        payload = JSON.stringify(payload);
      }
      if (!reqHeaders["content-type"]) {
        reqHeaders["content-type"] = "application/json";
      }
    }

    const res = await this.client({
      method: method.toUpperCase(),
      url: target,
      headers: reqHeaders,
      data: payload,
      validateStatus: () => true,
    });

    const buffer = Buffer.from(res.data || "");
    const contentType = res.headers?.["content-type"] || "";

    let envelope = null;
    if (buffer.length && buffer[0] === 0x7b) {
      try {
        envelope = JSON.parse(buffer.toString("utf8"));
      } catch {
        envelope = null;
      }
    }

    let finalStatus = res.status;
    let finalContentType = contentType;
    let finalBuffer = buffer;
    let finalData;

    if (envelope && envelope.alg === "C20P") {
      if (envelope.v !== 1) {
        throw new Error(`Unsupported gateway envelope version ${envelope.v}`);
      }
      finalBuffer = this._maybeGunzip(this._decryptEnvelope(envelope, method, parsedUrl.pathname, entry));
      finalStatus = Number(envelope.status ?? res.status);
      finalContentType = envelope.content_type || contentType;
      finalData = this._decodeBody(finalBuffer, finalContentType);
    } else {
      if (res.status === 428 && retry) {
        sessionCache.delete(activeToken || "__guest__");
        return this._req({ method, url, body, headers, auth, token, retry: false });
      }
      finalData = this._decodeBody(buffer, contentType);
    }

    if (finalStatus >= 400 || (finalData && Array.isArray(finalData.errors))) {
      const firstErr = Array.isArray(finalData?.errors) ? finalData.errors[0] : null;
      const code = firstErr?.extensions?.code || finalData?.error || "";
      const msg =
        firstErr?.message ||
        finalData?.message ||
        `Gateway request failed with status ${finalStatus}`;
      throw new Error(code ? `${code} [${finalStatus}]: ${msg}` : `${msg} [${finalStatus}]`);
    }

    if (finalData && typeof finalData === "object" && Object.prototype.hasOwnProperty.call(finalData, "data")) {
      return { data: finalData.data, buffer: finalBuffer, contentType: finalContentType };
    }
    return { data: finalData, buffer: finalBuffer, contentType: finalContentType };
  }

  async _graphql(query, variables) {
    const res = await this._req({
      method: "POST",
      url: "/graphql",
      body: { query, variables },
    });
    return res.data;
  }

  async _jikanSearch(query, { limit = 20, page = 1, sort = null } = {}) {
    const document = `query($search:String,$limit:Int,$page:Int,$sort:[String]){jikan_anime(search:$search,limit:$limit,page:$page,sort:$sort){${JIKAN_FIELDS}}}`;
    const data = await this._graphql(document, {
      search: query ?? null,
      limit: Number(limit) || 20,
      page: Number(page) || 1,
      sort: sort ? (Array.isArray(sort) ? sort : [sort]) : null,
    });
    return data?.jikan_anime ?? [];
  }

  async _jikanList({ limit = 20, page = 1, sort = ["-members"] } = {}) {
    const document = `query($limit:Int,$page:Int,$sort:[String]){jikan_anime(limit:$limit,page:$page,sort:$sort){${JIKAN_FIELDS}}}`;
    const data = await this._graphql(document, {
      limit: Number(limit) || 20,
      page: Number(page) || 1,
      sort: sort ? (Array.isArray(sort) ? sort : [sort]) : ["-members"],
    });
    return data?.jikan_anime ?? [];
  }

  async _jikanAnime(idOrMalId) {
    const value = String(idOrMalId);
    if (/^\d+$/.test(value)) {
      const document = `query($id:Int!){jikan_anime(filter:{mal_id:{_eq:$id}},limit:1){${JIKAN_FIELDS}}}`;
      const data = await this._graphql(document, { id: Number(value) });
      return data?.jikan_anime?.[0] ?? null;
    }
    const document = `query($id:ID!){jikan_anime_by_id(id:$id){${JIKAN_FIELDS}}}`;
    const data = await this._graphql(document, { id: value });
    return data?.jikan_anime_by_id ?? null;
  }

  async login({ email = "", password = "", otp = "", mode = "json" } = {}) {
    console.log("[Dongha] Menjalankan 'login'...");
    try {
      if (!email || !password) {
        throw new Error("Parameter 'email' dan 'password' wajib diisi.");
      }
      const payload = { email, password, mode };
      if (otp) payload.otp = otp;

      const { data } = await this._req({
        method: "POST",
        url: "/auth/login",
        body: payload,
        auth: false,
      });
      const token = data?.access_token;
      if (!token) {
        throw new Error("Login tidak mengembalikan access_token.");
      }
      const entry = await this._bootstrap(token, true);
      return {
        status: true,
        result: this._snake({ ...data, session: entry.session }),
      };
    } catch (e) {
      console.error("[Dongha][ERR] login:", e.message);
      return { status: false, result: e.message };
    }
  }

  async loginGoogle({ id_token = "", idToken = "" } = {}) {
    console.log("[Dongha] Menjalankan 'login_google'...");
    try {
      const tok = id_token || idToken;
      if (!tok) throw new Error("Parameter 'id_token' wajib diisi.");

      const { data } = await this._req({
        method: "POST",
        url: "/oauth/google",
        body: { id_token: tok },
        auth: false,
      });
      const token = data?.access_token || data?.token || data?.session?.access_token;
      if (!token) {
        throw new Error("Google login tidak mengembalikan access_token.");
      }
      const entry = await this._bootstrap(token, true);
      return {
        status: true,
        result: this._snake({ ...data, session: entry.session }),
      };
    } catch (e) {
      console.error("[Dongha][ERR] loginGoogle:", e.message);
      return { status: false, result: e.message };
    }
  }

  async refresh({ refresh_token = "", refreshToken = "" } = {}) {
    console.log("[Dongha] Menjalankan 'refresh'...");
    try {
      const rt = refresh_token || refreshToken;
      if (!rt) throw new Error("Parameter 'refresh_token' wajib diisi.");

      const { data } = await this._req({
        method: "POST",
        url: "/auth/refresh",
        body: { refresh_token: rt, mode: "json" },
        auth: false,
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[Dongha][ERR] refresh:", e.message);
      return { status: false, result: e.message };
    }
  }

  async me({ token = "", access_token = "" } = {}) {
    console.log("[Dongha] Menjalankan 'me'...");
    try {
      const tok = token || access_token || this.accessToken;
      if (!tok) throw new Error("Parameter 'token' (access_token) wajib diisi.");
      const { data } = await this._req({ url: "/users/me", token: tok });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[Dongha][ERR] me:", e.message);
      return { status: false, result: e.message };
    }
  }

  async home({ category = "", sort = "-members", limit = 20, page = 1, token = "", access_token = "" } = {}) {
    console.log("[Dongha] Menjalankan 'home'...");
    try {
      const tok = token || access_token || this.accessToken;
      if (!tok) {
        const list = await this._jikanList({ sort, limit, page });
        return { status: true, result: this._snake(list) };
      }
      const query = this._buildQuery({ category });
      const { data } = await this._req({ url: `/home-feed${query}`, token: tok });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[Dongha][ERR] home:", e.message);
      return { status: false, result: e.message };
    }
  }

  async catalog({ id = "", token = "", access_token = "", ...rest } = {}) {
    console.log("[Dongha] Menjalankan 'catalog'...");
    try {
      if (!id) throw new Error("Parameter 'id' catalog wajib diisi.");
      const tok = token || access_token || this.accessToken;
      const query = this._buildQuery(rest);
      const { data } = await this._req({
        url: `/home-feed/catalog/${encodeURIComponent(id)}${query}`,
        token: tok,
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[Dongha][ERR] catalog:", e.message);
      return { status: false, result: e.message };
    }
  }

  async latest({ limit = 20, page = 1, token = "", access_token = "" } = {}) {
    console.log("[Dongha] Menjalankan 'latest'...");
    try {
      const tok = token || access_token || this.accessToken;
      const query = this._buildQuery({ limit, page });
      const { data } = await this._req({ url: `/latest-episodes${query}`, token: tok });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[Dongha][ERR] latest:", e.message);
      return { status: false, result: e.message };
    }
  }

  async filters({ token = "", access_token = "" } = {}) {
    console.log("[Dongha] Menjalankan 'filters'...");
    try {
      const tok = token || access_token || this.accessToken;
      const { data } = await this._req({ url: "/explore/filters", token: tok });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[Dongha][ERR] filters:", e.message);
      return { status: false, result: e.message };
    }
  }

  async search({
    q = "",
    query = "",
    keyword = "",
    search = "",
    genre = "",
    sort = "",
    limit = 20,
    offset = 0,
    page = 1,
    token = "",
    access_token = "",
  } = {}) {
    console.log("[Dongha] Menjalankan 'search'...");
    try {
      const term = String(q || query || keyword || search || "").trim();
      const tok = token || access_token || this.accessToken;

      if (!tok) {
        const list = await this._jikanSearch(term || null, { limit, page, sort: sort || null });
        return { status: true, result: this._snake(list) };
      }

      const filters = [{ status: { _eq: "published" } }];
      if (term) {
        filters.push({
          _or: [
            { title: { _icontains: term } },
            { title_english: { _icontains: term } },
            { title_native: { _icontains: term } },
            { title_romaji: { _icontains: term } },
          ],
        });
      }
      if (genre) {
        filters.push({ genres: { genres_id: { slug: { _eq: genre } } } });
      }

      const params = {
        filter: { _and: filters },
        sort: sort || "-date_created",
        limit: Number(limit) || 20,
        offset: Number(offset) || 0,
        fields: SERIES_SEARCH_FIELDS,
      };
      const { data } = await this._req({
        url: `/items/series${this._buildQuery(params)}`,
        token: tok,
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[Dongha][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async series({ id = "", token = "", access_token = "" } = {}) {
    console.log("[Dongha] Menjalankan 'series'...");
    try {
      if (!id) throw new Error("Parameter 'id' series wajib diisi.");
      const tok = token || access_token || this.accessToken;
      const { data } = await this._req({
        url: `/items/series/${encodeURIComponent(id)}${this._buildQuery({ fields: SERIES_FIELDS })}`,
        token: tok,
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[Dongha][ERR] series:", e.message);
      return { status: false, result: e.message };
    }
  }

  async episodes({ season_id = "", seasonId = "", id = "", sort = "number", limit = 100, offset = 0, token = "", access_token = "" } = {}) {
    console.log("[Dongha] Menjalankan 'episodes'...");
    try {
      const sid = season_id || seasonId || id;
      const tok = token || access_token || this.accessToken;
      const filter = sid ? { season_id: { _eq: sid } } : undefined;
      const params = {
        filter,
        sort,
        limit: Number(limit) || 100,
        offset: Number(offset) || 0,
        fields: EPISODE_LIST_FIELDS,
      };
      const { data } = await this._req({
        url: `/items/episodes${this._buildQuery(params)}`,
        token: tok,
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[Dongha][ERR] episodes:", e.message);
      return { status: false, result: e.message };
    }
  }

  async episode({ id = "", episode_id = "", token = "", access_token = "" } = {}) {
    console.log("[Dongha] Menjalankan 'episode'...");
    try {
      const epId = id || episode_id;
      if (!epId) throw new Error("Parameter 'id' episode wajib diisi.");
      const tok = token || access_token || this.accessToken;
      const { data } = await this._req({
        url: `/items/episodes/${encodeURIComponent(epId)}${this._buildQuery({ fields: EPISODE_FIELDS })}`,
        token: tok,
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[Dongha][ERR] episode:", e.message);
      return { status: false, result: e.message };
    }
  }

  async detail({ id = "", mal_id = "", token = "", access_token = "" } = {}) {
    console.log("[Dongha] Menjalankan 'detail'...");
    try {
      const value = String(id || mal_id || "").trim();
      if (!value) throw new Error("Parameter 'id' wajib diisi.");
      const tok = token || access_token || this.accessToken;

      if (/^\d+$/.test(value)) {
        const anime = await this._jikanAnime(value);
        return { status: true, result: this._snake(anime) };
      }

      if (tok) {
        try {
          return await this.series({ id: value, token: tok });
        } catch (err) {
          if (!String(err.message).includes("[404]")) throw err;
          return await this.episode({ id: value, token: tok });
        }
      }

      if (UUID_RE.test(value)) {
        throw new Error("Authentication required: UUID series membutuhkan parameter 'token'.");
      }

      const anime = await this._jikanAnime(value);
      return { status: true, result: this._snake(anime) };
    } catch (e) {
      console.error("[Dongha][ERR] detail:", e.message);
      return { status: false, result: e.message };
    }
  }

  async _getSettings(force = false) {
    const now = Date.now();
    if (!force && settingsCache.value && now - settingsCache.at < SETTINGS_TTL) {
      return settingsCache.value;
    }
    const document = `query{app_settings{app_name,app_version,maintenance_mode,maintenance_message,force_update_version,assets_public_url,r2_public_url,social_enabled,contact_email,default_subtitle_language,terms_of_service_updated_at,privacy_policy_updated_at,disclaimer_updated_at}}`;
    const data = await this._graphql(document);
    const value = data?.app_settings ?? null;
    settingsCache = { value, at: now };
    return value;
  }

  async settings({ force = false } = {}) {
    console.log("[Dongha] Menjalankan 'settings'...");
    try {
      const value = await this._getSettings(this._parseBool(force, false));
      return { status: true, result: this._snake(value) };
    } catch (e) {
      console.error("[Dongha][ERR] settings:", e.message);
      return { status: false, result: e.message };
    }
  }

  async _buildAssetUrl(name, options = {}) {
    if (!name) return name;
    if (/^https?:/i.test(name)) return name;
    let base = options.base;
    if (!base && options.cdn) {
      const config = await this._getSettings().catch(() => null);
      base = config?.assets_public_url;
    }
    if (!base) base = this.base;
    const url = new URL(`${String(base).replace(/\/+$/, "")}/assets/${encodeURIComponent(name)}`);
    if (options.width) url.searchParams.set("width", String(Math.round(Number(options.width))));
    if (options.quality) url.searchParams.set("quality", String(options.quality));
    if (options.format) url.searchParams.set("format", options.format);
    if (options.height) url.searchParams.set("height", String(Math.round(Number(options.height))));
    if (options.fit) url.searchParams.set("fit", options.fit);
    if (options.withoutEnlargement !== false) url.searchParams.set("withoutEnlargement", "true");
    return url.toString();
  }

  async subtitles({ id = "", episode_id = "", episodeId = "", token = "", access_token = "", cdn = false } = {}) {
    console.log("[Dongha] Menjalankan 'subtitles'...");
    try {
      const epId = id || episode_id || episodeId;
      if (!epId) throw new Error("Parameter 'id' episode wajib diisi.");
      const tok = token || access_token || this.accessToken;
      if (!tok) throw new Error("UNAUTHENTICATED [401]: Parameter 'token' wajib diisi.");

      const { data } = await this._req({
        url: `/items/episodes/${encodeURIComponent(epId)}${this._buildQuery({ fields: SUBTITLE_FIELDS })}`,
        token: tok,
      });
      const list = Array.isArray(data?.subtitles) ? data.subtitles : [];
      const mapped = await Promise.all(
        list.map(async (item) => {
          const srt = item.file?.filename_disk
            ? await this._buildAssetUrl(item.file.filename_disk, { cdn: this._parseBool(cdn, false) })
            : item.file_url || null;
          return {
            ...item,
            vtt_url: item.id ? `${this.base}/subtitles-vtt/${encodeURIComponent(item.id)}` : null,
            srt_url: srt,
          };
        })
      );
      return { status: true, result: this._snake(mapped) };
    } catch (e) {
      console.error("[Dongha][ERR] subtitles:", e.message);
      return { status: false, result: e.message };
    }
  }

  async subtitleVtt({ id = "", subtitle_id = "", subtitleId = "" } = {}) {
    console.log("[Dongha] Menjalankan 'subtitle_vtt'...");
    try {
      const subId = id || subtitle_id || subtitleId;
      if (!subId) throw new Error("Parameter 'id' subtitle wajib diisi.");
      const { data } = await this._req({
        url: `/subtitles-vtt/${encodeURIComponent(subId)}`,
        auth: false,
      });
      return { status: true, result: data };
    } catch (e) {
      console.error("[Dongha][ERR] subtitleVtt:", e.message);
      return { status: false, result: e.message };
    }
  }

  async stream({ id = "", episode_id = "", episodeId = "", subtitles = true, token = "", access_token = "" } = {}) {
    console.log("[Dongha] Menjalankan 'stream'...");
    try {
      const epId = id || episode_id || episodeId;
      if (!epId) throw new Error("Parameter 'id' episode wajib diisi.");
      const tok = token || access_token || this.accessToken;
      if (!tok) throw new Error("UNAUTHENTICATED [401]: Parameter 'token' wajib diisi untuk stream.");

      const { data } = await this._req({
        url: `/media/episodes/${encodeURIComponent(epId)}/sources`,
        token: tok,
      });

      const includeSub = this._parseBool(subtitles, true);
      if (!includeSub) {
        return { status: true, result: this._snake(data) };
      }

      const subRes = await this.subtitles({ id: epId, token: tok });
      const subList = subRes.status ? subRes.result : [];
      if (data && typeof data === "object" && !Array.isArray(data)) {
        return { status: true, result: this._snake({ ...data, subtitles: subList }) };
      }
      return { status: true, result: this._snake({ videos: data, subtitles: subList }) };
    } catch (e) {
      console.error("[Dongha][ERR] stream:", e.message);
      return { status: false, result: e.message };
    }
  }

  async asset({ name = "", file = "", width = "", height = "", quality = "", format = "", fit = "", cdn = false } = {}) {
    console.log("[Dongha] Menjalankan 'asset'...");
    try {
      const target = name || file;
      if (!target) throw new Error("Parameter 'name' atau 'file' wajib diisi.");
      const url = await this._buildAssetUrl(target, {
        width,
        height,
        quality,
        format,
        fit,
        cdn: this._parseBool(cdn, false),
      });
      const res = await axios.get(url, {
        responseType: "arraybuffer",
        headers: { "accept-encoding": "identity" },
        timeout: 30_000,
      });
      return {
        status: true,
        result: {
          url,
          content_type: res.headers["content-type"] || "application/octet-stream",
          size: res.data.byteLength,
        },
        _buffer: Buffer.from(res.data),
      };
    } catch (e) {
      console.error("[Dongha][ERR] asset:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "dongha",
  aliases: ["/api/anime/dongha_id"],
  description: "Dongha v1.7.6 Gateway API (sumber: gateway.dongha.id)",
  category: "anime",
  example: "/api/anime/dongha?action=home&limit=10",
  required: ["action"],
  options: {
    action: [
      "home",
      "search",
      "detail",
      "series",
      "episodes",
      "episode",
      "stream",
      "subtitles",
      "subtitle_vtt",
      "latest",
      "catalog",
      "filters",
      "settings",
      "login",
      "login_google",
      "refresh",
      "me",
      "asset",
    ],
  },
  methods: ["GET", "POST"],
  path: "/api/anime/dongha",
  async execute({ action, req, res, ...params }) {
    const valid = [
      "home",
      "search",
      "detail",
      "series",
      "episodes",
      "episode",
      "stream",
      "subtitles",
      "subtitle_vtt",
      "latest",
      "catalog",
      "filters",
      "settings",
      "login",
      "login_google",
      "refresh",
      "me",
      "asset",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const bearer = req?.headers?.authorization?.replace(/^Bearer\s+/i, "").trim();
    const api = new Dongha({ accessToken: params.token || params.access_token || bearer || null });

    try {
      let response;
      switch (action) {
        case "home":
          response = await api.home(params);
          break;
        case "search":
          response = await api.search(params);
          break;
        case "detail":
          response = await api.detail(params);
          break;
        case "series":
          response = await api.series(params);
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
        case "subtitles":
          response = await api.subtitles(params);
          break;
        case "subtitle_vtt":
          response = await api.subtitleVtt(params);
          if (response.status && (params.raw === true || params.raw === "true")) {
            res.setHeader("Content-Type", "text/vtt; charset=utf-8");
            return res.status(200).send(response.result);
          }
          break;
        case "latest":
          response = await api.latest(params);
          break;
        case "catalog":
          response = await api.catalog(params);
          break;
        case "filters":
          response = await api.filters(params);
          break;
        case "settings":
          response = await api.settings(params);
          break;
        case "login":
          response = await api.login(params);
          break;
        case "login_google":
          response = await api.loginGoogle(params);
          break;
        case "refresh":
          response = await api.refresh(params);
          break;
        case "me":
          response = await api.me(params);
          break;
        case "asset":
          response = await api.asset(params);
          if (response.status && (params.raw === true || params.raw === "true")) {
            res.setHeader("Content-Type", response.result.content_type);
            return res.status(200).send(response._buffer);
          }
          if (response._buffer) delete response._buffer;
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