export default {
  name: "asah-otak",
  aliases: ["/api/game/asahotak"],
  description: "Asahotak (sumber: raw.githubusercontent.com)",
  category: "game",
  example: "/api/game/asah-otak",
  required: [],
  methods: ["GET"],
  path: "/api/game/asah-otak",
  async execute({ req, res }) {
    try {
      const src = await (
        await fetch("https://raw.githubusercontent.com/BochilTeam/database/master/games/asahotak.json")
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
