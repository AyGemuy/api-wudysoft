import * as rl from "@/lib/rateLimit";
import * as lg from "@/server/log";
import * as $db from "@/db";
import * as hit from "@/db/repos/hits";
async function handler(req, res) {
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
}

export default lg.wrap(rl.limit(handler));
