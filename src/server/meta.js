/** Header identitas API (X-Author, X-Msg) — nilainya diatur di src/config/api.js (AUTHOR, MSG). */
import * as cfg from "../config/api.js";

const clean = (v) => String(v ?? "").replace(/[^\x20-\x7E]/g, "");
const AUTHOR = clean(cfg.AUTHOR);
const MSG = clean(cfg.MSG);

function stamp(res) {
  if (res.headersSent) return;
  if (AUTHOR) res.setHeader("X-Author", AUTHOR);
  if (MSG) res.setHeader("X-Msg", MSG);
}

export { stamp, AUTHOR, MSG };
