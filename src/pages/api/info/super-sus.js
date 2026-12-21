import axios from "axios";

const LANGUAGES = ["en", "id", "th", "hi", "es", "pt", "ru"];
const BASICDATA_FLAGS = [
  "index_download_links",
  "index_videos",
  "AppleStore",
  "GooglePlay",
  "privacy",
  "service",
  "deletion",
];

class SupersusError extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = "SupersusError";
    this.code = options.code ?? null;
    this.status = options.status ?? null;
    this.url = options.url ?? null;
    this.body = options.body ?? null;
  }
}

class SupersusClient {
  constructor() {
    this.payBase = "https://pay.supersus.io";
    this.siteBase = "https://www.supersus.io";
    this.webpayBase = "https://webpay-api.supersus.io";
    this.webpaySite = "https://webpay.supersus.io";
    this.imageBase = "https://sg-image.supersus.io";
    this.site = "supersus";
    this.defaultLanguage = "en";
    this.timeoutMs = 15000;
    this.retries = 2;
  }

  slp(ms) {
    return new Promise(function (resolve) {
      return setTimeout(resolve, ms);
    });
  }

  origins(url) {
    if (url.startsWith(this.webpayBase)) {
      return { origin: this.webpaySite, referer: `${this.webpaySite}/` };
    }
    if (url.startsWith(this.payBase)) {
      return { origin: this.payBase, referer: `${this.payBase}/` };
    }
    return { origin: this.siteBase, referer: `${this.siteBase}/en/` };
  }

  async request(url, { method = "GET", headers = {}, body, retries = this.retries } = {}) {
    let lastError;
    for (let attempt = 0; attempt <= retries; attempt += 1) {
      try {
        const response = await axios({
          method,
          url,
          headers: {
            accept: "application/json",
            "accept-language": "en-US,en;q=0.9,id;q=0.8",
            "cache-control": "no-cache",
            ...this.origins(url),
            "user-agent":
              "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36",
            OsType: "android",
            ...headers,
          },
          ...(body !== undefined ? { data: body } : {}),
          timeout: this.timeoutMs,
          transformResponse: [
            function (d) {
              return d;
            },
          ],
          validateStatus() {
            return true;
          },
        });

        const text = typeof response.data === "string" ? response.data : JSON.stringify(response.data ?? "");
        let json;
        try {
          json = text ? JSON.parse(text) : null;
        } catch {
          throw new SupersusError("Respons bukan JSON", {
            code: "INVALID_RESPONSE",
            status: response.status,
            url,
            body: text.slice(0, 300),
          });
        }

        if (response.status < 200 || response.status >= 300) {
          throw new SupersusError(`HTTP ${response.status}`, {
            code: "HTTP_ERROR",
            status: response.status,
            url,
            body: json,
          });
        }

        return json;
      } catch (error) {
        lastError = error;
        if (error instanceof SupersusError && error.code !== "HTTP_ERROR") throw error;
        if (attempt === retries) break;
        await this.slp(400 * (attempt + 1));
      }
    }

    if (lastError instanceof SupersusError) throw lastError;
    throw new SupersusError(lastError?.message ?? "Permintaan gagal", {
      code: "NETWORK_ERROR",
      url,
      body: lastError?.cause ?? null,
    });
  }

  normalizeSpaceId(input) {
    if (typeof input === "number" && Number.isFinite(input)) input = String(Math.trunc(input));
    if (typeof input !== "string") {
      throw new SupersusError("Space ID harus berupa angka atau string", { code: "INVALID_INPUT" });
    }
    const text = input.trim();
    if (!text) throw new SupersusError("Space ID kosong", { code: "INVALID_INPUT" });
    const fromQuery = text.match(/[?&](?:spaceId|spaceid|id|uid)=(\d{6,12})/i);
    if (fromQuery) return fromQuery[1];
    const fromPath = text.match(/\/role\/detail\/(\d{6,12})/);
    if (fromPath) return fromPath[1];
    if (/^\d+$/.test(text)) {
      if (text.length >= 6 && text.length <= 12) return text;
      throw new SupersusError("Space ID tidak valid, harus 6 sampai 12 digit", { code: "INVALID_INPUT" });
    }
    const any = text.match(/(\d{6,12})/);
    if (any) return any[1];
    throw new SupersusError("Space ID tidak valid, harus 6 sampai 12 digit", { code: "INVALID_INPUT" });
  }

