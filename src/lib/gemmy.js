/* Klien Gemmy AI (sekarang Jimmy AI, jimmy-ai.app). Sumber: gist ayashiiiyo/11467edc3f8cd37a8895adbc3646bae6. */
import * as crypto from 'node:crypto';

const BASE_URL = 'https://jimmy-ai.app';
const FIREBASE_API_KEY = 'AIzaSyCjkwnF44b1b2fpBMXXAIrygFeH8NvPTTM';
const FIREBASE_PROJECT_ID = 'gemmy-web';
const IDENTITY_BASE_URL = 'https://identitytoolkit.googleapis.com/v1';
const SECURE_TOKEN_URL = 'https://securetoken.googleapis.com/v1/token';
const DEFAULT_MODEL = 'chat-model';
const IMAGE_ASPECT_RATIOS = Object.freeze(['1:1', '3:4', '4:3', '9:16', '16:9']);
const ENDPOINTS = Object.freeze({
  chat: '/api/chat',
  image: '/api/generate-image-direct',
  editImage: '/api/edit-image',
  credits: '/api/credits',
  session: '/api/auth/session'
});
const MODELS = Object.freeze({
  'chat-model': Object.freeze({ name: 'Gemini 3.5', modelName: 'gemini-3.5-flash-lite', tiers: ['free', 'pro', 'max'], maxOutputTokens: 5000 }),
  'chat-model-3-8-flash': Object.freeze({ name: 'Gemini 3.8 Flash', modelName: 'gemini-3.8-flash', tiers: ['pro', 'max'], maxOutputTokens: 8000 }),
  'chat-model-3-1-pro': Object.freeze({ name: 'Gemini 3.1 Pro', modelName: 'gemini-3.1-pro-preview', tiers: ['max'], maxOutputTokens: 8000 }),
  'chat-model-4-argon': Object.freeze({ name: 'Gemini 4 Argon', modelName: 'gemini-4-argon', tiers: ['max'], maxOutputTokens: 12000 }),
  'chat-model-4-neon': Object.freeze({ name: 'Gemini 4 Neon', modelName: 'gemini-4-neon', tiers: ['max'], maxOutputTokens: 12000 }),
  'chat-model-4-hydrogen': Object.freeze({ name: 'Gemini 4 Hydrogen', modelName: 'gemini-4-hydrogen', tiers: ['max'], maxOutputTokens: 12000 })
});
class GemmyError extends Error {
  constructor(message, details = {}) {
    super(message);
    this.name = 'GemmyError';
    this.status = details.status ?? null;
    this.code = details.code ?? null;
    this.payload = details.payload ?? null;
  }
}

function requireText(value, name) {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError(`${name} is required`);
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
  const nested = payload && typeof payload === 'object' && payload.error && typeof payload.error === 'object' ? payload.error : null;
  const rawCode = payload && typeof payload === 'object' ? (nested?.code ?? payload.error ?? payload.code ?? null) : null;
  const message = payload && typeof payload === 'object'
    ? (payload.message || nested?.message || (typeof payload.error === 'string' && payload.error) || fallback)
    : (typeof payload === 'string' && payload ? payload : fallback);
  return { code: typeof rawCode === 'string' && rawCode ? rawCode : null, message };
}

function errorFromResponse(status, text) {
  const payload = parsePayload(text);
  const { code, message } = extractError(payload, `Request failed: ${status}`);
  return new GemmyError(message, { status, code, payload });
}

async function readJson(res) {
  const text = await res.text();
  const payload = parsePayload(text);
  if (payload === null || typeof payload !== 'object') throw new GemmyError('Invalid JSON response', { status: res.status, payload: text });
  return payload;
}

