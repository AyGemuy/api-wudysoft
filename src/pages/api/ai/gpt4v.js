import axios from "axios";
import { randomUUID as uuidv4 } from "node:crypto";
export default {
  name: "gpt4v",
  aliases: [],
  description: "Gpt4v (sumber: gpt4vnet.erweima.ai)",
  category: "ai",
  example: "/api/ai/gpt4v?prompt=halo",
  required: ["prompt"],
  methods: ["GET", "POST"],
  path: "/api/ai/gpt4v",
  async execute({ prompt, req, res }) {
    if (!prompt) {
      return res.status(400).json({
        error: "Prompt is required",
      });
    }
    const url = "https://gpt4vnet.erweima.ai/api/v1/chat/gpt4o/chat";
    const sessionId = uuidv4();
    const headers = {
      "Content-Type": "application/json",
      authorization: "",
      uniqueId: sessionId,
      verify: "",
      "User-Agent":
        "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
      Referer: "https://gpt4v.net/app/d200cf4a57ed2fd7cbb7e91cb872c80f",
    };
    const data = {
      prompt: prompt,
      sessionId: sessionId,
      attachments: [],
    };
    try {
      const response = await axios.post(url, data, {
        headers: headers,
      });
      const parsedData = response.data
        .split("\n")
        .map(function (line) {
          try {
            return JSON.parse(line).data.message;
          } catch (error) {
            return "";
          }
        })
        .filter(function (line) {
          return line.trim() !== "";
        })
        .join("");
      return res.status(200).json({
        result: parsedData,
      });
    } catch (error) {
      console.error("Error fetching data:", error);
      res.status(500).json({
        error: "Error fetching data",
      });
    }
  },
};
