import axios from "axios";
class MemeGenerator {
  constructor() {
    this.api = "https://api.memegen.link";
    this.chars = {
      " ": "_",
      _: "__",
      "-": "--",
      "\n": "~n",
      "?": "~q",
      "&": "~a",
      "%": "~p",
      "#": "~h",
      "/": "~s",
      "\\": "~b",
      "<": "~l",
      ">": "~g",
      '"': "''",
    };
  }
  encodeText(text) {
    if (!text || !String(text).trim() || String(text).trim() === "_") {
      return "_";
    }
    return String(text)
      .trim()
      .split("")
      .map(
        function (c) {
          return this.chars[c] || c;
        }.bind(this)
      )
      .join("");
  }
  async getFonts() {
    try {
      const { data } = await axios.get(`${this.api}/fonts`, {
        timeout: 15e3,
      });
      return data.map(function (v) {
        return v.id;
      });
    } catch {
      return ["impact", "arial", "helvetica", "comic-sans"];
    }
  }
  async getTemplates() {
    try {
      const { data } = await axios.get(`${this.api}/templates`, {
        timeout: 15e3,
      });
      return data.map(function (t) {
        return t.id;
      });
    } catch {
      return ["buzz", "doge", "drake", "fine", "kermit"];
    }
  }
  createDirectCustomUrl(bgUrl, top, bottom, font = null) {
    const encodedTop = this.encodeText(top);
    const encodedBottom = this.encodeText(bottom);
    let finalUrl = `${this.api}/images/custom/${encodedTop}/${encodedBottom}.png?background=${encodeURIComponent(bgUrl)}`;
    if (font) finalUrl += `&font=${encodeURIComponent(font)}`;
    return {
      url: finalUrl,
    };
  }
  createTemplateUrl(templateId, top, bottom) {
    const encodedTop = this.encodeText(top);
    const encodedBottom = this.encodeText(bottom);
    return {
      url: `${this.api}/images/${templateId}/${encodedTop}/${encodedBottom}.png`,
    };
  }
  async fetchBuffer(imageUrl) {
    const { data } = await axios.get(imageUrl, {
      responseType: "arraybuffer",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
      timeout: 3e4,
    });
    return Buffer.from(data);
  }
}
export default {
  name: "memegen-v1",
  aliases: [],
  description: "Memegen V1 (sumber: api.memegen.link)",
  category: "maker",
  example: "/api/maker/memegen/v1",
  required: [],
  optional: ["action", "link", "url", "image", "top", "bottom", "font", "template", "output"],
  options: { action: ["fonts", "templates", "generate"] },
  methods: ["GET", "POST"],
  path: "/api/maker/memegen/v1",
  async execute({ req, res, ...params }) {
    const memeGen = new MemeGenerator();

    const action = params.action || "generate";
    const link = params.link || params.url || params.image;
    const top = params.top ?? "";
    const bottom = params.bottom ?? "";
    const font = params.font || null;
    const template = params.template || null;
    const output = params.output || "buffer";
    try {
      switch (action) {
        case "fonts":
          return res.status(200).json(await memeGen.getFonts());
        case "templates":
          return res.status(200).json(await memeGen.getTemplates());
        case "generate":
          let memeUrlObj = null;
          if (template) {
            memeUrlObj = memeGen.createTemplateUrl(template, top, bottom);
          } else if (link) {
            if (!/^https?:\/\/.+/i.test(link)) {
              return res.status(400).json({
                status: false,
                error: "URL gambar tidak valid.",
              });
            }
            memeUrlObj = memeGen.createDirectCustomUrl(link, top, bottom, font);
          } else {
            return res.status(400).json({
              status: false,
              error: "Parameter 'link' atau 'template' diperlukan.",
            });
          }
          if (output === "url") {
            return res.status(200).json({
              status: true,
              url: memeUrlObj.url,
            });
          }
          const imageBuffer = await memeGen.fetchBuffer(memeUrlObj.url);
          if (output === "base64") {
            return res.status(200).json({
              status: true,
              base64: `data:image/png;base64,${imageBuffer.toString("base64")}`,
            });
          }
          res.setHeader("Content-Type", "image/png");
          res.setHeader("Cache-Control", "public, max-age=86400");
          return res.status(200).send(imageBuffer);
        default:
          return res.status(400).json({
            status: false,
            error: "Aksi tidak valid. Gunakan 'fonts', 'templates', atau 'generate'.",
          });
      }
    } catch (error) {
      console.error("[MEMEGEN API ERROR]:", error?.message || error);
      return res.status(500).json({
        status: false,
        error: error?.message || "Terjadi kesalahan saat memproses gambar meme.",
      });
    }
  },
};
