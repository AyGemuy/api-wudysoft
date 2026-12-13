# Wudysoft API (Next.js + Turso)

API platform berbasis Next.js (pages router) dengan database **Turso (libSQL)** dan cadangan **SQLite lokal** otomatis.

## Struktur

```
src/
  pages/        halaman + ~2.900 route API (src/pages/api)
  components/   komponen UI
  lib/          helper bersama (auth, users, encoder, rateLimit, ...)
  config/       api.js (rahasia, Turso), site.js, platform.js, proxy-*.js
  db/           client.js (Turso + fallback), schema/, repos/ (akses data per entitas)
  server/       index.js (server kustom), log.js (log API), term.js (log terminal)
  styles/ data/ generated/ middleware.js
scripts/        build, openapi, loader webpack
```

Alias `@` = `src/`. Proyek ESM penuh (`"type": "module"`).

## Database

- Konfigurasi di `src/config/api.js` → `turso: { url, token, fallback }`
  (bisa ditimpa env `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `DB_FALLBACK_FILE`).
- Tabel dibuat otomatis (idempoten) saat `db.open()` pertama kali — tanpa migrasi manual.
- Bila Turso tak terjangkau, semua kueri otomatis memakai `./.data/wudysoft.db`;
  Turso dicoba lagi tiap ±2 menit.
- Data kedaluwarsa (bekas TTL MongoDB) dibersihkan berkala.

```js
import * as db from "@/db";
import * as posts from "@/db/repos/posts";
await db.open();
const rows = await db.all("SELECT * FROM users WHERE role = ?", ["user"]);
```

## Menjalankan

```bash
npm install
npm run dev
npm run build && npm start
```
