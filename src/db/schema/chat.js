const tables = [
  `CREATE TABLE IF NOT EXISTS wd_rooms (
    id TEXT PRIMARY KEY,
    room_name TEXT NOT NULL UNIQUE,
    is_group INTEGER NOT NULL DEFAULT 1,
    created_by TEXT NOT NULL DEFAULT '',
    avatar TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS wd_idx_rooms_updated ON wd_rooms(updated_at)`,
  `CREATE TABLE IF NOT EXISTS wd_room_messages (
    id TEXT PRIMARY KEY,
    room_id TEXT NOT NULL REFERENCES wd_rooms(id) ON DELETE CASCADE,
    seq INTEGER NOT NULL,
    name TEXT NOT NULL,
    avatar TEXT NOT NULL DEFAULT '',
    username TEXT NOT NULL DEFAULT '',
    message TEXT NOT NULL DEFAULT '',
    media TEXT NOT NULL DEFAULT '[]',
    reply_preview TEXT,
    user_id TEXT NOT NULL DEFAULT '',
    timestamp INTEGER NOT NULL,
    edited INTEGER,
    is_deleted INTEGER NOT NULL DEFAULT 0,
    likes TEXT NOT NULL DEFAULT '[]',
    dislikes TEXT NOT NULL DEFAULT '[]',
    reactions TEXT NOT NULL DEFAULT '[]',
    reply_to TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS wd_idx_room_messages_room ON wd_room_messages(room_id, seq)`,
  // Peserta chat anonim (matchmaking Socket.IO), kedaluwarsa 1 jam.
  `CREATE TABLE IF NOT EXISTS wd_anonymous_users (
    socket_id TEXT PRIMARY KEY,
    nickname TEXT NOT NULL DEFAULT 'Anonymous',
    online INTEGER NOT NULL DEFAULT 0,
    playing INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS wd_idx_anonymous_match ON wd_anonymous_users(online, playing)`,
  // Lampiran chat permanen (biner).
  `CREATE TABLE IF NOT EXISTS wd_media_files (
    id TEXT PRIMARY KEY,
    data BLOB NOT NULL,
    mime TEXT NOT NULL DEFAULT 'application/octet-stream',
    name TEXT NOT NULL DEFAULT '',
    size INTEGER NOT NULL DEFAULT 0,
    owner TEXT NOT NULL DEFAULT '',
    room TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS wd_idx_media_owner ON wd_media_files(owner)`,
  `CREATE INDEX IF NOT EXISTS wd_idx_media_room ON wd_media_files(room)`,
];
const purge = [`DELETE FROM wd_anonymous_users WHERE created_at < (strftime('%s','now') * 1000) - 3600000`];

export { tables, purge };
