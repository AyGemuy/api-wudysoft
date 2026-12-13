import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";

export default {
  name: "me",
  aliases: [],
  description: "Endpoint Me",
  category: "auth",
  example: "/api/auth/me",
  required: [],
  methods: ["GET"],
  auth: true,
  path: "/api/auth/me",
  async execute({ req, res }) {
    if (req.method !== "GET") {
      return res.status(405).json({ error: "Method not allowed" });
    }

    const session = await getServerSession(req, res, authOptions);
    res.setHeader("Cache-Control", "no-store");

    // apiToken tidak ikut dikirim ke endpoint publik ini
    const user = session?.user ? { ...session.user, apiToken: undefined } : null;
    return res.status(200).json({ authenticated: Boolean(user), user });
  },
};
