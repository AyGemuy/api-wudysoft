import * as $db from "@/db";
import * as pst from "@/db/repos/posts";
import * as sess from "@/lib/session";
export default {
  name: "posts",
  aliases: [],
  description: "Endpoint Posts",
  category: "general",
  example: "/api/posts",
  required: [],
  methods: ["GET", "POST"],
  path: "/api/posts",
  async execute({ req, res }) {
    await $db.open();
    const me = req.method === "GET" ? null : await sess.need(req, res);
    if (req.method !== "GET" && !me) return;
    switch (req.method) {
      case "GET":
        try {
          const { search, sortBy, id } = req.query;
          if (id) {
            if (!$db.isId(String(id))) {
              return res.status(400).json({
                success: false,
                message: "Invalid Post ID format.",
              });
            }
            const post = await pst.byId(id);
            if (!post) {
              return res.status(404).json({
                success: false,
                message: "Post not found.",
              });
            }
            return res.status(200).json({
              success: true,
              data: post,
            });
          }
          const posts = await pst.list({
            search,
            sortBy,
          });
          if (posts.length === 0 && !search) {
            return res.status(404).json({
              success: false,
              message: "No posts found.",
            });
          }
          return res.status(200).json({
            success: true,
            data: posts,
          });
        } catch (error) {
          console.error("Error fetching posts:", error);
          return res.status(500).json({
            success: false,
            message: "Error fetching posts.",
          });
        }
      case "POST":
        const { title, content } = req.body;
        const author = me.name || me.email || "User";
        const authorAvatar = me.image || undefined;
        if (!title || !content || !author) {
          return res.status(400).json({
            success: false,
            message: "Title, content, and author are required.",
          });
        }
        try {
          const newPost = await pst.add({
            title: title,
            content: content,
            author: author,
            authorAvatar: authorAvatar,
          });
          return res.status(201).json({
            success: true,
            message: "Post created successfully!",
            data: newPost,
          });
        } catch (error) {
          console.error("Error creating post:", error);
          return res.status(500).json({
            success: false,
            message: "Error creating post.",
          });
        }
      case "PUT":
        const { postId, newTitle, newContent } = req.body;
        if (!postId || !newTitle || !newContent) {
          return res.status(400).json({
            success: false,
            message: "Post ID, new title, and new content are required.",
          });
        }
        try {
          const updatedPost = await pst.upd(postId, {
            title: newTitle,
            content: newContent,
          });
          if (!updatedPost) {
            return res.status(404).json({
              success: false,
              message: "Post not found.",
            });
          }
          return res.status(200).json({
            success: true,
            message: "Post updated successfully!",
            data: updatedPost,
          });
        } catch (error) {
          console.error("Error updating post:", error);
          return res.status(500).json({
            success: false,
            message: "Error updating post.",
          });
        }
      case "DELETE":
        const { id } = req.query;
        if (!id) {
          return res.status(400).json({
            success: false,
            message: "Post ID is required.",
          });
        }
        try {
          const deletedPost = await pst.del(id);
          if (!deletedPost) {
            return res.status(404).json({
              success: false,
              message: "Post not found.",
            });
          }
          return res.status(200).json({
            success: true,
            message: "Post deleted successfully!",
          });
        } catch (error) {
          console.error("Error deleting post:", error);
          return res.status(500).json({
            success: false,
            message: "Error deleting post.",
          });
        }
      default:
        res.setHeader("Allow", ["GET", "POST", "PUT", "DELETE"]);
        return res.status(405).end(`Method ${req.method} Not Allowed`);
    }
  },
};
