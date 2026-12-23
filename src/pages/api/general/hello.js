export default {
  name: "hello",
  aliases: [],
  description: "Endpoint Hello",
  required: [],
  methods: ["GET"],
  async execute({ req, res }) {
    return res.status(200).json({
      message: "Hello, world!",
    });
  },
};
