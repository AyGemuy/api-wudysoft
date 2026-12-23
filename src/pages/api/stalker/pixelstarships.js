import axios from "axios";
import { createHash, randomUUID } from "node:crypto";

const BASE_URL = "https://api.pixelstarships.com";
const CHECKSUM_KEY = "5343";
const CHECKSUM_SALT = "Savvy!s0d@";
const DEFAULT_LANGUAGE = "English";
const USER_AGENT = "UnityPlayer/2022.3.62f2 (UnityWebRequest/1.0)";
const DEFAULT_DEVICE_KEY =
  process.env.PSS_DEVICE_KEY ||
  createHash("md5").update("pss-guest-default-01").digest("hex");

const DEFAULT_DEVICE_INFO = {
  osVersion: "14",
  locale: "en",
  deviceName: "sdk_gphone64_x86_64",
  osBuild: "UP1A.231005.007",
  clientBuild: "18410",
  clientVersion: "1.05",
};

const CATALOG_MAP = {
  ships: { path: "/ShipService/ListAllShipDesigns2", tag: "ShipDesign", lang: true },
  characters: { path: "/CharacterService/ListAllCharacterDesigns2", tag: "CharacterDesign", lang: true },
  rooms: { path: "/RoomService/ListRoomDesigns2", tag: "RoomDesign", lang: true },
  items: { path: "/ItemService/ListItemDesigns2", tag: "ItemDesign", lang: true },
  researches: { path: "/ResearchService/ListAllResearchDesigns2", tag: "ResearchDesign", lang: true },
  tasks: { path: "/TaskService/ListAllTaskDesigns2", tag: "TaskDesign", lang: true },
  achievements: { path: "/AchievementService/ListAchievementDesigns2", tag: "AchievementDesign", lang: true },
  missions: { path: "/MissionService/ListAllMissionDesigns4", tag: "MissionDesign", lang: true },
  leagues: { path: "/LeagueService/ListLeagues2", tag: "League", lang: true },
  challenges: { path: "/ChallengeService/ListAllChallengeDesigns2", tag: "ChallengeDesign", lang: true },
  collections: { path: "/CollectionService/ListAllCollectionDesigns", tag: "CollectionDesign", lang: true },
  divisions: { path: "/DivisionService/ListAllDivisionDesigns2", tag: "DivisionDesign", lang: true },
  promotions: { path: "/PromotionService/ListAllPromotionDesigns2", tag: "PromotionDesign", lang: true },
  rewards: { path: "/RewardService/ListAllRewardDesigns2", tag: "RewardDesign", lang: true },
  trainings: { path: "/TrainingService/ListAllTrainingDesigns2", tag: "TrainingDesign", lang: true },
  situations: { path: "/SituationService/ListSituationDesigns", tag: "SituationDesign", lang: true },
  files: { path: "/FileService/ListFiles4", tag: "File", lang: true },
  sprites: { path: "/FileService/ListSprites2", tag: "Sprite", lang: true },
  draw: { path: "/CharacterService/ListAllDrawDesigns", tag: "DrawDesign", lang: true },
  skins: { path: "/UserService/ListSkins2", tag: "Skin", lang: true, extra: true },
  skin_sets: { path: "/UserService/ListSkinSets2", tag: "SkinSet", lang: true, extra: true },
  seasons: { path: "/SeasonService/ListAllSeasonDesigns", tag: "SeasonDesign", lang: true, extra: true },
  marker_generators: { path: "/GalaxyService/ListMarkerGeneratorDesigns", tag: "StarSystemMarkerGenerator", lang: true, extra: true },
  star_system_infrastructure: { path: "/GalaxyService/ListStarSystemInfrastructureDesigns", tag: "StarSystemInfrastructureDesign", lang: true, dv: true },
  news: { path: "/SettingService/ListAllNewsDesigns", tag: "NewsDesign", lang: true, dv: true },
  action_types: { path: "/RoomService/ListActionTypes2", tag: "ActionType", lang: true, dv: true },
  condition_types: { path: "/RoomService/ListConditionTypes2", tag: "ConditionType", lang: true, dv: true },
  infrastructure: { path: "/GalaxyService/ListInfrastructureDesigns", tag: "InfrastructureDesign", lang: true, dv: true },
  star_systems: { path: "/GalaxyService/ListStarSystems", tag: "StarSystem", lang: true, dv: true },
  planets: { path: "/GalaxyService/ListPlanets", tag: "Planet", lang: true, dv: true },
  star_system_links: { path: "/GalaxyService/ListStarSystemLinks", tag: "StarSystemLink", dvOnly: true },
  character_actions: { path: "/CharacterService/ListAllCharacterDesignActions", tag: "CharacterDesignAction" },
  animations: { path: "/AnimationService/ListAnimations", tag: "Animation" },
  backgrounds: { path: "/BackgroundService/ListBackgrounds", tag: "Background" },
  room_design_sprites: { path: "/RoomDesignSpriteService/ListRoomDesignSprites2", tag: "RoomDesignSprite" },
  room_design_purchase: { path: "/RoomService/ListRoomDesignPurchase", tag: "RoomDesignPurchase" },
  item_actions: { path: "/ItemService/ListItemDesignActions", tag: "ItemDesignAction" },
  craft: { path: "/RoomService/ListCraftDesigns", tag: "CraftDesign" },
  missile: { path: "/RoomService/ListMissileDesigns", tag: "MissileDesign" },
};

