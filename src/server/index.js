// Server kustom: Next.js + gzip + log API realtime + Socket.IO. Konfigurasi di src/config/*.js.
import http from "node:http";
import net from "node:net";
import os from "node:os";
import { createRequire } from "node:module";
import next from "next";
import * as api from "./log.js";
import * as term from "./term.js";
import * as cfg from "../config/api.js";
import * as db from "../db/client.js";

const require = createRequire(import.meta.url);
const bootAt = Date.now();
const dev = process.argv.includes("--dev");
if (!dev) process.env.NODE_ENV = "production";

// Kompresi gzip HTML/JSON/JS/CSS; SSE / socket / stream dikecualikan agar tidak ter-buffer.
let gz = null;
try {
  const comp = require("next/dist/compiled/compression");
  gz = comp({
    threshold: 1024,
    filter(req, res) {
      const u = req.url || "";
      if (u.startsWith("/socket.io") || u.startsWith("/api/live") || u.includes("/stream")) return false;
      if (String(res.getHeader("Content-Type") || "").includes("text/event-stream")) return false;
      if (String(req.headers.accept || "").includes("text/event-stream")) return false;
      return comp.filter(req, res);
    },
  });
} catch {
  /* tanpa kompresi */
}

const app = next({ dev, dir: process.cwd() });
const handle = app.getRequestHandler();

function free(port) {
  return new Promise(function (ok) {
    const s = net.createServer();
    s.once("error", function () {
      return ok(false);
    });
    s.once("listening", function () {
      return s.close(function () {
        return ok(true);
      });
    });
    s.listen(port, "0.0.0.0");
  });
}

async function port(start, tries = 100) {
  for (let p = start; p < start + tries; p++) if (await free(p)) return p;
  throw new Error(`[WUDYSOFT-ERR] Tidak ada port kosong mulai dari ${start}`);
}

function ips() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter(function (i) {
      return i && i.family === "IPv4" && !i.internal;
    })
    .map(function (i) {
      return i.address;
    });
}
const QUIET = /^\/(_next\/(static|webpack-hmr|image)|icons\/)|\.ico$/;

async function main() {
  await app.prepare();
  const wanted = cfg.PORT || 3000;
  const p = await port(wanted);
  if (p !== wanted) term.warn(`Port ${wanted} terpakai, dialihkan ke ${p}`);

  // Buka database lebih awal (Turso; bila gagal → SQLite lokal) agar statusnya tampil di banner.
  const info = await db.open().then(
    function () {
      return {
        label: db.mode() === "turso" ? "Turso (remote)" : "SQLite lokal (cadangan)",
        ok: db.mode() === "turso" ? true : null,
      };
    },
    function (e) {
      return { label: `gagal: ${e.message}`, ok: false };
    }
  );

  const server = http.createServer({ noDelay: true, keepAlive: true }, function (req, res) {
    const t0 = performance.now();
    if (req.url?.startsWith("/api/")) api.start(req, res, { fromOuter: true });
    res.on("finish", function () {
      if (!QUIET.test(req.url)) term.request(req, res, Math.round(performance.now() - t0));
    });
    if (gz)
      gz(req, res, function () {
        return handle(req, res);
      });
    else handle(req, res);
  });

  // Koneksi keep-alive lebih lama → lebih sedikit handshake TCP/TLS di belakang proxy.
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  server.requestTimeout = 0;

  server.listen(p, "0.0.0.0", function () {
    const gh = cfg.GITHUB_ID && cfg.GITHUB_SECRET;
    term.banner({
      port: p,
      dev,
      ips: ips(),
      bootMs: Date.now() - bootAt,
      config: [
        ["Domain", cfg.DOMAIN_URL ? `https://${cfg.DOMAIN_URL}` : "belum diatur", !!cfg.DOMAIN_URL],
        ["Database", info.label, info.ok],
        ["Rate limit", `${cfg.LIMIT_POINTS} req / ${cfg.LIMIT_DURATION}s`, true],
        ["GitHub OAuth", gh ? "aktif" : "tidak aktif", gh ? true : null],
        ["Google OAuth", cfg.GOOGLE_CLIENT_ID ? "aktif" : "tidak aktif", cfg.GOOGLE_CLIENT_ID ? true : null],
      ],
    });
  });

  function stop() {
    term.warn("Mematikan server…");
    server.close(async function () {
      await db.close();
      term.ok("Server berhenti dengan aman.");
      process.exit(0);
    });
    setTimeout(function () {
      return process.exit(0);
    }, 4000).unref();
  }
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

main().catch(function (err) {
  term.error("Gagal memulai server:");
  console.error(err);
  process.exit(1);
});
