/** Peserta chat anonim (matchmaking Socket.IO), kedaluwarsa 1 jam. */
import * as d from "../client.js";

const clean = (v) =>
  String(v ?? "")
    .replace(/[\u0000-\u001f\u007f<>]/g, "")
    .trim()
    .slice(0, 32) || "Anonymous";
const doc = (r) =>
  r && {
    socketId: r.socket_id,
    nickname: r.nickname,
    online: !!r.online,
    playing: !!r.playing,
    createdAt: d.dt(r.created_at),
  };

const add = (socketId) =>
  d.exec(
    "INSERT OR REPLACE INTO anonymous_users (socket_id,nickname,online,playing,created_at) VALUES (?, 'Anonymous', 1, 0, ?)",
    [socketId, d.now()]
  );
const get = async (socketId) => doc(await d.one("SELECT * FROM anonymous_users WHERE socket_id = ?", [socketId]));
/** Atur nickname (dibersihkan) dan/atau status playing. */
const set = (socketId, { nickname, playing }) =>
  d.exec(
    "UPDATE anonymous_users SET nickname = COALESCE(?, nickname), playing = COALESCE(?, playing) WHERE socket_id = ?",
    [nickname === undefined ? null : clean(nickname), playing === undefined ? null : +playing, socketId]
  );
/** Pasangan bebas (online, tidak bermain) selain `me`; bila `playing` true → yang sedang bermain. */
const other = async (me, playing = false) =>
  doc(
    await d.one(
      "SELECT * FROM anonymous_users WHERE socket_id != ? AND playing = ? AND (? = 1 OR online = 1) LIMIT 1",
      [me, +playing, +playing]
    )
  );
const del = (socketId) => d.exec("DELETE FROM anonymous_users WHERE socket_id = ?", [socketId]);

export { add, get, set, other, del };
