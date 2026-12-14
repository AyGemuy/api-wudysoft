/** Lampiran chat permanen (biner) — kolom `data` hanya dibaca saat disajikan. */
import * as d from "../client.js";

async function add({ data, mime, name, size, owner, room }) {
  const id = d.nid();
  await d.exec("INSERT INTO wd_media_files (id,data,mime,name,size,owner,room,created_at) VALUES (?,?,?,?,?,?,?,?)", [
    id,
    data,
    mime || "application/octet-stream",
    name || "",
    size ?? data.length,
    owner || "",
    room || "",
    d.now(),
  ]);
  return id;
}
/** { data: Buffer, mime, name, size } atau null. */
async function get(id) {
  return d.isId(id) ? d.one("SELECT data,mime,name,size FROM wd_media_files WHERE id = ?", [id]) : null;
}
function delMany(ids) {
  return ids.length
    ? d.exec(
        `DELETE FROM wd_media_files WHERE id IN (${ids
          .map(function () {
            return "?";
          })
          .join(",")})`,
        ids
      )
    : null;
}

export { add, get, delMany };