  unwrap(payload, url) {
    if (!payload || typeof payload !== "object") {
      throw new SupersusError("Respons kosong", { code: "EMPTY_RESPONSE", url });
    }
    const code = payload.code;
    const ok = code === 0 || code === "0";
    if (!ok) {
      throw new SupersusError(payload.msg || payload.message || "Permintaan ditolak", {
        code,
        url,
        body: payload,
      });
    }
    return payload.data;
  }

  normalizePlayer(raw) {
    if (!raw || typeof raw !== "object") return null;
    return {
      spaceId: Number(raw.spaceId ?? raw.id ?? 0),
      name: raw.name ?? "",
      account: raw.account ?? raw.name ?? "",
      userId: raw.userId != null ? Number(raw.userId) : null,
      sex: raw.sex ?? null,
      trophies: raw.cupNum != null ? Number(raw.cupNum) : null,
      bindType: raw.bindType ?? null,
      headId: raw.headId ?? null,
      headFile: raw.headUrl ?? "",
      avatar: raw.headUrl ? `${this.imageBase}/${raw.headUrl}` : null,
      deviceHash: raw.device ?? "",
      raw,
    };
  }

  normalizeWebPlayer(raw) {
    if (!raw || typeof raw !== "object") return null;
    return {
      spaceId: Number(raw.spaceId ?? raw.id ?? 0),
      name: raw.name ?? "",
      account: raw.account ?? "",
      userId: raw.playerId != null ? Number(raw.playerId) : null,
      webPayDisabled: Boolean(raw.webPayDisable),
      adult: Boolean(raw.isAdult),
      banned: Boolean(raw.isBan),
      blacklisted: Boolean(raw.isBlack),
      whitelisted: Boolean(raw.isInWhite),
      buyLimits: (raw.buyRecords ?? []).map(function (row) {
        return {
          buyId: row.buyId ?? null,
          current: row.buyCurrent ?? null,
          muxId: row.muxId ?? null,
          max: row.numMax ?? null,
          daily: row.dailyNum ?? null,
          dailyMax: row.dailyNumMax ?? null,
          blocked: Boolean(row.isNotBuy),
          muxMaxed: Boolean(row.isMuxMax),
          raw: row,
        };
      }),
      raw,
    };
  }

