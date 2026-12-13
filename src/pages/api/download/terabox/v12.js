import axios from "axios";
import CryptoJS from "crypto-js";
class TeraboxDownloader {
  constructor() {
    this.key = "website:teraboxvideodownloader.pro";
  }
  async download({ url }) {
    try {
      if (!url) {
        throw new Error("Link missing.");
      }
      const encrypted = CryptoJS.AES.encrypt(url, this.key).toString();
      const res = await axios.post(
        "https://teraboxvideodownloader.pro/api/video-downloader",
        {
          link: encrypted,
        },
        {
          headers: {
            "Content-Type": "application/json",
          },
        }
      );
      return res.data;
    } catch (error) {
      console.error("Error during download:", error.message);
      return null;
    }
  }
}
export default {
  name: "terabox-v12",
  aliases: [],
  description: "Terabox V12 (sumber: teraboxvideodownloader.pro)",
  category: "download",
  example: "/api/download/terabox/v12?url=https%3A%2F%2Fexample.com",
  required: ["url"],
  methods: ["GET", "POST"],
  path: "/api/download/terabox/v12",
  async execute({ req, res, ...params }) {
    if (!params.url) {
      return res.status(400).json({
        error: "Parameter 'url' diperlukan",
      });
    }
    const api = new TeraboxDownloader();
    try {
      const data = await api.download(params);
      return res.status(200).json(data);
    } catch (error) {
      const errorMessage = error.message || "Terjadi kesalahan saat memproses URL";
      return res.status(500).json({
        error: errorMessage,
      });
    }
  },
};
