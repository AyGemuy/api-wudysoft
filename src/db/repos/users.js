/** Akun pengguna. Dokumen: { _id, email, name, image, bio, role, provider, providers[], emailVerified, ... } */
import * as d from "../client.js";

const SAFE =
  "id,email,name,image,bio,username,username_changed_at,headline,location,website,pronouns,birthday,links,banner,accent,prefs,role,provider,email_verified,ip_address,last_login_at,failed_attempts,lock_until,created_at,updated_at";
const SECRET = `${SAFE},password,password_vault`;

function pj(v, fb) {
  try {
    return v ? JSON.parse(v) : fb;
  } catch {
    return fb;
  }
}

function doc(r, provs) {
  return (
    r && {
      _id: r.id,
      email: r.email,
      name: r.name ?? undefined,
      image: r.image ?? undefined,
      bio: r.bio ?? undefined,
      username: r.username ?? undefined,
      usernameChangedAt: r.username_changed_at ?? undefined,
      headline: r.headline ?? undefined,
      location: r.location ?? undefined,
      website: r.website ?? undefined,
      pronouns: r.pronouns ?? undefined,
      birthday: r.birthday ?? undefined,
      links: pj(r.links, []),
      banner: pj(r.banner, null),
      accent: r.accent ?? undefined,
      prefs: pj(r.prefs, {}),
      role: r.role,
      provider: r.provider,
      providers: provs || [],
      emailVerified: !!r.email_verified,
      ipAddress: r.ip_address ?? undefined,
      lastLoginAt: d.dt(r.last_login_at),
      failedAttempts: r.failed_attempts,
      lockUntil: d.dt(r.lock_until),
      createdAt: d.dt(r.created_at),
      updatedAt: d.dt(r.updated_at),
      ...("password" in r ? { password: r.password ?? undefined, passwordVault: r.password_vault ?? undefined } : {}),
    }
  );
}

async function provsOf(id) {
  return (
    await d.all("SELECT provider, provider_id, linked_at FROM wd_user_providers WHERE user_id = ? ORDER BY rowid", [id])
  ).map(function (p) {
    return { provider: p.provider, providerId: p.provider_id, linkedAt: d.dt(p.linked_at) };
  });
}

async function load(sql, args, secret) {
  const r = await d.one(sql.replace("*", secret ? SECRET : SAFE), args);
  return r && doc(r, await provsOf(r.id));
}

/** secret=true → ikut membawa password & passwordVault. */
function byId(id, secret = false) {
  return d.isId(id) ? load("SELECT * FROM wd_users WHERE id = ?", [id], secret) : null;
}
function byEmail(email, secret = false) {
  return load("SELECT * FROM wd_users WHERE email = ?", [String(email)], secret);
}
function byUsername(name) {
  return load("SELECT * FROM wd_users WHERE username = ? COLLATE NOCASE", [String(name)], false);
}
async function byProv(provider, providerId) {
  const l = await d.one("SELECT user_id FROM wd_user_providers WHERE provider = ? AND provider_id = ?", [
    provider,
    String(providerId),
  ]);
  return l ? byId(l.user_id) : null;
}
/** Hanya kolom avatar_data (data URL) untuk /api/avatar/[id]. */
async function avatar(id) {
  return d.isId(id)
    ? ((await d.one("SELECT avatar_data FROM wd_users WHERE id = ?", [id]))?.avatar_data ?? null)
    : null;
}

/** Buat akun; email duplikat → Error ber-`code = 11000`. */
async function add(u) {
  const id = d.nid(),
    t = d.now();
  const provs = u.providers || [];
  try {
    await d.tx([
      [
        `INSERT INTO wd_users (id,email,name,password,password_vault,image,role,provider,email_verified,ip_address,last_login_at,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          id,
          u.email,
          u.name ?? null,
          u.password ?? null,
          u.passwordVault ?? null,
          u.image ?? null,
          u.role || "user",
          u.provider || "credentials",
          u.emailVerified ? 1 : 0,
          u.ipAddress ?? null,
          d.ms(u.lastLoginAt),
          t,
          t,
        ],
      ],
      ...provs.map(function (p) {
        return [
          "INSERT INTO wd_user_providers (user_id,provider,provider_id,linked_at) VALUES (?,?,?,?)",
          [id, p.provider, String(p.providerId), t],
        ];
      }),
    ]);
  } catch (e) {
    if (/UNIQUE|constraint/i.test(String(e?.message))) {
      const x = new Error("E11000 duplicate key");
      x.code = 11000;
      throw x;
    }
    throw e;
  }
  return byId(id, true);
}

const COL = {
  name: "name",
  bio: "bio",
  username: "username",
  usernameChangedAt: "username_changed_at",
  headline: "headline",
  location: "location",
  website: "website",
  pronouns: "pronouns",
  birthday: "birthday",
  links: "links",
  banner: "banner",
  accent: "accent",
  prefs: "prefs",
  image: "image",
  avatarData: "avatar_data",
  password: "password",
  passwordVault: "password_vault",
  emailVerified: "email_verified",
  ipAddress: "ip_address",
  lastLoginAt: "last_login_at",
  failedAttempts: "failed_attempts",
  lockUntil: "lock_until",
  role: "role",
};

/** Perbarui kolom (undefined = tak diubah, null = kosongkan). Date otomatis jadi epoch. */
async function upd(id, patch, addProv) {
  const sets = [],
    args = [];
  for (const [k, v] of Object.entries(patch)) {
    if (!COL[k] || v === undefined) continue;
    sets.push(`${COL[k]} = ?`);
    args.push(
      v instanceof Date ? v.getTime() : typeof v === "boolean" ? +v : v && typeof v === "object" ? JSON.stringify(v) : v
    );
  }
  sets.push("updated_at = ?");
  args.push(d.now());
  const q = [[`UPDATE wd_users SET ${sets.join(", ")} WHERE id = ?`, [...args, id]]];
  if (addProv)
    q.push([
      "INSERT OR IGNORE INTO wd_user_providers (user_id,provider,provider_id,linked_at) VALUES (?,?,?,?)",
      [id, addProv.provider, String(addProv.providerId), d.now()],
    ]);
  await d.tx(q);
  return byId(id, true);
}

export { byId, byEmail, byUsername, byProv, avatar, add, upd };
