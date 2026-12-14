import axios from "axios";
class TurnstileSolver {
  constructor() {
    this.cli = axios.create({
      timeout: 12e4,
      headers: {
        "Content-Type": "application/json",
        "User-Agent":
          "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Mobile Safari/537.36",
      },
    });
    this.provs = [
      {
        name: "shannz",
        sup: ["turnstile", "turnstile-min"],
        run: function (url, siteKey, mode, rest) {
          return this.cli
            .post(
              "https://shannz.zone.id/api/solve-turnstile-min",
              {
                url: url,
                siteKey: siteKey,
                proxy: null,
                ...rest,
              },
              {
                headers: {
                  "User-Agent": "node",
                  "x-bycf-version": "1.0.5",
                  "x-bycf-secret": "shannz-secret-key-123",
                },
              }
            )
            .then(function (res) {
              return res.data?.data;
            });
        }.bind(this),
      },
      {
        name: "kanaa",
        sup: ["turnstile", "turnstile-min", "turnstile-max", "waf-session", "source"],
        run: function (url, siteKey, mode, rest) {
          return this.cli
            .post("https://cf.kanaa.eu.cc/solve", {
              url: url,
              siteKey: siteKey,
              mode: mode === "turnstile" ? "turnstile-min" : mode,
              ...rest,
            })
            .then(function (res) {
              return res.data?.token;
            });
        }.bind(this),
      },
      {
        name: "ikyyxd",
        sup: ["turnstile", "turnstile-min"],
        run: function (url, siteKey) {
          return this.cli
            .get("https://api.ikyyxd.my.id/bypass/turnstile-cf-min", {
              params: {
                url: url,
                sitekey: siteKey,
              },
            })
            .then(function (res) {
              return res.data?.result?.token;
            });
        }.bind(this),
      },
      {
        name: "nbteam",
        sup: ["turnstile", "turnstile-min"],
        run: function (url, siteKey) {
          return this.cli
            .get("https://nbteam.dev/turnstilemin", {
              params: {
                url: url,
                sitekey: siteKey,
              },
            })
            .then(function (res) {
              return res.data?.token;
            });
        }.bind(this),
      },
    ];
  }
  async solve({ url, sitekey, mode = "turnstile-min", ...rest } = {}) {
    if (!url || !sitekey) {
      return {
        error: "Parameter 'url' dan 'sitekey' wajib diisi.",
      };
    }
    const active = this.provs.filter(function (p) {
      return p.sup.includes(mode);
    });
    if (!active.length) {
      return {
        error: `Mode '${mode}' tidak didukung oleh provider manapun.`,
      };
    }
    const rotated = [...active].sort(function () {
      return Math.random() - 0.5;
    });
    let lastErr = "Unknown error";
    for (const p of rotated) {
      const t = Date.now();
      console.log(`[SOLVER] Mencoba provider: ${p.name.toUpperCase()} (Mode: ${mode})`);
      try {
        const token = await p.run(url, sitekey, mode, rest);
        if (token) {
          const elapsed = ((Date.now() - t) / 1e3).toFixed(2) + "s";
          console.log(`[SOLVER] Sukses via [${p.name.toUpperCase()}] dalam ${elapsed}`);
          return {
            provider: p.name,
            token: token,
            elapsed: elapsed,
          };
        }
        lastErr = "Response API tidak mengembalikan token";
      } catch (err) {
        lastErr = err.response?.data?.message || err.response?.data?.error || err.message;
        console.warn(`[SOLVER] Provider [${p.name.toUpperCase()}] gagal: ${lastErr}`);
      }
    }
    return {
      error: `Semua provider gagal memproses request. Detail: ${lastErr}`,
    };
  }
}
export default {
  name: "cf-token",
  aliases: [],
  description: "Cf Token (sumber: shannz.zone.id)",
  category: "tools",
  example: "/api/tools/cf-token",
  required: [],
  methods: ["GET", "POST"],
  path: "/api/tools/cf-token",
  async execute({ req, res, ...params }) {
    const api = new TurnstileSolver();
    try {
      const data = await api.solve(params);
      return res.status(200).json(data);
    } catch (error) {
      const errorMessage = error.message || "Terjadi kesalahan saat memproses request";
      return res.status(500).json({
        error: errorMessage,
      });
    }
  },
};
