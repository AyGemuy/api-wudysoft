import axios from "axios";
import * as cheerio from "cheerio";

const BASE = "https://www.inews.id";
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36";

const CHANNELS = [
  "news",
  "inews-tv",
  "finance",
  "sport",
  "lifestyle",
  "travel",
  "otomotif",
  "techno",
  "multimedia",
  "regional",
];
const MULTIMEDIA = ["video", "photo", "infografis", "short"];
const STREAMING = ["inews", "idxchannel", "rcti", "mnctv", "gtv"];

class INews {
  constructor() {
    this.base = BASE;
    this.ua = UA;
    this.client = axios.create({
      baseURL: this.base,
      timeout: 25_000,
      headers: {
        "user-agent": this.ua,
        accept: "text/html,application/xhtml+xml,application/json,*/*",
        referer: `${this.base}/`,
      },
      responseType: "text",
      transformResponse: [(data) => data],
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

  _clean(value) {
    return String(value || "")
      .replace(/<[^>]+>/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  _abs(url) {
    if (!url) return null;
    return url.startsWith("http") ? url : `${this.base}${url.startsWith("/") ? "" : "/"}${url}`;
  }

  _slugify(value) {
    return String(value || "")
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\/[^/]+\//, "")
      .replace(/^\/|\/$/g, "");
  }

  async _request(path) {
    const url = path.startsWith("http") ? path : `${this.base}${path}`;
    const res = await this.client.get(url);
    const text = typeof res.data === "string" ? res.data : String(res.data ?? "");
    if (res.status === 403 && /cloudflare|attention required/i.test(text)) {
      throw new Error(`INEWS_BLOCKED: Cloudflare blocked ${url}; retry later`);
    }
    if (res.status >= 400) {
      throw new Error(`INEWS_HTTP ${res.status}: ${url}`);
    }
    return text;
  }

  async _requestJson(path) {
    const text = await this._request(path);
    return JSON.parse(text);
  }

  _cards(html) {
    const $ = cheerio.load(html || "");
    const seen = new Set();
    const items = [];

    $('article[class*="cardArticle"], article[class*="cardPlaylist"]').each((_, el) => {
      const $el = $(el);
      const rawHref = $el
        .find('a[href^="https://www.inews.id/"]:not([href^="https://www.inews.id/playlists/"])')
        .first()
        .attr("href");
      const url = this._abs(rawHref);
      if (!url || seen.has(url)) return;
      seen.add(url);

      const title =
        this._clean($el.find(".cardTitle").first().text()) ||
        this._clean($el.find("img").first().attr("alt"));
      if (!title) return;

      items.push({
        title,
        url,
        channel: this._clean($el.find(".kanal").first().text()) || null,
        time: this._clean($el.find(".postTime").first().text()) || null,
        image: this._abs($el.find("img").first().attr("src")) || null,
      });
    });

    if (!items.length) {
      $('a[href^="https://www.inews.id/multimedia/short/"]').each((_, el) => {
        const $a = $(el);
        const url = $a.attr("href");
        if (!url || seen.has(url)) return;
        seen.add(url);
        const alt = this._clean($a.find("img").first().attr("alt"));
        items.push({
          title: alt || url.split("/").at(-2)?.replace(/-/g, " ") || "Short",
          url,
          channel: "Short",
          time: null,
          image: this._abs($a.find("img").first().attr("src")) || null,
        });
      });
    }

    return items;
  }

  async _listing(path, extra = {}) {
    const html = await this._request(path);
    const $ = cheerio.load(html);
    const title = this._clean($("title").first().text()) || null;
    return {
      title,
      url: this._abs(path),
      items: this._cards(html),
      ...extra,
    };
  }

  _jsonLd(html) {
    const $ = cheerio.load(html || "");
    const list = [];
    $('script[type="application/ld+json"]').each((_, el) => {
      try {
        list.push(JSON.parse($(el).html() || ""));
      } catch {}
    });
    return list;
  }

  async home() {
    console.log("[iNews] Menjalankan 'home'...");
    try {
      return { status: true, result: this._snake(await this._listing("/")) };
    } catch (e) {
      console.error("[iNews][ERR] home:", e.message);
      return { status: false, result: e.message };
    }
  }

  async channels() {
    console.log("[iNews] Menjalankan 'channels'...");
    try {
      const xml = await this._request("/sitemap.xml");
      const $ = cheerio.load(xml, { xmlMode: true });
      const sitemaps = [];
      $("loc").each((_, el) => {
        const loc = $(el).text().trim();
        if (loc) sitemaps.push(loc);
      });
      return {
        status: true,
        result: this._snake({
          main: CHANNELS,
          multimedia: MULTIMEDIA,
          streaming: STREAMING,
          sitemapCount: sitemaps.length,
          sitemaps,
        }),
      };
    } catch (e) {
      console.error("[iNews][ERR] channels:", e.message);
      return { status: false, result: e.message };
    }
  }

  async channel({ name = "news", channel = "" } = {}) {
    console.log("[iNews] Menjalankan 'channel'...");
    try {
      const target = this._slugify(channel || name || "news");
      return { status: true, result: this._snake(await this._listing(`/${target}`)) };
    } catch (e) {
      console.error("[iNews][ERR] channel:", e.message);
      return { status: false, result: e.message };
    }
  }

  async subchannel({ channel = "news", sub = "", name = "" } = {}) {
    console.log("[iNews] Menjalankan 'subchannel'...");
    try {
      const ch = this._slugify(channel || "news");
      const s = this._slugify(sub || name);
      if (!s) throw new Error("Parameter 'sub' (subchannel) wajib diisi.");
      return { status: true, result: this._snake(await this._listing(`/${ch}/${s}`)) };
    } catch (e) {
      console.error("[iNews][ERR] subchannel:", e.message);
      return { status: false, result: e.message };
    }
  }

  async regional({ region = "", q = "" } = {}) {
    console.log("[iNews] Menjalankan 'regional'...");
    try {
      const reg = this._slugify(region || q);
      return { status: true, result: this._snake(await this._listing(reg ? `/regional/${reg}` : "/regional")) };
    } catch (e) {
      console.error("[iNews][ERR] regional:", e.message);
      return { status: false, result: e.message };
    }
  }

  async multimedia({ type = "" } = {}) {
    console.log("[iNews] Menjalankan 'multimedia'...");
    try {
      const t = this._slugify(type);
      return { status: true, result: this._snake(await this._listing(t ? `/multimedia/${t}` : "/multimedia")) };
    } catch (e) {
      console.error("[iNews][ERR] multimedia:", e.message);
      return { status: false, result: e.message };
    }
  }

  async inewsTv({ section = "" } = {}) {
    console.log("[iNews] Menjalankan 'inews_tv'...");
    try {
      const sec = this._slugify(section);
      return { status: true, result: this._snake(await this._listing(sec ? `/inews-tv/${sec}` : "/inews-tv")) };
    } catch (e) {
      console.error("[iNews][ERR] inews_tv:", e.message);
      return { status: false, result: e.message };
    }
  }

  async indeks({ type = "all" } = {}) {
    console.log("[iNews] Menjalankan 'indeks'...");
    try {
      const t = this._slugify(type || "all");
      return { status: true, result: this._snake(await this._listing(t === "all" ? "/indeks/all" : `/indeks/${t}`)) };
    } catch (e) {
      console.error("[iNews][ERR] indeks:", e.message);
      return { status: false, result: e.message };
    }
  }

  async populer({ type = "" } = {}) {
    console.log("[iNews] Menjalankan 'populer'...");
    try {
      const t = this._slugify(type);
      return { status: true, result: this._snake(await this._listing(t ? `/populer/${t}` : "/populer")) };
    } catch (e) {
      console.error("[iNews][ERR] populer:", e.message);
      return { status: false, result: e.message };
    }
  }

  async tag({ slug = "", q = "" } = {}) {
    console.log("[iNews] Menjalankan 'tag'...");
    try {
      const s = this._slugify(slug || q);
      if (!s) throw new Error("Parameter 'slug' tag wajib diisi.");
      return { status: true, result: this._snake(await this._listing(`/tag/${s}`)) };
    } catch (e) {
      console.error("[iNews][ERR] tag:", e.message);
      return { status: false, result: e.message };
    }
  }

  async topic({ slug = "", q = "" } = {}) {
    console.log("[iNews] Menjalankan 'topic'...");
    try {
      const s = this._slugify(slug || q);
      if (!s) throw new Error("Parameter 'slug' topic wajib diisi.");
      return { status: true, result: this._snake(await this._listing(`/topic/${s}`)) };
    } catch (e) {
      console.error("[iNews][ERR] topic:", e.message);
      return { status: false, result: e.message };
    }
  }

  async author({ slug = "", name = "", q = "" } = {}) {
    console.log("[iNews] Menjalankan 'author'...");
    try {
      const s = this._slugify(slug || name || q);
      if (!s) throw new Error("Parameter 'slug' redaksi/author wajib diisi.");
      return { status: true, result: this._snake(await this._listing(`/redaksi/${s}`)) };
    } catch (e) {
      console.error("[iNews][ERR] author:", e.message);
      return { status: false, result: e.message };
    }
  }

  async search({ q = "", query = "", keyword = "", offset = 0, limit = 10, channel = "channel" } = {}) {
    console.log("[iNews] Menjalankan 'search'...");
    try {
      const kw = String(q || query || keyword || "").trim();
      if (!kw) throw new Error("Parameter 'q' (atau 'query') wajib diisi.");
      const off = Number(offset) || 0;
      const lim = Math.min(Number(limit) || 10, 10);
      const params = new URLSearchParams({
        q: kw,
        o: String(off),
        l: String(lim),
        c: channel || "channel",
      });

      let data;
      try {
        data = await this._requestJson(`/omni/search?${params}`);
      } catch (error) {
        if (/404/.test(error.message)) {
          return { status: true, result: this._snake({ query: kw, offset: off, items: [] }) };
        }
        throw error;
      }

      return {
        status: true,
        result: this._snake({
          query: kw,
          offset: off,
          items: (data.data || []).map((item) => ({
            id: item.id,
            title: item.title,
            url: item.url,
            channel: item.channel,
            subChannel: item.sub_channel,
            type: item.type,
            excerpt: item.excerpt,
            image: item.image?.medium || null,
            publishedAt: item.publish_date,
            time: item.diff_date,
          })),
        }),
      };
    } catch (e) {
      console.error("[iNews][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async loadMore(options = {}) {
    console.log("[iNews] Menjalankan 'load_more'...");
    try {
      const params = new URLSearchParams({
        offset: String(options.offset ?? 10),
        id: options.id || "indeks",
      });
      for (const key of ["date", "slug", "tag", "topic", "exclude", "key", "sub_slug", "author_id", "start_date", "list_indeks"]) {
        if (options[key] !== undefined && options[key] !== null && options[key] !== "") {
          params.set(key, String(options[key]));
        }
      }
      const text = await this._request(`/getnews?${params}`);
      if (!text.trim().startsWith("{")) {
        return {
          status: true,
          result: this._snake({ items: this._cards(text), listIndeks: null, count: null }),
        };
      }
      const data = JSON.parse(text);
      return {
        status: true,
        result: this._snake({
          items: this._cards(data.html || ""),
          listIndeks: data.list_indeks || null,
          count: data.count ?? null,
        }),
      };
    } catch (e) {
      console.error("[iNews][ERR] load_more:", e.message);
      return { status: false, result: e.message };
    }
  }

  async loadChannels() {
    console.log("[iNews] Menjalankan 'load_channels'...");
    try {
      const data = await this._requestJson("/load-channel?id=");
      return { status: true, result: this._snake({ items: data.data || [] }) };
    } catch (e) {
      console.error("[iNews][ERR] load_channels:", e.message);
      return { status: false, result: e.message };
    }
  }

  async audio({ id = "" } = {}) {
    console.log("[iNews] Menjalankan 'audio'...");
    try {
      if (!id) throw new Error("Parameter 'id' artikel wajib diisi.");
      const data = await this._requestJson(`/load-audio?id=${encodeURIComponent(id)}`);
      return {
        status: true,
        result: this._snake({ id, audioUrl: data.data?.data?.audio_path || null }),
      };
    } catch (e) {
      console.error("[iNews][ERR] audio:", e.message);
      return { status: false, result: e.message };
    }
  }

  async short({ url = "", slug = "" } = {}) {
    console.log("[iNews] Menjalankan 'short'...");
    try {
      const path = this._slugify(url || slug);
      if (!path) throw new Error("Parameter 'url' atau 'slug' short wajib diisi.");
      const html = await this._request(`/${path.startsWith("multimedia/") ? path : `multimedia/short/${path}`}`);
      const $ = cheerio.load(html);
      const embeds = [
        ...new Set(
          [...html.matchAll(/https:\/\/embed\.rctiplus\.com\/short\/[^" ]+/g)].map((m) => m[0].replace(/&amp;/g, "&"))
        ),
      ];
      return {
        status: true,
        result: this._snake({
          title: this._clean($("title").first().text()) || null,
          embeds,
        }),
      };
    } catch (e) {
      console.error("[iNews][ERR] short:", e.message);
      return { status: false, result: e.message };
    }
  }

  async breakingNews() {
    console.log("[iNews] Menjalankan 'breaking_news'...");
    try {
      const data = await this._requestJson("/load-breaking-news");
      return {
        status: true,
        result: this._snake({
          items: data.data || [],
          pagination: data.meta?.pagination || null,
        }),
      };
    } catch (e) {
      console.error("[iNews][ERR] breaking_news:", e.message);
      return { status: false, result: e.message };
    }
  }

  _extractParagraphs(html) {
    const bodyStart = html.indexOf("bodyArticleWrapper");
    const bodyEnd = html.indexOf('class="tags"', bodyStart);
    const bodyHtml = bodyStart < 0 ? "" : html.slice(bodyStart, bodyEnd < 0 ? undefined : bodyEnd);
    const $ = cheerio.load(bodyHtml);
    const list = [];
    $("p").each((_, el) => {
      const txt = this._clean($(el).text());
      if (txt) list.push(txt);
    });
    return list;
  }

  async article({ url = "", path = "", slug = "" } = {}) {
    console.log("[iNews] Menjalankan 'article'...");
    try {
      const targetPath = this._slugify(url || path || slug);
      if (!targetPath) throw new Error("Parameter 'url' atau 'path' artikel wajib diisi.");

      const html = await this._request(`/${targetPath}`);
      const $ = cheerio.load(html);
      const ld = this._jsonLd(html);
      const news = ld.find((item) => item["@type"] === "NewsArticle") || {};
      const video = ld.find((item) => item["@type"] === "VideoObject") || {};

      const paragraphs = this._extractParagraphs(html);
      const totalPages = Number((html.match(/total_page[^0-9]*(\d+)/) || [])[1] || 1);
      for (let page = 2; page <= Math.min(totalPages, 10); page++) {
        const extra = await this._request(`/${targetPath}/${page}`);
        paragraphs.push(...this._extractParagraphs(extra));
      }

      const breadcrumb = [];
      $(".breadcrumb a").each((_, el) => {
        breadcrumb.push({ name: this._clean($(el).text()), url: this._abs($(el).attr("href")) });
      });

      const tags = [];
      $(".tagList a").each((_, el) => {
        tags.push({ name: this._clean($(el).text()), url: this._abs($(el).attr("href")) });
      });

      const images = new Set();
      $("img").each((_, el) => {
        const src = $(el).attr("src") || "";
        if (/^https:\/\/img\.inews\.id\/media\/(?:822|1050)\//.test(src)) {
          images.add(src);
        }
      });

      const relatedHtml = $("#related-section").html() || "";

      return {
        status: true,
        result: this._snake({
          title: this._clean($("h1.headerTitle").first().text()) || news.headline || null,
          url: this._abs(`/${targetPath}`),
          description: news.description || this._clean($('meta[property="og:description"]').attr("content")) || null,
          image:
            this._abs($(".headerImg img").first().attr("src")) ||
            this._abs($('meta[property="og:image"]').attr("content")),
          imageCaption: this._clean($("figcaption").first().text()) || null,
          publishedAt: news.datePublished || null,
          modifiedAt: news.dateModified || null,
          publishedText: this._clean($(".createdAt").first().text()) || null,
          author: news.author ? { name: news.author.name || null, url: news.author.url || null } : null,
          breadcrumb,
          tags,
          paragraphs,
          content: paragraphs.join("\n\n"),
          videoUrl: $(".videoWrapper").first().attr("data-link") || video.embedUrl || video.contentUrl || null,
          images: [...images],
          totalPages,
          related: this._cards(relatedHtml),
        }),
      };
    } catch (e) {
      console.error("[iNews][ERR] article:", e.message);
      return { status: false, result: e.message };
    }
  }

  async rss({ channel = "" } = {}) {
    console.log("[iNews] Menjalankan 'rss'...");
    try {
      const ch = this._slugify(channel);
      const xml = await this._request(ch ? `/feed/${ch}` : "/feed");
      const $ = cheerio.load(xml, { xmlMode: true });
      const items = [];
      $("item").each((_, el) => {
        const $item = $(el);
        items.push({
          id: this._clean($item.find("idnews").text()) || null,
          title: this._clean($item.find("title").text()) || null,
          url: this._clean($item.find("link").text()) || null,
          description: this._clean($item.find("description").text()) || null,
          publishedAt: this._clean($item.find("pubDate").text()) || null,
        });
      });
      return {
        status: true,
        result: this._snake({ channel: ch || null, count: items.length, items }),
      };
    } catch (e) {
      console.error("[iNews][ERR] rss:", e.message);
      return { status: false, result: e.message };
    }
  }

  async sitemap({ path = "" } = {}) {
    console.log("[iNews] Menjalankan 'sitemap'...");
    try {
      const cleanPath = this._slugify(path);
      const xml = await this._request(cleanPath ? `/${cleanPath}/sitemap.xml` : "/sitemap.xml");
      const $ = cheerio.load(xml, { xmlMode: true });
      const urls = [];
      $("loc").each((_, el) => {
        const u = $(el).text().trim();
        if (u) urls.push(u);
      });
      return {
        status: true,
        result: this._snake({ path: cleanPath || null, count: urls.length, urls }),
      };
    } catch (e) {
      console.error("[iNews][ERR] sitemap:", e.message);
      return { status: false, result: e.message };
    }
  }

  async playlist({ slug = "", url = "" } = {}) {
    console.log("[iNews] Menjalankan 'playlist'...");
    try {
      const cleanPath = this._slugify(slug || url).replace(/^playlists\//, "");
      if (!cleanPath) throw new Error("Parameter 'slug' playlist wajib diisi.");
      const html = await this._request(`/playlists/${cleanPath}`);
      const $ = cheerio.load(html);
      const audios = [
        ...new Set([...html.matchAll(/https:\/\/audio\.mncportal\.id\/[^"' ]+\.mp3/g)].map((m) => m[0])),
      ];
      return {
        status: true,
        result: this._snake({
          title: this._clean($("title").first().text()) || null,
          url: `${this.base}/playlists/${cleanPath}`,
          audios,
          items: this._cards(html),
        }),
      };
    } catch (e) {
      console.error("[iNews][ERR] playlist:", e.message);
      return { status: false, result: e.message };
    }
  }

  streaming({ name = "inews", channel = "" } = {}) {
    console.log("[iNews] Menjalankan 'streaming'...");
    try {
      const channelName = this._slugify(channel || name || "inews");
      if (!STREAMING.includes(channelName)) {
        throw new Error(`Channel streaming tidak dikenal: ${channelName}. Pilihan: ${STREAMING.join(", ")}`);
      }
      if (channelName === "inews") {
        return {
          status: true,
          result: this._snake({
            channel: channelName,
            url: `${this.base}/streaming/`,
            embedUrl: "https://embed.rctiplus.com/live/inews/inewsid",
            streamUrl: null,
          }),
        };
      }
      if (channelName === "idxchannel") {
        return {
          status: true,
          result: this._snake({
            channel: channelName,
            url: `${this.base}/streaming/idxchannel`,
            embedUrl: null,
            streamUrl: null,
          }),
        };
      }
      return {
        status: true,
        result: this._snake({
          channel: channelName,
          url: `${this.base}/streaming/${channelName}`,
          embedUrl: null,
          streamUrl: null,
        }),
      };
    } catch (e) {
      console.error("[iNews][ERR] streaming:", e.message);
      return { status: false, result: e.message };
    }
  }

  async trendingTopics() {
    console.log("[iNews] Menjalankan 'trending_topics'...");
    try {
      const html = await this._request("/get-trending-topic-home/null");
      const $ = cheerio.load(html);
      const slugs = new Set();
      $('a[href^="https://www.inews.id/topic/"]').each((_, el) => {
        const href = $(el).attr("href") || "";
        const m = href.match(/\/topic\/([^/?#]+)/);
        if (m?.[1]) slugs.add(m[1]);
      });
      return {
        status: true,
        result: this._snake({
          topics: [...slugs].map((s) => ({ slug: s, url: `${this.base}/topic/${s}` })),
          items: this._cards(html),
        }),
      };
    } catch (e) {
      console.error("[iNews][ERR] trending_topics:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "inews",
  aliases: ["/api/news/inews", "/api/berita/inews"],
  description: "iNews.id Scraper API: Home, Channels, Search, Article, Multimedia, Audio, RSS & Sitemap (inews.id)",
  example: "?action=search&q=prabowo",
  required: ["action"],
  options: {
    action: [
      "home",
      "channels",
      "channel",
      "subchannel",
      "regional",
      "multimedia",
      "inews_tv",
      "indeks",
      "populer",
      "tag",
      "topic",
      "author",
      "search",
      "load_more",
      "load_channels",
      "audio",
      "short",
      "breaking_news",
      "article",
      "rss",
      "sitemap",
      "playlist",
      "streaming",
      "trending_topics",
    ],
  },
  methods: ["GET", "POST"],
  async execute({ action, req, res, ...params }) {
    const valid = [
      "home",
      "channels",
      "channel",
      "subchannel",
      "regional",
      "multimedia",
      "inews_tv",
      "indeks",
      "populer",
      "tag",
      "topic",
      "author",
      "search",
      "load_more",
      "load_channels",
      "audio",
      "short",
      "breaking_news",
      "article",
      "rss",
      "sitemap",
      "playlist",
      "streaming",
      "trending_topics",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new INews();
    try {
      let response;
      switch (action) {
        case "home":
          response = await api.home();
          break;
        case "channels":
          response = await api.channels();
          break;
        case "channel":
          response = await api.channel(params);
          break;
        case "subchannel":
          response = await api.subchannel(params);
          break;
        case "regional":
          response = await api.regional(params);
          break;
        case "multimedia":
          response = await api.multimedia(params);
          break;
        case "inews_tv":
          response = await api.inewsTv(params);
          break;
        case "indeks":
        case "latest":
          response = await api.indeks(params);
          break;
        case "populer":
          response = await api.populer(params);
          break;
        case "tag":
          response = await api.tag(params);
          break;
        case "topic":
          response = await api.topic(params);
          break;
        case "author":
          response = await api.author(params);
          break;
        case "search":
          response = await api.search(params);
          break;
        case "load_more":
          response = await api.loadMore(params);
          break;
        case "load_channels":
          response = await api.loadChannels();
          break;
        case "audio":
          response = await api.audio(params);
          break;
        case "short":
          response = await api.short(params);
          break;
        case "breaking_news":
          response = await api.breakingNews();
          break;
        case "article":
        case "video":
        case "photo":
          response = await api.article(params);
          break;
        case "rss":
          response = await api.rss(params);
          break;
        case "sitemap":
          response = await api.sitemap(params);
          break;
        case "playlist":
          response = await api.playlist(params);
          break;
        case "streaming":
          response = api.streaming(params);
          break;
        case "trending_topics":
          response = await api.trendingTopics();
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