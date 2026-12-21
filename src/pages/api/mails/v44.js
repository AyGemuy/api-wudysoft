import axios from "axios";

class EmailQu {
  constructor() {
    this.base = "https://emailqu.com";
    this.ua =
      "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Mobile Safari/537.36";
    this.client = axios.create({
      baseURL: this.base,
      headers: {
        Accept: "*/*",
        "Accept-Language": "id-ID,id;q=0.9",
        "Cache-Control": "no-cache",
        Pragma: "no-cache",
        Referer: "https://emailqu.com/",
        Origin: "https://emailqu.com",
        "User-Agent": this.ua,
      },
    });
  }

  _snake(obj) {
    if (obj === null || obj === undefined) return obj;
    if (Array.isArray(obj)) {
      return obj.map(
        function (item) {
          return this._snake(item);
        }.bind(this)
      );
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

  async _req({ method, url, data = null, params = null, headers = {}, expected = [200, 201] }) {
    try {
      const res = await this.client({
        method: method,
        url: url,
        data: data,
        params: params,
        headers: headers,
        validateStatus() {
          return true;
        },
      });
      if (!expected.includes(res.status)) {
        const msg = res.data?.message || res.data?.error || res.data?.detail || "Kesalahan respon API.";
        throw new Error(`API Error [${res.status}]: ${msg}`);
      }
      if (res.data?.success === false || res.data?.status === false) {
        const msg = res.data?.message || res.data?.error || "Operasi API tidak berhasil.";
        throw new Error(`API Error: ${msg}`);
      }
      return {
        status: true,
        result: res.data,
      };
    } catch (e) {
      console.error(`[EmailQu][ERR] Request '${url}' gagal:`, e.message);
      return {
        status: false,
        result: e.message,
      };
    }
  }

  async domains() {
    console.log("[EmailQu] Menjalankan 'domains' (auto filter & verify)...");
    try {
      const res = await this._req({
        method: "GET",
        url: "/api/domains/random",
      });
      if (!res.status) {
        return {
          status: false,
          result: res.result,
        };
      }

      const list = Array.isArray(res.result) ? res.result : res.result?.domains || [];
      const mainDomains = list.filter(function (d) {
        const name = (d.domain || "").trim();
        const isMain = !d.is_subdomain && name.split(".").length === 2;
        const isVisible = !d.is_hidden;
        return name && isMain && isVisible;
      });

      const verifiedList = await Promise.all(
        mainDomains.map(
          async function (d) {
            const domainName = d.domain.toLowerCase().trim();
            const verifyRes = await this._req({
              method: "GET",
              url: `/api/domain/verify/${encodeURIComponent(domainName)}`,
            });
            if (verifyRes.status && verifyRes.result?.verified) {
              return {
                ...d,
                domain: domainName,
                verified: true,
                method: verifyRes.result?.method || "mx-record",
              };
            }
            return null;
          }.bind(this)
        )
      );

      const activeDomains = verifiedList.filter(Boolean);
      if (activeDomains.length === 0) {
        activeDomains.push({
          domain: "emailqu.com",
          is_subdomain: false,
          is_hidden: false,
          verified: true,
          method: "primary",
        });
      }

      return {
        status: true,
        result: this._snake(activeDomains),
      };
    } catch (e) {
      console.error("[EmailQu][ERR] domains:", e.message);
      return {
        status: false,
        result: e.message,
      };
    }
  }

  async create({ email = "", address = "", name = "", username = "", domain = "" } = {}) {
    console.log("[EmailQu] Menjalankan 'create'...");
    try {
      const customEmail = (email || address || "").trim();
      if (customEmail && customEmail.includes("@")) {
        console.log(`[EmailQu] Email manual disetel: ${customEmail}`);
        return {
          status: true,
          result: this._snake({
            email: customEmail,
            address: customEmail,
          }),
        };
      }

      let user = (username || name || "").trim();
      if (!user) {
        console.log("[EmailQu] Mengambil random username...");
        const userRes = await this._req({
          method: "GET",
          url: "/api/random-username",
        });
        if (!userRes.status || !userRes.result?.username) {
          throw new Error("Gagal mengambil random username dari API.");
        }
        user = userRes.result.username.trim();
      }

      let dom = (domain || "").trim().replace(/^@+/, "");
      if (!dom) {
        console.log("[EmailQu] Mengambil domain terverifikasi acak...");
        const domRes = await this.domains();
        const list = domRes.result || [];
        if (!domRes.status || list.length === 0) {
          throw new Error("Gagal mengambil daftar domain.");
        }
        const random = list[Math.floor(Math.random() * list.length)];
        dom = random.domain || random.name || random;
      }

      const createdEmail = `${user}@${dom}`.toLowerCase();
      console.log(`[EmailQu] Email berhasil dibuat: ${createdEmail}`);
      return {
        status: true,
        result: this._snake({
          username: user,
          domain: dom,
          email: createdEmail,
          address: createdEmail,
        }),
      };
    } catch (e) {
      console.error("[EmailQu][ERR] create:", e.message);
      return {
        status: false,
        result: e.message,
      };
    }
  }

  async message({ email = "", address = "", id = "", limit = "" } = {}) {
    console.log("[EmailQu] Menjalankan 'message'...");
    try {
      const targetEmail = (email || address || "").trim();
      if (!targetEmail) {
        throw new Error("Parameter 'email' wajib diisi.");
      }

      console.log(`[EmailQu] Mengambil pesan untuk: ${targetEmail}`);
      const queryParams = {};
      if (limit) queryParams.limit = limit;

      const res = await this._req({
        method: "GET",
        url: `/api/public/emails/${encodeURIComponent(targetEmail)}`,
        params: Object.keys(queryParams).length > 0 ? queryParams : null,
      });
      if (!res.status) {
        return {
          status: false,
          result: res.result,
        };
      }

      const raw = res.result;
      const list = Array.isArray(raw) ? raw : raw?.emails || [];
      const msgId = String(id || "").trim();

      if (msgId) {
        const found = list.find(function (m) {
          return String(m.id) === msgId || m.message_id === msgId || m.messageId === msgId;
        });
        if (found) {
          return {
            status: true,
            result: this._snake(found),
          };
        }
        throw new Error(`Pesan dengan ID '${msgId}' tidak ditemukan.`);
      }

      console.log(`[EmailQu] Berhasil memuat ${list.length} pesan.`);
      return {
        status: true,
        result: this._snake(list),
      };
    } catch (e) {
      console.error("[EmailQu][ERR] message:", e.message);
      return {
        status: false,
        result: e.message,
      };
    }
  }
}

export default {
  name: "v44",
  aliases: ["/api/mails/emailqu"],
  description: "V44 (sumber: emailqu.com)",
  category: "mails",
  example: "/api/mails/v44?action=domains",
  required: ["action"],
  options: { action: ["domains", "create", "message"] },
  methods: ["GET", "POST"],
  path: "/api/mails/v44",
  async execute({ action, req, res, ...params }) {
    const valid = ["domains", "create", "message"];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }
    const api = new EmailQu();
    try {
      let response;
      switch (action) {
        case "domains":
          response = await api.domains();
          break;
        case "create":
          response = await api.create(params);
          break;
        case "message":
          response = await api.message(params);
          break;
        default:
          return res.status(400).json({
            status: false,
            error: `Action tidak valid: ${action}`,
            valid_actions: valid,
          });
      }
      return res.status(200).json({
        action: action,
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