import axios from "axios";

const FX = "https://api.fxtwitter.com";
const VX = "https://api.vxtwitter.com";
const NITTER = "https://xcopy.uk";
const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 x-scraper/1.0";
const PROBE_HOSTS = new Set(["pbs.twimg.com", "video.twimg.com"]);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class XClient {
  constructor() {
    this.ua = UA;
    this.headers = {
      "user-agent": this.ua,
      accept: "application/json",
    };
    this.client = axios.create({
      timeout: 25_000,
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

  _parseBool(val, def = false) {
    if (val === undefined || val === null || val === "") return def;
    if (typeof val === "boolean") return val;
    const s = String(val).trim().toLowerCase();
    return s !== "false" && s !== "0" && s !== "no";
  }

  _num(value) {
    return value === null || value === undefined || value === "" || Number.isNaN(Number(value)) ? null : Number(value);
  }

  _str(value) {
    return value === null || value === undefined || value === "" ? null : String(value);
  }

  _clampCount(value, fallback, min = 1, max = 100) {
    return Math.min(max, Math.max(min, Number(value) || fallback));
  }

  _cleanText(value) {
    return (
      this._str(value)
        ?.replace(/<[^>]*>/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&apos;/g, "'")
        .replace(/\s+/g, " ")
        .trim() || null
    );
  }

  _fail(code, message) {
    const err = new Error(message);
    err.code = code;
    throw err;
  }

  _parseStatusId(input) {
    const text = String(input ?? "").trim();
    const match = text.match(/status(?:es)?\/(\d{2,20})/) || text.match(/^(\d{2,20})$/);
    if (!match) this._fail("INVALID_STATUS", "Input harus berupa URL status X atau numeric status ID.");
    return match[1];
  }

  _parseHandle(input) {
    const text = String(input ?? "").trim().replace(/^@/, "");
    const fromUrl = text.match(/(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})(?:[/?#]|$)/i);
    const handle = fromUrl ? fromUrl[1] : text;
    if (/^(home|explore|search|notifications|messages|i|settings|login|signup)$/i.test(handle)) {
      this._fail("INVALID_HANDLE", `@${handle} adalah route X, bukan handle pengguna.`);
    }
    if (!/^[A-Za-z0-9_]{1,15}$/.test(handle)) {
      this._fail("INVALID_HANDLE", "Input harus berupa handle X, @handle, URL profil, atau id:<numeric ID>.");
    }
    return handle;
  }

  _profileRef(input) {
    if (input && typeof input === "object") {
      if (input.id) return `id:${String(input.id).replace(/^id:/i, "")}`;
      if (input.handle || input.screenName || input.screen_name || input.user || input.q) {
        const val = input.handle || input.screenName || input.screen_name || input.user || input.q;
        if (/^id:\d+$/i.test(String(val).trim())) return `id:${String(val).trim().slice(3)}`;
        if (/^\d{5,20}$/.test(String(val).trim())) return `id:${String(val).trim()}`;
        return this._parseHandle(val);
      }
    }
    const text = String(input ?? "").trim();
    if (/^id:\d+$/i.test(text)) return `id:${text.slice(3)}`;
    if (/^\d{5,20}$/.test(text)) return `id:${text}`;
    return this._parseHandle(text);
  }

  _profilePath(ref) {
    return `/2/profile/${encodeURIComponent(ref).replace("%3A", ":")}`;
  }

  _query(params) {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== false && value !== "") {
        search.set(key, value === true ? "1" : String(value));
      }
    }
    const text = search.toString();
    return text ? `?${text}` : "";
  }

  async _fetchText(url, headers = this.headers) {
    let res;
    try {
      res = await this.client.get(url, { headers });
    } catch (error) {
      this._fail("NETWORK_ERROR", `Request failed for ${new URL(url).hostname}: ${error.message}`);
    }
    return { status: res.status, ok: res.status >= 200 && res.status < 300, headers: res.headers, text: String(res.data ?? "") };
  }

  async _fx(path, { retryFlaky = false, searchFamily = false } = {}, attempt = 0) {
    const { status, text } = await this._fetchText(FX + path);
    if (status === 429) {
      this._fail("RATE_LIMITED", "FxTwitter (third-party) returned HTTP 429; stop and back off");
    }
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    const code = this._num(data?.code) ?? status;
    if (status === 204) return { code: 204, results: [], cursor: { top: null, bottom: null } };
    if (code === 200 && data) return data;
    if (searchFamily && (status === 503 || code === 503)) {
      this._fail(
        "SEARCH_NOT_LIVE",
        "X search is not live anonymously: FxTwitter search returned HTTP 503 unavailable"
      );
    }
    const emptyFlaky = (status === 404 || status === 500 || code === 404 || code === 500) && (!data || !data.results?.length);
    if (retryFlaky && emptyFlaky && attempt < 1) {
      await sleep(700);
      return this._fx(path, { retryFlaky, searchFamily }, attempt + 1);
    }
    if (status === 404 || code === 404) {
      this._fail("NOT_FOUND", data?.message || "Not found on FxTwitter (retrying with id:<numeric ID> is more reliable)");
    }
    if (status === 401 || code === 401) {
      this._fail("PROTECTED_OR_UNAUTHORIZED", data?.message || "FxTwitter returned HTTP 401; account/post may be protected");
    }
    if (status === 503 || code === 503) {
      this._fail("UPSTREAM_UNAVAILABLE", data?.message || "FxTwitter returned HTTP 503");
    }
    this._fail("API_ERROR", data?.message || `FxTwitter HTTP ${status} for ${path}`);
  }

  _cleanAbout(about) {
    return about
      ? {
          basedIn: this._str(about.based_in),
          source: this._str(about.source),
          locationAccurate: about.location_accurate ?? null,
          createdCountryAccurate: about.created_country_accurate ?? null,
          usernameChanges: about.username_changes
            ? {
                count: this._num(about.username_changes.count),
                lastChangedAt: this._str(about.username_changes.last_changed_at),
              }
            : null,
        }
      : null;
  }

  _cleanUser(user) {
    if (!user) return null;
    const sn = user.screen_name || user.screenName;
    return {
      id: this._str(user.id),
      name: this._str(user.name),
      screenName: this._str(sn),
      handle: sn ? `@${sn}` : null,
      url: this._str(user.url) || (user.screen_name ? `https://x.com/${user.screen_name}` : null),
      bio: this._str(user.description),
      location: this._str(user.location),
      website: typeof user.website === "object" ? this._str(user.website?.url) : this._str(user.website),
      websiteDisplay: typeof user.website === "object" ? this._str(user.website?.display_url) : null,
      avatarUrl: this._str(user.avatar_url || user.avatarUrl),
      bannerUrl: this._str(user.banner_url || user.bannerUrl),
      joinedAt: this._str(user.joined),
      protected: user.protected ?? null,
      verified: user.verification
        ? {
            verified: user.verification.verified ?? null,
            verifiedAt: this._str(user.verification.verified_at),
            type: this._str(user.verification.type),
          }
        : null,
      counts: {
        followers: this._num(user.followers),
        following: this._num(user.following),
        statuses: this._num(user.statuses ?? user.tweets),
        likes: this._num(user.likes),
        media: this._num(user.media_count),
      },
      about: this._cleanAbout(user.about_account),
    };
  }

  _mediaDims(url) {
    const match = String(url || "").match(/\/(\d+)x(\d+)\//);
    return match ? { width: Number(match[1]), height: Number(match[2]) } : { width: null, height: null };
  }

  _photoVariant(url, name) {
    try {
      const parsed = new URL(url);
      parsed.searchParams.set("name", name);
      return parsed.toString();
    } catch {
      return url;
    }
  }

  _cleanMediaItem(item) {
    if (!item) return null;
    const formats = Array.isArray(item.formats) ? item.formats : [];
    const mp4 = formats
      .filter((f) => /\.mp4($|\?)/i.test(f.url || "") || f.container === "mp4")
      .map((f) => {
        const dims = this._mediaDims(f.url);
        return {
          url: this._str(f.url),
          width: dims.width,
          height: dims.height,
          bitrate: this._num(f.bitrate),
          codec: this._str(f.codec),
          container: "mp4",
        };
      })
      .sort((a, b) => b.width * b.height - a.width * a.height);
    const hls = formats.find((f) => /\.m3u8($|\?)/i.test(f.url || "") || f.container === "m3u8");

    return {
      id: this._str(item.id),
      type: this._str(item.type),
      typeName:
        item.type === "photo" ? "Photo" : item.type === "video" ? "Video" : item.type === "gif" ? "GIF (MP4)" : this._str(item.type),
      url: item.type === "photo" ? this._photoVariant(item.url, "orig") : this._str(item.url) || mp4[0]?.url || null,
      width: this._num(item.width),
      height: this._num(item.height),
      durationSeconds: item.type === "gif" ? null : this._num(item.duration),
      thumbnailUrl: this._str(item.thumbnail_url),
      altText: this._str(item.altText || item.alt_text),
      variants:
        item.type === "photo"
          ? [
              { label: "Original", name: "orig", url: this._photoVariant(item.url, "orig") },
              { label: "Large (long side max 2048)", name: "large", url: this._photoVariant(item.url, "large") },
            ]
          : mp4.map((v) => ({
              ...v,
              label:
                v.width && v.height
                  ? `${Math.min(v.width, v.height)}p · ${v.width}×${v.height} · MP4`
                  : "MP4",
            })),
      streamUrl: hls ? this._str(hls.url) : null,
      streamNote: hls ? "HLS stream, bukan file download langsung" : null,
    };
  }

  _articleEmbedIds(article) {
    return (article?.content?.entityMap || [])
      .filter((entity) => entity?.value?.type === "TWEET" || entity?.type === "TWEET")
      .map((entity) => this._str(entity.value?.data?.tweetId || entity.data?.tweetId))
      .filter(Boolean);
  }

  _cleanArticle(article) {
    return article
      ? {
          id: this._str(article.id),
          title: this._str(article.title),
          previewText: this._str(article.preview_text),
          createdAt: this._str(article.created_at),
          modifiedAt: this._str(article.modified_at),
          coverUrl: this._str(
            article.cover_media?.media_info?.original_img_url ||
              article.cover_media?.media_info?.media_url_https ||
              article.cover_media?.url
          ),
          coverWidth: this._num(article.cover_media?.media_info?.width),
          coverHeight: this._num(article.cover_media?.media_info?.height),
          contentBlocks: Array.isArray(article.content?.blocks) ? article.content.blocks.length : 0,
          inlineMediaCount: Array.isArray(article.media_entities) ? article.media_entities.length : 0,
          embeddedTweetIds: this._articleEmbedIds(article),
        }
      : null;
  }

  _cleanStatus(status, depth = 0) {
    if (!status) return null;
    if (status.type === "tombstone" || status.tombstone) {
      return {
        unavailable: true,
        reason: this._str(status.reason || status.message || status.text),
        id: this._str(status.id),
      };
    }
    return {
      id: this._str(status.id),
      url:
        this._str(status.url) ||
        (status.author?.screen_name && status.id
          ? `https://x.com/${status.author.screen_name}/status/${status.id}`
          : null),
      text: this._str(status.text) ?? "",
      lang: this._str(status.lang),
      createdAt: this._str(status.created_at),
      createdTimestamp: this._num(status.created_timestamp),
      author: this._cleanUser(status.author),
      counts: {
        replies: this._num(status.replies),
        reposts: this._num(status.reposts),
        likes: this._num(status.likes),
        quotes: this._num(status.quotes),
        bookmarks: this._num(status.bookmarks),
        views: this._num(status.views),
      },
      possiblySensitive: status.possibly_sensitive ?? null,
      isNoteTweet: status.is_note_tweet ?? null,
      replyingTo: status.replying_to
        ? {
            screenName: this._str(status.replying_to.screen_name),
            statusId: this._str(status.replying_to.status),
            url: this._str(status.replying_to.url),
          }
        : null,
      repostedBy: status.reposted_by
        ? {
            id: this._str(status.reposted_by.id),
            name: this._str(status.reposted_by.name),
            screenName: this._str(status.reposted_by.screen_name),
            url: this._str(status.reposted_by.url),
          }
        : null,
      media: (status.media?.all || []).map((m) => this._cleanMediaItem(m)).filter(Boolean),
      externalMedia: status.media?.external
        ? {
            type: this._str(status.media.external.type),
            url: this._str(status.media.external.url),
            width: this._num(status.media.external.width),
            height: this._num(status.media.external.height),
            thumbnailUrl: this._str(status.media.external.thumbnail_url),
            note: "Media eksternal, bukan file X yang bisa didownload langsung",
          }
        : null,
      card: status.card
        ? {
            url: this._str(status.card.url),
            title: this._str(status.card.title),
            description: this._str(status.card.description),
            domain: this._str(status.card.domain),
            imageUrl: status.card.image?.url
              ? this._photoVariant(status.card.image.url, "orig")
              : this._str(status.card.image?.url || status.card.image),
          }
        : null,
      article: this._cleanArticle(status.article),
      poll: status.poll
        ? {
            choices: (status.poll.choices || []).map((c) => ({
              label: this._str(c.label),
              count: this._num(c.count),
              percentage: this._num(c.percentage),
            })),
            totalVotes: this._num(status.poll.total_votes),
            endsAt: this._str(status.poll.ends_at),
            timeLeft: this._str(status.poll.time_left),
          }
        : null,
      translation: status.translation
        ? {
            text: this._str(status.translation.text),
            sourceLang: this._str(status.translation.source_lang),
            targetLang: this._str(status.translation.target_lang),
            provider: this._str(status.translation.provider),
          }
        : null,
      captions: Array.isArray(status.captions)
        ? status.captions.map((c) => ({
            language: this._str(c.language),
            label: this._str(c.label),
            format: this._str(c.format),
            url: this._str(c.url),
            autoGenerated: c.auto_generated ?? null,
          }))
        : [],
      quote: depth < 3 && status.quote ? this._cleanStatus(status.quote, depth + 1) : null,
    };
  }

  _listResult(data, mapper, source = "fxtwitter") {
    return {
      source,
      sourceNote: "Data pihak ketiga (FxTwitter/FxEmbed), bukan API resmi X",
      results: (data.results || []).map(mapper).filter(Boolean),
      cursor: { top: this._str(data.cursor?.top), bottom: this._str(data.cursor?.bottom) },
      hasMore: Boolean(data.cursor?.bottom),
    };
  }

  _vxUser(data) {
    const sn = data.screen_name || data.user_screen_name || data.username;
    return {
      id: this._str(data.id || data.user_id),
      name: this._str(data.name || data.user_name),
      screenName: this._str(sn),
      handle: sn ? `@${sn}` : null,
      url: this._str(data.url) || (sn ? `https://x.com/${sn}` : null),
      bio: this._str(data.description || data.bio),
      location: this._str(data.location),
      website: this._str(data.website || data.url),
      avatarUrl: this._str(data.profile_image_url || data.user_profile_image_url || data.avatar_url),
      bannerUrl: this._str(data.profile_banner_url || data.banner_url),
      joinedAt: this._str(data.created_at || data.joined),
      protected: data.protected ?? null,
      verified: data.verified === undefined ? null : { verified: data.verified, verifiedAt: null, type: null },
      counts: {
        followers: this._num(data.followers_count ?? data.followers),
        following: this._num(data.following_count ?? data.following),
        statuses: this._num(data.tweet_count ?? data.statuses_count ?? data.statuses),
        likes: this._num(data.likes_count ?? data.likes),
        media: this._num(data.media_count),
      },
      about: null,
    };
  }

  async _ogMeta(path) {
    const { status, ok, text } = await this._fetchText(`https://x.com${path}`, {
      "user-agent": "Twitterbot/1.0",
      accept: "text/html",
    });
    if (status === 429) this._fail("RATE_LIMITED", "X returned HTTP 429 for official meta lookup");
    if (!ok) this._fail("NOT_FOUND", `Official X meta lookup returned HTTP ${status}`);
    const meta = {};
    for (const match of text.matchAll(/<meta[^>]+(?:property|name)="([^"]+)"[^>]+content="([^"]*)"/gi)) {
      meta[match[1]] = this._cleanText(match[2]);
    }
    for (const match of text.matchAll(/<meta[^>]+content="([^"]*)"[^>]+(?:property|name)="([^"]+)"/gi)) {
      meta[match[2]] ||= this._cleanText(match[1]);
    }
    return meta;
  }

  async meta({ url = "", q = "", handle = "", user = "" } = {}) {
    console.log("[XClient] Menjalankan 'meta'...");
    try {
      const input = String(url || q || handle || user || "").trim();
      if (!input) throw new Error("Parameter 'handle' atau 'url' wajib diisi.");
      const isStatus = /status(?:es)?\/\d+/.test(input);
      const path = isStatus
        ? `/${this._parseHandle(input)}/status/${this._parseStatusId(input)}`
        : `/${this._parseHandle(input)}`;
      const data = await this._ogMeta(path);
      const banner = data["twitter:image"] || null;
      const bannerId = banner?.match(/profile_banners\/(\d+)\//)?.[1] || null;
      return {
        status: true,
        result: this._snake({
          source: "x-og",
          sourceNote: "Meta resmi X (tipis): tanpa follower/following/likes count",
          title: data["og:title"] || null,
          description: data["og:description"] || null,
          imageUrl: data["og:image"] || null,
          bannerUrl: banner,
          userIdFromBanner: bannerId,
          label1: data["twitter:label1"] || null,
          data1: data["twitter:data1"] || null,
          label2: data["twitter:label2"] || null,
          data2: data["twitter:data2"] || null,
          url: data["og:url"] || `https://x.com${path}`,
        }),
      };
    } catch (e) {
      console.error("[XClient][ERR] meta:", e.message);
      return { status: false, result: e.message };
    }
  }

  async resolveId({ q = "", handle = "", user = "", url = "", id = "" } = {}) {
    console.log("[XClient] Menjalankan 'resolve_id'...");
    try {
      const ref = this._profileRef({ q, handle, user, id, ...(url ? { handle: url } : {}) });
      if (ref.startsWith("id:")) return { status: true, result: { id: ref.slice(3), source: "direct" } };
      const res = await this.meta({ handle: ref });
      if (!res.status) return res;
      if (!res.result.user_id_from_banner) {
        throw new Error(`Tidak dapat resolve @${ref} ke numeric user ID dari official meta.`);
      }
      return { status: true, result: { id: res.result.user_id_from_banner, handle: `@${ref}`, source: "x-og" } };
    } catch (e) {
      console.error("[XClient][ERR] resolve_id:", e.message);
      return { status: false, result: e.message };
    }
  }

  async _stalkVx(handle) {
    const { ok, text } = await this._fetchText(`${VX}/${encodeURIComponent(handle)}`);
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
    if (!ok || !data || data.error) this._fail("NOT_FOUND", "VxTwitter could not find this profile");
    return {
      source: "vxtwitter",
      sourceNote: "Data pihak ketiga (VxTwitter), bisa basi/cache; bukan API resmi X",
      profile: this._vxUser(data),
      fetchedOn: this._str(data.fetched_on),
    };
  }

  async stalk({ q = "", handle = "", user = "", url = "", id = "", about = true, fallback = true } = {}) {
    console.log("[XClient] Menjalankan 'stalk'...");
    try {
      const ref = this._profileRef(url || id || handle || user || q);
      const useAbout = this._parseBool(about, true);
      const useFallback = this._parseBool(fallback, true);

      try {
        const data = await this._fx(`${this._profilePath(ref)}${this._query({ about_account: useAbout })}`, {
          retryFlaky: true,
        });
        const profile = this._cleanUser(data.user || data.profile || data);
        if (!profile?.screenName) this._fail("INVALID_RESPONSE", "FxTwitter returned a profile without screen_name");
        if (useAbout && !profile.about) {
          try {
            const aboutData = await this._fx(`${this._profilePath(ref)}/about`, { retryFlaky: true });
            profile.about = this._cleanAbout(aboutData.about_account);
          } catch {
            profile.about = null;
          }
        }
        return {
          status: true,
          result: this._snake({
            source: "fxtwitter",
            sourceNote: "Data pihak ketiga (FxTwitter/FxEmbed), bukan API resmi X",
            profile,
          }),
        };
      } catch (error) {
        if (!useFallback || error.code === "RATE_LIMITED") throw error;
        if (!ref.startsWith("id:")) {
          try {
            return { status: true, result: this._snake(await this._stalkVx(ref)) };
          } catch {}
          const offRes = await this.meta({ handle: ref });
          if (!offRes.status) throw new Error(offRes.result);
          const off = offRes.result;
          return {
            status: true,
            result: this._snake({
              source: "x-og",
              sourceNote: off.source_note,
              profile: {
                id: off.user_id_from_banner,
                name: off.title?.replace(/\s*\(@[^)]+\) on X$/, "") || null,
                screenName: ref,
                handle: `@${ref}`,
                url: off.url,
                bio: off.description,
                location: null,
                website: null,
                avatarUrl: off.image_url,
                bannerUrl: off.banner_url,
                joinedAt: off.data2,
                protected: null,
                verified: null,
                counts: {
                  followers: null,
                  following: null,
                  statuses: null,
                  likes: null,
                  media: null,
                  statusesRounded: off.data1,
                },
                about: null,
              },
            }),
          };
        }
        throw error;
      }
    } catch (e) {
      console.error("[XClient][ERR] stalk:", e.message);
      return { status: false, result: e.message };
    }
  }

  async about({ q = "", handle = "", user = "", url = "", id = "" } = {}) {
    console.log("[XClient] Menjalankan 'about'...");
    try {
      const ref = this._profileRef(url || id || handle || user || q);
      const data = await this._fx(`${this._profilePath(ref)}/about`, { retryFlaky: true });
      return {
        status: true,
        result: this._snake({
          source: "fxtwitter",
          sourceNote: "Data pihak ketiga (FxTwitter/FxEmbed), bukan API resmi X",
          ref,
          about: this._cleanAbout(data.about_account),
        }),
      };
    } catch (e) {
      console.error("[XClient][ERR] about:", e.message);
      return { status: false, result: e.message };
    }
  }

  async _userList(params, kind) {
    try {
      const ref = this._profileRef(params.url || params.id || params.handle || params.user || params.q);
      const count = this._clampCount(params.count, 70);
      const data = await this._fx(`${this._profilePath(ref)}/${kind}${this._query({ count, cursor: params.cursor })}`, {
        retryFlaky: true,
      });
      const result = this._listResult(data, (u) => this._cleanUser(u));
      result.results = result.results.slice(0, this._clampCount(params.count, 70, 1, 200));
      return { status: true, result: this._snake({ ...result, kind, ref }) };
    } catch (e) {
      console.error(`[XClient][ERR] ${kind}:`, e.message);
      return { status: false, result: e.message };
    }
  }

  followers(params = {}) {
    return this._userList(params, "followers");
  }

  following(params = {}) {
    return this._userList(params, "following");
  }

  async timeline({
    q = "",
    handle = "",
    user = "",
    url = "",
    id = "",
    count = 20,
    cursor = "",
    with_replies = false,
    group_threads = false,
    since = "",
    lang = "",
  } = {}) {
    console.log("[XClient] Menjalankan 'timeline'...");
    try {
      const ref = this._profileRef(url || id || handle || user || q);
      let data;
      try {
        data = await this._fx(
          `${this._profilePath(ref)}/statuses${this._query({
            count: this._clampCount(count, 20),
            cursor,
            with_replies: this._parseBool(with_replies, false),
            groupthreads: this._parseBool(group_threads, false),
            since,
            lang,
          })}`,
          { retryFlaky: true }
        );
      } catch (error) {
        if (error.code === "API_ERROR" || error.code === "NOT_FOUND") {
          this._fail("TIMELINE_NOT_LIVE", `User timeline is flaky/not live right now: ${error.message}`);
        }
        throw error;
      }

      const result = this._listResult(data, (item) =>
        item?.type === "thread"
          ? {
              type: "thread",
              conversationId: this._str(item.conversation_id),
              truncated: item.truncated ?? null,
              statuses: (item.statuses || []).map((s) => this._cleanStatus(s)),
            }
          : this._cleanStatus(item)
      );
      result.results = result.results.slice(0, this._clampCount(count, 20, 1, 200));
      return { status: true, result: this._snake({ ...result, kind: "timeline", ref }) };
    } catch (e) {
      console.error("[XClient][ERR] timeline:", e.message);
      return { status: false, result: e.message };
    }
  }

  async mediaTimeline({ q = "", handle = "", user = "", url = "", id = "", count = 20, cursor = "", lang = "" } = {}) {
    console.log("[XClient] Menjalankan 'media'...");
    try {
      const ref = this._profileRef(url || id || handle || user || q);
      const upstreamCount = Math.max(5, this._clampCount(count, 20));
      let data;
      try {
        data = await this._fx(
          `${this._profilePath(ref)}/media${this._query({ count: upstreamCount, cursor, lang })}`,
          { retryFlaky: true }
        );
      } catch (error) {
        if (error.code === "API_ERROR" || error.code === "NOT_FOUND") {
          this._fail("MEDIA_TIMELINE_NOT_LIVE", `Media timeline is flaky/not live right now: ${error.message}`);
        }
        throw error;
      }
      const result = this._listResult(data, (s) => this._cleanStatus(s));
      result.results = result.results.slice(0, this._clampCount(count, 20, 1, 200));
      return { status: true, result: this._snake({ ...result, kind: "media", ref }) };
    } catch (e) {
      console.error("[XClient][ERR] media:", e.message);
      return { status: false, result: e.message };
    }
  }

  async articles({ q = "", handle = "", user = "", url = "", id = "", count = 20, cursor = "" } = {}) {
    console.log("[XClient] Menjalankan 'articles'...");
    try {
      const ref = this._profileRef(url || id || handle || user || q);
      const data = await this._fx(
        `${this._profilePath(ref)}/articles${this._query({ count: this._clampCount(count, 20), cursor })}`,
        { retryFlaky: true }
      );
      const result = this._listResult(data, (s) => this._cleanStatus(s));
      result.results = result.results.slice(0, this._clampCount(count, 20, 1, 200));
      return { status: true, result: this._snake({ ...result, kind: "articles", ref }) };
    } catch (e) {
      console.error("[XClient][ERR] articles:", e.message);
      return { status: false, result: e.message };
    }
  }

  async _detailVx(id) {
    const { ok, text } = await this._fetchText(`${VX}/Twitter/status/${id}`);
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
    if (!ok || !data || data.error || (!data.tweetID && !data.text)) {
      this._fail("NOT_FOUND", "VxTwitter could not find this status");
    }
    return {
      source: "vxtwitter",
      sourceNote: "Data pihak ketiga (VxTwitter), bisa basi/cache dan varian media lebih sedikit; bukan API resmi X",
      status: {
        id: this._str(data.tweetID || id),
        url: this._str(data.tweetURL) || `https://x.com/${data.user_screen_name}/status/${id}`,
        text: this._str(data.text) ?? "",
        lang: null,
        createdAt: this._str(data.date),
        createdTimestamp: this._num(data.date_epoch),
        author: this._vxUser({
          name: data.user_name,
          screen_name: data.user_screen_name,
          profile_image_url: data.user_profile_image_url,
        }),
        counts: {
          replies: this._num(data.replies),
          reposts: this._num(data.retweets),
          likes: this._num(data.likes),
          quotes: null,
          bookmarks: null,
          views: null,
        },
        possiblySensitive: data.possibly_sensitive ?? null,
        media: (data.media_extended || [])
          .map((item) =>
            this._cleanMediaItem({
              type: item.type === "image" ? "photo" : item.type,
              url: item.url,
              width: item.size?.width,
              height: item.size?.height,
              duration: item.duration_millis ? item.duration_millis / 1000 : null,
              thumbnail_url: item.thumbnail_url,
              altText: item.altText,
            })
          )
          .filter(Boolean),
        externalMedia: null,
        card: null,
        article: null,
        poll: null,
        translation: null,
        captions: [],
        quote: null,
      },
    };
  }

  async detail({ url = "", id = "", q = "", lang = "", captions = false, about_account = false, fallback = true } = {}) {
    console.log("[XClient] Menjalankan 'detail'...");
    try {
      const sid = this._parseStatusId(url || id || q);
      const useCaptions = this._parseBool(captions, false);
      const useAbout = this._parseBool(about_account, false);
      const useFallback = this._parseBool(fallback, true);

      try {
        const data = await this._fx(`/2/status/${sid}${this._query({ lang, captions: useCaptions, about_account: useAbout })}`);
        const status = this._cleanStatus(data.status || data.tweet || data);
        if (!status?.id) this._fail("INVALID_RESPONSE", "FxTwitter returned a status without an ID");
        return {
          status: true,
          result: this._snake({
            source: "fxtwitter",
            sourceNote: "Data pihak ketiga (FxTwitter/FxEmbed), bukan API resmi X; URL media CDN adalah twimg resmi",
            status,
          }),
        };
      } catch (error) {
        if (!useFallback || error.code === "RATE_LIMITED") throw error;
        return { status: true, result: this._snake(await this._detailVx(sid)) };
      }
    } catch (e) {
      console.error("[XClient][ERR] detail:", e.message);
      return { status: false, result: e.message };
    }
  }

  async thread({ url = "", id = "", q = "", lang = "" } = {}) {
    console.log("[XClient] Menjalankan 'thread'...");
    try {
      const sid = this._parseStatusId(url || id || q);
      const data = await this._fx(`/2/thread/${sid}${this._query({ lang })}`);
      return {
        status: true,
        result: this._snake({
          source: "fxtwitter",
          sourceNote: "Data pihak ketiga (FxTwitter/FxEmbed), bukan API resmi X",
          status: this._cleanStatus(data.status),
          author: this._cleanUser(data.author),
          thread: (data.thread || []).map((s) => this._cleanStatus(s)),
        }),
      };
    } catch (e) {
      console.error("[XClient][ERR] thread:", e.message);
      return { status: false, result: e.message };
    }
  }

  async conversation({ url = "", id = "", q = "", count = 20, cursor = "", ranking_mode = "likes", lang = "" } = {}) {
    console.log("[XClient] Menjalankan 'conversation'...");
    try {
      const sid = this._parseStatusId(url || id || q);
      if (!["likes", "recency"].includes(ranking_mode)) {
        this._fail("INVALID_RANKING_MODE", "ranking_mode must be likes or recency");
      }
      const data = await this._fx(
        `/2/conversation/${sid}${this._query({
          count: this._clampCount(count, 20),
          cursor,
          ranking_mode,
          lang,
        })}`
      );
      return {
        status: true,
        result: this._snake({
          source: "fxtwitter",
          sourceNote: "Data pihak ketiga (FxTwitter/FxEmbed), bukan API resmi X",
          status: this._cleanStatus(data.status),
          author: this._cleanUser(data.author),
          thread: (data.thread || []).map((s) => this._cleanStatus(s)),
          replies: (data.replies || []).map((s) => this._cleanStatus(s)),
          cursor: { top: this._str(data.cursor?.top), bottom: this._str(data.cursor?.bottom) },
          hasMore: Boolean(data.cursor?.bottom),
          rankingMode: ranking_mode,
        }),
      };
    } catch (e) {
      console.error("[XClient][ERR] conversation:", e.message);
      return { status: false, result: e.message };
    }
  }

  async reposters({ url = "", id = "", q = "", count = 20, cursor = "" } = {}) {
    console.log("[XClient] Menjalankan 'reposters'...");
    try {
      const sid = this._parseStatusId(url || id || q);
      const data = await this._fx(`/2/status/${sid}/reposts${this._query({ count: this._clampCount(count, 20), cursor })}`, {
        retryFlaky: true,
      });
      return {
        status: true,
        result: this._snake({ ...this._listResult(data, (u) => this._cleanUser(u)), kind: "reposters", statusId: sid }),
      };
    } catch (e) {
      console.error("[XClient][ERR] reposters:", e.message);
      return { status: false, result: e.message };
    }
  }

  async quotes({ url = "", id = "", q = "", count = 20, cursor = "" } = {}) {
    console.log("[XClient] Menjalankan 'quotes'...");
    try {
      const sid = this._parseStatusId(url || id || q);
      const data = await this._fx(`/2/status/${sid}/quotes${this._query({ count: this._clampCount(count, 20), cursor })}`, {
        searchFamily: true,
      });
      return {
        status: true,
        result: this._snake({ ...this._listResult(data, (s) => this._cleanStatus(s)), kind: "quotes", statusId: sid }),
      };
    } catch (e) {
      console.error("[XClient][ERR] quotes:", e.message);
      return { status: false, result: e.message };
    }
  }

  async trends({ count = 20 } = {}, attempt = 0) {
    console.log("[XClient] Menjalankan 'trends'...");
    try {
      const data = await this._fx(`/2/trends${this._query({ count: Math.max(20, this._clampCount(count, 20, 1, 50)), type: "trending" })}`);
      const results = (data.trends || []).map((trend, index) => ({
        position: index + 1,
        name: this._str(trend.name),
        context: this._str(trend.context),
        rank: this._num(trend.rank),
        searchUrl: trend.name ? `https://x.com/search?q=${encodeURIComponent(trend.name)}` : null,
      }));
      if (!results.length && attempt < 1) {
        await sleep(700);
        return this.trends({ count }, attempt + 1);
      }
      if (!results.length) this._fail("TRENDS_EMPTY", "FxTwitter returned an empty trends list");
      return {
        status: true,
        result: this._snake({
          source: "fxtwitter",
          sourceNote: "Tren pihak ketiga (FxTwitter), tipis dan US-flavoured; tanpa volume/lokasi",
          timelineType: this._str(data.timeline_type),
          results: results.slice(0, this._clampCount(count, 20, 1, 50)),
          cursor: { top: this._str(data.cursor?.top), bottom: this._str(data.cursor?.bottom) },
        }),
      };
    } catch (e) {
      console.error("[XClient][ERR] trends:", e.message);
      return { status: false, result: e.message };
    }
  }

  async search({ q = "", query = "", feed = "latest", count = 20, cursor = "", lang = "" } = {}) {
    console.log("[XClient] Menjalankan 'search'...");
    try {
      const kw = String(q || query || "").trim();
      if (!kw) this._fail("INVALID_QUERY", "Search query is required");
      if (!["latest", "top", "media"].includes(feed)) this._fail("INVALID_FEED", "feed must be latest, top, or media");
      const data = await this._fx(`/2/search${this._query({ q: kw, feed, count: this._clampCount(count, 20), cursor, lang })}`, {
        searchFamily: true,
      });
      return {
        status: true,
        result: this._snake({ ...this._listResult(data, (s) => this._cleanStatus(s)), kind: "search", query: kw, feed }),
      };
    } catch (e) {
      console.error("[XClient][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async searchUsers({ q = "", query = "", count = 20, cursor = "" } = {}) {
    console.log("[XClient] Menjalankan 'search_users'...");
    try {
      const kw = String(q || query || "").trim();
      if (!kw) this._fail("INVALID_QUERY", "Search query is required");
      const data = await this._fx(`/2/search/users${this._query({ q: kw, count: this._clampCount(count, 20), cursor })}`, {
        searchFamily: true,
      });
      return {
        status: true,
        result: this._snake({ ...this._listResult(data, (u) => this._cleanUser(u)), kind: "searchUsers", query: kw }),
      };
    } catch (e) {
      console.error("[XClient][ERR] search_users:", e.message);
      return { status: false, result: e.message };
    }
  }

  async typeahead({ q = "", query = "", result_type = "", src = "" } = {}) {
    console.log("[XClient] Menjalankan 'typeahead'...");
    try {
      const kw = String(q || query || "").trim();
      if (!kw) this._fail("INVALID_QUERY", "Typeahead query is required");
      const data = await this._fx(`/2/typeahead${this._query({ q: kw, result_type, src })}`, { searchFamily: true });
      const cleanTopic = (t) =>
        typeof t === "string"
          ? { id: null, name: this._str(t), description: null, url: null }
          : t && typeof t === "object"
          ? { id: this._str(t.id || t.topic_id), name: this._str(t.name || t.title || t.topic), description: this._str(t.description), url: this._str(t.url) }
          : null;
      const cleanEvent = (e) =>
        typeof e === "string"
          ? { id: null, name: this._str(e), description: null, url: null }
          : e && typeof e === "object"
          ? { id: this._str(e.id || e.event_id), name: this._str(e.name || e.title || e.event), description: this._str(e.description), url: this._str(e.url) }
          : null;

      return {
        status: true,
        result: this._snake({
          source: "fxtwitter",
          query: this._str(data.query) || kw,
          users: (data.users || []).map((u) => this._cleanUser(u)).filter(Boolean),
          topics: (data.topics || []).map(cleanTopic).filter(Boolean),
          events: (data.events || []).map(cleanEvent).filter(Boolean),
        }),
      };
    } catch (e) {
      console.error("[XClient][ERR] typeahead:", e.message);
      return { status: false, result: e.message };
    }
  }

  _rssItems(xml) {
    const items = [...String(xml || "").matchAll(/<item>([\s\S]*?)<\/item>/gi)].map((m) => m[1]);
    const xmlTag = (item, tag) => {
      const m = item.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i"));
      return m ? this._cleanText(m[1].replace(/<!\[CDATA\[|\]\]>/g, "")) : null;
    };
    return items.map((item) => {
      const link = xmlTag(item, "link");
      const sm = link?.match(/\/([A-Za-z0-9_]{1,15})\/status\/(\d+)/);
      return {
        title: xmlTag(item, "title"),
        text: xmlTag(item, "description"),
        link,
        xUrl: sm ? `https://x.com/${sm[1]}/status/${sm[2]}` : link,
        screenName: sm?.[1] || xmlTag(item, "dc:creator")?.replace(/^@/, "") || null,
        statusId: sm?.[2] || null,
        publishedAt: xmlTag(item, "pubDate"),
        guid: xmlTag(item, "guid"),
      };
    });
  }

  async rss({ q = "", handle = "", user = "", count = 20, with_replies = false, media_only = false } = {}) {
    console.log("[XClient] Menjalankan 'rss'...");
    try {
      const h = this._parseHandle(handle || user || q);
      const file = this._parseBool(media_only, false) ? "media.xml" : "feed.xml";
      const rssUrl =
        `https://fxtwitter.com/${encodeURIComponent(h)}/${file}` +
        this._query({
          count: this._clampCount(count, 20, 1, 100),
          with_replies: this._parseBool(with_replies, false),
        });
      const { status, ok, text } = await this._fetchText(rssUrl, {
        "user-agent": this.ua,
        accept: "application/rss+xml, application/xml, text/xml",
      });
      if (status === 429) this._fail("RATE_LIMITED", "FxTwitter RSS returned HTTP 429");
      if (!ok || !text.includes("<item>")) {
        this._fail("RSS_NOT_LIVE", `FxTwitter RSS returned HTTP ${status} without items for @${h}`);
      }
      return {
        status: true,
        result: this._snake({
          source: "fxtwitter-rss",
          sourceNote: "RSS profil pihak ketiga (FxTwitter), bukan RSS resmi X",
          handle: h,
          results: this._rssItems(text),
        }),
      };
    } catch (e) {
      console.error("[XClient][ERR] rss:", e.message);
      return { status: false, result: e.message };
    }
  }

  _isPrivateHost(host) {
    const name = String(host || "").toLowerCase().replace(/^\[|\]$/g, "");
    if (!name || name === "localhost" || name.endsWith(".local") || name.endsWith(".internal")) return true;
    if (name === "::1" || name.startsWith("fe80:") || (name.startsWith("fc") && name.includes(":")) || (name.startsWith("fd") && name.includes(":"))) {
      return true;
    }
    const parts = name.split(".").map(Number);
    if (parts.length !== 4 || parts.some((p) => !Number.isInteger(p) || p < 0 || p > 255)) return false;
    return (
      parts[0] === 10 ||
      parts[0] === 127 ||
      parts[0] === 0 ||
      (parts[0] === 169 && parts[1] === 254) ||
      (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
      (parts[0] === 192 && parts[1] === 168) ||
      (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127)
    );
  }

  _validateInstance(instance) {
    let parsed;
    try {
      parsed = new URL(String(instance));
    } catch {
      this._fail("INVALID_INSTANCE", "Instance Nitter harus berupa URL https yang valid.");
    }
    if (parsed.protocol !== "https:" || parsed.username || parsed.password || this._isPrivateHost(parsed.hostname)) {
      this._fail("INVALID_INSTANCE", "Instance harus https pada host publik tanpa kredensial.");
    }
    return parsed.toString().replace(/\/$/, "");
  }

  async _fetchInstance(url, attempt = 0) {
    const target = this._validateInstance(url);
    const res = await this.client.get(target, {
      headers: { "user-agent": this.ua, accept: "application/rss+xml, application/xml, text/xml" },
      maxRedirects: 0,
    });
    if ([301, 302, 303, 307, 308].includes(res.status) && res.headers?.location && attempt < 3) {
      return this._fetchInstance(new URL(res.headers.location, target).toString(), attempt + 1);
    }
    return { status: res.status, ok: res.status >= 200 && res.status < 300, text: String(res.data ?? "") };
  }

  async searchExperimental({ q = "", query = "", instance = NITTER } = {}) {
    console.log("[XClient] Menjalankan 'search_experimental'...");
    try {
      const kw = String(q || query || "").trim();
      if (!kw) this._fail("INVALID_QUERY", "Search query is required");
      const base = this._validateInstance(instance);
      const { status, ok, text } = await this._fetchInstance(`${base}/search/rss?f=tweets&q=${encodeURIComponent(kw)}`);
      if (status === 429) this._fail("SEARCH_NOT_LIVE", "Nitter returned HTTP 429");
      if (!ok || !text.includes("<item>")) this._fail("SEARCH_NOT_LIVE", `Nitter returned HTTP ${status} without results`);
      return {
        status: true,
        result: this._snake({
          source: "nitter-experimental",
          sourceNote: "EKSPERIMENTAL pihak ketiga (instance Nitter sukarelawan); bukan search resmi X",
          instance: base,
          query: kw,
          results: this._rssItems(text),
        }),
      };
    } catch (e) {
      console.error("[XClient][ERR] search_experimental:", e.message);
      return { status: false, result: e.message };
    }
  }

  async oembed({ url = "", q = "", handle = "", user = "" } = {}) {
    console.log("[XClient] Menjalankan 'oembed'...");
    try {
      const text = String(url || q || handle || user || "").trim();
      if (!text) throw new Error("Parameter 'url' atau 'handle' wajib diisi.");
      const targetUrl = /status(?:es)?\/\d+/.test(text)
        ? `https://x.com/${this._parseHandle(text)}/status/${this._parseStatusId(text)}`
        : `https://x.com/${this._parseHandle(text)}`;
      const { status, ok, text: body } = await this._fetchText(
        `https://publish.x.com/oembed?omit_script=true&url=${encodeURIComponent(targetUrl)}`
      );
      let data = null;
      try {
        data = JSON.parse(body);
      } catch {
        data = null;
      }
      if (!ok || !data) this._fail("NOT_FOUND", `Official X oEmbed returned HTTP ${status}`);
      return {
        status: true,
        result: this._snake({
          source: "x-oembed",
          sourceNote: "oEmbed resmi X (tipis): tanpa metrics/media URL",
          url: this._str(data.url) || targetUrl,
          authorName: this._str(data.author_name),
          authorUrl: this._str(data.author_url),
          html: this._str(data.html),
          text: this._cleanText(data.html),
          providerName: this._str(data.provider_name),
          cacheAge: this._num(data.cache_age),
        }),
      };
    } catch (e) {
      console.error("[XClient][ERR] oembed:", e.message);
      return { status: false, result: e.message };
    }
  }

  async _probeSize(url) {
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      return { sizeBytes: null, contentType: null, httpStatus: null, probeSkipped: "invalid-url" };
    }
    if (parsed.protocol !== "https:" || !PROBE_HOSTS.has(parsed.hostname)) {
      return { sizeBytes: null, contentType: null, httpStatus: null, probeSkipped: "host-not-allowlisted" };
    }
    try {
      const res = await axios.get(parsed.toString(), {
        headers: { "user-agent": this.ua, range: "bytes=0-0" },
        responseType: "arraybuffer",
        maxRedirects: 0,
        timeout: 20_000,
        validateStatus: () => true,
      });
      if (res.status >= 300 && res.status < 400) {
        return { sizeBytes: null, contentType: null, httpStatus: res.status, probeSkipped: "redirect-not-followed" };
      }
      const range = res.headers["content-range"];
      const total = range?.match(/\/(\d+)$/)?.[1];
      return {
        sizeBytes: total ? Number(total) : this._num(res.headers["content-length"]),
        contentType: res.headers["content-type"] || null,
        httpStatus: res.status,
      };
    } catch {
      return { sizeBytes: null, contentType: null, httpStatus: null };
    }
  }

  async _mapLimit(items, limit, worker) {
    const results = new Array(items.length);
    let index = 0;
    await Promise.all(
      Array.from({ length: Math.min(limit, items.length) }, async () => {
        while (index < items.length) {
          const current = index++;
          results[current] = await worker(items[current], current);
        }
      })
    );
    return results;
  }

  _collectMedia(status, source, depth, out, notes) {
    if (!status || depth > 3) return;
    if (status.unavailable) {
      notes.push({ type: "unavailable", source, reason: status.reason || null });
      return;
    }
    const author = status.author
      ? { name: status.author.name, screenName: status.author.screenName, id: status.author.id }
      : null;
    for (const item of status.media || []) {
      out.push({ ...item, source, statusId: status.id, statusUrl: status.url, author });
    }
    if (status.externalMedia) {
      out.push({
        id: null,
        type: "external",
        typeName: "External Video",
        url: status.externalMedia.url,
        width: status.externalMedia.width,
        height: status.externalMedia.height,
        thumbnailUrl: status.externalMedia.thumbnailUrl,
        variants: [],
        streamUrl: null,
        downloadable: false,
        note: status.externalMedia.note,
        source,
        statusId: status.id,
        statusUrl: status.url,
        author,
      });
    }
    if (status.card?.imageUrl) {
      out.push({
        id: null,
        type: "photo",
        typeName: "Card Image",
        url: status.card.imageUrl,
        width: null,
        height: null,
        thumbnailUrl: null,
        altText: status.card.title,
        variants: [{ label: "Original", name: "orig", url: status.card.imageUrl }],
        streamUrl: null,
        card: status.card,
        source: source === "own" ? "card" : `${source}-card`,
        statusId: status.id,
        statusUrl: status.url,
        author,
      });
    }
    if (status.article?.coverUrl) {
      out.push({
        id: status.article.id,
        type: "photo",
        typeName: "Article Cover",
        url: this._photoVariant(status.article.coverUrl, "orig"),
        width: status.article.coverWidth,
        height: status.article.coverHeight,
        thumbnailUrl: null,
        altText: status.article.title,
        variants: [{ label: "Original", name: "orig", url: this._photoVariant(status.article.coverUrl, "orig") }],
        streamUrl: null,
        article: { id: status.article.id, title: status.article.title },
        source: source === "own" ? "article-cover" : `${source}-article-cover`,
        statusId: status.id,
        statusUrl: status.url,
        author,
      });
    }
    if (status.quote) {
      this._collectMedia(status.quote, source === "own" ? "quoted" : `${source}-quoted`, depth + 1, out, notes);
    }
  }

  _filenameFor(item, index) {
    const ext = item.type === "photo" ? item.url?.match(/\.(jpe?g|png|webp)(?:\?|$)/i)?.[1]?.toLowerCase() || "jpg" : "mp4";
    const prefix = item.source === "quoted" ? "quote-" : "";
    return `${prefix}${String(index + 1).padStart(2, "0")}-${item.statusId || "x"}-${item.id || item.type}.${
      ext === "jpeg" ? "jpg" : ext
    }`;
  }

  async downloadAll({
    url = "",
    id = "",
    q = "",
    thread = false,
    replies = false,
    article_embeds = false,
    article_embed_limit = 10,
    probe_sizes = true,
    lang = "",
    captions = false,
  } = {}) {
    console.log("[XClient] Menjalankan 'download_all'...");
    try {
      const sid = this._parseStatusId(url || id || q);
      const includeThread = this._parseBool(thread, false);
      const includeReplies = this._parseBool(replies, false);
      const expandEmbeds = this._parseBool(article_embeds, false);
      const shouldProbe = this._parseBool(probe_sizes, true);

      const notes = [];
      let statuses = [];
      let root = null;
      let source = "fxtwitter";
      let sourceNote =
        "Discovery media pihak ketiga (FxTwitter/FxEmbed); file di pbs.twimg.com/video.twimg.com resmi dan bisa diunduh tanpa login";

      if (includeReplies) {
        const res = await this.conversation({ id: sid, count: 100, lang });
        if (!res.status) return res;
        source = res.result.source;
        sourceNote = res.result.source_note;
        const data = await this._fx(`/2/conversation/${sid}${this._query({ count: 100, lang })}`);
        root = this._cleanStatus(data.status);
        const threadArr = (data.thread || []).map((s) => this._cleanStatus(s));
        const repliesArr = (data.replies || []).map((s) => this._cleanStatus(s));
        statuses = [...(threadArr.length ? threadArr : [root]), ...repliesArr];
        notes.push({ type: "replies-included", count: repliesArr.length });
      } else if (includeThread) {
        const data = await this._fx(`/2/thread/${sid}${this._query({ lang })}`);
        root = this._cleanStatus(data.status);
        const threadArr = (data.thread || []).map((s) => this._cleanStatus(s));
        statuses = threadArr.length ? threadArr : [root];
      } else {
        const res = await this.detail({ id: sid, lang, captions });
        if (!res.status) return res;
        source = res.result.source;
        if (source === "vxtwitter") {
          sourceNote = "Discovery media pihak ketiga (VxTwitter fallback); file CDN twimg resmi";
          const vxRaw = await this._detailVx(sid);
          root = vxRaw.status;
        } else {
          const data = await this._fx(`/2/status/${sid}${this._query({ lang, captions: this._parseBool(captions, false) })}`);
          root = this._cleanStatus(data.status || data.tweet || data);
        }
        statuses = [root];
      }

      const rawItems = [];
      for (const st of statuses) {
        this._collectMedia(st, includeThread || includeReplies ? "thread" : "own", 0, rawItems, notes);
      }

      const embeddedIds = [...new Set(statuses.flatMap((s) => s?.article?.embeddedTweetIds || []))];
      if (embeddedIds.length && !expandEmbeds) {
        notes.push({ type: "article-embeds-not-expanded", count: embeddedIds.length, embeddedTweetIds: embeddedIds });
      }
      if (embeddedIds.length && expandEmbeds) {
        const limited = embeddedIds.slice(0, this._clampCount(article_embed_limit, 10, 1, 50));
        for (const embedId of limited) {
          try {
            const data = await this._fx(`/2/status/${embedId}${this._query({ lang })}`);
            this._collectMedia(this._cleanStatus(data.status || data.tweet || data), "article-embed", 0, rawItems, notes);
          } catch (error) {
            notes.push({ type: "article-embed-unavailable", statusId: embedId, reason: error.message });
          }
        }
      }

      const seen = new Set();
      const items = rawItems
        .filter((item) => {
          const key = item.id || item.url;
          if (!key || seen.has(key)) return false;
          seen.add(key);
          return true;
        })
        .map((item, index) => ({
          ...item,
          downloadable: item.downloadable !== false && Boolean(item.url),
          filename: this._filenameFor(item, index),
        }));

      if (shouldProbe) {
        const targets = [];
        for (const item of items) {
          if (!item.downloadable) continue;
          if (item.variants?.length) {
            for (const variant of item.variants) targets.push(variant);
          } else if (item.url) {
            targets.push(item);
          }
        }
        await this._mapLimit(targets, 6, async (target) => Object.assign(target, await this._probeSize(target.url)));
        for (const item of items) {
          const best = item.variants?.[0];
          item.sizeBytes = best?.sizeBytes ?? item.sizeBytes ?? null;
          item.contentType = best?.contentType ?? item.contentType ?? null;
        }
      }

      return {
        status: true,
        result: this._snake({
          source,
          sourceNote,
          status: root,
          statusCount: statuses.length,
          mediaCount: items.length,
          downloadableCount: items.filter((i) => i.downloadable).length,
          items,
          notes,
        }),
      };
    } catch (e) {
      console.error("[XClient][ERR] download_all:", e.message);
      return { status: false, result: e.message };
    }
  }

  download(params = {}) {
    return this.downloadAll({ ...params, thread: false, replies: false });
  }

  capabilities() {
    return {
      status: true,
      result: this._snake({
        source: "x-module",
        live: [
          "stalk", "about", "followers", "following", "media_timeline", "articles",
          "detail", "thread", "conversation", "reposters", "download", "download_all",
          "trends", "oembed", "meta",
        ],
        flaky: ["timeline", "rss", "media_timeline", "followers", "following", "trends"],
        notLive: ["search", "search_users", "typeahead", "quotes", "likes"],
        experimental: ["search_experimental"],
      }),
    };
  }
}

export default {
  name: "x",
  aliases: ["/api/downloader/fxtwitter","/api/downloader/twitter","/api/downloader/x","/api/downloader/x_stalker"],
  description: "X (Twitter) Stalker, Post Detail, Trends & All-Media Downloader (fxtwitter / vxtwitter / x.com)",
  category: "download",
  example: "/api/download/x?action=stalk&q=NASA",
  required: ["action"],
  options: {
    action: [
      "stalk",
      "about",
      "followers",
      "following",
      "timeline",
      "media",
      "articles",
      "detail",
      "thread",
      "conversation",
      "reposters",
      "quotes",
      "download",
      "download_all",
      "trends",
      "search",
      "search_users",
      "typeahead",
      "search_experimental",
      "rss",
      "meta",
      "oembed",
      "resolve_id",
      "capabilities",
    ],
  },
  methods: ["GET", "POST"],
  path: "/api/download/x",
  async execute({ action, req, res, ...params }) {
    const valid = [
      "stalk",
      "about",
      "followers",
      "following",
      "timeline",
      "media",
      "articles",
      "detail",
      "thread",
      "conversation",
      "reposters",
      "quotes",
      "download",
      "download_all",
      "trends",
      "search",
      "search_users",
      "typeahead",
      "search_experimental",
      "rss",
      "meta",
      "oembed",
      "resolve_id",
      "capabilities",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new XClient();
    try {
      let response;
      switch (action) {
        case "stalk":
          response = await api.stalk(params);
          break;
        case "about":
          response = await api.about(params);
          break;
        case "followers":
          response = await api.followers(params);
          break;
        case "following":
          response = await api.following(params);
          break;
        case "timeline":
          response = await api.timeline(params);
          break;
        case "media":
        case "media_timeline":
          response = await api.mediaTimeline(params);
          break;
        case "articles":
          response = await api.articles(params);
          break;
        case "detail":
          response = await api.detail(params);
          break;
        case "thread":
          response = await api.thread(params);
          break;
        case "conversation":
          response = await api.conversation(params);
          break;
        case "reposters":
          response = await api.reposters(params);
          break;
        case "quotes":
          response = await api.quotes(params);
          break;
        case "download":
          response = await api.download(params);
          break;
        case "download_all":
          response = await api.downloadAll(params);
          break;
        case "trends":
          response = await api.trends(params);
          break;
        case "search":
          response = await api.search(params);
          break;
        case "search_users":
          response = await api.searchUsers(params);
          break;
        case "typeahead":
          response = await api.typeahead(params);
          break;
        case "search_experimental":
          response = await api.searchExperimental(params);
          break;
        case "rss":
          response = await api.rss(params);
          break;
        case "meta":
          response = await api.meta(params);
          break;
        case "oembed":
          response = await api.oembed(params);
          break;
        case "resolve_id":
          response = await api.resolveId(params);
          break;
        case "capabilities":
          response = api.capabilities();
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