import axios from "axios";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36";

class Kick {
  constructor() {
    this.ua = UA;
    this.client = axios.create({
      timeout: 20_000,
      headers: { "User-Agent": this.ua, Accept: "application/json" },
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

  async _getJson(url) {
    try {
      const r = await this.client.get(url);
      if (r.status >= 200 && r.status < 300 && typeof r.data === "object") {
        return r.data;
      }
    } catch {}

    const { stdout } = await execFileAsync(
      "curl",
      ["-sL", "--max-time", "20", "-A", this.ua, "-H", "Accept: application/json", url],
      { maxBuffer: 20 * 1024 * 1024 }
    );
    return JSON.parse(stdout);
  }

  _slugOf(s) {
    return String(s || "")
      .trim()
      .replace(/^https?:\/\/(www\.)?kick\.com\//i, "")
      .split(/[/?#]/)[0]
      .toLowerCase();
  }

  _socialUrl(kind, v) {
    if (!v) return null;
    const s = String(v).trim().replace(/^@/, "");
    if (!s) return null;
    if (kind === "instagram") return `https://instagram.com/${s.replace(/\/$/, "")}`;
    if (kind === "twitter") return `https://x.com/${s}`;
    if (kind === "youtube") return s.startsWith("http") ? s : `https://youtube.com/${s}`;
    if (kind === "tiktok") return `https://tiktok.com/@${s}`;
    if (kind === "facebook") return `https://facebook.com/${s}`;
    return s;
  }

  _mapClip(c) {
    return {
      id: c.id || null,
      title: c.title || null,
      views: c.views ?? c.view_count ?? null,
      likes: c.likes ?? c.likes_count ?? null,
      duration: c.duration ?? null,
      createdAt: c.created_at || null,
      category: c.category?.name || null,
      creator: c.creator?.username || null,
      thumbnail: c.thumbnail_url || null,
      videoUrl: c.video_url || c.clip_url || null,
      clipUrl: c.channel?.slug && c.id ? `https://kick.com/${c.channel.slug}/clips/${c.id}` : null,
    };
  }

  _mapVideo(v) {
    return {
      id: v.id || null,
      title: v.session_title || null,
      startTime: v.start_time || v.created_at || null,
      duration: v.duration ? Math.round(v.duration / 1000) : null,
      views: v.views ?? null,
      viewerCount: v.viewer_count ?? null,
      language: v.language || null,
      isLive: Boolean(v.is_live),
      thumbnail: v.thumbnail?.src || null,
      videoUrl: v.source || null,
      vodUrl: v.slug ? `https://kick.com/video/${v.slug}` : null,
    };
  }

  async stalk({ username = "", user = "", slug = "", url = "", q = "" } = {}) {
    console.log("[Kick] Menjalankan 'stalk'...");
    try {
      const target = this._slugOf(url || username || user || slug || q);
      if (!target) throw new Error("Parameter 'username' (atau 'slug'/'url') wajib diisi.");

      const ch = await this._getJson(`https://kick.com/api/v2/channels/${encodeURIComponent(target)}`);
      if (!ch || !ch.slug) throw new Error(`Channel Kick tidak ditemukan: ${target}`);

      const [videos, clips] = await Promise.all([
        this._getJson(`https://kick.com/api/v2/channels/${target}/videos`).catch(() => []),
        this._getJson(`https://kick.com/api/v2/channels/${target}/clips?cursor=0&sort=view`).catch(() => ({ clips: [] })),
      ]);

      const vids = Array.isArray(videos) ? videos : [];
      const clipList = (clips.clips || []).map((c) => this._mapClip(c));
      const live = ch.livestream || null;
      const lastVideo = vids[0] ? this._mapVideo(vids[0]) : null;
      const u = ch.user || {};

      return {
        status: true,
        result: this._snake({
          source: "kick.com/api/v2",
          name: u.username || ch.slug,
          username: ch.slug,
          id: ch.id,
          userId: ch.user_id,
          thumbnail: live?.thumbnail?.src || lastVideo?.thumbnail || ch.banner_image?.url || null,
          profileUrl: u.profile_pic || null,
          banner: ch.banner_image?.url || null,
          followers: Number(ch.followers_count) || null,
          verified: Boolean(ch.verified),
          banned: Boolean(ch.is_banned),
          isLive: Boolean(live),
          lastLive: live ? live.start_time || live.created_at || null : lastVideo?.startTime || null,
          liveTitle: live?.session_title || null,
          liveViewers: live?.viewer_count ?? null,
          playbackUrl: live ? ch.playback_url || null : null,
          videoCount: vids.length,
          clipCount: clipList.length,
          bio: u.bio || null,
          socials: {
            instagram: this._socialUrl("instagram", u.instagram),
            twitter: this._socialUrl("twitter", u.twitter),
            youtube: this._socialUrl("youtube", u.youtube),
            discord: this._socialUrl("discord", u.discord),
            tiktok: this._socialUrl("tiktok", u.tiktok),
            facebook: this._socialUrl("facebook", u.facebook),
          },
          popularClip: clipList[0] || null,
          latestVideo: lastVideo,
          channelUrl: `https://kick.com/${ch.slug}`,
        }),
      };
    } catch (e) {
      console.error("[Kick][ERR] stalk:", e.message);
      return { status: false, result: e.message };
    }
  }

  async clips({ username = "", user = "", slug = "", url = "", q = "", count = 10 } = {}) {
    console.log("[Kick] Menjalankan 'clips'...");
    try {
      const target = this._slugOf(url || username || user || slug || q);
      if (!target) throw new Error("Parameter 'username' wajib diisi.");
      const cnt = Math.max(1, Math.min(50, Number(count) || 10));
      const d = await this._getJson(`https://kick.com/api/v2/channels/${target}/clips?cursor=0&sort=view`);
      const list = d.clips || [];
      return {
        status: true,
        result: this._snake({
          username: target,
          total: list.length,
          clips: list.slice(0, cnt).map((c) => this._mapClip(c)),
        }),
      };
    } catch (e) {
      console.error("[Kick][ERR] clips:", e.message);
      return { status: false, result: e.message };
    }
  }

  async videos({ username = "", user = "", slug = "", url = "", q = "", count = 10 } = {}) {
    console.log("[Kick] Menjalankan 'videos'...");
    try {
      const target = this._slugOf(url || username || user || slug || q);
      if (!target) throw new Error("Parameter 'username' wajib diisi.");
      const cnt = Math.max(1, Math.min(50, Number(count) || 10));
      const d = await this._getJson(`https://kick.com/api/v2/channels/${target}/videos`);
      const list = Array.isArray(d) ? d : [];
      return {
        status: true,
        result: this._snake({
          username: target,
          total: list.length,
          videos: list.slice(0, cnt).map((v) => this._mapVideo(v)),
        }),
      };
    } catch (e) {
      console.error("[Kick][ERR] videos:", e.message);
      return { status: false, result: e.message };
    }
  }

  async search({ q = "", query = "", count = 10 } = {}) {
    console.log("[Kick] Menjalankan 'search'...");
    try {
      const kw = String(q || query || "").trim();
      if (!kw) throw new Error("Parameter 'q' wajib diisi.");
      const cnt = Math.max(1, Math.min(50, Number(count) || 10));
      const d = await this._getJson(`https://kick.com/api/search?searched_word=${encodeURIComponent(kw)}`);
      const list = (d.channels || []).slice(0, cnt).map((c) => ({
        name: c.user?.username || c.slug,
        username: c.slug,
        profileUrl: c.user?.profilePic || c.user?.profile_pic || null,
        followers: Number(c.followers_count ?? c.followersCount) || null,
        isLive: Boolean(c.isLive ?? c.livestream),
        verified: Boolean(c.verified),
        channelUrl: `https://kick.com/${c.slug}`,
      }));
      return {
        status: true,
        result: this._snake({ query: kw, total: list.length, channels: list }),
      };
    } catch (e) {
      console.error("[Kick][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async download({ url = "", id = "", q = "" } = {}) {
    console.log("[Kick] Menjalankan 'download'...");
    try {
      const s = String(url || id || q || "").trim();
      if (!s) throw new Error("Parameter 'url' clip Kick wajib diisi.");

      const clipMatch = s.match(/clip_[A-Za-z0-9]+/);
      let mediaUrl = null;
      let clipId = "kick";

      if (/^https?:\/\//.test(s) && /\.(m3u8|mp4)(\?|$)/.test(s)) {
        mediaUrl = s;
        clipId = clipMatch ? clipMatch[0] : "media";
      } else if (clipMatch) {
        clipId = clipMatch[0];
        const parts = s.replace(/^https?:\/\/(www\.)?kick\.com\//i, "").split("/");
        const slug = this._slugOf(parts[0]);
        const d = await this._getJson(`https://kick.com/api/v2/channels/${slug}/clips?cursor=0&sort=view`);
        const found = (d.clips || []).find((c) => c.id === clipId);
        mediaUrl = found ? found.video_url || found.clip_url : null;
        if (!mediaUrl) throw new Error("Clip tidak ketemu di daftar populer channel tersebut.");
      } else {
        throw new Error("Kirim link clip kick.com/<user>/clips/clip_xxx atau link m3u8/mp4 langsung.");
      }

      return {
        status: true,
        result: this._snake({ id: clipId, videoUrl: mediaUrl }),
      };
    } catch (e) {
      console.error("[Kick][ERR] download:", e.message);
      return { status: false, result: e.message };
    }
  }

  async status() {
    let code = null;
    try {
      const { stdout } = await execFileAsync("curl", [
        "-s", "-o", "/dev/null", "-w", "%{http_code}", "--max-time", "15", "-A", this.ua,
        "https://kick.com/api/v1/categories",
      ]);
      code = Number(stdout) || null;
    } catch {}
    return { status: code === 200, result: { api: "kick.com/api", http: code } };
  }

  async version() {
    try {
      const d = await this._getJson("https://itunes.apple.com/lookup?bundleId=com.kick.mobile");
      return {
        status: true,
        result: { app: "Kick", package: "com.kick.mobile", version: d.results?.[0]?.version || null },
      };
    } catch (e) {
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "kick",
  aliases: ["kick_tv"],
  description: "Kick Livestreaming Channel Stalker, Clips, VODs & Search API (sumber: kick.com/api)",
  category: "stalker",
  example: "/api/stalker/kick?action=stalk&q=xqc",
  required: ["action"],
  options: {
    action: ["stalk", "clips", "videos", "search", "download", "status", "version"],
  },
  methods: ["GET", "POST"],
  path: "/api/stalker/kick",
  async execute({ action, req, res, ...params }) {
    const valid = ["stalk", "clips", "videos", "search", "download", "status", "version"];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new Kick();
    try {
      let response;
      switch (action) {
        case "stalk":
          response = await api.stalk(params);
          break;
        case "clips":
          response = await api.clips(params);
          break;
        case "videos":
          response = await api.videos(params);
          break;
        case "search":
          response = await api.search(params);
          break;
        case "download":
          response = await api.download(params);
          break;
        case "status":
          response = await api.status();
          break;
        case "version":
          response = await api.version();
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