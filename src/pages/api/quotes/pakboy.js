async function pantunpakboy() {
  try {
    const url = "https://raw.githubusercontent.com/orderku/db/main/dbbot/random/pantunpakboy.json";
    let res = await fetch(url);
    let data = await res.json();
    return data;
  } catch (error) {
    console.error(error);
    return [];
  }
}
export default {
  name: "pakboy",
  aliases: [],
  description: "Pakboy (sumber: raw.githubusercontent.com)",
  category: "quotes",
  example: "/api/quotes/pakboy",
  required: [],
  methods: ["GET"],
  path: "/api/quotes/pakboy",
  async execute({ req, res }) {
    try {
      const pantun = await pantunpakboy();
      if (pantun.length > 0) {
        const randomPantun = pantun[Math.floor(Math.random() * pantun.length)];
        return res.status(200).json({
          quote: randomPantun.result,
        });
      } else {
        res.status(404).json({
          error: "No pantun found",
        });
      }
    } catch (error) {
      console.error(error);
      res.status(500).json({
        error: "Internal Server Error",
      });
    }
  },
};
