import * as cfg from "@/config/api";
import http from "http";
import https from "https";
import crypto from "crypto";
import path from "path";

class TeraboxClient {
  constructor() {
    this.ua =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
    this.loginUa =
      "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";
    this.loginPageUrl = "https://www.terabox.com/wap/hylogin/login";
    this.apiHosts = ["https://www.terabox.com", "https://terabox.com"];
    this.hmacKey = "B8ec!4caf34ef7!!7c66767d!9ffd3fb";
    this.hlsKey = "iuuPc64E4Fhn0rTXEzrnbLph0o5qyEEa";
    this.cuid = "1000000000000001";
    this.commonHeaders = {
      "User-Agent": this.ua,
      Accept: "application/json, text/plain, */*",
      "Accept-Language": "en-US,en;q=0.9",
      Referer: "https://www.terabox.com/",
      Origin: "https://www.terabox.com",
      "X-Requested-With": "XMLHttpRequest",
      "Accept-Encoding": "identity",
      Connection: "keep-alive",
    };
    this.cookieJar = new Map();
    this.pendingProtect = null;
  }

  slp(ms) {
    return new Promise(function (r) {
      return setTimeout(r, ms);
    });
  }

  b64e(obj) {
    try {
      return Buffer.from(JSON.stringify(obj || {})).toString("base64");
    } catch {
      return "";
    }
  }

  b64d(str) {
    try {
      return str ? JSON.parse(Buffer.from(str, "base64").toString("utf-8")) : {};
    } catch {
      return {};
    }
  }

  rememberCks(headers) {
    const values = headers && headers["set-cookie"];
    if (!values) return;
    const list = Array.isArray(values) ? values : [values];
    for (const line of list) {
      const first = String(line).split(";")[0];
      const eq = first.indexOf("=");
      if (eq <= 0) continue;
      const name = first.slice(0, eq).trim();
      const value = first.slice(eq + 1).trim();
      if (/expires=Thu, 01 Jan 1970/i.test(line) || /max-age=0(?:[;,]|$)/i.test(line)) {
        this.cookieJar.delete(name);
      } else {
        this.cookieJar.set(name, value);
      }
    }
  }

  cookieHeader() {
    return [...this.cookieJar.entries()]
      .map(function ([name, value]) {
        return `${name}=${value}`;
      })
      .join("; ");
  }

  addCkHdr(value) {
    for (const part of String(value || "").split(";")) {
      const trimmed = part.trim();
      const eq = trimmed.indexOf("=");
      if (eq <= 0) continue;
      this.cookieJar.set(trimmed.slice(0, eq).trim(), trimmed.slice(eq + 1).trim());
    }
  }

  hasLoginCookie() {
    return ["ndus", "BDUSS", "STOKEN"].some(
      function (name) {
        return Boolean(this.cookieJar.get(name));
      }.bind(this)
    );
  }

  loadState(state, cookieParam) {
    this.cookieJar.clear();
    this.pendingProtect = null;
    if (state) {
      const d = this.b64d(state);
      if (d?.cookies && typeof d.cookies === "object") {
        for (const [k, v] of Object.entries(d.cookies)) {
          if (v !== undefined && v !== null) this.cookieJar.set(k, String(v));
        }
      }
      if (d?.pendingProtect) {
        this.pendingProtect = d.pendingProtect;
      }
    }
    const envCookie = cfg.TERABOX_COOKIE;
    if (envCookie) this.addCkHdr(envCookie);
    if (cookieParam) this.addCkHdr(cookieParam);
  }

  exportState() {
    return this.b64e({
      cookies: Object.fromEntries(this.cookieJar.entries()),
      ...(this.pendingProtect ? { pendingProtect: this.pendingProtect } : {}),
    });
  }

  nowSeconds() {
    return Math.floor(Date.now() / 1000);
  }

  randomLogId() {
    return String(Date.now()) + String(Math.floor(Math.random() * 1000000)).padStart(6, "0");
  }

  hmacSha1(data) {
    return crypto.createHmac("sha1", this.hmacKey).update(data).digest("hex");
  }

  md5Hex(data) {
    return crypto.createHash("md5").update(data).digest("hex");
  }

  sha1Hex(data) {
    return crypto.createHash("sha1").update(data).digest("hex");
  }

  buildForm(values) {
    return Object.entries(values)
      .filter(function ([, value]) {
        return value !== undefined && value !== null;
      })
      .map(function ([key, value]) {
        return `${encodeURIComponent(String(key))}=${encodeURIComponent(String(value))}`;
      })
      .join("&");
  }

  signList(shareid, uk, timestamp) {
    return this.hmacSha1(`${shareid}_${uk}_${this.cuid}_${timestamp}`);
  }

  signDownload(form, bdstoken, timestamp) {
    const token = bdstoken ? this.md5Hex(bdstoken) : "null";
    return this.hmacSha1(`${form}&bdstoken=${token}_${this.cuid}_${timestamp}`);
  }

  requestOnce(url, options = {}) {
    return new Promise(
      function (resolve, reject) {
        let parsed;
        try {
          parsed = new URL(url);
        } catch (error) {
          reject(error);
          return;
        }
        const transport = parsed.protocol === "http:" ? http : https;
        const headers = { ...(options.headers || {}) };
        const cookies = this.cookieHeader();
        if (cookies && !headers.Cookie && !headers.cookie) headers.Cookie = cookies;

        const req = transport.request(
          parsed,
          {
            method: options.method || "GET",
            headers,
            timeout: options.timeout || 30000,
          },
          function (res) {
            this.rememberCks(res.headers);
            const chunks = [];
            res.on("data", function (chunk) {
              return chunks.push(chunk);
            });
            res.on("end", function () {
              resolve({
                status: res.statusCode,
                headers: res.headers,
                body: Buffer.concat(chunks),
                url,
              });
            });
          }.bind(this)
        );

        req.on("timeout", function () {
          return req.destroy(new Error("request timeout"));
        });
        req.on("error", reject);
        if (options.body) req.write(options.body);
        req.end();
      }.bind(this)
    );
  }

