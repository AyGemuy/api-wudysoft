/**
 * Wudysoft // Konfigurasi PUBLIK (aman diimpor dari kode klien).
 * Tidak ada rahasia di sini — rahasia ada di src/config/api.js (khusus server).
 * Semua nilai ditulis langsung; proyek ini TIDAK membaca .env sama sekali.
 */
const DOMAIN_URL = "wudysoft.my.id";
const GITHUB_USER = "AyGemuy";
const REPO = `${GITHUB_USER}/api-wudysoft`;
const WA_NUMBER = "6282195322106";

const site = {
  APP_NAME: "Wudysoft",
  APP_TAGLINE: "API, Tools & Developer Platform",
  DOMAIN_URL,
  SITE_URL: `https://${DOMAIN_URL}`,
  // Tidak ada pengaturan target deploy: platform terdeteksi otomatis (lihat src/config/platform.js)
  // sehingga proyek yang sama berjalan di Netlify, Vercel, Cloudflare, VPS, Docker, Render, Railway, Fly.io, dll.
  // Obfuscate JS klien saat build production
  OBFUSCATE_CLIENT: true,
  PORT: 3000,
  // Pengembang / pemilik repo yang ditampilkan di halaman profil
  GITHUB_USER,
  // Kontak admin/author & komunitas (publik, tampil di footer, /contact, dan popup sambutan)
  CONTACT: {
    NAME: GITHUB_USER,
    WHATSAPP: `+${WA_NUMBER}`,
    WHATSAPP_URL: `https://wa.me/${WA_NUMBER}`,
    EMAIL: "abdmalikalqadri2001@gmail.com",
    WA_GROUP_URL: "https://chat.whatsapp.com/G8WsbzAmIIx6HEWlAFod9x?s=cl&p=a&iam=2",
    WA_COMMUNITY_URL: "https://chat.whatsapp.com/KENDS5ewj35BA6yDQPvU2e",
    GITHUB_URL: `https://github.com/${GITHUB_USER}`,
    REPO,
    REPO_URL: `https://github.com/${REPO}`,
  },
  // BGM bawaan (link YouTube video/playlist), otomatis menyala setelah interaksi pertama.
  // Kosongkan "" bila tidak ingin ada musik bawaan.
  // Pengunjung bisa menggantinya lewat tombol Audio; pilihannya tersimpan di browser.
  DEFAULT_BGM_URL: "https://music.youtube.com/playlist?list=PL9Ck6jKzRuTyqAT-NO6UVfjCoShbewT6Q&drli=1",
};

const { APP_NAME, APP_TAGLINE, SITE_URL, OBFUSCATE_CLIENT, PORT, CONTACT, DEFAULT_BGM_URL } = site;

export { APP_NAME, APP_TAGLINE, SITE_URL, OBFUSCATE_CLIENT, PORT, GITHUB_USER, CONTACT, DEFAULT_BGM_URL, DOMAIN_URL };
