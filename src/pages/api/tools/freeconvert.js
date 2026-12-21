import axios from "axios";

const SITE = "https://www.freeconvert.com";
const API = "https://api.freeconvert.com/v1";
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const CHUNK_SIZE = 2_097_152;
const MAX_FILE_BYTES = 1_073_741_824;
const NULL_BEARER = null;

const TARGETS = [
  "3gp", "7z", "aac", "aiff", "alac", "amr", "android-audio", "android-video", "apng", "avi", "azw3", "bmp", "csv",
  "doc", "docx", "emf", "eps", "epub", "excel", "flac", "flv", "gif", "gz", "html", "ico", "ipad-audio", "ipad-video",
  "iphone-audio", "iphone-video", "ipod-audio", "jpeg", "jpg", "kindle-video", "m4a", "mkv", "mobi", "mobile-video",
  "mov", "mp3", "mp4", "odd", "odp", "ods", "odt", "ogg", "ogv", "pdf", "png", "ppt", "pptx", "ps", "psd", "psp-video",
  "rar", "rtf", "svg", "tar", "targz", "text", "tga", "tgz", "tiff", "txt", "wav", "webm", "webp", "wma", "wmf", "wmv",
  "word", "xbox-video", "xls", "xlsx", "xml", "zip",
];

const CATEGORIES = [
  { slug: "video", name: "Video Converter", sources: 33, pairs: 849 },
  { slug: "audio", name: "Audio Converter", sources: 27, pairs: 611 },
  { slug: "image", name: "Image / Vector / RAW Converter", sources: 76, pairs: 923 },
  { slug: "document", name: "Document / Office Converter", sources: 33, pairs: 203 },
  { slug: "ebook", name: "Ebook / Comic Converter", sources: 10, pairs: 49 },
  { slug: "archive", name: "Archive Converter", sources: 7, pairs: 42 },
];

const TOOLS = [
  { slug: "video-converter", name: "Video Converter", category: "Convert", operation: "convert", provenLive: true },
  { slug: "audio-converter", name: "Audio Converter", category: "Convert", operation: "convert", provenLive: true },
  { slug: "image-converter", name: "Image Converter", category: "Convert", operation: "convert", provenLive: true },
  { slug: "document-converter", name: "Document Converter", category: "Convert", operation: "convert", provenLive: true },
  { slug: "ebook-converter", name: "Ebook Converter", category: "Convert", operation: "convert", provenLive: false },
  { slug: "pdf-converter", name: "PDF Converter", category: "Convert", operation: "convert", provenLive: true },
  { slug: "archive-converter", name: "Archive Converter", category: "Convert", operation: "convert", provenLive: false },
  { slug: "vector-converter", name: "Vector Converter", category: "Convert", operation: "convert", provenLive: false },
  { slug: "ocr-converter", name: "OCR Converter", category: "Convert", operation: "convert", provenLive: false },
  { slug: "gif-maker", name: "GIF Maker / Video to GIF", category: "Convert", operation: "convert", provenLive: false },
  { slug: "compress-pdf", name: "Compress PDF", category: "Compress", operation: "compress", provenLive: true },
  { slug: "compress-jpeg", name: "Compress JPEG", category: "Compress", operation: "compress", provenLive: false },
  { slug: "compress-png", name: "Compress PNG", category: "Compress", operation: "compress", provenLive: false },
  { slug: "image-compressor", name: "Image Compressor", category: "Compress", operation: "compress", provenLive: false },
  { slug: "video-compressor", name: "Video Compressor", category: "Compress", operation: "compress", provenLive: false },
  { slug: "mp3-compressor", name: "MP3 Compressor", category: "Compress", operation: "compress", provenLive: false },
  { slug: "wav-compressor", name: "WAV Compressor", category: "Compress", operation: "compress", provenLive: false },
  { slug: "gif-compressor", name: "GIF Compressor", category: "Compress", operation: "compress", provenLive: false },
  { slug: "merge-pdf", name: "Merge PDF", category: "PDF Tools", operation: "merge", provenLive: true },
  { slug: "split-pdf", name: "Split PDF", category: "PDF Tools", operation: "convert", provenLive: false },
  { slug: "crop-pdf", name: "Crop PDF", category: "PDF Tools", operation: "convert", provenLive: false },
  { slug: "rotate-pdf", name: "Rotate PDF", category: "PDF Tools", operation: "convert", provenLive: false },
  { slug: "organize-pdf", name: "Organize PDF", category: "PDF Tools", operation: "convert", provenLive: false },
  { slug: "pdf-page-remover", name: "PDF Page Remover", category: "PDF Tools", operation: "convert", provenLive: false },
  { slug: "extract-pages-from-pdf", name: "Extract Pages from PDF", category: "PDF Tools", operation: "convert", provenLive: false },
  { slug: "extract-images-from-pdf", name: "Extract Images from PDF", category: "PDF Tools", operation: "convert", provenLive: false },
  { slug: "flatten-pdf", name: "Flatten PDF", category: "PDF Tools", operation: "convert", provenLive: false },
  { slug: "resize-pdf", name: "Resize PDF", category: "PDF Tools", operation: "convert", provenLive: false },
  { slug: "password-protect-pdf", name: "Password Protect PDF", category: "PDF Tools", operation: "convert", provenLive: false },
  { slug: "unlock-pdf", name: "Unlock PDF", category: "PDF Tools", operation: "convert", provenLive: false },
  { slug: "crop-video", name: "Crop Video", category: "Editors", operation: "convert", provenLive: false },
  { slug: "video-trimmer", name: "Video Trimmer", category: "Editors", operation: "trim", provenLive: false },
  { slug: "unit-converter", name: "Unit Converter", category: "Others", operation: null, provenLive: false },
  { slug: "time-converter", name: "Time Zone Converter", category: "Others", operation: null, provenLive: false },
];

