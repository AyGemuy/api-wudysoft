async function Draw(prompt) {
  try {
    const encodedAuth = "QmVhcmVyIGhmX1RaaVFreGZGdVlaR3l2dHhuY01hUkFrYnhXbHVZRFpEUU8=";
    const decodedAuth = Buffer.from(encodedAuth, "base64").toString("utf8");
    const response = await fetch("https://api-inference.huggingface.co/models/prompthero/openjourney-v2", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        Authorization: decodedAuth,
      },
      body: JSON.stringify({
        inputs: prompt,
      }),
    });
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`API request failed with status ${response.status}: ${errorText}`);
    }
    const blob = await response.blob();
    const arrayBuffer = await blob.arrayBuffer();
    return Buffer.from(arrayBuffer);
  } catch (error) {
    console.error("Error fetching image:", error);
    throw error;
  }
}
export default {
  name: "open-journey",
  aliases: ["/api/ai/openjourney"],
  description: "Openjourney (sumber: api-inference.huggingface.co)",
  category: "ai",
  example: "/api/ai/open-journey?prompt=halo",
  required: ["prompt"],
  methods: ["GET", "POST"],
  path: "/api/ai/open-journey",
  async execute({ prompt, req, res }) {
    if (!prompt) {
      return res.status(400).json({
        error: "Prompt is required",
      });
    }
    try {
      const imageBuffer = await Draw(prompt);
      res.setHeader("Content-Type", "image/jpeg");
      return res.status(200).send(imageBuffer);
    } catch (error) {
      console.error("Error in handler:", error);
      res.status(500).json({
        error: error.message,
      });
    }
  },
};
