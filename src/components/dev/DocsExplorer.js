import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import {
  BookOpen,
  ChevronRight,
  Check,
  Copy,
  Download,
  FileCode2,
  Folder,
  FolderOpen,
  Grid3x3,
  Home,
  List,
  Lock,
  Play,
  Search,
  Send,
  ChevronLeft,
} from "lucide-react";
import { Reveal } from "@/components/motion/index";
import { copyText } from "@/lib/timeAgo";
import { buildOps, sample, snippets, statusClass } from "@/lib/docsKit";

const SIZES = [12, 24, 48];
const segsOf = (p) =>
  p
    .replace(/^\/api\/?/, "")
    .split("/")
    .filter(Boolean);
const keyOf = (m, p) => `${m} ${p}`;
const lsGet = (k, d) => {
  try {
    return localStorage.getItem(k) || d;
  } catch {
    return d;
  }
};
const lsSet = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch {}
};

/** Isi path param {id} dan susun query dari nilai form. */
function buildUrl(base, op, vals) {
  let path = op.path.replace(/\{(\w+)\}/g, (_, k) => encodeURIComponent(vals[k] ?? ""));
  const qs = op.params
    .filter((p) => p.in === "query" && String(vals[p.name] ?? "") !== "")
    .map((p) => `${encodeURIComponent(p.name)}=${encodeURIComponent(vals[p.name])}`)
    .join("&");
  return `${base}${path}${qs ? `?${qs}` : ""}`;
}

