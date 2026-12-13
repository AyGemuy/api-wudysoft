export default {
  name: "lengkapi-kalimat",
  aliases: [],
  description: "Lengkapi Kalimat (sumber: raw.githubusercontent.com)",
  category: "game",
  example: "/api/game/lengkapi-kalimat",
  required: [],
  methods: ["GET"],
  path: "/api/game/lengkapi-kalimat",
  async execute({ req, res }) {
    try {
      const src = await (
        await fetch("https://raw.githubusercontent.com/qisyana/scrape/main/lengkapikalimat.json")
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
