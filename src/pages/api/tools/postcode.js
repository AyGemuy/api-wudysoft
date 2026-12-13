export default {
  name: "postcode",
  aliases: [],
  description: "Postcode (sumber: api.postcodes.io)",
  category: "tools",
  example: "/api/tools/postcode",
  required: [],
  optional: ["lat", "lon"],
  methods: ["GET", "POST"],
  path: "/api/tools/postcode",
  async execute({ lat, lon, req, res }) {
    if (!(lat || lon)) {
      return res.status(400).json({
        error: "lat/lon is required",
      });
    }
    const url = `https://api.postcodes.io/postcodes?lon=${lon}&lat=${lat}`;
    const options = {
      method: "GET",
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
