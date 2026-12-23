import net from "node:net";
import zlib from "node:zlib";
import crypto from "node:crypto";
import axios from "axios";

const GAME_ID = "11201299071";
const UMS_BASE_URL = "https://apis-dsa.9458.com";
const GPC_HMAC_SECRET = "xCKiHZhATFsS4ynqXopFTcMM5zJpnGxhSeeDUN4l";
const GPC_FAMILY = "bmbkf3";
const GPC_VERSION = "3.4";
const GPC_EVO = "1;gpc=s2";
const DEFAULT_EDGE_HOST = "204-141-172-33.dls.igotgames.net";
const DEFAULT_INTERNAL_GAME_PORT = 11000;
const DEFAULT_EDGE_GAME_PORT_BASE = 10000;
const NATIVE_GAME_VERSION = "1.64.0";
const NOVICE_GUIDE_ID = 10112001;
const ENTER_GAME_SETTLE_MS = 1200;
const REQUEST_TIMEOUT_MS = 10000;
const CONNECT_TIMEOUT_MS = 8000;

const LOGIN_SERVERS = [
  { host: "192-243-42-109.ip.igotgames.net", port: 11032 },
  { host: "192-243-42-109.ip.igotgames.net", port: 11031 },
  { host: "192-243-42-109.ip.igotgames.net", port: 11030 },
  { host: "192-243-42-109.ip.igotgames.net", port: 11033 },
  { host: "192-243-44-147.ip.igotgames.net", port: 11030 },
  { host: "192-243-44-147.ip.igotgames.net", port: 11031 },
  { host: "192-243-40-152.ip.igotgames.net", port: 11030 },
];

const OPCODES = {
  PACKAGE: 0x04b3,
  LS_LOGIN_REQUEST: 0x279d,
  LS_LOGIN_REPLY: 0x279e,
  GS_LOGIN_REQUEST: 0x279f,
  GS_LOGIN_REPLY: 0x27a0,
  ENTER_GAME: 0x27a1,
  NOVICE_RECORD: 0x2c96,
  PLAYER_SHOW_INFO_REQUEST: 0x347b,
  PLAYER_SHOW_INFO_REPLY: 0x347c,
  PLAYER_SHOW_INFO_EXTEND_REQUEST: 0x3899,
  PLAYER_SHOW_INFO_EXTEND_REPLY: 0x389a,
  GUILD_SEARCH_PLAYER_REQUEST: 0x298b,
  GUILD_SEARCH_PLAYER_REPLY: 0x298c,
  PLAYER_LORD_INFO_REQUEST: 0x280d,
  PLAYER_LORD_INFO_REPLY: 0x280e,
  KILL_REQUEST: 0x280b,
  KILL_REPLY: 0x280c,
  BATTLE_STATISTICS_REQUEST: 0x280f,
  BATTLE_STATISTICS_REPLY: 0x2810,
  WORLD_PLAYER_CITY_INFO_REQUEST: 0x273d,
  WORLD_PLAYER_CITY_INFO_REPLY: 0x273e,
  KINGDOM_PLAYER_CITY_INFO_REQUEST: 0x273b,
  KINGDOM_PLAYER_CITY_INFO_REPLY: 0x273c,
  RANK_QUERY_BOARD_REQUEST: 0x2931,
  RANK_QUERY_BOARD_REPLY: 0x2932,
  RANK_QUERY_SELF_BOARD_REQUEST: 0x302a,
  RANK_QUERY_SELF_BOARD_REPLY: 0x302b,
  HERO_QUERY_REQUEST: 0x2dca,
  HERO_QUERY_REPLY: 0x2dcb,
  PET_QUERY_REQUEST: 0x3706,
  PET_QUERY_REPLY: 0x3707,
  TROOP_EQUIP_QUERY_REQUEST: 0x3a49,
  TROOP_EQUIP_QUERY_REPLY: 0x3a4a,
  POMPEII_PERSON_INFO_REQUEST: 0x2fb0,
  POMPEII_PERSON_INFO_REPLY: 0x2fb1,
  SOCIAL_LIKE_TARGET_INFO_REQUEST: 0x36b9,
  SOCIAL_LIKE_TARGET_INFO_REPLY: 0x36ba,
  TEACHING_GROWTH_INFO_REQUEST: 0x39df,
  TEACHING_GROWTH_INFO_REPLY: 0x39e0,
  FREE_ARENA_PLAYER_RANK_REQUEST: 0x3333,
  FREE_ARENA_PLAYER_RANK_REPLY: 0x3334,
  CROSS_ARENA_PLAYER_RANK_REQUEST: 0x2ebf,
  CROSS_ARENA_PLAYER_RANK_REPLY: 0x2ec0,
  TROOP_EQUIP_FARM_QUERY_REQUEST: 0x3903,
  TROOP_EQUIP_FARM_QUERY_REPLY: 0x3904,
  TROOP_EQUIP_FARM_GET_PLAYER_SIDE_REQUEST: 0x3955,
  TROOP_EQUIP_FARM_GET_PLAYER_SIDE_REPLY: 0x3956,
  GUILD_SEARCH_INVITEE_REQUEST: 0x276b,
  GUILD_SEARCH_INVITEE_REPLY: 0x276c,
};

const PLAYER_INFO_TYPES = {
  1: "PlayerId", 2: "Account", 3: "Name", 4: "Head", 5: "BattlePower",
  6: "KillCount", 7: "CastleLevel", 8: "CampId", 9: "Language", 10: "CastleSkinId",
  11: "PompeiiMatchPower", 12: "TopRank", 13: "RegionId", 14: "LastLogoutTime", 15: "RegisterTime",
  16: "EnterKingdomTime", 17: "MilitaryPower", 18: "KingdomId", 19: "HeroEquipmentBonus", 20: "Flags",
  21: "BasePower", 22: "MarchPower", 23: "MallScore", 24: "CastleEffectId", 25: "HeroId",
  26: "HeroSkinId", 27: "Popularity", 28: "IsOnline", 29: "GuildId", 30: "GuildName", 31: "GuildShortName",
};

const ALL_PLAYER_INFO_TYPE_IDS = Array.from({ length: 31 }, (_, i) => i + 1);

const RANK_BOARD_TYPES = {
  0: "None", 1: "Common", 2: "Activity", 3: "GlobalActivity", 4: "Hero", 5: "BattleFieldActivity",
  6: "Pompeii", 7: "LevelCastle", 8: "Radar", 9: "ExpePass", 10: "CommonShow", 11: "CommonImmigrateShow",
  12: "WeekAll", 13: "WeekBronze", 14: "WeekSilver", 15: "WeekGold", 16: "WeekPlatinum",
  17: "GlobalPermanent", 18: "Distributed",
};

const GLOBAL_PERMANENT_RANK_BOARDS = {
  1: "GuildDonate", 2: "PlayerPower", 3: "PlayerKill", 4: "PlayerCollect",
  5: "PlayerHero", 6: "PlayerStrongestHero", 7: "PlayerPet", 8: "PlayerStrongestPet",
  9: "GuildPower", 10: "GuildKill", 11: "PlayerCarportPower", 12: "PlayerTroopEquip",
};

