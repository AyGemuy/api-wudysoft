export default {
  name: "tebak-jkt48",
  aliases: [],
  description: "Tebak Jkt48 (sumber: api.crstlnz.my.id)",
  category: "game",
  example: "/api/game/tebak-jkt48",
  required: [],
  methods: ["GET"],
  path: "/api/game/tebak-jkt48",
  async execute({ req, res }) {
    try {
      const src = await (await fetch("https://api.crstlnz.my.id/api/member?group=jkt48")).json();
      const json = src[Math.floor(Math.random() * src.length)];
      return res.status(200).json(json);
    } catch {
      res.status(500).json({
        error: "Failed to fetch data",
      });
    }
  },
};
