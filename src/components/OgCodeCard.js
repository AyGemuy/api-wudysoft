/** Kartu preview 1200×630 untuk paste & code share: judul di kiri, jendela kode di kanan, warna ikut tema. */
import { DEFAULT_CONFIG, PRESETS, THEME_ALIASES, resolveColors, mix, rgba, readableOn } from "@/lib/themes";
import { customColors } from "@/lib/shareTheme";

const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

const TOK =
  /((?<!:)\/\/.*|#.*|\/\*.*?\*\/|^\s*\*.*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`)|\b(const|let|var|function|return|if|else|elif|for|while|import|from|export|default|class|def|async|await|new|try|catch|true|false|null|None|self|this|print|echo|fn|pub|use|func|package|public|static|void|int)\b|(\b\d+(?:\.\d+)?\b)/g;

function tokens(line, C) {
  const out = [];
  let last = 0;
  line.replace(TOK, (m, com, str, kw, num, idx) => {
    if (idx > last) out.push({ t: line.slice(last, idx), c: C.code });
    out.push({ t: m, c: com ? C.com : str ? C.str : kw ? C.kw : C.num });
    last = idx + m.length;
    return m;
  });
  if (last < line.length) out.push({ t: line.slice(last), c: C.code });
  return out.length ? out : [{ t: " ", c: C.code }];
}

function colors(theme, custom) {
  const id = THEME_ALIASES[theme] || theme;
  const c = resolveColors({
    ...DEFAULT_CONFIG,
    theme: PRESETS.some((p) => p.id === id) ? id : DEFAULT_CONFIG.theme,
    custom: customColors(custom),
  });
  const win = c.light ? "#ffffff" : mix(c.bg1, "#000000", 0.25);
  const syn = (hex) => (c.light ? mix(hex, "#0f172a", 0.35) : mix(hex, "#ffffff", 0.35));
  return {
    ...c,
    win,
    head: mix(win, c.a1, 0.1),
    line: rgba(c.text, 0.14),
    code: mix(c.text, win, 0.1),
    com: mix(c.muted, win, 0.15),
    str: c.light ? "#15803d" : "#86efac",
    num: c.light ? "#c2410c" : "#fdba74",
    kw: syn(c.a3),
  };
}

function Dot({ c, s = 14 }) {
  return <div style={{ display: "flex", width: s, height: s, borderRadius: 999, background: c }} />;
}

function Pill({ text, color, C }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "9px 20px",
        borderRadius: 14,
        border: `2px solid ${rgba(color, 0.55)}`,
        background: rgba(color, 0.14),
        fontSize: 21,
        fontWeight: 800,
        letterSpacing: 1,
        color: C.text,
      }}
    >
      <Dot c={color} s={11} />
      {text}
    </div>
  );
}

