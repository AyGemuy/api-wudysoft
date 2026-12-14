import axios from "axios";
function decodeUrl(encodedArray) {
  return String.fromCharCode(...encodedArray);
}
export default {
  name: "youtube-v20",
  aliases: [],
  description: "Endpoint Youtube V20",
  category: "download",
  example: "/api/download/youtube/v20?url=https%3A%2F%2Fexample.com&type=test",
  required: ["url", "type"],
  methods: ["GET"],
  path: "/api/download/youtube/v20",
  async execute({ req, res }) {
    const { url, quality = "128kbps", type = "audio" } = req.query;
    if (!url || !type)
      return res.status(400).json({
        result: {
          error: "URL and type are required.",
        },
      });
    const encodedUrl = [
      104, 116, 116, 112, 115, 58, 47, 47, 121, 116, 100, 108, 46, 97, 120, 101, 101, 108, 46, 109, 121, 46, 105, 100,
    ];
    const decodedUrl = decodeUrl(encodedUrl);
    try {
      const endpoint = type === "audio" ? "/audio" : "/video";
      const response = await axios.get(`${decodedUrl}/api/download${endpoint}`, {
        params: {
          url: url,
          quality: quality,
        },
      });
      return res.status(200).json({
        result: response.data,
      });
    } catch {
      res.status(500).json({
        result: {
          error: "Error while fetching data.",
        },
      });
    }
  },
};
