const cleanHtml = (html) => {
  return html.replace(/<[^>]*>/g, "");
};
export default {
  name: "question",
  aliases: [],
  description: "Question (sumber: opentdb.com)",
  category: "game",
  example: "/api/game/question",
  required: [],
  optional: ["difficulty"],
  methods: ["GET", "POST"],
  path: "/api/game/question",
  async execute({ difficulty = "easy", req, res }) {
    const { method } = req;

    if (method === "GET") {
      try {
        const response = await fetch(`https://opentdb.com/api.php?amount=1&difficulty=${difficulty}&type=multiple`);
        const data = await response.json();
        const json = {
          results: [
            {
              question: cleanHtml(data.results[0]?.question),
              category: cleanHtml(data.results[0]?.category),
              difficulty: cleanHtml(data.results[0]?.difficulty),
              correct_answer: cleanHtml(data.results[0]?.correct_answer),
            },
          ],
        };
        return res.status(200).json(json);
      } catch (error) {
        return res.status(500).json({
          message: "Error fetching quiz data",
          error: error.message,
        });
      }
    }
    return res.status(405).json({
      message: "Method Not Allowed",
    });
  },
};
