async function IdeaGenerator(prompt) {
  try {
    const response = await fetch("https://www.ideagenerator.ai/api/generate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent":
          "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Mobile Safari/537.36",
        Referer: "https://www.ideagenerator.ai/?ref=taaft&utm_source=taaft&utm_medium=referral",
      },
      body: JSON.stringify({
        ideasFor: prompt,
        gpt4Enabled: false,
      }),
    });
    const responseText = await response.text();
    return responseText
      .split('{"ideasContent":"')
      .slice(1)
      .map(function (part) {
        try {
          return JSON.parse(`{"ideasContent":"${part.slice(0, -2)}"}`).ideasContent;
        } catch {
          return "";
        }
      })
      .join("");
  } catch (error) {
    console.error("Error in IdeaGenerator:", error);
    return "";
  }
}
export default {
  name: "idea-generator",
  aliases: [],
  description: "Idea Generator (sumber: ideagenerator.ai)",
  category: "ai",
  example: "/api/ai/idea-generator?prompt=halo",
  required: ["prompt"],
  methods: ["GET", "POST"],
  path: "/api/ai/idea-generator",
  async execute({ prompt, req, res }) {
    if (!prompt)
      return res.status(400).json({
        message: "No prompt provided",
      });
    const result = await IdeaGenerator(prompt);
    return res.status(200).json({
      result: typeof result === "object" ? result : result,
    });
  },
};
