import { ImageResponse } from "next/og";
import { DEFAULT_CONFIG, PRESETS, THEME_ALIASES, resolveColors, mix } from "@/lib/themes";

/**
 * Gambar preview (Open Graph 1200×630) otomatis per halaman, satu template:
 * pil label, logo + judul gradien, deskripsi, chip fitur, dan tiga kartu kaca (terminal, statistik, chat).
 *   /api/og?title=…&desc=…&label=API · TOOLS&chips=REST API,Compiler&cmd=/api/health&seed=/docs&theme=coral
 * `seed` membuat angka/batang/chat berbeda tiap halaman; `theme` (opsional) mengganti palet biru-ungu bawaan.
 * Edge runtime → cepat & tanpa file statis.
 */
export const config = { runtime: "edge" };

const clip = (s, n) => {
  const t = String(s || "")
    .replace(/\s+/g, " ")
    .trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

function rng(seed) {
  let a = hash(seed) || 1;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Palet bawaan (biru → ungu, terang) atau dari preset tema. */
function palette(id) {
  const base = {
    a: "#0a84d6",
    b: "#5b6cf0",
    blue: "#5fb4e6",
    violet: "#8c8cf0",
    bg: "#eef6fd",
    text: "#1e293b",
    sub: "#475569",
    muted: "#64748b",
    card: "rgba(255,255,255,0.78)",
    line: "rgba(15,23,42,0.08)",
    dark: false,
  };
  const rid = THEME_ALIASES[id] || id;
  if (!id || !PRESETS.some((p) => p.id === rid)) return base;
  const c = resolveColors({ ...DEFAULT_CONFIG, theme: rid, custom: {} });
  const bg = mix(c.bg1, c.a1, c.light ? 0.08 : 0.2);
  return {
    a: c.a1,
    b: c.a3,
    blue: c.a2,
    violet: c.a3,
    bg,
    text: c.text,
    sub: mix(c.text, bg, 0.25),
    muted: c.muted,
    card: c.light ? "rgba(255,255,255,0.78)" : "rgba(255,255,255,0.1)",
    line: c.light ? "rgba(15,23,42,0.08)" : "rgba(255,255,255,0.2)",
    dark: !c.light,
  };
}

const rgba = (hex, a) => {
  const n = parseInt(String(hex).slice(1, 7), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};

const JSONS = [
  '{ "ok": true, "db": "up" }',
  '{ "ok": true, "count": 2950 }',
  '{ "ok": true, "uptime": 99.9 }',
  '{ "ok": true, "cache": "hit" }',
  '{ "ok": true, "region": "sin" }',
];
const ASK = [
  "Halo, API sudah online?",
  "Endpoint ini aman dicoba?",
  "Responsnya cepat nggak?",
  "Siap dipakai di produksi?",
];
const REPLY = ["Mantap!", "Siap, lanjut!", "Oke, jalan.", "Keren banget."];

let fontP;
async function grab(w, fam = "inter") {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 2500);
  try {
    const r = await fetch(`https://cdn.jsdelivr.net/fontsource/fonts/${fam}@5.0.8/latin-${w}-normal.woff`, {
      signal: c.signal,
    });
    return r.ok ? await r.arrayBuffer() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}
/** Inter 400 + 800 (cache per instance); gagal → font bawaan. */
function loadFonts() {
  fontP ||= Promise.all([grab(400), grab(800), grab(400, "jetbrains-mono")]).then(function ([r, b, m]) {
    return r && b
      ? [
          { name: "Inter", data: r, weight: 400, style: "normal" },
          { name: "Inter", data: b, weight: 800, style: "normal" },
          ...(m ? [{ name: "Mono", data: m, weight: 400, style: "normal" }] : []),
        ]
      : null;
  });
  return fontP;
}

const TOK =
  /(\/\/.*|#.*|\/\*.*?\*\/)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`)|\b(const|let|var|function|return|if|else|elif|for|while|import|from|export|default|class|def|async|await|new|try|catch|true|false|null|None|self|this|print|echo|fn|pub|use|func|package|public|static|void|int)\b|(\b\d+(?:\.\d+)?\b)/g;

/** Satu baris kode → potongan berwarna [{ t, c }]. */
function tokens(line, P) {
  const out = [];
  let last = 0;
  line.replace(TOK, function (m, com, str, kw, num, idx) {
    if (idx > last) out.push({ t: line.slice(last, idx), c: "#cbd5e1" });
    out.push({ t: m, c: com ? "#64748b" : str ? "#86efac" : kw ? "#c4b5fd" : "#fdba74" });
    last = idx + m.length;
    return m;
  });
  if (last < line.length) out.push({ t: line.slice(last), c: "#cbd5e1" });
  return out.length ? out : [{ t: " ", c: "#cbd5e1" }];
}

export default async function handler(req) {
  const bold = await loadFonts();
  const q = new URL(req.url).searchParams;
  const P = palette(q.get("theme"));
  const hx = (v) => (/^#?[0-9a-f]{6}$/i.test(v || "") ? `#${String(v).replace("#", "")}` : null);
  const c1 = hx(q.get("c1")),
    c2 = hx(q.get("c2")) || c1;
  if (c1) Object.assign(P, { a: c1, b: c2, blue: c1, violet: c2 });
  const r = rng(`${q.get("seed") || ""}|${q.get("title") || ""}`);
  const title = clip(q.get("title") || "Wudysoft", 80);
  const desc = clip(q.get("desc") || "API, Tools & Developer Platform", 110);
  const label = clip((q.get("label") || "API · TOOLS · REALTIME").replace(/\s+/g, " "), 34).toUpperCase();
  const chips = (q.get("chips") || "REST API,Compiler,Pastes,Chat")
    .split(",")
    .map((x) => clip(x, 16))
    .filter(Boolean)
    .slice(0, 4);
  const cmd = clip(q.get("cmd") || "/api/health", 30);
  const codeRaw = q.get("code");
  const codeLines = codeRaw
    ? codeRaw
        .replace(/\t/g, "  ")
        .split(/\r?\n/)
        .slice(0, 12)
        .map((l) => (l.length > 38 ? `${l.slice(0, 37)}…` : l))
    : null;
  const file = clip(q.get("file") || q.get("meta") || "snippet", 28);
  const mono = bold && bold.length > 2 ? "Mono, monospace" : "monospace";
  const ms = 18 + Math.floor(r() * 60);
  const reqs = r() < 0.5 ? `${(0.4 + r() * 2.2).toFixed(1)}k` : `${Math.floor(80 + r() * 880)}`;
  const bars = Array.from({ length: 7 }, () => 28 + Math.floor(r() * 72));
  const status = Math.max(200, Math.min(599, parseInt(q.get("status"), 10) || 200));
  const bad = status >= 400;
  const STATUS_TXT = {
    401: "Unauthorized",
    403: "Forbidden",
    404: "Not Found",
    429: "Too Many Requests",
    500: "Server Error",
  };
  const jsonOver = q.get("json") ? clip(q.get("json"), 44) : "";
  const ini = clip(q.get("ini") || "W", 1).toUpperCase() || "W";
  const json = jsonOver
    ? jsonOver
    : bad
      ? `{ "ok": false, "error": "${status === 404 ? "not_found" : "error"}" }`
      : JSONS[Math.floor(r() * JSONS.length)];
  const ask = bad ? "Endpoint-nya mana ya?" : ASK[Math.floor(r() * ASK.length)];
  const reply = bad ? "Coba cek /docs." : REPLY[Math.floor(r() * REPLY.length)];
  const big =
    title.length <= 8 ? 100 : title.length <= 14 ? 72 : title.length <= 26 ? 58 : title.length <= 44 ? 48 : 40;
  const grad = `linear-gradient(90deg, ${P.a}, ${P.b})`;
  const card = {
    position: "absolute",
    display: "flex",
    flexDirection: "column",
    background: P.card,
    border: `2px solid ${P.line}`,
    borderRadius: 30,
    boxShadow: "0 24px 50px rgba(30,41,90,0.16)",
  };
  const blob = (x, y, s, c, a) => ({
    position: "absolute",
    left: x,
    top: y,
    width: s,
    height: s,
    borderRadius: 9999,
    background: rgba(c, a),
    display: "flex",
  });
  const bubble = (bg, color, extra) => ({
    display: "flex",
    padding: "12px 18px",
    borderRadius: 20,
    fontSize: 21,
    lineHeight: 1.25,
    background: bg,
    color,
    ...extra,
  });

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        background: P.bg,
        color: P.text,
        fontFamily: bold ? "Inter, sans-serif" : "sans-serif",
        overflow: "hidden",
      }}
    >
      <div style={blob(-260, -360, 900, P.blue, P.dark ? 0.42 : 0.55)} />
      <div style={blob(-120, -260, 600, P.blue, P.dark ? 0.3 : 0.4)} />
      <div style={blob(620, 120, 900, P.violet, P.dark ? 0.35 : 0.45)} />
      <div style={blob(860, 300, 560, P.violet, P.dark ? 0.3 : 0.45)} />
      <div style={blob(-100, 380, 520, "#ffffff", P.dark ? 0.04 : 0.7)} />

      {/* kiri */}
      <div style={{ position: "absolute", left: 70, top: 84, width: 560, display: "flex", flexDirection: "column" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            alignSelf: "flex-start",
            padding: "8px 22px",
            borderRadius: 999,
            background: P.dark ? "rgba(255,255,255,0.1)" : "rgba(255,255,255,0.6)",
            border: `2px solid ${P.line}`,
            fontSize: 21,
            letterSpacing: 4,
            color: P.sub,
          }}
        >
          <div
            style={{
              display: "flex",
              width: 12,
              height: 12,
              borderRadius: 9999,
              background: bad ? "#ef4444" : "#10b981",
            }}
          />
          {label}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 22, marginTop: 36, width: 560 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flex: "0 0 auto",
              width: 72,
              height: 72,
              borderRadius: 20,
              background: `linear-gradient(135deg, ${P.blue}, ${P.b})`,
              color: "#fff",
              fontSize: 44,
              fontWeight: 800,
            }}
          >
            {ini}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: big,
              fontWeight: 800,
              letterSpacing: -3,
              lineHeight: 1.05,
              color: "transparent",
              backgroundImage: grad,
              backgroundClip: "text",
              WebkitBackgroundClip: "text",
              flex: 1,
              minWidth: 0,
            }}
          >
            {title}
          </div>
        </div>

        <div style={{ display: "flex", marginTop: 28, fontSize: 30, lineHeight: 1.35, color: P.sub, maxWidth: 540 }}>
          {desc}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 30 }}>
          {chips.map((c) => (
            <div
              key={c}
              style={{
                display: "flex",
                padding: "10px 19px",
                borderRadius: 999,
                background: P.dark ? "rgba(255,255,255,0.1)" : "#fff",
                border: `2px solid ${P.line}`,
                fontSize: 23,
                fontWeight: 700,
              }}
            >
              {c}
            </div>
          ))}
        </div>
      </div>

      {/* kanan: kartu kode (halaman paste / code share) */}
      {codeLines ? (
        <div
          style={{
            ...card,
            left: 640,
            top: 52,
            width: 520,
            height: 526,
            padding: "22px 26px",
            transform: "rotate(2deg)",
            background: "#0f172a",
            border: "2px solid rgba(148,163,184,0.25)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
              <div key={c} style={{ display: "flex", width: 15, height: 15, borderRadius: 9999, background: c }} />
            ))}
            <div style={{ display: "flex", marginLeft: 14, fontSize: 20, color: "#94a3b8" }}>{file}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", marginTop: 20 }}>
            {codeLines.map((l, i) => (
              <div
                key={i}
                style={{ display: "flex", fontFamily: mono, fontSize: 21, lineHeight: 1.55, whiteSpace: "pre" }}
              >
                <div style={{ display: "flex", flexShrink: 0, width: 44, color: "#475569" }}>{i + 1}</div>
                <div style={{ display: "flex" }}>
                  {tokens(l, P).map((k, j) => (
                    <span key={j} style={{ color: k.c, whiteSpace: "pre" }}>
                      {k.t}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          <div
            style={{
              ...card,
              left: 650,
              top: 66,
              width: 490,
              height: 206,
              padding: "22px 28px",
              transform: "rotate(3deg)",
            }}
          >
            <div style={{ display: "flex", gap: 10 }}>
              {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
                <div key={c} style={{ display: "flex", width: 15, height: 15, borderRadius: 9999, background: c }} />
              ))}
            </div>
            <div style={{ display: "flex", marginTop: 24, fontSize: 25, color: P.text }}>
              <span style={{ color: P.blue, marginRight: 10 }}>$</span> curl {cmd}
            </div>
            <div style={{ display: "flex", marginTop: 8, fontSize: 25, color: bad ? "#ef4444" : "#10b981" }}>
              {status} {bad ? STATUS_TXT[status] || "Error" : "OK"}{" "}
              <span style={{ color: P.sub, marginLeft: 10 }}>· {ms} ms</span>
            </div>
            <div style={{ display: "flex", marginTop: 8, fontSize: 24, color: P.b }}>{json}</div>
          </div>

          {/* kartu statistik */}
          <div
            style={{
              ...card,
              left: 640,
              top: 312,
              width: 248,
              height: 232,
              padding: "26px 24px",
              transform: "rotate(-2deg)",
            }}
          >
            <div style={{ display: "flex", fontSize: 18, letterSpacing: 3, color: P.muted }}>REQUEST / DETIK</div>
            <div
              style={{
                display: "flex",
                fontSize: 56,
                fontWeight: 800,
                color: "transparent",
                backgroundImage: grad,
                backgroundClip: "text",
                WebkitBackgroundClip: "text",
                marginTop: 6,
              }}
            >
              {reqs}
            </div>
            <div style={{ display: "flex", alignItems: "flex-end", gap: 9, height: 84, marginTop: "auto" }}>
              {bars.map((h, i) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    flex: 1,
                    height: `${h}%`,
                    borderRadius: 7,
                    background: `linear-gradient(180deg, ${P.b}, ${P.blue})`,
                  }}
                />
              ))}
            </div>
          </div>

          {/* kartu chat */}
          <div
            style={{
              ...card,
              left: 906,
              top: 304,
              width: 248,
              height: 240,
              padding: "22px 20px",
              transform: "rotate(2deg)",
              gap: 12,
            }}
          >
            <div
              style={bubble(P.dark ? "rgba(255,255,255,0.14)" : "#e5e9f2", P.text, {
                alignSelf: "flex-start",
                maxWidth: 200,
              })}
            >
              {ask}
            </div>
            <div
              style={bubble(bad ? "#ef4444" : `linear-gradient(90deg, ${P.a}, ${P.b})`, "#fff", {
                alignSelf: "flex-end",
              })}
            >
              {bad ? `Error · ${status}` : `Online · ${ms} ms`}
            </div>
            <div style={bubble(P.dark ? "rgba(255,255,255,0.14)" : "#e5e9f2", P.text, { alignSelf: "flex-start" })}>
              {reply}
            </div>
          </div>
        </>
      )}
    </div>,
    {
      width: 1200,
      height: 630,
      ...(bold ? { fonts: bold } : {}),
      headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
    }
  );
}
