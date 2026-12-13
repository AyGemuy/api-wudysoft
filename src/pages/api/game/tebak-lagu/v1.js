export default {
  name: "tebak-lagu-v1",
  aliases: [],
  description: "Tebak Lagu V1 (sumber: raw.githubusercontent.com)",
  category: "game",
  example: "/api/game/tebak-lagu/v1",
  required: [],
  methods: ["GET"],
  path: "/api/game/tebak-lagu/v1",
  async execute({ req, res }) {
    try {
      const src = await (await fetch("https://raw.githubusercontent.com/qisyana/scrape/main/tebaklagu.json")).json();
      const json = src[Math.floor(Math.random() * src.length)];
      return res.status(200).json(json);
    } catch {
      res.status(500).json({
        error: "Failed to fetch data",
      });
    }
  },
};
