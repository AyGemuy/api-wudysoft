import axios from "axios";
import * as cheerio from "cheerio";
class NinjasClient {
  constructor() {
    this.baseURL = "https://www.internetmarketingninjas.com/tools/html-source-viewer/";
    this.axiosInstance = axios.create({
      baseURL: this.baseURL,
      headers: {
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36",
        Referer: "https://www.internetmarketingninjas.com/tools/html-source-viewer/",
      },
      decompress: true,
    });
    console.log("NinjasClient: Axios instance created for HTML Source Viewer proxy.");
  }
  async download({ url: targetUrl }) {
    const params = {
      go: 1,
      url: targetUrl,
      toolsubmit: "Get Source",
    };
    console.log(`NinjasClient: Attempting to fetch HTML source for ${targetUrl} via proxy.`);
    try {
      const response = await this.axiosInstance.get("", {
        params: params,
      });
      console.log(`NinjasClient: Successfully fetched HTML for ${targetUrl}. Status: ${response.status}`);
      const $ = cheerio.load(response.data);
      const extractedSourceCode = $('textarea[name="textarea"]').val();
      if (extractedSourceCode) {
        console.log(`NinjasClient: Successfully extracted source code for ${targetUrl}.`);
        return extractedSourceCode;
      } else {
        console.warn(`NinjasClient: Textarea with name="textarea" not found or empty for ${targetUrl}.`);
        return null;
      }
    } catch (error) {
      console.error(
        `NinjasClient: Error fetching or parsing HTML source for ${targetUrl}:`,
        error.response ? error.response.data : error.message
      );
      throw error;
    }
  }
}
export default {
  name: "web-html-v15",
  aliases: [],
  description: "Web Html V15 (sumber: internetmarketingninjas.com)",
  category: "tools",
  example: "/api/tools/web/html/v15?url=https%3A%2F%2Fexample.com",
  required: ["url"],
  methods: ["GET", "POST"],
  path: "/api/tools/web/html/v15",
  async execute({ req, res, ...params }) {
    if (!params.url) {
      return res.status(400).json({
        error: "Parameter 'url' diperlukan",
      });
    }
    const api = new NinjasClient();
    try {
      const result = await api.download(params);
      res.setHeader("Content-Type", "text/html");
      return res.status(200).send(result);
    } catch (error) {
      const errorMessage = error.message || "Terjadi kesalahan saat memproses URL";
      return res.status(500).json({
        error: errorMessage,
      });
    }
  },
};
