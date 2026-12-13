import axios from "axios";
export default {
  name: "youtube-v2",
  aliases: [],
  description: "Youtube V2 (sumber: c.blahaj.ca)",
  category: "download",
  example: "/api/download/youtube/v2?url=https%3A%2F%2Fexample.com&mode=test",
  required: ["url", "mode"],
  methods: ["GET", "POST"],
  path: "/api/download/youtube/v2",
  async execute({ req, res }) {
    const { url, mode } = req.method === "POST" ? req.body : req.query;
    if (!url || !mode) {
      return res.status(400).json({
        error: "URL and mode are required",
      });
    }
    try {
      const response = await axios.post(
        "https://c.blahaj.ca/",
        {
          url: url,
          downloadMode: mode,
        },
        {
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
        }
      );
      return res.status(200).json({
        data: response.data,
      });
    } catch (error) {
      return res.status(error.response ? error.response.status : 500).json({
        error: error.message,
      });
    }
  },
};
