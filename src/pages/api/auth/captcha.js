import * as cap from "@/lib/captcha";

export default {
  name: "captcha",
  aliases: [],
  description: "Soal verifikasi matematika untuk login, daftar, dan lupa password",
  category: "auth",
  example: "/api/auth/captcha",
  required: [],
  methods: ["GET"],
  path: "/api/auth/captcha",
  limit: { limit: 40, windowMs: 60_000 },
  async execute({ req, res }) {
    if (req.method !== "GET") return res.status(405).json({ ok: false, message: "Method not allowed" });
    res.setHeader("Cache-Control", "no-store");
    return { ok: true, ...cap.make() };
  },
};
