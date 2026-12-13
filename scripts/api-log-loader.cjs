/**
 * Webpack loader (build-time): membungkus `export default` di src/pages/api/** dengan wrap() dari src/server/log.js
 * secara otomatis, sehingga route polos tetap tercatat. File yang sudah memakai log.wrap
 * tidak dibungkus dua kali.
 */
const path = require("path");

const EXPORT_DEFAULT_RE = /(^|\r?\n)export\s+default\s+/;

module.exports = function apiLogLoader(source) {
  if (/server\/log["']/.test(source) || !EXPORT_DEFAULT_RE.test(source)) return source;

  const logger = path.join(this.rootContext, "src", "server", "log.js").replace(/\\/g, "/");
  const out = source.replace(EXPORT_DEFAULT_RE, "$1const __wudysoftHandler = ");

  return (
    `import * as __wudysoftLog from ${JSON.stringify(logger)};\n` +
    `${out}\n;export default __wudysoftLog.wrap(__wudysoftHandler);\n`
  );
};
