import axios from "axios";
import FormData from "form-data";
import SpoofHead from "@/lib/spoof-head";
import * as cfg from "@/config/api";
class ImageService {
  constructor() {
    this.generateApiUrl = "https://workers-playground-rapid-queen-02e9.fffghbdrhfcvl.workers.dev";
    this.uploadApiUrl = `https://${cfg.DOMAIN_URL}/api/tools/upload`;
    console.log("ImageService initialized for generation and automatic upload.");
  }
  async generate({ prompt, ...rest }) {
    console.log(`Starting process for prompt: "${prompt}"`);
    try {
      console.log("Step 1: Requesting image generation...");
      const generationPayload = {
        prompt: prompt,
        strength: rest?.strength ?? 1,
        num_steps: rest?.num_steps || 20,
        width: rest?.width ? rest.width : 512,
        height: rest?.height ? rest.height : 512,
      };
      const generationResponse = await axios.post(this.generateApiUrl, generationPayload, {
        headers: {
          "Content-Type": "application/json",
          ...SpoofHead(),
        },
      });
      const generatedData = generationResponse.data;
      if (!generatedData?.image) {
        throw new Error("Image data (base64) not found in the generation response.");
      }
      console.log("Step 1: Image generated successfully.");
      console.log("Step 2: Preparing and uploading the generated image...");
      const imageBuffer = Buffer.from(generatedData.image, "base64");
      const form = new FormData();
      form.append("file", imageBuffer, {
        filename: "generated-image.png",
        contentType: "image/png",
      });
      const uploadResponse = await axios.post(this.uploadApiUrl, form, {
        headers: {
          ...form.getHeaders(),
        },
      });
      console.log("Step 2: Image uploaded successfully.");
      return uploadResponse.data;
    } catch (error) {
      console.error("An error occurred during the process:", error.response?.data || error.message);
      throw new Error(error.response?.data?.message || "Failed to generate and upload image");
    }
  }
}
export default {
  name: "txt2img-gen-v41",
  aliases: [],
  description: "Txt2img Gen V41 (sumber: workers-playground-rapid-queen-02e9.fffghbdrhfcvl.workers.dev)",
  category: "ai",
  example: "/api/ai/txt2img/gen/v41?prompt=halo",
  required: ["prompt"],
  methods: ["GET", "POST"],
  path: "/api/ai/txt2img/gen/v41",
  async execute({ req, res, ...params }) {
    if (!params.prompt) {
      return res.status(400).json({
        error: "Prompt are required",
      });
    }
    try {
      const api = new ImageService();
      const response = await api.generate(params);
      return res.status(200).json(response);
    } catch (error) {
      console.error(error);
      res.status(500).json({
        error: error.message || "Internal Server Error",
      });
    }
  },
};
