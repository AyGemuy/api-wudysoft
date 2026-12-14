import axios from "axios";
import * as cheerio from "cheerio";
class CNNIndonesia {
  constructor() {
    this.baseURL = "https://www.cnnindonesia.com";
  }
  async getNews({ limit = 5 } = {}) {
    try {
      const { data } = await axios.get(this.baseURL);
      const $ = cheerio.load(data);
      const hasil = [];
      $("article").each(function (i, el) {
        const berita = $(el).find("a").attr("href");
        const y = $(el).find("img").attr("alt");
        const img = $(el).find("img").attr("src");
        const jenis = $(el).find("span.date").text().trim();
        const result = {
          status: 200,
          title: y || "No Title",
          url: berita || "No URL",
          thumb: img || "No Image",
        };
        hasil.push(result);
      });
      const filteredResults = hasil
        .filter(function (v) {
          return v.title !== "No Title" && v.url !== "No URL" && v.thumb !== "No Image";
        })
        .slice(0, limit);
      const detailPromises = filteredResults.map(
        function (item) {
          return this.getDetail(item.url);
        }.bind(this)
      );
      const details = await Promise.all(detailPromises);
      details.forEach(function (detail, index) {
        filteredResults[index].detail = detail;
      });
      return filteredResults;
    } catch (err) {
      return {
        status: false,
        message: err.message,
      };
    }
  }
  async getDetail(url) {
    try {
      const { data } = await axios.get(url);
      const $ = cheerio.load(data);
      const title = $('meta[property="og:title"]').attr("content") || "";
      const description = $('meta[property="og:description"]').attr("content") || "";
      const image = $('meta[property="og:image"]').attr("content") || "";
      const publishedAt = $("strong").first().text().trim() || "";
      const content = [];
      $(".detail-text > p").each(function (i, el) {
        const text = $(el).text().trim();
        if (text) content.push(text);
      });
      return {
        title: title,
        description: description,
        image: image,
        publishedAt: publishedAt,
        text: content.join("\n"),
      };
    } catch (err) {
      return {
        status: false,
        url: url,
        message: "Gagal mengambil detail",
        error: err.message,
      };
    }
  }
}
export default {
  name: "cnn",
  aliases: [],
  description: "Cnn (sumber: cnnindonesia.com)",
  category: "news",
  example: "/api/news/cnn",
  required: [],
  methods: ["GET", "POST"],
  path: "/api/news/cnn",
  async execute({ req, res, ...params }) {
    try {
      const scraper = new CNNIndonesia();
      const data = await scraper.getNews(params);
      return res.status(200).json(data);
    } catch (err) {
      res.status(500).json({
        error: err.message,
      });
    }
  },
};
