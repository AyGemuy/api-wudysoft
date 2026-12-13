import * as cheerio from "cheerio";
async function fbdown(url) {
  try {
    const postOptions = {
        method: "POST",
        body: new URLSearchParams({
          URLz: url,
        }),
      },
      response = await fetch("https://fdown.net/download.php", postOptions),
      html = await response.text(),
      $ = cheerio.load(html);
    return {
      title: $(".lib-row.lib-header").text().trim(),
      description: $(".lib-row.lib-desc").text().trim(),
      sdLink: $("#sdlink").attr("href"),
      hdLink: $("#hdlink").attr("href"),
    };
  } catch (error) {
    return (console.error("Error:", error.message), null);
  }
}
export default {
  name: "facebook-v3",
  aliases: [],
  description: "Facebook V3 (sumber: fdown.net)",
  category: "download",
  example: "/api/download/facebook/v3?url=https%3A%2F%2Fexample.com",
  required: ["url"],
  methods: ["GET", "POST"],
  path: "/api/download/facebook/v3",
  async execute({ url, req, res }) {
    if (!url)
      return res.status(400).json({
        message: "No url provided",
      });
    const result = await fbdown(url);
    return res.status(200).json(typeof result === "object" ? result : result);
  },
};
