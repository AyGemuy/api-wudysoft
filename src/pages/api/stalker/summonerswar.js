import axios from "axios";
import crypto from "node:crypto";
import zlib from "node:zlib";

const GAME_INDEX = 2624;
const GATEWAY_KEY = "Gr4S2eiNl7zq5MrU";
const CHAT_KEY = "E2wN5Eo0t4gle92Z";
const AES_IV = Buffer.alloc(16);
const APP_VERSION = "9.4.3";
const BATTLE_VERSION = 96001;
const DEFAULT_PROTO_VERSION = 13400;
const DEFAULT_INFOCSV = "4.08.64_Bs2K3n6M";
const VERSION_INFO_PROTO_VERSION = 11610;
const LOCATION_URL = "https://summonerswar-gb.qpyou.cn/api/location_c2.php";

const REGION_IDS = { global: 1, korea: 2, japan: 3, china: 4, sea: 5, europe: 6 };
const REGION_NAMES = { 1: "global", 2: "korea", 3: "japan", 4: "china", 5: "sea", 6: "europe" };
const RET_CODES = {
  SUCCESS: 0,
  INVALID_REQUEST: 1002,
  AUTH_FAILED: 1003,
  MISSING_COMMAND: 1004,
  PROTOCOL_MISMATCH: 1005,
  INFOCSV_MISMATCH: 1006,
  LOGIN_REQUIRED: 2005,
};

