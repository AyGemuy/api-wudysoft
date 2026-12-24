// Uploads media through Meitu's own storage. The cloud worker fetches source_url
// itself, so a third-party host fails with error 21202 (403 or unreachable); the
// app solves this with the Puff "upload/policy" flow replayed here.
//
// The policy request is signed with its own clientId (6184556760494309377), not
// the one used for vesdk API calls.

import crypto from 'node:crypto';
import fs from 'node:fs';
import { sign } from './sig.js';

const STRATEGY_HOSTS = [
  'https://strategy.app.meitudata.com/',
  'https://strategy-secondary.app.meituyun.com/',
];
const UPLOAD_SIGN_ID = '6184556760494309377';
const MODULE = 'vesdk';
const VIDEO_TYPE = 'vesdk-wink-video';
const PHOTO_TYPE = 'vesdk-wink-photo';

const VIDEO_EXT = /^.*\.(mp4|mov|m4v|webm|mkv|avi|flv|3gp|3g2|ts|mts|m2ts|wmv|gif)$/i;
const PHOTO_EXT = /^.*\.(jpg|jpeg|png|webp|bmp|heic|heif|tif|tiff|avif)$/i;

function isPhotoFile(file) { return !!file && PHOTO_EXT.test(String(file)); }
function isVideoFile(file) { return !!file && VIDEO_EXT.test(String(file)); }

/**
 * Picks the upload policy key for a file. The policy carries a MIME allowlist,
 * so sending an image through the video policy is rejected with
 * "MIME type not allowed", hence the extension check.
 *
 * @param {string} [file]
 * @param {boolean} [video] - Explicit media kind; false forces the photo policy.
 * @returns {string}
 */
function defaultUploadType(file, video) {
  if (video === false) return PHOTO_TYPE;
  if (video === true && !isPhotoFile(file)) return VIDEO_TYPE;
  if (isPhotoFile(file)) return PHOTO_TYPE;
  if (isVideoFile(file)) return VIDEO_TYPE;
  return VIDEO_TYPE;
}

function defaultSuffix(file, type) {
  const m = file && String(file).match(/\.([A-Za-z0-9]+)$/);
  if (m) return m[1].toLowerCase();
  return type === PHOTO_TYPE ? 'jpg' : 'mp4';
}

function guessMime(file) {
  return /^.*\.(jpg|jpeg)$/i.test(String(file)) ? 'image/jpeg'
    : /^.*\.png$/i.test(String(file)) ? 'image/png'
    : /^.*\.webp$/i.test(String(file)) ? 'image/webp'
    : /^.*\.(mov)$/i.test(String(file)) ? 'video/quicktime'
    : /^.*\.(webm)$/i.test(String(file)) ? 'video/webm'
    : /^.*\.(mp4|m4v)$/i.test(String(file)) ? 'video/mp4'
    : 'application/octet-stream';
}

