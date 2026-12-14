import * as d from "../client.js";
import * as v from "./validate.js";

const MAX_REQUESTS = 50;

function toDoc(r) {
  return (
    r && {
      _id: r.id,
      slug: r.slug,
      ownerId: r.owner_id,
      name: r.name,
      status: r.status,
      responseBody: r.response_body,
      total: r.total,
      requests: (d.pj(r.requests, []) || []).map(function (e) {
        return { ...e, at: new Date(e.at) };
      }),
      createdAt: d.dt(r.created_at),
      expiresAt: d.dt(r.expires_at),
    }
  );
}

// Webhook kedaluwarsa dianggap sudah terhapus (setara TTL index Mongo).
const LIVE = "expires_at > ?";

async function one(slug, ownerId) {
  return toDoc(
    await d.one(`SELECT * FROM wd_webhooks WHERE slug = ? AND owner_id = ? AND ${LIVE}`, [
      String(slug),
      String(ownerId),
      d.now(),
    ])
  );
}
async function byOwner(ownerId) {
  return (
    await d.all(`SELECT * FROM wd_webhooks WHERE owner_id = ? AND ${LIVE} ORDER BY created_at DESC, id DESC`, [
      String(ownerId),
      d.now(),
    ])
  ).map(toDoc);
}
async function cnt(ownerId) {
  return (
    await d.one(`SELECT COUNT(*) AS n FROM wd_webhooks WHERE owner_id = ? AND ${LIVE}`, [String(ownerId), d.now()])
  ).n;
}

async function add({ slug, ownerId, name, status = 200, responseBody, expiresAt }) {
  if (!slug) throw new v.VErr("Path `slug` is required.");
  if (!ownerId) throw new v.VErr("Path `ownerId` is required.");
  if (!expiresAt) throw new v.VErr("Path `expiresAt` is required.");
  const n = v.str("name", name, { max: 40, trim: false, fallback: "Webhook" });
  const body = v.str("responseBody", responseBody, { max: 2000, trim: false, fallback: '{"ok":true}' });
  const id = d.nid();
  await d.exec(
    "INSERT INTO wd_webhooks (id,slug,owner_id,name,status,response_body,total,requests,created_at,expires_at) VALUES (?,?,?,?,?,?,0,'[]',?,?)",
    [id, String(slug), String(ownerId), n, Number(status), body, d.now(), d.ms(expiresAt)]
  );
  return toDoc(await d.one("SELECT * FROM wd_webhooks WHERE id = ?", [id]));
}

/** patch: {name?, status?, responseBody?, clear?: boolean}. Mengembalikan doc terbaru atau null. */
async function upd(slug, ownerId, patch) {
  const sets = [];
  const args = [];
  if (patch.name !== undefined) {
    sets.push("name = ?");
    args.push(v.str("name", patch.name, { max: 40, trim: false }));
  }
  if (patch.status !== undefined) {
    sets.push("status = ?");
    args.push(Number(patch.status));
  }
  if (patch.responseBody !== undefined) {
    sets.push("response_body = ?");
    args.push(v.str("responseBody", patch.responseBody, { max: 2000, trim: false }));
  }
  if (patch.clear) {
    sets.push("requests = '[]'", "total = 0");
  }
  if (!sets.length) return one(slug, ownerId);
  const r = await d.exec(`UPDATE wd_webhooks SET ${sets.join(", ")} WHERE slug = ? AND owner_id = ?`, [
    ...args,
    String(slug),
    String(ownerId),
  ]);
  return r.changes ? one(slug, ownerId) : null;
}

async function del(slug, ownerId) {
  return (await d.exec("DELETE FROM wd_webhooks WHERE slug = ? AND owner_id = ?", [String(slug), String(ownerId)]))
    .changes;
}

/**
 * Catat request masuk secara atomik (simpan maks 50 terbaru, total+1) hanya jika belum kedaluwarsa.
 * entry.at boleh Date. Mengembalikan {status, responseBody} atau null.
 */
async function rec(slug, entry) {
  const e = { ...entry, at: new Date(entry.at ?? Date.now()).toISOString() };
  const rows = await d.all(
    `UPDATE wd_webhooks SET
       total = total + 1,
       requests = (SELECT json_group_array(json(v)) FROM (
         SELECT value AS v FROM (SELECT key, value FROM json_each(json_insert(requests, '$[#]', json(?))) ORDER BY key DESC LIMIT ${MAX_REQUESTS}) ORDER BY key ASC))
     WHERE slug = ? AND ${LIVE}
     RETURNING status, response_body`,
    [d.js(e), String(slug), d.now()]
  );
  return rows[0] ? { status: rows[0].status, responseBody: rows[0].response_body } : null;
}

export { one, byOwner, cnt, add, upd, del, rec };
