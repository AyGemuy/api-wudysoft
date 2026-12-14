import * as db from "@/db";
import * as rooms from "@/db/repos/rooms";
import * as media from "@/db/repos/media";
import { getServerSession } from "next-auth/next";
import * as auth from "@/lib/auth";
import * as chat from "@/lib/chatUser";
import * as ms from "@/lib/mediaStore";

export const config = { api: { bodyParser: { sizeLimit: "200kb" } } };

const MAX_TEXT = 4000;
const MAX_MEDIA = 6;
// URL lampiran: http(s) publik ATAU penyimpanan permanen sendiri (/api/media/<id>)
function isHttp(u) {
  return /^https?:\/\/[^\s]{4,1500}$/i.test(String(u || "")) || ms.MEDIA_URL_RE.test(String(u || ""));
}
/** Hapus berkas permanen yang dimiliki daftar URL (aman dipanggil dengan URL eksternal; diabaikan). */
function dropFiles(urls) {
  const ids = [...new Set((urls || []).map(ms.ownMediaId).filter(Boolean))];
  return ids.length ? media.delMany(ids).catch(function () {}) : null;
}
function cleanMedia(list) {
  return (Array.isArray(list) ? list : [])
    .filter(function (m) {
      return m && isHttp(m.url);
    })
    .slice(0, MAX_MEDIA)
    .map(function (m) {
      return {
        url: String(m.url),
        type: ["image", "video", "audio", "file"].includes(m.type) ? m.type : chat.mediaKind(m.mime, m.name || m.url),
        name: String(m.name || "").slice(0, 120),
        size: Math.max(0, Number(m.size) || 0),
        mime: String(m.mime || "").slice(0, 80),
      };
    });
}

