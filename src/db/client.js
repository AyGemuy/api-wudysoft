/**
 * Koneksi database: Turso (libSQL) sebagai utama, SQLite file lokal sebagai cadangan.
 *
 * - `libsql://` / `https://` → klien web (HTTP, tanpa binary native, hemat memori, cocok serverless).
 * - `file:` / `:memory:`     → better-sqlite3 (SQLite lokal, sinkron, WAL, statement cache).
 * Bila Turso tak terjangkau (saat buka atau di tengah jalan karena jaringan), semua kueri otomatis
 * beralih ke berkas lokal `turso.fallback` (default ./.data/wudysoft.db) dan Turso dicoba lagi berkala.
 * Satu klien per proses (globalThis), tanpa cache hasil kueri → memori stabil.
 */
import * as cfg from "../config/api.js";
import * as sch from "./schema/index.js";
import { randomBytes } from "node:crypto";

const g = globalThis;
const S = g.__wsDb || (g.__wsDb = { c: null, mode: "", ready: null, bad: 0, purged: 0, probe: 0 });

const BAD_MS = 5000; // jeda setelah gagal buka
const PURGE_MS = 60_000; // interval bersih-bersih data kedaluwarsa
const PROBE_MS = 120_000; // interval mencoba kembali Turso saat mode lokal
const OPEN_TIMEOUT = 6000;

/* ---------------- id & nilai ---------------- */
let seq = randomBytes(3).readUIntBE(0, 3);
/** ID 24 hex berprefiks waktu (bentuk & urutan seperti ObjectId). */
function nid() {
  seq = (seq + 1) & 0xffffff;
  return (
    Math.floor(Date.now() / 1000)
      .toString(16)
      .padStart(8, "0") +
    randomBytes(5).toString("hex") +
    seq.toString(16).padStart(6, "0")
  );
}
function isId(v) {
  return typeof v === "string" && /^[0-9a-f]{24}$/i.test(v);
}
function now() {
  return Date.now();
}
function dt(n) {
  return n == null ? null : new Date(Number(n));
}
function ms(d) {
  return d == null ? null : new Date(d).getTime();
}
function js(v) {
  return JSON.stringify(v ?? null);
}
function pj(s, d = null) {
  if (s == null || s === "") return d;
  try {
    return JSON.parse(s);
  } catch {
    return d;
  }
}
function esc(s) {
  return String(s).replace(/[\\%_]/g, "\\$&");
}

/* ---------------- driver ---------------- */
// Driver seragam: { all(sql,args) → rows[], run(sql,args) → changes, batch([[sql,args]]) → rows[][], close() }.
function rowsOf(rs) {
  const cols = rs.columns;
  return rs.rows.map(function (r) {
    const o = {};
    for (let i = 0; i < cols.length; i++) o[cols[i]] = r[i] instanceof ArrayBuffer ? Buffer.from(r[i]) : r[i];
    return o;
  });
}

/** Turso/libSQL jarak jauh lewat HTTP (tanpa binary native). */
async function remote(url, authToken) {
  const c = (await import("@libsql/client/web")).createClient({ url, authToken });
  return {
    async all(sql, args) {
      return rowsOf(await c.execute({ sql, args }));
    },
    async run(sql, args) {
      return (await c.execute({ sql, args })).rowsAffected;
    },
    async batch(list) {
      return (
        await c.batch(
          list.map(function ([sql, args = []]) {
            return { sql, args };
          }),
          "write"
        )
      ).map(rowsOf);
    },
    close() {
      return c.close();
    },
  };
}

function arg(v) {
  return v === undefined ? null : typeof v === "boolean" ? +v : v;
}

/** SQLite lokal lewat better-sqlite3: sinkron, WAL, prepared statement di-cache (maks 256). */
async function local(file) {
  const Sqlite = (await import(/* webpackIgnore: true */ "better-sqlite3")).default;
  if (file !== ":memory:") {
    const { mkdirSync } = await import("node:fs");
    const { dirname } = await import("node:path");
    mkdirSync(dirname(file) || ".", { recursive: true });
  }
  const h = new Sqlite(file);
  h.pragma("journal_mode = WAL");
  h.pragma("synchronous = NORMAL");
  h.pragma("temp_store = MEMORY");
  h.pragma("foreign_keys = ON");
  const cache = new Map();
  function prep(sql) {
    let st = cache.get(sql);
    if (!st) {
      if (cache.size >= 256) cache.delete(cache.keys().next().value);
      st = h.prepare(sql);
      cache.set(sql, st);
    }
    return st;
  }
  function exe(sql, args = []) {
    const st = prep(sql),
      a = args.map(arg);
    return st.reader ? { rows: st.all(a), changes: 0 } : { rows: [], changes: st.run(a).changes };
  }
  const tr = h.transaction(function (list) {
    return list.map(function ([sql, args]) {
      return exe(sql, args).rows;
    });
  });
  return {
    async all(sql, args) {
      return exe(sql, args).rows;
    },
    async run(sql, args) {
      return exe(sql, args).changes;
    },
    async batch(list) {
      return tr(list);
    },
    close() {
      return h.close();
    },
  };
}

function cfgDb() {
  const t = cfg.turso || {};
  return {
    url: String(t.url || "").trim(),
    token: String(t.token || "").trim(),
    file: String(t.fallback || "./.data/wudysoft.db").trim(),
  };
}
function isLocalUrl(u) {
  return /^(file:|:memory:)/.test(u);
}
function filePath(u) {
  return u === ":memory:" ? u : u.replace(/^file:/, "");
}

