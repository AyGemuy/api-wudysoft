import axios from "axios";
const apiDomains = {
  1: "api.myquran.com/v2",
};
export default {
  name: "myquran",
  aliases: [],
  description: "Endpoint Myquran",
  category: "islami",
  example: "/api/islami/myquran?apiUrl=https%3A%2F%2Fexample.com",
  required: ["apiUrl"],
  optional: ["api", "path"],
  methods: ["GET", "POST"],
  path: "/api/islami/myquran",
  async execute({ api = 1, path = "/sholat", method = "get", req, res, ...queryParams }) {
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
