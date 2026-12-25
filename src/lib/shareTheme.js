/**
 * Tema pada tautan bagikan. Crawler preview (WhatsApp, Telegram, dll.) tidak bisa membaca localStorage,
 * jadi tema pembagi ikut di tautan: ?theme=<id>&c=<a1>-<a3>-<bg1> (c hanya bila warnanya dikustom).
 */
const HEX = /^[0-9a-f]{6}$/i;
const KEYS = ["a1", "a3", "bg1"];

/** Tambahkan tema aktif ke tautan. Tautan yang sudah membawa tema dibiarkan. */
function themedUrl(url, config) {
  const u = new URL(url);
  if (u.searchParams.has("theme") || !config?.theme) return u.href;
  u.searchParams.set("theme", config.theme);
  const c = KEYS.map((k) => String(config.custom?.[k] || "").replace("#", ""));
  if (c.some((v) => HEX.test(v))) u.searchParams.set("c", c.map((v) => (HEX.test(v) ? v : "")).join("-"));
  return u.href;
}

/** Baca parameter tema dari query halaman (hanya nilai yang bentuknya valid). */
function themeFromQuery(query) {
  const theme = /^[\w-]{1,40}$/.test(query?.theme || "") ? String(query.theme) : "";
  const c = /^[0-9a-f-]{8,20}$/i.test(query?.c || "") ? String(query.c) : "";
  const qs = new URLSearchParams({ ...(theme && { theme }), ...(c && { c }) }).toString();
  return { theme, c, qs: qs ? `?${qs}` : "" };
}

/** "#rrggbb" per kunci warna dari parameter `c`. */
function customColors(c) {
  const parts = String(c || "").split("-");
  return Object.fromEntries(KEYS.map((k, i) => [k, parts[i]]).filter(([, v]) => HEX.test(v || "")).map(([k, v]) => [k, `#${v}`]));
}

/** Ukuran isi untuk chip pada gambar preview. */
function sizeLabel(text) {
  const n = new TextEncoder().encode(text).length;
  return n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`;
}

export { themedUrl, themeFromQuery, customColors, sizeLabel };
