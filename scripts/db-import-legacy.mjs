/**
 * Salin data dari tabel versi lama (tanpa awalan, mis. `users`) ke tabel baru `wd_*`.
 *   node scripts/db-import-legacy.mjs          → hanya melaporkan (dry-run)
 *   node scripts/db-import-legacy.mjs --apply  → menyalin (INSERT OR IGNORE)
 * Aman untuk database bersama: tabel lama TIDAK diubah/dihapus, dan tabel yang kolomnya tidak cocok
 * (kemungkinan milik aplikasi lain) dilewati.
 */
import * as db from "../src/db/client.js";

const APPLY = process.argv.includes("--apply");
const TABLES = [
  "users", "user_providers", "anonymous_users", "rooms", "room_messages", "posts", "comments", "code_shares",
  "pastes", "webhooks", "count_hits", "data_store", "game_sessions", "media_files", "uuid_mappings", "api_logs", "ip_geo",
];

async function cols(t) {
  return (await db.all(`SELECT name FROM pragma_table_info('${t}')`)).map(function (r) {
    return r.name;
  });
}

await db.open();
console.log(`Database: ${db.mode()} · ${APPLY ? "SALIN" : "dry-run"}\n`);
for (const t of TABLES) {
  const old = await cols(t);
  if (!old.length) {
    console.log(`- ${t}: tidak ada tabel lama`);
    continue;
  }
  const want = await cols(`wd_${t}`);
  const miss = want.filter(function (c) {
    return !old.includes(c);
  });
  if (miss.length) {
    console.log(`- ${t}: DILEWATI (kolom tidak cocok, kurang: ${miss.join(", ")}) — kemungkinan tabel aplikasi lain`);
    continue;
  }
  const n = (await db.one(`SELECT COUNT(*) AS n FROM ${t}`)).n;
  if (APPLY && n) {
    const list = want.join(", ");
    const r = await db.exec(`INSERT OR IGNORE INTO wd_${t} (${list}) SELECT ${list} FROM ${t}`);
    console.log(`- ${t}: ${r.changes}/${n} baris disalin`);
  } else console.log(`- ${t}: ${n} baris siap disalin`);
}
await db.close();
