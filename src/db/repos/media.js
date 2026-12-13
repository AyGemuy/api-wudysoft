/** Lampiran chat permanen (biner) — kolom `data` hanya dibaca saat disajikan. */
import * as d from "../client.js";

const add = async ({ data, mime, name, size, owner, room }) => {
  const id = d.nid();
  await d.exec("INSERT INTO media_files (id,data,mime,name,size,owner,room,created_at) VALUES (?,?,?,?,?,?,?,?)", [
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
};
/** { data: Buffer, mime, name, size } atau null. */
const get = async (id) => (d.isId(id) ? d.one("SELECT data,mime,name,size FROM media_files WHERE id = ?", [id]) : null);
const delMany = (ids) =>
  ids.length ? d.exec(`DELETE FROM media_files WHERE id IN (${ids.map(() => "?").join(",")})`, ids) : null;

export { add, get, delMany };
