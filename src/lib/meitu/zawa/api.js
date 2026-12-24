// HTTP client for api.posters.meitu.com — the Meitu "poster" cloud that Zawa
// (X-Design, com.starii.xdesign) uses for its cloud image features.
//
// Every request is signed with `sig`/`sigTime`/`sigVersion`, exactly like the
// app's SigInterceptor does (see docs/02-request-signing.md).

import { signedParams } from '../sig.js';

const DEFAULT_BASE = 'https://api.posters.meitu.com';
// The poster Retrofit instance signs with this clientId. `PosterConfig.d()` returns
// another 19-digit id (6363893311003183725) that the server rejects with 签名异常, so
// this one was found by sweeping the native secret table until the server stopped
// answering 1010 — see docs/02-request-signing.md.
const SIGN_ID = '6184556633574670337';
const APP_ID = '178';
const APP_VERSION = '3.1.0';
const UA = `MTSJS-MTXX/${APP_VERSION}`;

/**
 * Per-request [key, value] pairs the app always sends. `Access-Token` and
 * `Gnum-Token` are header-only and optional: a guest request has neither, and
 * the signing payload simply contains one value less.
 */
class PosterClient {
  constructor(opts = {}) {
    this.base = (opts.base || DEFAULT_BASE).replace(/\/+$/, '');
    this.signId = opts.signId || SIGN_ID;
    this.accessToken = opts.accessToken || null;
    this.gnumToken = opts.gnumToken || null;
    this.abInfo = opts.abInfo || null;
    this.uid = opts.uid || '';
    this.timeout = opts.timeout || 30000;
    this.ua = opts.ua || UA;
    this.onRequest = opts.onRequest;
  }

  headers() {
    const h = {
      'User-Agent': this.ua,
      'MT-User-Agent': this.ua,
      'App-Id': APP_ID,
      'Client-Ogroupid': '0',
      'Client-OID': '0',
      'x-mtcc-client': JSON.stringify({ uid: this.uid }),
    };
    if (this.accessToken) h['Access-Token'] = this.accessToken;
    if (this.gnumToken) h['Gnum-Token'] = this.gnumToken;
    if (this.abInfo) h.ab_info = this.abInfo;
    return h;
  }

