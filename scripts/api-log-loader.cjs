/**
 * Webpack loader (build-time) untuk src/pages/api/**:
 *  - route berformat objek `export default { name, ..., async execute() {} }` dijalankan lewat serve()
 *    (src/server/serve.js): log + rate limit + header X-Author/X-Msg + parameter siap pakai.
 *  - route fungsi lama dibungkus wrap() dari src/server/log.js (kecuali yang sudah memakai log.wrap).
 */
const path = require("path");

const EXPORT_DEFAULT_RE = /(^|\r?\n)export\s+default\s+/;
const OBJECT_ROUTE_RE = /(^|\r?\n)export\s+default\s+\{/;
const EXECUTE_RE = /\r?\n\s*(?:async\s+)?execute\s*\(/;
// Gaya `const route = { ... }; export { route as default };`
const NAMED_DEFAULT_RE = /(^|\r?\n)export\s*\{\s*(?:config\s*,\s*)?([A-Za-z_$][\w$]*)\s+as\s+default\s*,?\s*\};?/;

module.exports = function apiLogLoader(source) {
  const src = (f) => path.join(this.rootContext, "src", ...f).replace(/\\/g, "/");

  const name = NAMED_DEFAULT_RE.exec(source)?.[2];
  const isNamedRoute = name && new RegExp(`(^|\\n)const ${name.replace(/\$/g, "\\$")} = \\{`).test(source);

  if ((OBJECT_ROUTE_RE.test(source) || isNamedRoute) && EXECUTE_RE.test(source)) {
    const out = isNamedRoute
      ? source.replace(NAMED_DEFAULT_RE, `$1const __wudysoftDef = ${name};`)
      : source.replace(OBJECT_ROUTE_RE, "$1const __wudysoftDef = {");
    return (
      `import * as __wudysoftServe from ${JSON.stringify(src(["server", "serve.js"]))};\n` +
      `${out}\n;export default __wudysoftServe.serve(__wudysoftDef);\n`
    );
  }

  if (/server\/log["']/.test(source) || !EXPORT_DEFAULT_RE.test(source)) return source;
  const out = source.replace(EXPORT_DEFAULT_RE, "$1const __wudysoftHandler = ");
  return (
    `import * as __wudysoftLog from ${JSON.stringify(src(["server", "log.js"]))};\n` +
    `${out}\n;export default __wudysoftLog.wrap(__wudysoftHandler);\n`
  );
};
