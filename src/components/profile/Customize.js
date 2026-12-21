import { useEffect, useState } from "react";
import Link from "next/link";
import { BANNERS, bannerCss, accentVars } from "@/lib/profileStyle";

const PREF_LABELS = [
  ["public", "Profil publik (bisa dibuka lewat /user/username)"],
  ["showEmail", "Tampilkan email"],
  ["showLinks", "Tampilkan tautan"],
  ["showBirthday", "Tampilkan tanggal lahir"],
  ["showJoined", "Tampilkan tanggal bergabung"],
];

function pick(p) {
  return {
    username: p.username || "",
    bio: p.bio || "",
    headline: p.headline || "",
    location: p.location || "",
    website: p.website || "",
    pronouns: p.pronouns || "",
    birthday: p.birthday || "",
    links: (p.links || []).map((l) => ({ ...l })),
    banner: p.banner || { kind: "gradient", c1: "#7c5cff", c2: "#22d3ee", angle: 135 },
    accent: p.accent || "",
    prefs: { ...p.prefs },
  };
}

/** Kartu kustomisasi profil: identitas, tautan, banner, aksen, privasi + pratinjau langsung. */
function Customize({ profile, busy, onSave, guest = false }) {
  const [f, setF] = useState(() => pick(profile));
  useEffect(() => setF(pick(profile)), [profile]);
  const set = (k, v) => setF((o) => ({ ...o, [k]: v }));
  const dirty = JSON.stringify(f) !== JSON.stringify(pick(profile));
  const b = f.banner;
  const row = { display: "grid", gap: 6 };
  const grid = { display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))" };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (dirty) onSave({ ...f, accent: f.accent || "" }, "Kustomisasi disimpan.");
      }}
      style={{ display: "grid", gap: 16, ...accentVars(f.accent) }}
    >
      <div
        aria-hidden
        style={{
          height: 84,
          borderRadius: "var(--r-m, 14px)",
          background: bannerCss(b),
          display: "flex",
          alignItems: "flex-end",
          padding: 12,
          color: "#fff",
          fontWeight: 700,
          textShadow: "0 1px 6px rgba(0,0,0,.5)",
        }}
      >
        {f.username ? `@${f.username}` : "pratinjau banner"}
        {f.headline ? ` · ${f.headline}` : ""}
      </div>

      <div style={grid}>
        {guest && (
          <div style={{ ...row, gridColumn: "1 / -1" }}>
            <label className="lbl" htmlFor="cz-bio">
              Bio
            </label>
            <textarea
              id="cz-bio"
              className="input"
              rows={3}
              maxLength={280}
              value={f.bio}
              onChange={(e) => set("bio", e.target.value)}
            />
          </div>
        )}
        {!guest && (
          <div style={row}>
            <label className="lbl" htmlFor="cz-user">
              Username
            </label>
            <input
              id="cz-user"
              className="input"
              maxLength={20}
              value={f.username}
              autoCapitalize="none"
              onChange={(e) => set("username", e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
              placeholder="huruf kecil, angka, _"
            />
          </div>
        )}
        <div style={row}>
          <label className="lbl" htmlFor="cz-head">
            Headline
          </label>
          <input
            id="cz-head"
            className="input"
            maxLength={80}
            value={f.headline}
            onChange={(e) => set("headline", e.target.value)}
            placeholder="Backend dev · Bandung"
          />
        </div>
        <div style={row}>
          <label className="lbl" htmlFor="cz-loc">
            Lokasi
          </label>
          <input
            id="cz-loc"
            className="input"
            maxLength={60}
            value={f.location}
            onChange={(e) => set("location", e.target.value)}
          />
        </div>
        <div style={row}>
          <label className="lbl" htmlFor="cz-pro">
            Kata ganti
          </label>
          <input
            id="cz-pro"
            className="input"
            maxLength={20}
            value={f.pronouns}
            onChange={(e) => set("pronouns", e.target.value)}
            placeholder="dia / mereka"
          />
        </div>
        <div style={row}>
          <label className="lbl" htmlFor="cz-web">
            Website
          </label>
          <input
            id="cz-web"
            className="input"
            type="url"
            maxLength={120}
            value={f.website}
            onChange={(e) => set("website", e.target.value)}
            placeholder="https://"
          />
        </div>
        {!guest && (
          <div style={row}>
            <label className="lbl" htmlFor="cz-bd">
              Tanggal lahir
            </label>
            <input
              id="cz-bd"
              className="input"
              type="date"
              value={f.birthday}
              max={new Date().toISOString().slice(0, 10)}
              onChange={(e) => set("birthday", e.target.value)}
            />
          </div>
        )}
      </div>

      <div style={row}>
        <span className="lbl">Tautan (maks 6)</span>
        {f.links.map((l, i) => (
          <div key={i} style={{ display: "flex", gap: 8 }}>
            <input
              className="input"
              style={{ flex: "0 0 32%", minWidth: 0 }}
              maxLength={24}
              placeholder="Label"
              value={l.label}
              onChange={(e) =>
                set(
                  "links",
                  f.links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x))
                )
              }
            />
            <input
              className="input"
              style={{ flex: 1, minWidth: 0 }}
              type="url"
              maxLength={200}
              placeholder="https://"
              value={l.url}
              onChange={(e) =>
                set(
                  "links",
                  f.links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x))
                )
              }
            />
            <button
              type="button"
              className="btn ghost"
              aria-label="Hapus tautan"
              onClick={() =>
                set(
                  "links",
                  f.links.filter((_, j) => j !== i)
                )
              }
            >
              ✕
            </button>
          </div>
        ))}
        {f.links.length < 6 && (
          <button
            type="button"
            className="btn ghost"
            onClick={() => set("links", [...f.links, { label: "", url: "" }])}
          >
            + Tambah tautan
          </button>
        )}
      </div>

      <div style={row}>
        <span className="lbl">Banner</span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {BANNERS.map((x) => (
            <button
              key={x.label}
              type="button"
              title={x.label}
              aria-label={`Banner ${x.label}`}
              onClick={() => set("banner", { kind: "gradient", c1: x.c1, c2: x.c2, angle: b.angle ?? 135 })}
              style={{
                width: 44,
                height: 30,
                borderRadius: 8,
                border:
                  b.c1 === x.c1 && b.c2 === x.c2 && b.kind === "gradient"
                    ? "2px solid var(--text)"
                    : "1px solid var(--border)",
                background: `linear-gradient(135deg, ${x.c1}, ${x.c2})`,
                cursor: "pointer",
              }}
            />
          ))}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
          <select
            className="input"
            style={{ width: "auto" }}
            value={b.kind}
            onChange={(e) => set("banner", { ...b, kind: e.target.value })}
          >
            <option value="gradient">Gradien</option>
            <option value="solid">Warna polos</option>
            <option value="image">Gambar (URL https)</option>
          </select>
          <input
            type="color"
            aria-label="Warna 1"
            value={b.c1}
            onChange={(e) => set("banner", { ...b, c1: e.target.value })}
          />
          {b.kind === "gradient" && (
            <>
              <input
                type="color"
                aria-label="Warna 2"
                value={b.c2}
                onChange={(e) => set("banner", { ...b, c2: e.target.value })}
              />
              <input
                type="range"
                min="0"
                max="360"
                aria-label="Sudut"
                value={b.angle ?? 135}
                onChange={(e) => set("banner", { ...b, angle: +e.target.value })}
              />
            </>
          )}
          {b.kind === "image" && (
            <input
              className="input"
              style={{ flex: 1, minWidth: 160 }}
              type="url"
              placeholder="https://…/banner.jpg"
              value={b.url || ""}
              onChange={(e) => set("banner", { ...b, url: e.target.value })}
            />
          )}
        </div>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
        <span className="lbl">Warna aksen profil</span>
        <input
          type="color"
          aria-label="Warna aksen"
          value={f.accent || "#7c5cff"}
          onChange={(e) => set("accent", e.target.value)}
        />
        {f.accent && (
          <button type="button" className="btn ghost" onClick={() => set("accent", "")}>
            Pakai warna tema
          </button>
        )}
      </div>

      {!guest && (
        <div style={row}>
          <span className="lbl">Privasi</span>
          {PREF_LABELS.map(([k, label]) => (
            <label key={k} style={{ display: "flex", gap: 10, alignItems: "center", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={!!f.prefs[k]}
                onChange={(e) => set("prefs", { ...f.prefs, [k]: e.target.checked })}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
        <button className="btn primary" type="submit" disabled={!dirty || busy === "custom"}>
          {busy === "custom" ? "Menyimpan…" : "Simpan kustomisasi"}
        </button>
        {!guest && profile.username && profile.prefs?.public !== false && (
          <Link className="btn ghost" href={`/user/${profile.username}`} target="_blank">
            Lihat profil publik ↗
          </Link>
        )}
      </div>
    </form>
  );
}

export { Customize as default };
