/** Kustomisasi profil sesi tamu (id = guest_<uuid>), disimpan 30 hari. */
import * as d from "../client.js";

async function get(id) {
  const r = await d.one("SELECT data FROM wd_guest_profiles WHERE id = ?", [String(id)]);
  return r ? d.pj(r.data, {}) : {};
}

function set(id, data) {
  return d.exec("INSERT OR REPLACE INTO wd_guest_profiles (id, data, updated_at) VALUES (?, ?, ?)", [
    String(id),
    JSON.stringify(data),
    d.now(),
  ]);
}

export { get, set };
