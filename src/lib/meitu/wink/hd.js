// Delivery -> poll -> result. Works without an account: a numeric `gid` satisfies
// the server's device gate, and the result arrives as a media URL.

import fs from 'node:fs';
import { buildDelivery } from './delivery.js';
import { randomGid } from './api.js';
import { mintGid } from './gid.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 29901 means the task record is not visible yet; 0 is the success code.
const PENDING = new Set([0, 29901]);

/**
 * Sends the delivery request, recovering from the 1999 refusal.
 *
 * 1999 is the render queue's way of saying the caller is not a device it knows:
 * an unregistered `gid` is served from a small pool, a registered one almost
 * always. So the first response to 1999 is to register a fresh device and retry
 * at once, without waiting, because a new id is usually accepted immediately. Only if
 * that is refused too does the request fall back to pacing: a new random id per
 * attempt, 1s apart at first so a short burst can slip through, then widening so
 * a genuinely saturated endpoint is not hammered.
 *
 * @param {object} client - VesdkClient (needs setGid).
 * @param {Record<string, string>} fields
 * @param {{retries?: number, rotateGid?: boolean, renewGid?: boolean,
 *   onProgress?: Function}} [opts] - `renewGid: false` skips the re-registration
 *   step and goes straight to pacing.
 * @returns {Promise<object>} Parsed delivery response (meta.code === 0).
 */
// Backoff schedule for paced retries. 1999 is a rate limit, not a cooldown: a
// tight loop is accepted within seconds while firing with no pause at all is not,
// so the early attempts are ~1s apart and then widen.
const RETRY_DELAYS_MS = [
  1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1200, 1500,
  2000, 3000, 5000, 8000, 12000, 20000, 30000,
];

async function deliverWithRetry(client, fields, opts = {}) {
  const max = opts.retries == null ? RETRY_DELAYS_MS.length : opts.retries;
  let last = null;
  let renewed = false;
  let paced = 0;
  for (let attempt = 0; ; attempt++) {
    const d = await client.delivery(fields);
    let dj;
    try { dj = JSON.parse(d.body); } catch { dj = { meta: { code: -1, error: String(d.body).slice(0, 200) } }; }
    const code = dj.meta && dj.meta.code;
    if (d.status === 200 && code === 0) return dj;
    last = dj.meta || dj;
    if (code === 1999) {
      if (!renewed && opts.renewGid !== false) {
        // Register a new device and retry straight away: a fresh id is normally
        // accepted immediately, so waiting here only delays the common case.
        renewed = true;
        const minted = await mintGid();
        if (minted) client.setGid(minted.gid);
        else if (opts.rotateGid !== false) client.setGid(randomGid());
        if (opts.onProgress) opts.onProgress({ phase: 'gid-renew', code, gid: client.gid });
        continue;
      }
      if (paced < max) {
        const base = RETRY_DELAYS_MS[Math.min(paced, RETRY_DELAYS_MS.length - 1)];
        const wait = Math.round(base * (0.85 + Math.random() * 0.3));
        if (opts.rotateGid !== false) client.setGid(randomGid());
        paced++;
        if (opts.onProgress) opts.onProgress({ phase: 'delivery-retry', attempt: paced, code, waitMs: wait, gid: client.gid });
        await sleep(wait);
        continue;
      }
    }
    const hint = code === 1999 ? ' (throttled: try later, or --gid <another number>)' : '';
    const err = new Error(`delivery failed: HTTP ${d.status} ${(last && last.error) || ''}${hint}`);
    err.response = dj;
    throw err;
  }
}

/**
 * Runs a full cloud task and waits for its result.
 *
 * @param {object} client - VesdkClient.
 * @param {string} sourceUrl - URL the Meitu worker can fetch; third-party hosts
 *   usually fail with error 21202.
 * @param {object} [opts]
 * @param {number} [opts.pollMs=5000]
 * @param {number} [opts.timeoutMs=900000]
 * @param {(resp: object, n: number) => void} [opts.onProgress]
 * @returns {Promise<{msgId: string, fields: object, result: object, raw: object}>}
 */
async function processVideo(client, sourceUrl, opts = {}) {
  const scenario = opts.scenario || 'ai_repair';
  const fields = opts.fields || buildDelivery(scenario, sourceUrl, opts);
  const dj = await deliverWithRetry(client, fields, opts);
  const msgId = dj.response.msg_id;
  const pollMs = opts.pollMs || 5000;
  const deadline = Date.now() + (opts.timeoutMs || 900000);

  let n = 0;
  while (Date.now() < deadline) {
    await sleep(pollMs);
    n++;
    const q = await client.query(msgId);
    const qj = JSON.parse(q.body);
    const r = qj.response || {};
    if (opts.onProgress) opts.onProgress(r, n);
    if (r.media_info_list && r.media_info_list.length && r.error_code === 0) {
      return { msgId, fields, result: r.media_info_list[0], raw: r };
    }
    if (r.error_code && !PENDING.has(r.error_code)) {
      const err = new Error(`task failed: ${r.error_code} ${r.error_msg || ''}`);
      err.response = r;
      throw err;
    }
  }
  throw new Error('timeout waiting for result');
}

async function download(url, outPath) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('download failed: HTTP ' + res.status);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(outPath, buf);
  return buf.length;
}

export { processVideo, download, randomGid, deliverWithRetry, sleep, RETRY_DELAYS_MS };