const TYPE_SCHEMAS = {
  Position: { 1: ["x", "int"], 2: ["y", "int"] },
  PlayerShowInfo: {
    1: ["playerId", "int"], 2: ["playerName", "string"], 3: ["playerHead", "string"], 4: ["guildId", "int"],
    5: ["guildName", "string"], 6: ["guildShortName", "string"], 7: ["guildIcon", "int"], 8: ["kingdomId", "int"],
    9: ["isCare", "bool"], 10: ["heroId", "int"], 11: ["heroSkinId", "int"], 12: ["isAiRobot", "bool"],
  },
  SearchPlayerInfo: {
    1: ["account", "int"], 2: ["name", "string"], 3: ["head", "string"], 4: ["battlePower", "int"],
    5: ["killCount", "int"], 6: ["castleLevel", "int"], 7: ["campId", "int"], 8: ["language", "int"],
    9: ["castleSkinId", "int"], 10: ["pompeiiMatchPower", "int"], 11: ["topRank", "int"], 12: ["regionId", "int"],
    13: ["lastLogoutTime", "int"], 14: ["registerTime", "int"], 15: ["enterKingdomTime", "int"], 16: ["militaryPower", "int"],
    17: ["kingdomId", "int"], 18: ["heroEquipmentBonus", "int"], 19: ["flags", "int"], 20: ["basePower", "int"],
    21: ["marchPower", "int"], 22: ["mallScore", "int"], 23: ["castleEffectId", "int"], 24: ["heroId", "int"],
    25: ["heroSkinId", "int"], 26: ["popularity", "int"], 27: ["pompeiiTotalScore", "int"], 28: ["matchScoreKillConfigId", "int"],
  },
  SearchPlayer: { 1: ["playerId", "int"], 2: ["data", "SearchPlayerInfo"] },
  PlayerLordInfo: {
    1: ["playerId", "int"], 2: ["name", "string"], 4: ["head", "string"], 5: ["power", "int"],
    8: ["collectionCount", "int"], 9: ["guildId", "int"], 10: ["guildName", "string"], 11: ["guildShortName", "string"],
    12: ["killCount", "int"], 13: ["guildIcon", "int"], 14: ["campId", "int"], 15: ["flagData", "hex", true],
    16: ["achievementLevel", "int"], 17: ["castleLevel", "int"], 18: ["carriageCount", "int"], 19: ["guildHelpCount", "int"],
    20: ["equipData", "hex", true], 21: ["equipPartData", "hex", true], 22: ["lordHeroShow", "int"],
    23: ["kingdomTitle", "hex"], 24: ["titleData", "hex"], 25: ["kingdomId", "int"], 26: ["vehicleData", "hex"],
    27: ["heroSkinId", "int"], 28: ["registerTimer", "int"], 29: ["useingPerCardId", "int"],
    30: ["ksLordEquipId", "ints"], 31: ["lordEhnicAreaId", "int"],
  },
  KillArmyCount: { 1: ["rank", "int"], 2: ["count", "int"] },
  KillArmyCountInfo: { 1: ["killCounts", "KillArmyCount", true] },
  BattleStatistics: { 1: ["maxPower", "int"], 2: ["battleWin", "int"], 3: ["battleFail", "int"], 4: ["death", "int"], 5: ["scoutCount", "int"] },
  BuildingInfo: {
    1: ["id", "int"], 2: ["type", "int"], 3: ["level", "int"], 4: ["position", "Position"],
    5: ["status", "int"], 6: ["removeTime", "int"], 7: ["prefab", "int"], 8: ["index", "int"],
  },
  CityInfo: {
    1: ["buildings", "BuildingInfo", true], 2: ["road", "hex"], 3: ["container", "hex"], 4: ["themes", "hex", true],
    5: ["mainTheme", "int"], 6: ["forbidCopy", "bool"], 7: ["noobId", "int"],
    8: ["functionalBuildingTotalLevelReward", "int"], 9: ["mode", "int"],
  },
  GoogleProtobufAny: { 1: ["typeUrl", "string"], 2: ["valueHex", "hex"] },
  GlobalPermanentRankExtendData: {
    1: ["heroId", "int"], 2: ["heroSkinId", "int"], 3: ["isAwaken", "bool"],
    4: ["isFullSp", "bool"], 5: ["petCsvId", "int"], 6: ["petSerialId", "int"],
  },
  RankMiscInfo: {
    1: ["playerId", "int"], 2: ["playerName", "string"], 3: ["playerHead", "string"], 4: ["guildId", "int"],
    5: ["guildName", "string"], 6: ["guildShortName", "string"], 7: ["guildIcon", "int"],
    8: ["kingdomId", "int"], 9: ["groupId", "int"], 10: ["keyId", "int"], 11: ["keyName", "string"],
  },
  RankInfo: {
    1: ["rank", "int"], 2: ["lastRank", "int"], 3: ["score", "int"], 4: ["updateTime", "int"],
    5: ["misc", "RankMiscInfo"], 6: ["dataId", "int"], 7: ["extend", "GoogleProtobufAny"], 8: ["sortValue", "int"],
  },
  SkillInfo: { 1: ["skillId", "int"], 2: ["skillLv", "int"], 3: ["skillType", "int"], 4: ["breakThroughSkillId", "int"] },
  HeroKillData: { 1: ["killArmy", "int"], 2: ["killNpc", "int"] },
  HeroInfo: {
    1: ["heroId", "int"], 2: ["heroLv", "int"], 3: ["star", "int"], 4: ["skills", "SkillInfo", true],
    5: ["exp", "int"], 7: ["starExp", "int"], 8: ["kill", "HeroKillData"], 9: ["createTime", "int"],
    10: ["point", "int"], 11: ["heroPoints", "ints"], 12: ["equipment", "hex", true], 13: ["talentBuffs", "ints"],
    14: ["talentSkills", "ints"], 15: ["tdAtkPercent", "int"], 16: ["tdDefPercent", "int"], 17: ["tdHpPercent", "int"],
    18: ["isAwaken", "bool"], 19: ["skillPoint", "int"], 20: ["ban", "int"], 21: ["newEquipment", "hex", true],
    22: ["heroSkinId", "int"], 23: ["spSkill", "hex"], 24: ["breakThroughSkillNum", "int"],
    25: ["heroBattlePower", "int"], 26: ["survivorTeam", "hex"], 27: ["shareExtraAny", "ints"], 28: ["suitIds", "ints"],
  },
  HeroTalentData: { 1: ["tagId", "int"], 2: ["talentId", "int"], 3: ["level", "int"] },
  HeroTalentPageData: { 2: ["datas", "HeroTalentData", true], 3: ["pageName", "string"] },
  HeroTalentInfo: { 1: ["heroId", "int"], 2: ["curUsePage", "int"], 3: ["pages", "HeroTalentPageData", true] },
  PetInfo: {
    1: ["serialId", "int"], 2: ["csvId", "int"], 3: ["lvl", "int"], 4: ["classLvl", "int"],
    5: ["breakLvl", "int"], 6: ["battlePower", "int"], 7: ["state", "int"], 10: ["potential", "hex", true],
    11: ["collaborativeWar", "hex"], 12: ["equipWear", "hex", true], 13: ["suitIds", "ints"], 20: ["shareExtraAny", "ints"],
  },
  TroopEquipSignature: { 1: ["playerId", "int"], 2: ["playerName", "string"], 3: ["createTime", "int"] },
  TroopEquipEntry: { 1: ["index", "int"], 2: ["stageId", "int"], 3: ["buffType", "int"], 4: ["value", "int"], 5: ["quality", "int"], 6: ["buffId", "int"] },
  TroopEquipTrade: { 1: ["totalTradNum", "int"], 2: ["usedTradNum", "int"], 3: ["lastTradeTime", "int"] },
  TroopEquipInfo: {
    1: ["serialId", "int"], 2: ["csvId", "int"], 3: ["lvl", "int"], 4: ["titleCsvId", "int"],
    5: ["part", "int"], 6: ["battlePower", "int"], 7: ["quality", "int"], 8: ["labelId", "int"],
    10: ["signature", "TroopEquipSignature"], 11: ["entry", "TroopEquipEntry", true], 12: ["baseEntry", "hex", true], 13: ["trade", "TroopEquipTrade"],
  },
  GuildInviteeData: { 1: ["playerId", "int"], 2: ["info", "SearchPlayerInfo"], 3: ["invitedGuildIds", "ints"] },
  TroopEquipFarmMightDetail: {
    1: ["castleLevel", "int"], 2: ["equipMight", "int"], 3: ["heroMight", "int"], 4: ["techMight", "int"],
    5: ["heroEquipMight", "int"], 6: ["petMight", "int"], 7: ["troopEquipMight", "int"],
  },
  TroopEquipFarmSideInfo: {
    1: ["showInfo", "PlayerShowInfo"], 2: ["defendForm", "hex"], 3: ["playerMight", "int"],
    4: ["mightDetail", "TroopEquipFarmMightDetail"], 5: ["robotCfgId", "int"], 6: ["extraEffect", "hex"], 7: ["matchPoint", "int"],
  },
  FreeArenaMightDetail: {
    1: ["castleLevel", "int"], 2: ["equipMight", "int"], 3: ["heroMight", "int"], 4: ["techMight", "int"],
    5: ["heroEquipMight", "int"], 6: ["petMight", "int"], 7: ["troopEquipMight", "int"],
  },
  FreeArenaRankInfo: {
    1: ["playerGrade", "int"], 2: ["playerZone", "int"], 3: ["playerRank", "int"], 4: ["showInfo", "PlayerShowInfo"],
    5: ["playerMight", "int"], 6: ["defendForm", "hex"], 7: ["arenaPoint", "int"], 8: ["mightDetail", "FreeArenaMightDetail"],
  },
  TeachingGrowthAdvisorPlayerGrowthInfo: {
    1: ["heroPower", "int"], 2: ["techPower", "int"], 3: ["buildingPower", "int"], 4: ["troopPower", "int"], 5: ["commanderEquipPower", "int"],
  },
  PompeiiPersonInfoData: {
    1: ["playerId", "int"], 2: ["playerName", "string"], 3: ["playerHead", "string"], 4: ["guildId", "int"],
    5: ["guildName", "string"], 6: ["guildShortName", "string"], 7: ["guildIcon", "int"],
    8: ["kingdomId", "int"], 9: ["heroId", "int"], 21: ["pompeiiData", "hex"],
  },
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const toSafeInteger = (value) => (value <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(value) : value);

function encodeVarint(value) {
  let current = BigInt(value);
  if (current < 0n) throw new Error("Varint value must be non-negative");
  const bytes = [];
  while (current > 0x7fn) {
    bytes.push(Number(current & 0x7fn) | 0x80);
    current >>= 7n;
  }
  bytes.push(Number(current));
  return Buffer.from(bytes);
}

const encodeFieldVarint = (fieldNumber, value) => Buffer.concat([encodeVarint(fieldNumber * 8), encodeVarint(value)]);
const encodeFieldBytes = (fieldNumber, data) => {
  const buf = Buffer.isBuffer(data) ? data : Buffer.from(String(data), "utf8");
  return Buffer.concat([encodeVarint(fieldNumber * 8 + 2), encodeVarint(buf.length), buf]);
};
const encodePackedVarints = (fieldNumber, values) =>
  encodeFieldBytes(fieldNumber, Buffer.concat(values.map((v) => encodeVarint(v))));

function readVarint(buffer, offset) {
  let result = 0n;
  let shift = 0n;
  let position = offset;
  while (position < buffer.length) {
    const byte = buffer[position++];
    if (shift === 63n && byte > 1) throw new Error("Varint exceeds 64 bits");
    result |= BigInt(byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) return [result, position];
    shift += 7n;
    if (shift > 63n) throw new Error("Varint exceeds 64 bits");
  }
  throw new Error("Truncated varint");
}

function parseFields(body) {
  const fields = [];
  let offset = 0;
  while (offset < body.length) {
    const [key, afterKey] = readVarint(body, offset);
    offset = afterKey;
    const fieldNumber = Number(key >> 3n);
    const wireType = Number(key & 7n);
    if (wireType === 0) {
      const [value, nextOffset] = readVarint(body, offset);
      offset = nextOffset;
      fields.push({ field: fieldNumber, wire: 0, value: toSafeInteger(value) });
    } else if (wireType === 1) {
      if (offset + 8 > body.length) throw new Error("Truncated fixed64 field");
      fields.push({ field: fieldNumber, wire: 1, value: body.subarray(offset, offset + 8) });
      offset += 8;
    } else if (wireType === 2) {
      const [length, nextOffset] = readVarint(body, offset);
      offset = nextOffset;
      const end = offset + Number(length);
      if (end > body.length) throw new Error("Truncated length-delimited field");
      fields.push({ field: fieldNumber, wire: 2, value: body.subarray(offset, end) });
      offset = end;
    } else if (wireType === 5) {
      if (offset + 4 > body.length) throw new Error("Truncated fixed32 field");
      fields.push({ field: fieldNumber, wire: 5, value: body.subarray(offset, offset + 4) });
      offset += 4;
    } else {
      throw new Error(`Unsupported wire type ${wireType}`);
    }
  }
  return fields;
}

function packFrame(opcode, body = Buffer.alloc(0)) {
  const payload = Buffer.isBuffer(body) ? body : Buffer.from(body);
  const frame = Buffer.alloc(4 + payload.length);
  frame.writeUInt16LE(frame.length, 0);
  frame.writeUInt16LE(opcode, 2);
  payload.copy(frame, 4);
  return frame;
}

function unpackPackage(body) {
  if (body.length < 8) throw new Error("Invalid package header");
  const payloadLength = body.readUInt16LE(0);
  if (8 + payloadLength > body.length) throw new Error("Invalid package header");
  const flag = body.readUInt16LE(4);
  const rawPayload = body.subarray(8, 8 + payloadLength);
  const payload = flag === 1 ? zlib.inflateSync(rawPayload) : rawPayload;
  const frames = [];
  let offset = 0;
  while (offset + 4 <= payload.length) {
    const length = payload.readUInt16LE(offset);
    if (length < 4) throw new Error("Invalid inner frame length");
    if (offset + length > payload.length) throw new Error("Truncated inner frame");
    frames.push({ opcode: payload.readUInt16LE(offset + 2), body: payload.subarray(offset + 4, offset + length) });
    offset += length;
  }
  return frames;
}

const getField = (fields, n) => fields.find((f) => f.field === n);
const getAllFields = (fields, n) => fields.filter((f) => f.field === n);
const getInt = (fields, n, fb = null) => getField(fields, n)?.value ?? fb;
const getBool = (fields, n, fb = false) => {
  const f = getField(fields, n);
  return f ? f.value !== 0 : fb;
};
const getString = (fields, n, fb = "") => getField(fields, n)?.value.toString("utf8") ?? fb;

function decodePackedVarints(buffer) {
  const values = [];
  let offset = 0;
  while (offset < buffer.length) {
    const [value, nextOffset] = readVarint(buffer, offset);
    offset = nextOffset;
    values.push(toSafeInteger(value));
  }
  return values;
}

class DoomsdaySession {
  constructor() {
    this.socket = null;
    this.receiveBuffer = Buffer.alloc(0);
    this.receivedFrames = [];
    this.frameWaiters = [];
    this.staleOpcodes = new Set();
    this.sessionInfo = null;
  }

  _connectTcp(host, port, timeoutMs = CONNECT_TIMEOUT_MS) {
    return new Promise((resolve, reject) => {
      const sock = net.connect({ host, port });
      const timer = setTimeout(() => {
        sock.destroy();
        reject(new Error(`Timeout connecting to ${host}:${port}`));
      }, timeoutMs);
      sock.once("connect", () => {
        clearTimeout(timer);
        resolve(sock);
      });
      sock.once("error", (error) => {
        clearTimeout(timer);
        reject(error);
      });
    });
  }

  _resetState() {
    this.receiveBuffer = Buffer.alloc(0);
    this.receivedFrames = [];
    this.staleOpcodes = new Set();
  }

  _rejectWaiters(error) {
    for (const waiter of this.frameWaiters.splice(0)) {
      clearTimeout(waiter.timer);
      waiter.reject(error);
    }
  }

  _dispatchSingleFrame(frame) {
    const idx = this.frameWaiters.findIndex((w) => w.opcode === frame.opcode);
    if (idx >= 0) {
      const waiter = this.frameWaiters.splice(idx, 1)[0];
      clearTimeout(waiter.timer);
      waiter.resolve(frame);
      return;
    }
    this.receivedFrames.push(frame);
    if (this.receivedFrames.length > 5000) this.receivedFrames.shift();
  }

  _dispatchFrame(opcode, body) {
    if (opcode === OPCODES.PACKAGE) {
      let frames;
      try {
        frames = unpackPackage(body);
      } catch {
        frames = [{ opcode, body }];
      }
      for (const f of frames) this._dispatchSingleFrame(f);
      return;
    }
    this._dispatchSingleFrame({ opcode, body });
  }

  _attachSocket(sock) {
    this._resetState();
    this.socket = sock;
    sock.on("data", (chunk) => {
      this.receiveBuffer = Buffer.concat([this.receiveBuffer, chunk]);
      while (this.receiveBuffer.length >= 4) {
        const totalLength = this.receiveBuffer.readUInt16LE(0);
        if (totalLength < 4) {
          this.receiveBuffer = this.receiveBuffer.subarray(4);
          continue;
        }
        if (this.receiveBuffer.length < totalLength) break;
        const opcode = this.receiveBuffer.readUInt16LE(2);
        const body = this.receiveBuffer.subarray(4, totalLength);
        this.receiveBuffer = this.receiveBuffer.subarray(totalLength);
        this._dispatchFrame(opcode, body);
      }
    });
    sock.on("error", () => {});
    sock.on("close", () => {
      if (this.socket === sock) {
        this.socket = null;
        this.sessionInfo = null;
        this._resetState();
        this._rejectWaiters(new Error("Connection closed"));
      }
    });
  }

  close() {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.destroy();
      this.socket = null;
    }
    this._resetState();
    this._rejectWaiters(new Error("Connection closed"));
    this.sessionInfo = null;
  }

  _waitForFrame(opcode, timeoutMs = REQUEST_TIMEOUT_MS) {
    const idx = this.receivedFrames.findIndex((f) => f.opcode === opcode);
    if (idx >= 0) return Promise.resolve(this.receivedFrames.splice(idx, 1)[0]);
    return new Promise((resolve, reject) => {
      const waiter = { opcode, resolve, reject, timer: null };
      waiter.timer = setTimeout(() => {
        const wi = this.frameWaiters.indexOf(waiter);
        if (wi >= 0) this.frameWaiters.splice(wi, 1);
        this.staleOpcodes.add(opcode);
        reject(new Error(`Timeout waiting for opcode 0x${opcode.toString(16)}`));
      }, timeoutMs);
      this.frameWaiters.push(waiter);
    });
  }

  _sendFrame(opcode, body = Buffer.alloc(0)) {
    if (!this.socket) throw new Error("Not connected");
    this.socket.write(packFrame(opcode, body));
  }

  _resolveEdge(kingdomId, netPort = DEFAULT_INTERNAL_GAME_PORT) {
    const kingdom = Number(kingdomId);
    if (!Number.isInteger(kingdom) || kingdom <= 0) throw new Error("Valid kingdomId is required");
    const internalPort = Number(netPort);
    if (!Number.isInteger(internalPort)) throw new Error("Valid netPort is required");
    const port = DEFAULT_EDGE_GAME_PORT_BASE + kingdom * 10 + (internalPort - DEFAULT_INTERNAL_GAME_PORT);
    if (port <= 0 || port > 65535) throw new Error("Resolved edge port out of range");
    return { host: DEFAULT_EDGE_HOST, port };
  }

  async login(credentials) {
    const account = credentials.account ?? credentials.userId;
    const webSession = credentials.webSession ?? credentials.accessToken;
    const udid = credentials.udid;
    if (!account || !webSession || !udid) throw new Error("account, webSession, and udid are required");

    let ls = null;
    const failures = [];
    for (const server of LOGIN_SERVERS) {
      try {
        const sock = await this._connectTcp(server.host, server.port);
        this._attachSocket(sock);
        this._sendFrame(
          OPCODES.LS_LOGIN_REQUEST,
          Buffer.concat([
            encodeFieldVarint(3, account),
            encodeFieldBytes(4, webSession),
            encodeFieldVarint(6, 1),
            encodeFieldBytes(8, GAME_ID),
            encodeFieldBytes(10, udid),
          ])
        );
        const reply = await this._waitForFrame(OPCODES.LS_LOGIN_REPLY, REQUEST_TIMEOUT_MS);
        const fields = parseFields(reply.body);
        const errorCode = getInt(fields, 99, 0);
        const netField = getField(fields, 2)?.value;
        const netFields = netField ? parseFields(netField) : [];
        const result = {
          playerId: getInt(fields, 1),
          netAddress: { port: getInt(netFields, 1), ip: getString(netFields, 2) },
          loginSession: getString(fields, 3),
          serverVersion: getString(fields, 4),
          kingdomId: getInt(fields, 5, 0),
          country: getString(fields, 7),
          errorCode,
        };
        this.close();
        if (errorCode !== 0 || !result.loginSession) {
          failures.push(`${server.host}:${server.port} error ${errorCode}`);
          continue;
        }
        ls = result;
        break;
      } catch (error) {
        this.close();
        failures.push(`${server.host}:${server.port} ${error.message}`);
      }
    }
    if (!ls) throw new Error(`Login failed: ${failures.join("; ")}`);

    const edge = this._resolveEdge(ls.kingdomId, ls.netAddress.port);
    const gsSock = await this._connectTcp(edge.host, edge.port);
    let reply;
    try {
      this._attachSocket(gsSock);
      this._sendFrame(
        OPCODES.GS_LOGIN_REQUEST,
        Buffer.concat([
          encodeFieldVarint(1, ls.playerId),
          encodeFieldVarint(2, ls.playerId),
          encodeFieldBytes(3, ls.loginSession),
          encodeFieldBytes(9, udid),
        ])
      );
      reply = await this._waitForFrame(OPCODES.GS_LOGIN_REPLY, REQUEST_TIMEOUT_MS);
    } catch (error) {
      this.close();
      throw error;
    }

    const fields = parseFields(reply.body);
    const errorCode = getInt(fields, 99, 0);
    if (errorCode !== 0) {
      this.close();
      throw new Error(`Game server login failed: error ${errorCode}`);
    }

    this.sessionInfo = {
      playerId: ls.playerId,
      kingdomId: ls.kingdomId,
      country: ls.country,
      edge,
      netAddress: ls.netAddress,
      clientServerVersion: ls.serverVersion,
      serverVersion: getString(fields, 3),
    };
    this._sendFrame(OPCODES.ENTER_GAME, Buffer.alloc(0));
    this._sendFrame(OPCODES.NOVICE_RECORD, encodeFieldVarint(1, NOVICE_GUIDE_ID));
    await sleep(ENTER_GAME_SETTLE_MS);
    return this.sessionInfo;
  }

  async request(opcode, body = Buffer.alloc(0), options = {}) {
    if (!this.socket) throw new Error("Not connected");
    const expectOpcode = options.expectOpcode ?? opcode + 1;
    if (this.staleOpcodes.delete(expectOpcode)) {
      this.receivedFrames = this.receivedFrames.filter((f) => f.opcode !== expectOpcode);
    }
    this._sendFrame(opcode, body);
    const reply = await this._waitForFrame(expectOpcode, options.timeoutMs ?? REQUEST_TIMEOUT_MS);
    return { opcode: reply.opcode, body: reply.body };
  }
}

