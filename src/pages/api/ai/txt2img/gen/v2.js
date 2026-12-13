import axios from "axios";
export default {
  name: "txt2img-gen-v2",
  aliases: [],
  description: "Txt2img Gen V2 (sumber: imgen.duck.mom)",
  category: "ai",
  example: "/api/ai/txt2img/gen/v2?prompt=halo",
  required: ["prompt"],
  methods: ["GET", "POST"],
  path: "/api/ai/txt2img/gen/v2",
  async execute({ prompt, req, res }) {
    if (!prompt) {
      return res.status(400).json({
        error: "Prompt parameter is required",
      });
    }
    const imageUrl = `https://imgen.duck.mom/prompt/${encodeURIComponent(prompt)}`;
    try {
      const response = await axios.get(imageUrl, {
        responseType: "arraybuffer",
      });
      res.setHeader("Content-Type", "image/png");
      res.setHeader("Content-Disposition", 'inline; filename="generated_image.png"');
      res.end(response.data);
    } catch (error) {
      return res.status(500).json({
        error: "Failed to fetch the image",
      });
    }
  },
};
