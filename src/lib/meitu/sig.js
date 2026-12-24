// Request signer for vesdk.meitu.com. Reimplements libnativeff.so
// (sha256 641a1ef30e6090f7f1b23bff13c445564216cc078f793870f4dc4459f317a179).
//
// The native signer builds `path + sorted(values) + secret(clientId) + sigTime`,
// MD5s it, then emits the hex with the two digits of every byte swapped. The swap
// is not cosmetic: the server rejects an unswapped digest with a signature-check
// failure.

import crypto from 'node:crypto';
import { SIG_VERSION, secretFor } from './secrets.js';

function md5NibbleSwapHex(buf) {
  const d = crypto.createHash('md5').update(buf).digest();
  let out = '';
  for (const b of d) {
    out += (b & 0x0f).toString(16) + (b >> 4).toString(16);
  }
  return out;
}

// Mirrors the path slicing v9k does before calling the native signer.
function pathOf(urlPath) {
  let p = urlPath || '';
  if (p.startsWith('/v')) {
    const i = p.indexOf('/', 2);
    p = i !== -1 ? p.slice(i + 1) : p;
  } else if (p.startsWith('/')) {
    p = p.slice(1);
  }
  return p;
}

/**
 * @param {string} path - Request path with the leading `/` or `/vN/` already stripped.
 * @param {string[]} values - Parameter values in send order; sorted internally.
 * @param {string} clientId - Signing clientId; must exist in the native secret table.
 * @param {number} [tsMs] - sigTime override, mainly for tests.
 * @returns {{sig: string, sigTime: string, sigVersion: string}}
 */
function sign(path, values, clientId, tsMs) {
  const ts = tsMs == null ? Date.now() : tsMs;
  const parts = [Buffer.from(path, 'utf8')];
  for (const v of values.map(String).slice().sort()) {
    parts.push(Buffer.from(v, 'utf8'));
  }
  parts.push(Buffer.from(secretFor(clientId), 'utf8'));
  parts.push(Buffer.from(String(ts), 'ascii'));
  const sig = md5NibbleSwapHex(Buffer.concat(parts));
  return { sig, sigTime: String(ts), sigVersion: SIG_VERSION };
}

/**
 * Appends `sig`/`sigTime`/`sigVersion` to a list of [key, value] pairs.
 *
 * @param {string} urlPath
 * @param {Array<[string, string]>} params
 * @param {string} clientId
 * @param {{token?: string, tsMs?: number}} [opts] - `token` is the Access-Token
 *   value, which the app also folds into the signature.
 * @returns {Array<[string, string]>}
 */
function signedParams(urlPath, params, clientId, opts = {}) {
  const values = params.map(([, v]) => String(v));
  if (opts.token) values.unshift(opts.token);
  const { sig, sigTime, sigVersion } = sign(pathOf(urlPath), values, clientId, opts.tsMs);
  return params.concat([['sig', sig], ['sigTime', sigTime], ['sigVersion', sigVersion]]);
}

export { sign, signedParams, pathOf, md5NibbleSwapHex };
