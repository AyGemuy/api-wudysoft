/**
 * Skema Turso/libSQL. Tiap domain mengekspor `tables` (DDL idempoten) dan `purge` (DELETE data kedaluwarsa,
 * pengganti TTL index MongoDB). Waktu = INTEGER epoch milidetik.
 */
import * as users from "./users.js";
import * as chat from "./chat.js";
import * as content from "./content.js";
import * as games from "./games.js";
import * as system from "./system.js";

const parts = [users, chat, content, games, system];
const ddl = parts.flatMap((p) => p.tables);
const purge = parts.flatMap((p) => p.purge || []);

export { ddl, purge };
