import * as cfg from "@/config/api";
export default {
  name: "snippet-v2",
  aliases: [],
  description: "Endpoint Snippet V2",
  category: "maker",
  example: "/api/maker/snippet/v2?code=test",
  required: ["code"],
  optional: ["title", "theme", "language", "darkMode", "background"],
  methods: ["GET", "POST"],
  path: "/api/maker/snippet/v2",
  async execute({
    code,
    title = "app.js",
    theme = "supabase",
    language = "",
    darkMode = "true",
    background = "false",
    req,
    res,
  }) {
    if (!code) {
      return res.status(400).json({
        error: 'Paramenter "code" diperlukan',
      });
    }
    try {
      const encodedCode = Buffer.from(code).toString("base64");
      const queryParams = new URLSearchParams({
        code: encodedCode,
        title: title,
        theme: theme,
        language: language,
        darkMode: darkMode,
        background: background,
      }).toString();
      const url = `https://${cfg.DOMAIN_KOYEB}/rayso?${queryParams}`;
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }
      const arrayBuffer = await response.arrayBuffer();
      res.setHeader("Content-Type", "image/png");
      return res.status(200).end(Buffer.from(arrayBuffer));
    } catch (error) {
      console.error("Error processing request:", error);
      return res.status(500).json({
        error: "Gagal memproses permintaan",
        details: error.message,
      });
    }
  },
};
