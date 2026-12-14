/**
 * Logger terminal modern untuk server kustom: warna 24-bit, lencana status/metode,
 * durasi berwarna (hijau → merah), dan banner ringkas. Hormati NO_COLOR & non-TTY.
 */
const useColor = !process.env.NO_COLOR && (process.stdout.isTTY || process.env.FORCE_COLOR);
function rgb(r, g, b) {
  return function (t) {
    return useColor ? `\x1b[38;2;${r};${g};${b}m${t}\x1b[39m` : String(t);
  };
}
function bg(r, g, b, fg = [10, 12, 20]) {
  return function (t) {
    return useColor ? `\x1b[48;2;${r};${g};${b}m\x1b[38;2;${fg[0]};${fg[1]};${fg[2]}m${t}\x1b[0m` : `[${t.trim()}]`;
  };
}
function sty(c) {
  return function (t) {
    return useColor ? `\x1b[${c}m${t}\x1b[0m` : String(t);
  };
}

const c = {
  dim: rgb(120, 128, 150),
  text: rgb(214, 220, 236),
  violet: rgb(167, 139, 250),
  cyan: rgb(103, 232, 249),
  green: rgb(74, 222, 128),
  yellow: rgb(250, 204, 21),
  red: rgb(248, 113, 113),
  pink: rgb(244, 114, 182),
  bold: sty("1"),
  under: sty("4"),
};

const METHOD = {
  GET: bg(103, 232, 249),
  POST: bg(74, 222, 128),
  PUT: bg(250, 204, 21),
  PATCH: bg(251, 146, 60),
  DELETE: bg(248, 113, 113),
  HEAD: bg(167, 139, 250),
  OPTIONS: bg(148, 163, 184),
};
function method(m) {
  const name = String(m || "GET").toUpperCase();
  return (METHOD[name] || bg(148, 163, 184))(` ${name.padEnd(6)} `);
}
function status(n) {
  const code = Number(n) || 200;
  const [r, g, b] =
    code >= 500 ? [248, 113, 113] : code >= 400 ? [250, 204, 21] : code >= 300 ? [103, 232, 249] : [74, 222, 128];
  return rgb(r, g, b)(`● ${code}`);
}
function dur(ms) {
  const safe = Math.max(0, Number(ms) || 0);
  const t = safe >= 1000 ? `${(safe / 1000).toFixed(2)}s` : `${safe}ms`;
  return (safe >= 1000 ? c.red : safe >= 300 ? c.yellow : c.dim)(t.padStart(7));
}
function clock() {
  return c.dim(new Date().toLocaleTimeString("id-ID", { hour12: false }).replace(/\./g, ":"));
}

function request(req, res, ms) {
  const rawUrl = String(req?.url || "/");
  const url = rawUrl.length > 90 ? `${rawUrl.slice(0, 89)}…` : rawUrl;
  const code = Number(res?.statusCode) || 200;
  const loc = code >= 300 && code < 400 && res?.getHeader?.("location") ? c.dim(` → ${res.getHeader("location")}`) : "";
  console.log(
    `${clock()} ${method(req?.method)} ${status(code)} ${dur(ms)}  ${url.startsWith("/api/") ? c.violet(url) : c.text(url)}${loc}`
  );
}

function tag(label, color) {
  return `${clock()} ${color(c.bold(label.padEnd(5)))}`;
}
function info(...a) {
  return console.log(tag("INFO", c.cyan), ...a);
}
function ok(...a) {
  return console.log(tag("OK", c.green), ...a);
}
function warn(...a) {
  return console.log(tag("WARN", c.yellow), ...a);
}
function error(...a) {
  return console.log(tag("ERR", c.red), ...a);
}

function banner({ port, dev, ips = [], config = [], bootMs }) {
  const line = c.dim("─".repeat(54));
  function row(k, v) {
    return `  ${c.dim(k.padEnd(14))} ${v}`;
  }
  const out = [
    "",
    `  ${c.bold(c.violet("◆ Wudysoft"))} ${c.dim("·")} ${c.text("Cyber Glass Platform")}  ${(dev ? bg(250, 204, 21) : bg(74, 222, 128))(dev ? " DEV " : " PROD ")}${bootMs ? c.dim(`  siap dalam ${bootMs}ms`) : ""}`,
    `  ${line}`,
    row("Local", c.under(c.cyan(`http://localhost:${port}`))),
    ...ips.map(function (ip, i) {
      return row(i ? "" : "Network", c.under(c.cyan(`http://${ip}:${port}`)));
    }),
    `  ${line}`,
    ...config.map(function ([k, v, good]) {
      return row(k, good === null ? c.dim(`○ ${v}`) : good ? c.green(`✔ ${v}`) : c.red(`✖ ${v}`));
    }),
    "",
  ];
  console.log(out.join("\n"));
}

export { c, request, info, ok, warn, error, banner };
