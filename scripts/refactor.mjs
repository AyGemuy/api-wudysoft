/**
 * Refaktor kode API berbasis acorn + acorn-walk (tanpa regenerasi kode: hanya sunting rentang teks).
 *   node scripts/refactor.mjs [--dry] [--arrows] [--names] [dir...]
 *  --arrows : arrow function → `function` (this → .bind(this); skip bila memakai arguments/super)
 *  --names  : singkatkan nama fungsi panjang (aman: hanya bila nama unik di file & semua pemakaian terlacak)
 * Default dir: src/pages/api src/utils src/server src/db
 */
import fs from "node:fs";
import path from "node:path";
import * as acorn from "acorn";
import * as walk from "acorn-walk";

const args = process.argv.slice(2);
const DRY = args.includes("--dry");
const DO_ARROWS = args.includes("--arrows") || !args.some((a) => a === "--names");
const DO_NAMES = args.includes("--names") || !args.some((a) => a === "--arrows");
const dirs = args.filter((a) => !a.startsWith("--"));
const ROOTS = dirs.length ? dirs : ["src/pages/api", "src/utils", "src/server", "src/db"];

const parse = (src) => acorn.parse(src, { ecmaVersion: "latest", sourceType: "module" });
// acorn-walk tidak mengunjungi nama properti non-komputed (obj.x, {x: 1}, kunci metode); basis ini menyertakannya
const BASE = walk.make(
  {
    MemberExpression(n, st, c) {
      c(n.object, st, "Expression");
      c(n.property, st, "Expression");
    },
    Property(n, st, c) {
      c(n.key, st, "Expression");
      if (n.value) c(n.value, st, "Expression");
    },
    MethodDefinition(n, st, c) {
      c(n.key, st, "Expression");
      c(n.value, st, "Expression");
    },
    PropertyDefinition(n, st, c) {
      c(n.key, st, "Expression");
      if (n.value) c(n.value, st, "Expression");
    },
  },
  walk.base
);
const isFn = (n) => n.type === "FunctionExpression" || n.type === "ArrowFunctionExpression";
const stats = { files: 0, arrows: 0, arrowSkip: 0, renamed: 0, failed: [] };

/* ================= arrow → function ================= */
function usesLexical(arrow) {
  // this / arguments / super / new.target milik arrow (abaikan fungsi biasa bersarang)
  const r = { this: false, bad: false };
  const visit = {
    ThisExpression() {
      r.this = true;
    },
    Super() {
      r.bad = true;
    },
    MetaProperty() {
      r.bad = true;
    },
    Identifier(n) {
      if (n.name === "arguments") r.bad = true;
    },
    FunctionExpression() {},
    FunctionDeclaration() {},
    ClassBody() {},
  };
  walk.recursive(arrow.body, null, visit);
  for (const p of arrow.params) walk.recursive(p, null, visit);
  return r;
}

function arrowEdits(src, ast) {
  const arrows = [];
  walk.fullAncestor(ast, (node, _s, anc) => {
    if (node.type === "ArrowFunctionExpression") arrows.push({ node, anc: anc.slice() });
  });
  // daun saja (tak memuat arrow lain) → rentang tidak bertabrakan
  const leaves = arrows.filter((a) => !arrows.some((b) => b !== a && b.node.start > a.node.start && b.node.end <= a.node.end));
  const edits = [];
  for (const { node, anc } of leaves) {
    const lex = usesLexical(node);
    if (lex.bad) {
      stats.arrowSkip++;
      continue;
    }
    const parent = anc[anc.length - 2];
    const params = node.params.length ? src.slice(node.params[0].start, node.params[node.params.length - 1].end) : "";
    const body =
      node.body.type === "BlockStatement"
        ? src.slice(node.body.start, node.body.end)
        : `{ return ${src.slice(node.body.start, node.body.end)}; }`;
    const asy = node.async ? "async " : "";
    const expr = `${asy}function (${params}) ${body}${lex.this ? ".bind(this)" : ""}`;

    // const f = () => {}  →  function f() {}
    if (
      !lex.this &&
      parent.type === "VariableDeclarator" &&
      parent.init === node &&
      parent.id.type === "Identifier"
    ) {
      const decl = anc[anc.length - 3];
      const holder = anc[anc.length - 4];
      if (
        decl.type === "VariableDeclaration" &&
        decl.kind === "const" &&
        decl.declarations.length === 1 &&
        ["Program", "BlockStatement", "ExportNamedDeclaration", "StaticBlock"].includes(holder?.type)
      ) {
        edits.push([decl.start, decl.end, `${asy}function ${parent.id.name}(${params}) ${body}`]);
        stats.arrows++;
        continue;
      }
    }
    // { run: () => {} } → { run() {} }
    if (
      !lex.this &&
      parent.type === "Property" &&
      parent.value === node &&
      !parent.computed &&
      !parent.shorthand &&
      parent.kind === "init" &&
      !parent.method &&
      (parent.key.type === "Identifier" || (parent.key.type === "Literal" && typeof parent.key.value === "string")) &&
      (parent.key.name ?? parent.key.value) !== "__proto__"
    ) {
      const k = src.slice(parent.key.start, parent.key.end);
      edits.push([parent.start, parent.end, `${asy}${k}(${params}) ${body}`]);
      stats.arrows++;
      continue;
    }
    edits.push([node.start, node.end, expr]);
    stats.arrows++;
  }
  return edits;
}

