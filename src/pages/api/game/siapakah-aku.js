export default {
  name: "siapakah-aku",
  aliases: ["/api/game/siapakahaku","/api/game/tebak-siapa"],
  description: "Siapakahaku (sumber: raw.githubusercontent.com)",
  category: "game",
  example: "/api/game/siapakah-aku",
  required: [],
  methods: ["GET"],
  path: "/api/game/siapakah-aku",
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
