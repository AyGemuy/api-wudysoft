import axios from "axios";
import crypto from "node:crypto";

const BASE = "https://snapwc.com";
const API = "https://api.snapwc.com";
const UA = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36";

const SERVER_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAvDU+dR2bSews55172x4L
s/ja+Dxt9ViZcj/nY0YodYo7l4jEKtEiCNV28lpFj3CkP4HKRCjL/jYkQNKGPwVg
gUCGr/jBF1FpDLsqa0kg+dtfkm5Xm9QAyMBeG/jPdl5BEPOVh33A1UkPO/Xw6kSH
rfghOUwBMzRBtXeYuJiYs5sKrf+Wy5sv708TI6G4hAPJG/69W4NNFJi/ipBNxntG
dAoUHpEy4iYsvBgiccE7U0MBDnSHSqBBtIdMMFRHARn/tc+jXaadS0a4YmhTygiN
eAJU4QuqAE25CsvkzIYIVEmlRXVcC0afw76XcwDpKBMVR5bEPzd3tMEfA+R34L1D
fQIDAQAB
-----END PUBLIC KEY-----`;

const PLATFORMS = [
  { key: "youtube", name: "YouTube", path: "/youtube-v2", hosts: ["youtube.com", "youtu.be"] },
  { key: "tiktok", name: "TikTok", path: "/tiktok", hosts: ["tiktok.com", "douyin.com", "iesdouyin.com"] },
  { key: "twitter", name: "X (Twitter)", path: "/twitter", hosts: ["twitter.com", "x.com", "t.co"] },
  { key: "instagram", name: "Instagram", path: "/instagram", hosts: ["instagram.com"] },
  { key: "facebook", name: "Facebook", path: "/facebook", hosts: ["facebook.com", "fb.watch"] },
  { key: "dailymotion", name: "Dailymotion", path: "/dailymotion", hosts: ["dailymotion.com", "dai.ly"] },
  { key: "reddit", name: "Reddit", path: "/reddit", hosts: ["reddit.com", "redd.it"] },
  { key: "pinterest", name: "Pinterest", path: "/pinterest", hosts: ["pinterest.com", "pin.it"] },
  { key: "threads", name: "Threads", path: "/threads", hosts: ["threads.com", "threads.net"] },
  { key: "vk", name: "VK", path: "/vk", hosts: ["vk.com", "vkvideo.ru", "vk.ru", "vkplay.live", "vkplay.ru"] },
  { key: "okru", name: "OK.ru", path: "/okru", hosts: ["ok.ru", "odnoklassniki.ru"] },
  { key: "bilibili", name: "Bilibili", path: "/bilibili", hosts: ["bilibili.com", "b23.tv", "bili2233.cn", "bilibili.tv", "bili.im"] },
  { key: "xiaohongshu", name: "Xiaohongshu", path: "/xiaohongshu", hosts: ["xiaohongshu.com", "xhslink.com", "xhslink.cn", "rednote.com"] },
  { key: "suno", name: "Suno", path: "/suno", hosts: ["suno.com"] },
  { key: "soundcloud", name: "SoundCloud", path: "/soundcloud", hosts: ["soundcloud.com"] },
  { key: "sites", name: "Other Sites", path: "/sites", hosts: ["weibo.com", "weibo.cn", "t.cn"] },
];

const jar = new Map();
let visitorReady = null;
let cachedCaptchaToken = null;
let verifiedUrl = null;

class SnapWC {
  constructor() {
    this.base = BASE;
    this.api = API;
    this.ua = UA;
    this.serverPublicKey = SERVER_PUBLIC_KEY;
    this.client = axios.create({
      baseURL: this.api,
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

  _cookieHeader() {
    return [...jar].map(([key, value]) => `${key}=${value}`).join("; ");
  }

  _saveCookies(headers = {}) {
    const raw = headers["set-cookie"];
    const lines = Array.isArray(raw) ? raw : raw ? [raw] : [];
    for (const line of lines) {
      const pair = String(line).split(";")[0];
      const index = pair.indexOf("=");
      if (index > 0) jar.set(pair.slice(0, index).trim(), pair.slice(index + 1).trim());
    }
  }

  _cleanUrl(input) {
    const match = String(input || "").match(/https?:\/\/[^\s]+/);
    if (!match) throw new Error("Parameter 'url' media publik wajib diisi.");
    return match[0].replace(/[),.]+$/, "");
  }

  async _req(path, body, encrypted = false) {
    let payload = body;
    let privateKey = null;

    if (encrypted) {
      const pair = crypto.generateKeyPairSync("rsa", { modulusLength: 512 });
      privateKey = pair.privateKey;
      const secret = crypto.randomBytes(16).toString("hex");
      const key = crypto.createHash("sha256").update(secret).digest();
      const iv = crypto.randomBytes(16);
      const cipher = crypto.createCipheriv("aes-256-cbc", key, iv);
      const data = Buffer.concat([cipher.update(JSON.stringify(body), "utf8"), cipher.final()]);

      payload = {
        encrypted_key: crypto
          .publicEncrypt(
            { key: this.serverPublicKey, padding: crypto.constants.RSA_PKCS1_PADDING },
            Buffer.from(secret)
          )
          .toString("base64"),
        encrypted_data: Buffer.concat([iv, data]).toString("base64"),
        client_public_key: pair.publicKey.export({ type: "spki", format: "pem" }),
      };
    }

    const reqHeaders = {
      "content-type": "application/json",
      "x-locale": "en-US",
      origin: this.base,
      referer: `${this.base}/`,
      "user-agent": this.ua,
    };
    const cookie = this._cookieHeader();
    if (cookie) reqHeaders.cookie = cookie;

    const res = await this.client.post(path, payload, { headers: reqHeaders });
    this._saveCookies(res.headers);

    const json = res.data && typeof res.data === "object" ? res.data : null;
    const rawText = typeof res.data === "string" ? res.data : JSON.stringify(res.data ?? "");

    if (res.status < 200 || res.status >= 300) {
      if (res.status === 422 && /captcha/i.test(rawText)) {
        throw new Error("SNAPWC_CAPTCHA_REQUIRED: Captcha diperlukan untuk sesi ini.");
      }
      throw new Error(rawText.slice(0, 300) || `Request failed: HTTP ${res.status}`);
    }

    if (encrypted && json?.encrypted_data) {
      const secret = crypto
        .privateDecrypt(
          { key: privateKey, padding: crypto.constants.RSA_PKCS1_PADDING },
          Buffer.from(json.encrypted_key, "base64")
        )
        .toString();
      const key = crypto.createHash("sha256").update(secret).digest();
      const buffer = Buffer.from(json.encrypted_data, "base64");
      const decipher = crypto.createDecipheriv("aes-256-cbc", key, buffer.subarray(0, 16));
      return JSON.parse(Buffer.concat([decipher.update(buffer.subarray(16)), decipher.final()]).toString("utf8"));
    }

    return json;
  }

  async _ensureVisitor() {
    if (!visitorReady) {
      visitorReady = this._req("/api.visitor/init", {}).catch((error) => {
        visitorReady = null;
        throw error;
      });
    }
    return visitorReady;
  }

  _media(item) {
    if (!item) return null;
    return {
      quality: item.quality ?? null,
      qualityName: item.quality_note || (item.quality ? `${item.quality}p` : null),
      protocol: item.protocol || null,
      extension: item.ext || null,
      size: item.size ?? null,
      url: item.url || null,
      decrypt: item.decrypt || null,
    };
  }

  platforms() {
    return {
      status: true,
      result: this._snake(PLATFORMS.map((p) => ({ ...p, url: `${this.base}${p.path}` }))),
    };
  }

  detectPlatform({ url = "", q = "" } = {}) {
    try {
      const clean = this._cleanUrl(url || q);
      const host = new URL(clean).hostname.toLowerCase();
      const found = PLATFORMS.find((p) => p.hosts.some((item) => host === item || host.endsWith(`.${item}`)));
      return {
        status: true,
        result: this._snake(
          found
            ? { key: found.key, name: found.name, url: `${this.base}${found.path}`, sourceUrl: clean }
            : { key: "sites", name: "Other Sites", url: `${this.base}/sites`, sourceUrl: clean }
        ),
      };
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  async visitor() {
    console.log("[SnapWC] Menjalankan 'visitor'...");
    try {
      const data = await this._ensureVisitor();
      return {
        status: true,
        result: this._snake({
          created: Boolean(data.created),
          useIframeDownload: Boolean(data.config?.use_iframe_download),
        }),
      };
    } catch (e) {
      console.error("[SnapWC][ERR] visitor:", e.message);
      return { status: false, result: e.message };
    }
  }

  async captchaRequired({ url = "", q = "" } = {}) {
    console.log("[SnapWC] Menjalankan 'captcha_required'...");
    try {
      const clean = this._cleanUrl(url || q);
      await this._ensureVisitor();
      const data = await this._req("/api.captcha/is_required", { scenario: "parser", data: { url: clean } });
      return { status: true, result: { required: data?.status === true } };
    } catch (e) {
      console.error("[SnapWC][ERR] captcha_required:", e.message);
      return { status: false, result: e.message };
    }
  }

  async captcha() {
    console.log("[SnapWC] Menjalankan 'captcha'...");
    try {
      await this._ensureVisitor();
      const data = await this._req("/api.captcha/generate", {});
      cachedCaptchaToken = data.captcha_token;
      return {
        status: true,
        result: this._snake({
          image: data.captcha_image,
          captchaToken: cachedCaptchaToken,
          tokenPresent: Boolean(cachedCaptchaToken),
        }),
      };
    } catch (e) {
      console.error("[SnapWC][ERR] captcha:", e.message);
      return { status: false, result: e.message };
    }
  }

  async verifyCaptcha({ code = "", captcha_code = "", url = "", q = "", captcha_token = "" } = {}) {
    console.log("[SnapWC] Menjalankan 'verify_captcha'...");
    try {
      await this._ensureVisitor();
      const token = String(captcha_token || cachedCaptchaToken || "").trim();
      if (!token) {
        throw new Error("SNAPWC_CAPTCHA_NOT_STARTED: Panggil action=captcha terlebih dahulu.");
      }
      const clean = this._cleanUrl(url || q);
      const inputCode = String(captcha_code || code || "").trim();
      if (!inputCode) throw new Error("Parameter 'code' captcha wajib diisi.");

      const data = await this._req("/api.captcha/verify", {
        captcha_token: token,
        captcha_code: inputCode,
        scenario: "parser",
        data: { url: clean },
      });
      cachedCaptchaToken = null;
      if (data?.status === true) verifiedUrl = clean;

      return { status: true, result: { verified: data?.status === true } };
    } catch (e) {
      console.error("[SnapWC][ERR] verify_captcha:", e.message);
      return { status: false, result: e.message };
    }
  }

  async parse({ url = "", q = "" } = {}) {
    console.log("[SnapWC] Menjalankan 'parse'...");
    try {
      const clean = this._cleanUrl(url || q);
      await this._ensureVisitor();
      if (verifiedUrl !== clean) {
        const reqRes = await this.captchaRequired({ url: clean });
        if (!reqRes.status) return reqRes;
        if (reqRes.result.required) {
          throw new Error(
            "SNAPWC_CAPTCHA_REQUIRED: Captcha diperlukan. Panggil action=captcha lalu action=verify_captcha&code=...&url=..."
          );
        }
      }
      verifiedUrl = null;

      const data = await this._req("/api.parser/parse", { url: clean }, true);
      return {
        status: true,
        result: this._snake({
          extractor: data.extractor || null,
          title: data.title || null,
          cover: data.cover || null,
          images: (data.images || []).map((item) => (typeof item === "string" ? { url: item } : this._media(item))),
          videos: (data.videos || []).map((v) => this._media(v)),
          audios: (data.audios || []).map((a) => this._media(a)),
          muxed: (data.muxed || []).map((m) => this._media(m)),
          subtitles: (data.subtitles || []).map((item) => ({
            language: item.lang || null,
            name: item.name || null,
            extension: item.ext || null,
            url: item.url || null,
          })),
          meta: data.meta || {},
          headers: data.headers || {},
          sourceUrl: clean,
        }),
      };
    } catch (e) {
      console.error("[SnapWC][ERR] parse:", e.message);
      return { status: false, result: e.message };
    }
  }

  async download({ url = "", q = "", kind = "", quality = "" } = {}) {
    console.log("[SnapWC] Menjalankan 'download'...");
    try {
      const parsedRes = await this.parse({ url, q });
      if (!parsedRes.status) return parsedRes;

      const parsed = parsedRes.result;
      const chain = kind ? [kind] : ["muxed", "video", "audio", "image"];
      const lists = {
        muxed: parsed.muxed,
        video: parsed.videos,
        audio: parsed.audios,
        image: parsed.images,
        subtitle: parsed.subtitles,
      };
      const pickedKind = chain.find((name) => lists[name]?.length) || chain[0];
      const list = lists[pickedKind] || [];
      const sorted = [...list].sort((a, b) => (b.quality || 0) - (a.quality || 0));
      const chosen = quality ? sorted.find((item) => String(item.quality) === String(quality)) || sorted[0] : sorted[0];

      if (!chosen?.url) throw new Error(`SNAPWC_NO_MEDIA: Tidak ada media ${pickedKind} untuk URL ini.`);

      return {
        status: true,
        result: this._snake({
          title: parsed.title,
          extractor: parsed.extractor,
          kind: pickedKind,
          headers: parsed.headers || {},
          ...chosen,
        }),
      };
    } catch (e) {
      console.error("[SnapWC][ERR] download:", e.message);
      return { status: false, result: e.message };
    }
  }

  async notifications({ page = 1, per_page = 20 } = {}) {
    console.log("[SnapWC] Menjalankan 'notifications'...");
    try {
      await this._ensureVisitor();
      const data = await this._req("/api.notify/msg", {
        page: Number(page) || 1,
        per_page: Number(per_page) || 20,
      });
      return {
        status: true,
        result: this._snake({
          notifications: data.data || [],
          hasMorePages: Boolean(data.has_more_pages),
        }),
      };
    } catch (e) {
      console.error("[SnapWC][ERR] notifications:", e.message);
      return { status: false, result: e.message };
    }
  }

  appInfo() {
    return {
      status: true,
      result: this._snake({
        name: "SnapWC",
        base: this.base,
        description: "Free online video downloader for MP4, images and subtitles, no signup",
        platforms: PLATFORMS.map((p) => p.name),
        accountsCreated: 0,
      }),
    };
  }
}

export default {
  name: "snapwc",
  aliases: ["snapwc_dl"],
  description: "SnapWC Multi-Platform Video, Audio, Image & Subtitle Downloader API (sumber: snapwc.com)",
  category: "downloader",
  example: "/api/downloader/snapwc?action=parse&url=https://www.youtube.com/watch?v=aqz-KE-bpKQ",
  required: ["action"],
  options: {
    action: [
      "parse",
      "download",
      "captcha_required",
      "captcha",
      "verify_captcha",
      "detect",
      "platforms",
      "visitor",
      "notifications",
      "app_info",
    ],
  },
  methods: ["GET", "POST"],
  path: "/api/downloader/snapwc",
  async execute({ action, req, res, ...params }) {
    const valid = [
      "parse",
      "download",
      "captcha_required",
      "captcha",
      "verify_captcha",
      "detect",
      "platforms",
      "visitor",
      "notifications",
      "app_info",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new SnapWC();
    try {
      let response;
      switch (action) {
        case "parse":
          response = await api.parse(params);
          break;
        case "download":
          response = await api.download(params);
          if (response.status && (params.raw === true || params.raw === "true") && response.result?.url) {
            const mediaRes = await axios.get(response.result.url, {
              headers: { "user-agent": api.ua, ...(response.result.headers || {}) },
              responseType: "stream",
              timeout: 120_000,
            });
            res.setHeader("Content-Type", mediaRes.headers["content-type"] || "application/octet-stream");
            if (mediaRes.headers["content-length"]) {
              res.setHeader("Content-Length", mediaRes.headers["content-length"]);
            }
            return mediaRes.data.pipe(res);
          }
          break;
        case "captcha_required":
          response = await api.captchaRequired(params);
          break;
        case "captcha":
          response = await api.captcha();
          if (response.status && (params.raw === true || params.raw === "true") && response.result?.image) {
            const b64 = String(response.result.image).replace(/^data:image\/\w+;base64,/, "");
            res.setHeader("Content-Type", "image/png");
            return res.status(200).send(Buffer.from(b64, "base64"));
          }
          break;
        case "verify_captcha":
          response = await api.verifyCaptcha(params);
          break;
        case "detect":
          response = api.detectPlatform(params);
          break;
        case "platforms":
          response = api.platforms();
          break;
        case "visitor":
          response = await api.visitor();
          break;
        case "notifications":
          response = await api.notifications(params);
          break;
        case "app_info":
          response = api.appInfo();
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