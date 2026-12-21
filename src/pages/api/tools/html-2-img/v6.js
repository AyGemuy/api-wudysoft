import axios from "axios";
import { CookieJar } from "tough-cookie";
import { wrapper } from "axios-cookiejar-support";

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
    this.url = "https://s2.aconvert.com/convert/convert11.php";
    this.cookieJar = new CookieJar();
    this.client = wrapper(
      axios.create({
        withCredentials: true,
        jar: this.cookieJar,
        timeout: 30000,
      })
    );
  }
  async execute_run({ html, format = "png" }) {
    const fmt = ["png", "jpg", "jpeg", "webp", "bmp", "gif", "pdf"].includes(String(format || "png").toLowerCase())
      ? String(format).toLowerCase()
      : "png";
    await this.client.get("https://www.aconvert.com/", {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36",
      },
    });
    const boundary = `----WebKitFormBoundary${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    const formData = this.createFormData(String(html), fmt, boundary);
    const headers = {
      accept: "*/*",
      "accept-language": "id-ID,id;q=0.9,en;q=0.8",
      "content-type": `multipart/form-data; boundary=${boundary}`,
      origin: "https://www.aconvert.com",
      priority: "u=1, i",
      referer: "https://www.aconvert.com/",
      "sec-ch-ua": '"Chromium";v="127", "Not)A;Brand";v="99", "Microsoft Edge Simulate";v="127", "Lemur";v="127"',
      "sec-ch-ua-mobile": "?1",
      "sec-ch-ua-platform": '"Android"',
      "sec-fetch-dest": "empty",
      "sec-fetch-mode": "cors",
      "sec-fetch-site": "same-site",
      "user-agent":
        "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Mobile Safari/537.36",
    };
    const { data } = await this.client.post(this.url, formData, { headers });
    if (!data || data.warning || data.state === "ERROR") {
      throw new Error(data?.warning || "Konversi AConvert gagal");
    }
    const url = this.formatFileUrl(data);
    if (!url) {
      throw new Error(`Respons AConvert tidak valid (state: ${data?.state || "unknown"})`);
    }
    return url;
  }
  createFormData(html, format, boundary) {
    const lines = [
      `--${boundary}`,
      'Content-Disposition: form-data; name="file"; filename="html.html"',
      "Content-Type: text/html",
      "",
      html,
      `--${boundary}`,
      'Content-Disposition: form-data; name="targetformat"',
      "",
      format,
      `--${boundary}`,
      'Content-Disposition: form-data; name="code"',
      "",
      "86000",
      `--${boundary}`,
      'Content-Disposition: form-data; name="filelocation"',
      "",
      "local",
      `--${boundary}`,
      'Content-Disposition: form-data; name="oAuthToken"',
      "",
      "",
      `--${boundary}`,
      'Content-Disposition: form-data; name="legal"',
      "",
      "Our PHP programs can only be used in aconvert.com. We DO NOT allow using our PHP programs in any third-party websites, software or apps. We will report abuse to your server provider, Google Play and App store if illegal usage found!",
      `--${boundary}--`,
      "",
    ];
    return lines.join("\r\n");
  }
  formatFileUrl(apiData) {
    if (apiData?.state !== "SUCCESS" || !apiData.filename) return null;
    const { filename, ext = ".png", num, server = "2" } = apiData;
    const host = `https://s${server}.aconvert.com/convert/p3r68-cdx67`;
    const fileCount = parseInt(num, 10) || 1;
    if (fileCount === 1) {
      return `${host}/${filename}${ext}`;
    }
    return Array.from({ length: fileCount }, function (_, i) {
      const fileNumber = String(i + 1).padStart(3, "0");
      return `${host}/${filename}-${fileNumber}${ext}`;
    });
  }
}

export default {
  name: "html2img-v6",
  aliases: ["/api/tools/html2img/v6"],
  description: "Html2img V6 (sumber: s2.aconvert.com)",
  category: "tools",
  example: "/api/tools/html-2-img/v6",
  required: [],
  methods: ["GET"],
  path: "/api/tools/html-2-img/v6",
  async execute({ req, res }) {
    try {
      const params = parseParams(req);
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
        error: error?.message || "Internal Server Error",
      });
    }
  },
};
