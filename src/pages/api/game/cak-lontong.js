export default {
  name: "cak-lontong",
  aliases: [],
  description: "Cak Lontong (sumber: raw.githubusercontent.com)",
  category: "game",
  example: "/api/game/cak-lontong",
  required: [],
  methods: ["GET"],
  path: "/api/game/cak-lontong",
  async execute({ req, res }) {
    try {
      const src = await (
        await fetch("https://raw.githubusercontent.com/BochilTeam/database/master/games/caklontong.json")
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
