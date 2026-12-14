/** Room chat + pesan. Dokumen mengikuti bentuk lama: { _id, roomName, messages[], isGroup, createdBy, avatar, createdAt, updatedAt }. */
import * as d from "../client.js";

const MC =
  "id,name,avatar,username,message,media,reply_preview,user_id,timestamp,edited,is_deleted,likes,dislikes,reactions,reply_to";

function msg(r) {
  return {
    _id: r.id,
    name: r.name,
    avatar: r.avatar,
    username: r.username,
    message: r.message,
    media: d.pj(r.media, []),
    replyPreview: d.pj(r.reply_preview, null),
    userId: r.user_id,
    timestamp: r.timestamp,
    edited: r.edited ?? null,
    isDeleted: !!r.is_deleted,
    likes: d.pj(r.likes, []),
    dislikes: d.pj(r.dislikes, []),
    reactions: d.pj(r.reactions, []),
    replyTo: r.reply_to ?? null,
  };
}

function room(r, messages = []) {
  return (
    r && {
      _id: r.id,
      roomName: r.room_name,
      messages,
      isGroup: !!r.is_group,
      createdBy: r.created_by,
      avatar: r.avatar,
      createdAt: d.dt(r.created_at),
      updatedAt: d.dt(r.updated_at),
      __v: 0,
    }
  );
}

function head(name) {
  return d.one("SELECT * FROM wd_rooms WHERE room_name = ?", [name]);
}
async function msgs(roomId) {
  return (await d.all(`SELECT ${MC} FROM wd_room_messages WHERE room_id = ? ORDER BY seq`, [roomId])).map(msg);
}
function touch(roomId) {
  return d.exec("UPDATE wd_rooms SET updated_at = ? WHERE id = ?", [d.now(), roomId]);
}

/** Room lengkap dengan semua pesan, atau null. */
async function byName(name) {
  const h = await head(name);
  return h && room(h, await msgs(h.id));
}

/** Satu pesan (untuk balasan/kepemilikan) atau null. */
async function one(name, id) {
  const r = await d.one(
    `SELECT ${MC.replace(/(^|,)/g, "$1m.")} FROM wd_room_messages m JOIN wd_rooms r ON r.id = m.room_id WHERE r.room_name = ? AND m.id = ?`,
    [name, String(id)]
  );
  return r ? msg(r) : null;
}

/** Ringkasan daftar grup + paginasi. sort: updated|created|oldest|name|total. */
async function list({ q = "", sort = "updated", page = 1, limit = 12, paged = false }) {
  const order =
    {
      updated: "updated_at DESC",
      created: "created_at DESC",
      oldest: "created_at ASC",
      name: "room_name ASC",
      total: "total DESC, updated_at DESC",
    }[sort] || "updated_at DESC";
  const W = q ? "WHERE r.room_name LIKE ? ESCAPE '\\' COLLATE NOCASE" : "";
  const a = q ? [`%${d.esc(q)}%`] : [];
  const total = (await d.one(`SELECT COUNT(*) AS n FROM wd_rooms r ${W}`, a)).n;
  const rows = !paged
    ? []
    : await d.all(
        `SELECT r.*, (SELECT COUNT(*) FROM wd_room_messages m WHERE m.room_id = r.id AND m.is_deleted = 0) AS total,
            (SELECT name FROM wd_room_messages m WHERE m.room_id = r.id ORDER BY seq LIMIT 1) AS first_author,
            (SELECT MAX(timestamp) FROM wd_room_messages m WHERE m.room_id = r.id) AS last_at
     FROM wd_rooms r ${W} ORDER BY ${order}, id LIMIT ? OFFSET ?`,
        [...a, limit, (page - 1) * limit]
      );
  const items = rows.map(function (r) {
    return {
      _id: r.id,
      roomName: r.room_name,
      isGroup: !!r.is_group,
      createdAt: d.dt(r.created_at),
      updatedAt: d.dt(r.updated_at),
      createdBy: r.created_by || r.first_author || "",
      avatar: r.avatar,
      total: r.total,
      firstAuthor: r.first_author ?? undefined,
      lastAt: r.last_at ?? undefined,
    };
  });
  return { items, total };
}

