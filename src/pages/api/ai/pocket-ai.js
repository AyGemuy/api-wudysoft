import axios from "axios";
import CryptoJS from "crypto-js";
class PocketAI {
  constructor() {
    this.cfg = {
      key: "hglo08ytbhlat6yhnjkoyefmnokuo",
      base: "https://support.pocketai.app",
      platform: "android",
      ua: "okhttp/4.12.0",
      plus: true,
      timeout: 3e4,
      models: {
        gpt: "/messageAndroid1",
        gptConv: "/messageConv",
        gptVision: "/messageConvV",
        gptO: "/messageConvO",
        gptO1: "/messageConvO1",
        gptO1Mini: "/messageConvO1M",
        gptO3: "/messageConvO3M",
        gemini: "/messageGem",
        grok: "/messageGK",
        grokVision: "/messageGKV",
        llama: "/messageLLama",
        llamaConv: "/messageConvO3M",
        deepseekCoder: "/messageDSC",
        deepseekReasoner: "/messageDSR",
        imgGen: "/imgGNF",
        imgEdit: "/imgGNFotor",
      },
    };
  }
  _validate(model) {
    const available = Object.keys(this.cfg.models);
    if (!available.includes(model)) {
      return {
        success: false,
        error: "Invalid model",
        message: `Model '${model}' not found`,
        available: available,
      };
    }
    return null;
  }
  async _solveImage(img) {
    try {
      if (typeof img === "string" && img.startsWith("data:image/")) return img;
      if (typeof img === "string" && /^[A-Za-z0-9+/=]+$/.test(img.slice(0, 100))) {
        return `data:image/jpeg;base64,${img}`;
      }
      if (
        typeof img === "object" &&
        (img instanceof ArrayBuffer || img instanceof Uint8Array || ArrayBuffer.isView(img))
      ) {
        let buffer = img instanceof ArrayBuffer ? new Uint8Array(img) : img;
        const base64 = btoa(
          Array.from(buffer)
            .map(function (b) {
              return String.fromCharCode(b);
            })
            .join("")
        );
        return `data:image/jpeg;base64,${base64}`;
      }
      if (typeof img === "string" && (img.startsWith("http://") || img.startsWith("https://"))) {
        const res = await axios.get(img, {
          responseType: "arraybuffer",
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/110.0.0.0 Safari/537.36",
            Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9",
            Referer: new URL(img).origin,
          },
        });
        const base64 = btoa(
          Array.from(new Uint8Array(res.data))
            .map(function (b) {
              return String.fromCharCode(b);
            })
            .join("")
        );
        const mime = res.headers["content-type"] || "image/jpeg";
        return `data:${mime};base64,${base64}`;
      }
      return img;
    } catch (e) {
      console.log("[SolveImage Error]", e.message);
      return img;
    }
  }
  _encrypt(data) {
    return CryptoJS.AES.encrypt(JSON.stringify(data), this.cfg.key).toString();
  }
  _decrypt(str) {
    try {
      const bytes = CryptoJS.AES.decrypt(str, this.cfg.key);
      return JSON.parse(bytes.toString(CryptoJS.enc.Utf8));
    } catch (e) {
      console.log("[Decrypt Error]", e.message);
      return null;
    }
  }
  _fmtArray(msgs) {
    return msgs.map(function (m) {
      return {
        role: m.role,
        content: [
          {
            type: "text",
            text: m.content || "",
          },
        ],
      };
    });
  }
  _fmtSimple(msgs) {
    const last = [...msgs].reverse().find(function (m) {
      return m.role === "user";
    });
    return last ? (typeof last.content === "string" ? last.content : last.content) : "";
  }
  async _fmtVision(msgs) {
    const fmt = [];
    for (const m of msgs) {
      const msg = {
        role: m.role === "system" ? "system" : m.role,
        content: [
          {
            type: "text",
            text: m.content || "",
          },
        ],
      };
      if (m.image) {
        const dataUri = await this._solveImage(m.image);
        msg.content.push({
          type: "image_url",
          image_url: {
            url: dataUri,
          },
        });
      } else if (m.base64Uri) {
        const dataUri = await this._solveImage(m.base64Uri);
        msg.content.push({
          type: "image_url",
          image_url: {
            url: dataUri,
          },
        });
      }
      fmt.push(msg);
    }
    return fmt;
  }
  _endpoint(model) {
    return this.cfg.models[model] || this.cfg.models.gpt;
  }
  _buildPayload(model, fmtMsgs, opts) {
    const isPlus = model === "gptO" || model === "gptO1" || model === "gptO1Mini" || model === "gptO3";
    const base = {
      daffi3: isPlus ? "1" : "0",
      userAgent: this.cfg.ua,
    };
    if (model === "gpt") {
      return {
        ...base,
        prompt: fmtMsgs,
      };
    }
    if (model === "imgGen" || model === "imgEdit") {
      return {
        ...base,
        prompt: fmtMsgs,
      };
    }
    if (isPlus) {
      return {
        ...base,
        plus: true,
        prompt: fmtMsgs,
      };
    }
    return {
      ...base,
      prompt: fmtMsgs,
    };
  }
  async chat(opts = {}) {
    const model = opts.model || "gpt";
    try {
      const validationError = this._validate(model);
      if (validationError) return validationError;
      const msgs = opts.messages || [];
      const prompt = opts.prompt || "";
      const history = [...msgs];
      if (prompt)
        history.push({
          role: "user",
          content: prompt,
        });
      let fmtMsgs;
      if (model === "gpt") {
        const last = [...history].reverse().find(function (m) {
          return m.role === "user";
        });
        fmtMsgs = last ? (typeof last.content === "string" ? last.content : last.content) : "";
      } else if (model === "imgGen" || model === "imgEdit") {
        const last = [...history].reverse().find(function (m) {
          return m.role === "user";
        });
        fmtMsgs = last ? (typeof last.content === "string" ? last.content : last.content) : "";
      } else if (model.toLowerCase().includes("vision") || model === "grokVision") {
        fmtMsgs = await this._fmtVision(history);
      } else {
        fmtMsgs = this._fmtArray(history);
      }
      const payload = this._buildPayload(model, fmtMsgs, opts);
      const encrypted = this._encrypt(payload);
      const ep = this._endpoint(model);
      const url = `${this.cfg.base}${ep}`;
      console.log(`[Chat] POST ${url}`);
      const res = await axios.post(
        url,
        {
          bodyStr: encrypted,
        },
        {
          headers: {
            "User-Agent": this.cfg.ua,
            "Accept-Encoding": "gzip",
            "Content-Type": "application/json",
          },
          timeout: opts.timeout || this.cfg.timeout,
        }
      );
      if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
      const decrypted = this._decrypt(res.data);
      if (!decrypted) throw new Error("Decrypt failed");
      return {
        success: true,
        result: decrypted,
      };
    } catch (e) {
      console.log("[Chat] Error:", e.message);
      return {
        success: false,
        error: e.message,
        status: e.response?.status,
        data: e.response?.data,
      };
    }
  }
  list() {
    return {
      success: true,
      models: Object.keys(this.cfg.models),
      total: Object.keys(this.cfg.models).length,
    };
  }
}
export default {
  name: "pocket-ai",
  aliases: ["/api/ai/pocketai"],
  description: "Pocketai (sumber: support.pocketai.app)",
  category: "ai",
  example: "/api/ai/pocket-ai?prompt=halo",
  required: ["prompt"],
  methods: ["GET", "POST"],
  path: "/api/ai/pocket-ai",
  async execute({ req, res, ...params }) {
    if (!params.prompt) {
      return res.status(400).json({
        error: "Parameter 'prompt' diperlukan",
      });
    }
    const api = new PocketAI();
    try {
      const data = await api.chat(params);
      return res.status(200).json(data);
    } catch (error) {
      const errorMessage = error.message || "Terjadi kesalahan saat memproses.";
      return res.status(500).json({
        error: errorMessage,
      });
    }
  },
};
