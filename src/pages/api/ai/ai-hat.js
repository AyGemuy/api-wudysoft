import axios from "axios";
class Hat {
  constructor() {
    this.baseUrl = "https://hat.baby/api/";
    this.headers = {
      "Content-Type": "application/json",
    };
  }
  async fetchData(endpoint, data) {
    try {
      const response = await axios.post(`${this.baseUrl}${endpoint}`, data, {
        headers: this.headers,
      });
      return response.data;
    } catch (error) {
      console.error(`Error fetching ${endpoint}:`, error);
      throw error;
    }
  }
  getSources = async function (question) {
    return await this.fetchData("getSources", {
      question: question,
    });
  }.bind(this);
  getSimilarQuestions = async function (question) {
    return await this.fetchData("getSimilarQuestions", {
      question: question,
    });
  }.bind(this);
  getAnswer = async function (question, sources) {
    return await this.fetchData("getAnswer", {
      question: question,
      sources: sources,
    });
  }.bind(this);
  main = async function (question) {
    try {
      const [sources, similarQuestions, answer] = await Promise.all([
        this.getSources(question),
        this.getSimilarQuestions(question),
        this.getAnswer(question, await this.getSources(question)),
      ]);
      const chatResult = answer
        .split("\n")
        .map(function (line) {
          try {
            return JSON.parse(line.replace("data: ", "")).text;
          } catch {
            return "";
          }
        })
        .join("");
      return {
        similarQuestions: similarQuestions,
        sources: sources,
        chatResult: chatResult,
      };
    } catch (error) {
      throw error;
    }
  }.bind(this);
}
export default {
  name: "ai-hat",
  aliases: [],
  description: "Ai Hat (sumber: hat.baby)",
  category: "ai",
  example: "/api/ai/ai-hat?question=halo",
  required: ["question"],
  methods: ["GET", "POST"],
  path: "/api/ai/ai-hat",
  async execute({ question, req, res }) {
    if (!question) {
      return res.status(400).json({
        error: "Paramenter 'question' is required",
      });
    }
    try {
      const hat = new Hat();
      const result = await hat.main(question);
      return res.status(200).json({
        result: result,
      });
    } catch (error) {
      console.error("Error processing request:", error);
      return res.status(500).json({
        error: "Internal Server Error",
      });
    }
  },
};
