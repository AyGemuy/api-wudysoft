import axios from "axios";
import crypto from "crypto";

const BASE = "https://clotheschange.ai";
const REFERER = "https://clotheschange.ai/ai-photo-editor";
const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/154.0.0.0 Safari/537.36";

const TIMEOUT_GENERASI_MS = 180_000;
const POLL_MS = 3_000;
const JEDA_UNDUH_MS = 1_500;
const POLL_MAKS_MS = 120_000;
const GALAT_POLL_MAKS = 3;
const PERCOBAAN_UNDUH = 3;
const PAGE_SIZE_HISTORY = 50;

const PERCOBAAN_IDENTITAS = 8;
const BATAS_WAKTU_IDENTITAS_MS = 45_000;
const PARK_IDENTITY_MS = 5 * 60 * 1000;

const PRIVATE_KEY_DER_B64 =
  "MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQDCNDgxYbbANun4AsXaB8c12HtEPz9w7dnjGwWrWWXv5ozXc9Wxb86k0ka5I1j5hKftRcDHYGcdXGBcPQFK1ReOsosOsoJPZkSuwYONk39O3CHaRls+Fy93+HKlEafafhGdFOeEMAoMty4matKi7XVuVryh1NyPBAoSwLzGTl31VNkfLlX8+pxG8LMDSH6G78HivdnhGXotGmlXiBXZ3KzYYT6cjJpapQyF7Dzg2k+5vxJ5DOSQFGahz0X6aD2ITVBg9YhtUcv/wOWgbdlz5vKCJhswEGu0q8jcWrKyNnt4j1dg5smzFF7RxN879w/PuByCciFDk/Th55YUnbX3YRcjAgMBAAECggEACRX8sQwYyupmzOSC/DM+oJLLGu4jROB5QApXcWUCg2mpGjrAUIe3cSJTY723H8loj+MiZKbqfBxXzR5KOAWQj2u5XMvWPpUSzo2diYX76qUa7QWQpu7abjBQsM9gJ9/xFAUn2xk3nHuvgZBK4DY1jHQraXOLiXdkv0GG3iJJfBJSI2+KgB3R9sAj8h3jTo0ezPzANwOUkZDwIxhvoaczc8rFP0FAWHcXuCFiu2Y60U3AxObq5Wr+Oq45+zYoxlX0nDOYtwGJWtVzYLwJ8RQIjcUGh9ksZeNfoJkAdK9QF+tmZquA4MqDfK0g5ziBz5mgdvzCcCWXSHik6+iBPxBvjQKBgQDjMcRjGmIUAYCZ47YbcfCmyWLpbUg6vmTpDkl6+fF5rs0U/aQtrD/5NdaBWO6kLRJQZjqcEo2ZJJKwVj3rPr89H0nxAsF9XzBS45zsg4JBQ4eGzAal4YYSadiT+2th3E4AAx95lS/S0zEYEQjXeIs8N8BWYAJjfDx2yiJnkNtvTwKBgQDa06fSUvaJlljCeqIzgrmOObCrJV2zuXKUTrUIffgMfgo+oXfsvVvjzR5/K5wOcV36OQf8O/eEspd3QWH4TCNOuzspqFrCO4cppceBCzlge4/Ymaona/FOazhEVuFpL8ISqRwxPe9SaTNdt1RiN3et78fskmJfgWvxFnVdjGmF7QKBgDSTSb0dV+EFT/tMxNGpFmWiaO9XyMU/Vh7QnZSFzqm4F+FpqNqg59UF7nPUXrVDcN+GKL4BVR9BZWjFLGMKDDtayEOrvZcDti0YWzIoZLYxqGU7RbaRb/NG50WngvwMfUhncJs0OPLyyIOnPYKPdLkkta/HXAYls+BRepC45u7lAoGAMOVidoi7Nfs2Uh585+2p8LHLXDK5QVOK2sDLit468u+m8l+6IFgflENdMSVZdZC3YxYjRqVPpYMSfT9K2OSKbyk/CwvnW8dZaGD2t0r+wyRY/Bk6AB0Kim9C32Jac9qMDwdimU4xj8SaCbLRVDD4uRD/J0l+WcDdkb1m9ERPv/ECgYEAx0dWw6J+XY031bEPW+WQjVKvM4OyxgXbeWPhCWgm+C0P2DB8uPKybPVwmf+8/uijiUkJXLJCfXWAMUaZl/1LfWutjh1nNWQb3rKN2H7GvuOiJ6NLIcA8oUhZoJ34vcVkEeCRRbs3ZMBhGbc9AoruQvFQg5UJ0NMN5gLjnvqVmD0=";