  normalizeArticle(item) {
    if (!item || typeof item !== "object") return null;
    let catalogue = item.catalogue;
    if (typeof catalogue === "string") {
      try {
        catalogue = JSON.parse(catalogue.replace(/'/g, '"'));
      } catch {
        catalogue = { name: catalogue, simp: catalogue };
      }
    }
    return {
      id: Number(item.id),
      title: item.title ?? "",
      type: item.type ?? "",
      catalogue: catalogue ?? null,
      content: item.content ?? "",
      publishDate: item.publishdate ?? "",
      hot: item.ishot === "1",
      isNew: item.isnew === "1",
      image: item.img ?? "",
      url: item.defaulturl ?? "",
      hashUrl: item.hashurl ?? "",
      raw: item,
    };
  }

  avatarUrl(headFile) {
    if (!headFile || typeof headFile !== "string") return null;
    const file = headFile.trim();
    if (!file) return null;
    return /^https?:\/\//i.test(file) ? file : `${this.imageBase}/${file.replace(/^\/+/, "")}`;
  }

  async profileCall(spaceId, { group = 0 } = {}) {
    const id = this.normalizeSpaceId(spaceId);
    const url = `${this.payBase}/api/role/detail/${id}?group=${encodeURIComponent(group)}`;
    const payload = await this.request(url);
    if (payload.code === 1002) {
      throw new SupersusError(`Pemain dengan Space ID ${id} tidak ditemukan`, {
        code: "PLAYER_NOT_FOUND",
        url,
        body: payload,
      });
    }
    if (payload.code === 1001) {
      throw new SupersusError("Format Space ID tidak valid", {
        code: "INVALID_SPACE_ID",
        url,
        body: payload,
      });
    }
    return this.normalizePlayer(this.unwrap(payload, url));
  }

  async playerCall(spaceId, { regionId = 0, languageId = 10 } = {}) {
    const id = this.normalizeSpaceId(spaceId);
    const url = `${this.webpayBase}/api/player/${id}`;
    const payload = await this.request(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        buyId: [],
        regionId: Number(regionId) || 0,
        languageId: Number(languageId) || 10,
      }),
    });
    if (payload.code === 5002) {
      throw new SupersusError(`Pemain dengan Space ID ${id} tidak ditemukan`, {
        code: "PLAYER_NOT_FOUND",
        url,
        body: payload,
      });
    }
    return this.normalizeWebPlayer(this.unwrap(payload, url));
  }

  // --- Public Actions ---

  async profile({ space_id, spaceId, id, uid, group = 0 } = {}) {
    try {
      const target = space_id ?? spaceId ?? id ?? uid;
      const data = await this.profileCall(target, { group: Number(group) || 0 });
      return { status: true, result: data };
    } catch (e) {
      return { status: false, result: { error: e?.message || "failed_profile", code: e?.code || null } };
    }
  }

  async player({ space_id, spaceId, id, uid, regionId, region_id = 0, languageId, language_id = 10 } = {}) {
    try {
      const target = space_id ?? spaceId ?? id ?? uid;
      const data = await this.playerCall(target, {
        regionId: regionId ?? region_id,
        languageId: languageId ?? language_id,
      });
      return { status: true, result: data };
    } catch (e) {
      return { status: false, result: { error: e?.message || "failed_player", code: e?.code || null } };
    }
  }

  async lookup({ space_id, spaceId, id, uid, group = 0 } = {}) {
    try {
      const target = space_id ?? spaceId ?? id ?? uid;
      try {
        const p = await this.profileCall(target, { group: Number(group) || 0 });
        return { status: true, result: { found: true, player: p } };
      } catch (error) {
        if (error instanceof SupersusError && error.code === "PLAYER_NOT_FOUND") {
          return { status: true, result: { found: false, code: 1002, message: error.message } };
        }
        throw error;
      }
    } catch (e) {
      return { status: false, result: { error: e?.message || "failed_lookup", code: e?.code || null } };
    }
  }

  async stalk({ space_id, spaceId, id, uid, group = 0, regionId, region_id = 0, languageId, language_id = 10 } = {}) {
    try {
      const target = space_id ?? spaceId ?? id ?? uid;
      const [base, deep] = await Promise.all([
        this.profileCall(target, { group: Number(group) || 0 }),
        this.playerCall(target, {
          regionId: regionId ?? region_id,
          languageId: languageId ?? language_id,
        }).catch(function (error) {
          if (error instanceof SupersusError && error.code === "PLAYER_NOT_FOUND") return null;
          throw error;
        }),
      ]);

      return {
        status: true,
        result: {
          ...base,
          ban: deep ? deep.banned : null,
          blacklist: deep ? deep.blacklisted : null,
          adult: deep ? deep.adult : null,
          whitelist: deep ? deep.whitelisted : null,
          webPayDisabled: deep ? deep.webPayDisabled : null,
          buyLimits: deep ? deep.buyLimits : [],
          checkedAt: new Date().toISOString(),
        },
      };
    } catch (e) {
      return { status: false, result: { error: e?.message || "failed_stalk", code: e?.code || null } };
    }
  }

  async avatar({ head_file, headFile, file, space_id, spaceId, id } = {}) {
    try {
      if (head_file || headFile || file) {
        const url = this.avatarUrl(head_file || headFile || file);
        return { status: true, result: { avatar: url } };
      }
      const target = space_id ?? spaceId ?? id;
      if (!target) {
        return { status: false, result: { error: "Parameter 'head_file' atau 'space_id' wajib diisi." } };
      }
      const p = await this.profileCall(target);
      return { status: true, result: { spaceId: p.spaceId, headFile: p.headFile, avatar: p.avatar } };
    } catch (e) {
      return { status: false, result: { error: e?.message || "failed_avatar", code: e?.code || null } };
    }
  }

  async newsCall({ page = 1, language = this.defaultLanguage, type = null } = {}) {
    const filter = type ? `&type=${encodeURIComponent(type)}` : "";
    const url = `${this.siteBase}/api/news/list?site=${this.site}&language=${encodeURIComponent(language)}&page=${encodeURIComponent(page)}${filter}`;
    const data = this.unwrap(await this.request(url), url);
    return {
      total: Number(data.total ?? 0),
      page: Number(data.current_page ?? page),
      lastPage: Number(data.last_page ?? 1),
      items: (data.list ?? [])
        .map(
          function (item) {
            return this.normalizeArticle(item);
          }.bind(this)
        )
        .filter(Boolean),
    };
  }

  async news({ page = 1, language, lang, type = null } = {}) {
    try {
      const data = await this.newsCall({
        page: Number(page) || 1,
        language: language || lang || this.defaultLanguage,
        type: type || null,
      });
      return { status: true, result: data };
    } catch (e) {
      return { status: false, result: { error: e?.message || "failed_news", code: e?.code || null } };
    }
  }

  async events({ page = 1, language, lang } = {}) {
    return this.news({ page, language: language || lang, type: "event" });
  }

  async all_news({ type = null, maxPages, max_pages = 20, language, lang } = {}) {
    try {
      const targetLang = language || lang || this.defaultLanguage;
      const cap = Number(maxPages ?? max_pages) || 20;
      const first = await this.newsCall({ page: 1, language: targetLang, type: type || null });
      const pages = Math.min(first.lastPage, cap);
      const items = [...first.items];
      for (let p = 2; p <= pages; p += 1) {
        const next = await this.newsCall({ page: p, language: targetLang, type: type || null });
        items.push(...next.items);
        await this.slp(150);
      }
      return { status: true, result: { total: first.total, pages, items } };
    } catch (e) {
      return { status: false, result: { error: e?.message || "failed_all_news", code: e?.code || null } };
    }
  }

  async all_events(opts = {}) {
    return this.all_news({ ...opts, type: "event" });
  }

  async news_detail({ htmlfile, html_file, file, language, lang } = {}) {
    try {
      const rawFile = htmlfile || html_file || file;
      if (!rawFile || typeof rawFile !== "string") {
        throw new SupersusError("htmlfile artikel wajib diisi", { code: "INVALID_INPUT" });
      }
      const cleanFile = rawFile.trim();
      const targetLang = language || lang || this.defaultLanguage;
      const attempts = [...new Set([targetLang, this.defaultLanguage, null])];
      let last;
      for (const l of attempts) {
        const params = `site=${this.site}&htmlfile=${encodeURIComponent(cleanFile)}${l ? `&language=${encodeURIComponent(l)}` : ""}`;
        const url = `${this.siteBase}/api/news/info?${params}`;
        const payload = await this.request(url);
        if (payload?.code === 0 || payload?.code === "0") {
          return { status: true, result: this.normalizeArticle(this.unwrap(payload, url)) };
        }
        last = { url, payload };
      }
      throw new SupersusError("Artikel tidak ditemukan untuk bahasa yang diminta", {
        code: "ARTICLE_NOT_FOUND",
        url: last?.url ?? null,
        body: last?.payload ?? null,
      });
    } catch (e) {
      return { status: false, result: { error: e?.message || "failed_news_detail", code: e?.code || null } };
    }
  }

  async videos({ language, lang } = {}) {
    try {
      const targetLang = language || lang || this.defaultLanguage;
      const url = `${this.siteBase}/api/video/list?site=${this.site}&language=${encodeURIComponent(targetLang)}`;
      const data = this.unwrap(await this.request(url), url);
      const list = (data.list ?? []).map(function (item) {
        return {
          id: Number(item.id),
          title: item.title ?? "",
          image: item.img ?? "",
          video: item.video ?? item.url ?? "",
          raw: item,
        };
      });
      return { status: true, result: { total: list.length, videos: list } };
    } catch (e) {
      return { status: false, result: { error: e?.message || "failed_videos", code: e?.code || null } };
    }
  }

  async site_info({ language, lang } = {}) {
    try {
      const targetLang = language || lang || this.defaultLanguage;
      const url = `${this.siteBase}/api/site/info?site=${this.site}&language=${encodeURIComponent(targetLang)}`;
      const data = this.unwrap(await this.request(url), url);
      return { status: true, result: data };
    } catch (e) {
      return { status: false, result: { error: e?.message || "failed_site_info", code: e?.code || null } };
    }
  }

  async basic_data({ flag = "1", language, lang } = {}) {
    try {
      const targetLang = language || lang || this.defaultLanguage;
      const url = `${this.siteBase}/api/basicdata/list?site=${this.site}&language=${encodeURIComponent(targetLang)}&flag=${encodeURIComponent(flag || "1")}`;
      const data = this.unwrap(await this.request(url), url);
      return { status: true, result: data };
    } catch (e) {
      return { status: false, result: { error: e?.message || "failed_basic_data", code: e?.code || null } };
    }
  }

  async pictures({ page = 1, perPage, per_page = 1000 } = {}) {
    try {
      const p = Number(page) || 1;
      const pp = Number(perPage ?? per_page) || 1000;
      const url = `${this.siteBase}/api/picture/list?site=${this.site}&page=${encodeURIComponent(p)}&per_page=${encodeURIComponent(pp)}`;
      const data = this.unwrap(await this.request(url), url);
      return {
        status: true,
        result: {
          total: Number(data.total ?? 0),
          page: Number(data.current_page ?? p),
          lastPage: Number(data.last_page ?? 1),
          items: (data.list ?? []).map(function (item) {
            return {
              id: Number(item.id),
              title: item.title ?? "",
              type: item.type ?? "",
              image: item.img ?? "",
              images: item.linkoptions ?? [],
              raw: item,
            };
          }),
        },
      };
    } catch (e) {
      return { status: false, result: { error: e?.message || "failed_pictures", code: e?.code || null } };
    }
  }

  async roles({ page = 1, perPage, per_page = 1000, typeId, type_id = null } = {}) {
    try {
      const p = Number(page) || 1;
      const pp = Number(perPage ?? per_page) || 1000;
      const tId = typeId ?? type_id;
      const filter = tId != null && tId !== "" ? `&type_id=${encodeURIComponent(tId)}` : "";
      const url = `${this.siteBase}/act/roles/index.php?action=list&page=${encodeURIComponent(p)}&per_page=${encodeURIComponent(pp)}${filter}`;
      const data = this.unwrap(await this.request(url), url);
      return {
        status: true,
        result: {
          items: (data.list ?? []).map(function (item) {
            return {
              id: Number(item.id),
              typeId: Number(item.role_type_id),
              name: item.role_name ?? "",
              intro: item.role_intro ?? "",
              description: item.role_description ?? "",
              icon: item.role_icon ?? "",
              thumb: item.role_thumb ?? "",
              raw: item,
            };
          }),
          pageInfo: data.page_info ?? null,
        },
      };
    } catch (e) {
      return { status: false, result: { error: e?.message || "failed_roles", code: e?.code || null } };
    }
  }

  async version_notices({ language, lang } = {}) {
    try {
      const targetLang = language || lang || this.defaultLanguage;
      const url = `${this.siteBase}/act/version_notices/index.php?language=${encodeURIComponent(targetLang)}`;
      const payload = await this.request(url);
      if (payload?.code !== 0 && payload?.code !== "0") {
        throw new SupersusError(payload?.msg || "Permintaan ditolak", {
          code: payload?.code ?? null,
          url,
          body: payload,
        });
      }
      const { code, msg, ...rest } = payload;
      return { status: true, result: rest };
    } catch (e) {
      return { status: false, result: { error: e?.message || "failed_version_notices", code: e?.code || null } };
    }
  }

  constants() {
    return {
      status: true,
      result: {
        languages: LANGUAGES,
        basicdata_flags: BASICDATA_FLAGS,
      },
    };
  }
}

