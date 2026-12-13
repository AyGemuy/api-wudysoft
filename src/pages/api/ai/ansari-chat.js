import SpoofHead from "@/lib/spoof-head";
async function AnshariChat(message) {
  try {
    const url = "https://api.ansari.chat/api/v1/complete";
    const headers = {
      "Content-Type": "application/json",
      "User-Agent": "Postify/1.0.0",
      Referer: "https://ansari.chat/",
      Origin: "https://ansari.chat",
      ...SpoofHead(),
    };
    const body = JSON.stringify({
      messages: [
        {
          role: "user",
          content: message,
        },
      ],
    });
    const response = await fetch(url, {
      method: "POST",
      headers: headers,
      body: body,
    });
    const data = await response.json();
    return data;
  } catch (error) {
    console.error("Error:", error);
    return null;
  }
}
export default {
  name: "ansari-chat",
  aliases: [],
  description: "Ansari Chat (sumber: api.ansari.chat)",
  category: "ai",
  example: "/api/ai/ansari-chat?prompt=halo",
  required: ["prompt"],
  methods: ["GET", "POST"],
  path: "/api/ai/ansari-chat",
  async execute({ prompt, req, res }) {
    if (!prompt)
      return res.status(400).json({
        message: "No prompt provided",
      });
    const result = await AnshariChat(prompt);
    return res.status(200).json({
      result: typeof result === "object" ? result : result,
    });
  },
};
