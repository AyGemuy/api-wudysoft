import axios from "axios";
export default {
  name: "chattv",
  aliases: [],
  description: "Chattv (sumber: chattv.vercel.app)",
  required: ["prompt"],
  methods: ["GET", "POST"],
  async execute({ prompt, req, res }) {
    if (!prompt) {
      return res.status(400).json({
        error: "Prompt is required",
      });
    }
    try {
      const response = await axios.post("https://chattv.vercel.app/api/generate-response", {
        message: prompt,
      });
      return res.status(200).json({
        result: response.data,
      });
    } catch (error) {
      return res.status(500).json({
        error: "Internal Server Error",
      });
    }
  },
};
