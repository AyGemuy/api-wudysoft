import axios from "axios";
import * as cheerio from "cheerio";
class Linktree {
  async get_info({ input }) {
    try {
      const target = this._norm(input);
      const { data: html } = await axios.get(target, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36",
          "Accept-Language": "id-ID,en-US;q=0.9",
        },
        timeout: 3e4,
      });
      const $ = cheerio.load(html);
      const json = JSON.parse($("#__NEXT_DATA__").html());
      const acc = json.props.pageProps.account;
      if (!acc) throw new Error("Account not found");
      const flatUser = {
        id: acc.id,
        username: acc.username,
        title: acc.pageTitle,
        bio: acc.description,
        avatar: acc.profilePictureUrl || acc.customAvatar,
        tier: acc.tier,
        url: target,
        timezone: acc.timezone,
        meta_title: acc.dynamicMetaTitle,
        meta_desc: acc.dynamicMetaDescription,
        theme_color: acc.theme?.background?.color || null,
        theme_font: acc.theme?.typeface?.family || null,
      };
      const simpleLinks = acc.links
        .map(function (l) {
          return {
            title: l.title,
            url: l.url,
            type: l.type,
            desc: l.metadata?.description || null,
          };
        })
        .sort(function (a, b) {
          return (a.position || 0) - (b.position || 0);
        });
      return this._clean({
        ...flatUser,
        links: simpleLinks,
      });
    } catch (e) {
      console.log(`[Error] ${url}: ${e.message}`);
      return null;
    }
  }
  _norm(u) {
    if (!u) return "";
    if (u.startsWith("http")) return u;
    return `https://linktr.ee/${u.replace("@", "").trim()}`;
  }
  _clean(obj) {
    return Object.fromEntries(
      Object.entries(obj).filter(function ([_, v]) {
        return v != null;
      })
    );
  }
}
export default {
  name: "linktr",
  aliases: [],
  description: "Linktr (sumber: linktr.ee)",
  category: "info",
  example: "/api/info/linktr?input=test",
  required: ["input"],
  methods: ["GET", "POST"],
  path: "/api/info/linktr",
  async execute({ req, res, ...params }) {
    if (!params.input) {
      return res.status(400).json({
        error: "Parameter 'input' diperlukan",
      });
    }
    const api = new Linktree();
    try {
      const data = await api.get_info(params);
      return res.status(200).json(data);
    } catch (error) {
      const errorMessage = error.message || "Terjadi kesalahan saat memproses request";
      return res.status(500).json({
        error: errorMessage,
      });
    }
  },
};
