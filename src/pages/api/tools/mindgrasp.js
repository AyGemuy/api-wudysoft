import axios from "axios";

const API = "https://api.mindgrasp.ai";
const NEWERA = "https://api-backend-newera.mindgrasp.ai";
const ORIGIN = "https://www.mindgrasp.ai";

const MIME = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  doc: "application/msword",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ppt: "application/vnd.ms-powerpoint",
  txt: "text/plain",
  epub: "application/epub+zip",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  gif: "image/gif",
  mp3: "audio/mp3",
  m4a: "audio/m4a",
  aac: "audio/aac",
  wav: "audio/wav",
  flac: "audio/flac",
  ogg: "audio/ogg",
  mp4: "video/mp4",
  mov: "video/quicktime",
  avi: "video/x-msvideo",
  webm: "video/webm",
  mkv: "video/x-matroska",
};

const TOOLS = [
  ["summarize", "AI Summarizer (text, article URL, YouTube, file)", "/ai-summarizer/text", true],
  ["transcribe", "AI Transcriber (YouTube URL)", "/ai-transcriber", true],
  ["notes", "AI Notes", "/note-taking/smart-notes", true],
  ["flashcards", "AI Flashcard Maker", "/flashcard-maker", true],
  ["quiz", "AI Quiz Maker", "/quiz-maker", true],
  ["paraphrase", "Paraphraser", "/paraphraser", true],
  ["grammar_check", "Grammar Checker", "/grammar-checker", true],
  ["plagiarism_review", "Plagiarism Checker (originality review)", "/plagiarism-checker", true],
  ["homework_helper", "Homework Helper", "/learning-tools/homework-helper", true],
  ["math_solver", "Math Solver", "/learning-tools/math-solver", true],
  ["question_generator", "Question Generator", "/learning-tools/question-generator", true],
  ["practice_test", "Practice Test", "/learning-tools/practice-test", true],
  ["essay_writer", "Essay Writer", "/learning-tools/essay-writer", true],
  ["thesis_generator", "Thesis Generator", "/learning-tools/thesis-generator", true],
  ["academic_writer", "Academic Writer", "/learning-tools/academic-writer", true],
  ["study_session", "Study session app (upload, chat tutor, saved sessions)", "https://app.mindgrasp.ai/", false],
  ["pdf_reader", "PDF Reader chat", "/learning-tools/pdf-reader", false],
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class Mindgrasp {
  constructor() {
    this.apiBase = API;
    this.neweraBase = NEWERA;
    this.origin = ORIGIN;
    this.client = axios.create({
      timeout: 30_000,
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
    return s === "true" || s === "1" || s === "yes";
  }

  _parseArray(val, fallback = null) {
    if (val === undefined || val === null || val === "") return fallback;
    if (Array.isArray(val)) return val;
    const s = String(val).trim();
    if (s.startsWith("[")) {
      try {
        const parsed = JSON.parse(s);
        if (Array.isArray(parsed)) return parsed;
      } catch {}
    }
    return s.split(",").map((x) => x.trim()).filter(Boolean);
  }

  _ext(name) {
    return String(name || "").split(".").pop().toLowerCase();
  }

  _mimeOf(name, fallback) {
    return MIME[this._ext(name)] || fallback || "application/octet-stream";
  }

  _isMedia(name) {
    return /^(mp3|m4a|aac|wav|flac|ogg|mp4|mov|avi|webm|mkv)$/.test(this._ext(name));
  }

  _sourceOf(input) {
    if (input && typeof input === "object" && input.type) return input;
    const text = String(input ?? "").trim();
    if (!text) throw new Error("Input kosong.");
    if (text.startsWith("{")) {
      try {
        const parsed = JSON.parse(text);
        if (parsed && typeof parsed === "object" && parsed.type) return parsed;
      } catch {}
    }
    if (/^https?:\/\//i.test(text)) {
      if (/(youtube\.com\/(watch|embed|live|shorts)|youtu\.be\/)/i.test(text)) {
        return { type: "multimedia", source_type: "video/youtube", url: text };
      }
      if (/vimeo\.com\/\d+/i.test(text)) {
        return { type: "multimedia", source_type: "video/vimeo", url: text };
      }
      return { type: "url", url: text };
    }
    return { type: "text", content: text };
  }

  async _request(base, path, body) {
    let res;
    try {
      res = await this.client.post(`${base}${path}`, body, {
        headers: {
          "Content-Type": "application/json",
          Origin: this.origin,
          Referer: `${this.origin}/`,
        },
      });
    } catch (error) {
      throw new Error(`Mindgrasp tidak terjangkau: ${error.message}`);
    }

    const rawText = typeof res.data === "string" ? res.data : JSON.stringify(res.data ?? "");
    if (res.status < 200 || res.status >= 300) {
      if (res.status === 429) {
        throw new Error("Kuota guest Mindgrasp habis atau terlalu cepat; batas tool gratis 2x per 24 jam.");
      }
      if (res.status === 404) throw new Error("Tool atau task Mindgrasp tidak ditemukan.");
      if (res.status === 400 || res.status === 422) {
        throw new Error(`Input ditolak Mindgrasp (${res.status}): ${rawText.slice(0, 300)}`);
      }
      if (res.status === 413) throw new Error("File melebihi batas 20 MB.");
      throw new Error(`Mindgrasp membalas ${res.status}: ${rawText.slice(0, 300)}`);
    }
    return res.data;
  }

  async _poll(base, taskId, timeoutMs = 180_000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      try {
        const res = await this.client.get(`${base}/public/task/status/${encodeURIComponent(taskId)}`, {
          headers: { Origin: this.origin },
        });
        if (res.status === 404) throw new Error("Task Mindgrasp tidak ditemukan.");
        const data = res.data;
        if (data?.status === "SUCCESS") return data.result;
        if (data?.status === "FAILURE") {
          throw new Error("Task Mindgrasp gagal diproses; coba input lain atau ulangi nanti.");
        }
      } catch (e) {
        if (e.message.includes("Task Mindgrasp")) throw e;
      }
      await sleep(2000);
    }
    throw new Error("Task Mindgrasp belum selesai dalam batas waktu polling.");
  }

  async _runTask(base, path, body, timeoutMs = 180_000) {
    const created = await this._request(base, path, body);
    if (!created?.task_id) throw new Error("Mindgrasp tidak mengembalikan task_id.");
    return this._poll(base, created.task_id, timeoutMs);
  }

  async _uploadSummaryFile(file) {
    const data =
      Buffer.isBuffer(file.data) || file.data instanceof Uint8Array
        ? file.data
        : Buffer.from(String(file.data ?? ""), "utf8");
    if (!data.length) throw new Error("File kosong.");
    if (data.length > 20 * 1024 * 1024) throw new Error("File melebihi batas 20 MB.");

    const contentType = this._mimeOf(file.name, file.contentType);
    const init = await this._request(this.neweraBase, "/public/asset/upload-init", {
      file_name: String(file.name || "upload.txt").replace(/[/\\]/g, ""),
      content_type: contentType,
      file_size: data.length,
    });
    if (!init?.path || !init?.url) throw new Error("Upload Mindgrasp tidak mengembalikan URL unggah.");

    let put = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        put = await axios.put(init.url, data, {
          headers: { "Content-Type": contentType },
          timeout: 120_000,
          maxBodyLength: Infinity,
          validateStatus: () => true,
        });
        break;
      } catch (error) {
        if (attempt === 1) throw new Error(`Upload file ke Mindgrasp gagal: ${error.message}`);
      }
    }
    if (!put || put.status < 200 || put.status >= 300) {
      throw new Error(`Upload file ke Mindgrasp gagal (${put?.status}).`);
    }

    return {
      type: this._isMedia(file.name) ? "multimedia" : "file",
      source_type: contentType,
      key: init.path,
    };
  }

  async _uploadToolFile(file) {
    const data =
      Buffer.isBuffer(file.data) || file.data instanceof Uint8Array
        ? file.data
        : Buffer.from(String(file.data ?? ""), "utf8");
    if (!data.length) throw new Error("File kosong.");
    if (data.length > 20 * 1024 * 1024) throw new Error("File melebihi batas 20 MB.");

    const contentType = this._mimeOf(file.name, file.contentType);
    const init = await this._request(this.apiBase, "/public/asset/multipart/initiate", {
      file_name: String(file.name || "upload.txt"),
      content_type: contentType,
      file_size: data.length,
    });
    const totalParts = Math.ceil(data.length / 5_242_880);
    const presign = await this._request(this.apiBase, "/public/asset/multipart/presign", {
      object_key: init.object_key,
      upload_id: init.upload_id,
      total_parts: totalParts,
      start_part: 1,
    });

    const parts = [];
    for (const part of presign.urls || []) {
      const start = (part.part_number - 1) * 5_242_880;
      const slice = data.subarray(start, Math.min(start + 5_242_880, data.length));
      const put = await axios.put(part.url, slice, {
        timeout: 120_000,
        maxBodyLength: Infinity,
        validateStatus: () => true,
      });
      const etag = put.headers?.etag || put.headers?.ETag;
      if (put.status < 200 || put.status >= 300 || !etag) {
        throw new Error(`Upload bagian file ke Mindgrasp gagal (${put.status}).`);
      }
      parts.push({ PartNumber: part.part_number, ETag: etag });
    }

    const done = await this._request(this.apiBase, "/public/asset/multipart/complete", {
      object_key: init.object_key,
      upload_id: init.upload_id,
      parts,
    });
    const key = String(done.object_key || init.object_key);
    return {
      type: this._isMedia(file.name) ? "multimedia" : "file",
      source_type: contentType,
      key: key.includes("/") ? key.split("/").pop() : key,
    };
  }

  async _resolveInput({ source, file, file_url = "", file_name = "", input = "", text = "", q = "", url = "", prompt = "", content = "" } = {}, uploader) {
    if (file && file.data !== undefined && file.name) {
      return uploader.call(this, file);
    }
    if (file_url) {
      const dl = await axios.get(file_url, { responseType: "arraybuffer", timeout: 60_000 });
      const urlName = new URL(file_url).pathname.split("/").pop() || "upload.bin";
      return uploader.call(this, {
        name: file_name || urlName,
        data: Buffer.from(dl.data),
        contentType: dl.headers["content-type"],
      });
    }
    const raw = source || input || text || q || url || prompt || content;
    if (typeof raw === "string" && raw.trim().startsWith("data:")) {
      const match = raw.trim().match(/^data:([^;]+);base64,(.+)$/i);
      if (match) {
        const ext = match[1].split("/")[1] || "bin";
        return uploader.call(this, {
          name: file_name || `upload.${ext}`,
          data: Buffer.from(match[2], "base64"),
          contentType: match[1],
        });
      }
    }
    return this._sourceOf(raw);
  }

  tools() {
    console.log("[Mindgrasp] Menjalankan 'tools'...");
    const list = TOOLS.map(([id, name, path, live]) => ({
      id,
      name,
      url: path.startsWith("http") ? path : `${this.origin}${path}`,
      live,
    }));
    return { status: true, result: this._snake(list) };
  }

  async summarize(params = {}) {
    console.log("[Mindgrasp] Menjalankan 'summarize'...");
    try {
      const source = await this._resolveInput(params, this._uploadSummaryFile);
      const result = await this._runTask(
        this.neweraBase,
        "/public/summary",
        { source, language: params.language || "en" },
        Number(params.timeout_ms) || 180_000
      );
      return {
        status: true,
        result: this._snake({
          summary: result?.summary || "",
          transcript: result?.transcript || null,
          summaryGate: result?.summary_gate ?? null,
          thumbnailUrl: result?.thumbnail_url || null,
          videoUrl: result?.video_url || null,
          videoTitle: result?.video_title || null,
          videoDuration: result?.video_duration ?? null,
        }),
      };
    } catch (e) {
      console.error("[Mindgrasp][ERR] summarize:", e.message);
      return { status: false, result: e.message };
    }
  }

  async transcribeYoutube(params = {}) {
    console.log("[Mindgrasp] Menjalankan 'transcribe'...");
    try {
      const rawUrl = params.url || params.q || params.input || "";
      const source = this._sourceOf(rawUrl);
      if (source.source_type !== "video/youtube") {
        throw new Error("transcribe membutuhkan URL YouTube yang valid.");
      }
      const result = await this._runTask(
        this.neweraBase,
        "/public/summary",
        { source, language: params.language || "en" },
        Number(params.timeout_ms) || 180_000
      );
      return {
        status: true,
        result: this._snake({
          transcript: result?.transcript || result?.summary || "",
          segments: result?.transcription?.segments || null,
          summary: result?.summary || "",
          videoTitle: result?.video_title || null,
          thumbnailUrl: result?.thumbnail_url || null,
        }),
      };
    } catch (e) {
      console.error("[Mindgrasp][ERR] transcribe:", e.message);
      return { status: false, result: e.message };
    }
  }

  async notes(params = {}) {
    console.log("[Mindgrasp] Menjalankan 'notes'...");
    try {
      const source = await this._resolveInput(params, this._uploadToolFile);
      const result = await this._runTask(
        this.apiBase,
        "/public/notes",
        { source, language: params.language || "en" },
        Number(params.timeout_ms) || 180_000
      );
      const sections = (result?.content || []).map((item) => ({
        id: item.id || null,
        content: item.content || "",
      }));
      return {
        status: true,
        result: this._snake({
          sections,
          text: sections.map((s) => s.content).join("\n\n"),
        }),
      };
    } catch (e) {
      console.error("[Mindgrasp][ERR] notes:", e.message);
      return { status: false, result: e.message };
    }
  }

  async flashcards(params = {}) {
    console.log("[Mindgrasp] Menjalankan 'flashcards'...");
    try {
      const source = await this._resolveInput(params, this._uploadToolFile);
      const result = await this._runTask(
        this.apiBase,
        "/public/flashcards",
        { source, language: params.language || "en" },
        Number(params.timeout_ms) || 180_000
      );
      return {
        status: true,
        result: this._snake({
          cards: (result?.deck || []).map((c) => ({
            question: c.front || "",
            answer: c.back || "",
            subjects: c.subjects || [],
          })),
        }),
      };
    } catch (e) {
      console.error("[Mindgrasp][ERR] flashcards:", e.message);
      return { status: false, result: e.message };
    }
  }

  async quiz(params = {}) {
    console.log("[Mindgrasp] Menjalankan 'quiz'...");
    try {
      const source = await this._resolveInput(params, this._uploadToolFile);
      const qTypes = this._parseArray(params.question_types || params.questionTypes, ["multiple_choice", "true_false"]);
      const result = await this._runTask(
        this.apiBase,
        "/public/quiz",
        {
          source,
          language: params.language || "en",
          quantity: Number(params.quantity) || 15,
          question_types: qTypes,
        },
        Number(params.timeout_ms) || 180_000
      );
      return {
        status: true,
        result: this._snake({
          name: result?.name || null,
          questions: (result?.questions || []).map((q) => ({
            id: q.id || null,
            type: q.type || null,
            text: q.text || "",
            options: q.options || [],
            correctOptionId: q.correct_option_id ?? null,
            correctAnswer: q.correct_answer ?? null,
            correctAnswers: q.correct_answers ?? null,
            explanation: q.explanation || "",
            subjects: q.subjects || [],
          })),
        }),
      };
    } catch (e) {
      console.error("[Mindgrasp][ERR] quiz:", e.message);
      return { status: false, result: e.message };
    }
  }

  async _tool(name, params = {}, extra = {}) {
    console.log(`[Mindgrasp] Menjalankan '${name}'...`);
    try {
      const source = await this._resolveInput(params, this._uploadToolFile);
      const result = await this._runTask(
        this.apiBase,
        `/public/tools/${name}`,
        { source, language: params.language || "en", ...extra },
        Number(params.timeout_ms) || 180_000
      );
      return { status: true, result: this._snake({ content: result?.content || "" }) };
    } catch (e) {
      console.error(`[Mindgrasp][ERR] ${name}:`, e.message);
      return { status: false, result: e.message };
    }
  }

  paraphrase(params = {}) {
    return this._tool("paraphrase", params, {
      style: params.style || "clear",
      length: params.length || "similar",
      explain_changes: this._parseBool(params.explain_changes ?? params.explainChanges, false),
    });
  }

  grammarCheck(params = {}) {
    return this._tool("grammar-check", params, {
      writing_type: params.writing_type || params.writingType || "general",
      mode: params.mode || "grammar-clarity",
      show_explanations: this._parseBool(params.show_explanations ?? params.showExplanations, true),
    });
  }

  plagiarismReview(params = {}) {
    const srcText = String(params.sources || "").trim();
    const extra = { mode: params.mode || "originality", has_sources: Boolean(srcText) };
    if (srcText) extra.sources = srcText;
    return this._tool("plagiarism-review", params, extra);
  }

  homeworkHelper(params = {}) {
    return this._tool("homework-helper", params, { subject: params.subject || "Any Subject" });
  }

  mathSolver(params = {}) {
    return this._tool("math-solver", params, {
      math_topic: params.math_topic || params.mathTopic || "Auto-Detect",
    });
  }

  questionGenerator(params = {}) {
    return this._tool("question-generator", params, {
      question_type: params.question_type || params.questionType || "Mixed",
      question_count: Number(params.question_count ?? params.questionCount) || 5,
      difficulty: params.difficulty || "Easy",
    });
  }

  practiceTest(params = {}) {
    return this._tool("practice-test", params, {
      test_format: params.test_format || params.testFormat || "mixed",
      question_count: Number(params.question_count ?? params.questionCount) || 5,
    });
  }

  essayWriter(params = {}) {
    const extra = {
      citation_format: params.citation_format || params.citationFormat || "APA",
      search_citations: this._parseBool(params.search_citations ?? params.searchCitations, false),
    };
    const eType = params.essay_type || params.essayType;
    if (eType) extra.essay_type = eType;
    return this._tool("essay-writer", params, extra);
  }

  thesisGenerator(params = {}) {
    return this._tool("thesis-generator", params, {
      essay_type: params.essay_type || params.essayType || "Argumentative",
    });
  }

  academicWriter(params = {}) {
    const extra = {
      paper_type: params.paper_type || params.paperType || "research-paper",
      citation_format: params.citation_format || params.citationFormat || "APA",
      page_length: Number(params.page_length ?? params.pageLength) || 5,
    };
    if (params.rubric) extra.rubric = params.rubric;
    const srcUrls = this._parseArray(params.source_urls || params.sourceUrls, null);
    if (srcUrls) extra.source_urls = srcUrls;
    return this._tool("academic-writer", params, extra);
  }
}

