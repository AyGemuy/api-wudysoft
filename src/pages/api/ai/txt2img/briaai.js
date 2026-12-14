import axios from "axios";
import { EventSource } from "eventsource";
class Animagine {
  constructor() {
    this.session_hash = Math.random().toString(36).slice(2);
    this.payload = {
      prompt: "",
      seed: 807244162,
      width: 512,
      height: 512,
    };
  }
  setPayload(newPayload) {
    if (!newPayload.prompt) {
      throw new Error("Prompt is required");
    }
    this.payload = {
      ...this.payload,
      ...newPayload,
    };
  }
  genPld() {
    return JSON.stringify({
      data: [this.payload.prompt, this.payload.seed, `${this.payload.width} ${this.payload.height}`],
      event_data: null,
      fn_index: 0,
      trigger_id: 9,
      session_hash: this.session_hash,
    });
  }
  async request() {
    const data = this.genPld();
    const config = {
      method: "POST",
      url: "https://briaai-bria-2-3-fast-lora.hf.space/queue/join?__theme=system",
      headers: {
        "User-Agent": "Mozilla/5.0 (X11; Linux x86_64; rv:131.0) Gecko/20100101 Firefox/131.0",
        "Accept-Encoding": "gzip, deflate, br, zstd",
        "Content-Type": "application/json",
        "accept-language": "id-ID",
        referer: "https://aianimegenerator.top/",
        origin: "https://aianimegenerator.top",
        "sec-fetch-dest": "empty",
        "sec-fetch-mode": "cors",
        "sec-fetch-site": "cross-site",
        priority: "u=4",
        te: "trailers",
      },
      data: data,
    };
    try {
      const api = await axios.request(config);
      return api.data;
    } catch (error) {
      throw new Error("Request error: " + error.message);
    }
  }
  cekStatus() {
    return new Promise(
      function (resolve, reject) {
        const eventSource = new EventSource(
          "https://briaai-bria-2-3-fast-lora.hf.space/queue/data?session_hash=" + this.session_hash
        );
        eventSource.onmessage = function (event) {
          const data = JSON.parse(event.data);
          if (data.msg === "process_completed") {
            resolve(data);
            eventSource.close();
          } else if (data.msg === "error") {
            reject(data);
            eventSource.close();
          } else {
            console.log("Event:", data);
          }
        };
        eventSource.onerror = function (err) {
          reject(err);
          eventSource.close();
        };
      }.bind(this)
    );
  }
  async create(params) {
    try {
      this.setPayload(params);
      const postResponse = await this.request();
      const statusResponse = await this.cekStatus();
      return statusResponse;
    } catch (error) {
      throw new Error("Error: " + error.message);
    }
  }
}
export default {
  name: "txt2img-briaai",
  aliases: [],
  description: "Txt2img Briaai (sumber: briaai-bria-2-3-fast-lora.hf.space)",
  category: "ai",
  example: "/api/ai/txt2img/briaai",
  required: [],
  optional: ["_"],
  methods: ["GET", "POST"],
  path: "/api/ai/txt2img/briaai",
  async execute({ _, req, res, ...params }) {
    const animagine = new Animagine();
    try {
      const response = await animagine.create(params);
      return res.status(200).json(response);
    } catch (error) {
      return res.status(500).json({
        error: error.message,
      });
    }
  },
};
