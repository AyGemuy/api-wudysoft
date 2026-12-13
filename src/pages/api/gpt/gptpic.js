import axios from "axios";
export default {
  name: "gptpic",
  aliases: [],
  description: "Gptpic (sumber: chat-gpt.pictures)",
  category: "gpt",
  example: "/api/gpt/gptpic?captionInput=test",
  required: ["captionInput"],
  optional: ["captionModel"],
  methods: ["GET", "POST"],
  path: "/api/gpt/gptpic",
  async execute({ prompt: captionInput, captionModel = "default", req, res }) {
    if (!captionInput) {
      return res.status(400).json({
        error: "Prompt is required",
      });
    }
    try {
      const response = await axios.post(
        "https://chat-gpt.pictures/api/generateImage",
        {
          captionInput: captionInput,
          captionModel: captionModel,
        },
        {
          headers: {
            "Content-Type": "application/json",
          },
        }
      );
      return res.status(200).json(response.data);
    } catch (error) {
      console.error("Error:", error.response?.data || error.message);
      return res.status(error.response?.status || 500).json({
        message: error.response?.data || "Internal server error",
      });
    }
  },
};
