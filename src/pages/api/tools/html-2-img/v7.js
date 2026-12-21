import axios from "axios";
import * as cheerio from "cheerio";
import { FormData, Blob } from "@/utils/helper/formdata";
class HtmlToImg {
  constructor() {
    this.baseUrl = "https://products.sheetize.app/Products/conversion/conversion/api";
    this.downloadUrl = `${this.baseUrl}/Download`;
    this.client = axios.create({
      withCredentials: true,
    });
  }
  async getFileKey() {
    try {
      const response = await this.client.get("https://products.sheetize.app/id/conversion/html-to-image");
      const $ = cheerio.load(response.data);
      const key = $("#dropFileId").val();
      if (!key || isNaN(key)) throw new Error("Key tidak ditemukan atau tidak valid.");
      const cookie = response.headers["set-cookie"]
        ?.map(function (c) {
          return c.split(";")[0];
        })
        .join("; ");
      if (!cookie) throw new Error("Cookie tidak ditemukan.");
      return {
        key: key,
        cookie: cookie,
      };
    } catch (error) {
      console.error("Gagal mendapatkan key file:", error.message);
      return null;
    }
  }
  async execute_run({ html, name = `output_${Date.now()}`, format = "PNG" }) {
    try {
      const fileData = await this.getFileKey();
      if (!fileData) throw new Error("Key file atau cookie tidak tersedia.");
      format = format.toUpperCase();
      const url = `${this.baseUrl}/ConversionApi/Convert?outputType=${format}`;
      const form = new FormData();
      form.append(
        fileData.key,
        new Blob([html], {
          type: "text/html",
        }),
        `${name}.html`
      );
      form.append("UploadOptions", "HTML,MHTML");
      const { data } = await this.client.post(url, form, {
        headers: {
          accept: "*/*",
          origin: "https://products.sheetize.app",
          referer: "https://products.sheetize.app/id/conversion/html-to-image",
          "user-agent":
            "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, seperti Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
          "x-requested-with": "XMLHttpRequest",
          cookie: fileData.cookie,
        },
      });
      if (!data?.FolderName) throw new Error("Konversi gagal atau data tidak valid.");
      return `${this.downloadUrl}/${data.FolderName}?file=${data.FileName}&password=${data.Password}`;
    } catch (error) {
      console.error("Error saat mengonversi HTML ke gambar:", error.message);
      return null;
    }
  }
}
export default {
  name: "html2img-v7",
  aliases: ["/api/tools/html2img/v7"],
  description: "Html2img V7 (sumber: products.sheetize.app)",
  category: "tools",
  example: "/api/tools/html-2-img/v7",
  required: [],
  methods: ["GET", "POST"],
  path: "/api/tools/html-2-img/v7",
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
