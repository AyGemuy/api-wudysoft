/**
 * Sumber data Live Stats (server-only). Database (Turso/lokal) adalah sumber kebenaran; memori proses hanya
 * menambah event yang belum sempat tersimpan.
 */
import * as logs from "@/db/repos/logs";
import * as db from "@/db";
import * as log from "@/server/log";

function withTimeout(p, ms = 3000) {
  let t;
  const guarded = Promise.resolve(p);
  const timer = new Promise((_, rej) => {
    t = setTimeout(() => rej(new Error("timeout")), ms);
    if (t.unref) t.unref();
  });
  return Promise.race([guarded, timer]).finally(() => {
    clearTimeout(t);
    guarded.catch(() => {});
  });
}

function merge(lists, limit) {
  const seen = new Map();
  for (const list of lists) for (const e of list) if (!seen.has(e.id)) seen.set(e.id, e);
  return [...seen.values()].sort((a, b) => b.ts - a.ts).slice(0, limit);
}

let cache = { at: 0, value: null };

async function dbCounters() {
  if (cache.value && Date.now() - cache.at < 4000) return cache.value;
  const rows = await withTimeout(logs.byClass());
  const by = { "2xx": 0, "3xx": 0, "4xx": 0, "5xx": 0 };
  let total = 0,
    sumMs = 0;
  for (const r of rows) {
    total += r.n;
    sumMs += r.ms || 0;
    if (by[`${r.k}xx`] !== undefined) by[`${r.k}xx`] += r.n;
  }
  const value = { total, sumMs, byClass: by };
  cache = { at: Date.now(), value };
  return value;
}

const invalidateCounters = () => {
  cache = { at: 0, value: null };
};

async function liveSnapshot({ after = 0, limit = 150 } = {}) {
  const mem = after ? log.snapshot(300).filter((e) => e.ts >= after) : log.snapshot(limit);
  const unsaved = log.pending().filter((e) => !after || e.ts >= after);
  let dbEvents = [];
  let source = "memory";
  let counters = log.counters();

  try {
    await withTimeout(db.open(), 3000);
    dbEvents = await withTimeout(logs.recent(after ? 300 : limit, after));
    const agg = await dbCounters();

    const queued = unsaved.filter((e) => !dbEvents.some((d) => d.id === e.id));
    let total = agg.total,
      sumMs = agg.sumMs;
    const by = { ...agg.byClass };
    for (const e of queued) {
      total += 1;
      sumMs += e.ms;
      const k = `${Math.floor(e.status / 100)}xx`;
      if (by[k] !== undefined) by[k] += 1;
    }
    counters = {
      source: "db",
      windowLabel: "7 hari terakhir",
      total,
      errors: by["4xx"] + by["5xx"],
      avgMs: total ? Math.round(sumMs / total) : 0,
      byClass: by,
      lastSeq: log.counters().lastSeq,
    };
    source = "db";
  } catch {
    counters = { ...log.counters(), source: "memory", windowLabel: "sejak instance menyala" };
  }

  const events = merge([dbEvents, mem, unsaved], after ? 300 : limit);
  return { events, counters, source };
}

export { liveSnapshot, invalidateCounters };
