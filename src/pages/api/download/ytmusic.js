import axios from "axios";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";

let cfgCache = null;

class YtMusic {
  constructor() {
    this.ua = UA;
    this.client = axios.create({
      timeout: 25_000,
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

  async _loadCfg(force = false) {
    if (cfgCache && !force) return cfgCache;
    let html = "";
    try {
      const r = await this.client.get("https://music.youtube.com/", {
        headers: { "User-Agent": this.ua },
        responseType: "text",
        transformResponse: [(d) => d],
        timeout: 20_000,
      });
      html = String(r.data || "");
    } catch {}

    if (!html.includes("INNERTUBE_API_KEY")) {
      try {
        const { stdout } = await execFileAsync(
          "curl",
          ["-s", "--max-time", "25", "-A", this.ua, "https://music.youtube.com/"],
          { maxBuffer: 20 * 1024 * 1024 }
        );
        html = stdout;
      } catch {}
    }

    const key = html.match(/INNERTUBE_API_KEY":"([^"]+)"/)?.[1] || null;
    const version = html.match(/INNERTUBE_CLIENT_VERSION":"([^"]+)"/)?.[1] || "1.20261213.16.00";
    const visitor = html.match(/"VISITOR_DATA":"([^"]+)"/)?.[1] || html.match(/visitorData":"([^"]+)"/)?.[1] || null;
    cfgCache = { key, version, visitor };
    return cfgCache;
  }

  async _api(endpoint, body, client = null) {
    const c = await this._loadCfg();
    if (!c.key) throw new Error("innertube key tidak ketemu dari music.youtube.com");

    const ctx = {
      client: client || {
        clientName: "WEB_REMIX",
        clientVersion: c.version,
        hl: "id",
        gl: "ID",
        visitorData: c.visitor || undefined,
      },
    };
    const payload = JSON.stringify({ context: ctx, ...body });
    const url = `https://music.youtube.com/youtubei/v1/${endpoint}?key=${c.key}&prettyPrint=false`;

    let lastErr = null;
    for (let i = 0; i < 2; i++) {
      try {
        const r = await this.client.post(url, payload, {
          headers: {
            "Content-Type": "application/json",
            "User-Agent": this.ua,
            Origin: "https://music.youtube.com",
            Referer: "https://music.youtube.com/",
          },
        });
        if (r.status < 400 && r.data && typeof r.data === "object") return r.data;
        lastErr = new Error(`HTTP ${r.status}`);
      } catch (e) {
        lastErr = e;
      }
    }

    try {
      const { stdout } = await execFileAsync(
        "curl",
        [
          "-s", "--max-time", "30", "-X", "POST",
          "-H", "Content-Type: application/json",
          "-H", `User-Agent: ${this.ua}`,
          "-H", "Origin: https://music.youtube.com",
          "--data-binary", "@-", url,
        ],
        { input: payload, maxBuffer: 50 * 1024 * 1024 }
      );
      return JSON.parse(stdout);
    } catch {
      throw lastErr || new Error("Innertube request failed");
    }
  }

  _runsText(t) {
    return (t?.runs || []).map((r) => r.text).join("") || t?.simpleText || null;
  }

  _collect(obj, keyName, out = []) {
    if (!obj || typeof obj !== "object") return out;
    if (obj[keyName]) out.push(obj[keyName]);
    for (const v of Object.values(obj)) {
      if (Array.isArray(v)) v.forEach((x) => this._collect(x, keyName, out));
      else if (v && typeof v === "object") this._collect(v, keyName, out);
    }
    return out;
  }

  _findFirst(obj, keyName) {
    if (!obj || typeof obj !== "object") return null;
    if (obj[keyName]) return obj[keyName];
    for (const v of Object.values(obj)) {
      const r = Array.isArray(v) ? v.map((x) => this._findFirst(x, keyName)).find(Boolean) : this._findFirst(v, keyName);
      if (r) return r;
    }
    return null;
  }

  _parseItem(r) {
    const cols = (r.flexColumns || []).map((c) => c.musicResponsiveListItemFlexColumnRenderer?.text).filter(Boolean);
    const title = this._runsText(cols[0]);
    const subRuns = cols[1]?.runs || [];
    const sub = subRuns.map((x) => x.text).join("");
    const parts = sub.split(" • ").map((s) => s.trim()).filter(Boolean);
    const thumbs = r.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
    const videoId = this._findFirst(r, "watchEndpoint")?.videoId || null;
    const browse = this._findFirst(r, "browseEndpoint");
    const browseId = browse?.browseId || null;
    const pageType = browse?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType || null;
    const typeWord = (parts[0] || "").toLowerCase();

    let type = "song";
    if (videoId) type = typeWord.includes("video") ? "video" : "song";
    else if (pageType?.includes("ARTIST") || browseId?.startsWith("UC")) type = "artist";
    else if (pageType?.includes("ALBUM") || browseId?.startsWith("MPRE")) type = "album";
    else if (pageType?.includes("PLAYLIST") || browseId?.startsWith("VL") || browseId?.startsWith("PL")) type = "playlist";
    else if (typeWord.includes("artis")) type = "artist";
    else if (typeWord.includes("album")) type = "album";
    else if (typeWord.includes("playlist")) type = "playlist";
    else if (typeWord.includes("video")) type = "video";

    const duration = parts.find((p) => /^\d+[:.]\d{2}([:.]\d{2})?$/.test(p)) || null;
    const year = parts.find((p) => /^(19|20)\d{2}$/.test(p)) || null;
    const artistRun = subRuns.find((x) => x.navigationEndpoint?.browseEndpoint?.browseId?.startsWith("UC"));
    const albumRun = subRuns.find((x) => x.navigationEndpoint?.browseEndpoint?.browseId?.startsWith("MPRE"));

    return {
      type,
      title,
      artist:
        artistRun?.text ||
        (type === "song" || type === "video"
          ? parts.find((p) => !/lagu|video|album|playlist|artis/i.test(p) && p !== duration && p !== year) || null
          : null),
      album: albumRun?.text || null,
      duration,
      year,
      videoId,
      browseId: videoId ? null : browseId,
      artistId: browseId?.startsWith("UC") ? browseId : null,
      thumbnail: thumbs.length ? thumbs[thumbs.length - 1].url : null,
      link: videoId
        ? `https://music.youtube.com/watch?v=${videoId}`
        : browseId
        ? `https://music.youtube.com/browse/${browseId}`
        : null,
      subtitle: sub || null,
    };
  }

  _parseItems(data, count = 20) {
    const items = this._collect(data, "musicResponsiveListItemRenderer")
      .map((r) => this._parseItem(r))
      .filter((i) => i.title);
    const seen = new Set();
    const out = [];
    for (const i of items) {
      const k = i.videoId || i.browseId || i.title + i.subtitle;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(i);
      if (out.length >= count) break;
    }
    return out;
  }

  _headerInfo(data) {
    const h =
      this._findFirst(data, "musicImmersiveHeaderRenderer") ||
      this._findFirst(data, "musicVisualHeaderRenderer") ||
      this._findFirst(data, "musicDetailHeaderRenderer") ||
      this._findFirst(data, "musicResponsiveHeaderRenderer") ||
      {};
    const thumbs = this._collect(h, "thumbnails").flat();
    return {
      title: this._runsText(h.title),
      subtitle: this._runsText(h.subtitle),
      description: this._runsText(h.description),
      thumbnail: thumbs.length ? thumbs[thumbs.length - 1].url : null,
    };
  }

  _idFrom(input) {
    const s = String(input || "").trim();
    const m =
      s.match(/[?&]v=([\w-]{11})/) ||
      s.match(/youtu\.be\/([\w-]{11})/) ||
      s.match(/browse\/([\w-]+)/) ||
      s.match(/[?&]list=([\w-]+)/);
    return m ? m[1] : s;
  }

  async search({ q = "", query = "", count = 20 } = {}) {
    console.log("[YtMusic] Menjalankan 'search'...");
    try {
      const kw = String(q || query || "").trim();
      if (!kw) throw new Error("Parameter 'q' wajib diisi.");
      const data = await this._api("search", { query: kw });
      const results = this._parseItems(data, Number(count) || 20);
      return { status: true, result: this._snake({ query: kw, total: results.length, results }) };
    } catch (e) {
      console.error("[YtMusic][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async browseMode({ id = "", browse_id = "", url = "", q = "", count = 20, label = "browse" } = {}) {
    console.log(`[YtMusic] Menjalankan '${label}'...`);
    try {
      let bid = this._idFrom(browse_id || id || url || q);
      if (!bid) throw new Error(`Parameter 'id' (atau 'url') untuk ${label} wajib diisi.`);
      if (label === "playlist" && !bid.startsWith("VL")) bid = `VL${bid}`;
      const data = await this._api("browse", { browseId: bid });
      const head = this._headerInfo(data);
      const items = this._parseItems(data, Number(count) || 20);
      return {
        status: true,
        result: this._snake({ type: label, browseId: bid, ...head, total: items.length, results: items }),
      };
    } catch (e) {
      console.error(`[YtMusic][ERR] ${label}:`, e.message);
      return { status: false, result: e.message };
    }
  }

  async song({ id = "", video_id = "", url = "", q = "" } = {}) {
    console.log("[YtMusic] Menjalankan 'song'...");
    try {
      const videoId = this._idFrom(video_id || id || url || q);
      if (!videoId) throw new Error("Parameter 'id' (videoId atau URL) wajib diisi.");
      const data = await this._api("next", { videoId, playlistId: `RDAMVM${videoId}` });
      const items = this._parseItems(data, 30);
      const current = items.find((i) => i.videoId === videoId) || items[0] || null;

      let lyrics = null;
      const tabs = this._collect(data, "tabRenderer");
      const lyricsTab = tabs.find((t) => /lirik|lyrics/i.test(this._runsText(t.title) || ""));
      const lyricsBrowse = lyricsTab?.endpoint?.browseEndpoint?.browseId || null;
      if (lyricsBrowse) {
        try {
          const ld = await this._api("browse", { browseId: lyricsBrowse });
          const desc = this._findFirst(ld, "musicDescriptionShelfRenderer");
          lyrics = this._runsText(desc?.description) || null;
        } catch {}
      }

      let detail = current;
      if (!detail) {
        try {
          const p = await this._api("player", { videoId });
          const vd = p.videoDetails || {};
          if (vd.title) {
            detail = {
              type: "song",
              title: vd.title,
              artist: vd.author || null,
              durationSeconds: Number(vd.lengthSeconds) || null,
              views: vd.viewCount || null,
              videoId,
              thumbnail: vd.thumbnail?.thumbnails?.slice(-1)[0]?.url || null,
              link: `https://music.youtube.com/watch?v=${videoId}`,
            };
          }
        } catch {}
      }

      return {
        status: true,
        result: this._snake({ videoId, song: detail, lyrics, queue: items.slice(0, 10) }),
      };
    } catch (e) {
      console.error("[YtMusic][ERR] song:", e.message);
      return { status: false, result: e.message };
    }
  }

  async stream({ id = "", video_id = "", url = "", q = "" } = {}) {
    console.log("[YtMusic] Menjalankan 'stream'...");
    try {
      const videoId = this._idFrom(video_id || id || url || q);
      if (!videoId) throw new Error("Parameter 'id' (videoId atau URL) wajib diisi.");
      const clients = [
        { clientName: "ANDROID_MUSIC", clientVersion: "7.27.52", androidSdkVersion: 34, hl: "id", gl: "ID" },
        { clientName: "IOS_MUSIC", clientVersion: "7.27.52", hl: "id", gl: "ID" },
        null,
      ];

      const attempts = [];
      for (const client of clients) {
        try {
          const p = await this._api("player", { videoId }, client);
          const sd = p.streamingData || {};
          const formats = [...(sd.formats || []), ...(sd.adaptiveFormats || [])];
          const audio = formats.filter((f) => (f.mimeType || "").startsWith("audio"));
          attempts.push({
            client: client?.clientName || "WEB_REMIX",
            playability: p.playabilityStatus?.status || null,
            formats: formats.length,
            direct: formats.filter((f) => f.url).length,
          });
          if (audio.some((f) => f.url)) {
            const best = audio.filter((f) => f.url).sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))[0];
            return {
              status: true,
              result: this._snake({
                videoId,
                title: p.videoDetails?.title || null,
                authorName: p.videoDetails?.author || null,
                durationSeconds: Number(p.videoDetails?.lengthSeconds) || null,
                streamUrl: best.url,
                mimeType: best.mimeType,
                bitrate: best.bitrate || null,
                attempts,
              }),
            };
          }
        } catch (e) {
          attempts.push({ client: client?.clientName || "WEB_REMIX", error: e.message });
        }
      }
      throw new Error(`Stream langsung tidak tersedia tanpa login (${JSON.stringify(attempts)})`);
    } catch (e) {
      console.error("[YtMusic][ERR] stream:", e.message);
      return { status: false, result: e.message };
    }
  }

  async status() {
    try {
      const c = await this._loadCfg(true);
      return {
        status: Boolean(c.key),
        result: this._snake({
          web: "https://music.youtube.com/",
          innertube: Boolean(c.key),
          webClientVersion: c.version,
        }),
      };
    } catch (e) {
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "ytmusic",
  aliases: ["ytm", "youtube_music"],
  description: "YouTube Music Search, Song, Lyrics, Charts & Audio Stream API (music.youtube.com)",
  category: "download",
  example: "/api/download/ytmusic?action=search&q=hindia+everything+u+are",
  required: ["action"],
  options: {
    action: ["search", "song", "artist", "album", "playlist", "stream", "download", "charts", "home", "status"],
  },
  methods: ["GET", "POST"],
  path: "/api/download/ytmusic",
  async execute({ action, req, res, ...params }) {
    const valid = ["search", "song", "artist", "album", "playlist", "stream", "download", "charts", "home", "status"];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new YtMusic();
    try {
      let response;
      switch (action) {
        case "search":
          response = await api.search(params);
          break;
        case "song":
          response = await api.song(params);
          break;
        case "artist":
          response = await api.browseMode({ ...params, label: "artist" });
          break;
        case "album":
          response = await api.browseMode({ ...params, label: "album" });
          break;
        case "playlist":
          response = await api.browseMode({ ...params, label: "playlist" });
          break;
        case "charts":
        case "trending":
          response = await api.browseMode({ id: "FEmusic_charts", count: params.count, label: "charts" });
          break;
        case "home":
          response = await api.browseMode({ id: "FEmusic_home", count: params.count, label: "home" });
          break;
        case "stream":
        case "download":
          response = await api.stream(params);
          break;
        case "status":
          response = await api.status();
          break;
        default:
          return res.status(400).json({
            status: false,
            error: `Action tidak valid: ${action}`,
            valid_actions: valid,
          });
      }

      if (response.status && (params.raw === true || params.raw === "true") && response.result?.stream_url) {
        const audioRes = await axios.get(response.result.stream_url, {
          headers: { "User-Agent": api.ua },
          responseType: "stream",
          timeout: 120_000,
        });
        res.setHeader("Content-Type", audioRes.headers["content-type"] || response.result.mime_type || "audio/mp4");
        return audioRes.data.pipe(res);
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