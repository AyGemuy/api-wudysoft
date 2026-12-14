export default {
  name: "quizz",
  aliases: [],
  description: "Quizz (sumber: quizapi.io)",
  category: "game",
  example: "/api/game/quizz",
  required: [],
  optional: ["difficulty"],
  methods: ["GET", "POST"],
  path: "/api/game/quizz",
  async execute({ difficulty = "easy", req, res }) {
    const { method } = req;

    if (method === "GET") {
      try {
        const response = await fetch(
          `https://quizapi.io/api/v1/questions?apiKey=MrSORkLFSsJabARtQhyloo7574YX2dquEAchMn8x&difficulty=${difficulty}&limit=1`
        );
        const data = await response.json();
        const quizData = data.map(function ({ question, answers, correct_answers }) {
          return {
            soal: question,
            hint: Object.values(answers).filter(function (value) {
              return value !== null;
            }),
            jawaban: Object.entries(correct_answers).reduce(function (acc, [key, value]) {
              return value === "true" ? answers[key.replace("_correct", "")] : acc;
            }, null),
          };
        });
        return res.status(200).json({
          result: quizData,
        });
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