  async httpRequest(url, options = {}) {
    let currentUrl = url;
    let method = options.method || "GET";
    let body = options.body;
    for (let redirects = 0; redirects < 10; redirects++) {
      const res = await this.requestOnce(currentUrl, { ...options, method, body });
      const location = res.headers.location;
      if ([301, 302, 303, 307, 308].includes(res.status) && location) {
        currentUrl = new URL(location, currentUrl).toString();
        if (
          res.status === 303 ||
          ((res.status === 301 || res.status === 302) && method !== "GET" && method !== "HEAD")
        ) {
          method = "GET";
          body = undefined;
        }
        continue;
      }
      return { ...res, finalUrl: currentUrl };
    }
    throw new Error("too many redirects");
  }

  prsJsonResp(res, label) {
    const text = res.body.toString("utf8");
    try {
      return JSON.parse(text);
    } catch {
      const snippet = text.replace(/\s+/g, " ").slice(0, 240);
      throw new Error(`${label} returned non-JSON (HTTP ${res.status}): ${snippet}`);
    }
  }

  async apiRequest(apiPath, params, options = {}) {
    let lastError;
    for (const host of this.apiHosts) {
      try {
        const url = new URL(apiPath, host);
        for (const [key, value] of Object.entries(params || {})) {
          if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
        }
        const devuid = this.cookieJar.get("browserid");
        if (devuid && !url.searchParams.has("devuid")) url.searchParams.set("devuid", devuid);
        const headers = { ...this.commonHeaders, ...(options.headers || {}) };
        if (options.method === "POST") headers["Content-Type"] = "application/x-www-form-urlencoded";
        const res = await this.httpRequest(url.toString(), {
          method: options.method || "GET",
          headers,
          body: options.body,
        });
        return this.prsJsonResp(res, apiPath);
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError || new Error(`request failed: ${apiPath}`);
  }

  async apiPostUrl(url, body, extraHeaders = {}) {
    let lastError;
    for (const host of this.apiHosts) {
      try {
        const target = new URL(url);
        target.protocol = new URL(host).protocol;
        target.host = new URL(host).host;
        const devuid = this.cookieJar.get("browserid");
        if (devuid && !target.searchParams.has("devuid")) target.searchParams.set("devuid", devuid);
        const res = await this.httpRequest(target.toString(), {
          method: "POST",
          headers: {
            ...this.commonHeaders,
            "Content-Type": "application/x-www-form-urlencoded",
            ...extraHeaders,
          },
          body,
        });
        return this.prsJsonResp(res, "api/sharedownload");
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError || new Error("api/sharedownload failed");
  }

  base64UrlToBase64(value) {
    let text = String(value || "")
      .replace(/-/g, "+")
      .replace(/_/g, "/");
    while (text.length % 4) text += "=";
    return text;
  }

  base64UrlEnc(buffer) {
    return buffer.toString("base64").replace(/\+/g, "-").replace(/\//g, "_");
  }

  decLoginPublicKey(pp1, pp2) {
    const standard = this.base64UrlToBase64(pp1);
    const key = Buffer.from(String(pp2 || ""), "utf8");
    if (key.length !== 16) throw new Error("unexpected public-key encryption key length");
    const iv = Buffer.from(standard.slice(0, 16), "utf8");
    const ciphertext = Buffer.from(standard.slice(16), "base64");
    const decipher = crypto.createDecipheriv("aes-128-cbc", key, iv);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
  }

  encLoginPwd(password, publicKey) {
    const digest = this.md5Hex(String(password));
    const plain = `${digest}${String(digest.length).padStart(2, "0")}`;
    const encrypted = crypto.publicEncrypt(
      {
        key: publicKey,
        padding: crypto.constants.RSA_PKCS1_PADDING,
      },
      Buffer.from(plain, "utf8")
    );
    return this.base64UrlEnc(encrypted);
  }

  loginErrMsg(data) {
    const code = Number(data && data.code);
    const known = {
      2: "parameter error",
      10: "email format invalid",
      18: "incorrect email or password",
      27: "account not found",
      44: "account not found",
      65: "email rejected",
      100: "too many attempts",
      101: "verification code required",
      104: "slider verification required",
      106: "recaptcha verification required",
      201: "login blocked as high risk",
      202: "password error risk",
      203: "login failed risk",
    };
    const detail = data && (data.msg || data.message || data.info || "");
    const reason = known[code] || detail || "unknown error";
    const suffix = known[code] && detail ? `; ${detail}` : "";
    return `login failed (code ${Number.isFinite(code) ? code : "?"}: ${reason}${suffix})`;
  }

  xtrJsonAfter(html, marker) {
    const markerIndex = html.indexOf(marker);
    if (markerIndex < 0) return null;
    const jsonStart = html.indexOf("{", markerIndex + marker.length);
    if (jsonStart < 0) return null;
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = jsonStart; i < html.length; i++) {
      const ch = html[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === "\\") escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') inString = true;
      else if (ch === "{") depth++;
      else if (ch === "}") {
        depth--;
        if (depth === 0) {
          try {
            return JSON.parse(html.slice(jsonStart, i + 1));
          } catch {
            return null;
          }
        }
      }
    }
    return null;
  }

  xtrInitialState(html) {
    return this.xtrJsonAfter(html, "window.__INITIAL_STATE__");
  }

  extractTplData(html) {
    return this.xtrJsonAfter(html, "templateData");
  }

  extractJsToken(html) {
    const encoded = html.match(/eval\(decodeURIComponent\(`([^`]+)`\)\)/);
    if (encoded) {
      try {
        const decoded = decodeURIComponent(encoded[1]);
        const token = decoded.match(/fn\("([^"]+)"\)/);
        if (token) return token[1];
      } catch {}
    }
    const direct = html.match(/window\.jsToken\s*=\s*["']([^"']+)["']/);
    return direct ? direct[1] : "";
  }

  normaShareCode(code) {
    const decoded = decodeURIComponent(String(code || "").trim());
    if (!decoded) throw new Error("empty share code");
    return decoded.startsWith("1") ? decoded : `1${decoded}`;
  }

  parseShareUrl(input, pwdParam = "") {
    const value = String(input || "").trim();
    if (!value) throw new Error("missing share URL");

    let candidate = value;
    if (!/^https?:\/\//i.test(candidate)) {
      if (value.startsWith("/")) candidate = `https://www.terabox.com${value}`;
      else if (value.startsWith("s/")) candidate = `https://www.terabox.com/${value}`;
      else candidate = `https://www.terabox.com/s/${value}`;
    }

    const url = new URL(candidate);
    let code = "";
    const pathMatch = url.pathname.match(/\/s\/([^/?#]+)/i);
    if (pathMatch) code = pathMatch[1];
    if (!code) code = url.searchParams.get("surl") || url.searchParams.get("shorturl") || "";
    if (!code) throw new Error("could not find a share code in the URL");

    const pwd = pwdParam || url.searchParams.get("pwd") || url.searchParams.get("password") || "";
    return {
      input: value,
      host: url.hostname,
      code: this.normaShareCode(code),
      pwd: pwd ? decodeURIComponent(pwd) : "",
    };
  }

  formatApiError(data, label) {
    if (!data || typeof data !== "object") return `${label} failed`;
    const code = data.errno !== undefined ? data.errno : data.error_code;
    const message = data.errmsg || data.show_msg || data.message || data.error_msg || "";
    if (code === -3) return `${label}: share expired or unavailable (errno ${code})`;
    if (code === -9) return `${label}: password required (errno ${code})`;
    if (code === 460030) return `${label}: invalid share code (errno ${code})`;
    return `${label}: API error${code !== undefined ? ` ${code}` : ""}${message ? `: ${message}` : ""}`;
  }

  normalizeMeta(data) {
    const shareid = data.shareid || data.shareId;
    const uk = data.uk;
    if (!shareid || !uk) throw new Error("shorturlinfo response is missing shareid/uk");
    return {
      shareid: String(shareid),
      uk: String(uk),
      sign: data.sign || "",
      timestamp: data.timestamp || 0,
      randsk: data.randsk || data.sekey || "",
      list: Array.isArray(data.list) ? data.list : [],
      type: Number(data.type || 0),
      dir: data.dir || "",
      fid: data.fid || 0,
      errno: data.errno,
      raw: data,
    };
  }

  decodeRandsk(meta) {
    if (!meta.randsk) return "";
    try {
      return decodeURIComponent(meta.randsk);
    } catch {
      return meta.randsk;
    }
  }

  async pageInfo(share) {
    const pageUrl = `https://www.terabox.com/s/${encodeURIComponent(share.code)}`;
    const res = await this.httpRequest(pageUrl, {
      headers: {
        ...this.commonHeaders,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Sec-Fetch-Dest": "document",
        "Sec-Fetch-Mode": "navigate",
        "Sec-Fetch-Site": "none",
        "Upgrade-Insecure-Requests": "1",
      },
    });
    if (res.status >= 400) throw new Error(`share page returned HTTP ${res.status}`);
    const html = res.body.toString("utf8");
    const state = this.xtrInitialState(html);
    const shareState = state && state.pinia && state.pinia.share;
    const info = shareState && shareState.shareInfo;
    if (!info) throw new Error("share page did not contain shareInfo");
    if (info.errno !== undefined && info.errno !== 0) {
      throw new Error(this.formatApiError(info, "share page"));
    }
    let list = Array.isArray(shareState.shareFiles) ? shareState.shareFiles : [];
    if (!list.length && info.fileInfo) list = [info.fileInfo];
    const meta = this.normalizeMeta({ ...info, list });
    meta.pageUrl = res.finalUrl || pageUrl;
    meta.jsToken = this.extractJsToken(html);
    return meta;
  }

  async verifyShare(partial, pwd) {
    const shareid = partial.shareid || partial.shareId;
    const uk = partial.uk;
    if (!shareid || !uk) return null;
    const data = await this.apiRequest(
      "/share/verify",
      { shareid, uk },
      {
        method: "POST",
        body: this.buildForm({ pwd, vcode: "", vcode_str: "" }),
      }
    );
    if (!data || data.errno !== 0) return null;
    const retry = await this.apiRequest("/api/shorturlinfo", {
      app_id: "250528",
      web: "1",
      channel: "dubox",
      clienttype: "0",
      shareid,
      uk,
      spd: pwd,
      root: "1",
      type: "0",
      bot_uk: "",
      "dp-logid": this.randomLogId(),
    });
    if (retry && retry.errno === 0) return this.normalizeMeta(retry);
    return null;
  }

  async shorturlInfo(share, jsToken = "", pageUrl = "") {
    let lastError;
    for (let attempt = 0; attempt < 4; attempt++) {
      let data;
      try {
        data = await this.apiRequest(
          "/api/shorturlinfo",
          {
            app_id: "250528",
            web: "1",
            channel: "dubox",
            clienttype: "0",
            jsToken,
            shorturl: share.code,
            root: "1",
            scene: "",
          },
          {
            headers: pageUrl ? { Referer: pageUrl } : {},
          }
        );
      } catch (error) {
        lastError = error;
        await this.slp(700 * (attempt + 1));
        continue;
      }
      if (data && data.errno === 0) {
        const meta = this.normalizeMeta(data);
        meta.jsToken = jsToken;
        meta.pageUrl = pageUrl;
        return meta;
      }
      if (data && data.errno === -9 && share.pwd) {
        const verified = await this.verifyShare(data, share.pwd);
        if (verified) return verified;
      }
      if (data && (data.errno === 400210 || data.errno === 460030)) {
        lastError = new Error(this.formatApiError(data, "shorturlinfo"));
        await this.slp(700 * (attempt + 1));
        continue;
      }
      throw new Error(this.formatApiError(data, "shorturlinfo"));
    }
    throw lastError || new Error("shorturlinfo failed");
  }

  async resolveShare(share) {
    const errors = [];
    let page;
    try {
      page = await this.pageInfo(share);
    } catch (error) {
      errors.push(`share page: ${error.message}`);
    }
    if (page) {
      try {
        const api = await this.shorturlInfo(share, page.jsToken, page.pageUrl);
        if (!api.list.length && page.list.length) api.list = page.list;
        if (page.sign) api.pageSign = page.sign;
        if (page.timestamp) api.pageTimestamp = page.timestamp;
        return api;
      } catch (error) {
        errors.push(`shorturlinfo: ${error.message}`);
        return page;
      }
    }
    try {
      return await this.shorturlInfo(share);
    } catch (error) {
      errors.push(error.message);
    }
    throw new Error(errors.join(" | "));
  }

  async listShare(meta, fid = "", page = 1) {
    const timestamp = this.nowSeconds();
    const params = {
      shareid: meta.shareid,
      uk: meta.uk,
      page: String(page),
      needsublist: "1",
      sign: this.signList(meta.shareid, meta.uk, timestamp),
      timestamp: String(timestamp),
      share_type: String(meta.type || 0),
    };
    if (fid) params.fid = String(fid);
    else params.root = "1";
    const sekey = this.decodeRandsk(meta);
    if (sekey) params.sekey = sekey;
    const data = await this.apiRequest("/api/list", params);
    if (!data || data.errno !== 0) throw new Error(this.formatApiError(data, "list"));
    return Array.isArray(data.list) ? data.list : [];
  }

  async collectFiles(meta) {
    const result = [];
    const seen = new Set();
    let rootList = meta.list;
    if (!rootList.length) rootList = await this.listShare(meta);

    const walk = async function (items, basePath, depth) {
      if (depth > 12) throw new Error("folder nesting is too deep");
      for (const item of items) {
        if (result.length >= 1000) throw new Error("too many files in this share (limit 1000)");
        const name = item.server_filename || item.filename || item.name || path.basename(item.path || "");
        const isDir = Number(item.isdir) === 1;
        const fid = item.fs_id !== undefined ? item.fs_id : item.fid !== undefined ? item.fid : item.id;
        const itemPath = item.path || `${basePath}/${name}`;
        if (isDir) {
          if (fid === undefined || fid === null || fid === "") continue;
          const key = `d:${fid}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const children = await this.listShare(meta, String(fid));
          await walk(children, itemPath, depth + 1);
        } else {
          if (fid === undefined || fid === null || fid === "") continue;
          result.push({
            name: name || `file-${fid}`,
            path: itemPath,
            size: Number(item.size) || 0,
            fid: String(fid),
            raw: item,
          });
        }
      }
    }.bind(this);

    await walk(rootList, "", 0);
    return result;
  }

  formatBytes(value) {
    const units = ["B", "KB", "MB", "GB", "TB"];
    let n = Number(value) || 0;
    let i = 0;
    while (n >= 1024 && i < units.length - 1) {
      n /= 1024;
      i++;
    }
    return `${n.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
  }

  isVideo(name) {
    return /\.(mp4|m4v|webm|mkv|mov|avi|ts|flv)$/i.test(String(name || ""));
  }

  isImage(name, file) {
    const category = Number(file && file.raw && file.raw.category);
    return category === 3 || /\.(jpg|jpeg|png|gif|webp|bmp|heic|avif)$/i.test(String(name || ""));
  }

  largestThumbUrl(file) {
    const thumbs = file && file.raw && file.raw.thumbs;
    if (!thumbs) return "";
    const url = thumbs.url3 || thumbs.url2 || thumbs.url1 || thumbs.icon || "";
    if (!url) return "";
    return url.replace(/([?&])size=[^&]*/, "$1size=c4096_u4096");
  }

  pickDlink(data) {
    if (!data) return "";
    if (typeof data.dlink === "string" && data.dlink) return data.dlink;
    if (Array.isArray(data.dlink) && data.dlink.length) return data.dlink[0];
    if (Array.isArray(data.list) && data.list.length) {
      const item = data.list.find(function (entry) {
        return entry && entry.dlink;
      });
      if (item) return item.dlink;
    }
    return "";
  }

  async getDlinkWeb(meta, file) {
    const sign = meta.pageSign || meta.sign;
    const timestamp = meta.pageTimestamp || meta.timestamp;
    if (!sign || !timestamp) return { dlink: "", error: "missing share sign/timestamp" };
    const params = {
      app_id: "250528",
      web: "1",
      channel: "dubox",
      clienttype: "0",
      scene: "purchased_list",
      shareid: meta.shareid,
      sign,
      timestamp: String(timestamp),
    };
    if (meta.jsToken) params.jsToken = meta.jsToken;
    const body = this.buildForm({
      product: "share",
      nozip: "0",
      fid_list: JSON.stringify([Number(file.fid)]),
      uk: meta.uk,
      primaryid: meta.shareid,
    });
    const headers = meta.pageUrl ? { Referer: meta.pageUrl } : {};
    const data = await this.apiRequest("/share/download", params, { method: "POST", body, headers });
    if (data && data.errno === 0) {
      const dlink = this.pickDlink(data);
      if (dlink) return { dlink, error: "" };
      return { dlink: "", error: "share/download returned no dlink" };
    }
    return { dlink: "", error: this.formatApiError(data, "share/download") };
  }

  async getDlinkLegacy(meta, file) {
    const params = {
      app_id: "250528",
      web: "1",
      channel: "dubox",
      clienttype: "0",
      jsToken: meta.jsToken || "",
      shareid: meta.shareid,
      uk: meta.uk,
      sign: meta.sign,
      timestamp: String(meta.timestamp),
      fid_list: JSON.stringify([Number(file.fid)]),
      primaryid: meta.shareid,
      product: "share",
      nozip: "0",
      type: "download",
      extra: JSON.stringify({ sekey: this.decodeRandsk(meta) }),
    };
    const data = await this.apiRequest("/api/sharedownload", params, {
      headers: meta.pageUrl ? { Referer: meta.pageUrl } : {},
    });
    if (data && data.errno === 0) {
      const dlink = this.pickDlink(data);
      if (dlink) return { dlink, error: "" };
      return { dlink: "", error: "api/sharedownload returned no dlink" };
    }
    return { dlink: "", error: this.formatApiError(data, "api/sharedownload") };
  }

  async getDlinkApi(meta, file) {
    const sekey = this.decodeRandsk(meta);
    const extraInfo = sekey ? JSON.stringify({ sekey }) : "{}";
    const form = this.buildForm({
      fid_list: `[${file.fid}]`,
      encrypt: "0",
      product: "share",
      primaryid: meta.shareid,
      uk: meta.uk,
      extra_info: extraInfo,
    });
    const timestamp = this.nowSeconds();
    const bdstoken = this.cookieJar.get("bdstoken") || "";
    const sign = this.signDownload(form, bdstoken, timestamp);
    const url = `https://www.terabox.com/api/sharedownload?sign=${sign}&timestamp=${timestamp}&start=0&limit=100`;
    const headers = meta.pageUrl ? { Referer: meta.pageUrl } : {};
    const data = await this.apiPostUrl(url, form, headers);
    if (data && data.errno === 0) {
      const dlink = this.pickDlink(data);
      if (dlink) return { dlink, error: "" };
      return { dlink: "", error: "api/sharedownload returned no dlink" };
    }
    return { dlink: "", error: this.formatApiError(data, "api/sharedownload") };
  }

  async getDlink(meta, file) {
    if (file.raw && typeof file.raw.dlink === "string" && file.raw.dlink) {
      return file.raw.dlink;
    }
    const errors = [];
    try {
      const web = await this.getDlinkWeb(meta, file);
      if (web.dlink) return web.dlink;
      errors.push(web.error);
    } catch (error) {
      errors.push(`share/download: ${error.message}`);
    }
    try {
      const legacy = await this.getDlinkLegacy(meta, file);
      if (legacy.dlink) return legacy.dlink;
      errors.push(legacy.error);
    } catch (error) {
      errors.push(`api/sharedownload legacy: ${error.message}`);
    }
    try {
      const api = await this.getDlinkApi(meta, file);
      if (api.dlink) return api.dlink;
      errors.push(api.error);
    } catch (error) {
      errors.push(`api/sharedownload: ${error.message}`);
    }
    throw new Error(`could not resolve dlink for ${file.name}: ${errors.filter(Boolean).join(" | ")}`);
  }

  hlsSign(timestamp) {
    const browserid = this.cookieJar.get("browserid") || "";
    return crypto.createHmac("sha1", this.hlsKey).update(`0dubox${browserid}${timestamp}`).digest("hex");
  }

  hlsType(quality) {
    if (Number(quality) === 2160) return "M3U8_AUTO_4K";
    return `M3U8_AUTO_${quality}`;
  }

  hlsPlaylistUrl(meta, file, quality) {
    const timestamp = this.nowSeconds();
    const url = new URL("/share/streaming", "https://www.terabox.com");
    const params = {
      uk: meta.uk,
      shareid: meta.shareid,
      type: this.hlsType(quality),
      fid: file.fid,
      sign: this.hlsSign(timestamp),
      timestamp: String(timestamp),
      jsToken: meta.jsToken || "",
      esl: "1",
      isplayer: "1",
      ehps: "1",
      clienttype: "0",
      app_id: "250528",
      web: "1",
      channel: "dubox",
    };
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
    return url.toString();
  }

  async fetchHlsPlaylist(meta, file, quality) {
    const url = this.hlsPlaylistUrl(meta, file, quality);
    const res = await this.httpRequest(url, {
      headers: {
        ...this.commonHeaders,
        Accept: "application/vnd.apple.mpegurl, application/x-mpegURL, */*",
        Referer: meta.pageUrl || "https://www.terabox.com/",
      },
    });
    const text = res.body.toString("utf8").trim();
    if (res.status >= 400) throw new Error(`HLS playlist returned HTTP ${res.status}`);
    if (!text.startsWith("#EXTM3U")) {
      let data = null;
      try {
        data = JSON.parse(text);
      } catch {}
      throw new Error(this.formatApiError(data, "share/streaming") || "share/streaming returned non-HLS data");
    }
    const segments = text
      .split(/\r?\n/)
      .map(function (line) {
        return line.trim();
      })
      .filter(function (line) {
        return line && !line.startsWith("#");
      })
      .map(function (line) {
        return new URL(line, url).toString();
      });
    if (!segments.length) throw new Error("HLS playlist has no segments");
    return { quality, segments, text, url };
  }

  async resolveHlsPlayl(meta, file, quality = 480) {
    const requested = Number(quality) || 480;
    const qualities = [...new Set([requested, 1080, 720, 480, 360])].filter(function (q) {
      return [360, 480, 720, 1080, 2160].includes(q);
    });
    let lastError = null;
    for (const q of qualities) {
      try {
        return await this.fetchHlsPlaylist(meta, file, q);
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError || new Error("could not resolve an HLS playlist");
  }

  streamRequest(url, headers, redirects = 0) {
    return new Promise(
      function (resolve, reject) {
        const parsed = new URL(url);
        const transport = parsed.protocol === "http:" ? http : https;
        const req = transport.get(
          parsed,
          { headers },
          function (res) {
            if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
              res.resume();
              if (redirects >= 10) {
                reject(new Error("too many redirects"));
                return;
              }
              this.streamRequest(new URL(res.headers.location, url).toString(), headers, redirects + 1).then(
                resolve,
                reject
              );
              return;
            }
            resolve(res);
          }.bind(this)
        );
        req.on("error", reject);
        req.setTimeout(30000, function () {
          return req.destroy(new Error("request timeout"));
        });
      }.bind(this)
    );
  }

  // --- Public Actions ---

  async login({ email, password, state, cookie } = {}) {
    this.loadState(state, cookie);
    try {
      if (!email || !password) {
        return {
          status: false,
          result: { error: "Parameter 'email' dan 'password' wajib diisi." },
          state: this.exportState(),
          State: this.exportState(),
        };
      }

      const pageHeaders = {
        "User-Agent": this.loginUa,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        Referer: "https://www.terabox.com/",
        "Sec-Fetch-Dest": "document",
        "Sec-Fetch-Mode": "navigate",
        "Sec-Fetch-Site": "none",
        "Upgrade-Insecure-Requests": "1",
        "Accept-Encoding": "identity",
      };
      const page = await this.httpRequest(this.loginPageUrl, { headers: pageHeaders });
      if (page.status >= 400) throw new Error(`login page returned HTTP ${page.status}`);

      const html = page.body.toString("utf8");
      const template = this.extractTplData(html);
      const pcftoken = template && template.pcftoken;
      if (!pcftoken) throw new Error("login page did not expose pcftoken");

      const browserid = this.cookieJar.get("browserid");
      if (!browserid) throw new Error("login page did not set the browserid cookie");

      const common = {
        app_id: "250528",
        web: "1",
        channel: "dubox",
        clienttype: "5",
        devuid: browserid,
        jsToken: "",
        psign: "0",
      };
      const apiHeaders = {
        "User-Agent": this.loginUa,
        Referer: page.finalUrl || this.loginPageUrl,
        Origin: "https://www.terabox.com",
      };

      const pub = await this.apiRequest("/passport/getpubkey", common, {
        method: "POST",
        body: "",
        headers: apiHeaders,
      });
      if (Number(pub.code) !== 0) throw new Error(this.loginErrMsg(pub));
      const pubData = pub.data || pub;
      if (!pubData.pp1 || !pubData.pp2) throw new Error("getpubkey response is missing pp1/pp2");

      const publicKey = this.decLoginPublicKey(pubData.pp1, pubData.pp2);
      const pwd = this.encLoginPwd(password, publicKey);

      const preBody = this.buildForm({
        email,
        client: "web",
        pass_version: "2.8",
        lang: "en",
        clientfrom: "h5",
        pcftoken,
        psign: "0",
      });
      const pre = await this.apiRequest("/passport/prelogin", common, {
        method: "POST",
        body: preBody,
        headers: apiHeaders,
      });
      if (Number(pre.code) !== 0) throw new Error(this.loginErrMsg(pre));

      const preData = pre.data || pre;
      const random = String(preData.random ?? "");
      const seval = String(preData.seval ?? "");
      const timestamp = String(preData.timestamp ?? "");
      if (!random || !seval || !timestamp) throw new Error("prelogin response is missing random/seval/timestamp");

      const prand = this.sha1Hex(["web", seval, pwd, email, browserid, random].join("-"));
      const loginBody = this.buildForm({
        email,
        pwd,
        prand,
        seval,
        random,
        timestamp,
        identity: "",
        g_identity: "",
        vcode: "",
        vcode_str: "",
        need_merge: "0",
        op_type: "2",
        reg_source: "wap",
        first_referer: "",
        client: "web",
        pass_version: "2.8",
        lang: "en",
        clientfrom: "h5",
        pcftoken,
        psign: "0",
      });

      const result = await this.apiRequest(
        "/passport/login",
        { ...common, reg_source: "wap" },
        {
          method: "POST",
          body: loginBody,
          headers: apiHeaders,
        }
      );
      if (Number(result.code) !== 0) throw new Error(this.loginErrMsg(result));

      if (result.need_protect) {
        if (!result.protect_token) {
          throw new Error("login requires email verification but no protect token was returned");
        }
        this.pendingProtect = {
          protect_token: result.protect_token,
          email,
          browserid,
        };
        const b64 = this.exportState();
        return {
          status: false,
          result: {
            need_protect: true,
            error: "Verifikasi email diperlukan. Panggil action 'verify_login' dengan parameter 'code' dan 'state'.",
          },
          state: b64,
          State: b64,
        };
      }

      const ndus = result.ndus || (result.data && result.data.ndus) || this.cookieJar.get("ndus");
      if (!ndus) throw new Error("login succeeded but the response did not include ndus");
      this.cookieJar.set("ndus", ndus);
      if (result.bdstoken) this.cookieJar.set("bdstoken", result.bdstoken);
      this.pendingProtect = null;

      const b64 = this.exportState();
      return {
        status: true,
        result: {
          logged_in: true,
          displayName: result.displayName || email,
        },
        state: b64,
        State: b64,
      };
    } catch (e) {
      const b64 = this.exportState();
      return {
        status: false,
        result: { error: e?.message || "failed_login" },
        state: b64,
        State: b64,
      };
    }
  }

  async verify_login({ state, code } = {}) {
    this.loadState(state);
    try {
      if (!this.pendingProtect?.protect_token || !this.pendingProtect?.email) {
        throw new Error("Sesi verifikasi tidak ditemukan di 'state'. Jalankan action 'login' terlebih dahulu.");
      }
      if (!code) {
        throw new Error("Parameter 'code' (kode verifikasi email) wajib diisi.");
      }

      const common = {
        app_id: "250528",
        web: "1",
        channel: "dubox",
        clienttype: "5",
        devuid: this.pendingProtect.browserid || this.cookieJar.get("browserid") || "",
        jsToken: "",
        psign: "0",
      };
      const apiHeaders = {
        "User-Agent": this.loginUa,
        Referer: this.loginPageUrl,
        Origin: "https://www.terabox.com",
      };

      const verifyBody = this.buildForm({
        protect_token: this.pendingProtect.protect_token,
        protect_code: String(code).trim(),
        email: this.pendingProtect.email,
      });
      const verified = await this.apiRequest("/passport/verify/protect", common, {
        method: "POST",
        body: verifyBody,
        headers: apiHeaders,
      });
      if (Number(verified.code) !== 0) throw new Error(this.loginErrMsg(verified));

      const verifiedNdus = verified.ndus || (verified.data && verified.data.ndus) || this.cookieJar.get("ndus");
      if (!verifiedNdus) throw new Error("verification succeeded but the response did not include ndus");
      this.cookieJar.set("ndus", verifiedNdus);
      if (verified.bdstoken) this.cookieJar.set("bdstoken", verified.bdstoken);
      this.pendingProtect = null;

      const b64 = this.exportState();
      return {
        status: true,
        result: {
          logged_in: true,
          displayName: verified.displayName || null,
        },
        state: b64,
        State: b64,
      };
    } catch (e) {
      const b64 = this.exportState();
      return {
        status: false,
        result: { error: e?.message || "failed_verify_login" },
        state: b64,
        State: b64,
      };
    }
  }

  async info({ url, link, pwd, password, state, cookie } = {}) {
    this.loadState(state, cookie);
    try {
      const share = this.parseShareUrl(url || link, pwd || password);
      const meta = await this.resolveShare(share);
      const files = await this.collectFiles(meta);
      const b64 = this.exportState();

      return {
        status: true,
        result: {
          share: {
            shareid: meta.shareid,
            uk: meta.uk,
            type: meta.type,
            dir: meta.dir,
          },
          total: files.length,
          files: files.map(
            function (file, idx) {
              return {
                index: idx,
                name: file.name,
                path: file.path,
                size: file.size,
                size_formatted: this.formatBytes(file.size),
                fid: file.fid,
                is_video: this.isVideo(file.name),
                is_image: this.isImage(file.name, file),
                thumb: this.largestThumbUrl(file) || null,
              };
            }.bind(this)
          ),
        },
        state: b64,
        State: b64,
      };
    } catch (e) {
      const b64 = this.exportState();
      return {
        status: false,
        result: { error: e?.message || "failed_info" },
        state: b64,
        State: b64,
      };
    }
  }

  async links({ url, link, pwd, password, quality = 480, fid, index, state, cookie } = {}) {
    this.loadState(state, cookie);
    try {
      const share = this.parseShareUrl(url || link, pwd || password);
      const meta = await this.resolveShare(share);
      let files = await this.collectFiles(meta);
      if (!files.length) throw new Error("this share has no downloadable files");

      if (fid !== undefined && fid !== "") {
        files = files.filter(function (f) {
          return f.fid === String(fid);
        });
      } else if (index !== undefined && index !== "") {
        const picked = files[Number(index)];
        files = picked ? [picked] : [];
      }

      if (!files.length) throw new Error("file target tidak ditemukan pada share ini");

      const loggedIn = this.hasLoginCookie();
      const resolvedFiles = [];

      for (const file of files) {
        const entry = {
          name: file.name,
          path: file.path,
          size: file.size,
          size_formatted: this.formatBytes(file.size),
          fid: file.fid,
          logged_in: loggedIn,
          dlink: null,
          hls: null,
          preview: null,
        };

        if (loggedIn) {
          try {
            entry.dlink = await this.getDlink(meta, file);
          } catch (error) {
            entry.dlink_error = error.message;
          }
        }

        if (!entry.dlink && this.isVideo(file.name)) {
          try {
            const playlist = await this.resolveHlsPlayl(meta, file, quality);
            entry.hls = playlist.url;
            entry.hls_quality = playlist.quality;
          } catch (error) {
            entry.hls_error = error.message;
          }
        }

        if (!entry.dlink && this.isImage(file.name, file)) {
          entry.preview = this.largestThumbUrl(file) || null;
        }

        resolvedFiles.push(entry);
      }

      const b64 = this.exportState();
      return {
        status: true,
        result: {
          share: {
            shareid: meta.shareid,
            uk: meta.uk,
            type: meta.type,
            dir: meta.dir,
          },
          logged_in: loggedIn,
          total: resolvedFiles.length,
          files: resolvedFiles,
        },
        state: b64,
        State: b64,
      };
    } catch (e) {
      const b64 = this.exportState();
      return {
        status: false,
        result: { error: e?.message || "failed_links" },
        state: b64,
        State: b64,
      };
    }
  }

  async hls({ url, link, pwd, password, quality = 480, fid, index = 0, state, cookie } = {}) {
    this.loadState(state, cookie);
    try {
      const share = this.parseShareUrl(url || link, pwd || password);
      const meta = await this.resolveShare(share);
      const files = await this.collectFiles(meta);
      const target = fid
        ? files.find(function (f) {
            return f.fid === String(fid);
          })
        : files[Number(index) || 0];

      if (!target) throw new Error("file tidak ditemukan");
      const playlist = await this.resolveHlsPlayl(meta, target, quality);
      const b64 = this.exportState();

      return {
        status: true,
        result: {
          name: target.name,
          fid: target.fid,
          quality: playlist.quality,
          playlist_url: playlist.url,
          segment_count: playlist.segments.length,
          segments: playlist.segments,
          m3u8: playlist.text,
        },
        state: b64,
        State: b64,
      };
    } catch (e) {
      const b64 = this.exportState();
      return {
        status: false,
        result: { error: e?.message || "failed_hls" },
        state: b64,
        State: b64,
      };
    }
  }

  async download({ url, link, pwd, password, fid, index = 0, raw = false, state, cookie } = {}) {
    this.loadState(state, cookie);
    try {
      const share = this.parseShareUrl(url || link, pwd || password);
      const meta = await this.resolveShare(share);
      const files = await this.collectFiles(meta);
      const target = fid
        ? files.find(function (f) {
            return f.fid === String(fid);
          })
        : files[Number(index) || 0];

      if (!target) throw new Error("file tidak ditemukan");

      let targetUrl = null;
      if (this.hasLoginCookie()) {
        try {
          targetUrl = await this.getDlink(meta, target);
        } catch {}
      }
      if (!targetUrl && this.isImage(target.name, target)) {
        targetUrl = this.largestThumbUrl(target);
      }
      if (!targetUrl) {
        throw new Error(
          "Direct download membutuhkan login/cookie valid (untuk video anonim gunakan action 'hls' atau 'links')."
        );
      }

      const isRaw = raw === true || raw === "true";
      const b64 = this.exportState();

      if (!isRaw) {
        return {
          status: true,
          result: {
            name: target.name,
            size: target.size,
            size_formatted: this.formatBytes(target.size),
            fid: target.fid,
            url: targetUrl,
          },
          state: b64,
          State: b64,
        };
      }

      const headers = {
        "User-Agent": this.ua,
        Accept: "*/*",
        "Accept-Language": "en-US,en;q=0.9",
        Referer: meta.pageUrl || "https://www.terabox.com/",
        "Accept-Encoding": "identity",
      };
      const cookies = this.cookieHeader();
      if (cookies) headers.Cookie = cookies;

      const upstream = await this.streamRequest(targetUrl, headers);
      if (upstream.statusCode >= 400) {
        upstream.resume();
        throw new Error(`download failed with HTTP ${upstream.statusCode}`);
      }

      return {
        status: true,
        _upstream: upstream,
        result: {
          name: target.name,
          size: target.size,
        },
        state: b64,
        State: b64,
      };
    } catch (e) {
      const b64 = this.exportState();
      return {
        status: false,
        result: { error: e?.message || "failed_download" },
        state: b64,
        State: b64,
      };
    }
  }
}

export default {
  name: "terabox-v24",
  aliases: [],
  description: "Terabox V24 (sumber: terabox.com)",
  category: "download",
  example: "/api/download/terabox/v24?targetAction=login",
  required: ["targetAction"],
  options: { targetAction: ["login", "verify_login", "info", "links", "hls", "download"] },
  methods: ["GET", "POST"],
  path: "/api/download/terabox/v24",
  async execute({ req, res }) {
    const { action, ...params } =
      req.method === "GET" ? req.query : typeof req.body === "object" && req.body !== null ? req.body : {};

    const valid_actions = ["login", "verify_login", "info", "links", "hls", "download"];
    const hasUrl = Boolean(params.url || params.link);
    const targetAction = action || (hasUrl ? "links" : "");

    if (!targetAction) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' atau 'url' wajib diisi.",
        available_actions: valid_actions,
        usage: {
          method: "GET / POST",
          examples: {
            login: {
              url: "/?action=login",
              body: { email: "user@example.com", password: "password" },
            },
            verify_login: "/?action=verify_login&code=123456&state=BASE64_STATE",
            info: "/?action=info&url=https://www.terabox.com/s/1xxxx",
            links: "/?action=links&url=https://www.terabox.com/s/1xxxx&quality=720",
            hls: "/?action=hls&url=https://www.terabox.com/s/1xxxx&quality=720&index=0",
            download_url: "/?action=download&url=https://www.terabox.com/s/1xxxx&state=BASE64_STATE",
            download_stream: "/?action=download&url=https://www.terabox.com/s/1xxxx&state=BASE64_STATE&raw=true",
          },
        },
      });
    }

    if (!valid_actions.includes(targetAction)) {
      return res.status(400).json({
        status: false,
        error: `Action tidak valid: '${targetAction}'.`,
        valid_actions,
      });
    }

    const api = new TeraboxClient();
    try {
      let response;
      switch (targetAction) {
        case "login": {
          if (!params.email || !params.password) {
            return res.status(400).json({
              status: false,
              error: "Parameter 'email' dan 'password' wajib diisi.",
            });
          }
          response = await api.login(params);
          break;
        }
        case "verify_login": {
          if (!params.state || !params.code) {
            return res.status(400).json({
              status: false,
              error: "Parameter 'state' dan 'code' wajib diisi.",
            });
          }
          response = await api.verify_login(params);
          break;
        }
        case "info":
        case "links":
        case "hls": {
          if (!params.url && !params.link) {
            return res.status(400).json({
              status: false,
              error: "Parameter 'url' (share URL/code TeraBox) wajib diisi.",
            });
          }
          response = await api[targetAction](params);
          break;
        }
        case "download": {
          if (!params.url && !params.link) {
            return res.status(400).json({
              status: false,
              error: "Parameter 'url' (share URL/code TeraBox) wajib diisi.",
            });
          }
          response = await api.download(params);
          if (response?.status && response._upstream) {
            const upstream = response._upstream;
            res.setHeader("Content-Type", upstream.headers["content-type"] || "application/octet-stream");
            res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(response.result.name)}"`);
            if (upstream.headers["content-length"]) {
              res.setHeader("Content-Length", upstream.headers["content-length"]);
            }
            res.status(200);
            req.on("close", function () {
              return upstream.destroy();
            });
            upstream.pipe(res);
            return;
          }
          break;
        }
        default:
          return res.status(400).json({ status: false, error: "Action tidak dikenali." });
      }

      if (!response || response.status === false) {
        return res.status(502).json({
          status: false,
          action: targetAction,
          error: response?.result?.error || "Gagal memproses request pada server TeraBox.",
          result: response?.result || null,
          state: response?.state || null,
        });
      }

      return res.status(200).json({
        action: targetAction,
        ...response,
      });
    } catch (error) {
      console.error(`[API HANDLER ERROR] Exception on '${targetAction}':`, error);
      return res.status(500).json({
        status: false,
        message: "Terjadi kesalahan internal pada Serverless Handler.",
        error: error?.message || "Unknown Error",
      });
    }
  },
};
