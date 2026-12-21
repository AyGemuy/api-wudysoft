import Link from "next/link";
import Seo from "@/components/Seo";
import { bannerCss, accentVars } from "@/lib/profileStyle";
import * as users from "@/db/repos/users";
import * as db from "@/db";
import * as usr from "@/lib/users";

export async function getServerSideProps({ params, res }) {
  const u = String(params.username || "").toLowerCase();
  if (!/^[a-z0-9_]{3,20}$/.test(u)) return { notFound: true };
  await db.open();
  const doc = await users.byUsername(u);
  if (!doc || doc.prefs?.public === false) return { notFound: true };
  res.setHeader("Cache-Control", "public, s-maxage=30, stale-while-revalidate=120");
  return { props: { p: JSON.parse(JSON.stringify(usr.pubProfile(doc))) } };
}

function Public({ p }) {
  const host = (u) => {
    try {
      return new URL(u).host.replace(/^www\./, "");
    } catch {
      return "";
    }
  };
  const chips = [
    p.location,
    p.pronouns,
    p.role && p.role !== "user" ? p.role : "",
    p.links?.[0]?.label || host(p.website),
    p.joinedAt ? `Sejak ${new Date(p.joinedAt).toLocaleDateString("id-ID", { month: "short", year: "numeric" })}` : "",
  ]
    .filter(Boolean)
    .slice(0, 4)
    .join(",");
  const age = p.joinedAt ? new Date(p.joinedAt).toLocaleDateString("id-ID", { dateStyle: "long" }) : "";
  return (
    <div className="pf-page" style={{ maxWidth: 720, margin: "0 auto", padding: "16px", ...accentVars(p.accent) }}>
      <Seo
        title={`${p.name} (@${p.username})`}
        description={p.headline || p.bio || `Profil ${p.name} di Wudysoft`}
        path={`/user/${p.username}`}
        label={`PROFIL · @${p.username}`.toUpperCase()}
        chips={chips}
        og={{
          cmd: `/api/user/${p.username}`,
          json: `{ "ok": true, "user": "${p.username}" }`,
          ini: (p.name || p.username || "U").trim()[0],
          c1: p.banner?.c1 || p.accent,
          c2: p.banner?.kind === "gradient" ? p.banner?.c2 : p.accent || p.banner?.c1,
          seed: `/user/${p.username}`,
        }}
      />
      <section className="glass card kc pf-card" style={{ overflow: "hidden", padding: 0 }}>
        <div aria-hidden style={{ height: 130, background: bannerCss(p.banner) }} />
        <div style={{ padding: "0 20px 22px", display: "grid", gap: 10 }}>
          <div
            style={{
              marginTop: -44,
              width: 88,
              height: 88,
              borderRadius: "50%",
              overflow: "hidden",
              border: "4px solid var(--surface)",
              background: "var(--surface-2)",
              display: "grid",
              placeItems: "center",
              fontSize: 34,
              fontWeight: 700,
            }}
          >
            {p.image ? (
              <img
                src={p.image}
                alt=""
                referrerPolicy="no-referrer"
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : (
              (p.name || "U")[0].toUpperCase()
            )}
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: "1.5rem" }}>
              {p.name} {p.pronouns && <small style={{ opacity: 0.6, fontWeight: 400 }}>({p.pronouns})</small>}
            </h1>
            <div style={{ opacity: 0.7 }}>
              @{p.username}
              {p.role && p.role !== "user" ? ` · ${p.role}` : ""}
            </div>
          </div>
          {p.headline && <p style={{ margin: 0, fontWeight: 600 }}>{p.headline}</p>}
          {p.bio && <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{p.bio}</p>}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, opacity: 0.85, fontSize: ".9rem" }}>
            {p.location && <span className="badge">📍 {p.location}</span>}
            {age && <span className="badge">Bergabung {age}</span>}
            {p.birthday && <span className="badge">🎂 {p.birthday}</span>}
            {p.email && <span className="badge">{p.email}</span>}
          </div>
          {(p.website || p.links.length > 0) && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {p.website && (
                <a className="btn ghost" href={p.website} target="_blank" rel="noopener noreferrer nofollow">
                  Website ↗
                </a>
              )}
              {p.links.map((l) => (
                <a key={l.url} className="btn ghost" href={l.url} target="_blank" rel="noopener noreferrer nofollow">
                  {l.label} ↗
                </a>
              ))}
            </div>
          )}
        </div>
      </section>
      <p style={{ textAlign: "center", opacity: 0.6 }}>
        <Link href="/">← Beranda</Link>
      </p>
    </div>
  );
}

export default Public;
