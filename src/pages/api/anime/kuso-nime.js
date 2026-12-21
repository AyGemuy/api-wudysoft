import axios from "axios";
import * as cheerio from "cheerio";
class Kusonime {
  async search(query) {
    try {
      const { data } = await axios.get(`https://kusonime.com/?s=${encodeURIComponent(query)}&post_type=post`);
      const $ = cheerio.load(data);
      const result = $(".kover")
        .map(function (_, element) {
          const $element = $(element);
          return {
            title: $element.find(".episodeye a").text().trim(),
            link: $element.find(".episodeye a").attr("href"),
            thumbnail: $element.find(".thumbz img").attr("src"),
            postedBy: $element.find(".fa-user").parent().text().replace("Posted by", "").trim(),
            releaseTime: $element.find(".fa-clock-o").parent().text().replace("Released on", "").trim(),
            genres: $element
              .find(".fa-tag")
              .parent()
              .find("a")
              .map(function (_, genre) {
                return $(genre).text().trim();
              })
              .get(),
          };
        })
        .get();
      return {
        data: result,
      };
    } catch (error) {
      return {
        data: [],
      };
    }
  }
  async detail(url) {
    try {
      const { data } = await axios.get(url);
      const $ = cheerio.load(data);
      const imageUrl = $(".post-thumb img").attr("src");
      const title = $(".jdlz").text().trim();
      const views = $(".viewoy").text().trim();
      const info = {};
      $(".info p").each(function (_, element) {
        const text = $(element).text().trim();
        if (text.includes(":")) {
          const [key, value] = text.split(":").map(function (item) {
            return item.trim();
          });
          info[key] = value;
        }
      });
      const synopsis = $(".lexot p")
        .map(function (_, element) {
          const text = $(element).text().trim();
          return !text.includes("Released on") && !text.includes("Credit") && text.length > 0 && !text.includes(":")
            ? text
            : null;
        })
        .get()
        .filter(Boolean);
      const dlink = {};
      $(".smokeurlrh").each(function (_, element) {
        const $element = $(element);
        const quality = $element.find("strong").text().trim();
        const links = {};
        $element.find("a").each(function (_, link) {
          const $link = $(link);
          links[$link.text().trim()] = $link.attr("href");
        });
        dlink[quality] = links;
      });
      return {
        data: {
          title: title,
          thumbnail: imageUrl,
          views: views,
          info: info,
          synopsis: synopsis,
          dlink: dlink,
        },
      };
    } catch (error) {
      return {
        data: null,
      };
    }
  }
}
export default {
  name: "kuso-nime",
  aliases: ["/api/anime/kusonime"],
  description: "Kusonime (sumber: kusonime.com)",
  category: "anime",
  example: "/api/anime/kuso-nime",
  required: [],
  optional: ["query", "url"],
  methods: ["GET", "POST"],
  path: "/api/anime/kuso-nime",
  async execute({ query, url, req, res }) {
    const { method } = req;

    const kusonime = new Kusonime();
    const searchResult = query ? await kusonime.search(query) : null;
    const detailResult = url ? await kusonime.detail(url) : null;
    return res.status(200).json({
      result: searchResult ||
        detailResult || {
          message: "Missing query or URL parameter",
        },
    });
  },
};
