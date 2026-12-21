import axios from "axios";
import * as cheerio from "cheerio";
async function step2down(link) {
  try {
    const { data: api } = await axios.get("https://steptodown.com/");
    const token = cheerio.load(api)("#token").val();
    const { data } = await axios.post(
      "https://steptodown.com/wp-json/aio-dl/video-data/",
      new URLSearchParams({
        url: link,
        token: token,
      }),
      {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": "Postify/1.0.0",
        },
      }
    );
    return data;
  } catch (error) {
    return {
      error: error.response?.data || error.message,
    };
  }
}
export default {
  name: "step-2-down",
  aliases: ["/api/download/step2down"],
  description: "Step2down (sumber: steptodown.com)",
  category: "download",
  example: "/api/download/step-2-down?prompt=halo",
  required: ["prompt"],
  methods: ["GET", "POST"],
  path: "/api/download/step-2-down",
  async execute({ url: prompt, req, res }) {
    if (!prompt)
      return res.status(400).json({
        message: "No url provided",
      });
    const result = await step2down(prompt);
    return res.status(200).json(typeof result === "object" ? result : result);
  },
};
