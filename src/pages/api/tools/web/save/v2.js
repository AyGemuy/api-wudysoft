export default {
  name: "web-save-v2",
  aliases: [],
  description: "Web Save V2 (sumber: v.api.aa1.cn)",
  category: "tools",
  example: "/api/tools/web/save/v2",
  required: [],
  methods: ["GET", "POST"],
  path: "/api/tools/web/save/v2",
  async execute({ req, res }) {
    try {
      const { url } = req.method === "GET" ? req.query : req.body;
      if (!url)
        return res.status(400).json({
          error: "Missing url parameter",
        });
      const response = await fetch(`https://v.api.aa1.cn/api/api-bz/temp.php?url=${encodeURIComponent(url)}`);
      if (!response.ok) throw new Error("Failed to fetch data");
      const data = await response.json();
      return res.status(200).json(data);
    } catch (err) {
      res.status(500).json({
        error: "Internal Server Error",
        details: err.message,
      });
    }
  },
};
