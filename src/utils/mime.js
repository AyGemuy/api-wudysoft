import * as mt from "mime-types";

/** "png" | "a.png" | "image/png" → "image/png" (default octet-stream). */
const mime = (v) => mt.lookup(String(v || "")) || mt.contentType(String(v || "")) || "application/octet-stream";
/** "image/png" → "png" (default "bin"). */
const ext = (type) => mt.extension(String(type || "")) || "bin";

export { mime, ext, mt };
