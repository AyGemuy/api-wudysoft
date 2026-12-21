import * as cfg from "@/config/api";
import axios from "axios";

const HOST = "https://dashscope.aliyuncs.com/compatible-mode/v1";
const DEFAULT_KEY = "sk-96c1f551a94245ccaa0a7ada790e851a";

const MODELS = {
  chat: "qwen-plus-latest",
  long: "qwen-long",
  fast: "qwen3.6-flash",
  reasoning: "qwen3.7-plus",
  character: "qwen-plus-character",
};

class AiWriter {
  constructor({ apiKey = "" } = {}) {
    this.base = HOST;
    this.apiKey = apiKey || cfg.DASHSCOPE_KEY || DEFAULT_KEY;
    this.client = axios.create({
      baseURL: this.base,
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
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

  _parseBool(val, def = false) {
    if (val === undefined || val === null || val === "") return def;
    if (typeof val === "boolean") return val;
    const s = String(val).trim().toLowerCase();
    return s === "true" || s === "1" || s === "yes";
  }

  _resolveModel(model) {
    const key = String(model || "chat").trim();
    return MODELS[key] || key;
  }

  _buildMessages({ messages = null, prompt = "", q = "", query = "", text = "", message = "", system = "" } = {}) {
    if (messages) {
      let parsed = messages;
      if (typeof messages === "string") {
        try {
          parsed = JSON.parse(messages);
        } catch {
          throw new Error("Parameter 'messages' harus berupa array JSON yang valid.");
        }
      }
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }

    const userPrompt = String(prompt || q || query || text || message || "").trim();
    if (!userPrompt) {
      throw new Error("Parameter 'prompt' (atau 'messages') wajib diisi.");
    }

    const sys = String(system || "").trim();
    return [
      ...(sys ? [{ role: "system", content: sys }] : []),
      { role: "user", content: userPrompt },
    ];
  }

  async _req({ method = "GET", url, data = null, responseType = "json" } = {}) {
    const res = await this.client({
      method,
      url,
      data,
      responseType,
      validateStatus: () => true,
    });

    if (res.status >= 400) {
      let errData = res.data;
      if (responseType === "stream" && errData && typeof errData[Symbol.asyncIterator] === "function") {
        const chunks = [];
        for await (const chunk of errData) chunks.push(Buffer.from(chunk));
        const rawText = Buffer.concat(chunks).toString("utf8");
        try {
          errData = JSON.parse(rawText);
        } catch {
          errData = rawText;
        }
      }
      const msg =
        errData?.error?.message ||
        errData?.message ||
        (typeof errData === "string" && errData) ||
        "Kesalahan respon API.";
      throw new Error(`HTTP ${res.status}: ${msg}`);
    }

    return res;
  }

  async models() {
    console.log("[AiWriter] Menjalankan 'models'...");
    try {
      const res = await this._req({ method: "GET", url: "/models" });
      const ids = (res.data?.data || []).map((m) => m.id);
      return {
        status: true,
        result: this._snake({
          known: MODELS,
          available: ids,
        }),
      };
    } catch (e) {
      console.error("[AiWriter][ERR] models:", e.message);
      return {
        status: false,
        result: e.message,
      };
    }
  }

  async chat({
    messages = null,
    prompt = "",
    q = "",
    query = "",
    text = "",
    message = "",
    system = "",
    model = MODELS.chat,
    max_tokens = 1024,
    maxTokens,
    temperature,
    reasoning = false,
    thinking = false,
    include_raw = false,
  } = {}) {
    console.log("[AiWriter] Menjalankan 'chat'...");
    try {
      const msgList = this._buildMessages({ messages, prompt, q, query, text, message, system });
      const resolvedModel = this._resolveModel(model);
      const maxTok = Number(maxTokens ?? max_tokens) || 1024;
      const useReasoning = this._parseBool(reasoning || thinking, false);

      const body = {
        model: resolvedModel,
        messages: msgList,
        max_tokens: maxTok,
      };
      if (temperature !== undefined && temperature !== "") {
        body.temperature = Number(temperature);
      }
      if (useReasoning) {
        body.enable_thinking = true;
      }

      const res = await this._req({
        method: "POST",
        url: "/chat/completions",
        data: body,
      });

      const data = res.data;
      const choice = data?.choices?.[0]?.message ?? {};
      const payload = {
        text: choice.content ?? "",
        reasoning: choice.reasoning_content ?? null,
        model: data?.model ?? resolvedModel,
        usage: data?.usage ?? null,
      };
      if (this._parseBool(include_raw, false)) {
        payload.raw = data;
      }

      return {
        status: true,
        result: this._snake(payload),
      };
    } catch (e) {
      console.error("[AiWriter][ERR] chat:", e.message);
      return {
        status: false,
        result: e.message,
      };
    }
  }

  async *streamChunks({
    messages = null,
    prompt = "",
    q = "",
    query = "",
    text = "",
    message = "",
    system = "",
    model = MODELS.chat,
    max_tokens = 1024,
    maxTokens,
    temperature,
    reasoning = false,
    thinking = false,
  } = {}) {
    const msgList = this._buildMessages({ messages, prompt, q, query, text, message, system });
    const resolvedModel = this._resolveModel(model);
    const maxTok = Number(maxTokens ?? max_tokens) || 1024;
    const useReasoning = this._parseBool(reasoning || thinking, false);

    const body = {
      model: resolvedModel,
      messages: msgList,
      max_tokens: maxTok,
      stream: true,
    };
    if (temperature !== undefined && temperature !== "") {
      body.temperature = Number(temperature);
    }
    if (useReasoning) {
      body.enable_thinking = true;
    }

    const res = await this._req({
      method: "POST",
      url: "/chat/completions",
      data: body,
      responseType: "stream",
    });

    const decoder = new TextDecoder();
    let buffer = "";

    for await (const chunk of res.data) {
      buffer += decoder.decode(chunk, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (payload === "[DONE]") return;
        try {
          const delta = JSON.parse(payload).choices?.[0]?.delta ?? {};
          if (delta.reasoning_content) {
            yield { type: "reasoning", text: delta.reasoning_content };
          }
          if (delta.content) {
            yield { type: "text", text: delta.content };
          }
        } catch {}
      }
    }
  }

  async stream(params = {}) {
    console.log("[AiWriter] Menjalankan 'stream' (collect)...");
    try {
      let fullText = "";
      let fullReasoning = "";
      for await (const chunk of this.streamChunks(params)) {
        if (chunk.type === "reasoning") fullReasoning += chunk.text;
        if (chunk.type === "text") fullText += chunk.text;
      }
      return {
        status: true,
        result: this._snake({
          text: fullText,
          reasoning: fullReasoning || null,
          model: this._resolveModel(params.model || MODELS.chat),
        }),
      };
    } catch (e) {
      console.error("[AiWriter][ERR] stream:", e.message);
      return {
        status: false,
        result: e.message,
      };
    }
  }
}

export default {
  name: "ai-writer-qwen",
  aliases: ["/api/ai/aiwriter","/api/ai/dashscope"],
  description: "AI Writer / Qwen Chat API (sumber: dashscope.aliyuncs.com)",
  category: "ai",
  example: "/api/ai/ai-writer-qwen?action=chat&prompt=Tulis+satu+paragraf+tentang+esai+argumentatif",
  required: ["action"],
  options: {
    action: ["chat", "stream", "models"],
  },
  methods: ["GET", "POST"],
  path: "/api/ai/ai-writer-qwen",
  async execute({ action = "chat", req, res, ...params }) {
    const valid = ["chat", "stream", "models"];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new AiWriter({
      apiKey: params.api_key || params.apiKey || "",
    });

    try {
      let response;
      switch (action) {
        case "chat":
          response = await api.chat(params);
          break;
        case "stream": {
          if (params.sse === true || params.sse === "true") {
            res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
            res.setHeader("Cache-Control", "no-cache");
            res.setHeader("Connection", "keep-alive");
            try {
              for await (const chunk of api.streamChunks(params)) {
                res.write(`data: ${JSON.stringify(chunk)}\n\n`);
              }
              res.write("data: [DONE]\n\n");
            } catch (err) {
              res.write(`data: ${JSON.stringify({ type: "error", error: err.message })}\n\n`);
            }
            return res.end();
          }
          response = await api.stream(params);
          break;
        }
        case "models":
          response = await api.models();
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