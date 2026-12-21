import axios from "axios";
import * as cheerio from "cheerio";
class AnimeBatch {
  baseUrl = "https://www.animebatch.id";
  header = {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Linux; Android 6.0.1; SM-J500G) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/92.0.4515.131 Mobile Safari/537.36",
    },
  };
  async search(q) {
    try {
      const html = await axios.get(`${this.baseUrl}/?s=${encodeURIComponent(q)}`, this.header),
        $ = cheerio.load(html.data),
        data = $("div.animepost")
          .map(function (i, e) {
            return {
              title: $(e).find("div.title").text().trim(),
              score: $(e).find("div.score").text().trim(),
              type: $(e).find("div.type").text().trim() || "–",
              url: $(e).find("a").attr("href"),
            };
          })
          .get();
      return data.length === 0
        ? {
            creator: "Wudysoft",
            status: false,
          }
        : {
            creator: "Wudysoft",
            status: true,
            data: data,
          };
    } catch (e) {
      return {
        creator: "Wudysoft",
        status: false,
        msg: e.message,
      };
    }
  }
  async detail(url) {
    try {
      const html = await axios.get(url, this.header),
        $ = cheerio.load(html.data),
        genre = $($("div.spe").find("span")[9])
          .find("a")
          .map(function (i, e) {
            return $(e).text().trim();
          })
          .get(),
        h1 = $("div.download-content")
          .find("h1")
          .map(function (i, e) {
            return $(e).text();
          })
          .get(),
        h4 = $("div.download-content")
          .find("h4")
          .map(function (i, e) {
            return $(e).text();
          })
          .get(),
        link = $("div.download-content ul")
          .map(function (i, e) {
            const url = $(e)
              .find("li a")
              .map(function (b, c) {
                return {
                  server: $(c).text().trim(),
                  url: $(c).attr("href"),
                };
              })
              .get();
            return {
              index: i,
              quality: $(e).text().split(" ")[0]?.trim(),
              url: url,
            };
          })
          .get(),
        epsTitle = h1.concat(h4).filter(function (v) {
          return "Episode" !== v && "MP4" !== v;
        }),
        episode = epsTitle.map(function (e, i) {
          return {
            episode: e,
            link: link
              .filter(function (v) {
                return v.index === i;
              })
              .filter(function (v) {
                return v.url.length !== 0;
              }),
          };
        });
      if (episode.length === 0) {
        $("div.dlx")
          .find("h4")
          .each(function (i, e) {
            return h4.push($(e).text());
          });
        $("div.dlx")
          .find("ul")
          .each(function (i, e) {
            const url = $(e)
              .find("li a")
              .map(function (b, c) {
                return {
                  server: $(c).text().trim(),
                  url: $(c).attr("href"),
                };
              })
              .get();
            link.push({
              index: i,
              quality: $(e).text().split(" ")[0]?.trim(),
              url: url,
            });
          });
        epsTitle.push(
          ...h4.filter(function (v) {
            return v !== "Episode" && v !== "MP4";
          })
        );
        episode.push({
          episode: epsTitle[0],
          link: link
            .filter(function (v) {
              return v.index === 0;
            })
            .filter(function (v) {
              return v.url.length !== 0;
            }),
        });
      }
      return {
        creator: "Wudysoft",
        status: true,
        data: {
          thumbnail: $("img.attachment-post-thumbnail").attr("src"),
          title: $("h1.entry-title").text().trim(),
          status: $($("div.spe").find("span")[3]).text().replace("Status Anime", "").trim(),
          type: $($("div.spe").find("span")[2]).text().replace("Tipe Anime", "").trim(),
          release: $($("div.spe").find("span")[6]).text().replace("Tanggal Rilis", "").trim(),
          studio: $($("div.spe").find("span")[7]).text().replace("Studio", "").trim(),
          duration: $($("div.spe").find("span")[8]).text().replace("Durasi per Episode", "").trim(),
          genre: genre.join(", ").trim(),
          score: $($("div.spe").find("span")[10]).text().replace("Skor", "").trim(),
          views: $($("div.spe").find("span")[11]).text().replace(new RegExp("Dilihat", "g"), "").trim(),
          description: $("div.downman").text().trim(),
          episode: episode,
        },
      };
    } catch (e) {
      return {
        creator: "Wudysoft",
        status: false,
        msg: e.message,
      };
    }
  }
}
export default {
  name: "anime-batch",
  aliases: ["/api/anime/animebatch"],
  description: "Animebatch (sumber: animebatch.id)",
  category: "anime",
  example: "/api/anime/anime-batch",
  required: [],
  optional: ["search", "url"],
  methods: ["GET", "POST"],
  path: "/api/anime/anime-batch",
  async execute({ search, url, req, res }) {
    const { method } = req;
    const animeBatch = new AnimeBatch();

    if (search) {
      const searchResults = await animeBatch.search(search);
      return res.status(200).json(searchResults);
    }
    if (url) {
      const details = await animeBatch.detail(url);
      return res.status(200).json(details);
    }
    return res.status(400).json({
      creator: "Wudysoft",
      status: false,
      msg: "Search query or detail URL is required",
    });
  },
};
