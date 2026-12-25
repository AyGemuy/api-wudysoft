/**
 * Satu template gambar Open Graph 1200×630, tata letaknya sama dengan public/og.jpg:
 * latar (cahaya + kisi), label bertitik, ikon + judul gradien, deskripsi, chip, dan kartu preview di kanan.
 * Semua warna diturunkan dari preset tema (src/lib/themes.js).
 */
import * as themes from "@/lib/themes";
import * as share from "@/lib/shareTheme";

const HEX = /^#?[0-9a-f]{6}$/i;
const hex = (v) => (HEX.test(v || "") ? `#${String(v).replace("#", "")}` : null);

/** Warna gambar: `theme` (bawaan = tema situs), `c` = warna kustom pembagi, `c1`/`c2` = aksen profil. */
function ogColors({ theme, c, c1, c2 }) {
  const id = themes.THEME_ALIASES[theme] || theme;
  const base = themes.resolveColors({
    ...themes.DEFAULT_CONFIG,
    theme: themes.PRESETS.some((p) => p.id === id) ? id : themes.DEFAULT_CONFIG.theme,
    custom: share.customColors(c),
  });
  const a1 = hex(c1) || base.a1;
  const a3 = hex(c2) || hex(c1) || base.a3;
  const a2 = hex(c1) || base.a2;
  const { light, text, bg1, bg2 } = base;
  const ink = (v) => (light ? themes.mix(v, "#0f172a", 0.2) : themes.mix(v, "#ffffff", 0.28));
  const win = light ? themes.mix(bg2, a1, 0.04) : themes.mix(bg2, "#ffffff", 0.05);
  return {
    light,
    text,
    bg1,
    bg2,
    a1,
    a2,
    a3,
    k1: ink(a1),
    k3: ink(a3),
    sub: themes.mix(text, bg1, 0.24),
    muted: base.muted,
    win,
    line: light ? "rgba(15,23,42,0.10)" : "rgba(255,255,255,0.18)",
    soft: light ? "rgba(255,255,255,0.72)" : "rgba(255,255,255,0.08)",
    bubble: light ? "rgba(15,23,42,0.07)" : "rgba(255,255,255,0.12)",
    glass: light
      ? "linear-gradient(145deg, rgba(255,255,255,0.86), rgba(255,255,255,0.56))"
      : "linear-gradient(145deg, rgba(255,255,255,0.15), rgba(255,255,255,0.05))",
    shadow: `0 26px 52px rgba(0,0,0,${light ? 0.16 : 0.45})`,
  };
}

function Dot({ c, s = 14 }) {
  return <div style={{ display: "flex", flexShrink: 0, width: s, height: s, borderRadius: 999, background: c }} />;
}

function Dots({ s = 13 }) {
  return (
    <div style={{ display: "flex", gap: 10 }}>
      <Dot c="#ff5f57" s={s} />
      <Dot c="#febc2e" s={s} />
      <Dot c="#28c840" s={s} />
    </div>
  );
}

