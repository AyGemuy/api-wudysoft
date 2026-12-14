import * as d from "../client.js";
import * as v from "./validate.js";

function toDoc(r) {
  return (
    r && {
      _id: r.id,
      name: r.name,
      message: r.message,
      timestamp: r.timestamp,
      replies: d.pj(r.replies, []),
      createdAt: d.dt(r.created_at),
      updatedAt: d.dt(r.updated_at),
      __v: 0,
    }
  );
}

async function byId(id) {
  const cid = v.cid(id);
  if (!cid) return null;
  return toDoc(await d.one("SELECT * FROM wd_comments WHERE id = ?", [cid]));
}

async function all() {
  return (await d.all("SELECT * FROM wd_comments ORDER BY created_at DESC, id DESC")).map(toDoc);
}

async function add({ name, message, timestamp = Date.now() }) {
  const n = v.str("name", name, { required: true, max: 64 });
  const m = v.str("message", message, { required: true, max: 2000 });
  const id = d.nid();
  const now = d.now();
  await d.exec(
    "INSERT INTO wd_comments (id,name,message,timestamp,replies,created_at,updated_at) VALUES (?,?,?,?,'[]',?,?)",
    [id, n, m, timestamp, now, now]
  );
  return byId(id);
}

/** Tambah balasan ke komentar induk (atomik lewat json_insert). Mengembalikan doc terbaru atau null. */
async function reply(parentId, { name, message, timestamp = Date.now() }) {
  const cid = v.cid(parentId);
  if (!cid) return null;
  const reply = {
    name: v.str("replies.name", name, { required: true, max: 64 }),
    message: v.str("replies.message", message, { required: true, max: 2000 }),
    timestamp,
  };
  const r = await d.exec(
    "UPDATE wd_comments SET replies = json_insert(replies, '$[#]', json(?)), updated_at = ? WHERE id = ?",
    [d.js(reply), d.now(), cid]
  );
  return r.changes ? byId(cid) : null;
}

async function updMsg(id, message) {
  const cid = v.cid(id);
  if (!cid) return null;
  const r = await d.exec("UPDATE wd_comments SET message = ?, updated_at = ? WHERE id = ?", [
    String(message),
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
  await d.exec("DELETE FROM wd_comments WHERE id = ?", [cid]);
  return doc;
}

export { byId, all, add, reply, updMsg, del };
