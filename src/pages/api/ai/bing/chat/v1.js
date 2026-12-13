export default {
  name: "bing-chat-v1",
  aliases: [],
  description: "Bing Chat V1 (sumber: loco.web.id)",
  category: "ai",
  example: "/api/ai/bing/chat/v1?prompt=halo",
  required: ["prompt"],
  methods: ["GET", "POST"],
  path: "/api/ai/bing/chat/v1",
  async execute({ prompt, req, res }) {
    if (!prompt) {
      return res.status(400).json({
        error: 'Paramenter "prompt" diperlukan.',
      });
    }
    try {
      const response = await fetch(
        `https://loco.web.id/wp-content/uploads/api/v1/bingai.php?q=${encodeURIComponent(prompt)}`
      );
      if (!response.ok) throw new Error(`Gagal fetch data: ${response.statusText}`);
      const data = await response.json();
      return res.status(200).json(data);
    } catch (error) {
      return res.status(500).json({
        error: error.message,
      });
    }
  },
};