const IDENTITAS = [
  "26b480292c72b05134c2a9b50cd01cae",
  "9a8c5d42d56cd7e349eec370765ba254",
  "3edc1882fd6fce16e01ac9aee68c110c",
  "042b0685d9cdb5046b3b9c62bc437618",
  "181024a3e31c53f97ca1619125425c38",
  "d5f6f36be43ef3758e4c8c42f779327a",
  "c90ce490c4bbcc7373f9f40213ef5607",
  "bc6ecb728aa559576b547433e58c06e0",
  "65cd94f34368362117da08daa3532ed0",
  "770f5c5d829bed2577d6b0a6d95e51da",
  "28ce8d0fcc22401fa26213ede86e5b42",
  "803e6c7028ece52e23ecf33212eadf09",
  "6a8a613722574163468f64f5e5b19638",
  "62a69decc7b3d99f1e531d4cc72a0d68",
  "201bc31cc1fc79b78e04d89db8fa64d3",
  "7e34efc3857592ad042b6bc14bb25139",
  "6b552870557b1d49a2117a4199ed0f2c",
  "ddd5c7d0b25affd43ce54c0a6bca6217",
  "5044063b47072a0b58629043e5d25880",
  "ac74cd15b4b098454e6d829f7510fd02",
  "aa22ac55f6acd832f6cb92ecb99be745",
  "8b118965beec2f28077b1351d1a5ed54",
  "f8918df8b5244371008b43a7a5634a2e",
  "213da47362ee8f3985d55fb1dd45145e",
  "265add8a9b41cdc2834274b6fc62710c",
  "721047f75e7be81ed3c1c2019a1f07be",
  "a6a0d372467269ae3a0edf92961df4bc",
  "5769fa666008deff57005d330509b8a6",
  "ec2cfb24070213411b4c353a46a20e41",
  "11046192dcb664311cb2a6b916317972",
  "ba1246b48f0534d9c1018894741c290c",
  "5f505ef179b94f166970b6292450aa35",
  "e03dcc9fb64efad70bd0228a965bc46f",
  "f99e67dc45f215d7ae5abcf25d2b8257",
  "f4ff44ff903cf1141735954be8b9810b",
  "48ed684f2b2d71d438657b937cf083d3",
  "7d89354b09ca94ee1a931b813df6248a",
  "c97b349652d181ad2780cb9e1b9f4379",
  "371989b75f73e2edd65e48bbc26b11a8",
  "ff4f9f32c6c6aa1721d94674d10475cd",
  "906e3dce0bb7ab2e4f9ff5154dc55e16",
  "62808db2b2f570a743afff2de3994138",
  "3a9e214371b20d9300855616897a5cfd",
  "c49b9b3719a2c5a8d7ebde3532e2ffa1",
  "695785104cd84e21fa540a71eeb13db1",
  "c46559fa4e96abfc84a512448c81fab8",
  "14db82544c6b3d91db0ff4d5bd47ecff",
  "73dc4223b53946f8a979640e26b5c25e",
  "cace2f6712ecb072dc92d5a0705ffe92",
  "45daab36534d692f97e48ce5730a9e8c",
];

class PoolIdentity {
  constructor() {
    this.status = IDENTITAS.map(() => ({
      cooldownSampai: null,
      terakhirDipakai: 0,
    }));
    this.urutan = 0;
  }

