export default {
  name: "pair-v1",
  aliases: [],
  description: "Pair V1 (sumber: flashv2session-5ac4efffd090.herokuapp.com)",
  example: "?number=test",
  required: ["number"],
  methods: ["GET", "POST"],
  async execute({ number, req, res }) {
    if (!number)
      return res.status(400).json({
        error: "Invalid request",
      });
    const url = `https://flashv2session-5ac4efffd090.herokuapp.com/code?number=${number}`;
    try {
      const response = await fetch(url);
      const data = await response.json();
      if (!data)
        return res.status(404).json({
          error: "Code not found",
        });
      res.json(data);
    } catch (error) {
      res.status(500).json({
        error: "Failed to fetch",
      });
    }
  },
};
