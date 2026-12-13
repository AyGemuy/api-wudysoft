export default {
  name: "palm-v1",
  aliases: [],
  description: "Palm V1 (sumber: palmassistant.up.railway.app)",
  category: "ai",
  example: "/api/ai/palm/v1?prompt=halo",
  required: ["prompt"],
  methods: ["GET", "POST"],
  path: "/api/ai/palm/v1",
  async execute({ prompt, req, res }) {
    if (!prompt) {
      return res.status(400).json({
        error: "Missing required query parameter: prompt",
      });
    }
    const url = "https://palmassistant.up.railway.app/generateResponse";
    const headers = {
      "Content-Type": "application/json",
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 13_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36",
    };
    const body = JSON.stringify({
      user_message: prompt,
    });
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: headers,
        body: body,
      });
      if (response.ok) {
        const data = await response.json();
        return res.status(200).json(data);
      } else {
        const errorData = await response.json();
        return res.status(response.status).json(errorData);
      }
    } catch (error) {
      return res.status(500).json({
        error: "Internal Server Error",
        details: error.message,
      });
    }
  },
};
