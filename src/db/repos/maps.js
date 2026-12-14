/** Pemetaan ID pendek → nilai asli (src/lib/encoder.js), kedaluwarsa 12 jam. */
import * as d from "../client.js";

const TTL = 12 * 3600_000;

function put(uuid, value) {
  return d.exec("INSERT INTO wd_uuid_mappings (uuid,value,created_at) VALUES (?,?,?)", [uuid, value, d.now()]);
}
async function get(uuid) {
  return (
    (await d.one("SELECT value FROM wd_uuid_mappings WHERE uuid = ? AND created_at > ?", [uuid, d.now() - TTL]))
      ?.value ?? null
  );
}

async function clear() {
  return (await d.exec("DELETE FROM wd_uuid_mappings")).changes;
}
async function count() {
  return (await d.one("SELECT COUNT(*) AS n FROM wd_uuid_mappings")).n;
}
async function recent(n = 10) {
  return (await d.all("SELECT uuid, created_at FROM wd_uuid_mappings ORDER BY created_at DESC LIMIT ?", [n])).map(
    function (r) {
      return {
        uuid: r.uuid,
        createdAt: d.dt(r.created_at),
      };
    }
  );
}

export { put, get, clear, count, recent };
