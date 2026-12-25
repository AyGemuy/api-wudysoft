import axios from "axios";
import crypto from "node:crypto";

const API_KEY = "2ee44819e9b4598845141067b281621874d0d5d7af9d8f7e00c1e54715b7d1e3";
const AES_KEY = Buffer.from("Yg&tc%DEuh6%Zc^8", "latin1");
const AES_IV = Buffer.from("6oyZDr22E3ychjM%", "latin1");
const CLIENT_ID = "100067";
const RELEASE_VERSION = "OB55";
const DEFAULT_LOGIN = "https://loginbp.ggblueshark.com/MajorLogin";
const GARENA_TOKEN_HOSTS = [
  "https://ffmconnect.live.gop.garenanow.com/oauth/guest/token/grant",
  "https://auth.garena.com/oauth/guest/token/grant",
];
const GUEST_REGISTER_JSON = "https://100067.connect.garena.com/api/v2/oauth/guest:register";
const GUEST_REGISTER_FORM = "https://ffmconnect.live.gop.garenanow.com/oauth/guest/register";
const VERSION_URL = "https://version.common.redflamenco.com/live/ver.php";
const REGISTER_HOST = "https://loginbp.ggblueshark.com";
const UNITY_UA = "Dalvik/2.1.0 (Linux; U; Android 13; A063 Build/TKQ1.221220.001)";

const CLUSTERS = [
  { cluster: "IND", host: "https://clientbp.freefireind.in" },
  { cluster: "IND", host: "https://client.ind.freefiremobile.com" },
  { cluster: "EUROPE", host: "https://clientbp.ppmainecoonghj.com" },
  { cluster: "US", host: "https://client.us.freefiremobile.com" },
];

const OB55_DEVICE_BLOB =
  "1a13323032352d31312d32362030313a35313a3238220966726565206669726528013a07312e3133322e314232416e64726f6964204f532039202f204150492d3238202850492f72656c2e636a772e32303232303531382e313134313333294a0848616e6468656c64520c4d544e2f537061636574656c5a045749464960800a68d00572033234307a2d7838362d3634205353453320535345342e3120535345342e32204156582041565832207c2032343030207c20348001e61e8a010f416472656e6f2028544d292036343092010d4f70656e474c20455320332e329a012b476f6f676c657c36323566373136662d393161372d343935622d396631362d303866653964336336353333a2010e3137362e32382e3133392e313835aa01026172b201203433303632343537393364653836646134323561353263616164663231656564ba010134c2010848616e6468656c64ca010d4f6e65506c7573204135303130ea014063363961653230386661643732373338623637346232383437623530613361316466613235643161313966616537343566633736616334613065343134633934f00101ca020c4d544e2f537061636574656cd2020457494649ca03203161633462383065636630343738613434323033626638666163363132306635e003b5ee02e8039a8002f003af13f80384078004a78f028804b5ee029004a78f029804b5ee02b00404c80401d2043d2f646174612f6170702f636f6d2e6474732e667265656669726574682d66705843537068495636644b43376a4c2d574f7952413d3d2f6c69622f61726de00401ea045f65363261623933353464386662356662303831646233333861636233333439317c2f646174612f6170702f636f6d2e6474732e667265656669726574682d66705843537068495636644b43376a4c2d574f7952413d3d2f626173652e61706bf00406f804018a050233329a050a32303139313139303236a80503b205094f70656e474c455332b805ff01c00504e005be7eea05093372645f7061727479f205704b717348543857393347646347335a6f7a454e6646775648746d377171316552554e6149444e67526f626f7a4942744c4f695943633459367a767670634943787a514632734f453463627974774c7334785a62526e70524d706d5752514b6d654f35766373386e51594268777148374bf805e7e4068806019006019a060134a2060134b2062213521146500e590349510e460900115843395f005b510f685b560a6107576d0f0366";

const sessionCache = new Map();

class FreeFire {
  constructor() {
    this.client = axios.create({
      timeout: 30_000,
      responseType: "arraybuffer",
      transformResponse: [(data) => data],
      validateStatus: () => true,
    });
  }

