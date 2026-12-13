export default {
  name: "hello",
  aliases: [],
  description: "Endpoint Hello",
  category: "general",
  example: "/api/general/hello",
  required: [],
  methods: ["GET"],
  path: "/api/general/hello",
  async execute({ req, res }) {
    return res.status(200).json({
      message: "Hello, world!",
    });
  },
};
