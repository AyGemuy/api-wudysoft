import axios from "axios";
import crypto from "node:crypto";

const SPOTUBEDL_BASE = "https://spotubedl.com";
const SPOTUBEDL_UA =
  "Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36";
const SPOTSAVER_BASE = "https://spotsaver.net";
const VALID_TYPES = ["track", "album", "artist", "playlist"];

const textEncoder = new TextEncoder();

class SpotubeDL {
  constructor(base = SPOTUBEDL_BASE) {
    this.base = base.replace(/\/$/, "");
    this.serverKey = null;
    this.headers = {
      "User-Agent": SPOTUBEDL_UA,
      Origin: this.base,
      Referer: `${this.base}/`,
    };
    this.client = axios.create({
      baseURL: this.base,
      validateStatus: () => true,
    });
  }

  _toUint32BE(n) {
    const b = Buffer.alloc(4);
    b.writeUInt32BE(n >>> 0);
    return b;
  }

  _randomPath() {
    return `/${crypto.randomBytes(6).toString("hex")}/${crypto.randomBytes(8).toString("hex")}/${crypto
      .randomBytes(6)
      .toString("hex")}`;
  }

  _randomHeader() {
    return `x-${crypto.randomBytes(8).toString("hex")}`;
  }

  _spdlInfo(kind, pathStr, rid, ver, exp) {
    const prefix = {
      env: "spdl-env:1:",
      req: "spdl-req:1:",
      aad: "spdl-aad:",
      raqd: "spdl-req-aad:",
    }[kind];

    if (kind === "env" || kind === "req") {
      return Buffer.concat([textEncoder.encode(prefix), textEncoder.encode(pathStr), Buffer.from([0]), rid]);
    }
    return Buffer.concat([
      textEncoder.encode(prefix),
      Buffer.from([ver, 0, 0, 0, 0]),
      this._toUint32BE(exp),
      textEncoder.encode(pathStr),
      Buffer.from([0]),
      rid,
    ]);
  }

  _exportPub(pub) {
    const jwk = pub.export({ format: "jwk" });
    return Buffer.concat([
      Buffer.from([4]),
      Buffer.from(jwk.x, "base64url"),
      Buffer.from(jwk.y, "base64url"),
    ]);
  }

  _importPub(raw) {
    if (raw.length !== 65 || raw[0] !== 4) throw new Error("Public key tidak valid");
    return crypto.createPublicKey({
      key: {
        kty: "EC",
        crv: "P-256",
        x: raw.subarray(1, 33).toString("base64url"),
        y: raw.subarray(33).toString("base64url"),
      },
      format: "jwk",
    });
  }

  _computeShared(priv, peer) {
    return crypto.diffieHellman({ privateKey: priv, publicKey: this._importPub(peer) });
  }

  _deriveKey(secret, salt, input) {
    return Buffer.from(crypto.hkdfSync("sha256", secret, salt, input, 32));
  }

  _gcmEncrypt(key, iv, plain, aad) {
    const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
    cipher.setAAD(aad);
    return Buffer.concat([cipher.update(plain), cipher.final(), cipher.getAuthTag()]);
  }

  _gcmDecrypt(key, iv, cipherText, aad) {
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAAD(aad);
    decipher.setAuthTag(cipherText.subarray(-16));
    return Buffer.concat([decipher.update(cipherText.subarray(0, -16)), decipher.final()]);
  }

  _packEnvelope(e) {
    return Buffer.concat([
      Buffer.from([e.v, e.f]),
      this._toUint32BE(e.exp),
      e.rid,
      e.salt,
      e.pub,
      e.iv,
      this._toUint32BE(e.ct.length),
      e.ct,
    ]);
  }

  _unpackEnvelope(buf) {
    if (buf.length < 119) throw new Error("Response terenkripsi terlalu pendek");
    const v = buf[0];
    const f = buf[1];
    const exp = buf.readUInt32BE(2);
    const rid = buf.subarray(6, 22);
    const salt = buf.subarray(22, 38);
    const pub = buf.subarray(38, 103);
    const iv = buf.subarray(103, 115);
    const len = buf.readUInt32BE(115);
    const ct = buf.subarray(119);
    if (ct.length !== len) throw new Error("Panjang ciphertext tidak cocok");
    return { v, f, exp, rid, salt, pub, iv, ct };
  }

  async serverPub(timeout = 30_000) {
    if (this.serverKey) return this.serverKey;
    const res = await this.client.get(this._randomPath(), {
      headers: { ...this.headers, Accept: "text/plain", "Cache-Control": "no-store" },
      responseType: "text",
      timeout,
    });
    const text = String(res.data || "");
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`[spotubedl-key] HTTP ${res.status} - ${text.slice(0, 200)}`);
    }
    const key = Buffer.from(text.trim(), "base64");
    if (key.length !== 65 || key[0] !== 4) throw new Error("Public key server tidak valid");
    this.serverKey = key;
    return key;
  }

  async securePost(apiPath, body = null, timeout = 30_000) {
    const postPath = this._randomPath();
    const normalizedPath = apiPath.startsWith("/") ? apiPath : `/${apiPath}`;
    const payload = JSON.stringify({ path: normalizedPath, method: "POST", body });
    const serverPub = await this.serverPub(timeout);
    const { privateKey, publicKey } = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
    const clientPub = this._exportPub(publicKey);
    const secret = this._computeShared(privateKey, serverPub);
    const rid = crypto.randomBytes(16);
    const salt = crypto.randomBytes(16);
    const iv = crypto.randomBytes(12);
    const exp = Math.floor(Date.now() / 1000) + 60;
    const key = this._deriveKey(secret, salt, this._spdlInfo("req", postPath, rid));
    const aad = this._spdlInfo("raqd", postPath, rid, 1, exp);
    const ct = this._gcmEncrypt(key, iv, Buffer.from(payload, "utf8"), aad);
    const envelope = this._packEnvelope({ v: 1, f: 2, exp, rid, salt, pub: clientPub, iv, ct });

    const res = await this.client.post(postPath, envelope, {
      headers: {
        ...this.headers,
        [this._randomHeader()]: clientPub.toString("base64"),
        "Content-Type": "application/octet-stream",
        Accept: "application/octet-stream, application/json",
      },
      responseType: "arraybuffer",
      timeout,
    });

    const rawBuf = Buffer.from(res.data || "");
    if (res.status < 200 || res.status >= 300) {
      this.serverKey = null;
      throw new Error(`[spotubedl] HTTP ${res.status} - ${rawBuf.toString("utf8").slice(0, 200)}`);
    }

    let env;
    try {
      env = this._unpackEnvelope(rawBuf);
    } catch (err) {
      this.serverKey = null;
      throw err;
    }

    if (env.v !== 1) {
      this.serverKey = null;
      throw new Error("Versi envelope tidak didukung");
    }

    try {
      const key2 = this._deriveKey(
        this._computeShared(privateKey, env.pub),
        env.salt,
        this._spdlInfo("env", postPath, env.rid)
      );
      const plain = this._gcmDecrypt(key2, env.iv, env.ct, this._spdlInfo("aad", postPath, env.rid, env.v, env.exp));
      return { ok: true, data: JSON.parse(plain.toString("utf8")) };
    } catch (err) {
      this.serverKey = null;
      throw err;
    }
  }

  search(query, timeout = 30_000) {
    return this.securePost("/api/info/search", { query }, timeout);
  }
}

