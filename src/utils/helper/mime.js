import * as mt from "mime-types";

/** "png" | "a.png" | "image/png" → "image/png" (default octet-stream). */
function mime(v) {
  return mt.lookup(String(v || "")) || mt.contentType(String(v || "")) || "application/octet-stream";
}
/** "image/png" → "png" (default "bin"). */
function ext(type) {
  return mt.extension(String(type || "")) || "bin";
}

export { mime, ext, mt };
