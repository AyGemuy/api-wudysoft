import axios from "axios";
import { FormData } from "@/utils/helper/formdata";
class OCRService {
  constructor() {
    this.apiUrl = "https://demo.api4ai.cloud/ocr/v1/results";
  }
  async ocr({ url }) {
    try {
      const formData = new FormData();
      formData.append("url", url);
      const response = await axios.post(this.apiUrl, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
      return response.data;
    } catch (error) {
      console.error("Error while processing OCR request:", error);
      throw error;
    }
  }
}
export default {
  name: "ocr-v6",
  aliases: [],
  description: "Ocr V6 (sumber: demo.api4ai.cloud)",
  category: "tools",
  example: "/api/tools/ocr/v6?url=https%3A%2F%2Fexample.com",
  required: ["url"],
  methods: ["GET", "POST"],
  path: "/api/tools/ocr/v6",
  async execute({ req, res, ...params }) {
    if (!params.url) {
      return res.status(400).json({
        error: "Url is required",
      });
    }
    const ocr = new OCRService();
    try {
      const data = await ocr.ocr(params);
      return res.status(200).json(data);
    } catch (error) {
      res.status(500).json({
        error: error.message,
      });
    }
  },
};
