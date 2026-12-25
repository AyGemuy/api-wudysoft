/**
 * zawa-hd: satu file, seperti API lain. Klien Meitu diadaptasi dari proyek zawa-hd (MIT, Copyright (c) 2026 Nixel).
 */
import crypto from "node:crypto";

var SECRETS = {
  "6363893335161044992": "Emgp*Euwy+$f8#bT",
  "6184556760494309377": "aTq3qEh_1ILmsPIt",
  "6184556633574670337": "qsF=+BcElEWFulmW",
};
var SIG_VERSION = "1.2";
function secretFor(clientId) {
  return Object.prototype.hasOwnProperty.call(SECRETS, String(clientId)) ? SECRETS[String(clientId)] : "";
}

function md5NibbleSwapHex(buf) {
  const d = crypto.createHash("md5").update(buf).digest();
  let out = "";
  for (const b of d) {
    out += (b & 15).toString(16) + (b >> 4).toString(16);
  }
  return out;
}
function pathOf(urlPath) {
  let p = urlPath || "";
  if (p.startsWith("/v")) {
    const i = p.indexOf("/", 2);
    p = i !== -1 ? p.slice(i + 1) : p;
  } else if (p.startsWith("/")) {
    p = p.slice(1);
  }
  return p;
}
function sign(path, values, clientId, tsMs) {
  const ts = tsMs == null ? Date.now() : tsMs;
  const parts = [Buffer.from(path, "utf8")];
  for (const v of values.map(String).slice().sort()) {
    parts.push(Buffer.from(v, "utf8"));
  }
  parts.push(Buffer.from(secretFor(clientId), "utf8"));
  parts.push(Buffer.from(String(ts), "ascii"));
  const sig = md5NibbleSwapHex(Buffer.concat(parts));
  return { sig, sigTime: String(ts), sigVersion: SIG_VERSION };
}
function signedParams(urlPath, params, clientId, opts = {}) {
  const values = params.map(([, v]) => String(v));
  if (opts.token) values.unshift(opts.token);
  const { sig, sigTime, sigVersion } = sign(pathOf(urlPath), values, clientId, opts.tsMs);
  return params.concat([
    ["sig", sig],
    ["sigTime", sigTime],
    ["sigVersion", sigVersion],
  ]);
}

