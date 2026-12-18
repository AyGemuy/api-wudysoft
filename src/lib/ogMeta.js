/** Metadata gambar preview per halaman: label pil, chip, dan perintah curl pada kartu terminal. */
const PAGES = [
  ["/docs", "API · DOCS · REFERENSI", ["OpenAPI", "Try it", "Playground", "cURL"], "/api/openapi"],
  ["/playground", "PLAYGROUND · REQUEST", ["REST API", "Headers", "Body", "Respons"], "/api/routes"],
  ["/community", "KOMUNITAS · POSTS", ["Posts", "Komentar", "Suka", "Balasan"], "/api/posts"],
  ["/rooms", "CHAT · REALTIME", ["Rooms", "Chat", "Realtime", "Tamu"], "/api/rooms"],
  ["/games", "GAME · ARENA", ["Ludo", "Skor", "Arena", "Online"], "/api/game"],
  ["/webhooks", "WEBHOOKS · EVENT", ["Hook", "Event", "Retry", "Log"], "/api/hooks"],
  ["/profile", "AKUN · PROFIL", ["Profil", "Token API", "Sesi", "Privasi"], "/api/profile"],
  ["/user/", "PROFIL · PUBLIK", ["Profil", "Tautan", "Bio", "Banner"], "/api/user"],
  ["/auth/guest", "AKUN · AKSES TAMU", ["Tamu", "Tanpa daftar", "Chat", "Cepat"], "/api/auth/guest"],
  ["/auth/oauth", "AKUN · OAUTH", ["Google", "GitHub", "Aman", "Cepat"], "/api/auth/providers"],
  ["/auth/signup", "AKUN · DAFTAR", ["Daftar", "Verifikasi", "Aman", "Gratis"], "/api/auth/signup"],
  ["/auth", "AKUN · MASUK", ["Masuk", "Daftar", "OAuth", "Tamu"], "/api/auth/captcha"],
  ["/tools/compiler", "TOOLS · COMPILER", ["Compiler", "Runtime", "Output", "Bahasa"], "/api/tools/run"],
  ["/tools/beautify", "TOOLS · BEAUTIFY", ["Format", "Minify", "JS", "CSS"], "/api/tools/beautify"],
  ["/tools/pastes", "PASTE · SHARE", ["Pastes", "Raw", "Kedaluwarsa", "Syntax"], "/api/pastes"],
  ["/tools/code-share", "CODE · SHARE", ["Kode", "Suka", "Fork", "Tag"], "/api/code-share"],
  ["/tools/upload", "TOOLS · UPLOAD", ["Upload", "Media", "Tautan", "CDN"], "/api/media"],
  ["/tools/hit", "TOOLS · HIT COUNTER", ["Counter", "Badge", "Statistik", "Hit"], "/api/hit"],
  ["/tools/db", "TOOLS · DATA STORE", ["Key-Value", "JSON", "CRUD", "Turso"], "/api/db"],
  ["/", "API · TOOLS · REALTIME", ["REST API", "Compiler", "Pastes", "Chat"], "/api/health"],
];

function ogExtra(path = "/") {
  const p = String(path).split("?")[0];
  const hit = PAGES.find(([k]) =>
    k === "/" ? p === "/" : p === k || p.startsWith(k.endsWith("/") ? k : `${k}/`) || p === k
  );
  const segs = p.split("/").filter(Boolean).slice(0, 3);
  const [, label, chips, cmd] = hit || [
    "",
    segs.length ? segs.join(" · ").toUpperCase() : "WUDYSOFT",
    ["REST API", "Tools", "Realtime", "Open source"],
    segs.length ? `/api/${segs.join("/")}` : "/api/health",
  ];
  return { label, chips: chips.join(","), cmd, seed: p, known: Boolean(hit) || segs.length > 0 };
}

export { ogExtra };
