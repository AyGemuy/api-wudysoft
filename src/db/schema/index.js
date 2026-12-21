/**
 * Skema Turso/libSQL — semua objek memakai awalan `wd_` agar tidak menyentuh tabel lain di database yang sama.
 * Tiap domain mengekspor `tables` (DDL idempoten) dan `purge` (DELETE data kedaluwarsa, pengganti TTL MongoDB).
 * Versi skema dicatat di `wd_meta`; DDL hanya dijalankan saat versi di database lebih rendah dari `VERSION`.
 * Waktu = INTEGER epoch milidetik.
 */
import * as users from "./users.js";
import * as chat from "./chat.js";
import * as content from "./content.js";
import * as games from "./games.js";
import * as system from "./system.js";

/** Awalan semua tabel/indeks milik API ini. */
const PREFIX = "wd_";
const META = `${PREFIX}meta`;

const parts = [users, chat, content, games, system];
const ddl = parts.flatMap(function (p) {
  return p.tables;
});
const purge = parts.flatMap(function (p) {
  return p.purge || [];
});

/**
 * Migrasi berurutan. Tambah entri baru (v: 2, 3, …) untuk perubahan skema berikutnya; jangan ubah yang lama.
 * Setiap `sql` harus idempoten agar aman bila terpotong di tengah jalan.
 */
const migrations = [
  { v: 1, name: "init", sql: ddl },
  { v: 2, name: "profile", sql: users.profileV2 },
  { v: 3, name: "guest-profiles", sql: users.guestV3 },
];
const VERSION = migrations[migrations.length - 1].v;

const metaDdl = `CREATE TABLE IF NOT EXISTS ${META} (key TEXT PRIMARY KEY, value TEXT NOT NULL)`;

export { PREFIX, META, VERSION, migrations, metaDdl, ddl, purge };
