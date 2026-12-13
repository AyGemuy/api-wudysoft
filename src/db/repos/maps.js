/** Pemetaan ID pendek → nilai asli (src/lib/encoder.js), kedaluwarsa 12 jam. */
import * as d from "../client.js";

const TTL = 12 * 3600_000;

const put = (uuid, value) =>
  d.exec("INSERT INTO uuid_mappings (uuid,value,created_at) VALUES (?,?,?)", [uuid, value, d.now()]);
const get = async (uuid) =>
  (await d.one("SELECT value FROM uuid_mappings WHERE uuid = ? AND created_at > ?", [uuid, d.now() - TTL]))?.value ??
  null;

const clear = async () => (await d.exec("DELETE FROM uuid_mappings")).changes;
const count = async () => (await d.one("SELECT COUNT(*) AS n FROM uuid_mappings")).n;
const recent = async (n = 10) =>
  (await d.all("SELECT uuid, created_at FROM uuid_mappings ORDER BY created_at DESC LIMIT ?", [n])).map((r) => ({
    uuid: r.uuid,
    createdAt: d.dt(r.created_at),
  }));

export { put, get, clear, count, recent };
