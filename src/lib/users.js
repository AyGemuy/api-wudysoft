/**
 * Logika akun (server-only): daftar, masuk, lupa password akun credential, dan penautan OAuth.
 * Dipakai oleh lib/auth.js (NextAuth), /api/auth, dan /api/auth/forgot-password.
 */
import bcrypt from "bcryptjs";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import * as db from "@/db";
import * as users from "@/db/repos/users";
import * as cfg from "@/config/api";
import * as notify from "@/lib/notify";

const BCRYPT_COST = 11;
const MAX_ATTEMPTS = 5;
const LOCK_MS = 10 * 60 * 1000;

class AuthErr extends Error {
  constructor(message, code = "AUTH_ERROR") {
    super(message);
    this.name = "AuthError";
    this.code = code;
  }
}

/* ---------------- validasi ---------------- */
const normEmail = (v) =>
  String(v || "")
    .trim()
    .toLowerCase();

function okEmail(email) {
  return /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 254;
}

function okPass(pw) {
  const p = String(pw || "");
  if (p.length < 8) return "Password minimal 8 karakter";
  if (p.length > 72) return "Password maksimal 72 karakter";
  if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) return "Password harus mengandung huruf dan angka";
  return null;
}

function tidy(v, fallback = "") {
  const s = String(v || "")
    .replace(/[\u0000-\u001f\u007f<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 32);
  return s || fallback;
}

/* ---------------- vault AES-256-GCM ---------------- */
const VAULT_PREFIX = "v1:";

function vaultKey() {
  return crypto.createHash("sha256").update(`wudysoft-pw-vault::${cfg.JWT_SECRET}`).digest();
}

function seal(plain) {
  const text = String(plain || "");
  if (!text) return undefined;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", vaultKey(), iv);
  const encrypted = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${VAULT_PREFIX}${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

function unseal(stored) {
  const s = String(stored || "");
  if (!s.startsWith(VAULT_PREFIX)) return null;
  const parts = s.slice(VAULT_PREFIX.length).split(":");
  if (parts.length !== 3) return null;
  try {
    const [ivHex, tagHex, dataHex] = parts;
    const decipher = crypto.createDecipheriv("aes-256-gcm", vaultKey(), Buffer.from(ivHex, "hex"));
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const decrypted = Buffer.concat([decipher.update(Buffer.from(dataHex, "hex")), decipher.final()]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}

/** Buat password acak yang mudah dibaca, pasti lolos okPass (huruf besar, kecil, angka). */
function genPass() {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const all = upper + lower + digits;
  const pick = (pool) => pool[crypto.randomInt(0, pool.length)];
  const chars = [
    pick(upper),
    pick(upper),
    pick(lower),
    pick(lower),
    pick(digits),
    pick(digits),
    ...Array.from({ length: 6 }, () => pick(all)),
  ];
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

/* ---------------- util ---------------- */
let _dummy;
const dummyHash = async () => (_dummy ||= await bcrypt.hash("wudysoft-dummy-password", BCRYPT_COST));

const isBcryptHash = (s) => /^\$2[aby]\$\d{2}\$/.test(String(s || ""));

function safeEqual(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

const mint = (id) => jwt.sign({ id: String(id) }, cfg.JWT_SECRET, { expiresIn: "7d" });

function pubUser(doc) {
  return {
    id: String(doc._id),
    email: doc.email,
    name: doc.name || doc.email?.split("@")[0] || "User",
    image: doc.image || null,
    role: doc.role || "user",
    provider: doc.provider || "credentials",
  };
}

const PREFS = { public: true, showEmail: false, showLinks: true, showBirthday: false, showJoined: true };
const RESERVED = new Set(
  "admin root api auth me u user users profile settings support help www about docs status null undefined wudysoft".split(
    " "
  )
);
const HEX = /^#[0-9a-f]{6}$/i;
const USERNAME_COOLDOWN = 14 * 86400_000;

/** Profil publik (hanya yang diizinkan prefs pemilik). */
function pubProfile(doc) {
  const pr = { ...PREFS, ...(doc.prefs || {}) };
  return {
    username: doc.username || "",
    name: doc.name || doc.username || "User",
    image: doc.image || null,
    bio: doc.bio || "",
    headline: doc.headline || "",
    location: doc.location || "",
    website: doc.website || "",
    pronouns: doc.pronouns || "",
    banner: doc.banner || null,
    accent: doc.accent || "",
    role: doc.role || "user",
    links: pr.showLinks && Array.isArray(doc.links) ? doc.links : [],
    email: pr.showEmail ? doc.email : undefined,
    birthday: pr.showBirthday ? doc.birthday || "" : undefined,
    joinedAt: pr.showJoined ? doc.createdAt : undefined,
  };
}

/** Validasi field profil untuk sesi tamu (tanpa username, privasi, dan tanggal lahir). */
async function guestFields(x) {
  const e = await extra(
    {},
    {
      headline: x.headline,
      location: x.location,
      pronouns: x.pronouns,
      website: x.website,
      links: x.links,
      banner: x.banner,
      accent: x.accent,
    }
  );
  if (x.bio !== undefined) e.bio = line(x.bio, 280);
  return e;
}

/** Bentuk lengkap untuk halaman profil (tanpa data sensitif). */
function prof(doc) {
  return {
    ...pubUser(doc),
    bio: doc.bio || "",
    username: doc.username || "",
    usernameChangedAt: doc.usernameChangedAt || null,
    headline: doc.headline || "",
    location: doc.location || "",
    website: doc.website || "",
    pronouns: doc.pronouns || "",
    birthday: doc.birthday || "",
    links: Array.isArray(doc.links) ? doc.links : [],
    banner: doc.banner || null,
    accent: doc.accent || "",
    prefs: { ...PREFS, ...(doc.prefs || {}) },
    emailVerified: Boolean(doc.emailVerified),
    hasPassword: Boolean(doc.password),
    providers: (doc.providers || []).map((p) => ({ provider: p.provider, linkedAt: p.linkedAt })),
    createdAt: doc.createdAt,
    lastLoginAt: doc.lastLoginAt,
    updatedAt: doc.updatedAt,
  };
}

/** Ambil data terbaru dari DB (untuk menyegarkan token sesi). null bila akun sudah tidak ada. */
async function byId(id) {
  if (!db.isId(id)) return null;
  return users.byId(id);
}

/* ---------------- profil ---------------- */
const line = (v, max) =>
  String(v ?? "")
    .replace(/[\u0000-\u001f\u007f<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

function okUrl(v, max = 200) {
  const s = String(v || "").trim();
  if (!s) return "";
  if (s.length > max || !/^https:\/\//i.test(s))
    throw new AuthErr("URL harus diawali https:// (maks " + max + " karakter)", "INVALID_URL");
  try {
    new URL(s);
  } catch {
    throw new AuthErr("URL tidak valid", "INVALID_URL");
  }
  return s;
}

/** Validasi field profil tambahan; hanya key yang dikirim yang diproses. */
async function extra(doc, x) {
  const set = {};
  if (x.username !== undefined) {
    const u = String(x.username || "")
      .trim()
      .toLowerCase();
    if (u !== (doc.username || "")) {
      if (u) {
        if (!/^[a-z0-9_]{3,20}$/.test(u))
          throw new AuthErr("Username 3–20 karakter: huruf kecil, angka, underscore", "INVALID_USERNAME");
        if (RESERVED.has(u)) throw new AuthErr("Username tidak tersedia", "INVALID_USERNAME");
        if (doc.username && Date.now() - (doc.usernameChangedAt || 0) < USERNAME_COOLDOWN)
          throw new AuthErr("Username hanya bisa diganti tiap 14 hari", "USERNAME_COOLDOWN");
        const taken = await users.byUsername(u);
        if (taken && String(taken._id) !== String(doc._id))
          throw new AuthErr("Username sudah dipakai", "USERNAME_TAKEN");
      }
      set.username = u || null;
      set.usernameChangedAt = Date.now();
    }
  }
  if (x.headline !== undefined) set.headline = line(x.headline, 80);
  if (x.location !== undefined) set.location = line(x.location, 60);
  if (x.pronouns !== undefined) set.pronouns = line(x.pronouns, 20);
  if (x.website !== undefined) set.website = okUrl(x.website, 120);
  if (x.birthday !== undefined) {
    const b = String(x.birthday || "").trim();
    if (b) {
      const t = Date.parse(b + "T00:00:00Z");
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(b) ||
        !Number.isFinite(t) ||
        t > Date.now() ||
        new Date(t).toISOString().slice(0, 10) !== b
      )
        throw new AuthErr("Tanggal lahir tidak valid", "INVALID_BIRTHDAY");
    }
    set.birthday = b;
  }
  if (x.links !== undefined) {
    const arr = Array.isArray(x.links) ? x.links.slice(0, 6) : [];
    set.links = arr
      .map(function (l) {
        return { label: line(l?.label, 24), url: okUrl(l?.url) };
      })
      .filter(function (l) {
        return l.label && l.url;
      });
  }
  if (x.accent !== undefined) {
    const a = String(x.accent || "").trim();
    if (a && !HEX.test(a)) throw new AuthErr("Warna aksen harus berformat #rrggbb", "INVALID_COLOR");
    set.accent = a.toLowerCase();
  }
  if (x.banner !== undefined) {
    const b = x.banner;
    if (!b) set.banner = null;
    else {
      const kind = ["gradient", "solid", "image"].includes(b.kind) ? b.kind : "gradient";
      const c1 = HEX.test(b.c1) ? b.c1 : "#7c5cff";
      const c2 = HEX.test(b.c2) ? b.c2 : "#22d3ee";
      const angle = Math.max(0, Math.min(360, parseInt(b.angle, 10) || 135));
      set.banner = { kind, c1, c2, angle, ...(kind === "image" ? { url: okUrl(b.url) } : {}) };
    }
  }
  if (x.prefs !== undefined) {
    const out = {};
    for (const k of Object.keys(PREFS)) if (x.prefs && k in x.prefs) out[k] = Boolean(x.prefs[k]);
    set.prefs = { ...PREFS, ...(doc.prefs || {}), ...out };
  }
  return set;
}

function okImage(v) {
  const s = String(v || "").trim();
  if (!s) return "";
  if (s.length > 300) throw new AuthErr("URL foto terlalu panjang (maks 300 karakter)", "INVALID_IMAGE");
  if (!/^https:\/\//i.test(s)) throw new AuthErr("URL foto harus diawali https://", "INVALID_IMAGE");
  try {
    new URL(s);
  } catch {
    throw new AuthErr("URL foto tidak valid", "INVALID_IMAGE");
  }
  return s;
}

const AVATAR_MAX_BYTES = 60 * 1024;

async function setProfile(id, { name, bio, image, avatarData, removeAvatar, ...x }) {
  const doc = await byId(id);
  if (!doc) throw new AuthErr("Akun tidak ditemukan", "NOT_FOUND");
  const set = {};
  if (name !== undefined) {
    const n = tidy(name);
    if (!n) throw new AuthErr("Nama tidak boleh kosong", "INVALID_NAME");
    set.name = n;
  }
  if (bio !== undefined)
    set.bio = String(bio || "")
      .replace(/[\u0000-\u001f\u007f<>]/g, " ")
      .trim()
      .slice(0, 160);
  Object.assign(set, await extra(doc, x));
  if (avatarData) {
    const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(avatarData));
    if (!m) throw new AuthErr("Format foto tidak didukung (JPEG/PNG/WebP)", "INVALID_IMAGE");
    if (Math.ceil((m[2].length * 3) / 4) > AVATAR_MAX_BYTES)
      throw new AuthErr("Foto terlalu besar (maks 60 KB setelah dikecilkan)", "INVALID_IMAGE");
    set.avatarData = String(avatarData);
    set.image = `/api/avatar/${doc._id}?v=${Date.now().toString(36)}`;
  } else if (removeAvatar) {
    set.avatarData = null;
    set.image = "";
  } else if (image !== undefined) {
    set.image = okImage(image);
    set.avatarData = null;
  }
  return prof(await users.upd(doc._id, set));
}

async function setPass(id, { current, next }) {
  const doc = await users.byId(id, true);
  if (!doc) throw new AuthErr("Akun tidak ditemukan", "NOT_FOUND");
  const pwError = okPass(next);
  if (pwError) throw new AuthErr(pwError, "WEAK_PASSWORD");
  if (doc.password) {
    const stored = doc.password;
    const ok = isBcryptHash(stored)
      ? await bcrypt.compare(String(current || ""), stored)
      : safeEqual(String(current || "").trim(), stored);
    if (!ok) throw new AuthErr("Password saat ini salah", "INVALID_CREDENTIALS");
  }
  const plainNext = String(next);
  return prof(
    await users.upd(doc._id, {
      password: await bcrypt.hash(plainNext, BCRYPT_COST),
      passwordVault: seal(plainNext),
      failedAttempts: 0,
      lockUntil: null,
    })
  );
}

/* ---------------- daftar ---------------- */
async function signup({ name, email, password, ip }) {
  email = normEmail(email);
  if (!okEmail(email)) throw new AuthErr("Format email tidak valid", "INVALID_EMAIL");
  const pwError = okPass(password);
  if (pwError) throw new AuthErr(pwError, "WEAK_PASSWORD");

  const exists = await users.byEmail(email);
  if (exists) throw new AuthErr("Email sudah terdaftar. Silakan masuk.", "EMAIL_TAKEN");

  const plain = String(password);
  const hash = await bcrypt.hash(plain, BCRYPT_COST);
  const vault = seal(plain);
  try {
    const doc = await users.add({
      email,
      name: tidy(name, email.split("@")[0]),
      password: hash,
      passwordVault: vault,
      provider: "credentials",
      providers: [{ provider: "credentials", providerId: email }],
      ipAddress: ip,
      lastLoginAt: new Date(),
    });
    notify.notifyJoin({ name: doc.name, email: doc.email, provider: "credentials" });
    return pubUser(doc);
  } catch (err) {
    if (err?.code === 11000) throw new AuthErr("Email sudah terdaftar. Silakan masuk.", "EMAIL_TAKEN");
    throw err;
  }
}

/* ---------------- masuk ---------------- */
async function login({ email, password, ip }) {
  email = normEmail(email);
  const generic = new AuthErr("Email atau password salah", "INVALID_CREDENTIALS");
  if (!email || !password) throw new AuthErr("Email dan password wajib diisi", "MISSING_FIELDS");

  const doc = await users.byEmail(email, true);
  if (!doc) {
    await bcrypt.compare(String(password), await dummyHash());
    throw generic;
  }

  if (doc.lockUntil && doc.lockUntil.getTime() > Date.now()) {
    const mins = Math.ceil((doc.lockUntil.getTime() - Date.now()) / 60000);
    throw new AuthErr(`Terlalu banyak percobaan gagal. Coba lagi dalam ${mins} menit.`, "LOCKED");
  }

  const stored = doc.password;
  const inputPw = String(password);
  const set = {};
  let ok = false;
  if (!stored) {
    ok = false;
  } else if (isBcryptHash(stored)) {
    ok = await bcrypt.compare(inputPw, stored);
  } else {
    ok = safeEqual(inputPw.trim(), stored);
    if (ok) {
      set.password = await bcrypt.hash(inputPw.trim(), BCRYPT_COST);
      set.passwordVault = seal(inputPw.trim());
    }
  }

  if (!ok) {
    const n = (doc.failedAttempts || 0) + 1;
    if (n >= MAX_ATTEMPTS) {
      set.lockUntil = new Date(Date.now() + LOCK_MS);
      set.failedAttempts = 0;
    } else set.failedAttempts = n;
    await users.upd(doc._id, set);
    throw generic;
  }

  if (!doc.passwordVault && !set.passwordVault) set.passwordVault = seal(inputPw);
  set.failedAttempts = 0;
  set.lockUntil = null;
  set.lastLoginAt = new Date();
  if (ip) set.ipAddress = ip;
  return pubUser(await users.upd(doc._id, set));
}

/* ---------------- lupa password (khusus akun credential) ---------------- */
async function forgot({ email, ip }) {
  email = normEmail(email);
  if (!okEmail(email)) {
    throw new AuthErr("Format email tidak valid.", "INVALID_EMAIL");
  }

  const doc = await users.byEmail(email, true);
  if (!doc) {
    throw new AuthErr("Akun dengan email tersebut tidak ditemukan.", "NOT_FOUND");
  }

  if (!doc.password) {
    const linked = (doc.providers || []).map((p) => p.provider).filter((p) => p && p !== "credentials");
    const via = linked.length ? linked.join(" / ") : doc.provider || "OAuth";
    throw new AuthErr(
      `Akun ini terdaftar lewat ${via} dan belum memiliki password. Silakan masuk dengan tombol ${via}.`,
      "OAUTH_ONLY"
    );
  }

  let plain = null;
  let mode = "recovered";
  const set = {};

  if (doc.passwordVault) {
    const candidate = unseal(doc.passwordVault);
    if (candidate) {
      const valid = isBcryptHash(doc.password)
        ? await bcrypt.compare(candidate, doc.password)
        : safeEqual(candidate, doc.password);
      if (valid) plain = candidate;
    }
  }

  if (!plain && !isBcryptHash(doc.password)) {
    plain = String(doc.password).trim();
    set.password = await bcrypt.hash(plain, BCRYPT_COST);
    set.passwordVault = seal(plain);
  }

  if (!plain) {
    plain = genPass();
    set.password = await bcrypt.hash(plain, BCRYPT_COST);
    set.passwordVault = seal(plain);
    mode = "regenerated";
  }

  if (doc.failedAttempts || doc.lockUntil) {
    set.failedAttempts = 0;
    set.lockUntil = null;
  }

  if (Object.keys(set).length) {
    if (ip) set.ipAddress = ip;
    await users.upd(doc._id, set);
  }

  return {
    mode,
    email: doc.email,
    name: doc.name || doc.email.split("@")[0],
    password: plain,
    message:
      mode === "recovered"
        ? "Password akun credential Anda ditemukan."
        : "Password lama tersimpan sebagai hash satu arah, sehingga password baru otomatis dibuat dan langsung aktif.",
  };
}

/* ---------------- OAuth ---------------- */
async function oauth({ provider, providerId, email, name, image, emailVerified, ip }) {
  providerId = String(providerId);
  email = normEmail(email) || `${provider}_${providerId}@users.noreply.local`;

  let doc = await users.byProv(provider, providerId);
  let link = null;

  if (!doc && emailVerified) {
    doc = await users.byEmail(email);
    if (doc) link = { provider, providerId };
  }

  let created = false;
  const set = { lastLoginAt: new Date() };
  if (link) set.emailVerified = true;
  if (ip) set.ipAddress = ip;

  if (!doc) {
    try {
      created = true;
      doc = await users.add({
        email,
        name: tidy(name, email.split("@")[0]),
        image,
        provider,
        providers: [{ provider, providerId }],
        emailVerified: !!emailVerified,
        ipAddress: ip,
        lastLoginAt: new Date(),
      });
    } catch (err) {
      if (err?.code === 11000) {
        throw new AuthErr(
          "Email ini sudah terdaftar dengan metode lain. Masuk dengan email & password terlebih dahulu.",
          "OAUTH_EMAIL_CONFLICT"
        );
      }
      throw err;
    }
  } else {
    if (!doc.image && image) set.image = image;
    if (!doc.name && name) set.name = tidy(name);
    doc = await users.upd(doc._id, set, link);
  }

  if (created) notify.notifyJoin({ name: doc.name, email: doc.email, provider });
  return pubUser(doc);
}

export {
  AuthErr,
  normEmail,
  okEmail,
  okPass,
  tidy,
  seal,
  unseal,
  genPass,
  mint,
  pubUser,
  prof,
  pubProfile,
  guestFields,
  byId,
  okImage,
  setProfile,
  setPass,
  signup,
  login,
  forgot,
  oauth,
};
