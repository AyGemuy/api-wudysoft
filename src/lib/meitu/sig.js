/* Disalin dari wink-ai/zawa-ai (MIT, © Nixel, lihat ./LICENSE), disesuaikan formatnya. */
import * as crypto from "node:crypto";
import * as secrets from "./secrets.js";
function md5NibbleSwapHex(buf) {
  const d = crypto.createHash("md5").update(buf).digest();
  let out = "";
  for (const b of d) {
    out += (b & 15).toString(16) + (b >> 4).toString(16);
  }
  return out;
}
function pathOf(urlPath) {
  let p = urlPath || "";
  if (p.startsWith("/v")) {
    const i = p.indexOf("/", 2);
    p = i !== -1 ? p.slice(i + 1) : p;
  } else if (p.startsWith("/")) {
    p = p.slice(1);
  }
  return p;
}
function sign(path, values, clientId, tsMs) {
  const ts = tsMs == null ? Date.now() : tsMs;
  const parts = [Buffer.from(path, "utf8")];
  for (const v of values.map(String).slice().sort()) {
    parts.push(Buffer.from(v, "utf8"));
  }
  parts.push(Buffer.from(secrets.secretFor(clientId), "utf8"));
  parts.push(Buffer.from(String(ts), "ascii"));
  const sig = md5NibbleSwapHex(Buffer.concat(parts));
  return { sig, sigTime: String(ts), sigVersion: secrets.SIG_VERSION };
}
function signedParams(urlPath, params, clientId, opts = {}) {
  const values = params.map(([, v]) => String(v));
  if (opts.token) values.unshift(opts.token);
  const { sig, sigTime, sigVersion } = sign(pathOf(urlPath), values, clientId, opts.tsMs);
  return params.concat([["sig", sig], ["sigTime", sigTime], ["sigVersion", sigVersion]]);
}
export {
  md5NibbleSwapHex,
  pathOf,
  sign,
  signedParams
};
