import * as db from "@/db";
import * as users from "@/db/repos/users";

/** Menyajikan foto profil unggahan dari database: GET /api/avatar/<userId>?v=<versi> */
export default {
  name: "avatar",
  aliases: [],
  description: "Foto profil pengguna",
  category: "system",
  example: "/api/avatar/[id]",
  required: [],
  path: "/api/avatar/[id]",
  limit: {
    skip: function () {
      return true;
    },
  },
  async execute({ req, res }) {
    if (req.method !== "GET" && req.method !== "HEAD") return res.status(405).end();
    const { id } = req.query;
    if (!db.isId(id)) return res.status(404).end();
    try {
      const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec((await users.avatar(id)) || "");
      if (!m) return res.status(404).end();
      const buf = Buffer.from(m[2], "base64");
      res.setHeader("Content-Type", m[1]);
      res.setHeader("Content-Length", buf.length);
      res.setHeader("X-Content-Type-Options", "nosniff");
      // URL membawa ?v=<versi> sehingga aman di-cache lama
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      return res.status(200).end(buf);
    } catch {
      return res.status(503).end();
    }
  },
};
