// Meitu analytics ("Teemo"/UGTR/UGR) device registration, as the app runs it on
// first launch.
//
// Two calls, in order:
//   refreshGid()      POST {host}/refresh_gid   -> issues the `gid`
//   fetchGidToken()   POST {host}/token/refresh -> issues the `Gnum-Token`
//
// `mintGid()` is on the delivery path: `deliverWithRetry` calls it after a 1999
// refusal so the next attempt uses a registered device. A gid issued this way is
// accepted almost always, while an arbitrary numeric id is served from a small
// pool. The body is AES-CBC inside an RSA-signed frame.

import crypto from 'node:crypto';

// The arsc holds two consecutive triples. The first is the production pair
// (teemo_app_key / _app_password / _rsa_key, ids 0x7f140fe2..0x7f140fe4) and is
// what n0p.c() reads in a normal build; the second (0x7f140fe6..0x7f140fe8) is the
// teemo_test_* set selected only in test mode. Do not cross them.
const APP_KEY_HEX = '844506C7C008CF1B'; // 0x7f140fe2, production
const RSA_KEY_B64 = 'MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCIG21isWaUasAwETI38MyRC6mSW4iibBzBD08Pco3Kz/4f+bP39zLT7NACtVtQ3C1L20g99r2OStlcPrzWs76GnjR6ypsMNh8SxWI4w72IEuyF4yoaQKHYNmiQDApM8IlkPIdEN8NptVLNkKk5XyVj/cP/KCzRy0Ig4qbak5VFgQIDAQAB';

// Test pair, kept so a test-mode run can be reproduced.
const APP_KEY_TEST_HEX = '9D035E4CECA879DB'; // 0x7f140fe6
const RSA_KEY_TEST_B64 = 'MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCc3UgZUuqsHpZQ4uburoqlemeDmgwowXdaAhBvmn0UhTfA+bwP4HnCuCgx6FOVDHroq0oyKShNX3/aspk+6tUQXQMG4EN0KGI1gG5TZCPTnup7Xt43jnjYDWAu2SpYcrcxmCm/4/PMcPB+9Rj7uc/4DSStHBbEqV4OnWmmEHscXQIDAQAB';
const APP_KEY = Buffer.from(APP_KEY_HEX, 'hex'); // 8 bytes
const APP_KEY_TEST = Buffer.from(APP_KEY_TEST_HEX, 'hex');
const RSA_PUB = crypto.createPublicKey({
  key: Buffer.from(RSA_KEY_B64, 'base64'),
  format: 'der',
  type: 'spki',
});
const RSA_PUB_TEST = crypto.createPublicKey({
  key: Buffer.from(RSA_KEY_TEST_B64, 'base64'),
  format: 'der',
  type: 'spki',
});
const ET_VERSION = 1;
const SDK_VERSION = '7.12.11';

function randomHex(n) { return crypto.randomBytes(n).toString('hex'); }
function uuid() { return crypto.randomUUID(); }

function frameHeader(ver, appKey, ts, md5, aesKey, rsaBlob) {
  const b = Buffer.alloc(2 + appKey.length + 8 + md5.length + aesKey.length + rsaBlob.length);
  let o = 0;
  b.writeUInt16BE(ver, o); o += 2;
  appKey.copy(b, o); o += appKey.length;
  b.writeBigUInt64BE(BigInt(ts), o); o += 8;
  md5.copy(b, o); o += md5.length;
  aesKey.copy(b, o); o += aesKey.length;
  rsaBlob.copy(b, o);
  return b;
}

/**
 * Builds the request frame for POST /refresh_gid or /token/refresh.
 *
 * The plaintext 16 bytes in the header are the **IV**; the AES key is what the
 * RSA blob carries. `tro.c()` does the same (`put(bArr)` where `bArr = this.f`,
 * and `qaq.m(this.d, bArr2)` where `bArr2 = this.b`). Swapping the two makes the
 * server decrypt with the wrong IV and answer a bare `state 200` to every
 * request, whatever the payload.
 *
 * @param {object} deviceInfo - The JSON the app serialises.
 * @param {object} [opts] - `test: true` swaps in the teemo_test_* key pair.
 * @returns {{body: Buffer, aesKey: Buffer, aesIv: Buffer}} The key/IV are also
 *   needed to decrypt the response.
 */
