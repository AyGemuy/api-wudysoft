import axios from "axios";
import crypto from "node:crypto";

const BASE = "https://ai-anime-maker-api-production.app-info-d11.workers.dev";
const APP_KEY = "45406128eaf930be174298e6bbf83de80a9b789199392f6a23b077a20e8d1c04-prod";

const STYLES = {
  anime: "Anime",
  "detective-adventure-days": "Detective Adventure Days",
  chibi: "Chibi",
  ghibli: "Ghibli",
  "urban-crime-legends": "Urban Crime Legends",
  "anime-josei": "Elegant Josei",
  "dreamy-candy-seduction-anime": "Dreamy Candy Seduction Anime",
  "halloween-anime": "Halloween",
  "rose-garden": "Rose Garden",
  manga: "Manga",
  "school-life": "School Life",
  "crayon-painting": "Crayon Painting",
  "maid-coffee": "Maid Cafe",
  "christmas-anime": "Christmas Anime",
  "sweet-temptation": "Sweet Temptation",
  "seaside-summer-dreams": "Seaside Summer Dreams",
  "anime-shounen": "Shounen Action",
  "eternal-spring": "Eternal Spring",
  "angle-core": "Angelcore",
  "ocean-sailor": "Ocean Sailor Anime",
  "anime-magical-girl": "Magical Girl",
  "retro-90s": "90s Retro",
  "anime-mermaid-romance": "Anime Mermaid Romance",
  "cat-cosplay-anime": "Anime Neko Cosplay",
  cyberpunk: "Cyberpunk",
  idol: "Idol",
  kawaii: "Kawaii",
  "epic-indian-fantasy": "Epic Indian Fantasy Anime",
  "character-sheet": "Character",
  "cursed-energy-chronicles": "Cursed Energy Chronicles",
  "easter-spring-anime": "Easter Spring Anime",
  "demon-blade-legends": "Demon Blade Legends",
  "thanksgiving-harvest-anime": "Thanksgiving Harvest Anime",
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class AnimeAi {
  constructor({ lang = "en" } = {}) {
    this.base = BASE;
    this.appKey = APP_KEY;
    this.ua = "okhttp/4.12.0";
    this.baseHeaders = {
      "User-Agent": this.ua,
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-Lang": lang || "en",
      "X-Platform": "android",
    };
    this.client = axios.create({
      baseURL: this.base,
      timeout: 180_000,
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

  _signHeaders(deviceId, body = "") {
    const nonce = crypto.randomBytes(16).toString("hex");
    const ts = String(Date.now());
    const sig = crypto
      .createHmac("sha256", this.appKey)
      .update(`${deviceId}|${nonce}|${ts}|${body || ""}`)
      .digest("hex");

    return {
      ...this.baseHeaders,
      "X-Device-Id": deviceId,
      "X-Hmac-Sig": sig,
      "X-Nonce": nonce,
      "X-Ts": ts,
    };
  }

  async _api(deviceId, method, urlPath, data = null, extraHeaders = {}) {
    const body = data ? JSON.stringify(data) : "";
    const res = await this.client({
      method,
      url: urlPath,
      data: body || undefined,
      headers: { ...this._signHeaders(deviceId, body), ...extraHeaders },
    });
    if (!res.data || res.data.success !== true) {
      throw new Error(`${method} ${urlPath} gagal HTTP ${res.status}: ${JSON.stringify(res.data)}`);
    }
    return res.data.data;
  }

  _detectMime(buf) {
    if (buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
      return "image/png";
    }
    if (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    ) {
      return "image/webp";
    }
    return "image/jpeg";
  }

  _imageAspect(buf) {
    try {
      if (buf[0] === 0x89 && buf[1] === 0x50) {
        return buf.readUInt32BE(16) / buf.readUInt32BE(20);
      }
      let i = 2;
      while (i < buf.length - 9) {
        if (buf[i] !== 0xff) {
          i++;
          continue;
        }
        const marker = buf[i + 1];
        const len = buf.readUInt16BE(i + 2);
        if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
          return buf.readUInt16BE(i + 7) / buf.readUInt16BE(i + 5);
        }
        i += 2 + len;
      }
    } catch {}
    return null;
  }

  async _resolveImage(input) {
    if (!input) throw new Error("Parameter 'image' (atau 'url') wajib diisi.");
    if (Buffer.isBuffer(input)) return input;
    if (typeof input === "string") {
      const trimmed = input.trim();
      if (trimmed.startsWith("data:")) {
        return Buffer.from(trimmed.split(",")[1] || "", "base64");
      }
      if (/^https?:\/\//i.test(trimmed)) {
        const res = await axios.get(trimmed, { responseType: "arraybuffer", timeout: 30_000 });
        return Buffer.from(res.data);
      }
      return Buffer.from(trimmed, "base64");
    }
    throw new Error("Format 'image' tidak didukung.");
  }

  async _uploadPhoto(deviceId, input) {
    const buf = await this._resolveImage(input);
    if (!buf || buf.length === 0) throw new Error("Data gambar kosong.");

    const contentType = this._detectMime(buf);
    const presign = await this._api(deviceId, "POST", "/v1/uploads", { deviceId, contentType });

    const put = await axios.put(presign.uploadUrl, buf, {
      headers: { "Content-Type": contentType, "User-Agent": this.ua },
      timeout: 120_000,
      maxBodyLength: Infinity,
      validateStatus: () => true,
    });
    if (put.status < 200 || put.status >= 300) {
      throw new Error(`Upload foto gagal HTTP ${put.status}`);
    }

    return { photoId: presign.photoId, aspectRatio: this._imageAspect(buf) };
  }

  styles({ q = "" } = {}) {
    console.log("[AnimeAi] Menjalankan 'styles'...");
    const kw = String(q || "").trim().toLowerCase();
    const list = Object.entries(STYLES)
      .filter(([id, name]) => !kw || id.toLowerCase().includes(kw) || name.toLowerCase().includes(kw))
      .map(([id, name]) => ({ id, name }));
    return { status: true, result: { total: list.length, styles: list } };
  }

  async generate({
    image = "",
    url = "",
    img = "",
    style = "anime",
    look_id = null,
    lookId = null,
    gender,
    fidelity = "face",
    fidelity_source = "default",
    model_id = "premium",
    variant_count = 1,
    device_id = "",
  } = {}) {
    console.log("[AnimeAi] Menjalankan 'generate'...");
    try {
      const styleKey = String(style || "anime").trim();
      if (!STYLES[styleKey]) {
        throw new Error(`Style "${styleKey}" tidak ada. Pilihan: ${Object.keys(STYLES).join(", ")}`);
      }

      const imgInput = image || url || img;
      const deviceId = String(device_id || "").trim() || crypto.randomUUID();
      const { photoId, aspectRatio } = await this._uploadPhoto(deviceId, imgInput);
      const targetLookId = lookId || look_id || undefined;

      let data = await this._api(
        deviceId,
        "POST",
        "/v1/generate",
        {
          deviceId,
          photoId,
          styleId: styleKey,
          lookId: targetLookId,
          gender: gender || undefined,
          fidelity: fidelity || "face",
          fidelitySource: fidelity_source || "default",
          templateFidelity: undefined,
          templateAspect: undefined,
          modelId: model_id || "premium",
          variantCount: Number(variant_count) || 1,
          aspectRatio,
        },
        { "X-Gen-Pending": "1" }
      );

      let tries = 0;
      while (data.pending && data.pending.generationId && tries < 60) {
        await sleep(data.pending.pollAfterMs || 3000);
        data = await this._api(deviceId, "GET", `/v1/generations/${data.pending.generationId}`);
        tries++;
      }

      return {
        status: true,
        result: this._snake({
          style: styleKey,
          styleName: STYLES[styleKey],
          lookId: targetLookId || null,
          deviceId,
          photoId,
          variants: data.variants || [],
          originalPhotoUri: data.originalPhotoUri || null,
        }),
      };
    } catch (e) {
      console.error("[AnimeAi][ERR] generate:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "animeai",
  aliases: ["/api/ai/adtirex","/api/ai/aianimemaker","/api/ai/anime_maker","/api/ai/animeai"],
  description: "Anime AI Art Generator (sumber: ai-anime-maker-api-production.app-info-d11.workers.dev)",
  category: "ai",
  example: "/api/ai/ai-anime-maker?action=generate&url=https://example.com/foto.jpg&style=ghibli",
  required: ["action"],
  options: {
    action: ["generate", "styles"],
    style: Object.keys(STYLES),
  },
  methods: ["GET", "POST"],
  path: "/api/ai/ai-anime-maker",
  async execute({ action, req, res, ...params }) {
    const valid = ["generate", "styles"];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new AnimeAi({ lang: params.lang || "en" });
    try {
      const fileBuffer = req?.file?.buffer || null;
      const imageInput = fileBuffer || params.image || params.url || params.img;
      let response;

      switch (action) {
        case "generate":
        case "anime":
          response = await api.generate({ ...params, image: imageInput });
          break;
        case "styles":
          response = api.styles(params);
          break;
        default:
          return res.status(400).json({
            status: false,
            error: `Action tidak valid: ${action}`,
            valid_actions: valid,
          });
      }

      if (response.status && (params.raw === true || params.raw === "true")) {
        const first = response.result?.variants?.[0];
        const outUrl = typeof first === "string" ? first : first?.imageUri || first?.url || first?.uri;
        if (outUrl) {
          const imgRes = await axios.get(outUrl, { responseType: "arraybuffer", timeout: 60_000 });
          res.setHeader("Content-Type", imgRes.headers["content-type"] || "image/jpeg");
          return res.status(200).send(Buffer.from(imgRes.data));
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