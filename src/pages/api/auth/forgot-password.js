import * as rl from "@/lib/rateLimit";
import * as cap from "@/lib/captcha";
import * as usr from "@/lib/users";

/**
 * Pemulihan password akun credential:
 *  POST /api/auth/forgot-password { email }
 * Mengembalikan password akun credential secara langsung agar bisa langsung ditampilkan di halaman /auth.
 */
export default {
  name: "forgot-password",
  aliases: [],
  description: "Endpoint Forgot Password",
  category: "auth",
  example: "/api/auth/forgot-password",
  required: ["email"],
  methods: ["POST"],
  path: "/api/auth/forgot-password",
  async execute({ req, res }) {
    res.setHeader("Cache-Control", "no-store, max-age=0");

    if (req.method !== "POST") {
      res.setHeader("Allow", ["POST"]);
      return res.status(405).json({ ok: false, message: `Method ${req.method} not allowed` });
    }

    const ip = rl.who(req);
    const ipLimit = rl.check(`auth::forgot::ip::${ip}`, 8, 10 * 60_000);
    if (!ipLimit.ok) {
      res.setHeader("Retry-After", String(ipLimit.resetSec));
      return res.status(429).json({
        ok: false,
        code: "RATE_LIMITED",
        message: `Terlalu banyak permintaan lupa password. Coba lagi dalam ${ipLimit.resetSec} detik.`,
      });
    }

    const rawBody =
      typeof req.body === "string"
        ? (function () {
            try {
              return JSON.parse(req.body);
            } catch {
              return {};
            }
          })()
        : req.body || {};
    if (!cap.check(rawBody.captchaToken, rawBody.captchaAnswer)) {
      return res.status(400).json({
        ok: false,
        code: "CAPTCHA",
        message: "Jawaban verifikasi matematika salah atau kedaluwarsa.",
      });
    }
    const email = usr.normEmail(rawBody.email);
    if (!email) {
      return res.status(400).json({ ok: false, code: "MISSING_EMAIL", message: "Masukkan email akun Anda." });
    }

    const emailLimit = rl.check(`auth::forgot::email::${email}`, 6, 10 * 60_000);
    if (!emailLimit.ok) {
      res.setHeader("Retry-After", String(emailLimit.resetSec));
      return res.status(429).json({
        ok: false,
        code: "RATE_LIMITED",
        message: `Terlalu banyak permintaan untuk email ini. Coba lagi dalam ${emailLimit.resetSec} detik.`,
      });
    }

    try {
      const result = await usr.forgot({ email, ip });
      return res.status(200).json({
        ok: true,
        mode: result.mode,
        email: result.email,
        name: result.name,
        password: result.password,
        message: result.message,
      });
    } catch (err) {
      if (err instanceof usr.AuthErr) {
        const status = err.code === "NOT_FOUND" ? 404 : err.code === "RATE_LIMITED" ? 429 : 400;
        return res.status(status).json({ ok: false, code: err.code, message: err.message });
      }
      console.error("[FORGOT PASSWORD]", err);
      return res.status(500).json({
        ok: false,
        message: "Gagal memproses lupa password. Pastikan koneksi database aktif lalu coba lagi.",
      });
    }
  },
};
