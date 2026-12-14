import * as cfg from "@/config/api";
import * as cheerio from "cheerio";
const proxyUrls = [`https://${cfg.DOMAIN_URL}/api/tools/web/html/v1?url=`];
const randomProxyUrl = proxyUrls[Math.floor(Math.random() * proxyUrls.length)];
async function searchApkdone(q) {
  const url = `https://apkdone.mobi/?s=${encodeURIComponent(q)}&post_type=post`;
  try {
    const response = await fetch(randomProxyUrl + encodeURIComponent(url));
    const html = await response.text();
    const $ = cheerio.load(html);
    const result = [];
    $("a.column.app").each(function (index, element) {
      const item = {
        href: $(element).attr("href"),
        title: $(element).attr("title"),
        imageSrc: $(element).find("img").attr("src"),
        appName: $(element).find("b").text(),
        version: $(element).find(".tag.vs").text(),
        downloads: $(element).find(".tag").eq(1).text().trim(),
        category: $(element).find("span").last().text(),
      };
      result.push(item);
    });
    return result;
  } catch (error) {
    console.error("Error:", error);
    return [];
  }
}
async function getApkdone(url) {
  const response = await fetch(
    randomProxyUrl + encodeURIComponent(url.endsWith("/download") ? url : url + "/download")
  );
  const html = await response.text();
  const $ = cheerio.load(html);
  const imageLink = $("article.column.app.is-large img").attr("src");
  const links = $('script[type="text/javascript"]')
    .map(function (index, element) {
      return $(element).html();
    })
    .get()
    .filter(function (scriptText) {
      return scriptText.includes("hole.apkdone.download");
    })
    .map(function (scriptText) {
      return scriptText.match(/https?:\/\/hole\.apkdone\.download\/[^\s]+/g);
    })
    .filter(function (matches) {
      return matches !== null;
    })
    .flat()
    .map(function (link) {
      return link.replace(/"$/, "");
    });
  return {
    links: links,
    ogImageUrl: imageLink,
  };
}
export default {
  name: "apkdone",
  aliases: [],
  description: "Apkdone (sumber: apkdone.mobi)",
  category: "apps",
  example: "/api/apps/apkdone",
  required: [],
  optional: ["action", "query", "url"],
  methods: ["GET", "POST"],
  path: "/api/apps/apkdone",
  async execute({ action, query, url, req, res }) {
    const { method } = req;

    try {
      if (action === "search") {
        if (!query) {
          return res.status(400).json({
            message: "Query is required",
          });
        }
        const results = await searchApkdone(query);
        return res.status(200).json(results);
      } else if (action === "detail") {
        if (!url) {
          return res.status(400).json({
            message: "URL is required",
          });
        }
        const apkInfo = await getApkdone(url);
        return res.status(200).json(apkInfo);
      } else {
        return res.status(400).json({
          message: "Invalid action",
        });
      }
    } catch (error) {
      return res.status(500).json({
        message: error.message,
      });
    }
  },
};
