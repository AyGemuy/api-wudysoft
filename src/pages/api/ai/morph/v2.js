import axios from "axios";
import crypto from "node:crypto";

const BASE = "https://ai.hardstonepte.ltd";
const CONFIG_BASE = "https://hardstonepte.ltd";
const BUCKET = "stn2_hs_us";
const PUBLIC_KEY =
  "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAo+yvc35R8VPsfy1ScmQap+vVg/IYTcZCiJP5iiIo0HFLBrfDhwZ30wpvQ8lpezTN3exdZU3edIspp+weCgifbjFEyI7/Ecce7GTYXZyLncBrjzvO6IohPnaz/hx7+Uy6eNw8DNk15sxcJrQeSOULtOWJJ8dJ2IbR1eRIp0PXwJeXqdfoT52WzT/FaNzwh7sWmt4Zl8cw9o9JvdTqdU3WsCsdqsOXWIgyP/UIFWM+uu7P1xJ/DY40nMokHlG+fDdiT0us5Vu4LNUt3Er8OOZynnOESSQUocSvpb9UOcK5SurLCjWsk0RnQY2RBQluBnC9isJK5RC9FyK/5ezjmaQ1hQIDAQAB";

const RETAKE_STYLES = ["Calm", "Smile", "Surprise", "Sad", "Funny"];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class AiMorph {
  constructor() {
    this.base = BASE;
    this.configBase = CONFIG_BASE;
    this.bucket = BUCKET;
    this.publicKeyPem = `-----BEGIN PUBLIC KEY-----\n${PUBLIC_KEY}\n-----END PUBLIC KEY-----`;
    this.headers = {
      "User-Agent": "okhttp/4.12.0",
      "Content-Type": "application/json; charset=utf-8",
      platform: "android",
      version: "137001",
      pkg: "photoeditor.aiart.animefilter.snapai",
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

  _parseBool(val, def = true) {
    if (val === undefined || val === null || val === "") return def;
    if (typeof val === "boolean") return val;
    const s = String(val).trim().toLowerCase();
    return s !== "false" && s !== "0" && s !== "no";
  }

  _getToken(uid) {
    const mid = crypto.createHash("md5").update(`${uid}META-INF/CERT.RSA`).digest("hex");
    const cipher = crypto.createCipheriv(
      "aes-128-cbc",
      Buffer.from("kpqLnvKWkZnwy1#3"),
      Buffer.from("LnvKW-Zn2f#3kpq@")
    );
    return Buffer.concat([cipher.update(mid), cipher.final()]).toString("hex");
  }

  async _post(pathname, body) {
    const uid = crypto.randomUUID();
    const key = crypto.randomUUID().replace(/-/g, "");
    const aesKey = Buffer.from(key.slice(0, 16));
    const aesIv = Buffer.from(key.slice(16, 32));

    const cipher = crypto.createCipheriv("aes-128-cbc", aesKey, aesIv);
    const data = Buffer.concat([cipher.update(JSON.stringify(body)), cipher.final()]).toString("base64");
    const ki = crypto
      .publicEncrypt(
        {
          key: this.publicKeyPem,
          padding: crypto.constants.RSA_PKCS1_PADDING,
        },
        Buffer.from(key)
      )
      .toString("base64");

    const res = await this.client.post(pathname, JSON.stringify({ rv: 1, ki, data }), {
      headers: {
        ...this.headers,
        uid,
        token: this._getToken(uid),
        "--v2-time": String(Date.now()),
      },
    });

    const out = res.data;
    if (typeof out?.data === "string" && out.data) {
      const decipher = crypto.createDecipheriv("aes-128-cbc", aesKey, aesIv);
      out.data = JSON.parse(
        Buffer.concat([decipher.update(Buffer.from(out.data, "base64")), decipher.final()]).toString("utf8")
      );
    }
    return out;
  }

  _detectImageInfo(buf) {
    if (buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
      return { mime: "image/png", ext: "png" };
    }
    if (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    ) {
      return { mime: "image/webp", ext: "webp" };
    }
    return { mime: "image/jpeg", ext: "jpg" };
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

  async _uploadImage(input, prefix = "snap_img2img/upload/") {
    const buf = await this._resolveImage(input);
    if (!buf || buf.length === 0) throw new Error("Data gambar kosong.");

    const { mime, ext } = this._detectImageInfo(buf);
    const date = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
    const name = `${prefix}${date}/${crypto.randomUUID()}_0.${ext}`;

    const res = await axios.post(
      `https://firebasestorage.googleapis.com/v0/b/${this.bucket}/o?name=${encodeURIComponent(name)}`,
      buf,
      {
        headers: { "Content-Type": mime },
        timeout: 120_000,
        maxBodyLength: Infinity,
        validateStatus: () => true,
      }
    );
    if (res.status >= 400 || !res.data?.name) {
      throw new Error(`Upload Firebase gagal HTTP ${res.status}`);
    }
    return res.data.name;
  }

  async _waitResult(res, feature) {
    if (res?.response !== "ok") {
      throw new Error(`${feature} gagal: ${JSON.stringify(res)}`);
    }
    const paths = [].concat(res.data?.image_url || []);
    if (!paths.length) {
      throw new Error(`${feature} tidak mengembalikan image_url.`);
    }
    const urls = paths.map((p) => (p.startsWith("http") ? p : `https://storage.googleapis.com/${this.bucket}/${p}`));

    for (let i = 0; i < 40; i++) {
      const check = await axios.head(urls[0], { validateStatus: () => true, timeout: 30_000 });
      if (check.status === 200) {
        return {
          task_id: res.data.task_id,
          result: urls[0],
          results: urls,
        };
      }
      await sleep(3000);
    }
    throw new Error(`Timeout menunggu hasil ${feature}: ${urls[0]}`);
  }

  async styles({ q = "" } = {}) {
    console.log("[AiMorph] Menjalankan 'styles'...");
    try {
      const { data } = await axios.get(`${this.configBase}/snapAi/avatar/home_config.json`, { timeout: 60_000 });
      const styleSet = new Set();
      for (const category of data.category || []) {
        for (const item of category.items || []) {
          if ([0, 1, 3].includes(item.style_type) && item.style_id) styleSet.add(item.style_id);
        }
      }
      const kw = String(q || "").trim().toLowerCase();
      const sorted = [...styleSet]
        .sort()
        .filter((s) => !kw || s.toLowerCase().includes(kw));
      return { status: true, result: { total: sorted.length, styles: sorted } };
    } catch (e) {
      console.error("[AiMorph][ERR] styles:", e.message);
      return { status: false, result: e.message };
    }
  }

  async videoStyles({ q = "" } = {}) {
    console.log("[AiMorph] Menjalankan 'video_styles'...");
    try {
      const { data } = await axios.get(`${this.configBase}/snapAi/video/video_config.json`, { timeout: 60_000 });
      const styleSet = new Set();
      for (const category of data.category || []) {
        for (const item of category.items || []) {
          if (item.styleName) styleSet.add(item.styleName);
        }
      }
      const kw = String(q || "").trim().toLowerCase();
      const sorted = [...styleSet]
        .sort()
        .filter((s) => !kw || s.toLowerCase().includes(kw));
      return { status: true, result: { total: sorted.length, styles: sorted } };
    } catch (e) {
      console.error("[AiMorph][ERR] video_styles:", e.message);
      return { status: false, result: e.message };
    }
  }

  async chatPresets() {
    console.log("[AiMorph] Menjalankan 'chat_presets'...");
    try {
      const { data } = await axios.get(`${this.configBase}/snapAi/chatedit/chat_edit_config.json`, { timeout: 60_000 });
      const presets = (data.category || []).map((item) => ({
        style_id: item.style_id,
        style_name: item.style_name,
        prompt: item.prompt,
      }));
      return { status: true, result: this._snake({ total: presets.length, presets }) };
    } catch (e) {
      console.error("[AiMorph][ERR] chat_presets:", e.message);
      return { status: false, result: e.message };
    }
  }

  async aimorph({ image = "", url = "", img = "", style = "3d", strength = 50, gender = "female", ratio = 99 } = {}) {
    console.log("[AiMorph] Menjalankan 'aimorph'...");
    try {
      const imageName = await this._uploadImage(image || url || img);
      const ratioVal = Number(ratio) === 99 ? "" : ratio;
      const res = await this._post("/snap/img2img/v2/", {
        image_name: imageName,
        nb: this.bucket,
        style_id: style,
        strength: String(strength),
        bs: "4",
        ratio: ratioVal,
        is_first: "1",
        gender,
      });
      const out = await this._waitResult(res, "Generate");
      return {
        status: true,
        result: this._snake({ style, strength: Number(strength), gender, ...out }),
      };
    } catch (e) {
      console.error("[AiMorph][ERR] aimorph:", e.message);
      return { status: false, result: e.message };
    }
  }

  async enhance({ image = "", url = "", img = "" } = {}) {
    console.log("[AiMorph] Menjalankan 'enhance'...");
    try {
      const imageName = await this._uploadImage(image || url || img, "snap_single_enhance/upload/");
      const res = await this._post("/snap/single/enhance/v2/", { image_name: imageName, nb: this.bucket });
      const out = await this._waitResult(res, "Enhance");
      return { status: true, result: this._snake(out) };
    } catch (e) {
      console.error("[AiMorph][ERR] enhance:", e.message);
      return { status: false, result: e.message };
    }
  }

  async chatEdit({ image = "", url = "", img = "", prompt = "", q = "", style_name = "", styleName = "", model = "2" } = {}) {
    console.log("[AiMorph] Menjalankan 'chat_edit'...");
    try {
      const textPrompt = String(prompt || q || "").trim();
      if (!textPrompt) throw new Error("Parameter 'prompt' wajib diisi.");

      const imageName = await this._uploadImage(image || url || img);
      const sName = styleName || style_name || "";
      const body = { image_name: imageName, nb: this.bucket, model: String(model || "2"), prompt: textPrompt };
      if (sName) body.style_name = sName;

      const res = await this._post("/snap/chat/edit/v2/", body);
      const out = await this._waitResult(res, "Chat edit");
      return {
        status: true,
        result: this._snake({ prompt: textPrompt, style_name: sName || null, ...out }),
      };
    } catch (e) {
      console.error("[AiMorph][ERR] chat_edit:", e.message);
      return { status: false, result: e.message };
    }
  }

  async removeObject({ image = "", url = "", img = "" } = {}) {
    console.log("[AiMorph] Menjalankan 'remove_object'...");
    try {
      const imageName = await this._uploadImage(image || url || img);
      const res = await this._post("/snap/eraser/predict/v2/", {
        image_name: imageName,
        nb: this.bucket,
        project: "snap",
      });
      const out = await this._waitResult(res, "Removal");
      return { status: true, result: this._snake(out) };
    } catch (e) {
      console.error("[AiMorph][ERR] remove_object:", e.message);
      return { status: false, result: e.message };
    }
  }

  async inpaint({ image = "", url = "", img = "", mask = "", mask_url = "" } = {}) {
    console.log("[AiMorph] Menjalankan 'inpaint'...");
    try {
      const maskInput = mask || mask_url;
      if (!maskInput) throw new Error("Parameter 'mask' (atau 'mask_url') wajib diisi.");

      const [imageName, maskName] = await Promise.all([
        this._uploadImage(image || url || img, "snap_inpaint/upload/"),
        this._uploadImage(maskInput, "snap_inpaint/upload/"),
      ]);

      const res = await this._post("/snap/inpaint/v2/", {
        image_name: imageName,
        nb: this.bucket,
        mask_name: maskName,
      });
      const out = await this._waitResult(res, "Inpaint");
      return { status: true, result: this._snake(out) };
    } catch (e) {
      console.error("[AiMorph][ERR] inpaint:", e.message);
      return { status: false, result: e.message };
    }
  }

  async retake({ image = "", url = "", img = "", expression = "Calm", style = "", count = 1 } = {}) {
    console.log("[AiMorph] Menjalankan 'retake'...");
    try {
      const exp = String(style || expression || "Calm").trim();
      if (!RETAKE_STYLES.includes(exp)) {
        throw new Error(`Ekspresi tidak dikenal: ${exp}. Pilihan: ${RETAKE_STYLES.join(", ")}`);
      }
      const imageName = await this._uploadImage(image || url || img, "snap_retake/upload/");
      const res = await this._post("/snap/klein/retake/v2/", {
        image_name: imageName,
        nb: this.bucket,
        style_name: exp,
        bs: Number(count) || 1,
      });
      const out = await this._waitResult(res, "Retake");
      return { status: true, result: this._snake({ expression: exp, ...out }) };
    } catch (e) {
      console.error("[AiMorph][ERR] retake:", e.message);
      return { status: false, result: e.message };
    }
  }

  async queryVideo({ task_id = "", id = "" } = {}) {
    console.log("[AiMorph] Menjalankan 'query_video'...");
    try {
      const tid = String(task_id || id || "").trim();
      if (!tid) throw new Error("Parameter 'task_id' wajib diisi.");
      const res = await this._post("/snap/query/video_generation/v2/", { task_id: tid });
      return { status: true, result: this._snake(res.data || res) };
    } catch (e) {
      console.error("[AiMorph][ERR] query_video:", e.message);
      return { status: false, result: e.message };
    }
  }

  async _waitVideo(taskId) {
    for (let i = 0; i < 60; i++) {
      await sleep(15_000);
      const res = await this._post("/snap/query/video_generation/v2/", { task_id: taskId });
      const state = res.data || {};
      if (state.status === "Success" || state.file_id) {
        return state;
      }
      if (state.status === "Fail" || state.status === "GenerateFailed") {
        throw new Error(`Video gagal di server: ${JSON.stringify(state)}`);
      }
    }
    throw new Error(`Timeout menunggu video, cek manual pakai query_video task_id=${taskId}`);
  }

  async generateVideo({ image = "", url = "", img = "", style = "With Snowman", gender = "female", wait = true } = {}) {
    console.log("[AiMorph] Menjalankan 'video'...");
    try {
      const androidId = crypto.randomBytes(8).toString("hex");
      await this._post("/snap/score/query/v3/", { android_id: androidId });
      const imageName = await this._uploadImage(image || url || img, "snap_ai_video/upload/");

      const res = await this._post("/snap/video_generation/v3/", {
        android_id: androidId,
        score_cost: 0,
        image_name: imageName,
        is_free: "1",
        buy_token: "is_free",
        product_id: "is_free",
        style_name: style,
        gender,
        nb: this.bucket,
      });

      if (res?.response !== "ok") throw new Error(`Video gagal: ${JSON.stringify(res)}`);
      const taskId = res.data.task_id;
      if (!this._parseBool(wait, true)) {
        return { status: true, result: this._snake({ style, task_id: taskId, pending: true }) };
      }

      const done = await this._waitVideo(taskId);
      return { status: true, result: this._snake({ style, task_id: taskId, ...done }) };
    } catch (e) {
      console.error("[AiMorph][ERR] video:", e.message);
      return { status: false, result: e.message };
    }
  }

  async generateVideoCustom({ image = "", url = "", img = "", prompt = "", q = "", wait = false } = {}) {
    console.log("[AiMorph] Menjalankan 'video_custom'...");
    try {
      const textPrompt = String(prompt || q || "").trim();
      if (!textPrompt) throw new Error("Parameter 'prompt' wajib diisi.");

      const androidId = crypto.randomBytes(8).toString("hex");
      await this._post("/snap/score/query/v3/", { android_id: androidId });
      const imageName = await this._uploadImage(image || url || img, "snap_ai_video/upload/");

      const res = await this._post("/snap/cus/video_generation/v3/", {
        android_id: androidId,
        score_cost: 0,
        image_name: imageName,
        is_free: "1",
        buy_token: "is_free",
        product_id: "is_free",
        prompt: textPrompt,
        nb: this.bucket,
      });

      if (res?.response !== "ok") throw new Error(`Video custom gagal: ${JSON.stringify(res)}`);
      const taskId = res.data.task_id;
      if (!this._parseBool(wait, false)) {
        return { status: true, result: this._snake({ prompt: textPrompt, task_id: taskId }) };
      }

      const done = await this._waitVideo(taskId);
      return { status: true, result: this._snake({ prompt: textPrompt, task_id: taskId, ...done }) };
    } catch (e) {
      console.error("[AiMorph][ERR] video_custom:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "aimorph",
  aliases: ["/api/ai/ai_morph","/api/ai/aimorph","/api/ai/snapai"],
  description: "AI Morph Photo & Video Editor API (sumber: ai.hardstonepte.ltd)",
  category: "ai",
  example: "/api/ai/morph/v2?action=aimorph&url=https://example.com/foto.jpg&style=3d",
  required: ["action"],
  options: {
    action: [
      "aimorph",
      "enhance",
      "chat_edit",
      "remove_object",
      "inpaint",
      "retake",
      "video",
      "video_custom",
      "query_video",
      "styles",
      "video_styles",
      "chat_presets",
    ],
    retake_expressions: RETAKE_STYLES,
  },
  methods: ["GET", "POST"],
  path: "/api/ai/morph/v2",
  async execute({ action, req, res, ...params }) {
    const valid = [
      "aimorph",
      "enhance",
      "chat_edit",
      "remove_object",
      "inpaint",
      "retake",
      "video",
      "video_custom",
      "query_video",
      "styles",
      "video_styles",
      "chat_presets",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new AiMorph();
    try {
      const fileBuffer = req?.file?.buffer || null;
      const imageInput = fileBuffer || params.image || params.url || params.img;
      let response;

      switch (action) {
        case "aimorph":
          response = await api.aimorph({ ...params, image: imageInput });
          break;
        case "enhance":
          response = await api.enhance({ ...params, image: imageInput });
          break;
        case "chat_edit":
          response = await api.chatEdit({ ...params, image: imageInput });
          break;
        case "remove_object":
          response = await api.removeObject({ ...params, image: imageInput });
          break;
        case "inpaint":
          response = await api.inpaint({ ...params, image: imageInput });
          break;
        case "retake":
          response = await api.retake({ ...params, image: imageInput });
          break;
        case "video":
          response = await api.generateVideo({ ...params, image: imageInput });
          break;
        case "video_custom":
          response = await api.generateVideoCustom({ ...params, image: imageInput });
          break;
        case "query_video":
          response = await api.queryVideo(params);
          break;
        case "styles":
          response = await api.styles(params);
          break;
        case "video_styles":
          response = await api.videoStyles(params);
          break;
        case "chat_presets":
          response = await api.chatPresets();
          break;
        default:
          return res.status(400).json({
            status: false,
            error: `Action tidak valid: ${action}`,
            valid_actions: valid,
          });
      }

      if (response.status && (params.raw === true || params.raw === "true") && response.result?.result) {
        const imgRes = await axios.get(response.result.result, { responseType: "arraybuffer", timeout: 60_000 });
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