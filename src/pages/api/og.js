import * as nextOg from "next/og";
import * as tpl from "@/components/OgTemplate";
import * as codeCard from "@/components/OgCodeCard";

/**
 * Gambar preview (Open Graph 1200×630) otomatis per halaman, satu template (lihat OgTemplate):
 * label, ikon + judul gradien, deskripsi, chip, latar, dan kartu preview bertitik di kanan.
 *   /api/og?title=…&desc=…&label=API · TOOLS&chips=REST API,Compiler&cmd=/api/health&seed=/docs&theme=coral
 * Tanpa `theme` dipakai tema situs (DEFAULT_CONFIG.theme). `code=…` menampilkan jendela kode (paste & code share).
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

async function handler(req) {
  const fonts = await loadFonts();
  const q = new URL(req.url).searchParams;
  const C = tpl.ogColors({ theme: q.get("theme"), c: q.get("c"), c1: q.get("c1"), c2: q.get("c2") });
  const image = {
    width: 1200,
    height: 630,
    ...(fonts ? { fonts } : {}),
    headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
  };
  const font = fonts ? "Inter, sans-serif" : "sans-serif";
  const mono = fonts && fonts.length > 2 ? "Mono, monospace" : "monospace";

  if (q.get("code")) {
    const lang = clip(q.get("lang") || "text", 14).toUpperCase();
    const kind = q.get("kind") === "paste" ? "PASTE" : "CODE SHARE";
    const lines = parseInt(q.get("lines"), 10) || 0;
    const by = q.get("by");
    return new nextOg.ImageResponse(
      <tpl.OgTemplate
        C={C}
        font={font}
        label={`${kind} · ${lang}`}
        title={clip(q.get("title") || "Snippet", 46)}
        desc={by ? `Dibagikan oleh ${clip(by, 24)}. Buka dan salin isinya.` : "Buka dan ambil isinya sekarang."}
        chips={[lang, lines ? `${lines} baris` : "", clip(q.get("size") || "", 12)].filter(Boolean)}
      >
        <codeCard.OgCodeCard
          C={C}
          code={q.get("code")}
          file={clip(q.get("file") || "snippet", 24)}
          lang={lang}
          reference={clip(q.get("ref") || "", 28)}
          mono={mono}
        />
      </tpl.OgTemplate>,
      image
    );
  }

  const r = rng(`${q.get("seed") || ""}|${q.get("title") || ""}`);
  const status = Math.max(200, Math.min(599, parseInt(q.get("status"), 10) || 200));
  const bad = status >= 400;
  const STATUS_TXT = {
    401: "Unauthorized",
    403: "Forbidden",
    404: "Not Found",
    429: "Too Many Requests",
    500: "Server Error",
  };
  const ms = 18 + Math.floor(r() * 60);
  const reqs = r() < 0.5 ? `${(0.4 + r() * 2.2).toFixed(1)}k` : `${Math.floor(80 + r() * 880)}`;
  const bars = Array.from({ length: 7 }, () => 28 + Math.floor(r() * 72));
  const json = q.get("json")
    ? clip(q.get("json"), 40)
    : bad
      ? `{ "ok": false, "error": "${status === 404 ? "not_found" : "error"}" }`
      : JSONS[Math.floor(r() * JSONS.length)];
  const ask = bad ? "Endpoint-nya mana ya?" : ASK[Math.floor(r() * ASK.length)];
  const answer = bad ? "Coba cek /docs." : REPLY[Math.floor(r() * REPLY.length)];
  const grad = `linear-gradient(90deg, ${C.k1}, ${C.k3})`;
  const bubble = (bg, color, side) => ({
    display: "flex",
    alignSelf: side,
    maxWidth: 210,
    padding: "10px 16px",
    borderRadius: 16,
    fontSize: 18,
    lineHeight: 1.25,
    background: bg,
    color,
  });
  const line = { display: "flex", marginTop: 9, fontSize: 21, fontFamily: mono };

  return new nextOg.ImageResponse(
    <tpl.OgTemplate
      C={C}
      font={font}
      bad={bad}
      ini={clip(q.get("ini") || "", 1).toUpperCase()}
      label={clip(q.get("label") || "API · TOOLS · REALTIME", 34).toUpperCase()}
      title={clip(q.get("title") || "Wudysoft", 80)}
      desc={clip(q.get("desc") || "API, Tools & Developer Platform", 110)}
      chips={(q.get("chips") || "REST API,Compiler,Pastes,Chat")
        .split(",")
        .map((x) => clip(x, 16))
        .filter(Boolean)
        .slice(0, 4)}
    >
      <tpl.Glass C={C} x={642} y={72} w={500} h={200} tilt={2.2} style={{ padding: "20px 26px" }}>
        <tpl.Dots />
        <div style={{ ...line, marginTop: 20 }}>
          <span style={{ color: C.k1, marginRight: 12 }}>$</span>
          <span style={{ color: C.sub }}>curl {clip(q.get("cmd") || "/api/health", 30)}</span>
        </div>
        <div style={{ ...line, color: bad ? "#ef4444" : "#10b981" }}>
          {status} {bad ? STATUS_TXT[status] || "Error" : "OK"}
          <span style={{ color: C.muted, marginLeft: 12 }}>· {ms} ms</span>
        </div>
        <div style={{ ...line, fontSize: 19, color: C.sub }}>{json}</div>
      </tpl.Glass>

      <tpl.Glass C={C} x={640} y={306} w={240} h={236} tilt={-2.5} style={{ padding: "22px 20px" }}>
        <div style={{ display: "flex", fontFamily: mono, fontSize: 15, letterSpacing: 2, color: C.muted }}>
          REQUEST / DETIK
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 4,
            fontSize: 46,
            fontWeight: 800,
            color: "transparent",
            backgroundImage: grad,
            backgroundClip: "text",
            WebkitBackgroundClip: "text",
          }}
        >
          {reqs}
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 84, marginTop: "auto" }}>
          {bars.map((h, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                flex: 1,
                height: `${h}%`,
                borderRadius: 6,
                backgroundImage: `linear-gradient(180deg, ${i % 2 ? C.a3 : C.a2}, ${C.a1})`,
              }}
            />
          ))}
        </div>
      </tpl.Glass>

      <tpl.Glass C={C} x={900} y={306} w={250} h={236} tilt={1.8} style={{ padding: "20px 18px", gap: 12 }}>
        <div style={bubble(C.bubble, C.text, "flex-start")}>{ask}</div>
        <div style={bubble(bad ? "#ef4444" : `linear-gradient(135deg, ${C.a1}, ${C.a3})`, "#fff", "flex-end")}>
          {bad ? `Error · ${status}` : `Online · ${ms} ms`}
        </div>
        <div style={bubble(C.bubble, C.text, "flex-start")}>{answer}</div>
      </tpl.Glass>
    </tpl.OgTemplate>,
    image
  );
}

export { handler as default };
