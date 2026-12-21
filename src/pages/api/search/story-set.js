import axios from "axios";
import * as cheerio from "cheerio";
export default {
  name: "story-set",
  aliases: ["/api/search/storyset"],
  description: "Storyset (sumber: storyset.com)",
  category: "search",
  example: "/api/search/story-set?q=halo",
  required: ["q"],
  methods: ["GET", "POST"],
  path: "/api/search/story-set",
  async execute({ query: q, req, res }) {
    if (!q) {
      return res.status(400).json({
        error: "Paramenter 'query' is required",
      });
    }
    try {
      const response = await axios.get(`https://storyset.com/search?q=${encodeURIComponent(q)}`);
      const $ = cheerio.load(response.data);
      const thumbnailUrls = $('script[type="application/ld+json"]')
        .toArray()
        .map(function (element) {
          try {
            const jsonData = JSON.parse($(element).html());
            if (jsonData["@type"] === "ImageObject" && jsonData.thumbnailUrl) {
              return jsonData.thumbnailUrl;
            }
          } catch (error) {
            console.error("Error parsing JSON:", error);
          }
        })
        .filter(function (url) {
          return url;
        });
      return res.status(200).json({
        result: thumbnailUrls,
      });
    } catch (error) {
      console.error("Failed to fetch data from Storyset:", error.message);
      res.status(500).json({
        error: "Failed to fetch data from Storyset",
      });
    }
  },
};
