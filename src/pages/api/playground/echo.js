import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";

export default {
  name: "echo",
  aliases: [],
  description: "Endpoint Echo",
  category: "playground",
  example: "/api/playground/echo",
  required: [],
  methods: ["GET", "POST"],
  auth: true,
  limit: { limit: 30, windowMs: 60000 },
  path: "/api/playground/echo",
  async execute({ req, res }) {
    const session = await getServerSession(req, res, authOptions);
    if (!session?.user) return res.status(401).json({ error: "Belum login" });
    res.status(200).json({
      method: req.method,
      user: session.user.name,
      provider: session.user.provider,
      query: req.query,
      body: req.body ?? null,
      receivedAt: new Date().toISOString(),
    });
  },
};
