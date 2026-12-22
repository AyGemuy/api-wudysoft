import axios from "axios";
import * as cheerio from "cheerio";

const API = "https://feed-api.capcutapi.com";
const UA =
  "com.lemon.lvoverseas/19900200 (Linux; U; Android 13; en_US; Pixel 7; Build/TQ3A.230901.001; Cronet/TTNetVersion:1e8e2b6a 2024-01-01 QuicVersion:1e8e2b6a 2024-01-01)";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class CapCut {
  constructor() {
    this.base = API;
    this.ua = UA;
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

  async _api(pathName, body) {
    let lastError = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const res = await this.client.post(`/${pathName}`, body, {
        headers: { "User-Agent": this.ua, "Content-Type": "application/json" },
      });
      const text = String(res.data || "");
      const safe = text.replace(/"(web_id|web_uid|uid|id)":(\d{16,})/g, '"$1":"$2"');
      let data;
      try {
        data = JSON.parse(safe);
      } catch {
        throw new Error(`HTTP ${res.status} respon bukan JSON`);
      }
      if (!data.errmsg || data.errmsg === "success") return data.data || {};
      lastError = new Error(data.errmsg);
      await sleep(1200);
    }
    throw lastError;
  }

  async _searchTemplates(keyword, cursor = 0) {
    const data = await this._api("lv/v1/search/templates", { keyword, count: 20, cursor });
    return {
      list: data.template_list || [],
      nextCursor: data.next_cursor || null,
      hasMore: Boolean(data.has_more),
    };
  }

  _formatTemplate(t) {
    const a = t.author || {};
    const music = (t.element_all || t.elements || []).find((e) => e.type === "music");
    return {
      id: t.web_id || String(t.id || ""),
      title: t.short_title || t.title || null,
      fullTitle: t.title || null,
      author: a.unique_id || null,
      authorName: a.name || null,
      profileUrl: a.avatar_urls?.avatar_url_large || a.avatar_url || null,
      usage: t.usage_amount ?? null,
      likes: t.like_count ?? null,
      plays: t.play_amount ?? null,
      favorites: t.favorite_count ?? null,
      shares: t.share_count ?? null,
      comments: t.interaction?.comment_count ?? null,
      duration: t.duration ? Math.round(t.duration / 100) / 10 : null,
      cover: t.optimized_cover_url?.cover_url_large || t.cover_url || null,
      videoUrl: t.video_url || t.origin_video_info?.video_url || null,
      music: music?.text || null,
      templateUrl: t.web_id ? `https://www.capcut.com/template-detail/${t.web_id}` : null,
      created: t.create_time ? new Date(t.create_time * 1000).toISOString() : null,
    };
  }

  _cleanUsername(input) {
    const s = String(input || "").trim();
    const m = s.match(/@([A-Za-z0-9_.]+)/);
    return (m ? m[1] : s.replace(/^@/, "")).trim();
  }

  _extractTemplateId(input) {
    const s = String(input || "").trim();
    const m = s.match(/template-detail\/(\d+)/) || s.match(/^(\d{10,})$/);
    return m ? m[1] : null;
  }

  async _stalkTracker(username) {
    try {
      const res = await axios.get(`https://cptboost.com/@${encodeURIComponent(username)}`, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36",
        },
        responseType: "text",
        transformResponse: [(d) => d],
        timeout: 30_000,
        validateStatus: () => true,
      });
      if (res.status >= 400) return null;

      const $ = cheerio.load(String(res.data || ""));
      const ogUrl = $('meta[property="og:url"]').attr("content") || "";
      const uidMatch = ogUrl.match(/https:\/\/cptboost\.com\/@[^/"]+\/(\d+)/);
      if (!uidMatch) return null;

      let person = null;
      $('script[type="application/ld+json"]').each((_, el) => {
        try {
          const graph = JSON.parse($(el).html() || "{}")["@graph"] || [];
          person = graph.find((x) => x["@type"] === "Person") || person;
        } catch {}
      });

      const desc = $('meta[property="og:description"]').attr("content") || "";
      const stats = desc.match(/([\d.,]+[KM]?)\s+Followers\s*·\s*([\d.,]+[KM]?)\s+Templates/);
      return {
        uid: uidMatch[1],
        name: person?.name || null,
        bio: person?.description || null,
        profileUrl: person?.image?.url || null,
        followersText: stats?.[1] || null,
        templatesText: stats?.[2] || null,
      };
    } catch {
      return null;
    }
  }

  async _findTemplate(input) {
    const id = this._extractTemplateId(input);
    if (!id) {
      const { list } = await this._searchTemplates(String(input));
      return list[0] || null;
    }
    let cursor = 0;
    for (let page = 0; page < 3; page++) {
      const { list, nextCursor } = await this._searchTemplates(id, cursor);
      const hit = list.find((t) => String(t.web_id) === id);
      if (hit) return hit;
      if (!nextCursor || !list.length) break;
      cursor = Number(nextCursor) || 0;
    }
    return null;
  }

  async search({ q = "", query = "", keyword = "", count = 10 } = {}) {
    console.log("[CapCut] Menjalankan 'search'...");
    try {
      const kw = String(keyword || q || query || "").trim();
      if (!kw) throw new Error("Parameter 'q' (atau 'keyword') wajib diisi.");
      const cnt = Math.max(1, Math.min(50, Number(count) || 10));
      const { list } = await this._searchTemplates(kw);
      const items = list.slice(0, cnt).map((t) => this._formatTemplate(t));
      return { status: true, result: this._snake({ keyword: kw, total: items.length, items }) };
    } catch (e) {
      console.error("[CapCut][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async suggest({ q = "", query = "", keyword = "" } = {}) {
    console.log("[CapCut] Menjalankan 'suggest'...");
    try {
      const kw = String(keyword || q || query || "").trim();
      if (!kw) throw new Error("Parameter 'q' (atau 'keyword') wajib diisi.");
      const data = await this._api("lv/v1/search/sug", { keyword: kw });
      const items = (data.suggest_list || []).map((s) => s.word).filter(Boolean);
      return { status: true, result: this._snake({ keyword: kw, total: items.length, items }) };
    } catch (e) {
      console.error("[CapCut][ERR] suggest:", e.message);
      return { status: false, result: e.message };
    }
  }

  async trending({ count = 10 } = {}) {
    console.log("[CapCut] Menjalankan 'trending'...");
    try {
      const cnt = Math.max(1, Math.min(50, Number(count) || 10));
      const { list } = await this._searchTemplates("");
      const items = list.slice(0, cnt).map((t) => this._formatTemplate(t));
      return { status: true, result: this._snake({ total: items.length, items }) };
    } catch (e) {
      console.error("[CapCut][ERR] trending:", e.message);
      return { status: false, result: e.message };
    }
  }

  async stalk({ username = "", user = "", q = "" } = {}) {
    console.log("[CapCut] Menjalankan 'stalk'...");
    try {
      const uname = this._cleanUsername(username || user || q);
      if (!uname) throw new Error("Parameter 'username' (atau 'q') wajib diisi.");

      const found = [];
      const seen = new Set();
      for (const kw of [uname, `${uname} template`, `template ${uname}`]) {
        try {
          const { list } = await this._searchTemplates(kw, 0);
          for (const t of list) {
            if ((t.author?.unique_id || "").toLowerCase() === uname.toLowerCase() && !seen.has(String(t.web_id))) {
              seen.add(String(t.web_id));
              found.push(t);
            }
          }
        } catch {}
        if (found.length >= 10) break;
      }

      const tracker = await this._stalkTracker(uname);
      if (!found.length && !tracker) throw new Error("Akun tidak ditemukan dari search template publik.");

      const a = found[0]?.author || {};
      const sum = (key) => found.reduce((n, t) => n + (Number(t[key]) || 0), 0);

      return {
        status: true,
        result: this._snake({
          username: a.unique_id || uname,
          name: a.name || tracker?.name || null,
          uid: a.web_uid || tracker?.uid || null,
          profileUrl: a.avatar_urls?.avatar_url_large || a.avatar_url || tracker?.profileUrl || null,
          bio: a.description || tracker?.bio || null,
          followersText: tracker?.followersText || null,
          level: a.creator_info?.level_v2 ?? null,
          score: a.creator_info?.score_v2 ?? null,
          templatesText: tracker?.templatesText || null,
          templatesFound: found.length,
          usageFromTemplatesFound: sum("usage_amount"),
          likesFromTemplatesFound: sum("like_count"),
          playsFromTemplatesFound: sum("play_amount"),
          templates: found.slice(0, 10).map((t) => this._formatTemplate(t)),
        }),
      };
    } catch (e) {
      console.error("[CapCut][ERR] stalk:", e.message);
      return { status: false, result: e.message };
    }
  }

  async template({ id = "", url = "", q = "" } = {}) {
    console.log("[CapCut] Menjalankan 'template'...");
    try {
      const input = String(url || id || q || "").trim();
      if (!input) throw new Error("Parameter 'id' atau 'url' template wajib diisi.");
      const t = await this._findTemplate(input);
      if (!t) throw new Error("Template tidak ditemukan dari search publik.");
      return { status: true, result: this._snake(this._formatTemplate(t)) };
    } catch (e) {
      console.error("[CapCut][ERR] template:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "capcut",
  aliases: ["capcut_template", "cc_dl"],
  description: "CapCut Template Search, Stalk & Downloader API (sumber: feed-api.capcutapi.com)",
  category: "download",
  example: "/api/download/capcut/v8?action=search&q=jedag+jedug&count=10",
  required: ["action"],
  options: {
    action: ["search", "suggest", "trending", "stalk", "template", "download"],
  },
  methods: ["GET", "POST"],
  path: "/api/download/capcut/v8",
  async execute({ action, req, res, ...params }) {
    const valid = ["search", "suggest", "trending", "stalk", "template", "download"];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new CapCut();
    try {
      let response;
      switch (action) {
        case "search":
          response = await api.search(params);
          break;
        case "suggest":
          response = await api.suggest(params);
          break;
        case "trending":
        case "home":
          response = await api.trending(params);
          break;
        case "stalk":
          response = await api.stalk(params);
          break;
        case "template":
        case "detail":
        case "download":
          response = await api.template(params);
          break;
        default:
          return res.status(400).json({
            status: false,
            error: `Action tidak valid: ${action}`,
            valid_actions: valid,
          });
      }

      if (response.status && (params.raw === true || params.raw === "true") && response.result?.video_url) {
        const vidRes = await axios.get(response.result.video_url, {
          headers: { "User-Agent": api.ua },
          responseType: "stream",
          timeout: 120_000,
        });
        res.setHeader("Content-Type", vidRes.headers["content-type"] || "video/mp4");
        return vidRes.data.pipe(res);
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