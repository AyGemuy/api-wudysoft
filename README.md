# Wudysoft API (Next.js + Turso)

API platform berbasis Next.js (pages router) dengan database **Turso (libSQL)** dan cadangan **SQLite lokal** otomatis.

## Struktur

```
src/
  pages/        halaman + ~2.900 route API (src/pages/api)
  components/   komponen UI
  lib/          helper bersama (auth, users, encoder, rateLimit, ...)
  config/       api.js (rahasia, Turso), site.js, platform.js, proxy.js
  db/           client.js (Turso + fallback), schema/, repos/ (akses data per entitas)
  server/       index.js (server kustom), log.js (log API), term.js (log terminal)
  styles/ data/ middleware.js
scripts/        build, loader webpack
```

Alias `@` = `src/`. Proyek ESM penuh (`"type": "module"`).

## Database

- Konfigurasi di `src/config/api.js` → `turso: { url, token, fallback }`
  (hardcoded; tidak membaca env / .env).
- Tabel dibuat otomatis (idempoten) saat `db.open()` pertama kali — tanpa migrasi manual.
- **Aman untuk database bersama:** semua tabel & indeks berawalan `wd_` (`wd_users`, `wd_api_logs`, …) dan versi skema
  dicatat di `wd_meta`. API ini tidak pernah membaca/mengubah/menghapus tabel lain di database yang sama.
  Migrasi baru: tambahkan entri di `src/db/schema/index.js` (`migrations`).
- Punya data dari versi lama (tabel tanpa awalan)? `node scripts/db-import-legacy.mjs` (dry-run) lalu `--apply`.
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


## Format route API

Setiap file di `src/pages/api/**` cukup mengekspor satu objek (loader webpack menjalankannya lewat `src/server/serve.js`
dengan log, rate limit, dan header `X-Author`/`X-Msg` otomatis):

```js
export default {
  name: "iask-v1",
  aliases: [], // alamat tambahan → rewrite otomatis: "x" = /api/<kategori>/x, "/path" apa adanya
  description: "Tanya jawab iask.ai",
  // example tidak perlu ditulis: dibuat otomatis dari path + parameter `required`/`options` (opsional: example: "?query=halo" untuk menimpa)
  required: ["query"],
  optional: [], // opsional: options: { action: ["a", "b"] }, methods: ["GET"], limit: { limit: 10, windowMs: 60000 }
  async execute({ query, req, res }) {
    return { result: await tanya(query) }; // atau res.status(..).json(..)
  },
};
```

- `path` dan `category` **tidak ditulis**: diturunkan dari lokasi file (`ai/iask/v1.js` → `/api/ai/iask/v1`, kategori `ai`), jadi memindah/mengganti nama file otomatis memperbarui semuanya. `example` juga dibuat otomatis saat build (path + query dari `required`/`options`); tulis `example: "?..."` hanya bila ingin menimpa.
- Parameter: GET → query, selain itu → body, dikirim sebagai properti `execute({ ... })` bersama `req` dan `res`.
- OpenAPI otomatis dari metadata di atas, tanpa generate manual: `/api/openapi`, `?category=ai`, `?categories=1`.
  Detail tambahan (skema respons, contoh body) ada di `src/lib/openapi/registry.js`.
- Author/pesan header diatur di `src/config/api.js` (`AUTHOR`, `MSG`).
- Fungsi berulang ada di `src/utils/` (`time`, `hash`, `http`, `yt`, `form`, `mime`, `lazy`). Untuk `require` gunakan
  `lazy(() => require("paket"))`.

## Auth, profil, dan halaman terlindungi

- **Verifikasi matematika**: `GET /api/auth/captcha` → `{ q, token }`. Token HMAC (`JWT_SECRET`), kedaluwarsa 5 menit, sekali pakai. Wajib pada login, daftar, akses tamu (field `captchaToken`, `captchaAnswer`) dan lupa password. `POST /api/auth` (token API) tidak memakainya.
- **Profil**: username unik (ganti tiap 14 hari), headline, lokasi, website, kata ganti, tanggal lahir, tautan (maks 6), banner, warna aksen, dan privasi. Profil publik: `/user/<username>` dan `GET /api/user/<username>`. Kolom ditambah lewat migrasi DB v2 (`wd_users`).
- **Halaman wajib login**: daftar `PROTECTED` di `src/middleware.js` (+ guard `requireAuth` di `src/lib/guard.js`). Tulis ke posts/comments/code-share butuh sesi; nama penulis diambil dari sesi, bukan dari body.

## Wink HD & Zawa HD

Tiap API berdiri sendiri dalam satu file (`src/pages/api/tools/wink-hd.js` dan `zawa-hd.js`), diadaptasi dari proyek
`wink-hd` dan `zawa-hd` (lisensi MIT). Input `url` atau `image`
(base64 / data URI), GET atau POST. Gunakan POST untuk base64.

| Endpoint | Contoh |
| --- | --- |
| Foto/video HD | `/api/tools/wink-hd?url=...&level=2` |
| Fitur khusus | `/api/tools/wink-hd?url=...&feature=super-res&gear=4k` |
| Daftar fitur | `/api/tools/wink-hd?action=features` |
| HD foto | `/api/tools/zawa-hd?url=...&gear=uhd` |
| Perbesar ukuran | `/api/tools/zawa-hd?url=...&action=resize&scale=4` |
| Cek status | `/api/tools/{wink,zawa}-hd?action=status&task_id=...` |

Bila belum selesai, respons berisi `status: "processing"` dan `check`. `wait` (0–50 detik) mengatur lama menunggu;
video di Wink default-nya langsung mengembalikan `task_id`. Batas: foto 15 MB, video 60 MB.
