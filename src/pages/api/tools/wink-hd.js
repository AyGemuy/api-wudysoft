/**
 * wink-hd: satu file, seperti API lain. Klien Meitu diadaptasi dari proyek wink-hd (MIT, Copyright (c) 2026 Nixel).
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

var DEFAULT_BASE = "https://vesdk.meitu.com";
var SIGN_ID = "6363893335161044992";
var WEB_CLIENT_ID = "1189857476";
var UA = "okhttp/4.12.0";
function randomGid() {
  return String(Math.floor(1e9 + Math.random() * 9e9));
}
var COMMON = [
  ["version", "3.22.5"],
  ["vesdk_version", "7.11.4"],
  ["client_language", "zh_CN"],
  ["client_os", "14"],
  ["client_model", "Pixel 6"],
  ["client_network", "wifi"],
  ["client_channel_id", "official"],
  ["invoke_from", "1"],
];
var VesdkClient = class {
  constructor(opts = {}) {
    this.base = opts.base || DEFAULT_BASE;
    this.clientId = opts.clientId || WEB_CLIENT_ID;
    this.signId = opts.signId || SIGN_ID;
    this.token = opts.token || null;
    this.gid = opts.gid ? String(opts.gid) : randomGid();
    this.timeout = opts.timeout || 3e4;
  }
  setGid(gid) {
    this.gid = String(gid);
    return this;
  }
  // A Map dedupes keys so a caller param can override a default; the server's
  // signature check breaks on duplicate query parameters.
  _common(extra) {
    const m = /* @__PURE__ */ new Map();
    m.set("client_id", this.clientId);
    for (const [k, v] of COMMON) m.set(k, v);
    if (this.gid) m.set("gid", this.gid);
    m.set("client_timestamp", String(Date.now()));
    for (const [k, v] of extra || []) m.set(k, v);
    return [...m.entries()];
  }
  async _request(method, path, params) {
    const signed = signedParams(
      "/" + path.replace(/^\//, ""),
      params,
      this.signId,
      this.token ? { token: this.token } : {}
    );
    const qs = new URLSearchParams(signed).toString();
    const headers = {
      "User-Agent": UA,
      "MT-User-Agent": `mtxx-3.22.5-Pixel 6-android-14 VESDK/7.11.4 ${UA}`,
      Accept: "application/json",
    };
    if (this.token) headers["Access-Token"] = this.token;
    let url = `${this.base}/${path.replace(/^\//, "")}`;
    let init = { method, headers };
    if (method === "GET") {
      url += "?" + qs;
    } else {
      headers["Content-Type"] = "application/x-www-form-urlencoded";
      init.body = qs;
    }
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
  get(path, params) {
    return this._request("GET", path, this._common(params));
  }
  post(path, params) {
    return this._request("POST", path, this._common(params));
  }
  // Endpoints used here; see docs/05-api-reference.md for the Retrofit declarations.
  qualityInit() {
    return this.get("/meitu_ai/quality_init", []);
  }
  funcList() {
    return this.get("/subscribe/func_list", []);
  }
  onlineSwitch() {
    return this.get("/common/online_switch", []);
  }
  cloudPopupText(aiType) {
    return this.get("/meitu_ai/cloud_popup_text", [["ai_type", String(aiType)]]);
  }
  funcLimitBatchQuery(funcTypes, abCodes = "[]") {
    return this.post("/subscribe/func_limit_batch_query", [
      ["func_types", funcTypes],
      ["client_ab_codes", abCodes],
    ]);
  }
  query(msgId, invokeFrom = 1) {
    return this.get("/meitu_ai/query", [
      ["msg_id", msgId],
      ["invoke_from", String(invokeFrom)],
    ]);
  }
  // Poll many tasks at once; `msgIds` is comma separated.
  queryBatch(msgIds) {
    return this.post("/meitu_ai/query_batch", [["msg_ids", [].concat(msgIds).join(",")]]);
  }
  // Cloud task history/queue. `taskType` is the RequestCloudTaskListType value.
  taskList({ taskType = 0, taskTypes = "", cursor = "", withTaskGroup, switchValue } = {}) {
    const p = [
      ["task_type", String(taskType)],
      ["task_types", taskTypes],
      ["cursor", cursor],
    ];
    if (withTaskGroup != null) p.push(["with_task_group", String(withTaskGroup)]);
    if (switchValue != null) p.push(["extra_task_list_types_switch", String(switchValue)]);
    return this.get("/meitu_ai/task_list", p);
  }
  // Field semantics: docs/06-delivery.md.
  delivery(fields) {
    return this.post(
      "/meitu_ai/delivery",
      Object.entries(fields).filter(([, v]) => v != null)
    );
  }
};

var FEATURES = {
  "quality-hd": {
    type: "2",
    media: "photo",
    title: "Quality HD",
    module: "画质修复 / 高清",
    note: "2x photo upscale; 1024x1536 becomes 2048x3072",
    aliases: ["hd-photo", "upscale"],
  },
  "super-res": {
    type: "6",
    media: "photo",
    title: "Super resolution (photo)",
    module: "分辨率修复 / AI 超清",
    params: { sr_mode: "1" },
    gears: { "1080p": "1", "2k": "2", "4k": "3", "8k": "4" },
    note: "sr_mode picks the output size: 1080p, 2K, 4K or 8K long edge",
    aliases: ["super", "sr", "upscale-sr"],
  },
  "portrait-enhance": {
    type: "10",
    media: "photo",
    title: "Portrait enhance",
    module: "画质修复 / 人像增强",
    aliases: ["portrait"],
  },
  "color-enhance": {
    type: "11",
    media: "photo",
    title: "Color boost",
    module: "色彩增强",
    note: "returns a one-frame MP4 (H.264, 25 fps)",
    aliases: ["color-boost", "vivid"],
  },
  "color-unify": {
    type: "12",
    media: "photo",
    title: "Color unify",
    module: "色调统一",
    note: "upscales to about 3.3x while matching tone",
    aliases: ["white-balance", "tone-unify"],
  },
  "night-enhance": {
    type: "14",
    media: "photo",
    title: "Night enhance (medium)",
    module: "夜景提升 / 中档",
    aliases: ["night"],
  },
  denoise: {
    type: "8",
    media: "photo",
    title: "Denoise (low)",
    module: "噪点消除 / 低档",
    aliases: ["noise"],
  },
  "text-erase": {
    type: "15",
    media: "photo",
    title: "Text erase",
    module: "去水印 / 文字消除",
    aliases: ["subtitle-erase", "remove-text"],
  },
  "concert-restore": {
    type: "73",
    media: "photo",
    title: "Concert restore",
    module: "画质修复 / 演唱会修复",
  },
  "face-hd": {
    type: "90",
    media: "photo",
    title: "Face HD",
    module: "AI美容 / 面部超清",
    note: "returns a short MP4 on a photo input",
    aliases: ["face-super-res"],
  },
  "head-wrap": {
    type: "91",
    media: "photo",
    title: "Head wrap",
    module: "精致五官 / 头包脸",
  },
  "cinematic-photo": {
    type: "126",
    media: "photo",
    title: "Cinematic restore (photo)",
    module: "画质修复 / 影视级-图片",
  },
  "de-gray": {
    type: "124",
    media: "photo",
    title: "De-gray color adjust",
    module: "调色 / 去灰",
    note: "2x photo upscale",
  },
  "old-photo-restore": {
    type: "174",
    media: "photo",
    title: "Old photo restore",
    module: "老照片 / 老照片修复",
    aliases: ["old-photo", "restore-old", "de-scratch"],
  },
  "night-enhance-video": {
    type: "13",
    media: "video",
    title: "Night enhance (high)",
    module: "夜景提升 / 高档",
    aliases: ["night-video"],
  },
  "super-res-video": {
    type: "4",
    media: "video",
    title: "Super resolution 1080P (video)",
    module: "分辨率修复 / 1080P",
    params: { sr_mode: "1" },
    gears: { "1080p": "1" },
    aliases: ["super-video"],
  },
  "frame-interpolation": {
    type: "3",
    media: "video",
    title: "Frame interpolation",
    module: "视频补帧",
    aliases: ["frames", "interpolate"],
  },
  "color-enhance-video": {
    type: "9",
    media: "video",
    title: "Color boost (video)",
    module: "色彩增强",
    aliases: ["color-boost-video"],
  },
  "watermark-erase": {
    type: "5",
    media: "video",
    title: "Watermark erase",
    module: "去水印 / 一键去印",
    aliases: ["remove-watermark"],
  },
  "expand-video": {
    type: "36",
    media: "video",
    title: "AI expand (video)",
    module: "AI扩视频",
    aliases: ["outpaint-video", "ai-expand"],
  },
  cutout: {
    type: "44",
    media: "video",
    title: "Video cutout",
    module: "视频抠像 / 自动抠像",
    aliases: ["matting", "bg-remove"],
  },
};
var ALIASES = {};
for (const [key, f] of Object.entries(FEATURES)) {
  for (const a of f.aliases || []) ALIASES[a] = key;
}
function resolveFeature(name, opts = {}) {
  const key = ALIASES[name] || name;
  const f = FEATURES[key];
  if (!f) throw new Error(`unknown feature "${name}" (known: ${Object.keys(FEATURES).join(", ")})`);
  const params = Object.assign({}, f.params || {});
  if (opts.gear) {
    if (!f.gears) throw new Error(`feature "${key}" has no gears (${opts.gear})`);
    const v = f.gears[opts.gear];
    if (v == null) throw new Error(`unknown gear "${opts.gear}" for "${key}" (${Object.keys(f.gears).join(" | ")})`);
    params.sr_mode = v;
  }
  Object.assign(params, opts.params || {});
  return {
    key,
    type: String(f.type),
    video: f.media === "video",
    media: f.media,
    title: f.title,
    params,
  };
}
function applyFeature(opts = {}) {
  if (!opts.feature) return opts;
  const f = resolveFeature(opts.feature, { gear: opts.gear, params: opts.params });
  return Object.assign({}, opts, {
    scenario: "plain",
    type: String(f.type),
    video: f.media === "video",
    params: f.params,
  });
}

var OPERATION_TYPE = {
  quality: 1,
  super: 2,
  denoise: 3,
  color: 4,
  night: 5,
  frames: 6,
  shake: 7,
};
var LEVEL_POLLING = /* @__PURE__ */ new Map([
  ["quality:1:1", 1],
  ["quality:1:2", 11],
  ["quality:1:3", 13],
  ["quality:1:4", 54],
  ["quality:0:1", 2],
  ["quality:0:2", 12],
  ["quality:0:3", 24],
  ["super:1:1", 5],
  ["super:1:2", 5],
  ["super:1:3", 5],
  ["super:0:1", 6],
  ["super:0:2", 6],
  ["super:0:3", 6],
  ["denoise:1:1", 9],
  ["denoise:1:2", 9],
  ["denoise:1:3", 9],
  ["denoise:0:1", 10],
  ["denoise:0:2", 10],
  ["denoise:0:3", 10],
  ["color:1:1", 14],
  ["color:0:1", 15],
  ["night:1:1", 19],
  ["night:1:2", 19],
  ["night:0:1", 20],
  ["night:0:2", 20],
  ["frames:1:1", 4],
  ["shake:1:1", null],
  ["shake:1:2", null],
  ["shake:1:3", null],
]);
function aiRepairParam(kind, level, video, openDegree) {
  const p = {};
  if (kind === "quality" && video && level === 3) {
    if (openDegree != null) p.open_degree = openDegree;
  } else if (kind === "quality" && !video && [1, 2, 3].includes(level)) {
    p.return_ext = 1;
  } else if (kind === "super") {
    p.sr_mode = level === 1 ? 1 : level === 2 ? 2 : 3;
  } else if (kind === "denoise") {
    p.denoise_level = { 1: "low", 2: "median", 3: "high" }[level];
  } else if (kind === "night") {
    p.denoise_level = { 1: "low", 2: "median" }[level];
  }
  return p;
}
function buildOperations(ops, { video = true, openDegree = null, aiRepair = true } = {}) {
  const operationList = [];
  const params = {};
  for (const [kind, level] of ops) {
    operationList.push({ type: OPERATION_TYPE[kind], level });
    const key = LEVEL_POLLING.get(`${kind}:${video ? 1 : 0}:${level}`);
    if (key != null) params[String(key)] = aiRepairParam(kind, level, video, openDegree);
  }
  const out = { ext_params: JSON.stringify({ operationList }) };
  if (aiRepair) out.quality_ai_params = JSON.stringify(params);
  return out;
}
function buildDelivery(scenario, sourceUrl, opts = {}) {
  if (opts.feature) {
    opts = applyFeature(opts);
    scenario = opts.scenario;
  }
  if (scenario === "ai_repair") {
    const operations = opts.operations || [["quality", opts.level || 1]];
    const { quality_ai_params, ext_params } = buildOperations(operations, {
      video: opts.video !== false,
      openDegree: opts.openDegree,
    });
    return {
      type: opts.type || (opts.video === false ? "23" : "22"),
      source_url: sourceUrl,
      media_info: opts.mediaInfo || "{}",
      quality_ai_params,
      ext_params,
      j420_trans: opts.j420Trans == null ? "0" : String(opts.j420Trans),
    };
  }
  if (scenario === "pro") {
    const { ext_params } = buildOperations([["quality", opts.level || 1]], { video: true, aiRepair: false });
    return {
      type: opts.type || "124",
      source_url: sourceUrl,
      media_info: opts.mediaInfo || "{}",
      ext_params,
      j420_trans: opts.j420Trans == null ? "0" : String(opts.j420Trans),
    };
  }
  if (scenario === "plain") {
    if (!opts.type) throw new Error('scenario "plain" needs opts.type (the polling type)');
    const fields = {
      type: String(opts.type),
      source_url: sourceUrl,
      media_info: opts.mediaInfo || "{}",
      j420_trans: opts.j420Trans == null ? "0" : String(opts.j420Trans),
    };
    for (const [k, v] of Object.entries(opts.params || {})) if (v != null) fields[k] = String(v);
    return fields;
  }
  return {
    type: opts.type || "1",
    source_url: sourceUrl,
    media_info: opts.mediaInfo || "{}",
    open_degree: String(opts.openDegree == null ? 0 : opts.openDegree),
    j420_trans: "0",
  };
}

import crypto2 from "node:crypto";
var APP_KEY_HEX = "844506C7C008CF1B";
var RSA_KEY_B64 =
  "MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCIG21isWaUasAwETI38MyRC6mSW4iibBzBD08Pco3Kz/4f+bP39zLT7NACtVtQ3C1L20g99r2OStlcPrzWs76GnjR6ypsMNh8SxWI4w72IEuyF4yoaQKHYNmiQDApM8IlkPIdEN8NptVLNkKk5XyVj/cP/KCzRy0Ig4qbak5VFgQIDAQAB";
var APP_KEY_TEST_HEX = "9D035E4CECA879DB";
var RSA_KEY_TEST_B64 =
  "MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCc3UgZUuqsHpZQ4uburoqlemeDmgwowXdaAhBvmn0UhTfA+bwP4HnCuCgx6FOVDHroq0oyKShNX3/aspk+6tUQXQMG4EN0KGI1gG5TZCPTnup7Xt43jnjYDWAu2SpYcrcxmCm/4/PMcPB+9Rj7uc/4DSStHBbEqV4OnWmmEHscXQIDAQAB";
var APP_KEY = Buffer.from(APP_KEY_HEX, "hex");
var APP_KEY_TEST = Buffer.from(APP_KEY_TEST_HEX, "hex");
var RSA_PUB = crypto2.createPublicKey({
  key: Buffer.from(RSA_KEY_B64, "base64"),
  format: "der",
  type: "spki",
});
var RSA_PUB_TEST = crypto2.createPublicKey({
  key: Buffer.from(RSA_KEY_TEST_B64, "base64"),
  format: "der",
  type: "spki",
});
var ET_VERSION = 1;
var SDK_VERSION = "7.12.11";
function randomHex(n) {
  return crypto2.randomBytes(n).toString("hex");
}
function uuid() {
  return crypto2.randomUUID();
}
function frameHeader(ver, appKey, ts, md5, aesKey, rsaBlob) {
  const b = Buffer.alloc(2 + appKey.length + 8 + md5.length + aesKey.length + rsaBlob.length);
  let o = 0;
  b.writeUInt16BE(ver, o);
  o += 2;
  appKey.copy(b, o);
  o += appKey.length;
  b.writeBigUInt64BE(BigInt(ts), o);
  o += 8;
  md5.copy(b, o);
  o += md5.length;
  aesKey.copy(b, o);
  o += aesKey.length;
  rsaBlob.copy(b, o);
  return b;
}
function buildRequest(deviceInfo, opts = {}) {
  const aesKey = Buffer.from(randomHex(16), "hex");
  const aesIv = Buffer.from(randomHex(16), "hex");
  const json = Buffer.from(JSON.stringify(deviceInfo), "utf8");
  const cipher = crypto2.createCipheriv("aes-128-cbc", aesKey, aesIv);
  const aesBody = Buffer.concat([cipher.update(json), cipher.final()]);
  const ts = Date.now();
  const bodyForSign = Buffer.concat([Buffer.alloc(8), aesBody]);
  bodyForSign.writeBigUInt64BE(BigInt(ts), 0);
  const md5 = crypto2.createHash("md5").update(bodyForSign).digest();
  const rsaBlob = crypto2.publicEncrypt(
    { key: opts.test ? RSA_PUB_TEST : RSA_PUB, padding: crypto2.constants.RSA_PKCS1_PADDING },
    aesKey
  );
  const hdr = frameHeader(ET_VERSION, opts.test ? APP_KEY_TEST : APP_KEY, ts, md5, aesIv, rsaBlob);
  const total = 7 + hdr.length + aesBody.length;
  const head = Buffer.alloc(7);
  head.writeUInt8(4, 0);
  head.writeInt32BE(total, 1);
  head.writeInt16BE(hdr.length, 5);
  return { body: Buffer.concat([head, hdr, aesBody]), aesKey, aesIv };
}
function parseResponse(buf, aesKey, aesIv) {
  if (!buf || buf.length < 8) return { state: -1, raw: buf };
  const total = buf.readInt32BE(0);
  const s = buf.readInt16BE(4);
  const state = buf.readInt16BE(6);
  if (state !== 1 && state !== 2) return { state, raw: buf };
  let off = 8;
  const sig = buf.subarray(off, off + (s - 2));
  off += s - 2;
  const body = buf.subarray(off, off + (total - s - 6));
  let json = null;
  try {
    const d = crypto2.createDecipheriv("aes-128-cbc", aesKey, aesIv);
    json = JSON.parse(Buffer.concat([d.update(body), d.final()]).toString("utf8"));
  } catch (e) {
    json = { _decryptError: String(e), _len: body.length };
  }
  return { state, sig: sig.length, raw: buf, json };
}
function deviceRecord({ model = "Pixel 6", gUuid = null, deviceInitTime = "0" } = {}) {
  return {
    imei: "",
    iccid: "",
    android_id: randomHex(8),
    mac_addr: "",
    advertising_id: "",
    g_uuid: gUuid || guuid(),
    vaid: "",
    oaid: "",
    aaid: "",
    model,
    deviceInitTime,
  };
}
function guuid() {
  const u = uuid();
  let c = 4294967295;
  for (const ch of Buffer.from(("tatstm01" + u).toLowerCase(), "utf8")) {
    c ^= ch;
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (3988292384 & -(c & 1));
  }
  return "a0" + ((c ^ 4294967295) >>> 0).toString(16) + "-" + u;
}
function deviceInfoBlock({ model = "Pixel 6", brand = "Google", osVersion = "14", abis = "arm64-v8a" } = {}) {
  return {
    device_model: model,
    brand,
    os_type: "Android",
    os_version: osVersion,
    carrier: "",
    network: "wifi",
    cpu_processor: "",
    cpu_abis: `[${abis}]`,
  };
}
function deviceInfoJson(opts = {}) {
  return {
    gid: opts.gid || "",
    sdk_version: SDK_VERSION,
    // The app sends every key with an empty value, not an empty object.
    old_info: opts.oldInfo || emptyRecord(opts.oldModel || ""),
    current_info: deviceRecord(opts),
    device_info: deviceInfoBlock(opts),
    android_update_count: opts.androidUpdateCount == null ? "" : opts.androidUpdateCount,
  };
}
function emptyRecord(model = "") {
  return {
    imei: "",
    iccid: "",
    android_id: "",
    mac_addr: "",
    advertising_id: "",
    g_uuid: "",
    vaid: "",
    oaid: "",
    aaid: "",
    model,
    deviceInitTime: "",
  };
}
function refreshGidPayload(opts = {}) {
  const payload = deviceInfoJson(opts);
  payload.p_ver = 1;
  payload.old_token = opts.oldToken || "";
  return payload;
}
var HOSTS = ["https://gondar.meitustat.com", "https://gm.meiba.com", "https://gm.meitubase.com"];
async function mintGid(opts = {}) {
  for (const r of await refreshGid(opts)) {
    if (r.json && r.json.gid) {
      const info = r.json.tokenInfo || {};
      return { gid: String(r.json.gid), token: info.token || null, expires: info.expires || null };
    }
  }
  return null;
}
async function refreshGid(opts = {}) {
  return post(refreshGidPayload(opts), "/refresh_gid", opts);
}
async function post(json, path, opts = {}) {
  const { body, aesKey, aesIv } = buildRequest(json, opts);
  const hosts = opts.hosts || HOSTS;
  const results = [];
  for (const h of hosts) {
    const url = h.replace(/\/$/, "") + path;
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        // k7h.b() builds the POST with this media type
        body,
      });
      const buf = Buffer.from(await res.arrayBuffer());
      const parsed = parseResponse(buf, aesKey, aesIv);
      results.push({ url, status: res.status, ...parsed });
      if (parsed.state === 1 || parsed.state === 2) break;
    } catch (e) {
      results.push({ url, error: String(e) });
    }
  }
  return results;
}

