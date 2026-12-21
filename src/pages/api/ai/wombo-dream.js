import axios from "axios";

const API = "https://api.dream.ai";
const FIREBASE_KEY = "AIzaSyDxCoSRCFvdsYcJalNfBQQfGl0-YycRkdE";

let cachedToken = null;
let cachedAt = 0;
const TOKEN_TTL_MS = 50 * 60 * 1000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class WomboDream {
  constructor() {
    this.base = API;
    this.firebaseKey = FIREBASE_KEY;
    this.client = axios.create({
      baseURL: this.base,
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

  _detectImageInfo(buffer) {
    if (buffer.length >= 4 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
      return { mime: "image/png", suffix: "png" };
    }
    if (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    ) {
      return { mime: "image/webp", suffix: "webp" };
    }
    return { mime: "image/jpeg", suffix: "jpg" };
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

  async _getToken(force = false) {
    if (!force && cachedToken && Date.now() - cachedAt < TOKEN_TTL_MS) {
      return cachedToken;
    }
    console.log("[WomboDream] Mengambil Firebase anonymous token baru...");
    const res = await axios.post(
      `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${this.firebaseKey}`,
      { returnSecureToken: true },
      { timeout: 20_000, validateStatus: () => true }
    );
    if (res.status >= 400 || !res.data?.idToken) {
      throw new Error(`Gagal signup Firebase anonymous: HTTP ${res.status}`);
    }
    cachedToken = res.data.idToken;
    cachedAt = Date.now();
    return cachedToken;
  }

  async _headers(forceRefresh = false) {
    const token = await this._getToken(forceRefresh);
    return {
      Authorization: `Bearer ${token}`,
      "X-App-Version": "Android-7.0.9",
      "X-OS-Version": "35",
      service: "Dream",
      "X-Service": "Dream",
      "Content-Type": "application/json",
    };
  }

  async _req({ method = "GET", url, data = null } = {}) {
    let hdrs = await this._headers(false);
    let res = await this.client({ method, url, data, headers: hdrs });

    if (res.status === 401 || res.status === 403 || res.status === 429) {
      console.log(`[WomboDream] Status ${res.status}, refresh token dan coba ulang...`);
      hdrs = await this._headers(true);
      res = await this.client({ method, url, data, headers: hdrs });
    }

    if (res.status >= 400) {
      const msg = res.data?.detail || res.data?.message || res.data?.error || JSON.stringify(res.data);
      throw new Error(`Wombo API [${res.status}]: ${msg}`);
    }
    return res.data;
  }

  async _resolveStyle(style) {
    if (typeof style === "number") return style;
    if (/^\d+$/.test(String(style))) return Number(style);

    const list = await this._req({ method: "GET", url: "/api/styles/" });
    const target = String(style || "").trim().toLowerCase();
    const found =
      list.find((s) => s.name.toLowerCase() === target) ||
      list.find((s) => s.name.toLowerCase().includes(target));
    if (!found) {
      throw new Error(`Style tidak ketemu: ${style}. Cek action=styles.`);
    }
    return found.id;
  }

  async _waitTask(id) {
    for (let i = 0; i < 60; i++) {
      await sleep(3000);
      const task = await this._req({ method: "GET", url: `/api/v2/tasks/${encodeURIComponent(id)}` });
      if (task.state === "completed") return task;
      if (task.state === "failed") {
        throw new Error(`Task gagal: ${task.error || JSON.stringify(task)}`);
      }
    }
    throw new Error(`Timeout menunggu task ${id}`);
  }

  _formatTask(task) {
    const url = task.result?.final || task.photo_url_list?.[0] || null;
    return {
      id: task.id,
      state: task.state,
      prompt: task.input_spec?.prompt,
      style: task.input_spec?.style,
      aspect_ratio: task.input_spec?.aspect_ratio,
      gen_type: task.input_spec?.gen_type,
      url,
      photo_url_list: task.photo_url_list || [],
    };
  }

  async styles({ q = "", free = "" } = {}) {
    console.log("[WomboDream] Menjalankan 'styles'...");
    try {
      const data = await this._req({ method: "GET", url: "/api/styles/" });
      let list = (Array.isArray(data) ? data : []).map((s) => ({
        id: s.id,
        name: s.name,
        premium: s.is_premium,
        model: s.model_type,
        supports_input_images: s.supports_input_images,
        photo_url: s.photo_url,
      }));
      if (free === true || free === "true") {
        list = list.filter((s) => !s.premium);
      }
      const kw = String(q || "").trim().toLowerCase();
      if (kw) {
        list = list.filter((s) => s.name.toLowerCase().includes(kw) || String(s.id) === kw);
      }
      return { status: true, result: this._snake(list) };
    } catch (e) {
      console.error("[WomboDream][ERR] styles:", e.message);
      return { status: false, result: e.message };
    }
  }

  async aspectRatios() {
    console.log("[WomboDream] Menjalankan 'aspect_ratios'...");
    try {
      const data = await this._req({ method: "GET", url: "/api/v2/tasks/aspect_ratios" });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[WomboDream][ERR] aspect_ratios:", e.message);
      return { status: false, result: e.message };
    }
  }

  async promptSuggestion() {
    console.log("[WomboDream] Menjalankan 'suggest'...");
    try {
      const data = await this._req({ method: "GET", url: "/api/prompt/suggestion" });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[WomboDream][ERR] suggest:", e.message);
      return { status: false, result: e.message };
    }
  }

  async upload({ image = "", url = "", img = "" } = {}) {
    console.log("[WomboDream] Menjalankan 'upload'...");
    try {
      const buf = await this._resolveImage(image || url || img);
      if (!buf || buf.length === 0) throw new Error("Data gambar kosong.");
      const { mime, suffix } = this._detectImageInfo(buf);

      const slots = await this._req({
        method: "POST",
        url: "/api/mediastore/",
        data: { num_uploads: 1, media_suffix: suffix },
      });
      const slot = slots?.[0];
      if (!slot?.media_url || !slot?.id) {
        throw new Error("Slot upload mediastore tidak valid.");
      }

      const putRes = await axios.put(slot.media_url, buf, {
        headers: { "Content-Type": mime },
        maxBodyLength: Infinity,
        validateStatus: () => true,
      });
      if (putRes.status >= 400) {
        throw new Error(`Upload mediastore gagal: HTTP ${putRes.status}`);
      }

      return {
        status: true,
        result: this._snake({ id: slot.id, suffix, size: buf.length }),
      };
    } catch (e) {
      console.error("[WomboDream][ERR] upload:", e.message);
      return { status: false, result: e.message };
    }
  }

  async text2img({ prompt = "", q = "", style = "Realistic v4", aspect_ratio = "ratio_1", aspectRatio } = {}) {
    console.log("[WomboDream] Menjalankan 'text2img'...");
    try {
      const textPrompt = String(prompt || q || "").trim();
      if (!textPrompt) throw new Error("Parameter 'prompt' wajib diisi.");

      const styleId = await this._resolveStyle(style);
      const ratio = aspectRatio || aspect_ratio || "ratio_1";
      const task = await this._req({
        method: "POST",
        url: "/api/v2/tasks/",
        data: {
          is_premium: false,
          input_spec: {
            prompt: textPrompt,
            style: styleId,
            aspect_ratio: ratio,
            gen_type: "NORMAL",
          },
        },
      });

      const done = await this._waitTask(task.id);
      return { status: true, result: this._snake(this._formatTask(done)) };
    } catch (e) {
      console.error("[WomboDream][ERR] text2img:", e.message);
      return { status: false, result: e.message };
    }
  }

  async img2img({
    image = "",
    url = "",
    img = "",
    prompt = "",
    q = "",
    style = "Anime v3",
    weight = 0.5,
    aspect_ratio = "ratio_1",
    aspectRatio,
  } = {}) {
    console.log("[WomboDream] Menjalankan 'img2img'...");
    try {
      const textPrompt = String(prompt || q || "").trim();
      if (!textPrompt) throw new Error("Parameter 'prompt' wajib diisi.");

      const imgInput = image || url || img;
      if (!imgInput) throw new Error("Parameter 'image' (atau 'url') wajib diisi.");

      const [styleId, upRes] = await Promise.all([
        this._resolveStyle(style),
        this.upload({ image: imgInput }),
      ]);
      if (!upRes.status) return upRes;

      const ratio = aspectRatio || aspect_ratio || "ratio_1";
      const w = Math.min(Math.max(Number(weight) || 0.5, 0), 1);

      const task = await this._req({
        method: "POST",
        url: "/api/v2/tasks/",
        data: {
          is_premium: false,
          input_spec: {
            prompt: textPrompt,
            style: styleId,
            aspect_ratio: ratio,
            gen_type: "NORMAL",
            input_image: {
              mediastore_id: upRes.result.id,
              weight: w,
            },
          },
        },
      });

      const done = await this._waitTask(task.id);
      return { status: true, result: this._snake(this._formatTask(done)) };
    } catch (e) {
      console.error("[WomboDream][ERR] img2img:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "wombo-dream",
  aliases: ["/api/ai/dream_ai","/api/ai/wombo","/api/ai/wombodream"],
  description: "WOMBO Dream AI Art Generator (sumber: api.dream.ai)",
  category: "ai",
  example: "/api/ai/wombo-dream?action=text2img&prompt=cosmic+dragon+over+neon+city&style=Realistic+v4",
  required: ["action"],
  options: {
    action: ["text2img", "img2img", "styles", "aspect_ratios", "suggest", "upload"],
  },
  methods: ["GET", "POST"],
  path: "/api/ai/wombo-dream",
  async execute({ action, req, res, ...params }) {
    const valid = ["text2img", "img2img", "styles", "aspect_ratios", "suggest", "upload"];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new WomboDream();
    try {
      const fileBuffer = req?.file?.buffer || null;
      const imageInput = fileBuffer || params.image || params.url || params.img;
      let response;

      switch (action) {
        case "text2img":
        case "wombo":
          response = await api.text2img(params);
          break;
        case "img2img":
          response = await api.img2img({ ...params, image: imageInput });
          break;
        case "styles":
          response = await api.styles(params);
          break;
        case "aspect_ratios":
          response = await api.aspectRatios();
          break;
        case "suggest":
          response = await api.promptSuggestion();
          break;
        case "upload":
          response = await api.upload({ image: imageInput });
          break;
        default:
          return res.status(400).json({
            status: false,
            error: `Action tidak valid: ${action}`,
            valid_actions: valid,
          });
      }

      if (response.status && (params.raw === true || params.raw === "true") && response.result?.url) {
        const imgRes = await axios.get(response.result.url, { responseType: "arraybuffer", timeout: 60_000 });
        res.setHeader("Content-Type", imgRes.headers["content-type"] || "image/jpeg");
        return res.status(200).send(Buffer.from(imgRes.data));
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