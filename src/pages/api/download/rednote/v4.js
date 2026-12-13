import axios from "axios";
class RedNote {
  constructor() {
    this.api = "https://anyfetcher.com/";
  }
  async download({ url }) {
    try {
      const res = await axios.post(
        `${this.api}api/video/parse`,
        {
          url: url,
        },
        {
          headers: {
            accept: "*/*",
            "accept-language": "id-ID",
            "content-type": "application/json",
            origin: "https://anyfetcher.com",
            referer: "https://anyfetcher.com/en/tools/xiaohongshu",
            "user-agent":
              "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Mobile Safari/537.36",
            "sec-ch-ua-platform": '"Android"',
          },
        }
      );
      const result = res.data;
      return {
        result: result,
      };
    } catch (err) {
      return {
        result: {
          success: false,
          message: err.response?.data?.message || err.message,
        },
      };
    }
  }
}
export default {
  name: "rednote-v4",
  aliases: [],
  description: "Rednote V4 (sumber: anyfetcher.com)",
  category: "download",
  example: "/api/download/rednote/v4?url=https%3A%2F%2Fexample.com",
  required: ["url"],
  methods: ["GET", "POST"],
  path: "/api/download/rednote/v4",
  async execute({ req, res, ...params }) {
    if (!params.url) {
      return res.status(400).json({
        error: "Parameter 'url' diperlukan",
      });
    }
    const api = new RedNote();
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
