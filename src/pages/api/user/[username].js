import * as users from "@/db/repos/users";
import * as db from "@/db";
import * as usr from "@/lib/users";

export default {
  name: "user-profile",
  aliases: [],
  description: "Profil publik pengguna berdasarkan username",
  category: "auth",
  example: "/api/user/wudy",
  required: [],
  methods: ["GET"],
  path: "/api/user/[username]",
  limit: { limit: 60, windowMs: 60_000 },
  async execute({ req, res, username }) {
    if (req.method !== "GET") return res.status(405).json({ ok: false, message: "Method not allowed" });
    const u = String(username || "").toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(u)) return res.status(404).json({ ok: false, message: "Pengguna tidak ditemukan" });
    await db.open();
    const doc = await users.byUsername(u);
    if (!doc || doc.prefs?.public === false) return res.status(404).json({ ok: false, message: "Pengguna tidak ditemukan" });
    res.setHeader("Cache-Control", "public, s-maxage=30, stale-while-revalidate=120");
    return { ok: true, profile: usr.pubProfile(doc) };
  },
};
