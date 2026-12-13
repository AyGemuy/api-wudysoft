/** Pembangun dokumen OpenAPI 3 dari indeks route (lihat scan.js). Ringkas: respons dibagi lewat $ref. */
import { REGISTRY } from "./registry.js";

const cap = (s) => s.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);

function merge(base, extra) {
  const out = { ...base };
  for (const [k, v] of Object.entries(extra || {})) {
    if (k === "parameters") continue;
    out[k] = isObj(v) && isObj(out[k]) ? merge(out[k], v) : v;
  }
  return out;
}

/** Tebak tipe + contoh dari nama parameter. */
function guess(name) {
  const n = name.toLowerCase();
  if (/(^|_)(page|limit|offset|count|size|ttl|max|min|timeout|skip|take)$/.test(n))
    return { type: "integer", example: n === "page" ? 1 : 10 };
  if (/^(is|has|enable|with|include)[A-Z_a-z]/.test(name)) return { type: "boolean", example: true };
  if (/email/.test(n)) return { type: "string", format: "email", example: "user@example.com" };
  if (/(^|_)(url|link|uri)$/.test(n) || /(url|link)$/.test(n))
    return { type: "string", format: "uri", example: "https://example.com" };
  if (/(^|_)(ids|tags|items|list|files)$/.test(n)) return { type: "array", items: { type: "string" }, example: ["a"] };
  if (/(^|_)(data|payload|options|meta|metadata|config|settings)$/.test(n))
    return { type: "object", additionalProperties: true, example: {} };
  if (/(^id$|_id$|Id$)/.test(name)) return { type: "string", example: "1" };
  if (/(prompt|query|search|^q$|text|message|content|body)/.test(n)) return { type: "string", example: "halo" };
  if (/(title)/.test(n)) return { type: "string", example: "Judul contoh" };
  if (/(name|author|username|user)/.test(n)) return { type: "string", example: "Wudysoft" };
  return { type: "string", example: "string" };
}

const ref = (n) => ({ $ref: `#/components/responses/${n}` });

function operation(e, method) {
  const query = method === "GET" || method === "DELETE";
  const names = [...new Set([...(e.required || []), ...(e.optional || [])])];
  const sch = (n) => {
    const { example, ...s } = guess(n);
    if (e.options?.[n]) s.enum = e.options[n];
    return { s, example: e.options?.[n]?.[0] ?? example };
  };

  const parameters = [];
  for (const m of e.path.matchAll(/\{(\w+)\}/g))
    parameters.push({ name: m[1], in: "path", required: true, schema: { type: "string" } });
  if (query)
    for (const n of names) {
      const { s, example } = sch(n);
      parameters.push({ name: n, in: "query", required: (e.required || []).includes(n), schema: s, example });
    }

  const op = {
    tags: [e.category],
    summary: e.name ? cap(e.name) : cap(e.path.split("/").slice(2).join(" ")),
    ...(e.description ? { description: e.description } : {}),
    operationId: `${method.toLowerCase()}_${e.path.replace(/[^\w]+/g, "_").replace(/^_|_$/g, "")}`,
    parameters,
    responses: { 200: ref("Ok"), 400: ref("BadRequest"), 429: ref("TooMany"), 500: ref("ServerError") },
  };
  if (e.aliases?.length) op["x-aliases"] = e.aliases;
  if (e.example) op["x-example"] = e.example;

  if (!query) {
    const props = {};
    const example = {};
    for (const n of names) {
      const { s, example: ex } = sch(n);
      props[n] = s;
      example[n] = ex;
    }
    op.requestBody = {
      required: (e.required || []).length > 0,
      content: {
        "application/json": {
          schema: names.length
            ? { type: "object", properties: props, ...(e.required?.length ? { required: e.required } : {}) }
            : { type: "object", additionalProperties: true },
          example,
        },
      },
    };
  }
  if (e.auth) {
    op.security = [{ cookieAuth: [] }];
    op.responses[401] = { description: "Belum login" };
  }
  return op;
}

/** index: hasil scan(); opts.category: batasi ke satu kategori. */
function buildSpec(index, { category, author, msg, version = "1.0.0", title = "Wudysoft API" } = {}) {
  const paths = {};
  const counts = {};
  for (const e of index) {
    counts[e.category] = (counts[e.category] || 0) + 1;
    if (category && e.category !== category) continue;
    for (const m of e.methods) (paths[e.path] ||= {})[m.toLowerCase()] = operation(e, m);
  }

  for (const [key, patch] of Object.entries(REGISTRY)) {
    const [method, route] = key.split(" ");
    const cat = (route.split("/")[2] || "general").toLowerCase();
    if (category && cat !== category.toLowerCase()) continue;
    const existing = paths[route]?.[method.toLowerCase()] || {
      tags: [cat],
      operationId: `${method.toLowerCase()}_${route.replace(/[^\w]+/g, "_").replace(/^_|_$/g, "")}`,
      parameters: [],
      responses: { 200: ref("Ok") },
    };
    const merged = merge(existing, patch);
    if (patch.parameters) {
      const byKey = new Map((existing.parameters || []).map((p) => [`${p.in}:${p.name}`, p]));
      for (const p of patch.parameters) byKey.set(`${p.in}:${p.name}`, p);
      merged.parameters = [...byKey.values()];
    }
    if (patch.security) merged.security = patch.security;
    (paths[route] ||= {})[method.toLowerCase()] = merged;
  }

  const ops = Object.values(paths).reduce((n, p) => n + Object.keys(p).length, 0);
  const cats = Object.keys(counts).sort();
  return {
    openapi: "3.0.3",
    info: {
      title,
      version,
      description:
        `Dibuat otomatis dari metadata route (${ops} operasi pada ${Object.keys(paths).length} path` +
        `${category ? `, kategori \`${category}\`` : ""}).\n\n` +
        "**Open source, tanpa API key.** Endpoint akun memakai sesi browser (cookie NextAuth) atau `Authorization: Bearer <apiToken>`.",
      ...(author ? { contact: { name: author } } : {}),
      ...(msg ? { "x-msg": msg } : {}),
    },
    servers: [{ url: "/", description: "Origin saat ini" }],
    tags: cats.map((name) => ({ name, description: `${counts[name]} endpoint` })),
    paths: Object.fromEntries(Object.entries(paths).sort(([a], [b]) => a.localeCompare(b))),
    components: {
      responses: {
        Ok: {
          description: "Berhasil",
          content: { "application/json": { schema: { type: "object", additionalProperties: true } } },
        },
        BadRequest: { description: "Permintaan tidak valid" },
        TooMany: { description: "Terlalu banyak permintaan (rate limit)" },
        ServerError: { description: "Kesalahan server" },
      },
      securitySchemes: {
        cookieAuth: { type: "apiKey", in: "cookie", name: "next-auth.session-token" },
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      },
    },
  };
}

const categories = (index) => {
  const c = {};
  for (const e of index) c[e.category] = (c[e.category] || 0) + 1;
  return Object.entries(c)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, count]) => ({ name, count }));
};

export { buildSpec, categories, guess };
