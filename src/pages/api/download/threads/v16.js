import axios from "axios";
import * as cheerio from "cheerio";

const BASE_URL = "https://www.threads.com";
const DEFAULT_USER_AGENT = "Googlebot/2.1 (+http://www.google.com/bot.html)";

class Threads {
  constructor({ userAgent = DEFAULT_USER_AGENT, language = "en-US,en;q=0.9" } = {}) {
    this.base = BASE_URL;
    this.ua = userAgent || DEFAULT_USER_AGENT;
    this.language = language || "en-US,en;q=0.9";
    this.client = axios.create({
      baseURL: this.base,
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

  _parseBool(val, def = true) {
    if (val === undefined || val === null || val === "") return def;
    if (typeof val === "boolean") return val;
    const s = String(val).trim().toLowerCase();
    return s !== "false" && s !== "0" && s !== "no";
  }

  _extractHandle(input) {
    const raw = String(input || "").trim();
    const urlMatch = raw.match(/threads\.(?:com|net)\/@?([A-Za-z0-9._]+)/i);
    const clean = (urlMatch ? urlMatch[1] : raw).replace(/^@/, "").replace(/\/+$/, "");
    return clean.toLowerCase();
  }

  _extractPostPath(input) {
    const raw = String(input || "").trim();
    const m = raw.match(/threads\.(?:com|net)(\/@?[A-Za-z0-9._]+\/post\/[A-Za-z0-9_-]+)/i);
    if (m) return m[1].startsWith("/@") ? m[1] : `/@${m[1].replace(/^\//, "")}`;
    if (/^\/?@?[A-Za-z0-9._]+\/post\/[A-Za-z0-9_-]+/i.test(raw)) {
      const clean = raw.replace(/^\/+/, "");
      return clean.startsWith("@") ? `/${clean}` : `/@${clean}`;
    }
    return null;
  }

  async _fetchPage(path) {
    const res = await this.client.get(path, {
      headers: {
        "user-agent": this.ua,
        accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "accept-language": this.language,
      },
    });
    if (res.status >= 400) {
      throw new Error(`Threads HTTP ${res.status} for ${path}`);
    }
    return String(res.data || "");
  }

  _jsonScripts(html) {
    const $ = cheerio.load(html);
    const docs = [];
    $('script[type="application/json"]').each((_, el) => {
      const body = $(el).html();
      if (!body) return;
      try {
        docs.push(JSON.parse(body));
      } catch {}
    });
    return docs;
  }

  _walk(value, visit) {
    if (Array.isArray(value)) {
      for (const item of value) this._walk(item, visit);
      return;
    }
    if (!value || typeof value !== "object") return;
    visit(value);
    for (const child of Object.values(value)) {
      this._walk(child, visit);
    }
  }

  _largest(candidates = []) {
    return (
      [...candidates].sort((a, b) => (b.width ?? 0) * (b.height ?? 0) - (a.width ?? 0) * (a.height ?? 0))[0]?.url ??
      null
    );
  }

  _bestImage(media) {
    return this._largest(media?.image_versions2?.candidates);
  }

  _videoUrls(media) {
    return [...new Set((media?.video_versions ?? []).map((v) => v.url).filter(Boolean))];
  }

  _mediaItem(media) {
    return {
      id: media.pk ?? media.id ?? null,
      type: media.media_type === 2 ? "video" : "image",
      image: this._bestImage(media),
      videos: this._videoUrls(media),
    };
  }

  _normalizePost(post) {
    return {
      id: post.pk ?? null,
      code: post.code ?? null,
      url: post.permalink ? (post.permalink.startsWith("http") ? post.permalink : `${this.base}${post.permalink}`) : null,
      takenAt: post.taken_at ?? null,
      type: post.media_type === 2 ? "video" : post.media_type === 8 ? "carousel" : "image",
      likeCount: post.like_count ?? null,
      caption: post.caption?.text ?? null,
      user: {
        id: post.user?.pk ?? null,
        username: post.user?.username ?? null,
        fullName: post.user?.full_name ?? null,
        avatar: post.user?.profile_pic_url ?? null,
        verified: post.user?.is_verified ?? false,
        private: post.user?.text_post_app_is_private ?? false,
      },
      image: this._bestImage(post),
      videos: this._videoUrls(post),
      carousel: (post.carousel_media ?? []).map((media, index) => ({ index, ...this._mediaItem(media) })),
    };
  }

  _collectThreads(documents) {
    const posts = new Map();
    for (const doc of documents) {
      this._walk(doc, (node) => {
        if (!Array.isArray(node.thread_items)) return;
        for (const item of node.thread_items) {
          if (item?.post?.pk) posts.set(item.post.pk, item.post);
        }
      });
    }
    return [...posts.values()];
  }

  _collectUsers(documents) {
    const users = new Map();
    for (const doc of documents) {
      this._walk(doc, (node) => {
        if (typeof node.username === "string" && typeof node.follower_count === "number") {
          users.set(node.username.toLowerCase(), node);
        }
      });
    }
    return users;
  }

  async stalk({ username = "", user = "", handle = "", q = "", url = "" } = {}) {
    console.log("[Threads] Menjalankan 'stalk'...");
    try {
      const target = this._extractHandle(username || user || handle || q || url);
      if (!target) throw new Error("Parameter 'username' (atau 'q') wajib diisi.");

      const html = await this._fetchPage(`/@${encodeURIComponent(target)}/`);
      const documents = this._jsonScripts(html);
      const userObj = this._collectUsers(documents).get(target);
      if (!userObj) throw new Error(`Threads profile tidak ditemukan: @${target}`);

      const threads = this._collectThreads(documents).map((p) => this._normalizePost(p));
      return {
        status: true,
        result: this._snake({
          user: {
            id: userObj.pk ?? null,
            username: userObj.username,
            fullName: userObj.full_name ?? null,
            bio: userObj.biography ?? null,
            followers: userObj.follower_count ?? null,
            avatar: this._largest(userObj.hd_profile_pic_versions) ?? userObj.profile_pic_url ?? null,
            verified: userObj.is_verified ?? false,
            private: userObj.text_post_app_is_private ?? false,
          },
          threads,
          count: threads.length,
        }),
      };
    } catch (e) {
      console.error("[Threads][ERR] stalk:", e.message);
      return { status: false, result: e.message };
    }
  }

  async search({ q = "", query = "", keyword = "" } = {}) {
    console.log("[Threads] Menjalankan 'search'...");
    try {
      const kw = String(q || query || keyword || "").trim();
      if (!kw) throw new Error("Parameter 'q' (atau 'query') wajib diisi.");

      const html = await this._fetchPage(`/search?q=${encodeURIComponent(kw)}`);
      const documents = this._jsonScripts(html);
      const threads = this._collectThreads(documents).map((p) => this._normalizePost(p));
      const users = [
        ...new Map(threads.filter((t) => t.user.username).map((t) => [t.user.username, t.user])).values(),
      ];

      return {
        status: true,
        result: this._snake({
          query: kw,
          users,
          threads,
          count: threads.length,
        }),
      };
    } catch (e) {
      console.error("[Threads][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async post({ url = "", q = "" } = {}) {
    console.log("[Threads] Menjalankan 'post'...");
    try {
      const postPath = this._extractPostPath(url || q);
      if (!postPath) throw new Error("Parameter 'url' post Threads wajib diisi (misal: https://www.threads.com/@user/post/...).");

      const html = await this._fetchPage(postPath);
      const documents = this._jsonScripts(html);
      const threads = this._collectThreads(documents).map((p) => this._normalizePost(p));
      if (!threads.length) throw new Error("Post Threads tidak ditemukan.");

      return {
        status: true,
        result: this._snake({
          post: threads[0],
          replies: threads.slice(1),
          count: threads.length,
        }),
      };
    } catch (e) {
      console.error("[Threads][ERR] post:", e.message);
      return { status: false, result: e.message };
    }
  }

  async download({ username = "", user = "", handle = "", q = "", url = "", limit = "", avatar = true } = {}) {
    console.log("[Threads] Menjalankan 'download'...");
    try {
      const postPath = this._extractPostPath(url || q);
      const targets = new Map();
      const add = (name, mediaUrl, kind) => {
        if (mediaUrl && !targets.has(mediaUrl)) {
          targets.set(mediaUrl, { name, kind, url: mediaUrl });
        }
      };

      let profileUser = null;
      let threadList = [];

      if (postPath) {
        const postRes = await this.post({ url: postPath });
        if (!postRes.status) return postRes;
        profileUser = postRes.result.post?.user || null;
        threadList = [postRes.result.post];
      } else {
        const stalkRes = await this.stalk({ username, user, handle, q, url });
        if (!stalkRes.status) return stalkRes;
        profileUser = stalkRes.result.user;
        threadList = stalkRes.result.threads || [];
        if (this._parseBool(avatar, true) && profileUser?.avatar) {
          add(`${profileUser.username}_avatar`, profileUser.avatar, "image");
        }
      }

      threadList.forEach((thread, threadIndex) => {
        const items = thread.carousel?.length
          ? thread.carousel
          : [{ index: 0, image: thread.image, videos: thread.videos || [] }];
        items.forEach((item) => {
          const base = `${thread.code ?? thread.id ?? threadIndex}_${item.index ?? 0}`;
          add(`${base}_image`, item.image, "image");
          (item.videos || []).forEach((vUrl, videoIndex) =>
            add(`${base}_video${videoIndex ? `_${videoIndex}` : ""}`, vUrl, "video")
          );
        });
      });

      const list = [...targets.values()];
      const lim = limit !== "" && limit !== undefined && limit !== null ? Number(limit) : null;
      const finalItems = lim && Number.isFinite(lim) && lim > 0 ? list.slice(0, lim) : list;

      return {
        status: true,
        result: this._snake({
          user: profileUser,
          count: finalItems.length,
          media: finalItems,
        }),
      };
    } catch (e) {
      console.error("[Threads][ERR] download:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "threads",
  aliases: ["threads_meta", "barcelona"],
  description: "Threads Profile Stalker, Search & Media Downloader API (sumber: threads.com)",
  category: "download",
  example: "/api/download/threads/v16?action=stalk&q=instagram",
  required: ["action"],
  options: {
    action: ["stalk", "search", "post", "download"],
  },
  methods: ["GET", "POST"],
  path: "/api/download/threads/v16",
  async execute({ action, req, res, ...params }) {
    const valid = ["stalk", "search", "post", "download"];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new Threads({
      userAgent: params.user_agent || DEFAULT_USER_AGENT,
      language: params.language || "en-US,en;q=0.9",
    });

    try {
      let response;
      switch (action) {
        case "stalk":
          response = await api.stalk(params);
          break;
        case "search":
          response = await api.search(params);
          break;
        case "post":
          response = await api.post(params);
          break;
        case "download":
          response = await api.download(params);
          break;
        default:
          return res.status(400).json({
            status: false,
            error: `Action tidak valid: ${action}`,
            valid_actions: valid,
          });
      }

      if (response.status && (params.raw === true || params.raw === "true") && action === "download") {
        const idx = Number(params.index) || 0;
        const target = response.result?.media?.[idx];
        if (target?.url) {
          const mediaRes = await axios.get(target.url, {
            headers: { "user-agent": api.ua },
            responseType: "stream",
            timeout: 60_000,
          });
          res.setHeader(
            "Content-Type",
            mediaRes.headers["content-type"] || (target.kind === "video" ? "video/mp4" : "image/jpeg")
          );
          return mediaRes.data.pipe(res);
        }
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