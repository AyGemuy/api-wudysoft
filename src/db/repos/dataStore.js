import * as d from "../client.js";
import * as v from "./validate.js";

function toDoc(r) {
  return (
    r && {
      _id: r.id,
      customId: r.custom_id,
      data: d.pj(r.data, {}),
      createdAt: d.dt(r.created_at),
      updatedAt: d.dt(r.updated_at),
      __v: 0,
    }
  );
}

async function byCid(customId) {
  return toDoc(await d.one("SELECT * FROM wd_data_store WHERE custom_id = ?", [String(customId)]));
}
async function all() {
  return (await d.all("SELECT * FROM wd_data_store ORDER BY rowid")).map(toDoc);
}

async function add({ customId, data }) {
  const cid = v.str("customId", customId, { required: true, max: 120 });
  const id = d.nid();
  const now = d.now();
  await d.exec("INSERT INTO wd_data_store (id, custom_id, data, created_at, updated_at) VALUES (?,?,?,?,?)", [
    id,
    cid,
    d.js(data ?? {}),
    now,
    now,
  ]);
  return byCid(cid);
}

async function upd(customId, data) {
  const r = await d.exec("UPDATE wd_data_store SET data = ?, updated_at = ? WHERE custom_id = ?", [
    d.js(data ?? {}),
    d.now(),
    String(customId),
  ]);
  return r.changes ? byCid(customId) : null;
}

async function del(customId) {
  const doc = await byCid(customId);
  if (!doc) return null;
  await d.exec("DELETE FROM wd_data_store WHERE custom_id = ?", [String(customId)]);
  return doc;
}

async function delAll() {
  return (await d.exec("DELETE FROM wd_data_store")).changes;
}

export { byCid, all, add, upd, del, delAll };
