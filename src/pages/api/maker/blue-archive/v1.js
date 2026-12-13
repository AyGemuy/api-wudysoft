import * as cfg from "@/config/api";
export default {
  name: "blue-archive-v1",
  aliases: [],
  description: "Endpoint Blue Archive V1",
  category: "maker",
  example: "/api/maker/blue-archive/v1?text=halo",
  required: ["text"],
  methods: ["GET", "POST"],
  path: "/api/maker/blue-archive/v1",
  async execute({ text, req, res }) {
    if (!text)
      return res.status(400).json({
        error: 'Paramenter "text" diperlukan',
      });
    try {
      const url = `https://${cfg.DOMAIN_KOYEB}/balogo?text=${encodeURIComponent(text)}`;
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }
      const arrayBuffer = await response.arrayBuffer();
      console.log("Query processing complete!");
      res.setHeader("Content-Type", "image/png");
      return res.status(200).send(Buffer.from(arrayBuffer));
    } catch (error) {
      console.error("Error processing query:", error);
      return res.status(500).json({
        error: "Gagal memproses permintaan",
      });
    }
  },
};
