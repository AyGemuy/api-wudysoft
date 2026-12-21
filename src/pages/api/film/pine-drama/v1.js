import axios from "axios";

const BASE_URL = "https://api.tiktokv.com";
const USER_AGENT =
  "com.ss.android.ttmd.video/48.1.5 (Linux; U; Android 14; en_US; Pixel 8; Build/AP2A; Cronet/119.0.6045.193)";

const COMMON_PARAMS = {
  aid: "845221",
  app_name: "tiktok_drama",
  version_code: "2024801050",
  version_name: "48.1.5",
  manifest_version_code: "2024801050",
  update_version_code: "2024801050",
  os: "android",
  os_version: "14",
  device_type: "Pixel 8",
  device_brand: "Google",
  channel: "googleplay",
  language: "en",
  region: "US",
  device_id: "7000000000000000000",
  iid: "7000000000000000001",
  openudid: "0123456789abcdef",
  resolution: "1080*2400",
  dpi: "420",
};

const collectionCache = new Map();
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class PineDrama {
  constructor({ language = "en", region = "US", appLanguage = "" } = {}) {
    this.base = BASE_URL;
    this.ua = USER_AGENT;
    this.commonParams = {
      ...COMMON_PARAMS,
      language: language || "en",
      region: region || "US",
      ...(appLanguage ? { app_language: appLanguage } : {}),
    };
    this.client = axios.create({
      baseURL: this.base,
      responseType: "text",
      transformResponse: [(data) => data],
      timeout: 20_000,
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

  _parseBool(val, def = true) {
    if (val === undefined || val === null || val === "") return def;
    if (typeof val === "boolean") return val;
    const s = String(val).trim().toLowerCase();
    return s !== "false" && s !== "0" && s !== "no";
  }

  _preserveIds(text) {
    let out = "";
    let inString = false;
    let escaped = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inString) {
        out += ch;
        if (escaped) escaped = false;
        else if (ch === "\\") escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') {
        inString = true;
        out += ch;
        continue;
      }
      if (ch >= "0" && ch <= "9") {
        let j = i;
        while (j < text.length && text[j] >= "0" && text[j] <= "9") j++;
        const token = text.slice(i, j);
        const prev = text[i - 1];
        const next = text[j];
        const decimalNeighbor =
          next === "." || next === "e" || next === "E" || prev === "." || prev === "e" || prev === "E";
        if (token.length >= 16 && prev !== "-" && !decimalNeighbor) out += `"${token}"`;
        else out += token;
        i = j - 1;
        continue;
      }
      out += ch;
    }
    return JSON.parse(out);
  }

  _toIdString(value) {
    if (typeof value === "number" && !Number.isSafeInteger(value)) {
      throw new Error("Kirim ID 64-bit sebagai string.");
    }
    const id = String(value ?? "").trim();
    if (!/^\d{1,19}$/.test(id)) {
      throw new Error(`ID tidak valid: ${value}`);
    }
    return id;
  }

  _parseIds(input) {
    if (Array.isArray(input)) return input.map((v) => this._toIdString(v));
    return String(input || "")
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean)
      .map((v) => this._toIdString(v));
  }

  async _api(path, { method = "GET", body, query = {}, retries = 4 } = {}) {
    const url = new URL(path, this.base);
    for (const [key, value] of Object.entries({ ...this.commonParams, ...query })) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }

    let lastError;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const res = await this.client({
          method,
          url: url.href,
          headers: {
            Accept: "application/json",
            "User-Agent": this.ua,
            ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
          },
          ...(body !== undefined ? { data: body } : {}),
          validateStatus: () => true,
        });

        const text = typeof res.data === "string" ? res.data : String(res.data ?? "");
        if (res.status < 200 || res.status >= 300) {
          const err = new Error(`HTTP ${res.status}: ${text.slice(0, 200)}`);
          if (![429, 500, 502, 503, 504].includes(res.status)) throw err;
          lastError = err;
        } else {
          const data = this._preserveIds(text);
          if (data && typeof data === "object" && "status_code" in data && Number(data.status_code) !== 0) {
            const err = new Error(`PineDrama API ${data.status_code}: ${data.status_msg || "request failed"}`);
            err.isApiError = true;
            throw err;
          }
          return data;
        }
      } catch (error) {
        if (error?.isApiError) throw error;
        lastError = error;
        if (attempt === retries) throw lastError;
      }
      await sleep(700 * (attempt + 1));
    }
    throw lastError;
  }

  _normalizeCollection(item) {
    const tags = Array.isArray(item.theme_tag_list)
      ? item.theme_tag_list.map((tag) => String(tag.name ?? "")).filter(Boolean)
      : [];
    const cover = item.cover?.url_list?.[0] ?? "";
    const id = String(item.collection_id_str ?? item.collection_id ?? "");
    return {
      id,
      title: String(item.title ?? ""),
      cover,
      category: item.category ?? null,
      categories: String(item.categories ?? ""),
      tags,
      episodeCount: Number(item.num_videos ?? item.full_video_ids?.length ?? 0),
      views: Number(item.num_watched ?? 0),
      limitedFree: Boolean(item.is_limited_free),
      hot: Boolean(item.label_hot),
      new: Boolean(item.label_new),
      ...(Array.isArray(item.full_video_ids) ? { fullVideoIds: item.full_video_ids.map(String) } : {}),
    };
  }

  _cacheCollections(collections) {
    for (const item of collections) {
      if (item.id) collectionCache.set(item.id, item);
    }
  }

  _normalizeFilters(groups) {
    const result = [];
    for (let index = 0; index < (groups ?? []).length; index++) {
      const raw = groups[index]?.category_filters ?? [];
      const groupKey = String(raw[0]?.name_en ?? index);
      for (const item of raw) {
        if (!item.category_id) continue;
        result.push({
          group: groupKey,
          groupIndex: index,
          id: String(item.category_id),
          type: item.filter_type ?? null,
          name: String(item.name ?? ""),
          nameEn: String(item.name_en ?? ""),
          ...(item.recent_days !== undefined ? { recentDays: Number(item.recent_days) } : {}),
        });
      }
    }
    return result;
  }

  _normalizeVideo(item) {
    const aweme = item?.video?.aweme ?? item?.aweme ?? item?.video ?? item ?? {};
    const video = aweme.video ?? {};
    const playUrls = (video.play_addr?.url_list ?? []).map(String);
    const h264Urls = (video.play_addr_h264?.url_list ?? []).map(String);
    const formatUrls = [];
    const formats = (video.bit_rate ?? [])
      .map((entry) => {
        const urls = (entry.play_addr?.url_list ?? []).map(String);
        formatUrls.push(...urls);
        return {
          quality: String(entry.gear_name ?? ""),
          bitrate: entry.bit_rate ?? null,
          fps: entry.fps ?? null,
          codec: entry.is_bytevc1 ? "bytevc1" : "h264",
          size: entry.play_addr?.data_size ?? null,
          width: entry.play_addr?.width ?? null,
          height: entry.play_addr?.height ?? null,
          urls,
        };
      })
      .filter((entry) => entry.urls.length);

    const stats = aweme.statistics ?? {};
    const author = aweme.author ?? {};
    return {
      id: String(aweme.aweme_id ?? item?.video_id ?? ""),
      collectionId: String(item?.collection_id ?? ""),
      title: String(aweme.desc ?? aweme.preview_title ?? ""),
      duration: video.duration ?? aweme.duration ?? null,
      cover: String(video.cover?.url_list?.[0] ?? video.origin_cover?.url_list?.[0] ?? ""),
      playUrl: playUrls[0] ?? h264Urls[0] ?? formatUrls[0] ?? "",
      playUrls,
      h264Urls,
      formats,
      author: {
        id: String(author.uid ?? ""),
        username: String(author.unique_id ?? ""),
        nickname: String(author.nickname ?? ""),
      },
      stats: {
        plays: Number(stats.play_count ?? 0),
        likes: Number(stats.digg_count ?? 0),
        comments: Number(stats.comment_count ?? 0),
        shares: Number(stats.share_count ?? 0),
        collects: Number(stats.collect_count ?? 0),
      },
    };
  }

  async landing() {
    console.log("[PineDrama] Menjalankan 'landing'...");
    try {
      const data = await this._api("/tiktok/v1/paid_content/mini_drama/guest_landing");
      const collections = (data.collections ?? []).map((c) => this._normalizeCollection(c));
      this._cacheCollections(collections);
      return { status: true, result: this._snake(collections) };
    } catch (e) {
      console.error("[PineDrama][ERR] landing:", e.message);
      return { status: false, result: e.message };
    }
  }

  async browse({ cursor = "", count = 20 } = {}) {
    console.log("[PineDrama] Menjalankan 'browse'...");
    try {
      const payload = { count: Number(count) || 20 };
      if (cursor) payload.cursor = String(cursor);

      const data = await this._api("/tiktok/md/mini_drama/category_filter/v1/", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      const collections = (data.collections ?? []).map((c) => this._normalizeCollection(c));
      this._cacheCollections(collections);

      return {
        status: true,
        result: this._snake({
          collections,
          filters: this._normalizeFilters(data.category_filter_lists),
          cursor: String(data.cursor ?? ""),
          hasMore: Boolean(data.has_more),
        }),
      };
    } catch (e) {
      console.error("[PineDrama][ERR] browse:", e.message);
      return { status: false, result: e.message };
    }
  }

  async categories() {
    console.log("[PineDrama] Menjalankan 'categories'...");
    const page = await this.browse({ count: 1 });
    if (!page.status) return page;
    return { status: true, result: page.result.filters };
  }

  async home({ count = 20, cursor = "" } = {}) {
    console.log("[PineDrama] Menjalankan 'home'...");
    try {
      const [featRes, pageRes] = await Promise.all([this.landing(), this.browse({ count, cursor })]);
      if (!featRes.status) return featRes;
      if (!pageRes.status) return pageRes;
      return {
        status: true,
        result: this._snake({
          featured: featRes.result,
          collections: pageRes.result.collections,
          filters: pageRes.result.filters,
          cursor: pageRes.result.cursor,
          hasMore: pageRes.result.has_more,
        }),
      };
    } catch (e) {
      console.error("[PineDrama][ERR] home:", e.message);
      return { status: false, result: e.message };
    }
  }

  async episodePanel({ collection_id = "", collectionId = "", id = "" } = {}) {
    console.log("[PineDrama] Menjalankan 'episodes'...");
    try {
      const cid = this._toIdString(collection_id || collectionId || id);
      const data = await this._api("/tiktok/md/collection/episode_panel/v1/", {
        query: { collection_id: cid },
      });
      return {
        status: true,
        result: this._snake({
          collectionId: cid,
          creatorUid: String(data.creator_uid ?? ""),
          shortCutNumber: Number(data.short_cut_num ?? 0),
          purchaseSchema: String(data.purchase_schema ?? ""),
          episodes: (data.episode_list ?? []).map((ep) => ({
            id: String(ep.video_id ?? ""),
            number: ep.num ?? ep.seq_id ?? null,
            seqId: ep.seq_id ?? null,
            paid: Boolean(ep.is_paid),
            purchased: Boolean(ep.has_purchased),
            limitedFree: Boolean(ep.is_limited_free),
            intro: Boolean(ep.is_intro),
          })),
        }),
      };
    } catch (e) {
      console.error("[PineDrama][ERR] episodes:", e.message);
      return { status: false, result: e.message };
    }
  }

  async details({ collection_id = "", collectionId = "", id = "", include_meta = true } = {}) {
    console.log("[PineDrama] Menjalankan 'details'...");
    try {
      const cid = this._toIdString(collection_id || collectionId || id);
      const panelPromise = this.episodePanel({ id: cid });
      let collection = collectionCache.get(cid) ?? null;

      if (this._parseBool(include_meta, true) && !collection) {
        const [landRes, browseRes] = await Promise.allSettled([this.landing(), this.browse({ count: 20 })]);
        if (landRes.status === "fulfilled" && landRes.value.status) {
          collection = landRes.value.result.find((item) => item.id === cid) ?? collection;
        }
        if (!collection && browseRes.status === "fulfilled" && browseRes.value.status) {
          collection = browseRes.value.result.collections.find((item) => item.id === cid) ?? collection;
        }
      }

      const panelRes = await panelPromise;
      if (!panelRes.status) return panelRes;

      return {
        status: true,
        result: this._snake({
          ...panelRes.result,
          collection,
        }),
      };
    } catch (e) {
      console.error("[PineDrama][ERR] details:", e.message);
      return { status: false, result: e.message };
    }
  }

  async videoByIds({ video_ids = "", videoIds = "", ids = "", id = "" } = {}) {
    console.log("[PineDrama] Menjalankan 'videos'...");
    try {
      const idList = this._parseIds(video_ids || videoIds || ids || id);
      if (!idList.length) throw new Error("Parameter 'video_ids' (atau 'id') wajib diisi.");

      const videos = [];
      for (let start = 0; start < idList.length; start += 5) {
        const chunk = idList.slice(start, start + 5);
        const data = await this._api("/tiktok/v1/paid_content/mini_drama/video_by_ids", {
          method: "POST",
          body: `{"video_ids":[${chunk.join(",")}]}`,
        });
        videos.push(...(data.video_list ?? []).map((v) => this._normalizeVideo(v)));
        if (start + 5 < idList.length) await sleep(400);
      }

      return { status: true, result: this._snake(videos) };
    } catch (e) {
      console.error("[PineDrama][ERR] videos:", e.message);
      return { status: false, result: e.message };
    }
  }

  async stream({ video_id = "", videoId = "", id = "" } = {}) {
    console.log("[PineDrama] Menjalankan 'stream'...");
    const res = await this.videoByIds({ id: video_id || videoId || id });
    if (!res.status) return res;
    return { status: true, result: res.result[0] ?? null };
  }

  async streamByCollection({ collection_id = "", collectionId = "", id = "" } = {}) {
    console.log("[PineDrama] Menjalankan 'stream_collection'...");
    try {
      const cid = this._toIdString(collection_id || collectionId || id);
      const data = await this._api("/tiktok/md/mini_drama/video/v1/", {
        method: "POST",
        body: `{"collection_ids":[${cid}],"entrance":"drama_detail","root_scene":1}`,
      });
      return {
        status: true,
        result: this._snake((data.video_list ?? []).map((v) => this._normalizeVideo(v))),
      };
    } catch (e) {
      console.error("[PineDrama][ERR] stream_collection:", e.message);
      return { status: false, result: e.message };
    }
  }

  async suggest({ keyword = "", q = "", query = "" } = {}) {
    console.log("[PineDrama] Menjalankan 'suggest'...");
    try {
      const kw = String(keyword || q || query || "").trim();
      if (!kw) throw new Error("Parameter 'keyword' (atau 'q') wajib diisi.");

      const [sugRes, guideRes] = await Promise.allSettled([
        this._api("/aweme/v1/search/drama/sug/", { query: { keyword: kw } }),
        this._api("/aweme/v1/search/drama/suggest/guide/", { query: { keyword: kw } }),
      ]);

      const sug =
        sugRes.status === "fulfilled"
          ? (sugRes.value.sug_list ?? []).map((item) => String(item.content ?? item.word ?? "")).filter(Boolean)
          : [];
      const guide =
        guideRes.status === "fulfilled"
          ? (guideRes.value.suggest_words?.words ?? []).map((item) => String(item.word ?? "")).filter(Boolean)
          : [];

      return {
        status: true,
        result: this._snake({
          query: kw,
          suggestions: [...new Set([...sug, ...guide])],
          sug,
          guide,
        }),
      };
    } catch (e) {
      console.error("[PineDrama][ERR] suggest:", e.message);
      return { status: false, result: e.message };
    }
  }

  async search({
    keyword = "",
    q = "",
    query = "",
    limit = 20,
    max_pages = 10,
    count = 20,
    include_suggestions = true,
  } = {}) {
    console.log("[PineDrama] Menjalankan 'search'...");
    try {
      const kw = String(keyword || q || query || "").trim();
      if (!kw) throw new Error("Parameter 'keyword' (atau 'q') wajib diisi.");

      const lim = Number(limit) || 20;
      const maxPages = Number(max_pages) || 10;
      const pageSize = Number(count) || 20;
      const useSug = this._parseBool(include_suggestions, true);
      const tokens = kw.toLowerCase().split(/\s+/).filter(Boolean);

      const sugPromise = useSug
        ? this.suggest({ keyword: kw }).catch(() => ({ status: false }))
        : Promise.resolve(null);

      const seen = new Set();
      const results = [];
      let cursor = "";
      let searchedPages = 0;

      for (let pageIndex = 0; pageIndex < maxPages && results.length < lim; pageIndex++) {
        const pageRes = await this.browse({ cursor: cursor || undefined, count: pageSize });
        if (!pageRes.status) throw new Error(pageRes.result);

        searchedPages++;
        const page = pageRes.result;
        for (const item of page.collections) {
          if (seen.has(item.id)) continue;
          seen.add(item.id);
          const haystack = `${item.title} ${item.categories} ${(item.tags || []).join(" ")}`.toLowerCase();
          if (tokens.every((token) => haystack.includes(token))) {
            results.push(item);
            if (results.length >= lim) break;
          }
        }
        cursor = page.cursor;
        if (!page.has_more || !cursor) break;
      }

      const sugData = await sugPromise;
      return {
        status: true,
        result: this._snake({
          query: kw,
          ...(sugData?.status ? { suggestions: sugData.result.suggestions } : {}),
          results: results.slice(0, lim),
          count: results.length,
          searchedPages,
          cursor,
        }),
      };
    } catch (e) {
      console.error("[PineDrama][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "pine-drama",
  aliases: ["/api/drama/minidrama","/api/drama/pinedrama","/api/drama/tiktok_drama","/api/film/pinedrama/v1"],
  description: "TikTok Drama / PineDrama Mini Drama API (sumber: api.tiktokv.com)",
  category: "film",
  example: "/api/film/pine-drama/v1?action=home&count=10",
  required: ["action"],
  options: {
    action: [
      "home",
      "landing",
      "browse",
      "categories",
      "search",
      "suggest",
      "details",
      "episodes",
      "stream",
      "videos",
      "stream_collection",
    ],
  },
  methods: ["GET", "POST"],
  path: "/api/film/pine-drama/v1",
  async execute({ action, req, res, ...params }) {
    const valid = [
      "home",
      "landing",
      "browse",
      "categories",
      "search",
      "suggest",
      "details",
      "episodes",
      "stream",
      "videos",
      "stream_collection",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new PineDrama({
      language: params.language || "en",
      region: params.region || "US",
      appLanguage: params.app_language || "",
    });

    try {
      let response;
      switch (action) {
        case "home":
          response = await api.home(params);
          break;
        case "landing":
          response = await api.landing();
          break;
        case "browse":
          response = await api.browse(params);
          break;
        case "categories":
          response = await api.categories();
          break;
        case "search":
          response = await api.search(params);
          break;
        case "suggest":
          response = await api.suggest(params);
          break;
        case "details":
          response = await api.details(params);
          break;
        case "episodes":
          response = await api.episodePanel(params);
          break;
        case "stream":
          response = await api.stream(params);
          break;
        case "videos":
          response = await api.videoByIds(params);
          break;
        case "stream_collection":
          response = await api.streamByCollection(params);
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