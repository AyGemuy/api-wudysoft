export default {
  name: "tebak-lirik",
  aliases: [],
  description: "Tebak Lirik (sumber: raw.githubusercontent.com)",
  category: "game",
  example: "/api/game/tebak-lirik",
  required: [],
  methods: ["GET"],
  path: "/api/game/tebak-lirik",
  async execute({ req, res }) {
    try {
      const src = await (
        await fetch("https://raw.githubusercontent.com/BochilTeam/database/master/games/tebaklirik.json")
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
