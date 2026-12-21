import axios from "axios";
import crypto from "crypto";

const DEFAULT_BASE = "https://api.animeverse.id/api/v1";
const V2_PASSPHRASE = "TIR9cVnmr1rxOqtGIztdGy2UX704PbZ2EHoJAhyeojolU3IZxZ4YEaPQcawSXvLq";
const HKDF_INFO = "anilovers-enc-session-v3";
const X25519_SPKI_PREFIX = "302a300506032b656e032100";

const GENRES = [
  { name: "Action", slug: "action/" },
  { name: "Adult Cast", slug: "adult-cast/" },
  { name: "Adventure", slug: "adventure/" },
  { name: "Avant Garde", slug: "avant-garde/" },
  { name: "Award Winning", slug: "award-winning/" },
  { name: "Boys Love", slug: "boys-love/" },
  { name: "Comedy", slug: "comedy/" },
  { name: "Cultivation", slug: "cultivation/" },
  { name: "Demons", slug: "demons/" },
  { name: "Drama", slug: "drama/" },
  { name: "Ecchi", slug: "ecchi/" },
  { name: "Erotica", slug: "erotica/" },
  { name: "Fantasy", slug: "fantasy/" },
  { name: "Game", slug: "game/" },
  { name: "Girls Love", slug: "girls-love/" },
  { name: "Gore", slug: "gore/" },
  { name: "Gourmet", slug: "gourmet/" },
  { name: "Harem", slug: "harem/" },
  { name: "Historical", slug: "historical/" },
  { name: "Horror", slug: "horror/" },
  { name: "Isekai", slug: "isekai/" },
  { name: "Josei", slug: "josei/" },
  { name: "Magic", slug: "magic/" },
  { name: "Martial Arts", slug: "martial-arts/" },
  { name: "Mecha", slug: "mecha/" },
  { name: "Military", slug: "military/" },
  { name: "Music", slug: "music/" },
  { name: "Mystery", slug: "mystery/" },
  { name: "Mythology", slug: "mythology/" },
  { name: "Parody", slug: "parody/" },
  { name: "Psychological", slug: "psychological/" },
  { name: "Reincarnation", slug: "reincarnation/" },
  { name: "Romance", slug: "romance/" },
  { name: "Samurai", slug: "samurai/" },
  { name: "School", slug: "school/" },
  { name: "Sci-Fi", slug: "sci-fi/" },
  { name: "Seinen", slug: "seinen/" },
  { name: "Shoujo", slug: "shoujo/" },
  { name: "Shoujo Ai", slug: "shoujo-ai/" },
  { name: "Shounen", slug: "shounen/" },
  { name: "Slice of Life", slug: "slice-of-life/" },
  { name: "Space", slug: "space/" },
  { name: "Sports", slug: "sports/" },
  { name: "Super Power", slug: "super-power/" },
  { name: "Supernatural", slug: "supernatural/" },
  { name: "Suspense", slug: "suspense/" },
  { name: "Thriller", slug: "thriller/" },
  { name: "Vampire", slug: "vampire/" },
];

let cachedSession = null;

