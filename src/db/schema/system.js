const tables = [
  // Pemetaan ID pendek task-xxxxxx-nnnnnn → nilai asli (src/lib/encoder.js), kedaluwarsa 12 jam.
  `CREATE TABLE IF NOT EXISTS wd_uuid_mappings (
    uuid TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS wd_idx_uuid_mappings_created ON wd_uuid_mappings(created_at)`,
  // Log API (telemetri live-stats): body disimpan 1 hari, baris ringkas 32 hari (untuk hit bulanan).
  `CREATE TABLE IF NOT EXISTS wd_api_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    eid TEXT,
    path TEXT NOT NULL,
    method TEXT NOT NULL DEFAULT 'GET',
    status_code INTEGER NOT NULL,
    latency_ms INTEGER NOT NULL,
    is_success INTEGER NOT NULL,
    ip TEXT DEFAULT '127.0.0.1',
    query TEXT,
    ua TEXT,
    req_body TEXT,
    res_body TEXT,
    req_bytes INTEGER,
    res_bytes INTEGER,
    content_type TEXT,
    ts INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS wd_idx_api_logs_ts ON wd_api_logs(ts)`,
  `CREATE INDEX IF NOT EXISTS wd_idx_api_logs_eid ON wd_api_logs(eid)`,
  `CREATE INDEX IF NOT EXISTS wd_idx_api_logs_ip ON wd_api_logs(ip, ts)`,
  // Cache lokasi IP (GeoIP) 30 hari.
  `CREATE TABLE IF NOT EXISTS wd_ip_geo (
    ip TEXT PRIMARY KEY,
    country TEXT, region TEXT, city TEXT, isp TEXT,
    at INTEGER NOT NULL
  )`,
];
const purge = [
  `DELETE FROM wd_uuid_mappings WHERE created_at < (strftime('%s','now') * 1000) - 43200000`,
  `UPDATE wd_api_logs SET req_body = NULL, res_body = NULL, query = NULL WHERE ts < (strftime('%s','now') * 1000) - 86400000 AND (req_body IS NOT NULL OR res_body IS NOT NULL)`,
  `DELETE FROM wd_api_logs WHERE ts < (strftime('%s','now') * 1000) - 2764800000`,
  `DELETE FROM wd_ip_geo WHERE at < (strftime('%s','now') * 1000) - 2592000000`,
];

export { tables, purge };
