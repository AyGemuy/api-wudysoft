import { iask } from "@/utils/iask";

export default {
  name: "iask-v1",
  aliases: ["/api/ai/iask/v2"],
  description: "Iask V1 (sumber: iask.ai)",
  category: "ai",
  example: "/api/ai/iask/v1?query=halo",
  required: ["query"],
  methods: ["GET", "POST"],
  path: "/api/ai/iask/v1",
  async execute({ query, req, res }) {
    const { method } = req;

    if (!query) {
      return res.status(400).json({
        error: "Query parameter is required",
      });
    }
    try {
      const result = await iask(query);
      return res.status(200).json({
        result: result,
      });
    } catch (error) {
      console.error(error);
      return res.status(500).json({
        error: "Failed to fetch answer from iask.ai",
      });
    }
  },
};