function TryIt({ op, base }) {
  const init = useMemo(() => {
    const v = {};
    for (const p of op.params) {
      if (p.in !== "query" && p.in !== "path") continue;
      const ex = p.schema?.example ?? p.example ?? p.schema?.enum?.[0] ?? p.schema?.default;
      v[p.name] = ex !== undefined ? String(ex) : p.in === "path" ? "1" : "";
    }
    return v;
  }, [op]);
  const bodySchema = op.body?.content?.["application/json"]?.schema;
  const hasBody = bodySchema && !["GET", "HEAD"].includes(op.method);
  const [vals, setVals] = useState(init);
  const [body, setBody] = useState(hasBody ? JSON.stringify(sample(bodySchema), null, 2) : "");
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState(null);
  useEffect(() => {
    setVals(init);
    setOut(null);
    setBody(hasBody ? JSON.stringify(sample(bodySchema), null, 2) : "");
  }, [init]); // eslint-disable-line react-hooks/exhaustive-deps
  const ctl = useRef(null);

  async function send(e) {
    e?.preventDefault();
    if (busy) return;
    ctl.current?.abort();
    const c = (ctl.current = new AbortController());
    const timer = setTimeout(() => c.abort(), 30_000);
    setBusy(true);
    const t0 = performance.now();
    try {
      const r = await fetch(buildUrl(base, op, vals), {
        method: op.method,
        signal: c.signal,
        credentials: "include",
        headers: hasBody ? { "Content-Type": "application/json" } : undefined,
        body: hasBody ? body : undefined,
      });
      const ct = r.headers.get("content-type") || "";
      const ms = Math.round(performance.now() - t0);
      let text = "";
      if (/json|text|xml|javascript/.test(ct)) {
        text = await r.text();
        if (/json/.test(ct)) {
          try {
            text = JSON.stringify(JSON.parse(text), null, 2);
          } catch {}
        }
      } else {
        const blob = await r.blob();
        text = `[${ct || "biner"} · ${(blob.size / 1024).toFixed(1)} KB]`;
      }
      const cut = text.length > 30000;
      setOut({ status: r.status, ms, ct, text: cut ? text.slice(0, 30000) + "\n…(dipotong)" : text });
    } catch (er) {
      setOut({
        status: 0,
        ms: Math.round(performance.now() - t0),
        text: er.name === "AbortError" ? "Timeout / dibatalkan" : String(er.message || er),
      });
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  }

  const fields = op.params.filter((p) => p.in === "query" || p.in === "path");
  return (
    <form className="tr" onSubmit={send}>
      {fields.length > 0 && (
        <div className="tr-grid">
          {fields.map((p) => (
            <label key={`${p.in}-${p.name}`} className="tr-f">
              <span>
                {p.name}
                {p.required && <b className="tr-req"> *</b>} <small>{p.in}</small>
              </span>
              {p.schema?.enum ? (
                <select
                  className="input"
                  value={vals[p.name] ?? ""}
                  onChange={(e) => setVals({ ...vals, [p.name]: e.target.value })}
                >
                  <option value="">—</option>
                  {p.schema.enum.map((x) => (
                    <option key={x} value={x}>
                      {x}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  className="input"
                  value={vals[p.name] ?? ""}
                  placeholder={p.description || p.schema?.type || "string"}
                  onChange={(e) => setVals({ ...vals, [p.name]: e.target.value })}
                />
              )}
            </label>
          ))}
        </div>
      )}
      {hasBody && (
        <textarea
          className="input tr-body"
          rows={6}
          spellCheck={false}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          aria-label="Body JSON"
        />
      )}
      <div className="tr-bar">
        <code className="tr-url">
          {op.method} {buildUrl(base, op, vals).replace(base, "")}
        </code>
        <button className="btn primary" type="submit" disabled={busy}>
          <Send size={14} /> {busy ? "Mengirim…" : "Kirim"}
        </button>
      </div>
      {out && (
        <div className="tr-out">
          <div className="tr-meta">
            <span
              className={`badge ${out.status >= 200 && out.status < 300 ? "ok" : out.status >= 400 || !out.status ? "err" : "warn"}`}
            >
              {out.status || "ERR"}
            </span>
            <span>{out.ms} ms</span>
            <button type="button" className="btn ghost" onClick={() => copyText(out.text)}>
              <Copy size={13} /> Salin
            </button>
          </div>
          <pre className="dc-code">{out.text}</pre>
        </div>
      )}
    </form>
  );
}

function Detail({ item, base, servers, setBase }) {
  const [ops, setOps] = useState(null);
  const [err, setErr] = useState("");
  const [lang, setLang] = useState("curl");
  const [copied, setCopied] = useState(false);
  const cache = useRef(new Map());

  useEffect(() => {
    let alive = true;
    setErr("");
    const cat = item.c;
    const done = (list) => alive && setOps(list);
    if (cache.current.has(cat)) return done(cache.current.get(cat));
    setOps(null);
    fetch(`/api/openapi?category=${encodeURIComponent(cat)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((s) => {
        const list = buildOps(s);
        cache.current.set(cat, list);
        done(list);
      })
      .catch((e) => alive && setErr(e.message));
    return () => {
      alive = false;
    };
  }, [item.c]);

  const cur = ops?.find((o) => o.method === item.m && o.path === item.p);
  if (err) return <div className="dc-err">Gagal memuat detail: {err}</div>;
  if (!ops) return <div className="dc-muted">Memuat detail…</div>;
  if (!cur) return <div className="dc-muted">Detail endpoint tidak ditemukan.</div>;
  const snip = snippets(cur, base);
  return (
    <div className="dx">
      {cur.description && <p className="dc-muted">{cur.description}</p>}
      {cur.secure && (
        <div className="badge warn" style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
          <Lock size={12} /> Butuh login (sesi browser atau Bearer token)
        </div>
      )}
      <section>
        <h3>Coba langsung</h3>
        <TryIt op={cur} base={base} />
      </section>
      {cur.params.length > 0 && (
        <section>
          <h3>Parameter</h3>
          <div className="dc-table">
            {cur.params.map((p) => (
              <div className="dc-row" key={`${p.in}-${p.name}`}>
                <div>
                  <code>{p.name}</code>
                  {p.required && <b className="dc-req">wajib</b>}
                </div>
                <div className="dc-muted">
                  {p.in} · {p.schema?.type || "string"}
                  {p.schema?.enum ? ` · ${p.schema.enum.join(" | ")}` : ""}
                </div>
                <div className="dc-muted">{p.description || ""}</div>
              </div>
            ))}
          </div>
        </section>
      )}
      <section>
        <div className="dc-snip-head">
          <h3>Contoh kode</h3>
          <div className="dc-tabs" role="tablist">
            {[
              ["curl", "cURL"],
              ["js", "JavaScript"],
              ["py", "Python"],
            ].map(([k, l]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={lang === k}
                className={lang === k ? "on" : ""}
                onClick={() => setLang(k)}
              >
                {l}
              </button>
            ))}
          </div>
          <select className="input dc-base" value={base} onChange={(e) => setBase(e.target.value)} aria-label="Server">
            {servers.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div className="dc-codewrap">
          <pre className="dc-code">{snip[lang]}</pre>
          <button
            type="button"
            className="btn dc-copy"
            onClick={async () => {
              await copyText(snip[lang]);
              setCopied(true);
              setTimeout(() => setCopied(false), 1400);
            }}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Tersalin" : "Salin"}
          </button>
        </div>
      </section>
      <section>
        <h3>Respons</h3>
        <div className="dc-resps">
          {Object.entries(cur.responses).map(([code, r]) => (
            <details key={code} open={code.startsWith("2")}>
              <summary>
                <span className={`badge ${statusClass(code)}`}>{code}</span> {r.description}
              </summary>
              {r.content?.["application/json"]?.schema && (
                <pre className="dc-code">{JSON.stringify(sample(r.content["application/json"].schema), null, 2)}</pre>
              )}
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

function DocsExplorer() {
  const router = useRouter();
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState("");
  const [servers, setServers] = useState([]);
  const [base, setBase] = useState("");
  const [q, setQ] = useState("");
  const [view, setView] = useState("grid");
  const [size, setSize] = useState(24);
  const [page, setPage] = useState(1);
  const detailRef = useRef(null);

  useEffect(() => {
    setView(lsGet("docs.view", "grid") === "list" ? "list" : "grid");
    const n = Number(lsGet("docs.size", "24"));
    if (SIZES.includes(n)) setSize(n);
  }, []);

  useEffect(() => {
    fetch("/api/openapi?index=1")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d) => {
        setRows(d.rows.map(([p, m, c, n]) => ({ p, m, c, n, segs: segsOf(p) })));
        const urls = [window.location.origin, ...(d.servers || []).map((s) => s.url)].filter(
          (v, i, a) => a.indexOf(v) === i
        );
        setServers(urls);
        setBase(urls[0]);
      })
      .catch((e) => setErr(e.message));
  }, []);

  const dir = useMemo(
    () => (typeof router.query.dir === "string" ? router.query.dir.split("/").filter(Boolean).slice(0, 12) : []),
    [router.query.dir]
  );
  const opq = typeof router.query.op === "string" ? router.query.op : "";
  const nav = useCallback(
    (patch) => {
      const next = { ...router.query, ...patch };
      for (const k of Object.keys(next)) if (!next[k]) delete next[k];
      router.replace({ pathname: "/docs", query: next }, undefined, { shallow: true, scroll: false });
    },
    [router]
  );
  const goDir = (segs) => {
    setPage(1);
    setQ("");
    nav({ dir: segs.join("/"), op: "" });
  };

  const { folders, files, total } = useMemo(() => {
    if (!rows) return { folders: [], files: [], total: 0 };
    const under = rows.filter((r) => dir.every((s, i) => r.segs[i] === s));
    const needle = q.trim().toLowerCase();
    if (needle) {
      const hit = under.filter((r) => `${r.p} ${r.n} ${r.c} ${r.m.join(" ")}`.toLowerCase().includes(needle));
      return {
        folders: [],
        files: hit.map((r) => ({
          name: r.segs.slice(dir.length).join("/") || r.segs[r.segs.length - 1] || "api",
          row: r,
        })),
        total: hit.length,
      };
    }
    const fo = new Map();
    const fi = [];
    for (const r of under) {
      const rest = r.segs.slice(dir.length);
      if (rest.length > 1) fo.set(rest[0], (fo.get(rest[0]) || 0) + 1);
      else fi.push({ name: rest[0] || r.segs[r.segs.length - 1] || "api", row: r });
    }
    return {
      folders: [...fo.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, count]) => ({ name, count })),
      files: fi.sort((a, b) => a.name.localeCompare(b.name)),
      total: under.length,
    };
  }, [rows, dir, q]);

  const items = useMemo(
    () => [...folders.map((f) => ({ t: "d", ...f })), ...files.map((f) => ({ t: "f", ...f }))],
    [folders, files]
  );
  const pages = Math.max(1, Math.ceil(items.length / size));
  const pg = Math.min(page, pages);
  const slice = items.slice((pg - 1) * size, pg * size);

  const sel = useMemo(() => {
    if (!opq || !rows) return null;
    const sp = opq.indexOf(" ");
    const m = opq.slice(0, sp).toUpperCase(),
      p = opq.slice(sp + 1);
    const r = rows.find((x) => x.p === p && x.m.includes(m));
    return r ? { m, p, c: r.c, n: r.n } : null;
  }, [opq, rows]);

  useEffect(() => {
    if (sel) detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [sel?.m, sel?.p]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickFile = (r, m) => nav({ op: keyOf(m || r.m[0], r.p) });
  const crumbs = [["api", []], ...dir.map((s, i) => [s, dir.slice(0, i + 1)])];

  return (
    <>
      <div className="dx-page">
        <header>
          <Reveal variant="down">
            <div className="badge ok" style={{ marginBottom: 8, display: "inline-flex", alignItems: "center", gap: 6 }}>
              <BookOpen size={14} color="var(--a2)" /> <span>API REFERENCE</span>
            </div>
          </Reveal>
          <h1>Dokumentasi API</h1>
          <p className="dc-muted">
            {rows ? `${rows.length} endpoint` : "Memuat…"} · jelajahi seperti folder, coba langsung, atau buka di
            Playground.
          </p>
          <div className="dx-actions">
            <a className="btn" href="/api/openapi" target="_blank" rel="noreferrer">
              <Download size={15} /> openapi.json
            </a>
            <Link className="btn" href="/playground">
              <Play size={15} /> Playground
            </Link>
          </div>
        </header>

        {err && <div className="glass card dc-err">Gagal memuat indeks: {err}</div>}
        {!rows && !err && <div className="glass card">Memuat…</div>}

        {rows && (
          <section className="glass card dx-browser" aria-label="Penjelajah endpoint">
            <div className="dx-top">
              <nav className="dx-crumbs" aria-label="Lokasi folder">
                {crumbs.map(([name, segs], i) => (
                  <span key={segs.join("/") || "root"} className="dx-crumb">
                    {i > 0 && <ChevronRight size={13} />}
                    <button
                      type="button"
                      onClick={() => goDir(segs)}
                      aria-current={i === crumbs.length - 1 ? "page" : undefined}
                    >
                      {i === 0 ? <Home size={13} /> : null}/{name}
                    </button>
                  </span>
                ))}
              </nav>
              <div className="dx-tools">
                <label className="dx-search">
                  <Search size={14} />
                  <input
                    className="input"
                    value={q}
                    placeholder={`Cari di /${["api", ...dir].join("/")}…`}
                    aria-label="Cari endpoint"
                    onChange={(e) => (setQ(e.target.value), setPage(1))}
                  />
                </label>
                <div className="dx-seg" role="group" aria-label="Tampilan">
                  {[
                    ["grid", Grid3x3, "Grid"],
                    ["list", List, "List"],
                  ].map(([k, Ico, l]) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={view === k}
                      title={l}
                      className={view === k ? "on" : ""}
                      onClick={() => (setView(k), lsSet("docs.view", k))}
                    >
                      <Ico size={15} />
                    </button>
                  ))}
                </div>
                <select
                  className="input dx-size"
                  value={size}
                  aria-label="Item per halaman"
                  onChange={(e) => (setSize(+e.target.value), setPage(1), lsSet("docs.size", e.target.value))}
                >
                  {SIZES.map((n) => (
                    <option key={n} value={n}>
                      {n} / hal
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="dx-sub dc-muted">
              {q
                ? `${items.length} hasil`
                : `${folders.length} folder · ${files.length} file · ${total} endpoint di bawahnya`}
              {dir.length > 0 && !q && (
                <button type="button" className="dx-up" onClick={() => goDir(dir.slice(0, -1))}>
                  <ChevronLeft size={13} /> naik
                </button>
              )}
            </div>

            {slice.length === 0 && <p className="dc-muted">Tidak ada isi.</p>}
            <div className={view === "grid" ? "dx-grid" : "dx-list"} role="list">
              {slice.map((it) =>
                it.t === "d" ? (
                  <button
                    key={`d-${it.name}`}
                    role="listitem"
                    type="button"
                    className="dx-item dx-dir"
                    onClick={() => goDir([...dir, it.name])}
                  >
                    <span className="dx-ico">{view === "grid" ? <Folder size={22} /> : <Folder size={16} />}</span>
                    <span className="dx-name">{it.name}</span>
                    <span className="dx-meta">{it.count} endpoint</span>
                  </button>
                ) : (
                  <div
                    key={`f-${it.row.p}`}
                    role="listitem"
                    className={`dx-item dx-file ${sel?.p === it.row.p ? "on" : ""}`}
                  >
                    <button type="button" className="dx-open" onClick={() => pickFile(it.row)} title={it.row.p}>
                      <span className="dx-ico">
                        {view === "grid" ? <FileCode2 size={22} /> : <FileCode2 size={16} />}
                      </span>
                      <span className="dx-name">{it.name}</span>
                    </button>
                    <span className="dx-methods">
                      {it.row.m.map((m) => (
                        <button
                          key={m}
                          type="button"
                          className={`dc-m m-${m}`}
                          onClick={() => pickFile(it.row, m)}
                          title={`Buka ${m}`}
                        >
                          {m}
                        </button>
                      ))}
                    </span>
                    <span className="dx-meta dx-cat">{it.row.c}</span>
                    <Link
                      className="dx-play"
                      href={`/playground?op=${encodeURIComponent(keyOf(sel?.p === it.row.p ? sel.m : it.row.m[0], it.row.p))}`}
                      title="Coba di Playground"
                      aria-label={`Coba ${it.row.p} di Playground`}
                    >
                      <Play size={14} />
                    </Link>
                  </div>
                )
              )}
            </div>

            {pages > 1 && (
              <nav className="dx-pager" aria-label="Halaman">
                <button type="button" className="btn" disabled={pg <= 1} onClick={() => setPage(pg - 1)}>
                  <ChevronLeft size={14} />
                </button>
                {Array.from({ length: pages }, (_, i) => i + 1)
                  .filter((n) => n === 1 || n === pages || Math.abs(n - pg) <= 1)
                  .reduce((a, n) => (a.length && n - a[a.length - 1] > 1 ? [...a, "…", n] : [...a, n]), [])
                  .map((n, i) =>
                    n === "…" ? (
                      <span key={`e${i}`} className="dc-muted">
                        …
                      </span>
                    ) : (
                      <button
                        key={n}
                        type="button"
                        className={`btn ${n === pg ? "primary" : ""}`}
                        aria-current={n === pg ? "page" : undefined}
                        onClick={() => setPage(n)}
                      >
                        {n}
                      </button>
                    )
                  )}
                <button type="button" className="btn" disabled={pg >= pages} onClick={() => setPage(pg + 1)}>
                  <ChevronRight size={14} />
                </button>
              </nav>
            )}
          </section>
        )}

        {sel && (
          <section ref={detailRef} className="glass card dx-detail" aria-label="Detail endpoint">
            <div className="dx-dhead">
              <span className={`dc-m m-${sel.m}`}>{sel.m}</span>
              <code className="dx-dpath">{sel.p}</code>
              <span className="dx-spacer" />
              <Link className="btn primary" href={`/playground?op=${encodeURIComponent(keyOf(sel.m, sel.p))}`}>
                <Play size={14} /> Buka di Playground
              </Link>
              <button type="button" className="btn ghost" onClick={() => nav({ op: "" })} aria-label="Tutup detail">
                ✕
              </button>
            </div>
            <Detail item={sel} base={base} servers={servers} setBase={setBase} />
          </section>
        )}
      </div>

      <style jsx global>{`
        .dx-page {
          width: min(1180px, 100%);
          margin: 0 auto;
          display: grid;
          gap: 14px;
        }
        .dx-page h1 {
          margin: 0 0 4px;
        }
        .dx-actions {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
          margin-top: 10px;
        }
        .dx-browser,
        .dx-detail {
          padding: 14px;
          display: grid;
          gap: 12px;
        }
        .dx-top {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          align-items: center;
          justify-content: space-between;
        }
        .dx-crumbs {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 2px;
          font-family: var(--font-mono);
          font-size: 0.85rem;
        }
        .dx-crumb {
          display: inline-flex;
          align-items: center;
          gap: 2px;
        }
        .dx-crumb button {
          background: none;
          border: 0;
          color: var(--muted);
          cursor: pointer;
          padding: 4px 6px;
          border-radius: var(--r-chip, 8px);
          display: inline-flex;
          align-items: center;
          gap: 4px;
        }
        .dx-crumb button:hover {
          color: var(--text);
          background: color-mix(in srgb, var(--a1) 14%, transparent);
        }
        .dx-crumb button[aria-current="page"] {
          color: var(--a2);
          font-weight: 700;
        }
        .dx-tools {
          display: flex;
          gap: 8px;
          align-items: center;
          flex-wrap: wrap;
        }
        .dx-search {
          position: relative;
          display: flex;
          align-items: center;
        }
        .dx-search svg {
          position: absolute;
          left: 10px;
          color: var(--muted);
          pointer-events: none;
        }
        .dx-search input {
          padding-left: 32px;
          min-width: 200px;
        }
        .dx-seg {
          display: inline-flex;
          border: 1px solid var(--border);
          border-radius: var(--r-btn, 10px);
          overflow: hidden;
        }
        .dx-seg button {
          background: transparent;
          border: 0;
          color: var(--muted);
          padding: 8px 10px;
          cursor: pointer;
          display: grid;
          place-items: center;
        }
        .dx-seg button.on {
          background: color-mix(in srgb, var(--a1) 22%, transparent);
          color: var(--text);
        }
        .dx-size {
          width: auto;
        }
        .dx-sub {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 0.82rem;
        }
        .dx-up {
          background: none;
          border: 1px solid var(--border);
          color: var(--text);
          border-radius: var(--r-chip, 8px);
          padding: 2px 8px;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 2px;
        }
        .dx-grid {
          display: grid;
          gap: 10px;
          grid-template-columns: repeat(auto-fill, minmax(168px, 1fr));
        }
        .dx-list {
          display: grid;
          gap: 4px;
        }
        .dx-item {
          position: relative;
          border: 1px solid var(--border);
          background: color-mix(in srgb, var(--surface) 70%, transparent);
          color: var(--text);
          border-radius: var(--r-m, 14px);
          cursor: pointer;
          text-align: left;
          transition:
            transform 0.15s ease,
            border-color 0.15s ease,
            background 0.15s ease;
        }
        .dx-item:hover {
          border-color: var(--a2);
          transform: translateY(-1px);
        }
        .dx-file.on,
        .dx-dir:focus-visible {
          border-color: var(--a1);
          background: color-mix(in srgb, var(--a1) 14%, var(--surface));
        }
        .dx-grid .dx-item {
          padding: 12px;
          display: grid;
          gap: 6px;
          min-height: 108px;
          align-content: start;
        }
        .dx-grid .dx-file {
          grid-template-rows: auto auto auto;
        }
        .dx-grid .dx-open {
          display: grid;
          gap: 8px;
          text-align: left;
        }
        .dx-list .dx-item {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 8px 12px;
          border-radius: var(--r-s, 10px);
        }
        .dx-open {
          background: none;
          border: 0;
          color: inherit;
          cursor: pointer;
          padding: 0;
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
          flex: 1;
          font: inherit;
        }
        .dx-ico {
          color: var(--a2);
          display: inline-flex;
        }
        .dx-dir .dx-ico {
          color: var(--warn);
        }
        .dx-name {
          font-family: var(--font-mono);
          font-weight: 600;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          min-width: 0;
        }
        .dx-list .dx-dir .dx-name {
          flex: 1;
        }
        .dx-meta {
          color: var(--muted);
          font-size: 0.75rem;
        }
        .dx-methods {
          display: inline-flex;
          gap: 4px;
          flex-wrap: wrap;
        }
        .dx-methods .dc-m {
          cursor: pointer;
          border: 0;
        }
        .dx-play {
          position: absolute;
          top: 8px;
          right: 8px;
          width: 28px;
          height: 28px;
          display: grid;
          place-items: center;
          border-radius: 50%;
          color: var(--on-accent, #fff);
          background: linear-gradient(135deg, var(--a1), var(--a3));
        }
        .dx-list .dx-play {
          position: static;
          flex: 0 0 28px;
        }
        .dx-list .dx-cat {
          min-width: 70px;
          text-align: right;
        }
        .dx-pager {
          display: flex;
          justify-content: center;
          gap: 6px;
          flex-wrap: wrap;
          align-items: center;
        }
        .dx-pager .btn {
          min-width: 36px;
          padding-inline: 10px;
        }
        .dx-dhead {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px;
        }
        .dx-dpath {
          font-size: 1rem;
          word-break: break-all;
        }
        .dx-spacer {
          flex: 1;
        }
        .dx {
          display: grid;
          gap: 16px;
        }
        .dx h3 {
          margin: 0 0 8px;
          font-size: 0.95rem;
        }
        .dc-muted {
          color: var(--muted);
        }
        .dc-err {
          color: var(--err);
        }
        .dc-m {
          font-family: var(--font-mono);
          font-size: 0.66rem;
          font-weight: 800;
          padding: 2px 6px;
          border-radius: 6px;
          background: color-mix(in srgb, var(--info) 24%, transparent);
          color: var(--info);
        }
        .dc-m.m-POST {
          background: color-mix(in srgb, var(--ok) 24%, transparent);
          color: var(--ok);
        }
        .dc-m.m-PUT,
        .dc-m.m-PATCH {
          background: color-mix(in srgb, var(--warn) 24%, transparent);
          color: var(--warn);
        }
        .dc-m.m-DELETE {
          background: color-mix(in srgb, var(--err) 24%, transparent);
          color: var(--err);
        }
        .dc-table {
          display: grid;
          gap: 6px;
        }
        .dc-row {
          display: grid;
          grid-template-columns: minmax(110px, 1fr) 1.2fr 2fr;
          gap: 10px;
          font-size: 0.85rem;
          padding: 6px 0;
          border-bottom: 1px solid var(--border);
        }
        .dc-req {
          color: var(--err);
          font-size: 0.65rem;
          margin-left: 6px;
        }
        .dc-code {
          margin: 0;
          padding: 12px;
          overflow: auto;
          max-height: 360px;
          border-radius: var(--r-m, 12px);
          background: color-mix(in srgb, var(--bg1) 70%, #000);
          border: 1px solid var(--border);
          font-family: var(--font-mono);
          font-size: 0.8rem;
          white-space: pre-wrap;
          word-break: break-word;
        }
        .dc-codewrap {
          position: relative;
        }
        .dc-copy {
          position: absolute;
          top: 8px;
          right: 8px;
        }
        .dc-snip-head {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px;
          margin-bottom: 8px;
        }
        .dc-snip-head h3 {
          margin: 0;
        }
        .dc-tabs {
          display: inline-flex;
          gap: 4px;
        }
        .dc-tabs button {
          background: transparent;
          border: 1px solid var(--border);
          color: var(--muted);
          padding: 4px 10px;
          border-radius: var(--r-chip, 8px);
          cursor: pointer;
        }
        .dc-tabs button.on {
          color: var(--text);
          border-color: var(--a1);
          background: color-mix(in srgb, var(--a1) 18%, transparent);
        }
        .dc-base {
          width: auto;
          margin-left: auto;
          max-width: 100%;
        }
        .dc-resps {
          display: grid;
          gap: 6px;
        }
        .dc-resps summary {
          cursor: pointer;
          display: flex;
          gap: 8px;
          align-items: center;
        }
        .tr {
          display: grid;
          gap: 10px;
        }
        .tr-grid {
          display: grid;
          gap: 10px;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        }
        .tr-f {
          display: grid;
          gap: 4px;
          font-size: 0.8rem;
        }
        .tr-f small {
          color: var(--muted);
        }
        .tr-req {
          color: var(--err);
        }
        .tr-body {
          font-family: var(--font-mono);
        }
        .tr-bar {
          display: flex;
          gap: 10px;
          align-items: center;
          flex-wrap: wrap;
          justify-content: space-between;
        }
        .tr-url {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          flex: 1;
          min-width: 0;
          color: var(--muted);
        }
        .tr-meta {
          display: flex;
          gap: 10px;
          align-items: center;
          margin-bottom: 6px;
          font-size: 0.8rem;
        }
        @media (max-width: 640px) {
          .dc-row {
            grid-template-columns: 1fr;
            gap: 2px;
          }
          .dx-search input {
            min-width: 0;
            width: 100%;
          }
          .dx-search {
            flex: 1 1 100%;
          }
          .dx-list .dx-cat {
            display: none;
          }
          .dx-list .dx-methods {
            display: none;
          }
          .dx-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
      `}</style>
    </>
  );
}

export { DocsExplorer as default };
