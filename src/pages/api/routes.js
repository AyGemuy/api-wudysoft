import * as oa from "@/lib/openapi";

export default {
  name: "routes",
  aliases: [],
  description: "Endpoint Routes",
  category: "general",
  example: "/api/routes",
  required: [],
  methods: ["GET"],
  path: "/api/routes",
  async execute({ req, res }) {
    try {
      const paths = oa.getSpec().paths || {};
      const routes = Object.entries(paths)
        .map(function ([routePath, ops]) {
          const segs = routePath
            .replace(/^\/api\/?/, "")
            .split("/")
            .filter(Boolean);
          const rawName = segs[segs.length - 1] || "Api";
          const name =
            rawName.startsWith("{") && rawName.endsWith("}")
              ? rawName
              : rawName.charAt(0).toUpperCase() + rawName.slice(1);
          const firstOp = ops?.get || ops?.post || Object.values(ops || {})[0];
          const params =
            Array.isArray(firstOp?.parameters) && firstOp.parameters.length
              ? firstOp.parameters.map(function (p) {
                  return {
                    name: p.name,
                    in: p.in || "query",
                    required: Boolean(p.required),
                  };
                })
              : [{ name: "prompt", in: "query", required: false }];
          return { path: routePath, name, params };
        })
        .sort(function (a, b) {
          return a.path.localeCompare(b.path);
        });

      return res.status(200).json(routes);
    } catch (error) {
      return res.status(500).json({ error: "Gagal mendeteksi rute", details: error.message });
    }
  },
};
