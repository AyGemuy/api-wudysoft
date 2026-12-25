import axios from "axios";
import net from "node:net";
import crypto from "node:crypto";

const BUNDLE_ID = "com.bw.ud.googleplay";
const APP_VERSION = "1.178.0";
const VERSION_KEY = "MJ2_ANDROID_117800";
const VERSION_NUMBER = 117800;
const STARTUP_BASE = "https://a.portal-platform.tap4fun.com/b2/url_get/online/";
const PVC_VER = 182;

const CMD = {
  LOGIN_REQ: 1,
  LOGIN_ACK: 2,
  USER_INFO_REQ: 60,
  USER_INFO_ACK: 61,
  SEARCH_NAME_REQ: 318,
  SEARCH_NAME_ACK: 319,
  SEARCH_USERS_REQ: 343,
  SEARCH_USERS_ACK: 344,
  HEART_BEAT_REQ: 10005,
  COMMON_ACK: 10000,
  SESSION_TOKEN_NTF: 10011,
  SESSION_CTRL_NTF: 10012,
};

function linearity(k) {
  const t = (k ^ (k >>> 6) ^ (k >>> 31) ^ (k >>> 4) ^ (k >>> 2) ^ (k >>> 1)) >>> 0;
  return (((t << 31) >>> 0) | (k >>> 1)) >>> 0;
}

class Pike {
  constructor(bytes) {
    this.ok = false;
    if (!bytes || bytes.length < 8) return;
    const k1 = bytes.readUInt32BE(0);
    const k2 = bytes.readUInt32BE(4);
    if ((k1 | k2) === 0) return;
    this.ok = true;
    const seed =
      (((k1 & 0x1fe0) << 11) |
        ((k1 >>> 15) & 0xff) |
        (((k2 & ~7) << 21) >>> 0) |
        (0xff00 & (k2 >>> 15))) >>>
      0;
    const msd = (seed ^ 0x05027919) >>> 0;
    const seeds = [
      msd,
      (((msd << 1) & 0xaaaaaaaa) | ((msd >>> 1) & 0x55555555)) >>> 0,
      (~(((msd << 4) & 0xf0f0f0f0) | ((msd >>> 4) & 0x0f0f0f0f))) >>> 0,
    ];
    this.dis = [
      [55, 24],
      [57, 7],
      [58, 19],
    ];
    this.bufs = [];
    this.idx = [63, 63, 63];
    this.carry = [0, 0, 0];
    for (const s of seeds) {
      let x = linearity(s);
      const buf = new Array(64);
      for (let j = 0; j < 64; j++) {
        for (let n = 0; n < 32; n++) x = linearity(x);
        buf[j] = x;
      }
      this.bufs.push(buf);
    }
    this.ks = Buffer.alloc(0);
    this.pos = 0;
  }

  clock(i) {
    this.idx[i] = (this.idx[i] + 1) & 63;
    const [d1, d2] = this.dis[i];
    const a = this.bufs[i][(this.idx[i] - d1) & 63];
    const b = this.bufs[i][(this.idx[i] - d2) & 63];
    const v = (a + b) >>> 0;
    this.bufs[i][this.idx[i]] = v;
    this.carry[i] = v < a || v < b ? 1 : 0;
  }

  generate() {
    const out = Buffer.alloc(4096);
    for (let n = 0; n < 1024; n++) {
      const s = this.carry[0] + this.carry[1] + this.carry[2];
      if (s === 0 || s === 3) {
        this.clock(0);
        this.clock(1);
        this.clock(2);
      } else {
        const want = s === 2 ? 1 : 0;
        for (let i = 0; i < 3; i++) if (this.carry[i] === want) this.clock(i);
      }
      out.writeUInt32LE(
        (this.bufs[0][this.idx[0]] ^ this.bufs[1][this.idx[1]] ^ this.bufs[2][this.idx[2]]) >>> 0,
        n * 4
      );
    }
    this.ks = out;
    this.pos = 0;
  }

  codec(data) {
    if (!this.ok) return data;
    const out = Buffer.from(data);
    for (let i = 0; i < out.length; i++) {
      if (this.pos >= this.ks.length) this.generate();
      out[i] ^= this.ks[this.pos++];
    }
    return out;
  }
}

