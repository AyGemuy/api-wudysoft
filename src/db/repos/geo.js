/** Cache lokasi IP (GeoIP), berlaku 30 hari. */
import * as d from "../client.js";

const TTL = 30 * 86400_000;

/** Map ip → { country, region, city, isp } untuk IP yang sudah ada di cache. */
async function many(ips) {
  const out = new Map();
  if (!ips.length) return out;
  const rows = await d.all(
    `SELECT * FROM wd_ip_geo WHERE at > ? AND ip IN (${ips
      .map(function () {
        return "?";
      })
      .join(",")})`,
    [d.now() - TTL, ...ips]
  );
  for (const r of rows) out.set(r.ip, { country: r.country, region: r.region, city: r.city, isp: r.isp });
  return out;
}

function put(ip, g) {
  return d.exec("INSERT OR REPLACE INTO wd_ip_geo (ip,country,region,city,isp,at) VALUES (?,?,?,?,?,?)", [
    ip,
    g.country ?? null,
    g.region ?? null,
    g.city ?? null,
    g.isp ?? null,
    d.now(),
  ]);
}

export { many, put };
