import { guestAvatar } from "@/lib/avatar";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import * as rl from "@/lib/rateLimit";
import * as db from "@/db";
import * as guests from "@/db/repos/guests";
import * as usr from "@/lib/users";

/**
 * Profil akun (butuh sesi NextAuth).
 *  GET   /api/profile                       → data terbaru dari database
 *  PATCH /api/profile {name?, bio?, image?, avatarData?, removeAvatar?}
 *  POST  /api/profile {action:"password", currentPassword?, newPassword}
 * Setelah PATCH/POST sukses, klien memanggil `useSession().update()` agar token sesi ikut tersegarkan.
 */
export const config = { api: { bodyParser: { sizeLimit: "200kb" } } };

const STATUS = { NOT_FOUND: 404, INVALID_CREDENTIALS: 403, USERNAME_TAKEN: 409 };

export default {
  name: "profile",
  aliases: [],
  description: "Endpoint Profile",
  category: "general",
  example: "/api/profile",
  required: [],
  methods: ["GET", "POST"],
  auth: true,
  path: "/api/profile",
  async execute({ req, res }) {
    res.setHeader("Cache-Control", "no-store");
    const session = await getServerSession(req, res, authOptions);
    if (!session?.user) return res.status(401).json({ ok: false, message: "Belum login" });
    const u = session.user;

    if (u.isGuest) {
      try {
        await db.open();
        const base = {
          id: u.id,
          name: u.name,
          email: null,
          image: guestAvatar(u.id),
          role: "guest",
          provider: "guest",
          isGuest: true,
          providers: [],
          username: "",
          prefs: { public: false },
        };
        if (req.method === "GET") {
          const g = await guests.get(u.id);
          return res.status(200).json({ ok: true, profile: { ...base, bio: "", links: [], ...g } });
        }
        if (req.method === "PATCH") {
          const fields = await usr.guestFields(req.body || {});
          const g = { ...(await guests.get(u.id)), ...fields };
          await guests.set(u.id, g);
          return res
            .status(200)
            .json({ ok: true, message: "Profil tamu disimpan", profile: { ...base, bio: "", links: [], ...g } });
        }
      } catch (e) {
        const st = e?.code === "INVALID_URL" || e?.code === "INVALID_COLOR" ? 400 : 500;
        return res.status(st).json({ ok: false, message: e?.message || "Gagal menyimpan profil tamu" });
      }
      return res.status(405).json({ ok: false, message: "Method not allowed" });
    }

    try {
      if (req.method === "GET") {
        const doc = await usr.byId(u.id);
        if (!doc) return res.status(404).json({ ok: false, message: "Akun tidak ditemukan di database" });
        return res.status(200).json({ ok: true, profile: { ...usr.prof(doc), isGuest: false } });
      }

      if (req.method === "PATCH" || req.method === "POST") {
        const r = rl.check(`profile::${u.id}`, 20, 60_000);
        if (!r.ok)
          return res
            .status(429)
            .json({ ok: false, message: `Terlalu banyak perubahan. Coba lagi dalam ${r.resetSec} detik.` });
        const b = req.body || {};

        if (req.method === "POST") {
          if (b.action !== "password") return res.status(400).json({ ok: false, message: 'action harus "password"' });
          const profile = await usr.setPass(u.id, { current: b.currentPassword, next: b.newPassword });
          return res
            .status(200)
            .json({ ok: true, message: "Password diperbarui", profile: { ...profile, isGuest: false } });
        }

        const profile = await usr.setProfile(u.id, {
          name: b.name,
          bio: b.bio,
          image: b.image,
          avatarData: b.avatarData,
          removeAvatar: b.removeAvatar === true,
          username: b.username,
          headline: b.headline,
          location: b.location,
          website: b.website,
          pronouns: b.pronouns,
          birthday: b.birthday,
          links: b.links,
          banner: b.banner,
          accent: b.accent,
          prefs: b.prefs,
        });
        return res
          .status(200)
          .json({ ok: true, message: "Profil diperbarui", profile: { ...profile, isGuest: false } });
      }

      res.setHeader("Allow", ["GET", "PATCH", "POST"]);
      return res.status(405).json({ ok: false, message: `Method ${req.method} not allowed` });
    } catch (err) {
      if (err instanceof usr.AuthErr)
        return res.status(STATUS[err.code] || 400).json({ ok: false, message: err.message, code: err.code });
      console.error("[PROFILE]", err);
      return res.status(500).json({ ok: false, message: "Gagal memproses profil. Coba lagi." });
    }
  },
};