  pilih() {
    const sekarang = Date.now();
    let idxTerpilih = -1;
    let minUrutan = Infinity;

    for (let i = 0; i < this.status.length; i++) {
      const s = this.status[i];
      if (s.cooldownSampai !== null && s.cooldownSampai > sekarang) {
        continue;
      }
      if (s.terakhirDipakai < minUrutan) {
        minUrutan = s.terakhirDipakai;
        idxTerpilih = i;
      }
    }

    if (idxTerpilih === -1) return null;
    this.urutan += 1;
    this.status[idxTerpilih].terakhirDipakai = this.urutan;
    return idxTerpilih;
  }

  sukses(i) {
    this.status[i].cooldownSampai = null;
  }

  park(i, lamaMs) {
    this.status[i].cooldownSampai = Date.now() + lamaMs;
  }
}

const POOL = new PoolIdentity();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class ClothesChange {
  constructor() {
    this.base = BASE;
    this.ua = UA;
    this.client = axios.create({
      baseURL: this.base,
      headers: {
        Referer: REFERER,
        "User-Agent": this.ua,
      },
    });
  }

  _snake(obj) {
    if (obj === null || obj === undefined) return obj;
    if (Array.isArray(obj)) {
      return obj.map((item) => this._snake(item));
    }
    if (typeof obj === "object" && obj.constructor === Object) {
      const result = {};
      for (const key of Object.keys(obj)) {
        const snakeKey = key
          .replace(/([a-z])([A-Z])/g, "$1_$2")
          .replace(/@/g, "at_")
          .toLowerCase();
        result[snakeKey] = this._snake(obj[key]);
      }
      return result;
    }
    return obj;
  }

  _identitasKe(i) {
    return IDENTITAS[i % IDENTITAS.length];
  }

  _bolehGantiIdentity(pesan = "") {
    const p = String(pesan).toLowerCase();
    return (
      p.includes("code 601") ||
      p.includes("code 633") ||
      p.includes("need login") ||
      p.includes("need_login")
    );
  }

  _mimeGambar(buffer) {
    if (buffer.length >= 4 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
      return "image/png";
    }
    if (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    ) {
      return "image/webp";
    }
    return "image/jpeg";
  }

  _suffix(mime) {
    if (mime === "image/png") return "png";
    if (mime === "image/webp") return "webp";
    return "jpg";
  }

  _sha256Hex(body) {
    return crypto.createHash("sha256").update(body, "utf8").digest("hex");
  }

  _dekripsiSecret(encryptedBase64) {
    try {
      const privateKey = crypto.createPrivateKey({
        key: Buffer.from(PRIVATE_KEY_DER_B64, "base64"),
        format: "der",
        type: "pkcs8",
      });
      return crypto.privateDecrypt(
        {
          key: privateKey,
          padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
          oaepHash: "sha256",
        },
        Buffer.from(encryptedBase64, "base64")
      );
    } catch (e) {
      throw new Error(`clotheschange: gagal dekripsi secret: ${e.message}`);
    }
  }

  _tandaTangan(secret, metode, path, body, identitas, ts) {
    const pesan = `${ts}\n${metode}\n${path}\n${this._sha256Hex(body)}\n${identitas}`;
    const sig = crypto.createHmac("sha256", secret).update(pesan, "utf8").digest("hex");
    return { ts: String(ts), sig };
  }

  async _ambil({ method = "GET", url, data = null, headers = {}, timeout = 30_000, responseType = "json", tahap = "api", rawClient = false }) {
    const reqClient = rawClient ? axios : this.client;
    const res = await reqClient({
      method,
      url,
      data,
      headers,
      timeout,
      responseType,
      validateStatus: () => true,
    });

    if (responseType === "arraybuffer") {
      if (res.status < 400) return res;
      const text = Buffer.from(res.data || "").toString("utf8");
      throw new Error(`clotheschange ${tahap} ${res.status}: ${text || "body kosong"}`);
    }

    const body = res.data;
    const isObj = body && typeof body === "object";
    const code = isObj && typeof body.code === "number" ? body.code : null;

    if (res.status < 400 && (code === null || code === 0)) {
      return res;
    }

    const pesan =
      (isObj && (body.message || body.error)) ||
      (typeof body === "string" && body) ||
      "body kosong";
    const kode = code !== null ? ` code ${code}` : "";
    throw new Error(`clotheschange ${tahap} ${res.status}${kode}: ${pesan}`);
  }

  async _jedaKuotaHabis(identitas) {
    try {
      const res = await this._ambil({
        method: "GET",
        url: "/v6.0/api/creation/quota/status?app_code=image_to_image&model_code=clothes_change_ai&output_count=1&has_input_images=true",
        headers: { "X-Identity-Id": identitas },
        timeout: 15_000,
        tahap: "quota",
      });
      const data = res.data?.data;
      if (!data) return null;
      const sisa = typeof data.free_remaining === "number" ? data.free_remaining : 1;
      const tersedia = typeof data.free_available === "boolean" ? data.free_available : true;
      if (tersedia && sisa > 0) return null;

      const reset = typeof data.reset_at === "number" ? data.reset_at : null;
      if (!reset) return null;
      const nowSec = Math.floor(Date.now() / 1000);
      const detik = Math.min(Math.max(reset - nowSec, 60), 24 * 60 * 60);
      return detik * 1000;
    } catch {
      return null;
    }
  }

  async _ambilSecret(identitas) {
    const res = await this._ambil({
      method: "GET",
      url: "/v6.0/api/creation/image/models",
      headers: { "X-Identity-Id": identitas },
      timeout: 30_000,
      tahap: "models",
    });
    const encrypted = res.headers?.["x-next-secret"];
    if (!encrypted) {
      throw new Error("clotheschange models: X-Next-Secret tidak ada");
    }
    return this._dekripsiSecret(encrypted);
  }

  _statusHistory(v, creationId) {
    const list = v?.data?.list;
    if (!Array.isArray(list)) return { state: "tunggu" };
    const item = list.find((i) => i.creation_id === creationId);
    const task = item?.list?.[0];
    if (!task) return { state: "tunggu" };

    const status = typeof task.status === "number" ? task.status : 0;
    if (status === 2) {
      if (task.result_url) {
        return { state: "selesai", url: task.result_url };
      }
      return { state: "gagal", pesan: "hasil kosong" };
    }
    if (status < 0) {
      const kode = task.failure_code || "";
      const pesan = kode ? `task gagal (${status}): ${kode}` : `task gagal (${status})`;
      return { state: "gagal", pesan };
    }
    return { state: "tunggu" };
  }

  async _unduhHasil(url) {
    let terakhir = new Error("clotheschange hasil: kosong");
    for (let n = 0; n < PERCOBAAN_UNDUH; n++) {
      try {
        const res = await this._ambil({
          method: "GET",
          url,
          timeout: TIMEOUT_GENERASI_MS,
          responseType: "arraybuffer",
          tahap: "hasil",
          rawClient: true,
        });
        const buf = Buffer.from(res.data);
        if (buf.length > 0) {
          return buf;
        }
      } catch (e) {
        terakhir = e;
      }
      if (n + 1 < PERCOBAAN_UNDUH) {
        await sleep(JEDA_UNDUH_MS);
      }
    }
    throw terakhir;
  }

  async _editIdentitas(gambarBuffer, prompt, identitas) {
    const secret = await this._ambilSecret(identitas);
    const mime = this._mimeGambar(gambarBuffer);

    const uploadReqRes = await this._ambil({
      method: "GET",
      url: `/v6.0/api/creation/file/upload/request?count=1&file_suffix=${this._suffix(mime)}`,
      headers: { "X-Identity-Id": identitas },
      timeout: 30_000,
      tahap: "upload",
    });

    const uploadUrl = uploadReqRes.data?.data?.[0];
    if (!uploadUrl || typeof uploadUrl !== "string") {
      throw new Error("clotheschange upload: tidak memberi URL");
    }

    await this._ambil({
      method: "PUT",
      url: uploadUrl,
      data: gambarBuffer,
      headers: { "Content-Type": mime },
      timeout: 60_000,
      tahap: "upload",
      rawClient: true,
    });

    const mediaUrl = uploadUrl.split("?")[0] || uploadUrl;
    const body = JSON.stringify({
      app_code: "image_to_image",
      model_code: "clothes_change_ai",
      media_urls: [mediaUrl],
      user_prompt: prompt,
      output_count: 1,
      token_type: "free",
    });

    const ts = String(Math.floor(Date.now() / 1000));
    const { sig } = this._tandaTangan(secret, "POST", "/v6.0/api/creation/request", body, identitas, ts);

    const createRes = await this._ambil({
      method: "POST",
      url: "/v6.0/api/creation/request",
      data: body,
      headers: {
        "Content-Type": "application/json",
        "X-Identity-Id": identitas,
        "X-Timestamp": ts,
        "X-Signature": sig,
      },
      timeout: 30_000,
      tahap: "create",
    });

    const creationId = createRes.data?.data?.creation_id;
    if (!creationId) {
      throw new Error("clotheschange create: tidak memberi creation_id");
    }

    const mulai = Date.now();
    let galatBeruntun = 0;

    while (true) {
      try {
        const histRes = await this._ambil({
          method: "GET",
          url: `/v6.0/api/creation/history?page_no=1&page_size=${PAGE_SIZE_HISTORY}`,
          headers: { "X-Identity-Id": identitas },
          timeout: 30_000,
          tahap: "history",
        });
        galatBeruntun = 0;

        const cekHasil = this._statusHistory(histRes.data, creationId);
        if (cekHasil.state === "selesai") {
          const buffer = await this._unduhHasil(cekHasil.url);
          return {
            creation_id: creationId,
            result_url: cekHasil.url,
            buffer,
          };
        }
        if (cekHasil.state === "gagal") {
          throw new Error(cekHasil.pesan);
        }
      } catch (e) {
        if (this._bolehGantiIdentity(e.message) || e.message.startsWith("task gagal") || e.message === "hasil kosong") {
          throw e;
        }
        galatBeruntun += 1;
        if (galatBeruntun >= GALAT_POLL_MAKS) {
          throw e;
        }
      }

      if (Date.now() - mulai >= POLL_MAKS_MS) {
        throw new Error("clotheschange: waktu tunggu hasil habis");
      }
      await sleep(POLL_MS);
    }
  }

  async _resolveImage(image) {
    if (!image) {
      throw new Error("Parameter 'image' (URL, base64, atau Buffer) wajib diisi.");
    }
    if (Buffer.isBuffer(image)) {
      return image;
    }
    if (typeof image === "string") {
      const trimmed = image.trim();
      if (trimmed.startsWith("data:")) {
        const b64 = trimmed.split(",")[1] || "";
        return Buffer.from(b64, "base64");
      }
      if (/^https?:\/\//i.test(trimmed)) {
        const res = await axios.get(trimmed, {
          responseType: "arraybuffer",
          timeout: 30_000,
        });
        return Buffer.from(res.data);
      }
      return Buffer.from(trimmed, "base64");
    }
    throw new Error("Format 'image' tidak didukung.");
  }

  async edit({ image = "", url = "", img = "", prompt = "", include_base64 = false } = {}) {
    console.log("[ClothesChange] Menjalankan 'edit'...");
    try {
      const textPrompt = String(prompt || "").trim();
      if (!textPrompt) {
        throw new Error("Parameter 'prompt' wajib diisi.");
      }

      const gambarBuffer = await this._resolveImage(image || url || img);
      if (!gambarBuffer || gambarBuffer.length === 0) {
        throw new Error("Data gambar kosong.");
      }

      const mulai = Date.now();
      let terakhir = new Error("clotheschange: kuota identity habis (tidak ada identity tersedia)");

      for (let attempt = 0; attempt < PERCOBAAN_IDENTITAS; attempt++) {
        if (Date.now() - mulai >= BATAS_WAKTU_IDENTITAS_MS) {
          break;
        }
        const i = POOL.pilih();
        if (i === null) break;

        const identitas = this._identitasKe(i);
        try {
          const hasil = await this._editIdentitas(gambarBuffer, textPrompt, identitas);
          POOL.sukses(i);

          const outMime = this._mimeGambar(hasil.buffer);
          const responsePayload = {
            creation_id: hasil.creation_id,
            result_url: hasil.result_url,
            mime: outMime,
            size: hasil.buffer.length,
          };
          if (include_base64 === true || include_base64 === "true") {
            responsePayload.base64 = `data:${outMime};base64,${hasil.buffer.toString("base64")}`;
          }

          return {
            status: true,
            result: this._snake(responsePayload),
            _buffer: hasil.buffer,
          };
        } catch (e) {
          if (!this._bolehGantiIdentity(e.message)) {
            throw e;
          }
          const jeda = (await this._jedaKuotaHabis(identitas)) ?? PARK_IDENTITY_MS;
          POOL.park(i, jeda);
          terakhir = e;
        }
      }

      if (this._bolehGantiIdentity(terakhir.message)) {
        throw new Error(`clotheschange: kuota identity habis, coba lagi nanti (${terakhir.message})`);
      }
      throw terakhir;
    } catch (e) {
      console.error("[ClothesChange][ERR] edit:", e.message);
      return {
        status: false,
        result: e.message,
      };
    }
  }

  async models() {
    console.log("[ClothesChange] Menjalankan 'models'...");
    try {
      const i = POOL.pilih() ?? 0;
      const res = await this._ambil({
        method: "GET",
        url: "/v6.0/api/creation/image/models",
        headers: { "X-Identity-Id": this._identitasKe(i) },
        timeout: 30_000,
        tahap: "models",
      });
      return {
        status: true,
        result: this._snake(res.data?.data || res.data),
      };
    } catch (e) {
      console.error("[ClothesChange][ERR] models:", e.message);
      return {
        status: false,
        result: e.message,
      };
    }
  }

  async quota() {
    console.log("[ClothesChange] Menjalankan 'quota'...");
    try {
      const i = POOL.pilih() ?? 0;
      const identitas = this._identitasKe(i);
      const res = await this._ambil({
        method: "GET",
        url: "/v6.0/api/creation/quota/status?app_code=image_to_image&model_code=clothes_change_ai&output_count=1&has_input_images=true",
        headers: { "X-Identity-Id": identitas },
        timeout: 15_000,
        tahap: "quota",
      });
      return {
        status: true,
        result: this._snake({
          identity: identitas,
          ...(res.data?.data || {}),
        }),
      };
    } catch (e) {
      console.error("[ClothesChange][ERR] quota:", e.message);
      return {
        status: false,
        result: e.message,
      };
    }
  }
}

