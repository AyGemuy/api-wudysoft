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
const nid = () => {
  seq = (seq + 1) & 0xffffff;
  return (
    Math.floor(Date.now() / 1000)
      .toString(16)
      .padStart(8, "0") +
    randomBytes(5).toString("hex") +
    seq.toString(16).padStart(6, "0")
  );
};
const isId = (v) => typeof v === "string" && /^[0-9a-f]{24}$/i.test(v);
const now = () => Date.now();
const dt = (n) => (n == null ? null : new Date(Number(n)));
const ms = (d) => (d == null ? null : new Date(d).getTime());
const js = (v) => JSON.stringify(v ?? null);
const pj = (s, d = null) => {
  if (s == null || s === "") return d;
  try {
    return JSON.parse(s);
  } catch {
    return d;
  }
};
const esc = (s) => String(s).replace(/[\\%_]/g, "\\$&");

/* ---------------- driver ---------------- */
// Driver seragam: { all(sql,args) → rows[], run(sql,args) → changes, batch([[sql,args]]) → rows[][], close() }.
const rowsOf = (rs) => {
  const cols = rs.columns;
  return rs.rows.map((r) => {
    const o = {};
    for (let i = 0; i < cols.length; i++) o[cols[i]] = r[i] instanceof ArrayBuffer ? Buffer.from(r[i]) : r[i];
    return o;
  });
};

/** Turso/libSQL jarak jauh lewat HTTP (tanpa binary native). */
async function remote(url, authToken) {
  const c = (await import("@libsql/client/web")).createClient({ url, authToken });
  return {
    all: async (sql, args) => rowsOf(await c.execute({ sql, args })),
    run: async (sql, args) => (await c.execute({ sql, args })).rowsAffected,
    batch: async (list) =>
      (
        await c.batch(
          list.map(([sql, args = []]) => ({ sql, args })),
          "write"
        )
      ).map(rowsOf),
    close: () => c.close(),
  };
}

const arg = (v) => (v === undefined ? null : typeof v === "boolean" ? +v : v);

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
  const prep = (sql) => {
    let st = cache.get(sql);
    if (!st) {
      if (cache.size >= 256) cache.delete(cache.keys().next().value);
      st = h.prepare(sql);
      cache.set(sql, st);
    }
    return st;
  };
  const exe = (sql, args = []) => {
    const st = prep(sql),
      a = args.map(arg);
    return st.reader ? { rows: st.all(a), changes: 0 } : { rows: [], changes: st.run(a).changes };
  };
  const tr = h.transaction((list) => list.map(([sql, args]) => exe(sql, args).rows));
  return {
    all: async (sql, args) => exe(sql, args).rows,
    run: async (sql, args) => exe(sql, args).changes,
    batch: async (list) => tr(list),
    close: () => h.close(),
  };
}

const cfgDb = () => {
  const t = cfg.turso || {};
  return {
    url: String(t.url || "").trim(),
    token: String(t.token || "").trim(),
    file: String(t.fallback || "./.data/wudysoft.db").trim(),
  };
};
const isLocalUrl = (u) => /^(file:|:memory:)/.test(u);
const filePath = (u) => (u === ":memory:" ? u : u.replace(/^file:/, ""));

const withTimeout = (p, t) => {
  let id;
  return Promise.race([
    p,
    new Promise((_, rj) => {
      id = setTimeout(() => rj(new Error("timeout buka database")), t);
    }),
  ]).finally(() => clearTimeout(id));
};

const boot = async (drv) => {
  await drv.batch(sch.ddl.map((sql) => [sql, []]));
  return drv;
};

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
    .catch((e) => {
      S.bad = Date.now();
      throw e;
    })
    .finally(() => {
      S.ready = null;
    });
  await S.ready;
  return S.c;
}

/** "turso" | "local" | "" (belum terbuka). */
const mode = () => S.mode;
const ok = () => Boolean(S.c);

/** Bersihkan data kedaluwarsa (pengganti TTL index) & coba kembali Turso bila sedang di lokal. */
function sweep() {
  const t = Date.now();
  if (t - S.purged >= PURGE_MS) {
    S.purged = t;
    S.c.batch(sch.purge.map((sql) => [sql, []])).catch(() => {});
  }
  if (S.mode === "local" && !isLocalUrl(cfgDb().url) && t - S.probe >= PROBE_MS) {
    S.probe = t;
    openRemote().then(
      (c) => {
        const old = S.c;
        S.c = c;
        S.mode = "turso";
        try {
          old.close();
        } catch {}
        console.log("[DB] Turso pulih");
      },
      () => {}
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
const all = (sql, args = []) => go((c) => c.all(sql, args));
/** SELECT → satu objek atau null. */
const one = async (sql, args = []) => (await all(sql, args))[0] ?? null;
/** INSERT/UPDATE/DELETE → { changes }. Pernyataan ber-RETURNING dibaca lewat all(). */
const exec = async (sql, args = []) => ({ changes: await go((c) => c.run(sql, args)) });
/** Transaksi: tx([[sql, args], ...]) → array hasil per pernyataan. */
const tx = (list) => go((c) => c.batch(list));
/** Tutup koneksi (tes/skrip). */
const close = async () => {
  try {
    S.c?.close();
  } finally {
    S.c = null;
    S.mode = "";
    S.ready = null;
  }
};

export { open, all, one, exec, tx, close, mode, ok, nid, isId, now, dt, ms, js, pj, esc };