var sleep = (ms) => new Promise((r) => setTimeout(r, ms));
var RETRY_DELAYS_MS = [1e3, 1e3, 1e3, 1e3, 1e3, 1e3, 1e3, 1e3, 1200, 1500, 2e3, 3e3, 5e3, 8e3, 12e3, 2e4, 3e4];
async function deliverWithRetry(client, fields, opts = {}) {
  const max = opts.retries == null ? RETRY_DELAYS_MS.length : opts.retries;
  let last = null;
  let renewed = false;
  let paced = 0;
  for (let attempt = 0; ; attempt++) {
    const d = await client.delivery(fields);
    let dj;
    try {
      dj = JSON.parse(d.body);
    } catch {
      dj = { meta: { code: -1, error: String(d.body).slice(0, 200) } };
    }
    const code = dj.meta && dj.meta.code;
    if (d.status === 200 && code === 0) return dj;
    last = dj.meta || dj;
    if (code === 1999) {
      if (!renewed && opts.renewGid !== false) {
        renewed = true;
        const minted = await mintGid();
        if (minted) client.setGid(minted.gid);
        else if (opts.rotateGid !== false) client.setGid(randomGid());
        if (opts.onProgress) opts.onProgress({ phase: "gid-renew", code, gid: client.gid });
        continue;
      }
      if (paced < max) {
        const base = RETRY_DELAYS_MS[Math.min(paced, RETRY_DELAYS_MS.length - 1)];
        const wait = Math.round(base * (0.85 + Math.random() * 0.3));
        if (opts.rotateGid !== false) client.setGid(randomGid());
        paced++;
        if (opts.onProgress)
          opts.onProgress({ phase: "delivery-retry", attempt: paced, code, waitMs: wait, gid: client.gid });
        await sleep(wait);
        continue;
      }
    }
    const hint = code === 1999 ? " (throttled: try later, or --gid <another number>)" : "";
    const err = new Error(`delivery failed: HTTP ${d.status} ${(last && last.error) || ""}${hint}`);
    err.response = dj;
    throw err;
  }
}

