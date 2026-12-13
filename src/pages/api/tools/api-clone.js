import axios from "axios";
const apiDomains = {
  1: "api.paxsenix.biz.id",
  2: "rayhanzuck.vercel.app",
  3: "simple.nvlgroup.my.id",
  4: "vapis.my.id",
  5: "api.siputzx.my.id",
  6: "api.ryzendesu.vip",
  7: "api.botwaaa.web.id",
  8: "linecloud.my.id",
  9: "api.rifandavinci.my.id",
  10: "forestapi.web.id",
};
export default {
  name: "api-clone",
  aliases: [],
  description: "Endpoint Api Clone",
  category: "tools",
  example: "/api/tools/api-clone?apiUrl=https%3A%2F%2Fexample.com",
  required: ["apiUrl"],
  optional: ["api", "path"],
  methods: ["GET", "POST"],
  path: "/api/tools/api-clone",
  async execute({ api = 1, path = "/ai/gemini", method = "get", req, res, ...queryParams }) {
    const isCustomDomain = typeof api === "string" && api.includes(".");
    const apiUrl = isCustomDomain ? api : apiDomains[parseInt(api, 10)];
    if (!apiUrl)
      return res.status(400).json({
        error: `Invalid API. Use an index between 1-${Object.keys(apiDomains).length} or provide a valid custom domain.`,
      });
    try {
      const options = {
        method: method.toUpperCase(),
        url: `https://${apiUrl}${path}`,
        ...(method.toUpperCase() === "GET"
          ? {
              params: queryParams,
            }
          : {
              data: queryParams,
            }),
      };
      const apiRes = await axios(options);
      return res.json({
        result: apiRes.data,
      });
    } catch (error) {
      return res.status(error.response?.status || 500).json({
        error: error.response?.data?.message || "Error while calling the external API.",
      });
    }
  },
};