function buildRequest(deviceInfo, opts = {}) {
  const aesKey = Buffer.from(randomHex(16), 'hex'); // tro.this.b, RSA-encrypted
  const aesIv = Buffer.from(randomHex(16), 'hex'); // tro.this.f, sent in clear

  const json = Buffer.from(JSON.stringify(deviceInfo), 'utf8');
  const cipher = crypto.createCipheriv('aes-128-cbc', aesKey, aesIv);
  const aesBody = Buffer.concat([cipher.update(json), cipher.final()]);

  const ts = Date.now();
  const bodyForSign = Buffer.concat([Buffer.alloc(8), aesBody]);
  bodyForSign.writeBigUInt64BE(BigInt(ts), 0);
  const md5 = crypto.createHash('md5').update(bodyForSign).digest();

  const rsaBlob = crypto.publicEncrypt(
    { key: opts.test ? RSA_PUB_TEST : RSA_PUB, padding: crypto.constants.RSA_PKCS1_PADDING }, aesKey);

  const hdr = frameHeader(ET_VERSION, opts.test ? APP_KEY_TEST : APP_KEY, ts, md5, aesIv, rsaBlob);
  const total = 7 + hdr.length + aesBody.length;
  const head = Buffer.alloc(7);
  head.writeUInt8(4, 0);
  head.writeInt32BE(total, 1);
  head.writeInt16BE(hdr.length, 5);

  return { body: Buffer.concat([head, hdr, aesBody]), aesKey, aesIv };
}

// Parses a tro.b() frame: int length, short header size, short state, then the
// signature and the encrypted body when state is 1 or 2.
function parseResponse(buf, aesKey, aesIv) {
  if (!buf || buf.length < 8) return { state: -1, raw: buf };
  const total = buf.readInt32BE(0);
  const s = buf.readInt16BE(4);
  const state = buf.readInt16BE(6);
  if (state !== 1 && state !== 2) return { state, raw: buf };
  let off = 8;
  const sig = buf.subarray(off, off + (s - 2)); off += (s - 2);
  const body = buf.subarray(off, off + ((total - s) - 6));
  let json = null;
  try {
    const d = crypto.createDecipheriv('aes-128-cbc', aesKey, aesIv);
    json = JSON.parse(Buffer.concat([d.update(body), d.final()]).toString('utf8'));
  } catch (e) {
    json = { _decryptError: String(e), _len: body.length };
  }
  return { state, sig: sig.length, raw: buf, json };
}

// Fields mirror duo.java: imei/iccid/mac_addr are hard-coded empty, android_id is
// Settings.Secure.ANDROID_ID, g_uuid is a UUID kept by the SDK, and cpu_abis is
// the Java Arrays.toString form, brackets included.
function deviceRecord({ model = 'Pixel 6', gUuid = null, deviceInitTime = '0' } = {}) {
  return {
    imei: '',
    iccid: '',
    android_id: randomHex(8),
    mac_addr: '',
    advertising_id: '',
    g_uuid: gUuid || guuid(),
    vaid: '',
    oaid: '',
    aaid: '',
    model,
    deviceInitTime,
  };
}

// ra7.b(): "a0" + crc32("tatstm01" + uuid) + "-" + uuid.
function guuid() {
  const u = uuid();
  let c = 0xffffffff;
  for (const ch of Buffer.from(('tatstm01' + u).toLowerCase(), 'utf8')) {
    c ^= ch;
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1));
  }
  return 'a0' + ((c ^ 0xffffffff) >>> 0).toString(16) + '-' + u;
}

