import * as oa from "@/lib/openapi";
import * as cfg from "@/config/api";

/**
 * GET /api/openapi                  → seluruh dokumen OpenAPI 3
 * GET /api/openapi?category=ai       → hanya satu kategori (jauh lebih kecil)
 * GET /api/openapi?categories=1      → daftar kategori + jumlah endpoint
 * GET /api/openapi?index=1           → indeks ringkas semua path (untuk penjelajah folder di /docs)
 * Dibuat otomatis dari metadata route (tanpa file generate). Bisa diimpor ke Postman, Insomnia, atau Swagger UI.
 */
export default {
  name: "openapi",
  aliases: [],
  description: "Dokumen OpenAPI otomatis",
  category: "system",
  example: "/api/openapi",
  required: [],
  path: "/api/openapi",
  limit: {
    skip: function () {
      return true;
    },
  },
  async execute({ req, res }) {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS");
    if (req.method === "OPTIONS") return res.status(200).end();
    if (req.method !== "GET") {
      res.setHeader("Allow", "GET, OPTIONS");
      return res.status(405).json({ message: "Method not allowed" });
    }

    const host = req.headers["x-forwarded-host"] || req.headers.host || "";
    const proto =
      String(req.headers["x-forwarded-proto"] || "").split(",")[0] ||
      (/^(localhost|127\.|192\.168\.)/.test(host) ? "http" : "https");

    const servers = [{ url: `${proto}://${host}`, description: "Origin saat ini" }];
    const prod = String(cfg.DOMAIN_URL || "").replace(/\/$/, "");
    if (prod) {
      const prodUrl = prod.startsWith("http") ? prod : `https://${prod}`;
      if (
        !servers.some(function (s) {
          return s.url === prodUrl;
        })
      )
        servers.push({ url: prodUrl, description: "Production" });
    }

    res.setHeader("Cache-Control", "public, max-age=60");
    if (req.query.index) {
      // indeks ringkas untuk penjelajah /docs: [path, metode, kategori, nama]
      const rows = oa.getEntries().map(function (e) {
        return [e.path, e.methods, e.category, e.name || ""];
      });
      return res.status(200).json({ ok: true, count: rows.length, rows, servers });
    }
    if (req.query.categories) return res.status(200).json({ ok: true, categories: oa.getCategories() });
    const category = typeof req.query.category === "string" ? req.query.category.toLowerCase() : undefined;
    const spec = oa.getSpec(category);
    if (category && !Object.keys(spec.paths).length)
      return res
        .status(404)
        .json({ ok: false, error: `Kategori '${category}' tidak ditemukan.`, categories: oa.getCategories() });
    return res.status(200).json({ ...spec, servers });
  },
};
