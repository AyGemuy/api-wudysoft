import axios from "axios";
import * as cheerio from "cheerio";
class TempoNews {
  constructor() {
    this.baseURL = "https://nasional.tempo.co";
  }
  async getNews({ limit = 5 } = {}) {
    try {
      const { data } = await axios.get(this.baseURL);
      const $ = cheerio.load(data);
      const hasil = [];
      $("div.flex.flex-col.divide-y").each(
        function (i, el) {
          if (hasil.length >= limit) return false;
          const anchor = $(el).find("a");
          const url = this.baseURL + anchor.attr("href");
          const img = $(el).find("img").attr("src");
          const title = $(el).find("figcaption p").text().trim();
          if (url && title && img) {
            hasil.push({
              status: 200,
              title: title,
              url: url,
              thumb: img,
            });
          }
        }.bind(this)
      );
      const detailPromises = hasil.map(
        function (item) {
          return this.getDetail(item.url);
        }.bind(this)
      );
      const details = await Promise.all(detailPromises);
      details.forEach(function (detail, index) {
        hasil[index].detail = detail;
      });
      return hasil;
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
      const title = $("h1").text().trim() || "";
      const description = $('meta[property="og:description"]').attr("content") || "";
      const image = $('meta[property="og:image"]').attr("content") || "";
      const publishedAt = $('meta[property="article:published_time"]').attr("content") || "";
      const content = [];
      $("#content-wrapper p").each(function (i, el) {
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
  name: "tempo-v2",
  aliases: [],
  description: "Tempo V2 (sumber: nasional.tempo.co)",
  category: "news",
  example: "/api/news/tempo/v2",
  required: [],
  methods: ["GET", "POST"],
  path: "/api/news/tempo/v2",
  async execute({ req, res, ...params }) {
    const scraper = new TempoNews();
    try {
      const data = await scraper.getNews(params);
      return res.status(200).json(data);
    } catch (err) {
      res.status(500).json({
        error: err.message,
      });
    }
  },
};
