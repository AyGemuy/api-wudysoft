/**
 * Logger proses API: level + tag + durasi, dan `step()` untuk membungkus langkah async dengan try/catch.
 *   const log = logger("iask");
 *   const hasil = await log.step("ambil data", () => ambil());   // ▶ mulai, ✔ selesai (ms), ✖ gagal (dilempar ulang)
 * Level diatur di src/config/api.js (LOG_LEVEL).
 */
import * as cfg from "../../config/api.js";

const LV = { debug: 10, info: 20, warn: 30, error: 40, silent: 99 };
const min = LV[cfg.LOG_LEVEL] ?? LV.info;

function stamp() {
  return new Date().toISOString().slice(11, 23);
}

function emit(level, tag, msg, extra) {
  if (LV[level] < min) return;
  const line = `${stamp()} ${level.toUpperCase().padEnd(5)} [${tag}] ${msg}`;
  const out = level === "error" ? console.error : level === "warn" ? console.warn : console.log;
  if (extra === undefined) out(line);
  else out(line, extra);
}

function logger(tag = "api") {
  function debug(msg, extra) {
    emit("debug", tag, msg, extra);
  }
  function info(msg, extra) {
    emit("info", tag, msg, extra);
  }
  function warn(msg, extra) {
    emit("warn", tag, msg, extra);
  }
  function error(msg, extra) {
    emit("error", tag, msg, extra);
  }
  async function step(name, fn) {
    const t0 = Date.now();
    debug(`▶ ${name}`);
    try {
      const out = await fn();
      debug(`✔ ${name} (${Date.now() - t0}ms)`);
      return out;
    } catch (err) {
      warn(`✖ ${name} (${Date.now() - t0}ms): ${err?.message || err}`);
      throw err;
    }
  }
  return { debug, info, warn, error, step };
}

export { logger };