class SummonersWar {
  constructor() {
    this.locationUrl = LOCATION_URL;
    this.gatewayKey = GATEWAY_KEY;
    this.client = axios.create({
      timeout: 25_000,
      responseType: "text",
      transformResponse: [(data) => data],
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

  _nowSeconds() {
    return Math.floor(Date.now() / 1000);
  }

  _resolveServerId({ server_id, serverId, region } = {}) {
    if (region) {
      const key = String(region).trim().toLowerCase();
      if (REGION_IDS[key]) return REGION_IDS[key];
    }
    const num = Number(serverId ?? server_id);
    if (Number.isInteger(num) && num > 0) return num;
    return REGION_IDS.global;
  }

  _resolvePositiveId(value, name) {
    const valid =
      (typeof value === "number" && Number.isInteger(value) && value > 0) ||
      (typeof value === "string" && /^[1-9]\d*$/.test(value.trim()));
    if (!valid) throw new Error(`${name} must be a positive integer`);
    return Number(value);
  }

  _parseSession(params = {}) {
    let sess = params.session;
    if (typeof sess === "string") {
      try {
        sess = JSON.parse(sess);
      } catch {
        sess = {};
      }
    }
    const base = sess && typeof sess === "object" ? { ...sess } : {};
    if (params.session_key && !base.sessionKey) base.sessionKey = params.session_key;
    if (params.sessionKey && !base.sessionKey) base.sessionKey = params.sessionKey;
    if (params.channel_uid !== undefined && base.channelUid === undefined) base.channelUid = Number(params.channel_uid);
    if (params.uid !== undefined && base.uid === undefined) base.uid = Number(params.uid);
    if (params.session_wizard_id !== undefined && base.wizardId === undefined) {
      base.wizardId = Number(params.session_wizard_id);
    }
    return base;
  }

  _encryptPayload(payload, key = this.gatewayKey) {
    const cipher = crypto.createCipheriv("aes-128-cbc", Buffer.from(key), AES_IV);
    const text = Buffer.isBuffer(payload) ? payload : typeof payload === "string" ? payload : JSON.stringify(payload);
    return Buffer.concat([cipher.update(text), cipher.final()]).toString("base64");
  }

  _decryptRawPayload(encoded, key = this.gatewayKey) {
    const decipher = crypto.createDecipheriv("aes-128-cbc", Buffer.from(key), AES_IV);
    return Buffer.concat([decipher.update(Buffer.from(String(encoded).trim(), "base64")), decipher.final()]);
  }

  _decryptPayload(encoded, key = this.gatewayKey) {
    const raw = this._decryptRawPayload(encoded, key);
    let text;
    try {
      text = zlib.inflateSync(raw).toString("utf8");
    } catch {
      text = raw.toString("utf8");
    }
    return JSON.parse(text);
  }

  async _postEncrypted(url, payload, options = {}) {
    const res = await this.client.post(url, this._encryptPayload(payload, options.key ?? this.gatewayKey), {
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        ...(options.headers ?? {}),
      },
    });
    const raw = String(res.data ?? "");
    if (res.status < 200 || res.status >= 300) {
      return { ok: false, status: res.status, url, raw, data: null };
    }
    try {
      return {
        ok: true,
        status: res.status,
        url,
        data: this._decryptPayload(raw, options.key ?? this.gatewayKey),
      };
    } catch (error) {
      return { ok: false, status: res.status, url, raw, data: null, error: error.message };
    }
  }

  async getLocations({ url = this.locationUrl } = {}) {
    console.log("[SummonersWar] Menjalankan 'locations'...");
    try {
      const res = await this._postEncrypted(url, {});
      if (!res.ok) throw new Error(res.error || `HTTP ${res.status}`);
      return { status: true, result: this._snake(res) };
    } catch (e) {
      console.error("[SummonersWar][ERR] locations:", e.message);
      return { status: false, result: e.message };
    }
  }

  async _regionUrls(serverId = REGION_IDS.global, locationUrl = this.locationUrl) {
    const res = await this._postEncrypted(locationUrl, {});
    const entry = res.data?.server_url_list?.find((s) => s.server_id === Number(serverId));
    if (!entry) throw new Error(`Region ${serverId} not found in location_c2 response`);
    return {
      ...entry,
      region: REGION_NAMES[entry.server_id] ?? null,
      tvalue: res.data.tvalue,
    };
  }

  async getRegionUrls(params = {}) {
    console.log("[SummonersWar] Menjalankan 'region'...");
    try {
      const sid = this._resolveServerId(params);
      const data = await this._regionUrls(sid, params.location_url || this.locationUrl);
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[SummonersWar][ERR] region:", e.message);
      return { status: false, result: e.message };
    }
  }

  async getVersionInfo(params = {}) {
    console.log("[SummonersWar] Menjalankan 'version_info'...");
    try {
      const sid = this._resolveServerId(params);
      const target = params.url || (await this._regionUrls(sid)).version;
      const response = await this._postEncrypted(target, {
        game_index: Number(params.game_index) || GAME_INDEX,
        proto_ver: Number(params.proto_version) || VERSION_INFO_PROTO_VERSION,
        channel_uid: Number(params.channel_uid) || 0,
      });
      const topics = Object.fromEntries((response.data?.version_data ?? []).map((item) => [item.topic, item.version]));
      return { status: true, result: this._snake({ ...response, url: target, topics }) };
    } catch (e) {
      console.error("[SummonersWar][ERR] version_info:", e.message);
      return { status: false, result: e.message };
    }
  }

  async getGameVersion(params = {}) {
    console.log("[SummonersWar] Menjalankan 'version'...");
    try {
      const res = await this.getVersionInfo(params);
      if (!res.status) return res;
      const result = res.result;
      if (!result.ok || !result.data) throw new Error("Failed to fetch version_info_c2");
      const protocol = Number(result.topics?.protocol);
      if (!result.topics?.protocol || !result.topics?.infocsv || !Number.isInteger(protocol) || protocol <= 0) {
        throw new Error("version_info_c2 response missing protocol or infocsv");
      }
      return {
        status: true,
        result: this._snake({
          protocol,
          infocsv: result.topics.infocsv,
          cdnres: result.topics.cdnres ?? null,
          text: result.topics.text ?? null,
          intro: result.topics.intro ?? null,
          topics: result.topics,
          raw: result.data,
        }),
      };
    } catch (e) {
      console.error("[SummonersWar][ERR] version:", e.message);
      return { status: false, result: e.message };
    }
  }

  async getServerStatus(params = {}) {
    console.log("[SummonersWar] Menjalankan 'server_status'...");
    try {
      const sid = this._resolveServerId(params);
      const target = params.url || (await this._regionUrls(sid)).status;
      const response = await this._postEncrypted(target, {
        game_index: Number(params.game_index) || GAME_INDEX,
        proto_ver: Number(params.proto_version) || DEFAULT_PROTO_VERSION,
        channel_uid: Number(params.channel_uid) || 0,
      });
      return { status: true, result: this._snake(response) };
    } catch (e) {
      console.error("[SummonersWar][ERR] server_status:", e.message);
      return { status: false, result: e.message };
    }
  }

  async _gatewayRequest(command, bodyParams = {}, options = {}) {
    if (typeof command !== "string" || !command) throw new Error("command is required");
    const session = this._parseSession(options);
    const serverId = this._resolveServerId({ ...options, serverId: options.server_id ?? options.serverId ?? session.serverId });
    const target = options.gateway_url || options.gatewayUrl || (await this._regionUrls(serverId)).gateway;
    const channelUid = options.channel_uid ?? options.channelUid ?? session.channelUid ?? session.uid ?? 0;
    const protoVersion = Number(options.proto_version ?? options.protoVersion ?? session.protoVersion ?? DEFAULT_PROTO_VERSION);
    const infocsv = options.infocsv ?? session.infocsv ?? DEFAULT_INFOCSV;
    const tsVal = Number(options.ts_val ?? options.tsVal) || this._nowSeconds();

    const body = {
      command,
      game_index: GAME_INDEX,
      proto_ver: protoVersion,
      infocsv,
      channel_uid: channelUid,
      ts_val: tsVal,
      ...bodyParams,
    };
    if (session.wizardId != null && body.wizard_id == null) body.wizard_id = session.wizardId;
    if (session.sessionKey && body.session_key == null) body.session_key = session.sessionKey;

    const response = await this._postEncrypted(target, body);
    return {
      ...response,
      command,
      retCode: response.data?.ret_code ?? null,
      gatewayUrl: target,
      request: body,
    };
  }

  async gateway(params = {}) {
    console.log("[SummonersWar] Menjalankan 'gateway'...");
    try {
      const cmd = String(params.command || "").trim();
      if (!cmd) throw new Error("Parameter 'command' wajib diisi.");
      let bodyParams = params.params || {};
      if (typeof bodyParams === "string") {
        bodyParams = JSON.parse(bodyParams);
      }
      const res = await this._gatewayRequest(cmd, bodyParams, params);
      return { status: true, result: this._snake(res) };
    } catch (e) {
      console.error("[SummonersWar][ERR] gateway:", e.message);
      return { status: false, result: e.message };
    }
  }

  async checkLoginBlock(params = {}) {
    console.log("[SummonersWar] Menjalankan 'check_login_block'...");
    try {
      const session = this._parseSession(params);
      const res = await this._gatewayRequest(
        "CheckLoginBlock",
        { session_key: params.session_key ?? params.sessionKey ?? session.sessionKey ?? "" },
        params
      );
      return { status: true, result: this._snake(res) };
    } catch (e) {
      console.error("[SummonersWar][ERR] check_login_block:", e.message);
      return { status: false, result: e.message };
    }
  }

  async guestLogin(params = {}) {
    console.log("[SummonersWar] Menjalankan 'guest_login'...");
    try {
      const uid = params.uid;
      if (uid === undefined || uid === null || uid === "") throw new Error("Parameter 'uid' wajib diisi.");
      const numUid = Number(uid);
      const prior = this._parseSession(params);
      const serverId = this._resolveServerId({ ...params, serverId: params.server_id ?? prior.serverId });
      const protoVersion = Number(params.proto_version ?? prior.protoVersion ?? DEFAULT_PROTO_VERSION);
      const infocsv = params.infocsv ?? prior.infocsv ?? DEFAULT_INFOCSV;

      const bodyParams = {
        app_version: params.app_version || APP_VERSION,
        uid: numUid,
        did: Number(params.did) || 0,
        push: params.push !== undefined ? Number(params.push) : 1,
        is_emulator: Number(params.is_emulator) || 0,
        is_rooting: Number(params.is_rooting) || 0,
        is_aop: Number(params.is_aop) || 0,
        country: params.country || "US",
        lang: params.lang || "eng",
        lang_game: Number(params.lang_game) || 1,
        mac_address: params.mac_address || "",
        device_name: params.device_name || "",
        os_version: params.os_version || "",
        token: params.token || "",
        idfv: params.idfv || "",
        adid: params.adid || "",
        create_if_not_exist: params.create_if_not_exist !== undefined ? Number(params.create_if_not_exist) : 1,
        is_jailbroken: Number(params.is_jailbroken) || 0,
        ag_cert_result: params.ag_cert_result !== undefined ? Number(params.ag_cert_result) : 2,
        ag_ucid: params.ag_ucid || "",
        app_s_key: params.app_s_key || "",
        battle_version: Number(params.battle_version) || BATTLE_VERSION,
      };
      if (params.session_key != null) bodyParams.session_key = params.session_key;

      const loginSession = { serverId, protoVersion, infocsv, channelUid: numUid };
      const response = await this._gatewayRequest("GuestLogin", bodyParams, { ...params, session: loginSession });
      const createdSession =
        response.retCode === RET_CODES.SUCCESS
          ? {
              uid: numUid,
              wizardId: response.data.wizard_id,
              sessionKey: response.data.session_key ?? params.session_key ?? null,
              channelUid: numUid,
              serverId,
              protoVersion,
              infocsv,
            }
          : null;

      return { status: true, result: this._snake({ ...response, session: createdSession }) };
    } catch (e) {
      console.error("[SummonersWar][ERR] guest_login:", e.message);
      return { status: false, result: e.message };
    }
  }

  async hubUserLogin(params = {}) {
    console.log("[SummonersWar] Menjalankan 'hub_login'...");
    try {
      const uid = params.uid;
      if (uid === undefined || uid === null || uid === "") throw new Error("Parameter 'uid' wajib diisi.");
      const numUid = Number(uid);
      const prior = this._parseSession(params);
      const effectiveSessionKey = params.session_key ?? params.sessionKey ?? prior.sessionKey;
      if (!effectiveSessionKey) throw new Error("Parameter 'session_key' wajib diisi.");

      const serverId = this._resolveServerId({ ...params, serverId: params.server_id ?? prior.serverId });
      const protoVersion = Number(params.proto_version ?? prior.protoVersion ?? DEFAULT_PROTO_VERSION);
      const infocsv = params.infocsv ?? prior.infocsv ?? DEFAULT_INFOCSV;

      const bodyParams = {
        app_version: params.app_version || APP_VERSION,
        uid: numUid,
        channel_uid: numUid,
        did: Number(params.did) || 0,
        id: params.id ? String(params.id) : String(numUid),
        email: params.email || "",
        country: params.country || "US",
        lang: params.lang || "eng",
        token: params.token || "",
        session_key: effectiveSessionKey,
        push: Number(params.push) || 0,
        is_emulator: params.is_emulator !== undefined ? Number(params.is_emulator) : 1,
        is_rooting: Number(params.is_rooting) || 0,
        lang_game: Number(params.lang_game) || 7,
        mac_address: params.mac_address || "02:00:00:00:00:00",
        device_name: params.device_name || "",
        os_version: params.os_version || "",
        idfv: params.idfv || "",
        adid: params.adid || "",
        create_if_not_exist: params.create_if_not_exist !== undefined ? Number(params.create_if_not_exist) : 1,
        is_jailbroken: Number(params.is_jailbroken) || 0,
        ag_cert_result: params.ag_cert_result !== undefined ? Number(params.ag_cert_result) : 1,
        ag_ucid: params.ag_ucid || "",
        app_s_key: params.app_s_key || "",
      };

      const loginSession = { serverId, protoVersion, infocsv, channelUid: numUid };
      const response = await this._gatewayRequest("HubUserLogin", bodyParams, { ...params, session: loginSession });
      const createdSession =
        response.retCode === RET_CODES.SUCCESS
          ? {
              uid: numUid,
              wizardId: response.data.wizard_id,
              sessionKey: response.data.session_key ?? effectiveSessionKey,
              channelUid: numUid,
              serverId,
              protoVersion,
              infocsv,
            }
          : null;

      return { status: true, result: this._snake({ ...response, session: createdSession }) };
    } catch (e) {
      console.error("[SummonersWar][ERR] hub_login:", e.message);
      return { status: false, result: e.message };
    }
  }

  _targetWizardId(params = {}) {
    const sess = this._parseSession(params);
    return this._resolvePositiveId(params.wizard_id ?? params.wizardId ?? params.id ?? sess.wizardId, "wizardId");
  }

  async visitFriend(params = {}) {
    console.log("[SummonersWar] Menjalankan 'visit_friend'...");
    try {
      const wid = this._targetWizardId(params);
      const res = await this._gatewayRequest("VisitFriend", { wizard_id: wid }, params);
      return { status: true, result: this._snake(res) };
    } catch (e) {
      console.error("[SummonersWar][ERR] visit_friend:", e.message);
      return { status: false, result: e.message };
    }
  }

  async getWizardInfo(params = {}) {
    console.log("[SummonersWar] Menjalankan 'wizard_info'...");
    try {
      const wid = this._targetWizardId(params);
      const res = await this._gatewayRequest("GetWizardInfo", { wizard_id: wid }, params);
      return { status: true, result: this._snake(res) };
    } catch (e) {
      console.error("[SummonersWar][ERR] wizard_info:", e.message);
      return { status: false, result: e.message };
    }
  }

  async getLobbyInfo(params = {}) {
    console.log("[SummonersWar] Menjalankan 'lobby_info'...");
    try {
      const wid = this._targetWizardId(params);
      const res = await this._gatewayRequest("GetLobbyInfo", { wizard_id: wid }, params);
      return { status: true, result: this._snake(res) };
    } catch (e) {
      console.error("[SummonersWar][ERR] lobby_info:", e.message);
      return { status: false, result: e.message };
    }
  }

  async getLobbyWizardLog(params = {}) {
    console.log("[SummonersWar] Menjalankan 'lobby_log'...");
    try {
      const wid = this._targetWizardId(params);
      const pageNo = Number(params.page_no ?? params.pageNo ?? 1);
      const res = await this._gatewayRequest("GetLobbyWizardLog", { wizard_id: wid, page_no: pageNo }, params);
      return { status: true, result: this._snake(res) };
    } catch (e) {
      console.error("[SummonersWar][ERR] lobby_log:", e.message);
      return { status: false, result: e.message };
    }
  }

  async getRtpvpReplayList(params = {}) {
    console.log("[SummonersWar] Menjalankan 'rtpvp_list'...");
    try {
      const target = this._resolvePositiveId(params.target_wizard_id ?? params.targetWizardId ?? params.wizard_id ?? params.id, "targetWizardId");
      const targetServerId = Number(params.target_server_id ?? params.targetServerId ?? REGION_IDS.global);
      const replayPath = params.replay_path ?? params.replayPath ?? "";
      const res = await this._gatewayRequest(
        "getRtpvpReplayList",
        { target_wizard_id: target, target_server_id: targetServerId, replay_path: replayPath },
        params
      );
      return { status: true, result: this._snake(res) };
    } catch (e) {
      console.error("[SummonersWar][ERR] rtpvp_list:", e.message);
      return { status: false, result: e.message };
    }
  }

  async getRtpvpReplayData(params = {}) {
    console.log("[SummonersWar] Menjalankan 'rtpvp_data'...");
    try {
      const target = this._resolvePositiveId(params.target_wizard_id ?? params.targetWizardId ?? params.wizard_id ?? params.id, "targetWizardId");
      const targetServerId = Number(params.target_server_id ?? params.targetServerId ?? REGION_IDS.global);
      const replayPath = params.replay_path ?? params.replayPath ?? "";
      const replayRidRef = params.replay_rid_ref ?? params.replayRidRef ?? "";
      const isRanker = Number(params.is_ranker ?? params.isRanker ?? 0);
      const res = await this._gatewayRequest(
        "getRtpvpReplayData",
        {
          target_wizard_id: target,
          target_server_id: targetServerId,
          path: replayPath,
          replay_rid_ref: replayRidRef,
          is_ranker: isRanker,
        },
        params
      );
      return { status: true, result: this._snake(res) };
    } catch (e) {
      console.error("[SummonersWar][ERR] rtpvp_data:", e.message);
      return { status: false, result: e.message };
    }
  }

  async getPlayer(params = {}) {
    console.log("[SummonersWar] Menjalankan 'player'...");
    try {
      const wid = this._targetWizardId(params);
      const [visit, info] = await Promise.all([
        this._gatewayRequest("VisitFriend", { wizard_id: wid }, params),
        this._gatewayRequest("GetWizardInfo", { wizard_id: wid }, params),
      ]);
      const errors = {};
      if (visit.retCode !== RET_CODES.SUCCESS) errors.visitFriend = visit.retCode;
      if (info.retCode !== RET_CODES.SUCCESS) errors.getWizardInfo = info.retCode;

      return {
        status: true,
        result: this._snake({
          ok: Object.keys(errors).length === 0,
          wizardId: wid,
          friend: visit.data?.friend ?? null,
          wizardInfo: info.data?.wizard_info ?? null,
          visitFriend: visit,
          getWizardInfo: info,
          errors,
        }),
      };
    } catch (e) {
      console.error("[SummonersWar][ERR] player:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "summonerswar",
  aliases: ["sw", "smon"],
  description: "Summoners War v9.4.3 Gateway API (sumber: summonerswar-gb.qpyou.cn)",
  example: "?action=version&region=global",
  required: ["action"],
  options: {
    action: [
      "locations",
      "region",
      "version_info",
      "version",
      "server_status",
      "check_login_block",
      "guest_login",
      "hub_login",
      "visit_friend",
      "wizard_info",
      "player",
      "lobby_info",
      "lobby_log",
      "rtpvp_list",
      "rtpvp_data",
      "gateway",
    ],
    region: Object.keys(REGION_IDS),
  },
  methods: ["GET", "POST"],
  async execute({ action, req, res, ...params }) {
    const valid = [
      "locations",
      "region",
      "version_info",
      "version",
      "server_status",
      "check_login_block",
      "guest_login",
      "hub_login",
      "visit_friend",
      "wizard_info",
      "player",
      "lobby_info",
      "lobby_log",
      "rtpvp_list",
      "rtpvp_data",
      "gateway",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new SummonersWar();
    try {
      let response;
      switch (action) {
        case "locations":
          response = await api.getLocations(params);
          break;
        case "region":
          response = await api.getRegionUrls(params);
          break;
        case "version_info":
          response = await api.getVersionInfo(params);
          break;
        case "version":
          response = await api.getGameVersion(params);
          break;
        case "server_status":
          response = await api.getServerStatus(params);
          break;
        case "check_login_block":
          response = await api.checkLoginBlock(params);
          break;
        case "guest_login":
          response = await api.guestLogin(params);
          break;
        case "hub_login":
          response = await api.hubUserLogin(params);
          break;
        case "visit_friend":
          response = await api.visitFriend(params);
          break;
        case "wizard_info":
          response = await api.getWizardInfo(params);
          break;
        case "player":
          response = await api.getPlayer(params);
          break;
        case "lobby_info":
          response = await api.getLobbyInfo(params);
          break;
        case "lobby_log":
          response = await api.getLobbyWizardLog(params);
          break;
        case "rtpvp_list":
          response = await api.getRtpvpReplayList(params);
          break;
        case "rtpvp_data":
          response = await api.getRtpvpReplayData(params);
          break;
        case "gateway":
          response = await api.gateway(params);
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