import axios from "axios";
const encodeKey = "c2stc3ZjcDBtWUZwaDgzaGJnYVBVRDhhMXdrdVdBTDZ3WHBrRlI4SVRyeEpnY1ZnbEQ4";
function decodeKey(encodedKey) {
  return Buffer.from(encodedKey, "base64").toString("utf-8");
}
export default {
  name: "moonshot",
  aliases: [],
  description: "Moonshot (sumber: api.moonshot.cn)",
  category: "ai",
  example: "/api/ai/moonshot?prompt=halo",
  required: ["prompt"],
  optional: ["model", "system"],
  methods: ["GET", "POST"],
  path: "/api/ai/moonshot",
  async execute({ prompt, model = "moonshot-v1-8k", system, req, res }) {
    const url = "https://api.moonshot.cn/v1/chat/completions";
    if (!prompt) {
      return res.status(400).json({
        error: "Prompt tidak diberikan",
      });
    }
    try {
      const messages = [
        {
          role: "user",
          content: prompt,
        },
        ...(system
          ? [
              {
                role: "system",
                content: system,
              },
            ]
          : []),
      ];
      const requestData = {
        model: model,
        messages: messages,
      };
      const { data } = await axios.post(url, requestData, {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${decodeKey(encodeKey)}`,
        },
      });
      return res.status(200).json({
        result: data,
      });
    } catch (error) {
      res.status(500).json({
        error: error.response?.data || error.message,
      });
    }
  },
};
