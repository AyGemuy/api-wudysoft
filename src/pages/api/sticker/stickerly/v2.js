export default {
  name: "stickerly-v2",
  aliases: [],
  description: "Stickerly V2 (sumber: weeb-api.vercel.app)",
  category: "sticker",
  example: "/api/sticker/stickerly/v2?url=https%3A%2F%2Fexample.com",
  required: ["url"],
  methods: ["GET", "POST"],
  path: "/api/sticker/stickerly/v2",
  async execute({ url, req, res }) {
    if (!url) {
      return res.status(400).json({
        error: "URL parameter is required",
      });
    }
    try {
      const response = await fetch(`https://weeb-api.vercel.app/stickerly?url=${encodeURIComponent(url)}`);
      const data = await response.json();
      if (response.ok) {
        return res.status(200).json(data);
      } else {
        return res.status(response.status).json(data);
      }
    } catch (error) {
      return res.status(500).json({
        error: "Failed to fetch data from Stickerly API",
      });
    }
  },
};
