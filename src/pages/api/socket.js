import { Server } from "socket.io";
import * as db from "@/db";
import * as anon from "@/db/repos/anon";
import * as cfg from "@/config/api";
let io;
const MSG_OFF = "Pasangan telah meninggalkan chat.";

async function findPartner(id) {
  const me = await anon.get(id);
  if (!me?.online) return null;
  const p = await anon.other(id, false);
  if (!p) return null;
  await Promise.all([anon.set(id, { playing: true }), anon.set(p.socketId, { playing: true })]);
  return p;
}

async function startChat(socket, nickname) {
  if (!(await anon.get(socket.id))) return;
  await anon.set(socket.id, { nickname: nickname || "Anonymous", playing: false });
  let timedOut = false;
  const timer = setTimeout(async function () {
    timedOut = true;
    const u = await anon.get(socket.id);
    if (u && !u.playing) socket.emit("noPartner", { message: "Tidak ada pasangan yang tersedia. Coba lagi nanti." });
  }, 60_000);
  const partner = await findPartner(socket.id);
  if (timedOut) return;
  clearTimeout(timer);
  const me = await anon.get(socket.id);
  if (partner) {
    socket.emit("partnerFound", { partner: partner.nickname });
    io.to(partner.socketId).emit("partnerFound", { partner: me?.nickname });
  } else if (me && !me.playing) {
    socket.emit("noPartner", { message: "Tidak ada pasangan yang tersedia. Silakan coba lagi." });
  }
}

async function sendMsg(socket, message) {
  const me = await anon.get(socket.id);
  if (!me?.playing) return;
  const p = await anon.other(socket.id, true);
  if (p) return void io.to(p.socketId).emit("message", { message, from: me.nickname || "Anonymous" });
  socket.emit("chatEnded", { message: "Pasangan Anda telah meninggalkan obrolan." });
  await anon.set(socket.id, { playing: false });
}

async function skip(socket) {
  if (!(await anon.get(socket.id))) return;
  const p = await anon.other(socket.id, true);
  if (p) {
    await anon.set(p.socketId, { playing: false });
    io.to(p.socketId).emit("chatSkipped", { message: MSG_OFF });
  }
  await anon.set(socket.id, { playing: false });
  socket.emit("chatSkipped", { message: "Anda telah meninggalkan chat." });
}

async function leave(socket) {
  if (!(await anon.get(socket.id))) return;
  const p = await anon.other(socket.id, true);
  if (p) {
    await anon.set(p.socketId, { playing: false });
    io.to(p.socketId).emit("chatSkipped", { message: "Pasangan Anda telah terputus." });
  }
  await anon.del(socket.id);
}

export default {
  name: "socket",
  aliases: [],
  description: "Inisialisasi Socket.IO telemetri",
  category: "system",
  example: "/api/socket",
  required: [],
  path: "/api/socket",
  limit: {
    skip: function () {
      return true;
    },
  },
  async execute({ req, res }) {
    const srv = res.socket?.server;
    if (!srv || typeof srv.on !== "function") {
      return res
        .status(200)
        .json({ ok: false, transport: "poll", reason: "WebSocket tidak didukung di lingkungan serverless" });
    }
    if (!srv.io) {
      await db.open();
      io = new Server(srv, {
        path: "/api/socket",
        addTrailingSlash: false,
        cors: { origin: `https://${cfg.DOMAIN_URL}`, methods: ["GET", "POST"] },
      });
      srv.io = io;
      io.on("connection", async function (socket) {
        await anon.add(socket.id);
        socket.on("startChat", function ({ nickname }) {
          return startChat(socket, nickname);
        });
        socket.on("sendMessage", function ({ message }) {
          return sendMsg(socket, message);
        });
        socket.on("skipChat", function () {
          return skip(socket);
        });
        socket.on("disconnect", function () {
          return leave(socket);
        });
      });
    }
    res.end();
  },
};