/* ================= singkatkan nama ================= */
const DICT = Object.fromEntries(
  `generate:gen random:rnd string:str number:num message:msg authentication:auth authorization:auth configuration:conf
configure:conf download:dl upload:upl image:img images:imgs video:vid audio:aud convert:cvt parameter:param parameters:params
options:opts option:opt callback:cb document:doc information:info element:el elements:els response:resp request:rqst
timestamp:ts directory:dir application:app environment:env function:fn object:obj array:arr source:src destination:dest
temporary:tmp buffer:buf header:hdr headers:hdrs session:sess username:uname password:pwd validate:chk validation:chk
initialize:init initialise:init process:proc processing:proc calculate:calc retrieve:get execute:run result:rslt results:rslts
embedding:emb extension:ext character:chr characters:chrs account:acct address:addr attribute:attr attributes:attrs
background:bg boolean:bool category:cat channel:chan command:cmd component:comp connection:conn context:ctx counter:cnt
current:cur database:db default:def definition:def description:desc device:dev duration:dur encode:enc decode:dec encrypt:enc
decrypt:dec encryption:enc decryption:dec error:err event:evt expression:expr filename:fname format:fmt identifier:id
index:idx instance:inst interval:intv language:lang library:lib location:loc manager:mgr maximum:max minimum:min module:mod
notification:notif operation:op original:orig output:out package:pkg position:pos previous:prev property:prop provider:prov
query:qry reference:ref register:reg registration:reg repository:repo resource:rsc selector:sel sequence:seq server:srv
service:svc signature:sig statistics:stats storage:store stream:strm subscription:sub template:tpl transaction:tx
user:usr utility:util version:ver websocket:ws window:win platform:plat payload:pld parse:prs fetch:fetch temp:tmp
download:dl cookie:ck cookies:cks extract:xtr create:mk update:upd delete:del remove:rm handler:hdl handle:hdl response:res data:dat content:cnt model:mdl token:tok title:ttl text:txt value:val values:vals request:req headers:hdrs config:cfg control:ctl client:cli parser:prs builder:bld helper:hlp formatter:fmt normalize:norm sanitize:san cleanup:clean transform:xform serialize:ser deserialize:deser compress:zip decompress:unzip generator:gen calculator:calc validator:chk checker:chk wrapper:wrap resolver:rsv adapter:adp factory:fac controller:ctl middleware:mw interceptor:icpt scraper:scr crawler:crl search:find results:rslts suggestion:sug suggestions:sugs recommendation:rec thumbnail:thumb metadata:meta`
    .split(/\s+/)
    .map((p) => p.split(":"))
);
const RESERVED = new Set(
  "break case catch class const continue debugger default delete do else enum export extends false finally for function if import in instanceof new null return super switch this throw true try typeof var void while with yield let static await async of get set arguments eval".split(
    " "
  )
);