export default {
  name: "mindgrasp",
  aliases: ["/api/ai/mindgrasp", "/api/tools/mindgrasp"],
  description:
    "Mindgrasp Free AI Study Tools API: Summarize, Notes, Flashcards, Quiz, Math Solver, Essay Writer (mindgrasp.ai)",
  example: "?action=summarize&q=https://www.youtube.com/watch?v=jNQXAC9IVRw",
  required: ["action"],
  options: {
    action: [
      "tools",
      "summarize",
      "transcribe",
      "notes",
      "flashcards",
      "quiz",
      "paraphrase",
      "grammar_check",
      "plagiarism_review",
      "homework_helper",
      "math_solver",
      "question_generator",
      "practice_test",
      "essay_writer",
      "thesis_generator",
      "academic_writer",
    ],
  },
  methods: ["GET", "POST"],
  async execute({ action, req, res, ...params }) {
    const valid = [
      "tools",
      "summarize",
      "transcribe",
      "notes",
      "flashcards",
      "quiz",
      "paraphrase",
      "grammar_check",
      "plagiarism_review",
      "homework_helper",
      "math_solver",
      "question_generator",
      "practice_test",
      "essay_writer",
      "thesis_generator",
      "academic_writer",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new Mindgrasp();
    const fileObj = req?.file
      ? {
          name: req.file.originalname || "upload.bin",
          data: req.file.buffer,
          contentType: req.file.mimetype,
        }
      : null;
    const mergedParams = fileObj ? { ...params, file: fileObj } : params;

    try {
      let response;
      switch (action) {
        case "tools":
          response = api.tools();
          break;
        case "summarize":
          response = await api.summarize(mergedParams);
          break;
        case "transcribe":
        case "transcribeYoutube":
        case "transcribe_youtube":
          response = await api.transcribeYoutube(mergedParams);
          break;
        case "notes":
          response = await api.notes(mergedParams);
          break;
        case "flashcards":
          response = await api.flashcards(mergedParams);
          break;
        case "quiz":
          response = await api.quiz(mergedParams);
          break;
        case "paraphrase":
          response = await api.paraphrase(mergedParams);
          break;
        case "grammar_check":
        case "grammarCheck":
          response = await api.grammarCheck(mergedParams);
          break;
        case "plagiarism_review":
        case "plagiarismReview":
          response = await api.plagiarismReview(mergedParams);
          break;
        case "homework_helper":
        case "homeworkHelper":
          response = await api.homeworkHelper(mergedParams);
          break;
        case "math_solver":
        case "mathSolver":
          response = await api.mathSolver(mergedParams);
          break;
        case "question_generator":
        case "questionGenerator":
          response = await api.questionGenerator(mergedParams);
          break;
        case "practice_test":
        case "practiceTest":
          response = await api.practiceTest(mergedParams);
          break;
        case "essay_writer":
        case "essayWriter":
          response = await api.essayWriter(mergedParams);
          break;
        case "thesis_generator":
        case "thesisGenerator":
          response = await api.thesisGenerator(mergedParams);
          break;
        case "academic_writer":
        case "academicWriter":
          response = await api.academicWriter(mergedParams);
          break;
        default:
          return res.status(400).json({
            status: false,
            error: `Action tidak valid: ${action}`,
            valid_actions: valid,
          });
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