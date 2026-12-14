import * as cheerio from "cheerio";
class TikTokIO {
  async download(videoUrl) {
    try {
      const response = await fetch("https://tiktokio.com/api/v1/tk-htmx", {
        method: "POST",
        headers: {
          "HX-Request": "true",
          "HX-Trigger": "search-btn",
          "HX-Target": "tiktok-parse-result",
          "HX-Current-URL": "https://tiktokio.com/id/",
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent":
            "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36",
          Referer: "https://tiktokio.com/id/",
        },
        body: new URLSearchParams({
          prefix: "dtGslxrcdcG9raW8uY29t",
          vid: videoUrl,
        }),
      });
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      const html = await response.text();
      const $ = cheerio.load(html);
      const results = $(".tk-down-link a")
        .map(function (_, el) {
          const $el = $(el);
          return {
            text: $el.text(),
            url: $el.attr("href"),
            quality: $el.text().includes("(HD)") ? "HD" : "Normal",
          };
        })
        .get()
        .filter(function (v) {
          return v.url.startsWith("https");
        });
      return {
        medias: results,
      };
    } catch (error) {
      console.error("Error in TikTokIO down:", error);
      throw error;
    }
  }
}
export default {
  name: "tiktok-v4",
  aliases: [],
  description: "Tiktok V4 (sumber: tiktokio.com)",
  category: "download",
  example: "/api/download/tiktok/v4?url=https%3A%2F%2Fexample.com",
  required: ["url"],
  methods: ["GET", "POST"],
  path: "/api/download/tiktok/v4",
  async execute({ url, req, res }) {
    if (!url) {
      return res.status(400).json({
        error: "URL parameter is required",
      });
    }
    try {
      const tiktokio = new TikTokIO();
      const data = await tiktokio.download(url);
      return res.status(200).json(data);
    } catch (error) {
      res.status(500).json({
        error: "Internal Server Error",
        message: error.message,
      });
    }
  },
};
