import axios from "axios";
async function fetchData(url, body) {
  try {
    const response = await axios.post(url, body, {
      headers: {
        "Content-Type": "application/json",
      },
    });
    return response.data;
  } catch (error) {
    console.error("An error occurred:", error.response?.data || error.message);
    throw error;
  }
}
async function ToolbotAI(desire) {
  try {
    const data = await fetchData("https://www.toolbot.ai/api/generate", {
      desire: desire,
    });
    const { description, prompt } = data.result[0];
    return await fetchData("https://www.toolbot.ai/api/query", {
      toolDescription: description,
      query: prompt,
    });
  } catch (error) {
    console.error("An error occurred:", error.response?.data || error.message);
    throw error;
  }
}
export default {
  name: "toolbot",
  aliases: [],
  description: "Toolbot (sumber: toolbot.ai)",
  category: "gpt",
  example: "/api/gpt/toolbot?desire=test",
  required: ["desire"],
  methods: ["GET", "POST"],
  path: "/api/gpt/toolbot",
  async execute({ prompt: desire, req, res }) {
    if (!desire) {
      return res.status(400).json({
        error: "Prompt is required",
      });
    }
    try {
      const result = await ToolbotAI(desire);
      return res.status(200).json({
        result: result,
      });
    } catch (error) {
      console.error("An error occurred:", error.response?.data || error.message);
      return res.status(error.response?.status || 500).json({
        message: error.response?.data || "Internal server error",
      });
    }
  },
};