export default {
  name: "clothes-change",
  aliases: ["/api/ai/aiphotoeditor","/api/ai/clotheschange"],
  description: "AI Photo Editor (sumber: clotheschange.ai)",
  category: "ai",
  example: "/api/ai/clothes-change?action=edit&url=https://example.com/foto.jpg&prompt=make+it+blue",
  required: ["prompt"],
  options: { action: ["edit", "models", "quota"] },
  methods: ["GET", "POST"],
  path: "/api/ai/clothes-change",
  async execute({ action = "edit", req, res, ...params }) {
    const valid = ["edit", "models", "quota"];
    const api = new ClothesChange();

    try {
      let response;
      switch (action) {
        case "edit": {
          const fileBuffer = req?.file?.buffer || null;
          response = await api.edit({
            ...params,
            image: fileBuffer || params.image || params.url || params.img,
          });
          if (response.status && (params.raw === true || params.raw === "true")) {
            res.setHeader("Content-Type", response.result.mime || "image/jpeg");
            return res.status(200).send(response._buffer);
          }
          if (response._buffer) delete response._buffer;
          break;
        }
        case "models":
          response = await api.models();
          break;
        case "quota":
          response = await api.quota();
          break;
        default:
          return res.status(400).json({
            status: false,
            error: `Action tidak valid: ${action}`,
            valid_actions: valid,
          });
      }

      return res.status(200).json({
        action,
        ...response,
      });
    } catch (error) {
      console.error(`[FATAL ERROR] Gagal pada action '${action}':`, error);
      return res.status(500).json({
        status: false,
        message: "Terjadi kesalahan internal.",
        error: error.message || "Unknown Error",
      });
    }
  },
};