let cachedGuest = null;

class Doomsday {
  constructor() {
    this.umsBase = UMS_BASE_URL;
    this.client = axios.create({
      timeout: 15_000,
      validateStatus: () => true,
    });
  }

  _snake(obj) {
    if (obj === null || obj === undefined) return obj;
    if (typeof obj === "bigint") return obj.toString();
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

  _parseIds(input) {
    if (Array.isArray(input)) return input.map((v) => BigInt(String(v).trim()));
    return String(input || "")
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean)
      .map((v) => BigInt(v));
  }

  _defaultValue(kind) {
    if (kind === "int") return 0;
    if (kind === "bool") return false;
    if (kind === "string" || kind === "hex") return "";
    if (kind === "ints") return [];
    return null;
  }

  _decodeSchemaValue(kind, value) {
    if (kind === "int") return value;
    if (kind === "bool") return value !== 0;
    if (kind === "string") return value.toString("utf8");
    if (kind === "hex") return Buffer.isBuffer(value) ? value.toString("hex") : String(value);
    return this._decodeSchemas(Buffer.isBuffer(value) ? value : Buffer.from(value), TYPE_SCHEMAS[kind]);
  }

  _decodeSchemas(body, schema) {
    const result = {};
    for (const spec of Object.values(schema)) {
      result[spec[0]] = spec[2] ? [] : this._defaultValue(spec[1]);
    }
    if (!body || body.length === 0) return result;
    for (const { field, wire, value } of parseFields(body)) {
      const spec = schema[field];
      if (!spec) {
        result[`field${field}`] = wire === 2 ? value.toString("hex") : value;
        continue;
      }
      const [name, kind, repeated] = spec;
      if (kind === "ints") {
        if (wire === 2) result[name].push(...decodePackedVarints(value));
        else result[name].push(value);
      } else if (repeated) {
        result[name].push(this._decodeSchemaValue(kind, value));
      } else {
        result[name] = this._decodeSchemaValue(kind, value);
      }
    }
    return result;
  }

