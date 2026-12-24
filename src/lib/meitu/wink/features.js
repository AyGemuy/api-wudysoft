// Named render features. Each entry is one delivery wire type that completed a
// full upload → deliver → poll → download run from this client, together with the
// media kind and extra form fields it needs. Catalog entries still missing input
// (masks, style params, material bundles) are listed in docs/18 instead.

const FEATURES = {
  'quality-hd': {
    type: '2',
    media: 'photo',
    title: 'Quality HD',
    module: '画质修复 / 高清',
    note: '2x photo upscale; 1024x1536 becomes 2048x3072',
    aliases: ['hd-photo', 'upscale'],
  },
  'super-res': {
    type: '6',
    media: 'photo',
    title: 'Super resolution (photo)',
    module: '分辨率修复 / AI 超清',
    params: { sr_mode: '1' },
    gears: { '1080p': '1', '2k': '2', '4k': '3', '8k': '4' },
    note: 'sr_mode picks the output size: 1080p, 2K, 4K or 8K long edge',
    aliases: ['super', 'sr', 'upscale-sr'],
  },
  'portrait-enhance': {
    type: '10',
    media: 'photo',
    title: 'Portrait enhance',
    module: '画质修复 / 人像增强',
    aliases: ['portrait'],
  },
  'color-enhance': {
    type: '11',
    media: 'photo',
    title: 'Color boost',
    module: '色彩增强',
    note: 'returns a one-frame MP4 (H.264, 25 fps)',
    aliases: ['color-boost', 'vivid'],
  },
  'color-unify': {
    type: '12',
    media: 'photo',
    title: 'Color unify',
    module: '色调统一',
    note: 'upscales to about 3.3x while matching tone',
    aliases: ['white-balance', 'tone-unify'],
  },
  'night-enhance': {
    type: '14',
    media: 'photo',
    title: 'Night enhance (medium)',
    module: '夜景提升 / 中档',
    aliases: ['night'],
  },
  denoise: {
    type: '8',
    media: 'photo',
    title: 'Denoise (low)',
    module: '噪点消除 / 低档',
    aliases: ['noise'],
  },
  'text-erase': {
    type: '15',
    media: 'photo',
    title: 'Text erase',
    module: '去水印 / 文字消除',
    aliases: ['subtitle-erase', 'remove-text'],
  },
  'concert-restore': {
    type: '73',
    media: 'photo',
    title: 'Concert restore',
    module: '画质修复 / 演唱会修复',
  },
  'face-hd': {
    type: '90',
    media: 'photo',
    title: 'Face HD',
    module: 'AI美容 / 面部超清',
    note: 'returns a short MP4 on a photo input',
    aliases: ['face-super-res'],
  },
  'head-wrap': {
    type: '91',
    media: 'photo',
    title: 'Head wrap',
    module: '精致五官 / 头包脸',
  },
  'cinematic-photo': {
    type: '126',
    media: 'photo',
    title: 'Cinematic restore (photo)',
    module: '画质修复 / 影视级-图片',
  },
  'de-gray': {
    type: '124',
    media: 'photo',
    title: 'De-gray color adjust',
    module: '调色 / 去灰',
    note: '2x photo upscale',
  },
  'old-photo-restore': {
    type: '174',
    media: 'photo',
    title: 'Old photo restore',
    module: '老照片 / 老照片修复',
    aliases: ['old-photo', 'restore-old', 'de-scratch'],
  },
  'night-enhance-video': {
    type: '13',
    media: 'video',
    title: 'Night enhance (high)',
    module: '夜景提升 / 高档',
    aliases: ['night-video'],
  },
  'super-res-video': {
    type: '4',
    media: 'video',
    title: 'Super resolution 1080P (video)',
    module: '分辨率修复 / 1080P',
    params: { sr_mode: '1' },
    gears: { '1080p': '1' },
    aliases: ['super-video'],
  },
  'frame-interpolation': {
    type: '3',
    media: 'video',
    title: 'Frame interpolation',
    module: '视频补帧',
    aliases: ['frames', 'interpolate'],
  },
  'color-enhance-video': {
    type: '9',
    media: 'video',
    title: 'Color boost (video)',
    module: '色彩增强',
    aliases: ['color-boost-video'],
  },
  'watermark-erase': {
    type: '5',
    media: 'video',
    title: 'Watermark erase',
    module: '去水印 / 一键去印',
    aliases: ['remove-watermark'],
  },
  'expand-video': {
    type: '36',
    media: 'video',
    title: 'AI expand (video)',
    module: 'AI扩视频',
    aliases: ['outpaint-video', 'ai-expand'],
  },
  cutout: {
    type: '44',
    media: 'video',
    title: 'Video cutout',
    module: '视频抠像 / 自动抠像',
    aliases: ['matting', 'bg-remove'],
  },
};

const ALIASES = {};
for (const [key, f] of Object.entries(FEATURES)) {
  for (const a of f.aliases || []) ALIASES[a] = key;
}

function resolveFeature(name, opts = {}) {
  const key = ALIASES[name] || name;
  const f = FEATURES[key];
  if (!f) throw new Error(`unknown feature "${name}" (known: ${Object.keys(FEATURES).join(', ')})`);
  const params = Object.assign({}, f.params || {});
  if (opts.gear) {
    if (!f.gears) throw new Error(`feature "${key}" has no gears (${opts.gear})`);
    const v = f.gears[opts.gear];
    if (v == null) throw new Error(`unknown gear "${opts.gear}" for "${key}" (${Object.keys(f.gears).join(' | ')})`);
    params.sr_mode = v;
  }
  Object.assign(params, opts.params || {});
  return {
    key, type: String(f.type), video: f.media === 'video', media: f.media,
    title: f.title, params,
  };
}

// Turns `{ feature: 'super-res', gear: '2k', params: { ... } }` into the flat
// delivery options scenario/type/video/params.
function applyFeature(opts = {}) {
  if (!opts.feature) return opts;
  const f = resolveFeature(opts.feature, { gear: opts.gear, params: opts.params });
  return Object.assign({}, opts, {
    scenario: 'plain',
    type: String(f.type),
    video: f.media === 'video',
    params: f.params,
  });
}

function featureList() {
  return Object.keys(FEATURES).map((key) => ({ key, ...FEATURES[key] }));
}

export { FEATURES, ALIASES, resolveFeature, applyFeature, featureList };
