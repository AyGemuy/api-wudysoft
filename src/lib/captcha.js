/** Verifikasi matematika stateless: token = exp.nonce.HMAC(exp.nonce.jawaban); sekali pakai. */
import crypto from "node:crypto";
import { JWT_SECRET } from "@/config/api";
import { AuthErr } from "@/lib/users";

const TTL = 5 * 60_000;
const used = new Map();

function sign(exp, nonce, ans) {
  return crypto.createHmac("sha256", String(JWT_SECRET)).update(`captcha.${exp}.${nonce}.${ans}`).digest("base64url");
}

function rnd(a, b) {
  return a + crypto.randomInt(b - a + 1);
}

function sweep(now) {
  for (const [k, v] of used) if (v < now) used.delete(k);
}

/** Buat soal baru: { q, token, expires }. */
function make() {
  const k = rnd(0, 3);
  let q, ans;
  if (k === 0) {
    const a = rnd(3, 30),
      b = rnd(3, 30);
    q = `${a} + ${b}`;
    ans = a + b;
  } else if (k === 1) {
    const a = rnd(15, 60),
      b = rnd(2, 14);
    q = `${a} − ${b}`;
    ans = a - b;
  } else if (k === 2) {
    const a = rnd(2, 9),
      b = rnd(3, 12);
    q = `${a} × ${b}`;
    ans = a * b;
  } else {
    const a = rnd(2, 20),
      b = rnd(2, 9),
      c = rnd(2, 9);
    q = `${a} + ${b} × ${c}`;
    ans = a + b * c;
  }
  const exp = Date.now() + TTL,
    nonce = crypto.randomBytes(6).toString("base64url");
  return { q, token: `${exp}.${nonce}.${sign(exp, nonce, ans)}`, expires: exp };
}

/** true bila jawaban benar. Token terpakai (benar/salah) tidak bisa dipakai lagi. */
function check(token, answer) {
  const [exp, nonce, sig] = String(token || "").split(".");
  const now = Date.now();
  if (!exp || !nonce || !sig || +exp < now || used.has(nonce)) return false;
  sweep(now);
  used.set(nonce, +exp);
  const n = String(answer ?? "")
    .trim()
    .replace(/\s+/g, "");
  if (!/^-?\d{1,6}$/.test(n)) return false;
  const want = sign(exp, nonce, parseInt(n, 10));
  const a = Buffer.from(sig),
    b = Buffer.from(want);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Lempar AuthErr(CAPTCHA) bila salah/kedaluwarsa. */
function need(token, answer) {
  if (!check(token, answer)) throw new AuthErr("Jawaban verifikasi matematika salah atau kedaluwarsa", "CAPTCHA");
}

export { make, check, need };