  _buildGpcHeaders({ method = "POST", url, body, udid, uiid, guestId, timestamp = Math.floor(Date.now() / 1000) }) {
    const parsedUrl = new URL(url);
    const date = new Date(timestamp * 1000).toUTCString();
    const nonce = String(crypto.randomInt(1, 2_000_000_000));
    const bodyBuffer = Buffer.isBuffer(body) ? body : Buffer.from(String(body ?? ""), "utf8");
    const digest = `SHA-256=${crypto.createHash("sha256").update(bodyBuffer).digest("base64")}`;
    const requestLine = `${method} ${parsedUrl.pathname}${parsedUrl.search}`;
    const canonical = [
      `date: ${date}`,
      `digest: ${digest}`,
      `x-gpc-udid: ${udid}`,
      `x-gpc-uiid: ${uiid}`,
      `x-gpc-game-id: ${GAME_ID}`,
      `x-gpc-nonce: ${nonce}`,
      `x-gpc-evo: ${GPC_EVO}`,
      requestLine,
    ].join("\n");
    const signature = crypto.createHmac("sha256", GPC_HMAC_SECRET).update(canonical).digest("base64");
    const headers = {
      accept: "application/json",
      date,
      "x-gpc-udid": udid,
      "x-gpc-uiid": uiid,
      "x-gpc-game-id": GAME_ID,
      "x-gpc-nonce": nonce,
      "x-gpc-evo": GPC_EVO,
      "x-gpc-trace-id": crypto.randomBytes(16).toString("hex"),
      "x-gpc-family": GPC_FAMILY,
      "x-gpc-ver": GPC_VERSION,
      "x-gpc-timestamp": String(timestamp),
      "x-gpc-config-ver": "",
      "x-gpc-sign-v2": "",
      "user-agent": `Unity/2022.3.62f2 (Windows NT 10.0.26200; Windows) GPC/1.0 (Game/${GAME_ID}_${NATIVE_GAME_VERSION}+0; SDK/gpcsdk-unity_0.21.0-su.23-beta.1.0+286)`,
      charset: "UTF-8",
      digest,
      authorization: `hmac username="${GAME_ID}", algorithm="hmac-sha256", headers="date digest x-gpc-udid x-gpc-uiid x-gpc-game-id x-gpc-nonce x-gpc-evo request-line", signature="${signature}"`,
      "x-gpc-sign": signature,
      "content-type": "application/x-www-form-urlencoded",
    };
    if (guestId) headers["x-gpc-guest-id"] = guestId;
    return headers;
  }