var DEFAULT_BASE = "https://api.posters.meitu.com";
var SIGN_ID = "6184556633574670337";
var APP_ID = "178";
var APP_VERSION = "3.1.0";
var UA = `MTSJS-MTXX/${APP_VERSION}`;
var PosterClient = class {
  constructor(opts = {}) {
    this.base = (opts.base || DEFAULT_BASE).replace(/\/+$/, "");
    this.signId = opts.signId || SIGN_ID;
    this.accessToken = opts.accessToken || null;
    this.gnumToken = opts.gnumToken || null;
    this.abInfo = opts.abInfo || null;
    this.uid = opts.uid || "";
    this.timeout = opts.timeout || 3e4;
    this.ua = opts.ua || UA;
    this.onRequest = opts.onRequest;
  }
  headers() {
    const h = {
      "User-Agent": this.ua,
      "MT-User-Agent": this.ua,
      "App-Id": APP_ID,
      "Client-Ogroupid": "0",
      "Client-OID": "0",
      "x-mtcc-client": JSON.stringify({ uid: this.uid }),
    };
    if (this.accessToken) h["Access-Token"] = this.accessToken;
    if (this.gnumToken) h["Gnum-Token"] = this.gnumToken;
    if (this.abInfo) h.ab_info = this.abInfo;
    return h;
  }
  async _send(method, path, params) {
    const signed = signedParams(
      "/" + path.replace(/^\//, ""),
      params,
      this.signId,
      this.accessToken ? { token: this.accessToken } : {}
    );
    const qs = new URLSearchParams(signed).toString();
    const headers = this.headers();
    let url = `${this.base}/${path.replace(/^\//, "")}`;
    const init = { method, headers };
    if (method === "GET") {
      url += (url.includes("?") ? "&" : "?") + qs;
    } else {
      headers["Content-Type"] = "application/x-www-form-urlencoded";
      init.body = qs;
    }
    if (this.onRequest) this.onRequest({ method, url, body: init.body });
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), this.timeout);
    init.signal = ctrl.signal;
    try {
      const res = await fetch(url, init);
      const text = await res.text();
      return { status: res.status, body: text };
    } finally {
      clearTimeout(timer);
    }
  }
  get(path, params = []) {
    return this._send("GET", path, params);
  }
  post(path, params = []) {
    return this._send("POST", path, params);
  }
  // --- cloud image endpoints, straight from the app's RestService (wx1) ---
  /**
   * `matting/image_restoration.json` — the 变清晰 ("make clear") family, i.e. the
   * HD / Ultra HD / UHD AI enhancer. Mirrors ClarityNewTask.getSeg() + createTask:
   * `with_algorithm` selects the gear and the parameter object carries the rest.
   *
   * @param {string} algorithm 'clearness_high' | 'clearness' | 'clearness_portrait' | 'ai_super_clear'
   * @param {string} imageUrl
   * @param {{width?: number, height?: number, png?: boolean, ticket?: string}} [opts]
   */
  enhance(algorithm, imageUrl, opts = {}) {
    const uhd = algorithm === "ai_super_clear";
    const irMode =
      algorithm === "clearness_high"
        ? 0
        : algorithm === "clearness"
          ? 3
          : algorithm === "clearness_portrait"
            ? 4
            : null;
    const parameter = {
      rsp_media_type: "url",
      ir_mode: irMode,
      save_photo_format: opts.png ? 2 : 1,
      // only the AI gear sets these, and it also needs the source dimensions
      ...(uhd ? { create_value: 100, resemblance_value: 80, custom_size_flag: 1, hdr_value: 0 } : {}),
      ...(algorithm === "clearness_portrait" ? { use_hd_face_opt: 1 } : {}),
    };
    const fields = [
      ["with_algorithm", algorithm],
      ["params", JSON.stringify({ parameter, media_info_list: mediaInfo(imageUrl, opts) })],
      ["ticket", opts.ticket || ""],
      ["transfer_id", opts.transferId || ""],
    ];
    if (uhd && opts.width != null && opts.height != null) {
      fields.push(["origin_img_width", String(opts.width)]);
      fields.push(["origin_img_height", String(opts.height)]);
    }
    return this.post("matting/image_restoration.json", fields);
  }
  /**
   * `matting/imagesr.json` — 无损改尺寸 (lossless resize / super resolution).
   * Mirrors MagnificationTask.createTask(). `sr_size_w/h` is the target size;
   * `max_width/max_height` cap it; `isDownScaling` picks the other endpoint.
   */
  magnification(imageUrl, opts = {}) {
    const parameter = {
      rsp_media_type: "url",
      ir_mode: opts.irMode == null ? 0 : opts.irMode,
      sr_mode: opts.srMode == null ? 2 : opts.srMode,
      max_width: opts.maxWidth == null ? 8e3 : opts.maxWidth,
      max_height: opts.maxHeight == null ? 8e3 : opts.maxHeight,
      sr_size_w: opts.width,
      sr_size_h: opts.height,
      save_photo_format: opts.png ? 2 : 1,
    };
    return this.post(opts.downscale ? "matting/dldownscaling.json" : "matting/imagesr.json", [
      ["with_method", "async"],
      ["params", JSON.stringify({ parameter, media_info_list: mediaInfo(imageUrl, opts) })],
    ]);
  }
  /**
   * `matting/eraser_watermark.json` — automatic text / watermark removal.
   * Mirrors DivisionTextWatermarkTask. With `automatic: true` the server detects
   * the text itself and answers with the inpainted image; with `automatic: false`
   * the answer is the detection mask (that is what the app shows as a preview).
   */
  removeText(imageUrl, opts = {}) {
    const parameter = {
      rsp_media_type: opts.rspMediaType || "url",
      requester: opts.requester || "design_studio_app",
      target: opts.target || "text",
      // 'text' | 'watermark'
      automatic: opts.automatic !== false,
      dilated: opts.dilated !== false,
      return_translucent: !!opts.returnTranslucent,
      rgb_mask: !!opts.rgbMask,
    };
    return this.post("matting/eraser_watermark.json", [
      ["params", JSON.stringify({ parameter, media_info_list: mediaInfo(imageUrl, opts) })],
    ]);
  }
  /**
   * `matting/sod.json` — background removal / cutout. The answer is immediate
   * (no polling): an RGBA PNG whose alpha is the foreground mask.
   *
   * Mirrors CutoutTask.detectImage: body field `sod` carries the CutoutMediaInfo
   * (`media_info_list` + `parameter`). `sod_2c` is the second variant the app
   * falls back to when its feature switch is on.
   *
   * @param {string} imageUrl
   * @param {{modelType?: number, nMask?: boolean, rspMediaType?: string}} [opts]
   */
  cutout(imageUrl, opts = {}) {
    const parameter = {
      rsp_media_type: opts.rspMediaType || "png",
      nMask: opts.nMask !== false,
      exist_salient: false,
    };
    if (opts.modelType != null) parameter.model_type = opts.modelType;
    const sod = JSON.stringify({ media_info_list: mediaInfo(imageUrl, opts), parameter });
    return this.post(opts.variant === "2c" ? "matting/sod_2c.json" : "matting/sod.json", [["sod", sod]]);
  }
  /**
   * `matting/logo_seg.json` — logo detection / removal.
   * Mirrors DivisionLogoTask: SmartRemoverReq with a LogoSegParameter whose
   * defaults are the app's own (requester "design_studio", task "logo_seg").
   *
   * `inpaint: true` (default) returns the photo with the logo painted out and
   * the detection boxes in `parameter.detected_boxes`; `inpaint: false` returns
   * the binary mask. The task queues slowly — minutes, not seconds.
   */
  logoRemoval(imageUrl, opts = {}) {
    const parameter = {
      inpaint: opts.inpaint !== false,
      requester: opts.requester || "design_studio",
      task: opts.task || "logo_seg",
      userboxes: opts.userboxes || [],
      rsp_media_type: opts.rspMediaType || "url",
    };
    return this.post("matting/logo_seg.json", [
      ["params", JSON.stringify({ parameter, media_info_list: mediaInfo(imageUrl, opts) })],
    ]);
  }
  /**
   * `matting/pet_ins_seg.json` — subject / passerby segmentation mask.
   * Mirrors DivisionPassersTask. The app sends `zhuti-luren-ins-box: 1`; the
   * merge flag comes along when it wants the merged mask.
   */
  subjectMask(imageUrl, opts = {}) {
    const parameter = {
      rsp_media_type: "url",
      "zhuti-luren-ins-box": 1,
      ...(opts.merge === false ? {} : { "zhuti-luren-merge": 1 }),
    };
    return this.post("matting/pet_ins_seg.json", [
      ["params", JSON.stringify({ parameter, media_info_list: mediaInfo(imageUrl, opts) })],
    ]);
  }
  /** Poll a task created by any of the above. */
  query(msgId, func = null) {
    const p = [["msg_id", msgId]];
    if (func != null) p.push(["func", func]);
    return this.get("matting/query.json", p);
  }
};
function mediaInfo(url, opts = {}) {
  const profiles = { media_data_type: "url" };
  if (opts.width != null) profiles.media_data_width = opts.width;
  if (opts.height != null) profiles.media_data_height = opts.height;
  if (opts.size != null) profiles.media_data_size = opts.size;
  return [{ media_data: url, media_profiles: profiles }];
}

