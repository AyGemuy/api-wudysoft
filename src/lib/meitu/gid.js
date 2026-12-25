/* Disalin dari wink-ai (MIT, © Nixel, lihat ./LICENSE), disesuaikan formatnya. */
import * as crypto from "node:crypto";
const APP_KEY_HEX = "844506C7C008CF1B";
const RSA_KEY_B64 = "MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCIG21isWaUasAwETI38MyRC6mSW4iibBzBD08Pco3Kz/4f+bP39zLT7NACtVtQ3C1L20g99r2OStlcPrzWs76GnjR6ypsMNh8SxWI4w72IEuyF4yoaQKHYNmiQDApM8IlkPIdEN8NptVLNkKk5XyVj/cP/KCzRy0Ig4qbak5VFgQIDAQAB";
const APP_KEY_TEST_HEX = "9D035E4CECA879DB";
const RSA_KEY_TEST_B64 = "MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCc3UgZUuqsHpZQ4uburoqlemeDmgwowXdaAhBvmn0UhTfA+bwP4HnCuCgx6FOVDHroq0oyKShNX3/aspk+6tUQXQMG4EN0KGI1gG5TZCPTnup7Xt43jnjYDWAu2SpYcrcxmCm/4/PMcPB+9Rj7uc/4DSStHBbEqV4OnWmmEHscXQIDAQAB";
const APP_KEY = Buffer.from(APP_KEY_HEX, "hex");
const APP_KEY_TEST = Buffer.from(APP_KEY_TEST_HEX, "hex");
const RSA_PUB = crypto.createPublicKey({
  key: Buffer.from(RSA_KEY_B64, "base64"),
  format: "der",
  type: "spki"
});
const RSA_PUB_TEST = crypto.createPublicKey({
  key: Buffer.from(RSA_KEY_TEST_B64, "base64"),
  format: "der",
  type: "spki"
});
const ET_VERSION = 1;
const SDK_VERSION = "7.12.11";
function randomHex(n) {
  return crypto.randomBytes(n).toString("hex");
}
function uuid() {
  return crypto.randomUUID();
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
  const cipher = crypto.createCipheriv("aes-128-cbc", aesKey, aesIv);
  const aesBody = Buffer.concat([cipher.update(json), cipher.final()]);
  const ts = Date.now();
  const bodyForSign = Buffer.concat([Buffer.alloc(8), aesBody]);
  bodyForSign.writeBigUInt64BE(BigInt(ts), 0);
  const md5 = crypto.createHash("md5").update(bodyForSign).digest();
  const rsaBlob = crypto.publicEncrypt(
    { key: opts.test ? RSA_PUB_TEST : RSA_PUB, padding: crypto.constants.RSA_PKCS1_PADDING },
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
    const d = crypto.createDecipheriv("aes-128-cbc", aesKey, aesIv);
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
    deviceInitTime
  };
}
function guuid() {
  const u = uuid();
  let c = 4294967295;
  for (const ch of Buffer.from(("tatstm01" + u).toLowerCase(), "utf8")) {
    c ^= ch;
    for (let i = 0; i < 8; i++) c = c >>> 1 ^ 3988292384 & -(c & 1);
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
    cpu_abis: `[${abis}]`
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
    android_update_count: opts.androidUpdateCount == null ? "" : opts.androidUpdateCount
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
    deviceInitTime: ""
  };
}
function refreshGidPayload(opts = {}) {
  const payload = deviceInfoJson(opts);
  payload.p_ver = 1;
  payload.old_token = opts.oldToken || "";
  return payload;
}
const HOSTS = [
  "https://gondar.meitustat.com",
  "https://gm.meiba.com",
  "https://gm.meitubase.com"
];
async function fetchGidToken(opts = {}) {
  return post(deviceInfoJson(opts), "/token/refresh", opts);
}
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
        body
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
export {
  APP_KEY_HEX,
  APP_KEY_TEST_HEX,
  ET_VERSION,
  HOSTS,
  buildRequest,
  deviceInfoJson,
  fetchGidToken,
  mintGid,
  parseResponse,
  post,
  refreshGid,
  refreshGidPayload
};
