/** Avatar tamu: DiceBear (API publik, SVG, deterministik dari seed). */
function guestAvatar(seed) {
  const s = encodeURIComponent(String(seed || "guest").slice(0, 60));
  return `https://api.dicebear.com/9.x/thumbs/svg?seed=${s}&radius=50&backgroundType=gradientLinear&backgroundColor=b6e3f4,c0aede,d1d4f9,ffd5dc,ffdfbf`;
}

export { guestAvatar };