var ENHANCE_GEARS = {
  hd: "clearness_high",
  // 高清
  ultra: "clearness",
  // 超清
  portrait: "clearness_portrait",
  // 人像增强
  uhd: "ai_super_clear",
  // UHD / 画质增强 AI
};

import crypto2 from "node:crypto";
var STRATEGY_HOSTS = ["https://strategy.app.meitudata.com/", "https://strategy-secondary.app.meituyun.com/"];
var UPLOAD_SIGN_ID = "6184556760494309377";
var MODULE = "vesdk";
var VIDEO_TYPE = "vesdk-wink-video";
var PHOTO_TYPE = "vesdk-wink-photo";
function defaultSuffix(file, type) {
  const m = file && String(file).match(/\.([A-Za-z0-9]+)$/);
  if (m) return m[1].toLowerCase();
  return type === PHOTO_TYPE ? "jpg" : "mp4";
}
function guessMime(file) {
  return /^.*\.(jpg|jpeg)$/i.test(String(file))
    ? "image/jpeg"
    : /^.*\.png$/i.test(String(file))
      ? "image/png"
      : /^.*\.webp$/i.test(String(file))
        ? "image/webp"
        : /^.*\.(mov)$/i.test(String(file))
          ? "video/quicktime"
          : /^.*\.(webm)$/i.test(String(file))
            ? "video/webm"
            : /^.*\.(mp4|m4v)$/i.test(String(file))
              ? "video/mp4"
              : "application/octet-stream";
}
function multipart(fields, fileField, filename, mime, data) {
  const boundary = "----wink" + crypto2.randomBytes(12).toString("hex");
  const parts = [];
  for (const [k, v] of Object.entries(fields)) {
    parts.push(
      Buffer.from(
        `--${boundary}\r
Content-Disposition: form-data; name="${k}"\r
\r
${v}\r
`
      )
    );
  }
  parts.push(
    Buffer.from(
      `--${boundary}\r
Content-Disposition: form-data; name="${fileField}"; filename="${filename}"\r
Content-Type: ${mime}\r
\r
`
    )
  );
  parts.push(Buffer.isBuffer(data) ? data : Buffer.from(data));
  parts.push(
    Buffer.from(`\r
--${boundary}--\r
`)
  );
  return { body: Buffer.concat(parts), contentType: `multipart/form-data; boundary=${boundary}` };
}
async function requestPolicy(opts = {}) {
  const type = opts.type || VIDEO_TYPE;
  const file = opts.filename;
  const params = [
    ["app", MODULE],
    ["type", type],
    ["count", "1"],
    ["version", "1.2.0.9"],
    ["app_version", opts.appVersion || "3.22.5"],
    ["support_s3_upload", "true"],
    ["suffix", opts.suffix == null ? defaultSuffix(file, type) : opts.suffix],
    ["platform", "android"],
  ];
  const values = params.map(([, v]) => String(v));
  if (opts.accessToken) values.push(opts.accessToken);
  const { sig, sigTime, sigVersion } = sign("upload/policy", values, UPLOAD_SIGN_ID);
  const qs = new URLSearchParams(
    params.concat([
      ["sig", sig],
      ["sigTime", sigTime],
      ["sigVersion", sigVersion],
    ])
  ).toString();
  const hosts = opts.host ? [opts.host] : STRATEGY_HOSTS;
  let lastErr;
  for (const h of hosts) {
    try {
      const res = await fetch(h + "upload/policy?" + qs, { headers: { "User-Agent": "okhttp/4.12.0" } });
      const text = await res.text();
      const json = JSON.parse(text);
      if (Array.isArray(json) && json[0]) return json[0];
      lastErr = new Error("upload/policy: " + text);
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error("upload/policy failed");
}
async function uploadBuffer(data, opts = {}) {
  const policy = await requestPolicy(opts);
  const order = policy.order || ["qiniu"];
  const results = [];
  if (order.includes("qiniu") && policy.qiniu && opts.useOss !== true) {
    const qi = policy.qiniu;
    const { body, contentType } = multipart(
      { token: qi.token, key: qi.key },
      "file",
      opts.filename || "video.mp4",
      opts.mime || guessMime(opts.filename),
      data
    );
    const res = await fetch((qi.url || "https://up-qagw.meitudata.com") + "/", {
      method: "POST",
      headers: { "Content-Type": contentType, "User-Agent": "okhttp/4.12.0" },
      body,
    });
    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text };
    }
    if (json.url) return { url: json.url, storage: "qiniu", policy, response: json };
    results.push({ storage: "qiniu", status: res.status, response: json });
    throw new Error("qiniu upload failed: " + JSON.stringify(json).slice(0, 300));
  }
  const oss = policy.oss;
  if (oss && oss.credentials) {
    const date = /* @__PURE__ */ new Date().toISOString().replace(/[-:]|\.\d{3}/g, "");
    const dateShort = date.slice(0, 8);
    const host = (oss.url || "https://upload.meitudata.com").replace(/^https?:\/\//, "");
    const key = oss.key;
    const contentMd5 = crypto2.createHash("md5").update(data).digest("base64");
    const scope = `${dateShort}/${oss.region}/oss/aliyun_v4_request`;
    const canonicalHeaders = `content-md5:${contentMd5}
host:${host}
x-oss-date:${date}
x-oss-security-token:${oss.credentials.session_token}
`;
    const signedHeaders = "content-md5;host;x-oss-date;x-oss-security-token";
    const canonicalRequest = [
      "PUT",
      "/" + key,
      "",
      canonicalHeaders,
      signedHeaders,
      crypto2.createHash("sha256").update(data).digest("hex"),
    ].join("\n");
    const stringToSign = [
      "OSS4-HMAC-SHA256",
      date,
      scope,
      crypto2.createHash("sha256").update(canonicalRequest).digest("hex"),
    ].join("\n");
    const hmac = (k, s) => crypto2.createHmac("sha256", k).update(s).digest();
    const signingKey = hmac(
      hmac(hmac(hmac("aliyun_v4" + oss.credentials.secret_key, dateShort), oss.region), "oss"),
      "aliyun_v4_request"
    );
    const signature = crypto2.createHmac("sha256", signingKey).update(stringToSign).digest("hex");
    const authorization = `OSS4-HMAC-SHA256 Credential=${oss.credentials.access_key}/${scope}, Signature=${signature}`;
    const res = await fetch(`https://${host}/${key}`, {
      method: "PUT",
      headers: {
        "Content-MD5": contentMd5,
        "x-oss-date": date,
        "x-oss-security-token": oss.credentials.session_token,
        "x-oss-content-sha256": "UNSIGNED-PAYLOAD",
        Authorization: authorization,
      },
      body: data,
    });
    const text = await res.text();
    results.push({ storage: "oss", status: res.status, response: text.slice(0, 300) });
    if (res.ok) return { url: oss.access_url || `https://${host}/${key}`, storage: "oss", policy, response: text };
    throw new Error("oss upload failed: HTTP " + res.status + " " + text.slice(0, 300));
  }
  throw new Error("no upload provider available: " + JSON.stringify(order));
}

import dns from "node:dns/promises";
import net from "node:net";
import { imageSize } from "image-size";
var MAX_IMAGE = 15 * 1024 * 1024;
var MAX_VIDEO = 60 * 1024 * 1024;
var blocked = new net.BlockList();
for (const [ip, bits] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 3],
])
  blocked.addSubnet(ip, bits, "ipv4");