class AnimeLovers {
  constructor({ base = DEFAULT_BASE } = {}) {
    this.base = String(base).replace(/\/+$/, "");
    this.client = axios.create({
      baseURL: this.base,
      responseType: "text",
      transformResponse: [(data) => data],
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

  _x25519PublicFromRaw(raw) {
    return crypto.createPublicKey({
      key: Buffer.concat([Buffer.from(X25519_SPKI_PREFIX, "hex"), raw]),
      format: "der",
      type: "spki",
    });
  }

  _evpKeyIv(passphrase, salt) {
    const pb = Buffer.from(passphrase);
    let out = Buffer.alloc(0);
    let prev = Buffer.alloc(0);
    while (out.length < 48) {
      prev = crypto.createHash("md5").update(Buffer.concat([prev, pb, salt])).digest();
      out = Buffer.concat([out, prev]);
    }
    return { key: out.subarray(0, 32), iv: out.subarray(32, 48) };
  }

  _encrypt(passphrase, plaintext) {
    const buf = Buffer.isBuffer(plaintext) ? plaintext : Buffer.from(plaintext);
    const salt = crypto.randomBytes(8);
    const { key, iv } = this._evpKeyIv(passphrase, salt);
    const cipher = crypto.createCipheriv("aes-256-cbc", key, iv);
    return Buffer.concat([Buffer.from("Salted__"), salt, cipher.update(buf), cipher.final()]).toString("base64");
  }

  _decrypt(passphrase, payload) {
    const raw = Buffer.from(String(payload || ""), "base64");
    if (raw.length < 32 || raw.subarray(0, 8).toString("latin1") !== "Salted__") return null;
    const { key, iv } = this._evpKeyIv(passphrase, raw.subarray(8, 16));
    try {
      const decipher = crypto.createDecipheriv("aes-256-cbc", key, iv);
      return Buffer.concat([decipher.update(raw.subarray(16)), decipher.final()]).toString("utf8");
    } catch {
      return null;
    }
  }

  async _createSession() {
    console.log("[AnimeLovers] Membuat sesi terenkripsi baru (X25519 handshake)...");
    const { publicKey, privateKey } = crypto.generateKeyPairSync("x25519");
    const clientPub = publicKey.export({ type: "spki", format: "der" }).subarray(12);

    const encryptedBody = this._encrypt(
      V2_PASSPHRASE,
      Buffer.from(JSON.stringify({ client_public_key: clientPub.toString("base64") }))
    );

    const res = await this.client({
      method: "POST",
      url: "/auth/handshake",
      headers: {
        "X-Enc-Ver": "2",
        "Content-Type": "application/json",
      },
      data: encryptedBody,
      validateStatus: () => true,
    });

    const plain = this._decrypt(V2_PASSPHRASE, res.data);
    let handshake = null;
    try {
      handshake = plain ? JSON.parse(plain) : null;
    } catch {
      handshake = null;
    }

    if (!handshake?.success) {
      throw new Error(handshake?.error?.message || handshake?.message || `Handshake gagal [${res.status}]`);
    }

    const { session_id, server_public_key, expires_at } = handshake.data;
    const serverPub = Buffer.from(server_public_key, "base64");
    const shared = crypto.diffieHellman({
      privateKey,
      publicKey: this._x25519PublicFromRaw(serverPub),
    });
    const key = Buffer.from(
      crypto.hkdfSync("sha256", shared, Buffer.concat([clientPub, serverPub]), Buffer.from(HKDF_INFO), 32)
    );

    return {
      sessionId: session_id,
      passphrase: key.toString("base64"),
      expiresAt: expires_at * 1000,
    };
  }

  async _getSession() {
    if (cachedSession && cachedSession.expiresAt - Date.now() > 120_000) {
      return cachedSession;
    }
    cachedSession = await this._createSession();
    return cachedSession;
  }

  async _requestEncrypted(sess, method, path, body) {
    const headers = {
      "X-Enc-Ver": "3",
      "X-Enc-Session": sess.sessionId,
    };
    let payload;
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      payload = this._encrypt(sess.passphrase, Buffer.from(JSON.stringify(body)));
    }

    const res = await this.client({
      method,
      url: path,
      headers,
      ...(payload !== undefined ? { data: payload } : {}),
      validateStatus: () => true,
    });

    const text = typeof res.data === "string" ? res.data : JSON.stringify(res.data ?? "");
    const plain = this._decrypt(sess.passphrase, text);
    let data = null;
    try {
      data = JSON.parse(plain ?? text);
    } catch {
      data = null;
    }

    return { status: res.status, data };
  }

  async _req({ method = "GET", url, body } = {}) {
    try {
      let sess = await this._getSession();
      let res = await this._requestEncrypted(sess, method, url, body);

      if (res.status === 428 || res.data?.error?.code === "ENC_SESSION_REQUIRED") {
        cachedSession = null;
        sess = await this._getSession();
        res = await this._requestEncrypted(sess, method, url, body);
      }

      if (!res.data) {
        throw new Error(`Respons kosong atau gagal didekripsi [${res.status}]`);
      }
      if (res.data.success === false) {
        const msg = res.data?.error?.message || res.data?.message || "Animelovers request failed";
        throw new Error(msg);
      }

      return {
        status: true,
        result: res.data.data,
      };
    } catch (e) {
      console.error(`[AnimeLovers][ERR] Request '${url}' gagal:`, e.message);
      return {
        status: false,
        result: e.message,
      };
    }
  }

  _buildQuery(params = {}) {
    const parts = [];
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null || value === "") continue;
      parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(Array.isArray(value) ? value.join(",") : value)}`);
    }
    return parts.length ? `?${parts.join("&")}` : "";
  }

  _encodePath(value) {
    return encodeURIComponent(String(value).trim().replace(/\/+$/, ""));
  }

  async home({ page = "", limit = "" } = {}) {
    console.log("[AnimeLovers] Menjalankan 'home'...");
    try {
      const q = this._buildQuery({ page, limit });
      const [hot, airing, film, recommended, bannerList] = await Promise.all([
        this._req({ url: `/series/trending${q}` }),
        this._req({ url: `/series/ongoing${q}` }),
        this._req({ url: `/series/movie${q}` }),
        this._req({ url: `/series/recommendation${q}` }),
        this._req({ url: "/home-banners" }),
      ]);

      for (const r of [hot, airing, film, recommended, bannerList]) {
        if (!r.status) return r;
      }

      return {
        status: true,
        result: this._snake({
          trending: hot.result,
          ongoing: airing.result,
          movies: film.result,
          recommendations: recommended.result,
          banners: bannerList.result,
        }),
      };
    } catch (e) {
      console.error("[AnimeLovers][ERR] home:", e.message);
      return { status: false, result: e.message };
    }
  }

  async trending({ page = "", limit = "" } = {}) {
    console.log("[AnimeLovers] Menjalankan 'trending'...");
    const res = await this._req({ url: `/series/trending${this._buildQuery({ page, limit })}` });
    return res.status ? { status: true, result: this._snake(res.result) } : res;
  }

  async ongoing({ page = "", limit = "" } = {}) {
    console.log("[AnimeLovers] Menjalankan 'ongoing'...");
    const res = await this._req({ url: `/series/ongoing${this._buildQuery({ page, limit })}` });
    return res.status ? { status: true, result: this._snake(res.result) } : res;
  }

  async movies({ page = "", limit = "" } = {}) {
    console.log("[AnimeLovers] Menjalankan 'movies'...");
    const res = await this._req({ url: `/series/movie${this._buildQuery({ page, limit })}` });
    return res.status ? { status: true, result: this._snake(res.result) } : res;
  }

  async recommendations({ page = "", limit = "" } = {}) {
    console.log("[AnimeLovers] Menjalankan 'recommendations'...");
    const res = await this._req({ url: `/series/recommendation${this._buildQuery({ page, limit })}` });
    return res.status ? { status: true, result: this._snake(res.result) } : res;
  }

  async banners() {
    console.log("[AnimeLovers] Menjalankan 'banners'...");
    const res = await this._req({ url: "/home-banners" });
    return res.status ? { status: true, result: this._snake(res.result) } : res;
  }

  async list({ search = "", genre = "", type = "", status = "", studio = "", sort = "", page = "", limit = "" } = {}) {
    console.log("[AnimeLovers] Menjalankan 'list'...");
    const query = this._buildQuery({ search, genre, type, status, studio, sort, page, limit });
    const res = await this._req({ url: `/series${query}` });
    return res.status ? { status: true, result: this._snake(res.result) } : res;
  }

  async search({ keyword = "", q = "", query = "", search = "", page = "", limit = "", sort = "" } = {}) {
    console.log("[AnimeLovers] Menjalankan 'search'...");
    const kw = (keyword || q || query || search || "").trim();
    if (!kw) {
      return { status: false, result: "Parameter 'keyword' (atau 'q'/'search') wajib diisi." };
    }
    return this.list({ search: kw, page, limit, sort });
  }

  async catalog({ search = "", q = "", query = "", offset = "", limit = "" } = {}) {
    console.log("[AnimeLovers] Menjalankan 'catalog'...");
    const res = await this._req({ url: "/anime-list" });
    if (!res.status) return res;

    let result = Array.isArray(res.result) ? res.result : [];
    const kw = (search || q || query || "").trim().toLowerCase();
    if (kw) {
      result = result.filter((item) => String(item.judul || "").toLowerCase().includes(kw));
    }
    if (offset) result = result.slice(Number(offset));
    if (limit) result = result.slice(0, Number(limit));

    return {
      status: true,
      result: this._snake(result),
    };
  }

  async detail({ id = "", slug = "", url = "", q = "", query = "" } = {}) {
    console.log("[AnimeLovers] Menjalankan 'detail'...");
    const target = String(id || slug || url || q || query || "").trim();
    if (!target) {
      return { status: false, result: "Parameter 'id' atau 'slug' wajib diisi." };
    }
    const res = await this._req({ url: `/series/${this._encodePath(target)}` });
    return res.status ? { status: true, result: this._snake(res.result) } : res;
  }

  async episodes({ id = "", series_id = "", seriesId = "" } = {}) {
    console.log("[AnimeLovers] Menjalankan 'episodes'...");
    const sid = String(series_id || seriesId || id || "").trim();
    if (!sid) {
      return { status: false, result: "Parameter 'series_id' (atau 'id') wajib diisi." };
    }
    const res = await this._req({ url: `/episodes${this._buildQuery({ series_id: sid })}` });
    return res.status ? { status: true, result: this._snake(res.result) } : res;
  }

  async episode({ url = "", slug = "", id = "" } = {}) {
    console.log("[AnimeLovers] Menjalankan 'episode'...");
    const targetUrl = String(url || slug || id || "").trim();
    if (!targetUrl) {
      return { status: false, result: "Parameter 'url' (slug episode, misal: al-153308-1) wajib diisi." };
    }
    const res = await this._req({ url: `/episodes/lookup${this._buildQuery({ url: targetUrl })}` });
    return res.status ? { status: true, result: this._snake(res.result) } : res;
  }

  async stream({ id = "", series_id = "", seriesId = "", episode = "", ep = "", eps = "" } = {}) {
    console.log("[AnimeLovers] Menjalankan 'stream'...");
    try {
      const sid = String(series_id || seriesId || id || "").trim();
      if (!sid) {
        throw new Error("Parameter 'series_id' (atau 'id') wajib diisi.");
      }

      const epsRes = await this._req({ url: `/episodes${this._buildQuery({ series_id: sid })}` });
      if (!epsRes.status) return epsRes;

      const listItems = Array.isArray(epsRes.result) ? epsRes.result : [];
      const withStream = listItems.filter((item) => Array.isArray(item.stream) && item.stream.length > 0);

      const epRaw = episode !== "" ? episode : ep !== "" ? ep : eps;
      if (epRaw === undefined || epRaw === null || String(epRaw).trim() === "") {
        return {
          status: true,
          result: this._snake(withStream),
        };
      }

      const wanted = String(epRaw).trim();
      const found = withStream.find(
        (item) => String(item.episode) === wanted || String(item.indexEps) === wanted
      );
      if (!found) {
        throw new Error(`Episode ${wanted} tidak ditemukan atau belum punya tautan.`);
      }

      return {
        status: true,
        result: this._snake(found),
      };
    } catch (e) {
      console.error("[AnimeLovers][ERR] stream:", e.message);
      return { status: false, result: e.message };
    }
  }

  genres() {
    console.log("[AnimeLovers] Menjalankan 'genres'...");
    return {
      status: true,
      result: this._snake(GENRES.map((g) => ({ ...g }))),
    };
  }
}

export default {
  name: "animelovers",
  aliases: ["/api/anime/anime","/api/anime/animelovers","/api/anime/animeverse"],
  description: "AnimeLovers V3 API (sumber: api.animeverse.id)",
  category: "anime",
  example: "/api/anime/anime-verse?action=home&limit=10",
  required: ["action"],
  options: {
    action: [
      "home",
      "trending",
      "ongoing",
      "movies",
      "recommendations",
      "banners",
      "list",
      "search",
      "catalog",
      "detail",
      "episodes",
      "episode",
      "stream",
      "genres",
    ],
  },
  methods: ["GET", "POST"],
  path: "/api/anime/anime-verse",
  async execute({ action, req, res, ...params }) {
    const valid = [
      "home",
      "trending",
      "ongoing",
      "movies",
      "recommendations",
      "banners",
      "list",
      "search",
      "catalog",
      "detail",
      "episodes",
      "episode",
      "stream",
      "genres",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new AnimeLovers();
    try {
      let response;
      switch (action) {
        case "home":
          response = await api.home(params);
          break;
        case "trending":
          response = await api.trending(params);
          break;
        case "ongoing":
          response = await api.ongoing(params);
          break;
        case "movies":
          response = await api.movies(params);
          break;
        case "recommendations":
          response = await api.recommendations(params);
          break;
        case "banners":
          response = await api.banners();
          break;
        case "list":
          response = await api.list(params);
          break;
        case "search":
          response = await api.search(params);
          break;
        case "catalog":
          response = await api.catalog(params);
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
        case "genres":
          response = api.genres();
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