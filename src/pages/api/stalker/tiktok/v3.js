import Tiktok from "tiktokapi-src";
class TikTokDownloader {
  async search(username) {
    try {
      const result = await Tiktok.StalkUser(username);
      return result;
    } catch (error) {
      throw new Error(`Search failed: ${error.message}`);
    }
  }
}
export default {
  name: "tiktok-v3",
  aliases: [],
  description: "Endpoint Tiktok V3",
  category: "stalker",
  example: "/api/stalker/tiktok/v3?username=Wudysoft",
  required: ["username"],
  methods: ["GET", "POST"],
  path: "/api/stalker/tiktok/v3",
  async execute({ username, req, res }) {
    if (!username) {
      return res.status(400).json({
        error: "username is required",
      });
    }
    try {
      const downloader = new TikTokDownloader();
      const result = await downloader.search(username);
      return res.status(200).json(result);
    } catch (error) {
      res.status(500).json({
        error: error.message,
      });
    }
  },
};
