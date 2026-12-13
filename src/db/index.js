/**
 * Pintu masuk database (Turso/libSQL, cadangan SQLite lokal).
 *
 *   import * as db from "@/db";
 *   import * as posts from "@/db/repos/posts";
 *   await db.open();            // pengganti connectMongo()
 *   const rows = await db.all("SELECT ...", [args]);
 */
import { open } from "./client.js";

export * from "./client.js";
export { open as default };
