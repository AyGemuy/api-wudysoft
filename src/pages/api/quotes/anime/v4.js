import axios from "axios";
class AnimeQuotes {
  constructor() {
    this.databaseURL = "https://raw.githubusercontent.com/wolfgunblood/anime-quotes/main/data.json";
    this.animeQuotes = [];
  }
  async getQuote({ limit = 5 }) {
    try {
      const response = await axios.get(this.databaseURL);
      this.animeQuotes = response.data;
      const quotes = [];
      for (let i = 0; i < limit; i++) {
        const random = this.animeQuotes[Math.floor(Math.random() * this.animeQuotes.length)];
        quotes.push({
          quote: random.Quote,
          character: random.Character,
          anime: random.Anime,
        });
      }
      return quotes;
    } catch (error) {
      console.error("Error fetching anime quotes:", error);
      return [];
    }
  }
}
export default {
  name: "anime-v4",
  aliases: [],
  description: "Anime V4 (sumber: raw.githubusercontent.com)",
  category: "quotes",
  example: "/api/quotes/anime/v4",
  required: [],
  optional: ["limit"],
  methods: ["GET", "POST"],
  path: "/api/quotes/anime/v4",
  async execute({ limit, req, res }) {
    const quote = new AnimeQuotes();

    try {
      const result = await quote.getQuote({
        limit: Number(limit) || 5,
      });
      return res.status(200).json(result);
    } catch (err) {
      res.status(500).json({
        error: "Failed to fetch anime quotes",
        message: err.message,
      });
    }
  },
};
