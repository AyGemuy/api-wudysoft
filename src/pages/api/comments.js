import * as $db from "@/db";
import * as sess from "@/lib/session";
import * as cmt from "@/db/repos/comments";
export default {
  name: "comments",
  aliases: [],
  description: "Endpoint Comments",
  category: "general",
  example: "/api/comments",
  required: [],
  methods: ["GET", "POST"],
  path: "/api/comments",
  async execute({ req, res }) {
    await $db.open();
    const me = req.method === "GET" ? null : await sess.need(req, res);
    if (req.method !== "GET" && !me) return;
    if (req.method === "GET") {
      try {
        const comments = await cmt.all();
        return res.status(200).json({
          success: true,
          data: comments,
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: "Error fetching comments",
        });
      }
    } else if (req.method === "POST") {
      const { message, parentId } = req.body;
      const name = me.name || me.email || "User";
      if (!name || !message) {
        return res.status(400).json({
          success: false,
          message: "Name and message are required",
        });
      }
      try {
        if (parentId) {
          const parentComment = await cmt.reply(parentId, {
            name: name,
            message: message,
            timestamp: Date.now(),
          });
          if (!parentComment) {
            return res.status(404).json({
              success: false,
              message: "Parent comment not found",
            });
          }
          res.status(201).json({
            success: true,
          });
        } else {
          await cmt.add({
            name: name,
            message: message,
            timestamp: Date.now(),
          });
          res.status(201).json({
            success: true,
          });
        }
      } catch (error) {
        res.status(500).json({
          success: false,
          message: "Error saving comment",
        });
      }
    } else if (req.method === "PUT") {
      const { commentId, message } = req.body;
      if (!message) {
        return res.status(400).json({
          success: false,
          message: "Message is required",
        });
      }
      try {
        const updatedComment = await cmt.updMsg(commentId, message);
        if (!updatedComment) {
          return res.status(404).json({
            success: false,
            message: "Comment not found",
          });
        }
        return res.status(200).json({
          success: true,
          data: updatedComment,
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: "Error updating comment",
        });
      }
    } else if (req.method === "DELETE") {
      const { commentId } = req.body;
      try {
        const deletedComment = await cmt.del(commentId);
        if (!deletedComment) {
          return res.status(404).json({
            success: false,
            message: "Comment not found",
          });
        }
        return res.status(200).json({
          success: true,
          message: "Comment deleted",
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: "Error deleting comment",
        });
      }
    } else {
      res.status(405).json({
        success: false,
        message: "Method not allowed",
      });
    }
  },
};
