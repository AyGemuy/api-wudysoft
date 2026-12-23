export default {
  name: "family-100",
  aliases: ["/api/game/family100"],
  description: "Family100 (sumber: raw.githubusercontent.com)",
  required: [],
  methods: ["GET"],
  async execute({ req, res }) {
    try {
      const src = await (
        await fetch("https://raw.githubusercontent.com/BochilTeam/database/master/games/family100.json")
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