function multipart(fields, fileField, filename, mime, data) {
  const boundary = '----wink' + crypto.randomBytes(12).toString('hex');
  const parts = [];
  for (const [k, v] of Object.entries(fields)) {
    parts.push(Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
  }
  parts.push(Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="${fileField}"; filename="${filename}"\r\n` +
    `Content-Type: ${mime}\r\n\r\n`));
  parts.push(Buffer.isBuffer(data) ? data : Buffer.from(data));
  parts.push(Buffer.from(`\r\n--${boundary}--\r\n`));
  return { body: Buffer.concat(parts), contentType: `multipart/form-data; boundary=${boundary}` };
}

/**
 * Requests an upload policy from the strategy hosts.
 *
 * @param {object} [opts]
 * @param {string} [opts.type] - Policy key; defaults to the video policy.
 * @returns {Promise<object>} First entry of the returned policy array.
 */
async function requestPolicy(opts = {}) {
  const type = opts.type || VIDEO_TYPE;
  const file = opts.filename;
  const params = [
    ['app', MODULE],
    ['type', type],
    ['count', '1'],
    ['version', '1.2.0.9'],
    ['app_version', opts.appVersion || '3.22.5'],
    ['support_s3_upload', 'true'],
    ['suffix', opts.suffix == null ? defaultSuffix(file, type) : opts.suffix],
    ['platform', 'android'],
  ];
  const values = params.map(([, v]) => String(v));
  if (opts.accessToken) values.push(opts.accessToken);
  const { sig, sigTime, sigVersion } = sign('upload/policy', values, UPLOAD_SIGN_ID);
  const qs = new URLSearchParams(params.concat([['sig', sig], ['sigTime', sigTime], ['sigVersion', sigVersion]])).toString();

  const hosts = opts.host ? [opts.host] : STRATEGY_HOSTS;
  let lastErr;
  for (const h of hosts) {
    try {
      const res = await fetch(h + 'upload/policy?' + qs, { headers: { 'User-Agent': 'okhttp/4.12.0' } });
      const text = await res.text();
      const json = JSON.parse(text);
      if (Array.isArray(json) && json[0]) return json[0];
      lastErr = new Error('upload/policy: ' + text);
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('upload/policy failed');
}

/**
 * Uploads an in-memory buffer and returns the stored URL plus the raw policy.
 *
 * @param {Buffer|Uint8Array} data
 * @param {object} [opts] - See requestPolicy; plus filename/mime/provider.
 * @returns {Promise<{url: string, storage: string, policy: object, response: any}>}
 */
async function uploadBuffer(data, opts = {}) {
  const policy = await requestPolicy(opts);
  const order = policy.order || ['qiniu'];
  const results = [];

  // Qiniu multipart upload; the response callback returns the final URL.
  if (order.includes('qiniu') && policy.qiniu && opts.useOss !== true) {
    const qi = policy.qiniu;
    const { body, contentType } = multipart(
      { token: qi.token, key: qi.key },
      'file', opts.filename || 'video.mp4',
      opts.mime || guessMime(opts.filename) , data);
    const res = await fetch((qi.url || 'https://up-qagw.meitudata.com') + '/', {
      method: 'POST', headers: { 'Content-Type': contentType, 'User-Agent': 'okhttp/4.12.0' }, body,
    });
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch { json = { raw: text }; }
    if (json.url) return { url: json.url, storage: 'qiniu', policy, response: json };
    results.push({ storage: 'qiniu', status: res.status, response: json });
    throw new Error('qiniu upload failed: ' + JSON.stringify(json).slice(0, 300));
  }

  // Aliyun OSS SigV4 PUT, for policies whose order offers oss first.
  const oss = policy.oss;
  if (oss && oss.credentials) {
    const date = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '') ; // YYYYMMDDTHHMMSSZ
    const dateShort = date.slice(0, 8);
    const host = (oss.url || 'https://upload.meitudata.com').replace(/^https?:\/\//, '');
    const key = oss.key;
    const contentMd5 = crypto.createHash('md5').update(data).digest('base64');
    const scope = `${dateShort}/${oss.region}/oss/aliyun_v4_request`;
    const canonicalHeaders =
      `content-md5:${contentMd5}\nhost:${host}\nx-oss-date:${date}\nx-oss-security-token:${oss.credentials.session_token}\n`;
    const signedHeaders = 'content-md5;host;x-oss-date;x-oss-security-token';
    const canonicalRequest = ['PUT', '/' + key, '', canonicalHeaders, signedHeaders,
      crypto.createHash('sha256').update(data).digest('hex')].join('\n');
    const stringToSign = ['OSS4-HMAC-SHA256', date, scope,
      crypto.createHash('sha256').update(canonicalRequest).digest('hex')].join('\n');
    const hmac = (k, s) => crypto.createHmac('sha256', k).update(s).digest();
    const signingKey = hmac(hmac(hmac(hmac('aliyun_v4' + oss.credentials.secret_key, dateShort), oss.region), 'oss'), 'aliyun_v4_request');
    const signature = crypto.createHmac('sha256', signingKey).update(stringToSign).digest('hex');
    const authorization = `OSS4-HMAC-SHA256 Credential=${oss.credentials.access_key}/${scope}, ` +
      `Signature=${signature}`;
    const res = await fetch(`https://${host}/${key}`, {
      method: 'PUT',
      headers: {
        'Content-MD5': contentMd5,
        'x-oss-date': date,
        'x-oss-security-token': oss.credentials.session_token,
        'x-oss-content-sha256': 'UNSIGNED-PAYLOAD',
        'Authorization': authorization,
      },
      body: data,
    });
    const text = await res.text();
    results.push({ storage: 'oss', status: res.status, response: text.slice(0, 300) });
    if (res.ok) return { url: oss.access_url || `https://${host}/${key}`, storage: 'oss', policy, response: text };
    throw new Error('oss upload failed: HTTP ' + res.status + ' ' + text.slice(0, 300));
  }
  throw new Error('no upload provider available: ' + JSON.stringify(order));
}

/**
 * Uploads a file from disk.
 *
 * @param {string} path
 * @param {object} [opts]
 * @returns {Promise<{url: string, storage: string, policy: object, response: any}>}
 */
async function uploadFile(path, opts = {}) {
  return uploadBuffer(fs.readFileSync(path), opts);
}

export {
  requestPolicy, uploadBuffer, uploadFile,
  VIDEO_TYPE, PHOTO_TYPE, MODULE, UPLOAD_SIGN_ID,
  defaultUploadType, defaultSuffix, guessMime, isPhotoFile, isVideoFile,
};
