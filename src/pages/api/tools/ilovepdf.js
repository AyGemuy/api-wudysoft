import axios from "axios";
import crypto from "node:crypto";

const SITE = "https://www.ilovepdf.com";
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

const TOOLS = [
  { slug: "merge_pdf", name: "Merge PDF", tool: "merge", subtool: null, category: "Organize PDF", limits: { mb: 100, files: 25 }, provenLive: true },
  { slug: "split_pdf", name: "Split PDF", tool: "split", subtool: null, category: "Organize PDF", limits: { mb: 100, files: 1 }, provenLive: true },
  { slug: "compress_pdf", name: "Compress PDF", tool: "compress", subtool: null, category: "Optimize PDF", limits: { mb: 200, files: 2 }, provenLive: true },
  { slug: "pdf_to_word", name: "PDF to Word", tool: "pdfoffice", subtool: "pdfword", category: "Convert PDF", limits: { mb: 15, files: 1 }, provenLive: true },
  { slug: "pdf_to_powerpoint", name: "PDF to PowerPoint", tool: "pdfoffice", subtool: "pdfpowerpoint", category: "Convert PDF", limits: { mb: 15, files: 1 }, provenLive: true },
  { slug: "pdf_to_excel", name: "PDF to Excel", tool: "pdfoffice", subtool: "pdfexcel", category: "Convert PDF", limits: { mb: 15, files: 1, pages: 500 }, provenLive: true },
  { slug: "word_to_pdf", name: "Word to PDF", tool: "officepdf", subtool: "wordpdf", category: "Convert PDF", limits: { mb: 15, files: 1 }, provenLive: true },
  { slug: "powerpoint_to_pdf", name: "PowerPoint to PDF", tool: "officepdf", subtool: "powerpointpdf", category: "Convert PDF", limits: { mb: 15, files: 1 }, provenLive: true },
  { slug: "excel_to_pdf", name: "Excel to PDF", tool: "officepdf", subtool: "excelpdf", category: "Convert PDF", limits: { mb: 15, files: 1 }, provenLive: true },
  { slug: "edit-pdf", name: "Edit PDF", tool: "editpdf", subtool: "editpdf", category: "Edit PDF", limits: { mb: 100, files: 1 }, provenLive: false },
  { slug: "pdf_to_jpg", name: "PDF to JPG", tool: "pdfjpg", subtool: null, category: "Convert PDF", limits: { mb: 25, files: 2 }, provenLive: true },
  { slug: "jpg_to_pdf", name: "JPG to PDF", tool: "imagepdf", subtool: null, category: "Convert PDF", limits: { mb: 40, files: 20 }, provenLive: true },
  { slug: "sign-pdf", name: "Sign PDF", tool: "sign", subtool: "sign", category: "PDF Security", limits: { mb: 50, files: 3 }, provenLive: false },
  { slug: "pdf_add_watermark", name: "Watermark", tool: "watermark", subtool: null, category: "Edit PDF", limits: { mb: 100, files: 2 }, provenLive: true },
  { slug: "rotate_pdf", name: "Rotate PDF", tool: "rotate", subtool: null, category: "Edit PDF", limits: { mb: 100, files: 20 }, provenLive: true },
  { slug: "html-to-pdf", name: "HTML to PDF", tool: "htmlpdf", subtool: "htmlpdf", category: "Convert PDF", limits: null, provenLive: true },
  { slug: "unlock_pdf", name: "Unlock PDF", tool: "unlock", subtool: null, category: "PDF Security", limits: { mb: 100, files: 2 }, provenLive: true },
  { slug: "protect-pdf", name: "Protect PDF", tool: "protect", subtool: null, category: "PDF Security", limits: { mb: 100, files: 2 }, provenLive: true },
  { slug: "organize-pdf", name: "Organize PDF", tool: "organize", subtool: "organize", category: "Organize PDF", limits: { mb: 100, files: 5 }, provenLive: true },
  { slug: "convert-pdf-to-pdfa", name: "PDF to PDF/A", tool: "pdfa", subtool: null, category: "Convert PDF", limits: { mb: 100, files: 1 }, provenLive: true },
  { slug: "repair-pdf", name: "Repair PDF", tool: "repair", subtool: null, category: "Optimize PDF", limits: { mb: 100, files: 1 }, provenLive: false },
  { slug: "add_pdf_page_number", name: "Page numbers", tool: "pagenumber", subtool: null, category: "Edit PDF", limits: { mb: 100, files: 2 }, provenLive: true },
  { slug: "scan-pdf", name: "Scan to PDF", tool: "scan", subtool: null, category: "Organize PDF", limits: null, provenLive: false },
  { slug: "ocr-pdf", name: "OCR PDF", tool: "pdfocr", subtool: "pdfocr", category: "Optimize PDF", limits: { mb: 15, files: 1, pages: 50 }, provenLive: true },
  { slug: "compare-pdf", name: "Compare PDF", tool: "pdfcompare", subtool: null, category: "PDF Security", limits: null, provenLive: false },
  { slug: "redact-pdf", name: "Redact PDF", tool: "redact", subtool: "redact", category: "PDF Security", limits: { mb: 400, files: 1 }, provenLive: false },
  { slug: "crop-pdf", name: "Crop PDF", tool: "pdfcrop", subtool: null, category: "Edit PDF", limits: { mb: 100, files: 1 }, provenLive: false },
  { slug: "pdf-forms", name: "PDF Forms", tool: "formfiller", subtool: null, category: "Edit PDF", limits: { mb: 15, files: 1 }, provenLive: false },
  { slug: "pdf-summarize", name: "AI Summarizer", tool: "summarize", subtool: null, category: "PDF Intelligence", limits: { mb: 50, files: 4, wordcount: 25000, chatMessages: 3 }, provenLive: true },
  { slug: "translate-pdf", name: "Translate PDF", tool: "translate", subtool: null, category: "PDF Intelligence", limits: { mb: 15, files: 1, pages: 30 }, provenLive: true },
  { slug: "pdf-to-markdown", name: "PDF to Markdown", tool: "pdfmarkdown", subtool: null, category: "PDF Intelligence", limits: { mb: 15, files: 1, pages: 30 }, provenLive: true },
  { slug: "remove-pages", name: "Remove pages", tool: "split", subtool: "removepages", category: "Organize PDF", limits: { mb: 100, files: 1 }, provenLive: true },
];

