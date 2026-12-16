import * as $db from "@/db";
import * as cs from "@/db/repos/codeShares";
import * as sess from "@/lib/session";
import * as cfg from "@/config/api";
export default {
  name: "code-share",
  aliases: [],
  description: "Endpoint Code Share",
  category: "general",
  example: "/api/code-share",
  required: [],
  optional: ["page", "limit", "adminKey"],
  methods: ["GET", "POST"],
  path: "/api/code-share",
  async execute({ req, res }) {
    try {
      await $db.open();
      const me = req.method === "GET" ? null : await sess.need(req, res);
      if (req.method !== "GET" && !me) return;
      switch (req.method) {
        case "GET": {
          const { search, tag, sortBy, id } = req.query;
          const filter = id ? { id } : { search: search ? String(search) : "", tag };
          // Dengan `page` → terpaginasi {items,total,page,pages,limit}. Tanpa `page` → array lama (maks 300).
          if (req.query.page === undefined || id) {
            const codes = await cs.list({ ...filter, sortBy, limit: 300 });
            return res.status(200).json(codes);
          }
          const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 12));
          const total = await cs.cnt(filter);
          const pages = Math.max(1, Math.ceil(total / limit));
          const page = Math.min(pages, Math.max(1, parseInt(req.query.page, 10) || 1));
          const items = await cs.list({ ...filter, sortBy, limit, offset: (page - 1) * limit });
          return res.status(200).json({ items, total, page, pages, limit });
        }
        case "POST": {
          const { fileName, code, tag } = req.body;
          const author = me.name || me.email || "User";
          if (!author || !fileName || !code) {
            return res.status(400).json({
              message: "Missing required fields: author, fileName, or code!",
            });
          }
          const newCode = await cs.add({
            author: author,
            fileName: fileName,
            code: code,
            tag: tag || "Unknown",
          });
          return res.status(201).json({
            message: "Code shared successfully!",
            code: newCode,
          });
        }
        case "PUT": {
          const { id, action } = req.body;
          if (!id || !action) {
            return res.status(400).json({
              message: "Missing required fields: id and action!",
            });
          }
          let field;
          switch (action) {
            case "like":
              field = "likes";
              break;
            case "dislike":
              field = "dislikes";
              break;
            case "view":
              field = "views";
              break;
            default:
              return res.status(400).json({
                message: "Invalid action! Valid actions are 'like', 'dislike', or 'view'.",
              });
          }
          const updatedCode = await cs.inc(id, field);
          if (!updatedCode) {
            return res.status(404).json({
              message: "Code not found!",
            });
          }
          return res.status(200).json({
            message: `${action} updated successfully!`,
            code: updatedCode,
          });
        }
        case "DELETE": {
          const { id } = req.body;
          if (id) {
            const deletedCode = await cs.del(id);
            if (!deletedCode) {
              return res.status(404).json({
                message: "Code not found!",
              });
            }
            return res.status(200).json({
              message: "Code deleted successfully!",
            });
          } else {
            // hapus massal hanya untuk admin (adminKey = PASSWORD di src/config/api.js)
            if (!req.body?.adminKey || req.body.adminKey !== cfg.PASSWORD) {
              return res.status(403).json({ message: "adminKey is required to clear all codes!" });
            }
            await cs.delAll();
            return res.status(200).json({
              message: "All codes cleared!",
            });
          }
        }
        default:
          return res.status(405).json({
            message: "Method Not Allowed",
          });
      }
    } catch (error) {
      console.error("Error:", error);
      return res.status(500).json({
        message: "Internal Server Error",
      });
    }
  },
};
