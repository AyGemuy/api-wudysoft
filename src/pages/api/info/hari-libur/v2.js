import axios from "axios";
import * as cheerio from "cheerio";
async function Calendar(year = new Date().getFullYear()) {
  try {
    const url = `https://www.tanggalan.com/${year}`;
    const { data } = await axios.get(url);
    const $ = cheerio.load(data);
    const hasil = [];
    $("#main ul").each(function (_, ul) {
      const bulan = $(ul).find("li:nth-child(1) a").text().trim().slice(0, -4).toUpperCase();
      const hariLibur = $(ul)
        .find("table tr")
        .map(function (_, tr) {
          return {
            tanggal: $(tr).find("td:nth-child(1)").text().trim(),
            keterangan: $(tr).find("td:nth-child(2)").text().trim(),
          };
        })
        .get();
      if (bulan && hariLibur.length)
        hasil.push({
          bulan: bulan,
          hariLibur: hariLibur,
        });
    });
    return hasil;
  } catch (error) {
    console.error("Error:", error.message);
    return [];
  }
}
export default {
  name: "hari-libur-v2",
  aliases: [],
  description: "Hari Libur V2 (sumber: tanggalan.com)",
  category: "info",
  example: "/api/info/hari-libur/v2",
  required: [],
  optional: ["year"],
  methods: ["GET", "POST"],
  path: "/api/info/hari-libur/v2",
  async execute({ year, req, res }) {
    if (year && isNaN(year)) {
      return res.status(400).json({
        message: "Paramenter tahun tidak valid.",
      });
    }
    try {
      const holidays = await Calendar(year || undefined);
      return res.status(200).json(holidays);
    } catch (error) {
      res.status(500).json({
        message: error.message,
      });
    }
  },
};