const AI_TOOLS = new Set(["summarize", "translate", "pdfmarkdown"]);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class ILovePDF {
  constructor() {
    this.site = SITE;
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

  _findTool(slug) {
    return (
      TOOLS.find((item) => item.slug === slug || item.subtool === slug) ||
      TOOLS.find((item) => item.tool === slug) ||
      null
    );
  }

  _parseConfig(html) {
    const marker = html.indexOf("ilovepdfConfig");
    if (marker < 0) throw new Error("ilovepdfConfig not found on tool page");
    const start = html.indexOf("{", marker);
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < html.length; i++) {
      const ch = html[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === "\\") escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') inString = true;
      else if (ch === "{") depth++;
      else if (ch === "}" && --depth === 0) return JSON.parse(html.slice(start, i + 1));
    }
    throw new Error("ilovepdfConfig JSON is truncated");
  }

  async _fetchSession(entry, options = {}) {
    const res = await this.client.get(`${this.site}/${entry.slug}`, {
      headers: { "user-agent": this.ua, accept: "text/html" },
      responseType: "text",
      transformResponse: [(d) => d],
      timeout: options.timeoutMs || 120_000,
    });
    if (res.status >= 400) {
      throw new Error(`Tool page ${entry.slug} returned ${res.status}`);
    }
    const html = String(res.data || "");
    const config = this._parseConfig(html);
    const taskMatch =
      html.match(/ilovepdfConfig\.taskId\s*=\s*'([^']+)'/) || html.match(/ilovepdfConfig\.taskId\s*=\s*"([^"]+)"/);
    if (!config.token || !taskMatch || !Array.isArray(config.servers) || !config.servers.length) {
      throw new Error(`Guest session missing on ${entry.slug}`);
    }
    const servers = [...config.servers].sort(() => Math.random() - 0.5);
    return {
      config,
      token: config.token,
      taskId: taskMatch[1],
      worker: `https://${servers[0]}.ilovepdf.com`,
      servers,
    };
  }

  _authHeaders(session) {
    return {
      authorization: `Bearer ${session.token}`,
      accept: "application/json",
      "user-agent": this.ua,
      origin: this.site,
      referer: `${this.site}/`,
    };
  }

  _apiError(stage, status, data) {
    const detail = data?.error?.message || data?.message || data?.error || "";
    if (status === 429) {
      const err = new Error(`iLovePDF rate limited during ${stage}`);
      err.status = 429;
      throw err;
    }
    const err = new Error(`iLovePDF ${stage} failed (${status})${detail ? `: ${detail}` : ""}`);
    err.status = status;
    throw err;
  }

  _normalizeFiles(input, options = {}) {
    let list = Array.isArray(input) ? input : [input];
    if (list.length === 1 && typeof list[0] === "string" && list[0].includes(",") && !list[0].startsWith("data:")) {
      const parts = list[0].split(",").map((s) => s.trim()).filter((s) => /^https?:\/\//i.test(s));
      if (parts.length > 1) list = parts;
    }

    return list
      .filter((item) => item !== null && item !== undefined && item !== "")
      .map((item, index) => {
        if (this._isBytes(item)) {
          return { name: options.filename || `file-${index + 1}.pdf`, data: this._toBuffer(item) };
        }
        if (typeof item === "string") {
          const trimmed = item.trim();
          if (trimmed.startsWith("data:")) {
            const b64 = trimmed.split(",")[1] || "";
            return { name: options.filename || `file-${index + 1}.pdf`, data: Buffer.from(b64, "base64") };
          }
          return {
            name:
              options.filename ||
              decodeURIComponent(trimmed.split("/").pop().split("?")[0] || `file-${index + 1}`),
            url: trimmed,
          };
        }
        if (item && this._isBytes(item.data)) {
          return { ...item, name: item.name || item.filename || `file-${index + 1}.pdf`, data: this._toBuffer(item.data) };
        }
        if (item && item.url) {
          return {
            ...item,
            name:
              item.name ||
              item.filename ||
              decodeURIComponent(String(item.url).split("/").pop().split("?")[0] || `file-${index + 1}`),
          };
        }
        throw new Error("Input file harus berupa Buffer, URL publik, Data URI, {name,data}, atau {name,url}.");
      });
  }

  _checkLimits(entry, files) {
    if (!entry.limits) return;
    if (entry.limits.files && files.length > entry.limits.files) {
      throw new Error(`${entry.name} guest limit is ${entry.limits.files} file(s) per task`);
    }
    for (const file of files) {
      if (file.data && entry.limits.mb && file.data.length > entry.limits.mb * 1024 * 1024) {
        throw new Error(`${file.name} exceeds ${entry.name} guest limit of ${entry.limits.mb} MB`);
      }
    }
  }

  _appendValue(form, key, value) {
    if (value === null || value === undefined) return;
    if (Array.isArray(value)) {
      value.forEach((item, index) => this._appendValue(form, `${key}[${index}]`, item));
      return;
    }
    if (typeof value === "object") {
      for (const [sub, item] of Object.entries(value)) {
        this._appendValue(form, `${key}[${sub}]`, item);
      }
      return;
    }
    form.append(key, String(value));
  }

  _appendOptions(form, options) {
    for (const [key, value] of Object.entries(options)) {
      if (key !== "isDefault" && key !== "protect_password") {
        this._appendValue(form, key, value);
      }
    }
  }

  async _gensp(toolName, options = {}) {
    const res = await this.client.get(`${this.site}/b/gensp/${toolName}?ts=${Date.now()}`, {
      headers: { "user-agent": this.ua, accept: "application/json", referer: `${this.site}/` },
      timeout: options.timeoutMs || 120_000,
    });
    const data = res.data;
    if (res.status >= 400 || !data?.payload) {
      throw new Error(
        `iLovePDF free AI quota gate failed for ${toolName} (${res.status})${data?.code ? `: ${data.code}` : ""}`
      );
    }
    return data.payload;
  }

  async _uploadFile(session, file, options = {}) {
    const form = new FormData();
    form.append("task", session.taskId);
    if (file.url) {
      form.append("cloud_file", file.url);
      form.append("cloud_source", "public");
    } else {
      form.append("preview", String(options.preview ?? 1));
      form.append("pdfinfo", String(options.pdfinfo ?? 0));
      form.append("pdfforms", String(options.pdfforms ?? 0));
      form.append("pdfresetforms", String(options.pdfresetforms ?? 0));
      form.append("v", "web.0");
      form.append("file", new Blob([file.data]), file.name);
    }

    const res = await this.client.post(`${session.worker}/v1/upload`, form, {
      headers: this._authHeaders(session),
      timeout: options.timeoutMs || 120_000,
    });
    const data = res.data;
    if (res.status >= 400 || !data?.server_filename) {
      this._apiError("upload", res.status, data);
    }
    return {
      ...file,
      serverFilename: data.server_filename,
      pages: data.pdf_page_number ?? null,
      scanned: data.scanned ?? null,
    };
  }

  async _pollTask(session, options = {}) {
    const deadline = Date.now() + (options.timeoutMs || 120_000);
    while (Date.now() < deadline) {
      await sleep(1000);
      const res = await this.client.get(`${session.worker}/v1/task/${encodeURIComponent(session.taskId)}`, {
        headers: this._authHeaders(session),
        timeout: 30_000,
      });
      const data = res.data;
      if (res.status < 400 && (data?.status === "TaskSuccess" || data?.status === "TaskSuccessWithWarnings")) {
        return data;
      }
      if (res.status < 400 && data?.status && !["TaskWaiting", "TaskProcessing"].includes(data.status)) {
        throw new Error(`iLovePDF task ended with ${data.status}`);
      }
    }
    throw new Error("iLovePDF task did not finish in time");
  }

  _guardPremium(entry, options) {
    if (options.ai_tier === "advanced" || options.ocr_mode === "advanced") {
      throw new Error("Advanced AI/OCR is Premium on iLovePDF and is not run as guest");
    }
    if (["filesize", "auto", "smart"].includes(options.split_mode)) {
      throw new Error("Split by filesize / Smart Split is Premium on iLovePDF");
    }
    if (entry.tool === "pdfoffice" && Number(options.ocr) === 1) {
      throw new Error("PDF to Office with OCR is Premium on iLovePDF");
    }
    if (options.digital === true || options.signature_type === "digital") {
      throw new Error("Digital Signature is Premium on iLovePDF");
    }
    if (options.smart === true || options.redact_mode === "smart") {
      throw new Error("Smart Redact is Premium on iLovePDF");
    }
  }

  _buildOrganize(uploaded, spec) {
    let parsedSpec = spec;
    if (typeof parsedSpec === "string" && parsedSpec.trim().startsWith("[")) {
      try {
        parsedSpec = JSON.parse(parsedSpec);
      } catch {}
    }

    const items =
      parsedSpec === null || parsedSpec === undefined
        ? uploaded.flatMap((file, fileIndex) =>
            Array.from({ length: file.pages || 1 }, (_, i) => ({ file: fileIndex, page: i + 1 }))
          )
        : typeof parsedSpec === "string"
        ? parsedSpec
            .split(",")
            .map((p) => p.trim())
            .filter(Boolean)
            .map((p) => (p.startsWith("blank") ? { blank: p.split(":")[1] || "595x842" } : { file: 0, range: p }))
        : parsedSpec;

    if (!Array.isArray(items) || !items.length) {
      throw new Error("organizePdf needs a non-empty order/pages/segments spec");
    }

    const map = {};
    const segments = items.map((item) => {
      const entry = typeof item === "number" ? { file: 0, page: item } : item;
      const rotate = entry.rotate ?? 0;
      if (entry.blank) {
        map.blank = "blank";
        const size = typeof entry.blank === "string" ? entry.blank : `${entry.width || 595}x${entry.height || 842}`;
        return `blank:${size}#${rotate}`;
      }
      const file = uploaded[entry.file ?? 0];
      if (!file) throw new Error(`organizePdf file index ${entry.file} out of range`);
      const from = entry.from ?? entry.page ?? (entry.range ? Number(String(entry.range).split("-")[0]) : null);
      const to = entry.to ?? entry.page ?? (entry.range ? Number(String(entry.range).split("-")[1] || from) : null);
      if (!from || !to || from < 1 || to < from || (file.pages && to > file.pages)) {
        throw new Error(`organizePdf page range ${from}-${to} invalid for ${file.name}`);
      }
      const key = file.serverFilename.replace(/\.[^.]+$/, "");
      map[key] = file.serverFilename;
      return `${key}:${from}-${to}#${rotate}`;
    });

    return { options: segments.join(","), files_organize: JSON.stringify(map) };
  }

  async _runOnce(entry, files, processOptions, options) {
    const session = await this._fetchSession(entry, options);
    const uploaded = [];
    for (const file of files) {
      uploaded.push(await this._uploadFile(session, file, options));
    }

    const defaults = Array.isArray(session.config.defaultOptions) ? {} : session.config.defaultOptions || {};
    const merged = { ...defaults, ...processOptions };
    if (entry.tool === "organize" && !merged.options) {
      Object.assign(merged, this._buildOrganize(uploaded, options.organizeSpec));
    }
    if (AI_TOOLS.has(entry.tool)) {
      merged.sp = await this._gensp(entry.tool, options);
    }

    const form = new FormData();
    this._appendOptions(form, merged);
    form.append("task", session.taskId);
    form.append("tool", session.config.tool || entry.tool);

    uploaded.forEach((file, index) => {
      form.append(`files[${index}][server_filename]`, file.serverFilename);
      form.append(`files[${index}][filename]`, file.name);
      if (file.rotate !== undefined) form.append(`files[${index}][rotate]`, String(file.rotate));
      if (file.password !== undefined) form.append(`files[${index}][password]`, String(file.password));
      if (file.pages !== undefined && file.pages !== null && options.sendPages) {
        form.append(`files[${index}][pages]`, String(file.pages));
      }
      if (file.elementArray !== undefined) this._appendValue(form, `files[${index}][elementArray]`, file.elementArray);
    });

    const procRes = await this.client.post(`${session.worker}/v1/process`, form, {
      headers: this._authHeaders(session),
      timeout: options.timeoutMs || 120_000,
    });
    let data = procRes.data;
    if (procRes.status === 504 || (procRes.status < 400 && ["TaskWaiting", "TaskProcessing"].includes(data?.status))) {
      data = await this._pollTask(session, options);
    } else if (procRes.status >= 400) {
      this._apiError("process", procRes.status, data);
    }

    if (data?.status && !["TaskSuccess", "TaskSuccessWithWarnings"].includes(data.status)) {
      throw new Error(`iLovePDF task ended with ${data.status}`);
    }

    const dlRes = await this.client.get(`${session.worker}/v1/download/${encodeURIComponent(session.taskId)}`, {
      headers: this._authHeaders(session),
      responseType: "arraybuffer",
      timeout: options.timeoutMs || 120_000,
    });
    if (dlRes.status >= 400) {
      throw new Error(`iLovePDF download failed (${dlRes.status})`);
    }

    const buffer = Buffer.from(dlRes.data);
    const disposition = dlRes.headers["content-disposition"] || "";
    const nameMatch = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
    let extensions = data.output_extensions || null;
    if (typeof extensions === "string") {
      try {
        extensions = JSON.parse(extensions);
      } catch {
        extensions = [extensions];
      }
    }

    const filename = nameMatch ? decodeURIComponent(nameMatch[1]) : data.download_filename || "ilovepdf-output";
    const contentType = dlRes.headers["content-type"] || "application/octet-stream";

    let summaryChatAnswer = null;
    let summarySuggestions = null;
    if (entry.tool === "summarize" && options.chatPrompt) {
      let sp;
      try {
        sp = await this._gensp("chat", options);
      } catch {
        sp = await this._gensp("summarize", options);
      }
      const chatForm = new FormData();
      chatForm.append("prompt", String(options.chatPrompt));
      chatForm.append("task", session.taskId);
      chatForm.append("message_id", crypto.randomBytes(16).toString("hex"));
      chatForm.append("sp", sp);
      uploaded.forEach((file, index) => {
        chatForm.append(`files[${index}][server_filename]`, file.serverFilename);
        chatForm.append(`files[${index}][filename]`, file.name);
      });
      const cRes = await this.client.post(`${session.worker}/v1/summarize/chat`, chatForm, {
        headers: this._authHeaders(session),
      });
      if (cRes.status < 400 && cRes.data?.success !== false) {
        summaryChatAnswer = {
          answer: cRes.data?.chatResponse?.assistantResponse || null,
          followupQuestions: cRes.data?.chatResponse?.followupQuestions || [],
        };
      }
    }

    return {
      filename,
      contentType,
      size: buffer.length,
      data: buffer,
      slug: entry.slug,
      name: entry.name,
      tool: entry.tool,
      subtool: entry.subtool,
      category: entry.category,
      provenLive: entry.provenLive,
      status: data.status || "TaskSuccess",
      timer: data.timer ?? null,
      outputFileNumber: data.output_filenumber ?? null,
      outputExtensions: extensions,
      inputFiles: uploaded.map((f) => ({
        name: f.name,
        size: f.data ? f.data.length : null,
        pages: f.pages,
        scanned: f.scanned,
      })),
      ...(summaryChatAnswer ? { chat: summaryChatAnswer } : {}),
      ...(summarySuggestions ? { suggestions: summarySuggestions } : {}),
    };
  }

  _snakeOptions(options) {
    const map = {
      outputFilename: "output_filename",
      output_filename: "output_filename",
      packagedFilename: "packaged_filename",
      packaged_filename: "packaged_filename",
      compressionLevel: "compression_level",
      compression_level: "compression_level",
      convertTo: "convert_to",
      convert_to: "convert_to",
      conformance: "conformance",
      orientation: "orientation",
      pageSize: "pagesize",
      page_size: "pagesize",
      pagesize: "pagesize",
      margin: "margin",
      mergeAfter: "merge_after",
      merge_after: "merge_after",
      dpi: "dpi",
      pdfjpgMode: "pdfjpg_mode",
      pdfjpg_mode: "pdfjpg_mode",
      languageInput: "language_input",
      language_input: "language_input",
      from: "language_input",
      languageOutput: "language_output",
      language_output: "language_output",
      to: "language_output",
      translateMode: "translate_mode",
      translate_mode: "translate_mode",
      summarizeLength: "summarize_length",
      summarize_length: "summarize_length",
      length: "summarize_length",
      summarizeTone: "summarize_tone",
      summarize_tone: "summarize_tone",
      tone: "summarize_tone",
      aiTier: "ai_tier",
      ocrMode: "ocr_mode",
      ocrLanguages: "ocr_languages",
      ocr_languages: "ocr_languages",
      languages: "ocr_languages",
      color: "color",
      text: "text",
      pages: "pages",
      startingNumber: "starting_number",
      starting_number: "starting_number",
      verticalPosition: "vertical_position",
      vertical_position: "vertical_position",
      horizontalPosition: "horizontal_position",
      horizontal_position: "horizontal_position",
      fontFamily: "font_family",
      font_family: "font_family",
      fontStyle: "font_style",
      font_style: "font_style",
      fontSize: "font_size",
      font_size: "font_size",
      fontColor: "font_color",
      font_color: "font_color",
    };
    const out = {};
    for (const [key, value] of Object.entries(options)) {
      if (map[key] && value !== undefined && value !== "") {
        out[map[key]] = value;
      }
    }
    return out;
  }

  tools({ q = "", live_only = false } = {}) {
    let list = TOOLS.map((item) => ({
      ...item,
      limits: item.limits ? { ...item.limits } : null,
      url: `${this.site}/${item.slug}`,
    }));
    if (this._parseBool(live_only, false)) {
      list = list.filter((item) => item.provenLive);
    }
    const kw = String(q || "").trim().toLowerCase();
    if (kw) {
      list = list.filter(
        (item) =>
          item.slug.toLowerCase().includes(kw) ||
          item.name.toLowerCase().includes(kw) ||
          item.tool.toLowerCase().includes(kw)
      );
    }
    return { status: true, result: this._snake({ total: list.length, tools: list }) };
  }

  appInfo() {
    return {
      status: true,
      result: this._snake({
        site: this.site,
        toolCount: TOOLS.length,
        provenLive: TOOLS.filter((i) => i.provenLive).map((i) => i.slug),
        mapped: TOOLS.filter((i) => !i.provenLive).map((i) => i.slug),
        guest: true,
        notLive: ["crop-pdf", "scan-pdf", "workflows"],
      }),
    };
  }

  async runTool({ slug = "", tool = "", input = null, url = "", urls = "", file = null, files = null, process_options = {}, ...rest } = {}) {
    const targetSlug = String(slug || tool || "").trim();
    console.log(`[iLovePDF] Menjalankan '${targetSlug}'...`);
    try {
      const entry = this._findTool(targetSlug);
      if (!entry) throw new Error(`Unknown iLovePDF tool: ${targetSlug}`);
      if (entry.slug === "crop-pdf") throw new Error("Crop PDF is client-side only; no server endpoint.");
      if (entry.slug === "scan-pdf") throw new Error("Scan to PDF is QR phone-capture; use jpg_to_pdf.");

      let procOpts = process_options;
      if (typeof procOpts === "string") {
        try {
          procOpts = JSON.parse(procOpts);
        } catch {
          procOpts = {};
        }
      }
      this._guardPremium(entry, procOpts);

      const rawInput = files || file || input || urls || url;
      const normFiles = this._normalizeFiles(rawInput, rest);
      if (!normFiles.length) throw new Error(`${entry.name} membutuhkan minimal satu file atau URL.`);
      this._checkLimits(entry, normFiles);

      const retries = rest.retries ?? (AI_TOOLS.has(entry.tool) ? 0 : 1);
      let lastError;
      let result;

      for (let attempt = 0; attempt <= retries; attempt++) {
        try {
          result = await this._runOnce(entry, normFiles, procOpts, rest);
          break;
        } catch (err) {
          lastError = err;
          if (attempt >= retries || (err.status && err.status < 500)) throw err;
        }
      }
      if (!result) throw lastError;

      const { data: buffer, ...meta } = result;
      const isTextOutput =
        meta.contentType.startsWith("text/") ||
        meta.filename.endsWith(".md") ||
        meta.filename.endsWith(".txt") ||
        entry.tool === "summarize";

      const payload = { ...meta };
      if (isTextOutput) payload.text = buffer.toString("utf8");
      if (this._parseBool(rest.include_base64, false)) {
        payload.base64 = `data:${meta.contentType};base64,${buffer.toString("base64")}`;
      }

      return {
        status: true,
        result: this._snake(payload),
        _buffer: buffer,
      };
    } catch (e) {
      console.error(`[iLovePDF][ERR] ${targetSlug}:`, e.message);
      return { status: false, result: e.message };
    }
  }

  async runPreset(slug, params = {}) {
    return this.runTool({
      ...params,
      slug,
      process_options: {
        ...this._snakeOptions(params),
        ...(typeof params.process_options === "object" ? params.process_options : {}),
      },
    });
  }

  pdfToJpg(params = {}) {
    return this.runTool({
      ...params,
      slug: "pdf_to_jpg",
      process_options: { pdfjpg_mode: params.mode || "pages", ...this._snakeOptions(params) },
    });
  }

  extractImages(params = {}) {
    return this.runTool({
      ...params,
      slug: "pdf_to_jpg",
      process_options: { pdfjpg_mode: "extract" },
    });
  }

  organizePdf(params = {}) {
    return this.runTool({
      ...params,
      slug: "organize-pdf",
      pdfinfo: params.pdfinfo ?? 1,
      organizeSpec: params.segments ?? params.order ?? params.pages ?? null,
    });
  }

  addWatermark(params = {}) {
    return this.runTool({
      ...params,
      slug: "pdf_add_watermark",
      process_options: { ...(params.text ? { mode: "text" } : {}), ...this._snakeOptions(params) },
    });
  }

  removePages(params = {}) {
    const remove = params.remove_pages ?? params.ranges ?? params.pages;
    if (!remove) return Promise.resolve({ status: false, result: 'Parameter "pages" wajib diisi (misal: "1" atau "1,3-4").' });
    return this.runTool({
      ...params,
      slug: "remove-pages",
      process_options: {
        split_mode: "remove_pages",
        remove_pages: Array.isArray(remove) ? remove.join(",") : String(remove),
        merge_after: this._parseBool(params.merge_after, true),
      },
    });
  }

  splitPdf(params = {}) {
    let processOptions = {};
    if (params.extract_pages || params.extract) {
      processOptions = {
        split_mode: "ranges",
        ranges: String(params.extract_pages || params.extract),
        merge_after: this._parseBool(params.merge_after, false),
        packaged_filename: "ilovepdf_extracted-pages",
      };
    } else if (params.ranges) {
      processOptions = {
        split_mode: "ranges",
        ranges: String(params.ranges),
        merge_after: this._parseBool(params.merge_after, false),
        packaged_filename: "ilovepdf_split-range",
      };
    } else {
      processOptions = {
        split_mode: "fixed_range",
        fixed_range: Number(params.fixed_range || params.pages_per_file) || 1,
      };
    }
    return this.runTool({ ...params, slug: "split_pdf", process_options: processOptions });
  }

  ocrPdf(params = {}) {
    const langs =
      typeof params.languages === "string"
        ? params.languages.split(",").map((s) => s.trim()).filter(Boolean)
        : params.languages || params.ocr_languages || ["eng"];
    return this.runTool({
      ...params,
      slug: "ocr-pdf",
      process_options: {
        ocr_mode: params.ocr_mode || "standard",
        ocr_languages: langs,
        ...this._snakeOptions(params),
      },
    });
  }

  rotatePdf(params = {}) {
    const degrees = Number(params.degrees ?? params.rotate) || 90;
    const rawInput = params.files || params.file || params.input || params.urls || params.url;
    const files = this._normalizeFiles(rawInput, params).map((f) => ({ ...f, rotate: f.rotate ?? degrees }));
    return this.runTool({ ...params, slug: "rotate_pdf", files, process_options: this._snakeOptions(params) });
  }

  protectPdf(params = {}) {
    if (!params.password) return Promise.resolve({ status: false, result: "Parameter 'password' wajib diisi." });
    const processOptions = {
      password: params.password,
      password2: params.password,
      ...this._snakeOptions(params),
    };
    if (params.owner_password) {
      processOptions.owner_password = params.owner_password;
      processOptions.owner_password2 = params.owner_password;
    }
    return this.runTool({ ...params, slug: "protect-pdf", process_options: processOptions });
  }

  unlockPdf(params = {}) {
    if (!params.password) return Promise.resolve({ status: false, result: "Parameter 'password' wajib diisi." });
    const rawInput = params.files || params.file || params.input || params.urls || params.url;
    const files = this._normalizeFiles(rawInput, params).map((f) => ({ ...f, password: f.password ?? params.password }));
    return this.runTool({ ...params, slug: "unlock_pdf", files, process_options: this._snakeOptions(params) });
  }

  htmlToPdf(params = {}) {
    const targetUrl = String(params.url || "").trim();
    if (!/^https?:\/\//i.test(targetUrl)) {
      return Promise.resolve({ status: false, result: "Parameter 'url' http(s) yang valid wajib diisi." });
    }
    return this.runTool({
      ...params,
      slug: "html-to-pdf",
      files: [{ name: params.filename || "page.url", url: targetUrl }],
      process_options: {
        url: targetUrl,
        view_width: Number(params.view_width) || 1280,
        page_size: params.page_size || "A4",
        single_page: this._parseBool(params.single_page, true),
        ...(params.page_margin !== undefined ? { page_margin: params.page_margin } : {}),
        ...(params.block_ads !== undefined ? { block_ads: params.block_ads } : {}),
      },
    });
  }

  officeToPdf(params = {}) {
    const rawInput = params.files || params.file || params.input || params.urls || params.url;
    const files = this._normalizeFiles(rawInput, params);
    const ext = (files[0]?.name || "").split(".").pop().toLowerCase();
    const slug = ["ppt", "pptx", "odp", "pps", "ppsx", "sxi"].includes(ext)
      ? "powerpoint_to_pdf"
      : ["xls", "xlsx", "ods", "ots", "sdc", "sxc"].includes(ext)
      ? "excel_to_pdf"
      : "word_to_pdf";
    return this.runTool({ ...params, slug, files, process_options: this._snakeOptions(params) });
  }

  summarizePdf(params = {}) {
    return this.runTool({
      ...params,
      slug: "pdf-summarize",
      chatPrompt: params.chat || params.prompt || "",
      process_options: { ai_tier: "standard", ...this._snakeOptions(params) },
    });
  }

  translatePdf(params = {}) {
    const to = params.to || params.language_output;
    if (!to) return Promise.resolve({ status: false, result: "Parameter 'to' (kode bahasa tujuan, misal: spa) wajib diisi." });
    return this.runTool({
      ...params,
      slug: "translate-pdf",
      process_options: {
        ai_tier: "standard",
        language_input: params.from || params.language_input || "eng",
        language_output: to,
        translate_mode: params.translate_mode || params.mode || "layout",
        ...this._snakeOptions(params),
      },
    });
  }
}

