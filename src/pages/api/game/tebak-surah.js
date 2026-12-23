export default {
  name: "tebak-surah",
  aliases: [],
  description: "Tebak Surah (sumber: api.alquran.cloud)",
  required: [],
  methods: ["GET"],
  async execute({ req, res }) {
    try {
      function getRandomAyah() {
        return Math.floor(Math.random() * 6236) + 1;
      }
      const src = await fetch(`https://api.alquran.cloud/v1/ayah/${getRandomAyah()}/ar.alafasy`);
      const json = await src.json();
      if (json && json.data) {
        return res.status(200).json(json.data);
      } else {
        throw new Error("Data tidak ditemukan");
      }
    } catch (error) {
      res.status(500).json({
        error: "Failed to fetch data",
      });
    }
  },
};
