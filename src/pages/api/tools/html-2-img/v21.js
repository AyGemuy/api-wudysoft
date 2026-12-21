import axios from "axios";
import * as cfg from "@/config/api";
class HtmlToImg {
  constructor() {
    this.apiUrl = `https://${cfg.DOMAIN_URL}/api/tools/convert/v3`;
  }
  async execute_run({ html }) {
    if (!html || typeof html !== "string") {
      return {
        success: false,
        error: "HTML harus berupa string dan tidak boleh kosong",
      };
    }
    try {
      const apiResponse = await axios.post(
        this.apiUrl,
        {
          media: html,
          from: "html",
          to: "png",
        },
        {
          headers: {
            "content-type": "application/json",
            "user-agent":
              "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Mobile Safari/537.36",
          },
        }
      );
      return apiResponse.data?.url;
    } catch (error) {
      const errMsg = error.response?.data || error.message;
      return {
        success: false,
        error: errMsg,
      };
    }
  }
}
export default {
  name: "html2img-v21",
  aliases: ["/api/tools/html2img/v21"],
  description: "Endpoint Html2img V21",
  category: "tools",
  example: "/api/tools/html-2-img/v21",
  required: [],
  methods: ["GET", "POST"],
  path: "/api/tools/html-2-img/v21",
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
      return res.status(200).json({
        url: result,
      });
    } catch (error) {
      return res.status(500).json({
        error: error.message,
      });
    }
  },
};
