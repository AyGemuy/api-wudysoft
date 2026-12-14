import * as oa from "@/lib/openapi";
import fs from "fs";
import path from "path";

function scanDirectory(dir, baseRoute = "") {
  let results = [];
  try {
    if (!fs.existsSync(dir)) return results;
    const items = fs.readdirSync(dir, { withFileTypes: true });
    for (const item of items) {
      if (item.name.startsWith("_")) continue;
      const fullPath = path.join(dir, item.name);
      if (item.isDirectory()) {
        results = results.concat(scanDirectory(fullPath, `${baseRoute}/${item.name}`));
      } else if (item.isFile() && /\.(js|jsx|ts|tsx)$/.test(item.name)) {
        const cleanName = item.name.replace(/\.(js|jsx|ts|tsx)$/, "");
        results.push(cleanName === "index" ? (baseRoute === "" ? "/" : baseRoute) : `${baseRoute}/${cleanName}`);
      }
    }
  } catch (error) {
    console.error("[Route-Scanner-Error]:", error.message);
  }
  return results;
}

export default {
  name: "routes",
  aliases: [],
  description: "Endpoint Routes",
  category: "system",
  example: "/api/system/routes",
  required: [],
  methods: ["GET"],
  path: "/api/system/routes",
  async execute({ req, res }) {
    if (req.method !== "GET") {
      return res.status(405).json({ status: "error", message: "Method Not Allowed" });
    }

    try {
      const pagesDir = path.join(process.cwd(), "pages");
      const scanned = scanDirectory(pagesDir);
      const uiPages = scanned
        .filter(function (r) {
          return !r.startsWith("/api");
        })
        .sort();
      let apiEndpoints = scanned
        .filter(function (r) {
          return r.startsWith("/api");
        })
        .sort();
      if (!apiEndpoints.length && oa.getSpec().paths) {
        apiEndpoints = Object.keys(oa.getSpec().paths).sort();
      }

      return res.status(200).json({
        status: "success",
        timestamp: new Date().toISOString(),
        stats: {
          total: uiPages.length + apiEndpoints.length,
          pagesCount: uiPages.length,
          apisCount: apiEndpoints.length,
        },
        routes: {
          pages: uiPages,
          apis: apiEndpoints,
        },
      });
    } catch (error) {
      return res.status(500).json({ status: "error", message: error.message });
    }
  },
};
