/**
 * Dokumen OpenAPI yang selalu otomatis:
 *  - build/produksi: indeks route ditanam ke bundle oleh next.config (DefinePlugin `__API_INDEX__`)
 *  - `next dev`: route dipindai langsung (file baru langsung muncul, tanpa generate manual)
 */
import * as cfg from "@/config/api";
import { buildSpec, categories } from "./spec.js";

let devCache = { at: 0, list: null };
const specs = new Map();

function entries() {
  if (process.env.NODE_ENV === "development") {
    if (!devCache.list || Date.now() - devCache.at > 15_000) {
      const { scan } = require("./scan.js");
      devCache = { at: Date.now(), list: scan() };
      specs.clear();
    }
    return devCache.list;
  }
  // eslint-disable-next-line no-undef
  return (typeof __API_INDEX__ !== "undefined" ? __API_INDEX__ : []).map((e) => ({
    aliases: [],
    description: "",
    example: "",
    required: [],
    optional: [],
    options: {},
    methods: ["GET"],
    ...e,
  }));
}

/** Seluruh route atau satu kategori. */
function getSpec(category) {
  const list = entries();
  const key = category || "*";
  if (!specs.has(key))
    specs.set(
      key,
      buildSpec(list, {
        category,
        author: cfg.AUTHOR,
        msg: cfg.MSG,
        version: process.env.npm_package_version || "2.0.0",
      })
    );
  return specs.get(key);
}

const getCategories = () => categories(entries());
const getEntries = () => entries();

export { getSpec, getCategories, getEntries };