/** Tambah pesan (room dibuat bila belum ada). Mengembalikan { room (lengkap), sent }. */
async function send(name, m) {
  const t = d.now();
  let h = await head(name);
  if (!h) {
    await d.exec(
      "INSERT OR IGNORE INTO wd_rooms (id,room_name,is_group,created_by,avatar,created_at,updated_at) VALUES (?,?,1,'','',?,?)",
      [d.nid(), name, t, t]
    );
    h = await head(name);
  }
  const id = d.nid();
  await d.tx([
    [
      `INSERT INTO wd_room_messages (id,room_id,seq,name,avatar,username,message,media,reply_preview,user_id,timestamp,edited,is_deleted,likes,dislikes,reactions,reply_to)
      VALUES (?,?,(SELECT COALESCE(MAX(seq),0)+1 FROM wd_room_messages WHERE room_id = ?),?,?,?,?,?,?,?,?,NULL,0,'[]','[]','[]',?)`,
      [
        id,
        h.id,
        h.id,
        m.name,
        m.avatar || "",
        m.username || "",
        m.message || "",
        d.js(m.media || []),
        m.replyPreview ? d.js(m.replyPreview) : null,
        m.userId || "",
        m.timestamp,
        m.replyTo || null,
      ],
    ],
    ["UPDATE wd_rooms SET updated_at = ? WHERE id = ?", [t, h.id]],
  ]);
  return { room: await byName(name), sent: await one(name, id) };
}

/** Ubah kolom pesan; mengembalikan room lengkap atau null bila pesan tak ada. */
async function patch(name, id, set) {
  const h = await head(name);
  if (!h) return null;
  const cols = Object.keys(set);
  const r = await d.exec(
    `UPDATE wd_room_messages SET ${cols
      .map(function (c) {
        return `${c} = ?`;
      })
      .join(", ")} WHERE room_id = ? AND id = ?`,
    [
      ...cols.map(function (c) {
        return set[c];
      }),
      h.id,
      String(id),
    ]
  );
  if (!r.changes) return null;
  await touch(h.id);
  return byName(name);
}
function edit(name, id, text) {
  return patch(name, id, { message: text, edited: d.now() });
}
function hide(name, id) {
  return patch(name, id, { is_deleted: 1, message: "[Pesan ini telah dihapus]", media: "[]" });
}

/** Toggle like/dislike (lawannya dilepas). field: "likes" | "dislikes". Mengembalikan room atau null. */
async function vote(name, id, field, uid) {
  const m = await one(name, id);
  if (!m) return null;
  const other = field === "likes" ? "dislikes" : "likes";
  const has = m[field].includes(uid);
  const set = {
    [field]: d.js(
      has
        ? m[field].filter(function (x) {
            return x !== uid;
          })
        : [...m[field], uid]
    ),
  };
  if (!has)
    set[other] = d.js(
      m[other].filter(function (x) {
        return x !== uid;
      })
    );
  return patch(name, id, set);
}

/** Buat grup kosong. */
async function mk(name, { createdBy = "", avatar = "" }) {
  const t = d.now(),
    id = d.nid();
  await d.exec(
    "INSERT INTO wd_rooms (id,room_name,is_group,created_by,avatar,created_at,updated_at) VALUES (?,?,1,?,?,?,?)",
    [id, name, createdBy, avatar, t, t]
  );
  return byName(name);
}

/** Hapus grup; mengembalikan room (dengan pesan) yang dihapus atau null. */
async function rm(name) {
  const r = await byName(name);
  if (!r) return null;
  await d.tx([
    ["DELETE FROM wd_room_messages WHERE room_id = ?", [r._id]],
    ["DELETE FROM wd_rooms WHERE id = ?", [r._id]],
  ]);
  return r;
}

export { byName, one, list, send, edit, hide, vote, mk, rm };
