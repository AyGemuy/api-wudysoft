/**
 * Menjalankan route berformat objek:
 *   export default { name, aliases, description, example: "?q=x", required, async execute({ a, b, req, res }) {} }
 * `path` & `category` tidak ditulis: otomatis dari lokasi file; `example` cukup berisi query-nya.
 * `execute` menerima parameter request (GET → query, selain itu → body) + `req` & `res`.
 * Nilai yang di-return dikirim sebagai JSON 200; `return res.status(..).json(..)` tetap didukung.
 * Proses dibungkus try/catch + log (mulai/selesai/gagal); error tak tertangani → 500 JSON.
 * Log hit, rate limit, dan header X-Author/X-Msg dipasang oleh loader webpack (scripts/api-log-loader.cjs).
 */
import * as lg from "@/server/log";
import * as rl from "@/lib/rateLimit";
import { logger } from "@/utils/helper/logger";

function isObj(v) {
  return v && typeof v === "object" && !Array.isArray(v);
}

function serve(def) {
  const log = logger(def.name || "api");

  async function api(req, res) {
    const t0 = Date.now();
    const where = `${req.method} ${String(req.url || "").split("?")[0]}`;
    log.debug(`▶ ${where}`);
    try {
      const src = req.method === "GET" ? req.query : req.body;
      const out = await def.execute({ ...(isObj(src) ? src : null), req, res });
      if (out !== undefined && out !== res && !res.headersSent && !res.writableEnded) res.status(200).json(out);
    } catch (err) {
      log.error(`✖ ${where}: ${err?.message || err}`, err?.stack?.split("\n").slice(1, 4).join("\n"));
      if (!res.headersSent && !res.writableEnded)
        res.status(500).json({ ok: false, error: err?.message || "Internal Server Error" });
    } finally {
      log.info(`${where} → ${res.statusCode} (${Date.now() - t0}ms)`);
    }
  }

  const h = lg.wrap(rl.limit(api, def.limit));
  h.def = def;
  return h;
}

export { serve };
