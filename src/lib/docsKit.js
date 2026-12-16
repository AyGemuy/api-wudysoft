/** Util dokumentasi OpenAPI: operasi, contoh nilai, dan potongan kode. */
const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];
const slug = (m, p) =>
  `${m}-${p}`
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();

function buildOps(spec) {
  const ops = [];
  for (const [path, item] of Object.entries(spec.paths || {})) {
    for (const m of METHODS) {
      const op = item[m];
      if (!op) continue;
      ops.push({
        id: slug(m, path),
        method: m.toUpperCase(),
        path,
        tag: (op.tags && op.tags[0]) || "default",
        summary: op.summary || "",
        description: op.description || "",
        secure: !!(op.security && op.security.length),
        params: [...(item.parameters || []), ...(op.parameters || [])],
        body: op.requestBody || null,
        responses: op.responses || {},
      });
    }
  }
  return ops;
}

const sample = (schema) => {
  if (!schema) return "string";
  if (schema.example !== undefined) return schema.example;
  if (schema.enum?.length) return schema.enum[0];
  if (schema.type === "object")
    return Object.fromEntries(
      Object.entries(schema.properties || {})
        .slice(0, 6)
        .map(([k, v]) => [k, sample(v)])
    );
  if (schema.type === "array") return [sample(schema.items)];
  if (schema.type === "integer" || schema.type === "number") return 1;
  if (schema.type === "boolean") return true;
  return "string";
};

function snippets(op, base) {
  const q = op.params
    .filter((p) => p.in === "query" && p.required)
    .map((p) => `${p.name}=${encodeURIComponent(sample(p.schema))}`);
  const url = `${base}${op.path.replace(/\{(\w+)\}/g, (_, k) => `:${k}`)}${q.length ? `?${q.join("&")}` : ""}`;
  const bodySchema = op.body?.content?.["application/json"]?.schema;
  const hasBody = bodySchema && !["GET", "HEAD"].includes(op.method);
  const json = hasBody ? JSON.stringify(sample(bodySchema), null, 2) : "";
  const curl = [
    `curl -X ${op.method} '${url}'`,
    hasBody && `  -H 'Content-Type: application/json'`,
    hasBody && `  -d '${json.replace(/\n\s*/g, " ")}'`,
  ]
    .filter(Boolean)
    .join(" \\\n");
  const fetchJs = `const res = await fetch('${url}', {\n  method: '${op.method}',\n  headers: {${hasBody ? `\n    'Content-Type': 'application/json',` : ""}\n  },${hasBody ? `\n  body: JSON.stringify(${json.replace(/\n/g, "\n  ")}),` : ""}\n});\nconst data = await res.json();`;
  const py = `import requests\n\nres = requests.request('${op.method}', '${url}'${hasBody ? `,\n  json=${json.replace(/\n/g, "\n  ")}` : ""})\nprint(res.json())`;
  return { curl, js: fetchJs, py };
}

const statusClass = (c) => (c.startsWith("2") ? "ok" : c.startsWith("4") ? "warn" : "err");

export { buildOps, sample, snippets, statusClass };
