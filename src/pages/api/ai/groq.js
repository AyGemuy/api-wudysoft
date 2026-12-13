async function groq(q) {
  try {
    const { data } = await (await fetch("https://api-zenn.vercel.app/api/ai/groq?q=" + q))?.json();
    return data;
  } catch (error) {
    throw new Error("Error:", error.message);
  }
}
export default {
  name: "groq",
  aliases: [],
  description: "Groq (sumber: api-zenn.vercel.app)",
  category: "ai",
  example: "/api/ai/groq?prompt=halo",
  required: ["prompt"],
  methods: ["GET", "POST"],
  path: "/api/ai/groq",
  async execute({ prompt, req, res }) {
    if (!prompt)
      return res.status(400).json({
        message: "No prompt provided",
      });
    const result = await groq(prompt);
    return res.status(200).json({
      result: typeof result === "object" ? result : result,
    });
  },
};
