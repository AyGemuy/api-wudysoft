import { RAPIDAPI_KEY } from "@/config/api";
const API_KEY = RAPIDAPI_KEY;
const RAPIDAPI_HOST = "chatgpt-best-price.p.rapidapi.com";
export default {
  name: "gptbest",
  aliases: [],
  description: "Endpoint Gptbest",
  category: "ai",
  example: "/api/ai/gptbest?input_url=https%3A%2F%2Fexample.com",
  required: ["input_url"],
  optional: ["prompt"],
  methods: ["GET", "POST"],
  path: "/api/ai/gptbest",
  async execute({ prompt = "Describe this", input_url, req, res }) {
    if (!input_url) {
      return res.status(400).json({
        error: "Input URL is required",
      });
    }
    const url = `https://${RAPIDAPI_HOST}/v1/chat/completions`;
    const options = {
      method: "POST",
      headers: {
        "x-rapidapi-key": API_KEY,
        "x-rapidapi-host": RAPIDAPI_HOST,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-3.5-turbo",
        messages: [
          {
            role: "user",
            content: prompt + "\n\n" + input_url,
          },
        ],
      }),
    };
    try {
      const response = await fetch(url, options);
      if (!response.ok) {
        throw new Error(`API error: ${response.statusText}`);
      }
      const data = await response.json();
      return res.status(200).json({
        result: data,
      });
    } catch (error) {
      res.status(500).json({
        error: error.message,
      });
    }
  },
};
