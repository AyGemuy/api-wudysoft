/**
 * FormData berbasis paket `form-data` (menggantikan formdata-node).
 * `Blob` buatan di sini bersifat sinkron (berisi Buffer) sehingga `append(name, blob, filename)` tetap bekerja.
 * Dipakai bersama axios: header multipart (boundary) diisi otomatis oleh axios lewat getHeaders().
 */
import NodeFormData from "form-data";
import { Buffer } from "node:buffer";

function toBuf(p) {
  return Buffer.isBuffer(p)
    ? p
    : typeof p === "string"
      ? Buffer.from(p)
      : p instanceof ArrayBuffer
        ? Buffer.from(p)
        : ArrayBuffer.isView(p)
          ? Buffer.from(p.buffer, p.byteOffset, p.byteLength)
          : p?.buf
            ? p.buf
            : Buffer.from(String(p));
}

class Blob {
  constructor(parts = [], { type = "" } = {}) {
    this.buf = Buffer.concat(parts.map(toBuf));
    this.type = type;
    this.size = this.buf.length;
  }
  async arrayBuffer() {
    return this.buf.buffer.slice(this.buf.byteOffset, this.buf.byteOffset + this.buf.byteLength);
  }
  async text() {
    return this.buf.toString("utf8");
  }
}

class File extends Blob {
  constructor(parts, name, opts) {
    super(parts, opts);
    this.name = name;
  }
}

class FormData extends NodeFormData {
  append(name, value, opts) {
    if (value instanceof Blob) {
      const o = typeof opts === "string" ? { filename: opts } : { ...opts };
      o.filename ||= value.name || "blob";
      if (value.type && !o.contentType) o.contentType = value.type;
      return super.append(name, value.buf, o);
    }
    if (typeof value === "number" || typeof value === "boolean") value = String(value);
    return super.append(name, value, opts);
  }
  /** formdata-node API: set() = append() */
  set(name, value, opts) {
    return this.append(name, value, opts);
  }
  /** formdata-node API: properti headers */
  get headers() {
    return this.getHeaders();
  }
}

export { FormData, Blob, File };
