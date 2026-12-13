import * as cfg from "@/config/api";
export default {
  name: "youtube-v3",
  aliases: [],
  description: "Endpoint Youtube V3",
  category: "search",
  example: "/api/search/youtube/v3",
  required: [],
  optional: ["query", "limit"],
  methods: ["GET", "POST"],
  path: "/api/search/youtube/v3",
  async execute({ query, limit, req, res }) {
    const searchQuery = encodeURIComponent(query || "Hello");
    const searchLimit = limit ? parseInt(limit) : 5;
    try {
      const response = await fetch(`https://${cfg.DOMAIN_KOYEB}/ytdl/search?query=${searchQuery}&limit=${searchLimit}`);
      const data = await response.json();
      if (data) {
        return res.status(200).json(data);
      } else {
        res.status(404).json({
          error: "No results found.",
        });
      }
    } catch (error) {
      res.status(500).json({
        error: "Something went wrong while fetching data.",
      });
    }
  },
};