class Writer {
  constructor() {
    this.parts = [];
  }
  raw(b) {
    this.parts.push(b);
    return this;
  }
  i8(v) {
    return this.raw(Buffer.from([v & 0xff]));
  }
  i16(v) {
    const b = Buffer.alloc(2);
    b.writeInt16BE(v);
    return this.raw(b);
  }
  i32(v) {
    const b = Buffer.alloc(4);
    b.writeInt32BE(v);
    return this.raw(b);
  }
  u32(v) {
    const b = Buffer.alloc(4);
    b.writeUInt32BE(v >>> 0);
    return this.raw(b);
  }
  i64(v) {
    const b = Buffer.alloc(8);
    b.writeBigInt64BE(BigInt(v));
    return this.raw(b);
  }
  str(s) {
    const b = Buffer.from(String(s ?? ""), "utf8");
    return this.i16(b.length).raw(b);
  }
  build() {
    return Buffer.concat(this.parts);
  }
}

class Reader {
  constructor(buf) {
    this.b = buf;
    this.p = 0;
  }
  i8() {
    return this.b[this.p++];
  }
  bool() {
    return this.i8() === 1;
  }
  i16() {
    const v = this.b.readInt16BE(this.p);
    this.p += 2;
    return v;
  }
  i32() {
    const v = this.b.readInt32BE(this.p);
    this.p += 4;
    return v;
  }
  i64() {
    const v = this.b.readBigInt64BE(this.p);
    this.p += 8;
    return Number(v);
  }
  str() {
    const n = this.i16();
    const v = this.b.subarray(this.p, this.p + n).toString("utf8");
    this.p += n;
    return v;
  }
  sized() {
    const n = this.b.readUInt16BE(this.p);
    const start = this.p;
    this.p += 2;
    const inner = this.b.subarray(this.p, start + 2 + n);
    this.p = start + 2 + n;
    return inner;
  }
  skipSized() {
    this.sized();
  }
  listOf(fn) {
    const inner = new Reader(this.sized());
    const count = inner.b.readUInt16BE(0);
    inner.p = 2;
    const out = [];
    for (let i = 0; i < count; i++) out.push(fn(inner));
    return out;
  }
}

function lz4Decompress(src, origSize) {
  const out = Buffer.alloc(origSize);
  let sp = 0;
  let dp = 0;
  while (sp < src.length) {
    const token = src[sp++];
    let litLen = token >> 4;
    if (litLen === 15) {
      let b;
      do {
        b = src[sp++];
        litLen += b;
      } while (b === 255);
    }
    src.copy(out, dp, sp, sp + litLen);
    sp += litLen;
    dp += litLen;
    if (sp >= src.length) break;
    const offset = src.readUInt16LE(sp);
    sp += 2;
    let matchLen = token & 0x0f;
    if (matchLen === 15) {
      let b;
      do {
        b = src[sp++];
        matchLen += b;
      } while (b === 255);
    }
    matchLen += 4;
    for (let i = 0; i < matchLen; i++) {
      out[dp] = out[dp - offset];
      dp++;
    }
  }
  return out.subarray(0, dp);
}

function parseUserInfo(r) {
  const u = {};
  u.id = r.i64();
  u.locationServerId = r.i16();
  u.homeServerId = r.i16();
  u.name = r.str();
  u.level = r.i16();
  u.icon = r.i16();
  u.power = r.i64();
  u.killCount = r.i64();
  u.cityId = r.i64();
  u.x = r.i16();
  u.y = r.i16();
  const alliance = new Reader(r.sized());
  u.alliance = alliance.b.length >= 2 ? { id: alliance.i32(), name: alliance.str(), abbr: alliance.str() } : null;
  u.powerRank = r.i32();
  u.vip = r.i16();
  r.i64();
  r.skipSized();
  u.jid = r.str();
  u.likeNum = r.i32();
  u.isLiked = r.bool();
  u.sign = r.str();
  u.avatar = r.str();
  u.lang = r.i8();
  u.nationalFlag = r.i16();
  u.bitFlag = r.i16();
  u.newRole = r.bool();
  u.cityEnergy = r.i32();
  r.str();
  r.skipSized();
  u.currentAvatarFrame = r.i16();
  u.bindRewardState = r.i8();
  u.newSign = r.str();
  u.favorAgent = r.i16();
  u.skin = r.i32();
  u.agentPose = r.i16();
  u.faction = r.i16();
  u.citySkin = r.i16();
  r.skipSized();
  u.vipSwitch = r.bool();
  u.archiveLevel = r.i16();
  u.bitLabel = r.i64();
  u.cityNameplate = r.i16();
  u.chatBubble = r.i16();
  r.skipSized();
  u.serverMap = r.str();
  u.hqLevel = r.i16();
  u.cityEffect = r.i16();
  r.skipSized();
  u.mainMarchSkin = r.i32();
  u.killScore = r.i64();
  r.skipSized();
  u.briefBackground = r.i32();
  u.briefBackgroundEffect = r.i32();
  u.mainConqueredCitySkin = r.i16();
  r.skipSized();
  u.userNtfTime = r.i16();
  u.userNtfedTime = r.i16();
  u.adChannel = r.str();
  u.skinAchvLevel = r.i16();
  u.dailyHelpPutoutFireCount = r.i32();
  u.dailyHelpPutoutFireNextResetDt = r.i64();
  return u;
}

