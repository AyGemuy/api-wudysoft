import * as cfg from "@/config/api";
export default {
  name: "snippet-v3",
  aliases: [],
  description: "Endpoint Snippet V3",
  category: "maker",
  example: "/api/maker/snippet/v3?code=test",
  required: ["code"],
  optional: ["theme"],
  methods: ["GET", "POST"],
  path: "/api/maker/snippet/v3",
  async execute({ code, theme, req, res }) {
    if (!code)
      return res.status(400).json({
        error: 'Paramenter "code" diperlukan',
      });
    try {
      const queryParams = new URLSearchParams({
        code: code,
        theme: theme,
      }).toString();
      const url = `https://${cfg.DOMAIN_KOYEB}/carbon?${queryParams}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP error! Status: ${response.status}`);
      const arrayBuffer = await response.arrayBuffer();
      res.setHeader("Content-Type", "image/png");
      return res.status(200).end(Buffer.from(arrayBuffer));
    } catch (error) {
      return res.status(500).json({
        error: "Gagal memproses permintaan",
        details: error.message,
      });
    }
  },
};
