/**
 * Menjalankan route berformat objek:
 *   export default { name, aliases, description, category, example, required, path, async execute({ a, b, req, res }) {} }
 * `execute` menerima parameter request (GET → query, selain itu → body) + `req` & `res`.
 * Nilai yang di-return dikirim sebagai JSON 200; `return res.status(..).json(..)` tetap didukung.
 * Log, rate limit, dan header X-Author/X-Msg dipasang otomatis oleh loader webpack (scripts/api-log-loader.cjs).
 */
import * as lg from "@/server/log";
import * as rl from "@/lib/rateLimit";

const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);

function serve(def) {
  const run = async function api(req, res) {
    const src = req.method === "GET" ? req.query : req.body;
    const out = await def.execute({ ...(isObj(src) ? src : null), req, res });
    if (out !== undefined && out !== res && !res.headersSent && !res.writableEnded) res.status(200).json(out);
  };
  const h = lg.wrap(rl.limit(run, def.limit));
  h.def = def;
  return h;
}

export { serve };