  _snake(obj) {
    if (obj === null || obj === undefined) return obj;
    if (Array.isArray(obj)) return obj.map((item) => this._snake(item));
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

  _varint(n) {
    const out = [];
    let v = Math.floor(Number(n));
    while (v > 0x7f) {
      out.push((v & 0x7f) | 0x80);
      v = Math.floor(v / 128);
    }
    out.push(v);
    return Buffer.from(out);
  }

  _tag(field, wire) {
    return this._varint((field << 3) | wire);
  }

  _encodeValue(field, value) {
    if (typeof value === "number") return Buffer.concat([this._tag(field, 0), this._varint(value)]);
    if (typeof value === "boolean") return Buffer.concat([this._tag(field, 0), this._varint(value ? 1 : 0)]);
    const buf = Buffer.isBuffer(value) ? value : Buffer.from(String(value), "utf8");
    return Buffer.concat([this._tag(field, 2), this._varint(buf.length), buf]);
  }

  _encode(fields) {
    const parts = [];
    for (const [field, value] of fields) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        for (const item of value) parts.push(this._encodeValue(field, item));
      } else {
        parts.push(this._encodeValue(field, value));
      }
    }
    return Buffer.concat(parts);
  }

  _readVarint(buf, offset) {
    let value = 0;
    let shift = 0;
    let pos = offset;
    while (pos < buf.length) {
      const byte = buf[pos++];
      value += (byte & 0x7f) * Math.pow(2, shift);
      if ((byte & 0x80) === 0) return [value, pos];
      shift += 7;
      if (shift > 63) throw new Error("invalid varint");
    }
    throw new Error("unexpected end of varint");
  }

  _decodeAt(buf, offset) {
    const result = {};
    let pos = offset;
    while (pos < buf.length) {
      let header;
      try {
        header = this._readVarint(buf, pos);
      } catch {
        return null;
      }
      const key = header[0];
      pos = header[1];
      const field = key >> 3;
      const wire = key & 7;
      if (field === 0) return null;
      try {
        if (wire === 0) {
          const val = this._readVarint(buf, pos);
          pos = val[1];
          (result[field] ||= []).push(val[0]);
        } else if (wire === 2) {
          const len = this._readVarint(buf, pos);
          pos = len[1];
          if (pos + len[0] > buf.length) return null;
          (result[field] ||= []).push(buf.subarray(pos, pos + len[0]));
          pos += len[0];
        } else if (wire === 5) {
          if (pos + 4 > buf.length) return null;
          (result[field] ||= []).push(buf.subarray(pos, pos + 4));
          pos += 4;
        } else if (wire === 1) {
          if (pos + 8 > buf.length) return null;
          (result[field] ||= []).push(buf.subarray(pos, pos + 8));
          pos += 8;
        } else {
          return null;
        }
      } catch {
        return null;
      }
    }
    return result;
  }

  _decode(buf) {
    const direct = this._decodeAt(buf, 0);
    if (direct) return direct;
    for (let offset = 1; offset <= 128 && offset < buf.length; offset++) {
      const cand = this._decodeAt(buf, offset);
      if (cand && Object.keys(cand).length > 0) return cand;
    }
    return {};
  }

  _decodeWithOffset(buf, predicate, limit = 160) {
    const max = Math.min(limit, buf.length - 1);
    for (let offset = 0; offset <= max; offset++) {
      const cand = this._decodeAt(buf, offset);
      if (cand && predicate(cand)) return { fields: cand, offset };
    }
    return null;
  }

  _firstNumber(fields, f) {
    return fields[f]?.[0];
  }

  _firstBuffer(fields, f) {
    return fields[f]?.[0];
  }

  _firstText(fields, f) {
    const buf = this._firstBuffer(fields, f);
    return buf ? buf.toString("utf8") : undefined;
  }

  _isPrintable(buf) {
    if (buf.length === 0) return false;
    let p = 0;
    for (const byte of buf) {
      if (byte === 9 || byte === 10 || byte === 13 || (byte >= 32 && byte <= 126)) p++;
    }
    return p / buf.length > 0.9;
  }

  _toTree(buf, depth = 0) {
    if (buf.length === 0) return {};
    if (depth > 8) return buf.toString("hex");
    const parsed = this._decodeAt(buf, 0);
    if (parsed && Object.keys(parsed).length > 0) {
      const out = {};
      for (const [field, values] of Object.entries(parsed)) {
        out[field] = values.map((val) => {
          if (Buffer.isBuffer(val)) {
            if (this._isPrintable(val)) return val.toString("utf8");
            if (val.length >= 2) return this._toTree(val, depth + 1);
            return val.toString("hex");
          }
          return val;
        });
      }
      return out;
    }
    if (this._isPrintable(buf)) return buf.toString("utf8");
    return buf.toString("hex");
  }

  _sub(fields, key) {
    const val = this._firstBuffer(fields, key);
    return val ? this._decodeAt(val, 0) || {} : {};
  }

  _subList(fields, key) {
    return (fields[key] || []).filter((i) => Buffer.isBuffer(i)).map((i) => this._decodeAt(i, 0) || {});
  }

  _encrypt(buf) {
    const cipher = crypto.createCipheriv("aes-128-cbc", AES_KEY, AES_IV);
    return Buffer.concat([cipher.update(buf), cipher.final()]);
  }

  async _req(url, { method = "GET", body = null, headers = {}, timeout = 30_000 } = {}) {
    const res = await this.client({
      method,
      url,
      headers,
      data: body,
      timeout,
    });
    return { status: res.status, headers: res.headers, body: Buffer.from(res.data || "") };
  }

  _makePassword() {
    const charset = "0123456789abcdefghijklmnopqrstuvwxyz!@#$%^&*()";
    let raw = "";
    for (let i = 0; i < 64; i++) raw += charset[crypto.randomInt(charset.length)];
    return crypto.createHash("sha256").update(raw).digest("hex").toUpperCase();
  }

  _xorOpenId(openId) {
    const stream = [
      0x30, 0x30, 0x30, 0x32, 0x30, 0x31, 0x37, 0x30, 0x30, 0x30, 0x30, 0x30, 0x32, 0x30, 0x31, 0x37,
      0x30, 0x30, 0x30, 0x30, 0x30, 0x32, 0x30, 0x31, 0x37, 0x30, 0x30, 0x30, 0x30, 0x30, 0x32, 0x30,
    ];
    const source = Buffer.from(openId, "utf8");
    const out = Buffer.alloc(source.length);
    for (let i = 0; i < source.length; i++) out[i] = source[i] ^ stream[i % stream.length];
    return out;
  }

  _clusterOf(session) {
    const host = String(session?.serverUrl || "").replace(/\/+$/, "").toLowerCase();
    const match = CLUSTERS.find((entry) => entry.host === host);
    return match?.cluster || session?.lockRegion || "UNKNOWN";
  }

  async _grantToken(uid, password) {
    const body = new URLSearchParams({
      uid: String(uid),
      password,
      response_type: "token",
      client_type: "2",
      client_secret: API_KEY,
      client_id: CLIENT_ID,
    }).toString();

    let lastError;
    for (const endpoint of GARENA_TOKEN_HOSTS) {
      try {
        const res = await this._req(endpoint, {
          method: "POST",
          body: Buffer.from(body),
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            "User-Agent": "GarenaMSDK/4.0.19P9(A063 ;Android 13;en;IN;)",
            "Accept-Encoding": "gzip",
          },
        });
        if (res.status !== 200) {
          lastError = new Error(`token grant failed: HTTP ${res.status}`);
          continue;
        }
        const json = JSON.parse(res.body.toString("utf8"));
        if (!json.access_token || !json.open_id) {
          lastError = new Error("token grant failed: missing access_token or open_id");
          continue;
        }
        return {
          uid: Number(json.uid || uid),
          openId: json.open_id,
          accessToken: json.access_token,
          tokenType: json.token_type || "Bearer",
          expiresAt: json.expiry_time || null,
          refreshExpiresAt: json.refresh_expiry_time || null,
        };
      } catch (e) {
        lastError = e;
      }
    }
    throw lastError || new Error("token grant failed");
  }

  async _registerGuestRaw() {
    const password = this._makePassword();
    const payload = JSON.stringify({ app_id: Number(CLIENT_ID), client_type: 2, password, source: 2 });
    const signature = crypto.createHmac("sha256", API_KEY).update(payload).digest("hex");

    let lastError;
    try {
      const res = await this._req(GUEST_REGISTER_JSON, {
        method: "POST",
        body: Buffer.from(payload),
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          Accept: "application/json",
          "User-Agent": "GarenaMSDK/4.0.19P9(A063 ;Android 13;en;IN;)",
          Authorization: `Signature ${signature}`,
        },
      });
      const json = JSON.parse(res.body.toString("utf8"));
      if (res.status === 200 && json.data?.uid) {
        return { uid: Number(json.data.uid), password, passwordHash: password };
      }
      lastError = new Error(`guest register failed: HTTP ${res.status} ${json.msg || json.message || ""}`.trim());
    } catch (e) {
      lastError = e;
    }

    const form = new URLSearchParams({ password, client_type: "2", source: "2", app_id: CLIENT_ID }).toString();
    const formSig = crypto.createHmac("sha256", API_KEY).update(form).digest("hex");
    const res = await this._req(GUEST_REGISTER_FORM, {
      method: "POST",
      body: Buffer.from(form),
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
        "User-Agent": "GarenaMSDK/4.0.19P9(A063 ;Android 13;en;IN;)",
        Authorization: `Signature ${formSig}`,
      },
    });
    const json = JSON.parse(res.body.toString("utf8"));
    const uid = json.uid || json.data?.uid;
    if (res.status === 200 && uid) return { uid: Number(uid), password, passwordHash: password };
    throw lastError || new Error(`guest register failed: HTTP ${res.status}`);
  }

  async _majorLogin(token, options = {}) {
    const releaseVersion = options.releaseVersion || RELEASE_VERSION;
    const loginUrl = options.loginUrl || DEFAULT_LOGIN;
    const payload = this._encode([
      [22, token.openId],
      [23, "4"],
      [29, token.accessToken],
      [77, "4"],
      [99, "4"],
    ]);
    const res = await this._req(loginUrl, {
      method: "POST",
      body: this._encrypt(payload),
      headers: {
        "User-Agent": UNITY_UA,
        "X-GA": "v1 1",
        "X-GA-SV": "1",
        "Content-Type": "application/x-www-form-urlencoded",
        "Accept-Encoding": "gzip",
        Authorization: "Bearer",
        "X-Unity-Version": "2018.4.11f1",
        ReleaseVersion: releaseVersion,
      },
    });

    if (res.status !== 200) {
      throw new Error(`major login failed: HTTP ${res.status} ${res.body.toString("utf8").trim().slice(0, 120)}`);
    }

    const isJwt = (value) => Boolean(value) && value.length > 40 && value.toString("utf8", 0, 3) === "eyJ";
    const found = this._decodeWithOffset(
      res.body,
      (fields) => typeof this._firstNumber(fields, 1) === "number" && isJwt(this._firstBuffer(fields, 8)),
      1024
    );
    if (!found) {
      const note = res.body.toString("latin1").match(/[\x20-\x7e]{6,}/g);
      throw new Error(`major login failed: unexpected response${note ? ` (${note.join(" ").slice(0, 120)})` : ""}`);
    }

    const fields = found.fields;
    const key = this._firstBuffer(fields, 22);
    const iv = this._firstBuffer(fields, 23);

    return {
      uid: token.uid,
      openId: token.openId,
      accessToken: token.accessToken,
      accountId: this._firstNumber(fields, 1),
      token: this._firstText(fields, 8),
      serverUrl: this._firstText(fields, 10) || options.serverUrl || null,
      key: key ? key.toString("base64") : undefined,
      iv: iv ? iv.toString("base64") : undefined,
      lockRegion: this._firstText(fields, 2),
      notiRegion: this._firstText(fields, 3),
      ipRegion: this._firstText(fields, 4),
      ttl: this._firstNumber(fields, 9),
    };
  }

  async _resolveDeviceIp(ip) {
    if (ip) return ip;
    try {
      const res = await this._req("https://api.ipify.org?format=json", {
        method: "GET",
        headers: { "User-Agent": UNITY_UA },
        timeout: 4000,
      });
      return JSON.parse(res.body.toString("utf8")).ip || "";
    } catch {
      return "";
    }
  }

  _buildRegisterPayload(token, name, regionCode, ip) {
    const template = this._decode(Buffer.from(OB55_DEVICE_BLOB, "hex"));
    const fields = {};
    for (const [key, values] of Object.entries(template)) fields[key] = [...values];
    fields[1] = [name];
    fields[2] = [token.accessToken];
    fields[3] = [token.openId];
    fields[5] = [102000007];
    fields[6] = [4];
    fields[7] = [1];
    fields[13] = [1];
    fields[14] = [this._xorOpenId(token.openId)];
    fields[15] = [regionCode];
    fields[16] = [1];
    fields[19] = [`Google|${crypto.randomUUID()}`];
    fields[20] = [ip || ""];
    fields[22] = [token.openId];
    fields[23] = ["4"];
    fields[29] = [token.accessToken];
    fields[99] = ["4"];
    const entries = [];
    for (const key of Object.keys(fields).map(Number).sort((a, b) => a - b)) {
      for (const value of fields[key]) entries.push([key, value]);
    }
    return this._encode(entries);
  }

  async _registerGameRaw(guest, nickname, region = "IND", options = {}) {
    const token = guest.accessToken ? guest : await this._grantToken(guest.uid, guest.password);
    const regionCode = String(region || "IND").toUpperCase();
    const host = (options.host || REGISTER_HOST).replace(/\/+$/, "");
    const name = String(nickname || "").trim();
    if (name.length < 4 || name.length > 12) throw new Error("nickname must be between 4 and 12 characters");
    const ip = await this._resolveDeviceIp(options.ip);
    const payload = this._buildRegisterPayload(token, name, regionCode, ip);

    const res = await this._req(`${host}/MajorRegister`, {
      method: "POST",
      body: this._encrypt(payload),
      headers: {
        "User-Agent": "UnityPlayer/2018.4.12f1 (UnityWebRequest/1.0, libcurl/8.5.0-DEV)",
        Accept: "*/*",
        "Accept-Encoding": "gzip",
        Authorization: `Bearer ${token.accessToken}`,
        Connection: "Keep-Alive",
        "Content-Type": "application/x-www-form-urlencoded",
        "X-GA": "v1 1",
        "X-GA-SV": String(Math.floor(Date.now() / 1000)),
        "X-Unity-Version": "2018.4.11f1",
        ReleaseVersion: options.releaseVersion || RELEASE_VERSION,
      },
    });
    const text = res.body.toString("latin1").replace(/[^\x20-\x7e]/g, "").trim();
    return {
      success: res.status === 200,
      status: res.status,
      message: res.status === 200 ? "" : text,
      nickname: name,
      region: regionCode,
      ip,
    };
  }

  _parseEnvSessions() {
    const raw = process.env.FF_SESSIONS;
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    } catch {}
    return raw
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
      .map((pair) => {
        const [uid, password] = pair.split(":");
        return uid && password ? { uid, password } : null;
      })
      .filter(Boolean);
  }

  async _ensureSession({ uid = "", password = "", token = "", server_url = "", region = "IND" } = {}) {
    if (token && server_url) {
      return { token, serverUrl: server_url };
    }
    if (uid && password) {
      const key = `${uid}:${region}`;
      if (sessionCache.has(key)) return sessionCache.get(key);
      const t = await this._grantToken(String(uid).trim(), String(password).trim());
      const sess = await this._majorLogin(t);
      sessionCache.set(key, sess);
      return sess;
    }

    const envCreds = this._parseEnvSessions();
    if (envCreds.length > 0) {
      return this._ensureSession({ ...envCreds[0], region });
    }

    const regKey = `guest:${String(region || "IND").toUpperCase()}`;
    if (sessionCache.has(regKey)) return sessionCache.get(regKey);

    console.log(`[FreeFire] Membuat & login akun guest (${regKey})...`);
    const guest = await this._registerGuestRaw();
    const t = await this._grantToken(guest.uid, guest.password);
    const fullGuest = { ...guest, ...t };
    const nickname = `Player${Math.floor(Math.random() * 900000 + 100000)}`;
    const reg = await this._registerGameRaw(fullGuest, nickname, region);
    if (!reg.success) {
      throw new Error(`game registration rejected: HTTP ${reg.status} ${reg.message}`);
    }
    const sess = await this._majorLogin(t);
    sessionCache.set(regKey, sess);
    return sess;
  }

  _gameHeaders(session, releaseVersion) {
    return {
      "User-Agent": UNITY_UA,
      Connection: "Keep-Alive",
      "Accept-Encoding": "gzip",
      "X-Unity-Version": "2018.4.11f1",
      "X-GA": "v1 1",
      ReleaseVersion: releaseVersion || RELEASE_VERSION,
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Bearer ${session.token}`,
    };
  }

  async _stalkWithSession(accountId, session, { release_version = "", include_raw = false } = {}) {
    if (!session?.token || !session?.serverUrl) {
      throw new Error("a valid session from login() with serverUrl is required");
    }
    const base = session.serverUrl.replace(/\/+$/, "");
    const id = Number(accountId);
    if (!Number.isFinite(id) || id <= 0) throw new Error("Parameter 'id' (accountId) wajib berupa angka valid.");

    const res = await this._req(`${base}/GetPlayerPersonalShow`, {
      method: "POST",
      body: this._encrypt(
        this._encode([
          [1, id],
          [2, 7],
          [3, 1],
        ])
      ),
      headers: this._gameHeaders(session, release_version),
    });

    if (res.status !== 200) {
      throw new Error(
        `stalk failed: HTTP ${res.status} ${res.body.toString("latin1").replace(/[^\x20-\x7e]/g, "").slice(0, 100)}`
      );
    }

    const found = this._decodeWithOffset(res.body, (f) => Array.isArray(f[1]) && Buffer.isBuffer(f[1][0]));
    const fields = found ? found.fields : this._decode(res.body);

    const bF = this._sub(fields, 1);
    const pF = this._sub(fields, 2);
    const cF = this._sub(fields, 6);
    const petF = this._sub(fields, 8);
    const sF = this._sub(fields, 9);
    const crF = this._sub(fields, 11);
    const lF = this._sub(fields, 7);

    const out = {
      accountId: this._firstNumber(bF, 1) || id,
      nickname: this._firstText(bF, 3),
      region: this._firstText(bF, 5),
      level: this._firstNumber(bF, 6),
      likes: this._firstNumber(bF, 7),
      createdAt: this._firstNumber(bF, 44),
      lastLoginAt: this._firstNumber(bF, 24),
      releaseVersion: this._firstText(bF, 50),
      signature: this._firstText(sF, 9) || this._firstText(sF, 14) || "",
      creditScore: this._firstNumber(crF, 1),
      clan: this._firstNumber(cF, 1)
        ? {
            clanId: this._firstNumber(cF, 1),
            name: this._firstText(cF, 2),
            leaderId: this._firstNumber(cF, 3),
          }
        : null,
      clanLeader: this._firstNumber(lF, 1)
        ? {
            accountId: this._firstNumber(lF, 1),
            nickname: this._firstText(lF, 3),
            region: this._firstText(lF, 5),
            level: this._firstNumber(lF, 6),
            likes: this._firstNumber(lF, 7),
          }
        : null,
      pet: this._firstNumber(petF, 1)
        ? {
            petId: this._firstNumber(petF, 1),
            name: this._firstText(petF, 2),
            level: this._firstNumber(petF, 3),
            exp: this._firstNumber(petF, 4),
            skillId: this._firstNumber(petF, 6),
            skinId: this._firstNumber(petF, 9),
          }
        : null,
      social: {
        signature: this._firstText(sF, 9) || this._firstText(sF, 14) || "",
        gender: this._firstNumber(sF, 10),
        language: this._firstText(sF, 11),
      },
      profile: {
        avatarId: this._firstNumber(pF, 1),
        outfitHex: this._firstBuffer(pF, 4) ? this._firstBuffer(pF, 4).toString("hex") : undefined,
        clothes: this._subList(pF, 5).map((item) => ({
          slot: this._firstNumber(item, 1),
          itemId: this._firstNumber(item, 2),
        })),
      },
      equipped: this._subList(fields, 5).map((item) => ({
        id: this._firstNumber(item, 1),
        itemId: this._firstNumber(item, 3),
        nameKey: this._firstText(item, 7),
      })),
      modeStats: this._subList(fields, 14).map((item) => ({
        mode: this._firstNumber(item, 1),
        points: this._firstNumber(item, 2),
      })),
      mmr: this._subList(fields, 13),
    };

    if (this._parseBool(include_raw, false)) {
      out.raw = this._toTree(res.body);
    }
    return out;
  }

  async stalk({ id = "", account_id = "", region = "IND", ...rest } = {}) {
    console.log("[FreeFire] Menjalankan 'stalk'...");
    try {
      const targetId = id || account_id;
      if (!targetId) throw new Error("Parameter 'id' (atau 'account_id') wajib diisi.");
      const session = await this._ensureSession({ region, ...rest });
      const profile = await this._stalkWithSession(targetId, session, rest);
      return { status: true, result: this._snake(profile) };
    } catch (e) {
      console.error("[FreeFire][ERR] stalk:", e.message);
      return { status: false, result: e.message };
    }
  }

  async lookup({ id = "", account_id = "", sessions = null, stop_on_error = false, ...rest } = {}) {
    console.log("[FreeFire] Menjalankan 'lookup'...");
    try {
      const targetId = id || account_id;
      if (!targetId) throw new Error("Parameter 'id' (atau 'account_id') wajib diisi.");

      let inputSessions = [];
      if (sessions) {
        inputSessions = typeof sessions === "string" ? JSON.parse(sessions) : sessions;
      } else {
        const envCreds = this._parseEnvSessions();
        inputSessions = [...envCreds, ...sessionCache.values()];
      }

      if (!Array.isArray(inputSessions) || inputSessions.length === 0) {
        inputSessions = [await this._ensureSession(rest)];
      }

      const resolvedSessions = [];
      for (const item of inputSessions) {
        if (!item) continue;
        if (item.token && item.serverUrl) {
          resolvedSessions.push(item);
        } else if (item.uid && item.password) {
          try {
            resolvedSessions.push(await this._ensureSession(item));
          } catch {}
        }
      }

      if (resolvedSessions.length === 0) {
        throw new Error("lookup requires at least one valid session with a serverUrl");
      }

      const seen = new Set();
      const attempts = [];
      const stopOnErr = this._parseBool(stop_on_error, false);

      for (const sess of resolvedSessions) {
        const base = sess.serverUrl.replace(/\/+$/, "");
        if (seen.has(base)) continue;
        seen.add(base);
        try {
          const profile = await this._stalkWithSession(targetId, sess, rest);
          return {
            status: true,
            result: this._snake({
              found: true,
              accountId: profile.accountId,
              cluster: this._clusterOf(sess),
              serverUrl: base,
              profile,
              attempts,
            }),
          };
        } catch (error) {
          attempts.push({ serverUrl: base, cluster: this._clusterOf(sess), message: error.message });
          if (stopOnErr && !/BR_ACCOUNT_NOT_FOUND/.test(error.message)) break;
        }
      }

      return {
        status: true,
        result: this._snake({
          found: false,
          accountId: Number(targetId),
          attempts,
        }),
      };
    } catch (e) {
      console.error("[FreeFire][ERR] lookup:", e.message);
      return { status: false, result: e.message };
    }
  }

  async search({ q = "", keyword = "", name = "", region = "IND", ...rest } = {}) {
    console.log("[FreeFire] Menjalankan 'search'...");
    try {
      const kw = String(keyword || q || name || "").trim();
      if (kw.length < 3) throw new Error("Parameter 'q' minimal 3 karakter.");
      const session = await this._ensureSession({ region, ...rest });
      const base = session.serverUrl.replace(/\/+$/, "");

      const res = await this._req(`${base}/FuzzySearchAccountByName`, {
        method: "POST",
        body: this._encrypt(this._encode([[1, kw]])),
        headers: this._gameHeaders(session, rest.release_version),
      });

      if (res.status !== 200) {
        throw new Error(`search failed: HTTP ${res.status}`);
      }

      const found = this._decodeWithOffset(
        res.body,
        (fields) => Array.isArray(fields[1]) && fields[1].some((item) => Buffer.isBuffer(item))
      );
      if (!found) return { status: true, result: [] };

      const items = found.fields[1]
        .filter((item) => Buffer.isBuffer(item))
        .map((item) => {
          const entry = this._decodeAt(item, 0) || {};
          return {
            accountId: this._firstNumber(entry, 1),
            nickname: this._firstText(entry, 3),
            region: this._firstText(entry, 5),
            level: this._firstNumber(entry, 6),
            likes: this._firstNumber(entry, 7),
          };
        });
      return { status: true, result: this._snake(items) };
    } catch (e) {
      console.error("[FreeFire][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async createGuest() {
    console.log("[FreeFire] Menjalankan 'create_guest'...");
    try {
      const guest = await this._registerGuestRaw();
      const token = await this._grantToken(guest.uid, guest.password);
      return { status: true, result: this._snake({ ...guest, ...token }) };
    } catch (e) {
      console.error("[FreeFire][ERR] create_guest:", e.message);
      return { status: false, result: e.message };
    }
  }

  async registerGame({ uid = "", password = "", nickname = "", region = "IND", host = "", ip = "", release_version = "" } = {}) {
    console.log("[FreeFire] Menjalankan 'register_game'...");
    try {
      if (!uid || !password) throw new Error("Parameter 'uid' dan 'password' wajib diisi.");
      const nick = String(nickname || "").trim() || `Player${Math.floor(Math.random() * 900000 + 100000)}`;
      const reg = await this._registerGameRaw(
        { uid: String(uid).trim(), password: String(password).trim() },
        nick,
        region,
        { host, ip, releaseVersion: release_version }
      );
      return { status: true, result: this._snake(reg) };
    } catch (e) {
      console.error("[FreeFire][ERR] register_game:", e.message);
      return { status: false, result: e.message };
    }
  }

  async createAccount({ nickname = "", region = "IND", host = "", ip = "", release_version = "" } = {}) {
    console.log("[FreeFire] Menjalankan 'create_account'...");
    try {
      const guest = await this._registerGuestRaw();
      const token = await this._grantToken(guest.uid, guest.password);
      const fullGuest = { ...guest, ...token };
      const nick = String(nickname || "").trim() || `Player${Math.floor(Math.random() * 900000 + 100000)}`;
      const reg = await this._registerGameRaw(fullGuest, nick, region, {
        host,
        ip,
        releaseVersion: release_version,
      });
      if (!reg.success) {
        throw new Error(`game registration rejected: HTTP ${reg.status} ${reg.message}`);
      }
      const sess = await this._majorLogin(token, { releaseVersion: release_version });
      return {
        status: true,
        result: this._snake({
          ...fullGuest,
          nickname: nick,
          region: reg.region,
          session: sess,
        }),
      };
    } catch (e) {
      console.error("[FreeFire][ERR] create_account:", e.message);
      return { status: false, result: e.message };
    }
  }

  async login({ uid = "", password = "", release_version = "", login_url = "", server_url = "" } = {}) {
    console.log("[FreeFire] Menjalankan 'login'...");
    try {
      if (!uid || !password) throw new Error("Parameter 'uid' dan 'password' wajib diisi.");
      const token = await this._grantToken(String(uid).trim(), String(password).trim());
      const sess = await this._majorLogin(token, {
        releaseVersion: release_version,
        loginUrl: login_url,
        serverUrl: server_url,
      });
      sessionCache.set(`${uid}:${sess.lockRegion || "IND"}`, sess);
      return { status: true, result: this._snake(sess) };
    } catch (e) {
      console.error("[FreeFire][ERR] login:", e.message);
      return { status: false, result: e.message };
    }
  }

  async getVersion({ version = "1.132.1", region = "VN", lang = "vi" } = {}) {
    console.log("[FreeFire] Menjalankan 'version'...");
    try {
      const url = `${VERSION_URL}?version=${encodeURIComponent(version)}&lang=${encodeURIComponent(
        lang
      )}&device=android&region=${encodeURIComponent(region)}`;
      const res = await this._req(url, {
        method: "GET",
        headers: { "User-Agent": UNITY_UA, "Accept-Encoding": "gzip" },
      });
      if (res.status !== 200) throw new Error(`version lookup failed: HTTP ${res.status}`);
      return { status: true, result: this._snake(JSON.parse(res.body.toString("utf8"))) };
    } catch (e) {
      console.error("[FreeFire][ERR] version:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "freefire",
  aliases: ["/api/game/freefire", "/api/stalker/freefire", "/api/stalker/ff"],
  description: "Free Fire Account Stalker, Multi-Cluster Lookup, Search & Version API (ggblueshark.com / garenanow.com)",
  example: "?action=stalk&id=6197446967",
  required: ["action"],
  options: {
    action: ["stalk", "lookup", "search", "version", "create_account", "create_guest", "register_game", "login"],
  },
  methods: ["GET", "POST"],
  async execute({ action, req, res, ...params }) {
    const valid = ["stalk", "lookup", "search", "version", "create_account", "create_guest", "register_game", "login"];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new FreeFire();
    try {
      let response;
      switch (action) {
        case "stalk":
          response = await api.stalk(params);
          break;
        case "lookup":
          response = await api.lookup(params);
          break;
        case "search":
          response = await api.search(params);
          break;
        case "version":
          response = await api.getVersion(params);
          break;
        case "create_account":
          response = await api.createAccount(params);
          break;
        case "create_guest":
          response = await api.createGuest();
          break;
        case "register_game":
          response = await api.registerGame(params);
          break;
        case "login":
          response = await api.login(params);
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