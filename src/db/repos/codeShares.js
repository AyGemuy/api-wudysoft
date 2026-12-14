import * as d from "../client.js";
import * as v from "./validate.js";

function toDoc(r) {
  return (
    r && {
      _id: r.id,
      author: r.author,
      fileName: r.file_name,
      code: r.code,
      tag: r.tag,
      likes: r.likes,
      dislikes: r.dislikes,
      views: r.views,
      createdAt: d.dt(r.created_at),
      updatedAt: d.dt(r.updated_at),
      __v: 0,
    }
  );
}

const SORT_COL = {
  createdAt: "created_at",
  likes: "likes",
  views: "views",
  dislikes: "dislikes",
  fileName: "file_name",
};

function buildFilter({ id, search, tag }) {
  const where = [];
  const args = [];
  if (id !== undefined && id !== null && id !== "") {
    where.push("id = ?");
    args.push(v.cid(id));
  } else {
    if (search) {
      where.push("file_name LIKE ? ESCAPE '\\' COLLATE NOCASE");
      args.push(`%${d.esc(search)}%`);
    }
    if (tag) {
      where.push("tag = ?");
      args.push(String(tag));
    }
  }
  return { sql: where.length ? "WHERE " + where.join(" AND ") : "", args };
}

async function byId(id) {
  const cid = v.cid(id);
  if (!cid) return null;
  return toDoc(await d.one("SELECT * FROM wd_code_shares WHERE id = ?", [cid]));
}

/** Daftar terurut (kolom sort diputihkan) dengan limit/offset opsional. */
async function list({ id, search, tag, sortBy, limit = 300, offset = 0 } = {}) {
  const f = buildFilter({ id, search, tag });
  const col = SORT_COL[sortBy] || "created_at";
  const rows = await d.all(`SELECT * FROM wd_code_shares ${f.sql} ORDER BY ${col} DESC, id DESC LIMIT ? OFFSET ?`, [
    ...f.args,
    limit,
    offset,
  ]);
  return rows.map(toDoc);
}

async function cnt({ id, search, tag } = {}) {
  const f = buildFilter({ id, search, tag });
  return (await d.one(`SELECT COUNT(*) AS n FROM wd_code_shares ${f.sql}`, f.args)).n;
}

async function add({ author, fileName, code, tag }) {
  const a = v.str("author", author, { required: true, max: 40 });
  const fn = v.str("fileName", fileName, { required: true, max: 120 });
  const c = v.str("code", code, { required: true, max: 200000, trim: false });
  const t = v.str("tag", tag, { max: 24, fallback: "Unknown" });
  const id = d.nid();
  const now = d.now();
  await d.exec(
    "INSERT INTO wd_code_shares (id,author,file_name,code,tag,likes,dislikes,views,created_at,updated_at) VALUES (?,?,?,?,?,0,0,0,?,?)",
    [id, a, fn, c, t, now, now]
  );
  return byId(id);
}

/** field: "likes" | "dislikes" | "views" — kenaikan atomik. */
async function inc(id, field) {
  if (!["likes", "dislikes", "views"].includes(field)) throw new Error("Invalid field");
  const cid = v.cid(id);
  if (!cid) return null;
  const r = await d.exec(`UPDATE wd_code_shares SET ${field} = ${field} + 1, updated_at = ? WHERE id = ?`, [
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
  await d.exec("DELETE FROM wd_code_shares WHERE id = ?", [cid]);
  return doc;
}

async function delAll() {
  return (await d.exec("DELETE FROM wd_code_shares")).changes;
}

export { byId, list, cnt, add, inc, del, delAll };