function parseRankinfo(r) {
  return {
    rank: r.i32(),
    alliance: r.str(),
    name: r.str(),
    power: r.i64(),
    serverId: r.i16(),
    icon: r.i16(),
    avatar: r.str(),
    avatarFrame: r.i16(),
    allianceLogo: r.i16(),
    allianceColor: r.i16(),
    id: r.i64(),
    vipLevel: r.i16(),
    favorAgent: r.i16(),
    skin: r.i32(),
  };
}

function parseAllianceBrief(r) {
  const a = {};
  a.serverId = r.i16();
  a.allianceId = r.i32();
  a.force = r.i64();
  a.founderId = r.i64();
  a.founderName = r.str();
  a.ownerId = r.i64();
  a.ownerName = r.str();
  a.ownerServerId = r.i16();
  a.ownerIcon = r.i16();
  a.ownerAvatar = r.str();
  a.color = r.i16();
  a.logo = r.i16();
  a.name = r.str();
  a.abbr = r.str();
  a.lang = r.str();
  a.desc = r.str();
  a.headline = r.str();
  a.open = r.bool();
  a.memberCount = r.i16();
  a.maxMemberCount = r.i16();
  a.giftLevel = r.i16();
  a.giftPoints = r.i64();
  a.giftFortunePoints = r.i64();
  a.landCount = r.i64();
  a.glory = r.i16();
  r.skipSized();
  a.gameInstructor = r.bool();
  a.power = r.i64();
  a.level = r.i32();
  r.skipSized();
  r.skipSized();
  a.funds = r.i64();
  a.cash = r.i64();
  r.skipSized();
  a.maxCash = r.i64();
  a.descEditor = r.str();
  a.descEditTime = r.i64();
  r.skipSized();
  a.kvkCash = r.i64();
  a.kvkMaxCash = r.i64();
  a.joinHqLevel = r.i16();
  a.joinPower = r.i64();
  a.curAsBoardDifficulty = r.i8();
  a.isMercenary = r.bool();
  return a;
}

function parseAllianceMember(r) {
  const m = {};
  m.userId = r.i64();
  m.name = r.str();
  m.rank = r.i16();
  m.force = r.i64();
  m.title = r.i16();
  m.icon = r.i16();
  m.avatar = r.str();
  r.skipSized();
  m.killCount = r.i64();
  m.lastOfflineTime = r.i64();
  m.landCount = r.i64();
  const pos = new Reader(r.sized());
  m.serverId = pos.i16();
  const tile = new Reader(pos.sized());
  m.x = tile.i16();
  m.y = tile.i16();
  m.mapGuid = tile.i64();
  m.avatarFrame = r.i16();
  r.skipSized();
  m.monumentId = r.i64();
  m.cityId = r.i64();
  m.weeklyDonate = r.i64();
  m.weeklyHelp = r.i64();
  m.landResFull = r.bool();
  m.vip = r.i16();
  r.skipSized();
  m.kvkLandResFull = r.bool();
  m.isMinor = r.bool();
  m.strongNtfTimestamp = r.i64();
  return m;
}

class SeaWarSession {
  constructor({ host, port, identity, auth }) {
    this.host = host;
    this.port = port;
    this.identity = identity;
    this.auth = auth;
    this.buf = Buffer.alloc(0);
    this.waiters = new Map();
    this.enc = null;
    this.dec = null;
    this.me = null;
  }

