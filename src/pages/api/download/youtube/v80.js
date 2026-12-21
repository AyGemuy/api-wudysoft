import * as cfg from "@/config/api";
import axios from "axios";

const DEFAULT_BASE = cfg.YOTOMP3_BASE_URL;
const DEFAULT_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36";
const DEFAULT_DELAY_MS = Number(cfg.YOTOMP3_DELAY_MS);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class YotoMp3 {
  constructor({ baseUrl = DEFAULT_BASE, userAgent = DEFAULT_UA, delayMs = DEFAULT_DELAY_MS } = {}) {
    this.base = String(baseUrl).replace(/\/+$/, "");
    this.ua = userAgent;
    this.delayMs = Number(delayMs) >= 0 ? Number(delayMs) : 3000;
    this.cookies = new Map();
    this.client = axios.create({
      baseURL: this.base,
      responseType: "text",
      transformResponse: [(data) => data],
      timeout: 60_000,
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

  _cookieHeader() {
    return [...this.cookies].map(([name, value]) => `${name}=${value}`).join("; ");
  }

  _storeCookies(headers = {}) {
    const raw = headers["set-cookie"];
    const lines = Array.isArray(raw) ? raw : raw ? [raw] : [];
    for (const line of lines) {
      const pair = String(line).split(";")[0];
      const i = pair.indexOf("=");
      if (i > 0) {
        this.cookies.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
      }
    }
  }

  _extractVisitTicket(html) {
    for (const match of String(html || "").matchAll(/<meta\b[^>]*>/gi)) {
      const tag = match[0];
      if (!/\bname\s*=\s*["']visit["']/i.test(tag)) continue;
      const content = tag.match(/\bcontent\s*=\s*["']([^"']+)["']/i);
      if (content) return content[1];
    }
    return null;
  }

  async _req({ method = "GET", url, json = undefined, body = undefined, responseType = "text" } = {}) {
    const headers = {
      accept: "*/*",
      origin: this.base,
      referer: `${this.base}/`,
      "user-agent": this.ua,
    };
    const cookie = this._cookieHeader();
    if (cookie) headers.cookie = cookie;
    if (json !== undefined) headers["content-type"] = "application/json";

    const res = await this.client({
      method,
      url,
      headers,
      data: json !== undefined ? JSON.stringify(json) : body,
      responseType,
      validateStatus: () => true,
    });

    this._storeCookies(res.headers);

    if (responseType === "arraybuffer" || responseType === "stream") {
      return { res, status: res.status, data: res.data };
    }

    const text = typeof res.data === "string" ? res.data : String(res.data ?? "");
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {}

    return { res, status: res.status, text, data };
  }

  async _openVisit() {
    console.log("[YotoMp3] Mengambil visit ticket & cookie sesi...");
    const page = await this._req({ method: "GET", url: "/" });
    if (page.status !== 200) {
      throw new Error(`GET / -> HTTP ${page.status}: ${page.text.slice(0, 300) || "(body kosong)"}`);
    }

    const ticket = this._extractVisitTicket(page.text);
    if (!ticket) {
      throw new Error('Struktur halaman berubah: <meta name="visit"> tidak ditemukan.');
    }

    const visit = await this._req({
      method: "POST",
      url: "/visit",
      json: { ticket },
    });
    if (visit.status !== 204) {
      throw new Error(`POST /visit -> HTTP ${visit.status}: ${visit.text.slice(0, 300) || "(body kosong)"}`);
    }
  }

  async _postConverter(path, payload) {
    let out = await this._req({ method: "POST", url: path, json: payload });
    if (out.status === 403) {
      await this._openVisit();
      if (this.delayMs > 0) await sleep(this.delayMs);
      out = await this._req({ method: "POST", url: path, json: payload });
    }
    if (out.status < 200 || out.status >= 300) {
      throw new Error(`${path} -> HTTP ${out.status}: ${out.text.slice(0, 500) || "(body kosong)"}`);
    }
    return out;
  }

  async info({ url = "", youtube_input = "", q = "", link = "" } = {}) {
    console.log("[YotoMp3] Menjalankan 'info' (/download)...");
    try {
      const ytUrl = String(youtube_input || url || q || link || "").trim();
      if (!ytUrl) throw new Error("Parameter 'url' YouTube wajib diisi.");

      await this._openVisit();
      const out = await this._postConverter("/download", { youtube_input: ytUrl });
      return {
        status: true,
        result: this._snake(out.data || { raw: out.text }),
      };
    } catch (e) {
      console.error("[YotoMp3][ERR] info:", e.message);
      return {
        status: false,
        result: e.message,
      };
    }
  }

  async convert({ url = "", youtube_input = "", q = "", link = "" } = {}) {
    console.log("[YotoMp3] Menjalankan 'convert'...");
    try {
      const ytUrl = String(youtube_input || url || q || link || "").trim();
      if (!ytUrl) throw new Error("Parameter 'url' YouTube wajib diisi.");

      await this._openVisit();
      const payload = { youtube_input: ytUrl };

      const dlInfo = await this._postConverter("/download", payload);
      if (this.delayMs > 0) await sleep(this.delayMs);

      const { data } = await this._postConverter("/convert", payload);
      if (!data || data.status !== "conversion_completed" || !data.filename) {
        throw new Error(`/convert tidak selesai: ${JSON.stringify(data)}`);
      }

      const downloadUrl = `${this.base}/download-file/${data.filename}`;
      return {
        status: true,
        result: this._snake({
          ...data,
          download_url: downloadUrl,
          info: dlInfo.data || null,
        }),
      };
    } catch (e) {
      console.error("[YotoMp3][ERR] convert:", e.message);
      return {
        status: false,
        result: e.message,
      };
    }
  }

  async downloadFile(downloadUrl) {
    const res = await this._req({
      method: "GET",
      url: downloadUrl,
      responseType: "stream",
    });
    if (res.status >= 400) {
      throw new Error(`Gagal mengunduh MP3 -> HTTP ${res.status}`);
    }
    return {
      stream: res.data,
      contentType: res.res.headers["content-type"] || "audio/mpeg",
      contentLength: res.res.headers["content-length"] || null,
    };
  }
}

export default {
  name: "yotomp3",
  aliases: ["/api/downloader/yotomp3","/api/downloader/yt2mp3","/api/downloader/ytmp3_v2"],
  description: "YouTube to MP3 192kbps + Cover Art (sumber: yotomp3.com)",
  category: "download",
  example: "/api/download/youtube/v80?action=convert&url=https://youtu.be/dQw4w9WgXcQ",
  required: ["url"],
  options: {
    action: ["convert", "info"],
  },
  methods: ["GET", "POST"],
  path: "/api/download/youtube/v80",
  async execute({ action = "convert", req, res, ...params }) {
    const valid = ["convert", "info"];
    const api = new YotoMp3({
      delayMs: params.delay_ms !== undefined ? Number(params.delay_ms) : DEFAULT_DELAY_MS,
    });

    try {
      let response;
      switch (action) {
        case "convert":
        case "download":
        case "mp3": {
          response = await api.convert(params);
          if (response.status && (params.raw === true || params.raw === "true") && response.result?.download_url) {
            const file = await api.downloadFile(response.result.download_url);
            res.setHeader("Content-Type", file.contentType);
            if (file.contentLength) res.setHeader("Content-Length", file.contentLength);
            if (response.result.filename) {
              res.setHeader("Content-Disposition", `attachment; filename="${response.result.filename}"`);
            }
            return file.stream.pipe(res);
          }
          break;
        }
        case "info":
          response = await api.info(params);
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