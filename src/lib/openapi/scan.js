/**
 * Pemindai route (hanya Node: dipakai next.config saat build, dan fallback saat `next dev`).
 * Route berformat objek dibaca dari literal metadata di atas `execute`; route lama dianalisis heuristik.
 * Tidak ada file hasil generate: indeks ditanam ke bundle lewat DefinePlugin (`__API_INDEX__`).
 */
import fs from "node:fs";
import path from "node:path";
import * as acorn from "acorn";

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];
const SKIP_FILES = new Set(["[[...path]].js", "socket.js"]);
const SKIP_ROUTES = new Set(["/api/playground/endpoints", "/api/routes", "/api/live"]);

/* ---------- metadata literal ---------- */
function lit(n) {
  switch (n.type) {
    case "Literal":
      return n.value;
    case "TemplateLiteral":
      return n.expressions.length ? undefined : n.quasis.map((q) => q.value.cooked).join("");
    case "ArrayExpression":
      return n.elements.map(lit);
    case "ObjectExpression": {
      const o = {};
      for (const p of n.properties) {
        if (p.type !== "Property" || p.computed || p.kind !== "init") continue;
        const k = p.key.name ?? p.key.value;
        if (p.value.type === "FunctionExpression" || p.value.type === "ArrowFunctionExpression") continue;
        const v = lit(p.value);
        if (v !== undefined) o[k] = v;
      }
      return o;
    }
    case "UnaryExpression":
      return n.operator === "-" ? -lit(n.argument) : undefined;
    default:
      return undefined;
  }
}

