const tables = [
  `CREATE TABLE IF NOT EXISTS wd_posts (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    author TEXT NOT NULL,
    author_avatar TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS wd_idx_posts_created ON wd_posts(created_at)`,
  `CREATE TABLE IF NOT EXISTS wd_comments (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    message TEXT NOT NULL,
    timestamp INTEGER NOT NULL,
    replies TEXT NOT NULL DEFAULT '[]',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS wd_idx_comments_created ON wd_comments(created_at)`,
  `CREATE TABLE IF NOT EXISTS wd_code_shares (
    id TEXT PRIMARY KEY,
    author TEXT NOT NULL,
    file_name TEXT NOT NULL,
    code TEXT NOT NULL,
    tag TEXT NOT NULL DEFAULT 'Unknown',
    likes INTEGER NOT NULL DEFAULT 0,
    dislikes INTEGER NOT NULL DEFAULT 0,
    views INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS wd_idx_code_shares_file ON wd_code_shares(file_name)`,
  `CREATE INDEX IF NOT EXISTS wd_idx_code_shares_tag ON wd_code_shares(tag)`,
  `CREATE INDEX IF NOT EXISTS wd_idx_code_shares_created ON wd_code_shares(created_at)`,
  `CREATE INDEX IF NOT EXISTS wd_idx_code_shares_likes ON wd_code_shares(likes)`,
  `CREATE INDEX IF NOT EXISTS wd_idx_code_shares_views ON wd_code_shares(views)`,
  // Paste kedaluwarsa (expires_at NULL = permanen) dihapus oleh purge + disaring saat dibaca.
  `CREATE TABLE IF NOT EXISTS wd_pastes (
    id TEXT PRIMARY KEY,
    paste_key TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    syntax TEXT NOT NULL DEFAULT 'text',
    expires_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS wd_idx_pastes_created ON wd_pastes(created_at)`,
  `CREATE INDEX IF NOT EXISTS wd_idx_pastes_expires ON wd_pastes(expires_at)`,
  `CREATE TABLE IF NOT EXISTS wd_webhooks (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    owner_id TEXT NOT NULL,
    name TEXT NOT NULL DEFAULT 'Webhook',
    status INTEGER NOT NULL DEFAULT 200,
    response_body TEXT NOT NULL DEFAULT '{"ok":true}',
    total INTEGER NOT NULL DEFAULT 0,
    requests TEXT NOT NULL DEFAULT '[]',
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS wd_idx_webhooks_owner ON wd_webhooks(owner_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS wd_idx_webhooks_expires ON wd_webhooks(expires_at)`,
  `CREATE TABLE IF NOT EXISTS wd_count_hits (
    id TEXT PRIMARY KEY,
    site_name TEXT NOT NULL UNIQUE,
    hit INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS wd_data_store (
    id TEXT PRIMARY KEY,
    custom_id TEXT NOT NULL UNIQUE,
    data TEXT NOT NULL DEFAULT '{}',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
];
const purge = [
  `DELETE FROM wd_pastes WHERE expires_at IS NOT NULL AND expires_at < (strftime('%s','now') * 1000)`,
  `DELETE FROM wd_webhooks WHERE expires_at < (strftime('%s','now') * 1000)`,
];

export { tables, purge };
