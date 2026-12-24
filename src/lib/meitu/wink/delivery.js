// Builds the POST /meitu_ai/delivery body, mirroring fb1 (AiRepairHelper.kt) and
// RealCloudHandler.delivery().
//
// The wire `type` is the app's polling type: 22/23 = AI_REPAIR, 123/124/246 =
// AI_REPAIR_PRO, 1 = VIDEO_REPAIR, and for the standalone features the
// `function_type` from GET /subscribe/func_list (see src/features.js).

import { applyFeature } from './features.js';

const OPERATION_TYPE = {
  quality: 1, super: 2, denoise: 3, color: 4, night: 5, frames: 6, shake: 7,
};

// `${kind}:${video ? 1 : 0}:${levelIndex}` -> the level's cloudPollingType, which
// is the key used inside quality_ai_params.
const LEVEL_POLLING = new Map([
  ['quality:1:1', 1], ['quality:1:2', 11], ['quality:1:3', 13], ['quality:1:4', 54],
  ['quality:0:1', 2], ['quality:0:2', 12], ['quality:0:3', 24],
  ['super:1:1', 5], ['super:1:2', 5], ['super:1:3', 5],
  ['super:0:1', 6], ['super:0:2', 6], ['super:0:3', 6],
  ['denoise:1:1', 9], ['denoise:1:2', 9], ['denoise:1:3', 9],
  ['denoise:0:1', 10], ['denoise:0:2', 10], ['denoise:0:3', 10],
  ['color:1:1', 14], ['color:0:1', 15],
  ['night:1:1', 19], ['night:1:2', 19], ['night:0:1', 20], ['night:0:2', 20],
  ['frames:1:1', 4],
  ['shake:1:1', null], ['shake:1:2', null], ['shake:1:3', null],
]);

// Which AiRepairParam fields a level contributes. Levels the app's switch-map does
// not list keep every field null, so Gson serialises them as `{}`.
function aiRepairParam(kind, level, video, openDegree) {
  const p = {};
  if (kind === 'quality' && video && level === 3) {
    if (openDegree != null) p.open_degree = openDegree;
  } else if (kind === 'quality' && !video && [1, 2, 3].includes(level)) {
    p.return_ext = 1;
  } else if (kind === 'super') {
    p.sr_mode = level === 1 ? 1 : (level === 2 ? 2 : 3);
  } else if (kind === 'denoise') {
    p.denoise_level = { 1: 'low', 2: 'median', 3: 'high' }[level];
  } else if (kind === 'night') {
    p.denoise_level = { 1: 'low', 2: 'median' }[level];
  }
  return p;
}

/**
 * @param {Array<[string, number]>} ops - (kind, level) pairs, e.g. [['quality', 1]].
 * @param {{video?: boolean, openDegree?: number|null, aiRepair?: boolean}} [opts]
 *   `aiRepair: false` drops quality_ai_params, which the server only wants for
 *   the AI_REPAIR engine.
 * @returns {{quality_ai_params?: string, ext_params: string}} JSON strings.
 */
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

/**
 * @param {'ai_repair'|'pro'|'quality_hd'|'plain'} scenario - `plain` sends only the
 *   wire type, source and media descriptor, which is what the standalone cloud
 *   features (color enhance, defogging, ai draw, super, denoise, ...) expect.
 * @returns {Record<string, string>} form fields for /meitu_ai/delivery.
 */
function buildDelivery(scenario, sourceUrl, opts = {}) {
  if (opts.feature) {
    opts = applyFeature(opts);
    scenario = opts.scenario;
  }
  if (scenario === 'ai_repair') {
    // Matches the app's default "HD / dasar": only quality is enabled (level 1 ->
    // polling 1 -> quality_ai_params {"1":{}}). Denoise/super/... are opt-in.
    const operations = opts.operations || [['quality', opts.level || 1]];
    const { quality_ai_params, ext_params } = buildOperations(operations,
      { video: opts.video !== false, openDegree: opts.openDegree });
    return {
      type: opts.type || (opts.video === false ? '23' : '22'),
      source_url: sourceUrl,
      media_info: opts.mediaInfo || '{}',
      quality_ai_params,
      ext_params,
      j420_trans: opts.j420Trans == null ? '0' : String(opts.j420Trans),
    };
  }
  if (scenario === 'pro') {
    const { ext_params } = buildOperations([['quality', opts.level || 1]], { video: true, aiRepair: false });
    return {
      type: opts.type || '124',
      source_url: sourceUrl,
      media_info: opts.mediaInfo || '{}',
      ext_params,
      j420_trans: opts.j420Trans == null ? '0' : String(opts.j420Trans),
    };
  }
  if (scenario === 'plain') {
    // `type` is the function_type of the feature (see src/features.js).
    if (!opts.type) throw new Error('scenario "plain" needs opts.type (the polling type)');
    const fields = {
      type: String(opts.type),
      source_url: sourceUrl,
      media_info: opts.mediaInfo || '{}',
      j420_trans: opts.j420Trans == null ? '0' : String(opts.j420Trans),
    };
    // Extra form fields (the Retrofit @nt8 map), e.g. formula_style or sr_mode.
    for (const [k, v] of Object.entries(opts.params || {})) if (v != null) fields[k] = String(v);
    return fields;
  }
  // quality_hd goes through the classic VIDEO_REPAIR engine (polling type 1).
  return {
    type: opts.type || '1',
    source_url: sourceUrl,
    media_info: opts.mediaInfo || '{}',
    open_degree: String(opts.openDegree == null ? 0 : opts.openDegree),
    j420_trans: '0',
  };
}

export { buildOperations, buildDelivery, OPERATION_TYPE, LEVEL_POLLING };
