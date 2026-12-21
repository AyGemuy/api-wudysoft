import axios from "axios";
import * as cheerio from "cheerio";
import { url as PROXY } from "@/config/proxy";
const proxy = PROXY.url();
console.log("CORS proxy", proxy);
class IndoPorn {
  constructor() {
    this.baseUrl = "https://indoporn.mobi";
    this.proxyUrl = proxy;
    this.headers = {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
    };
  }
  _url(target) {
    return `${this.proxyUrl}${target}`;
  }
  _slug(url) {
    if (!url) return null;
    const clean = url.replace(this.baseUrl, "").replace(/^\/|\/$/g, "");
    return clean || null;
  }
  _actor(className) {
    const match = (className || "").match(/actors-([^\s"'\>]+)/);
    return match ? [match[1].replace(/-/g, " ")] : [];
  }
  _rate($el) {
    const raw =
      $el.find(".rating").text().trim() ||
      $el.find(".rating-value").text().trim() ||
      $el.find(".value").text().trim() ||
      null;
    return raw ? (raw.includes("%") ? raw : `${raw}%`) : null;
  }
  async home({ limit, detail, ...rest } = {}) {
    console.log("[LOG] Memproses halaman home...");
    try {
      const target = `${this.baseUrl}/`;
      const response = await axios.get(this._url(target), {
        headers: this.headers,
        ...rest,
      });
      const $ = cheerio.load(response?.data || "");
      let elements = $('.thumb-block.video-preview-item, [class*="thumb-block"]');
      const max = limit ? parseInt(limit) : null;
      if (max) elements = elements.slice(0, max);
      const initialVideos = elements
        .map(
          function (_, el) {
            const $el = $(el);
            const rawLink = $el.find("a").attr("href") || null;
            const finalLink = rawLink ? (rawLink.startsWith("http") ? rawLink : `${this.baseUrl}${rawLink}`) : null;
            return {
              title: $el.find(".title").text().trim() || null,
              slug: this._slug(finalLink),
              link: finalLink,
              thumbnail: $el.find(".video-main-thumb").attr("src") || $el.attr("data-main-thumb") || null,
              duration: $el.find(".duration").text().trim() || null,
              rating: this._rate($el),
              post_id: $el.attr("data-post-id") || $el.data("post-id") || null,
              actors: this._actor($el.attr("class")),
            };
          }.bind(this)
        )
        .get()
        .filter(function (v) {
          return v.title && v.link;
        });
      let finalVideos = [];
      if (detail === true || detail === "true") {
        console.log(`[LOG] Mengambil rincian detail secara berurutan untuk ${initialVideos.length} video...`);
        for (const video of initialVideos) {
          const det = await this.detail({
            url: video.link,
            ...rest,
          });
          if (det.status) {
            finalVideos.push(det.result);
          } else {
            finalVideos.push(video);
          }
        }
      } else {
        finalVideos = initialVideos;
      }
      console.log(`[LOG] Sukses mendapatkan ${finalVideos.length} video.`);
      return {
        status: true,
        result: finalVideos,
      };
    } catch (error) {
      console.error("[LOG ERROR] Gagal di fungsi home:", error?.message || null);
      return {
        status: false,
        result: error?.message || null,
      };
    }
  }
  async search({ query, limit, detail, ...rest }) {
    const q = query || "";
    console.log(`[LOG] Memproses pencarian kata kunci: "${q}"`);
    try {
      const target = `${this.baseUrl}/?s=${encodeURIComponent(q)}`;
      const response = await axios.get(this._url(target), {
        headers: this.headers,
        ...rest,
      });
      const $ = cheerio.load(response?.data || "");
      let elements = $('.thumb-block.video-preview-item, [class*="thumb-block"]');
      const max = limit ? parseInt(limit) : null;
      if (max) elements = elements.slice(0, max);
      const initialVideos = elements
        .map(
          function (_, el) {
            const $el = $(el);
            const rawLink = $el.find("a").attr("href") || null;
            const finalLink = rawLink ? (rawLink.startsWith("http") ? rawLink : `${this.baseUrl}${rawLink}`) : null;
            return {
              title: $el.find(".title").text().trim() || null,
              slug: this._slug(finalLink),
              link: finalLink,
              thumbnail: $el.find(".video-main-thumb").attr("src") || $el.attr("data-main-thumb") || null,
              duration: $el.find(".duration").text().trim() || null,
              rating: this._rate($el),
              post_id: $el.attr("data-post-id") || $el.data("post-id") || null,
              actors: this._actor($el.attr("class")),
            };
          }.bind(this)
        )
        .get()
        .filter(function (v) {
          return v.title && v.link;
        });
      let finalVideos = [];
      if (detail === true || detail === "true") {
        console.log(`[LOG] Mengambil rincian detail secara berurutan untuk ${initialVideos.length} video...`);
        for (const video of initialVideos) {
          const det = await this.detail({
            url: video.link,
            ...rest,
          });
          if (det.status) {
            finalVideos.push(det.result);
          } else {
            finalVideos.push(video);
          }
        }
      } else {
        finalVideos = initialVideos;
      }
      console.log(`[LOG] Sukses menemukan ${finalVideos.length} video.`);
      return {
        status: true,
        result: finalVideos,
      };
    } catch (error) {
      console.error("[LOG ERROR] Gagal di fungsi search:", error?.message || null);
      return {
        status: false,
        result: error?.message || null,
      };
    }
  }
  async detail({ url, ...rest }) {
    const targetUrl = url || "";
    console.log(`[LOG] Memproses detail URL/Slug: ${targetUrl}`);
    try {
      if (!targetUrl) throw new Error("URL atau Slug wajib disertakan.");
      const fullUrl = targetUrl.startsWith("http") ? targetUrl : `${this.baseUrl}/${targetUrl.replace(/^\//, "")}`;
      const response = await axios.get(this._url(fullUrl), {
        headers: this.headers,
        ...rest,
      });
      const $ = cheerio.load(response?.data || "");
      const categories = [];
      const actors = [];
      $(".video-tags .tags-list a.label").each(function (_, el) {
        const text = $(el).text().trim() || null;
        const href = $(el).attr("href") || "";
        if (text) {
          href.includes("/category/") ? categories.push(text) : href.includes("/actor/") ? actors.push(text) : null;
        }
      });
      const relatedVideos = $('.under-video-block .videos-list .thumb-block, .under-video-block [class*="thumb-block"]')
        .map(
          function (_, el) {
            const $el = $(el);
            const rawLink = $el.find("a").attr("href") || null;
            const finalLink = rawLink ? (rawLink.startsWith("http") ? rawLink : `${this.baseUrl}${rawLink}`) : null;
            return {
              title: $el.find(".title").text().trim() || null,
              slug: this._slug(finalLink),
              link: finalLink,
              thumbnail: $el.find(".video-main-thumb").attr("src") || $el.attr("data-main-thumb") || null,
              duration: $el.find(".duration").text().trim() || null,
              rating: this._rate($el),
              post_id: $el.attr("data-post-id") || $el.data("post-id") || null,
              actors: this._actor($el.attr("class")),
            };
          }.bind(this)
        )
        .get()
        .filter(function (v) {
          return v.title && v.link;
        });
      const details = {
        title: $('meta[itemprop="name"]').attr("content") || $("h1").text().trim() || null,
        slug: this._slug(fullUrl),
        link: fullUrl,
        description:
          $('meta[itemprop="description"]').attr("content") || $('meta[name="description"]').attr("content") || null,
        duration: $('meta[itemprop="duration"]').attr("content") || null,
        video_url:
          $('meta[itemprop="contentURL"]').attr("content") ||
          $('meta[itemprop="embedURL"]').attr("content") ||
          $(".responsive-player iframe").attr("src") ||
          $(".video-player iframe").attr("src") ||
          null,
        thumbnail:
          $('meta[property="og:image"]').attr("content") ||
          $('meta[itemprop="thumbnailUrl"]').attr("content") ||
          $(".video-main-thumb").attr("src") ||
          null,
        categories: categories,
        actors: actors,
        likes: parseInt($(".likes_count").text()) || 0,
        dislikes: parseInt($(".dislikes_count").text()) || 0,
        post_id: $("article").attr("id")?.replace("post-", "") || $("article").attr("data-post-id") || null,
        author: $('meta[itemprop="author"]').attr("content") || null,
        upload_date: $('meta[itemprop="uploadDate"]').attr("content") || null,
        related_videos: relatedVideos,
      };
      console.log(`[LOG] Sukses mendapatkan detail: "${details.title}"`);
      return {
        status: true,
        result: details,
      };
    } catch (error) {
      console.error("[LOG ERROR] Gagal di fungsi detail:", error?.message || null);
      return {
        status: false,
        result: error?.message || null,
      };
    }
  }
}
export default {
  name: "indo-porn",
  aliases: ["/api/nsfw/indoporn"],
  description: "Indoporn (sumber: indoporn.mobi)",
  category: "nsfw",
  example: "/api/nsfw/indo-porn?action=home",
  required: ["action"],
  optional: ["query", "url"],
  options: { action: ["home", "search", "detail"] },
  methods: ["GET", "POST"],
  path: "/api/nsfw/indo-porn",
  async execute({ action, req, res, ...params }) {
    const validActions = ["home", "search", "detail"];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: validActions,
        usage: {
          method: "GET / POST",
          examples: {
            home: "/indoporn?action=home&limit=5&detail=true",
            search: "/indoporn?action=search&query=asian&limit=2&detail=true",
            detail: "/indoporn?action=detail&url=slug-video-disini",
          },
        },
      });
    }
    if (!validActions.includes(action)) {
      return res.status(400).json({
        status: false,
        error: `Action tidak valid: '${action}'.`,
        valid_actions: validActions,
      });
    }
    const api = new IndoPorn();
    try {
      let response;
      switch (action) {
        case "home":
          response = await api.home(params);
          break;
        case "search":
          if (!params.query) {
            return res.status(400).json({
              status: false,
              error: "Parameter 'query' wajib diisi untuk action 'search'.",
            });
          }
          response = await api.search(params);
          break;
        case "detail":
          if (!params.url) {
            return res.status(400).json({
              status: false,
              error: "Parameter 'url' wajib diisi untuk action 'detail'.",
            });
          }
          response = await api.detail(params);
          break;
        default:
          return res.status(400).json({
            status: false,
            error: `Action tidak dikenali.`,
          });
      }
      if (!response) {
        return res.status(502).json({
          status: false,
          error: "Tidak ada respons dari scraper IndoPorn.",
        });
      }
      return res.status(200).json({
        action: action,
        ...response,
      });
    } catch (error) {
      console.error(`[FATAL ERROR] Kegagalan pada action '${action}':`, error);
      return res.status(500).json({
        status: false,
        message: "Terjadi kesalahan internal pada server.",
        error: error?.message || "Unknown Error",
      });
    }
  },
};