function deviceInfoBlock({ model = 'Pixel 6', brand = 'Google', osVersion = '14', abis = 'arm64-v8a' } = {}) {
  return {
    device_model: model,
    brand,
    os_type: 'Android',
    os_version: osVersion,
    carrier: '',
    network: 'wifi',
    cpu_processor: '',
    cpu_abis: `[${abis}]`,
  };
}

/**
 * Builds the payload for POST /token/refresh (s0p.d()).
 *
 * @param {object} [opts] - gid and device overrides.
 * @returns {object}
 */
function deviceInfoJson(opts = {}) {
  return {
    gid: opts.gid || '',
    sdk_version: SDK_VERSION,
    // The app sends every key with an empty value, not an empty object.
    old_info: opts.oldInfo || emptyRecord(opts.oldModel || ''),
    current_info: deviceRecord(opts),
    device_info: deviceInfoBlock(opts),
    android_update_count: opts.androidUpdateCount == null ? '' : opts.androidUpdateCount,
  };
}

// old_info on a first registration: the same keys, every value empty.
function emptyRecord(model = '') {
  return {
    imei: '', iccid: '', android_id: '', mac_addr: '', advertising_id: '',
    g_uuid: '', vaid: '', oaid: '', aaid: '', model, deviceInitTime: '',
  };
}

/**
 * Builds the payload for POST /refresh_gid (qyo.d()).
 *
 * Differs from the token payload: current_info carries deviceInitTime, and the
 * top level carries p_ver and the previous token.
 *
 * @param {object} [opts] - plus deviceInitTime and oldToken.
 * @returns {object}
 */
function refreshGidPayload(opts = {}) {
  const payload = deviceInfoJson(opts);
  payload.p_ver = 1;
  payload.old_token = opts.oldToken || '';
  return payload;
}

// gnum hosts plus the mirrors xzl.a() appends, in the app's order. The test build
// uses test.gid.meitustat.com instead of gondar.
const HOSTS = [
  'https://gondar.meitustat.com',
  'https://gm.meiba.com',
  'https://gm.meitubase.com',
];

/**
 * Registers the device and returns the responses from each host tried.
 *
 * @param {object} [opts] - host list and device-info overrides.
 * @returns {Promise<Array<object>>} One entry per attempted host.
 */
async function fetchGidToken(opts = {}) {
  return post(deviceInfoJson(opts), '/token/refresh', opts);
}

/**
 * Registers a fresh device and returns the gid the server issues.
 *
 * This is what the app does on first launch, and a gid obtained here is treated
 * like any other registered device: `/meitu_ai/delivery` accepts it, instead of
 * the roughly 40% an unregistered numeric id gets.
 *
 * @param {object} [opts] - host list and device-record overrides.
 * @returns {Promise<{gid: string, token: string|null, expires: number|null}|null>}
 */
async function mintGid(opts = {}) {
  for (const r of await refreshGid(opts)) {
    if (r.json && r.json.gid) {
      const info = r.json.tokenInfo || {};
      return { gid: String(r.json.gid), token: info.token || null, expires: info.expires || null };
    }
  }
  return null;
}

/**
 * Registers the device and asks for a gid (POST /refresh_gid).
 *
 * @param {object} [opts] - host list and device-record overrides.
 * @returns {Promise<Array<object>>} One entry per attempted host.
 */
async function refreshGid(opts = {}) {
  return post(refreshGidPayload(opts), '/refresh_gid', opts);
}

async function post(json, path, opts = {}) {
  const { body, aesKey, aesIv } = buildRequest(json, opts);
  const hosts = opts.hosts || HOSTS;
  const results = [];
  for (const h of hosts) {
    const url = h.replace(/\/$/, '') + path;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' }, // k7h.b() builds the POST with this media type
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

export {
  buildRequest, parseResponse, post,
  deviceInfoJson, refreshGidPayload, refreshGid, fetchGidToken, mintGid,
  ET_VERSION, APP_KEY_HEX, APP_KEY_TEST_HEX, HOSTS,
};
