import axios from "axios";
import http2 from "node:http2";
import { randomUUID } from "node:crypto";

const BASE_URL = "https://moj-apis.sharechat.com";
const DEFAULT_LANG = "Hindi";
const APP_VERSION = "264002";

const TENANT = "moj";
const USER_AGENT = "MojPWA/2026.40.2";
const SIGNUP_APP_VERSION = "2026.40.2";
const MIN_REQUEST_INTERVAL_MS = 400;
const RATE_LIMIT_RETRY_MS = 2500;

const TLS_OPTIONS = {
  ciphers:
    "TLS_AES_128_GCM_SHA256:TLS_AES_256_GCM_SHA384:TLS_CHACHA20_POLY1305_SHA256:ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-ECDSA-CHACHA20-POLY1305:ECDHE-RSA-CHACHA20-POLY1305:ECDHE-RSA-AES128-SHA:ECDHE-RSA-AES256-SHA:AES128-GCM-SHA256:AES256-GCM-SHA384:AES128-SHA:AES256-SHA",
  sigalgs:
    "ecdsa_secp256r1_sha256:rsa_pss_rsae_sha256:rsa_pkcs1_sha256:ecdsa_secp384r1_sha384:rsa_pss_rsae_sha384:rsa_pkcs1_sha384:ecdsa_secp521r1_sha512:rsa_pss_rsae_sha512:rsa_pkcs1_sha512",
  ecdhCurve: "X25519:P-256:P-384",
  minVersion: "TLSv1.2",
  maxVersion: "TLSv1.3",
};

