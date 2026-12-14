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
  name: "styletext",
  aliases: [],
  description: "Styletext (sumber: qaz.wtf)",
  category: "tools",
  example: "/api/tools/styletext?text=halo",
  required: ["text"],
  methods: ["GET", "POST"],
  path: "/api/tools/styletext",
  async execute({ text, req, res }) {
    if (!text)
      return res.status(400).json({
        message: "No text provided",
      });
    const result = await stylizeText(text);
    return res.status(200).json(typeof result === "object" ? result : result);
  },
};
