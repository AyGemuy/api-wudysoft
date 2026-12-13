import * as $db from "@/db";
import * as hit_ from "@/db/repos/hits";
export default {
  name: "hit-hit",
  aliases: [],
  description: "Endpoint Hit Hit",
  category: "tools",
  example: "/api/tools/hit/hit",
  required: [],
  methods: ["GET"],
  path: "/api/tools/hit/hit",
  async execute({ req, res }) {
    await $db.open();
    if (req.method === "GET") {
      const { sites } = req.query;
      if (!sites) {
        return res.status(400).json({
          success: false,
          response: 400,
          message: "Paramenter 'sites' diperlukan.",
        });
      }
      try {
        const site = await hit_.inc(sites);
        if (!site) {
          return res.status(404).json({
            success: false,
            response: 404,
            message: "Situs tidak ditemukan.",
          });
        }
        return res.status(200).json({
          success: true,
          response: 200,
          message: "Berhasil Menambahkan hit",
          data: site,
        });
      } catch (error) {
        return res.status(500).json({
          success: false,
          response: 500,
          message: error.message,
        });
      }
    } else {
      res.status(405).json({
        success: false,
        response: 405,
        message: "Method Not Allowed",
      });
    }
  },
};
