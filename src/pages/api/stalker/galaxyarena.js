import axios from "axios";
import crypto from "node:crypto";

const TITLE_ID = "F69AF";
const BASE = `https://${TITLE_ID}.playfabapi.com`;
const STATISTICS = ["ArenaScore", "Level", "Victories"];
const UA = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";
const DEFAULT_DEVICE_ID =
  process.env.GALAXY_ARENA_DEVICE_ID ||
  crypto.createHash("md5").update("galaxy-arena-guest-default-01").digest("hex");

const sessionCache = new Map();

class GalaxyArena {
  constructor({ deviceId = DEFAULT_DEVICE_ID } = {}) {
    this.base = BASE;
    this.titleId = TITLE_ID;
    this.ua = UA;
    this.deviceId = String(deviceId || DEFAULT_DEVICE_ID).trim();
    this.client = axios.create({
      baseURL: this.base,
      timeout: 30_000,
      headers: {
        "content-type": "application/json",
        "user-agent": this.ua,
      },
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
    return s === "true" || s === "1" || s === "yes";
  }

  async _call(path, body, ticket = null) {
    const res = await this.client.post(path, body, {
      headers: ticket ? { "x-authorization": ticket } : {},
    });
    const data = res.data && typeof res.data === "object" ? res.data : {};
    if (res.status < 200 || res.status >= 300 || data.code !== 200) {
      const err = new Error(
        `${path} ${res.status} ${data.error || ""} ${data.errorMessage || ""}`.trim()
      );
      err.code = data.error || "PLAYFAB_ERROR";
      throw err;
    }
    return data.data || {};
  }

  async _login(deviceId = this.deviceId, force = false) {
    const did = String(deviceId || this.deviceId).trim();
    if (!force && sessionCache.has(did)) {
      return sessionCache.get(did);
    }

    console.log("[GalaxyArena] Login guest PlayFab (AndroidDeviceID)...");
    const data = await this._call("/Client/LoginWithAndroidDeviceID", {
      TitleId: this.titleId,
      AndroidDeviceId: did,
      CreateAccount: true,
    });
    const session = {
      deviceId: did,
      ticket: data.SessionTicket,
      playFabId: data.PlayFabId,
      newlyCreated: Boolean(data.NewlyCreated),
    };
    sessionCache.set(did, session);
    return session;
  }

  async _authed(path, body, deviceId = this.deviceId) {
    const current = await this._login(deviceId, false);
    return this._call(path, body, current.ticket);
  }

  _entry(row) {
    return {
      position: row.Position,
      playFabId: row.PlayFabId,
      displayName: row.DisplayName || null,
      value: row.StatValue,
    };
  }

  async guest({ device_id = "", deviceId = "", force = false } = {}) {
    console.log("[GalaxyArena] Menjalankan 'guest'...");
    try {
      const current = await this._login(device_id || deviceId || this.deviceId, this._parseBool(force, false));
      return {
        status: true,
        result: this._snake({
          playFabId: current.playFabId,
          newlyCreated: current.newlyCreated,
        }),
      };
    } catch (e) {
      console.error("[GalaxyArena][ERR] guest:", e.message);
      return { status: false, result: e.message };
    }
  }

  async searchPlayer({ display_name = "", displayName = "", name = "", q = "", device_id = "" } = {}) {
    console.log("[GalaxyArena] Menjalankan 'search_player'...");
    try {
      const target = String(display_name || displayName || name || q || "").trim();
      if (!target) throw new Error("Parameter 'display_name' (atau 'name'/'q') wajib diisi.");

      try {
        const data = await this._authed(
          "/Client/GetAccountInfo",
          { TitleDisplayName: target },
          device_id || this.deviceId
        );
        const info = data.AccountInfo || {};
        return {
          status: true,
          result: this._snake({
            found: true,
            playFabId: info.PlayFabId,
            displayName: info.TitleInfo?.DisplayName || target,
            created: info.Created || null,
          }),
        };
      } catch (err) {
        if (err.code === "AccountNotFound") {
          return {
            status: true,
            result: this._snake({ found: false, displayName: target }),
          };
        }
        throw err;
      }
    } catch (e) {
      console.error("[GalaxyArena][ERR] search_player:", e.message);
      return { status: false, result: e.message };
    }
  }

  async stalk({ playfab_id = "", playFabId = "", id = "", device_id = "" } = {}) {
    console.log("[GalaxyArena] Menjalankan 'stalk'...");
    try {
      const pid = String(playfab_id || playFabId || id || "").trim();
      if (!pid) throw new Error("Parameter 'playfab_id' (atau 'id') wajib diisi.");
      const did = device_id || this.deviceId;

      const [account, profile, ...boards] = await Promise.all([
        this._authed("/Client/GetAccountInfo", { PlayFabId: pid }, did),
        this._authed(
          "/Client/GetPlayerProfile",
          { PlayFabId: pid, ProfileConstraints: { ShowDisplayName: true } },
          did
        ),
        ...STATISTICS.map((statistic) =>
          this._authed(
            "/Client/GetLeaderboardAroundPlayer",
            {
              StatisticName: statistic,
              PlayFabId: pid,
              MaxResultsCount: 1,
              ProfileConstraints: { ShowDisplayName: true },
            },
            did
          ).catch(() => ({ Leaderboard: [] }))
        ),
      ]);

      const info = account.AccountInfo || {};
      const statistics = {};
      STATISTICS.forEach((statistic, index) => {
        const row = (boards[index].Leaderboard || []).find((item) => item.PlayFabId === pid);
        statistics[statistic] = row ? { position: row.Position, value: row.StatValue } : null;
      });

      return {
        status: true,
        result: this._snake({
          playFabId: pid,
          displayName: profile.PlayerProfile?.DisplayName || info.TitleInfo?.DisplayName || null,
          created: info.Created || null,
          statistics,
        }),
      };
    } catch (e) {
      console.error("[GalaxyArena][ERR] stalk:", e.message);
      return { status: false, result: e.message };
    }
  }

  async leaderboard({ statistic = "ArenaScore", start_position = 0, start = 0, limit = 20, device_id = "" } = {}) {
    console.log("[GalaxyArena] Menjalankan 'leaderboard'...");
    try {
      const stat = String(statistic || "ArenaScore").trim();
      if (!STATISTICS.includes(stat)) {
        throw new Error(`Statistik tidak dikenal '${stat}'. Pilihan: ${STATISTICS.join(", ")}`);
      }

      const data = await this._authed(
        "/Client/GetLeaderboard",
        {
          StatisticName: stat,
          StartPosition: Number(start_position || start) || 0,
          MaxResultsCount: Math.min(Number(limit) || 20, 100),
          ProfileConstraints: { ShowDisplayName: true },
        },
        device_id || this.deviceId
      );

      return {
        status: true,
        result: this._snake({
          statistic: stat,
          entries: (data.Leaderboard || []).map((r) => this._entry(r)),
        }),
      };
    } catch (e) {
      console.error("[GalaxyArena][ERR] leaderboard:", e.message);
      return { status: false, result: e.message };
    }
  }

  async aroundPlayer({ playfab_id = "", playFabId = "", id = "", statistic = "Level", limit = 10, device_id = "" } = {}) {
    console.log("[GalaxyArena] Menjalankan 'around_player'...");
    try {
      const pid = String(playfab_id || playFabId || id || "").trim();
      if (!pid) throw new Error("Parameter 'playfab_id' (atau 'id') wajib diisi.");

      const stat = String(statistic || "Level").trim();
      if (!STATISTICS.includes(stat)) {
        throw new Error(`Statistik tidak dikenal '${stat}'. Pilihan: ${STATISTICS.join(", ")}`);
      }

      const data = await this._authed(
        "/Client/GetLeaderboardAroundPlayer",
        {
          StatisticName: stat,
          PlayFabId: pid,
          MaxResultsCount: Math.min(Number(limit) || 10, 100),
          ProfileConstraints: { ShowDisplayName: true },
        },
        device_id || this.deviceId
      );

      return {
        status: true,
        result: this._snake({
          statistic: stat,
          entries: (data.Leaderboard || []).map((r) => this._entry(r)),
        }),
      };
    } catch (e) {
      console.error("[GalaxyArena][ERR] around_player:", e.message);
      return { status: false, result: e.message };
    }
  }

  async titleData({ include_values = false, device_id = "" } = {}) {
    console.log("[GalaxyArena] Menjalankan 'title_data'...");
    try {
      const data = await this._authed("/Client/GetTitleData", {}, device_id || this.deviceId);
      const raw = data.Data || {};
      const payload = { keys: Object.keys(raw) };
      if (this._parseBool(include_values, false)) payload.data = raw;
      return { status: true, result: this._snake(payload) };
    } catch (e) {
      console.error("[GalaxyArena][ERR] title_data:", e.message);
      return { status: false, result: e.message };
    }
  }

  async catalog({ catalog_version = "1", device_id = "" } = {}) {
    console.log("[GalaxyArena] Menjalankan 'catalog'...");
    try {
      const data = await this._authed(
        "/Client/GetCatalogItems",
        { CatalogVersion: String(catalog_version || "1") },
        device_id || this.deviceId
      );
      return {
        status: true,
        result: this._snake({
          items: (data.Catalog || []).map((item) => ({
            itemId: item.ItemId,
            displayName: item.DisplayName || null,
            itemClass: item.ItemClass || null,
          })),
        }),
      };
    } catch (e) {
      console.error("[GalaxyArena][ERR] catalog:", e.message);
      return { status: false, result: e.message };
    }
  }

  async serverTime({ device_id = "" } = {}) {
    console.log("[GalaxyArena] Menjalankan 'server_time'...");
    try {
      const data = await this._authed("/Client/GetTime", {}, device_id || this.deviceId);
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[GalaxyArena][ERR] server_time:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "galaxyarena",
  aliases: ["galaxy_arena", "space_battles"],
  description: "Galaxy Arena Space Battles Account & Leaderboard Stalker API (F69AF.playfabapi.com)",
  example: "?action=leaderboard&statistic=ArenaScore&limit=20",
  required: ["action"],
  options: {
    action: [
      "stalk",
      "search_player",
      "leaderboard",
      "around_player",
      "title_data",
      "catalog",
      "server_time",
      "guest",
    ],
    statistic: STATISTICS,
  },
  methods: ["GET", "POST"],
  async execute({ action, req, res, ...params }) {
    const valid = [
      "stalk",
      "search_player",
      "leaderboard",
      "around_player",
      "title_data",
      "catalog",
      "server_time",
      "guest",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new GalaxyArena({
      deviceId: params.device_id || params.deviceId || DEFAULT_DEVICE_ID,
    });

    try {
      let response;
      switch (action) {
        case "stalk":
          response = await api.stalk(params);
          break;
        case "search_player":
        case "search":
          response = await api.searchPlayer(params);
          break;
        case "leaderboard":
        case "rank":
          response = await api.leaderboard(params);
          break;
        case "around_player":
        case "player_rank":
          response = await api.aroundPlayer(params);
          break;
        case "title_data":
          response = await api.titleData(params);
          break;
        case "catalog":
          response = await api.catalog(params);
          break;
        case "server_time":
          response = await api.serverTime(params);
          break;
        case "guest":
        case "login":
          response = await api.guest(params);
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