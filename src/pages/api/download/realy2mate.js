import axios from "axios";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const SITE = "https://real-y2mate.com";
const HUB = "https://hub.convert1s.com";
const META = "https://yt-meta.convert1s.com";
const SUPPORTER = "https://ytmp3-supporter.ytmp3.gg";
const DMCA = "https://dmca.ytmp3.gg";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class RealY2Mate {
  constructor() {
    this.site = SITE;
    this.hub = HUB;
    this.meta = META;
    this.supporter = SUPPORTER;
    this.dmca = DMCA;
    this.ua = UA;
    this.client = axios.create({
      timeout: 30_000,
      headers: {
        "user-agent": this.ua,
        referer: `${this.site}/`,
        origin: this.site,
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

  _fail(code, message) {
    const err = new Error(message);
    err.code = code;
    throw err;
  }

  async _req(url, options = {}) {
    const res = await this.client({
      method: options.method || "GET",
      url,
      headers: options.headers || {},
      data: options.data,
      timeout: options.timeoutMs || 30_000,
    });
    if (res.status < 200 || res.status >= 300) {
      this._fail("UPSTREAM", `${url} answered HTTP ${res.status}`);
    }
    if (!res.data || typeof res.data !== "object") {
      this._fail("UPSTREAM", `${url} did not answer JSON`);
    }
    return res.data;
  }

  _detectPlatform(input) {
    let url;
    try {
      url = new URL(String(input));
    } catch {
      return null;
    }
    const host = url.hostname.replace(/^www\./, "").replace(/^m\./, "");
    return ["youtube.com", "youtu.be", "music.youtube.com"].includes(host) ? "youtube" : null;
  }

  _videoId(input) {
    let url;
    try {
      url = new URL(String(input));
    } catch {
      return null;
    }
    const host = url.hostname.replace(/^www\./, "").replace(/^m\./, "");
    if (host === "youtu.be") return url.pathname.slice(1) || null;
    if (host.endsWith("youtube.com")) {
      if (url.searchParams.get("v")) return url.searchParams.get("v");
      const match = url.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/);
      if (match) return match[1];
    }
    return null;
  }

  platforms() {
    return {
      status: true,
      result: [
        {
          id: "youtube",
          name: "YouTube",
          hosts: ["youtube.com", "youtu.be", "music.youtube.com"],
          tools: [
            "youtube-to-mp3",
            "youtube-to-mp4",
            "youtube-shorts",
            "download-mp3-youtube-playlist",
            "multi-youtube-downloader",
            "youtube-cut-video",
          ],
        },
      ],
    };
  }

  formats() {
    return {
      status: true,
      result: {
        audio: [
          { format: "mp3", bitrates: ["320kbps", "192kbps", "128kbps", "64kbps"] },
          { format: "wav", bitrates: ["128kbps"] },
          { format: "m4a", bitrates: ["128kbps"] },
          { format: "ogg", bitrates: ["128kbps"] },
          { format: "opus", bitrates: ["128kbps"] },
          { format: "flac", bitrates: ["128kbps"] },
        ],
        video: ["mp4", "webm", "mkv"].map((format) => ({
          format,
          qualities: ["2160p", "1440p", "1080p", "720p", "480p", "360p", "144p"],
        })),
      },
    };
  }

  async allowedFeatures() {
    console.log("[RealY2Mate] Menjalankan 'allowed_features'...");
    try {
      const data = await this._req(`${this.meta}/allowed-features`);
      return {
        status: true,
        result: this._snake({
          allowedFeatures: Array.isArray(data.allowed_features) ? data.allowed_features : [],
          country: data.country || null,
        }),
      };
    } catch (e) {
      console.error("[RealY2Mate][ERR] allowed_features:", e.message);
      return { status: false, result: e.message };
    }
  }

  async vpnStatus() {
    console.log("[RealY2Mate] Menjalankan 'vpn_status'...");
    try {
      const data = await this._req(`${this.site}/vpn-status`);
      return {
        status: true,
        result: this._snake({
          blocked: Number(data.blocked) === 1,
          country: data.country || null,
        }),
      };
    } catch (e) {
      console.error("[RealY2Mate][ERR] vpn_status:", e.message);
      return { status: false, result: e.message };
    }
  }

  async pricing() {
    console.log("[RealY2Mate] Menjalankan 'pricing'...");
    try {
      const data = await this._req(`${this.supporter}/api/pricing`);
      const plans = Object.entries(data.plans || {}).map(([id, plan]) => ({
        id,
        price: plan.price ?? null,
      }));
      return {
        status: true,
        result: this._snake({
          country: data.country || null,
          tier: data.tier ?? null,
          plans,
        }),
      };
    } catch (e) {
      console.error("[RealY2Mate][ERR] pricing:", e.message);
      return { status: false, result: e.message };
    }
  }

  async search({ q = "", query = "", limit = "", page_token = "", pageToken = "" } = {}) {
    console.log("[RealY2Mate] Menjalankan 'search'...");
    try {
      const kw = String(q || query || "").trim();
      if (!kw) this._fail("VALIDATION_ERROR", "Parameter 'q' (atau 'query') wajib diisi.");
      const params = new URLSearchParams({ q: kw });
      if (limit) params.set("limit", String(limit));
      const pt = page_token || pageToken;
      if (pt) params.set("page", String(pt));

      const data = await this._req(`${this.meta}/search?${params}`);
      const items = (data.items || []).map((item) => ({
        type: item.type || null,
        url: item.id || null,
        title: item.title || null,
        thumbnailUrl: item.thumbnailUrl || null,
        uploaderName: item.uploaderName || null,
        duration: item.duration ?? null,
        viewCount: item.viewCount ?? null,
        uploadDate: item.uploadDate || null,
      }));

      return {
        status: true,
        result: this._snake({
          total: items.length,
          items,
          videos: items.filter((i) => i.type === "stream"),
          channels: items.filter((i) => i.type === "channel"),
          nextPageToken: data.nextPageToken || null,
          hasNextPage: data.hasNextPage === true,
        }),
      };
    } catch (e) {
      console.error("[RealY2Mate][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async playlist({ id = "", url = "", q = "" } = {}) {
    console.log("[RealY2Mate] Menjalankan 'playlist'...");
    try {
      let pid = String(id || url || q || "").trim();
      try {
        pid = new URL(pid).searchParams.get("list") || pid;
      } catch {}
      if (!pid) this._fail("VALIDATION_ERROR", "Parameter 'id' atau URL playlist wajib diisi.");

      const data = await this._req(`${this.meta}/playlist?id=${encodeURIComponent(pid)}`);
      const items = (data.items || []).map((item) => ({
        id: item.id || null,
        title: item.title || null,
        channel: item.channel || null,
        thumbnail: item.thumbnail || null,
        url: item.id ? `https://www.youtube.com/watch?v=${item.id}` : null,
      }));

      return {
        status: true,
        result: this._snake({
          id: pid,
          title: data.playlist?.title || null,
          thumbnail: data.playlist?.thumbnail || items[0]?.thumbnail || null,
          items,
        }),
      };
    } catch (e) {
      console.error("[RealY2Mate][ERR] playlist:", e.message);
      return { status: false, result: e.message };
    }
  }

  async videoInfo({ url = "", q = "", link = "" } = {}) {
    console.log("[RealY2Mate] Menjalankan 'video_info'...");
    try {
      const target = String(url || q || link || "").trim();
      const id = this._videoId(target);
      if (!id) this._fail("NOT_FOUND", "Bukan URL video YouTube yang valid.");

      const data = await this._req(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`
      );
      return {
        status: true,
        result: this._snake({
          id,
          title: data.title || null,
          authorName: data.author_name || null,
          authorUrl: data.author_url || null,
          thumbnailUrl: data.thumbnail_url || null,
        }),
      };
    } catch (e) {
      console.error("[RealY2Mate][ERR] video_info:", e.message);
      return { status: false, result: e.message };
    }
  }

  async appPolicy({ url = "", q = "", link = "" } = {}) {
    console.log("[RealY2Mate] Menjalankan 'app_policy'...");
    try {
      const target = String(url || q || link || "").trim();
      if (!target) throw new Error("Parameter 'url' wajib diisi.");
      const data = await this._req(`${this.hub}/api/app-policy?url=${encodeURIComponent(target)}`);
      return {
        status: true,
        result: this._snake({
          appRequired: data.appRequired === true,
          code: data.code || null,
          appName: data.appName || null,
          message: data.message || null,
        }),
      };
    } catch (e) {
      console.error("[RealY2Mate][ERR] app_policy:", e.message);
      return { status: false, result: e.message };
    }
  }

  async checkBlocked({ url = "", q = "", link = "" } = {}) {
    console.log("[RealY2Mate] Menjalankan 'check_blocked'...");
    try {
      const target = String(url || q || link || "").trim();
      if (!target) throw new Error("Parameter 'url' wajib diisi.");
      const data = await this._req(`${this.dmca}/api/check?url=${encodeURIComponent(target)}`);
      return {
        status: true,
        result: this._snake({
          blocked: data.blocked === true,
          message: data.message || null,
          videoId: data.video_id || null,
        }),
      };
    } catch (e) {
      console.error("[RealY2Mate][ERR] check_blocked:", e.message);
      return { status: false, result: e.message };
    }
  }

  async resolve({
    url = "",
    q = "",
    link = "",
    type = "audio",
    format = "",
    quality = "",
    bitrate = "128k",
    os = "windows",
    timeout_ms = 120_000,
    poll_timeout_ms = 300_000,
    poll_interval_ms = 1000,
  } = {}) {
    console.log("[RealY2Mate] Menjalankan 'resolve'...");
    try {
      const target = String(url || q || link || "").trim();
      if (this._detectPlatform(target) !== "youtube") {
        this._fail("UNSUPPORTED", "real-y2mate hanya mendukung URL YouTube.");
      }

      const policyRes = await this.appPolicy({ url: target });
      if (policyRes.status && policyRes.result.app_required) {
        this._fail(
          "NOT_LIVE",
          `Download dibatasi oleh app policy (${policyRes.result.code || "APP_REQUIRED"}); situs meminta companion app.`
        );
      }

      const mediaType = type === "video" ? "video" : "audio";
      const outFormat = format || (mediaType === "video" ? "mp4" : "mp3");
      const body = {
        url: target,
        os: os || "windows",
        output: {
          type: mediaType,
          format: outFormat,
          ...(quality ? { quality: String(quality) } : {}),
        },
        ...(mediaType === "audio" ? { audio: { bitrate: bitrate || "128k" } } : {}),
      };

      const job = await this._req(`${this.hub}/api/download`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        data: body,
        timeoutMs: Number(timeout_ms) || 120_000,
      });

      if (job.downloadUrl || job.download_url) {
        return {
          status: true,
          result: this._snake({
            downloadUrl: job.downloadUrl || job.download_url,
            filename: job.filename || null,
            title: job.title || null,
            duration: job.duration ?? null,
            status: job.status || "completed",
          }),
        };
      }

      if (!job.statusUrl) {
        this._fail("NOT_LIVE", "Hub tidak mengembalikan downloadUrl maupun statusUrl.");
      }

      const deadline = Date.now() + (Number(poll_timeout_ms) || 300_000);
      const interval = Number(poll_interval_ms) || 1000;
      while (Date.now() < deadline) {
        await sleep(interval);
        const st = await this._req(job.statusUrl, { timeoutMs: 30_000 });
        if (st.downloadUrl || st.download_url) {
          return {
            status: true,
            result: this._snake({
              downloadUrl: st.downloadUrl || st.download_url,
              filename: st.filename || null,
              title: st.title || job.title || null,
              duration: st.duration ?? job.duration ?? null,
              status: st.status || "completed",
              qualityChanged: st.qualityChanged === true,
              selectedQuality: st.selectedQuality || null,
              requestedQuality: st.requestedQuality || null,
            }),
          };
        }
        if (st.status && ["failed", "error"].includes(String(st.status).toLowerCase())) {
          this._fail("UPSTREAM", st.message || st.error?.message || "conversion job failed");
        }
      }

      this._fail("UPSTREAM", "Conversion job melewati batas waktu polling.");
    } catch (e) {
      console.error("[RealY2Mate][ERR] resolve:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "realy2mate",
  aliases: ["y2mate", "convert1s"],
  description: "Real-Y2Mate YouTube MP3/MP4 Downloader, Search & Playlist API (sumber: real-y2mate.com)",
  example: "?action=resolve&url=https://www.youtube.com/watch?v=jNQXAC9IVRw&type=audio",
  required: ["action"],
  options: {
    action: [
      "resolve",
      "search",
      "playlist",
      "video_info",
      "app_policy",
      "check_blocked",
      "allowed_features",
      "vpn_status",
      "pricing",
      "platforms",
      "formats",
    ],
  },
  methods: ["GET", "POST"],
  async execute({ action, req, res, ...params }) {
    const valid = [
      "resolve",
      "search",
      "playlist",
      "video_info",
      "app_policy",
      "check_blocked",
      "allowed_features",
      "vpn_status",
      "pricing",
      "platforms",
      "formats",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new RealY2Mate();
    try {
      let response;
      switch (action) {
        case "resolve":
        case "download":
          response = await api.resolve(params);
          break;
        case "search":
          response = await api.search(params);
          break;
        case "playlist":
          response = await api.playlist(params);
          break;
        case "video_info":
        case "info":
          response = await api.videoInfo(params);
          break;
        case "app_policy":
          response = await api.appPolicy(params);
          break;
        case "check_blocked":
          response = await api.checkBlocked(params);
          break;
        case "allowed_features":
          response = await api.allowedFeatures();
          break;
        case "vpn_status":
          response = await api.vpnStatus();
          break;
        case "pricing":
          response = await api.pricing();
          break;
        case "platforms":
          response = api.platforms();
          break;
        case "formats":
          response = api.formats();
          break;
        default:
          return res.status(400).json({
            status: false,
            error: `Action tidak valid: ${action}`,
            valid_actions: valid,
          });
      }

      if (response.status && (params.raw === true || params.raw === "true") && response.result?.download_url) {
        const mediaRes = await axios.get(response.result.download_url, {
          headers: { "user-agent": api.ua },
          responseType: "stream",
          timeout: 120_000,
        });
        res.setHeader("Content-Type", mediaRes.headers["content-type"] || "application/octet-stream");
        if (mediaRes.headers["content-length"]) {
          res.setHeader("Content-Length", mediaRes.headers["content-length"]);
        }
        return mediaRes.data.pipe(res);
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