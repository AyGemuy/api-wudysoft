import axios from "axios";
import crypto from "crypto";
class SahabatAI {
  constructor() {
    this.config = {
      BASE: "https://api-sahabat-ai.ioh.co.id",
      ORIGIN: "https://chat.sahabat-ai.com",
      UA: "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Mobile Safari/537.36",
      SEC_HDR: {
        "sec-ch-ua": '"Chromium";v="127", "Not)A;Brand";v="99", "Microsoft Edge Simulate";v="127", "Lemur";v="127"',
        "sec-ch-ua-mobile": "?1",
        "sec-ch-ua-platform": '"Android"',
        "Sec-Fetch-Dest": "empty",
        "Sec-Fetch-Mode": "cors",
        "Sec-Fetch-Site": "cross-site",
      },
    };
    this.DID = crypto.randomUUID().replace(/-/g, "").toUpperCase();
    this.token = null;
    this.csrf = null;
    this.accessKey = null;
    this.exp = 0;
  }
  _avM(a) {
    let n = "";
    for (let i = 1; i < a.length; i += 2) n += a[i];
    return n;
  }
  _bj9(body, salt) {
    return crypto
      .createHash("sha512")
      .update(JSON.stringify(body) + salt, "utf8")
      .digest("hex");
  }
  _sign(body) {
    const rt = crypto.randomUUID().replace(/-/g, "").toUpperCase();
    const salt = this._avM(("pwa" + rt).toLowerCase());
    const rs = this._bj9(body, salt);
    return {
      rt: rt,
      rs: rs,
    };
  }
  _buildHeaders(token, csrf, body, extra = {}) {
    const { rt, rs } = this._sign(body);
    return {
      "User-Agent": this.config.UA,
      Accept: "*/*",
      "Accept-Language": "id-ID",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      Origin: this.config.ORIGIN,
      Pragma: "no-cache",
      Referer: `${this.config.ORIGIN}/`,
      "content-type": "application/json",
      ...this.config.SEC_HDR,
      "x-av": "1.1.0",
      "x-cf": csrf ?? "",
      "x-did": this.DID,
      "x-dm": "Linux armv81",
      "x-dmk": "Chrome",
      "x-os": "Linux armv81",
      "x-osv": "127.0.0.0",
      "x-rc": "PWA",
      "x-rl": "ID",
      "x-rs": rs,
      "x-rt": rt,
      "x-sk": "SAHABATAI",
      ...(token
        ? {
            AUTHORIZATION: `Bearer ${token}`,
          }
        : {}),
      ...extra,
    };
  }
  _h(body = {}, extra = {}) {
    return this._buildHeaders(this.token, this.csrf, body, extra);
  }
  async getToken() {
    console.log("[token] getting anonymous token…  x-did =", this.DID);
    const body = {};
    try {
      const { data } = await axios.post(`${this.config.BASE}/api/v1/token/get`, body, {
        headers: this._h(body),
      });
      this.token = data?.data?.token ?? null;
      this.csrf = data?.data?.csrf ?? null;
      if (this.token) {
        try {
          const pay = JSON.parse(Buffer.from(this.token.split(".")[1], "base64url").toString());
          this.exp = (pay.exp ?? 0) * 1e3;
          this.accessKey = pay.accesskey ?? null;
          console.log(
            "[token] ok  usertype =",
            pay.usertype,
            " customerid =",
            pay.customerid,
            " exp =",
            new Date(this.exp).toISOString()
          );
        } catch {}
      }
      return data;
    } catch (e) {
      console.error("[token] error", e?.response?.data ?? e.message);
      throw e;
    }
  }
  async _auth() {
    if (!this.token || Date.now() >= this.exp - 6e4) await this.getToken();
  }
  async getCategories() {
    await this._auth();
    const body = {};
    try {
      const { data } = await axios.post(`${this.config.BASE}/api/v1/config/agentcategorycontent`, body, {
        headers: this._h(body),
      });
      console.log("[categories] ok  count =", data?.data?.length);
      return data;
    } catch (e) {
      console.error("[categories] error", e?.response?.data ?? e.message);
      throw e;
    }
  }
  async getAgents() {
    await this._auth();
    const body = {};
    try {
      const { data } = await axios.post(`${this.config.BASE}/api/v1/config/getagents`, body, {
        headers: this._h(body),
      });
      console.log("[agents] ok  count =", data?.data?.length);
      return data;
    } catch (e) {
      console.error("[agents] error", e?.response?.data ?? e.message);
      throw e;
    }
  }
  async pushToken(fcmToken = "") {
    await this._auth();
    const body = {
      token: fcmToken,
    };
    try {
      const { data } = await axios.post(`${this.config.BASE}/api/v1/notification/pushtoken`, body, {
        headers: this._h(body),
      });
      console.log("[push] ok  device_id =", data?.data?.device_id);
      return data;
    } catch (e) {
      console.error("[push] error", e?.response?.data ?? e.message);
      throw e;
    }
  }
  async chat({
    prompt,
    conversation_id = null,
    message_id = null,
    agent_id = null,
    model_id = "0",
    files = [],
    is_retry = false,
  }) {
    await this._auth();
    console.log("[chat] prompt =", prompt, " agent_id =", agent_id);
    const body = {
      query: prompt,
      conversation_id: conversation_id ?? null,
      message_id: message_id ?? null,
      isretry: is_retry,
      agentid: agent_id ?? null,
      modelid: String(model_id),
      files: files,
    };
    const headers = this._h(body, {
      Accept: "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "content-type": "application/json",
    });
    console.log("[chat] x-rt =", headers["x-rt"]);
    try {
      const { data: stream } = await axios.post(`${this.config.BASE}/api/v1/chat/conversation`, body, {
        headers: headers,
        responseType: "stream",
      });
      let text = "";
      let outConvId = conversation_id ?? "";
      let outMsgId = message_id ?? "";
      let sources = [];
      let chunks = [];
      let buf = "";
      let curEvent = "";
      await new Promise(function (resolve, reject) {
        stream.on("data", function (chunk) {
          buf += chunk.toString();
          const lines = buf.split("\n");
          buf = lines.pop();
          for (const raw of lines) {
            const line = raw.trim();
            if (!line) continue;
            if (line.startsWith("event:")) {
              curEvent = line.slice(6).trim();
              continue;
            }
            if (line.startsWith("data:")) {
              const payload = line.slice(5).trim();
              if (!payload) continue;
              try {
                const json = JSON.parse(payload);
                chunks.push(json);
                if (json?.type === "message_ids") {
                  outConvId = json?.conversation_id ?? outConvId;
                  outMsgId = json?.message_id ?? outMsgId;
                }
                switch (curEvent) {
                  case "content_block_delta": {
                    const delta = json?.delta?.text ?? "";
                    if (delta) {
                      text += delta;
                      process.stdout.write(delta);
                    }
                    break;
                  }
                  case "message":
                    outConvId = json?.conversation_id ?? outConvId;
                    outMsgId = json?.message_id ?? outMsgId;
                    break;
                  case "sources":
                    if (Array.isArray(json)) sources = json;
                    break;
                  case "error":
                    console.error("[chat] server error:", json);
                    break;
                }
              } catch {}
            }
          }
        });
        stream.on("end", function () {
          process.stdout.write("\n");
          resolve();
        });
        stream.on("error", reject);
      });
      console.log("[chat] done  chars =", text.length, " convId =", outConvId);
      return {
        result: text,
        conversation_id: outConvId,
        message_id: outMsgId,
        sources: sources,
        chunks: chunks,
      };
    } catch (e) {
      console.error("[chat] error", JSON.stringify(e?.response?.data ?? e.message));
      throw e;
    }
  }
}
export default {
  name: "sahabat-ai",
  aliases: [],
  description: "Sahabat Ai (sumber: api-sahabat-ai.ioh.co.id)",
  category: "ai",
  example: "/api/ai/sahabat-ai?prompt=halo",
  required: ["prompt"],
  methods: ["GET", "POST"],
  path: "/api/ai/sahabat-ai",
  async execute({ req, res, ...params }) {
    if (!params.prompt) {
      return res.status(400).json({
        error: "Parameter 'prompt' diperlukan",
      });
    }
    const api = new SahabatAI();
    try {
      const data = await api.chat(params);
      return res.status(200).json(data);
    } catch (error) {
      const errorMessage = error.message || "Terjadi kesalahan saat memproses request";
      return res.status(500).json({
        error: errorMessage,
      });
    }
  },
};
