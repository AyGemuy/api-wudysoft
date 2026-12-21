async function AiContinues(inputText, uid = "uid") {
  const params = new URLSearchParams({
    q: inputText,
    uid: uid,
    model: "gpt-4",
    cai: "",
  });
  try {
    const res = await fetch(`https://ai-continues.onrender.com/chatbox?${params.toString()}`, {
      headers: {
        "Content-Type": "application/json",
      },
    });
    return (await res.json()).answer;
  } catch (error) {
    console.error("AI response fetch failed:", error);
    throw new Error("AI response fetch failed.");
  }
}
export default {
  name: "chatbox-ai",
  aliases: ["/api/ai/chatboxai"],
  description: "Chatboxai (sumber: ai-continues.onrender.com)",
  category: "ai",
  example: "/api/ai/chatbox-ai",
  required: [],
  optional: ["prompt", "uid"],
  methods: ["GET", "POST"],
  path: "/api/ai/chatbox-ai",
  async execute({ prompt, uid, req, res }) {
    if (!(prompt || uid))
      return res.status(400).json({
        message: "No prompt provided",
      });
    const result = await AiContinues(prompt, uid);
    return res.status(200).json({
      result: typeof result === "object" ? result : result,
    });
  },
};
