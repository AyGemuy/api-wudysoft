import axios from "axios";
import * as cheerio from "cheerio";
export default {
  name: "wallpaper-v7",
  aliases: [],
  description: "Wallpaper V7 (sumber: wallpapers.com)",
  category: "search",
  example: "/api/search/wallpaper/v7?query=halo",
  required: ["query"],
  optional: ["page"],
  methods: ["GET", "POST"],
  path: "/api/search/wallpaper/v7",
  async execute({ query, page = 1, req, res }) {
    if (!query) {
      return res.status(400).json({
        error: "Paramenter 'query' is required",
      });
    }
    try {
      const url = `https://wallpapers.com/search/${encodeURIComponent(query)}?p=${page}`;
      const { data } = await axios.get(url);
      const $ = cheerio.load(data);
      const baseUrl = "https://wallpapers.com";
      const results = $(".content-card")
        .map(function (_, el) {
          const image = $(el).find("img").attr("data-src");
          if (!image) return null;
          return {
            title: $(el).find("figure").attr("data-title") || "",
            link: $(el).find("a").attr("href") || "",
            image: `${baseUrl}${image}`,
            description: $(el).find("figure").attr("data-desc") || "",
          };
        })
        .get()
        .filter(function (item) {
          return item;
        });
      return res.status(200).json({
        result: results,
      });
    } catch (e) {
      console.error("Failed to fetch wallpapers:", e.message);
      res.status(500).json({
        error: "Failed to fetch wallpapers",
      });
    }
  },
};
