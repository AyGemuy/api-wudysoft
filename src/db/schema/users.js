const tables = [
  `CREATE TABLE IF NOT EXISTS wd_users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT,
    password TEXT,
    password_vault TEXT,
    image TEXT,
    avatar_data TEXT,
    bio TEXT,
    role TEXT NOT NULL DEFAULT 'user',
    provider TEXT NOT NULL DEFAULT 'credentials',
    email_verified INTEGER NOT NULL DEFAULT 0,
    ip_address TEXT,
    last_login_at INTEGER,
    failed_attempts INTEGER NOT NULL DEFAULT 0,
    lock_until INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS wd_user_providers (
    user_id TEXT NOT NULL REFERENCES wd_users(id) ON DELETE CASCADE,
    provider TEXT NOT NULL,
    provider_id TEXT NOT NULL,
    linked_at INTEGER NOT NULL,
    PRIMARY KEY (provider, provider_id)
  )`,
  `CREATE INDEX IF NOT EXISTS wd_idx_user_providers_user ON wd_user_providers(user_id)`,
];
const purge = ["DELETE FROM wd_guest_profiles WHERE updated_at < (strftime('%s','now') * 1000) - 2592000000"];

/** v2: profil lengkap + kustomisasi (username unik, banner, aksen, tautan, preferensi privasi). */
const profileV2 = [
  "ALTER TABLE wd_users ADD COLUMN username TEXT",
  "ALTER TABLE wd_users ADD COLUMN username_changed_at INTEGER",
  "ALTER TABLE wd_users ADD COLUMN headline TEXT",
  "ALTER TABLE wd_users ADD COLUMN location TEXT",
  "ALTER TABLE wd_users ADD COLUMN website TEXT",
  "ALTER TABLE wd_users ADD COLUMN pronouns TEXT",
  "ALTER TABLE wd_users ADD COLUMN birthday TEXT",
  "ALTER TABLE wd_users ADD COLUMN links TEXT",
  "ALTER TABLE wd_users ADD COLUMN banner TEXT",
  "ALTER TABLE wd_users ADD COLUMN accent TEXT",
  "ALTER TABLE wd_users ADD COLUMN prefs TEXT",
  "CREATE UNIQUE INDEX IF NOT EXISTS wd_idx_users_username ON wd_users(username COLLATE NOCASE)",
];

/** v3: kustomisasi profil sesi tamu (kedaluwarsa 30 hari tanpa aktivitas). */
const guestV3 = [
  `CREATE TABLE IF NOT EXISTS wd_guest_profiles (
    id TEXT PRIMARY KEY,
    data TEXT NOT NULL DEFAULT '{}',
    updated_at INTEGER NOT NULL
  )`,
  "CREATE INDEX IF NOT EXISTS wd_idx_guest_profiles_upd ON wd_guest_profiles(updated_at)",
];

export { tables, purge, profileV2, guestV3 };
