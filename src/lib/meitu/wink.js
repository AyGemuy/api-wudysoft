/* Disalin dari wink-ai (MIT, © Nixel, lihat ./LICENSE), disesuaikan formatnya. */
import * as sig from "./sig.js";
import * as gid from "./gid.js";
import * as media from "./media.js";
import * as upload from "./upload.js";
const DEFAULT_BASE = "https://vesdk.meitu.com";
const SIGN_ID = "6363893335161044992";
const WEB_CLIENT_ID = "1189857476";
const UA = "okhttp/4.12.0";
function randomGid() {
  return String(Math.floor(1e9 + Math.random() * 9e9));
}
const COMMON = [
  ["version", "3.22.5"],
  ["vesdk_version", "7.11.4"],
  ["client_language", "zh_CN"],
  ["client_os", "14"],
  ["client_model", "Pixel 6"],
  ["client_network", "wifi"],
  ["client_channel_id", "official"],
  ["invoke_from", "1"]
];
class VesdkClient {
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
    const signed = sig.signedParams(
      "/" + path.replace(/^\//, ""),
      params,
      this.signId,
      this.token ? { token: this.token } : {}
    );
    const qs = new URLSearchParams(signed).toString();
    const headers = {
      "User-Agent": UA,
      "MT-User-Agent": `mtxx-3.22.5-Pixel 6-android-14 VESDK/7.11.4 ${UA}`,
      "Accept": "application/json"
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
    return this.post("/subscribe/func_limit_batch_query", [["func_types", funcTypes], ["client_ab_codes", abCodes]]);
  }
  query(msgId, invokeFrom = 1) {
    return this.get("/meitu_ai/query", [["msg_id", msgId], ["invoke_from", String(invokeFrom)]]);
  }
  // Poll many tasks at once; `msgIds` is comma separated.
  queryBatch(msgIds) {
    return this.post("/meitu_ai/query_batch", [["msg_ids", [].concat(msgIds).join(",")]]);
  }
  // Cloud task history/queue. `taskType` is the RequestCloudTaskListType value.
  taskList({ taskType = 0, taskTypes = "", cursor = "", withTaskGroup, switchValue } = {}) {
    const p = [["task_type", String(taskType)], ["task_types", taskTypes], ["cursor", cursor]];
    if (withTaskGroup != null) p.push(["with_task_group", String(withTaskGroup)]);
    if (switchValue != null) p.push(["extra_task_list_types_switch", String(switchValue)]);
    return this.get("/meitu_ai/task_list", p);
  }
  // Field semantics: docs/06-delivery.md.
  delivery(fields) {
    return this.post("/meitu_ai/delivery", Object.entries(fields).filter(([, v]) => v != null));
  }
}
const RETRY_DELAYS_MS = [
  1e3,
  1e3,
  1e3,
  1e3,
  1e3,
  1e3,
  1e3,
  1e3,
  1200,
  1500,
  2e3,
  3e3,
  5e3,
  8e3,
  12e3,
  2e4,
  3e4
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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
    const errText = String(last && last.error || "");
    const durationLimit = code === 1999 && /不超过\d+s|只能导入不超过/.test(errText);
    if (code === 1999 && !durationLimit) {
      if (!renewed && opts.renewGid !== false) {
        renewed = true;
        const minted = await gid.mintGid();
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
        if (opts.onProgress) opts.onProgress({ phase: "delivery-retry", attempt: paced, code, waitMs: wait, gid: client.gid });
        await sleep(wait);
        continue;
      }
    }
    const hint = code === 1999 ? " (throttled: try later, or --gid <another number>)" : "";
    const err = new Error(`delivery failed: HTTP ${d.status} ${last && last.error || ""}${hint}`);
    err.response = dj;
    throw err;
  }
}

/** Upload foto/video untuk Wink; tipe bucket mengikuti isi file. */
function uploadSource(data, { filename, mime }) {
  const info = media.inspectMedia(data);
  const type =
    info.kind === "photo"
      ? "vesdk-wink-photo"
      : info.kind === "video"
        ? "vesdk-wink-video"
        : upload.defaultUploadType(filename);
  return upload.uploadBuffer(data, { type, filename, mime: mime || info.mime });
}
export {
  DEFAULT_BASE,
  SIGN_ID,
  VesdkClient,
  WEB_CLIENT_ID,
  randomGid,
  deliverWithRetry,
  uploadSource
};
