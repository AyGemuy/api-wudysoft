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
  required: ["prompt"],
  methods: ["GET", "POST"],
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
