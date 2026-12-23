import * as cfg from "@/config/api";
export default {
  name: "web-cookie-v1",
  aliases: [],
  description: "Web Cookie V1 (sumber: google.com)",
  required: ["url"],
  methods: ["GET", "POST"],
  async execute({ url = "https://google.com", req, res }) {
    if (!url) {
      return res.status(400).json({
        status: "error",
      });
    }
    try {
      const response = await fetch(`https://${cfg.DOMAIN_KOYEB}/cookie?url=${url}`);
      if (!response.ok) {
        return res.status(response.status).json({
          status: "error",
        });
      }
      const data = await response.json();
      return res.status(200).json(data);
    } catch (error) {
      res.status(500).json({
        status: "error",
        message: "Terjadi kesalahan saat memproses permintaan.",
        error: error.message,
      });
    }
  },
};
