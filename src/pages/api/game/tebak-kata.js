export default {
  name: "tebak-kata",
  aliases: [],
  description: "Tebak Kata (sumber: raw.githubusercontent.com)",
  category: "game",
  example: "/api/game/tebak-kata",
  required: [],
  methods: ["GET"],
  path: "/api/game/tebak-kata",
  async execute({ req, res }) {
    try {
      const src = await (
        await fetch("https://raw.githubusercontent.com/BochilTeam/database/master/games/tebakkata.json")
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
