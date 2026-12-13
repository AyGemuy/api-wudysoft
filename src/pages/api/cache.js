import * as cx from "@/lib/encoder";
export default {
  name: "cache",
  aliases: [],
  description: "Endpoint Cache",
  category: "general",
  example: "/api/cache",
  required: [],
  optional: ["action"],
  options: { action: ["clear", "list", "log", "total"] },
  methods: ["GET", "POST"],
  path: "/api/cache",
  async execute({ action, req, res }) {
    try {
      switch (action) {
        case "clear":
          const clearResult = await cx.clearCache();
          res.status(200).json({
            success: true,
            message: `Cache cleared. Removed ${clearResult.deletedCount} entries.`,
            data: clearResult,
          });
          break;
        case "list":
        case "log":
          const logResult = await cx.logCache();
          res.status(200).json({
            success: true,
            message: "Cache log retrieved successfully.",
            data: logResult,
          });
          break;
        case "total":
          const cacheSize = await cx.getCacheSize();
          res.status(200).json({
            success: true,
            message: "Cache size retrieved successfully.",
            data: {
              count: cacheSize,
            },
          });
          break;
        default:
          res.status(400).json({
            success: false,
            message: 'Invalid action. Use "clear", "list", "log", or "total".',
          });
          break;
      }
    } catch (error) {
      res.status(500).json({
        success: false,
        message: `An error occurred: ${error.message}`,
      });
    }
  },
};
