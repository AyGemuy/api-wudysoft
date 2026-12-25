/** Kartu kanan untuk paste & code share: jendela kode bertitik tiga, warna ikut tema. */
import * as themes from "@/lib/themes";
import * as tpl from "@/components/OgTemplate";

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

function syntax(C) {
  return {
    code: themes.mix(C.text, C.win, 0.1),
    com: themes.mix(C.muted, C.win, 0.15),
    str: C.light ? "#15803d" : "#86efac",
    num: C.light ? "#c2410c" : "#fdba74",
    kw: C.k3,
  };
}

function OgCodeCard({ C, code, file, lang, reference, mono }) {
  const S = syntax(C);
  const lines = String(code || "")
    .replace(/\t/g, "  ")
    .split(/\r?\n/)
    .slice(0, 12)
    .map((l) => clip(l, 37));
  return (
    <tpl.Glass C={C} x={642} y={64} w={508} h={502} tilt={2} style={{ background: C.win, overflow: "hidden" }}>
      <div
        style={{ display: "flex", alignItems: "center", padding: "18px 22px", borderBottom: `1.5px solid ${C.line}` }}
      >
        <tpl.Dots />
        <div style={{ display: "flex", marginLeft: 14, fontSize: 19, color: C.muted }}>{file}</div>
        <div
          style={{
            display: "flex",
            marginLeft: "auto",
            padding: "4px 12px",
            borderRadius: 8,
            background: themes.rgba(C.a1, 0.2),
            fontSize: 16,
            fontWeight: 800,
          }}
        >
          {lang}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "14px 22px", overflow: "hidden" }}>
        {lines.map((l, i) => (
          <div key={i} style={{ display: "flex", fontFamily: mono, fontSize: 19, height: 31, whiteSpace: "pre" }}>
            <div style={{ display: "flex", flexShrink: 0, width: 42, color: S.com, opacity: 0.7 }}>{i + 1}</div>
            {tokens(l, S).map((k, j) => (
              <span key={j} style={{ color: k.c, whiteSpace: "pre" }}>
                {k.t}
              </span>
            ))}
          </div>
        ))}
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "12px 22px",
          borderTop: `1.5px solid ${C.line}`,
          fontSize: 18,
          color: C.muted,
        }}
      >
        <tpl.Dot c="#22c55e" s={11} />
        siap salin
        <div style={{ display: "flex", marginLeft: "auto", fontFamily: mono, color: C.k3 }}>{reference}</div>
      </div>
    </tpl.Glass>
  );
}

export { OgCodeCard };
