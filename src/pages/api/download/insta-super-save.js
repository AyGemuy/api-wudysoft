import axios from "axios";
import crypto from "crypto";
import { cors as PROXY } from "@/config/proxy";
const proxy = PROXY.url();
console.log("CORS proxy untuk InstaSuperSave:", proxy);
class InstaSuperSave {
  constructor() {
    this.tsDef = 1781004286053;
    this.tscDef = 0;
    this.svDef = 2;
    this.saltHex = "1aa4408037e3a68a7ac57c7df13d286fdc2a38eea263e9876dcfcc32f8b8e1aa";
    this.commonHeaders = {
      "accept-language": "id-ID",
      referer: "https://instasupersave.com/",
      "sec-ch-ua": '"Chromium";v="127", "Not)A;Brand";v="99", "Microsoft Edge Simulate";v="127", "Lemur";v="127"',
      "sec-ch-ua-mobile": "?1",
      "sec-ch-ua-platform": '"Android"',
      "user-agent":
        "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Mobile Safari/537.36",
    };
  }
  _sign(url, ts) {
    try {
      console.log("[PROSES] Menggenerate signature HMAC _s untuk InstaSuperSave...");
      const jsonPart = `{"target_url":"${url}"}`;
      const strMentah = `${jsonPart}${ts}`;
      const keyBuffer = Buffer.from(this.saltHex, "hex");
      return crypto.createHmac("sha256", keyBuffer).update(strMentah).digest("hex");
    } catch (err) {
      console.error("[ERROR] Gagal generate signature HMAC InstaSuperSave:", err.message);
      return null;
    }
  }
  async _msec() {
    try {
      console.log("[PROSES] Mengambil nilai msec instasupersave via Axios...");
      const response = await axios.get(`${proxy}https://instasupersave.com/msec`, {
        headers: {
          ...this.commonHeaders,
          accept: "*/*",
          "cache-control": "no-cache",
          pragma: "no-cache",
          "sec-fetch-dest": "empty",
          "sec-fetch-mode": "cors",
          "sec-fetch-site": "same-origin",
        },
      });
      return response.data.msec;
    } catch (err) {
      console.error("[ERROR] Gagal mengambil msec server instasupersave:", err.message);
      return null;
    }
  }
  async download({ url }) {
    try {
      console.log("[PROSES] Memulai alur download instasupersave untuk URL:", url);
      const msec = await this._msec();
      if (!msec)
        return {
          success: false,
          error: "Gagal mendapatkan msec dari instasupersave",
        };
      console.log(`[SUKSES] msec didapat: ${msec}`);
      const ts = Math.floor(msec * 1e3) - 1380;
      const s = this._sign(url, ts);
      if (!s)
        return {
          success: false,
          error: "Gagal membuat signature HMAC InstaSuperSave",
        };
      console.log(`[SUKSES] ts dihitung: ${ts}, _s: ${s}`);
      const payload = {
        target_url: url,
        ts: ts,
        _ts: this.tsDef,
        _tsc: this.tscDef,
        _sv: this.svDef,
        _s: s,
      };
      console.log("[PROSES] Mengirim payload JSON ke endpoint api-wh instasupersave...");
      const response = await axios.post(`${proxy}https://api-wh.instasupersave.com/api/convert`, payload, {
        headers: {
          ...this.commonHeaders,
          accept: "application/json, text/plain, */*",
          "cache-control": "no-cache",
          "content-type": "application/json",
          origin: "https://instasupersave.com",
          pragma: "no-cache",
          priority: "u=1, i",
          "sec-fetch-dest": "empty",
          "sec-fetch-mode": "cors",
          "sec-fetch-site": "same-site",
        },
      });
      console.log("[SUKSES] Respons asli API Convert instasupersave berhasil didapatkan.");
      return response.data;
    } catch (err) {
      console.error("[FATAL ERROR] Terjadi kegagalan pada method download instasupersave:", err.message);
      return {
        success: false,
        error: err.message,
        output: err.response ? err.response.data : null,
      };
    }
  }
}
export default {
  name: "insta-super-save",
  aliases: ["/api/download/instasupersave"],
  description: "Instasupersave (sumber: instasupersave.com)",
  category: "download",
  example: "/api/download/insta-super-save?url=https%3A%2F%2Fexample.com",
  required: ["url"],
  methods: ["GET", "POST"],
  path: "/api/download/insta-super-save",
  async execute({ req, res, ...params }) {
    if (!params.url) {
      return res.status(400).json({
        error: "Parameter 'url' diperlukan",
      });
    }
    const api = new InstaSuperSave();
    try {
      const data = await api.download(params);
      return res.status(200).json(data);
    } catch (error) {
      const errorMessage = error.message || "Terjadi kesalahan saat memproses URL InstaSuperSave";
      return res.status(500).json({
        error: errorMessage,
      });
    }
  },
};
