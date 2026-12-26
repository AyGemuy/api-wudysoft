import axios from "axios";
import crypto from "node:crypto";

const BASE_URL = "https://jimmy-ai.app";
const FIREBASE_API_KEY = "AIzaSyCjkwnF44b1b2fpBMXXAIrygFeH8NvPTTM";
const IDENTITY_BASE_URL = "https://identitytoolkit.googleapis.com/v1";
const SECURE_TOKEN_URL = "https://securetoken.googleapis.com/v1/token";
const DEFAULT_MODEL = "chat-model";
const IMAGE_ASPECT_RATIOS = ["1:1", "3:4", "4:3", "9:16", "16:9"];
const ENDPOINTS = {
  chat: "/api/chat",
  image: "/api/generate-image-direct",
  editImage: "/api/edit-image",
  credits: "/api/credits",
  session: "/api/auth/session",
};
const MODELS = {
  "chat-model": { name: "Gemini 3.5", modelName: "gemini-3.5-flash-lite", tiers: ["free", "pro", "max"], maxOutputTokens: 5000 },
  "chat-model-3-8-flash": { name: "Gemini 3.8 Flash", modelName: "gemini-3.8-flash", tiers: ["pro", "max"], maxOutputTokens: 8000 },
  "chat-model-3-1-pro": { name: "Gemini 3.1 Pro", modelName: "gemini-3.1-pro-preview", tiers: ["max"], maxOutputTokens: 8000 },
  "chat-model-4-argon": { name: "Gemini 4 Argon", modelName: "gemini-4-argon", tiers: ["max"], maxOutputTokens: 12000 },
  "chat-model-4-neon": { name: "Gemini 4 Neon", modelName: "gemini-4-neon", tiers: ["max"], maxOutputTokens: 12000 },
  "chat-model-4-hydrogen": { name: "Gemini 4 Hydrogen", modelName: "gemini-4-hydrogen", tiers: ["max"], maxOutputTokens: 12000 },
};

class GemmyError extends Error {
  constructor(message, details = {}) {
    super(message);
    this.name = "GemmyError";
    this.status = details.status ?? null;
    this.code = details.code ?? null;
    this.payload = details.payload ?? null;
  }
}

function requireText(value, name) {
  if (typeof value !== "string" || !value.trim()) throw new TypeError(`${name} is required`);
  return value;
}

