import * as db from "@/db";
import * as media from "@/db/repos/media";
import * as ms from "@/lib/mediaStore";

/** GET /api/media/<id> — menyajikan lampiran chat dari database (cache selamanya; id tidak pernah dipakai ulang). */
export default {
  name: "media-get",
  aliases: [],
  description: "Sajikan media dari database",
  category: "system",
  example: "/api/media/[id]",
  required: [],
  path: "/api/media/[id]",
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
      const doc = await media.get(id);
      if (!doc?.data) return res.status(404).end();
      const buf = doc.data;
      const inline = ms.isInlineSafe(doc.mime);
      const safeName = encodeURIComponent(doc.name || "berkas");
      res.setHeader("Content-Type", inline ? doc.mime : "application/octet-stream");
      res.setHeader("Content-Length", buf.length);
      res.setHeader("Content-Disposition", `${inline ? "inline" : "attachment"}; filename*=UTF-8''${safeName}`);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
      res.setHeader("Accept-Ranges", "none");
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      return res.status(200).end(req.method === "HEAD" ? undefined : buf);
    } catch {
      return res.status(503).end();
    }
  },
};
