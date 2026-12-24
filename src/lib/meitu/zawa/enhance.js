// High-level enhancer: create a cloud task and wait for the result URL.
//
// Everything here works without an account. See docs/03-enhancer.md for the
// request shapes, which are lifted from the app's ClarityNewTask and
// MagnificationTask.

import { PosterClient } from './api.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 29901 is "the record exists but no worker has picked it up yet".
const PENDING = new Set([0, 29901, 29902]);

/** Gear names as the app's save dialog presents them. */
const ENHANCE_GEARS = {
  hd: 'clearness_high',            // 高清
  ultra: 'clearness',              // 超清
  portrait: 'clearness_portrait',  // 人像增强
  uhd: 'ai_super_clear',           // UHD / 画质增强 AI
};

/**
 * Creates an enhancer task and polls until it finishes.
 *
 * @param {PosterClient} client
 * @param {string} imageUrl - URL the worker can fetch (see docs/04-uploading.md).
 * @param {object} opts
 * @param {string} opts.gear - key of ENHANCE_GEARS, or a raw `with_algorithm` value.
 * @param {number} [opts.width] source width (required by the UHD gear)
 * @param {number} [opts.height] source height
 * @param {boolean} [opts.png] ask for PNG output
 * @param {number} [opts.pollMs=5000]
 * @param {number} [opts.timeoutMs=600000]
 * @param {(state: object) => void} [opts.onProgress]
 * @returns {Promise<{msgId: string, url: string, profiles: object}>}
 */
async function enhance(client, imageUrl, opts = {}) {
  const algorithm = ENHANCE_GEARS[opts.gear] || opts.gear;
  if (!algorithm) throw new Error('opts.gear is required (hd | ultra | portrait | uhd)');
  const created = await client.enhance(algorithm, imageUrl, opts);
  return waitFor(client, created, opts);
}

/**
 * Lossless resize / upscale (`matting/imagesr.json`).
 *
 * @param {PosterClient} client
 * @param {string} imageUrl
 * @param {object} opts
 * @param {number} opts.width target width
 * @param {number} opts.height target height
 * @param {boolean} [opts.downscale] use the downscaling endpoint instead
 */
async function resize(client, imageUrl, opts = {}) {
  if (opts.width == null || opts.height == null) throw new Error('resize needs width and height');
  const created = await client.magnification(imageUrl, opts);
  return waitFor(client, created, opts);
}

/**
 * Removes text or a watermark from a photo (`matting/eraser_watermark.json`).
 *
 * @param {PosterClient} client
 * @param {string} imageUrl
 * @param {object} [opts] - `target` 'text' (default) or 'watermark', plus the
 *   polling options.
 */
async function removeText(client, imageUrl, opts = {}) {
  const created = await client.removeText(imageUrl, opts);
  return waitFor(client, created, opts);
}

/**
 * Removes a logo from a photo (`matting/logo_seg.json`).
 *
 * @param {PosterClient} client
 * @param {string} imageUrl
 * @param {{inpaint?: boolean, pollMs?: number, timeoutMs?: number}} [opts]
 *   `inpaint: false` returns the detection mask instead of the cleaned photo.
 */
async function removeLogo(client, imageUrl, opts = {}) {
  const created = await client.logoRemoval(imageUrl, opts);
  return waitFor(client, created, opts);
}

/** Subject / person mask (`matting/pet_ins_seg.json`). */
async function subjectMask(client, imageUrl, opts = {}) {
  const created = await client.subjectMask(imageUrl, opts);
  return waitFor(client, created, opts);
}

/** Pull the first media_data out of an immediate (non-polled) response. */
function immediateUrl(created) {
  const body = parse(created.body);
  const d = (body && body.data) || {};
  if (body && body.error_code && body.error_code !== 0) {
    throw withResponse(new Error(`failed: ${body.error_code} ${body.msg || body.error || ''}`), body);
  }
  if (d.error_code && d.error_code !== 0) {
    throw withResponse(new Error(`failed: ${d.error_code} ${d.error_msg || ''}`), d);
  }
  const list = d.media_info_list || [];
  if (!list.length) throw withResponse(new Error(`no media_info_list in: ${created.body.slice(0, 200)}`), body);
  return { url: list[0].media_data, profiles: list[0].media_profiles || {}, raw: d };
}

/**
 * Removes the background (cutout). Returns an RGBA PNG URL directly — the
 * endpoint answers in one shot, there is no task to poll.
 *
 * @param {PosterClient} client
 * @param {string} imageUrl
 * @param {{variant?: '1'|'2c', modelType?: number}} [opts]
 */
async function cutout(client, imageUrl, opts = {}) {
  return immediateUrl(await client.cutout(imageUrl, opts));
}

/** Shared create-response handling + polling loop. */
async function waitFor(client, created, opts = {}) {
  const body = parse(created.body);
  const data = (body && body.data) || {};
  if (body && body.error_code && body.error_code !== 0) {
    throw withResponse(new Error(`create failed: ${body.error_code} ${body.msg || body.error || ''}`), body);
  }
  const msgId = data.msg_id;
  if (!msgId) throw withResponse(new Error(`no msg_id in: ${created.body.slice(0, 200)}`), body);

  const pollMs = opts.pollMs || 5000;
  const deadline = Date.now() + (opts.timeoutMs || 600000);
  while (Date.now() < deadline) {
    await sleep(pollMs);
    const q = parse((await client.query(msgId)).body) || {};
    const r = q.data || {};
    if (opts.onProgress) opts.onProgress(r);
    if (r.error_code === 0 && r.media_info_list && r.media_info_list.length) {
      const info = r.media_info_list[0];
      return { msgId, url: info.media_data, profiles: info.media_profiles || {}, parameter: r.parameter, raw: r };
    }
    if (r.error_code && !PENDING.has(r.error_code)) {
      throw withResponse(new Error(`task failed: ${r.error_code} ${r.error_msg || ''}`), r);
    }
  }
  throw new Error(`timeout waiting for ${msgId}`);
}

function parse(text) {
  try { return JSON.parse(text); } catch { return null; }
}

function withResponse(err, response) {
  err.response = response;
  return err;
}

export { enhance, resize, removeText, removeLogo, subjectMask, cutout, waitFor, immediateUrl, ENHANCE_GEARS, sleep };
