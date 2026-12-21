import axios from "axios";
import crypto from "node:crypto";
import os from "node:os";

const API = "https://api.ezmaker.ai/api/v1";
const SITE = "https://ezmaker.ai";
const BRAND_ID = 37;
const APP_ID = "pixnova";
const PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCwlO+boC6cwRo3UfXVBadaYwcX
0zKS2fuVNY2qZ0dgwb1NJ+/Q9FeAosL4ONiosD71on3PVYqRUlL5045mvH2K9i8b
AFVMEip7E6RMK6tKAAif7xzZrXnP1GZ5Rijtqdgwh+YmzTo39cuBCsZqK9oEoeQ3
r/myG9S+9cR5huTuFQIDAQAB
-----END PUBLIC KEY-----`;

const WATERMARK_TYPES = ["auto", "mark", "text", "logo", "emoji", "objects"];

const TOOLS = [
  { slug: "ai-baby-podcast", fnName: "demo-baby-podcast", recordType: [75], callType: 1, checkStatusPath: null, name: "AI Baby Podcast", provenLive: false, url: "https://ezmaker.ai/ai-baby-podcast/" },
  { slug: "ai-background-remover", fnName: "remove-bg", recordType: [28], callType: 3, checkStatusPath: "/aikit/check-status", name: "AI Background Remover", provenLive: true, url: "https://ezmaker.ai/ai-background-remover/" },
  { slug: "ai-cartoon-lip-sync-generator", fnName: "demo-cartoon-lip-sync", recordType: [78], callType: 1, checkStatusPath: null, name: "AI Cartoon Lip Sync Generator", provenLive: false, url: "https://ezmaker.ai/ai-cartoon-lip-sync-generator/" },
  { slug: "ai-clothes-changer", fnName: "demo-ai-virtual-try-on", recordType: [], callType: 3, checkStatusPath: "/aikit/check-status", name: "AI Clothes Changer", provenLive: false, url: "https://ezmaker.ai/ai-clothes-changer/" },
  { slug: "ai-color-correction", fnName: "demo-color-correction", recordType: [68], callType: 1, checkStatusPath: null, name: "AI Color Correction", provenLive: false, url: "https://ezmaker.ai/ai-color-correction/" },
  { slug: "ai-dialogue-video", fnName: "demo-dialogue-video", recordType: [88], callType: 1, checkStatusPath: null, name: "AI Dialogue Video", provenLive: false, url: "https://ezmaker.ai/ai-dialogue-video/" },
  { slug: "ai-drawing-lip-sync-generator", fnName: "demo-drawing-lip-sync", recordType: [77], callType: 1, checkStatusPath: null, name: "AI Drawing Lip Sync Generator", provenLive: false, url: "https://ezmaker.ai/ai-drawing-lip-sync-generator/" },
  { slug: "ai-face-swap", fnName: "face-swap", recordType: [1, 2], callType: null, checkStatusPath: "/fs/image-check-status", name: "AI Face Swap", provenLive: false, url: "https://ezmaker.ai/ai-face-swap/" },
  { slug: "ai-gif-face-swap", fnName: "demo-gif-faceswap", recordType: [5, 6], callType: null, checkStatusPath: "/fs/check-status", name: "AI Gif Face Swap", provenLive: false, url: "https://ezmaker.ai/ai-gif-face-swap/" },
  { slug: "ai-gif-generator", fnName: "demo-gif-generator", recordType: [111], callType: null, checkStatusPath: null, name: "AI GIF Generator", provenLive: false, url: "https://ezmaker.ai/ai-gif-generator/" },
  { slug: "ai-hairstyle-changer", fnName: "demo-change-hair-v1", recordType: [], callType: 3, checkStatusPath: "/aikit/check-status", name: "AI Hairstyle Changer", provenLive: false, url: "https://ezmaker.ai/ai-hairstyle-changer/" },
  { slug: "ai-headshot-generator", fnName: "demo-headshot-v1", recordType: [124], callType: null, checkStatusPath: null, name: "AI Headshot Generator", provenLive: false, url: "https://ezmaker.ai/ai-headshot-generator/" },
  { slug: "ai-image-editor", fnName: "demo-image-editor", recordType: [38], callType: 1, checkStatusPath: null, name: "AI Image Editor", provenLive: false, url: "https://ezmaker.ai/ai-image-editor/" },
  { slug: "ai-image-inpainting", fnName: "demo-image-inpaint", recordType: [43], callType: 1, checkStatusPath: null, name: "AI Image Inpainting", provenLive: false, url: "https://ezmaker.ai/ai-image-inpainting/" },
  { slug: "ai-lip-sync-generator", fnName: "demo-ai-lip-sync", recordType: [41], callType: null, checkStatusPath: null, name: "AI Lip Sync Generator", provenLive: false, url: "https://ezmaker.ai/ai-lip-sync-generator/" },
  { slug: "ai-music-generator", fnName: "demo-text2music", recordType: [39], callType: 1, checkStatusPath: null, name: "AI Music Generator", provenLive: false, url: "https://ezmaker.ai/ai-music-generator/" },
  { slug: "ai-object-remover", fnName: "demo-object-remover-v1", recordType: [122], callType: null, checkStatusPath: null, name: "AI Object Remover", provenLive: true, url: "https://ezmaker.ai/ai-object-remover/" },
  { slug: "ai-office-designer", fnName: "demo-office-designer", recordType: [85], callType: 1, checkStatusPath: null, name: "AI Office Designer", provenLive: false, url: "https://ezmaker.ai/ai-office-designer/" },
  { slug: "ai-pet-talking", fnName: "demo-pet-talking", recordType: [64], callType: 1, checkStatusPath: null, name: "AI Pet Talking", provenLive: false, url: "https://ezmaker.ai/ai-pet-talking/" },
  { slug: "ai-photo-enhancer", fnName: "enhance-img", recordType: [12], callType: 1, checkStatusPath: null, name: "AI Photo Enhancer", provenLive: true, url: "https://ezmaker.ai/ai-photo-enhancer/" },
  { slug: "ai-room-cleaner", fnName: "demo-room-cleaner", recordType: [81], callType: 1, checkStatusPath: null, name: "AI Room Cleaner", provenLive: false, url: "https://ezmaker.ai/ai-room-cleaner/" },
  { slug: "ai-room-planner", fnName: "demo-room-planner", recordType: [82], callType: 1, checkStatusPath: null, name: "AI Room Planner", provenLive: false, url: "https://ezmaker.ai/ai-room-planner/" },
  { slug: "ai-singing-photo", fnName: "demo-sing-photo", recordType: [80], callType: 1, checkStatusPath: null, name: "AI Singing Photo", provenLive: false, url: "https://ezmaker.ai/ai-singing-photo/" },
  { slug: "ai-talking-photo", fnName: "demo-talking-photo", recordType: [33], callType: 1, checkStatusPath: null, name: "AI Talking Photo", provenLive: false, url: "https://ezmaker.ai/ai-talking-photo/" },
  { slug: "ai-video-editor", fnName: "demo-video-editor", recordType: [98], callType: null, checkStatusPath: null, name: "AI Video Editor", provenLive: false, url: "https://ezmaker.ai/ai-video-editor/" },
  { slug: "ai-video-enhancer", fnName: "demo-enhance-video", recordType: [29], callType: 1, checkStatusPath: null, name: "AI Video Enhancer", provenLive: false, url: "https://ezmaker.ai/ai-video-enhancer/" },
  { slug: "ai-virtual-staging", fnName: "demo-virtual-staging", recordType: [55], callType: 1, checkStatusPath: null, name: "AI Virtual Staging", provenLive: false, url: "https://ezmaker.ai/ai-virtual-staging/" },
  { slug: "ai-vocal-remover", fnName: "demo-voice-extract", recordType: [47], callType: 1, checkStatusPath: null, name: "AI Vocal Remover", provenLive: false, url: "https://ezmaker.ai/ai-vocal-remover/" },
  { slug: "ai-voice-clone", fnName: "demo-voice-clone", recordType: [35], callType: 1, checkStatusPath: null, name: "AI Voice Clone", provenLive: false, url: "https://ezmaker.ai/ai-voice-clone/" },
  { slug: "ai-wedding-photo-generator", fnName: "demo-wedding-generator", recordType: [123], callType: null, checkStatusPath: null, name: "AI Wedding Photo Generator", provenLive: false, url: "https://ezmaker.ai/ai-wedding-photo-generator/" },
  { slug: "animal-face-swap", fnName: "demo-animal-fs", recordType: [67], callType: 3, checkStatusPath: "/aikit/check-status", name: "Animal Face Swap", provenLive: false, url: "https://ezmaker.ai/animal-face-swap/" },
  { slug: "batch-face-swap", fnName: "demo-batch-faceswap", recordType: [9], callType: null, checkStatusPath: "/fs/check-batch-status", name: "Batch Face Swap", provenLive: false, url: "https://ezmaker.ai/batch-face-swap/" },
  { slug: "christmas-card", fnName: "demo-christmas-card", recordType: [128], callType: null, checkStatusPath: null, name: "Christmas Card Maker", provenLive: false, url: "https://ezmaker.ai/christmas-card-maker/" },
  { slug: "clothes-changer", fnName: "demo-ai-virtual-try-on", recordType: [120], callType: null, checkStatusPath: null, name: "AI Clothes Changer", provenLive: false, url: "https://ezmaker.ai/ai-clothes-changer/" },
  { slug: "enhance-img", fnName: "enhance-img", recordType: [12], callType: null, checkStatusPath: null, name: "Photo Enhancer", provenLive: true, url: "https://ezmaker.ai/ai-photo-enhancer/" },
  { slug: "face-emoji-remover", fnName: "demo-emoji-remover", recordType: [58], callType: 1, checkStatusPath: null, name: "Face Emoji Remover", provenLive: false, url: "https://ezmaker.ai/face-emoji-remover/" },
  { slug: "feet-generator", fnName: "demo-ai-feet-generator", recordType: [117], callType: null, checkStatusPath: null, name: "AI Feet Generator", provenLive: false, url: "https://ezmaker.ai/ai-feet-generator/" },
  { slug: "floor-plan-generator", fnName: "demo-floor-plan-generator", recordType: [84], callType: 1, checkStatusPath: null, name: "Floor Plan Generator", provenLive: false, url: "https://ezmaker.ai/floor-plan-generator/" },
  { slug: "frame-to-video", fnName: "demo-headtail2video", recordType: [25], callType: null, checkStatusPath: null, name: "Frame To Video", provenLive: false, url: "https://ezmaker.ai/frame-to-video/" },
  { slug: "garden-designer", fnName: "demo-garden-designer", recordType: [87], callType: 1, checkStatusPath: null, name: "Garden Designer", provenLive: false, url: "https://ezmaker.ai/garden-designer/" },
  { slug: "gif-face-swap", fnName: "demo-gif-faceswap", recordType: [5, 6], callType: null, checkStatusPath: "/fs/check-status", name: "Gif Face Swap", provenLive: false, url: "https://ezmaker.ai/gif-face-swap/" },
  { slug: "hairstyle-changer", fnName: "demo-change-hair-v1", recordType: [119], callType: null, checkStatusPath: null, name: "AI Hairstyle Changer", provenLive: false, url: "https://ezmaker.ai/ai-hairstyle-changer/" },
  { slug: "image-edit", fnName: "demo-qwen-image-editor", recordType: [118], callType: null, checkStatusPath: null, name: "AI Photo Editor", provenLive: false, url: "https://ezmaker.ai/image-edit/" },
  { slug: "image-extender", fnName: "demo-image-extender", recordType: [30], callType: null, checkStatusPath: null, name: "Image Extender", provenLive: false, url: "https://ezmaker.ai/ai-image-extender/" },
  { slug: "image-to-image", fnName: "demo-image-to-image", recordType: [127], callType: null, checkStatusPath: null, name: "Image to Image", provenLive: false, url: "https://ezmaker.ai/image-to-image/" },
  { slug: "image-to-video", fnName: "demo-img2video", recordType: [23], callType: null, checkStatusPath: null, name: "Image to Video", provenLive: false, url: "https://ezmaker.ai/image-to-video/" },
  { slug: "image-upscaler", fnName: "demo-image-upscaler", recordType: [114], callType: null, checkStatusPath: null, name: "Image Upscaler", provenLive: true, url: "https://ezmaker.ai/ai-image-upscaler/" },
  { slug: "magic-eraser", fnName: "demo-magic-eraser", recordType: [76], callType: 1, checkStatusPath: null, name: "Magic Eraser", provenLive: true, url: "https://ezmaker.ai/magic-eraser-ai/" },
  { slug: "magic-eraser-ai", fnName: "demo-magic-eraser", recordType: [76], callType: null, checkStatusPath: null, name: "Magic Eraser", provenLive: true, url: "https://ezmaker.ai/magic-eraser-ai/" },
  { slug: "multiple-face-swap", fnName: "multiple-face-swap", recordType: [1, 2], callType: null, checkStatusPath: "/fs/image-check-status", name: "Multiple Face Swap", provenLive: false, url: "https://ezmaker.ai/multiple-face-swap/" },
  { slug: "multiple-face-swap-gif", fnName: "multiple-face-swap-gif", recordType: [5, 6], callType: null, checkStatusPath: "/fs/check-status", name: "Multiple Face Swap Gif", provenLive: false, url: "https://ezmaker.ai/multiple-face-swap-gif/" },
  { slug: "multiple-face-swap-video", fnName: "multiple-face-swap-video", recordType: [3, 4], callType: null, checkStatusPath: "/fs/check-status", name: "Multiple Face Swap Video", provenLive: false, url: "https://ezmaker.ai/multiple-face-swap-video/" },
  { slug: "nano-banana-ai", fnName: "demo-nano-banana-prompt", recordType: [69], callType: 1, checkStatusPath: null, name: "Nano Banana Ai", provenLive: false, url: "https://ezmaker.ai/nano-banana-ai/" },
  { slug: "photo-colorizer", fnName: "demo-photo-colorizer", recordType: [126], callType: null, checkStatusPath: null, name: "Photo Colorizer", provenLive: false, url: "https://ezmaker.ai/photo-colorizer/" },
  { slug: "photo-effects", fnName: "demo-image-filter", recordType: [44], callType: null, checkStatusPath: null, name: "Photo Effects", provenLive: false, url: "https://ezmaker.ai/photo-effects/" },
  { slug: "photo-restoration", fnName: "demo-photo-restoration", recordType: [121], callType: null, checkStatusPath: null, name: "AI Photo Restoration", provenLive: false, url: "https://ezmaker.ai/photo-restoration/" },
  { slug: "photo-to-anime", fnName: "demo-photo-to-anime", recordType: [125], callType: null, checkStatusPath: null, name: "Photo to Anime", provenLive: false, url: "https://ezmaker.ai/photo-to-anime/" },
  { slug: "photo-to-sketch", fnName: "demo-photo-to-sketch", recordType: [129], callType: null, checkStatusPath: null, name: "Photo to Sketch", provenLive: false, url: "https://ezmaker.ai/photo-to-sketch/" },
  { slug: "reference-to-video", fnName: "demo-character2video", recordType: [26], callType: null, checkStatusPath: null, name: "Reference To Video", provenLive: false, url: "https://ezmaker.ai/reference-to-video/" },
  { slug: "remove-bg", fnName: "remove-bg", recordType: [28], callType: null, checkStatusPath: null, name: "Background Remover", provenLive: true, url: "https://ezmaker.ai/ai-background-remover/" },
  { slug: "remove-mark", fnName: "remove-mark", recordType: [17], callType: null, checkStatusPath: null, name: "Watermark Remover", provenLive: true, url: "https://ezmaker.ai/ai-watermark-remover/" },
  { slug: "speech-to-speech", fnName: "demo-speech2speech", recordType: [61], callType: 1, checkStatusPath: null, name: "Speech To Speech", provenLive: false, url: "https://ezmaker.ai/speech-to-speech/" },
  { slug: "subtitle-generator", fnName: "demo-auto-subtitle", recordType: [42], callType: 1, checkStatusPath: null, name: "Subtitle Generator", provenLive: false, url: "https://ezmaker.ai/subtitle-generator/" },
  { slug: "text-to-image", fnName: "demo-ez-text2image", recordType: [116], callType: null, checkStatusPath: null, name: "Text to Image", provenLive: false, url: "https://ezmaker.ai/ai-image-generator/" },
  { slug: "text-to-speech", fnName: "demo-text2speech-v1", recordType: [60], callType: 1, checkStatusPath: null, name: "Text To Speech", provenLive: false, url: "https://ezmaker.ai/text-to-speech/" },
  { slug: "text-to-video", fnName: "demo-txt2video", recordType: [22], callType: null, checkStatusPath: null, name: "Text To Video", provenLive: false, url: "https://ezmaker.ai/text-to-video/" },
  { slug: "unblur-image", fnName: "demo-unblur-image", recordType: [115], callType: null, checkStatusPath: null, name: "Unblur Image", provenLive: false, url: "https://ezmaker.ai/unblur-image/" },
  { slug: "video-effect", fnName: "demo-scene2video", recordType: [24], callType: null, checkStatusPath: null, name: "Video Effect", provenLive: false, url: "https://ezmaker.ai/video-effect/" },
  { slug: "video-extender", fnName: "demo-video-extender", recordType: [59], callType: null, checkStatusPath: null, name: "Video Extender", provenLive: false, url: "https://ezmaker.ai/video-extender/" },
  { slug: "video-face-swap", fnName: "demo-video-faceswap", recordType: [3, 4], callType: null, checkStatusPath: "/fs/check-status", name: "Video Face Swap", provenLive: false, url: "https://ezmaker.ai/video-face-swap/" },
  { slug: "video-frame", fnName: "demo-headtail2video", recordType: [25], callType: null, checkStatusPath: null, name: "Frame to Video", provenLive: false, url: "https://ezmaker.ai/video-frame/" },
  { slug: "video-reference", fnName: "demo-character2video", recordType: [26], callType: null, checkStatusPath: null, name: "Reference to Video", provenLive: false, url: "https://ezmaker.ai/video-reference/" },
  { slug: "video-text-image", fnName: "demo-img2video", recordType: [23], callType: null, checkStatusPath: null, name: "AI Video Generator", provenLive: false, url: "https://ezmaker.ai/ai-video-generator/" },
  { slug: "video-watermark-remover", fnName: "demo-remove-video-mark", recordType: [32], callType: 1, checkStatusPath: null, name: "Video Watermark Remover", provenLive: false, url: "https://ezmaker.ai/video-watermark-remover/" },
  { slug: "vidu-q3", fnName: "demo-img2video", recordType: [23], callType: null, checkStatusPath: null, name: "Vidu Q3", provenLive: false, url: "https://ezmaker.ai/vidu-q3/" },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class EzMaker {
  constructor({ fingerprint = "" } = {}) {
    this.base = API;
    this.site = SITE;
    this.brandId = BRAND_ID;
    this.appId = APP_ID;
    this.publicKey = PUBLIC_KEY;
    this.defaultFingerprint =
      fingerprint ||
      crypto.createHash("md5").update(`${os.hostname()}:${os.platform()}:${os.arch()}`).digest("hex");
    this.brandKey = crypto.createHash("md5").update("ezmaker.ai").digest("hex").substring(8, 24);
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

  _parseBool(val, def = false) {
    if (val === undefined || val === null || val === "") return def;
    if (typeof val === "boolean") return val;
    const s = String(val).trim().toLowerCase();
    return s !== "false" && s !== "0" && s !== "no";
  }

  _headers(fnName, options = {}) {
    const fp = options.fingerprint || this.defaultFingerprint;
    const aes = crypto
      .randomBytes(18)
      .toString("base64")
      .replace(/[^A-Za-z0-9]/g, "")
      .slice(0, 16)
      .padEnd(16, "x");
    const cipher = crypto.createCipheriv("aes-128-cbc", aes, aes);
    const fp1 = Buffer.concat([cipher.update(`${this.appId}:${fp}`, "utf8"), cipher.final()]).toString("base64");
    const guide = crypto
      .publicEncrypt({ key: this.publicKey, padding: crypto.constants.RSA_PKCS1_PADDING }, Buffer.from(aes))
      .toString("base64");

    return {
      fp,
      fp1,
      "x-guide": guide,
      "brand-key": this.brandKey,
      "x-code": String(Date.now()),
      nonce: fnName,
      origin: this.site,
      referer: `${this.site}/`,
      "user-agent": "Mozilla/5.0",
      "content-type": "application/json",
    };
  }

  async _post(path, body, fnName, options = {}) {
    const res = await this.client.post(
      path,
      { ...body, request_from: this.brandId },
      { headers: this._headers(fnName, options) }
    );
    const data = res.data;
    if (res.status >= 400 || data?.code !== 200) {
      const msg = data?.detail?.message || data?.detail || data?.message || `EzMaker request failed (${res.status})`;
      throw new Error(`[${data?.detail?.code || data?.code || res.status}] ${msg}`);
    }
    return data.data;
  }

  _resolveTool(slugOrFn) {
    const key = String(slugOrFn || "").trim();
    const found = TOOLS.find((t) => t.slug === key || t.fnName === key);
    return found ? found.fnName : key;
  }

  tools({ q = "", query = "", live_only = false } = {}) {
    console.log("[EzMaker] Menjalankan 'tools'...");
    let list = TOOLS.map((t) => ({ ...t }));
    if (this._parseBool(live_only, false)) {
      list = list.filter((t) => t.provenLive);
    }
    const kw = String(q || query || "").trim().toLowerCase();
    if (kw) {
      list = list.filter(
        (t) =>
          t.slug.toLowerCase().includes(kw) ||
          t.fnName.toLowerCase().includes(kw) ||
          t.name.toLowerCase().includes(kw)
      );
    }
    return {
      status: true,
      result: this._snake({ total: list.length, tools: list }),
    };
  }

  appInfo() {
    return {
      status: true,
      result: this._snake({
        site: this.site,
        api: this.base,
        brandId: this.brandId,
        toolCount: TOOLS.length,
        provenLive: [...new Set(TOOLS.filter((item) => item.provenLive).map((item) => item.fnName))],
        watermarkTypes: WATERMARK_TYPES,
        upload: "not-live",
        videoWatermark: "not-live",
      }),
    };
  }

  async createTask({ fn_name = "", fnName = "", slug = "", input = {}, url = "", image = "", call_type = 3, fingerprint = "" } = {}) {
    console.log("[EzMaker] Menjalankan 'create_task'...");
    try {
      const targetFn = this._resolveTool(fn_name || fnName || slug);
      if (!targetFn) throw new Error("Parameter 'fn_name' (atau 'slug') wajib diisi.");

      let parsedInput = input;
      if (typeof input === "string") {
        try {
          parsedInput = JSON.parse(input);
        } catch {
          throw new Error("Parameter 'input' harus berupa objek JSON valid.");
        }
      }
      const imgUrl = url || image;
      const finalInput = {
        ...(imgUrl ? { source_image: imgUrl } : {}),
        ...(parsedInput || {}),
        request_from: this.brandId,
      };
      const cType = Number(call_type) || 3;

      const data = await this._post(
        "/aikit/create",
        { fn_name: targetFn, call_type: cType, input: finalInput },
        targetFn,
        { fingerprint }
      );

      return {
        status: true,
        result: this._snake({
          taskId: data.task_id,
          fnName: targetFn,
          callType: cType,
          consumeType: data.points_type ?? data.point_type ?? 0,
          queueLength: data.queue_len ?? null,
          rank: data.rank ?? null,
          consumePoints: data.consume_points ?? null,
        }),
      };
    } catch (e) {
      console.error("[EzMaker][ERR] create_task:", e.message);
      return { status: false, result: e.message };
    }
  }

  async checkStatus({
    task_id = "",
    taskId = "",
    id = "",
    fn_name = "",
    fnName = "",
    call_type = 3,
    consume_type = 0,
    include_raw = false,
    fingerprint = "",
  } = {}) {
    console.log("[EzMaker] Menjalankan 'check_status'...");
    try {
      const tid = String(task_id || taskId || id || "").trim();
      const targetFn = this._resolveTool(fn_name || fnName);
      if (!tid || !targetFn) throw new Error("Parameter 'task_id' dan 'fn_name' wajib diisi.");

      const data = await this._post(
        "/aikit/check-status",
        {
          task_id: tid,
          fn_name: targetFn,
          call_type: Number(call_type) || 3,
          consume_type: Number(consume_type) || 0,
        },
        targetFn,
        { fingerprint }
      );

      const rawResult = Array.isArray(data.result_image)
        ? data.result_image[0]
        : data.result_image || data.result_video || data.result_url || null;

      const payload = {
        status: data.status,
        statusName: data.status === 2 ? "done" : data.status === 1 ? "running" : data.status === 0 ? "queued" : "failed",
        resultUrl: rawResult ? (/^https?:\/\//.test(rawResult) ? rawResult : `https://temp.ezmaker.ai/${rawResult}`) : null,
        error: data.error || null,
      };
      if (this._parseBool(include_raw, false)) payload.raw = data;

      return { status: true, result: this._snake(payload) };
    } catch (e) {
      console.error("[EzMaker][ERR] check_status:", e.message);
      return { status: false, result: e.message };
    }
  }

  async runTool({
    fn_name = "",
    fnName = "",
    slug = "",
    input = {},
    url = "",
    image = "",
    call_type = 3,
    wait = true,
    timeout_ms = 300_000,
    poll_ms = 3000,
    include_raw = false,
    fingerprint = "",
  } = {}) {
    console.log(`[EzMaker] Menjalankan 'run_tool' (${fn_name || fnName || slug})...`);
    try {
      const created = await this.createTask({ fn_name, fnName, slug, input, url, image, call_type, fingerprint });
      if (!created.status) return created;

      const task = created.result;
      if (!this._parseBool(wait, true)) {
        return { status: true, result: task };
      }

      const deadline = Date.now() + (Number(timeout_ms) || 300_000);
      const interval = Number(poll_ms) || 3000;

      while (Date.now() < deadline) {
        await sleep(interval);
        const stateRes = await this.checkStatus({
          task_id: task.task_id,
          fn_name: task.fn_name,
          call_type: task.call_type,
          consume_type: task.consume_type,
          include_raw,
          fingerprint,
        });
        if (!stateRes.status) return stateRes;

        const state = stateRes.result;
        if (state.status === 2) {
          return { status: true, result: { ...task, ...state } };
        }
        if (state.status !== 0 && state.status !== 1) {
          throw new Error(state.error || "EzMaker task failed");
        }
      }
      throw new Error("EzMaker task timed out");
    } catch (e) {
      console.error("[EzMaker][ERR] run_tool:", e.message);
      return { status: false, result: e.message };
    }
  }

  async removeWatermark({ url = "", image = "", img = "", type = "auto", prompt = "", ...rest } = {}) {
    const imgUrl = String(url || image || img || "").trim();
    if (!imgUrl) return { status: false, result: "Parameter 'url' gambar wajib diisi." };
    const markType = String(type || "auto").trim();
    if (!WATERMARK_TYPES.includes(markType)) {
      return { status: false, result: `Parameter 'type' harus salah satu dari: ${WATERMARK_TYPES.join(", ")}` };
    }
    return this.runTool({
      ...rest,
      fn_name: "remove-mark",
      input: {
        source_image: imgUrl,
        type: markType,
        ...(prompt ? { prompt } : {}),
      },
    });
  }

  _runImagePreset(fnName, params = {}) {
    const imgUrl = String(params.url || params.image || params.img || "").trim();
    if (!imgUrl) return Promise.resolve({ status: false, result: "Parameter 'url' gambar wajib diisi." });
    return this.runTool({
      ...params,
      fn_name: fnName,
      input: {
        source_image: imgUrl,
        ...(typeof params.input === "object" && params.input ? params.input : {}),
      },
    });
  }

  removeBackground(params) {
    return this._runImagePreset("remove-bg", params);
  }

  enhancePhoto(params) {
    return this._runImagePreset("enhance-img", params);
  }

  magicEraser(params) {
    return this._runImagePreset("demo-magic-eraser", params);
  }

  removeObject(params) {
    return this._runImagePreset("demo-object-remover-v1", params);
  }

  upscaleImage(params) {
    return this._runImagePreset("demo-image-upscaler", params);
  }
}

