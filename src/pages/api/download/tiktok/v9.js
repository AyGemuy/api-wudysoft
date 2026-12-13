import axios from "axios";
import { parse } from "node-html-parser";
class TikTokDownloader {
  constructor(baseURL) {
    this.client = axios.create({
      baseURL: baseURL,
      headers: {
        "Content-type": "application/x-www-form-urlencoded",
        "User-Agent":
          "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
        Referer: "https://dtdownload.com/id/",
      },
    });
  }
  async generateDownloadLink(link) {
    try {
      const response = await this.client.post(
        "/Generate",
        new URLSearchParams({
          link: link,
        })
      );
      return response.data;
    } catch (error) {
      console.error("Error generating TikTok download link:", error.message);
      throw error.response?.data || error.message;
    }
  }
}
export default {
  name: "tiktok-v9",
  aliases: [],
  description: "Tiktok V9 (sumber: dtdownload.com)",
  category: "download",
  example: "/api/download/tiktok/v9?url=https%3A%2F%2Fexample.com",
  required: ["url"],
  methods: ["GET", "POST"],
  path: "/api/download/tiktok/v9",
  async execute({ url, req, res }) {
    if (!url) {
      return res.status(400).json({
        error: "URL tidak ditemukan. Pastikan URL TikTok sudah benar.",
      });
    }
    const downloader = new TikTokDownloader("https://dtdownload.com");
    try {
      const result = await downloader.generateDownloadLink(url);
      return res.status(200).json({
        message: "Download link generated successfully",
        result: parse(result?.data),
      });
    } catch (error) {
      res.status(500).json({
        error: "Failed to generate download link",
        details: error,
      });
    }
  },
};
