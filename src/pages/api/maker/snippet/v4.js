import * as cfg from "@/config/api";
export default {
  name: "snippet-v4",
  aliases: [],
  description: "Endpoint Snippet V4",
  category: "maker",
  example: "/api/maker/snippet/v4?code=test",
  required: ["code"],
  optional: ["colors", "font", "lang", "bg"],
  methods: ["GET", "POST"],
  path: "/api/maker/snippet/v4",
  async execute({ code, colors, font, lang, bg, req, res }) {
    if (!code)
      return res.status(400).json({
        error: 'Paramenter "code" diperlukan',
      });
    try {
      const queryParams = new URLSearchParams({
        code: code,
        colors: colors,
        font: font,
        lang: lang,
        bg: bg,
      }).toString();
      const url = `https://${cfg.DOMAIN_KOYEB}/recoded?${queryParams}`;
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
