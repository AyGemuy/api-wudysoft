import axios from "axios";
import * as cheerio from "cheerio";
class MetroTV {
  constructor() {
    this.baseURL = "https://www.metrotvnews.com";
  }
  async getNews({ limit = 5 } = {}) {
    try {
      const { data } = await axios.get(this.baseURL);
      const $ = cheerio.load(data);
      const hasil = [];
      $(".main-news .big-news-carousel .news-item, .main-news .small-news .news-item").each(
        function (i, el) {
          const title = $(el).find("h1 a, h2 a").text().trim();
          const url = $(el).find("h1 a, h2 a").attr("href");
          const img = $(el).find("img").attr("src") || "";
          const kategori = $(el).find(".news-category").text().trim();
          if (title && url) {
            const fullUrl = url.startsWith("http") ? url : this.baseURL + url;
            hasil.push({
              title: title,
              url: fullUrl,
              thumbnail: img.startsWith("http") ? img : this.baseURL + img,
              kategori: kategori,
            });
          }
        }.bind(this)
      );
      const detailPromises = hasil.slice(0, limit).map(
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
      const title = $('meta[property="og:title"]').attr("content") || $("title").text().trim();
      const description = $('meta[property="og:description"]').attr("content") || "";
      const image = $('meta[property="og:image"]').attr("content") || "";
      const publishedAt = $('meta[name="content_PublishedDate"]').attr("content") || "";
      const content = [];
      $("p").each(function (i, el) {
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
  name: "metro",
  aliases: [],
  description: "Metro (sumber: metrotvnews.com)",
  category: "news",
  example: "/api/news/metro",
  required: [],
  methods: ["GET", "POST"],
  path: "/api/news/metro",
  async execute({ req, res, ...params }) {
    try {
      const scraper = new MetroTV();
      const data = await scraper.getNews(params);
      return res.status(200).json(data);
    } catch (err) {
      res.status(500).json({
        error: err.message,
      });
    }
  },
};