  async _createGuestCreds(options = {}) {
    console.log("[Doomsday] Membuat guest GPC baru...");
    const guestId = options.guestId ?? crypto.randomUUID();
    const udid = options.udid ?? crypto.randomUUID();
    const uiid = options.uiid ?? crypto.randomUUID();
    const url = `${this.umsBase}/ums/member/guest`;
    const body = `guest_id=${encodeURIComponent(guestId)}`;
    const headers = this._buildGpcHeaders({ url, body, udid, uiid, guestId });
    const res = await this.client.post(url, body, { headers });
    if (res.status >= 400) throw new Error(`Guest creation failed: HTTP ${res.status}`);
    const json = res.data;
    const data = json?.data ?? {};
    if (!data.access_token || !data.user_id) {
      throw new Error(`Guest creation failed: ${json?.error?.message ?? "missing credentials"}`);
    }
    return {
      account: data.user_id,
      userId: data.user_id,
      guestId,
      udid,
      uiid,
      deviceId: data.token_info?.device_id ?? null,
      accessToken: data.access_token,
      webSession: data.access_token,
      ssoToken: data.sso_token?.token ?? null,
      expiresAt: data.sso_token?.expires_at ?? null,
    };
  }

  async _withSession(params = {}, fn) {
    let creds = null;
    if (params.account && params.access_token && params.udid) {
      creds = { account: params.account, accessToken: params.access_token, udid: params.udid };
    } else {
      if (!cachedGuest) cachedGuest = await this._createGuestCreds();
      creds = cachedGuest;
    }

    const sess = new DoomsdaySession();
    try {
      await sess.login(creds);
      return await fn(sess);
    } catch (err) {
      if (!params.account && /Login failed|error/i.test(err.message)) {
        cachedGuest = null;
      }
      throw err;
    } finally {
      sess.close();
    }
  }

  _decodeShowInfoReply(body) {
    const fields = parseFields(body);
    const infoField = getField(fields, 3);
    return {
      playerId: getInt(fields, 1),
      isOnline: getBool(fields, 2),
      info: infoField ? this._decodeSchemas(infoField.value, TYPE_SCHEMAS.PlayerShowInfo) : null,
      sessionId: getInt(fields, 4, 0),
      errorCode: getInt(fields, 99, 0),
    };
  }

  _decodeShowInfoExtendReply(body) {
    const fields = parseFields(body);
    const players = getAllFields(fields, 1).map((entry) => {
      const ef = parseFields(entry.value);
      const properties = getAllFields(ef, 2).map((prop) => {
        const pf = parseFields(prop.value);
        const type = getInt(pf, 1, 0);
        const valMsg = getField(pf, 2);
        let value = null;
        if (valMsg) {
          const vf = parseFields(valMsg.value);
          const intVal = getField(vf, 1);
          const strVal = getField(vf, 2);
          if (intVal) value = intVal.value;
          else if (strVal) value = strVal.value.toString("utf8");
        }
        return { type, name: PLAYER_INFO_TYPES[type] ?? `Type${type}`, value };
      });
      return {
        playerId: getInt(ef, 1),
        properties,
        values: Object.fromEntries(properties.map((p) => [p.name, p.value])),
      };
    });
    return {
      players,
      requestId: getInt(fields, 2, 0),
      nextRequestTime: getInt(fields, 3, 0),
      errorCode: getInt(fields, 99, 0),
    };
  }

  _decodeSearchPlayerReply(body) {
    const fields = parseFields(body);
    return {
      results: getAllFields(fields, 1).map((e) => this._decodeSchemas(e.value, TYPE_SCHEMAS.SearchPlayer)),
      errorCode: getInt(fields, 99, 0),
    };
  }

  _decodeRankInfo(body) {
    const info = this._decodeSchemas(body, TYPE_SCHEMAS.RankInfo);
    if (info.extend?.typeUrl === "type.googleapis.com/protomsg.GlobalPermanentRankExtendData") {
      info.extend.data = this._decodeSchemas(
        Buffer.from(info.extend.valueHex, "hex"),
        TYPE_SCHEMAS.GlobalPermanentRankExtendData
      );
    }
    return info;
  }

  _decodeRankBoardReply(body) {
    const fields = parseFields(body);
    return {
      type: getInt(fields, 1, 0),
      rankBoardId: getInt(fields, 2, 0),
      startRank: getInt(fields, 3, 0),
      infos: getAllFields(fields, 4).map((e) => this._decodeRankInfo(e.value)),
      selfRank: getInt(fields, 5, 0),
      selfLastRank: getInt(fields, 6, 0),
      selfScore: getInt(fields, 7, 0),
      refreshTime: getInt(fields, 8, 0),
      kingdomId: getInt(fields, 9, 0),
      errorCode: getInt(fields, 99, 0),
    };
  }

  async createGuest() {
    console.log("[Doomsday] Menjalankan 'create_guest'...");
    try {
      const creds = await this._createGuestCreds();
      cachedGuest = creds;
      return { status: true, result: this._snake(creds) };
    } catch (e) {
      console.error("[Doomsday][ERR] create_guest:", e.message);
      return { status: false, result: e.message };
    }
  }

  constants() {
    return {
      status: true,
      result: this._snake({
        gameId: GAME_ID,
        version: NATIVE_GAME_VERSION,
        loginServers: LOGIN_SERVERS,
        opcodes: OPCODES,
        playerInfoTypes: PLAYER_INFO_TYPES,
        rankBoardTypes: RANK_BOARD_TYPES,
        globalPermanentRankBoards: GLOBAL_PERMANENT_RANK_BOARDS,
      }),
    };
  }

  async _runSingle(params, fn) {
    try {
      const out = await this._withSession(params, fn);
      return { status: true, result: this._snake(out) };
    } catch (e) {
      console.error("[Doomsday][ERR]:", e.message);
      return { status: false, result: e.message };
    }
  }

  showInfo(params = {}) {
    const pid = BigInt(String(params.player_id || params.id || "").trim());
    return this._runSingle(params, async (sess) => {
      const r = await sess.request(OPCODES.PLAYER_SHOW_INFO_REQUEST, encodeFieldVarint(1, pid));
      return this._decodeShowInfoReply(r.body);
    });
  }

  showInfoExtend(params = {}) {
    const ids = this._parseIds(params.player_ids || params.ids || params.player_id || params.id);
    if (!ids.length) return { status: false, result: "Parameter 'player_ids' (atau 'id') wajib diisi." };
    const typeIds = params.types ? this._parseIds(params.types).map(Number) : ALL_PLAYER_INFO_TYPE_IDS;
    const reqId = Number(params.request_id) || 0;
    return this._runSingle(params, async (sess) => {
      const parts = [encodePackedVarints(1, ids)];
      if (typeIds.length) parts.push(encodePackedVarints(2, typeIds));
      parts.push(encodeFieldVarint(3, reqId));
      const r = await sess.request(OPCODES.PLAYER_SHOW_INFO_EXTEND_REQUEST, Buffer.concat(parts));
      return this._decodeShowInfoExtendReply(r.body);
    });
  }

  searchPlayerById(params = {}) {
    const pid = BigInt(String(params.player_id || params.id || "").trim());
    return this._runSingle(params, async (sess) => {
      const r = await sess.request(OPCODES.GUILD_SEARCH_PLAYER_REQUEST, encodeFieldVarint(1, pid));
      return this._decodeSearchPlayerReply(r.body);
    });
  }