import fs from "node:fs";
function jpegSize(buf) {
  if (buf.length < 4 || buf[0] !== 255 || buf[1] !== 216) return null;
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 255) {
      i++;
      continue;
    }
    const marker = buf[i + 1];
    if (marker === 216 || marker === 1 || (marker >= 208 && marker <= 215)) {
      i += 2;
      continue;
    }
    const len = buf.readUInt16BE(i + 2);
    const isSof = marker >= 192 && marker <= 207 && marker !== 196 && marker !== 200 && marker !== 204;
    if (isSof) return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    if (marker === 218 || marker === 217) break;
    i += 2 + len;
  }
  return null;
}
function pngSize(buf) {
  if (buf.length < 24 || buf.readUInt32BE(0) !== 2303741511) return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}
function readBoxHeader(buf, pos, end) {
  if (pos + 8 > end) return null;
  let size = buf.readUInt32BE(pos);
  const type = buf.toString("ascii", pos + 4, pos + 8);
  let header = 8;
  if (size === 1) {
    if (pos + 16 > end) return null;
    size = Number(buf.readBigUInt64BE(pos + 8));
    header = 16;
  } else if (size === 0) {
    size = end - pos;
  }
  if (size < header || pos + size > end) return null;
  return { type, start: pos, size, header, end: pos + size };
}
var CONTAINERS = /* @__PURE__ */ new Set(["moov", "trak", "mdia", "minf", "stbl", "edts", "dinf", "udta"]);
function parseMp4(buf) {
  const root = readBoxHeader(buf, 0, Math.min(buf.length, 1 << 30));
  if (!root || root.type !== "ftyp") return null;
  let info = { timescale: 0, duration: 0, tracks: [], video: null };
  function walk(start, end) {
    let pos = start;
    while (pos + 8 <= end) {
      const b = readBoxHeader(buf, pos, end);
      if (!b) break;
      const body = b.start + b.header;
      const view = buf.subarray(0, b.end);
      if (b.type === "mvhd") {
        const v = view[body];
        if (v === 1) {
          info.timescale = view.readUInt32BE(body + 20);
          info.duration = Number(view.readBigUInt64BE(body + 24));
        } else {
          info.timescale = view.readUInt32BE(body + 12);
          info.duration = view.readUInt32BE(body + 16);
        }
      } else if (b.type === "tkhd") {
        const v = view[body];
        const off = v === 1 ? 88 : 76;
        const width = view.readUInt32BE(body + off) / 65536;
        const height = view.readUInt32BE(body + off + 4) / 65536;
        info.tracks.push({ width: Math.round(width), height: Math.round(height) });
      } else if (b.type === "hdlr") {
        const handler = view.toString("ascii", body + 8, body + 12);
        const tr = info.tracks[info.tracks.length - 1];
        if (tr) tr.handler = handler;
      } else if (b.type === "mdhd") {
        const v = view[body];
        const ts = v === 1 ? view.readUInt32BE(body + 20) : view.readUInt32BE(body + 12);
        const tr = info.tracks[info.tracks.length - 1];
        if (tr) tr.timescale = ts;
      } else if (b.type === "stts") {
        const entries = view.readUInt32BE(body + 4);
        if (entries > 0) {
          const delta = view.readUInt32BE(body + 12);
          const tr = info.tracks[info.tracks.length - 1];
          if (tr && delta > 0) tr.delta = delta;
        }
      } else if (b.type === "stsz") {
        const count = view.readUInt32BE(body + 8);
        const tr = info.tracks[info.tracks.length - 1];
        if (tr) tr.frames = count;
      }
      if (CONTAINERS.has(b.type)) walk(body, b.end);
      pos = b.end;
    }
  }
  walk(root.end, buf.length);
  const video = info.tracks.find((t) => t.handler === "vide");
  if (!video) return null;
  const durationMs = info.timescale > 0 ? Math.round((info.duration / info.timescale) * 1e3) : 0;
  let fps = 0;
  if (video.timescale > 0 && video.delta > 0) fps = video.timescale / video.delta;
  else if (video.frames > 0 && durationMs > 0) fps = video.frames / (durationMs / 1e3);
  return {
    width: video.width,
    height: video.height,
    duration: durationMs,
    fps: Math.round(fps * 1e3) / 1e3,
    frames: video.frames || 0,
  };
}
function inspectMedia(file) {
  const buf = Buffer.isBuffer(file) ? file : fs.readFileSync(file);
  const sized = jpegSize(buf) || pngSize(buf);
  if (sized) {
    return {
      kind: "photo",
      mime: jpegSize(buf) ? "image/jpeg" : "image/png",
      width: sized.width,
      height: sized.height,
      size: buf.length,
    };
  }
  const mp4 = parseMp4(buf);
  if (mp4) {
    return {
      kind: "video",
      mime: "video/mp4",
      width: mp4.width,
      height: mp4.height,
      size: buf.length,
      duration: mp4.duration,
      fps: mp4.fps,
      frames: mp4.frames,
      orientation_tag: 0,
    };
  }
  return { kind: null, width: 0, height: 0, size: buf.length };
}
function mediaFields(file, kind) {
  const m = inspectMedia(file);
  const fields = { width: String(m.width), height: String(m.height), size: String(m.size) };
  if (m.kind === "video" || kind === "video") {
    fields.duration = String(m.duration || 0);
    fields.fps = String(m.fps || 0);
    fields.frames = String(m.frames || 0);
    fields.orientation_tag = String(m.orientation_tag || 0);
  }
  return fields;
}

