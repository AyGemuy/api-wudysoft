import * as cfg from "@/config/api";
import axios from "axios";
import * as cheerio from "cheerio";
class Pinterest {
  constructor() {
    this.baseHtml = `https://${cfg.DOMAIN_URL}/api/tools/web/html/v1?url=`;
  }
  async getRedirect(url) {
    try {
      const response = await axios.get(url, {
        maxRedirects: 0,
        validateStatus(status) {
          return status >= 200 && status < 400;
        },
      });
      return response.headers.location || url;
    } catch (error) {
      return error.response?.headers?.location || url;
    }
  }
  async download(inputUrl) {
    const url = await this.getRedirect(inputUrl);
    try {
      const { data } = await axios.get(this.baseHtml + url);
      const $ = cheerio.load(data);
      const thirdScript = $('script[data-relay-response="true"][type="application/json"][data-preloaded="true"]')
        ?.toArray()
        ?.pop();
      return thirdScript ? JSON.parse(thirdScript.children[0]?.data)?.response.data : null;
    } catch (error) {
      throw new Error("Script ketiga tidak ditemukan atau terjadi kesalahan.");
    }
  }
}
export default {
  name: "pinterest-v1",
  aliases: [],
  description: "Endpoint Pinterest V1",
  category: "download",
  example: "/api/download/pinterest/v1?url=https%3A%2F%2Fexample.com",
  required: ["url"],
  methods: ["GET", "POST"],
  path: "/api/download/pinterest/v1",
  async execute({ url, req, res }) {
    if (!url)
      return res.status(400).json({
        error: "URL is required",
      });
    try {
      const downloader = new Pinterest();
      const result = await downloader.download(url);
      return res.status(200).json(result);
    } catch (error) {
      res.status(500).json({
        error: error.message,
      });
    }
  },
};
