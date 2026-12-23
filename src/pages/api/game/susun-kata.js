export default {
  name: "susun-kata",
  aliases: ["/api/game/susunkata"],
  description: "Susunkata (sumber: raw.githubusercontent.com)",
  required: [],
  methods: ["GET"],
  async execute({ req, res }) {
    try {
      const src = await (
        await fetch("https://raw.githubusercontent.com/BochilTeam/database/master/games/susunkata.json")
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