export default {
  name: "super-sus",
  aliases: ["/api/info/supersus"],
  description: "Supersus (sumber: pay.supersus.io)",
  category: "info",
  example: "/api/info/super-sus?action=profile",
  required: ["action"],
  options: {
    action: [
      "profile",
      "player",
      "lookup",
      "stalk",
      "avatar",
      "news",
      "events",
      "all_news",
      "all_events",
      "news_detail",
      "videos",
      "site_info",
      "basic_data",
      "pictures",
      "roles",
      "version_notices",
      "constants",
    ],
  },
  methods: ["GET", "POST"],
  path: "/api/info/super-sus",
  async execute({ req, res }) {
    const { action, ...params } =
      req.method === "GET" ? req.query : typeof req.body === "object" && req.body !== null ? req.body : {};

    const valid_actions = [
      "profile",
      "player",
      "lookup",
      "stalk",
      "avatar",
      "news",
      "events",
      "all_news",
      "all_events",
      "news_detail",
      "videos",
      "site_info",
      "basic_data",
      "pictures",
      "roles",
      "version_notices",
      "constants",
    ];

    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid_actions,
        usage: {
          method: "GET / POST",
          examples: {
            profile: "/?action=profile&space_id=12345678",
            player: "/?action=player&space_id=12345678",
            lookup: "/?action=lookup&space_id=12345678",
            stalk: "/?action=stalk&space_id=12345678",
            avatar: "/?action=avatar&space_id=12345678",
            news: "/?action=news&page=1&language=id",
            events: "/?action=events&page=1&language=id",
            news_detail: "/?action=news_detail&htmlfile=ARTICLE_HTMLFILE&language=id",
            videos: "/?action=videos&language=id",
            site_info: "/?action=site_info&language=id",
            basic_data: "/?action=basic_data&flag=index_download_links&language=id",
            pictures: "/?action=pictures&page=1&per_page=50",
            roles: "/?action=roles&page=1",
            version_notices: "/?action=version_notices&language=id",
            constants: "/?action=constants",
          },
        },
      });
    }

    if (!valid_actions.includes(action)) {
      return res.status(400).json({
        status: false,
        error: `Action tidak valid: '${action}'.`,
        valid_actions,
      });
    }

    const api = new SupersusClient();
    try {
      let response;
      switch (action) {
        case "profile":
        case "player":
        case "lookup":
        case "stalk": {
          const spaceId = params.space_id ?? params.spaceId ?? params.id ?? params.uid;
          if (!spaceId) {
            return res.status(400).json({
              status: false,
              error: "Parameter 'space_id' (atau 'id'/'uid') wajib diisi.",
            });
          }
          response = await api[action](params);
          break;
        }
        case "avatar": {
          if (
            !params.head_file &&
            !params.headFile &&
            !params.file &&
            !params.space_id &&
            !params.spaceId &&
            !params.id
          ) {
            return res.status(400).json({
              status: false,
              error: "Parameter 'head_file' atau 'space_id' wajib diisi.",
            });
          }
          response = await api.avatar(params);
          break;
        }
        case "news":
          response = await api.news(params);
          break;
        case "events":
          response = await api.events(params);
          break;
        case "all_news":
          response = await api.all_news(params);
          break;
        case "all_events":
          response = await api.all_events(params);
          break;
        case "news_detail": {
          if (!params.htmlfile && !params.html_file && !params.file) {
            return res.status(400).json({
              status: false,
              error: "Parameter 'htmlfile' wajib diisi.",
            });
          }
          response = await api.news_detail(params);
          break;
        }
        case "videos":
          response = await api.videos(params);
          break;
        case "site_info":
          response = await api.site_info(params);
          break;
        case "basic_data":
          response = await api.basic_data(params);
          break;
        case "pictures":
          response = await api.pictures(params);
          break;
        case "roles":
          response = await api.roles(params);
          break;
        case "version_notices":
          response = await api.version_notices(params);
          break;
        case "constants":
          response = api.constants();
          break;
        default:
          return res.status(400).json({ status: false, error: "Action tidak dikenali." });
      }

      if (!response || response.status === false) {
        return res.status(502).json({
          status: false,
          action,
          error: response?.result?.error || "Gagal memproses request pada server Super Sus.",
          result: response?.result || null,
        });
      }

      return res.status(200).json({
        action,
        ...response,
      });
    } catch (error) {
      console.error(`[API HANDLER ERROR] Exception on '${action}':`, error);
      return res.status(500).json({
        status: false,
        message: "Terjadi kesalahan internal pada Serverless Handler.",
        error: error?.message || "Unknown Error",
      });
    }
  },
};
