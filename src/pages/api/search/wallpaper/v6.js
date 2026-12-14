import axios from "axios";
import * as cheerio from "cheerio";
export default {
  name: "wallpaper-v6",
  aliases: [],
  description: "Wallpaper V6 (sumber: shutterstock.com)",
  category: "search",
  example: "/api/search/wallpaper/v6?query=halo",
  required: ["query"],
  methods: ["GET", "POST"],
  path: "/api/search/wallpaper/v6",
  async execute({ query, req, res }) {
    if (!query) {
      return res.status(400).json({
        error: "Paramenter 'query' is required",
      });
    }
    try {
      const response = await axios.get(`https://www.shutterstock.com/search/${encodeURIComponent(query)}`, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8",
        },
      });
      const $ = cheerio.load(response.data);
      const results = [
        ...new Set(
          [...$.html().matchAll(/https?:\/\/(image|www)\.shutterstock\.com\/([^"]+)/gim)]
            .map(function (match) {
              return match[0];
            })
            .filter(function (url) {
              return /\.(jpe?g|png)$/gi.test(url);
            })
        ),
      ];
      return res.status(200).json({
        result: results,
      });
    } catch (error) {
      console.error("Failed to fetch wallpapers:", error.message);
      res.status(500).json({
        error: "Failed to fetch wallpapers",
      });
    }
  },
};
