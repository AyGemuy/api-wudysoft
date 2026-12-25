/* Disalin dari wink-ai (MIT, © Nixel, lihat ./LICENSE), disesuaikan formatnya. */
import * as features from "./features.js";
const OPERATION_TYPE = {
  quality: 1,
  super: 2,
  denoise: 3,
  color: 4,
  night: 5,
  frames: 6,
  shake: 7
};
const LEVEL_POLLING = /* @__PURE__ */ new Map([
  ["quality:1:1", 1],
  ["quality:1:2", 11],
  ["quality:1:3", 13],
  ["quality:1:4", 54],
  ["quality:0:1", 2],
  ["quality:0:2", 12],
  ["quality:0:3", 24],
  ["quality:0:4", 55],
  ["super:1:1", 5],
  ["super:1:2", 5],
  ["super:1:3", 5],
  ["super:0:1", 6],
  ["super:0:2", 6],
  ["super:0:3", 6],
  ["denoise:1:1", 9],
  ["denoise:1:2", 9],
  ["denoise:1:3", 9],
  ["denoise:0:1", 10],
  ["denoise:0:2", 10],
  ["denoise:0:3", 10],
  ["color:1:1", 14],
  ["color:0:1", 15],
  ["night:1:1", 19],
  ["night:1:2", 19],
  ["night:0:1", 20],
  ["night:0:2", 20],
  ["frames:1:1", 4],
  ["shake:1:1", null],
  ["shake:1:2", null],
  ["shake:1:3", null]
]);
function aiRepairParam(kind, level, video, openDegree) {
  const p = {};
  if (kind === "quality" && video && level === 3) {
    if (openDegree != null) p.open_degree = openDegree;
  } else if (kind === "quality" && !video && [1, 2, 3].includes(level)) {
    p.return_ext = 1;
  } else if (kind === "super") {
    p.sr_mode = level === 1 ? 1 : level === 2 ? 2 : 3;
  } else if (kind === "denoise") {
    p.denoise_level = { 1: "low", 2: "median", 3: "high" }[level];
  } else if (kind === "night") {
    p.denoise_level = { 1: "low", 2: "median" }[level];
  }
  return p;
}
function buildOperations(ops, { video = true, openDegree = null, aiRepair = true } = {}) {
  const operationList = [];
  const params = {};
  for (const [kind, level] of ops) {
    operationList.push({ type: OPERATION_TYPE[kind], level });
    const key = LEVEL_POLLING.get(`${kind}:${video ? 1 : 0}:${level}`);
    if (key != null) params[String(key)] = aiRepairParam(kind, level, video, openDegree);
  }
  const out = { ext_params: JSON.stringify({ operationList }) };
  if (aiRepair) out.quality_ai_params = JSON.stringify(params);
  return out;
}
function buildDelivery(scenario, sourceUrl, opts = {}) {
  if (opts.feature) {
    opts = features.applyFeature(opts);
    scenario = opts.scenario;
  }
  if (scenario === "ai_repair") {
    const video = opts.video !== false;
    const operations = opts.operations || [["quality", opts.level || 1]];
    const { quality_ai_params, ext_params } = buildOperations(
      operations,
      { video, openDegree: opts.openDegree }
    );
    const uhd = operations.some(([kind, level]) => kind === "quality" && Number(level) === 4);
    if (uhd) {
      return {
        type: opts.type || (video ? "54" : "55"),
        source_url: sourceUrl,
        media_info: opts.mediaInfo || "{}",
        j420_trans: opts.j420Trans == null ? "0" : String(opts.j420Trans),
        classical: "1"
      };
    }
    return {
      type: opts.type || (video ? "22" : "23"),
      source_url: sourceUrl,
      media_info: opts.mediaInfo || "{}",
      quality_ai_params,
      ext_params,
      j420_trans: opts.j420Trans == null ? "0" : String(opts.j420Trans)
    };
  }
  if (scenario === "pro") {
    const { ext_params } = buildOperations([["quality", opts.level || 1]], { video: true, aiRepair: false });
    return {
      type: opts.type || "124",
      source_url: sourceUrl,
      media_info: opts.mediaInfo || "{}",
      ext_params,
      j420_trans: opts.j420Trans == null ? "0" : String(opts.j420Trans)
    };
  }
  if (scenario === "plain") {
    if (!opts.type) throw new Error('scenario "plain" needs opts.type (the polling type)');
    const fields = {
      type: String(opts.type),
      source_url: sourceUrl,
      media_info: opts.mediaInfo || "{}",
      j420_trans: opts.j420Trans == null ? "0" : String(opts.j420Trans)
    };
    for (const [k, v] of Object.entries(opts.params || {})) if (v != null) fields[k] = String(v);
    return fields;
  }
  return {
    type: opts.type || "1",
    source_url: sourceUrl,
    media_info: opts.mediaInfo || "{}",
    open_degree: String(opts.openDegree == null ? 0 : opts.openDegree),
    j420_trans: "0"
  };
}
export {
  LEVEL_POLLING,
  OPERATION_TYPE,
  buildDelivery,
  buildOperations
};
