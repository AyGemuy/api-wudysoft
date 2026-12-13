import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";

const sha256 = (buffer) => createHash("sha256").update(buffer).digest();
const sha1 = (data) => createHash("sha1").update(data).digest("hex");
const md5 = (data) => createHash("md5").update(data).digest("hex");
const hmac = (algo, key, data, enc = "hex") => createHmac(algo, key).update(data).digest(enc);

function base64URLEncode(str) {
  return str.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

/** String acak hex sepanjang `n` karakter. */
const rid = (n = 16) =>
  randomBytes(Math.ceil(n / 2))
    .toString("hex")
    .slice(0, n);

export { sha256, sha1, md5, hmac, base64URLEncode, rid, randomUUID as uuid };
