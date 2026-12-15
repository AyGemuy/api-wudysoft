import { Server } from "socket.io";
import { getServerSession } from "next-auth/next";
import * as auth from "@/lib/auth";
import * as tok from "@/lib/authToken";
import * as sys from "@/lib/sysInfo";
import * as log from "@/server/log";
import * as live from "@/lib/liveData";

const PATH = "/api/live-socket";

/**
 * Inisialisasi Socket.IO untuk telemetri realtime (log request/response + metrik sistem).
 * Hanya bekerja di server Node yang long-lived (server custom, `next start`, VPS).
 * Di serverless (Netlify) tidak ada WebSocket: klien otomatis memakai polling /api/stats/live.
 */
export default {
  name: "live",
  aliases: [],
  description: "Inisialisasi live socket",
  category: "system",
  example: "/api/live",
  required: [],
  path: "/api/live",
  limit: {
    skip: function () {
      return true;
    },
  },
  async execute({ req, res }) {
    const session = await getServerSession(req, res, auth.authOptions);
    if (!session?.user) return res.status(401).json({ ok: false, error: "Belum login" });

    try {
      const srv = res.socket?.server;
      if (!srv || typeof srv.on !== "function")
        return res.status(200).json({ ok: false, transport: "poll", reason: "server tidak mendukung WebSocket" });

      if (!srv.__wudysoftLive) {
        const io = new Server(srv, { path: PATH, addTrailingSlash: false, cors: { origin: true, credentials: true } });
        srv.__wudysoftLive = io;

        io.use(async function (socket, next) {
          const t = await tok.tokenFromHeaders(socket.request.headers);
          return t ? next() : next(new Error("unauthorized"));
        });
        io.on("connection", async function (socket) {
          // riwayat dari database (tetap ada walau server baru restart) + event memori
          const snap = await live.liveSnapshot({ limit: 150 }).catch(function () {
            return null;
          });
          socket.emit("snapshot", {
            events: snap?.events || log.snap(150),
            counters: snap?.counters || log.counters(),
            sys: sys.sysInfo(),
            serverTime: Date.now(),
          });
        });

        log.bus.on("log", function (ev) {
          if (io.engine.clientsCount > 0) io.emit("log", ev);
        });
        const timer = setInterval(function () {
          if (io.engine.clientsCount > 0) io.emit("sys", { ...sys.sysInfo(), serverTime: Date.now() });
        }, 1500);
        timer.unref?.();
      }
      return res.status(200).json({ ok: true, transport: "socket.io", path: PATH });
    } catch (err) {
      return res.status(200).json({ ok: false, transport: "poll", reason: err.message });
    }
  },
};
