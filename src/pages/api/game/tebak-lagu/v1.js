export default {
  name: "tebak-lagu-v1",
  aliases: [],
  description: "Tebak Lagu V1 (sumber: raw.githubusercontent.com)",
  required: [],
  methods: ["GET"],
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
