export default {
  name: "enchant",
  aliases: [],
  description: "Endpoint Enchant",
  category: "tools",
  example: "/api/tools/enchant",
  required: [],
  optional: ["text"],
  methods: ["GET", "POST"],
  path: "/api/tools/enchant",
  async execute({ text, req, res }) {
    if (!text || typeof text !== "string") {
      return res.status(400).json({
        message: "Harap masukkan teks yang ingin convert!",
      });
    }
    const charMap = {
      a: "ᔑ",
      b: "ʖ",
      c: "ᓵ",
      d: "↸",
      e: "ᒷ",
      f: "⎓",
      g: "⊣",
      h: "⍑",
      i: "╎",
      j: "⋮",
      k: "ꖌ",
      l: "ꖎ",
      m: "ᒲ",
      n: "リ",
      o: "𝙹",
      p: "!¡",
      q: "ᑑ",
      r: "∷",
      s: "ᓭ",
      t: "ℸ ̣",
      u: "⚍",
      v: "⍊",
      w: "∴",
      x: "̇/",
      y: "||",
      z: "⨅",
    };
    function cvtToEnchant(text) {
      return text
        .toLowerCase()
        .split("")
        .map(function (char) {
          return charMap[char] || char;
        })
        .join("");
    }
    try {
      const convertedText = cvtToEnchant(text);
      return res.status(200).json({
        input: text,
        converted: convertedText,
      });
    } catch (error) {
      console.error(error);
      return res.status(500).json({
        message: "Error during conversion",
        error: error,
      });
    }
  },
};