function readTokenExpiry(token) {
  try {
    const part = String(token).split('.')[1];
    const json = Buffer.from(part.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
    const exp = JSON.parse(json).exp;
    return typeof exp === 'number' ? exp * 1000 : null;
  } catch {
    return null;
  }
}

async function identityRequest(path, body, apiKey, fetchImpl, timeoutMs) {
  const res = await fetchImpl(`${IDENTITY_BASE_URL}/${path}?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs)
  });
  const text = await res.text();
  const payload = parsePayload(text);
  if (!res.ok) {
    const { message } = extractError(payload, `Identity request failed: ${res.status}`);
    throw new GemmyError(message, { status: res.status, code: message, payload });
  }
  if (!payload || typeof payload !== 'object') throw new GemmyError('Invalid identity response', { status: res.status, payload });
  return payload;
}

async function signUp(email, password, options = {}) {
  const data = await identityRequest(
    'accounts:signUp',
    { email: requireText(email, 'email'), password: requireText(password, 'password'), returnSecureToken: true },
    options.apiKey ?? FIREBASE_API_KEY,
    options.fetchImpl ?? fetch,
    options.timeoutMs ?? 30000
  );
  if (!data.idToken) throw new GemmyError('Invalid sign-up response', { status: 200, payload: data });
  return data;
}

async function signIn(email, password, options = {}) {
  const data = await identityRequest(
    'accounts:signInWithPassword',
    { email: requireText(email, 'email'), password: requireText(password, 'password'), returnSecureToken: true },
    options.apiKey ?? FIREBASE_API_KEY,
    options.fetchImpl ?? fetch,
    options.timeoutMs ?? 30000
  );
  if (!data.idToken) throw new GemmyError('Invalid sign-in response', { status: 200, payload: data });
  return data;
}

async function refreshIdToken(refreshToken, options = {}) {
  const res = await (options.fetchImpl ?? fetch)(`${SECURE_TOKEN_URL}?key=${encodeURIComponent(options.apiKey ?? FIREBASE_API_KEY)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ grantType: 'refresh_token', refreshToken: requireText(refreshToken, 'refreshToken') }),
    signal: AbortSignal.timeout(options.timeoutMs ?? 30000)
  });
  const text = await res.text();
  const payload = parsePayload(text);
  if (!res.ok) {
    const { message } = extractError(payload, `Token refresh failed: ${res.status}`);
    throw new GemmyError(message, { status: res.status, code: message, payload });
  }
  if (!payload || typeof payload !== 'object' || !payload.id_token) throw new GemmyError('Invalid token refresh response', { status: res.status, payload });
  return payload;
}

class Gemmy {
  constructor(options = {}) {
    const baseUrl = String(options.baseUrl || BASE_URL).trim().replace(/\/+$/, '');
    this.baseUrl = baseUrl || BASE_URL;
    this.apiKey = options.apiKey ?? FIREBASE_API_KEY;
    this.email = options.email ?? null;
    this.password = options.password ?? null;
    this.idToken = options.idToken ?? null;
    this.refreshToken = options.refreshToken ?? null;
    this.expiresAt = options.expiresAt ?? readTokenExpiry(this.idToken);
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 180000;
  }

  canRefresh() {
    return Boolean(this.refreshToken || (this.email && this.password));
  }

  async ensureToken(force = false) {
    if (!force && this.idToken && (this.expiresAt === null || Date.now() < this.expiresAt - 60000)) return this.idToken;
    if (this.refreshToken) {
      try {
        const data = await refreshIdToken(this.refreshToken, { apiKey: this.apiKey, fetchImpl: this.fetchImpl, timeoutMs: this.timeoutMs });
        this.idToken = data.id_token;
        this.refreshToken = data.refresh_token ?? this.refreshToken;
        this.expiresAt = Date.now() + (Number(data.expires_in) || 3600) * 1000;
        return this.idToken;
      } catch (error) {
        if (!(this.email && this.password)) throw error;
      }
    }
    if (this.email && this.password) {
      const data = await signIn(this.email, this.password, { apiKey: this.apiKey, fetchImpl: this.fetchImpl, timeoutMs: this.timeoutMs });
      this.idToken = data.idToken;
      this.refreshToken = data.refreshToken ?? null;
      this.expiresAt = Date.now() + (Number(data.expiresIn) || 3600) * 1000;
      return this.idToken;
    }
    if (this.idToken) return this.idToken;
    throw new GemmyError('No credentials: provide idToken, refreshToken, or email/password', { code: 'auth_required' });
  }