/** Kartu kaca miring. */
function Glass({ C, x, y, w, h, tilt = 0, style, children }) {
  return (
    <div
      style={{
        position: "absolute",
        display: "flex",
        flexDirection: "column",
        left: x,
        top: y,
        width: w,
        height: h,
        borderRadius: 24,
        background: C.glass,
        border: `1.5px solid ${C.line}`,
        boxShadow: C.shadow,
        transform: `rotate(${tilt}deg)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/** Ikon aplikasi (sama bentuknya dengan favicon), diwarnai sesuai tema. */
function markUri({ a1, a2, a3 }) {
  const w = "M13 17 L18.5 32 L24 21 L29.5 32 L35 17";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 4 40 40" width="200" height="200"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a2}"/><stop offset=".55" stop-color="${a1}"/><stop offset="1" stop-color="${a3}"/></linearGradient><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><rect x="5" y="5" width="38" height="38" rx="11" fill="url(#g)"/><rect x="5.6" y="5.6" width="36.8" height="18" rx="10" fill="url(#s)"/><rect x="5.6" y="5.6" width="36.8" height="36.8" rx="10.4" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width=".9"/><path d="${w}" transform="translate(0 1.4)" fill="none" stroke="#0b1b4d" stroke-opacity=".28" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="${w}" fill="none" stroke="#fff" stroke-width="3.7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="38" cy="10.5" r="2.3" fill="#fff"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function Backdrop({ C }) {
  const glow = (x, y, w, h, color, a) => (
    <div
      style={{
        position: "absolute",
        display: "flex",
        left: x,
        top: y,
        width: w,
        height: h,
        backgroundImage: `radial-gradient(circle, ${themes.rgba(color, a)} 0%, ${themes.rgba(color, a * 0.55)} 30%, ${themes.rgba(color, 0)} 70%)`,
      }}
    />
  );
  const k = C.light ? 1 : 0.7;
  const grid = C.light ? "rgba(15,23,42,0.06)" : "rgba(255,255,255,0.06)";
  return (
    <div style={{ position: "absolute", display: "flex", left: 0, top: 0, width: 1200, height: 630 }}>
      {glow(-420, -520, 1200, 1100, C.a1, 0.75 * k)}
      {glow(520, -60, 1100, 1100, C.a3, 0.7 * k)}
      {glow(430, -460, 900, 800, C.a2, 0.45 * k)}
      <svg width="1200" height="630" viewBox="0 0 1200 630" style={{ position: "absolute", left: 0, top: 0 }}>
        {Array.from({ length: 22 }, (_, i) => (
          <rect key={`v${i}`} x={(i + 1) * 52.5} y="0" width="1" height="630" fill={grid} />
        ))}
        {Array.from({ length: 11 }, (_, i) => (
          <rect key={`h${i}`} x="0" y={(i + 1) * 52.5} width="1200" height="1" fill={grid} />
        ))}
      </svg>
    </div>
  );
}

function OgTemplate({ C, font, label, bad, ini, title, desc, chips, children }) {
  const longest = Math.max(...title.split(" ").map((w) => w.length), 1);
  const bySize = title.length <= 10 ? 90 : title.length <= 16 ? 66 : title.length <= 30 ? 54 : 42;
  const size = Math.max(30, Math.min(bySize, Math.floor(430 / (longest * 0.6))));
  const grad = `linear-gradient(90deg, ${C.k1}, ${C.k3})`;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        overflow: "hidden",
        color: C.text,
        fontFamily: font,
        backgroundColor: C.bg1,
        backgroundImage: `linear-gradient(160deg, ${C.bg2}, ${C.bg1})`,
      }}
    >
      <Backdrop C={C} />
      <div
        style={{
          position: "absolute",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          left: 70,
          top: 0,
          width: 544,
          height: 630,
        }}
      >
        <div
          style={{
            display: "flex",
            alignSelf: "flex-start",
            alignItems: "center",
            gap: 12,
            padding: "8px 18px",
            borderRadius: 999,
            border: `1.5px solid ${C.line}`,
            background: C.soft,
            fontFamily: "Mono, monospace",
            fontSize: 18,
            letterSpacing: 2.5,
            color: C.sub,
          }}
        >
          <Dot c={bad ? "#ef4444" : "#10b981"} s={11} />
          {label}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 20, marginTop: 30 }}>
          {ini ? (
            <div
              style={{
                display: "flex",
                flexShrink: 0,
                alignItems: "center",
                justifyContent: "center",
                width: 88,
                height: 88,
                borderRadius: 24,
                backgroundImage: `linear-gradient(135deg, ${C.a2}, ${C.a3})`,
                color: "#fff",
                fontSize: 48,
                fontWeight: 800,
              }}
            >
              {ini}
            </div>
          ) : (
            <img src={markUri(C)} width={88} height={88} alt="" style={{ flexShrink: 0 }} />
          )}
          <div
            style={{
              display: "flex",
              flex: 1,
              minWidth: 0,
              fontSize: size,
              fontWeight: 800,
              letterSpacing: -2,
              lineHeight: 1.08,
              wordBreak: "break-word",
              color: "transparent",
              backgroundImage: grad,
              backgroundClip: "text",
              WebkitBackgroundClip: "text",
            }}
          >
            {title}
          </div>
        </div>
        <div style={{ display: "flex", marginTop: 26, fontSize: 29, lineHeight: 1.38, color: C.sub }}>{desc}</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 30 }}>
          {chips.map((t, i) => (
            <div
              key={`${t}${i}`}
              style={{
                display: "flex",
                padding: "10px 20px",
                borderRadius: 999,
                border: `1.5px solid ${C.line}`,
                background: C.soft,
                fontSize: 20,
                fontWeight: 800,
              }}
            >
              {t}
            </div>
          ))}
        </div>
      </div>
      {children}
    </div>
  );
}

export { OgTemplate, ogColors, Dot, Dots, Glass };
