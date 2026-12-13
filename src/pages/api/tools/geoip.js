import { RAPIDAPI_KEY } from "@/config/api";
const API_KEY = RAPIDAPI_KEY;
const RAPIDAPI_HOST = "ip-reputation-geoip-and-detect-vpn.p.rapidapi.com";
export default {
  name: "geoip",
  aliases: [],
  description: "Endpoint Geoip",
  category: "tools",
  example: "/api/tools/geoip?ip=test",
  required: ["ip"],
  methods: ["GET", "POST"],
  path: "/api/tools/geoip",
  async execute({ ip, req, res }) {
    if (!ip) {
      return res.status(400).json({
        error: "IP address is required",
      });
    }
    const url = `https://${RAPIDAPI_HOST}/?ip=${ip}`;
    const options = {
      method: "GET",
      headers: {
        "X-RapidAPI-Key": API_KEY,
        "X-RapidAPI-Host": RAPIDAPI_HOST,
      },
    };
    try {
      const response = await fetch(url, options);
      if (!response.ok) {
        throw new Error(`API error: ${response.statusText}`);
      }
      const data = await response.json();
      return res.status(200).json(data);
    } catch (error) {
      res.status(500).json({
        error: error.message,
      });
    }
  },
};
