/** Peserta chat anonim (matchmaking Socket.IO), kedaluwarsa 1 jam. */
import * as d from "../client.js";

function clean(v) {
  return (
    String(v ?? "")
      .replace(/[\u0000-\u001f\u007f<>]/g, "")
      .trim()
      .slice(0, 32) || "Anonymous"
  );
}
function doc(r) {
  return (
    r && {
      socketId: r.socket_id,
      nickname: r.nickname,
      online: !!r.online,
      playing: !!r.playing,
      createdAt: d.dt(r.created_at),
    }
  );
}

function add(socketId) {
  return d.exec(
    "INSERT OR REPLACE INTO wd_anonymous_users (socket_id,nickname,online,playing,created_at) VALUES (?, 'Anonymous', 1, 0, ?)",
    [socketId, d.now()]
  );
}
async function get(socketId) {
  return doc(await d.one("SELECT * FROM wd_anonymous_users WHERE socket_id = ?", [socketId]));
}
/** Atur nickname (dibersihkan) dan/atau status playing. */
function set(socketId, { nickname, playing }) {
  return d.exec(
    "UPDATE wd_anonymous_users SET nickname = COALESCE(?, nickname), playing = COALESCE(?, playing) WHERE socket_id = ?",
    [nickname === undefined ? null : clean(nickname), playing === undefined ? null : +playing, socketId]
  );
}
/** Pasangan bebas (online, tidak bermain) selain `me`; bila `playing` true → yang sedang bermain. */
async function other(me, playing = false) {
  return doc(
    await d.one(
      "SELECT * FROM wd_anonymous_users WHERE socket_id != ? AND playing = ? AND (? = 1 OR online = 1) LIMIT 1",
      [me, +playing, +playing]
    )
  );
}
function del(socketId) {
  return d.exec("DELETE FROM wd_anonymous_users WHERE socket_id = ?", [socketId]);
}

export { add, get, set, other, del };
