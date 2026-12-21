import axios from "axios";
import crypto from "node:crypto";
import http from "node:http";
import https from "node:https";
import tls from "node:tls";
import path from "node:path";

const BASE_API = "https://api.easemate.ai";
const SITE_URL = "https://www.easemate.ai";
const PROXY_API_URL = "https://api.ikyyxd.my.id/v2l/proxy-free/ikyy-xsample";
const PRODUCT_CODE = "888";

const MODELS = {
  "nano-banana": 10041,
  "nano-banana-pro": 10093,
  "nano-banana-2": 10171,
  "nano-banana-2-lite": 10500,
  "nano-banana-2.1": 10520,
  "nano-banana-3": 10894,
};

let wasmCtx = null;
let cachedWasmBytes = null;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class NanoBanana {
  constructor({ useProxy = true, proxyUrl = PROXY_API_URL, proxy = null } = {}) {
    this.base = BASE_API;
    this.siteUrl = SITE_URL;
    this.visitorId = crypto.randomUUID().replace(/-/g, "");
    this.identityId = "";
    this.useProxy = useProxy;
    this.proxyUrl = proxyUrl;
    this.proxies = proxy ? [this._parseProxy(proxy)].filter(Boolean) : [];
    this.proxyIndex = 0;
    this.currentProxy = proxy ? this._parseProxy(proxy) : null;
    this.client = axios.create({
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

  _parseBool(val, def = true) {
    if (val === undefined || val === null || val === "") return def;
    if (typeof val === "boolean") return val;
    const s = String(val).trim().toLowerCase();
    return s !== "false" && s !== "0" && s !== "no";
  }

  _parseProxy(entry) {
    if (!entry) return null;
    if (typeof entry === "object" && entry.host && entry.port) return entry;
    const s = String(entry).trim();
    if (/^https?:\/\//i.test(s)) {
      const u = new URL(s);
      return {
        host: u.hostname,
        port: Number(u.port || (u.protocol === "https:" ? 443 : 80)),
        user: decodeURIComponent(u.username || ""),
        pass: decodeURIComponent(u.password || ""),
      };
    }
    const parts = s.split(":");
    if (parts.length >= 2) {
      return {
        host: parts[0],
        port: Number(parts[1]),
        user: parts[2] || "",
        pass: parts.slice(3).join(":") || "",
      };
    }
    return null;
  }

  async _fetchProxyList() {
    const res = await this.client.get(this.proxyUrl);
    if (res.status >= 400) throw new Error(`Gagal mengambil daftar proxy: HTTP ${res.status}`);
    const data = res.data;
    if (!Array.isArray(data) || !data.length) throw new Error("Daftar proxy kosong.");
    return data.map((item) => this._parseProxy(item)).filter(Boolean);
  }

  async _ensureProxy(rotate = false) {
    if (!this.useProxy) return null;
    if (!this.proxies.length) {
      this.proxies = await this._fetchProxyList();
      this.proxyIndex = Math.floor(Math.random() * this.proxies.length);
      this.currentProxy = this.proxies[this.proxyIndex];
    } else if (rotate) {
      this.proxyIndex = (this.proxyIndex + 1) % this.proxies.length;
      this.currentProxy = this.proxies[this.proxyIndex];
      this.visitorId = crypto.randomUUID().replace(/-/g, "");
      this.identityId = "";
    }
    return this.currentProxy;
  }

  async _initWasm(visitorId) {
    if (wasmCtx && wasmCtx.visitorId === visitorId) return wasmCtx;

    if (!cachedWasmBytes) {
      console.log("[NanoBanana] Mengunduh WASM signer...");
      const htmlRes = await this.client.get(`${this.siteUrl}/nano-banana-ai`, { responseType: "text" });
      if (htmlRes.status >= 400) throw new Error(`Gagal memuat halaman EaseMate: HTTP ${htmlRes.status}`);
      const html = String(htmlRes.data || "");
      const wasmVer = html.match(/wasmVersion:"([^"]+)"/)?.[1] || String(Date.now());
      const wasmRes = await this.client.get(`${this.siteUrl}/_wasm/chat_generator.wasm?v=${wasmVer}`, {
        responseType: "arraybuffer",
      });
      if (wasmRes.status >= 400) throw new Error(`Gagal mengunduh WASM: HTTP ${wasmRes.status}`);
      cachedWasmBytes = wasmRes.data;
    }

    const fakeWindow = {
      location: { origin: this.siteUrl },
      localStorage: {
        getItem: (k) => (k === "app-main" ? JSON.stringify({ visitorId }) : null),
      },
    };

    let rt = null;
    let ha = null;
    let ho = null;
    let sa = 0;
    const dec = new TextDecoder("utf-8", { ignoreBOM: true, fatal: true });
    const enc = new TextEncoder();

    const memU8 = () => (!ha || ha.byteLength === 0 ? (ha = new Uint8Array(rt.memory.buffer)) : ha);
    const memDV = () =>
      !ho || ho.buffer.detached || ho.buffer !== rt.memory.buffer ? (ho = new DataView(rt.memory.buffer)) : ho;
    const readStr = (ptr, len) => dec.decode(memU8().subarray(ptr >>> 0, (ptr >>> 0) + len));
    const isNil = (v) => v == null;
    const addRef = (v) => {
      const idx = rt.__externref_table_alloc();
      rt.__wbindgen_export_2.set(idx, v);
      return idx;
    };
    const tryWrap = (fn, args) => {
      try {
        return fn.apply(null, args);
      } catch (err) {
        rt.__wbindgen_exn_store(addRef(err));
      }
    };
    const writeStr = (str, malloc, realloc) => {
      if (realloc === undefined) {
        const bytes = enc.encode(str);
        const ptr = malloc(bytes.length, 1) >>> 0;
        memU8().subarray(ptr, ptr + bytes.length).set(bytes);
        sa = bytes.length;
        return ptr;
      }
      let len = str.length;
      let ptr = malloc(len, 1) >>> 0;
      const u8 = memU8();
      let i = 0;
      for (; i < len; i++) {
        const c = str.charCodeAt(i);
        if (c > 127) break;
        u8[ptr + i] = c;
      }
      if (i !== len) {
        if (i !== 0) str = str.slice(i);
        ptr = realloc(ptr, len, (len = i + str.length * 3), 1) >>> 0;
        const slice = memU8().subarray(ptr + i, ptr + len);
        const res = enc.encodeInto(str, slice);
        i += res.written || 0;
        ptr = realloc(ptr, len, i, 1) >>> 0;
      }
      sa = i;
      return ptr;
    };

    const wbg = {
      __wbg_call_13410aac570ffff7: (...a) => tryWrap((fn, ctx) => fn.call(ctx), a),
      __wbg_getItem_9fc74b31b896f95a: (...a) =>
        tryWrap((outPtr, storage, kPtr, kLen) => {
          const val = storage.getItem(readStr(kPtr, kLen));
          const ptr = isNil(val) ? 0 : writeStr(val, rt.__wbindgen_malloc, rt.__wbindgen_realloc);
          const len = sa;
          memDV().setInt32(outPtr + 4, len, true);
          memDV().setInt32(outPtr + 0, ptr, true);
        }, a),
      __wbg_instanceof_Window_12d20d558ef92592: () => true,
      __wbg_localStorage_9330af8bf39365ba: (...a) =>
        tryWrap((w) => (isNil(w.localStorage) ? 0 : addRef(w.localStorage)), a),
      __wbg_location_92d89c32ae076cab: (w) => w.location,
      __wbg_log_6c7b5f4f00b8ce3f: () => {},
      __wbg_newnoargs_254190557c45b4ec: (ptr, len) => new Function(readStr(ptr, len)),
      __wbg_origin_00892013881c6e2b: (...a) =>
        tryWrap((outPtr, loc) => {
          const ptr = writeStr(loc.origin, rt.__wbindgen_malloc, rt.__wbindgen_realloc);
          memDV().setInt32(outPtr + 4, sa, true);
          memDV().setInt32(outPtr + 0, ptr, true);
        }, a),
      __wbg_static_accessor_GLOBAL_8921f820c2ce3f12: () => addRef(fakeWindow),
      __wbg_static_accessor_GLOBAL_THIS_f0a4409105898184: () => addRef(fakeWindow),
      __wbg_static_accessor_SELF_995b214ae681ff99: () => addRef(fakeWindow),
      __wbg_static_accessor_WINDOW_cde3890479c675ea: () => addRef(fakeWindow),
      __wbg_stringify_b98c93d0a190446a: (...a) => tryWrap((v) => JSON.stringify(v), a),
      __wbg_wbindgenisnull_f3037694abe4d97a: (v) => v === null,
      __wbg_wbindgenisobject_307a53c6bd97fbf8: (v) => typeof v === "object" && v !== null,
      __wbg_wbindgenisstring_d4fa939789f003b0: (v) => typeof v === "string",
      __wbg_wbindgenisundefined_c4b71d073b92f3c5: (v) => v === undefined,
      __wbg_wbindgenstringget_0f16a6ddddef376f: (outPtr, val) => {
        const s = typeof val === "string" ? val : undefined;
        let ptr = 0;
        let len = 0;
        if (!isNil(s)) {
          ptr = writeStr(s, rt.__wbindgen_malloc, rt.__wbindgen_realloc);
          len = sa;
        }
        memDV().setInt32(outPtr + 4, len, true);
        memDV().setInt32(outPtr + 0, ptr, true);
      },
      __wbg_wbindgenthrow_451ec1a8469d7eb6: (ptr, len) => {
        throw new Error(readStr(ptr, len));
      },
      __wbindgen_cast_2241b6af4c4b2941: (ptr, len) => readStr(ptr, len),
      __wbindgen_init_externref_table: () => {
        const tbl = rt.__wbindgen_export_2;
        const base = tbl.grow(4);
        tbl.set(0, undefined);
        tbl.set(base + 0, undefined);
        tbl.set(base + 1, null);
        tbl.set(base + 2, true);
        tbl.set(base + 3, false);
      },
    };

    const { instance } = await WebAssembly.instantiate(cachedWasmBytes, { wbg });
    rt = instance.exports;
    if (rt.__wbindgen_start) rt.__wbindgen_start();

    const sign = (body) => {
      const ts = `${BigInt(Date.now()) * 1000000n}`;
      const ptr = writeStr(ts, rt.__wbindgen_malloc, rt.__wbindgen_realloc);
      const res = rt.get_signs(body, ptr, sa);
      try {
        return JSON.parse(readStr(res[0], res[1]));
      } finally {
        rt.__wbindgen_free(res[0], res[1], 1);
      }
    };

    wasmCtx = { visitorId, sign };
    return wasmCtx;
  }

  async _proxiedRequest(targetUrl, { method = "GET", headers = {}, body = null, proxy = null, timeoutMs = 30_000 } = {}) {
    if (!proxy) {
      const res = await this.client({
        method,
        url: targetUrl,
        headers,
        data: body,
        timeout: timeoutMs,
      });
      return {
        status: res.status,
        data: res.data,
      };
    }

    const u = new URL(targetUrl);
    const isHttps = u.protocol === "https:";
    const targetPort = Number(u.port || (isHttps ? 443 : 80));
    const auth = proxy.user ? `Basic ${Buffer.from(`${proxy.user}:${proxy.pass}`).toString("base64")}` : null;

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Proxy request timeout")), timeoutMs);
      const connectHeaders = { Host: `${u.hostname}:${targetPort}` };
      if (auth) connectHeaders["Proxy-Authorization"] = auth;

      const connReq = http.request({
        host: proxy.host,
        port: proxy.port,
        method: "CONNECT",
        path: `${u.hostname}:${targetPort}`,
        headers: connectHeaders,
      });

      connReq.on("connect", (res, socket) => {
        if (res.statusCode !== 200) {
          clearTimeout(timer);
          socket.destroy();
          return reject(new Error(`Proxy CONNECT failed: ${res.statusCode}`));
        }

        const sendHttp = (transportSocket) => {
          const reqHeaders = { ...headers, Host: u.host };
          const bufBody = body == null ? null : Buffer.isBuffer(body) ? body : Buffer.from(String(body));
          if (bufBody && !reqHeaders["Content-Length"] && !reqHeaders["content-length"]) {
            reqHeaders["Content-Length"] = String(bufBody.length);
          }
          const mod = isHttps ? https : http;
          const req = mod.request(
            {
              hostname: u.hostname,
              port: targetPort,
              path: u.pathname + u.search,
              method,
              headers: reqHeaders,
              createConnection: () => transportSocket,
            },
            (resp) => {
              const chunks = [];
              resp.on("data", (c) => chunks.push(c));
              resp.on("end", () => {
                clearTimeout(timer);
                const text = Buffer.concat(chunks).toString("utf8");
                let parsed = text;
                try {
                  parsed = JSON.parse(text);
                } catch {}
                resolve({ status: resp.statusCode, data: parsed });
              });
            }
          );
          req.on("error", (err) => {
            clearTimeout(timer);
            reject(err);
          });
          if (bufBody) req.write(bufBody);
          req.end();
        };

        if (isHttps) {
          const tlsSock = tls.connect({ socket, servername: u.hostname }, () => sendHttp(tlsSock));
          tlsSock.on("error", (err) => {
            clearTimeout(timer);
            reject(err);
          });
        } else {
          sendHttp(socket);
        }
      });

      connReq.on("error", (err) => {
        clearTimeout(timer);
        reject(err);
      });
      connReq.end();
    });
  }

  async _post(endpoint, body = {}) {
    const proxy = await this._ensureProxy(false);
    const ctx = await this._initWasm(this.visitorId);
    const { sign, timestamp } = ctx.sign(body);
    const headers = {
      "Content-Type": "application/json",
      Site: "www.easemate.ai",
      Lang: "en",
      Language: "en",
      "client-type": "web",
      "client-name": "chatpdf",
      "product-code": PRODUCT_CODE,
      "device-identifier": this.visitorId,
      "device-uuid": this.visitorId,
      "device-type": "web",
      "device-platform": "Linux",
      sign: String(sign),
      timestamp: String(timestamp),
      Origin: this.siteUrl,
      Referer: `${this.siteUrl}/`,
    };
    if (this.identityId) headers["identity-id"] = this.identityId;

    const res = await this._proxiedRequest(`${this.base}${endpoint}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      proxy,
    });

    const json = res.data;
    if (!json || typeof json !== "object" || json.code !== 200) {
      const err = new Error(
        `API ${endpoint} error ${json?.code ?? res.status}: ${json?.message || JSON.stringify(json)}`
      );
      err.code = json?.code;
      throw err;
    }
    return json.data;
  }

  async _ensureIdentity() {
    if (this.identityId) return this.identityId;
    const data = await this._post("/api2/task/identity_id", {});
    this.identityId = data?.identity_id || data;
    return this.identityId;
  }

  async _resolveImage(input) {
    if (!input) throw new Error("Parameter 'image' (atau 'url') wajib diisi.");
    if (Buffer.isBuffer(input)) {
      return { buf: input, origName: "image.png" };
    }
    if (typeof input === "string") {
      const trimmed = input.trim();
      if (trimmed.startsWith("data:")) {
        const mimeMatch = trimmed.match(/^data:image\/([a-z0-9+.-]+);base64,/i);
        const ext = mimeMatch?.[1]?.replace("jpeg", "jpg") || "png";
        const b64 = trimmed.split(",")[1] || "";
        return { buf: Buffer.from(b64, "base64"), origName: `image.${ext}` };
      }
      if (/^https?:\/\//i.test(trimmed)) {
        const r = await this.client.get(trimmed, { responseType: "arraybuffer" });
        if (r.status >= 400) throw new Error(`Gagal mengunduh gambar input: HTTP ${r.status}`);
        const origName = path.basename(new URL(trimmed).pathname) || "image.png";
        return { buf: Buffer.from(r.data), origName };
      }
      return { buf: Buffer.from(trimmed, "base64"), origName: "image.png" };
    }
    throw new Error("Format gambar input tidak didukung.");
  }

  async _uploadImage(input) {
    await this._ensureIdentity();
    const { buf, origName } = await this._resolveImage(input);
    const ext = (path.extname(origName).replace(".", "") || "png").toLowerCase();
    const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
    const key = `upload/${this.visitorId}/${sha256}_${Date.now()}.${ext}`;

    const up = await this._post("/api2/task/query_upload_url", { key, value: sha256 });
    if (up.upload_url && up.action === 0) {
      const mime = ext === "jpg" || ext === "jpeg" ? "image/jpeg" : ext === "webp" ? "image/webp" : "image/png";
      const putRes = await this.client.put(up.upload_url, buf, {
        headers: { "Content-Type": mime },
        maxBodyLength: Infinity,
      });
      if (putRes.status >= 400) throw new Error(`S3 upload failed: HTTP ${putRes.status}`);
    }

    return {
      img_info: {
        s3_name: key,
        s3_url: up.download_url,
        size: buf.length,
        origin_name: origName,
      },
    };
  }

  async _pollResult(taskId, taskType, timeoutMs = 120_000) {
    await this._ensureIdentity();
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const res = await this._post("/api2/async/query_generate_image", {
        taskId,
        task_type: taskType,
      });
      if (res.status === "SUCCESS") {
        let finalUrl = res.url;
        try {
          const signed = await this._post("/api2/task/url_sign", { key: res.url });
          if (signed?.url) finalUrl = signed.url;
        } catch {}
        return { taskId, task_type: taskType, status: res.status, url: finalUrl };
      }
      if (res.status === "FAILED") {
        throw new Error(res.msg || "Image generation failed");
      }
      await sleep(2500);
    }
    throw new Error("Timed out waiting for image generation");
  }

  async _withProxyRetry(fn, maxTries = 6) {
    let lastErr;
    for (let i = 0; i < maxTries; i++) {
      try {
        return await fn();
      } catch (err) {
        lastErr = err;
        const retryable = !this.useProxy
          ? false
          : err?.code === 6101 || /Proxy|timeout|ECONNRESET|ETIMEDOUT|socket/i.test(err?.message || "");
        if (!retryable || i === maxTries - 1) throw err;
        console.log(`[NanoBanana] Rotasi proxy percobaan #${i + 1}...`);
        await this._ensureProxy(true);
      }
    }
    throw lastErr;
  }

  async text2img({ prompt = "", q = "", model = "nano-banana", aspect_ratio = "1:1", aspectRatio, quality = "1K" } = {}) {
    console.log("[NanoBanana] Menjalankan 'text2img'...");
    try {
      const textPrompt = String(prompt || q || "").trim();
      if (!textPrompt) throw new Error("Parameter 'prompt' wajib diisi.");

      const modelId = typeof model === "number" ? model : MODELS[model] || MODELS["nano-banana"];
      const ratio = aspectRatio || aspect_ratio || "1:1";

      const result = await this._withProxyRetry(async () => {
        await this._ensureIdentity();
        const task = await this._post("/api2/async/create_generate_image", {
          model_id: modelId,
          operation_info: { id: 419, operation: "IMAGE_GENERATION" },
          object_info: [],
          parameters: JSON.stringify({ prompt: textPrompt, aspectRatio: ratio, quality }),
        });
        return this._pollResult(task.taskId, task.task_type);
      });

      return { status: true, result: this._snake(result) };
    } catch (e) {
      console.error("[NanoBanana][ERR] text2img:", e.message);
      return { status: false, result: e.message };
    }
  }

  async editimg({
    image = "",
    url = "",
    img = "",
    prompt = "",
    q = "",
    model = "nano-banana",
    aspect_ratio = "1:1",
    aspectRatio,
    quality = "1K",
  } = {}) {
    console.log("[NanoBanana] Menjalankan 'editimg'...");
    try {
      const textPrompt = String(prompt || q || "").trim();
      if (!textPrompt) throw new Error("Parameter 'prompt' wajib diisi.");

      const imgInput = image || url || img;
      if (!imgInput) throw new Error("Parameter 'image' (atau 'url') wajib diisi.");

      const modelId = typeof model === "number" ? model : MODELS[model] || MODELS["nano-banana"];
      const ratio = aspectRatio || aspect_ratio || "1:1";

      const result = await this._withProxyRetry(async () => {
        await this._ensureIdentity();
        const imgObj = await this._uploadImage(imgInput);
        const task = await this._post("/api2/async/create_generate_image", {
          model_id: modelId,
          operation_info: { id: 419, operation: "IMAGE_GENERATION" },
          object_info: [imgObj],
          parameters: JSON.stringify({ prompt: textPrompt, aspectRatio: ratio, quality }),
        });
        return this._pollResult(task.taskId, task.task_type);
      });

      return { status: true, result: this._snake(result) };
    } catch (e) {
      console.error("[NanoBanana][ERR] editimg:", e.message);
      return { status: false, result: e.message };
    }
  }

  models() {
    return {
      status: true,
      result: MODELS,
    };
  }
}