function parsePayload(text) {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function extractError(payload, fallback) {
  const nested =
    payload && typeof payload === "object" && payload.error && typeof payload.error === "object" ? payload.error : null;
  const rawCode =
    payload && typeof payload === "object" ? nested?.code ?? payload.error ?? payload.code ?? null : null;
  const message =
    payload && typeof payload === "object"
      ? payload.message || nested?.message || (typeof payload.error === "string" && payload.error) || fallback
      : typeof payload === "string" && payload
      ? payload
      : fallback;
  return { code: typeof rawCode === "string" && rawCode ? rawCode : null, message };
}

function errorFromResponse(status, text) {
  const payload = parsePayload(text);
  const { code, message } = extractError(payload, `Request failed: ${status}`);
  return new GemmyError(message, { status, code, payload });
}

function readTokenExpiry(token) {
  try {
    const part = String(token).split(".")[1];
    const json = Buffer.from(part.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
    const exp = JSON.parse(json).exp;
    return typeof exp === "number" ? exp * 1000 : null;
  } catch {
    return null;
  }
}

function toSnake(obj) {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) return obj.map((item) => toSnake(item));
  if (typeof obj === "object" && obj.constructor === Object) {
    const result = {};
    for (const key of Object.keys(obj)) {
      const snakeKey = key
        .replace(/([a-z])([A-Z])/g, "$1_$2")
        .replace(/@/g, "at_")
        .toLowerCase();
      result[snakeKey] = toSnake(obj[key]);
    }
    return result;
  }
  return obj;
}

async function identityRequest(path, body, apiKey, timeoutMs) {
  const res = await axios.post(`${IDENTITY_BASE_URL}/${path}?key=${encodeURIComponent(apiKey)}`, body, {
    headers: { "Content-Type": "application/json" },
    responseType: "text",
    transformResponse: [(d) => d],
    signal: AbortSignal.timeout(timeoutMs),
    validateStatus: () => true,
  });
  const text = typeof res.data === "string" ? res.data : String(res.data ?? "");
  const payload = parsePayload(text);
  if (res.status < 200 || res.status >= 300) {
    const { message } = extractError(payload, `Identity request failed: ${res.status}`);
    throw new GemmyError(message, { status: res.status, code: message, payload });
  }
  if (!payload || typeof payload !== "object") {
    throw new GemmyError("Invalid identity response", { status: res.status, payload });
  }
  return payload;
}

async function signUp(email, password, options = {}) {
  const data = await identityRequest(
    "accounts:signUp",
    { email: requireText(email, "email"), password: requireText(password, "password"), returnSecureToken: true },
    options.apiKey ?? FIREBASE_API_KEY,
    options.timeoutMs ?? 30_000
  );
  if (!data.idToken) throw new GemmyError("Invalid sign-up response", { status: 200, payload: data });
  return data;
}

async function signIn(email, password, options = {}) {
  const data = await identityRequest(
    "accounts:signInWithPassword",
    { email: requireText(email, "email"), password: requireText(password, "password"), returnSecureToken: true },
    options.apiKey ?? FIREBASE_API_KEY,
    options.timeoutMs ?? 30_000
  );
  if (!data.idToken) throw new GemmyError("Invalid sign-in response", { status: 200, payload: data });
  return data;
}

async function refreshIdToken(refreshToken, options = {}) {
  const res = await axios.post(
    `${SECURE_TOKEN_URL}?key=${encodeURIComponent(options.apiKey ?? FIREBASE_API_KEY)}`,
    { grantType: "refresh_token", refreshToken: requireText(refreshToken, "refreshToken") },
    {
      headers: { "Content-Type": "application/json" },
      responseType: "text",
      transformResponse: [(d) => d],
      signal: AbortSignal.timeout(options.timeoutMs ?? 30_000),
      validateStatus: () => true,
    }
  );
  const text = typeof res.data === "string" ? res.data : String(res.data ?? "");
  const payload = parsePayload(text);
  if (res.status < 200 || res.status >= 300) {
    const { message } = extractError(payload, `Token refresh failed: ${res.status}`);
    throw new GemmyError(message, { status: res.status, code: message, payload });
  }
  if (!payload || typeof payload !== "object" || !payload.id_token) {
    throw new GemmyError("Invalid token refresh response", { status: res.status, payload });
  }
  return payload;
}

class Gemmy {
  constructor(options = {}) {
    const baseUrl = String(options.baseUrl || BASE_URL).trim().replace(/\/+$/, "");
    this.baseUrl = baseUrl || BASE_URL;
    this.apiKey = options.apiKey ?? FIREBASE_API_KEY;
    this.email = options.email ?? null;
    this.password = options.password ?? null;
    this.idToken = options.idToken ?? null;
    this.refreshToken = options.refreshToken ?? null;
    this.expiresAt = options.expiresAt ?? readTokenExpiry(this.idToken);
    this.timeoutMs = options.timeoutMs ?? 180_000;
    this.client = axios.create({
      baseURL: this.baseUrl,
      validateStatus: () => true,
    });
  }

  canRefresh() {
    return Boolean(this.refreshToken || (this.email && this.password));
  }

  async ensureToken(force = false) {
    if (!force && this.idToken && (this.expiresAt === null || Date.now() < this.expiresAt - 60_000)) {
      return this.idToken;
    }
    if (this.refreshToken) {
      try {
        const data = await refreshIdToken(this.refreshToken, {
          apiKey: this.apiKey,
          timeoutMs: this.timeoutMs,
        });
        this.idToken = data.id_token;
        this.refreshToken = data.refresh_token ?? this.refreshToken;
        this.expiresAt = Date.now() + (Number(data.expires_in) || 3600) * 1000;
        return this.idToken;
      } catch (error) {
        if (!(this.email && this.password)) throw error;
      }
    }
    if (this.email && this.password) {
      const data = await signIn(this.email, this.password, {
        apiKey: this.apiKey,
        timeoutMs: this.timeoutMs,
      });
      this.idToken = data.idToken;
      this.refreshToken = data.refreshToken ?? null;
      this.expiresAt = Date.now() + (Number(data.expiresIn) || 3600) * 1000;
      return this.idToken;
    }
    if (this.idToken) return this.idToken;
    throw new GemmyError("No credentials: provide idToken, refreshToken, or email/password", {
      code: "auth_required",
    });
  }

  async send(path, options = {}, retry = true) {
    const token = await this.ensureToken();
    const body = options.body;
    const isStream = options.stream === true;

    const res = await this.client({
      method: options.method ?? "GET",
      url: path,
      headers: {
        Cookie: `session=${token}`,
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(options.accept ? { Accept: options.accept } : {}),
      },
      ...(body !== undefined ? { data: JSON.stringify(body) } : {}),
      responseType: isStream ? "stream" : "text",
      ...(isStream ? {} : { transformResponse: [(d) => d] }),
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    if (res.status >= 200 && res.status < 300) return res;

    let text = "";
    if (isStream && res.data && typeof res.data[Symbol.asyncIterator] === "function") {
      const chunks = [];
      for await (const chunk of res.data) chunks.push(Buffer.from(chunk));
      text = Buffer.concat(chunks).toString("utf8");
    } else {
      text = typeof res.data === "string" ? res.data : String(res.data ?? "");
    }

    if (retry && this.canRefresh() && res.status === 401) {
      await this.ensureToken(true);
      return this.send(path, options, false);
    }
    throw errorFromResponse(res.status, text);
  }

  _readJsonRes(res) {
    const text = typeof res.data === "string" ? res.data : String(res.data ?? "");
    const payload = parsePayload(text);
    if (payload === null || typeof payload !== "object") {
      throw new GemmyError("Invalid JSON response", { status: res.status, payload: text });
    }
    return payload;
  }

  async getCredits() {
    const res = await this.send(ENDPOINTS.credits);
    return this._readJsonRes(res);
  }

  async generateText(prompt, options = {}) {
    const input = requireText(prompt, "prompt");
    const chatId = options.chatId ?? crypto.randomUUID();
    const localMessageId = options.messageId ?? crypto.randomUUID();
    const model = options.model ?? DEFAULT_MODEL;

    const res = await this.send(ENDPOINTS.chat, {
      method: "POST",
      accept: "text/event-stream",
      stream: true,
      body: {
        id: chatId,
        message: { id: localMessageId, role: "user", parts: [{ type: "text", text: input }] },
        selectedChatModel: model,
        selectedVisibilityType: options.visibility ?? "private",
      },
    });

    const events = [];
    let text = "";
    let serverMessageId = null;
    let metadata = null;
    const dataLines = [];

    const flush = () => {
      if (!dataLines.length) return;
      const raw = dataLines.join("\n").trim();
      dataLines.length = 0;
      if (!raw || raw === "[DONE]") return;
      let event;
      try {
        event = JSON.parse(raw);
      } catch {
        event = { type: "raw", data: raw };
      }
      events.push(event);
      if (event.type === "start" && event.messageId) serverMessageId = event.messageId;
      if (event.type === "text-delta") {
        const delta = event.delta ?? "";
        text += delta;
        options.onDelta?.(delta, event);
      }
      if (event.type === "finish") metadata = event.messageMetadata ?? null;
      if (event.type === "error") {
        throw new GemmyError(event.errorText ?? event.message ?? "Stream error", {
          code: "stream_error",
          payload: event,
        });
      }
    };

    const consumeLine = (line) => {
      if (line === "") {
        flush();
        return;
      }
      if (line.startsWith("data:")) dataLines.push(line.slice(5).replace(/^ /, ""));
    };

    if (res.data && typeof res.data[Symbol.asyncIterator] === "function") {
      const decoder = new TextDecoder();
      let buffer = "";
      try {
        for await (const chunk of res.data) {
          buffer += decoder.decode(chunk, { stream: true });
          let index;
          while ((index = buffer.indexOf("\n")) >= 0) {
            consumeLine(buffer.slice(0, index).replace(/\r$/, ""));
            buffer = buffer.slice(index + 1);
          }
        }
        buffer += decoder.decode();
        if (buffer) consumeLine(buffer.replace(/\r$/, ""));
        flush();
      } catch (err) {
        if (typeof res.data.destroy === "function") res.data.destroy();
        throw err;
      }
    } else {
      for (const line of String(res.data || "").split(/\r?\n/)) consumeLine(line);
      flush();
    }

    return { text, chatId, messageId: serverMessageId ?? localMessageId, model, metadata, events };
  }

  async generateImage(prompt, options = {}) {
    const input = requireText(prompt, "prompt");
    const aspectRatio = options.aspectRatio ?? "16:9";
    if (!IMAGE_ASPECT_RATIOS.includes(aspectRatio)) {
      throw new TypeError(`aspectRatio must be one of ${IMAGE_ASPECT_RATIOS.join(", ")}`);
    }
    const res = await this.send(ENDPOINTS.image, {
      method: "POST",
      body: { prompt: input, aspectRatio },
    });
    const payload = this._readJsonRes(res);
    if (!payload.success || !payload.image?.base64) {
      const { code, message } = extractError(payload, "Image generation failed");
      throw new GemmyError(message, { status: res.status, code, payload });
    }
    return {
      ...payload,
      image: {
        ...payload.image,
        dataUrl: `data:${payload.image.mimeType ?? "image/png"};base64,${payload.image.base64}`,
      },
    };
  }

  async editImage(prompt, images, options = {}) {
    const input = requireText(prompt, "prompt");
    if (!Array.isArray(images) || images.length === 0) {
      throw new TypeError("images must be a non-empty array");
    }
    const res = await this.send(ENDPOINTS.editImage, {
      method: "POST",
      body: { prompt: input, images },
    });
    const payload = this._readJsonRes(res);
    if (!payload.success || !payload.image?.base64) {
      const { code, message } = extractError(payload, "Image edit failed");
      throw new GemmyError(message, { status: res.status, code, payload });
    }
    return {
      ...payload,
      image: {
        ...payload.image,
        dataUrl: `data:${payload.image.mimeType ?? "image/png"};base64,${payload.image.base64}`,
      },
    };
  }
}

export default {
  name: "gemmy",
  aliases: ["/api/ai/gemmy", "/api/ai/jimmy"],
  description: "Gemmy / Jimmy AI Chat (SSE), Image Generator & Image Editor API (jimmy-ai.app)",
  example: "?action=chat&prompt=Halo&email=...&password=...",
  required: ["action"],
  options: {
    action: ["chat", "image", "edit_image", "credits", "models", "signup", "signin", "refresh"],
    model: Object.keys(MODELS),
    aspect_ratio: IMAGE_ASPECT_RATIOS,
  },
  methods: ["GET", "POST"],
  async execute({ action, req, res, ...params }) {
    const valid = ["chat", "image", "edit_image", "credits", "models", "signup", "signin", "refresh"];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const client = new Gemmy({
      baseUrl: params.base_url || BASE_URL,
      apiKey: params.api_key || FIREBASE_API_KEY,
      email: params.email || null,
      password: params.password || null,
      idToken: params.id_token || params.token || null,
      refreshToken: params.refresh_token || null,
      timeoutMs: params.timeout_ms ? Number(params.timeout_ms) : 180_000,
    });

    try {
      let data;
      switch (action) {
        case "signup":
          data = await signUp(params.email, params.password, { apiKey: client.apiKey });
          break;
        case "signin":
        case "login":
          data = await signIn(params.email, params.password, { apiKey: client.apiKey });
          break;
        case "refresh":
          data = await refreshIdToken(params.refresh_token || params.refreshToken, {
            apiKey: client.apiKey,
          });
          break;
        case "credits":
          data = await client.getCredits();
          break;
        case "models":
          data = { defaultModel: DEFAULT_MODEL, aspectRatios: IMAGE_ASPECT_RATIOS, models: MODELS };
          break;
        case "chat":
        case "text": {
          const prompt = params.prompt || params.q || params.text || "";
          if (params.sse === true || params.sse === "true") {
            res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
            res.setHeader("Cache-Control", "no-cache");
            res.setHeader("Connection", "keep-alive");
            try {
              await client.generateText(prompt, {
                model: params.model || DEFAULT_MODEL,
                visibility: params.visibility || "private",
                chatId: params.chat_id || params.chatId,
                messageId: params.message_id || params.messageId,
                onDelta: (_delta, event) => res.write(`data: ${JSON.stringify(event)}\n\n`),
              });
              res.write("data: [DONE]\n\n");
            } catch (err) {
              res.write(`data: ${JSON.stringify({ type: "error", error: err.message })}\n\n`);
            }
            return res.end();
          }
          data = await client.generateText(prompt, {
            model: params.model || DEFAULT_MODEL,
            visibility: params.visibility || "private",
            chatId: params.chat_id || params.chatId,
            messageId: params.message_id || params.messageId,
          });
          break;
        }
        case "image":
        case "generate_image":
          data = await client.generateImage(params.prompt || params.q || "", {
            aspectRatio: params.aspect_ratio || params.aspectRatio || "16:9",
          });
          break;
        case "edit_image":
        case "edit": {
          let imgs = params.images;
          if (req?.file?.buffer) {
            imgs = [`data:${req.file.mimetype || "image/png"};base64,${req.file.buffer.toString("base64")}`];
          } else if (typeof imgs === "string") {
            const trimmed = imgs.trim();
            if (trimmed.startsWith("[")) {
              try {
                imgs = JSON.parse(trimmed);
              } catch {}
            } else if (trimmed.startsWith("data:")) {
              imgs = [trimmed];
            } else {
              imgs = trimmed.split(",").map((x) => x.trim()).filter(Boolean);
            }
          } else if (!imgs && (params.image || params.url || params.img)) {
            imgs = [String(params.image || params.url || params.img).trim()];
          }
          data = await client.editImage(params.prompt || params.q || "", imgs);
          break;
        }
        default:
          return res.status(400).json({
            status: false,
            error: `Action tidak valid: ${action}`,
            valid_actions: valid,
          });
      }

      if ((params.raw === true || params.raw === "true") && data?.image?.base64) {
        const buf = Buffer.from(data.image.base64, "base64");
        res.setHeader("Content-Type", data.image.mimeType || "image/png");
        return res.status(200).send(buf);
      }

      return res.status(200).json({
        action,
        status: true,
        result: toSnake(data),
      });
    } catch (error) {
      console.error(`[Gemmy][ERR] '${action}':`, error.message);
      return res.status(error.status && error.status >= 400 ? error.status : 200).json({
        action,
        status: false,
        code: error.code || null,
        result: error.message || "Unknown Error",
      });
    }
  },
};