function OgCodeCard({ q, brand, font, mono }) {
  const C = colors(q.get("theme"), q.get("c"));
  const title = clip((q.get("title") || "Snippet").replace(/\s+/g, " ").trim(), 46);
  const lang = clip(q.get("lang") || "text", 14).toUpperCase();
  const kind = q.get("kind") === "paste" ? "PASTE" : "CODE SHARE";
  const by = q.get("by");
  const sub = by ? `dibagikan oleh ${clip(by, 24)}` : "buka dan ambil isinya sekarang";
  const lines = parseInt(q.get("lines"), 10) || 0;
  const size = clip(q.get("size") || "", 12);
  const ref = clip(q.get("ref") || "", 28);
  const file = clip(q.get("file") || "snippet", 24);
  const code = String(q.get("code") || "")
    .replace(/\t/g, "  ")
    .split(/\r?\n/)
    .slice(0, 12)
    .map((l) => clip(l, 37));
  // Kecilkan judul bila panjang, atau bila satu kata tak muat selebar kolom kiri.
  const longest = Math.max(...title.split(" ").map((w) => w.length), 1);
  const bySize = title.length <= 10 ? 96 : title.length <= 16 ? 76 : title.length <= 28 ? 62 : 48;
  const big = Math.max(38, Math.min(bySize, Math.floor(510 / (longest * 0.62))));
  const win = { position: "absolute", display: "flex", left: 628, top: 62, width: 524, height: 510, borderRadius: 22 };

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
        backgroundImage: `linear-gradient(135deg, ${C.bg1} 20%, ${mix(C.bg1, C.a3, C.light ? 0.22 : 0.34)} 100%)`,
      }}
    >
      <div
        style={{
          position: "absolute",
          display: "flex",
          left: -300,
          top: 300,
          width: 800,
          height: 600,
          backgroundImage: `radial-gradient(circle, ${rgba(C.a1, 0.3)} 0%, ${rgba(C.a1, 0)} 48%)`,
        }}
      />

      <div style={{ position: "absolute", left: 64, top: 52, display: "flex", alignItems: "center", gap: 18 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 66,
            height: 66,
            borderRadius: 20,
            backgroundImage: `linear-gradient(135deg, ${C.a1}, ${C.a3})`,
            color: readableOn(mix(C.a1, C.a3, 0.5)),
            fontSize: 27,
            fontWeight: 800,
          }}
        >
          {"</>"}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 30, fontWeight: 800 }}>{brand}</div>
          <div style={{ display: "flex", fontSize: 20, color: C.muted }}>paste & code share</div>
        </div>
      </div>

      <div
        style={{ position: "absolute", left: 64, top: 168, width: 524, height: 326, display: "flex", flexDirection: "column", justifyContent: "center" }}
      >
        <div style={{ display: "flex", gap: 14 }}>
          <Pill text={lang} color={C.a1} C={C} />
          <Pill text={kind} color={C.a3} C={C} />
        </div>
        <div
          style={{ display: "flex", marginTop: 30, fontSize: big, fontWeight: 800, letterSpacing: -2, lineHeight: 1.08, wordBreak: "break-word" }}
        >
          {title}
        </div>
        <div style={{ display: "flex", marginTop: 20, fontSize: 27, color: C.light ? mix(C.a1, "#0f172a", 0.35) : mix(C.a2, "#ffffff", 0.3) }}>
          {sub}
        </div>
      </div>

      <div style={{ position: "absolute", left: 64, bottom: 54, display: "flex", gap: 14 }}>
        {[lines ? `${lines} baris` : "", size].filter(Boolean).map((t) => (
          <div
            key={t}
            style={{ display: "flex", padding: "10px 22px", borderRadius: 999, border: `2px solid ${C.line}`, background: rgba(C.text, 0.07), fontSize: 22, color: C.muted }}
          >
            {t}
          </div>
        ))}
      </div>

      {/* lembar bayangan di belakang jendela kode */}
      <div style={{ ...win, transform: "rotate(-4deg)", background: rgba(C.a3, 0.45) }} />
      <div
        style={{
          ...win,
          transform: "rotate(3deg)",
          flexDirection: "column",
          overflow: "hidden",
          background: C.win,
          border: `2px solid ${C.line}`,
          boxShadow: "0 30px 60px rgba(0,0,0,0.35)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "16px 22px", background: C.head }}>
          <Dot c="#ff5f57" />
          <Dot c="#febc2e" />
          <Dot c="#28c840" />
          <div style={{ display: "flex", marginLeft: 12, fontSize: 19, color: C.muted }}>{file}</div>
          <div
            style={{ display: "flex", marginLeft: "auto", padding: "4px 12px", borderRadius: 8, background: rgba(C.a1, 0.2), fontSize: 16, fontWeight: 800 }}
          >
            {lang}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "14px 22px", overflow: "hidden" }}>
          {code.map((l, i) => (
            <div key={i} style={{ display: "flex", fontFamily: mono, fontSize: 19, height: 31, whiteSpace: "pre" }}>
              <div style={{ display: "flex", flexShrink: 0, width: 42, color: C.com, opacity: 0.7 }}>{i + 1}</div>
              {tokens(l, C).map((k, j) => (
                <span key={j} style={{ color: k.c, whiteSpace: "pre" }}>
                  {k.t}
                </span>
              ))}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 22px", borderTop: `2px solid ${C.line}`, fontSize: 18, color: C.muted }}>
          <Dot c="#22c55e" s={11} />
          siap salin
          <div style={{ display: "flex", marginLeft: "auto", fontFamily: mono, color: C.kw }}>{ref}</div>
        </div>
      </div>
    </div>
  );
}

export default OgCodeCard;