var global6 = new net.BlockList();
global6.addSubnet("2000::", 3, "ipv6");
var HttpError = class extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
};
async function assertPublic(raw) {
  let u;
  try {
    u = new URL(raw);
  } catch {
    throw new HttpError(400, "URL tidak valid");
  }
  if (!/^https?:$/.test(u.protocol)) throw new HttpError(400, "URL harus http/https");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  const list = await dns.lookup(host, { all: true }).catch(() => []);
  if (!list.length) throw new HttpError(400, "Host URL tidak ditemukan");
  for (const { address, family } of list) {
    const bad = family === 6 ? !global6.check(address, "ipv6") : blocked.check(address, "ipv4");
    if (bad) throw new HttpError(400, "URL menuju alamat internal tidak diizinkan");
  }
  return u;
}
async function download(url) {
  let target = url;
  for (let hop = 0; hop < 5; hop++) {
    const u = await assertPublic(target);
    const res = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(3e4) });
    const next = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && next) {
      target = new URL(next, u).href;
      continue;
    }
    if (!res.ok) throw new HttpError(400, `Gagal mengunduh sumber: HTTP ${res.status}`);
    const chunks = [];
    let size = 0;
    for await (const c of res.body) {
      size += c.length;
      if (size > MAX_VIDEO) throw new HttpError(413, "File terlalu besar (maks 60 MB)");
      chunks.push(c);
    }
    return Buffer.concat(chunks);
  }
  throw new HttpError(400, "Terlalu banyak redirect");
}
function sniff(b) {
  const at = (from, to) => b.toString("latin1", from, to);
  if (b[0] === 255 && b[1] === 216) return { ext: "jpg", mime: "image/jpeg", video: false };
  if (at(1, 4) === "PNG") return { ext: "png", mime: "image/png", video: false };
  if (at(0, 4) === "RIFF" && at(8, 12) === "WEBP") return { ext: "webp", mime: "image/webp", video: false };
  if (at(4, 8) === "ftyp") {
    const brand = at(8, 12);
    if (/^(heic|heix|mif1|avif)/.test(brand)) return null;
    return brand === "qt  "
      ? { ext: "mov", mime: "video/quicktime", video: true }
      : { ext: "mp4", mime: "video/mp4", video: true };
  }
  return null;
}
async function loadMedia(input) {
  if (typeof input !== "string" || !input.trim()) throw new HttpError(400, "Parameter 'url' atau 'image' diperlukan");
  const s = input.trim();
  const data = /^https?:\/\//i.test(s) ? await download(s) : Buffer.from(s.replace(/^data:[^,]*,/, ""), "base64");
  const kind = data.length > 12 ? sniff(data) : null;
  if (!kind) throw new HttpError(400, "Format tidak didukung (JPG, PNG, WEBP, MP4, MOV)");
  if (data.length > (kind.video ? MAX_VIDEO : MAX_IMAGE))
    throw new HttpError(413, `File terlalu besar (maks ${kind.video ? 60 : 15} MB)`);
  let width, height;
  if (!kind.video) {
    try {
      ({ width, height } = imageSize(data));
    } catch {
      throw new HttpError(400, "Gambar rusak / tidak terbaca");
    }
  }
  return { data, width, height, filename: `input.${kind.ext}`, ...kind };
}
async function waitUntil(check2, until, pollMs = 4e3) {
  while (Date.now() + pollMs < until) {
    await new Promise((r) => setTimeout(r, pollMs));
    const out = await check2().catch(() => null);
    if (out && out.status !== "processing") return out;
  }
  return { status: "processing" };
}
function waitSeconds(wait, fallback) {
  const n = wait === void 0 || wait === "" ? fallback : Number(wait);
  return Number.isFinite(n) ? Math.min(50, Math.max(0, n)) : fallback;
}
function reply(res, route, taskId, state) {
  if (state.status === "failed") return res.status(502).json({ ok: false, task_id: taskId, ...state });
  const out = { ok: true, task_id: taskId, ...state };
  if (state.status === "processing") out.check = `${route}?action=status&task_id=${encodeURIComponent(taskId)}`;
  return res.status(200).json(out);
}
var fail = (res, err) => res.status(err.status || 502).json({ ok: false, error: err.message || "Terjadi kesalahan" });

