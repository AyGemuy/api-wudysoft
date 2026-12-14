import axios from "axios";
import * as cfg from "@/config/api";

/** Jalankan kode Playwright lewat endpoint internal /api/tools/playwright. */
async function runPw(code) {
  try {
    const url = `https://${cfg.DOMAIN_URL}/api/tools/playwright`;
    const headers = {
      accept: "*/*",
      "content-type": "application/json",
      "user-agent": "Postify/1.0.0",
    };
    const data = {
      code: code,
      language: "javascript",
    };
    const response = await axios.post(url, data, {
      headers: headers,
    });
    return response.data;
  } catch (error) {
    console.error("Error running playwright code:", error);
    throw error;
  }
}

export { runPw };
