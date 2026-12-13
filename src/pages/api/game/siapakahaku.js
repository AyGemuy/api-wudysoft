export default {
  name: "siapakahaku",
  aliases: [],
  description: "Siapakahaku (sumber: raw.githubusercontent.com)",
  category: "game",
  example: "/api/game/siapakahaku",
  required: [],
  methods: ["GET"],
  path: "/api/game/siapakahaku",
  async execute({ req, res }) {
    try {
      const src = await (
        await fetch("https://raw.githubusercontent.com/BochilTeam/database/master/games/siapakahaku.json")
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
