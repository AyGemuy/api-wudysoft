export default {
  name: "tebak-anime",
  aliases: [],
  description: "Tebak Anime (sumber: api.jikan.moe)",
  required: [],
  methods: ["GET"],
  async execute({ req, res }) {
    try {
      const src = await (await fetch("https://api.jikan.moe/v4/random/characters")).json();
      const json = src.data;
      return res.status(200).json(json);
    } catch {
      res.status(500).json({
        error: "Failed to fetch data",
      });
    }
  },
};
