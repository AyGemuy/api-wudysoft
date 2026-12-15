import { getServerSession } from "next-auth/next";
import * as db from "@/db";
import * as logs from "@/db/repos/logs";
import * as auth from "@/lib/auth";
import * as geo from "@/lib/geo";

const RANGES = ["1h", "today", "week", "month"];

/** Awal periode (epoch ms) menurut zona waktu klien (`off` = menit di timur UTC). */
function sinceOf(range, off) {
  const now = Date.now();
  if (range === "1h") return now - 3600_000;
  const L = new Date(now + off * 60_000); // "jam dinding" lokal dibaca lewat getUTC*
  const day = Date.UTC(L.getUTCFullYear(), L.getUTCMonth(), L.getUTCDate());
  if (range === "today") return day - off * 60_000;
  if (range === "week") return day - ((L.getUTCDay() + 6) % 7) * 86400_000 - off * 60_000; // Senin
  return Date.UTC(L.getUTCFullYear(), L.getUTCMonth(), 1) - off * 60_000;
}

export default {
  name: "stats-hits",
  aliases: [],
  description: "Statistik hit per user/kategori",
  category: "system",
  example: "/api/stats/hits",
  required: [],
  path: "/api/stats/hits",
  limit: {
    skip: function () {
      return true;
    },
  },
  async execute({ req, res }) {
    res.setHeader("Cache-Control", "no-store");
    const session = await getServerSession(req, res, auth.authOptions);
    if (!session?.user) return res.status(401).json({ ok: false, error: "Masuk dengan akun untuk melihat data hit." });
    if (req.method !== "GET") return res.status(405).json({ ok: false, error: "Method Not Allowed" });

    const range = RANGES.includes(req.query.range) ? req.query.range : "today";
    const off = Math.max(-840, Math.min(840, parseInt(req.query.off, 10) || 0));
    const since = sinceOf(range, off);
    const by = req.query.by === "cat" ? "cat" : "user";
    const limit = Math.max(5, Math.min(100, parseInt(req.query.limit, 10) || 30));

    try {
      await db.open();
      const ip = typeof req.query.ip === "string" ? req.query.ip.slice(0, 64) : "";
      const cat = typeof req.query.cat === "string" ? req.query.cat.slice(0, 64) : "";
      if (ip || cat) {
        const rows = await logs.hitCross(ip ? { ip } : { cat }, since);
        return res.status(200).json({ ok: true, range, since, rows });
      }
      const [total, rows] = await Promise.all([
        logs.hitTotal(since),
        by === "cat" ? logs.hitCats(since, limit) : logs.hitUsers(since, limit),
      ]);
      if (by === "user") {
        const g = await geo.resolve(
          rows.map(function (r) {
            return r.ip;
          })
        );
        for (const r of rows) r.geo = g.get(r.ip) || null;
      }
      return res.status(200).json({ ok: true, range, by, since, total, rows });
    } catch (e) {
      return res.status(500).json({ ok: false, error: e.message });
    }
  },
};
