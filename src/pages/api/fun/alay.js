export default {
  name: "alay",
  aliases: [],
  description: "Endpoint Alay",
  category: "fun",
  example: "/api/fun/alay?text=halo",
  required: ["text"],
  methods: ["GET", "POST"],
  path: "/api/fun/alay",
  async execute({ text, req, res }) {
    if (!text) {
      return res.status(400).json({
        error: "Paramenter 'text' diperlukan",
      });
    }
    const result = text
      .replace(/[a-z]/gi, function (v) {
        return Math.random() > 0.5 ? v[["toLowerCase", "toUpperCase"][Math.floor(2 * Math.random())]]() : v;
      })
      .replace(/[abegiors]/gi, function (v) {
        if (Math.random() > 0.5) return v;
        switch (v.toLowerCase()) {
          case "a":
            return "4";
          case "b":
            return Math.random() > 0.5 ? "8" : "13";
          case "e":
            return "3";
          case "g":
            return Math.random() > 0.5 ? "6" : "9";
          case "i":
            return "1";
          case "o":
            return "0";
          case "r":
            return "12";
          case "s":
            return "5";
        }
      });
    return res.status(200).json({
      result: result,
    });
  },
};
