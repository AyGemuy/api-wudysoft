import axios from "axios";

const BASE = "https://ytdownloaderhub.com";
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36";

const TOOLS = [
  { platform: "youtube", name: "YouTube Video Downloader", path: "/youtube-video-downloader" },
  { platform: "youtube-shorts", name: "YouTube Shorts Downloader", path: "/youtube-shorts-downloader" },
  { platform: "tiktok", name: "TikTok Video Downloader", path: "/tiktok-video-downloader" },
  { platform: "facebook", name: "Facebook Video Downloader", path: "/facebook-video-downloader" },
  { platform: "instagram", name: "Instagram Video Downloader", path: "/instagram-video-downloader" },
  { platform: "twitter", name: "Twitter / X Video Downloader", path: "/twitter-video-downloader" },
  { platform: "pinterest", name: "Pinterest Video Downloader", path: "/pinterest-video-downloader" },
  { platform: "reddit", name: "Reddit Video Downloader", path: "/reddit-video-downloader" },
];

const HOSTS = [
  ["youtube", ["youtube.com", "youtu.be"]],
  ["tiktok", ["tiktok.com"]],
  ["facebook", ["facebook.com", "fb.watch"]],
  ["instagram", ["instagram.com"]],
  ["twitter", ["twitter.com", "x.com"]],
  ["pinterest", ["pinterest.com", "pin.it"]],
  ["reddit", ["reddit.com", "redd.it"]],
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class YTDownloaderHub {
  constructor() {
    this.base = BASE;
    this.ua = UA;
    this.client = axios.create({
      baseURL: this.base,
      timeout: 30_000,
      headers: {
        "user-agent": this.ua,
        origin: this.base,
        referer: `${this.base}/`,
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

  _parseBool(val, def = true) {
    if (val === undefined || val === null || val === "") return def;
    if (typeof val === "boolean") return val;
    const s = String(val).trim().toLowerCase();
    return s !== "false" && s !== "0" && s !== "no";
  }

  _detectPlatform(url) {
    let host = "";
    try {
      host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
    } catch {
      return null;
    }
    const found = HOSTS.find(([, hosts]) => hosts.some((item) => host === item || host.endsWith(`.${item}`)));
    return found ? found[0] : null;
  }

  _normalizeJob(job = {}) {
    return {
      id: job.id,
      status: job.status,
      stage: job.stage || null,
      progress: job.progress ?? null,
      queuePosition: job.queue_position ?? null,
      filename: job.filename || null,
      filesize: job.filesize ?? job.size ?? null,
      filesizeMb: job.filesize_mb ?? null,
      downloadedBytes: job.downloaded_bytes ?? null,
      downloadUrl: job.download_url ? new URL(job.download_url, this.base).href : null,
      error: job.error || null,
    };
  }

  async _req({ method = "GET", url, data = null } = {}) {
    const res = await this.client({
      method,
      url,
      ...(data !== null
        ? {
            data,
            headers: { "content-type": "application/json" },
          }
        : {}),
    });

    const body = res.data;
    if (res.status < 200 || res.status >= 300 || !body || typeof body !== "object" || body.ok === false) {
      const msg = body?.error || body?.message || `HTTP ${res.status}`;
      throw new Error(msg);
    }
    return body;
  }

  tools() {
    return {
      status: true,
      result: this._snake(TOOLS.map((tool) => ({ ...tool, url: `${this.base}${tool.path}` }))),
    };
  }

  limits() {
    return {
      status: true,
      result: this._snake({
        free: true,
        accountRequired: false,
        maxFileMb: 500,
        maxDurationHours: 2,
        publicLinksOnly: true,
      }),
    };
  }

  async health() {
    console.log("[YTDownloaderHub] Menjalankan 'health'...");
    try {
      const data = await this._req({ method: "GET", url: "/health" });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[YTDownloaderHub][ERR] health:", e.message);
      return { status: false, result: e.message };
    }
  }

  async info({ url = "", q = "", link = "" } = {}) {
    console.log("[YTDownloaderHub] Menjalankan 'info'...");
    try {
      const targetUrl = String(url || q || link || "").trim();
      if (!targetUrl) throw new Error("Parameter 'url' wajib diisi.");

      const data = await this._req({
        method: "POST",
        url: "/api/info",
        data: { url: targetUrl },
      });

      return {
        status: true,
        result: this._snake({
          platform: data.platform || this._detectPlatform(targetUrl),
          title: data.title || null,
          uploader: data.uploader || null,
          duration: data.duration ?? null,
          thumbnail: data.thumbnail || null,
          options: (data.options || []).map((opt) => ({
            formatId: opt.format_id,
            label: opt.label,
            kind: opt.kind,
            ext: opt.ext,
            quality: opt.quality_label || opt.resolution || null,
            qualityHeight: opt.quality_height ?? null,
            hasAudio: opt.has_audio ?? null,
            filesize: opt.filesize ?? null,
            filesizeMb: opt.filesize_mb ?? null,
            sizeKind: opt.size_kind || null,
            sizeOverLimit: opt.size_over_limit === true,
          })),
        }),
      };
    } catch (e) {
      console.error("[YTDownloaderHub][ERR] info:", e.message);
      return { status: false, result: e.message };
    }
  }

  async startDownload({ url = "", q = "", link = "", format_id = "", formatId = "" } = {}) {
    console.log("[YTDownloaderHub] Menjalankan 'start'...");
    try {
      const targetUrl = String(url || q || link || "").trim();
      if (!targetUrl) throw new Error("Parameter 'url' wajib diisi.");
      const fId = String(format_id || formatId || "").trim();
      if (!fId) throw new Error("Parameter 'format_id' wajib diisi (ambil dari action=info).");

      const data = await this._req({
        method: "POST",
        url: "/api/download",
        data: { url: targetUrl, format_id: fId },
      });

      return { status: true, result: this._snake(this._normalizeJob(data.job)) };
    } catch (e) {
      console.error("[YTDownloaderHub][ERR] start:", e.message);
      return { status: false, result: e.message };
    }
  }

  async jobStatus({ id = "", job_id = "" } = {}) {
    console.log("[YTDownloaderHub] Menjalankan 'status'...");
    try {
      const jid = String(job_id || id || "").trim();
      if (!/^[a-f0-9]{32}$/.test(jid)) throw new Error("Job ID harus berupa 32 karakter hex.");

      const data = await this._req({ method: "GET", url: `/api/jobs/${jid}` });
      return { status: true, result: this._snake(this._normalizeJob(data.job)) };
    } catch (e) {
      console.error("[YTDownloaderHub][ERR] status:", e.message);
      return { status: false, result: e.message };
    }
  }

  async cancelJob({ id = "", job_id = "" } = {}) {
    console.log("[YTDownloaderHub] Menjalankan 'cancel'...");
    try {
      const jid = String(job_id || id || "").trim();
      if (!/^[a-f0-9]{32}$/.test(jid)) throw new Error("Job ID harus berupa 32 karakter hex.");

      const data = await this._req({ method: "DELETE", url: `/api/jobs/${jid}` });
      return {
        status: true,
        result: this._snake(data.job ? this._normalizeJob(data.job) : { id: jid, status: "cancelled" }),
      };
    } catch (e) {
      console.error("[YTDownloaderHub][ERR] cancel:", e.message);
      return { status: false, result: e.message };
    }
  }

  async _waitJob(id, { timeoutMs = 180_000, intervalMs = 2000 } = {}) {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      const res = await this.jobStatus({ id });
      if (!res.status) throw new Error(res.result);
      const job = res.result;
      if (job.status === "completed") return job;
      if (["failed", "cancelled", "expired"].includes(job.status)) {
        throw new Error(job.error || `Job berakhir dengan status: ${job.status}`);
      }
      await sleep(intervalMs);
    }
    throw new Error(`Job ${id} timeout setelah ${timeoutMs}ms`);
  }

  async download({
    url = "",
    q = "",
    link = "",
    format_id = "",
    formatId = "",
    type = "",
    wait = true,
    timeout_ms = 180_000,
    interval_ms = 2000,
  } = {}) {
    console.log("[YTDownloaderHub] Menjalankan 'download'...");
    try {
      const targetUrl = String(url || q || link || "").trim();
      if (!targetUrl) throw new Error("Parameter 'url' wajib diisi.");

      let fId = String(format_id || formatId || "").trim();
      if (!fId) {
        const infoRes = await this.info({ url: targetUrl });
        if (!infoRes.status) return infoRes;
        const opts = (infoRes.result?.options || []).filter((o) => !o.size_over_limit);
        if (!opts.length) throw new Error("Tidak ada format unduhan yang tersedia.");

        if (String(type).toLowerCase() === "audio") {
          const audioOpt = opts.find((o) => o.kind === "audio" || String(o.format_id).startsWith("audio:"));
          fId = (audioOpt || opts[0]).format_id;
        } else {
          const vidOpt = opts.find((o) => o.kind === "video" || String(o.format_id).startsWith("video:"));
          fId = (vidOpt || opts[0]).format_id;
        }
      }

      const startRes = await this.startDownload({ url: targetUrl, format_id: fId });
      if (!startRes.status) return startRes;

      if (!this._parseBool(wait, true)) {
        return startRes;
      }

      const completed = await this._waitJob(startRes.result.id, {
        timeoutMs: Number(timeout_ms) || 180_000,
        intervalMs: Number(interval_ms) || 2000,
      });
      return { status: true, result: this._snake(completed) };
    } catch (e) {
      console.error("[YTDownloaderHub][ERR] download:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "ytdownloaderhub",
  aliases: ["/api/download/ytdownloaderhub", "/api/download/ythub"],
  description: "YTDownloaderHub Multi-Platform Video & Audio Downloader API (ytdownloaderhub.com)",
  example: "?action=info&url=https://www.instagram.com/reel/DgqS9NSgJB0",
  required: ["action"],
  options: {
    action: ["info", "download", "start", "status", "cancel", "health", "tools", "limits"],
  },
  methods: ["GET", "POST"],
  async execute({ action, req, res, ...params }) {
    const valid = ["info", "download", "start", "status", "cancel", "health", "tools", "limits"];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new YTDownloaderHub();
    try {
      let response;
      switch (action) {
        case "info":
        case "resolve":
          response = await api.info(params);
          break;
        case "download":
          response = await api.download(params);
          break;
        case "start":
          response = await api.startDownload(params);
          break;
        case "status":
          response = await api.jobStatus(params);
          break;
        case "cancel":
          response = await api.cancelJob(params);
          break;
        case "health":
          response = await api.health();
          break;
        case "tools":
          response = api.tools();
          break;
        case "limits":
          response = api.limits();
          break;
        default:
          return res.status(400).json({
            status: false,
            error: `Action tidak valid: ${action}`,
            valid_actions: valid,
          });
      }

      if (response.status && (params.raw === true || params.raw === "true") && response.result?.download_url) {
        const fileRes = await axios.get(response.result.download_url, {
          responseType: "stream",
          timeout: 120_000,
        });
        res.setHeader("Content-Type", fileRes.headers["content-type"] || "application/octet-stream");
        if (fileRes.headers["content-length"]) {
          res.setHeader("Content-Length", fileRes.headers["content-length"]);
        }
        if (response.result.filename) {
          res.setHeader("Content-Disposition", `attachment; filename="${response.result.filename}"`);
        }
        return fileRes.data.pipe(res);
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