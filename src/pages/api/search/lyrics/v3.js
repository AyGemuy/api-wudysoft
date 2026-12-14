import * as cfg from "@/config/api";
import axios from "axios";
import * as cheerio from "cheerio";
const proxyUrls = [`https://${cfg.DOMAIN_URL}/api/tools/web/html/v1?url=`];
class Lirik {
  constructor() {
    this.randomProxyUrl = proxyUrls[Math.floor(Math.random() * proxyUrls.length)];
  }
  async search(query) {
    try {
      const { data } = await axios.get(
        this.randomProxyUrl + encodeURIComponent(`https://www.lirikterjemahan.id/search?q=${encodeURIComponent(query)}`)
      );
      const $ = cheerio.load(data);
      return $(".blog-posts .hentry")
        .map(function (_, el) {
          return {
            title: $(el).find(".post-title a").text().trim(),
            url: $(el).find(".post-title a").attr("href"),
            snippet: $(el).find(".post-snippet").text().trim(),
            thumbnail: $(el).find(".post-thumbnail img, .post-thumbnail amp-img").attr("src") || "No image",
          };
        })
        .get();
    } catch (error) {
      console.error("Error fetching song list:", error);
      return [];
    }
  }
  async lyrics(url) {
    try {
      const { data } = await axios.get(this.randomProxyUrl + encodeURIComponent(url));
      const $ = cheerio.load(data);
      const title = $(".post-title").text().trim();
      const meaning = $("#arti-makna-lagu").next().text().trim();
      const lyricsSection = $("#lirik-lagu-dan-terjemahan")
        .nextAll("p")
        .map(function (_, el) {
          return $(el).text().trim();
        })
        .get();
      const lyrics = lyricsSection.join("\n");
      return {
        title: title,
        meaning: meaning,
        lyrics: lyrics,
      };
    } catch (error) {
      console.error("Error fetching lyrics:", error);
      return {
        lyrics: "",
      };
    }
  }
}
export default {
  name: "lyrics-v3",
  aliases: [],
  description: "Lyrics V3 (sumber: lirikterjemahan.id)",
  category: "search",
  example: "/api/search/lyrics/v3",
  required: [],
  optional: ["action", "query", "url"],
  options: { action: ["search", "lyrics"] },
  methods: ["GET", "POST"],
  path: "/api/search/lyrics/v3",
  async execute({ action, query, url, req, res }) {
    const lirik = new Lirik();
    try {
      switch (action) {
        case "search":
          if (!query) {
            return res.status(400).json({
              error: "Query parameter is required for search.",
            });
          }
          const songs = await lirik.search(query);
          return res.status(200).json({
            result: songs,
          });
        case "lyrics":
          if (!url) {
            return res.status(400).json({
              error: "URL parameter is required for lyrics.",
            });
          }
          const lyrics = await lirik.lyrics(url);
          return res.status(200).json({
            result: lyrics,
          });
        default:
          if (query) {
            const searchResults = await lirik.search(query);
            if (searchResults.length === 0) {
              return res.status(404).json({
                error: "No songs found.",
              });
            }
            const songLyrics = await lirik.lyrics(searchResults[0].url);
            return res.status(200).json({
              song: searchResults[0],
              lyrics: songLyrics,
            });
          }
          return res.status(400).json({
            error: "Invalid request. Provide an action, query, or URL.",
          });
      }
    } catch (error) {
      console.error("Error handling request:", error);
      res.status(500).json({
        error: "Internal Server Error.",
      });
    }
  },
};
