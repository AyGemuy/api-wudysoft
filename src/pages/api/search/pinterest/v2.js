import axios from "axios";

const WWW = "https://www.pinterest.com";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

class Pinterest {
  constructor() {
    this.base = WWW;
    this.ua = UA;
    this.client = axios.create({
      baseURL: this.base,
      timeout: 20_000,
      headers: {
        "user-agent": this.ua,
        accept: "application/json, text/javascript, */*; q=0.01",
        "accept-language": "en-US,en;q=0.9",
        "x-requested-with": "XMLHttpRequest",
        "x-pinterest-appstate": "active",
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

  async _resource(name, options, sourceUrl, handler) {
    const data = encodeURIComponent(JSON.stringify({ options, context: {} }));
    const url = `/resource/${name}/get/?source_url=${encodeURIComponent(sourceUrl)}&data=${data}`;
    const res = await this.client.get(url, {
      headers: {
        referer: `${this.base}${sourceUrl}`,
        "x-pinterest-source-url": sourceUrl,
        "x-pinterest-pws-handler": handler,
      },
    });
    const body = res.data && typeof res.data === "object" ? res.data : null;
    const rr = body?.resource_response;
    if (res.status >= 400 || !rr || rr.error) {
      throw new Error(rr?.error?.message || `Pinterest HTTP ${res.status}`);
    }
    return rr;
  }

  _bestVideo(videoList) {
    const variants = Object.entries(videoList || {}).map(([key, v]) => ({ key, ...v }));
    const mp4 = variants
      .filter((v) => v.url?.endsWith(".mp4"))
      .sort((a, b) => b.width * b.height - a.width * a.height);
    const chosen = mp4[0] || variants.find((v) => v.url?.endsWith(".m3u8")) || variants[0] || null;
    return (
      chosen && {
        type: chosen.url.endsWith(".mp4") ? "video" : "hls",
        url: chosen.url,
        width: chosen.width || null,
        height: chosen.height || null,
        duration: chosen.duration || null,
        thumbnail: chosen.thumbnail || null,
        captions: chosen.captions_urls || null,
      }
    );
  }

  _mediaOf(pin) {
    const media = [];
    if (pin.carousel_data?.carousel_slots?.length) {
      for (const slot of pin.carousel_data.carousel_slots) {
        if (slot.videos?.video_list) {
          media.push(this._bestVideo(slot.videos.video_list));
        } else if (slot.images?.["736x"]) {
          media.push({
            type: "image",
            url: slot.images["736x"].url.replace("/736x/", "/originals/"),
            fallback: slot.images["736x"].url,
            width: slot.images["736x"].width,
            height: slot.images["736x"].height,
          });
        }
      }
      return media.filter(Boolean);
    }

    if (pin.story_pin_data?.pages?.length) {
      for (const page of pin.story_pin_data.pages) {
        for (const block of page.blocks || []) {
          if (block.block_type === 3 && block.video?.video_list) {
            media.push(this._bestVideo(block.video.video_list));
          }
          if (block.block_type === 2 && block.image?.images) {
            const imgs = block.image.images;
            media.push({
              type: "image",
              url: imgs["736x"]?.url || imgs.originals?.url,
              original: imgs.originals?.url || null,
              width: imgs["736x"]?.width || null,
              height: imgs["736x"]?.height || null,
            });
          }
        }
      }
      if (media.length) return media.filter(Boolean);
    }

    if (pin.videos?.video_list) media.push(this._bestVideo(pin.videos.video_list));
    if (pin.images?.orig) {
      media.push({
        type: pin.embed?.type === "gif" || pin.images.orig.url.endsWith(".gif") ? "gif" : "image",
        url: pin.images.orig.url,
        width: pin.images.orig.width || null,
        height: pin.images.orig.height || null,
      });
    }
    return media.filter(Boolean);
  }

  _kindOf(pin) {
    if (pin.carousel_data) return "carousel";
    if (pin.story_pin_data) return "story";
    if (pin.videos) return "video";
    if (pin.embed?.type === "gif" || pin.images?.orig?.url?.endsWith(".gif")) return "gif";
    return "image";
  }

  _cleanPin(pin) {
    return {
      id: pin.id,
      kind: this._kindOf(pin),
      title: pin.title || pin.grid_title || null,
      description: pin.description || null,
      link: pin.link || null,
      domain: pin.domain || null,
      createdAt: pin.created_at || null,
      saves: pin.aggregated_pin_data?.aggregated_stats?.saves ?? pin.repin_count ?? null,
      comments: pin.comment_count ?? null,
      pinner: pin.pinner ? { username: pin.pinner.username, fullName: pin.pinner.full_name || null } : null,
      board: pin.board ? { id: pin.board.id, name: pin.board.name, url: pin.board.url } : null,
      cover: pin.images?.orig?.url || pin.images?.["736x"]?.url || null,
      media: this._mediaOf(pin),
      url: /^\d+$/.test(String(pin.id)) ? `${this.base}/pin/${pin.id}/` : null,
    };
  }

  async _pinIdOf(input) {
    const text = String(input || "").trim();
    const match = text.match(/\/pin\/(?:[^/]*--)?(\d{6,})/) || text.match(/^(\d{6,})$/);
    if (match) return match[1];

    if (/pin\.it\//.test(text)) {
      const targetUrl = text.startsWith("http") ? text : `https://${text}`;
      const res = await axios.get(targetUrl, {
        headers: { "user-agent": this.ua },
        maxRedirects: 5,
        timeout: 20_000,
        validateStatus: () => true,
      });
      const finalUrl = res.request?.res?.responseUrl || res.headers?.location || "";
      const finalMatch = finalUrl.match(/\/pin\/(?:[^/]*--)?(\d{6,})/);
      if (finalMatch) return finalMatch[1];

      const bodyMatch = String(res.data || "").match(/\/pin\/(?:[^/]*--)?(\d{6,})/);
      if (bodyMatch) return bodyMatch[1];
    }

    throw new Error("Pin ID tidak ditemukan dari input tersebut.");
  }

  async _searchScope(query, scope, { limit = 25, bookmark = null } = {}) {
    const lim = Math.min(Number(limit) || 25, 25);
    const options = { query, scope, page_size: lim };
    if (bookmark) options.bookmarks = [bookmark];
    const src = `/search/${scope}/?q=${encodeURIComponent(query)}`;
    const rr = await this._resource("BaseSearchResource", options, src, "www/search/[scope].js");
    const results = (rr.data?.results || []).filter((p) => p.type === "pin" && (p.images || p.videos));
    return {
      query,
      scope,
      bookmark: rr.bookmark || null,
      results: results.slice(0, lim).map((p) => this._cleanPin(p)),
    };
  }

  async searchPins({ query = "", q = "", keyword = "", limit = 25, bookmark = null } = {}) {
    console.log("[Pinterest] Menjalankan 'search'...");
    try {
      const kw = String(query || q || keyword || "").trim();
      if (!kw) throw new Error("Parameter 'q' (atau 'query') wajib diisi.");
      const data = await this._searchScope(kw, "pins", { limit, bookmark });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[Pinterest][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async searchVideos({ query = "", q = "", keyword = "", limit = 25, bookmark = null } = {}) {
    console.log("[Pinterest] Menjalankan 'videos'...");
    try {
      const kw = String(query || q || keyword || "").trim();
      if (!kw) throw new Error("Parameter 'q' (atau 'query') wajib diisi.");
      const data = await this._searchScope(kw, "videos", { limit, bookmark });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[Pinterest][ERR] videos:", e.message);
      return { status: false, result: e.message };
    }
  }

  async searchGifs({ query = "", q = "", keyword = "", limit = 10 } = {}) {
    console.log("[Pinterest] Menjalankan 'gifs'...");
    try {
      const kw = String(query || q || keyword || "").trim();
      if (!kw) throw new Error("Parameter 'q' (atau 'query') wajib diisi.");
      const lim = Number(limit) || 10;
      const found = [];
      let bookmark = null;

      for (let page = 0; page < 4 && found.length < lim; page++) {
        const res = await this._searchScope(`${kw} gif`, "pins", { limit: 25, bookmark });
        found.push(...res.results.filter((p) => p.kind === "gif"));
        bookmark = res.bookmark;
        if (!bookmark || bookmark === "-end-") break;
      }

      return {
        status: true,
        result: this._snake({ query: kw, results: found.slice(0, lim) }),
      };
    } catch (e) {
      console.error("[Pinterest][ERR] gifs:", e.message);
      return { status: false, result: e.message };
    }
  }

  async downloadPin({ url = "", id = "", pin = "", input = "" } = {}) {
    console.log("[Pinterest] Menjalankan 'download'...");
    try {
      const raw = String(url || id || pin || input || "").trim();
      if (!raw) throw new Error("Parameter 'url' atau 'id' pin wajib diisi.");
      const pinId = await this._pinIdOf(raw);
      const rr = await this._resource(
        "PinResource",
        {
          id: pinId,
          field_set_key: "unauth_react_main_pin",
          add_connection_type: false,
          exclude_collection_pin: true,
          fetch_pin_join_by_default: true,
        },
        `/pin/${pinId}/`,
        "www/pin/[id].js"
      );
      return { status: true, result: this._snake(this._cleanPin(rr.data)) };
    } catch (e) {
      console.error("[Pinterest][ERR] download:", e.message);
      return { status: false, result: e.message };
    }
  }

  async stalkAccount({ username = "", user = "", q = "" } = {}) {
    console.log("[Pinterest] Menjalankan 'stalk'...");
    try {
      const raw = String(username || user || q || "").trim();
      if (!raw) throw new Error("Parameter 'username' wajib diisi.");
      const name = raw.replace(/^@/, "").replace(/\/$/, "");
      const src = `/${name}/`;

      const [userRes, boardsRes, pinsRes] = await Promise.all([
        this._resource("UserResource", { username: name, field_set_key: "profile" }, src, "www/[username].js"),
        this._resource("BoardsFeedResource", { username: name, page_size: 25 }, src, "www/[username]/_boards.js"),
        this._resource(
          "UserPinsResource",
          {
            username: name,
            field_set_key: "grid_item",
            is_own_profile_pins: false,
            page_size: 25,
            gated: false,
          },
          src,
          "www/[username].js"
        ),
      ]);

      const u = userRes.data;
      return {
        status: true,
        result: this._snake({
          id: u.id || null,
          username: u.username,
          fullName: u.full_name || null,
          about: u.about || null,
          avatar: u.image_xlarge_url || u.image_medium_url || null,
          website: u.website_url || null,
          followers: u.follower_count ?? null,
          following: u.following_count ?? null,
          pinCount: u.pin_count ?? null,
          boardCount: u.board_count ?? null,
          profileViews: u.profile_views ?? null,
          createdAt: u.created_at || null,
          isPrivate: u.is_private_profile ?? null,
          boards: (boardsRes.data || [])
            .filter((b) => b.type === "board")
            .map((b) => ({
              id: b.id,
              name: b.name,
              url: b.url,
              pinCount: b.pin_count ?? null,
              followers: b.follower_count ?? null,
              description: b.description || null,
            })),
          pins: (pinsRes.data || []).filter((p) => p.type === "pin").map((p) => this._cleanPin(p)),
          followersList: null,
          followingList: null,
          note: "Daftar followers/following butuh login di web; counts di atas live anon.",
        }),
      };
    } catch (e) {
      console.error("[Pinterest][ERR] stalk:", e.message);
      return { status: false, result: e.message };
    }
  }

  async boardPins({ board_id = "", boardId = "", board_url = "", boardUrl = "", limit = 25, bookmark = null } = {}) {
    console.log("[Pinterest] Menjalankan 'board'...");
    try {
      const bId = String(board_id || boardId || "").trim();
      const bUrl = String(board_url || boardUrl || "").trim();
      if (!bId || !bUrl) {
        throw new Error("Parameter 'board_id' dan 'board_url' (misal: /user/board/) wajib diisi.");
      }

      const options = {
        board_id: bId,
        board_url: bUrl,
        field_set_key: "react_grid_pin",
        filter_section_pins: false,
        sort: "default",
        layout: "default",
        page_size: Math.min(Number(limit) || 25, 25),
        gated: false,
      };
      if (bookmark) options.bookmarks = [bookmark];

      const rr = await this._resource("BoardFeedResource", options, bUrl, "www/[username]/[slug].js");
      return {
        status: true,
        result: this._snake({
          bookmark: rr.bookmark || rr.options?.bookmarks?.[0] || null,
          results: (rr.data || []).filter((p) => p.type === "pin").map((p) => this._cleanPin(p)),
        }),
      };
    } catch (e) {
      console.error("[Pinterest][ERR] board:", e.message);
      return { status: false, result: e.message };
    }
  }

  async visualSearch({ url = "", id = "", pin = "", input = "", crop = null, x = 0, y = 0, w = 1, h = 1 } = {}) {
    console.log("[Pinterest] Menjalankan 'visual'...");
    try {
      const raw = String(url || id || pin || input || "").trim();
      if (!raw) throw new Error("Parameter 'url' atau 'id' pin wajib diisi.");
      const pinId = await this._pinIdOf(raw);

      let cropObj = { x: Number(x) || 0, y: Number(y) || 0, w: Number(w) || 1, h: Number(h) || 1 };
      if (crop) {
        cropObj = typeof crop === "string" ? JSON.parse(crop) : crop;
      }

      const rr = await this._resource(
        "ApiResource",
        {
          url: `/v3/visual_search/flashlight/pin/${pinId}/`,
          data: { query_pin: pinId, ...cropObj, request_source: 9 },
        },
        `/pin/${pinId}/visual-search/`,
        "www/pin/[id]/visual-search.js"
      );

      return {
        status: true,
        result: this._snake({
          pinId,
          bookmark: rr.bookmark || null,
          results: (rr.data || []).map((p) => ({
            id: p.id,
            title: p.title || null,
            description: p.description || null,
            saves: p.repin_count ?? null,
            image: p.image_large_url || p.image_medium_url || null,
            link: p.link || null,
          })),
        }),
      };
    } catch (e) {
      console.error("[Pinterest][ERR] visual:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "pinterest",
  aliases: ["/api/downloader/pin","/api/downloader/pindl","/api/downloader/pinterest"],
  description: "Pinterest Search, Download Pin, Stalk & Visual Search (sumber: pinterest.com)",
  category: "search",
  example: "/api/search/pinterest/v2?action=search&q=cat&limit=10",
  required: ["action"],
  options: {
    action: ["search", "videos", "gifs", "download", "stalk", "board", "visual"],
  },
  methods: ["GET", "POST"],
  path: "/api/search/pinterest/v2",
  async execute({ action, req, res, ...params }) {
    const valid = ["search", "videos", "gifs", "download", "stalk", "board", "visual"];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new Pinterest();
    try {
      let response;
      switch (action) {
        case "search":
        case "pins":
          response = await api.searchPins(params);
          break;
        case "videos":
          response = await api.searchVideos(params);
          break;
        case "gifs":
          response = await api.searchGifs(params);
          break;
        case "download":
        case "pin":
          response = await api.downloadPin(params);
          break;
        case "stalk":
        case "user":
          response = await api.stalkAccount(params);
          break;
        case "board":
          response = await api.boardPins(params);
          break;
        case "visual":
          response = await api.visualSearch(params);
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