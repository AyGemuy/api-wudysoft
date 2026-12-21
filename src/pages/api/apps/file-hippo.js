import * as cfg from "@/config/api";
import * as cheerio from "cheerio";
const proxyUrl = `https://${cfg.DOMAIN_URL}/api/tools/web/html/v1?url=`;
async function fetchHtml(url) {
  const response = await fetch(proxyUrl + encodeURIComponent(url));
  return response.text();
}
function prsSearchRslts(html) {
  const $ = cheerio.load(html);
  const results = [];
  $('ul[data-meta="search-results-list"] li').each(function (_, el) {
    const $el = $(el);
    results.push({
      title: $el.find('h2[data-meta="program-name"]').text().trim(),
      link: $el.find('a[data-meta="program-item"]').attr("href"),
      icon: $el.find('img[data-meta="icon"]').attr("src"),
      license: $el.find('p[data-meta="program-license"]').text().trim(),
      summary: $el.find('p[data-meta="program-summary"]').text().trim(),
    });
  });
  return results;
}
function parseHippoPage(html) {
  const $ = cheerio.load(html);
  const breadcrumbs = $('li[property="itemListElement"] a')
    .map(function (_, el) {
      return {
        name: $(el).find('span[property="name"]').text().trim(),
        link: $(el).attr("href"),
      };
    })
    .get();
  return {
    breadcrumbs: breadcrumbs,
    mainProgram: {
      title: $('h1[data-meta="name"]').text().trim(),
      link: $('h1[data-meta="name"] a').attr("href"),
      icon: $('div[data-meta="program-header"] img').attr("src"),
      download: $('a[data-meta="download-again-internal"]').attr("href"),
    },
    relatedPrograms: $('ul[data-meta="section-related-software"] li a')
      .map(function (_, el) {
        return {
          name: $(el).attr("title"),
          link: $(el).attr("href"),
          icon: $(el).find("img").attr("src"),
        };
      })
      .get(),
  };
}
async function searchHippo(app_name) {
  try {
    return prsSearchRslts(await fetchHtml(`https://filehippo.com/search/?q=${encodeURIComponent(app_name)}`));
  } catch (error) {
    throw new Error("Gagal mencari aplikasi");
  }
}
async function getHippo(url) {
  try {
    return parseHippoPage(await fetchHtml(url));
  } catch (error) {
    throw new Error("Gagal mencari aplikasi");
  }
}
export default {
  name: "file-hippo",
  aliases: ["/api/apps/filehippo"],
  description: "Filehippo (sumber: filehippo.com)",
  category: "apps",
  example: "/api/apps/file-hippo",
  required: [],
  optional: ["action", "app_name"],
  methods: ["GET", "POST"],
  path: "/api/apps/file-hippo",
  async execute({ action, query: app_name, req, res }) {
    try {
      const result =
        action === "search" ? await searchHippo(app_name) : action === "detail" ? await getHippo(app_name) : null;
      return result
        ? res.status(200).json(result)
        : res.status(400).json({
            message: "Invalid action",
          });
    } catch (error) {
      return res.status(500).json({
        message: error.message,
      });
    }
  },
};
