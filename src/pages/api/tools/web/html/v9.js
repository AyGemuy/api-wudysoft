import axios from "axios";
class Web2Zip {
  constructor() {
    this.url = "https://web2zip.com/get.php";
    this.baseUrl = "https://web2zip.com/";
    this.headers = {
      "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
      Accept: "*/*",
      "X-Requested-With": "XMLHttpRequest",
      "User-Agent":
        "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Mobile Safari/537.36",
      Referer: "https://web2zip.com/",
    };
  }
  genTpl(length = 10) {
    const characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    return Array.from(
      {
        length: length,
      },
      function () {
        return characters[Math.floor(Math.random() * characters.length)];
      }
    ).join("");
  }
  async download({ url, file = "index" }) {
    const template = this.genTpl();
    const data = new URLSearchParams({
      url: url,
      file: file,
      template: template,
    });
    try {
      const response = await axios.post(this.url, data, {
        headers: this.headers,
      });
      const result = response.data.startsWith("templates/") ? this.baseUrl + response.data : response.data;
      return result.startsWith(this.baseUrl) ? (await axios.get(result)).data : result;
    } catch (error) {
      console.error("Error fetching data:", error);
      throw error;
    }
  }
}
export default {
  name: "web-html-v9",
  aliases: [],
  description: "Web Html V9 (sumber: web2zip.com)",
  category: "tools",
  example: "/api/tools/web/html/v9?url=https%3A%2F%2Fexample.com",
  required: ["url"],
  methods: ["GET", "POST"],
  path: "/api/tools/web/html/v9",
  async execute({ req, res, ...params }) {
    if (!params.url) {
      return res.status(400).json({
        error: "Parameter 'url' diperlukan",
      });
    }
    const api = new Web2Zip();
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
