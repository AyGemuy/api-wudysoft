import * as d from "../client.js";
import * as v from "./validate.js";

const DEFAULT_AVATAR = "https://placehold.co/40x40/cccccc/000000?text=NA";

function toDoc(r) {
  return (
    r && {
      _id: r.id,
      title: r.title,
      content: r.content,
      author: r.author,
      authorAvatar: r.author_avatar,
      createdAt: d.dt(r.created_at),
      updatedAt: d.dt(r.updated_at),
      __v: 0,
    }
  );
}

async function byId(id) {
  const cid = v.cid(id);
  if (!cid) return null;
  return toDoc(await d.one("SELECT * FROM wd_posts WHERE id = ?", [cid]));
}

/** sortBy: "title" | "author" | lainnya → terbaru dulu. */
async function list({ search, sortBy } = {}) {
  const where = [];
  const args = [];
  if (search) {
    where.push("title LIKE ? ESCAPE '\\' COLLATE NOCASE");
    args.push(`%${d.esc(search)}%`);
  }
  const order = sortBy === "title" ? "title ASC" : sortBy === "author" ? "author ASC" : "created_at DESC";
  const rows = await d.all(
    `SELECT * FROM wd_posts ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY ${order}, id DESC`,
    args
  );
  return rows.map(toDoc);
}

async function add({ title, content, author, authorAvatar }) {
  const t = v.str("title", title, { required: true, max: 200 });
  const c = v.str("content", content, { required: true, max: 20000, trim: false });
  const a = v.str("author", author, { required: true, max: 64 });
  const av = v.str("authorAvatar", authorAvatar, { max: 500, fallback: DEFAULT_AVATAR });
  const id = d.nid();
  const now = d.now();
  await d.exec(
    "INSERT INTO wd_posts (id,title,content,author,author_avatar,created_at,updated_at) VALUES (?,?,?,?,?,?,?)",
    [id, t, c, a, av, now, now]
  );
  return byId(id);
}

async function upd(id, { title, content }) {
  const cid = v.cid(id);
  if (!cid) return null;
  const t = v.str("title", title, { required: true, max: 200 });
  const c = v.str("content", content, { required: true, max: 20000, trim: false });
  const r = await d.exec("UPDATE wd_posts SET title = ?, content = ?, updated_at = ? WHERE id = ?", [
    t,
    c,
    d.now(),
    cid,
  ]);
  return r.changes ? byId(cid) : null;
}

async function del(id) {
  const cid = v.cid(id);
  if (!cid) return null;
  const doc = await byId(cid);
  if (!doc) return null;
  await d.exec("DELETE FROM wd_posts WHERE id = ?", [cid]);
  return doc;
}

export { DEFAULT_AVATAR, byId, list, add, upd, del };