/** Ambil metadata dari `export default { ... }` atau `const x = { ... }; export { x as default }`. */
function readMeta(src) {
  const name = /(^|\n)export\s*\{\s*(?:config\s*,\s*)?([A-Za-z_$][\w$]*)\s+as\s+default\b/.exec(src)?.[2];
  const m =
    /(^|\n)export default \{/.exec(src) ||
    (name && new RegExp(`(^|\\n)const ${name.replace(/\$/g, "\\$")} = \\{`).exec(src));
  if (!m) return null;
  const start = m.index + m[0].length - 1;
  const ex = /\n\s*(?:async\s+)?execute\s*\(/.exec(src.slice(start));
  if (!ex) return null;
  const head = src.slice(start, start + ex.index).replace(/,?\s*$/, "") + "\n}";
  try {
    const node = acorn.parseExpressionAt(head, 0, { ecmaVersion: "latest" });
    return lit(node);
  } catch {
    return null;
  }
}

/* ---------- analisis heuristik untuk route lama ---------- */
function parseDestructure(src) {
  const items = [];
  let depth = 0;
  let cur = "";
  for (const ch of src) {
    if ("{[(".includes(ch)) depth++;
    if ("}])".includes(ch)) depth--;
    if (ch === "," && depth === 0) {
      items.push(cur);
      cur = "";
    } else cur += ch;
  }
  if (cur.trim()) items.push(cur);
  return items
    .map((x) =>
      x
        .trim()
        .replace(/\/\/.*$/gm, "")
        .trim()
    )
    .filter((x) => x && !x.startsWith("..."))
    .map((x) => x.split("=")[0].split(":")[0].trim())
    .filter((x) => /^[A-Za-z_$][\w$]*$/.test(x));
}

function analyzeLegacy(src) {
  const methods = new Set();
  for (const m of src.matchAll(/case\s+["'`](GET|POST|PUT|PATCH|DELETE)["'`]\s*:/g)) methods.add(m[1]);
  for (const m of src.matchAll(/req\.method\s*[!=]==?\s*["'`](GET|POST|PUT|PATCH|DELETE)["'`]/g)) methods.add(m[1]);
  const names = new Set();
  for (const re of [
    /(?:const|let|var)\s*\{([^}]*)\}\s*=\s*req\.(?:query|body)\b/g,
    /(?:const|let|var)\s*\{([^}]*)\}\s*=\s*req\.method\s*===?\s*["'`]GET["'`]\s*\?\s*req\.query\s*:[^;]*?req\.body/g,
  ])
    for (const m of src.matchAll(re)) parseDestructure(m[1]).forEach((n) => names.add(n));
  for (const m of src.matchAll(/req\.(?:query|body)\.([A-Za-z_$][\w$]*)/g)) names.add(m[1]);
  if (!methods.size) methods.add("GET");
  if (/req\.body\b/.test(src) && ![...methods].some((x) => x !== "GET")) methods.add("POST");
  const options = {};
  for (const sw of src.matchAll(/switch\s*\(\s*([A-Za-z_$][\w$]*)\s*\)\s*\{/g)) {
    if (sw[1] === "req") continue;
    const vals = [...src.slice(sw.index, sw.index + 2500).matchAll(/case\s+["'`]([\w.-]+)["'`]\s*:/g)].map((x) => x[1]);
    if (vals.length && !vals.every((v) => METHODS.includes(v))) options[sw[1]] = [...new Set(vals)];
  }
  return {
    methods: [...methods].filter((x) => METHODS.includes(x)),
    optional: [...names],
    options,
    auth: /getServerSession|getSession\(|session\?*\.user/.test(src),
  };
}

/* ---------- walk ---------- */
const cap = (s) => s.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

function walk(dir, base = "", out = []) {
  for (const it of fs.readdirSync(dir, { withFileTypes: true })) {
    if (it.name.startsWith("_")) continue;
    const full = path.join(dir, it.name);
    if (it.isDirectory()) walk(full, `${base}/${it.name}`, out);
    else if (/\.js$/.test(it.name) && !SKIP_FILES.has(it.name)) {
      const n = it.name.replace(/\.js$/, "");
      out.push({ file: full, route: n === "index" ? base || "/" : `${base}/${n}` });
    }
  }
  return out;
}

/* ---------- contoh request otomatis ---------- */
const SAMPLE = [
  [/^(url|link|src|source|image|img|video|audio|file)$|url$|link$/i, "https://example.com"],
  [/^(id|uid|userid|user_id)$/i, "1"],
  [/^(page|limit|count|n|size|top|num|amount)$/i, "1"],
  [/^(lang|language|to|from|target)$/i, "id"],
  [/^(email|mail)$/i, "user@example.com"],
  [/^(username|user|name|nick)$/i, "wudysoft"],
];
const sample = (k) => SAMPLE.find(([re]) => re.test(k))?.[1] ?? "halo";

/** Contoh query dari parameter wajib (nilai pertama dari `options` bila ada); tanpa wajib → opsi pertama. */
function genQuery(meta) {
  const opts = meta.options || {};
  const req = (meta.required || []).filter((k) => typeof k === "string");
  const keys = req.length ? req : Object.keys(opts).slice(0, 1);
  const q = keys.map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(opts[k]?.[0] ?? sample(k))}`);
  return q.length ? `?${q.join("&")}` : "";
}

/**
 * Contoh request dibuat otomatis: path dari lokasi file + query dari parameter (`required`/`options`).
 * `example` di route hanya opsional untuk menimpa ("?q=x" = query khusus; diawali "/" = dipakai apa adanya).
 */
function autoExample(route, ex, meta = {}) {
  const url = route.replace(/\{(\w+)\}/g, "$1");
  if (!ex) return url + genQuery(meta);
  return ex.startsWith("/") ? ex : `${route}${ex.startsWith("?") ? "" : "?"}${ex}`;
}

/** → [{ path, name, aliases, description, category, example, required, optional, options, methods, auth }] */
function scan(root = path.join(process.cwd(), "src", "pages", "api")) {
  const list = [];
  for (const f of walk(root)) {
    const raw = "/api" + (f.route === "/" ? "" : f.route);
    if (/\[\.\.\./.test(raw) || SKIP_ROUTES.has(raw)) continue;
    const route = raw.replace(/\[(\w+)\]/g, "{$1}");
    const src = fs.readFileSync(f.file, "utf8");
    const segs = route.split("/").filter(Boolean);
    const meta = readMeta(src);
    if (meta?.execute === undefined && meta && (meta.name || meta.path || meta.category)) {
      list.push({
        path: route, // selalu diturunkan dari lokasi file (tidak ditulis di route)
        name: meta.name || segs.slice(1).join("-"),
        aliases: meta.aliases || [],
        description: meta.description || "",
        category: meta.category || segs[1] || "general",
        example: autoExample(route, meta.example, meta),
        required: meta.required || [],
        optional: meta.optional || [],
        options: meta.options || {},
        methods: meta.methods || ["GET", "POST"],
        auth: !!meta.auth,
        file: path.relative(root, f.file),
      });
    } else {
      const a = analyzeLegacy(src);
      list.push({
        path: route,
        name: segs.slice(1).join("-") || "root",
        aliases: [],
        description: "",
        category: segs.length > 2 ? segs[1] : "general",
        example: "",
        required: [],
        optional: a.optional,
        options: a.options,
        methods: a.methods,
        auth: a.auth,
        legacy: true,
        file: path.relative(root, f.file),
      });
    }
  }
  return list.sort((a, b) => a.path.localeCompare(b.path));
}

export { scan, readMeta, cap, autoExample };