import crypto3 from "node:crypto";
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
  const boundary = "----wink" + crypto3.randomBytes(12).toString("hex");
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
    const contentMd5 = crypto3.createHash("md5").update(data).digest("base64");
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
      crypto3.createHash("sha256").update(data).digest("hex"),
    ].join("\n");
    const stringToSign = [
      "OSS4-HMAC-SHA256",
      date,
      scope,
      crypto3.createHash("sha256").update(canonicalRequest).digest("hex"),
    ].join("\n");
    const hmac = (k, s) => crypto3.createHmac("sha256", k).update(s).digest();
    const signingKey = hmac(
      hmac(hmac(hmac("aliyun_v4" + oss.credentials.secret_key, dateShort), oss.region), "oss"),
      "aliyun_v4_request"
    );
    const signature = crypto3.createHmac("sha256", signingKey).update(stringToSign).digest("hex");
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

var ROUTE = "/api/tools/wink-hd";
var ALLOWED = [
  "quality-hd",
  "super-res",
  "portrait-enhance",
  "face-hd",
  "old-photo-restore",
  "concert-restore",
  "cinematic-photo",
  "denoise",
  "night-enhance",
  "color-enhance",
  "color-unify",
  "de-gray",
  "super-res-video",
  "night-enhance-video",
  "color-enhance-video",
  "frame-interpolation",
];
var PENDING = /* @__PURE__ */ new Set([0, 29901]);
export const config = { maxDuration: 60, api: { bodyParser: { sizeLimit: "20mb" } } };
async function check(client, taskId) {
  const q = await client.query(taskId);
  const json = JSON.parse(q.body);
  const r = json.response || {};
  if (r.error_code === 0 && r.media_info_list?.length) {
    const info = r.media_info_list[0];
    return { status: "done", result: info.media_data, profile: info.media_profiles || {} };
  }
  if (r.error_code && !PENDING.has(r.error_code))
    return { status: "failed", error: `${r.error_code} ${r.error_msg || ""}`.trim() };
  if (json.meta?.code) return { status: "failed", error: json.meta.error || `code ${json.meta.code}` };
  return { status: "processing" };
}
function buildFields(media, sourceUrl, { feature, gear, level }) {
  if (!feature) {
    const max = media.video ? 4 : 3;
    const lv = level === void 0 || level === "" ? 1 : Number(level);
    if (!Number.isInteger(lv) || lv < 1 || lv > max) throw new HttpError(400, `level harus 1..${max}`);
    return buildDelivery("ai_repair", sourceUrl, { video: media.video, operations: [["quality", lv]] });
  }
  let f;
  try {
    f = resolveFeature(feature, { gear: gear || void 0 });
  } catch (e) {
    throw new HttpError(400, e.message);
  }
  if (!ALLOWED.includes(f.key)) throw new HttpError(400, `feature tidak tersedia: ${feature}`);
  if (f.video !== media.video) throw new HttpError(400, `feature '${f.key}' hanya untuk ${f.video ? "video" : "foto"}`);
  const info = media.video
    ? mediaFields(media.data, "video")
    : { width: String(media.width), height: String(media.height), size: String(media.data.length) };
  const opts = applyFeature({ feature: f.key, gear: gear || void 0 });
  return buildDelivery("plain", sourceUrl, { type: opts.type, params: { ...info, ...opts.params } });
}
export default {
  name: "wink-hd",
  aliases: [],
  description: "Wink HD (Meitu): perjelas foto & video. level 1-4 atau pilih feature; status via action=status",
  example: "?url=https://example.com/photo.jpg",
  required: [],
  optional: ["url", "image", "level", "feature", "gear", "action", "task_id", "wait"],
  options: {
    action: ["hd", "status", "features"],
    gear: ["1080p", "2k", "4k", "8k"],
  },
  methods: ["GET", "POST"],
  limit: { limit: 30, windowMs: 6e4 },
  async execute({ res, action = "hd", url, image, level, feature, gear, task_id, wait }) {
    const started = Date.now();
    try {
      if (action === "features")
        return {
          ok: true,
          features: ALLOWED.map((key) => ({
            key,
            media: FEATURES[key].media,
            title: FEATURES[key].title,
            gears: Object.keys(FEATURES[key].gears || {}),
          })),
        };
      const client = new VesdkClient({ gid: randomGid() });
      if (action === "status") {
        if (!task_id) throw new HttpError(400, "Parameter 'task_id' diperlukan");
        return reply(res, ROUTE, String(task_id), await check(client, String(task_id)));
      }
      if (action !== "hd") throw new HttpError(400, "action harus hd | status | features");
      const media = await loadMedia(url || image);
      const fields = buildFields(media, "", { feature, gear, level });
      const up = await uploadBuffer(media.data, {
        type: media.video ? VIDEO_TYPE : PHOTO_TYPE,
        filename: media.filename,
        mime: media.mime,
      });
      fields.source_url = up.url;
      const sent = await deliverWithRetry(client, fields, { retries: 6 });
      const taskId = sent.response.msg_id;
      const until = started + waitSeconds(wait, media.video ? 0 : 45) * 1e3;
      return reply(res, ROUTE, taskId, await waitUntil(() => check(client, taskId), until));
    } catch (err) {
      return fail(res, err);
    }
  },
};
