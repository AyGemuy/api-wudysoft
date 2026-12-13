import { useCallback, useEffect, useState } from "react";
import { cx } from "@/components/playground/ui";
import s from "@/styles/stats.module.css";

const RANGES = [
  ["1h", "1 jam terakhir"],
  ["today", "Hari ini"],
  ["week", "Minggu ini"],
  ["month", "Bulan ini"],
];
const BY = [
  ["user", "Per user"],
  ["cat", "Per kategori"],
];

const nf = new Intl.NumberFormat("id-ID");
const ago = (ts) => {
  const d = Math.max(0, Date.now() - ts) / 1000;
  if (d < 60) return `${Math.floor(d)} dtk lalu`;
  if (d < 3600) return `${Math.floor(d / 60)} mnt lalu`;
  if (d < 86400) return `${Math.floor(d / 3600)} jam lalu`;
  return `${Math.floor(d / 86400)} hari lalu`;
};
const place = (g) => (g ? [g.city, g.region, g.country].filter(Boolean).join(", ") || "-" : "…");
const off = () => -new Date().getTimezoneOffset();

function HitsPanel({ enabled = true }) {
  const [range, setRange] = useState("today");
  const [by, setBy] = useState("user");
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(null);
  const [sub, setSub] = useState({});
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    try {
      const r = await fetch(`/api/stats/hits?range=${range}&by=${by}&off=${off()}`, { cache: "no-store" });
      const j = await r.json();
      if (!j.ok) throw new Error(j.error || "Gagal memuat");
      setData(j);
      setErr("");
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }, [enabled, range, by]);

  useEffect(() => {
    setOpen(null);
    setSub({});
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  const toggle = async (key, param) => {
    if (open === key) return setOpen(null);
    setOpen(key);
    if (sub[key]) return;
    try {
      const r = await fetch(`/api/stats/hits?range=${range}&off=${off()}&${param}=${encodeURIComponent(key)}`, {
        cache: "no-store",
      });
      const j = await r.json();
      if (j.ok) setSub((p) => ({ ...p, [key]: j.rows }));
    } catch {}
  };

  const t = data?.total;
  const rows = data?.rows || [];

  return (
    <div className={s.card}>
      <div className={s.cardHead}>
        <h3>Hit per user &amp; kategori</h3>
        <span className={s.dim}>
          {loading
            ? "memuat…"
            : t
              ? `${nf.format(t.hits)} hit · ${nf.format(t.users)} user · ${nf.format(t.errors)} error`
              : ""}
        </span>
      </div>

      <div className={s.chipRow}>
        {RANGES.map(([k, l]) => (
          <button key={k} type="button" className={cx(s.fchip, range === k && s.fchipOn)} onClick={() => setRange(k)}>
            {l}
          </button>
        ))}
      </div>
      <div className={s.chipRow}>
        {BY.map(([k, l]) => (
          <button key={k} type="button" className={cx(s.fchip, by === k && s.fchipOn)} onClick={() => setBy(k)}>
            {l}
          </button>
        ))}
      </div>

      {err && <p className={s.dim}>{err}</p>}
      {!err && data && !rows.length && <p className={s.dim}>Belum ada hit pada rentang ini.</p>}

      <div className={s.hitList}>
        {rows.map((r) => {
          const key = by === "user" ? r.ip : r.cat;
          const isOpen = open === key;
          return (
            <div key={key || "-"} className={s.hitItem}>
              <button type="button" className={s.hitRow} onClick={() => toggle(key, by === "user" ? "ip" : "cat")}>
                {by === "user" ? (
                  <>
                    <span className={s.hitMain}>
                      <b>{r.ip || "tidak diketahui"}</b>
                      <small>
                        {place(r.geo)}
                        {r.geo?.isp ? ` · ${r.geo.isp}` : ""}
                      </small>
                      <small className={s.hitUa} title={r.ua}>
                        {r.ua || "-"}
                      </small>
                    </span>
                    <span className={s.hitNum}>
                      {nf.format(r.n)}
                      <small>hit</small>
                    </span>
                    <span className={s.hitNum}>
                      {nf.format(r.err)}
                      <small>error</small>
                    </span>
                    <span className={s.hitNum}>
                      {r.ms ?? 0}
                      <small>ms</small>
                    </span>
                    <span className={s.hitNum}>
                      {ago(r.last)}
                      <small>terakhir</small>
                    </span>
                  </>
                ) : (
                  <>
                    <span className={s.hitMain}>
                      <b>/{r.cat || "(root)"}</b>
                      <small>{nf.format(r.users)} user unik</small>
                    </span>
                    <span className={s.hitNum}>
                      {nf.format(r.n)}
                      <small>hit</small>
                    </span>
                    <span className={s.hitNum}>
                      {nf.format(r.err)}
                      <small>error</small>
                    </span>
                    <span className={s.hitNum}>
                      {r.ms ?? 0}
                      <small>ms</small>
                    </span>
                    <span className={s.hitNum}>
                      {ago(r.last)}
                      <small>terakhir</small>
                    </span>
                  </>
                )}
              </button>
              {isOpen && (
                <div className={s.hitSub}>
                  {!sub[key] && <span className={s.dim}>memuat…</span>}
                  {sub[key]?.map((x) => (
                    <div key={x.cat ?? x.ip} className={s.hitSubRow}>
                      <span>{by === "user" ? `/${x.cat || "(root)"}` : x.ip || "?"}</span>
                      {by === "cat" && (
                        <span className={cx(s.dim, s.hitUa)} title={x.ua}>
                          {x.ua || "-"}
                        </span>
                      )}
                      <span>{nf.format(x.n)} hit</span>
                      <span className={s.dim}>{ago(x.last)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default HitsPanel;