  searchPlayerByName(params = {}) {
    const name = String(params.name || params.q || params.query || "").trim();
    if (!name) return { status: false, result: "Parameter 'name' (atau 'q') wajib diisi." };
    return this._runSingle(params, async (sess) => {
      const r = await sess.request(OPCODES.GUILD_SEARCH_PLAYER_REQUEST, encodeFieldBytes(2, name));
      return this._decodeSearchPlayerReply(r.body);
    });
  }

  guildSearchInvitee(params = {}) {
    const name = String(params.name || params.q || params.query || "").trim();
    if (!name) return { status: false, result: "Parameter 'name' (atau 'q') wajib diisi." };
    return this._runSingle(params, async (sess) => {
      const r = await sess.request(OPCODES.GUILD_SEARCH_INVITEE_REQUEST, encodeFieldBytes(1, name));
      const fields = parseFields(r.body);
      return {
        name: getString(fields, 1),
        invitees: getAllFields(fields, 2).map((e) => this._decodeSchemas(e.value, TYPE_SCHEMAS.GuildInviteeData)),
        errorCode: getInt(fields, 99, 0),
      };
    });
  }

  lordInfo(params = {}) {
    const pid = BigInt(String(params.player_id || params.id || "").trim());
    return this._runSingle(params, async (sess) => {
      const r = await sess.request(OPCODES.PLAYER_LORD_INFO_REQUEST, encodeFieldVarint(1, pid));
      const fields = parseFields(r.body);
      const f = getField(fields, 1);
      return {
        info: f ? this._decodeSchemas(f.value, TYPE_SCHEMAS.PlayerLordInfo) : null,
        errorCode: getInt(fields, 99, 0),
      };
    });
  }

  kill(params = {}) {
    const pid = BigInt(String(params.player_id || params.id || "").trim());
    return this._runSingle(params, async (sess) => {
      const r = await sess.request(OPCODES.KILL_REQUEST, encodeFieldVarint(1, pid));
      const fields = parseFields(r.body);
      const f = getField(fields, 1);
      const army = f ? this._decodeSchemas(f.value, TYPE_SCHEMAS.KillArmyCountInfo) : { killCounts: [] };
      return { killArmyCounts: army.killCounts, playerId: getInt(fields, 2), errorCode: getInt(fields, 99, 0) };
    });
  }

  battleStatistics(params = {}) {
    const pid = BigInt(String(params.player_id || params.id || "").trim());
    return this._runSingle(params, async (sess) => {
      const r = await sess.request(OPCODES.BATTLE_STATISTICS_REQUEST, encodeFieldVarint(1, pid));
      const fields = parseFields(r.body);
      const f = getField(fields, 1);
      return {
        statistics: f ? this._decodeSchemas(f.value, TYPE_SCHEMAS.BattleStatistics) : null,
        playerId: getInt(fields, 2),
        errorCode: getInt(fields, 99, 0),
      };
    });
  }

  worldPlayerCityInfo(params = {}) {
    const pid = BigInt(String(params.player_id || params.id || "").trim());
    return this._runSingle(params, async (sess) => {
      const kid = Number(params.kingdom_id || sess.sessionInfo.kingdomId);
      const body = Buffer.concat([encodeFieldVarint(1, pid), encodeFieldVarint(3, kid)]);
      const r = await sess.request(OPCODES.WORLD_PLAYER_CITY_INFO_REQUEST, body);
      const fields = parseFields(r.body);
      const f = getField(fields, 2);
      return {
        playerId: getInt(fields, 1),
        city: f ? this._decodeSchemas(f.value, TYPE_SCHEMAS.CityInfo) : null,
        errorCode: getInt(fields, 99, 0),
      };
    });
  }

  kingdomPlayerCityInfo(params = {}) {
    const pid = BigInt(String(params.player_id || params.id || "").trim());
    return this._runSingle(params, async (sess) => {
      const r = await sess.request(OPCODES.KINGDOM_PLAYER_CITY_INFO_REQUEST, encodeFieldVarint(1, pid));
      const fields = parseFields(r.body);
      const f = getField(fields, 2);
      return {
        playerId: getInt(fields, 1),
        city: f ? this._decodeSchemas(f.value, TYPE_SCHEMAS.CityInfo) : null,
        errorCode: getInt(fields, 99, 0),
      };
    });
  }

  rankBoard(params = {}) {
    const type = Number(params.type ?? 17);
    const boardId = Number(params.board_id ?? params.boardId ?? 1);
    const startRank = Number(params.start_rank ?? params.startRank ?? 1);
    const count = Number(params.count ?? 10);
    const keyId = Number(params.key_id ?? params.keyId ?? 0);

    return this._runSingle(params, async (sess) => {
      const kid = Number(params.kingdom_id || params.kingdomId || sess.sessionInfo.kingdomId);
      const parts = [
        encodeFieldVarint(1, type),
        encodeFieldVarint(2, boardId),
        encodeFieldVarint(3, startRank),
        encodeFieldVarint(4, kid),
        encodeFieldVarint(5, count),
      ];
      if (keyId) parts.push(encodeFieldVarint(6, keyId));
      const r = await sess.request(OPCODES.RANK_QUERY_BOARD_REQUEST, Buffer.concat(parts));
      return this._decodeRankBoardReply(r.body);
    });
  }

  selfRankBoard(params = {}) {
    const type = Number(params.type ?? 17);
    const boardId = Number(params.board_id ?? params.boardId ?? 1);
    const keyId = Number(params.key_id ?? params.keyId ?? 0);

    return this._runSingle(params, async (sess) => {
      const parts = [encodeFieldVarint(1, type), encodeFieldVarint(2, boardId)];
      if (keyId) parts.push(encodeFieldVarint(3, keyId));
      const r = await sess.request(OPCODES.RANK_QUERY_SELF_BOARD_REQUEST, Buffer.concat(parts));
      const fields = parseFields(r.body);
      const f = getField(fields, 3);
      return {
        type: getInt(fields, 1, 0),
        rankBoardId: getInt(fields, 2, 0),
        info: f ? this._decodeRankInfo(f.value) : null,
        errorCode: getInt(fields, 99, 0),
      };
    });
  }

  heroQueryHero(params = {}) {
    const pid = BigInt(String(params.player_id || params.id || "").trim());
    const heroId = Number(params.hero_id ?? params.heroId ?? 0);
    return this._runSingle(params, async (sess) => {
      const r = await sess.request(
        OPCODES.HERO_QUERY_REQUEST,
        Buffer.concat([encodeFieldVarint(1, pid), encodeFieldVarint(2, heroId)])
      );
      const fields = parseFields(r.body);
      const infoF = getField(fields, 3);
      const talF = getField(fields, 4);
      return {
        playerId: getInt(fields, 1),
        heroId: getInt(fields, 2, 0),
        playerName: getString(fields, 5),
        info: infoF ? this._decodeSchemas(infoF.value, TYPE_SCHEMAS.HeroInfo) : null,
        talent: talF ? this._decodeSchemas(talF.value, TYPE_SCHEMAS.HeroTalentInfo) : null,
        errorCode: getInt(fields, 99, 0),
      };
    });
  }

  petQueryPet(params = {}) {
    const pid = BigInt(String(params.player_id || params.id || "").trim());
    const petSerialId = Number(params.pet_serial_id ?? params.petSerialId ?? 1);
    return this._runSingle(params, async (sess) => {
      const r = await sess.request(
        OPCODES.PET_QUERY_REQUEST,
        Buffer.concat([encodeFieldVarint(1, pid), encodeFieldVarint(2, petSerialId)])
      );
      const fields = parseFields(r.body);
      const infoF = getField(fields, 3);
      const showF = getField(fields, 4);
      return {
        playerId: getInt(fields, 1),
        petSerialId: getInt(fields, 2, 0),
        info: infoF ? this._decodeSchemas(infoF.value, TYPE_SCHEMAS.PetInfo) : null,
        showInfo: showF ? this._decodeSchemas(showF.value, TYPE_SCHEMAS.PlayerShowInfo) : null,
        errorCode: getInt(fields, 99, 0),
      };
    });
  }

