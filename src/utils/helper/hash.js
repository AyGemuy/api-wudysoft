import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";

function sha256(buffer) {
  return createHash("sha256").update(buffer).digest();
}
function sha1(data) {
  return createHash("sha1").update(data).digest("hex");
}
function md5(data) {
  return createHash("md5").update(data).digest("hex");
}
function hmac(algo, key, data, enc = "hex") {
  return createHmac(algo, key).update(data).digest(enc);
}

function b64url(str) {
  return str.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

/** String acak hex sepanjang `n` karakter. */
function rid(n = 16) {
  return randomBytes(Math.ceil(n / 2))
    .toString("hex")
    .slice(0, n);
}

export { sha256, sha1, md5, hmac, b64url, rid, randomUUID as uuid };
