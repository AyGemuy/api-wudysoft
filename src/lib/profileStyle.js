/** Gaya banner/aksen profil → CSS. */
const BANNERS = [
  { label: "Aurora", c1: "#7c5cff", c2: "#22d3ee" },
  { label: "Senja", c1: "#f97316", c2: "#ec4899" },
  { label: "Hutan", c1: "#10b981", c2: "#065f46" },
  { label: "Samudra", c1: "#0ea5e9", c2: "#1e3a8a" },
  { label: "Sakura", c1: "#f472b6", c2: "#fda4af" },
  { label: "Malam", c1: "#1e293b", c2: "#6366f1" },
];

function bannerCss(b) {
  if (!b) return "linear-gradient(135deg, var(--a1), var(--a3))";
  if (b.kind === "solid") return b.c1;
  if (b.kind === "image" && b.url) return `center / cover url("${String(b.url).replace(/["()\\]/g, "")}"), ${b.c1}`;
  return `linear-gradient(${b.angle ?? 135}deg, ${b.c1}, ${b.c2})`;
}

/** Variabel CSS aksen pribadi (menimpa --a1 di cakupan profil). */
function accentVars(accent) {
  return /^#[0-9a-f]{6}$/i.test(accent || "")
    ? { "--a1": accent, "--a2": `color-mix(in srgb, ${accent} 70%, var(--a2))` }
    : {};
}

export { BANNERS, bannerCss, accentVars };
