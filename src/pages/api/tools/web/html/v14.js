import axios from "axios";
class GoOnlineToolsClient {
  constructor() {
    this.baseURL = "https://cors.goonlinetools.com";
    this.axiosInstance = axios.create({
      baseURL: this.baseURL,
      headers: {
        Accept: "application/json, text/plain, */*",
        "User-Agent":
          "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Mobile Safari/537.36",
        Referer: "https://goonlinetools.com/source-code-viewer/",
      },
      decompress: true,
    });
    console.log("GoOnlineToolsClient: Axios instance created for CORS proxy.");
  }
  async download({ url: targetUrl }) {
    const encodedTargetUrl = encodeURIComponent(targetUrl);
    const fullPath = `/?${encodedTargetUrl}`;
    console.log(`GoOnlineToolsClient: Attempting to fetch content for ${targetUrl} via proxy.`);
    try {
      const response = await this.axiosInstance.get(fullPath);
      console.log(`GoOnlineToolsClient: Successfully fetched content for ${targetUrl}. Status: ${response.status}`);
      return response.data;
    } catch (error) {
      console.error(
        `GoOnlineToolsClient: Error fetching content for ${targetUrl}:`,
        error.response ? error.response.data : error.message
      );
      throw error;
    }
  }
}
export default {
  name: "web-html-v14",
  aliases: [],
  description: "Web Html V14 (sumber: cors.goonlinetools.com)",
  category: "tools",
  example: "/api/tools/web/html/v14?url=https%3A%2F%2Fexample.com",
  required: ["url"],
  methods: ["GET", "POST"],
  path: "/api/tools/web/html/v14",
  async execute({ req, res, ...params }) {
    if (!params.url) {
      return res.status(400).json({
        error: "Parameter 'url' diperlukan",
      });
    }
    const api = new GoOnlineToolsClient();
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
