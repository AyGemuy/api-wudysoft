import axios from "axios";
import crypto from "crypto";

const BASE = "https://replicate-proxy.itechcoderdev.workers.dev";
const DEFAULT_APP_KEY = "J68dkDXwAxtjRVeQ8BXOn1iB99aWNqW0gxJUAGCps8c=";

const MODELS = {
  esrgan: "nightmareai/real-esrgan:b3ef194191d13140337468c916c2c5b96dd0cb06dffc032a022a31807f6a5ea8",
  background: "851-labs/background-remover:a029dff38972b5fda4ec5d75d7d1cd25aeff621d2cf4946a41055d7db66b80bc",
  lama: "allenhooo/lama:cdac78a1bec5b23c07fd29692fb70baa513ea403a39e643c48ec5edadb15fe72",
  inpaint: "andreasjansson/stable-diffusion-inpainting:e490d072a34a94a11e9711ed5a6ba621c3fab884eda1665d9d3a282d65a21180",
  outpaint: "fermatresearch/sdxl-outpainting-lora:a542ccf352995f3c41f0bcfaef641daa3058bf2b00e08e04feb0295334ab9804",
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class Enhanzo {
  constructor({ appKey = DEFAULT_APP_KEY, deviceId = "" } = {}) {
    this.base = BASE;
    this.appKey = appKey;
    this.deviceId = deviceId || crypto.randomUUID();
    this.client = axios.create({
      baseURL: this.base,
      headers: {
        Accept: "application/json",
        "x-app-key": this.appKey,
        "x-device-id": this.deviceId,
      },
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

  _detectImageInfo(buffer) {
    if (buffer.length >= 4 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
      return { mime: "image/png", ext: "png" };
    }
    if (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    ) {
      return { mime: "image/webp", ext: "webp" };
    }
    if (buffer.length >= 3 && buffer.subarray(0, 3).toString("ascii") === "GIF") {
      return { mime: "image/gif", ext: "gif" };
    }
    if (buffer.length >= 2 && buffer.subarray(0, 2).toString("ascii") === "BM") {
      return { mime: "image/bmp", ext: "bmp" };
    }
    return { mime: "image/jpeg", ext: "jpg" };
  }

  async _resolveImage(image) {
    if (!image) {
      throw new Error("Parameter 'image' (atau 'url') wajib diisi.");
    }
    if (Buffer.isBuffer(image)) {
      return image;
    }
    if (typeof image === "string") {
      const trimmed = image.trim();
      if (trimmed.startsWith("data:")) {
        const b64 = trimmed.split(",")[1] || "";
        return Buffer.from(b64, "base64");
      }
      if (/^https?:\/\//i.test(trimmed)) {
        const res = await axios.get(trimmed, {
          responseType: "arraybuffer",
          timeout: 30_000,
        });
        return Buffer.from(res.data);
      }
      return Buffer.from(trimmed, "base64");
    }
    throw new Error("Format 'image' tidak didukung.");
  }

  async _req({ method = "GET", url, data = null, headers = {}, expected = [200, 201], timeout = 60_000 }) {
    try {
      const res = await this.client({
        method,
        url,
        data,
        headers,
        timeout,
        validateStatus: () => true,
      });

      if (!expected.includes(res.status)) {
        const msg =
          res.data?.detail ||
          res.data?.message ||
          res.data?.error ||
          (typeof res.data === "string" && res.data) ||
          "Kesalahan respon API.";
        throw new Error(`API Error [${res.status}]: ${msg}`);
      }

      return {
        status: true,
        result: res.data,
      };
    } catch (e) {
      console.error(`[Enhanzo][ERR] Request '${url}' gagal:`, e.message);
      return {
        status: false,
        result: e.message,
      };
    }
  }

  async upload({ image = "", url = "", img = "" } = {}) {
    console.log("[Enhanzo] Menjalankan 'upload'...");
    try {
      const buf = await this._resolveImage(image || url || img);
      if (!buf || buf.length === 0) {
        throw new Error("Data gambar kosong.");
      }
      const { mime, ext } = this._detectImageInfo(buf);
      const form = new FormData();
      form.set("content", new Blob([buf], { type: mime }), `image.${ext}`);

      const res = await this._req({
        method: "POST",
        url: "/v1/files",
        data: form,
      });
      if (!res.status) return res;

      return {
        status: true,
        result: this._snake(res.result),
      };
    } catch (e) {
      console.error("[Enhanzo][ERR] upload:", e.message);
      return {
        status: false,
        result: e.message,
      };
    }
  }

  async predict({ version = "", input = {}, wait = true, timeout = 180_000, interval = 3_000 } = {}) {
    console.log("[Enhanzo] Menjalankan 'predict'...");
    try {
      if (!version) {
        throw new Error("Parameter 'version' wajib diisi.");
      }

      let parsedInput = input;
      if (typeof input === "string") {
        try {
          parsedInput = JSON.parse(input);
        } catch {
          throw new Error("Parameter 'input' harus berupa JSON yang valid.");
        }
      }

      const res = await this._req({
        method: "POST",
        url: "/v1/predictions",
        data: {
          version,
          input: parsedInput ?? {},
        },
        headers: {
          "Content-Type": "application/json",
        },
      });
      if (!res.status) return res;

      const shouldWait = this._parseBool(wait, true);
      if (!shouldWait) {
        return {
          status: true,
          result: this._snake(res.result),
        };
      }

      return await this.wait({
        id: res.result.id,
        timeout: Number(timeout) || 180_000,
        interval: Number(interval) || 3_000,
      });
    } catch (e) {
      console.error("[Enhanzo][ERR] predict:", e.message);
      return {
        status: false,
        result: e.message,
      };
    }
  }

  async status({ id = "" } = {}) {
    console.log("[Enhanzo] Menjalankan 'status'...");
    try {
      const predId = String(id || "").trim();
      if (!predId) {
        throw new Error("Parameter 'id' wajib diisi.");
      }

      const res = await this._req({
        method: "GET",
        url: `/v1/predictions/${encodeURIComponent(predId)}`,
      });
      if (!res.status) return res;

      return {
        status: true,
        result: this._snake(res.result),
      };
    } catch (e) {
      console.error("[Enhanzo][ERR] status:", e.message);
      return {
        status: false,
        result: e.message,
      };
    }
  }

  async cancel({ id = "" } = {}) {
    console.log("[Enhanzo] Menjalankan 'cancel'...");
    try {
      const predId = String(id || "").trim();
      if (!predId) {
        throw new Error("Parameter 'id' wajib diisi.");
      }

      const res = await this._req({
        method: "POST",
        url: `/v1/predictions/${encodeURIComponent(predId)}/cancel`,
        data: {},
        headers: {
          "Content-Type": "application/json",
        },
      });
      if (!res.status) return res;

      return {
        status: true,
        result: this._snake(res.result),
      };
    } catch (e) {
      console.error("[Enhanzo][ERR] cancel:", e.message);
      return {
        status: false,
        result: e.message,
      };
    }
  }

  async wait({ id = "", timeout = 180_000, interval = 3_000 } = {}) {
    const started = Date.now();
    while (true) {
      const currentRes = await this.status({ id });
      if (!currentRes.status) return currentRes;

      const current = currentRes.result;
      if (current.status === "succeeded") {
        return {
          status: true,
          result: current,
        };
      }
      if (current.status === "failed" || current.status === "canceled") {
        throw new Error(current.error || `Prediction ${id} berakhir dengan status '${current.status}'.`);
      }
      if (Date.now() - started > timeout) {
        throw new Error(`Prediction ${id} timeout setelah ${timeout}ms.`);
      }
      await sleep(interval);
    }
  }

  async enhance({ image = "", url = "", img = "", scale = 2, face_enhance = true, faceEnhance } = {}) {
    console.log("[Enhanzo] Menjalankan 'enhance'...");
    try {
      const value = Number(scale);
      if (!Number.isInteger(value) || value < 1 || value > 4) {
        throw new Error("Parameter 'scale' harus berupa bilangan bulat antara 1 dan 4.");
      }

      const upRes = await this.upload({ image, url, img });
      if (!upRes.status) return upRes;

      const imageUrl = upRes.result?.urls?.get;
      if (!imageUrl) {
        throw new Error("URL hasil upload tidak ditemukan.");
      }

      const useFaceEnhance = this._parseBool(faceEnhance !== undefined ? faceEnhance : face_enhance, true);

      return await this.predict({
        version: MODELS.esrgan,
        input: {
          image: imageUrl,
          scale: value,
          face_enhance: useFaceEnhance,
        },
        wait: true,
      });
    } catch (e) {
      console.error("[Enhanzo][ERR] enhance:", e.message);
      return {
        status: false,
        result: e.message,
      };
    }
  }

  async upscale({ image = "", url = "", img = "", scale = 4, face_enhance = true, faceEnhance } = {}) {
    console.log("[Enhanzo] Menjalankan 'upscale'...");
    return await this.enhance({
      image,
      url,
      img,
      scale,
      face_enhance,
      faceEnhance,
    });
  }

  async removeBackground({ image = "", url = "", img = "" } = {}) {
    console.log("[Enhanzo] Menjalankan 'removebg'...");
    try {
      const upRes = await this.upload({ image, url, img });
      if (!upRes.status) return upRes;

      const imageUrl = upRes.result?.urls?.get;
      if (!imageUrl) {
        throw new Error("URL hasil upload tidak ditemukan.");
      }

      return await this.predict({
        version: MODELS.background,
        input: {
          image: imageUrl,
        },
        wait: true,
      });
    } catch (e) {
      console.error("[Enhanzo][ERR] removebg:", e.message);
      return {
        status: false,
        result: e.message,
      };
    }
  }
}

export default {
  name: "enhanzo",
  aliases: ["/api/ai/enhancer","/api/ai/upscale","/api/tools/enhanzo"],
  description: "Enhanzo AI Photo Enhancer, Upscaler & Remove Background (sumber: replicate-proxy.itechcoderdev.workers.dev)",
  category: "ai",
  example: "/api/ai/enhanzo?action=enhance&url=https://example.com/foto.jpg&scale=2",
  required: ["action"],
  options: {
    action: ["enhance", "upscale", "removebg", "upload", "predict", "status", "cancel"],
  },
  methods: ["GET", "POST"],
  path: "/api/ai/enhanzo",
  async execute({ action, req, res, ...params }) {
    const valid = ["enhance", "upscale", "removebg", "upload", "predict", "status", "cancel"];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new Enhanzo({
      appKey: params.app_key || DEFAULT_APP_KEY,
      deviceId: params.device_id || "",
    });

    try {
      const fileBuffer = req?.file?.buffer || null;
      const imageInput = fileBuffer || params.image || params.url || params.img;
      let response;

      switch (action) {
        case "enhance":
          response = await api.enhance({ ...params, image: imageInput });
          break;
        case "upscale":
          response = await api.upscale({ ...params, image: imageInput });
          break;
        case "removebg":
        case "remove-bg":
        case "remove_bg":
          response = await api.removeBackground({ ...params, image: imageInput });
          break;
        case "upload":
          response = await api.upload({ image: imageInput });
          break;
        case "predict":
          response = await api.predict(params);
          break;
        case "status":
          response = await api.status(params);
          break;
        case "cancel":
          response = await api.cancel(params);
          break;
        default:
          return res.status(400).json({
            status: false,
            error: `Action tidak valid: ${action}`,
            valid_actions: valid,
          });
      }

      if (response.status && (params.raw === true || params.raw === "true") && response.result?.output) {
        const outputUrl = Array.isArray(response.result.output)
          ? response.result.output[0]
          : response.result.output;
        const imgRes = await axios.get(outputUrl, { responseType: "arraybuffer", timeout: 60_000 });
        res.setHeader("Content-Type", imgRes.headers["content-type"] || "image/png");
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