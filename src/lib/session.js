/** Sesi pengguna di API route: me(req,res) → { id, name, image, role, isGuest } atau null. */
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";

async function me(req, res) {
  try {
    const s = await getServerSession(req, res, authOptions);
    return s?.user || null;
  } catch {
    return null;
  }
}

/** Wajib login: balas 401 dan kembalikan null bila belum masuk. */
async function need(req, res) {
  const u = await me(req, res);
  if (!u) res.status(401).json({ success: false, ok: false, message: "Login diperlukan. Masuk di /auth." });
  return u;
}

export { me, need };
