async function Bubblegum(prompt, style = "Creative", invoice = 0) {
  try {
    const sign = await (await fetch("https://effulgent-bubblegum-e2f5df.netlify.app/api/create")).json();
    const response = await fetch("https://effulgent-bubblegum-e2f5df.netlify.app/api/sydney", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        conversationId: sign?.conversationId,
        encryptedconversationsignature: sign?.encryptedconversationsignature,
        clientId: sign?.clientId,
        invocationId: invoice,
        conversationStyle: style,
        prompt: prompt,
      }),
    });
    const jsonString = await response.text();
    const responses =
      jsonString
        .split("")
        .map(function (s) {
          try {
            return JSON.parse(s);
          } catch {
            return null;
          }
        })
        .filter(function (v) {
          return v?.item;
        }) || [];
    const json = responses[0];
    return (
      json?.item.messages
        .filter(function (e) {
          return e.messageType === "Chat";
        })
        .reverse()[0] ||
      json?.item.messages
        .filter(function (e) {
          return e.author === "bot" && e.adaptiveCards[0]?.body[0]?.type === "TextBlock";
        })
        .reverse()[0]
    );
  } catch (error) {
    console.error("Error in BingChat:", error);
    throw error;
  }
}
export default {
  name: "bing-chat",
  aliases: ["/api/ai/bingchat"],
  description: "Bingchat (sumber: effulgent-bubblegum-e2f5df.netlify.app)",
  category: "ai",
  example: "/api/ai/bing-chat",
  required: [],
  optional: ["prompt", "style", "invoice"],
  methods: ["GET", "POST"],
  path: "/api/ai/bing-chat",
  async execute({ prompt, style, invoice, req, res }) {
    if (!(prompt || style || invoice))
      return res.status(400).json({
        message: "No prompt, style, invoice provided",
      });
    const result = await Bubblegum(prompt, style, invoice);
    Promise.resolve(result)
      .then(function () {
        console.log("Query processing complete!");
      })
      .catch(function (error) {
        console.error("Error processing query:", error);
      });
    return res.status(200).json({
      result: typeof result === "object" ? result : result,
    });
  },
};
