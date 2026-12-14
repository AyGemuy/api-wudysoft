import * as cfg from "@/config/api";
import { ytId } from "@/utils/helper/youtube";

async function YTDL(url) {
  try {
    const id = ytId(url);
    if (!id) throw new Error("Invalid YouTube URL");
    const apiUrl = `https://${cfg.DOMAIN_KOYEB}/ytdl/v1?id=${id}`;
    const response = await fetch(apiUrl);
    if (!response.ok) throw new Error("YTDL API request failed");
    return await response.json();
  } catch (error) {
    throw new Error(`YTDL Fetch Error: ${error.message}`);
  }
}
export default {
  name: "youtube-v12",
  aliases: [],
  description: "Endpoint Youtube V12",
  category: "download",
  example: "/api/download/youtube/v12?url=https%3A%2F%2Fexample.com",
  required: ["url"],
  methods: ["GET", "POST"],
  path: "/api/download/youtube/v12",
  async execute({ url, req, res }) {
    if (!url) {
      return res.status(400).json({
        error: "Invalid YouTube URL",
      });
    }
    try {
      const result = await YTDL(url);
      return res.status(200).json({
        result: result,
      });
    } catch (error) {
      console.error(error);
      return res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  },
};
