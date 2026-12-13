import * as cfg from "@/config/api";
export default {
  name: "iask-v3",
  aliases: [],
  description: "Endpoint Iask V3",
  category: "ai",
  example: "/api/ai/iask/v3?query=halo",
  required: ["query"],
  methods: ["GET", "POST"],
  path: "/api/ai/iask/v3",
  async execute({ req, res }) {
    const query = req.method === "GET" ? req.query.query : req.body.query;
    if (!query)
      return res.status(400).json({
        error: "Query required",
      });
    try {
      const response = await fetch(`https://${cfg.DOMAIN_KOYEB}/ask?query=${query}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const result = await response.json();
      return res.status(200).json(result);
    } catch (error) {
      console.error(error);
      return res.status(500).json({
        error: "Failed to fetch from iask.ai",
      });
    }
  },
};
