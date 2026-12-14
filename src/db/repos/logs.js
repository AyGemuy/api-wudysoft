/** Log API (telemetri live-stats), disimpan 7 hari. */
import * as d from "../client.js";

const COLS =
  "eid,path,method,status_code,latency_ms,is_success,ip,query,ua,req_body,res_body,req_bytes,res_bytes,content_type,ts";

/** Sisipkan banyak event: satu pernyataan multi-baris per ≤50 event, semuanya satu transaksi. */
function addMany(evs) {
  const stmts = [];
  for (let i = 0; i < evs.length; i += 50) {
    const part = evs.slice(i, i + 50);
    const args = [];
    for (const e of part)
      args.push(
        e.id,
        e.path,
        e.method,
        e.status,
        e.ms,
        +(e.status < 400),
        e.ip,
        JSON.stringify(e.query),
        e.ua,
        e.req.body,
        e.res.body,
        e.req.bytes,
        e.res.bytes,
        e.res.contentType,
        e.ts
      );
    stmts.push([
      `INSERT INTO wd_api_logs (${COLS}) VALUES ${part
        .map(function () {
          return "(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)";
        })
        .join(",")}`,
      args,
    ]);
  }
  return d.tx(stmts);
}

function ev(r) {
  return {
    id: r.eid || String(r.id),
    seq: 0,
    ts: r.ts,
    method: r.method || "GET",
    path: r.path || "/",
    query: d.pj(r.query, {}),
    status: r.status_code,
    ms: r.latency_ms,
    ip: r.ip || "127.0.0.1",
    ua: r.ua || "",
    req: { bytes: r.req_bytes || 0, contentType: "", headers: {}, body: r.req_body || "" },
    res: {
      bytes: r.res_bytes || 0,
      contentType: r.content_type || "",
      headers: {},
      body: r.res_body || "",
      truncated: false,
    },
  };
}

/** Event terbaru (opsional sejak `after` ms). */
async function recent(limit, after = 0) {
  return (
    await d.all(
      `SELECT id,${COLS} FROM wd_api_logs ${after ? "WHERE ts >= ?" : ""} ORDER BY ts DESC LIMIT ?`,
      after ? [after, limit] : [limit]
    )
  ).map(ev);
}

/** Ringkasan per kelas status: [{ k: 2..5, n, ms }]. */
function byClass() {
  return d.all("SELECT status_code / 100 AS k, COUNT(*) AS n, SUM(latency_ms) AS ms FROM wd_api_logs GROUP BY k");
}

/** { total, ok, avg } untuk halaman stats. */
async function sum() {
  const r = await d.one(
    "SELECT COUNT(*) AS total, COALESCE(SUM(is_success),0) AS ok, COALESCE(AVG(latency_ms),0) AS avg FROM wd_api_logs"
  );
  return { total: r.total, ok: r.ok, avg: Math.round(r.avg) };
}

/** 10 log terakhir untuk tabel ringkas. */
function last(n = 10) {
  return d.all(
    "SELECT id,path,method,status_code,latency_ms,is_success,ip,ts FROM wd_api_logs ORDER BY ts DESC LIMIT ?",
    [n]
  );
}

function clear() {
  return d.exec("DELETE FROM wd_api_logs");
}

// Kategori = segmen pertama setelah /api/ (mis. /api/ai/chat → "ai").
const CAT =
  "CASE WHEN instr(substr(path,6),'/') > 0 THEN substr(path,6,instr(substr(path,6),'/')-1) ELSE substr(path,6) END";

/** Ringkasan hit sejak `since` (ms): total, pengguna unik. */
async function hitTotal(since) {
  const r = await d.one(
    "SELECT COUNT(*) AS n, COUNT(DISTINCT ip) AS u, COALESCE(SUM(is_success=0),0) AS err FROM wd_api_logs WHERE ts >= ?",
    [since]
  );
  return { hits: r.n, users: r.u, errors: r.err };
}

/** Hit per pengguna (IP) — UA terbaru ikut dibawa. */
function hitUsers(since, limit = 50) {
  return d.all(
    `SELECT ip, ua, COUNT(*) AS n, MAX(ts) AS last, COALESCE(SUM(is_success=0),0) AS err,
            CAST(AVG(latency_ms) AS INTEGER) AS ms, COUNT(DISTINCT path) AS paths
     FROM wd_api_logs WHERE ts >= ? GROUP BY ip ORDER BY n DESC LIMIT ?`,
    [since, limit]
  );
}

/** Hit per kategori. */
function hitCats(since, limit = 50) {
  return d.all(
    `SELECT ${CAT} AS cat, COUNT(*) AS n, COALESCE(SUM(is_success=0),0) AS err, CAST(AVG(latency_ms) AS INTEGER) AS ms,
            COUNT(DISTINCT ip) AS users, MAX(ts) AS last
     FROM wd_api_logs WHERE ts >= ? GROUP BY cat ORDER BY n DESC LIMIT ?`,
    [since, limit]
  );
}

/** Rincian silang: kategori milik satu IP, atau pengguna milik satu kategori. */
function hitCross({ ip, cat }, since, limit = 30) {
  return ip
    ? d.all(
        `SELECT ${CAT} AS cat, COUNT(*) AS n, MAX(ts) AS last FROM wd_api_logs WHERE ts >= ? AND ip = ? GROUP BY cat ORDER BY n DESC LIMIT ?`,
        [since, ip, limit]
      )
    : d.all(
        `SELECT ip, ua, COUNT(*) AS n, MAX(ts) AS last FROM wd_api_logs WHERE ts >= ? AND ${CAT} = ? GROUP BY ip ORDER BY n DESC LIMIT ?`,
        [since, cat, limit]
      );
}

export { addMany, recent, byClass, sum, last, clear, hitTotal, hitUsers, hitCats, hitCross };
