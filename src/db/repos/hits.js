import * as d from "../client.js";
import * as v from "./validate.js";

function toDoc(r) {
  return r && { _id: r.id, site_name: r.site_name, hit: r.hit, created_at: d.dt(r.created_at) };
}

async function bySite(siteName) {
  return toDoc(await d.one("SELECT * FROM wd_count_hits WHERE site_name = ?", [String(siteName)]));
}

async function add(siteName) {
  const name = v.str("site_name", siteName, { required: true, max: 120 });
  const id = d.nid();
  await d.exec("INSERT INTO wd_count_hits (id, site_name, hit, created_at) VALUES (?, ?, 0, ?)", [id, name, d.now()]);
  return toDoc(await d.one("SELECT * FROM wd_count_hits WHERE id = ?", [id]));
}

/** Tambah 1 hit secara atomik; mengembalikan doc terbaru atau null bila situs tidak ada. */
async function inc(siteName) {
  const rows = await d.all("UPDATE wd_count_hits SET hit = hit + 1 WHERE site_name = ? RETURNING *", [
    String(siteName),
  ]);
  return toDoc(rows[0] ?? null);
}

export { bySite, add, inc };