function abbreviate(name) {
  const lead = /^_+/.exec(name)?.[0] || "";
  const core = name.slice(lead.length);
  if (!/^[a-z]/.test(core)) return null;
  const toks = core.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z]+|\d+/g);
  if (!toks || toks.join("") !== core) return null;
  const join = (arr) => arr.map((t, i) => (i === 0 ? t : t[0].toUpperCase() + t.slice(1))).join("");
  let out = toks.map((t) => DICT[t.toLowerCase()] || t.toLowerCase());
  let res = join(out);
  if (res.length >= 18) {
    out = out.map((t) => (t.length >= 8 ? t.slice(0, 5) : t));
    res = join(out);
  }
  res = lead + res;
  return res.length <= name.length - 3 && res !== name && !RESERVED.has(res) ? res : null;
}

const BIND_CTX = new Set(["VariableDeclarator", "CatchClause", "ClassDeclaration", "ClassExpression", "ImportSpecifier", "ImportDefaultSpecifier", "ImportNamespaceSpecifier", "RestElement", "ArrayPattern", "AssignmentPattern", "ObjectPattern"]);

function nameEdits(src, ast, shared) {
  // 1) kumpulkan semua identifier + konteksnya
  const occ = new Map(); // name -> [{node, anc}]
  const names = new Set(); // semua nama/properti/string di file (untuk cegah tabrakan)
  const classInfo = [];
  walk.fullAncestor(ast, (node, _s, anc) => {
    if (node.type === "Identifier" || node.type === "PrivateIdentifier") {
      names.add(node.name);
      if (node.type === "Identifier") (occ.get(node.name) || occ.set(node.name, []).get(node.name)).push({ node, anc: anc.slice() });
    } else if (node.type === "Literal" && typeof node.value === "string") names.add(node.value);
    else if (node.type === "TemplateElement") names.add(node.value.cooked);
  }, BASE);
  const exported = new Set();
  for (const n of ast.body) {
    if (n.type === "ExportNamedDeclaration") {
      if (n.declaration?.id) exported.add(n.declaration.id.name);
      for (const d of n.declaration?.declarations || []) if (d.id.name) exported.add(d.id.name);
      for (const s of n.specifiers) exported.add(s.local.name);
    }
    if (n.type === "ExportDefaultDeclaration" && n.declaration.id) exported.add(n.declaration.id.name);
  }
  const hasExtends = /\bextends\b/.test(src);
  const taken = new Set(names);
  const edits = [];
  const ctxRole = (node, parent) => {
    if (!parent) return "ref";
    if (parent.type === "MemberExpression" && parent.property === node && !parent.computed) return "prop";
    if ((parent.type === "Property" && parent.key === node && !parent.computed && !parent.shorthand) || ((parent.type === "MethodDefinition" || parent.type === "PropertyDefinition") && parent.key === node && !parent.computed)) return "key";
    if (parent.type === "ImportSpecifier" || parent.type === "ExportSpecifier" || parent.type === "LabeledStatement" || parent.type === "BreakStatement" || parent.type === "ContinueStatement") return "other";
    if (BIND_CTX.has(parent.type) && !(parent.type === "VariableDeclarator" && parent.init === node)) return "bind";
    if (parent.type === "Property" && parent.shorthand) return "shorthand";
    if ((parent.type === "FunctionDeclaration" || parent.type === "FunctionExpression" || parent.type === "ArrowFunctionExpression") && (parent.params.includes(node) || parent.id === node)) return "bind";
    return "ref";
  };

  // 2) kandidat: function declaration / const f = function / metode this-only
  const cands = [];
  walk.fullAncestor(ast, (node, _s, anc) => {
    if (node.type === "FunctionDeclaration" && node.id) cands.push({ kind: "fn", name: node.id.name, idNode: node.id });
    else if (node.type === "VariableDeclarator" && node.id.type === "Identifier" && node.init && isFn(node.init) && anc[anc.length - 2].kind === "const")
      cands.push({ kind: "fn", name: node.id.name, idNode: node.id });
    else if ((node.type === "MethodDefinition" && node.kind === "method" && !node.computed && node.key.type === "Identifier") ||
      (node.type === "PropertyDefinition" && !node.computed && node.key.type === "Identifier" && node.value && isFn(node.value)))
      cands.push({ kind: "method", name: node.key.name, keyNode: node.key, cls: anc[anc.length - 3] });
  }, BASE);

  const done = new Set();
  for (const c of cands) {
    if (c.name.length < 15 || done.has(c.name)) continue;
    const nn = abbreviate(c.name);
    if (!nn || taken.has(nn) || shared.reserved?.has(nn)) continue;
    const list = occ.get(c.name) || [];
    if (c.kind === "fn") {
      if (exported.has(c.name) && shared.noExport) continue;
      let ok = true;
      const sites = [];
      for (const { node, anc } of list) {
        const parent = anc[anc.length - 2];
        const role = ctxRole(node, parent);
        if (node === c.idNode) {
          sites.push(node);
          continue;
        }
        if (role === "ref") sites.push(node);
        else if (role === "shorthand") sites.push({ shorthand: parent });
        else if (role === "prop" || role === "key") continue;
        else {
          ok = false;
          break;
        }
      }
      // semua kemunculan non-prop harus satu deklarasi: deklarasi lain (mis. nama sama di scope lain) → skip
      const declCount = cands.filter((x) => x.kind === "fn" && x.name === c.name).length;
      if (!ok || declCount !== 1) continue;
      for (const s of sites) {
        if (s.shorthand) edits.push([s.shorthand.start, s.shorthand.end, `${c.name}: ${nn}`]);
        else edits.push([s.start, s.end, nn]);
      }
    } else {
      // metode: hanya modul non-ekspor, kelas tanpa extends, semua pemakaian lewat this.<nama>
      if (shared.noExport || hasExtends || exported.size) continue;
      if (new RegExp(`["'\`]${c.name}["'\`]`).test(src)) continue;
      let ok = true;
      const sites = [c.keyNode];
      for (const { node, anc } of list) {
        if (node === c.keyNode) continue;
        const parent = anc[anc.length - 2];
        const role = ctxRole(node, parent);
        if (role === "prop" && parent.object.type === "ThisExpression") sites.push(node);
        else {
          ok = false;
          break;
        }
      }
      // nama yang sama bisa dideklarasikan di kelas lain: samakan hanya jika semua definisi ikut diubah
      const defs = cands.filter((x) => x.kind === "method" && x.name === c.name);
      for (const d of defs) if (d.keyNode !== c.keyNode) sites.push(d.keyNode);
      if (!ok) continue;
      for (const s of new Set(sites)) edits.push([s.start, s.end, nn]);
    }
    taken.add(nn);
    done.add(c.name);
    stats.renamed++;
  }
  return edits;
}

