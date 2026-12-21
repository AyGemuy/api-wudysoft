import * as cheerio from "cheerio";
async function stylizeText(query) {
  try {
    const response = await fetch(`http://qaz.wtf/u/convert.cgi?text=${encodeURIComponent(query)}`);
    const html = await response.text();
    const $ = cheerio.load(html);
    return $("table tr")
      .toArray()
      .map(function (row) {
        const cells = $(row).find("td");
        return cells.length > 1
          ? {
              name: $(cells[0]).find(".aname").text() || $(cells[0]).text(),
              value: $(cells[1]).html().trim(),
            }
          : null;
      })
      .filter(Boolean);
  } catch (error) {
    console.error("Error fetching data:", error);
    throw new Error("Failed to fetch and process data");
  }
}
export default {
  name: "style-text",
  aliases: ["/api/tools/styletext"],
  description: "Styletext (sumber: qaz.wtf)",
  category: "tools",
  example: "/api/tools/style-text?text=halo",
  required: ["text"],
  methods: ["GET", "POST"],
  path: "/api/tools/style-text",
  async execute({ text, req, res }) {
    if (!text)
      return res.status(400).json({
        message: "No text provided",
      });
    const result = await stylizeText(text);
    return res.status(200).json(typeof result === "object" ? result : result);
  },
};