const sessionCache = new Map();

class PixelStarships {
  constructor({ accessToken = null, deviceKey = DEFAULT_DEVICE_KEY } = {}) {
    this.base = BASE_URL;
    this.ua = USER_AGENT;
    this.accessToken = accessToken || null;
    this.deviceKey = String(deviceKey || DEFAULT_DEVICE_KEY).trim();
    this.client = axios.create({
      baseURL: this.base,
      timeout: 30_000,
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

  _parseBool(val, def = false) {
    if (val === undefined || val === null || val === "") return def;
    if (typeof val === "boolean") return val;
    const s = String(val).trim().toLowerCase();
    return s !== "false" && s !== "0" && s !== "no";
  }

  _formatClientDateTime(date = new Date()) {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
      throw new Error("date must be a valid Date");
    }
    return date.toISOString().slice(0, 19);
  }

  _buildChecksum({ deviceKey, clientDateTime, deviceType = "DeviceTypeAndroid" }) {
    if (!deviceKey) throw new Error("deviceKey is required");
    return createHash("md5")
      .update(`${deviceKey}${clientDateTime}${deviceType}${CHECKSUM_KEY}${CHECKSUM_SALT}`, "utf8")
      .digest("hex");
  }

  _decodeEntities(value) {
    return value.replace(/&(#x[0-9a-fA-F]+|#\d+|lt|gt|amp|quot|apos);/g, (match, entity) => {
      if (entity === "lt") return "<";
      if (entity === "gt") return ">";
      if (entity === "amp") return "&";
      if (entity === "quot") return '"';
      if (entity === "apos") return "'";
      const codePoint = entity.startsWith("#x")
        ? parseInt(entity.slice(2), 16)
        : entity.startsWith("#")
        ? parseInt(entity.slice(1), 10)
        : NaN;
      return Number.isInteger(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff
        ? String.fromCodePoint(codePoint)
        : match;
    });
  }

  _findTagEnd(source, start) {
    let quote = null;
    for (let i = start; i < source.length; i += 1) {
      const ch = source[i];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === ">") {
        return i;
      }
    }
    return -1;
  }

  _parseAttributes(source) {
    const attributes = {};
    const pattern = /([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let match = pattern.exec(source);
    while (match) {
      attributes[match[1]] = this._decodeEntities(match[2] ?? match[3] ?? "");
      match = pattern.exec(source);
    }
    return attributes;
  }

  _parseXml(xml) {
    const source = String(xml).replace(/^\uFEFF/, "");
    const stack = [];
    let root = null;
    let index = 0;

    const appendText = (text) => {
      if (!stack.length) return;
      const decoded = this._decodeEntities(text);
      if (decoded.trim()) stack[stack.length - 1].text += decoded;
    };

    while (index < source.length) {
      const open = source.indexOf("<", index);
      if (open === -1) {
        appendText(source.slice(index));
        break;
      }
      if (open > index) appendText(source.slice(index, open));
      if (source.startsWith("<!--", open)) {
        const end = source.indexOf("-->", open + 4);
        index = end === -1 ? source.length : end + 3;
        continue;
      }
      if (source.startsWith("<![CDATA[", open)) {
        const end = source.indexOf("]]>", open + 9);
        if (end === -1) {
          appendText(source.slice(open + 9));
          break;
        }
        appendText(source.slice(open + 9, end));
        index = end + 3;
        continue;
      }
      if (source.startsWith("<?", open)) {
        const end = source.indexOf("?>", open + 2);
        index = end === -1 ? source.length : end + 2;
        continue;
      }
      if (source.startsWith("<!", open)) {
        const end = source.indexOf(">", open + 2);
        index = end === -1 ? source.length : end + 1;
        continue;
      }
      const close = this._findTagEnd(source, open + 1);
      if (close === -1) throw new Error("Invalid XML: unterminated tag");
      const content = source.slice(open + 1, close);
      index = close + 1;
      if (content.startsWith("/")) {
        if (!stack.length) throw new Error("Invalid XML: unexpected closing tag");
        stack.pop();
        continue;
      }
      const selfClosing = content.trimEnd().endsWith("/");
      const trimmed = selfClosing ? content.trimEnd().slice(0, -1) : content;
      const nameMatch = trimmed.match(/^([^\s/]+)/);
      if (!nameMatch) throw new Error("Invalid XML: missing tag name");
      const tag = nameMatch[1];
      const attributes = this._parseAttributes(trimmed.slice(tag.length));
      const node = { tag, attrs: attributes, children: [], text: "" };
      if (stack.length) stack[stack.length - 1].children.push(node);
      else if (!root) root = node;
      else throw new Error("Invalid XML: multiple root elements");
      if (!selfClosing) stack.push(node);
    }

    if (!root) throw new Error("Invalid XML: no root element");
    if (stack.length) throw new Error("Invalid XML: unclosed element");
    return root;
  }

  _toPlain(node) {
    if (!node) return null;
    const result = { ...node.attrs };
    for (const child of node.children) {
      const value = this._toPlain(child);
      if (Object.prototype.hasOwnProperty.call(result, child.tag)) {
        if (Array.isArray(result[child.tag])) result[child.tag].push(value);
        else result[child.tag] = [result[child.tag], value];
      } else {
        result[child.tag] = value;
      }
    }
    if (node.text) result["#text"] = result["#text"] ? `${result["#text"]}${node.text}` : node.text;
    return result;
  }

  _findNode(node, tag) {
    if (!node) return null;
    if (node.tag === tag) return node;
    for (const child of node.children) {
      const found = this._findNode(child, tag);
      if (found) return found;
    }
    return null;
  }

  _collectNodes(node, tag, output = []) {
    if (!node) return output;
    if (node.tag === tag) output.push(node);
    for (const child of node.children) this._collectNodes(child, tag, output);
    return output;
  }

  _findVersion(node) {
    if (!node) return null;
    if (node.attrs.version !== undefined) return node.attrs.version;
    for (const child of node.children) {
      const v = this._findVersion(child);
      if (v !== null) return v;
    }
    return null;
  }

  _errorMessageOf(node) {
    if (!node) return null;
    const msg = node.attrs.errorMessage ?? node.attrs.error_message;
    if (msg) return msg;
    for (const child of node.children) {
      const nested = this._errorMessageOf(child);
      if (nested) return nested;
    }
    return null;
  }

  _firstOf(root, tag) {
    const node = this._findNode(root, tag);
    return node ? this._toPlain(node) : null;
  }

  _listOf(root, tag) {
    return this._collectNodes(root, tag).map((n) => this._toPlain(n));
  }

  async _sendRequest(path, { query = {}, method = "GET", body, contentType, headers = {} } = {}) {
    const cleanPath = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${this.base}${cleanPath}`);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.append(key, String(value));
      }
    }

    const requestHeaders = { Accept: "application/xml", "User-Agent": this.ua, ...headers };
    let payload;
    if (body !== undefined && body !== null) {
      if (typeof body === "string") payload = body;
      else {
        payload = JSON.stringify(body);
        requestHeaders["Content-Type"] = contentType || "application/json";
      }
    }

    const res = await this.client({
      method,
      url: url.href,
      headers: requestHeaders,
      data: payload,
    });

    const text = typeof res.data === "string" ? res.data : String(res.data ?? "");
    const trimmed = text.trim();
    let xml = null;
    let json;
    let data = null;

    if (trimmed.startsWith("<")) {
      try {
        xml = this._parseXml(trimmed);
        data = this._toPlain(xml);
      } catch {}
    } else if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        json = JSON.parse(trimmed);
        data = json;
      } catch {}
    }

    return { status: res.status, ok: res.status >= 200 && res.status < 300, text, xml, json, data };
  }

  async _callApi(path, options = {}) {
    const res = await this._sendRequest(path, options);
    const method = options.method || "GET";
    if (!res.ok) throw new Error(`PixelStarships API ${method} ${path} failed with HTTP ${res.status}`);
    if (!res.text.trim()) throw new Error(`PixelStarships API ${method} ${path} returned an empty response`);
    if (res.xml) {
      const msg = this._errorMessageOf(res.xml);
      if (msg) throw new Error(`PixelStarships API ${method} ${path} error: ${msg}`);
      return res.xml;
    }
    if (res.json !== undefined) return res.json;
    throw new Error(`PixelStarships API ${method} ${path} returned an unreadable response`);
  }

  async _ensureSession(force = false) {
    if (this.accessToken) return { accessToken: this.accessToken, userId: null };
    if (!force && sessionCache.has(this.deviceKey)) {
      return sessionCache.get(this.deviceKey);
    }

    console.log(`[PixelStarships] DeviceLogin17 (${this.deviceKey})...`);
    const clientDateTime = this._formatClientDateTime();
    const deviceType = "DeviceTypeAndroid";
    const checksum = this._buildChecksum({ deviceKey: this.deviceKey, clientDateTime, deviceType });
    const body = {
      deviceKey: this.deviceKey,
      advertisingKey: "",
      clientDateTime,
      isJailBroken: false,
      checksum,
      deviceType,
      signal: true,
      languageKey: "en",
      refreshToken: "",
      userDeviceInfo: DEFAULT_DEVICE_INFO,
      appsFlyerId: "",
      lat: false,
    };

    const root = await this._callApi("/UserService/DeviceLogin17", {
      method: "POST",
      body,
      contentType: "application/json",
    });
    const loginNode = this._findNode(root, "UserLogin");
    if (!loginNode) throw new Error("DeviceLogin17 did not return UserLogin");
    const login = this._toPlain(loginNode);
    if (!login.accessToken) throw new Error("DeviceLogin17 did not return accessToken");

    const session = {
      accessToken: login.accessToken,
      userId: login.UserId ?? login.User?.Id ?? null,
      login,
    };
    sessionCache.set(this.deviceKey, session);
    return session;
  }

  async login({ device_key = "", force = true } = {}) {
    console.log("[PixelStarships] Menjalankan 'login'...");
    try {
      const dk = String(device_key || "").trim() || randomUUID();
      this.deviceKey = dk;
      const sess = await this._ensureSession(this._parseBool(force, true));
      return {
        status: true,
        result: this._snake({
          userId: sess.userId,
          accessToken: sess.accessToken,
          deviceKey: dk,
          user: sess.login.User || null,
        }),
      };
    } catch (e) {
      console.error("[PixelStarships][ERR] login:", e.message);
      return { status: false, result: e.message };
    }
  }

  async searchUser({ q = "", search_string = "", name = "" } = {}) {
    console.log("[PixelStarships] Menjalankan 'search_user'...");
    try {
      const kw = String(search_string || q || name || "").trim();
      if (!kw) throw new Error("Parameter 'q' (atau 'search_string') wajib diisi.");
      const root = await this._callApi("/UserService/SearchUser", { query: { searchString: kw } });
      return { status: true, result: this._snake(this._firstOf(root, "User")) };
    } catch (e) {
      console.error("[PixelStarships][ERR] search_user:", e.message);
      return { status: false, result: e.message };
    }
  }

  async searchUsers({ q = "", search_string = "", name = "" } = {}) {
    console.log("[PixelStarships] Menjalankan 'search_users'...");
    try {
      const kw = String(search_string || q || name || "").trim();
      if (!kw) throw new Error("Parameter 'q' (atau 'search_string') wajib diisi.");
      const root = await this._callApi("/UserService/SearchUsers", { query: { searchString: kw } });
      return { status: true, result: this._snake(this._listOf(root, "User")) };
    } catch (e) {
      console.error("[PixelStarships][ERR] search_users:", e.message);
      return { status: false, result: e.message };
    }
  }

  async getUserById({ user_id = "", id = "" } = {}) {
    console.log("[PixelStarships] Menjalankan 'user'...");
    try {
      const uid = String(user_id || id || "").trim();
      if (!uid) throw new Error("Parameter 'user_id' (atau 'id') wajib diisi.");
      const sess = await this._ensureSession();
      const root = await this._callApi("/UserService/GetUser", {
        query: { userId: uid, accessToken: sess.accessToken },
      });
      return { status: true, result: this._snake(this._firstOf(root, "User")) };
    } catch (e) {
      console.error("[PixelStarships][ERR] user:", e.message);
      return { status: false, result: e.message };
    }
  }

  async inspectShip({ user_id = "", id = "", ship_id = "", fallback = true } = {}) {
    console.log("[PixelStarships] Menjalankan 'inspect_ship'...");
    try {
      const sess = await this._ensureSession();
      const useFallback = this._parseBool(fallback, true);

      if (ship_id) {
        const root = await this._callApi("/ShipService/InspectShipViaShipId", {
          query: { shipId: String(ship_id).trim(), accessToken: sess.accessToken },
        });
        const container = this._findNode(root, "InspectShipViaShipId");
        return {
          status: true,
          result: this._snake({
            User: this._toPlain(this._findNode(container, "User")),
            Ship: this._toPlain(this._findNode(container, "Ship")),
          }),
        };
      }

      const uid = String(user_id || id || "").trim();
      if (!uid) throw new Error("Parameter 'user_id' (atau 'ship_id') wajib diisi.");

      try {
        const root = await this._callApi("/ShipService/InspectShip2", {
          query: { userId: uid, accessToken: sess.accessToken },
        });
        const container = this._findNode(root, "InspectShip");
        return {
          status: true,
          result: this._snake({
            User: this._toPlain(this._findNode(container, "User")),
            Ship: this._toPlain(this._findNode(container, "Ship")),
          }),
        };
      } catch (err) {
        if (!useFallback) throw err;
        const root = await this._callApi("/ShipService/InspectStarbase", {
          query: { userId: uid, accessToken: sess.accessToken },
        });
        const container = this._findNode(root, "InspectStarbase");
        return {
          status: true,
          result: this._snake({
            User: this._toPlain(this._findNode(container, "User")),
            Ship: this._toPlain(this._findNode(container, "Ship")),
          }),
        };
      }
    } catch (e) {
      console.error("[PixelStarships][ERR] inspect_ship:", e.message);
      return { status: false, result: e.message };
    }
  }

  async inspectStarbase({ user_id = "", id = "", ship_id = "" } = {}) {
    console.log("[PixelStarships] Menjalankan 'inspect_starbase'...");
    try {
      const sess = await this._ensureSession();
      if (ship_id) {
        const root = await this._callApi("/ShipService/InspectStarbaseViaShipId", {
          query: { shipId: String(ship_id).trim(), accessToken: sess.accessToken },
        });
        const container = this._findNode(root, "InspectStarbaseViaShipId");
        return {
          status: true,
          result: this._snake({
            User: this._toPlain(this._findNode(container, "User")),
            Ship: this._toPlain(this._findNode(container, "Ship")),
          }),
        };
      }
      const uid = String(user_id || id || "").trim();
      if (!uid) throw new Error("Parameter 'user_id' (atau 'ship_id') wajib diisi.");
      const root = await this._callApi("/ShipService/InspectStarbase", {
        query: { userId: uid, accessToken: sess.accessToken },
      });
      const container = this._findNode(root, "InspectStarbase");
      return {
        status: true,
        result: this._snake({
          User: this._toPlain(this._findNode(container, "User")),
          Ship: this._toPlain(this._findNode(container, "Ship")),
        }),
      };
    } catch (e) {
      console.error("[PixelStarships][ERR] inspect_starbase:", e.message);
      return { status: false, result: e.message };
    }
  }

  async roomActions({ ship_id = "", id = "" } = {}) {
    console.log("[PixelStarships] Menjalankan 'room_actions'...");
    try {
      const sid = String(ship_id || id || "").trim();
      if (!sid) throw new Error("Parameter 'ship_id' wajib diisi.");
      const sess = await this._ensureSession();
      const root = await this._callApi("/RoomService/ListAllRoomActionsOfShip", {
        query: { shipId: sid, accessToken: sess.accessToken },
      });
      return { status: true, result: this._snake(this._listOf(root, "RoomAction")) };
    } catch (e) {
      console.error("[PixelStarships][ERR] room_actions:", e.message);
      return { status: false, result: e.message };
    }
  }

  async ladder({ type = "ranking", from = 0, to = 10 } = {}) {
    console.log("[PixelStarships] Menjalankan 'ladder'...");
    try {
      const sess = await this._ensureSession();
      if (type === "championship") {
        const root = await this._callApi("/LadderService/ListUsersByChampionshipScoreRanking", {
          query: { from: Number(from) || 0, to: Number(to) || 10, accessToken: sess.accessToken },
        });
        return { status: true, result: this._snake(this._listOf(root, "User")) };
      }
      const root = await this._callApi("/LadderService/ListUsersByRanking", {
        query: { from: Number(from) || 0, accessToken: sess.accessToken },
      });
      return { status: true, result: this._snake(this._listOf(root, "User")) };
    } catch (e) {
      console.error("[PixelStarships][ERR] ladder:", e.message);
      return { status: false, result: e.message };
    }
  }

  async alliances({ mode = "ranking", skip = 0, from = 0, to = 10 } = {}) {
    console.log("[PixelStarships] Menjalankan 'alliances'...");
    try {
      if (mode === "division") {
        const root = await this._callApi("/AllianceService/ListAlliancesWithDivision");
        return { status: true, result: this._snake(this._listOf(root, "Alliance")) };
      }
      if (mode === "championship") {
        const sess = await this._ensureSession();
        const root = await this._callApi("/AllianceService/ListAlliancesByChampionshipScoreRanking", {
          query: { from: Number(from) || 0, to: Number(to) || 10, accessToken: sess.accessToken },
        });
        return { status: true, result: this._snake(this._listOf(root, "Alliance")) };
      }
      const root = await this._callApi("/AllianceService/ListAlliancesByRanking", {
        query: { skip: Number(skip) || 0 },
      });
      return { status: true, result: this._snake(this._listOf(root, "Alliance")) };
    } catch (e) {
      console.error("[PixelStarships][ERR] alliances:", e.message);
      return { status: false, result: e.message };
    }
  }

  async alliance({ alliance_id = "", id = "" } = {}) {
    console.log("[PixelStarships] Menjalankan 'alliance'...");
    try {
      const aid = String(alliance_id || id || "").trim();
      if (!aid) throw new Error("Parameter 'alliance_id' (atau 'id') wajib diisi.");
      const sess = await this._ensureSession();
      const root = await this._callApi("/AllianceService/GetAlliance", {
        query: { allianceId: aid, accessToken: sess.accessToken },
      });
      return { status: true, result: this._snake(this._firstOf(root, "Alliance")) };
    } catch (e) {
      console.error("[PixelStarships][ERR] alliance:", e.message);
      return { status: false, result: e.message };
    }
  }

  async market({
    category = "None",
    type = "None",
    rarity = "None",
    user_id = 0,
    currency_type = "Unknown",
    item_design_id = 0,
  } = {}) {
    console.log("[PixelStarships] Menjalankan 'market'...");
    try {
      const sess = await this._ensureSession();
      const root = await this._callApi("/MessageService/ListActiveMarketplaceMessages6", {
        query: {
          category,
          type,
          rarity,
          userId: Number(user_id) || 0,
          currencyType: currency_type,
          itemDesignId: Number(item_design_id) || 0,
          accessToken: sess.accessToken,
        },
      });
      return { status: true, result: this._snake(this._listOf(root, "Message")) };
    } catch (e) {
      console.error("[PixelStarships][ERR] market:", e.message);
      return { status: false, result: e.message };
    }
  }

  async priceHistory({ item_design_id = "", id = "" } = {}) {
    console.log("[PixelStarships] Menjalankan 'price_history'...");
    try {
      const itemId = String(item_design_id || id || "").trim();
      if (!itemId) throw new Error("Parameter 'item_design_id' (atau 'id') wajib diisi.");
      const root = await this._callApi("/HistoryService/PriceHistory", {
        query: { itemDesignId: itemId },
      });
      return { status: true, result: this._snake(this._listOf(root, "History")) };
    } catch (e) {
      console.error("[PixelStarships][ERR] price_history:", e.message);
      return { status: false, result: e.message };
    }
  }

  async chat({ channel_key = "Global", channel = "" } = {}) {
    console.log("[PixelStarships] Menjalankan 'chat'...");
    try {
      const key = String(channel || channel_key || "Global").trim();
      const sess = await this._ensureSession();
      const root = await this._callApi("/MessageService/ListMessagesForChannelKey", {
        query: { channelKey: key, accessToken: sess.accessToken },
      });
      return { status: true, result: this._snake(this._listOf(root, "Message")) };
    } catch (e) {
      console.error("[PixelStarships][ERR] chat:", e.message);
      return { status: false, result: e.message };
    }
  }

  async liveops({ language_key = DEFAULT_LANGUAGE, device_type = "DeviceTypeAndroid" } = {}) {
    console.log("[PixelStarships] Menjalankan 'liveops'...");
    try {
      const [todayRoot, qtyRoot, expiredRoot, verRoot] = await Promise.all([
        this._callApi("/LiveOpsService/GetTodayLiveOps2", { query: { languageKey: language_key, deviceType: device_type } }),
        this._callApi("/LiveOpsService/GetCatalogQuantity"),
        this._callApi("/LiveOpsService/ListExpiredSales"),
        this._callApi("/SettingService/GetLatestVersion4", { query: { languageKey: language_key, deviceType: device_type } }),
      ]);
      return {
        status: true,
        result: this._snake({
          today: this._firstOf(todayRoot, "LiveOps"),
          catalogQuantity: this._firstOf(qtyRoot, "GetCatalogQuantity"),
          expiredSales: this._listOf(expiredRoot, "WebSale"),
          latestVersion: this._firstOf(verRoot, "Setting"),
        }),
      };
    } catch (e) {
      console.error("[PixelStarships][ERR] liveops:", e.message);
      return { status: false, result: e.message };
    }
  }

  async catalog({ type = "ships", language_key = DEFAULT_LANGUAGE, design_version = 0, q = "" } = {}) {
    console.log(`[PixelStarships] Menjalankan 'catalog' (${type})...`);
    try {
      const spec = CATALOG_MAP[type];
      if (!spec) {
        throw new Error(`Tipe catalog tidak valid: ${type}. Pilihan: ${Object.keys(CATALOG_MAP).join(", ")}`);
      }
      const query = {};
      if (spec.dvOnly) {
        query.designVersion = Number(design_version) || 0;
      } else {
        if (spec.lang) query.languageKey = language_key || DEFAULT_LANGUAGE;
        if (spec.dv || spec.extra) query.designVersion = Number(design_version) || 0;
        if (spec.extra) query.clientDateTime = this._formatClientDateTime();
      }

      const root = await this._callApi(spec.path, { query });
      let items = this._listOf(root, spec.tag);
      const kw = String(q || "").trim().toLowerCase();
      if (kw) {
        items = items.filter((item) => JSON.stringify(item).toLowerCase().includes(kw));
      }

      return {
        status: true,
        result: this._snake({
          type,
          version: this._findVersion(root),
          count: items.length,
          items,
        }),
      };
    } catch (e) {
      console.error("[PixelStarships][ERR] catalog:", e.message);
      return { status: false, result: e.message };
    }
  }

  async galaxy({ type = "star_system_details", star_system_id = "" } = {}) {
    console.log("[PixelStarships] Menjalankan 'galaxy'...");
    try {
      const sess = await this._ensureSession();
      const token = sess.accessToken;
      if (type === "star_system_detail" && star_system_id) {
        const root = await this._callApi("/GalaxyService/GetStarSystemDetails", {
          query: { starSystemId: star_system_id, accessToken: token },
        });
        return { status: true, result: this._snake(this._firstOf(root, "StarSystemDetail")) };
      }
      if (type === "user_star_systems") {
        const root = await this._callApi("/GalaxyService/ListUserStarSystems", { query: { accessToken: token } });
        return { status: true, result: this._snake(this._listOf(root, "UserStarSystem")) };
      }
      if (type === "markers") {
        const root = await this._callApi("/GalaxyService/ListStarSystemMarkersAndUserMarkers", {
          query: { accessToken: token },
        });
        return {
          status: true,
          result: this._snake({
            starSystemMarkers: this._listOf(root, "StarSystemMarker"),
            userMarkers: this._listOf(root, "UserMarker"),
          }),
        };
      }
      if (type === "mining_drones") {
        const root = await this._callApi("/GalaxyService/ListDeployedMiningDrones", { query: { accessToken: token } });
        return { status: true, result: this._snake(this._listOf(root, "UserMiningCollection")) };
      }
      const root = await this._callApi("/GalaxyService/ListStarSystemDetails", { query: { accessToken: token } });
      return { status: true, result: this._snake(this._listOf(root, "StarSystemDetail")) };
    } catch (e) {
      console.error("[PixelStarships][ERR] galaxy:", e.message);
      return { status: false, result: e.message };
    }
  }

  async battles({ engagement_id = "", take = 25, skip = 0 } = {}) {
    console.log("[PixelStarships] Menjalankan 'battles'...");
    try {
      const sess = await this._ensureSession();
      const query = {
        take: Number(take) || 25,
        skip: Number(skip) || 0,
        clientDateTime: this._formatClientDateTime(),
        accessToken: sess.accessToken,
      };
      const path = engagement_id
        ? "/BattleService/ListEngagementBattlesForEngagement"
        : "/BattleService/ListEngagementBattles";
      if (engagement_id) query.engagementId = String(engagement_id).trim();
      const root = await this._callApi(path, { query });
      return { status: true, result: this._snake(this._listOf(root, "Battle")) };
    } catch (e) {
      console.error("[PixelStarships][ERR] battles:", e.message);
      return { status: false, result: e.message };
    }
  }

  async challengeLadder({ challenge_design_id = "", id = "" } = {}) {
    console.log("[PixelStarships] Menjalankan 'challenge_ladder'...");
    try {
      const cid = String(challenge_design_id || id || "").trim();
      if (!cid) throw new Error("Parameter 'challenge_design_id' wajib diisi.");
      const sess = await this._ensureSession();
      const root = await this._callApi("/ChallengeService/ListChallengeLadder", {
        query: { challengeDesignId: cid, accessToken: sess.accessToken },
      });
      return { status: true, result: this._snake(this._listOf(root, "UserChallengeLadder")) };
    } catch (e) {
      console.error("[PixelStarships][ERR] challenge_ladder:", e.message);
      return { status: false, result: e.message };
    }
  }

  async self({ type = "user", from_message_id = 0 } = {}) {
    console.log(`[PixelStarships] Menjalankan 'self' (${type})...`);
    try {
      const sess = await this._ensureSession();
      const token = sess.accessToken;
      switch (type) {
        case "user": {
          const root = await this._callApi("/UserService/GetCurrentUser", { query: { accessToken: token } });
          return { status: true, result: this._snake(this._firstOf(root, "User")) };
        }
        case "ranking": {
          const root = await this._callApi("/LadderService/FindUserRanking", { query: { accessToken: token } });
          return { status: true, result: this._snake(this._firstOf(root, "FindUserRanking")) };
        }
        case "friends": {
          const root = await this._callApi("/UserService/ListFriends", {
            query: { UserId: sess.userId, accessToken: token },
          });
          const friends = this._findNode(root, "Friends");
          return { status: true, result: this._snake(friends ? friends.children.map((c) => this._toPlain(c)) : []) };
        }
        case "achievements": {
          const root = await this._callApi("/AchievementService/ListAchievementsOfAUser", { query: { accessToken: token } });
          return { status: true, result: this._snake(this._listOf(root, "Achievement")) };
        }
        case "tasks": {
          const root = await this._callApi("/TaskService/ListTasksOfAUser", { query: { accessToken: token } });
          return { status: true, result: this._snake(this._listOf(root, "Task")) };
        }
        case "characters": {
          const root = await this._callApi("/CharacterService/ListAllCharactersOfUser", { query: { accessToken: token } });
          return { status: true, result: this._snake(this._listOf(root, "Character")) };
        }
        case "items": {
          const root = await this._callApi("/ItemService/ListItemsOfAShip", { query: { accessToken: token } });
          return { status: true, result: this._snake(this._listOf(root, "Item")) };
        }
        case "rooms": {
          const root = await this._callApi("/RoomService/ListRoomsViaAccessToken", { query: { accessToken: token } });
          return { status: true, result: this._snake(this._listOf(root, "Room")) };
        }
        case "researches": {
          const root = await this._callApi("/ResearchService/ListAllResearches", { query: { accessToken: token } });
          return { status: true, result: this._snake(this._listOf(root, "Research")) };
        }
        case "situations": {
          const root = await this._callApi("/SituationService/ListSituations", { query: { accessToken: token } });
          return { status: true, result: this._snake(this._listOf(root, "Situation")) };
        }
        case "skins": {
          const root = await this._callApi("/UserService/ListUserSkins", { query: { accessToken: token } });
          return { status: true, result: this._snake(this._listOf(root, "Skin")) };
        }
        case "messages": {
          const root = await this._callApi("/MessageService/ListPrivateMessages", { query: { accessToken: token } });
          return { status: true, result: this._snake(this._listOf(root, "Message")) };
        }
        case "important_messages": {
          const root = await this._callApi("/MessageService/ListImportantMessagesForUser", { query: { accessToken: token } });
          return { status: true, result: this._snake(this._listOf(root, "Message")) };
        }
        case "system_messages": {
          const root = await this._callApi("/MessageService/ListSystemMessagesForUser3", {
            query: { fromMessageId: Number(from_message_id) || 0, accessToken: token },
          });
          return { status: true, result: this._snake(this._listOf(root, "Message")) };
        }
        default:
          throw new Error(`Tipe self tidak valid: ${type}`);
      }
    } catch (e) {
      console.error("[PixelStarships][ERR] self:", e.message);
      return { status: false, result: e.message };
    }
  }

  async raw({ path = "", method = "GET", query = {}, body = null, auth = true } = {}) {
    console.log(`[PixelStarships] Menjalankan 'raw' (${path})...`);
    try {
      const p = String(path || "").trim();
      if (!p || /^https?:\/\//i.test(p)) {
        throw new Error("Parameter 'path' harus berupa path relatif (misal: /SettingService/GetLatestVersion4).");
      }
      const parsedQuery = typeof query === "string" ? JSON.parse(query) : { ...query };
      if (this._parseBool(auth, true)) {
        const sess = await this._ensureSession();
        parsedQuery.accessToken = sess.accessToken;
      }
      const res = await this._sendRequest(p, {
        method,
        query: parsedQuery,
        body: typeof body === "string" ? JSON.parse(body) : body,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return { status: true, result: this._snake(res.data) };
    } catch (e) {
      console.error("[PixelStarships][ERR] raw:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "pixelstarships",
  aliases: ["pss", "savysoda"],
  description: "Pixel Starships Stalker, Ship Inspector, Ladder, Market & Catalog API (api.pixelstarships.com)",
  example: "?action=search_users&q=Bob",
  required: ["action"],
  options: {
    action: [
      "search_user",
      "search_users",
      "user",
      "inspect_ship",
      "inspect_starbase",
      "room_actions",
      "ladder",
      "alliances",
      "alliance",
      "market",
      "price_history",
      "chat",
      "liveops",
      "catalog",
      "galaxy",
      "battles",
      "challenge_ladder",
      "self",
      "login",
      "raw",
    ],
    catalog_types: Object.keys(CATALOG_MAP),
  },
  methods: ["GET", "POST"],
  async execute({ action, req, res, ...params }) {
    const valid = [
      "search_user",
      "search_users",
      "user",
      "inspect_ship",
      "inspect_starbase",
      "room_actions",
      "ladder",
      "alliances",
      "alliance",
      "market",
      "price_history",
      "chat",
      "liveops",
      "catalog",
      "galaxy",
      "battles",
      "challenge_ladder",
      "self",
      "login",
      "raw",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new PixelStarships({
      accessToken: params.access_token || params.accessToken || null,
      deviceKey: params.device_key || params.deviceKey || DEFAULT_DEVICE_KEY,
    });

    try {
      let response;
      switch (action) {
        case "search_user":
        case "search":
          response = await api.searchUser(params);
          break;
        case "search_users":
          response = await api.searchUsers(params);
          break;
        case "user":
          response = await api.getUserById(params);
          break;
        case "inspect_ship":
        case "stalk":
          response = await api.inspectShip(params);
          break;
        case "inspect_starbase":
          response = await api.inspectStarbase(params);
          break;
        case "room_actions":
          response = await api.roomActions(params);
          break;
        case "ladder":
        case "rank":
          response = await api.ladder(params);
          break;
        case "alliances":
          response = await api.alliances(params);
          break;
        case "alliance":
          response = await api.alliance(params);
          break;
        case "market":
          response = await api.market(params);
          break;
        case "price_history":
          response = await api.priceHistory(params);
          break;
        case "chat":
          response = await api.chat(params);
          break;
        case "liveops":
          response = await api.liveops(params);
          break;
        case "catalog":
          response = await api.catalog(params);
          break;
        case "galaxy":
          response = await api.galaxy(params);
          break;
        case "battles":
          response = await api.battles(params);
          break;
        case "challenge_ladder":
          response = await api.challengeLadder(params);
          break;
        case "self":
          response = await api.self(params);
          break;
        case "login":
          response = await api.login(params);
          break;
        case "raw":
          response = await api.raw(params);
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