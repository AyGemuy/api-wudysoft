export default {
  name: "tebakan",
  aliases: [],
  description: "Tebakan (sumber: raw.githubusercontent.com)",
  category: "game",
  example: "/api/game/tebakan",
  required: [],
  methods: ["GET"],
  path: "/api/game/tebakan",
  async execute({ req, res }) {
    try {
      const src = await (
        await fetch("https://raw.githubusercontent.com/BochilTeam/database/master/games/tebaktebakan.json")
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
