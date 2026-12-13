import * as $db from "@/db";
import * as hit from "@/db/repos/hits";
export default {
  name: "hit-create",
  aliases: [],
  description: "Endpoint Hit Create",
  category: "tools",
  example: "/api/tools/hit/create",
  required: [],
  methods: ["GET"],
  path: "/api/tools/hit/create",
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
        const existingSite = await hit.bySite(sites);
        if (existingSite) {
          return res.status(400).json({
            success: false,
            response: 400,
            message: "Situs sudah terdaftar.",
          });
        }
        const newSite = await hit.add(sites);
        return res.status(200).json({
          success: true,
          response: 200,
          data: newSite,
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
