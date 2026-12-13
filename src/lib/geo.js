/** Lokasi IP: cache database dulu, sisanya (maks 12 per panggilan) ditanyakan ke ipwhois.app lalu disimpan. */
import * as geo from "@/db/repos/geo";

const PRIVATE = /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|::1$|fc|fd|fe80)/i;
const LOCAL = { country: "Lokal", region: "", city: "", isp: "" };
const MAX_LOOKUP = 12;

async function fetchOne(ip) {
  try {
    const r = await fetch(`https://ipwhois.app/json/${encodeURIComponent(ip)}?lang=en`, {
      signal: AbortSignal.timeout(2500),
    });
    const j = await r.json();
    if (j?.success === false) return null;
    return { country: j.country || "", region: j.region || "", city: j.city || "", isp: j.isp || "" };
  } catch {
    return null;
  }
}

/** Map ip → { country, region, city, isp } (null bila belum diketahui). */
async function resolve(ips) {
  const list = [...new Set(ips.filter(Boolean))];
  const out = new Map();
  const pub = [];
  for (const ip of list) PRIVATE.test(ip) ? out.set(ip, LOCAL) : pub.push(ip);
  const cached = await geo.many(pub);
  for (const [ip, g] of cached) out.set(ip, g);
  const miss = pub.filter((ip) => !cached.has(ip)).slice(0, MAX_LOOKUP);
  await Promise.all(
    miss.map(async (ip) => {
      const g = await fetchOne(ip);
      if (g) {
        out.set(ip, g);
        await geo.put(ip, g).catch(() => {});
      }
    })
  );
  return out;
}

export { resolve };