const MIME = {
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", bmp: "image/bmp",
  svg: "image/svg+xml", mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", flac: "audio/flac", m4a: "audio/mp4",
  mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime", mkv: "video/x-matroska", avi: "video/x-msvideo",
  pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", epub: "application/epub+zip",
  zip: "application/zip", txt: "text/plain", csv: "text/csv", html: "text/html",
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class FreeConvert {
  constructor() {
    this.site = SITE;
    this.api = API;
    this.ua = UA;
    this.client = axios.create({
      timeout: 120_000,
      validateStatus: () => true,
    });
  }

  _snake(obj) {
    if (obj === null || obj === undefined) return obj;
    if (Array.isArray(obj)) {
      return obj.map((item) => this._snake(item));
    }
    if (typeof obj === "object" && obj.constructor === Object) {
      const result = {};
      for (const key of Object.keys(obj)) {
        const snakeKey = key
          .replace(/([a-z])([A-Z])/g, "$1_$2")
          .replace(/@/g, "at_")
          .toLowerCase();
        result[snakeKey] = this._snake(obj[key]);
      }
      return result;
    }
    return obj;
  }

  _parseBool(val, def = false) {
    if (val === undefined || val === null || val === "") return def;
    if (typeof val === "boolean") return val;
    const s = String(val).trim().toLowerCase();
    return s !== "false" && s !== "0" && s !== "no";
  }

  _isBytes(value) {
    return Buffer.isBuffer(value) || value instanceof Uint8Array || value instanceof ArrayBuffer;
  }

  _toBuffer(value) {
    return Buffer.isBuffer(value) ? value : Buffer.from(value instanceof ArrayBuffer ? new Uint8Array(value) : value);
  }

  _cleanFormat(value) {
    return String(value || "").trim().toLowerCase().replace(/^\./, "");
  }

  _extOf(filename) {
    return this._cleanFormat(String(filename || "").split(/[?#]/)[0].split(".").pop());
  }

  _baseOf(filename) {
    return String(filename || "file").split(/[\\/]/).pop().replace(/\.[^.]*$/, "") || "file";
  }

  _sanitize(text) {
    return String(text || "")
      .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[token]")
      .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
      .replace(/(signature|token|api[_-]?key|password|secret)\s*[=:]\s*\S+/gi, "$1=[redacted]")
      .replace(/<[^>]+>/g, " ")
      .replace(/https?:\/\/\S+/g, "[url]")
      .replace(/\/[A-Za-z0-9._/-]{12,}/g, "[path]")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 300);
  }

  _headers(token) {
    return {
      "user-agent": this.ua,
      accept: "application/json",
      origin: this.site,
      referer: `${this.site}/`,
      ...(token !== undefined ? { authorization: `Bearer ${token}` } : {}),
    };
  }

  _apiError(stage, status, data) {
    const detail = this._sanitize(data?.errors?.[0]?.message || data?.message || data?.error || "");
    if (/captcha|recaptcha|challenge/i.test(detail)) {
      throw new Error(`FreeConvert asked for a captcha during ${stage} (${status})`);
    }
    if (status === 402) {
      throw new Error(`FreeConvert free limit reached during ${stage}${detail ? `: ${detail}` : ""}`);
    }
    if (status === 429) {
      throw new Error(`FreeConvert rate limited during ${stage} (429)`);
    }
    if (status === 401 || status === 403) {
      throw new Error(`FreeConvert refused guest access during ${stage} (${status})${detail ? `: ${detail}` : ""}`);
    }
    throw new Error(`FreeConvert ${stage} failed (${status})${detail ? `: ${detail}` : ""}`);
  }

  async _request(stage, { method = "GET", url, data = undefined, headers = {}, responseType = "json", timeoutMs = 120_000, retries = 3 } = {}) {
    let lastError = null;
    for (let attempt = 0; attempt < retries; attempt++) {
      try {
        const res = await this.client({
          method,
          url,
          data,
          headers,
          responseType,
          timeout: timeoutMs,
          maxBodyLength: Infinity,
        });
        if (res.status >= 500 && attempt < retries - 1) {
          await sleep(2000 * (attempt + 1));
          continue;
        }
        return res;
      } catch (error) {
        lastError = error;
        if (attempt < retries - 1) await sleep(2000 * (attempt + 1));
      }
    }
    throw new Error(`FreeConvert ${stage} network failure: ${this._sanitize(lastError?.message || "unknown")}`);
  }

  async _guestToken(timeoutMs = 120_000) {
    try {
      const res = await this._request("guest", {
        url: `${this.api}/account/guest`,
        headers: this._headers(),
        responseType: "text",
        transformResponse: [(d) => d],
        timeoutMs,
        retries: 2,
      });
      if (res.status >= 400) return null;
      const token = String(res.data || "").trim();
      return token.length > 40 && !token.includes(" ") ? token : null;
    } catch {
      return null;
    }
  }

  _normalizeInput(input, options = {}) {
    if (typeof input === "string") {
      const trimmed = input.trim();
      if (trimmed.startsWith("data:")) {
        const b64 = trimmed.split(",")[1] || "";
        return {
          buffer: Buffer.from(b64, "base64"),
          filename: options.filename || `file.${this._cleanFormat(options.from || options.input_format) || "bin"}`,
        };
      }
      if (/^https?:\/\//i.test(trimmed)) {
        return {
          url: trimmed,
          filename: options.filename || decodeURIComponent(trimmed.split(/[?#]/)[0].split("/").pop() || "file"),
        };
      }
    }
    if (this._isBytes(input)) {
      return {
        buffer: this._toBuffer(input),
        filename: options.filename || `file.${this._cleanFormat(options.from || options.input_format) || "bin"}`,
      };
    }
    if (input && typeof input === "object" && input.url) {
      return {
        url: String(input.url),
        filename:
          input.filename ||
          options.filename ||
          decodeURIComponent(String(input.url).split(/[?#]/)[0].split("/").pop() || "file"),
      };
    }
    const data = input?.buffer ?? input?.data ?? input?.bytes;
    if (this._isBytes(data)) {
      return {
        buffer: this._toBuffer(data),
        filename:
          input.filename ||
          options.filename ||
          `file.${this._cleanFormat(options.from || options.input_format) || "bin"}`,
      };
    }
    throw new Error("Input must be a Buffer/Uint8Array, { buffer, filename }, public http(s) URL, or { url, filename }");
  }

  _identifierFor(buffer, filename) {
    const clean = filename.replace(/[^0-9a-zA-Z_-]/g, "");
    const short = clean.length >= 40 ? `${clean.slice(0, 20)}-${clean.slice(-20)}` : clean;
    return `${buffer.length}-${5000 + Math.floor(Math.random() * 1000)}-${short}.${this._extOf(filename) || "bin"}`;
  }

  async _uploadFile(form, file, options = {}) {
    const buffer = file.buffer;
    if (buffer.length > MAX_FILE_BYTES) {
      throw new Error("File exceeds the 1 GB free guest limit");
    }
    const identifier = this._identifierFor(buffer, file.filename);
    const chunkUrl = form.url.replace("api/upload", "api/resumable").replace("server", "s");
    const joinUrl = form.url.replace("api/upload", "api/resumable/join").replace("server", "s");
    const completeUrl = form.url.replace("server", "s");
    const totalChunks = Math.max(1, Math.ceil(buffer.length / CHUNK_SIZE));
    const uploadHeaders = { "user-agent": this.ua, origin: this.site, referer: `${this.site}/` };

    for (let index = 0; index < totalChunks; index++) {
      const chunk = buffer.subarray(index * CHUNK_SIZE, Math.min(buffer.length, (index + 1) * CHUNK_SIZE));
      const fields = {
        resumableChunkNumber: String(index + 1),
        resumableChunkSize: String(CHUNK_SIZE),
        resumableCurrentChunkSize: String(chunk.length),
        resumableTotalSize: String(buffer.length),
        resumableType: MIME[this._extOf(file.filename)] || "application/octet-stream",
        resumableIdentifier: identifier,
        resumableFilename: file.filename,
        resumableRelativePath: file.filename,
        resumableTotalChunks: String(totalChunks),
      };
      const body = new FormData();
      for (const [k, v] of Object.entries(fields)) body.append(k, v);
      body.append("file", new Blob([chunk]), file.filename);

      const res = await this._request("upload", {
        method: "POST",
        url: `${chunkUrl}?${new URLSearchParams(fields)}`,
        headers: uploadHeaders,
        data: body,
        timeoutMs: options.timeoutMs,
      });
      if (res.status >= 400) this._apiError("upload", res.status, res.data);
    }

    const joinBody = new FormData();
    joinBody.append("identifier", identifier);
    joinBody.append("fileSize", String(buffer.length));
    const joinRes = await this._request("join", {
      method: "POST",
      url: joinUrl,
      headers: uploadHeaders,
      data: joinBody,
      timeoutMs: options.timeoutMs,
    });
    if (joinRes.status >= 400) this._apiError("join", joinRes.status, joinRes.data);

    const completeBody = new FormData();
    completeBody.append("identifier", identifier);
    completeBody.append("fileName", file.filename);
    completeBody.append("signature", form.parameters?.signature || "");
    const completeRes = await this._request("complete", {
      method: "POST",
      url: completeUrl,
      headers: uploadHeaders,
      data: completeBody,
      timeoutMs: options.timeoutMs,
    });
    if (completeRes.status >= 400) this._apiError("complete", completeRes.status, completeRes.data);
  }

  async _runJob(tasks, uploads, options = {}) {
    const token = await this._guestToken(options.timeoutMs);
    const auth = token || NULL_BEARER;

    const createRes = await this._request("create", {
      method: "POST",
      url: `${this.api}/process/jobs`,
      headers: { ...this._headers(auth), "content-type": "application/json" },
      data: JSON.stringify({ tasks }),
      timeoutMs: options.timeoutMs,
    });
    const job = createRes.data;
    if (createRes.status >= 400) this._apiError("create", createRes.status, job);
    if (!job?.id || !Array.isArray(job.tasks)) {
      throw new Error("FreeConvert job response is missing id/tasks");
    }

    for (const upload of uploads) {
      const task =
        job.tasks.find((item) => item.name === upload.name) ||
        job.tasks.find((item) => item.operation === "import/upload" && item.result?.form);
      if (!task?.result?.form?.url) throw new Error("FreeConvert import task is missing its upload form");
      await this._uploadFile(task.result.form, upload.file, options);
    }

    const deadline = Date.now() + (options.pollTimeoutMs || 600_000);
    let current = job;
    while (Date.now() < deadline) {
      await sleep(options.pollIntervalMs || 2000);
      const pollRes = await this._request("poll", {
        url: `${this.api}/process/jobs/${encodeURIComponent(job.id)}?short=yes`,
        headers: this._headers(auth),
        timeoutMs: options.timeoutMs,
      });
      if (pollRes.status >= 400) this._apiError("poll", pollRes.status, pollRes.data);
      current = pollRes.data;
      if (current.status === "completed" || current.status === "failed" || current.status === "deleted") break;
    }

    if (current.status !== "completed") {
      const failedTask = (current.tasks || []).find((item) => item.status === "failed");
      const code = this._sanitize(failedTask?.result?.errorCode || "");
      const detail = this._sanitize(failedTask?.result?.msg || failedTask?.result?.message || "");
      if (/out_of_conversion_minutes|daily_operations/i.test(code)) {
        throw new Error(`FreeConvert free limit reached${detail ? `: ${detail}` : ""}`);
      }
      if (/captcha/i.test(`${code} ${detail}`)) {
        throw new Error("FreeConvert asked for a captcha; not solved by this module");
      }
      throw new Error(
        `FreeConvert job ${current.status || "timed out"}${code ? ` (${code})` : ""}${detail ? `: ${detail}` : ""}`
      );
    }

    const exportTask = (current.tasks || []).find((item) => item.operation === "export/url") || (current.tasks || []).at(-1);
    const url = exportTask?.result?.url || exportTask?.output?.url;
    if (!url) throw new Error("FreeConvert completed without an export URL");

    const dlRes = await this._request("download", {
      url,
      headers: { "user-agent": this.ua },
      responseType: "arraybuffer",
      timeoutMs: options.timeoutMs,
    });
    if (dlRes.status >= 400) this._apiError("download", dlRes.status, dlRes.data);

    const buffer = Buffer.from(dlRes.data);
    if (!buffer.length) throw new Error("FreeConvert export download was empty");

    return {
      buffer,
      url,
      size: buffer.length,
      contentType: dlRes.headers["content-type"] || "application/octet-stream",
      jobStatus: current.status,
    };
  }

  _parseAdvanced(options = {}) {
    let adv = options.options || options.advanced || {};
    if (typeof adv === "string") {
      try {
        adv = JSON.parse(adv);
      } catch {
        adv = {};
      }
    }
    const values = Object.values(adv).map((v) => String(v));
    if (values.some((v) => v.endsWith("_nvenc"))) {
      throw new Error("GPU NVENC codecs are premium on FreeConvert and are not run as guest");
    }
    return { ...adv };
  }

  async _singleJob(operation, params = {}) {
    console.log(`[FreeConvert] Menjalankan '${operation}'...`);
    try {
      const rawInput = params.file || params.input || params.url;
      if (!rawInput) throw new Error("Parameter 'url' atau 'file' wajib diisi.");

      const file = this._normalizeInput(rawInput, params);
      const from = this._cleanFormat(params.from || params.input_format || this._extOf(file.filename));
      const to = this._cleanFormat(params.to || params.output_format || (operation === "compress" ? from : ""));
      if (!from || !to) {
        throw new Error("Parameter 'from' dan 'to' wajib diisi (from dapat diambil otomatis dari ekstensi nama file).");
      }

      const advanced = this._parseAdvanced(params);
      if (operation === "compress" && from === "pdf" && to === "pdf" && !advanced.pdf_compression_level) {
        advanced.pdf_compression_level = "screen";
      }

      const tasks = file.url
        ? {
            import: { operation: "import/url", url: file.url, filename: file.filename },
            work: { operation, input: "import", input_format: from, output_format: to, options: advanced },
            "export-url": { operation: "export/url", input: "work" },
          }
        : {
            import: { operation: "import/upload" },
            work: { operation, input: "import", input_format: from, output_format: to, options: advanced },
            "export-url": { operation: "export/url", input: "work" },
          };

      const result = await this._runJob(tasks, file.url ? [] : [{ name: "import", file }], params);
      const outExt = to === "word" ? "docx" : to === "excel" ? "xlsx" : to === "text" ? "txt" : to;
      const filename = params.output_filename || `${this._baseOf(file.filename)}.${outExt}`;

      const payload = {
        filename,
        format: { slug: to, name: to.toUpperCase() },
        sourceFormat: { slug: from, name: from.toUpperCase() },
        operation,
        size: result.size,
        contentType: result.contentType,
        url: result.url,
        job: { status: result.jobStatus },
      };
      if (this._parseBool(params.include_base64, false)) {
        payload.base64 = `data:${MIME[outExt] || result.contentType};base64,${result.buffer.toString("base64")}`;
      }

      return {
        status: true,
        result: this._snake(payload),
        _buffer: result.buffer,
      };
    } catch (e) {
      console.error(`[FreeConvert][ERR] ${operation}:`, e.message);
      return { status: false, result: e.message };
    }
  }

  convert(params = {}) {
    return this._singleJob("convert", params);
  }

  compress(params = {}) {
    return this._singleJob("compress", params);
  }

  async merge(params = {}) {
    console.log("[FreeConvert] Menjalankan 'merge'...");
    try {
      let inputs = params.files || params.inputs || params.urls || [];
      if (typeof inputs === "string") {
        inputs = inputs.startsWith("[")
          ? JSON.parse(inputs)
          : inputs.split(",").map((s) => s.trim()).filter(Boolean);
      }
      if (!Array.isArray(inputs) || inputs.length < 2) {
        throw new Error("Parameter 'urls' / 'files' membutuhkan minimal dua file.");
      }
      if (inputs.length > 15) {
        throw new Error("Batas merge gratis maksimal 15 file.");
      }

      const files = inputs.map((i) => this._normalizeInput(i, params));
      const from = this._cleanFormat(params.from || params.input_format || this._extOf(files[0].filename) || "pdf");
      const to = this._cleanFormat(params.to || params.output_format || from);
      const advanced = this._parseAdvanced(params);

      const tasks = {};
      const uploads = [];
      files.forEach((file, index) => {
        const name = `import-${index}`;
        if (file.url) {
          tasks[name] = { operation: "import/url", url: file.url, filename: file.filename };
        } else {
          tasks[name] = { operation: "import/upload" };
          uploads.push({ name, file });
        }
      });

      tasks.work = {
        operation: "merge",
        input: files.map((_, index) => `import-${index}`),
        output_format: to,
        options: advanced,
      };
      tasks["export-url"] = { operation: "export/url", input: "work" };

      const result = await this._runJob(tasks, uploads, params);
      const filename = params.output_filename || `merged.${to}`;

      const payload = {
        filename,
        format: { slug: to, name: to.toUpperCase() },
        sourceFormat: { slug: from, name: from.toUpperCase() },
        operation: "merge",
        inputs: files.length,
        size: result.size,
        contentType: result.contentType,
        url: result.url,
        job: { status: result.jobStatus },
      };
      if (this._parseBool(params.include_base64, false)) {
        payload.base64 = `data:${MIME[to] || result.contentType};base64,${result.buffer.toString("base64")}`;
      }

      return {
        status: true,
        result: this._snake(payload),
        _buffer: result.buffer,
      };
    } catch (e) {
      console.error("[FreeConvert][ERR] merge:", e.message);
      return { status: false, result: e.message };
    }
  }

  mergePdf(params = {}) {
    return this.merge({ from: "pdf", to: "pdf", ...params });
  }

  async formats({ operation = "convert", from = "", input_format = "" } = {}) {
    console.log("[FreeConvert] Menjalankan 'formats'...");
    try {
      const op = this._cleanFormat(operation) || "convert";
      const fmt = this._cleanFormat(input_format || from);
      if (!fmt) throw new Error("Parameter 'from' (atau 'input_format') wajib diisi.");

      const res = await this._request("formats", {
        url: `${this.api}/query/view/options?operation=${encodeURIComponent(op)}&input_format=${encodeURIComponent(fmt)}`,
        headers: this._headers(),
      });
      const data = res.data;
      if (res.status >= 400) this._apiError("formats", res.status, data);
      if (data.type === false) {
        return {
          status: true,
          result: this._snake({ operation: op, inputFormat: fmt, type: null, supported: false, targets: [] }),
        };
      }

      const targets = Object.entries(data.targets || {}).flatMap(([category, list]) =>
        (list || []).map((item) => ({
          name: item.name,
          slug: item.slug,
          ext: item.ext,
          type: item.type,
          category,
          device: Boolean(item.device),
        }))
      );

      return {
        status: true,
        result: this._snake({
          operation: op,
          inputFormat: fmt,
          type: data.type,
          supported: true,
          defaultTarget: data.defaultTarget || null,
          secondaryDefaultTarget: data.secondaryDefaultTarget || null,
          targetCount: targets.length,
          targets,
        }),
      };
    } catch (e) {
      console.error("[FreeConvert][ERR] formats:", e.message);
      return { status: false, result: e.message };
    }
  }

  async advancedOptions({ operation = "convert", from = "", to = "", input_format = "", output_format = "" } = {}) {
    console.log("[FreeConvert] Menjalankan 'advanced_options'...");
    try {
      const op = this._cleanFormat(operation) || "convert";
      const inFmt = this._cleanFormat(input_format || from);
      const outFmt = this._cleanFormat(output_format || to);
      if (!inFmt || !outFmt) throw new Error("Parameter 'from' dan 'to' wajib diisi.");

      const res = await this._request("options", {
        url: `${this.api}/query/options/${encodeURIComponent(op)}?input_format=${encodeURIComponent(inFmt)}&output_format=${encodeURIComponent(outFmt)}`,
        headers: this._headers(),
      });
      if (res.status === 404) {
        throw new Error(`FreeConvert has no ${op} options for ${inFmt} to ${outFmt}`);
      }
      if (res.status >= 400) this._apiError("options", res.status, res.data);

      const data = res.data;
      const list = (data.options || []).map((item) => ({
        name: item.name,
        label: item.label || item.name,
        hint: item.hint || null,
        dataType: item.data_type || null,
        type: item.type || null,
        defaultValue: item.default_value ?? null,
        enumValues: (item.enum_values || []).map((entry) => ({
          value: entry.value,
          label: entry.label || String(entry.value),
        })),
        conditions: item.conditions || null,
        validationRegex: item.validation_regex || null,
      }));

      return {
        status: true,
        result: this._snake({
          operation: op,
          inputFormat: inFmt,
          outputFormat: outFmt,
          sourceExt: data.sourceExt || inFmt,
          targetExt: data.targetExt || outFmt,
          optionCount: list.length,
          options: list,
        }),
      };
    } catch (e) {
      console.error("[FreeConvert][ERR] advanced_options:", e.message);
      return { status: false, result: e.message };
    }
  }

  async limits() {
    console.log("[FreeConvert] Menjalankan 'limits'...");
    try {
      const res = await this._request("limits", {
        url: `${this.api}/process/user/free-subscription`,
        headers: this._headers(NULL_BEARER),
      });
      if (res.status >= 400) this._apiError("limits", res.status, res.data);
      const data = res.data;
      const plan = data.plan || data;

      let minutesPerTask = null;
      try {
        const settingRes = await this._request("limits", {
          url: `${this.api}/server/settings/guest_minutes_per_task`,
          headers: this._headers(),
          retries: 2,
        });
        if (settingRes.status < 400) {
          const parsed = Number(settingRes.data?.value);
          minutesPerTask = Number.isFinite(parsed) ? parsed : null;
        }
      } catch {
        minutesPerTask = null;
      }

      return {
        status: true,
        result: this._snake({
          plan: data.planName || plan.name || "Free",
          guest: true,
          conversionMinutesPerDay: plan.conversionMinutes ?? null,
          conversionsPerDay: plan.conversionsPerDay ?? null,
          maxConcurrentConversions: plan.maxConcurrentConversions ?? null,
          maxMergeFiles: plan.maxMergeLimit ?? null,
          downloadsPerFile: plan.downloadsPerFile ?? null,
          maxFileSizeGb: plan.maxFileSizeInGb ?? null,
          minutesPerTask,
        }),
      };
    } catch (e) {
      console.error("[FreeConvert][ERR] limits:", e.message);
      return { status: false, result: e.message };
    }
  }

  tools({ q = "", live_only = false } = {}) {
    let list = TOOLS.map((item) => ({ ...item, url: `${this.site}/${item.slug}` }));
    if (this._parseBool(live_only, false)) list = list.filter((i) => i.provenLive);
    const kw = String(q || "").trim().toLowerCase();
    if (kw) {
      list = list.filter(
        (i) => i.slug.toLowerCase().includes(kw) || i.name.toLowerCase().includes(kw) || i.category.toLowerCase().includes(kw)
      );
    }
    return { status: true, result: this._snake({ total: list.length, tools: list }) };
  }

  catalog() {
    return {
      status: true,
      result: this._snake({
        site: this.site,
        pairs: 2677,
        sources: 186,
        targets: TARGETS.length,
        targetFormats: [...TARGETS],
        converterHubs: 205,
        categories: CATEGORIES,
        compressors: TOOLS.filter((i) => i.category === "Compress").map((i) => i.slug),
        pdfTools: TOOLS.filter((i) => i.category === "PDF Tools").map((i) => i.slug),
      }),
    };
  }

  appInfo() {
    return {
      status: true,
      result: this._snake({
        site: this.site,
        name: "FreeConvert",
        guest: true,
        pairs: 2677,
        sources: 186,
        targets: TARGETS.length,
        toolCount: TOOLS.length,
      }),
    };
  }
}

export default {
  name: "freeconvert",
  aliases: ["fc", "file_converter"],
  description: "FreeConvert Universal File Converter, Compressor & PDF Merger API (sumber: freeconvert.com)",
  category: "tools",
  example: "/api/tools/freeconvert?action=convert&url=https://example.com/photo.png&to=jpg",
  required: ["action"],
  options: {
    action: [
      "convert",
      "compress",
      "merge",
      "merge_pdf",
      "formats",
      "advanced_options",
      "limits",
      "tools",
      "catalog",
      "app_info",
    ],
  },
  methods: ["GET", "POST"],
  path: "/api/tools/freeconvert",
  async execute({ action, req, res, ...params }) {
    const valid = [
      "convert",
      "compress",
      "merge",
      "merge_pdf",
      "formats",
      "advanced_options",
      "limits",
      "tools",
      "catalog",
      "app_info",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const uploadedFiles =
      Array.isArray(req?.files) && req.files.length
        ? req.files.map((f) => ({ filename: f.originalname || "file.bin", buffer: f.buffer }))
        : req?.file?.buffer
        ? { filename: req.file.originalname || "file.bin", buffer: req.file.buffer }
        : null;

    const mergedParams = {
      ...params,
      ...(uploadedFiles ? (Array.isArray(uploadedFiles) ? { files: uploadedFiles } : { file: uploadedFiles }) : {}),
    };

    const api = new FreeConvert();
    try {
      let response;
      switch (action) {
        case "convert":
          response = await api.convert(mergedParams);
          break;
        case "compress":
          response = await api.compress(mergedParams);
          break;
        case "merge":
          response = await api.merge(mergedParams);
          break;
        case "merge_pdf":
          response = await api.mergePdf(mergedParams);
          break;
        case "formats":
          response = await api.formats(mergedParams);
          break;
        case "advanced_options":
          response = await api.advancedOptions(mergedParams);
          break;
        case "limits":
          response = await api.limits();
          break;
        case "tools":
          response = api.tools(mergedParams);
          break;
        case "catalog":
          response = api.catalog();
          break;
        case "app_info":
          response = api.appInfo();
          break;
        default:
          return res.status(400).json({
            status: false,
            error: `Action tidak valid: ${action}`,
            valid_actions: valid,
          });
      }

      if (response.status && response._buffer) {
        if (params.raw === true || params.raw === "true") {
          const ext = response.result?.format?.slug || "bin";
          res.setHeader("Content-Type", MIME[ext] || response.result?.content_type || "application/octet-stream");
          res.setHeader("Content-Disposition", `attachment; filename="${response.result.filename || "output"}"`);
          return res.status(200).send(response._buffer);
        }
        delete response._buffer;
      }

      return res.status(200).json({
        action,
        ...response,
      });
    } catch (error) {
      console.error(`[FATAL ERROR] Gagal pada action '${action}':`, error);
      return res.status(500).json({
        status: false,
        message: "Terjadi kesalahan internal.",
        error: error.message || "Unknown Error",
      });
    }
  },
};