function withTimeout(p, t) {
  let id;
  return Promise.race([
    p,
    new Promise(function (_, rj) {
      id = setTimeout(function () {
        return rj(new Error("timeout buka database"));
      }, t);
    }),
  ]).finally(function () {
    return clearTimeout(id);
  });
}

/** Pastikan skema `wd_*` terbaru (versi dicatat di wd_meta; tidak menyentuh tabel lain). */
async function boot(drv) {
  await drv.run(sch.metaDdl, []);
  const cur = await drv.all(`SELECT value FROM ${sch.META} WHERE key = 'schema_version'`, []);
  let have = Number(cur[0]?.value || 0);
  if (have >= sch.VERSION) return drv;
  for (const m of sch.migrations) {
    if (m.v <= have) continue;
    await drv.batch([
      ...m.sql.map(function (sql) {
        return [sql, []];
      }),
      [`INSERT OR REPLACE INTO ${sch.META} (key, value) VALUES ('schema_version', ?)`, [String(m.v)]],
    ]);
    have = m.v;
  }
  await drv.batch([
    [`INSERT OR REPLACE INTO ${sch.META} (key, value) VALUES ('schema_version', ?)`, [String(sch.VERSION)]],
    [`INSERT OR IGNORE INTO ${sch.META} (key, value) VALUES ('app', 'wudysoft-api')`, []],
    [`INSERT OR IGNORE INTO ${sch.META} (key, value) VALUES ('created_at', ?)`, [String(Date.now())]],
  ]);
  return drv;
}

async function openRemote() {
  const { url, token } = cfgDb();
  if (!url) throw new Error("turso.url kosong");
  const drv = await remote(url, token);
  try {
    await withTimeout(boot(drv), OPEN_TIMEOUT);
  } catch (e) {
    try {
      drv.close();
    } catch {}
    throw e;
  }
  return drv;
}

async function openLocal(url) {
  return boot(await local(filePath(url || cfgDb().file)));
}

async function start() {
  const { url } = cfgDb();
  if (isLocalUrl(url)) {
    S.c = await openLocal(url);
    S.mode = "local";
    return;
  }
  try {
    S.c = await openRemote();
    S.mode = "turso";
    console.log("[DB] Turso terhubung");
  } catch (e) {
    console.warn(`[DB] Turso gagal (${e?.message}); memakai SQLite lokal`);
    S.c = await openLocal();
    S.mode = "local";
    S.probe = Date.now();
  }
}

/** Buka koneksi (sekali) + skema idempoten. Pengganti connectMongo(). Mengembalikan klien libSQL. */
async function open() {
  if (S.c) {
    sweep();
    return S.c;
  }
  if (S.bad && Date.now() - S.bad < BAD_MS) throw new Error("Database tidak tersedia (mencoba lagi sebentar lagi)");
  S.ready ||= start()
    .catch(function (e) {
      S.bad = Date.now();
      throw e;
    })
    .finally(function () {
      S.ready = null;
    });
  await S.ready;
  return S.c;
}

/** "turso" | "local" | "" (belum terbuka). */
function mode() {
  return S.mode;
}
function ok() {
  return Boolean(S.c);
}

/** Bersihkan data kedaluwarsa (pengganti TTL index) & coba kembali Turso bila sedang di lokal. */
function sweep() {
  const t = Date.now();
  if (t - S.purged >= PURGE_MS) {
    S.purged = t;
    S.c
      .batch(
        sch.purge.map(function (sql) {
          return [sql, []];
        })
      )
      .catch(function () {});
  }
  if (S.mode === "local" && !isLocalUrl(cfgDb().url) && t - S.probe >= PROBE_MS) {
    S.probe = t;
    openRemote().then(
      function (c) {
        const old = S.c;
        S.c = c;
        S.mode = "turso";
        try {
          old.close();
        } catch {}
        console.log("[DB] Turso pulih");
      },
      function () {}
    );
  }
}

const NET = /fetch failed|ECONN|ENOTFOUND|ETIMEDOUT|EAI_AGAIN|timeout|socket|network|SERVER_ERROR|5\d\d/i;
async function failover(e) {
  if (S.mode !== "turso" || !NET.test(String(e?.message || e))) throw e;
  console.warn(`[DB] Turso putus (${e.message}); beralih ke lokal`);
  const old = S.c;
  S.c = await openLocal();
  S.mode = "local";
  S.probe = Date.now();
  try {
    old.close();
  } catch {}
}

async function go(fn) {
  await open();
  try {
    return await fn(S.c);
  } catch (e) {
    await failover(e);
    return fn(S.c);
  }
}

/** SELECT → array objek. */
function all(sql, args = []) {
  return go(function (c) {
    return c.all(sql, args);
  });
}
/** SELECT → satu objek atau null. */
async function one(sql, args = []) {
  return (await all(sql, args))[0] ?? null;
}
/** INSERT/UPDATE/DELETE → { changes }. Pernyataan ber-RETURNING dibaca lewat all(). */
async function exec(sql, args = []) {
  return {
    changes: await go(function (c) {
      return c.run(sql, args);
    }),
  };
}
/** Transaksi: tx([[sql, args], ...]) → array hasil per pernyataan. */
function tx(list) {
  return go(function (c) {
    return c.batch(list);
  });
}
/** Tutup koneksi (tes/skrip). */
async function close() {
  try {
    S.c?.close();
  } finally {
    S.c = null;
    S.mode = "";
    S.ready = null;
  }
}

export { open, all, one, exec, tx, close, mode, ok, nid, isId, now, dt, ms, js, pj, esc };
