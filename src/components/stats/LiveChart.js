import { useId, useMemo } from "react";
import s from "@/styles/stats.module.css";

const BUCKETS = 60;
const W = 600;
const H = 150;
const PAD = 14;

/** Titik → kurva halus (Catmull-Rom → Bézier). */
function smooth(pts) {
  if (pts.length < 2) return "";
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i],
      p1 = pts[i],
      p2 = pts[i + 1],
      p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

/** Gelombang kecil di permukaan (dua periode penuh agar bisa digeser mulus). */
function ripple(amp, period) {
  let d = `M0,0`;
  for (let x = 0; x <= W * 2 + period; x += 6) d += ` L${x},${(Math.sin((x / period) * Math.PI * 2) * amp).toFixed(2)}`;
  return d;
}

/** Grafik 60 detik: gelombang air. Permukaan = request/detik (biru-hijau sukses, merah error), garis = latensi rata-rata. */
function LiveChart({ events, now }) {
  const uid = useId().replace(/:/g, "");
  const { b, max, maxMs, total, errTotal } = useMemo(
    function () {
      const start = now - BUCKETS * 1000;
      const arr = Array.from({ length: BUCKETS }, () => ({ ok: 0, err: 0, ms: 0, n: 0 }));
      let t = 0,
        et = 0;
      for (const e of events) {
        if (e.ts < start || e.ts > now) continue;
        const i = Math.min(BUCKETS - 1, Math.floor((e.ts - start) / 1000));
        arr[i][e.status >= 400 ? "err" : "ok"] += 1;
        arr[i].ms += e.ms;
        arr[i].n += 1;
        t += 1;
        if (e.status >= 400) et += 1;
      }
      return {
        b: arr,
        max: Math.max(4, ...arr.map((x) => x.ok + x.err)),
        maxMs: Math.max(50, ...arr.map((x) => (x.n ? x.ms / x.n : 0))),
        total: t,
        errTotal: et,
      };
    },
    [events, now]
  );

  const bw = W / (BUCKETS - 1);
  const yOf = (v) => H - PAD / 2 - (v / max) * (H - PAD - 16);
  // rata-rata bergulir 3 titik agar permukaan terasa seperti air, bukan batang
  const roll = (key) =>
    b.map(function (_, i) {
      const a = [b[i - 1], b[i], b[i + 1]].filter(Boolean);
      return a.reduce((m, x) => m + (key === "all" ? x.ok + x.err : x[key]), 0) / a.length;
    });
  const all = roll("all");
  const errs = roll("err");
  const topPts = all.map((v, i) => [i * bw, yOf(v)]);
  const errPts = errs.map((v, i) => [i * bw, yOf(v)]);
  const topLine = smooth(topPts);
  const errLine = smooth(errPts);
  const area = (line, pts) => `${line} L${pts[pts.length - 1][0]},${H} L0,${H} Z`;
  const lat = b
    .map((x, i) => (x.n ? [i * bw, H - PAD / 2 - (x.ms / x.n / maxMs) * (H - PAD - 16)] : null))
    .filter(Boolean);
  const latLine = lat.length > 1 ? smooth(lat) : "";
  const lastY = topPts[topPts.length - 1][1];

  return (
    <div className={s.chartWrap}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className={s.chart}
        role="img"
        aria-label={`Request per detik, 60 detik terakhir: ${total} request, ${errTotal} error`}
      >
        <defs>
          <linearGradient id={`${uid}ok`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--a2)" stopOpacity=".85" />
            <stop offset="100%" stopColor="var(--ok)" stopOpacity=".12" />
          </linearGradient>
          <linearGradient id={`${uid}err`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--err)" stopOpacity=".95" />
            <stop offset="100%" stopColor="var(--err)" stopOpacity=".25" />
          </linearGradient>
          <clipPath id={`${uid}clip`}>
            <path d={area(topLine, topPts)} />
          </clipPath>
        </defs>
        {[0.25, 0.5, 0.75].map((t) => (
          <line key={t} x1="0" x2={W} y1={H * t} y2={H * t} className={s.grid} />
        ))}
        {/* gelombang belakang (bergeser pelan, memberi kedalaman) */}
        <g clipPath={`url(#${uid}clip)`}>
          <path d={area(topLine, topPts)} fill={`url(#${uid}ok)`} />
          <g transform={`translate(0 ${lastY + 6})`}>
            <g className={s.waveBack}>
              <path d={`${ripple(5, 150)} L${W * 2 + 150},${H} L0,${H} Z`} className={s.waveFillB} />
            </g>
          </g>
          <g transform={`translate(0 ${lastY + 12})`}>
            <g className={s.waveFront}>
              <path d={`${ripple(4, 100)} L${W * 2 + 100},${H} L0,${H} Z`} className={s.waveFillF} />
            </g>
          </g>
        </g>
        {errTotal > 0 && <path d={area(errLine, errPts)} fill={`url(#${uid}err)`} className={s.errWave} />}
        <path d={topLine} className={s.surface} fill="none" />
        {latLine && <path d={latLine} className={s.latLine} fill="none" />}
        <circle cx={W} cy={lastY} r="3.5" className={s.crest} />
      </svg>
      <div className={s.chartAxis}>
        <span>-60s</span>
        <span className={s.legend}>
          <i className={s.dotOk} /> sukses <i className={s.dotErr} /> error <i className={s.dotLat} /> latensi (maks{" "}
          {Math.round(maxMs)} ms)
        </span>
        <span>sekarang</span>
      </div>
    </div>
  );
}

export { LiveChart as default };
