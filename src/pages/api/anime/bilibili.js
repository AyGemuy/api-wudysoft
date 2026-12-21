import axios from "axios";

const API = "https://api.bilibili.tv";
const GATEWAY = "/intl/gateway/web/v2";
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const REFERER = "https://www.bilibili.tv/";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class Bilibili {
  constructor({ locale = "en_US" } = {}) {
    this.base = API;
    this.ua = USER_AGENT;
    this.locale = locale && typeof locale === "string" ? locale : "en_US";
    this.client = axios.create({
      baseURL: this.base,
      headers: {
        Accept: "application/json",
        "User-Agent": this.ua,
        Referer: REFERER,
        "Accept-Language": "en-US,en;q=0.9",
      },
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

  _buildUrl(path, params = {}, prefix = GATEWAY) {
    const url = new URL(API + prefix + path);
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null || value === "") continue;
      url.searchParams.set(key, String(value));
    }
    url.searchParams.set("s_locale", this.locale);
    url.searchParams.set("platform", "web");
    return url.href;
  }

  async _req({ path, params = {}, prefix = GATEWAY, timeout = 30_000, retries = 2 } = {}) {
    const fullUrl = this._buildUrl(path, params, prefix);
    let lastError = null;

    for (let attempt = 0; attempt <= retries; attempt += 1) {
      try {
        const res = await this.client({
          method: "GET",
          url: fullUrl,
          timeout,
          validateStatus: () => true,
        });

        if (res.status === 429 || res.status >= 500) {
          lastError = new Error(`HTTP ${res.status} pada ${path}`);
          if (attempt < retries) {
            await sleep(400 * (attempt + 1));
            continue;
          }
          throw lastError;
        }

        const body = res.data;
        if (res.status >= 400) {
          throw new Error(`HTTP ${res.status}: ${body?.message || "Kesalahan respon API."}`);
        }
        if (!body || typeof body !== "object" || Number(body.code) !== 0) {
          throw new Error(body?.message || `API Error [${body?.code ?? "invalid_response"}]`);
        }

        return {
          status: true,
          result: body.data,
        };
      } catch (e) {
        lastError = e;
        if (attempt < retries && !e.message.startsWith("HTTP 4") && !e.message.startsWith("API Error")) {
          await sleep(400 * (attempt + 1));
          continue;
        }
        break;
      }
    }

    console.error(`[Bilibili][ERR] Request '${path}' gagal:`, lastError?.message);
    return {
      status: false,
      result: lastError?.message || "network_error",
    };
  }

  _watchUrl(aid) {
    return aid ? `https://www.bilibili.tv/en/video/${aid}` : null;
  }

  _playUrl(seasonId) {
    return seasonId ? `https://www.bilibili.tv/en/play/${seasonId}` : null;
  }

  _highlights(list) {
    return (list || []).map((h) => ({ text: h.str, match: h.match === true }));
  }

  _normalizeAuthor(author) {
    if (!author) return null;
    return {
      mid: author.mid || null,
      name: author.nickname || author.name || null,
      avatar: author.avatar || null,
    };
  }

  _normalizeCard(card) {
    if (!card) return null;
    const aid = card.aid || card.avid || null;
    const seasonId = card.season_id || card.seasonId || null;
    const episodeId = card.episode_id || card.episodeId || null;
    return {
      type: card.type || null,
      cardType: card.card_type || null,
      title: card.title || null,
      cover: card.cover || null,
      link: this._watchUrl(aid) || this._playUrl(seasonId),
      aid,
      seasonId,
      episodeId,
      view: card.view || null,
      duration: card.duration || null,
      indexShow: card.index_show || null,
      styles: card.style_list || card.styles || [],
      rank: card.rank_info?.rank ?? null,
      unavailable: card.unavailable === true,
      author: this._normalizeAuthor(card.author),
    };
  }

  async search({
    keyword = "",
    q = "",
    query = "",
    type = "video",
    page = 1,
    page_size = "",
    pageSize = 20,
    limit = "",
    qid = "",
    sort = 0,
    duration_type = "",
    durationType = 0,
  } = {}) {
    console.log("[Bilibili] Menjalankan 'search'...");
    try {
      const kw = String(keyword || q || query || "").trim();
      if (!kw) throw new Error("Parameter 'keyword' (atau 'q') wajib diisi.");
      if (!["video", "anime", "creator"].includes(type)) {
        throw new Error("Parameter 'type' harus 'video', 'anime', atau 'creator'.");
      }

      const ps = Number(page_size || limit || pageSize) || 20;
      const dt = duration_type !== "" ? Number(duration_type) : Number(durationType) || 0;
      const path = type === "video" ? "/search_v2" : `/search_v2/${type}`;

      const res = await this._req({
        path,
        params: {
          keyword: kw,
          highlight: 1,
          pn: Number(page) || 1,
          ps,
          qid,
          sort: Number(sort) || 0,
          duration_type: dt,
        },
      });
      if (!res.status) return res;

      const data = res.result;
      const items = [];

      for (const mod of data?.modules || []) {
        for (const item of mod.items || []) {
          items.push({
            module: mod.type || null,
            ...this._normalizeCard(item),
            highlights: this._highlights(item.highlights),
          });
        }
      }

      for (const item of data?.items || []) {
        if (type === "creator") {
          items.push({
            module: "creator",
            mid: item.mid || null,
            name: item.nickname || null,
            avatar: item.avatar || null,
            fans: item.fans || null,
            archiveCount: item.archive_num || null,
            identity: item.identity || null,
            highlights: this._highlights(item.highlights),
          });
        } else {
          items.push({
            module: type,
            ...this._normalizeCard(item),
            highlights: this._highlights(item.highlights),
          });
        }
      }

      return {
        status: true,
        result: this._snake({
          type,
          keyword: kw,
          page: Number(page) || 1,
          pageSize: ps,
          qid: data?.qid || null,
          hasNext: data?.has_next === true,
          items,
        }),
      };
    } catch (e) {
      console.error("[Bilibili][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async suggest({ keyword = "", q = "", query = "" } = {}) {
    console.log("[Bilibili] Menjalankan 'suggest'...");
    try {
      const kw = String(keyword || q || query || "").trim();
      if (!kw) throw new Error("Parameter 'keyword' (atau 'q') wajib diisi.");

      const res = await this._req({
        path: "/search_v2/suggest",
        params: { keyword: kw },
      });
      if (!res.status) return res;

      const data = res.result;
      return {
        status: true,
        result: this._snake({
          trackId: data?.track_id || null,
          items: (data?.items || []).map((item) => ({
            keyword: item.keyword,
            type: item.type || null,
            highlights: this._highlights(item.match),
          })),
        }),
      };
    } catch (e) {
      console.error("[Bilibili][ERR] suggest:", e.message);
      return { status: false, result: e.message };
    }
  }

  async video({ aid = "", id = "" } = {}) {
    console.log("[Bilibili] Menjalankan 'video'...");
    try {
      const targetAid = String(aid || id || "").trim();
      if (!targetAid) throw new Error("Parameter 'aid' (atau 'id') wajib diisi.");

      const res = await this._req({
        path: "/ugc/play/info",
        params: { aid: targetAid },
      });
      if (!res.status) return res;

      const a = res.result?.archive || {};
      return {
        status: true,
        result: this._snake({
          aid: a.aid || targetAid,
          title: a.title || null,
          cover: a.cover || null,
          description: a.desc || null,
          duration: a.duration ?? null,
          pubDate: a.formatted_pub_date || a.pub_date || null,
          state: a.state ?? null,
          link: this._watchUrl(a.aid || targetAid),
          uploader: {
            mid: a.uploader?.mid || null,
            name: a.uploader?.name || null,
            avatar: a.uploader?.avatar || null,
          },
          stats: {
            views: a.stat?.views || null,
            likes: a.stat?.like_count || null,
            followers: a.stat?.followers || null,
            videos: a.stat?.arcs || null,
            fans: a.stat?.fans || null,
          },
          rights: {
            download: a.rights?.download ?? null,
          },
        }),
      };
    } catch (e) {
      console.error("[Bilibili][ERR] video:", e.message);
      return { status: false, result: e.message };
    }
  }

  async playurl({ aid = "", id = "", ep_id = "", epId = "", cid = "", quality = 64 } = {}) {
    console.log("[Bilibili] Menjalankan 'playurl'...");
    try {
      const targetAid = String(aid || id || "").trim();
      const targetEpId = String(ep_id || epId || "").trim();
      if (!targetAid && !targetEpId) {
        throw new Error("Parameter 'aid' (atau 'ep_id') wajib diisi.");
      }

      const qn = Number(quality) || 64;
      const res = await this._req({
        path: "/playurl",
        prefix: "/intl/gateway/web",
        params: {
          aid: targetAid || undefined,
          cid: cid || undefined,
          ep_id: targetEpId || undefined,
          qn,
          type: 0,
          device: "wap",
          tf: 0,
        },
      });
      if (!res.status) return res;

      const p = res.result?.playurl || {};
      const videos = (p.video || []).map((item) => {
        const v = item.video_resource || {};
        const s = item.stream_info || {};
        return {
          quality: s.quality ?? v.quality ?? null,
          qualityName: s.desc_words || null,
          width: v.width ?? null,
          height: v.height ?? null,
          codec: v.codecs || null,
          bandwidth: v.bandwidth ?? null,
          size: v.size ?? null,
          duration: v.duration ?? null,
          mimeType: v.mime_type || null,
          url: v.url || null,
          backupUrls: v.backup_url || [],
          id: v.id || null,
        };
      });

      const audios = (p.audio_resource || []).map((a) => ({
        quality: a.quality ?? null,
        bandwidth: a.bandwidth ?? null,
        size: a.size ?? null,
        duration: a.duration ?? null,
        codecId: a.codec_id ?? null,
        mimeType: a.mime_type || null,
        url: a.url || null,
        backupUrls: a.backup_url || [],
        id: a.id || null,
      }));

      const usable = videos.filter((v) => v.url);
      const bestVideo =
        usable.sort((a, b) => (b.quality || 0) - (a.quality || 0) || (b.bandwidth || 0) - (a.bandwidth || 0))[0] ||
        null;

      const usableAudio = audios.filter((a) => a.url);
      const bestAudio =
        usableAudio.sort((a, b) => (b.quality || 0) - (a.quality || 0) || (b.bandwidth || 0) - (a.bandwidth || 0))[0] ||
        null;

      return {
        status: true,
        result: this._snake({
          quality: p.quality ?? qn,
          duration: p.duration ?? null,
          expireAt: p.expire_at ?? null,
          videos,
          audios,
          bestVideo,
          bestAudio,
        }),
      };
    } catch (e) {
      console.error("[Bilibili][ERR] playurl:", e.message);
      return { status: false, result: e.message };
    }
  }

  async subtitles({ aid = "", id = "" } = {}) {
    console.log("[Bilibili] Menjalankan 'subtitles'...");
    try {
      const targetAid = String(aid || id || "").trim();
      if (!targetAid) throw new Error("Parameter 'aid' (atau 'id') wajib diisi.");

      const res = await this._req({
        path: "/subtitle",
        params: { aid: targetAid },
      });
      if (!res.status) return res;

      const mapList = (list) =>
        (list || []).map((s) => ({
          id: s.id ?? null,
          language: s.lang ?? s.language ?? null,
          languageCode: s.lang_code ?? s.language_code ?? null,
          title: s.title ?? null,
          url: s.url ?? null,
          isMachine: s.is_machine === true,
        }));

      return {
        status: true,
        result: this._snake({
          subtitles: mapList(res.result?.subtitles),
          videoSubtitles: mapList(res.result?.video_subtitle),
        }),
      };
    } catch (e) {
      console.error("[Bilibili][ERR] subtitles:", e.message);
      return { status: false, result: e.message };
    }
  }

  async comments({ aid = "", id = "", page = 1, page_size = "", pageSize = 20, limit = "", sort = "best" } = {}) {
    console.log("[Bilibili] Menjalankan 'comments'...");
    try {
      const targetAid = String(aid || id || "").trim();
      if (!targetAid) throw new Error("Parameter 'aid' (atau 'id') wajib diisi.");

      const sortType = sort === "recent" ? 2 : 1;
      const ps = Number(page_size || limit || pageSize) || 20;

      const res = await this._req({
        path: "/reply/web/root",
        prefix: "",
        params: {
          oid: targetAid,
          type: 1,
          pn: Number(page) || 1,
          ps,
          sort_type: sortType,
        },
      });
      if (!res.status) return res;

      const data = res.result;
      const mapReply = (r) => ({
        rpid: r.rpid || null,
        parent: r.parent || null,
        root: r.root || null,
        message: r.content?.message || null,
        likeCount: Number(r.like_count || 0),
        replyCount: Number(r.count || 0),
        time: r.ctime_text || null,
        isTop: r.is_top === 1,
        member: {
          mid: r.member?.mid || null,
          name: r.member?.name || null,
          avatar: r.member?.face || null,
        },
        replies: (r.replies || []).map(mapReply),
      });

      return {
        status: true,
        result: this._snake({
          total: data?.total ?? null,
          totalText: data?.total_text || null,
          cursor: data?.cursor ?? null,
          tabs: (data?.tabs || []).map((t) => ({
            type: t.type,
            name: t.name,
            selected: t.select === true,
          })),
          replies: (data?.replies || []).map(mapReply),
        }),
      };
    } catch (e) {
      console.error("[Bilibili][ERR] comments:", e.message);
      return { status: false, result: e.message };
    }
  }

  async user({ mid = "", id = "" } = {}) {
    console.log("[Bilibili] Menjalankan 'user'...");
    try {
      const targetMid = String(mid || id || "").trim();
      if (!targetMid) throw new Error("Parameter 'mid' (atau 'id') wajib diisi.");

      const res = await this._req({
        path: "/user/card",
        params: { mid: targetMid },
      });
      if (!res.status) return res;

      const data = res.result;
      return {
        status: true,
        result: this._snake({
          mid: data?.mid || targetMid,
          nickname: data?.nickname || null,
          signature: data?.sign || null,
          avatar: data?.avatar || null,
          fans: data?.fans ?? null,
          likes: data?.like ?? null,
          archiveCount: data?.archive_num ?? null,
          isFollowed: data?.is_followed === true,
          isSelf: data?.is_self === true,
        }),
      };
    } catch (e) {
      console.error("[Bilibili][ERR] user:", e.message);
      return { status: false, result: e.message };
    }
  }

  async trending() {
    console.log("[Bilibili] Menjalankan 'trending'...");
    const res = await this._req({ path: "/home/ogv/trending" });
    if (!res.status) return res;
    return {
      status: true,
      result: this._snake((res.result?.cards || []).map((c) => this._normalizeCard(c))),
    };
  }

  async top() {
    console.log("[Bilibili] Menjalankan 'top'...");
    const res = await this._req({ path: "/anime/top_hits" });
    if (!res.status) return res;
    return {
      status: true,
      result: this._snake((res.result?.cards || []).map((c) => this._normalizeCard(c))),
    };
  }

  async timeline() {
    console.log("[Bilibili] Menjalankan 'timeline'...");
    const res = await this._req({ path: "/anime/timeline" });
    if (!res.status) return res;
    return {
      status: true,
      result: this._snake(
        (res.result?.items || []).map((day) => ({
          day: day.day_of_week || null,
          dayName: day.full_day_of_week || null,
          date: day.full_date_text || null,
          isToday: day.is_today === true,
          cards: (day.cards || []).map((c) => this._normalizeCard(c)),
        }))
      ),
    };
  }

  async season({ season_id = "", seasonId = "", id = "" } = {}) {
    console.log("[Bilibili] Menjalankan 'season'...");
    try {
      const sid = String(season_id || seasonId || id || "").trim();
      if (!sid) throw new Error("Parameter 'season_id' (atau 'id') wajib diisi.");

      const res = await this._req({
        path: "/ogv/play/season_info",
        params: { season_id: sid },
      });
      if (!res.status) return res;

      const s = res.result?.season || {};
      return {
        status: true,
        result: this._snake({
          seasonId: s.season_id || sid,
          title: s.title || null,
          originalTitle: s.origin_name || null,
          alias: s.alias_name || null,
          type: s.season_type || null,
          area: s.area_names || [],
          styles: s.styles || [],
          description: s.description || null,
          cover: s.horizontal_cover || s.vertical_cover || null,
          view: s.view || null,
          episodesText: s.total_episodes_text || null,
          payPolicy: s.pay_policy || null,
          finished: s.is_finished === true,
          link: this._playUrl(s.season_id || sid),
        }),
      };
    } catch (e) {
      console.error("[Bilibili][ERR] season:", e.message);
      return { status: false, result: e.message };
    }
  }

  async episodes({ season_id = "", seasonId = "", id = "" } = {}) {
    console.log("[Bilibili] Menjalankan 'episodes'...");
    try {
      const sid = String(season_id || seasonId || id || "").trim();
      if (!sid) throw new Error("Parameter 'season_id' (atau 'id') wajib diisi.");

      const res = await this._req({
        path: "/ogv/play/episodes",
        params: { season_id: sid },
      });
      if (!res.status) return res;

      return {
        status: true,
        result: this._snake(
          (res.result?.sections || []).map((section) => ({
            title: section.title || null,
            range: section.ep_list_title || null,
            episodes: (section.episodes || []).map((ep) => ({
              episodeId: ep.episode_id || null,
              title: ep.title_display || ep.short_title_display || null,
              cover: ep.cover || null,
              publishTime: ep.publish_time || null,
              limit: ep.limit ?? null,
              limitText: ep.limit_text || null,
              premium: ep.limit_text === "Premium" || (ep.limit ?? 0) > 0,
            })),
          }))
        ),
      };
    } catch (e) {
      console.error("[Bilibili][ERR] episodes:", e.message);
      return { status: false, result: e.message };
    }
  }

  async download({ url = "", timeout = 600_000 } = {}) {
    console.log("[Bilibili] Menjalankan 'download'...");
    try {
      const targetUrl = String(url || "").trim();
      if (!targetUrl) throw new Error("Parameter 'url' stream wajib diisi.");

      const res = await axios.get(targetUrl, {
        headers: {
          "User-Agent": this.ua,
          Referer: REFERER,
          "Accept-Language": "en-US,en;q=0.9",
        },
        responseType: "stream",
        timeout: Number(timeout) || 600_000,
        validateStatus: () => true,
      });

      if (res.status >= 400) {
        throw new Error(`HTTP ${res.status} saat mengunduh stream.`);
      }

      return {
        status: true,
        result: {
          url: targetUrl,
          size: Number(res.headers["content-length"] || 0),
          content_type: res.headers["content-type"] || "application/octet-stream",
        },
        _stream: res.data,
      };
    } catch (e) {
      console.error("[Bilibili][ERR] download:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "bilibili",
  aliases: ["/api/anime/bilitv","/api/anime/bstation"],
  description: "Bilibili International / Bstation API (sumber: api.bilibili.tv)",
  category: "anime",
  example: "/api/anime/bilibili?action=search&q=naruto&page_size=10",
  required: ["action"],
  options: {
    action: [
      "search",
      "suggest",
      "video",
      "playurl",
      "subtitles",
      "comments",
      "user",
      "trending",
      "top",
      "timeline",
      "season",
      "episodes",
      "download",
    ],
  },
  methods: ["GET", "POST"],
  path: "/api/anime/bilibili",
  async execute({ action, req, res, ...params }) {
    const valid = [
      "search",
      "suggest",
      "video",
      "playurl",
      "subtitles",
      "comments",
      "user",
      "trending",
      "top",
      "timeline",
      "season",
      "episodes",
      "download",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new Bilibili({
      locale: params.locale || params.s_locale || "en_US",
    });

    try {
      let response;
      switch (action) {
        case "search":
          response = await api.search(params);
          break;
        case "suggest":
          response = await api.suggest(params);
          break;
        case "video":
          response = await api.video(params);
          break;
        case "playurl":
          response = await api.playurl(params);
          break;
        case "subtitles":
          response = await api.subtitles(params);
          break;
        case "comments":
          response = await api.comments(params);
          break;
        case "user":
          response = await api.user(params);
          break;
        case "trending":
          response = await api.trending();
          break;
        case "top":
          response = await api.top();
          break;
        case "timeline":
          response = await api.timeline();
          break;
        case "season":
          response = await api.season(params);
          break;
        case "episodes":
          response = await api.episodes(params);
          break;
        case "download": {
          response = await api.download(params);
          if (response.status && response._stream) {
            if (params.raw === false || params.raw === "false") {
              response._stream.destroy();
              delete response._stream;
              break;
            }
            res.setHeader("Content-Type", response.result.content_type);
            if (response.result.size) {
              res.setHeader("Content-Length", response.result.size);
            }
            return response._stream.pipe(res);
          }
          break;
        }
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