  troopQueryEquip(params = {}) {
    const pid = BigInt(String(params.player_id || params.id || "").trim());
    return this._runSingle(params, async (sess) => {
      const r = await sess.request(OPCODES.TROOP_EQUIP_QUERY_REQUEST, encodeFieldVarint(1, pid));
      const fields = parseFields(r.body);
      const showF = getField(fields, 3);
      return {
        playerId: getInt(fields, 1),
        infos: getAllFields(fields, 2).map((e) => this._decodeSchemas(e.value, TYPE_SCHEMAS.TroopEquipInfo)),
        showInfo: showF ? this._decodeSchemas(showF.value, TYPE_SCHEMAS.PlayerShowInfo) : null,
        skins: getAllFields(fields, 4).map((e) => e.value.toString("hex")),
        errorCode: getInt(fields, 99, 0),
      };
    });
  }

  pompeiiPersonInfo(params = {}) {
    const pid = BigInt(String(params.player_id || params.id || "").trim());
    return this._runSingle(params, async (sess) => {
      const r = await sess.request(OPCODES.POMPEII_PERSON_INFO_REQUEST, encodeFieldVarint(1, pid));
      const fields = parseFields(r.body);
      const f = getField(fields, 1);
      return {
        info: f ? this._decodeSchemas(f.value, TYPE_SCHEMAS.PompeiiPersonInfoData) : null,
        errorCode: getInt(fields, 99, 0),
      };
    });
  }

  socialLikeInfo(params = {}) {
    const pid = BigInt(String(params.player_id || params.id || "").trim());
    const reqId = Number(params.request_id || 0);
    return this._runSingle(params, async (sess) => {
      const r = await sess.request(
        OPCODES.SOCIAL_LIKE_TARGET_INFO_REQUEST,
        Buffer.concat([encodeFieldVarint(1, reqId), encodeFieldVarint(2, pid)])
      );
      const fields = parseFields(r.body);
      return {
        errorCode: getInt(fields, 1, 0),
        requestId: getInt(fields, 2, 0),
        targetPlayerId: getInt(fields, 3),
        likeCount: getInt(fields, 100, 0),
        visitCount: getInt(fields, 101, 0),
        todayVisitCount: getInt(fields, 102, 0),
        recentVisitCount: getInt(fields, 103, 0),
        curPopularity: getInt(fields, 104, 0),
        isAnonymous: getBool(fields, 105),
        isDisableLike: getBool(fields, 106),
      };
    });
  }

  playerGrowthInfo(params = {}) {
    const pid = BigInt(String(params.player_id || params.id || "").trim());
    return this._runSingle(params, async (sess) => {
      const r = await sess.request(OPCODES.TEACHING_GROWTH_INFO_REQUEST, encodeFieldVarint(1, pid));
      const fields = parseFields(r.body);
      const f = getField(fields, 3);
      return {
        errorCode: getInt(fields, 1, 0),
        targetPlayerId: getInt(fields, 2),
        growthInfo: f ? this._decodeSchemas(f.value, TYPE_SCHEMAS.TeachingGrowthAdvisorPlayerGrowthInfo) : null,
      };
    });
  }

  freeArenaPlayerRank(params = {}) {
    const pid = BigInt(String(params.player_id || params.id || "").trim());
    return this._runSingle(params, async (sess) => {
      const r = await sess.request(OPCODES.FREE_ARENA_PLAYER_RANK_REQUEST, encodeFieldVarint(1, pid));
      const fields = parseFields(r.body);
      const f = getField(fields, 2);
      return {
        errorCode: getInt(fields, 1, 0),
        rank: f ? this._decodeSchemas(f.value, TYPE_SCHEMAS.FreeArenaRankInfo) : null,
      };
    });
  }

  crossArenaPlayerRank(params = {}) {
    const pid = BigInt(String(params.player_id || params.id || "").trim());
    return this._runSingle(params, async (sess) => {
      const r = await sess.request(OPCODES.CROSS_ARENA_PLAYER_RANK_REQUEST, encodeFieldVarint(1, pid));
      const fields = parseFields(r.body);
      const f = getField(fields, 2);
      return { errorCode: getInt(fields, 1, 0), playerRankHex: f ? f.value.toString("hex") : null };
    });
  }

  troopEquipFarmQuery(params = {}) {
    const pid = BigInt(String(params.player_id || params.id || "").trim());
    return this._runSingle(params, async (sess) => {
      const kid = Number(params.kingdom_id || sess.sessionInfo.kingdomId);
      const r = await sess.request(
        OPCODES.TROOP_EQUIP_FARM_QUERY_REQUEST,
        Buffer.concat([encodeFieldVarint(1, pid), encodeFieldVarint(2, kid)])
      );
      const fields = parseFields(r.body);
      return {
        onlineInfoHex: getField(fields, 1)?.value.toString("hex") ?? null,
        targetPlayerId: getInt(fields, 2),
        targetKingdomId: getInt(fields, 3, 0),
        errorCode: getInt(fields, 99, 0),
      };
    });
  }

  troopEquipFarmGetPlayerSide(params = {}) {
    const pid = BigInt(String(params.player_id || params.id || "").trim());
    return this._runSingle(params, async (sess) => {
      const kid = Number(params.kingdom_id || sess.sessionInfo.kingdomId);
      const r = await sess.request(
        OPCODES.TROOP_EQUIP_FARM_GET_PLAYER_SIDE_REQUEST,
        Buffer.concat([encodeFieldVarint(1, kid), encodeFieldVarint(2, pid)])
      );
      const fields = parseFields(r.body);
      const sideF = getField(fields, 4);
      return {
        errorCode: getInt(fields, 1, 0),
        targetKingdomId: getInt(fields, 2, 0),
        targetPlayerId: getInt(fields, 3),
        targetSide: sideF ? this._decodeSchemas(sideF.value, TYPE_SCHEMAS.TroopEquipFarmSideInfo) : null,
      };
    });
  }

