import axios from "axios";
import crypto from "node:crypto";

const BASE_URL = "https://api.tmtreader.com";
const DH_P_HEX =
  "FFFFFFFFFFFFFFFFC90FDAA22168C234C4C6628B80DC1CD1" +
  "29024E088A67CC74020BBEA63B139B22514A08798E3404DD" +
  "EF9519B3CD3A431B302B0A6DF25F14374FE1356D6D51C245" +
  "E485B576625E7EC6F44C42E9A637ED6B0BFF5CB6F406B7ED" +
  "EE386BFB5A899FA5AE9F24117C4B1FE649286651ECE45B3D" +
  "C2007CB8A163BF0598DA48361C55D39A69163FA8FD24CF5F" +
  "83655D23DCA3AD961C62F356208552BB9ED529077096966D" +
  "670C354E4ABC9804F1746C08CA237327FFFFFFFFFFFFFFFF";

class Fizzo {
  constructor({ lang = "id", region = "ID" } = {}) {
    this.base = BASE_URL;
    this.ua = "Worldance/5.5.6";
    this.lang = lang || "id";
    this.region = region || "ID";
    this.dhP = Buffer.from(DH_P_HEX, "hex");
    this.dhG = Buffer.from([2]);
    this.dhAesToken = Buffer.from("ac25c67ddd8f38c1b37a2348828e222e", "hex");

    this.commonParams = {
      aid: "4171",
      version_code: "55616",
      version_name: "5.5.6",
      app_name: "fizzo",
      device_platform: "android",
      os_api: "33",
      device_id: "7312345678901234567",
      iid: "7312345678901234567",
      language: this.lang,
      app_language: this.lang,
      ui_language: this.lang,
      sys_language: this.lang,
      user_language: this.lang,
      region: this.region,
      app_region: this.region,
      sys_region: this.region,
      current_region: this.region,
      carrier_region: this.region,
    };

    this.client = axios.create({
      baseURL: this.base,
      headers: {
        "User-Agent": this.ua,
        Accept: "application/json",
      },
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

  async _get(path, params = {}) {
    const res = await this.client.get(path, {
      params: { ...this.commonParams, ...params },
    });
    if (res.status >= 400) {
      throw new Error(`HTTP ${res.status}`);
    }
    return res.data;
  }

  _cleanBook(b = {}) {
    let categories = [];
    if (typeof b.category_info === "string" && b.category_info.startsWith("[")) {
      try {
        categories = JSON.parse(b.category_info)
          .map((c) => c.Name)
          .filter(Boolean);
      } catch {}
    }
    return {
      book_id: b.book_id,
      title: b.book_name,
      author: b.author,
      abstract: b.abstract,
      thumb_url: b.thumb_url,
      word_number: b.word_number,
      chapter_count: b.serial_count,
      read_count: b.read_count || b.reader_uv_history,
      status: b.show_creation_status,
      categories,
      first_chapter_item_id: b.first_chapter_item_id,
      last_chapter_item_id: b.last_chapter_item_id,
    };
  }

  _makeDhKey() {
    const dh = crypto.createDiffieHellman(this.dhP, this.dhG);
    dh.generateKeys();
    let pub = dh.getPublicKey();
    if (pub[0] & 0x80) pub = Buffer.concat([Buffer.from([0]), pub]);
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv("aes-128-cbc", this.dhAesToken, iv);
    const ct = Buffer.concat([cipher.update(pub), cipher.final()]);
    return { dh, keyParam: Buffer.concat([iv, ct]).toString("base64") };
  }

  _decryptContent(dh, srvKeyB64, contentB64) {
    const shared = dh.computeSecret(Buffer.from(srvKeyB64, "base64"));
    const aesKey = shared.subarray(0, 32);
    const raw = Buffer.from(contentB64, "base64");
    const decipher = crypto.createDecipheriv("aes-256-cbc", aesKey, raw.subarray(0, 16));
    const pt = Buffer.concat([decipher.update(raw.subarray(16)), decipher.final()]);
    return pt.toString("utf8");
  }

  _htmlToText(rawHtml) {
    const decoded = String(rawHtml || "")
      .replace(/<\/?(?:p|h[1-6]|div|br)[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
      .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, " ");
    return decoded
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .join("\n\n");
  }

  async home({ tab = 0 } = {}) {
    console.log("[Fizzo] Menjalankan 'home'...");
    try {
      const tabIndex = Number(tab) || 0;
      const res = await this._get("/i18n_novel/bookmall/tab/v1/");
      const tabs = res?.data?.book_tab_infos || [];
      if (tabIndex >= tabs.length) {
        return { status: true, result: { tabs: tabs.length, sections: [] } };
      }

      const currentTab = tabs[tabIndex];
      const sections = [];
      for (const cell of currentTab.cells || []) {
        const books = (cell.books || [])
          .filter((b) => b.book_id)
          .map((b) => this._cleanBook(b));
        if (books.length) {
          sections.push({ title: cell.name || cell.english_name, books });
        }
      }

      return {
        status: true,
        result: this._snake({
          tab_name: currentTab.name,
          tab_count: tabs.length,
          sections,
        }),
      };
    } catch (e) {
      console.error("[Fizzo][ERR] home:", e.message);
      return { status: false, result: e.message };
    }
  }

  async trending() {
    console.log("[Fizzo] Menjalankan 'trending'...");
    try {
      const res = await this._get("/i18n_novel/search/front_page/v1/");
      const out = [];
      for (const item of res?.data || []) {
        const words = (item.hot_search_word || []).map((w) => w.data).filter(Boolean);
        if (words.length) {
          out.push({
            title: item.english_name || item.client_log_module_name,
            words,
          });
        }
      }
      return { status: true, result: this._snake(out) };
    } catch (e) {
      console.error("[Fizzo][ERR] trending:", e.message);
      return { status: false, result: e.message };
    }
  }

  async suggest({ query = "", q = "", keyword = "" } = {}) {
    console.log("[Fizzo] Menjalankan 'suggest'...");
    try {
      const kw = String(query || q || keyword || "").trim();
      if (!kw) throw new Error("Parameter 'q' (atau 'query') wajib diisi.");

      const res = await this._get("/i18n_novel/search/suggest/v1/", { query: kw });
      const data = res?.data || {};
      return {
        status: true,
        result: this._snake({
          query: kw,
          suggestions: (data.suggest_items || []).map((s) => s.text || s.word || s.name || s),
          books: (data.query_result || [])
            .filter((b) => b && typeof b === "object")
            .map((b) => this._cleanBook(b)),
        }),
      };
    } catch (e) {
      console.error("[Fizzo][ERR] suggest:", e.message);
      return { status: false, result: e.message };
    }
  }

  async search({ query = "", q = "", keyword = "", offset = 0, count = 10, limit = "" } = {}) {
    console.log("[Fizzo] Menjalankan 'search'...");
    try {
      const kw = String(query || q || keyword || "").trim();
      if (!kw) throw new Error("Parameter 'q' (atau 'query') wajib diisi.");

      const cnt = Number(limit || count) || 10;
      const off = Number(offset) || 0;
      const res = await this._get("/i18n_novel/search/page/v1/", {
        query: kw,
        offset: String(off),
        count: String(cnt),
      });

      const data = res?.data || {};
      const books = [];
      for (const cell of data.search_data || []) {
        for (const b of cell.books || []) {
          if (b.book_id) books.push(this._cleanBook(b));
        }
      }

      return {
        status: true,
        result: this._snake({
          query: kw,
          has_more: data.has_more,
          next_offset: data.next_offset,
          books,
        }),
      };
    } catch (e) {
      console.error("[Fizzo][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async detail({ book_id = "", bookId = "", id = "" } = {}) {
    console.log("[Fizzo] Menjalankan 'detail'...");
    try {
      const bid = String(book_id || bookId || id || "").trim();
      if (!bid) throw new Error("Parameter 'book_id' (atau 'id') wajib diisi.");

      const res = await this._get("/i18n_novel/book/directory/info/v1/", {
        book_id: bid,
        need_item_info: "true",
      });
      const data = res?.data || {};
      const book = this._cleanBook(data.book_info || {});
      const ids = data.item_list || [];
      const titles = data.title_list || [];
      const words = data.chapter_word_number || [];
      const times = data.chapter_update_time || [];
      const chapters = ids.map((item_id, i) => ({
        index: i + 1,
        item_id,
        title: titles[i] ?? null,
        word_number: words[i] ?? null,
        update_time: times[i] ?? null,
      }));

      return {
        status: true,
        result: this._snake({
          book,
          total_chapters: chapters.length,
          chapters,
        }),
      };
    } catch (e) {
      console.error("[Fizzo][ERR] detail:", e.message);
      return { status: false, result: e.message };
    }
  }

  async readItems({ book_id = "", bookId = "", id = "", item_ids = "", item_id = "", ids = "" } = {}) {
    console.log("[Fizzo] Menjalankan 'read_items'...");
    try {
      const bid = String(book_id || bookId || id || "").trim();
      const rawIds = item_ids || item_id || ids;
      if (!bid || !rawIds) throw new Error("Parameter 'book_id' dan 'item_ids' wajib diisi.");

      const idStr = Array.isArray(rawIds) ? rawIds.join(",") : String(rawIds);
      const { dh, keyParam } = this._makeDhKey();
      const res = await this._get("/i18n_novel/reader/items/full/", {
        book_id: bid,
        item_id_list: idStr,
        key: keyParam,
      });

      const data = res?.data || {};
      const srvKey = data.key || "";
      const cryptStatus = data.crypt_status || 0;
      const out = {};

      for (const [iid, item] of Object.entries(data.item_contents || {})) {
        let raw = item.content || "";
        if (cryptStatus === 1 && srvKey && raw) {
          raw = this._decryptContent(dh, srvKey, raw);
        }
        out[iid] = {
          item_id: iid,
          publish_time: item.publish_time,
          text: this._htmlToText(raw),
        };
      }

      return { status: true, result: this._snake(out) };
    } catch (e) {
      console.error("[Fizzo][ERR] read_items:", e.message);
      return { status: false, result: e.message };
    }
  }

  async read({ book_id = "", bookId = "", id = "", chapter = "", chapters = "", spec = "", item_id = "" } = {}) {
    console.log("[Fizzo] Menjalankan 'read'...");
    try {
      const bid = String(book_id || bookId || id || "").trim();
      if (!bid) throw new Error("Parameter 'book_id' (atau 'id') wajib diisi.");

      const targetSpec = String(spec || chapters || chapter || item_id || "1").trim();
      const infoRes = await this.detail({ book_id: bid });
      if (!infoRes.status) return infoRes;

      const info = infoRes.result;
      const allChapters = info.chapters || [];
      let selected;

      if (!targetSpec || targetSpec === "all") {
        selected = allChapters;
      } else if (/^\d+-\d+$/.test(targetSpec)) {
        const [s, e] = targetSpec.split("-").map(Number);
        selected = allChapters.filter((c) => c.index >= s && c.index <= e);
      } else if (/^\d+$/.test(targetSpec) && targetSpec.length < 6) {
        const idx = Number(targetSpec);
        selected = allChapters.filter((c) => c.index === idx);
      } else {
        const wanted = new Set(
          targetSpec
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean)
        );
        selected = allChapters.filter((c) => wanted.has(String(c.item_id)));
        if (!selected.length) {
          selected = [...wanted].map((iid) => ({
            index: null,
            item_id: iid,
            title: null,
          }));
        }
      }

      const resultChapters = [];
      for (let i = 0; i < selected.length; i += 10) {
        const batch = selected.slice(i, i + 10);
        const itemsRes = await this.readItems({
          book_id: bid,
          item_ids: batch.map((c) => c.item_id),
        });
        if (!itemsRes.status) throw new Error(itemsRes.result);

        for (const c of batch) {
          const item = itemsRes.result[String(c.item_id)] || {};
          resultChapters.push({
            index: c.index,
            item_id: c.item_id,
            title: c.title,
            text: item.text || "",
          });
        }
      }

      return {
        status: true,
        result: this._snake({
          book: info.book,
          chapters: resultChapters,
        }),
      };
    } catch (e) {
      console.error("[Fizzo][ERR] read:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "fizzo",
  aliases: ["/api/novel/fizzo","/api/novel/fizzo_novel","/api/novel/tmtreader"],
  description: "Fizzo Novel Reader & Downloader API (sumber: api.tmtreader.com)",
  category: "film",
  example: "/api/film/fizzo?action=search&q=nikah&count=10",
  required: ["action"],
  options: {
    action: ["home", "trending", "suggest", "search", "detail", "read", "read_items"],
  },
  methods: ["GET", "POST"],
  path: "/api/film/fizzo",
  async execute({ action, req, res, ...params }) {
    const valid = ["home", "trending", "suggest", "search", "detail", "read", "read_items"];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new Fizzo({
      lang: params.lang || "id",
      region: params.region || "ID",
    });

    try {
      let response;
      switch (action) {
        case "home":
          response = await api.home(params);
          break;
        case "trending":
          response = await api.trending();
          break;
        case "suggest":
          response = await api.suggest(params);
          break;
        case "search":
          response = await api.search(params);
          break;
        case "detail":
          response = await api.detail(params);
          break;
        case "read":
        case "download": {
          response = await api.read(params);
          if (response.status && (params.format === "txt" || params.raw === true || params.raw === "true")) {
            const { book, chapters } = response.result;
            const safeTitle = String(book?.title || params.book_id || params.id || "fizzo")
              .replace(/[^\w\- ]+/g, "")
              .trim()
              .replace(/\s+/g, "_");
            const txtBody =
              `${book?.title || ""}\nAuthor: ${book?.author || ""}\n\n` +
              (chapters || [])
                .map((ch) => `=== ${ch.title || ch.item_id} ===\n\n${ch.text}`)
                .join("\n\n");
            res.setHeader("Content-Type", "text/plain; charset=utf-8");
            res.setHeader("Content-Disposition", `attachment; filename="${safeTitle}.txt"`);
            return res.status(200).send(txtBody);
          }
          break;
        }
        case "read_items":
          response = await api.readItems(params);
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