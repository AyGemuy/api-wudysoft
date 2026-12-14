import axios from "axios";
import * as cheerio from "cheerio";
const listsurah = async function () {
    try {
      const { data } = await axios.get("https://litequran.net/"),
        $ = cheerio.load(data);
      return {
        listsurah: $("main > ol.list > li > a")
          .map(function (_, element) {
            return $(element).text();
          })
          .get(),
      };
    } catch (error) {
      return (
        console.error(error),
        {
          error: error.message,
        }
      );
    }
  },
  surah = async function (surahName) {
    try {
      surahName = surahName.toLowerCase().replace(/\s/g, "-");
      const { data } = await axios.get(`https://litequran.net/${surahName}`),
        $ = cheerio.load(data);
      return $("main > article > ol.surah > li")
        .map(function (_, element) {
          return {
            arab: $(element).find("p.arabic").text() || "",
            latin: $(element).find("p.translate").text() || "",
            translate: $(element).find("p.meaning").text() || "",
          };
        })
        .get();
    } catch (error) {
      return (
        console.error(error),
        {
          error: error.message,
        }
      );
    }
  },
  tafsirsurah = async function (surahName) {
    try {
      surahName = surahName.toLowerCase().replace(/\s/g, "-");
      const { data } = await axios.get(`https://tafsirq.com/topik/${surahName}`),
        $ = cheerio.load(data);
      return {
        tafsirList: $("div.panel.panel-default")
          .map(function (_, element) {
            const heading = $(element).find("div.panel-heading.panel-choco > div.row > div.col-md-12"),
              body = $(element).find("div.panel-body.excerpt");
            return {
              surah: heading.find("a.title-header").text() || "",
              tafsir: body.text().trim() || "",
              type: heading.find("span.label").text() || "",
              source: heading.find("a.title-header").attr("href") || "",
            };
          })
          .get(),
      };
    } catch (error) {
      return (
        console.error(error),
        {
          error: error.message,
        }
      );
    }
  };
export default {
  name: "alquran-v4",
  aliases: [],
  description: "Alquran V4 (sumber: litequran.net)",
  category: "islami",
  example: "/api/islami/alquran/v4",
  required: [],
  optional: ["type", "surahName"],
  options: { type: ["listsurah", "surah", "tafsir"] },
  methods: ["GET", "POST"],
  path: "/api/islami/alquran/v4",
  async execute({ type, surahName, req, res }) {
    try {
      switch (type) {
        case "listsurah":
          const surahList = await listsurah();
          return res.status(200).json(surahList);
        case "surah":
          if (!surahName) {
            return res.status(400).json({
              error: "surahName is required",
            });
          }
          const surahDetails = await surah(surahName);
          return res.status(200).json(surahDetails);
        case "tafsir":
          if (!surahName) {
            return res.status(400).json({
              error: "surahName is required",
            });
          }
          const tafsirDetails = await tafsirsurah(surahName);
          return res.status(200).json(tafsirDetails);
        default:
          return res.status(400).json({
            error: "Invalid type parameter",
          });
      }
    } catch (error) {
      console.error(error);
      return res.status(500).json({
        error: error.message,
      });
    }
  },
};