  lookupPlayer(params = {}) {
    const rawPid = String(params.player_id || params.id || "").trim();
    if (!rawPid) return { status: false, result: "Parameter 'player_id' (atau 'id') wajib diisi." };
    const pid = BigInt(rawPid);
    const reqId = Number(params.request_id) || 0;
    const typeIds = params.types ? this._parseIds(params.types).map(Number) : ALL_PLAYER_INFO_TYPE_IDS;

    return this._runSingle(params, async (sess) => {
      const result = { playerId: rawPid };
      const rShow = await sess.request(OPCODES.PLAYER_SHOW_INFO_REQUEST, encodeFieldVarint(1, pid));
      result.showInfo = this._decodeShowInfoReply(rShow.body);

      const rExt = await sess.request(
        OPCODES.PLAYER_SHOW_INFO_EXTEND_REQUEST,
        Buffer.concat([encodePackedVarints(1, [pid]), encodePackedVarints(2, typeIds), encodeFieldVarint(3, reqId)])
      );
      result.showInfoExtend = this._decodeShowInfoExtendReply(rExt.body);

      const rLord = await sess.request(OPCODES.PLAYER_LORD_INFO_REQUEST, encodeFieldVarint(1, pid));
      const lordFields = parseFields(rLord.body);
      result.lordInfo = {
        info: getField(lordFields, 1) ? this._decodeSchemas(getField(lordFields, 1).value, TYPE_SCHEMAS.PlayerLordInfo) : null,
        errorCode: getInt(lordFields, 99, 0),
      };

      const rKill = await sess.request(OPCODES.KILL_REQUEST, encodeFieldVarint(1, pid));
      const killFields = parseFields(rKill.body);
      const kArmy = getField(killFields, 1)
        ? this._decodeSchemas(getField(killFields, 1).value, TYPE_SCHEMAS.KillArmyCountInfo)
        : { killCounts: [] };
      result.kill = { killArmyCounts: kArmy.killCounts, playerId: getInt(killFields, 2), errorCode: getInt(killFields, 99, 0) };

      const rStat = await sess.request(OPCODES.BATTLE_STATISTICS_REQUEST, encodeFieldVarint(1, pid));
      const statFields = parseFields(rStat.body);
      result.battleStatistics = {
        statistics: getField(statFields, 1) ? this._decodeSchemas(getField(statFields, 1).value, TYPE_SCHEMAS.BattleStatistics) : null,
        playerId: getInt(statFields, 2),
        errorCode: getInt(statFields, 99, 0),
      };

      const kid = Number(params.kingdom_id || result.showInfo.info?.kingdomId || sess.sessionInfo.kingdomId);
      const rWorld = await sess.request(
        OPCODES.WORLD_PLAYER_CITY_INFO_REQUEST,
        Buffer.concat([encodeFieldVarint(1, pid), encodeFieldVarint(3, kid)])
      );
      const worldFields = parseFields(rWorld.body);
      result.worldPlayerCityInfo = {
        playerId: getInt(worldFields, 1),
        city: getField(worldFields, 2) ? this._decodeSchemas(getField(worldFields, 2).value, TYPE_SCHEMAS.CityInfo) : null,
        errorCode: getInt(worldFields, 99, 0),
      };

      const rKCity = await sess.request(OPCODES.KINGDOM_PLAYER_CITY_INFO_REQUEST, encodeFieldVarint(1, pid));
      const kcFields = parseFields(rKCity.body);
      result.kingdomPlayerCityInfo = {
        playerId: getInt(kcFields, 1),
        city: getField(kcFields, 2) ? this._decodeSchemas(getField(kcFields, 2).value, TYPE_SCHEMAS.CityInfo) : null,
        errorCode: getInt(kcFields, 99, 0),
      };

      const rPomp = await sess.request(OPCODES.POMPEII_PERSON_INFO_REQUEST, encodeFieldVarint(1, pid));
      const pompFields = parseFields(rPomp.body);
      result.pompeiiPersonInfo = {
        info: getField(pompFields, 1) ? this._decodeSchemas(getField(pompFields, 1).value, TYPE_SCHEMAS.PompeiiPersonInfoData) : null,
        errorCode: getInt(pompFields, 99, 0),
      };

      const rLike = await sess.request(
        OPCODES.SOCIAL_LIKE_TARGET_INFO_REQUEST,
        Buffer.concat([encodeFieldVarint(1, reqId), encodeFieldVarint(2, pid)])
      );
      const likeFields = parseFields(rLike.body);
      result.socialLikeInfo = {
        errorCode: getInt(likeFields, 1, 0),
        requestId: getInt(likeFields, 2, 0),
        targetPlayerId: getInt(likeFields, 3),
        likeCount: getInt(likeFields, 100, 0),
        visitCount: getInt(likeFields, 101, 0),
        todayVisitCount: getInt(likeFields, 102, 0),
        recentVisitCount: getInt(likeFields, 103, 0),
        curPopularity: getInt(likeFields, 104, 0),
        isAnonymous: getBool(likeFields, 105),
        isDisableLike: getBool(likeFields, 106),
      };

      const rGrowth = await sess.request(OPCODES.TEACHING_GROWTH_INFO_REQUEST, encodeFieldVarint(1, pid));
      const gFields = parseFields(rGrowth.body);
      result.playerGrowthInfo = {
        errorCode: getInt(gFields, 1, 0),
        targetPlayerId: getInt(gFields, 2),
        growthInfo: getField(gFields, 3)
          ? this._decodeSchemas(getField(gFields, 3).value, TYPE_SCHEMAS.TeachingGrowthAdvisorPlayerGrowthInfo)
          : null,
      };

      const rArena = await sess.request(OPCODES.FREE_ARENA_PLAYER_RANK_REQUEST, encodeFieldVarint(1, pid));
      const aFields = parseFields(rArena.body);
      result.freeArenaPlayerRank = {
        errorCode: getInt(aFields, 1, 0),
        rank: getField(aFields, 2) ? this._decodeSchemas(getField(aFields, 2).value, TYPE_SCHEMAS.FreeArenaRankInfo) : null,
      };

      const rSide = await sess.request(
        OPCODES.TROOP_EQUIP_FARM_GET_PLAYER_SIDE_REQUEST,
        Buffer.concat([encodeFieldVarint(1, kid), encodeFieldVarint(2, pid)])
      );
      const sideFields = parseFields(rSide.body);
      result.troopEquipFarmGetPlayerSide = {
        errorCode: getInt(sideFields, 1, 0),
        targetKingdomId: getInt(sideFields, 2, 0),
        targetPlayerId: getInt(sideFields, 3),
        targetSide: getField(sideFields, 4)
          ? this._decodeSchemas(getField(sideFields, 4).value, TYPE_SCHEMAS.TroopEquipFarmSideInfo)
          : null,
      };

      const rGuild = await sess.request(OPCODES.GUILD_SEARCH_PLAYER_REQUEST, encodeFieldVarint(1, pid));
      result.guildSearchById = this._decodeSearchPlayerReply(rGuild.body);

      const heroId = result.showInfo.info?.heroId || result.showInfoExtend.players?.[0]?.values?.HeroId || 0;
      if (heroId) {
        const rHero = await sess.request(
          OPCODES.HERO_QUERY_REQUEST,
          Buffer.concat([encodeFieldVarint(1, pid), encodeFieldVarint(2, heroId)])
        );
        const hFields = parseFields(rHero.body);
        result.heroInfo = {
          playerId: getInt(hFields, 1),
          heroId: getInt(hFields, 2, 0),
          playerName: getString(hFields, 5),
          info: getField(hFields, 3) ? this._decodeSchemas(getField(hFields, 3).value, TYPE_SCHEMAS.HeroInfo) : null,
          talent: getField(hFields, 4) ? this._decodeSchemas(getField(hFields, 4).value, TYPE_SCHEMAS.HeroTalentInfo) : null,
          errorCode: getInt(hFields, 99, 0),
        };
      }

      const name = result.showInfo.info?.playerName;
      if (name) {
        const rName = await sess.request(OPCODES.GUILD_SEARCH_PLAYER_REQUEST, encodeFieldBytes(2, name));
        result.searchByName = this._decodeSearchPlayerReply(rName.body);
      }

      return result;
    });
  }
}

export default {
  name: "doomsday",
  aliases: ["dls", "lastsurvivors"],
  description: "Doomsday: Last Survivors Account & Rank Stalker API (protobuf TCP + GPC HMAC)",
  example: "?action=rank&type=17&board_id=2&count=10",
  required: ["action"],
  options: {
    action: [
      "lookup",
      "show_info",
      "show_info_extend",
      "search_id",
      "search_name",
      "search_invitee",
      "lord_info",
      "kill",
      "battle_stats",
      "world_city",
      "kingdom_city",
      "rank",
      "self_rank",
      "hero",
      "pet",
      "troop_equip",
      "pompeii",
      "social_like",
      "growth",
      "free_arena",
      "cross_arena",
      "troop_farm",
      "troop_farm_side",
      "create_guest",
      "constants",
    ],
  },
  methods: ["GET", "POST"],
  async execute({ action, req, res, ...params }) {
    const valid = [
      "lookup",
      "show_info",
      "show_info_extend",
      "search_id",
      "search_name",
      "search_invitee",
      "lord_info",
      "kill",
      "battle_stats",
      "world_city",
      "kingdom_city",
      "rank",
      "self_rank",
      "hero",
      "pet",
      "troop_equip",
      "pompeii",
      "social_like",
      "growth",
      "free_arena",
      "cross_arena",
      "troop_farm",
      "troop_farm_side",
      "create_guest",
      "constants",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new Doomsday();
    try {
      let response;
      switch (action) {
        case "lookup":
        case "stalk":
          response = await api.lookupPlayer(params);
          break;
        case "show_info":
          response = await api.showInfo(params);
          break;
        case "show_info_extend":
          response = await api.showInfoExtend(params);
          break;
        case "search_id":
          response = await api.searchPlayerById(params);
          break;
        case "search_name":
        case "search":
          response = await api.searchPlayerByName(params);
          break;
        case "search_invitee":
          response = await api.guildSearchInvitee(params);
          break;
        case "lord_info":
          response = await api.lordInfo(params);
          break;
        case "kill":
          response = await api.kill(params);
          break;
        case "battle_stats":
          response = await api.battleStatistics(params);
          break;
        case "world_city":
          response = await api.worldPlayerCityInfo(params);
          break;
        case "kingdom_city":
          response = await api.kingdomPlayerCityInfo(params);
          break;
        case "rank":
          response = await api.rankBoard(params);
          break;
        case "self_rank":
          response = await api.selfRankBoard(params);
          break;
        case "hero":
          response = await api.heroQueryHero(params);
          break;
        case "pet":
          response = await api.petQueryPet(params);
          break;
        case "troop_equip":
          response = await api.troopQueryEquip(params);
          break;
        case "pompeii":
          response = await api.pompeiiPersonInfo(params);
          break;
        case "social_like":
          response = await api.socialLikeInfo(params);
          break;
        case "growth":
          response = await api.playerGrowthInfo(params);
          break;
        case "free_arena":
          response = await api.freeArenaPlayerRank(params);
          break;
        case "cross_arena":
          response = await api.crossArenaPlayerRank(params);
          break;
        case "troop_farm":
          response = await api.troopEquipFarmQuery(params);
          break;
        case "troop_farm_side":
          response = await api.troopEquipFarmGetPlayerSide(params);
          break;
        case "create_guest":
          response = await api.createGuest();
          break;
        case "constants":
          response = api.constants();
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