let cachedSession = null;
let sessionPromise = null;
let requestChain = Promise.resolve();
let lastRequestAt = 0;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class Moj {
  constructor() {
    this.base = BASE_URL;
    this.ua = USER_AGENT;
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

  _throttle(task) {
    const run = requestChain.then(async () => {
      const wait = MIN_REQUEST_INTERVAL_MS - (Date.now() - lastRequestAt);
      if (wait > 0) await sleep(wait);
      lastRequestAt = Date.now();
      return task();
    });
    requestChain = run.catch(() => {});
    return run;
  }

  _buildQuery(params = {}) {
    const search = new URLSearchParams();
    for (const key of Object.keys(params)) {
      const value = params[key];
      if (value === undefined || value === null || value === "") continue;
      search.append(key, String(value));
    }
    const query = search.toString();
    return query ? `?${query}` : "";
  }

  _rawH2({ path, method = "GET", headers = {}, body }) {
    return new Promise((resolve, reject) => {
      const client = http2.connect(this.base, TLS_OPTIONS);
      let settled = false;
      const fail = (error) => {
        if (settled) return;
        settled = true;
        client.close();
        reject(error);
      };
      client.on("error", fail);

      const requestHeaders = {
        ":method": method,
        ":path": path,
        "user-agent": this.ua,
        accept: "application/json",
        ...headers,
      };

      let payload = null;
      if (body !== undefined && body !== null) {
        payload = Buffer.from(typeof body === "string" ? body : JSON.stringify(body));
        requestHeaders["content-type"] = "application/json";
        requestHeaders["content-length"] = String(payload.length);
      }

      let request;
      try {
        request = client.request(requestHeaders);
      } catch (error) {
        fail(error);
        return;
      }

      let responseHeaders = {};
      const chunks = [];
      request.on("response", (hdrs) => {
        responseHeaders = hdrs;
      });
      request.on("data", (chunk) => chunks.push(chunk));
      request.on("end", () => {
        if (settled) return;
        settled = true;
        client.close();
        resolve({
          status: Number(responseHeaders[":status"]),
          headers: responseHeaders,
          text: Buffer.concat(chunks).toString("utf8"),
        });
      });
      request.on("error", fail);
      if (payload) request.write(payload);
      request.end();
    });
  }

  async _performSignup() {
    console.log("[Moj] Membuat guest session baru (/signUp)...");
    const deviceId = randomUUID();
    const body = {
      name: "MojUser",
      phone: "9116969696969",
      appVersion: SIGNUP_APP_VERSION,
      countryAreaCode: "91",
      language: DEFAULT_LANG,
      deviceId,
    };

    let response = await this._throttle(() =>
      this._rawH2({
        path: "/signUp",
        method: "POST",
        headers: { "client-type": "MojPWA", "x-tenant": TENANT, "content-type": "application/json" },
        body,
      })
    );

    if (response.status === 429) {
      await sleep(RATE_LIMIT_RETRY_MS);
      response = await this._throttle(() =>
        this._rawH2({
          path: "/signUp",
          method: "POST",
          headers: { "client-type": "MojPWA", "x-tenant": TENANT, "content-type": "application/json" },
          body,
        })
      );
    }

    let data = null;
    try {
      data = JSON.parse(response.text);
    } catch {
      data = null;
    }

    const payload = data?.payload;
    if (response.status !== 200 || !payload?.id || !payload?.secret) {
      const message = data?.msg || data?.error || response.text.slice(0, 300);
      throw new Error(`Moj guest signup failed: ${response.status} ${message}`);
    }

    return {
      deviceId,
      userId: String(payload.id),
      secret: String(payload.secret),
      accessToken: String(payload.access_token || payload.authToken),
      refreshToken: payload.refresh_token ? String(payload.refresh_token) : null,
      tenant: payload.tenant || TENANT,
      handle: payload.handle ?? null,
      expiresIn: payload.expires_in ?? null,
    };
  }

  async _ensureSession(force = false) {
    if (!force && cachedSession) return cachedSession;
    if (force) {
      cachedSession = null;
      sessionPromise = null;
    }
    if (!sessionPromise) {
      sessionPromise = this._performSignup()
        .then((created) => {
          cachedSession = created;
          return created;
        })
        .finally(() => {
          sessionPromise = null;
        });
    }
    return sessionPromise;
  }

  async _authHeaders() {
    const current = await this._ensureSession(false);
    return {
      "x-sharechat-userid": current.userId,
      "x-sharechat-secret": current.secret,
      "x-sharechat-auth": current.accessToken,
      "x-sharechat-caller": "pwa-moj-service",
      "x-tenant": current.tenant,
      "app-version": APP_VERSION,
      "client-type": "android",
      "package-name": "in.mohalla.video",
      "device-id": current.deviceId,
    };
  }

  async _apiRequest(path, { method = "GET", query = null, body, auth = true, headers = {} } = {}) {
    const fullPath = `${path}${query ? this._buildQuery(query) : ""}`;
    const baseHeaders = auth
      ? await this._authHeaders()
      : { "client-type": "android", "x-tenant": TENANT, "app-version": APP_VERSION };

    const send = () =>
      this._throttle(() =>
        this._rawH2({
          path: fullPath.startsWith("/") ? fullPath : `/${fullPath}`,
          method,
          headers: { ...baseHeaders, ...headers },
          body,
        })
      );

    let response = await send();
    if (response.status === 429) {
      await sleep(RATE_LIMIT_RETRY_MS);
      response = await send();
    }

    let data = null;
    try {
      data = response.text ? JSON.parse(response.text) : null;
    } catch {
      data = null;
    }

    if (response.status < 200 || response.status >= 300) {
      const message = data?.msg || data?.error || data?.message || response.text.slice(0, 300);
      throw new Error(`Moj API ${response.status} ${method} ${path}: ${message}`);
    }
    if (data === null) throw new Error(`Moj API returned non-JSON for ${method} ${path}`);
    return data;
  }

  _toNumber(value, fallback = null) {
    if (value === null || value === undefined || value === "") return fallback;
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  }

  _toIso(value) {
    const seconds = this._toNumber(value);
    return seconds ? new Date(seconds * 1000).toISOString() : null;
  }

  _normalizeVariants(list) {
    if (!Array.isArray(list)) return [];
    return list
      .filter((v) => v && v.url)
      .map((v) => ({ url: v.url, bitrate: this._toNumber(v.bitrate) }));
  }

  _normalizeTags(list) {
    if (!Array.isArray(list)) return [];
    return list
      .filter((tag) => tag && (tag.tagId !== undefined || tag.tagName))
      .map((tag) => ({
        id: tag.tagId === undefined || tag.tagId === null ? null : String(tag.tagId),
        name: tag.tagName ?? null,
        hash: tag.tagHash ?? null,
      }));
  }

  _normalizeSeries(list) {
    if (!Array.isArray(list)) return [];
    return list
      .filter((s) => s && typeof s === "object")
      .map((s) => ({
        id: s.listId ?? null,
        name: s.listName ?? null,
        type: s.listType ?? null,
        part: this._toNumber(s.partNo),
        totalParts: this._toNumber(s.totalParts),
        nextItemId: s.nextItemId === undefined || s.nextItemId === null ? null : String(s.nextItemId),
      }));
  }

  _normalizeAuthor(item) {
    const author = item.ath && typeof item.ath === "object" ? item.ath : {};
    const id = item.a ?? item.authorId ?? author.i ?? null;
    return {
      id: id === null ? null : String(id),
      name: item.n ?? author.n ?? null,
      handle: author.h ?? null,
      avatar: item.y ?? author.pu ?? author.tu ?? null,
      bio: author.s ?? null,
      verified: Boolean(this._toNumber(author.verified ?? item.verified, 0)),
    };
  }

  _normalizeAudio(item) {
    const meta = item.audioMeta || item.musicMeta || null;
    if (!meta && !item.audioId) return null;
    const id = meta?.audioId ?? item.audioId ?? null;
    return {
      id: id === null ? null : String(id),
      name: meta?.audioName ?? null,
      text: meta?.audioText ?? null,
      url: meta?.resourceUrl ?? meta?.standardUrl ?? null,
      thumbnail: meta?.thumbUrl ?? meta?.compressedThumbUrl ?? null,
      durationMs: this._toNumber(meta?.durationInMillis),
    };
  }

  _normalizePost(item, includeRaw = false) {
    const normalized = {
      id: String(item.i ?? item.postId ?? ""),
      type: item.t ?? null,
      kind: item.st ?? null,
      caption: item.c ?? item.encodedText ?? item.encodedTextV2 ?? "",
      permalink: item.permalink ?? null,
      createdAt: this._toIso(item.o),
      durationSeconds: this._toNumber(item.d),
      width: this._toNumber(item.w),
      height: this._toNumber(item.h),
      thumbnail: item.thumb ?? item.b ?? null,
      videoUrl: item.v ?? item.compressedVideoUrl ?? item.attributedVideoUrl ?? null,
      compressedVideoUrl: item.compressedVideoUrl ?? item.v ?? null,
      attributedVideoUrl: item.attributedVideoUrl ?? null,
      h264Variants: this._normalizeVariants(item.bandwidthParsedVideos),
      h265Variants: this._normalizeVariants(item.h265Videos),
      author: this._normalizeAuthor(item),
      stats: {
        views: this._toNumber(item.l),
        likes: this._toNumber(item.lc),
        comments: this._toNumber(item.c2),
        shares: this._toNumber(item.us),
        liked: Boolean(this._toNumber(item.pl, 0)),
      },
      audio: this._normalizeAudio(item),
      tags: this._normalizeTags(item.captionTagsList),
      series: this._normalizeSeries(item.listMeta),
      isPrivate: Boolean(item.isPrivate),
      isMuted: Boolean(item.isMuted),
    };
    if (includeRaw) normalized.raw = item;
    return normalized;
  }

  _normalizeSeriesResult(series) {
    return {
      id: series.id ?? null,
      title: series.title ?? null,
      type: series.type ?? null,
      postId: series.postId === undefined || series.postId === null ? null : String(series.postId),
      status: series.status ?? null,
      thumbnail: series.thumbnail ?? null,
      parts: this._toNumber(series.totalParts),
      subTitles: Array.isArray(series.subTitles) ? series.subTitles : [],
    };
  }

  _normalizeTagResult(tag) {
    return {
      id: String(tag.tagId ?? ""),
      name: tag.tagName ?? null,
      hash: tag.tagHash ?? null,
      score: this._toNumber(tag.score),
      count: this._toNumber(tag.count),
    };
  }

  _normalizeUser(entry, includeRaw = false) {
    const user = entry?.user && typeof entry.user === "object" ? entry.user : entry;
    const normalized = {
      id: String(user.i ?? user.userId ?? ""),
      handle: user.h ?? null,
      name: user.n ?? user.displayName ?? "",
      avatar: user.pu ?? user.tu ?? user.y ?? null,
      bio: user.s ?? "",
      verified: Boolean(this._toNumber(user.verified, 0)),
      followers: this._toNumber(user.a),
      following: this._toNumber(user.b),
      likes: this._toNumber(user.likeCount),
      gender: user.gender ?? null,
      language: user.lang ?? user.language ?? null,
      createdAt: this._toIso(user.createdOn),
    };
    if (includeRaw) normalized.raw = entry;
    return normalized;
  }

  _extractPostId(input) {
    const str = String(input || "").trim();
    if (!str) return "";
    const m = str.match(/(\d{6,})/);
    return m ? m[1] : str;
  }

  _formatRange(range) {
    if (range === undefined || range === null || range === "") return null;
    if (typeof range === "string") return range.startsWith("bytes=") ? range : `bytes=${range}`;
    if (typeof range === "number") return `bytes=0-${range}`;
    const start = range.start ?? 0;
    const end = range.end ?? "";
    return `bytes=${start}-${end}`;
  }

  async session({ create = false } = {}) {
    console.log("[Moj] Menjalankan 'session'...");
    try {
      const sess = await this._ensureSession(this._parseBool(create, false));
      return { status: true, result: this._snake(sess) };
    } catch (e) {
      console.error("[Moj][ERR] session:", e.message);
      return { status: false, result: e.message };
    }
  }

  async searchPosts({
    query = "",
    q = "",
    keyword = "",
    lang = DEFAULT_LANG,
    offset = 0,
    limit = 10,
    pagination,
    session_id,
    search_session_id,
    screen_type,
    include_raw = false,
    raw = false,
  } = {}) {
    console.log("[Moj] Menjalankan 'search_posts'...");
    try {
      const kw = String(query || q || keyword || "").trim();
      if (!kw) throw new Error("Parameter 'q' (atau 'query') wajib diisi.");
      const useRaw = this._parseBool(include_raw || raw, false);
      const data = await this._apiRequest("/search-service/v1.0.0/post-search", {
        query: {
          searchString: kw,
          lang,
          offset: Number(offset) || 0,
          limit: Number(limit) || 10,
          pagination,
          sessionId: session_id,
          searchSessionId: search_session_id,
          screenType: screen_type,
        },
      });
      return {
        status: true,
        result: this._snake({
          query: kw,
          offset: data.offset ?? null,
          posts: (data.postCards ?? []).map((item) => this._normalizePost(item, useRaw)),
        }),
      };
    } catch (e) {
      console.error("[Moj][ERR] search_posts:", e.message);
      return { status: false, result: e.message };
    }
  }

  async searchSeries({
    query = "",
    q = "",
    keyword = "",
    lang = DEFAULT_LANG,
    offset = 0,
    limit = 10,
    include_raw = false,
    raw = false,
  } = {}) {
    console.log("[Moj] Menjalankan 'search_series'...");
    try {
      const kw = String(query || q || keyword || "").trim();
      if (!kw) throw new Error("Parameter 'q' (atau 'query') wajib diisi.");
      const useRaw = this._parseBool(include_raw || raw, false);
      const data = await this._apiRequest("/search-service/v1.0.0/series-search", {
        query: {
          searchString: kw,
          lang,
          offset: Number(offset) || 0,
          limit: Number(limit) || 10,
        },
      });
      return {
        status: true,
        result: this._snake({
          query: kw,
          offset: data.offset ?? null,
          series: (data.series ?? []).map((s) => {
            const norm = this._normalizeSeriesResult(s);
            if (useRaw) norm.raw = s;
            return norm;
          }),
        }),
      };
    } catch (e) {
      console.error("[Moj][ERR] search_series:", e.message);
      return { status: false, result: e.message };
    }
  }

  async searchTags({
    query = "",
    q = "",
    keyword = "",
    lang = DEFAULT_LANG,
    offset = 0,
    limit = 10,
    include_raw = false,
    raw = false,
  } = {}) {
    console.log("[Moj] Menjalankan 'search_tags'...");
    try {
      const kw = String(query || q || keyword || "").trim();
      if (!kw) throw new Error("Parameter 'q' (atau 'query') wajib diisi.");
      const useRaw = this._parseBool(include_raw || raw, false);
      const data = await this._apiRequest("/search-service/v1.0.0/tagSearch", {
        query: {
          searchString: kw,
          lang,
          offset: Number(offset) || 0,
          limit: Number(limit) || 10,
        },
      });
      return {
        status: true,
        result: this._snake({
          query: kw,
          offset: data.offset ?? null,
          tags: (data.tags ?? []).map((tag) => {
            const norm = this._normalizeTagResult(tag);
            if (useRaw) norm.raw = tag;
            return norm;
          }),
        }),
      };
    } catch (e) {
      console.error("[Moj][ERR] search_tags:", e.message);
      return { status: false, result: e.message };
    }
  }

  async searchUsers({
    query = "",
    q = "",
    keyword = "",
    lang = DEFAULT_LANG,
    limit = 20,
    global_start = 0,
    include_raw = false,
    raw = false,
  } = {}) {
    console.log("[Moj] Menjalankan 'search_users'...");
    try {
      const kw = String(query || q || keyword || "").trim();
      if (!kw) throw new Error("Parameter 'q' (atau 'query') wajib diisi.");
      const useRaw = this._parseBool(include_raw || raw, false);
      const data = await this._apiRequest("/search-service/v2.0.0/profileSearch", {
        query: {
          searchString: kw,
          lang,
          limit: Number(limit) || 20,
          globalStart: Number(global_start) || 0,
        },
      });
      return {
        status: true,
        result: this._snake({
          query: kw,
          users: (data.d ?? []).map((entry) => this._normalizeUser(entry, useRaw)),
        }),
      };
    } catch (e) {
      console.error("[Moj][ERR] search_users:", e.message);
      return { status: false, result: e.message };
    }
  }

  async autocomplete({ query = "", q = "", keyword = "", lang = DEFAULT_LANG, search_session_id } = {}) {
    console.log("[Moj] Menjalankan 'autocomplete'...");
    try {
      const kw = String(query || q || keyword || "").trim();
      if (!kw) throw new Error("Parameter 'q' (atau 'query') wajib diisi.");
      const data = await this._apiRequest("/search-service/v2.0.0/autoComplete", {
        query: { query: kw, lang, searchSessionId: search_session_id },
      });
      return { status: true, result: this._snake(data.payload ?? data) };
    } catch (e) {
      console.error("[Moj][ERR] autocomplete:", e.message);
      return { status: false, result: e.message };
    }
  }

  async search({ query = "", q = "", keyword = "", lang = DEFAULT_LANG, offset = 0, limit = 10, include_raw = false, raw = false } = {}) {
    console.log("[Moj] Menjalankan 'search'...");
    try {
      const kw = String(query || q || keyword || "").trim();
      if (!kw) throw new Error("Parameter 'q' (atau 'query') wajib diisi.");
      const opts = { query: kw, lang, offset, limit, include_raw: include_raw || raw };
      const posts = await this.searchPosts(opts);
      if (!posts.status) return posts;
      const series = await this.searchSeries(opts);
      const tags = await this.searchTags(opts);
      const users = await this.searchUsers({ query: kw, lang, include_raw: include_raw || raw });

      return {
        status: true,
        result: this._snake({
          query: kw,
          posts: posts.result.posts,
          series: series.status ? series.result.series : [],
          tags: tags.status ? tags.result.tags : [],
          users: users.status ? users.result.users : [],
        }),
      };
    } catch (e) {
      console.error("[Moj][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async getFeed({ lang = DEFAULT_LANG, include_raw = false, raw = false } = {}) {
    console.log("[Moj] Menjalankan 'feed'...");
    try {
      const useRaw = this._parseBool(include_raw || raw, false);
      const data = await this._apiRequest("/videoFeed", {
        method: "POST",
        body: { message: { lang } },
      });
      const payload = data.payload ?? {};
      return {
        status: true,
        result: this._snake({
          requestId: payload.requestId ?? null,
          subscription: payload.subscription ?? null,
          posts: (payload.d ?? []).map((item) => this._normalizePost(item, useRaw)),
        }),
      };
    } catch (e) {
      console.error("[Moj][ERR] feed:", e.message);
      return { status: false, result: e.message };
    }
  }

  async getPost({ id = "", post_id = "", postId = "", url = "", include_raw = false, raw = false } = {}) {
    console.log("[Moj] Menjalankan 'post'...");
    try {
      const pid = this._extractPostId(post_id || postId || id || url);
      if (!pid) throw new Error("Parameter 'id' (atau 'post_id'/'url') wajib diisi.");
      const useRaw = this._parseBool(include_raw || raw, false);

      const data = await this._apiRequest("/requestType45", {
        method: "POST",
        body: { message: { p: pid, r: 0 } },
      });
      const item = data.payload?.d;
      const deleted = !item || item.isDeleted === true || String(item.authorIdStatus ?? "").split("_")[1] === "0";
      if (deleted) throw new Error(`Post Moj tidak ditemukan atau telah dihapus: ${pid}`);

      return { status: true, result: this._snake(this._normalizePost(item, useRaw)) };
    } catch (e) {
      console.error("[Moj][ERR] post:", e.message);
      return { status: false, result: e.message };
    }
  }

  async getTagFeed({ tag_id = "", tagId = "", id = "", lang = "English", offset, include_raw = false, raw = false } = {}) {
    console.log("[Moj] Menjalankan 'tag_feed'...");
    try {
      const tid = String(tag_id || tagId || id || "").trim();
      if (!tid) throw new Error("Parameter 'tag_id' (atau 'id') wajib diisi.");
      const useRaw = this._parseBool(include_raw || raw, false);
      const data = await this._apiRequest(`/tag-service/v1.0.0/tag/${encodeURIComponent(tid)}/feed/popular`, {
        query: { lang, offset },
      });
      return {
        status: true,
        result: this._snake({
          posts: (data.posts ?? []).map((item) => this._normalizePost(item, useRaw)),
          offset: data.offset ?? null,
        }),
      };
    } catch (e) {
      console.error("[Moj][ERR] tag_feed:", e.message);
      return { status: false, result: e.message };
    }
  }

  async getVideoStream({ id = "", post_id = "", postId = "", url = "", range } = {}) {
    console.log("[Moj] Menjalankan 'stream'...");
    try {
      const postRes = await this.getPost({ id, post_id, postId, url });
      if (!postRes.status) return postRes;

      const post = postRes.result;
      const videoUrl = post.video_url;
      if (!videoUrl) throw new Error(`URL video tidak ditemukan untuk post: ${post.id}`);

      const headers = {};
      const rangeHeader = this._formatRange(range);
      if (rangeHeader) headers.Range = rangeHeader;

      const res = await axios.get(videoUrl, {
        headers,
        responseType: "stream",
        timeout: 60_000,
        validateStatus: () => true,
      });

      if (res.status >= 400) {
        throw new Error(`Stream video gagal -> HTTP ${res.status}`);
      }

      return {
        status: true,
        result: {
          post_id: post.id,
          url: videoUrl,
          http_status: res.status,
          content_type: res.headers["content-type"] || "video/mp4",
          content_length: this._toNumber(res.headers["content-length"]),
          accept_ranges: res.headers["accept-ranges"] || null,
        },
        _stream: res.data,
      };
    } catch (e) {
      console.error("[Moj][ERR] stream:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "moj",
  aliases: ["/api/downloader/moj","/api/downloader/moj_video","/api/downloader/sharechat_moj","/api/film/moj"],
  description: "Moj Short Video Search, Feed & Stream API (sumber: moj-apis.sharechat.com)",
  category: "download",
  example: "/api/download/moj?action=search&q=dance&lang=Hindi&limit=10",
  required: ["action"],
  options: {
    action: [
      "search",
      "search_posts",
      "search_series",
      "search_tags",
      "search_users",
      "autocomplete",
      "feed",
      "post",
      "stream",
      "tag_feed",
      "session",
    ],
  },
  methods: ["GET", "POST"],
  path: "/api/download/moj",
  async execute({ action, req, res, ...params }) {
    const valid = [
      "search",
      "search_posts",
      "search_series",
      "search_tags",
      "search_users",
      "autocomplete",
      "feed",
      "post",
      "stream",
      "tag_feed",
      "session",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new Moj();
    try {
      let response;
      switch (action) {
        case "search":
          response = await api.search(params);
          break;
        case "search_posts":
          response = await api.searchPosts(params);
          break;
        case "search_series":
          response = await api.searchSeries(params);
          break;
        case "search_tags":
          response = await api.searchTags(params);
          break;
        case "search_users":
          response = await api.searchUsers(params);
          break;
        case "autocomplete":
          response = await api.autocomplete(params);
          break;
        case "feed":
          response = await api.getFeed(params);
          break;
        case "post":
        case "detail":
          response = await api.getPost(params);
          break;
        case "tag_feed":
        case "tag":
          response = await api.getTagFeed(params);
          break;
        case "session":
          response = await api.session(params);
          break;
        case "stream":
        case "download": {
          response = await api.getVideoStream({
            ...params,
            range: params.range || req?.headers?.range,
          });
          if (response.status && response._stream) {
            if (params.raw === true || params.raw === "true" || params.pipe === true || params.pipe === "true") {
              res.setHeader("Content-Type", response.result.content_type);
              if (response.result.content_length) {
                res.setHeader("Content-Length", response.result.content_length);
              }
              if (response.result.accept_ranges) {
                res.setHeader("Accept-Ranges", response.result.accept_ranges);
              }
              return response._stream.pipe(res.status(response.result.http_status || 200));
            }
            response._stream.destroy();
            delete response._stream;
          }
          break;
        }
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