export default {
  name: "ilovepdf",
  aliases: ["pdf", "ilove_pdf"],
  description: "iLovePDF All-in-One PDF Tools API (sumber: ilovepdf.com)",
  category: "tools",
  example: "/api/tools/ilovepdf?action=compress&url=https://example.com/sample.pdf&raw=true",
  required: ["action"],
  options: {
    action: [
      "merge",
      "split",
      "compress",
      "pdf_to_word",
      "pdf_to_ppt",
      "pdf_to_excel",
      "word_to_pdf",
      "ppt_to_pdf",
      "excel_to_pdf",
      "pdf_to_jpg",
      "extract_images",
      "jpg_to_pdf",
      "pdfa",
      "page_numbers",
      "pdf_to_markdown",
      "organize",
      "watermark",
      "remove_pages",
      "ocr",
      "rotate",
      "protect",
      "unlock",
      "html_to_pdf",
      "office_to_pdf",
      "summarize",
      "translate",
      "run_tool",
      "tools",
      "app_info",
    ],
  },
  methods: ["GET", "POST"],
  path: "/api/tools/ilovepdf",
  async execute({ action, req, res, ...params }) {
    const valid = [
      "merge",
      "split",
      "compress",
      "pdf_to_word",
      "pdf_to_ppt",
      "pdf_to_excel",
      "word_to_pdf",
      "ppt_to_pdf",
      "excel_to_pdf",
      "pdf_to_jpg",
      "extract_images",
      "jpg_to_pdf",
      "pdfa",
      "page_numbers",
      "pdf_to_markdown",
      "organize",
      "watermark",
      "remove_pages",
      "ocr",
      "rotate",
      "protect",
      "unlock",
      "html_to_pdf",
      "office_to_pdf",
      "summarize",
      "translate",
      "run_tool",
      "tools",
      "app_info",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const uploadedFiles = Array.isArray(req?.files) && req.files.length
      ? req.files.map((f) => ({ name: f.originalname || "file.pdf", data: f.buffer }))
      : req?.file?.buffer
      ? { name: req.file.originalname || "file.pdf", data: req.file.buffer }
      : null;

    const mergedParams = {
      ...params,
      ...(uploadedFiles ? { files: uploadedFiles } : {}),
    };

    const api = new ILovePDF();
    try {
      let response;
      switch (action) {
        case "merge": response = await api.runPreset("merge_pdf", mergedParams); break;
        case "split": response = await api.splitPdf(mergedParams); break;
        case "compress": response = await api.runPreset("compress_pdf", mergedParams); break;
        case "pdf_to_word": response = await api.runPreset("pdf_to_word", mergedParams); break;
        case "pdf_to_ppt": response = await api.runPreset("pdf_to_powerpoint", mergedParams); break;
        case "pdf_to_excel": response = await api.runPreset("pdf_to_excel", mergedParams); break;
        case "word_to_pdf": response = await api.runPreset("word_to_pdf", mergedParams); break;
        case "ppt_to_pdf": response = await api.runPreset("powerpoint_to_pdf", mergedParams); break;
        case "excel_to_pdf": response = await api.runPreset("excel_to_pdf", mergedParams); break;
        case "pdf_to_jpg": response = await api.pdfToJpg(mergedParams); break;
        case "extract_images": response = await api.extractImages(mergedParams); break;
        case "jpg_to_pdf": response = await api.runPreset("jpg_to_pdf", mergedParams); break;
        case "pdfa": response = await api.runPreset("convert-pdf-to-pdfa", mergedParams); break;
        case "page_numbers": response = await api.runPreset("add_pdf_page_number", mergedParams); break;
        case "pdf_to_markdown": response = await api.runPreset("pdf-to-markdown", mergedParams); break;
        case "organize": response = await api.organizePdf(mergedParams); break;
        case "watermark": response = await api.addWatermark(mergedParams); break;
        case "remove_pages": response = await api.removePages(mergedParams); break;
        case "ocr": response = await api.ocrPdf(mergedParams); break;
        case "rotate": response = await api.rotatePdf(mergedParams); break;
        case "protect": response = await api.protectPdf(mergedParams); break;
        case "unlock": response = await api.unlockPdf(mergedParams); break;
        case "html_to_pdf": response = await api.htmlToPdf(mergedParams); break;
        case "office_to_pdf": response = await api.officeToPdf(mergedParams); break;
        case "summarize": response = await api.summarizePdf(mergedParams); break;
        case "translate": response = await api.translatePdf(mergedParams); break;
        case "run_tool": response = await api.runTool(mergedParams); break;
        case "tools": response = api.tools(mergedParams); break;
        case "app_info": response = api.appInfo(); break;
        default:
          return res.status(400).json({
            status: false,
            error: `Action tidak valid: ${action}`,
            valid_actions: valid,
          });
      }

      if (response.status && response._buffer) {
        if (params.raw === true || params.raw === "true") {
          res.setHeader("Content-Type", response.result.content_type || "application/octet-stream");
          res.setHeader("Content-Disposition", `attachment; filename="${response.result.filename || "output.pdf"}"`);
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