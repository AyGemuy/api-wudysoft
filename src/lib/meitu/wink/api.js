// HTTP client for vesdk.meitu.com. The protocol itself needs no account: the
// server gates cloud tasks on a numeric `gid`, not on a login.

import { signedParams } from '../sig.js';

const DEFAULT_BASE = 'https://vesdk.meitu.com';
const SIGN_ID = '6363893335161044992'; // app clientId the vesdk retrofit signs with
const WEB_CLIENT_ID = '1189857476'; // client_id the server authorises for these routes
const UA = 'okhttp/4.12.0';

// Any numeric string is accepted as a guest device id. Rotating it also clears
// the per-device throttle, because the limit is tracked per gid.
function randomGid() {
  return String(Math.floor(1e9 + Math.random() * 9e9));
}

// Params jwa (HeaderInterceptor) always sends; the server expects them.
const COMMON = [
  ['version', '3.22.5'],
  ['vesdk_version', '7.11.4'],
  ['client_language', 'zh_CN'],
  ['client_os', '14'],
  ['client_model', 'Pixel 6'],
  ['client_network', 'wifi'],
  ['client_channel_id', 'official'],
  ['invoke_from', '1'],
];

class VesdkClient {
  constructor(opts = {}) {
    this.base = opts.base || DEFAULT_BASE;
    this.clientId = opts.clientId || WEB_CLIENT_ID;
    this.signId = opts.signId || SIGN_ID;
    this.token = opts.token || null; // Access-Token (optional)
    // The long-standing placeholder '1234567890' is throttled permanently
    // because every copy of this client used it, so a caller that does not pin a
    // device id gets a fresh random numeric one instead.
    this.gid = opts.gid ? String(opts.gid) : randomGid();
    this.timeout = opts.timeout || 30000;
  }

  setGid(gid) { this.gid = String(gid); return this; }

  // A Map dedupes keys so a caller param can override a default; the server's
  // signature check breaks on duplicate query parameters.
  _common(extra) {
    const m = new Map();
    m.set('client_id', this.clientId);
    for (const [k, v] of COMMON) m.set(k, v);
    if (this.gid) m.set('gid', this.gid);
    m.set('client_timestamp', String(Date.now()));
    for (const [k, v] of extra || []) m.set(k, v);
    return [...m.entries()];
  }

  async _request(method, path, params) {
    const signed = signedParams('/' + path.replace(/^\//, ''), params, this.signId,
      this.token ? { token: this.token } : {});
    const qs = new URLSearchParams(signed).toString();
    const headers = {
      'User-Agent': UA,
      'MT-User-Agent': `mtxx-3.22.5-Pixel 6-android-14 VESDK/7.11.4 ${UA}`,
      'Accept': 'application/json',
    };
    if (this.token) headers['Access-Token'] = this.token;

    let url = `${this.base}/${path.replace(/^\//, '')}`;
    let init = { method, headers };
    if (method === 'GET') {
      url += '?' + qs;
    } else {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      init.body = qs;
    }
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

  get(path, params) { return this._request('GET', path, this._common(params)); }
  post(path, params) { return this._request('POST', path, this._common(params)); }

  // Endpoints used here; see docs/05-api-reference.md for the Retrofit declarations.
  qualityInit() { return this.get('/meitu_ai/quality_init', []); }
  funcList() { return this.get('/subscribe/func_list', []); }
  onlineSwitch() { return this.get('/common/online_switch', []); }
  cloudPopupText(aiType) { return this.get('/meitu_ai/cloud_popup_text', [['ai_type', String(aiType)]]); }
  funcLimitBatchQuery(funcTypes, abCodes = '[]') {
    return this.post('/subscribe/func_limit_batch_query', [['func_types', funcTypes], ['client_ab_codes', abCodes]]);
  }
  query(msgId, invokeFrom = 1) {
    return this.get('/meitu_ai/query', [['msg_id', msgId], ['invoke_from', String(invokeFrom)]]);
  }

  // Poll many tasks at once; `msgIds` is comma separated.
  queryBatch(msgIds) {
    return this.post('/meitu_ai/query_batch', [['msg_ids', [].concat(msgIds).join(',')]]);
  }

  // Cloud task history/queue. `taskType` is the RequestCloudTaskListType value.
  taskList({ taskType = 0, taskTypes = '', cursor = '', withTaskGroup, switchValue } = {}) {
    const p = [['task_type', String(taskType)], ['task_types', taskTypes], ['cursor', cursor]];
    if (withTaskGroup != null) p.push(['with_task_group', String(withTaskGroup)]);
    if (switchValue != null) p.push(['extra_task_list_types_switch', String(switchValue)]);
    return this.get('/meitu_ai/task_list', p);
  }
  // Field semantics: docs/06-delivery.md.
  delivery(fields) {
    return this.post('/meitu_ai/delivery', Object.entries(fields).filter(([, v]) => v != null));
  }
}

export { VesdkClient, DEFAULT_BASE, SIGN_ID, WEB_CLIENT_ID, randomGid };
