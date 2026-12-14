import { RAPIDAPI_KEY } from "@/config/api";
const API_KEY = RAPIDAPI_KEY;
const RAPIDAPI_HOST = "all-media-downloader.p.rapidapi.com";
export default {
  name: "all-v1",
  aliases: [],
  description: "Endpoint All V1",
  category: "download",
  example: "/api/download/all/v1?urlMedia=https%3A%2F%2Fexample.com",
  required: ["urlMedia"],
  methods: ["GET", "POST"],
  path: "/api/download/all/v1",
  async execute({ url: urlMedia, req, res }) {
    if (!urlMedia) {
      return res.status(400).json({
        error: "Media URL is required",
      });
    }
    const options = {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        "X-RapidAPI-Key": API_KEY,
        "X-RapidAPI-Host": RAPIDAPI_HOST,
      },
      body: JSON.stringify({
        url: urlMedia,
      }),
    };
    try {
      const response = await fetch(`https://${RAPIDAPI_HOST}/download`, options);
      if (!response.ok) {
        throw new Error(`API error: ${response.statusText}`);
      }
      const data = await response.json();
      Promise.resolve(data)
        .then(function () {
          console.log("Query processing complete!");
        })
        .catch(function (error) {
          console.error("Error processing query:", error);
        });
      return res.status(200).json(data);
    } catch (error) {
      res.status(500).json({
        error: error.message,
      });
    }
  },
};