export default {
  name: "nanobanana",
  aliases: ["/api/ai/nano_banana","/api/ai/nanobanana"],
  description: "EaseMate Nano Banana AI Image Generator & Editor (sumber: easemate.ai)",
  category: "ai",
  example: "/api/ai/nano-banana/v74?action=text2img&prompt=cute+yellow+banana+wearing+sunglasses",
  required: ["action"],
  options: {
    action: ["text2img", "editimg", "models"],
    model: Object.keys(MODELS),
  },
  methods: ["GET", "POST"],
  path: "/api/ai/nano-banana/v74",
  async execute({ action, req, res, ...params }) {
    const valid = ["text2img", "editimg", "models"];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const useProxy =
      params.use_proxy === undefined ? true : String(params.use_proxy).trim().toLowerCase() !== "false";

    const api = new NanoBanana({
      useProxy,
      proxyUrl: params.proxy_url || PROXY_API_URL,
      proxy: params.proxy || null,
    });

    try {
      let response;
      switch (action) {
        case "text2img":
          response = await api.text2img(params);
          break;
        case "editimg": {
          const fileBuffer = req?.file?.buffer || null;
          response = await api.editimg({
            ...params,
            image: fileBuffer || params.image || params.url || params.img,
          });
          break;
        }
        case "models":
          response = api.models();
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