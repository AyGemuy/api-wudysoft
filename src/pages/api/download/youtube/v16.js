import axios from "axios";
import { ytId } from "@/utils/helper/youtube";

export default {
  name: "youtube-v16",
  aliases: [],
  description: "Youtube V16 (sumber: yt.tioo.eu.org)",
  category: "download",
  example: "/api/download/youtube/v16?id=1",
  required: ["id"],
  methods: ["GET", "POST"],
  path: "/api/download/youtube/v16",
  async execute({ url: id, req, res }) {
    if (!id) {
      return res.status(400).json({
        error: "Url YouTube tidak ditemukan",
      });
    }
    try {
      const { data: tokenData } = await axios.get("https://yt.tioo.eu.org/token", {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
          Referer: "https://yt.tioo.eu.org/",
        },
      });
      const { token } = tokenData;
      const { data: videoData } = await axios.get("https://yt.tioo.eu.org/youtube", {
        params: {
          url: `https://www.youtube.com/watch?v=${ytId(id)}`,
        },
        headers: {
          "Authorization-Token": token,
          "User-Agent":
            "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
          Referer: "https://yt.tioo.eu.org/",
        },
      });
      return res.status(200).json(videoData);
    } catch (error) {
      res.status(500).json({
        error: error.message,
      });
    }
  },
};
