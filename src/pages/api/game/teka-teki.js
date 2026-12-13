export default {
  name: "teka-teki",
  aliases: [],
  description: "Teka Teki (sumber: raw.githubusercontent.com)",
  category: "game",
  example: "/api/game/teka-teki",
  required: [],
  methods: ["GET"],
  path: "/api/game/teka-teki",
  async execute({ req, res }) {
    try {
      const src = await (
        await fetch("https://raw.githubusercontent.com/BochilTeam/database/master/games/tekateki.json")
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
