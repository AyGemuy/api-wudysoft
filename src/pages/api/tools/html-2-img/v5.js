import axios from "axios";
import { CookieJar } from "tough-cookie";
import { wrapper } from "axios-cookiejar-support";
import SpoofHead from "@/lib/spoof-head";

function parseParams(req) {
  if (req.method === "GET") return req.query || {};
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return req.body && typeof req.body === "object" ? req.body : {};
}

class HtmlToImg {
  constructor() {
    this.cookieJar = new CookieJar();
    this.client = wrapper(
      axios.create({
        jar: this.cookieJar,
        timeout: 30000,
      })
    );
    this.apiUrl = "https://api.pictify.io/image/public";
    this.headers = {
      accept: "*/*",
      "accept-language": "id-ID",
      "content-type": "application/json",
      origin: "https://pictify.io",
      priority: "u=1, i",
      referer: "https://pictify.io/",
      "sec-ch-ua": '"Chromium";v="127", "Not)A;Brand";v="99", "Microsoft Edge Simulate";v="127", "Lemur";v="127"',
      "sec-ch-ua-mobile": "?1",
      "sec-ch-ua-platform": '"Android"',
      "sec-fetch-dest": "empty",
      "sec-fetch-mode": "cors",
      "sec-fetch-site": "same-site",
      "user-agent":
        "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Mobile Safari/537.36",
      ...SpoofHead(),
    };
  }
  async execute_run({ html, width = 1280, height = 1280, fileExtension = "png" }) {
    const ext = ["png", "jpg", "jpeg", "webp"].includes(String(fileExtension || "png").toLowerCase())
      ? String(fileExtension).toLowerCase()
      : "png";
    const payload = {
      html: String(html),
      width: Math.max(1, Math.min(4096, Number(width) || 1280)),
      height: Math.max(1, Math.min(4096, Number(height) || 1280)),
      fileExtension: ext,
    };
    try {
      const response = await this.client.post(this.apiUrl, payload, {
        headers: this.headers,
      });
      const imageUrl = response.data?.image?.url;
      if (response.status === 200 && imageUrl) {
        return imageUrl;
      }
      throw new Error(
        `Gagal mendapatkan URL gambar. Respons tidak valid atau URL tidak ditemukan. Status: ${response.status}`
      );
    } catch (error) {
      if (error.response) {
        console.error(`Error dari server Pictify (Status: ${error.response.status}):`, error.response.data);
        throw new Error(`Error dari server Pictify: ${JSON.stringify(error.response.data)}`);
      } else if (error.request) {
        console.error("Terjadi kesalahan: Tidak ada respons dari server Pictify.");
        throw new Error("Tidak ada respons dari server Pictify.");
      } else {
        throw error;
      }
    }
  }
}

export default {
  name: "html2img-v5",
  aliases: ["/api/tools/html2img/v5"],
  description: "Html2img V5 (sumber: api.pictify.io)",
  category: "tools",
  example: "/api/tools/html-2-img/v5",
  required: [],
  methods: ["GET"],
  path: "/api/tools/html-2-img/v5",
  async execute({ req, res }) {
    try {
      const params = parseParams(req);
      if (!params.html) {
        return res.status(400).json({
          error: "Missing 'html' parameter",
        });
      }
      const pictify = new HtmlToImg();
      const result = await pictify.execute_run(params);
      return res.status(200).json({
        url: result,
      });
    } catch (error) {
      return res.status(500).json({
        error: error?.message || "Internal Server Error",
      });
    }
  },
};
