import * as d from "../client.js";
import * as v from "./validate.js";

function toDoc(r) {
  return (
    r && {
      _id: r.id,
      key: r.paste_key,
      title: r.title,
      content: r.content,
      syntax: r.syntax,
      expiresAt: d.dt(r.expires_at),
      createdAt: d.dt(r.created_at),
      updatedAt: d.dt(r.updated_at),
    }
  );
}

const LIVE = "(expires_at IS NULL OR expires_at > ?)";

/** Tanpa penyaringan kedaluwarsa: route yang memutuskan (mis. 410 Gone). */
async function byKey(key) {
  return toDoc(await d.one("SELECT * FROM wd_pastes WHERE paste_key = ?", [String(key)]));
}
async function byTitle(title) {
  return toDoc(await d.one("SELECT * FROM wd_pastes WHERE title = ? ORDER BY rowid LIMIT 1", [String(title)]));
}

async function add({ key, title, content, syntax, expiresAt = null, createdAt, updatedAt }) {
  const k = v.str("key", key, { required: true, max: 64 });
  const t = v.str("title", title, { required: true, max: 120 });
  const c = v.str("content", content, { required: true, max: 500000, trim: false });
  const s = v.str("syntax", syntax, { max: 24, fallback: "text" });
  const now = d.now();
  // paste kedaluwarsa dengan key sama setara dengan dokumen yang sudah dihapus TTL Mongo
  await d.exec("DELETE FROM wd_pastes WHERE paste_key = ? AND expires_at IS NOT NULL AND expires_at <= ?", [k, now]);
  const id = d.nid();
  await d.exec(
    "INSERT INTO wd_pastes (id,paste_key,title,content,syntax,expires_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)",
    [id, k, t, c, s, d.ms(expiresAt), d.ms(createdAt) ?? now, d.ms(updatedAt) ?? now]
  );
  return byKey(k);
}

/** patch: {title?, content?, syntax?, expiresAt?(Date|null)} */
async function upd(key, patch) {
  const sets = [];
  const args = [];
  if (patch.title !== undefined) {
    sets.push("title = ?");
    args.push(v.str("title", patch.title, { required: true, max: 120 }));
  }
  if (patch.content !== undefined) {
    sets.push("content = ?");
    args.push(v.str("content", patch.content, { required: true, max: 500000, trim: false }));
  }
  if (patch.syntax !== undefined) {
    sets.push("syntax = ?");
    args.push(v.str("syntax", patch.syntax, { max: 24, fallback: "text" }));
  }
  if (patch.expiresAt !== undefined) {
    sets.push("expires_at = ?");
    args.push(d.ms(patch.expiresAt));
  }
  sets.push("updated_at = ?");
  args.push(d.ms(patch.updatedAt) ?? d.now());
  const r = await d.exec(`UPDATE wd_pastes SET ${sets.join(", ")} WHERE paste_key = ?`, [...args, String(key)]);
  return r.changes ? byKey(key) : null;
}

async function del(key) {
  const doc = await byKey(key);
  if (!doc) return null;
  await d.exec("DELETE FROM wd_pastes WHERE paste_key = ?", [String(key)]);
  return doc;
}

async function delAll() {
  return (await d.exec("DELETE FROM wd_pastes")).changes;
}

/** Daftar lama (tanpa paginasi): dokumen utuh, hanya yang belum kedaluwarsa. */
async function all(limit = 500) {
  return (
    await d.all(`SELECT * FROM wd_pastes WHERE ${LIVE} ORDER BY created_at DESC, id DESC LIMIT ?`, [d.now(), limit])
  ).map(toDoc);
}

/** Daftar terpaginasi: isi dipotong 600 karakter + `length`. Mengembalikan {items,total,page,pages,limit}. */
async function page({ q = "", page = 1, limit = 12 } = {}) {
  const now = d.now();
  const where = [LIVE];
  const args = [now];
  if (q) {
    const like = `%${d.esc(q)}%`;
    where.push(
      "(title LIKE ? ESCAPE '\\' COLLATE NOCASE OR paste_key LIKE ? ESCAPE '\\' COLLATE NOCASE OR syntax LIKE ? ESCAPE '\\' COLLATE NOCASE OR content LIKE ? ESCAPE '\\' COLLATE NOCASE)"
    );
    args.push(like, like, like, like);
  }
  const W = where.join(" AND ");
  const total = (await d.one(`SELECT COUNT(*) AS n FROM wd_pastes WHERE ${W}`, args)).n;
  const pages = Math.max(1, Math.ceil(total / limit));
  const pg = Math.min(pages, Math.max(1, parseInt(page, 10) || 1));
  const rows = await d.all(
    `SELECT paste_key, title, syntax, expires_at, created_at, updated_at, length(content) AS len, substr(content, 1, 600) AS head
     FROM wd_pastes WHERE ${W} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`,
    [...args, limit, (pg - 1) * limit]
  );
  const items = rows.map(function (r) {
    return {
      key: r.paste_key,
      title: r.title,
      syntax: r.syntax,
      expiresAt: d.dt(r.expires_at),
      createdAt: d.dt(r.created_at),
      updatedAt: d.dt(r.updated_at),
      length: r.len,
      content: r.head,
    };
  });
  return { items, total, page: pg, pages, limit };
}

export { byKey, byTitle, add, upd, del, delAll, all, page };
