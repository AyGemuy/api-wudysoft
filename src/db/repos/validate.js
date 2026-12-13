import * as d from "../client.js";

class VErr extends Error {
  constructor(message) {
    super(message);
    this.name = "ValidationError";
  }
}

/** Seperti cast ObjectId Mongoose: lempar error untuk id berbentuk salah (undefined/null → null). */
function cid(id) {
  if (id === undefined || id === null) return null;
  const s = String(id);
  if (!d.isId(s)) throw new Error(`Cast to ObjectId failed for value "${s}"`);
  return s;
}

/** Terapkan trim + required + maxlength seperti skema Mongoose. */
function str(path, value, { required = false, max, trim = true, fallback } = {}) {
  let v = value === undefined || value === null ? fallback : value;
  if (v === undefined || v === null) {
    if (required) throw new ValidationError(`Path \`${path}\` is required.`);
    return v;
  }
  v = String(v);
  if (trim) v = v.trim();
  if (required && v === "") throw new ValidationError(`Path \`${path}\` is required.`);
  if (max && v.length > max)
    throw new ValidationError(
      `Path \`${path}\` (\`${v.slice(0, 20)}...\`) is longer than the maximum allowed length (${max}).`
    );
  return v;
}

export { VErr, cid, str };
