import axios from "axios";
class TikApi {
  constructor(opts = {}) {
    this.baseURL = opts.url || "https://apiv2.tik.porn";
    this.token = opts.token || null;
    this.cfg = {
      guest: "/auth/guest",
      video_recomendation: "/getvideorecomendation",
      video_info: "/getvideoinfo",
      videos_info: "/getvideosinfo",
      popular_videos: "/videos/popular",
      next_videos: "/getnextvideos",
      read_video: "/readvideo",
      share_video: "/sharevideo",
      recent_videos: "/getrecentvideos",
      best_slide: "/gethomepagebest",
      video_comments: "/getvideocomments",
      comment_replies: "/getcommentreplies",
      explore_page_data: "/getexplorepagedata",
      related_videos: "/getrelatedvideos",
      related_tag_videos: "/getrelatedtagvideos",
      initial_profile_related_videos: "/getinitialprofilerelatedvideos",
      profile_related_videos: "/getprofilerelatedvideos",
      user_rating_videos: "/getuserratingvideos",
      user_uploaded_videos: "/getuseruploadedvideos",
      user_following_data: "/getuserfollowingdata",
      user_by_slug: "/getuserbyslug",
      live_cams_by_slug: "/getlivecamsbyslug",
      live_cam_by_slug: "/getlivecambyslug",
      live_cam_3fold: "https://ratecams.tik.porn/feed/getindexed",
      live_cam_online: "https://ratecams.tik.porn/feed/getcam",
      top_pornstars: "/gettoppornstars",
      pornstar_by_slug: "/getpornstarbyslug",
      top_producers: "/gettopstudios",
      producer_by_slug: "/getproducerbyslug",
      action_list: "/getactionlist",
      top_actions: "/gettopactions",
      action_by_slug: "/getactionbyslug",
      tag_list: "/gettaglist",
      top_tags: "/gettoptags",
      tag_by_slug: "/gettagbyslug",
      metadata: "/getmetadata",
      following_info: "/getfollowinginfo",
      mentions_data: "/getmentionsdata",
      profile_faqs: "/getprofilefaqs",
      profile_schema_data: "/getprofileschemadata",
      initial_listing: "/getinitiallisting",
      listing_search: "/getlistingsearch",
    };
    this.headers = {
      origin: "https://tik.porn",
      referer: "https://tik.porn/",
      "user-agent":
        "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Mobile Safari/537.36",
      accept: "application/json",
      "accept-language": "id-ID",
      "content-type": "application/json",
      ...opts.headers,
    };
  }
  log(msg, type = "INFO") {
    const time = new Date().toLocaleTimeString();
    console.log(`[${time}] [${type}] ${msg}`);
  }
  async req({ method = "GET", path, data = null, params = null, headers = {} }) {
    if (!this.token && path !== this.cfg.guest) {
      this.log("Token missing, performing auto-guest auth...", "AUTH");
      await this.guest();
    }
    this.log(`${method} -> ${path}...`);
    try {
      const authHead = this.token
        ? {
            authorization: `Bearer ${this.token}`,
          }
        : {};
      const url = path.startsWith("http") ? path : `${this.baseURL}${path}`;
      const config = {
        method: method,
        url: url,
        headers: {
          ...this.headers,
          ...authHead,
          ...headers,
        },
        data: data || undefined,
        params: params || undefined,
      };
      const res = await axios(config);
      this.log(`Status: ${res?.status || 0}`, "OK");
      return res?.data;
    } catch (e) {
      const errMsg = e?.response?.data?.message || e?.message || "Unknown Error";
      this.log(errMsg, "ERR");
      return null;
    }
  }
  async guest(opts = {}) {
    const res = await this.req({
      method: "POST",
      path: this.cfg.guest,
      data: {
        withCredentials: true,
        ...opts,
      },
    });
    if (res?.accesstoken) {
      this.token = res.accesstoken;
      this.log("Guest Token Obtained", "AUTH");
    }
    return res;
  }
  async video_recomendation(params = {}) {
    return await this.req({
      method: "GET",
      path: this.cfg.video_recomendation,
      params: params,
    });
  }
  async video_info({ videoid, video_id, ...rest } = {}) {
    const id = videoid || video_id;
    if (!id) throw new Error("Parameter 'videoid' wajib diisi.");
    return await this.req({
      method: "GET",
      path: this.cfg.video_info,
      params: {
        videoid: id,
        ...rest,
      },
    });
  }
  async videos_info({ video_ids, ...rest } = {}) {
    if (!video_ids || (Array.isArray(video_ids) && !video_ids.length)) {
      throw new Error("Parameter 'video_ids' wajib diisi.");
    }
    return await this.req({
      method: "GET",
      path: this.cfg.videos_info,
      params: {
        video_ids: video_ids,
        ...rest,
      },
    });
  }
  async popular_videos(params = {}) {
    return await this.req({
      method: "GET",
      path: this.cfg.popular_videos,
      params: params,
    });
  }
  async next_videos({ amount = 12, filter = [], sfw = 0, ...rest } = {}) {
    return await this.req({
      method: "POST",
      path: this.cfg.next_videos,
      data: {
        amount: amount,
        filter: filter?.length ? filter : [1123732, 393646],
        sfw_mode: sfw,
        forcerand: false,
        first_chunk: false,
        ...rest,
      },
    });
  }
  async read_video({ video_id, videoid, ...rest } = {}) {
    const id = video_id || videoid;
    if (!id) throw new Error("Parameter 'video_id' wajib diisi.");
    return await this.req({
      method: "POST",
      path: this.cfg.read_video,
      data: {
        video_id: id,
        ...rest,
      },
    });
  }
  async share_video({ video_id, videoid, ...rest } = {}) {
    const id = video_id || videoid;
    if (!id) throw new Error("Parameter 'video_id' wajib diisi.");
    return await this.req({
      method: "POST",
      path: this.cfg.share_video,
      data: {
        video_id: id,
        ...rest,
      },
    });
  }
  async recent_videos(params = {}) {
    return await this.req({
      method: "GET",
      path: this.cfg.recent_videos,
      params: params,
    });
  }
  async best_slide(params = {}) {
    return await this.req({
      method: "GET",
      path: this.cfg.best_slide,
      params: params,
    });
  }
  async video_comments({ videoid, video_id, limit = 10, offset = 0, ...rest } = {}) {
    const id = videoid || video_id;
    if (!id) throw new Error("Parameter 'videoid' wajib diisi.");
    return await this.req({
      method: "GET",
      path: this.cfg.video_comments,
      params: {
        videoid: id,
        limit: limit,
        offset: offset,
        ...rest,
      },
    });
  }
  async comment_replies({ comment_id, limit = 10, ...rest } = {}) {
    if (!comment_id) throw new Error("Parameter 'comment_id' wajib diisi.");
    return await this.req({
      method: "GET",
      path: this.cfg.comment_replies,
      params: {
        comment_id: comment_id,
        limit: limit,
        ...rest,
      },
    });
  }
  async explore_page_data(params = {}) {
    return await this.req({
      method: "GET",
      path: this.cfg.explore_page_data,
      params: params,
    });
  }
  async related_videos({ videoid, video_id, ...rest } = {}) {
    const id = videoid || video_id;
    if (!id) throw new Error("Parameter 'videoid' wajib diisi.");
    return await this.req({
      method: "GET",
      path: this.cfg.related_videos,
      params: {
        videoid: id,
        ...rest,
      },
    });
  }
  async related_tag_videos({ tagid, tag_id, limit = 10, ...rest } = {}) {
    const id = tagid || tag_id;
    if (!id) throw new Error("Parameter 'tagid' wajib diisi.");
    return await this.req({
      method: "GET",
      path: this.cfg.related_tag_videos,
      params: {
        tagid: id,
        limit: limit,
        ...rest,
      },
    });
  }
  async initial_profile_related_videos(params = {}) {
    return await this.req({
      method: "GET",
      path: this.cfg.initial_profile_related_videos,
      params: params,
    });
  }
  async profile_related_videos(params = {}) {
    return await this.req({
      method: "GET",
      path: this.cfg.profile_related_videos,
      params: params,
    });
  }
  async user_rating_videos(params = {}) {
    return await this.req({
      method: "GET",
      path: this.cfg.user_rating_videos,
      params: params,
    });
  }
  async user_uploaded_videos({ user_id, userid, limit = 12, offset = 0, ...rest } = {}) {
    const id = user_id || userid;
    if (!id) throw new Error("Parameter 'user_id' wajib diisi.");
    return await this.req({
      method: "GET",
      path: this.cfg.user_uploaded_videos,
      params: {
        user_id: id,
        limit: limit,
        offset: offset,
        ...rest,
      },
    });
  }
  async user_following_data(params = {}) {
    return await this.req({
      method: "GET",
      path: this.cfg.user_following_data,
      params: params,
    });
  }
  async user_by_slug({ slug, ...rest } = {}) {
    if (!slug) throw new Error("Parameter 'slug' wajib diisi.");
    return await this.req({
      method: "GET",
      path: this.cfg.user_by_slug,
      params: {
        slug: slug,
        ...rest,
      },
    });
  }
  async live_cams_by_slug({ slug, ...rest } = {}) {
    if (!slug) throw new Error("Parameter 'slug' wajib diisi.");
    return await this.req({
      method: "GET",
      path: this.cfg.live_cams_by_slug,
      params: {
        slug: slug,
        ...rest,
      },
    });
  }
  async live_cam_by_slug({ slug, ...rest } = {}) {
    if (!slug) throw new Error("Parameter 'slug' wajib diisi.");
    return await this.req({
      method: "GET",
      path: this.cfg.live_cam_by_slug,
      params: {
        slug: slug,
        ...rest,
      },
    });
  }
  async live_cam_3fold(params = {}) {
    return await this.req({
      method: "GET",
      path: this.cfg.live_cam_3fold,
      params: params,
    });
  }
  async live_cam_online(params = {}) {
    return await this.req({
      method: "GET",
      path: this.cfg.live_cam_online,
      params: params,
    });
  }
  async top_pornstars(params = {}) {
    return await this.req({
      method: "GET",
      path: this.cfg.top_pornstars,
      params: params,
    });
  }
  async pornstar_by_slug({ slug, ...rest } = {}) {
    if (!slug) throw new Error("Parameter 'slug' wajib diisi.");
    return await this.req({
      method: "GET",
      path: this.cfg.pornstar_by_slug,
      params: {
        slug: slug,
        ...rest,
      },
    });
  }
  async top_producers(params = {}) {
    return await this.req({
      method: "GET",
      path: this.cfg.top_producers,
      params: params,
    });
  }
  async producer_by_slug({ slug, ...rest } = {}) {
    if (!slug) throw new Error("Parameter 'slug' wajib diisi.");
    return await this.req({
      method: "GET",
      path: this.cfg.producer_by_slug,
      params: {
        slug: slug,
        ...rest,
      },
    });
  }
  async action_list(params = {}) {
    return await this.req({
      method: "GET",
      path: this.cfg.action_list,
      params: params,
    });
  }
  async top_actions(params = {}) {
    return await this.req({
      method: "GET",
      path: this.cfg.top_actions,
      params: params,
    });
  }
  async action_by_slug({ slug, ...rest } = {}) {
    if (!slug) throw new Error("Parameter 'slug' wajib diisi.");
    return await this.req({
      method: "GET",
      path: this.cfg.action_by_slug,
      params: {
        slug: slug,
        ...rest,
      },
    });
  }
  async tag_list(params = {}) {
    return await this.req({
      method: "GET",
      path: this.cfg.tag_list,
      params: params,
    });
  }
  async top_tags(params = {}) {
    return await this.req({
      method: "GET",
      path: this.cfg.top_tags,
      params: params,
    });
  }
  async tag_by_slug({ slug, ...rest } = {}) {
    if (!slug) throw new Error("Parameter 'slug' wajib diisi.");
    return await this.req({
      method: "GET",
      path: this.cfg.tag_by_slug,
      params: {
        slug: slug,
        ...rest,
      },
    });
  }
  async metadata(params = {}) {
    return await this.req({
      method: "GET",
      path: this.cfg.metadata,
      params: params,
    });
  }
  async following_info(params = {}) {
    return await this.req({
      method: "GET",
      path: this.cfg.following_info,
      params: params,
    });
  }
  async mentions_data(params = {}) {
    return await this.req({
      method: "GET",
      path: this.cfg.mentions_data,
      params: params,
    });
  }
  async profile_faqs(params = {}) {
    return await this.req({
      method: "GET",
      path: this.cfg.profile_faqs,
      params: params,
    });
  }
  async profile_schema_data(params = {}) {
    return await this.req({
      method: "GET",
      path: this.cfg.profile_schema_data,
      params: params,
    });
  }
  async initial_listing(params = {}) {
    return await this.req({
      method: "GET",
      path: this.cfg.initial_listing,
      params: params,
    });
  }
  async listing_search({ q, query, ...rest } = {}) {
    const keyword = q || query;
    if (!keyword) throw new Error("Parameter 'q' wajib diisi.");
    return await this.req({
      method: "GET",
      path: this.cfg.listing_search,
      params: {
        q: keyword,
        ...rest,
      },
    });
  }
  async search({ s, q, query, ...rest } = {}) {
    const keyword = s || q || query || "";
    if (!keyword) throw new Error("Parameter 's', 'q', atau 'query' wajib diisi.");
    this.log(`Search Next.js -> "${keyword}"...`);
    try {
      const url = `https://tik.porn/?s=${encodeURIComponent(keyword)}`;
      const res = await axios.get(url, {
        headers: {
          ...this.headers,
          origin: "https://tik.porn",
          referer: `https://tik.porn/?s=${encodeURIComponent(keyword)}`,
          "x-nextjs-data": "1",
        },
        timeout: 3e4,
      });
      if (res.data && typeof res.data === "object" && res.data.pageProps) {
        return res.data;
      }
      if (typeof res.data === "string") {
        const match = res.data.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
        if (match) {
          const nextData = JSON.parse(match[1]);
          return nextData?.props || nextData;
        }
      }
      return (
        res.data || {
          error: "No data found.",
        }
      );
    } catch (e) {
      const errMsg = e?.response?.data?.message || e?.message || "Search failed";
      this.log(errMsg, "ERR");
      return {
        error: errMsg,
      };
    }
  }
}
export default {
  name: "tik-porn",
  aliases: [],
  description: "Tik Porn (sumber: apiv2.tik.porn)",
  category: "nsfw",
  example: "/api/nsfw/tik-porn?action=guest",
  required: ["action"],
  optional: [
    "s",
    "q",
    "query",
    "videoid",
    "video_id",
    "video_ids",
    "comment_id",
    "tagid",
    "tag_id",
    "user_id",
    "userid",
    "slug",
  ],
  options: {
    action: [
      "guest",
      "search",
      "listing_search",
      "video_info",
      "related_videos",
      "video_comments",
      "read_video",
      "share_video",
      "videos_info",
      "comment_replies",
      "related_tag_videos",
      "user_uploaded_videos",
      "user_by_slug",
      "pornstar_by_slug",
      "producer_by_slug",
      "tag_by_slug",
      "action_by_slug",
      "live_cams_by_slug",
      "live_cam_by_slug",
    ],
  },
  methods: ["GET", "POST"],
  path: "/api/nsfw/tik-porn",
  async execute({ action, req, res, ...params }) {
    const validActions = [
      "guest",
      "search",
      "video_recomendation",
      "video_info",
      "videos_info",
      "popular_videos",
      "next_videos",
      "read_video",
      "share_video",
      "recent_videos",
      "best_slide",
      "video_comments",
      "comment_replies",
      "explore_page_data",
      "related_videos",
      "related_tag_videos",
      "initial_profile_related_videos",
      "profile_related_videos",
      "user_rating_videos",
      "user_uploaded_videos",
      "user_following_data",
      "user_by_slug",
      "live_cams_by_slug",
      "live_cam_by_slug",
      "live_cam_3fold",
      "live_cam_online",
      "top_pornstars",
      "pornstar_by_slug",
      "top_producers",
      "producer_by_slug",
      "action_list",
      "top_actions",
      "action_by_slug",
      "tag_list",
      "top_tags",
      "tag_by_slug",
      "metadata",
      "following_info",
      "mentions_data",
      "profile_faqs",
      "profile_schema_data",
      "initial_listing",
      "listing_search",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        actions: validActions,
      });
    }
    const api = new TikApi();
    try {
      let response;
      switch (action) {
        case "guest":
          response = await api.guest(params);
          break;
        case "search":
          if (!params.s && !params.q && !params.query) {
            return res.status(400).json({
              status: false,
              error: "Parameter 's', 'q', atau 'query' wajib diisi untuk action 'search'.",
            });
          }
          response = await api.search(params);
          break;
        case "listing_search":
          if (!params.q && !params.query) {
            return res.status(400).json({
              status: false,
              error: "Parameter 'q' wajib diisi untuk action 'listing_search'.",
            });
          }
          response = await api.listing_search(params);
          break;
        case "video_info":
        case "related_videos":
        case "video_comments":
        case "read_video":
        case "share_video": {
          const id = params.videoid || params.video_id;
          if (!id) {
            return res.status(400).json({
              status: false,
              error: `Parameter 'videoid' atau 'video_id' wajib diisi untuk action '${action}'.`,
            });
          }
          response = await api[action]({
            videoid: id,
            video_id: id,
            ...params,
          });
          break;
        }
        case "videos_info":
          if (!params.video_ids) {
            return res.status(400).json({
              status: false,
              error: "Parameter 'video_ids' wajib diisi untuk action 'videos_info'.",
            });
          }
          response = await api.videos_info(params);
          break;
        case "comment_replies":
          if (!params.comment_id) {
            return res.status(400).json({
              status: false,
              error: "Parameter 'comment_id' wajib diisi untuk action 'comment_replies'.",
            });
          }
          response = await api.comment_replies(params);
          break;
        case "related_tag_videos":
          if (!params.tagid && !params.tag_id) {
            return res.status(400).json({
              status: false,
              error: "Parameter 'tagid' atau 'tag_id' wajib diisi untuk action 'related_tag_videos'.",
            });
          }
          response = await api.related_tag_videos(params);
          break;
        case "user_uploaded_videos":
          if (!params.user_id && !params.userid) {
            return res.status(400).json({
              status: false,
              error: "Parameter 'user_id' wajib diisi untuk action 'user_uploaded_videos'.",
            });
          }
          response = await api.user_uploaded_videos(params);
          break;
        case "user_by_slug":
        case "pornstar_by_slug":
        case "producer_by_slug":
        case "tag_by_slug":
        case "action_by_slug":
        case "live_cams_by_slug":
        case "live_cam_by_slug":
          if (!params.slug) {
            return res.status(400).json({
              status: false,
              error: `Parameter 'slug' wajib diisi untuk action '${action}'.`,
            });
          }
          response = await api[action](params);
          break;
        case "next_videos":
        case "popular_videos":
        case "recent_videos":
        case "best_slide":
        case "top_pornstars":
        case "top_producers":
        case "top_actions":
        case "top_tags":
        case "action_list":
        case "tag_list":
        case "metadata":
        case "following_info":
        case "mentions_data":
        case "profile_faqs":
        case "profile_schema_data":
        case "initial_listing":
        case "video_recomendation":
        case "explore_page_data":
        case "initial_profile_related_videos":
        case "profile_related_videos":
        case "user_rating_videos":
        case "user_following_data":
        case "live_cam_3fold":
        case "live_cam_online":
          response = await api[action](params);
          break;
        default:
          return res.status(400).json({
            status: false,
            error: `Action tidak valid: ${action}.`,
            valid_actions: validActions,
          });
      }
      return res.status(200).json(response);
    } catch (error) {
      console.error(`[FATAL ERROR] Kegagalan pada action '${action}':`, error);
      return res.status(500).json({
        status: false,
        error: error.message || "Terjadi kesalahan internal pada server.",
      });
    }
  },
};
