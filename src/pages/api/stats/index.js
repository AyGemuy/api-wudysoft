import os from "os";
import * as db from "@/db";
import * as logs from "@/db/repos/logs";
import { getServerSession } from "next-auth/next";
import * as auth from "@/lib/auth";
import * as live from "@/lib/liveData";
import * as log from "@/server/log";

export default {
  name: "stats",
  aliases: [],
  description: "Statistik server",
  category: "system",
  example: "/api/stats",
  required: [],
  path: "/api/stats",
  limit: {
    skip: function () {
      return true;
    },
  },
  async execute({ req, res }) {
    const session = await getServerSession(req, res, auth.authOptions);
    const authed = Boolean(session?.user);
    res.setHeader("Cache-Control", "no-store");
    const startPing = performance.now();
    let dbStatus = "CONNECTED";
    let dbPing = 0;

    try {
      await db.open();
      dbPing = Math.round(performance.now() - startPing);
    } catch (e) {
      dbStatus = "DISCONNECTED";
    }

    // Handle Purge Log History
    if (req.method === "DELETE") {
      if (!authed || session.user.isGuest)
        return res.status(401).json({ ok: false, error: "Masuk dengan akun untuk menghapus log." });
      try {
        log.clear();
        await logs.clear();
        live.invalidateCounters();
        return res.status(200).json({ ok: true, message: "Log telemetri berhasil dibersihkan." });
      } catch (e) {
        return res.status(500).json({ ok: false, error: e.message });
      }
    }

    // 1. Data Nyata Spek OS & Process Node.js
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const memUsagePercent = Math.round((usedMem / totalMem) * 100);

    const cpus = os.cpus();
    const cpuModel = cpus && cpus[0] ? cpus[0].model : "Standard Server VCPU";
    const cpuCores = cpus ? cpus.length : 1;
    const loadAvg = os.loadavg();

    const nodeMemory = process.memoryUsage();

    const systemSpecs = {
      platform: `${os.type()} ${os.release()} (${os.arch()})`,
      osHostname: authed ? os.hostname() : "—",
      cpuModel,
      cpuCores,
      loadAverage: loadAvg
        .map(function (l) {
          return l.toFixed(2);
        })
        .join(", "),
      uptimeSeconds: Math.floor(os.uptime()),
      processUptime: Math.floor(process.uptime()),
      nodeVersion: process.version,
      memory: {
        totalMB: Math.round(totalMem / (1024 * 1024)),
        usedMB: Math.round(usedMem / (1024 * 1024)),
        freeMB: Math.round(freeMem / (1024 * 1024)),
        percent: memUsagePercent,
        nodeHeapUsedMB: Math.round(nodeMemory.heapUsed / (1024 * 1024)),
        nodeRssMB: Math.round(nodeMemory.rss / (1024 * 1024)),
      },
      database: {
        status: dbStatus,
        latencyMs: dbPing,
      },
    };

    // 2. Data Nyata Agregasi API dari database
    let apiMetrics = {
      totalRequests: 0,
      successRequests: 0,
      errorRequests: 0,
      avgLatencyMs: 0,
      successRate: 100,
      recentLogs: [],
    };

    try {
      if (dbStatus === "CONNECTED") {
        const [{ total, ok: success, avg }, rows] = await Promise.all([logs.sum(), logs.last(10)]);
        const errorCount = total - success;
        const rate = total > 0 ? ((success / total) * 100).toFixed(1) : 100;

        apiMetrics = {
          totalRequests: total,
          successRequests: success,
          errorRequests: errorCount,
          avgLatencyMs: avg,
          successRate: Number(rate),
          recentLogs: !authed
            ? []
            : rows.map(function (l) {
                return {
                  id: String(l.id),
                  path: l.path,
                  method: l.method,
                  statusCode: l.status_code,
                  latencyMs: l.latency_ms,
                  isSuccess: !!l.is_success,
                  ip: l.ip,
                  time: new Date(l.ts).toLocaleTimeString(),
                };
              }),
        };
      }
    } catch (err) {
      console.warn("Gagal membaca tabel api_logs:", err.message);
    }

    return res.status(200).json({
      ok: true,
      timestamp: new Date().toISOString(),
      system: systemSpecs,
      metrics: apiMetrics,
      live: log.counters(),
    });
  },
};
