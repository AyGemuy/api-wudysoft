import * as unlimitedAi from "unlimited-ai";

const ai = unlimitedAi.default || unlimitedAi;
const defaultModels = new Set([
  "gpt-4o-mini-free",
  "gpt-4o-mini",
  "gpt-4o-free",
  "gpt-4-turbo-2024-04-09",
  "gpt-4o-2024-08-06",
  "grok-2",
  "grok-2-mini",
  "claude-3-opus-20240229",
  "claude-3-opus-20240229-gcp",
  "claude-3-sonnet-20240229",
  "claude-3-5-sonnet-20240620",
  "claude-3-haiku-20240307",
  "claude-2.1",
  "gemini-1.5-flash-exp-0827",
  "gemini-1.5-pro-exp-0827",
]);

export default {
  name: "unlimited",
  aliases: [],
  description: "Endpoint Unlimited",
  category: "ai",
  example: "/api/ai/unlimited",
  required: [],
  methods: ["GET", "POST"],
  path: "/api/ai/unlimited",
  async execute({ req, res }) {
    const src = (req.method === "GET" ? req.query : req.body) || {};
    const { model, action, prompt, system, assistant, word, list } = src;

    try {
      let result = null;
      if (action === "models" || action === "allModels") {
        result =
          typeof ai.allModels === "function" && action === "allModels" ? await ai.allModels() : await ai.models();
      } else if (action === "search" && word) {
        result = await ai.searchModels(word, list === "true");
      } else if (action === "generate" && prompt) {
        if (!model) {
          return res.status(400).json({
            error: "Missing 'model' parameter",
            availableModels: Array.from(defaultModels),
          });
        }
        const messages = [
          system ? { role: "system", content: system } : null,
          { role: "user", content: prompt },
          assistant ? { role: "assistant", content: assistant } : null,
        ].filter(Boolean);
        result = await ai.generate(model, messages);
      } else {
        return res.status(400).json({
          error: "Invalid action or missing required parameters",
          message: "Use action=models, action=search&word=gpt, or action=generate&model=...&prompt=Hello!",
        });
      }
      return res.status(200).json({ result });
    } catch (error) {
      return res.status(500).json({
        error: "Something went wrong",
        message: `An error occurred: ${error?.message || "Unknown error"}. Please try again later.`,
      });
    }
  },
};
