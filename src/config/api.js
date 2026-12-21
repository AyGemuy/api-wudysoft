/**
 * Wudysoft // Central API Configuration (SERVER ONLY)
 * 100% HARDCODED — tidak ada process.env / .env / dotenv yang dibaca.
 * Ubah nilai langsung di file ini. JANGAN impor file ini dari kode klien (berisi rahasia).
 * ESM murni, dipakai bersama oleh server custom (src/server), logger, dan route Next.js.
 */
import * as site from "./site.js";

const api = {
  // Credential Admin
  PASSWORD: "wudysoft",

  // Database Turso (libSQL): semua data akun, profil, chat, game, dan log live-stats disimpan di sini.
  turso: {
    // Cadangan lokal (SQLite) bila Turso tak terjangkau; folder .data/ diabaikan git.
    fallback: "./.data/wudysoft.db",
    url: "libsql://api-aygemuy.aws-us-west-2.turso.io",
    token:
      "eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9.eyJhIjoicnciLCJpYXQiOjE3OTczOTk1NzgsImlkIjoiMDFhMjc4ZGUtN2QwMS03OWQ4LWIzZGQtZDhhNGRmOTIyYzRmIiwia2lkIjoielozRDc2NjBJb2dEMnFockswbWRIZ1ctdjBodVdwOUp5V0pJWEYxVkxyRSIsInJpZCI6IjY0N2NkZjg4LWMwNDMtNDMwYy05OGMyLWRjODcyMWNlM2JiNCJ9.t8rtr4pG9deRakKvGaRiYG71NwzNVRYxI7GccmkQSX1cFGNZfh2ZBTCHYmWkAKafyQW-ornZucDhystrh9oiBg",
  },

  // Domain & URL publik
  // Identitas yang dikirim di header SEMUA respons API (X-Author, X-Msg). Ubah di sini.
  AUTHOR: "Wudysoft",
  MSG: "Gunakan dengan bijak. Dokumentasi: https://wudysoft.my.id/docs",
  // Level log proses API: debug | info | warn | error | silent
  LOG_LEVEL: "info",

  DOMAIN_URL: site.DOMAIN_URL,
  DOMAIN_KOYEB: "wudysoft.koyeb.app",
  DOMAIN_VERCEL: "koyeb-api-ebon.vercel.app",
  EMAIL: "wudysoft@mail.com",
  PORT: site.PORT,

  // Rate Limiter
  LIMIT_POINTS: 30,
  LIMIT_DURATION: 60,

  // Rahasia JWT / NextAuth
  JWT_SECRET:
    "eyJhbGciOiJIUzI1NiJ9.eyJwYXNzd29yZCI6Ind1ZHlzb2Z0Iiwid2ViIjoid3VkeXNvZnQueHl6IiwiZW1haWwiOiJ3dWR5c29mdEBtYWlsLmNvbSJ9.D-KTApxg5_Ta36D7Mxv6sir4Zk6EHPMpFC4rMhIm82Y",

  // Origin kanonik yang terdaftar di Google Cloud Console & GitHub OAuth App.
  // Menghindari redirect_uri_mismatch saat diakses lewat www., Netlify, Koyeb, Vercel, atau localhost.
  // Kosongkan "" jika ingin selalu memakai host request saat ini langsung tanpa bridge.
  OAUTH_CALLBACK_ORIGIN: "https://wudysoft.my.id",

  // OAuth Google
  GOOGLE_CLIENT_ID: "944945631984-bo92nme2or2biuns93i8ai9j4g2gj34c.apps.googleusercontent.com",
  GOOGLE_CLIENT_SECRET: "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",

  // OAuth GitHub (jika GITHUB_SECRET kosong, tombol GitHub otomatis disembunyikan)
  GITHUB_ID: "Ov23litwcoA0MkgF5vLW",
  GITHUB_SECRET: "8a82a0c5cd7dfc35a2c43a65ec6adcc25eec940d",

  // Notifikasi admin saat ada user baru bergabung (opsional, kosongkan "" untuk mematikan).
  // Isi dengan URL webhook Discord (https://discord.com/api/webhooks/...) atau URL lain yang
  // menerima POST JSON {content, text}. Nomor WA tidak bisa dikirimi pesan tanpa gateway pihak ketiga.
  JOIN_WEBHOOK_URL: "",

  // External Keys
  SONIVA_KEY: "tn15hejzwk27li3xmk7zslbypzc6a2zx8ihvalpc2js700938k7a4g9b9i0dgc9f",
  SUNOAPI_KEY: "977ca7b8be925e1bf426e5290c3c7fbc",
  // Kunci RapidAPI bersama (gptbest, geoip, youtube, instagram, download all)
  // Kunci & pengaturan provider pihak ketiga (dulu dibaca dari env, kini hardcoded di sini).
  DASHSCOPE_KEY: "sk-96c1f551a94245ccaa0a7ada790e851a",
  FGSI_KEY: "",
  TERABOX_COOKIE: "",
  YOTOMP3_BASE_URL: "https://yotomp3.com",
  YOTOMP3_DELAY_MS: 3000,
  MAGICAIO_DEVICE_ID: "",
  MWT_CUSTOM_ID: "mwt-stalker-guest-default-01",
  CRASHOFCARS_CUSTOM_ID: "",
  APP_VERSION: "2.0.0",
  RAPIDAPI_KEY: "0647bc5201msh84a9358b48d00eep163485jsne7ecf062e49f",
};

const {
  PASSWORD,
  turso,
  DOMAIN_URL,
  DOMAIN_KOYEB,
  DOMAIN_VERCEL,
  EMAIL,
  PORT,
  LIMIT_POINTS,
  LIMIT_DURATION,
  JWT_SECRET,
  OAUTH_CALLBACK_ORIGIN,
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  GITHUB_ID,
  GITHUB_SECRET,
  JOIN_WEBHOOK_URL,
  SONIVA_KEY,
  SUNOAPI_KEY,
  RAPIDAPI_KEY,
  DASHSCOPE_KEY,
  FGSI_KEY,
  TERABOX_COOKIE,
  YOTOMP3_BASE_URL,
  YOTOMP3_DELAY_MS,
  MAGICAIO_DEVICE_ID,
  MWT_CUSTOM_ID,
  CRASHOFCARS_CUSTOM_ID,
  APP_VERSION,
  AUTHOR,
  MSG,
  LOG_LEVEL,
} = api;

export {
  PASSWORD,
  turso,
  DOMAIN_URL,
  DOMAIN_KOYEB,
  DOMAIN_VERCEL,
  EMAIL,
  PORT,
  LIMIT_POINTS,
  LIMIT_DURATION,
  JWT_SECRET,
  OAUTH_CALLBACK_ORIGIN,
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  GITHUB_ID,
  GITHUB_SECRET,
  JOIN_WEBHOOK_URL,
  SONIVA_KEY,
  SUNOAPI_KEY,
  RAPIDAPI_KEY,
  DASHSCOPE_KEY,
  FGSI_KEY,
  TERABOX_COOKIE,
  YOTOMP3_BASE_URL,
  YOTOMP3_DELAY_MS,
  MAGICAIO_DEVICE_ID,
  MWT_CUSTOM_ID,
  CRASHOFCARS_CUSTOM_ID,
  APP_VERSION,
  AUTHOR,
  MSG,
  LOG_LEVEL,
};
