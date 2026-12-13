/** fetch JSON ke API internal. Melempar Error berisi pesan dari server bila status bukan 2xx. */
async function http(method, url, body) {
  const hasBody = body !== undefined;
  const r = await fetch(url, {
    method,
    headers: hasBody ? { "Content-Type": "application/json" } : undefined,
    body: hasBody ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const ct = r.headers.get("content-type") || "";
  const d = ct.includes("json")
    ? await r.json().catch(() => ({}))
    : { message: (await r.text().catch(() => "")).slice(0, 200) };
  if (!r.ok) throw new Error(d.message || d.error || `Gagal (${r.status})`);
  return d;
}

const qs = (o) =>
  new URLSearchParams(Object.entries(o || {}).filter(([, v]) => v !== undefined && v !== "" && v !== null)).toString();

export { http, qs };