var ROUTE = "/api/tools/zawa-hd";
var PENDING = /* @__PURE__ */ new Set([0, 29901, 29902]);
var MAX_SIDE = 8e3;
export const config = { maxDuration: 60, api: { bodyParser: { sizeLimit: "20mb" } } };
async function check(client, taskId) {
  const json = JSON.parse((await client.query(taskId)).body);
  const r = json.data || {};
  if (r.error_code === 0 && r.media_info_list?.length) {
    const info = r.media_info_list[0];
    return { status: "done", result: info.media_data, profile: info.media_profiles || {} };
  }
  const code = r.error_code || json.error_code;
  if (code && !PENDING.has(code))
    return { status: "failed", error: `${code} ${r.error_msg || json.msg || json.error || ""}`.trim() };
  return { status: "processing" };
}
function targetSize(media, { width, height, scale }) {
  const num = (v) => (v === void 0 || v === "" ? 0 : Number(v));
  let w = num(width);
  let h = num(height);
  if (w && !h) h = Math.round((w * media.height) / media.width);
  if (h && !w) w = Math.round((h * media.width) / media.height);
  if (!w && !h) {
    const s = num(scale) || 2;
    w = Math.round(media.width * s);
    h = Math.round(media.height * s);
  }
  if (![w, h].every((v) => Number.isInteger(v) && v > 0 && v <= MAX_SIDE))
    throw new HttpError(400, `Ukuran hasil harus 1..${MAX_SIDE} px (cek width/height/scale)`);
  return { width: w, height: h };
}
export default {
  name: "zawa-hd",
  aliases: [],
  description: "Zawa / X-Design HD (Meitu): perjelas foto (gear hd|ultra|portrait|uhd) atau resize tanpa rusak",
  example: "?url=https://example.com/photo.jpg&gear=uhd",
  required: [],
  optional: ["url", "image", "gear", "width", "height", "scale", "png", "action", "task_id", "wait"],
  options: {
    action: ["enhance", "resize", "status"],
    gear: ["hd", "ultra", "portrait", "uhd"],
  },
  methods: ["GET", "POST"],
  limit: { limit: 30, windowMs: 6e4 },
  async execute({ res, action = "enhance", url, image, gear = "hd", width, height, scale, png, task_id, wait }) {
    const started = Date.now();
    try {
      const client = new PosterClient();
      if (action === "status") {
        if (!task_id) throw new HttpError(400, "Parameter 'task_id' diperlukan");
        return reply(res, ROUTE, String(task_id), await check(client, String(task_id)));
      }
      if (action !== "enhance" && action !== "resize")
        throw new HttpError(400, "action harus enhance | resize | status");
      if (action === "enhance" && !Object.hasOwn(ENHANCE_GEARS, gear))
        throw new HttpError(400, `gear harus ${Object.keys(ENHANCE_GEARS).join(" | ")}`);
      const media = await loadMedia(url || image);
      if (media.video) throw new HttpError(400, "Zawa HD hanya untuk foto; gunakan /api/tools/wink-hd untuk video");
      const size = action === "resize" ? targetSize(media, { width, height, scale }) : media;
      const up = await uploadBuffer(media.data, { type: PHOTO_TYPE, filename: media.filename, mime: media.mime });
      const opts = { width: size.width, height: size.height, png: png === true || /^(1|true)$/i.test(png || "") };
      const created =
        action === "resize"
          ? await client.magnification(up.url, opts)
          : await client.enhance(ENHANCE_GEARS[gear], up.url, opts);
      const body = JSON.parse(created.body);
      const taskId = body.data?.msg_id;
      if (!taskId)
        throw new HttpError(
          502,
          `Gagal membuat task: ${body.error_code || created.status} ${body.msg || body.error || ""}`
        );
      const until = started + waitSeconds(wait, 45) * 1e3;
      return reply(res, ROUTE, taskId, await waitUntil(() => check(client, taskId), until));
    } catch (err) {
      return fail(res, err);
    }
  },
};