export default {
  name: "rooms",
  aliases: [],
  description: "Endpoint Rooms",
  category: "general",
  example: "/api/rooms",
  required: [],
  optional: ["q", "page", "limit", "sort"],
  methods: ["GET", "POST"],
  auth: true,
  path: "/api/rooms",
  async execute({ req, res }) {
    try {
      await db.open();
    } catch (err) {
      return res.status(500).json({ success: false, message: "Koneksi database gagal", error: err.message });
    }

    // Identitas pengirim: bila ada sesi login, nama/id/foto diambil dari sesi (tidak bisa dipalsukan lewat body).
    // Klien API tanpa sesi tetap bisa memakai body seperti sebelumnya.
    const session = await getServerSession(req, res, auth.authOptions).catch(function () {
      return null;
    });
    const su = session?.user && session.user.id ? session.user : null;

    // ==========================================
    // GET: Ambil Pesan Spesifik Room atau Daftar Semua Room
    // ==========================================
    if (req.method === "GET") {
      const { roomName } = req.query;
      if (roomName) {
        try {
          const room = await rooms.byName(String(roomName).trim());
          if (!room) {
            return res.status(404).json({ success: false, message: "Room not found" });
          }
          const activeMessages = room.messages.filter(function (msg) {
            return !msg.isDeleted;
          });
          return res.status(200).json({ success: true, data: activeMessages });
        } catch (error) {
          return res.status(500).json({ success: false, message: "Error fetching room messages" });
        }
      } else {
        try {
          // Daftar grup: ringkasan per grup (total pesan, pembuat, dll.) + pagination/pencarian/urutan
          const q = String(req.query.q || "")
            .trim()
            .slice(0, 60);
          const paged = req.query.page !== undefined || req.query.limit !== undefined;
          const limit = Math.min(48, Math.max(1, parseInt(req.query.limit, 10) || 12));
          const page = Math.max(1, parseInt(req.query.page, 10) || 1);
          const { items, total } = await rooms.list({ q, sort: req.query.sort, page, limit, paged });
          return res.status(200).json({
            success: true,
            data: items,
            meta: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
          });
        } catch (error) {
          return res.status(500).json({ success: false, message: "Error fetching rooms" });
        }
      }
    }

    // ==========================================
    // POST: Chat Actions (Send, Edit, Delete, Reaction, Group Manage)
    // ==========================================
    if (req.method === "POST") {
      const {
        roomName,
        name,
        message,
        messageId,
        action,
        userId,
        avatar,
        replyToMessageId,
        emoji,
        createdBy,
        media,
        username,
      } = req.body || {};

      // 1. Send Message / Reply (teks, media, atau keduanya)
      if (action === "sendMessage" || action === "replyMessage") {
        const senderName = su ? su.name || "User" : name;
        const senderId = su ? String(su.id) : userId;
        const text = String(message || "")
          .trim()
          .slice(0, MAX_TEXT);
        const files = cleanMedia(media);
        if (!roomName || !senderName || !senderId || (!text && files.length === 0)) {
          return res.status(400).json({
            success: false,
            message: "Room name, name, user ID, and message or media are required",
          });
        }
        try {
          const roomKey = String(roomName).trim();
          const timestamp = Date.now();
          let replyTo = null;
          let replyPreview = null;
          if (replyToMessageId && db.isId(replyToMessageId)) {
            const target = await rooms.one(roomKey, replyToMessageId);
            if (target) {
              replyTo = target._id;
              const first = (target.media || [])[0];
              replyPreview = {
                name: target.name || "",
                username: target.username || chat.handleOf(target.name, target.userId),
                userId: target.userId || "",
                text: target.isDeleted ? "" : String(target.message || "").slice(0, 160),
                mediaType: target.isDeleted ? "" : first?.type || "",
                mediaUrl: target.isDeleted ? "" : first?.type === "image" ? first.url : "",
              };
            }
          }
          const newMessage = {
            name: String(senderName).slice(0, 60),
            username: chat.handleOf(senderName, senderId),
            message: text,
            media: files,
            timestamp,
            avatar: su
              ? su.image && /^(https?:\/\/|\/api\/avatar\/)/i.test(su.image)
                ? String(su.image).slice(0, 500)
                : ""
              : /^https?:\/\//i.test(String(avatar || ""))
                ? String(avatar).slice(0, 500)
                : "",
            userId: String(senderId).slice(0, 80),
            replyTo,
            replyPreview,
            likes: [],
            dislikes: [],
            reactions: [],
            isDeleted: false,
            edited: null,
          };

          const { room: updatedRoom, sent: saved } = await rooms.send(roomKey, newMessage);
          return res.status(201).json({ success: true, data: updatedRoom, sent: saved });
        } catch (error) {
          return res.status(500).json({ success: false, message: "Error saving message" });
        }
      }

      // Pemilik pesan: bila ada sesi, hanya pengirim asli yang boleh ubah/hapus pesannya.
      async function ownsMessage(rn, mid) {
        if (!su) return true; // klien API tanpa sesi: perilaku lama
        const m = await rooms.one(rn, mid);
        if (!m) return true; // biarkan handler mengembalikan 404
        if (su.role === "admin") return true;
        return String(m.userId || "") === String(su.id) || (!m.userId && m.name === su.name);
      }

      // 2. Edit Message
      if (action === "editMessage") {
        if (!roomName || !messageId || !message) {
          return res.status(400).json({ success: false, message: "Parameter tidak lengkap" });
        }
        try {
          if (!db.isId(messageId)) return res.status(400).json({ success: false, message: "ID pesan tidak valid" });
          if (!(await ownsMessage(roomName, messageId)))
            return res.status(403).json({ success: false, message: "Hanya pengirim yang dapat mengubah pesan ini" });
          const updatedRoom = await rooms.edit(roomName, messageId, String(message).slice(0, MAX_TEXT));
          if (!updatedRoom) return res.status(404).json({ success: false, message: "Pesan tidak ditemukan" });
          return res.status(200).json({ success: true, data: updatedRoom });
        } catch (error) {
          return res.status(500).json({ success: false, message: "Error editing message" });
        }
      }

      // 3. Delete Message
      if (action === "deleteMessage") {
        if (!roomName || !messageId) {
          return res.status(400).json({ success: false, message: "Parameter tidak lengkap" });
        }
        try {
          if (!db.isId(messageId)) return res.status(400).json({ success: false, message: "ID pesan tidak valid" });
          if (!(await ownsMessage(roomName, messageId)))
            return res.status(403).json({ success: false, message: "Hanya pengirim yang dapat menghapus pesan ini" });
          // berkas permanen milik pesan ini ikut dibersihkan HANYA saat pesannya sengaja dihapus
          const before = await rooms.one(roomName, messageId);
          const oldUrls = (before?.media || []).map(function (m) {
            return m.url;
          });
          const updatedRoom = await rooms.hide(roomName, messageId);
          if (!updatedRoom) return res.status(404).json({ success: false, message: "Pesan tidak ditemukan" });
          await dropFiles(oldUrls);
          return res.status(200).json({ success: true, data: updatedRoom });
        } catch (error) {
          return res.status(500).json({ success: false, message: "Error deleting message" });
        }
      }

      // 4. Like / Dislike
      if (action === "toggleLike" || action === "toggleDislike") {
        const uid = su ? String(su.id) : userId;
        if (!roomName || !messageId || !uid) {
          return res.status(400).json({ success: false, message: "Parameter tidak lengkap" });
        }
        try {
          if (!(await rooms.byName(roomName)))
            return res.status(404).json({ success: false, message: "Room not found" });
          const room = await rooms.vote(
            roomName,
            messageId,
            action === "toggleLike" ? "likes" : "dislikes",
            String(uid)
          );
          if (!room) return res.status(404).json({ success: false, message: "Message not found" });
          return res.status(200).json({ success: true, data: room });
        } catch (error) {
          return res.status(500).json({ success: false, message: "Error toggling like/dislike" });
        }
      }

      // 5. Create Group
      if (action === "createGroup") {
        if (!roomName) return res.status(400).json({ success: false, message: "Nama grup diperlukan." });
        try {
          const cleanName = String(roomName).trim().toLowerCase();
          const existing = await rooms.byName(cleanName);
          if (existing) {
            return res.status(409).json({ success: false, message: "Grup dengan nama ini sudah ada." });
          }
          const newRoom = await rooms.mk(cleanName, {
            createdBy: String(createdBy || "").slice(0, 60),
            avatar: /^https?:\/\//i.test(String(avatar || "")) ? String(avatar).slice(0, 500) : "",
          });
          return res.status(201).json({ success: true, message: "Grup berhasil dibuat!", data: newRoom });
        } catch (error) {
          return res.status(500).json({ success: false, message: "Gagal membuat grup baru." });
        }
      }

      // 6. Delete Group
      if (action === "deleteGroup") {
        if (!roomName) return res.status(400).json({ success: false, message: "Nama grup diperlukan." });
        try {
          const deletedRoom = await rooms.rm(roomName);
          if (!deletedRoom) return res.status(404).json({ success: false, message: "Grup tidak ditemukan." });
          await dropFiles(
            (deletedRoom.messages || []).flatMap(function (m) {
              return (m.media || []).map(function (x) {
                return x.url;
              });
            })
          );
          return res.status(200).json({ success: true, message: "Grup berhasil dihapus!" });
        } catch (error) {
          return res.status(500).json({ success: false, message: "Gagal menghapus grup." });
        }
      }

      return res.status(405).json({ success: false, message: "Action not allowed" });
    }

    return res.status(405).json({ success: false, message: "Method Not Allowed" });
  },
};