  connect() {
    return new Promise((resolve, reject) => {
      this.sock = net.createConnection(this.port, this.host);
      this.sock.once("error", reject);
      this.sock.on("data", (d) => this.onData(d));
      this.sock.on("error", () => {});
      this.ctrlResolve = resolve;
      this.ctrlReject = reject;
      this.ctrlTimer = setTimeout(() => reject(new Error("timeout waiting SESSION_CTRL")), 20_000);
    });
  }

  onData(d) {
    this.buf = Buffer.concat([this.buf, d]);
    for (;;) {
      if (this.buf.length < 2) return;
      let len = this.buf.readUInt16BE(0);
      let hdr = 2;
      if (len === 0xffff) {
        if (this.buf.length < 6) return;
        len = this.buf.readInt32BE(2);
        hdr = 6;
      }
      if (this.buf.length < hdr + len) return;
      let body = this.buf.subarray(hdr, hdr + len);
      this.buf = this.buf.subarray(hdr + len);
      if (this.dec) body = this.dec.codec(body);
      let cmd = body.readUInt16BE(2);
      let payload = body.subarray(4);
      if (cmd === 777 || cmd === 1342) {
        const origSize = payload.readInt32BE(0);
        const compLen = cmd === 777 ? payload.readUInt16BE(4) : payload.readInt32BE(4);
        const comp = payload.subarray(cmd === 777 ? 6 : 8, (cmd === 777 ? 6 : 8) + compLen);
        const inner = lz4Decompress(comp, origSize);
        cmd = inner.readUInt16BE(2);
        payload = inner.subarray(4);
      }
      if (cmd === CMD.SESSION_CTRL_NTF && this.ctrlResolve) {
        const r = new Reader(payload);
        r.i32();
        const tu = r.i16();
        const td = r.i16();
        const upInner = r.sized();
        const up = upInner.subarray(2, 2 + upInner.readUInt16BE(0));
        const downInner = r.sized();
        const down = downInner.subarray(2, 2 + downInner.readUInt16BE(0));
        if (tu === 2) this.enc = new Pike(up);
        if (td === 2) this.dec = new Pike(down);
        clearTimeout(this.ctrlTimer);
        const resolve = this.ctrlResolve;
        this.ctrlResolve = null;
        resolve();
        continue;
      }
      const waiter = this.waiters.get(cmd);
      if (waiter) {
        this.waiters.delete(cmd);
        waiter(payload);
      }
      if (cmd === CMD.COMMON_ACK) {
        const r = new Reader(payload);
        const api = r.i16();
        const code = r.i16();
        for (const [c, w] of this.waiters) {
          if (w.api === api) {
            this.waiters.delete(c);
            w.reject(new Error(`gate api ${api} code ${code}`));
          }
        }
      }
    }
  }

  send(cmd, payload = Buffer.alloc(0)) {
    let body = Buffer.concat([Buffer.from([0, 0, (cmd >> 8) & 0xff, cmd & 0xff]), payload]);
    if (this.enc) body = this.enc.codec(body);
    const hdr = Buffer.alloc(2);
    hdr.writeUInt16BE(body.length);
    this.sock.write(Buffer.concat([hdr, body]));
  }

  request(reqCmd, ackCmd, payload, timeoutMs = 15_000) {
    return new Promise((resolve, reject) => {
      const waiter = (p) => resolve(p);
      waiter.api = reqCmd;
      waiter.reject = reject;
      this.waiters.set(ackCmd, waiter);
      setTimeout(() => {
        if (this.waiters.delete(ackCmd)) reject(new Error(`timeout cmd ${reqCmd}`));
      }, timeoutMs);
      this.send(reqCmd, payload);
    });
  }

  async login(serverId) {
    await this.connect();
    const w = new Writer();
    w.u32(PVC_VER)
      .i8(1)
      .str(this.auth.token)
      .str(this.identity.loginName)
      .str("0.0.0.0")
      .str(APP_VERSION)
      .str("Android OS 14 / API-34")
      .str("")
      .str(this.identity.deviceId)
      .i32(4)
      .str("en")
      .str("")
      .i16(1)
      .i64(this.auth.user_id)
      .i8(0)
      .i16(serverId)
      .str("")
      .str(BUNDLE_ID)
      .i32(37)
      .str("ID")
      .i8(0)
      .i8(0)
      .str("")
      .str("")
      .str("")
      .str("")
      .str("")
      .i32(0)
      .i32(0)
      .i32(0)
      .str("")
      .str("")
      .str("");
    const payload = await this.request(CMD.LOGIN_REQ, CMD.LOGIN_ACK, w.build(), 30_000);
    this.me = parseUserInfo(new Reader(payload));
    return this.me;
  }