const spotubeClient = new SpotubeDL();

class SpotifyPlay {
  constructor() {
    this.spotubeBase = SPOTUBEDL_BASE;
    this.spotsaverBase = SPOTSAVER_BASE;
    this.client = axios.create({
      timeout: 30_000,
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

  _parseBool(val, def = true) {
    if (val === undefined || val === null || val === "") return def;
    if (typeof val === "boolean") return val;
    const s = String(val).trim().toLowerCase();
    return s !== "false" && s !== "0" && s !== "no";
  }

  _formatClock(sec) {
    const total = Math.max(0, Math.round(Number(sec) || 0));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
  }

  _splitQueryTitleArtist(raw) {
    const text = String(raw || "").trim();
    const match = text.match(/^(.+?)\s+[-–—]\s+(.+)$/);
    if (!match) return { title: text, artist: "" };
    return { title: match[1].trim(), artist: match[2].trim() };
  }

  _parseDurationToSeconds(value) {
    if (value === null || value === undefined || value === "") return null;
    if (typeof value === "number") return Number.isFinite(value) && value >= 0 ? Math.round(value) : null;
    const text = String(value).trim();
    if (/^\d+(?:\.\d+)?$/.test(text)) return Math.round(Number(text));
    if (text.includes(":")) {
      const parts = text.split(":").map(Number);
      if (parts.length >= 2 && parts.length <= 3 && parts.every((n) => Number.isFinite(n))) {
        return Math.round(parts.reduce((acc, n) => acc * 60 + n, 0));
      }
    }
    return null;
  }

  _parseReleaseDate(raw) {
    if (!raw) return null;
    if (typeof raw === "string") return raw.trim() ? raw.trim().slice(0, 10) : null;
    if (typeof raw === "object" && typeof raw.isoString === "string" && raw.isoString.trim()) {
      return raw.isoString.trim().slice(0, 10);
    }
    return null;
  }

  _extractEntityId(raw, expectedType) {
    if (!raw || typeof raw !== "string") return "";
    const trimmed = raw.trim();
    const typePattern = expectedType || "track|album|artist|playlist";
    const uriMatch = trimmed.match(new RegExp(`^spotify:(?:${typePattern}):([A-Za-z0-9]+)$`, "i"));
    if (uriMatch?.[1]) return uriMatch[1];
    const urlMatch = trimmed.match(
      new RegExp(`open\\.spotify\\.com\\/(?:intl-[a-z0-9-]+\\/)?(?:${typePattern})\\/([A-Za-z0-9]+)`, "i")
    );
    if (urlMatch?.[1]) return urlMatch[1];
    if (/^[A-Za-z0-9]{22}$/.test(trimmed)) return trimmed;
    return "";
  }

  _isSpotifyInput(input) {
    const value = String(input || "").trim();
    if (!value) return false;
    if (/^spotify:(track|album|artist|playlist):[A-Za-z0-9]+$/i.test(value)) return true;
    if (/^[A-Za-z0-9]{22}$/.test(value)) return true;
    return /^https?:\/\/open\.spotify\.com\//i.test(value);
  }

  _parseSpotifyInput(input, expectedType) {
    if (typeof input !== "string" || !input.trim()) {
      throw new Error("URL atau ID Spotify wajib diisi.");
    }
    const value = input.trim();
    const uriMatch = value.match(/^spotify:(track|album|artist|playlist):([A-Za-z0-9]+)$/i);
    if (uriMatch) {
      const type = uriMatch[1].toLowerCase();
      if (expectedType && type !== expectedType) throw new Error(`Expected Spotify ${expectedType} URL or ID`);
      return { type, id: uriMatch[2] };
    }
    if (/^[A-Za-z0-9]{22}$/.test(value)) {
      if (!expectedType) throw new Error("Parameter 'type' wajib diisi saat memakai Spotify ID.");
      return { type: expectedType, id: value };
    }
    if (!/^https?:\/\//i.test(value)) throw new Error("URL harus menggunakan domain open.spotify.com");
    const url = new URL(value);
    if (url.hostname.toLowerCase() !== "open.spotify.com") {
      throw new Error("URL harus menggunakan domain open.spotify.com");
    }
    const parts = url.pathname.split("/").filter(Boolean);
    const typeIndex = parts.findIndex((part) => VALID_TYPES.includes(part));
    if (typeIndex < 0 || !parts[typeIndex + 1]) {
      throw new Error("URL Spotify tidak memuat track, album, artist, atau playlist ID");
    }
    const type = parts[typeIndex];
    if (expectedType && type !== expectedType) throw new Error(`Expected Spotify ${expectedType} URL or ID`);
    return { type, id: parts[typeIndex + 1] };
  }

  _normalizeImages(item) {
    const rawList = Array.isArray(item.images)
      ? item.images
      : Array.isArray(item.album?.images)
      ? item.album.images
      : [];
    const urls = rawList
      .map((img) => (typeof img === "string" ? img.trim() : img?.url ? img.url.trim() : ""))
      .filter(Boolean);
    const directCandidates = [item.cover, item.coverUrl, item.thumbnail, item.image, item.artwork]
      .filter((u) => typeof u === "string" && u.trim())
      .map((u) => u.trim());
    const merged = [...new Set([...urls, ...directCandidates])];
    return { cover: merged[0] || null, images: merged };
  }

  _normalizeArtists(item) {
    if (Array.isArray(item.artists)) {
      return item.artists
        .map((artist) => {
          if (typeof artist === "string") {
            const name = artist.trim();
            return name ? { id: null, name, url: null } : null;
          }
          if (artist && typeof artist === "object") {
            const id =
              artist.id ||
              this._extractEntityId(artist.external_urls?.spotify || artist.url || artist.uri || "", "artist") ||
              null;
            const name =
              typeof artist.name === "string"
                ? artist.name.trim()
                : typeof artist.title === "string"
                ? artist.title.trim()
                : null;
            const url =
              artist.external_urls?.spotify ||
              (typeof artist.url === "string" ? artist.url : null) ||
              (id && /^[A-Za-z0-9]{22}$/.test(String(id)) ? `https://open.spotify.com/artist/${id}` : null);
            return name || id ? { id, name, url } : null;
          }
          return null;
        })
        .filter(Boolean);
    }
    const artistText =
      typeof item.artists === "string" ? item.artists : typeof item.artist === "string" ? item.artist : "";
    if (artistText.trim()) {
      return artistText
        .split(/\s*,\s*/)
        .map((name) => name.trim())
        .filter(Boolean)
        .map((name) => ({ id: null, name, url: null }));
    }
    if (item.artist && typeof item.artist === "object") {
      const id =
        item.artist.id || this._extractEntityId(item.artist.external_urls?.spotify || item.artist.url || "", "artist") || null;
      const name = item.artist.name || item.artist.title || null;
      const url =
        item.artist.external_urls?.spotify ||
        item.artist.url ||
        (id && /^[A-Za-z0-9]{22}$/.test(String(id)) ? `https://open.spotify.com/artist/${id}` : null);
      return name || id ? [{ id, name, url }] : [];
    }
    return [];
  }

  _normalizeAlbum(item) {
    const releaseFallback = this._parseReleaseDate(item.release_date || item.releaseDate);
    if (item.album && typeof item.album === "object") {
      const id =
        item.album.id ||
        this._extractEntityId(item.album.external_urls?.spotify || item.album.url || item.album.uri || "", "album") ||
        null;
      const name = item.album.name || item.album.title || null;
      if (!name && !id) return null;
      return {
        id,
        name,
        releaseDate: this._parseReleaseDate(item.album.release_date || item.album.releaseDate) || releaseFallback,
        totalTracks: item.album.total_tracks ?? item.album.totalTracks ?? null,
        url:
          item.album.external_urls?.spotify ||
          item.album.url ||
          (id && /^[A-Za-z0-9]{22}$/.test(String(id)) ? `https://open.spotify.com/album/${id}` : null),
      };
    }
    const albumName =
      typeof item.album === "string"
        ? item.album.trim()
        : typeof item.albumName === "string"
        ? item.albumName.trim()
        : "";
    if (!albumName) return null;
    return { id: null, name: albumName, releaseDate: releaseFallback, totalTracks: null, url: null };
  }

  _parseDurationMs(item) {
    if (typeof item.duration_ms === "number" && Number.isFinite(item.duration_ms)) return Math.round(item.duration_ms);
    if (typeof item.durationMs === "number" && Number.isFinite(item.durationMs)) return Math.round(item.durationMs);
    if (typeof item.duration_sec === "number" && Number.isFinite(item.duration_sec)) {
      return Math.round(item.duration_sec * 1000);
    }
    if (typeof item.durationSeconds === "number" && Number.isFinite(item.durationSeconds)) {
      return Math.round(item.durationSeconds * 1000);
    }
    if (typeof item.duration === "number" && Number.isFinite(item.duration)) {
      return item.duration >= 10000 ? Math.round(item.duration) : Math.round(item.duration * 1000);
    }
    if (typeof item.duration === "string" && item.duration.trim()) {
      const sec = this._parseDurationToSeconds(item.duration);
      return sec !== null ? sec * 1000 : null;
    }
    return null;
  }

  _mapEmbedTrackItem(item, index) {
    if (!item || typeof item !== "object") return null;
    const rawUri = typeof item.uri === "string" ? item.uri : "";
    const trackId = item.id || this._extractEntityId(rawUri || item.external_urls?.spotify || item.url || "", "track") || null;
    const isSpotifyIdFormat = Boolean(trackId && /^[A-Za-z0-9]{22}$/.test(String(trackId)));
    let artists = this._normalizeArtists(item);
    if (!artists.length && typeof item.subtitle === "string" && item.subtitle.trim()) {
      artists = item.subtitle
        .replace(/\u00a0/g, " ")
        .split(",")
        .map((name) => name.trim())
        .filter(Boolean)
        .map((name) => ({ id: null, name, url: null }));
    }
    const durationMs = this._parseDurationMs(item);
    return {
      index: index + 1,
      id: trackId,
      name: item.title || item.name || null,
      artists,
      durationMs,
      duration: durationMs !== null ? this._formatClock(durationMs / 1000) : null,
      explicit: item.explicit ?? item.isExplicit ?? null,
      previewUrl: item.preview_url || item.previewUrl || item.audioPreview?.url || null,
      url: item.external_urls?.spotify || (isSpotifyIdFormat ? `https://open.spotify.com/track/${trackId}` : null),
      uri: rawUri || (isSpotifyIdFormat ? `spotify:track:${trackId}` : null),
    };
  }

  _mapSpotubeItem(item, type) {
    if (!item || typeof item !== "object") return null;
    const { cover, images } = this._normalizeImages(item);
    const rawUrl = item.external_urls?.spotify || item.spotifyUrl || (typeof item.url === "string" ? item.url : null) || null;
    const id = item.id || item.spotifyId || this._extractEntityId(rawUrl || item.uri || "", type) || null;
    const isSpotifyIdFormat = Boolean(id && /^[A-Za-z0-9]{22}$/.test(String(id)));
    const url =
      rawUrl && rawUrl.includes("open.spotify.com")
        ? rawUrl
        : isSpotifyIdFormat
        ? `https://open.spotify.com/${type}/${id}`
        : rawUrl;
    const uri = item.uri || (isSpotifyIdFormat ? `spotify:${type}:${id}` : null);

    const owner =
      item.owner && typeof item.owner === "object"
        ? {
            id: item.owner.id || null,
            name: item.owner.display_name || item.owner.name || null,
            url: item.owner.external_urls?.spotify || item.owner.url || null,
          }
        : typeof item.owner === "string" && item.owner.trim()
        ? { id: null, name: item.owner.trim(), url: null }
        : null;

    const albumObj = this._normalizeAlbum(item);
    const rawTracks =
      type !== "track"
        ? Array.isArray(item.tracks)
          ? item.tracks
          : Array.isArray(item.tracks?.items)
          ? item.tracks.items.map((e) => (e?.track ? e.track : e))
          : Array.isArray(item.trackList)
          ? item.trackList
          : []
        : [];
    const mappedTracks = rawTracks.map((t, idx) => this._mapEmbedTrackItem(t, idx)).filter(Boolean);

    const result = {
      type,
      id,
      name: item.name || item.title || null,
      artists: this._normalizeArtists(item),
      album: albumObj,
      releaseDate: this._parseReleaseDate(item.release_date || item.releaseDate) || albumObj?.releaseDate || null,
      cover,
      images,
      durationMs: this._parseDurationMs(item),
      explicit: item.explicit ?? null,
      popularity: item.popularity ?? null,
      genres: Array.isArray(item.genres) ? item.genres : [],
      followers: item.followers?.total ?? (typeof item.followers === "number" ? item.followers : null),
      totalTracks:
        item.total_tracks ?? item.totalTracks ?? item.tracks?.total ?? item.trackCount ?? (mappedTracks.length || null),
      owner,
      description: item.description || null,
      previewUrl: item.preview_url || item.previewUrl || null,
      url,
      uri,
      source: "spotubedl",
    };
    if (type !== "track") result.tracks = mappedTracks;
    return result;
  }

  _extractSpotubeBucket(data, keys) {
    if (!data || typeof data !== "object") return [];
    for (const key of keys) {
      if (Array.isArray(data[key])) return data[key];
    }
    if (data.data && typeof data.data === "object" && !Array.isArray(data.data)) {
      for (const key of keys) {
        if (Array.isArray(data.data[key])) return data.data[key];
      }
    }
    return [];
  }

  async search({ query = "", q = "", keyword = "", type = "all", limit = 10, timeout = 30_000 } = {}) {
    console.log("[SpotifyPlay] Menjalankan 'search'...");
    try {
      const kw = String(query || q || keyword || "").trim();
      if (!kw) throw new Error("Parameter 'q' (atau 'query') wajib diisi.");
      const lim = Math.min(Math.max(Number(limit) || 10, 1), 50);
      const reqType = String(type || "all").toLowerCase();
      const types = reqType === "all" ? VALID_TYPES : [reqType];
      if (types.some((t) => !VALID_TYPES.includes(t))) {
        throw new Error("Type harus all, track, album, artist, atau playlist.");
      }

      const bucketKeys = {
        track: ["tracks", "results"],
        album: ["albums"],
        artist: ["artists"],
        playlist: ["playlists"],
      };

      const split = this._splitQueryTitleArtist(kw);
      const candidates = [...new Set([kw, ...(split.artist ? [`${split.title} ${split.artist}`, split.title] : [])])];

      let lastResult = { query: kw, source: "spotubedl", tracks: [], albums: [], artists: [], playlists: [] };

      for (const cand of candidates) {
        const response = await spotubeClient.search(cand, Number(timeout) || 30_000);
        if (!response.ok) throw new Error("Gagal melakukan pencarian Spotify via SpotubeDL");

        const data = response.data || {};
        const result = { query: kw, source: "spotubedl", tracks: [], albums: [], artists: [], playlists: [] };

        for (const t of VALID_TYPES) {
          if (types.includes(t)) {
            const rawItems = this._extractSpotubeBucket(data, bucketKeys[t]);
            result[`${t}s`] = rawItems
              .slice(0, lim)
              .map((item) => this._mapSpotubeItem(item, t))
              .filter(Boolean);
          }
        }
        lastResult = result;
        if (result.tracks.length + result.albums.length + result.artists.length + result.playlists.length > 0) {
          break;
        }
      }

      return { status: true, result: this._snake(lastResult) };
    } catch (e) {
      console.error("[SpotifyPlay][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }

  _findEntity(value, type, id, depth = 0) {
    if (!value || typeof value !== "object" || depth > 12) return null;
    if ((value.id === id || value.uri === `spotify:${type}:${id}`) && (value.name || value.title)) return value;
    for (const child of Object.values(value)) {
      const found = this._findEntity(child, type, id, depth + 1);
      if (found) return found;
    }
    return null;
  }

  _mergeEntityData(primary, secondary) {
    if (!primary) return secondary || null;
    if (!secondary) return primary;
    const mergedImages = [
      ...(Array.isArray(primary.images) ? primary.images : []),
      ...(Array.isArray(secondary.images) ? secondary.images : []),
      primary.cover,
      secondary.cover,
    ]
      .filter((u) => typeof u === "string" && u.trim())
      .map((u) => u.trim());
    const uniqueImages = [...new Set(mergedImages)];

    const primaryTracks = Array.isArray(primary.tracks) ? primary.tracks : [];
    const secondaryTracks = Array.isArray(secondary.tracks) ? secondary.tracks : [];
    const mergedTracks = primaryTracks.length ? primaryTracks : secondaryTracks;

    const sources = [primary.source, secondary.source].filter(Boolean);
    const uniqueSources = [...new Set(sources.flatMap((s) => String(s).split(" + ")))];

    const resolvedType = primary.type || secondary.type;
    const merged = {
      ...secondary,
      ...primary,
      name: primary.name || secondary.name || null,
      artists: Array.isArray(primary.artists) && primary.artists.length ? primary.artists : secondary.artists || [],
      album: primary.album || secondary.album || null,
      releaseDate: primary.releaseDate || secondary.releaseDate || null,
      cover: uniqueImages[0] || null,
      images: uniqueImages,
      durationMs: primary.durationMs ?? secondary.durationMs ?? null,
      explicit: primary.explicit ?? secondary.explicit ?? null,
      popularity: primary.popularity ?? secondary.popularity ?? null,
      genres: Array.isArray(primary.genres) && primary.genres.length ? primary.genres : secondary.genres || [],
      followers: primary.followers ?? secondary.followers ?? null,
      totalTracks: primary.totalTracks ?? secondary.totalTracks ?? (mergedTracks.length || null),
      owner: primary.owner || secondary.owner || null,
      description: primary.description || secondary.description || null,
      previewUrl: primary.previewUrl || secondary.previewUrl || null,
      source: uniqueSources.join(" + "),
    };
    if (resolvedType !== "track") merged.tracks = mergedTracks;
    return merged;
  }

  async _detailFromEmbed(type, id) {
    const spotifyUrl = `https://open.spotify.com/${type}/${id}`;
    const [oembedRes, embedRes] = await Promise.all([
      this.client
        .get(`https://open.spotify.com/oembed?url=${encodeURIComponent(spotifyUrl)}`, {
          headers: { "User-Agent": "Mozilla/5.0" },
        })
        .catch(() => null),
      this.client.get(`https://open.spotify.com/embed/${type}/${id}`, {
        headers: { "User-Agent": "Mozilla/5.0" },
        responseType: "text",
      }),
    ]);

    const oembed = oembedRes && oembedRes.status < 400 && typeof oembedRes.data === "object" ? oembedRes.data : null;
    const html = String(embedRes.data || "");
    const nextData = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
    let entity = null;
    if (nextData) {
      try {
        const parsed = JSON.parse(nextData[1]);
        entity = parsed?.props?.pageProps?.state?.data?.entity || this._findEntity(parsed, type, id);
      } catch {
        entity = null;
      }
    }

    let artists = Array.isArray(entity?.artists)
      ? entity.artists.map((artist) => {
          const artistId = artist.id || (typeof artist.uri === "string" ? artist.uri.split(":").pop() : null);
          return {
            id: artistId || null,
            name: artist.name || null,
            url: artistId ? `https://open.spotify.com/artist/${artistId}` : null,
          };
        })
      : [];

    if (!artists.length && (type === "track" || type === "album") && typeof entity?.subtitle === "string" && entity.subtitle.trim()) {
      artists = entity.subtitle
        .replace(/\u00a0/g, " ")
        .split(",")
        .map((n) => n.trim())
        .filter(Boolean)
        .map((name) => ({ id: null, name, url: null }));
    }

    let owner = null;
    if (entity?.owner && typeof entity.owner === "object") {
      const ownerId = entity.owner.id || null;
      owner = {
        id: ownerId,
        name: entity.owner.display_name || entity.owner.name || null,
        url: entity.owner.external_urls?.spotify || (ownerId ? `https://open.spotify.com/user/${ownerId}` : null),
      };
    } else if (entity?.ownerV2?.data?.name) {
      owner = { id: null, name: entity.ownerV2.data.name, url: null };
    } else if (type === "playlist" && typeof entity?.subtitle === "string" && entity.subtitle.trim()) {
      owner = { id: null, name: entity.subtitle.trim(), url: null };
    }

    const coverSources = Array.isArray(entity?.visualIdentity?.image)
      ? entity.visualIdentity.image
      : Array.isArray(entity?.coverArt?.sources)
      ? entity.coverArt.sources
      : [];
    const imageUrls = [
      ...(Array.isArray(entity?.images) ? entity.images.map((img) => (typeof img === "string" ? img : img?.url)) : []),
      ...coverSources.map((img) => (typeof img === "string" ? img : img?.url)),
      oembed?.thumbnail_url,
    ]
      .filter((u) => typeof u === "string" && u.trim())
      .map((u) => u.trim());
    const uniqueImages = [...new Set(imageUrls)];

    const rawList =
      type !== "track" && entity
        ? Array.isArray(entity.trackList)
          ? entity.trackList
          : Array.isArray(entity.tracks?.items)
          ? entity.tracks.items.map((entry) => (entry?.track ? entry.track : entry))
          : []
        : [];
    const tracks = rawList.map((item, idx) => this._mapEmbedTrackItem(item, idx)).filter(Boolean);

    const releaseDate = this._parseReleaseDate(
      entity?.releaseDate || entity?.release_date || entity?.album?.release_date || entity?.album?.releaseDate
    );
    const totalTracks = entity?.total_tracks ?? entity?.totalTracks ?? entity?.tracks?.total ?? (tracks.length || null);

    const result = {
      type,
      id,
      name: entity?.name || entity?.title || oembed?.title || null,
      artists,
      album: entity?.album
        ? {
            id: entity.album.id || null,
            name: entity.album.name || null,
            releaseDate: this._parseReleaseDate(entity.album.release_date || entity.album.releaseDate),
            totalTracks: entity.album.total_tracks ?? null,
            url: entity.album.id ? `https://open.spotify.com/album/${entity.album.id}` : null,
          }
        : null,
      releaseDate,
      cover: uniqueImages[0] || null,
      images: uniqueImages,
      durationMs: this._parseDurationMs(entity || {}),
      explicit: entity?.explicit ?? entity?.isExplicit ?? null,
      popularity: null,
      genres: Array.isArray(entity?.genres) ? entity.genres : [],
      followers: entity?.followers?.total ?? (typeof entity?.followers === "number" ? entity.followers : null),
      totalTracks,
      owner,
      description: typeof entity?.description === "string" && entity.description.trim() ? entity.description.trim() : null,
      previewUrl: entity?.preview_url || entity?.audioPreview?.url || null,
      url: spotifyUrl,
      uri: `spotify:${type}:${id}`,
      embedUrl: `https://open.spotify.com/embed/${type}/${id}`,
      source: "spotify-oembed-embed",
    };

    if (type !== "track") result.tracks = tracks;
    return result;
  }

  async detail({ url = "", id = "", q = "", query = "", type = "", skip_enrich = false } = {}) {
    console.log("[SpotifyPlay] Menjalankan 'detail'...");
    try {
      const input = String(url || id || q || query || "").trim();
      if (!input) throw new Error("Parameter 'url' atau 'id' Spotify wajib diisi.");
      const expectedType = type ? String(type).toLowerCase() : null;
      if (expectedType && !VALID_TYPES.includes(expectedType)) {
        throw new Error("Type harus track, album, artist, atau playlist.");
      }

      if (!this._isSpotifyInput(input) && expectedType) {
        const searchRes = await this.search({ q: input, type: expectedType, limit: 5 });
        if (!searchRes.status) return searchRes;
        const list = searchRes.result[`${expectedType}s`] || [];
        if (!list.length) throw new Error(`${expectedType} "${input}" tidak ditemukan di SpotubeDL.`);
        const picked = list[0];
        const targetRef =
          picked.url && this._isSpotifyInput(picked.url)
            ? picked.url
            : picked.id && /^[A-Za-z0-9]{22}$/.test(String(picked.id))
            ? String(picked.id)
            : "";
        if (!targetRef) return { status: true, result: picked };

        const parsed = this._parseSpotifyInput(targetRef, expectedType);
        const embedRaw = await this._detailFromEmbed(parsed.type, parsed.id);
        return { status: true, result: this._snake(this._mergeEntityData(embedRaw, picked)) };
      }

      const parsed = this._parseSpotifyInput(input, expectedType);
      const embedResult = await this._detailFromEmbed(parsed.type, parsed.id);
      if (this._parseBool(skip_enrich, false) || !embedResult.name) {
        return { status: true, result: this._snake(embedResult) };
      }

      const needsEnrichment =
        parsed.type === "track"
          ? !embedResult.album || !embedResult.cover || embedResult.durationMs === null || !embedResult.artists.length
          : parsed.type === "album"
          ? !embedResult.cover || !embedResult.artists.length || !embedResult.releaseDate
          : parsed.type === "artist"
          ? !embedResult.cover || !embedResult.genres.length || embedResult.followers === null
          : !embedResult.cover || !embedResult.owner || !embedResult.description;

      if (!needsEnrichment) {
        return { status: true, result: this._snake(embedResult) };
      }

      const artistText =
        parsed.type === "track" || parsed.type === "album"
          ? embedResult.artists.map((a) => a.name).filter(Boolean).join(" ")
          : "";
      const lookupQuery = [embedResult.name, artistText].filter(Boolean).join(" ").trim();
      const searchRes = await this.search({ q: lookupQuery, type: parsed.type, limit: 10 });
      if (searchRes.status) {
        const candidates = searchRes.result[`${parsed.type}s`] || [];
        const matched = candidates.find((item) => item?.id === embedResult.id);
        if (matched) {
          return { status: true, result: this._snake(this._mergeEntityData(embedResult, matched)) };
        }
      }

      return { status: true, result: this._snake(embedResult) };
    } catch (e) {
      console.error("[SpotifyPlay][ERR] detail:", e.message);
      return { status: false, result: e.message };
    }
  }

  _mapLyrics(item) {
    return {
      id: item.id || null,
      name: item.name || item.trackName || null,
      trackName: item.trackName || null,
      artistName: item.artistName || null,
      albumName: item.albumName || null,
      duration: item.duration ?? null,
      instrumental: Boolean(item.instrumental),
      hasWordSync: Boolean(item.hasWordSync),
      plainLyrics: item.plainLyrics || null,
      syncedLyrics: item.syncedLyrics || null,
      source: "lrclib",
    };
  }

  _pickBestLyricsItem(items, durationSec = null) {
    if (!Array.isArray(items) || !items.length) return null;
    const scored = items.map((item) => {
      let score = 0;
      if (!item.instrumental) score += 100;
      if (item.syncedLyrics) score += 50;
      if (item.plainLyrics) score += 20;
      if (durationSec && typeof item.duration === "number") {
        const diff = Math.abs(item.duration - durationSec);
        if (diff <= 3) score += 40;
        else if (diff <= 8) score += 20;
        else score -= Math.min(30, diff);
      }
      return { item, score };
    });
    scored.sort((a, b) => b.score - a.score);
    return scored[0].item;
  }

  async searchLyrics({ q = "", query = "", track = "", track_name = "", artist = "", artist_name = "", album = "", album_name = "", limit = 10 } = {}) {
    console.log("[SpotifyPlay] Menjalankan 'search_lyrics'...");
    try {
      let trackName = String(track_name || track || "").trim();
      let artistName = String(artist_name || artist || "").trim();
      const albumName = String(album_name || album || "").trim();
      const rawQuery = String(q || query || "").trim();

      if (rawQuery) {
        const split = this._splitQueryTitleArtist(rawQuery);
        if (!trackName) trackName = split.title;
        if (!artistName && split.artist) artistName = split.artist;
      }
      if (!trackName && !artistName && !rawQuery) {
        throw new Error("Parameter 'q' (atau 'track'/'artist') wajib diisi.");
      }

      const headers = { "User-Agent": "xvnsync-scraper (https://github.com/xvnsync/scraper)", Accept: "application/json" };
      let data = [];

      if (trackName || artistName) {
        const params = new URLSearchParams();
        if (trackName) params.set("track_name", trackName);
        if (artistName) params.set("artist_name", artistName);
        if (albumName) params.set("album_name", albumName);

        const res = await this.client.get(`https://lrclib.net/api/search?${params}`, { headers });
        if (res.status < 400 && Array.isArray(res.data)) data = res.data;
      }

      if (!data.length && rawQuery) {
        const res = await this.client.get(`https://lrclib.net/api/search?${new URLSearchParams({ q: rawQuery })}`, {
          headers,
        });
        if (res.status < 400 && Array.isArray(res.data)) data = res.data;
      }

      const lim = Math.min(Math.max(Number(limit) || 10, 1), 50);
      return {
        status: true,
        result: this._snake({
          query: rawQuery || [trackName, artistName].filter(Boolean).join(" - "),
          source: "lrclib",
          total: data.length,
          items: data.slice(0, lim).map((i) => this._mapLyrics(i)),
        }),
      };
    } catch (e) {
      console.error("[SpotifyPlay][ERR] search_lyrics:", e.message);
      return { status: false, result: e.message };
    }
  }

  async lyrics({ id = "", duration = "", ...rest } = {}) {
    console.log("[SpotifyPlay] Menjalankan 'lyrics'...");
    try {
      if (id) {
        const res = await this.client.get(`https://lrclib.net/api/get/${encodeURIComponent(id)}`, {
          headers: { "User-Agent": "xvnsync-scraper (https://github.com/xvnsync/scraper)", Accept: "application/json" },
        });
        if (res.status >= 400) throw new Error(`LRCLIB HTTP ${res.status}`);
        return { status: true, result: this._snake(this._mapLyrics(res.data)) };
      }

      const searched = await this.searchLyrics({ ...rest, limit: 10 });
      if (!searched.status) return searched;
      const items = searched.result?.items || [];
      if (!items.length) throw new Error("Lirik tidak ditemukan di LRCLIB.");

      const best = this._pickBestLyricsItem(items, this._parseDurationToSeconds(duration));
      return { status: true, result: best || items[0] };
    } catch (e) {
      console.error("[SpotifyPlay][ERR] lyrics:", e.message);
      return { status: false, result: e.message };
    }
  }

  _extractSpotifyTrackId(raw) {
    if (!raw || typeof raw !== "string") return "";
    const trimmed = raw.trim();
    const uriMatch = trimmed.match(/^spotify:track:([A-Za-z0-9]+)$/i);
    if (uriMatch?.[1]) return uriMatch[1];
    const trackMatch = trimmed.match(/open\.spotify\.com\/(?:intl-[a-z0-9-]+\/)?track\/([a-zA-Z0-9]+)/i);
    if (trackMatch?.[1]) return trackMatch[1];
    const idMatch = trimmed.match(/^([a-zA-Z0-9]{15,30})$/);
    if (idMatch?.[1]) return idMatch[1];
    return "";
  }

  _isChallengePage(data, status) {
    if (status === 403 || status === 503) return true;
    if (typeof data !== "string") return false;
    return (
      data.includes("Just a moment...") ||
      data.includes("cf-browser-verification") ||
      data.includes("challenge-platform")
    );
  }

  async _spotSaverHeaders(forceFresh = false) {
    let cfMod = null;
    try {
      const m = await import("./cloudflare.cjs");
      if (typeof m?.bypassCloudflare === "function") cfMod = m;
    } catch {}

    let cfSession = null;
    if (cfMod) {
      cfSession = await cfMod.bypassCloudflare(this.spotsaverBase, { forceFresh }).catch(() => null);
    }

    const headers = {
      "User-Agent":
        cfSession?.userAgent ||
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      Referer: `${this.spotsaverBase}/en/spotify-track-downloader/`,
      Origin: this.spotsaverBase,
      Accept: "application/json, text/plain, */*",
      "Accept-Language": "en-US,en;q=0.9,id;q=0.8",
    };
    if (cfSession?.cookieString) headers.Cookie = cfSession.cookieString;
    return { headers, hasHelper: Boolean(cfMod) };
  }

  async _spotSaverReq(fn) {
    let session = await this._spotSaverHeaders(false);
    let res = await fn(session.headers);
    if (this._isChallengePage(res.data, res.status) && session.hasHelper) {
      session = await this._spotSaverHeaders(true);
      res = await fn(session.headers);
    }
    return res;
  }

  async download({ url = "", id = "", q = "", title = "", artist = "", duration = "" } = {}) {
    console.log("[SpotifyPlay] Menjalankan 'download' (SpotSaver)...");
    try {
      const raw = String(url || id || q || title || "").trim();
      if (!raw) throw new Error("Parameter 'url', 'id', atau 'title' wajib diisi.");

      const spotifyId = this._extractSpotifyTrackId(url) || this._extractSpotifyTrackId(id) || this._extractSpotifyTrackId(raw);
      const spotifyUrl = spotifyId
        ? `https://open.spotify.com/track/${spotifyId}`
        : /^https?:\/\//i.test(raw)
        ? raw
        : "";
      const split = !spotifyId && !spotifyUrl ? this._splitQueryTitleArtist(raw) : { title: "", artist: "" };

      let spotifyInfo = null;
      if (spotifyId || spotifyUrl) {
        const qp = spotifyUrl ? `url=${encodeURIComponent(spotifyUrl)}` : `id=${encodeURIComponent(spotifyId)}`;
        const sRes = await this._spotSaverReq((headers) =>
          this.client.get(`${this.spotsaverBase}/api/spotify/?${qp}`, { headers, timeout: 20_000 })
        );
        if (this._isChallengePage(sRes.data, sRes.status)) {
          throw new Error(`Terhalang challenge Cloudflare SpotSaver (${sRes.status}).`);
        }
        if (sRes.status < 400 && sRes.data && typeof sRes.data === "object") spotifyInfo = sRes.data;
      }

      const src =
        spotifyInfo?.items?.[0] ||
        spotifyInfo?.data?.items?.[0] ||
        spotifyInfo?.data ||
        spotifyInfo?.track ||
        spotifyInfo ||
        {};
      const titleForLookup = src.title || src.name || title || split.title || (!spotifyUrl ? raw : "");
      const artistForLookup =
        (typeof src.artist === "string" && src.artist) ||
        (typeof src.artists === "string" && src.artists) ||
        (Array.isArray(src.artists) ? src.artists.map((a) => (typeof a === "string" ? a : a?.name)).filter(Boolean).join(", ") : "") ||
        artist ||
        split.artist ||
        "";
      const durationForLookup =
        (src.duration !== undefined && src.duration !== null && String(src.duration)) ||
        (typeof src.duration_ms === "number" && String(Math.round(src.duration_ms / 1000))) ||
        String(duration || "");

      let idInfo = null;
      if (titleForLookup) {
        const idRes = await this._spotSaverReq((headers) =>
          this.client.post(
            `${this.spotsaverBase}/api/get-id/`,
            { title: titleForLookup, artist: artistForLookup, duration: durationForLookup },
            { headers: { ...headers, "Content-Type": "application/json" }, timeout: 20_000 }
          )
        );
        if (this._isChallengePage(idRes.data, idRes.status)) {
          throw new Error(`Terhalang challenge Cloudflare saat /api/get-id/ (${idRes.status}).`);
        }
        if (idRes.status < 400 && idRes.data && typeof idRes.data === "object") idInfo = idRes.data;
      }

      const rawCands = idInfo?.candidateIds || idInfo?.candidate_ids || idInfo?.candidates || idInfo?.data?.candidateIds || [];
      const candidateIds = rawCands
        .map((it) => (typeof it === "string" ? it.trim() : String(it?.videoId || it?.id || "").trim()))
        .filter(Boolean);

      const videoIdCandidates = [
        idInfo?.videoId,
        idInfo?.video_id,
        idInfo?.youtubeId,
        idInfo?.id,
        idInfo?.data?.videoId,
        idInfo?.data?.id,
        candidateIds[0],
        spotifyInfo?.videoId,
      ];
      const videoId =
        videoIdCandidates.find((c) => typeof c === "string" && c.trim() && !c.includes("http") && !c.includes("/"))?.trim() || "";

      if (!videoId) throw new Error("Video ID yang valid tidak ditemukan dari SpotSaver /api/get-id/.");

      const dlRes = await this._spotSaverReq((headers) =>
        this.client.post(
          `${this.spotsaverBase}/api/download/`,
          {
            videoId,
            candidateIds,
            format: "mp3",
            title: titleForLookup,
            artist: artistForLookup,
            url: spotifyUrl || undefined,
          },
          { headers: { ...headers, "Content-Type": "application/json" }, timeout: 25_000 }
        )
      );

      if (this._isChallengePage(dlRes.data, dlRes.status) || dlRes.status >= 400) {
        throw new Error(`SpotSaver /api/download/ gagal (${dlRes.status}).`);
      }

      const dl = dlRes.data && typeof dlRes.data === "object" ? dlRes.data : {};
      const pickUrl = (obj) => {
        if (!obj || typeof obj !== "object") return "";
        for (const k of ["downloadUrl", "download_url", "url", "streamUrl", "stream_url", "mp3Url", "mp3_url", "link", "file"]) {
          if (typeof obj[k] === "string" && /^https?:\/\//i.test(obj[k].trim())) return obj[k].trim();
        }
        return obj.data ? pickUrl(obj.data) : "";
      };

      const directDownloadUrl = pickUrl(dl);
      const finalTitle = dl.title || titleForLookup;
      const finalArtist = artistForLookup || idInfo?.artist || "";
      const proxyDownloadUrl = directDownloadUrl
        ? `${this.spotsaverBase}/api/download/?url=${encodeURIComponent(directDownloadUrl)}&name=${encodeURIComponent(
            `${finalArtist ? `${finalArtist} - ` : ""}${finalTitle || "track"}`
          )}&ext=mp3`
        : "";
      const downloadUrl = directDownloadUrl || proxyDownloadUrl;
      if (!downloadUrl) throw new Error("Tautan unduhan MP3 tidak ditemukan pada /api/download/.");

      const quality = dl.quality || dl.bitrate || (dl.format && String(dl.format).toUpperCase()) || "320kbps MP3";
      return {
        status: true,
        result: this._snake({
          id: src.id || spotifyId || raw,
          spotifyUrl,
          title: finalTitle,
          artist: finalArtist,
          album: typeof src.album === "string" ? src.album : src.album?.name || "",
          duration: durationForLookup,
          thumbnail: src.thumbnail || src.cover || src.image || src.album?.images?.[0]?.url || "",
          previewUrl: src.previewUrl || "",
          quality,
          videoId,
          downloadUrl,
          directDownloadUrl,
          proxyDownloadUrl,
        }),
      };
    } catch (e) {
      console.error("[SpotifyPlay][ERR] download:", e.message);
      return { status: false, result: e.message };
    }
  }

  async play({ q = "", query = "", url = "", id = "", include_lyrics = true } = {}) {
    console.log("[SpotifyPlay] Menjalankan 'play'...");
    try {
      const rawInput = String(url || id || q || query || "").trim();
      if (!rawInput) throw new Error("Parameter 'q' (atau 'url'/'id') wajib diisi.");

      let spotifyMeta = null;
      if (this._isSpotifyInput(rawInput)) {
        const parsed = this._parseSpotifyInput(rawInput, /^[A-Za-z0-9]{22}$/.test(rawInput) ? "track" : undefined);
        if (parsed.type !== "track") {
          return this.detail({ url: rawInput, type: parsed.type });
        }
        const metaRes = await this.detail({ url: `https://open.spotify.com/track/${parsed.id}`, type: "track" });
        if (metaRes.status) spotifyMeta = metaRes.result;
      } else {
        const searchRes = await this.search({ q: rawInput, type: "track", limit: 1 });
        if (searchRes.status && searchRes.result.tracks.length) {
          spotifyMeta = searchRes.result.tracks[0];
        }
      }

      const metaArtist = Array.isArray(spotifyMeta?.artists)
        ? spotifyMeta.artists.map((a) => a.name).filter(Boolean).join(", ")
        : "";
      const metaDurSec = spotifyMeta?.duration_ms ? String(Math.round(spotifyMeta.duration_ms / 1000)) : "";

      const dlRes = await this.download(
        spotifyMeta
          ? {
              url: spotifyMeta.url || rawInput,
              id: spotifyMeta.id || "",
              title: spotifyMeta.name || "",
              artist: metaArtist,
              duration: metaDurSec,
            }
          : { q: rawInput }
      );
      if (!dlRes.status) return dlRes;

      const dlData = dlRes.result;
      const title = spotifyMeta?.name || dlData.title || rawInput;
      const artistName = metaArtist || dlData.artist || "";
      const durationSec = this._parseDurationToSeconds(metaDurSec || dlData.duration);
      const albumName = spotifyMeta?.album?.name || dlData.album || null;

      let lyricData = null;
      if (this._parseBool(include_lyrics, true) && title) {
        const lyrRes = await this.lyrics({
          q: artistName ? `${title} - ${artistName}` : title,
          track: title,
          artist: artistName,
          album: albumName || "",
          duration: durationSec,
        });
        if (lyrRes.status) lyricData = lyrRes.result;
      }

      const finalDurSec = durationSec ?? (typeof lyricData?.duration === "number" ? Math.round(lyricData.duration) : null);

      return {
        status: true,
        result: this._snake({
          id: spotifyMeta?.id || (this._extractSpotifyTrackId(dlData.id) ? dlData.id : null),
          spotifyUrl: spotifyMeta?.url || dlData.spotify_url || null,
          uri: spotifyMeta?.uri || null,
          title,
          artist: artistName || lyricData?.artist_name || null,
          artists:
            Array.isArray(spotifyMeta?.artists) && spotifyMeta.artists.length
              ? spotifyMeta.artists
              : artistName
              ? artistName.split(/\s*,\s*/).map((n) => ({ id: null, name: n, url: null }))
              : [],
          album: spotifyMeta?.album || (albumName ? { id: null, name: albumName } : null),
          durationSeconds: finalDurSec,
          duration: finalDurSec !== null ? this._formatClock(finalDurSec) : null,
          explicit: spotifyMeta?.explicit ?? null,
          popularity: spotifyMeta?.popularity ?? null,
          cover: spotifyMeta?.cover || dlData.thumbnail || null,
          previewUrl: spotifyMeta?.preview_url || dlData.preview_url || null,
          downloader: {
            videoId: dlData.video_id,
            quality: dlData.quality,
            downloadUrl: dlData.download_url,
            directDownloadUrl: dlData.direct_download_url,
            proxyDownloadUrl: dlData.proxy_download_url,
          },
          lyrics: lyricData,
        }),
      };
    } catch (e) {
      console.error("[SpotifyPlay][ERR] play:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "spotifyplay",
  aliases: ["spotify", "spotsaver", "spotubedl"],
  description: "Spotify Play, Search, Detail, Lyrics & MP3 320kbps Downloader (spotubedl / spotsaver / lrclib)",
  category: "downloader",
  example: "/api/downloader/spotifyplay?action=play&q=Die+With+A+Smile",
  required: ["action"],
  options: {
    action: ["play", "search", "detail", "track", "album", "artist", "playlist", "lyrics", "search_lyrics", "download"],
  },
  methods: ["GET", "POST"],
  path: "/api/downloader/spotifyplay",
  async execute({ action, req, res, ...params }) {
    const valid = ["play", "search", "detail", "track", "album", "artist", "playlist", "lyrics", "search_lyrics", "download"];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new SpotifyPlay();
    try {
      let response;
      switch (action) {
        case "play":
          response = await api.play(params);
          break;
        case "search":
          response = await api.search(params);
          break;
        case "detail":
          response = await api.detail(params);
          break;
        case "track":
        case "album":
        case "artist":
        case "playlist":
          response = await api.detail({ ...params, type: action });
          break;
        case "lyrics":
          response = await api.lyrics(params);
          break;
        case "search_lyrics":
          response = await api.searchLyrics(params);
          break;
        case "download":
          response = await api.download(params);
          break;
        default:
          return res.status(400).json({
            status: false,
            error: `Action tidak valid: ${action}`,
            valid_actions: valid,
          });
      }

      if (response.status && (params.raw === true || params.raw === "true")) {
        const dlUrl =
          response.result?.downloader?.direct_download_url ||
          response.result?.downloader?.download_url ||
          response.result?.direct_download_url ||
          response.result?.download_url;
        if (dlUrl) {
          const audioRes = await axios.get(dlUrl, { responseType: "stream", timeout: 120_000 });
          res.setHeader("Content-Type", audioRes.headers["content-type"] || "audio/mpeg");
          if (audioRes.headers["content-length"]) {
            res.setHeader("Content-Length", audioRes.headers["content-length"]);
          }
          return audioRes.data.pipe(res);
        }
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