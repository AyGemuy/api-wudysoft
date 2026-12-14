import axios from "axios";
import * as cheerio from "cheerio";
class Sindonews {
  constructor() {
    this.baseURL = "https://nasional.sindonews.com";
  }
  async getNews({ limit = 5 } = {}) {
    try {
      const { data } = await axios.get(this.baseURL);
      const $ = cheerio.load(data);
      const hasil = [];
      $("div.list-article").each(
        function (i, el) {
          if (hasil.length >= limit) return false;
          const anchor = $(el).find("a");
          const url = anchor.attr("href");
          const img = $(el).find("img.lazyload").attr("data-src");
          const title = $(el).find(".title-article").text().trim();
          const date = $(el).find(".date-article").text().trim();
          if (url && title && img) {
            hasil.push({
              status: 200,
              title: title,
              url: this.baseURL + url,
              thumb: img,
              date: date,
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
      const title = $("h1.title").text().trim() || $('meta[property="og:title"]').attr("content") || "";
      const description = $('meta[property="og:description"]').attr("content") || "";
      const image = $('meta[property="og:image"]').attr("content") || "";
      const publishedAt = $("div.date-article").text().trim();
      const content = [];
      $("#detail-desc p").each(function (i, el) {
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
  name: "sindo",
  aliases: [],
  description: "Sindo (sumber: nasional.sindonews.com)",
  category: "news",
  example: "/api/news/sindo",
  required: [],
  methods: ["GET", "POST"],
  path: "/api/news/sindo",
  async execute({ req, res, ...params }) {
    const scraper = new Sindonews();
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
