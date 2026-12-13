export default {
  name: "emoji",
  aliases: [],
  description: "Emoji (sumber: emoji-api.com)",
  category: "game",
  example: "/api/game/emoji",
  required: [],
  methods: ["GET"],
  path: "/api/game/emoji",
  async execute({ req, res }) {
    try {
      const src = await (
        await fetch("https://emoji-api.com/emojis?access_key=b7e74af2d49675275c934455de1ef48fe8b6c0a3")
      ).json();
      const json = src[Math.floor(Math.random() * src.length)];
      return res.status(200).json(json);
    } catch {
      res.status(500).json({
        error: "Failed to fetch data",
      });
    }
  },
};
