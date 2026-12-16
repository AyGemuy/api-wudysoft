import { useCallback, useEffect, useState } from "react";

/** Kotak verifikasi matematika. `reload` (angka) naik → soal diganti. `onChange({ token, answer })`. */
function MathCheck({ onChange, reload = 0, disabled }) {
  const [q, setQ] = useState(null);
  const [token, setToken] = useState("");
  const [ans, setAns] = useState("");
  const [err, setErr] = useState(false);

  const load = useCallback(
    async function () {
      setErr(false);
      setAns("");
      setToken("");
      try {
        const r = await fetch("/api/auth/captcha", { cache: "no-store" });
        const d = await r.json();
        if (!d?.ok) throw new Error("x");
        setQ(d.q);
        setToken(d.token);
        onChange?.({ token: d.token, answer: "" });
      } catch {
        setQ(null);
        setErr(true);
        onChange?.({ token: "", answer: "" });
      }
    },
    [onChange]
  );

  useEffect(
    function () {
      load();
    },
    [reload] // eslint-disable-line react-hooks/exhaustive-deps
  );

  return (
    <div className="mathcheck" style={{ display: "grid", gap: 6 }}>
      <label className="hint" htmlFor="mathcheck-ans" style={{ display: "flex", justifyContent: "space-between" }}>
        <span>Verifikasi: berapa hasil dari</span>
        <button
          type="button"
          className="btn ghost"
          onClick={load}
          disabled={disabled}
          aria-label="Ganti soal"
          style={{ padding: "0 8px", minHeight: 0 }}
        >
          ↻
        </button>
      </label>
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <b
          style={{
            flex: "0 0 auto",
            padding: "8px 14px",
            borderRadius: "var(--r-input, 12px)",
            background: "color-mix(in srgb, var(--a1) 14%, var(--surface))",
            border: "1px solid var(--border)",
            fontVariantNumeric: "tabular-nums",
            letterSpacing: ".04em",
            userSelect: "none",
          }}
        >
          {q ? `${q} = ?` : err ? "gagal memuat" : "…"}
        </b>
        <input
          id="mathcheck-ans"
          className="input"
          inputMode="numeric"
          autoComplete="off"
          placeholder="Jawaban"
          value={ans}
          disabled={disabled || !token}
          onChange={function (e) {
            const v = e.target.value.replace(/[^\d-]/g, "").slice(0, 6);
            setAns(v);
            onChange?.({ token, answer: v });
          }}
          style={{ flex: 1, minWidth: 0 }}
        />
      </div>
    </div>
  );
}

export { MathCheck as default };