export default {
  name: "ezmaker",
  aliases: ["ezmaker_ai", "pixnova_ez"],
  description: "EzMaker AI Image Tools & Catalog API (sumber: api.ezmaker.ai)",
  category: "ai",
  example: "/api/ai/ezmaker?action=remove_watermark&url=https://example.com/photo.jpg&type=auto",
  required: ["action"],
  options: {
    action: [
      "remove_watermark",
      "remove_bg",
      "enhance",
      "magic_eraser",
      "remove_object",
      "upscale",
      "run_tool",
      "create_task",
      "check_status",
      "tools",
      "app_info",
    ],
    watermark_types: WATERMARK_TYPES,
  },
  methods: ["GET", "POST"],
  path: "/api/ai/ezmaker",
  async execute({ action, req, res, ...params }) {
    const valid = [
      "remove_watermark",
      "remove_bg",
      "enhance",
      "magic_eraser",
      "remove_object",
      "upscale",
      "run_tool",
      "create_task",
      "check_status",
      "tools",
      "app_info",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new EzMaker({ fingerprint: params.fingerprint || "" });
    try {
      let response;
      switch (action) {
        case "remove_watermark":
          response = await api.removeWatermark(params);
          break;
        case "remove_bg":
          response = await api.removeBackground(params);
          break;
        case "enhance":
          response = await api.enhancePhoto(params);
          break;
        case "magic_eraser":
          response = await api.magicEraser(params);
          break;
        case "remove_object":
          response = await api.removeObject(params);
          break;
        case "upscale":
          response = await api.upscaleImage(params);
          break;
        case "run_tool":
          response = await api.runTool(params);
          break;
        case "create_task":
          response = await api.createTask(params);
          break;
        case "check_status":
          response = await api.checkStatus(params);
          break;
        case "tools":
          response = api.tools(params);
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

      if (response.status && (params.raw === true || params.raw === "true") && response.result?.result_url) {
        const mediaRes = await axios.get(response.result.result_url, {
          responseType: "arraybuffer",
          timeout: 60_000,
        });
        res.setHeader("Content-Type", mediaRes.headers["content-type"] || "image/png");
        return res.status(200).send(Buffer.from(mediaRes.data));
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