  close() {
    if (this.ctrlTimer) clearTimeout(this.ctrlTimer);
    if (this.sock) this.sock.destroy();
  }
}

let cachedGuest = null;

class SeaWar {
  constructor() {
    this.client = axios.create({ timeout: 20_000, validateStatus: () => true });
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

  _newGuestIdentity() {
    const udid = crypto.randomUUID();
    return {
      udid,
      deviceId: crypto.randomBytes(8).toString("hex"),
      userName: `name${udid}`,
      password: `pass${udid}`,
      loginName: `anonymous:name${udid}.2`,
    };
  }

  async _fetchRetry(method, url, body = null) {
    let last;
    for (let i = 0; i < 3; i++) {
      try {
        const res = await this.client({
          method,
          url,
          data: body ? JSON.stringify(body) : undefined,
        });
        if (res.status >= 400) throw new Error(`HTTP ${res.status} ${url}`);
        return res.data;
      } catch (e) {
        last = e;
      }
    }
    throw last;
  }

  async _ensureGuest(force = false) {
    if (!force && cachedGuest) return cachedGuest;
    console.log("[SeaWar] Mengambil startup & login guest...");
    const identity = this._newGuestIdentity();
    const startup = await this._fetchRetry(
      "GET",
      `${STARTUP_BASE}${VERSION_KEY}?appVersion=${VERSION_NUMBER}&udid=${encodeURIComponent(identity.udid)}`
    );
    if (startup.Error) throw new Error(`startup: ${startup.Error}`);
    const authAddr = startup.AuthAddr;
    const auth = await this._fetchRetry("POST", `https://${authAddr}/auth`, {
      action_type: 1,
      login_name: identity.loginName,
      pwd: identity.password,
      device_id: identity.deviceId,
      open_udid: "",
      platform_id: 1,
      locale: "ID",
      server_id: 0,
      user_id: 0,
      mode: 0,
      appid: "",
      captcha: "",
      bit_flag: 1,
      os_version: "Android OS 14 / API-34",
      device_name: "",
      device_id_type: 4,
      ask_verify: true,
      last_vtime: 0,
      bundle_id: BUNDLE_ID,
      appChan: 2,
      publishArea: "",
      share_app_ids: null,
      locale_lang: "en",
      appVer: APP_VERSION,
    });
    if (auth.code !== 0) throw new Error(`auth code ${auth.code}`);
    const gate = (startup.AddrList?.addr_en || "b2.skyline.tap4fun.com:30350").split(":");
    cachedGuest = { startup, auth, identity, host: gate[0], port: Number(gate[1] || 30350) };
    return cachedGuest;
  }

  async _withSession(fn) {
    let g = await this._ensureGuest(false);
    let session = new SeaWarSession({ host: g.host, port: g.port, identity: g.identity, auth: g.auth });
    try {
      await session.login(g.auth.server_id);
      return await fn(session, g);
    } catch (err) {
      session.close();
      if (/gate api|timeout|auth/i.test(err.message)) {
        g = await this._ensureGuest(true);
        session = new SeaWarSession({ host: g.host, port: g.port, identity: g.identity, auth: g.auth });
        await session.login(g.auth.server_id);
        return await fn(session, g);
      }
      throw err;
    } finally {
      session.close();
    }
  }

  async stalk({ id = "", user_id = "" } = {}) {
    console.log("[SeaWar] Menjalankan 'stalk'...");
    try {
      const uid = String(user_id || id || "").trim();
      if (!uid) throw new Error("Parameter 'id' (atau 'user_id') wajib diisi.");
      const data = await this._withSession(async (session) => {
        const payload = await session.request(
          CMD.USER_INFO_REQ,
          CMD.USER_INFO_ACK,
          new Writer().i64(uid).i64(0).i32(0).build()
        );
        return parseUserInfo(new Reader(payload));
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[SeaWar][ERR] stalk:", e.message);
      return { status: false, result: e.message };
    }
  }

  async userStatistics({ id = "", user_id = "" } = {}) {
    console.log("[SeaWar] Menjalankan 'statistics'...");
    try {
      const uid = String(user_id || id || "").trim();
      if (!uid) throw new Error("Parameter 'id' (atau 'user_id') wajib diisi.");
      const data = await this._withSession(async (session) => {
        const payload = await session.request(423, 424, new Writer().i64(uid).build());
        const r = new Reader(payload);
        const userId = r.i64();
        const infos = r.listOf((inner) => ({ type: inner.i16(), value: inner.i64() }));
        return { userId, infos };
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[SeaWar][ERR] statistics:", e.message);
      return { status: false, result: e.message };
    }
  }

  async searchUsers({ q = "", prefix = "", name = "" } = {}) {
    console.log("[SeaWar] Menjalankan 'search_users'...");
    try {
      const kw = String(prefix || q || name || "").trim();
      if (!kw) throw new Error("Parameter 'q' (atau 'prefix') wajib diisi.");
      const data = await this._withSession(async (session) => {
        const payload = await session.request(CMD.SEARCH_USERS_REQ, CMD.SEARCH_USERS_ACK, new Writer().str(kw).build());
        const r = new Reader(payload);
        return r.listOf((u) => ({
          id: u.i64(),
          name: u.str(),
          icon: u.i16(),
          power: u.i64(),
          killCount: u.i64(),
          allianceId: u.i32(),
          allianceName: u.str(),
          allianceAbbr: u.str(),
          serverId: u.i16(),
          hqLevel: u.i16(),
          avatar: u.str(),
          avatarFrame: u.i16(),
        }));
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[SeaWar][ERR] search_users:", e.message);
      return { status: false, result: e.message };
    }
  }

  async searchName({ q = "", prefix = "", name = "", type = 0, mode = 0 } = {}) {
    console.log("[SeaWar] Menjalankan 'search_name'...");
    try {
      const kw = String(prefix || q || name || "").trim();
      if (!kw) throw new Error("Parameter 'q' (atau 'prefix') wajib diisi.");
      const data = await this._withSession(async (session) => {
        const payload = await session.request(
          CMD.SEARCH_NAME_REQ,
          CMD.SEARCH_NAME_ACK,
          new Writer().str(kw).i16(Number(type) || 0).i16(Number(mode) || 0).build()
        );
        const r = new Reader(payload);
        const resultType = r.i16();
        const list = r.listOf((inner) => ({ name: inner.str(), id: inner.i64() }));
        return { type: resultType, list };
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[SeaWar][ERR] search_name:", e.message);
      return { status: false, result: e.message };
    }
  }

  async powerRank({ start = 0, count = 50 } = {}) {
    console.log("[SeaWar] Menjalankan 'power_rank'...");
    try {
      const data = await this._withSession(async (session) => {
        const payload = await session.request(135, 136, new Writer().i32(Number(start) || 0).i32(Number(count) || 50).build());
        return new Reader(payload).listOf((r) => parseRankinfo(r));
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[SeaWar][ERR] power_rank:", e.message);
      return { status: false, result: e.message };
    }
  }

  async detailRank({ type = 0, start = 0, count = 50 } = {}) {
    console.log("[SeaWar] Menjalankan 'detail_rank'...");
    try {
      const data = await this._withSession(async (session) => {
        const payload = await session.request(
          175,
          176,
          new Writer().i16(Number(type) || 0).i32(Number(start) || 0).i32(Number(count) || 50).build()
        );
        const r = new Reader(payload);
        const resultType = r.i16();
        return { type: resultType, list: r.listOf((inner) => parseRankinfo(inner)) };
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[SeaWar][ERR] detail_rank:", e.message);
      return { status: false, result: e.message };
    }
  }

  async userRank({ type = 0, start = 0, count = 50 } = {}) {
    console.log("[SeaWar] Menjalankan 'user_rank'...");
    try {
      const data = await this._withSession(async (session) => {
        const payload = await session.request(
          149,
          150,
          new Writer().i16(Number(type) || 0).i32(Number(start) || 0).i32(Number(count) || 50).build()
        );
        const r = new Reader(payload);
        return r.listOf((inner) => {
          const type2 = inner.i16();
          const infos = inner.listOf((x) => parseRankinfo(x));
          return { type: type2, infos, userRank: inner.i32() };
        });
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[SeaWar][ERR] user_rank:", e.message);
      return { status: false, result: e.message };
    }
  }

  async searchAlliance({ q = "", prefix = "", name = "", type = 0, mode = 0 } = {}) {
    console.log("[SeaWar] Menjalankan 'search_alliance'...");
    try {
      const kw = String(prefix || q || name || "").trim();
      if (!kw) throw new Error("Parameter 'q' (atau 'prefix') wajib diisi.");
      const data = await this._withSession(async (session) => {
        const payload = await session.request(
          353,
          354,
          new Writer().str(kw).i16(Number(type) || 0).i16(Number(mode) || 0).build()
        );
        const r = new Reader(payload);
        const resultType = r.i16();
        return { type: resultType, list: r.listOf((inner) => parseAllianceBrief(inner)) };
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[SeaWar][ERR] search_alliance:", e.message);
      return { status: false, result: e.message };
    }
  }

  async allianceList() {
    console.log("[SeaWar] Menjalankan 'alliances'...");
    try {
      const data = await this._withSession(async (session) => {
        const payload = await session.request(50, 51, Buffer.alloc(0));
        return new Reader(payload).listOf((inner) => parseAllianceBrief(inner));
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[SeaWar][ERR] alliances:", e.message);
      return { status: false, result: e.message };
    }
  }

  async allianceMembers({ id = "", alliance_id = "" } = {}) {
    console.log("[SeaWar] Menjalankan 'alliance_members'...");
    try {
      const aid = Number(alliance_id || id);
      if (!aid) throw new Error("Parameter 'alliance_id' (atau 'id') wajib diisi.");
      const data = await this._withSession(async (session) => {
        const payload = await session.request(58, 59, new Writer().i32(aid).build());
        const r = new Reader(payload);
        const brief = parseAllianceBrief(new Reader(r.sized()));
        const members = r.listOf((inner) => parseAllianceMember(inner));
        return { brief, members };
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[SeaWar][ERR] alliance_members:", e.message);
      return { status: false, result: e.message };
    }
  }

  async serverInfo() {
    console.log("[SeaWar] Menjalankan 'server_info'...");
    try {
      const g = await this._ensureGuest(false);
      const list = await this._fetchRetry("POST", `https://${g.startup.AuthAddr}/serverlist`, {
        bundle_id: BUNDLE_ID,
        locale: "en",
        openUdid: g.identity.udid,
        clientVersion: VERSION_KEY,
        publishArea: "",
      });
      return { status: true, result: this._snake({ startup: g.startup, servers: list }) };
    } catch (e) {
      console.error("[SeaWar][ERR] server_info:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "seawar",
  aliases: ["/api/game/seawar", "/api/stalker/seawar", "/api/stalker/battlewarship"],
  description: "Sea War / Battle Warship Account & Alliance Stalker API (Tap4Fun TCP)",
  example: "?action=power_rank&count=20",
  required: ["action"],
  options: {
    action: [
      "stalk",
      "statistics",
      "search_users",
      "search_name",
      "power_rank",
      "detail_rank",
      "user_rank",
      "search_alliance",
      "alliances",
      "alliance_members",
      "server_info",
    ],
  },
  methods: ["GET", "POST"],
  async execute({ action, req, res, ...params }) {
    const valid = [
      "stalk",
      "statistics",
      "search_users",
      "search_name",
      "power_rank",
      "detail_rank",
      "user_rank",
      "search_alliance",
      "alliances",
      "alliance_members",
      "server_info",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new SeaWar();
    try {
      let response;
      switch (action) {
        case "stalk":
          response = await api.stalk(params);
          break;
        case "statistics":
          response = await api.userStatistics(params);
          break;
        case "search_users":
        case "search":
          response = await api.searchUsers(params);
          break;
        case "search_name":
          response = await api.searchName(params);
          break;
        case "power_rank":
        case "rank":
          response = await api.powerRank(params);
          break;
        case "detail_rank":
          response = await api.detailRank(params);
          break;
        case "user_rank":
          response = await api.userRank(params);
          break;
        case "search_alliance":
          response = await api.searchAlliance(params);
          break;
        case "alliances":
          response = await api.allianceList();
          break;
        case "alliance_members":
        case "alliance":
          response = await api.allianceMembers(params);
          break;
        case "server_info":
          response = await api.serverInfo();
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