  async send(path, options = {}, retry = true) {
    const token = await this.ensureToken();
    const body = options.body;
    const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        Cookie: `session=${token}`,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(options.accept ? { Accept: options.accept } : {})
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(this.timeoutMs)
    });
    if (res.ok) return res;
    const text = await res.text();
    if (retry && this.canRefresh() && res.status === 401) {
      await this.ensureToken(true);
      return this.send(path, options, false);
    }
    throw errorFromResponse(res.status, text);
  }

  async getCredits() {
    const res = await this.send(ENDPOINTS.credits);
    return readJson(res);
  }

  async generateText(prompt, options = {}) {
    const input = requireText(prompt, 'prompt');
    const chatId = options.chatId ?? crypto.randomUUID();
    const localMessageId = options.messageId ?? crypto.randomUUID();
    const model = options.model ?? DEFAULT_MODEL;
    const res = await this.send(ENDPOINTS.chat, {
      method: 'POST',
      accept: 'text/event-stream',
      body: {
        id: chatId,
        message: { id: localMessageId, role: 'user', parts: [{ type: 'text', text: input }] },
        selectedChatModel: model,
        selectedVisibilityType: options.visibility ?? 'private'
      }
    });
    const events = [];
    let text = '';
    let serverMessageId = null;
    let metadata = null;
    const dataLines = [];
    const flush = () => {
      if (!dataLines.length) return;
      const raw = dataLines.join('\n').trim();
      dataLines.length = 0;
      if (!raw || raw === '[DONE]') return;
      let event;
      try {
        event = JSON.parse(raw);
      } catch {
        event = { type: 'raw', data: raw };
      }
      events.push(event);
      if (event.type === 'start' && event.messageId) serverMessageId = event.messageId;
      if (event.type === 'text-delta') {
        const delta = event.delta ?? '';
        text += delta;
        options.onDelta?.(delta, event);
      }
      if (event.type === 'finish') metadata = event.messageMetadata ?? null;
      if (event.type === 'error') throw new GemmyError(event.errorText ?? event.message ?? 'Stream error', { code: 'stream_error', payload: event });
    };
    const consumeLine = (line) => {
      if (line === '') {
        flush();
        return;
      }
      if (line.startsWith('data:')) dataLines.push(line.slice(5).replace(/^ /, ''));
    };
    if (res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let index;
          while ((index = buffer.indexOf('\n')) >= 0) {
            consumeLine(buffer.slice(0, index).replace(/\r$/, ''));
            buffer = buffer.slice(index + 1);
          }
        }
        buffer += decoder.decode();
        if (buffer) consumeLine(buffer.replace(/\r$/, ''));
        flush();
      } finally {
        await reader.cancel().catch(() => {});
        reader.releaseLock();
      }
    } else {
      for (const line of (await res.text()).split(/\r?\n/)) consumeLine(line);
      flush();
    }
    return { text, chatId, messageId: serverMessageId ?? localMessageId, model, metadata, events };
  }

  async generateImage(prompt, options = {}) {
    const input = requireText(prompt, 'prompt');
    const aspectRatio = options.aspectRatio ?? '16:9';
    if (!IMAGE_ASPECT_RATIOS.includes(aspectRatio)) throw new TypeError(`aspectRatio must be one of ${IMAGE_ASPECT_RATIOS.join(', ')}`);
    const res = await this.send(ENDPOINTS.image, { method: 'POST', body: { prompt: input, aspectRatio } });
    const payload = await readJson(res);
    if (!payload.success || !payload.image?.base64) {
      const { code, message } = extractError(payload, 'Image generation failed');
      throw new GemmyError(message, { status: res.status, code, payload });
    }
    return { ...payload, image: { ...payload.image, dataUrl: `data:${payload.image.mimeType ?? 'image/png'};base64,${payload.image.base64}` } };
  }

  async editImage(prompt, images, options = {}) {
    const input = requireText(prompt, 'prompt');
    if (!Array.isArray(images) || images.length === 0) throw new TypeError('images must be a non-empty array');
    const res = await this.send(ENDPOINTS.editImage, { method: 'POST', body: { prompt: input, images } });
    const payload = await readJson(res);
    if (!payload.success || !payload.image?.base64) {
      const { code, message } = extractError(payload, 'Image edit failed');
      throw new GemmyError(message, { status: res.status, code, payload });
    }
    return { ...payload, image: { ...payload.image, dataUrl: `data:${payload.image.mimeType ?? 'image/png'};base64,${payload.image.base64}` } };
  }
}

export {
  BASE_URL,
  FIREBASE_API_KEY,
  FIREBASE_PROJECT_ID,
  DEFAULT_MODEL,
  IMAGE_ASPECT_RATIOS,
  ENDPOINTS,
  MODELS,
  GemmyError,
  Gemmy,
  signUp,
  signIn,
  refreshIdToken,
};
