/**
 * Sesi game (tictactoe, chess, deck/blackjack, ludo, akinator v1/v2/v4).
 * Satu tabel generik: dokumen game disimpan sebagai JSON (selalu dibaca/ditulis utuh), kunci (kind, id).
 * Berlaku 24 jam sejak update terakhir (pengganti TTL index MongoDB pada updatedAt).
 */
const tables = [
  `CREATE TABLE IF NOT EXISTS wd_game_sessions (
    kind TEXT NOT NULL,
    id TEXT NOT NULL,
    data TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (kind, id)
  )`,
  `CREATE INDEX IF NOT EXISTS wd_idx_game_sessions_updated ON wd_game_sessions(kind, updated_at)`,
  `CREATE INDEX IF NOT EXISTS wd_idx_game_sessions_created ON wd_game_sessions(kind, created_at)`,
];
const purge = [`DELETE FROM wd_game_sessions WHERE updated_at < (strftime('%s','now') * 1000) - 86400000`];

export { tables, purge };
