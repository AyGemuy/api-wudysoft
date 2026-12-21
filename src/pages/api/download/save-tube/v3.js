import axios from "axios";
import crypto from "node:crypto";
import dns from "node:dns";

dns.setDefaultResultOrder("ipv4first");

const RANDOM_CDN_URL = "https://media.savetube.vip/api/random-cdn";
const ORIGIN = "https://save-tube.com";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36";
const AES_KEY_HEX = "C5D58EF67A7584E4A29F6C35BBC4EB12";

const INFO_TIMEOUT_MS = 30_000;
const DOWNLOAD_TIMEOUT_MS = 30_000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class SaveTube {
  constructor() {
    this.randomCdnUrl = RANDOM_CDN_URL;
    this.origin = ORIGIN;
    this.ua = UA;
    this.aesKeyHex = AES_KEY_HEX;
    this.requestHeaders = {
      "sec-ch-ua-platform": '"Windows"',
      "user-agent": this.ua,
      accept: "application/json, text/plain, */*",
      "sec-ch-ua": '"Google Chrome";v="159", "Not/A)Brand";v="8", "Chromium";v="159"',
      "content-type": "application/json",
      "sec-ch-ua-mobile": "?0",
      origin: this.origin,
      "sec-fetch-site": "cross-site",
      "sec-fetch-mode": "cors",
      "sec-fetch-dest": "empty",
      referer: `${this.origin}/`,
      "accept-language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
      priority: "u=1, i",
    };

    this.client = axios.create({
      timeout: INFO_TIMEOUT_MS,
      responseType: "text",
      transformResponse: [(data) => data],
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

  async _fetchWithRetry({ method = "GET", url, data = null, headers = {}, timeout = INFO_TIMEOUT_MS, retries = 2 }) {
    let lastErr;
    for (let i = 0; i <= retries; i++) {
      try {
        const res = await this.client({
          method,
          url,
          data: data !== null ? (typeof data === "string" ? data : JSON.stringify(data)) : undefined,
          headers,
          timeout,
          validateStatus: () => true,
        });
        const body = typeof res.data === "string" ? res.data : String(res.data ?? "");
        return { status: res.status, ok: res.status >= 200 && res.status < 300, body };
      } catch (err) {
        lastErr = err;
        if (i < retries) await sleep(1000);
      }
    }
    const code = lastErr?.cause?.code || lastErr?.code || lastErr?.name || "";
    throw new Error(`Request gagal ${url}: ${lastErr?.message || lastErr}${code ? ` (${code})` : ""}`);
  }

  async _getSessionConfig() {
    console.log("[SaveTube] Mengambil random CDN...");
    const { status, ok, body } = await this._fetchWithRetry({
      method: "GET",
      url: this.randomCdnUrl,
      headers: {
        "user-agent": this.ua,
        accept: "*/*",
        referer: `${this.origin}/`,
      },
      timeout: 15_000,
    });

    if (!ok) {
      throw new Error(`random-cdn HTTP ${status}: ${body.slice(0, 200)}`);
    }

    let cdn;
    try {
      cdn = JSON.parse(body)?.cdn;
    } catch {}
    if (!cdn || typeof cdn !== "string") {
      throw new Error(`random-cdn tidak mengembalikan field cdn: ${body.slice(0, 200)}`);
    }
    return { cdn, baseUrl: `https://${cdn}` };
  }

  _decryptInfo(data) {
    try {
      const buf = Buffer.from(String(data).replace(/\s/g, ""), "base64");
      if (buf.length < 16) throw new Error("insufficient length");
      const iv = buf.subarray(0, 16);
      const ct = buf.subarray(16);
      const decipher = crypto.createDecipheriv("aes-128-cbc", Buffer.from(this.aesKeyHex, "hex"), iv);
      const out = Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8");
      return JSON.parse(out);
    } catch (err) {
      throw new Error(`Dekripsi data gagal: ${err.message}`);
    }
  }

  async _requestInfo(session, videoUrl) {
    console.log(`[SaveTube] Memanggil /v2/info untuk: ${videoUrl}`);
    const { status, ok, body } = await this._fetchWithRetry({
      method: "POST",
      url: `${session.baseUrl}/v2/info`,
      headers: this.requestHeaders,
      data: { url: videoUrl },
      timeout: INFO_TIMEOUT_MS,
    });

    let payload;
    try {
      payload = JSON.parse(body);
    } catch {
      throw new Error(`/v2/info bukan JSON (HTTP ${status}): ${body.slice(0, 300)}`);
    }
    if (!ok) {
      throw new Error(`/v2/info HTTP ${status}: ${body.slice(0, 300)}`);
    }
    if (payload?.status !== true || !payload?.data) {
      throw new Error(`/v2/info ditolak: ${payload?.message || body.slice(0, 300)}`);
    }
    return this._decryptInfo(payload.data);
  }

  async _requestDownload(session, key, quality, downloadType) {
    const { status, ok, body } = await this._fetchWithRetry({
      method: "POST",
      url: `${session.baseUrl}/download`,
      headers: this.requestHeaders,
      data: {
        downloadType,
        quality: String(quality),
        key,
      },
      timeout: DOWNLOAD_TIMEOUT_MS,
    });

    let payload;
    try {
      payload = JSON.parse(body);
    } catch {
      throw new Error(`/download bukan JSON (HTTP ${status}): ${body.slice(0, 300)}`);
    }
    if (!ok || payload?.status !== true) {
      throw new Error(`/download gagal (HTTP ${status}): ${payload?.message || body.slice(0, 300)}`);
    }
    return payload?.data?.downloadUrl || null;
  }

  async _resolveUrl(session, infoKey, format) {
    const downloadType = format.type === "audio" ? "audio" : "video";
    if (format.url) return { url: format.url, error: null };

    let lastErr;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const url = await this._requestDownload(session, infoKey, format.quality, downloadType);
        if (!url) throw new Error("URL kosong dari /download");
        return { url, error: null };
      } catch (err) {
        lastErr = err;
        if (attempt === 0) await sleep(800);
      }
    }
    return { url: null, error: lastErr?.message || "gagal /download" };
  }

  async cdn() {
    console.log("[SaveTube] Menjalankan 'cdn'...");
    try {
      const session = await this._getSessionConfig();
      return {
        status: true,
        result: this._snake(session),
      };
    } catch (e) {
      console.error("[SaveTube][ERR] cdn:", e.message);
      return { status: false, result: e.message };
    }
  }

  async info({ url = "", q = "", link = "" } = {}) {
    console.log("[SaveTube] Menjalankan 'info'...");
    try {
      const videoUrl = String(url || q || link || "").trim();
      if (!videoUrl) throw new Error("Parameter 'url' wajib diisi.");

      const session = await this._getSessionConfig();
      const info = await this._requestInfo(session, videoUrl);
      return {
        status: true,
        result: this._snake({
          cdn: session.cdn,
          ...info,
        }),
      };
    } catch (e) {
      console.error("[SaveTube][ERR] info:", e.message);
      return { status: false, result: e.message };
    }
  }

  async download({ url = "", q = "", link = "", quality = "", type = "" } = {}) {
    console.log("[SaveTube] Menjalankan 'download'...");
    try {
      const videoUrl = String(url || q || link || "").trim();
      if (!videoUrl) throw new Error("Parameter 'url' wajib diisi.");

      const session = await this._getSessionConfig();
      const info = await this._requestInfo(session, videoUrl);

      if (quality && type) {
        const dlType = String(type).toLowerCase() === "audio" ? "audio" : "video";
        const resolved = await this._resolveUrl(session, info.key, {
          type: dlType,
          quality,
          url: null,
        });
        if (!resolved.url) {
          throw new Error(resolved.error || "Gagal mendapatkan URL download.");
        }
        return {
          status: true,
          result: this._snake({
            id: info.id,
            url: info.url,
            title: info.title,
            duration: info.durationLabel || (info.duration ? `${info.duration}s` : null),
            thumbnail: info.thumbnail || info.thumbnail_formats?.[0]?.url || null,
            type: dlType,
            quality: String(quality),
            download_url: resolved.url,
          }),
        };
      }

      const video = [];
      for (const f of info.video_formats || []) {
        const qVal = f.quality ?? f.height;
        const r = await this._resolveUrl(session, info.key, { type: "video", quality: qVal, url: f.url });
        video.push({
          quality: String(qVal),
          label: f.label || "",
          url: r.url,
          ...(r.error ? { error: r.error } : {}),
        });
      }

      const audio = [];
      for (const f of info.audio_formats || []) {
        const r = await this._resolveUrl(session, info.key, { type: "audio", quality: f.quality, url: f.url });
        audio.push({
          quality: String(f.quality),
          label: f.label || "",
          url: r.url,
          ...(r.error ? { error: r.error } : {}),
        });
      }

      const thumbFormats = info.thumbnail_formats || [];
      const thumbUrl = info.thumbnail || (thumbFormats[0] && thumbFormats[0].url) || null;

      return {
        status: true,
        result: this._snake({
          id: info.id,
          url: info.url,
          title: info.title,
          duration: info.durationLabel || (info.duration ? `${info.duration}s` : null),
          thumbnail: thumbUrl,
          video,
          audio,
        }),
      };
    } catch (e) {
      console.error("[SaveTube][ERR] download:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "save-tube",
  aliases: ["/api/download/savetube/v3","/api/downloader/savetube","/api/downloader/savetube_vip"],
  description: "SaveTube Video & Audio Downloader (sumber: save-tube.com)",
  category: "download",
  example: "/api/download/save-tube/v3?action=download&url=https://youtu.be/dQw4w9WgXcQ",
  required: ["url"],
  options: {
    action: ["download", "info", "cdn"],
  },
  methods: ["GET", "POST"],
  path: "/api/download/save-tube/v3",
  async execute({ action = "download", req, res, ...params }) {
    const valid = ["download", "info", "cdn"];
    const api = new SaveTube();

    try {
      let response;
      switch (action) {
        case "download":
          response = await api.download(params);
          break;
        case "info":
          response = await api.info(params);
          break;
        case "cdn":
          response = await api.cdn();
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