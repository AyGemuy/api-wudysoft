import * as cfg from "@/config/api";
import axios from "axios";
class HtmlToImg {
  constructor() {
    this.pasteBaseURL = `https://${cfg.DOMAIN_URL}/api/tools/paste/v1`;
    this.imagyScreenshotURL = "https://gcp.imagy.app/screenshot/createscreenshot";
    this.imagyHeaders = {
      "Content-Type": "application/json",
      "User-Agent":
        "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Mobile Safari/537.36",
      Referer: "https://imagy.app/",
    };
  }
  async uploadHTML(htmlString, title = "HTML2IMG") {
    try {
      const response = await axios.post(this.pasteBaseURL, {
        action: "create",
        title: title,
        content: htmlString,
      });
      return response.data;
    } catch (error) {
      console.error("Error uploading HTML:", error);
      throw error;
    }
  }
  encodeURL(url) {
    return encodeURIComponent(url);
  }
  async execute_run({ html, width = 1440, height = 1024, full_page = false, scale = 1, format = "png" } = {}) {
    try {
      const uploadResult = await this.uploadHTML(html);
      if (uploadResult && uploadResult.key) {
        const rawContentURL = `${this.pasteBaseURL}?action=get&key=${uploadResult.key}&output=html`;
        const requestData = {
          url: rawContentURL,
          browserWidth: width,
          browserHeight: height,
          fullPage: full_page,
          deviceScaleFactor: scale,
          format: format,
        };
        const response = await axios.post(this.imagyScreenshotURL, requestData, {
          headers: this.imagyHeaders,
        });
        if (response.data && response.data.fileUrl) {
          return {
            url: response.data.fileUrl,
          };
        } else {
          console.warn("Failed to get screenshot URL from Imagy response:", response.data);
          return {
            url: null,
          };
        }
      } else {
        console.warn("Failed to get key after HTML upload. Cannot generate image URL using Imagy.");
        return {
          url: null,
        };
      }
    } catch (error) {
      console.error("Error generating image URL using Imagy:", error);
      return {
        url: null,
      };
    }
  }
}
export default {
  name: "html2img-v16",
  aliases: ["/api/tools/html2img/v16"],
  description: "Html2img V16 (sumber: gcp.imagy.app)",
  category: "tools",
  example: "/api/tools/html-2-img/v16",
  required: [],
  methods: ["GET", "POST"],
  path: "/api/tools/html-2-img/v16",
  async execute({ req, res }) {
    try {
      const params = req.method === "GET" ? req.query : req.body;
      if (!params.html) {
        return res.status(400).json({
          error: "Missing 'html' parameter",
        });
      }
      const converter = new HtmlToImg();
      const result = await converter.execute_run(params);
      return res.status(200).json(result);
    } catch (error) {
      return res.status(500).json({
        error: error.message,
      });
    }
  },
};