  async _send(method, path, params) {
    // The signer consumes the same values it appends, in the order the app
    // builds them: Access-Token first, then the parameters.
    const signed = signedParams('/' + path.replace(/^\//, ''), params, this.signId,
      this.accessToken ? { token: this.accessToken } : {});
    const qs = new URLSearchParams(signed).toString();
    const headers = this.headers();
    let url = `${this.base}/${path.replace(/^\//, '')}`;
    const init = { method, headers };
    if (method === 'GET') {
      url += (url.includes('?') ? '&' : '?') + qs;
    } else {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      init.body = qs;
    }
    if (this.onRequest) this.onRequest({ method, url, body: init.body });
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), this.timeout);
    init.signal = ctrl.signal;
    try {
      const res = await fetch(url, init);
      const text = await res.text();
      return { status: res.status, body: text };
    } finally {
      clearTimeout(timer);
    }
  }

  get(path, params = []) { return this._send('GET', path, params); }
  post(path, params = []) { return this._send('POST', path, params); }

  // --- cloud image endpoints, straight from the app's RestService (wx1) ---

  /**
   * `matting/image_restoration.json` — the 变清晰 ("make clear") family, i.e. the
   * HD / Ultra HD / UHD AI enhancer. Mirrors ClarityNewTask.getSeg() + createTask:
   * `with_algorithm` selects the gear and the parameter object carries the rest.
   *
   * @param {string} algorithm 'clearness_high' | 'clearness' | 'clearness_portrait' | 'ai_super_clear'
   * @param {string} imageUrl
   * @param {{width?: number, height?: number, png?: boolean, ticket?: string}} [opts]
   */
  enhance(algorithm, imageUrl, opts = {}) {
    const uhd = algorithm === 'ai_super_clear';
    const irMode = algorithm === 'clearness_high' ? 0
      : algorithm === 'clearness' ? 3
      : algorithm === 'clearness_portrait' ? 4
      : null;
    const parameter = {
      rsp_media_type: 'url',
      ir_mode: irMode,
      save_photo_format: opts.png ? 2 : 1,
      // only the AI gear sets these, and it also needs the source dimensions
      ...(uhd ? { create_value: 100, resemblance_value: 80, custom_size_flag: 1, hdr_value: 0 } : {}),
      ...(algorithm === 'clearness_portrait' ? { use_hd_face_opt: 1 } : {}),
    };
    const fields = [
      ['with_algorithm', algorithm],
      ['params', JSON.stringify({ parameter, media_info_list: mediaInfo(imageUrl, opts) })],
      ['ticket', opts.ticket || ''],
      ['transfer_id', opts.transferId || ''],
    ];
    if (uhd && opts.width != null && opts.height != null) {
      fields.push(['origin_img_width', String(opts.width)]);
      fields.push(['origin_img_height', String(opts.height)]);
    }
    return this.post('matting/image_restoration.json', fields);
  }

  /**
   * `matting/imagesr.json` — 无损改尺寸 (lossless resize / super resolution).
   * Mirrors MagnificationTask.createTask(). `sr_size_w/h` is the target size;
   * `max_width/max_height` cap it; `isDownScaling` picks the other endpoint.
   */
  magnification(imageUrl, opts = {}) {
    const parameter = {
      rsp_media_type: 'url',
      ir_mode: opts.irMode == null ? 0 : opts.irMode,
      sr_mode: opts.srMode == null ? 2 : opts.srMode,
      max_width: opts.maxWidth == null ? 8000 : opts.maxWidth,
      max_height: opts.maxHeight == null ? 8000 : opts.maxHeight,
      sr_size_w: opts.width,
      sr_size_h: opts.height,
      save_photo_format: opts.png ? 2 : 1,
    };
    return this.post(opts.downscale ? 'matting/dldownscaling.json' : 'matting/imagesr.json', [
      ['with_method', 'async'],
      ['params', JSON.stringify({ parameter, media_info_list: mediaInfo(imageUrl, opts) })],
    ]);
  }

  /**
   * `matting/eraser_watermark.json` — automatic text / watermark removal.
   * Mirrors DivisionTextWatermarkTask. With `automatic: true` the server detects
   * the text itself and answers with the inpainted image; with `automatic: false`
   * the answer is the detection mask (that is what the app shows as a preview).
   */
  removeText(imageUrl, opts = {}) {
    const parameter = {
      rsp_media_type: opts.rspMediaType || 'url',
      requester: opts.requester || 'design_studio_app',
      target: opts.target || 'text',   // 'text' | 'watermark'
      automatic: opts.automatic !== false,
      dilated: opts.dilated !== false,
      return_translucent: !!opts.returnTranslucent,
      rgb_mask: !!opts.rgbMask,
    };
    return this.post('matting/eraser_watermark.json', [
      ['params', JSON.stringify({ parameter, media_info_list: mediaInfo(imageUrl, opts) })],
    ]);
  }

  /**
   * `matting/sod.json` — background removal / cutout. The answer is immediate
   * (no polling): an RGBA PNG whose alpha is the foreground mask.
   *
   * Mirrors CutoutTask.detectImage: body field `sod` carries the CutoutMediaInfo
   * (`media_info_list` + `parameter`). `sod_2c` is the second variant the app
   * falls back to when its feature switch is on.
   *
   * @param {string} imageUrl
   * @param {{modelType?: number, nMask?: boolean, rspMediaType?: string}} [opts]
   */
  cutout(imageUrl, opts = {}) {
    const parameter = {
      rsp_media_type: opts.rspMediaType || 'png',
      nMask: opts.nMask !== false,
      exist_salient: false,
    };
    if (opts.modelType != null) parameter.model_type = opts.modelType;
    const sod = JSON.stringify({ media_info_list: mediaInfo(imageUrl, opts), parameter });
    return this.post(opts.variant === '2c' ? 'matting/sod_2c.json' : 'matting/sod.json', [['sod', sod]]);
  }

  /**
   * `matting/logo_seg.json` — logo detection / removal.
   * Mirrors DivisionLogoTask: SmartRemoverReq with a LogoSegParameter whose
   * defaults are the app's own (requester "design_studio", task "logo_seg").
   *
   * `inpaint: true` (default) returns the photo with the logo painted out and
   * the detection boxes in `parameter.detected_boxes`; `inpaint: false` returns
   * the binary mask. The task queues slowly — minutes, not seconds.
   */
  logoRemoval(imageUrl, opts = {}) {
    const parameter = {
      inpaint: opts.inpaint !== false,
      requester: opts.requester || 'design_studio',
      task: opts.task || 'logo_seg',
      userboxes: opts.userboxes || [],
      rsp_media_type: opts.rspMediaType || 'url',
    };
    return this.post('matting/logo_seg.json', [
      ['params', JSON.stringify({ parameter, media_info_list: mediaInfo(imageUrl, opts) })],
    ]);
  }

  /**
   * `matting/pet_ins_seg.json` — subject / passerby segmentation mask.
   * Mirrors DivisionPassersTask. The app sends `zhuti-luren-ins-box: 1`; the
   * merge flag comes along when it wants the merged mask.
   */
  subjectMask(imageUrl, opts = {}) {
    const parameter = {
      rsp_media_type: 'url',
      'zhuti-luren-ins-box': 1,
      ...(opts.merge === false ? {} : { 'zhuti-luren-merge': 1 }),
    };
    return this.post('matting/pet_ins_seg.json', [
      ['params', JSON.stringify({ parameter, media_info_list: mediaInfo(imageUrl, opts) })],
    ]);
  }

  /** Poll a task created by any of the above. */
  query(msgId, func = null) {
    const p = [['msg_id', msgId]];
    if (func != null) p.push(['func', func]);
    return this.get('matting/query.json', p);
  }
}

function mediaInfo(url, opts = {}) {
  const profiles = { media_data_type: 'url' };
  if (opts.width != null) profiles.media_data_width = opts.width;
  if (opts.height != null) profiles.media_data_height = opts.height;
  if (opts.size != null) profiles.media_data_size = opts.size;
  return [{ media_data: url, media_profiles: profiles }];
}

export { PosterClient, DEFAULT_BASE, SIGN_ID, APP_ID, APP_VERSION, UA };