/* ================= jalankan ================= */
function applyEdits(src, edits) {
  let out = src;
  for (const [s, e, x] of [...edits].sort((a, b) => b[0] - a[0] || b[1] - a[1])) out = out.slice(0, s) + x + out.slice(e);
  return out;
}

function walkDir(d, out = []) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) walkDir(p, out);
    else if (p.endsWith(".js")) out.push(p);
  }
  return out;
}

for (const root of ROOTS) {
  for (const file of walkDir(root)) {
    const orig = fs.readFileSync(file, "utf8");
    let src = orig;
    let ast;
    try {
      ast = parse(src);
    } catch {
      stats.failed.push(file + " (parse)");
      continue;
    }
    // modul bersama (utils/server/db): jangan ubah nama yang diekspor
    const shared = { noExport: !file.includes("pages/api") };
    try {
      if (DO_ARROWS) {
        for (let pass = 0; pass < 14; pass++) {
          const edits = arrowEdits(src, ast);
          if (!edits.length) break;
          const next = applyEdits(src, edits);
          try {
            ast = parse(next);
          } catch (e) {
            stats.failed.push(file + " (arrow: " + e.message + ")");
            break;
          }
          src = next;
        }
      }
      if (DO_NAMES) {
        const edits = nameEdits(src, ast, shared);
        if (edits.length) {
          const next = applyEdits(src, edits);
          try {
            parse(next);
            src = next;
          } catch (e) {
            stats.failed.push(file + " (names: " + e.message + ")");
          }
        }
      }
    } catch (e) {
      stats.failed.push(file + " (" + e.message + ")");
      continue;
    }
    if (src !== orig) {
      stats.files++;
      if (!DRY) fs.writeFileSync(file, src);
    }
  }
}
console.log(JSON.stringify({ ...stats, failed: stats.failed.length, failedSample: stats.failed.slice(0, 8) }, null, 1));
