import axios from "axios";

const BASE = "https://www.justwatch.com";
const GQL = "https://apis.justwatch.com/graphql";
const IMG = "https://images.justwatch.com";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36";

const TYPE_NAMES = {
  MOVIE: "Movie",
  SHOW: "TV Show",
  SHOW_SEASON: "Season",
  SHOW_EPISODE: "Episode",
  PERSON: "Person",
};

const MONETIZATION_NAMES = {
  FLATRATE: "Subscription",
  FREE: "Free",
  ADS: "Free with Ads",
  FAST: "Free Live Channel",
  RENT: "Rent",
  BUY: "Buy",
  CINEMA: "Cinema",
};

const PRESENTATION_NAMES = {
  SD: "SD",
  HD: "HD",
  _4K: "4K",
  DVD: "DVD",
  CANVAS: "Cinema",
};

const SORTS = [
  "POPULAR",
  "TRENDING",
  "RELEASE_YEAR",
  "ALPHABETICAL",
  "IMDB_SCORE",
  "TMDB_POPULARITY",
  "RUNTIME",
  "RANDOM",
];

const LANGUAGE_NAMES = {
  ar: "Arabic", az: "Azerbaijani", be: "Belarusian", bs: "Bosnian", bg: "Bulgarian",
  ca: "Catalan", cs: "Czech", de: "German", el: "Greek", en: "English", et: "Estonian",
  fi: "Finnish", fr: "French", he: "Hebrew", hr: "Croatian", hu: "Hungarian", is: "Icelandic",
  it: "Italian", ja: "Japanese", ko: "Korean", lv: "Latvian", lt: "Lithuanian",
  mk: "Macedonian", mt: "Maltese", pl: "Polish", pt: "Portuguese", ro: "Romanian",
  ru: "Russian", sk: "Slovak", sl: "Slovenian", es: "Spanish", sq: "Albanian",
  sr: "Serbian", sw: "Swahili", sv: "Swedish", tr: "Turkish", uk: "Ukrainian",
  ur: "Urdu", zh: "Chinese", "es-419": "Spanish (Latin America)",
  "fr-CA": "French (Canada)", "pt-BR": "Portuguese (Brazil)",
};

const FILTER_KEYS = [
  "objectTypes", "packages", "monetizationTypes", "presentationTypes", "genres",
  "excludeGenres", "subgenres", "ageCertifications", "productionCountries",
  "excludeProductionCountries", "releaseYear", "imdbScore", "tomatoMeter",
  "runtime", "searchQuery", "personId", "personRole", "includeTitlesWithoutUrl", "tags",
];

const SCORING =
  "scoring { imdbScore imdbVotes tmdbScore tmdbPopularity tomatoMeter tomatoScore tomatoRating jwRating hideJWRating bestRating { provider value } }";
const GENRES_FRAG = "genres { shortName technicalName translation(language: $language) slug(language: $language) }";
const EXTERNAL = "externalIds { imdbId tmdbId }";
const CARD_CONTENT = `title originalTitle fullPath originalReleaseYear originalReleaseDate shortDescription runtime posterUrl posterBlurHash isReleased ageCertification productionCountries ${GENRES_FRAG} ${EXTERNAL} ${SCORING}`;
const SEASON_CONTENT = `title fullPath seasonNumber originalReleaseYear originalReleaseDate shortDescription runtime posterUrl posterBlurHash isReleased ${GENRES_FRAG} ${EXTERNAL} ${SCORING}`;
const EPISODE_CONTENT = "title episodeNumber seasonNumber originalReleaseYear originalReleaseDate shortDescription runtime";
const CREDITS = "credits { role name characterName personId }";
const OFFER =
  "id monetizationType presentationType retailPrice(language: $language) retailPriceValue lastChangeRetailPriceValue currency standardWebURL preAffiliatedStandardWebURL streamUrl streamUrlExternalPlayer country availableTo dateCreated newElementCount package { id packageId clearName shortName technicalName slug monetizationTypes icon(profile: S100, format: PNG) iconWide(profile: S160, format: PNG) }";

const providerCache = new Map();

class JustWatch {
  constructor() {
    this.base = BASE;
    this.gqlUrl = GQL;
    this.imgBase = IMG;
    this.ua = UA;
    this.client = axios.create({
      baseURL: this.gqlUrl,
      timeout: 25_000,
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        "user-agent": this.ua,
        origin: this.base,
        referer: `${this.base}/`,
      },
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

  _parseList(val) {
    if (!val) return undefined;
    if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
    if (typeof val === "string") {
      const t = val.trim();
      if (t.startsWith("[")) {
        try {
          const arr = JSON.parse(t);
          if (Array.isArray(arr)) return arr.map((v) => String(v).trim()).filter(Boolean);
        } catch {}
      }
      return t
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean);
    }
    return undefined;
  }

  _parseJson(val) {
    if (typeof val !== "string") return val;
    const t = val.trim();
    if (t.startsWith("{") || t.startsWith("[")) {
      try {
        return JSON.parse(t);
      } catch {}
    }
    return val;
  }

  async _gql(query, variables = {}) {
    const res = await this.client.post("", { query, variables });
    const json = res.data && typeof res.data === "object" ? res.data : null;
    if (!json) {
      throw new Error(`GraphQL HTTP ${res.status} with non-JSON body`);
    }
    if (json.errors?.length) {
      throw new Error(json.errors.map((e) => e.message).join("; "));
    }
    return json.data;
  }

  _img(template, profile = "s332", format = "jpg") {
    return template ? `${this.imgBase}${String(template).replace("{profile}", profile).replace("{format}", format)}` : null;
  }

  _countryOf(opts = {}, fallback = "ID") {
    const country = String(opts.country || fallback).trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(country)) {
      throw new Error(`Parameter 'country' harus kode 2 huruf (misal ID, US, CA), diterima: ${opts.country}`);
    }
    return country;
  }

  _languageOf(opts = {}) {
    return String(opts.language || opts.lang || "en").trim();
  }

  _firstOf(opts = {}, def = 40) {
    return Math.min(100, Math.max(1, Number(opts.first || opts.limit || def) || def));
  }

  _cleanScoring(s) {
    return s
      ? {
          imdbScore: s.imdbScore ?? null,
          imdbVotes: s.imdbVotes ?? null,
          tmdbScore: s.tmdbScore ?? null,
          tmdbPopularity: s.tmdbPopularity ?? null,
          tomatoMeter: s.tomatoMeter ?? null,
          tomatoScore: s.tomatoScore ?? null,
          tomatoRating: s.tomatoRating ?? null,
          jwRating: s.jwRating ?? null,
          hideJwRating: !!s.hideJWRating,
          bestRating: s.bestRating || null,
        }
      : null;
  }

  _cleanGenre(g) {
    return {
      shortName: g.shortName,
      name: g.translation || g.technicalName || g.shortName,
      technicalName: g.technicalName || null,
      slug: g.slug || null,
    };
  }

  _cleanCredit(c) {
    return {
      role: c.role,
      roleName: c.role === "ACTOR" ? "Actor" : c.role === "DIRECTOR" ? "Director" : c.role === "GUEST_ACTOR" ? "Guest Actor" : c.role,
      name: c.name,
      characterName: c.characterName || null,
      personId: c.personId ? `tp${c.personId}` : null,
      personObjectId: c.personId ?? null,
    };
  }

  _cleanOffer(o) {
    return {
      id: o.id,
      monetizationType: o.monetizationType,
      monetizationName: MONETIZATION_NAMES[o.monetizationType] || o.monetizationType,
      presentationType: o.presentationType,
      presentationName: PRESENTATION_NAMES[o.presentationType] || o.presentationType,
      price: o.retailPrice || null,
      priceValue: o.retailPriceValue ?? null,
      lastChangePriceValue: o.lastChangeRetailPriceValue ?? null,
      currency: o.currency || null,
      url: o.standardWebURL || null,
      preAffiliatedUrl: o.preAffiliatedStandardWebURL || null,
      streamUrl: o.streamUrl || null,
      streamUrlExternalPlayer: o.streamUrlExternalPlayer || null,
      country: o.country || null,
      availableTo: o.availableTo || null,
      dateCreated: o.dateCreated || null,
      newElementCount: o.newElementCount ?? null,
      provider: o.package
        ? {
            name: o.package.clearName,
            shortName: o.package.shortName,
            packageId: o.package.packageId,
            technicalName: o.package.technicalName,
            slug: o.package.slug || null,
            monetizationTypes: o.package.monetizationTypes || [],
            icon: this._img(o.package.icon, "s100", "png"),
            iconWide: this._img(o.package.iconWide, "s160", "png"),
          }
        : null,
    };
  }

  _cleanCard(node) {
    const c = node.content || {};
    return {
      id: node.id,
      objectId: node.objectId ?? null,
      objectType: node.objectType,
      typeName: TYPE_NAMES[node.objectType] || node.objectType,
      title: c.title || null,
      originalTitle: c.originalTitle || null,
      year: c.originalReleaseYear ?? null,
      releaseDate: c.originalReleaseDate || null,
      runtimeMinutes: c.runtime ?? null,
      shortDescription: c.shortDescription || null,
      fullPath: c.fullPath || null,
      url: c.fullPath ? this.base + c.fullPath : null,
      poster: this._img(c.posterUrl),
      posterLarge: this._img(c.posterUrl, "s718"),
      posterBlurHash: c.posterBlurHash || null,
      isReleased: c.isReleased ?? null,
      ageCertification: c.ageCertification || null,
      productionCountries: c.productionCountries || null,
      seasonNumber: c.seasonNumber ?? null,
      episodeNumber: c.episodeNumber ?? null,
      totalEpisodeCount: node.totalEpisodeCount ?? null,
      genres: (c.genres || []).map((g) => this._cleanGenre(g)),
      externalIds: c.externalIds
        ? { imdbId: c.externalIds.imdbId || null, tmdbId: c.externalIds.tmdbId || null }
        : null,
      scoring: this._cleanScoring(c.scoring),
      ...(node.offers ? { offers: node.offers.map((o) => this._cleanOffer(o)) } : {}),
    };
  }

  _cleanPerson(node) {
    return {
      id: node.id,
      objectId: node.objectId ?? null,
      objectType: "PERSON",
      typeName: "Person",
      name: node.content?.fullName || null,
      dateOfBirth: node.content?.dateOfBirth || null,
      biography: node.content?.shortDescription || null,
    };
  }

  _offerArg(opts = {}) {
    const parts = [];
    const monTypes = this._parseList(opts.offerMonetizationTypes || opts.offer_monetization_types);
    const pkgs = this._parseList(opts.offerPackages || opts.offer_packages);
    if (monTypes?.length) {
      parts.push(`monetizationTypes: [${monTypes.map((v) => String(v).replace(/[^A-Z_]/g, "")).join(", ")}]`);
    }
    if (pkgs?.length) {
      parts.push(`packages: [${pkgs.map((v) => JSON.stringify(String(v))).join(", ")}]`);
    }
    if (this._parseBool(opts.bestOnly ?? opts.best_only, false)) {
      parts.push("bestOnly: true");
    }
    return parts.length ? `, filter: { ${parts.join(", ")} }` : "";
  }

  _cardNode(kind, opts = {}) {
    const withOffers = this._parseBool(opts.withOffers ?? opts.with_offers, false);
    const offers = withOffers ? ` offers(country: $country, platform: WEB${this._offerArg(opts)}) { ${OFFER} }` : "";
    const movie = `... on Movie {${offers} content(country: $country, language: $language) { ${CARD_CONTENT} } }`;
    const show = `... on Show {${offers} content(country: $country, language: $language) { ${CARD_CONTENT} } }`;
    const season = `... on Season { totalEpisodeCount${offers} content(country: $country, language: $language) { ${SEASON_CONTENT} } }`;
    return `id objectId objectType __typename ${kind === "movieSeason" ? `${movie} ${season}` : `${movie} ${show}`}`;
  }

  _filterOf(opts = {}) {
    const baseFilter = this._parseJson(opts.filter) || {};
    if (opts.excludeIrrelevantTitles || opts.exclude_irrelevant_titles || baseFilter.excludeIrrelevantTitles) {
      throw new Error("excludeIrrelevantTitles membutuhkan akun login (auth-gated).");
    }
    const filter = { ...(typeof baseFilter === "object" ? baseFilter : {}) };
    const snakeToCamel = {
      object_types: "objectTypes",
      monetization_types: "monetizationTypes",
      presentation_types: "presentationTypes",
      exclude_genres: "excludeGenres",
      age_certifications: "ageCertifications",
      production_countries: "productionCountries",
      exclude_production_countries: "excludeProductionCountries",
      release_year: "releaseYear",
      imdb_score: "imdbScore",
      tomato_meter: "tomatoMeter",
      search_query: "searchQuery",
      person_id: "personId",
      person_role: "personRole",
      include_titles_without_url: "includeTitlesWithoutUrl",
    };

    for (const [sk, ck] of Object.entries(snakeToCamel)) {
      if (opts[sk] !== undefined && opts[ck] === undefined) opts[ck] = opts[sk];
    }

    for (const key of FILTER_KEYS) {
      if (opts[key] !== undefined && opts[key] !== "") {
        const val = this._parseJson(opts[key]);
        if (["objectTypes", "packages", "monetizationTypes", "presentationTypes", "genres", "excludeGenres", "subgenres", "ageCertifications", "productionCountries", "excludeProductionCountries", "tags"].includes(key)) {
          filter[key] = this._parseList(val);
        } else {
          filter[key] = val;
        }
      }
    }

    if ((opts.objectType || opts.object_type) && !filter.objectTypes) {
      filter.objectTypes = [String(opts.objectType || opts.object_type).toUpperCase()];
    }
    if ((opts.package || opts.provider) && !filter.packages) {
      filter.packages = this._parseList(opts.package || opts.provider);
    }
    if (opts.providers && !filter.packages) {
      filter.packages = this._parseList(opts.providers);
    }
    if (opts.genre && !filter.genres) {
      filter.genres = this._parseList(opts.genre);
    }
    return filter;
  }

  _connection(data, country, language, extra = {}) {
    return {
      country,
      language,
      ...extra,
      totalCount: data.totalCount,
      pageInfo: data.pageInfo || null,
      items: (data.edges || []).map((e) => ({
        cursor: e.cursor || null,
        ...this._cleanCard(e.node),
        ...(e.streamingChartInfo ? { chart: e.streamingChartInfo } : {}),
      })),
    };
  }

  async _resolveId(ref) {
    const value = String(ref || "").trim();
    if (/^(tm|ts|tss|tse|tp)\d+$/.test(value)) return value;
    const urlPath = value.startsWith("http") ? new URL(value).pathname : value.startsWith("/") ? value : null;
    if (!urlPath) throw new Error(`Expected tm/ts/tss/tse/tp id atau JustWatch path/URL, diterima: ${ref}`);
    const data = await this._gql(
      "query($fullPath: String!) { url(fullPath: $fullPath) { heading1 metaDescription node { id __typename } } }",
      { fullPath: urlPath }
    );
    if (!data.url?.node?.id) throw new Error(`Title JustWatch tidak ditemukan di ${urlPath}`);
    return data.url.node.id;
  }

  async _packagesRaw(country, platform, includeAddons, language) {
    const key = `${country}|${platform}|${includeAddons}|${language}`;
    if (!providerCache.has(key)) {
      const query = `query($country: Country!, $language: Language!, $platform: Platform!, $includeAddons: Boolean) { packages(country: $country, platform: $platform, includeAddons: $includeAddons) { id packageId clearName technicalName shortName slug monetizationTypes icon(profile: S100, format: PNG) iconWide(profile: S160, format: PNG) hasTitles(country: $country, platform: $platform) addonParent(country: $country, platform: $platform) { shortName clearName } addons(country: $country, platform: $platform) { shortName clearName monetizationTypes } planOffers(country: $country, platform: $platform) { title currency presentationType retailPrice(language: $language) } } }`;
      const data = await this._gql(query, { country, language, platform, includeAddons });
      providerCache.set(key, data.packages || []);
    }
    return providerCache.get(key);
  }

  _cleanPackage(p) {
    return {
      name: p.clearName,
      shortName: p.shortName,
      packageId: p.packageId,
      technicalName: p.technicalName,
      slug: p.slug || null,
      monetizationTypes: p.monetizationTypes || [],
      monetizationNames: (p.monetizationTypes || []).map((t) => MONETIZATION_NAMES[t] || t),
      hasTitles: !!p.hasTitles,
      icon: this._img(p.icon, "s100", "png"),
      iconWide: this._img(p.iconWide, "s160", "png"),
      addonParent: p.addonParent ? { name: p.addonParent.clearName, shortName: p.addonParent.shortName } : null,
      addons: (p.addons || []).map((a) => ({
        name: a.clearName,
        shortName: a.shortName,
        monetizationTypes: a.monetizationTypes || [],
      })),
      plans: (p.planOffers || []).map((o) => ({
        title: o.title || null,
        price: o.retailPrice || null,
        currency: o.currency || null,
        presentationType: o.presentationType || null,
      })),
    };
  }

  _slimPackage(p) {
    return {
      name: p.name,
      shortName: p.shortName,
      packageId: p.packageId,
      slug: p.slug,
      monetizationTypes: p.monetizationTypes,
      monetizationNames: p.monetizationNames,
      hasTitles: p.hasTitles,
      icon: p.icon,
    };
  }

  appInfo() {
    return {
      status: true,
      result: this._snake({
        name: "JustWatch",
        base: this.base,
        graphql: this.gqlUrl,
        images: this.imgBase,
        accountsCreated: 0,
        auth: "anonymous catalog GraphQL, no cookie/token/secret",
      }),
    };
  }

  async _popularQuery(opts = {}, defaultSort = "POPULAR") {
    const country = this._countryOf(opts);
    const language = this._languageOf(opts);
    const sortBy = String(opts.sortBy || opts.sort_by || defaultSort).toUpperCase();
    if (!SORTS.includes(sortBy)) {
      throw new Error(`sort_by harus salah satu dari: ${SORTS.join(", ")}`);
    }
    const query = `query($country: Country!, $language: Language!, $filter: TitleFilter, $first: Int!, $after: String, $offset: Int, $sortBy: PopularTitlesSorting!, $sortRandomSeed: Int!) { popularTitles(country: $country, language: $language, filter: $filter, first: $first, after: $after, offset: $offset, sortBy: $sortBy, sortRandomSeed: $sortRandomSeed) { totalCount pageInfo { startCursor endCursor hasNextPage hasPreviousPage } edges { cursor node { ${this._cardNode("movieShow", opts)} } } } }`;
    const variables = {
      country,
      language,
      filter: this._filterOf(opts),
      first: this._firstOf(opts),
      after: opts.after || "",
      offset: opts.offset !== undefined && opts.offset !== "" ? Number(opts.offset) : null,
      sortBy,
      sortRandomSeed: Number(opts.sortRandomSeed ?? opts.sort_random_seed ?? 0) || 0,
    };
    const data = await this._gql(query, variables);
    return this._connection(data.popularTitles, country, language, { sortBy });
  }

  async catalog(opts = {}) {
    console.log("[JustWatch] Menjalankan 'catalog'...");
    try {
      return { status: true, result: this._snake(await this._popularQuery(opts, "POPULAR")) };
    } catch (e) {
      console.error("[JustWatch][ERR] catalog:", e.message);
      return { status: false, result: e.message };
    }
  }

  popular(opts = {}) {
    return this.catalog({ ...opts, sortBy: "POPULAR" });
  }

  trending(opts = {}) {
    return this.catalog({ ...opts, sortBy: "TRENDING" });
  }

  async search({ q = "", query = "", ...opts } = {}) {
    console.log("[JustWatch] Menjalankan 'search'...");
    try {
      const kw = String(q || query || "").trim();
      if (!kw) throw new Error("Parameter 'q' (atau 'query') wajib diisi.");
      const country = this._countryOf(opts);
      const language = this._languageOf(opts);
      const filter = {
        ...this._filterOf(opts),
        searchQuery: kw,
        includeTitlesWithoutUrl: this._parseBool(opts.includeTitlesWithoutUrl ?? opts.include_titles_without_url, false),
      };
      const gqlQuery = `query($country: Country!, $language: Language!, $filter: TitleFilter, $first: Int!, $after: String, $sortBy: PopularTitlesSorting!, $sortRandomSeed: Int!, $source: String!) { searchTitles(country: $country, filter: $filter, first: $first, after: $after, sortBy: $sortBy, sortRandomSeed: $sortRandomSeed, source: $source) { totalCount pageInfo { startCursor endCursor hasNextPage hasPreviousPage } edges { cursor node { ${this._cardNode("movieShow", opts)} } } } }`;
      const data = await this._gql(gqlQuery, {
        country,
        language,
        filter,
        first: this._firstOf(opts),
        after: opts.after || "",
        sortBy: String(opts.sortBy || opts.sort_by || "POPULAR").toUpperCase(),
        sortRandomSeed: 0,
        source: "SearchPage",
      });
      return {
        status: true,
        result: this._snake(this._connection(data.searchTitles, country, language, { query: kw })),
      };
    } catch (e) {
      console.error("[JustWatch][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async resolveUrl({ url = "", path = "", ref = "" } = {}) {
    console.log("[JustWatch] Menjalankan 'resolve_url'...");
    try {
      const input = String(url || path || ref || "").trim();
      if (!input) throw new Error("Parameter 'url' atau 'path' wajib diisi.");
      const resolvedPath = input.startsWith("http") ? new URL(input).pathname : input;
      const id = await this._resolveId(input);
      return { status: true, result: { path: resolvedPath, id } };
    } catch (e) {
      console.error("[JustWatch][ERR] resolve_url:", e.message);
      return { status: false, result: e.message };
    }
  }

  async detail({ id = "", url = "", path = "", ref = "", q = "", ...opts } = {}) {
    console.log("[JustWatch] Menjalankan 'detail'...");
    try {
      const target = ref || id || url || path || q;
      if (!target) throw new Error("Parameter 'id' (tm/ts/tss/tse) atau 'url' wajib diisi.");
      const resolvedId = await this._resolveId(target);
      if (resolvedId.startsWith("tp")) return this.person({ id: resolvedId, ...opts });

      const country = this._countryOf(opts);
      const language = this._languageOf(opts);
      const similarLimit = Number(opts.similarLimit ?? opts.similar_limit ?? 12) || 12;

      const detailContent = `${CARD_CONTENT} backdrops { backdropUrl } clips { provider externalId sourceUrl name } interactions { likelistAdditions dislikelistAdditions votesNumber } ${CREDITS}`;
      const seasonContent = `${SEASON_CONTENT} backdrops { backdropUrl } interactions { likelistAdditions dislikelistAdditions votesNumber } ${CREDITS}`;

      const query = `query($id: ID!, $country: Country!, $language: Language!) { node(id: $id) { id __typename ... on Movie { objectId objectType popularityRank(country: $country) { rank trend trendDifference } recommendedByCount offerCount(country: $country, platform: WEB) watchNowOffer(country: $country, platform: WEB) { ${OFFER} } similarTitles(country: $country, limit: ${similarLimit}) { ${this._cardNode("movieShow")} } offers(country: $country, platform: WEB) { ${OFFER} } content(country: $country, language: $language) { ${detailContent} } } ... on Show { objectId objectType totalSeasonCount popularityRank(country: $country) { rank trend trendDifference } recommendedByCount offerCount(country: $country, platform: WEB) watchNowOffer(country: $country, platform: WEB) { ${OFFER} } similarTitles(country: $country, limit: ${similarLimit}) { ${this._cardNode("movieShow")} } seasons { id objectId objectType totalEpisodeCount content(country: $country, language: $language) { title fullPath seasonNumber originalReleaseYear posterUrl } } offers(country: $country, platform: WEB) { ${OFFER} } content(country: $country, language: $language) { ${detailContent} } } ... on Season { objectId objectType totalEpisodeCount show { id } episodes { id objectId objectType content(country: $country, language: $language) { ${EPISODE_CONTENT} } } offers(country: $country, platform: WEB) { ${OFFER} } content(country: $country, language: $language) { ${seasonContent} } } ... on Episode { objectId objectType season { id } show { id } offers(country: $country, platform: WEB) { ${OFFER} } content(country: $country, language: $language) { ${EPISODE_CONTENT} ${CREDITS} } } } }`;

      const data = await this._gql(query, { id: resolvedId, country, language });
      const node = data.node;
      if (!node?.content) throw new Error(`Title JustWatch tidak ditemukan: ${resolvedId}`);

      const c = node.content;
      return {
        status: true,
        result: this._snake({
          ...this._cleanCard(node),
          country,
          language,
          backdrops: (c.backdrops || []).map((b) => this._img(b.backdropUrl, "s1920")),
          backdropsWebp: (c.backdrops || []).map((b) => this._img(b.backdropUrl, "s1440", "webp")),
          clips: c.clips || [],
          interactions: c.interactions || null,
          credits: (c.credits || []).map((cr) => this._cleanCredit(cr)),
          popularityRank: node.popularityRank || null,
          recommendedByCount: node.recommendedByCount ?? null,
          offerCount: node.offerCount ?? null,
          watchNowOffer: node.watchNowOffer ? this._cleanOffer(node.watchNowOffer) : null,
          totalSeasonCount: node.totalSeasonCount ?? null,
          seasons: node.seasons
            ? node.seasons.map((s) => ({
                id: s.id,
                objectId: s.objectId,
                objectType: s.objectType,
                typeName: "Season",
                title: s.content?.title || null,
                seasonNumber: s.content?.seasonNumber ?? null,
                year: s.content?.originalReleaseYear ?? null,
                totalEpisodeCount: s.totalEpisodeCount ?? null,
                fullPath: s.content?.fullPath || null,
                url: s.content?.fullPath ? this.base + s.content.fullPath : null,
                poster: this._img(s.content?.posterUrl),
              }))
            : undefined,
          episodes: node.episodes ? node.episodes.map((e) => this._cleanCard(e)) : undefined,
          showId: node.show?.id || null,
          seasonId: node.season?.id || null,
          similar: node.similarTitles ? node.similarTitles.map((s) => this._cleanCard(s)) : undefined,
        }),
      };
    } catch (e) {
      console.error("[JustWatch][ERR] detail:", e.message);
      return { status: false, result: e.message };
    }
  }

  async offers({ id = "", url = "", path = "", ref = "", q = "", ...opts } = {}) {
    console.log("[JustWatch] Menjalankan 'offers'...");
    try {
      const target = ref || id || url || path || q;
      if (!target) throw new Error("Parameter 'id' atau 'url' wajib diisi.");
      const resolvedId = await this._resolveId(target);
      const language = this._languageOf(opts);
      const countryList = this._parseList(opts.countries) || [opts.country || "ID"];
      const countries = countryList.map((c) => this._countryOf({ country: c }));

      const aliases = countries
        .map((c, i) => `c${i}: offers(country: "${c}", platform: WEB${this._offerArg(opts)}) { ${OFFER} }`)
        .join(" ");
      const query = `query($id: ID!, $country: Country!, $language: Language!) { node(id: $id) { id __typename ... on Movie { objectId objectType content(country: $country, language: $language) { title fullPath } ${aliases} } ... on Show { objectId objectType content(country: $country, language: $language) { title fullPath } ${aliases} } ... on Season { objectId objectType content(country: $country, language: $language) { title fullPath } ${aliases} } ... on Episode { objectId objectType content(country: $country, language: $language) { title } ${aliases} } } }`;

      const data = await this._gql(query, { id: resolvedId, country: countries[0], language });
      const node = data.node;
      if (!node?.content) throw new Error(`Title JustWatch tidak ditemukan: ${resolvedId}`);

      return {
        status: true,
        result: this._snake({
          id: resolvedId,
          objectId: node.objectId,
          objectType: node.objectType,
          typeName: TYPE_NAMES[node.objectType] || node.objectType,
          title: node.content.title || null,
          fullPath: node.content.fullPath || null,
          url: node.content.fullPath ? this.base + node.content.fullPath : null,
          offersByCountry: Object.fromEntries(
            countries.map((c, i) => [c, (node[`c${i}`] || []).map((o) => this._cleanOffer(o))])
          ),
        }),
      };
    } catch (e) {
      console.error("[JustWatch][ERR] offers:", e.message);
      return { status: false, result: e.message };
    }
  }

  async providers(opts = {}) {
    console.log("[JustWatch] Menjalankan 'providers'...");
    try {
      const country = this._countryOf(opts, "CA");
      const language = this._languageOf(opts);
      const platform = String(opts.platform || "WEB").toUpperCase();
      const includeAddons = this._parseBool(opts.includeAddons ?? opts.include_addons, false);

      const raw = await this._packagesRaw(country, platform, includeAddons, language);
      if (!raw.length) throw new Error(`Tidak ada provider JustWatch untuk negara ${country}.`);

      let items = raw.map((p) => this._cleanPackage(p));
      const total = items.length;
      const withTitles = items.filter((p) => p.hasTitles).length;
      if (this._parseBool(opts.hasTitlesOnly ?? opts.has_titles_only, false)) {
        items = items.filter((p) => p.hasTitles);
      }
      if (opts.monetization) {
        items = items.filter((p) => p.monetizationTypes.includes(String(opts.monetization).toUpperCase()));
      }

      return {
        status: true,
        result: this._snake({
          country,
          platform,
          includeAddons,
          total,
          withTitles,
          returned: items.length,
          providers: items,
        }),
      };
    } catch (e) {
      console.error("[JustWatch][ERR] providers:", e.message);
      return { status: false, result: e.message };
    }
  }

  async freeProviders(opts = {}) {
    console.log("[JustWatch] Menjalankan 'free_providers'...");
    try {
      const country = this._countryOf(opts, "CA");
      const provRes = await this.providers({ ...opts, country });
      if (!provRes.status) return provRes;

      const all = provRes.result.providers;
      const hasTitlesOnly = this._parseBool(opts.hasTitlesOnly ?? opts.has_titles_only, true);
      const pool = hasTitlesOnly ? all.filter((p) => p.has_titles) : all;

      const only = (types) =>
        pool.filter((p) => p.monetization_types.length === types.length && types.every((t) => p.monetization_types.includes(t)));
      const slim = (p) => ({
        name: p.name,
        short_name: p.short_name,
        package_id: p.package_id,
        slug: p.slug,
        monetization_types: p.monetization_types,
        monetization_names: p.monetization_names,
        has_titles: p.has_titles,
        icon: p.icon,
      });
      const bucket = (items) => ({ count: items.length, providers: items.map(slim) });

      return {
        status: true,
        result: {
          country,
          total_providers: all.length,
          free_only: bucket(only(["FREE"])),
          ads_only: bucket(only(["ADS"])),
          fast: bucket(only(["FAST"])),
          free_and_ads: bucket(
            pool.filter(
              (p) =>
                p.monetization_types.includes("FREE") &&
                p.monetization_types.includes("ADS") &&
                !p.monetization_types.includes("FLATRATE")
            )
          ),
          free_or_ads_any: bucket(
            pool.filter((p) => p.monetization_types.some((t) => ["FREE", "ADS", "FAST"].includes(t)))
          ),
        },
      };
    } catch (e) {
      console.error("[JustWatch][ERR] free_providers:", e.message);
      return { status: false, result: e.message };
    }
  }

  async countries(opts = {}) {
    console.log("[JustWatch] Menjalankan 'countries'...");
    try {
      const language = this._languageOf(opts);
      const data = await this._gql(
        "query($language: Language!) { locales { country fullLocale currency countryName(language: $language) } }",
        { language }
      );
      const items = (data.locales || [])
        .map((l) => ({
          country: l.country,
          name: l.countryName || l.country,
          locale: l.fullLocale,
          language: String(l.fullLocale || "").split("_")[0] || null,
          currency: l.currency,
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
      return { status: true, result: this._snake({ total: items.length, countries: items }) };
    } catch (e) {
      console.error("[JustWatch][ERR] countries:", e.message);
      return { status: false, result: e.message };
    }
  }

  async languages() {
    console.log("[JustWatch] Menjalankan 'languages'...");
    try {
      const data = await this._gql("{ languages { language } }");
      const items = (data.languages || []).map((l) => ({
        language: l.language,
        name: LANGUAGE_NAMES[l.language] || l.language,
      }));
      return { status: true, result: this._snake({ total: items.length, languages: items }) };
    } catch (e) {
      console.error("[JustWatch][ERR] languages:", e.message);
      return { status: false, result: e.message };
    }
  }

  async genres(opts = {}) {
    console.log("[JustWatch] Menjalankan 'genres'...");
    try {
      const language = this._languageOf(opts);
      const data = await this._gql(
        "query($language: Language!) { genres { id shortName technicalName translation(language: $language) slug(language: $language) } }",
        { language }
      );
      const items = (data.genres || []).map((g) => ({ id: g.id, ...this._cleanGenre(g) }));
      return { status: true, result: this._snake({ language, total: items.length, genres: items }) };
    } catch (e) {
      console.error("[JustWatch][ERR] genres:", e.message);
      return { status: false, result: e.message };
    }
  }

  async _newTitlesQuery(opts = {}, pageType = "NEW") {
    try {
      const country = this._countryOf(opts);
      const language = this._languageOf(opts);
      const pkg = opts.package || null;
      if (pkg) {
        const provRes = await this.providers({ country, language });
        if (!provRes.status) throw new Error(provRes.result);
        if (!provRes.result.providers.some((p) => p.short_name === pkg)) {
          throw new Error(`Provider shortName tidak dikenal untuk ${country}: ${pkg}`);
        }
      }
      const query = `query($country: Country!, $language: Language!, $first: Int!, $after: String, $filter: TitleFilter, $date: Date, $package: String) { newTitles(country: $country, first: $first, after: $after, pageType: ${pageType}, priceDrops: ${
        pageType === "PRICE_DROP" ? "true" : "false"
      }, date: $date, package: $package, filter: $filter) { totalCount pageInfo { startCursor endCursor hasNextPage hasPreviousPage } edges { cursor node { ${this._cardNode("movieSeason", opts)} } } } }`;
      const data = await this._gql(query, {
        country,
        language,
        first: this._firstOf(opts),
        after: opts.after || "",
        filter: this._filterOf(opts),
        date: opts.date || null,
        package: pkg,
      });
      return {
        status: true,
        result: this._snake(this._connection(data.newTitles, country, language, { pageType, date: opts.date || null, package: pkg })),
      };
    } catch (e) {
      console.error(`[JustWatch][ERR] ${pageType}:`, e.message);
      return { status: false, result: e.message };
    }
  }

  newTitles(opts = {}) {
    return this._newTitlesQuery(opts, "NEW");
  }

  upcoming(opts = {}) {
    return this._newTitlesQuery(opts, "UPCOMING");
  }

  priceDrops(opts = {}) {
    return this._newTitlesQuery(opts, "PRICE_DROP");
  }

  async premiereUpcoming(opts = {}) {
    console.log("[JustWatch] Menjalankan 'premiere_upcoming'...");
    try {
      const year = new Date().getFullYear();
      const result = await this._popularQuery(
        {
          ...opts,
          releaseYear: this._parseJson(opts.releaseYear || opts.release_year) || {
            min: Number(opts.yearFrom || opts.year_from || year),
            max: Number(opts.yearTo || opts.year_to || year + 2),
          },
          objectTypes: this._parseList(opts.objectTypes || opts.object_types) || ["MOVIE"],
        },
        "RELEASE_YEAR"
      );
      return {
        status: true,
        result: this._snake({
          ...result,
          items: result.items.filter((item) => !item.isReleased),
        }),
      };
    } catch (e) {
      console.error("[JustWatch][ERR] premiere_upcoming:", e.message);
      return { status: false, result: e.message };
    }
  }

  async charts(opts = {}) {
    console.log("[JustWatch] Menjalankan 'charts'...");
    try {
      const country = this._countryOf(opts);
      const language = this._languageOf(opts);
      const period = String(opts.period || "weekly").toUpperCase();
      const category = opts.category || `${period}_POPULARITY_SAME_CONTENT_TYPE`;
      if (
        ![
          "DAILY_POPULARITY_SAME_CONTENT_TYPE",
          "WEEKLY_POPULARITY_SAME_CONTENT_TYPE",
          "MONTHLY_POPULARITY_SAME_CONTENT_TYPE",
        ].includes(category)
      ) {
        throw new Error("Parameter 'period' harus daily, weekly, atau monthly.");
      }
      const objectType = String(opts.objectType || opts.object_type || "MOVIE").toUpperCase();
      const pkgs = this._parseList(opts.packages || opts.package);
      const filter = `{ category: ${category}, objectType: ${objectType}${
        pkgs ? `, packages: [${pkgs.map((p) => JSON.stringify(String(p))).join(", ")}]` : ""
      } }`;
      const query = `query($country: Country!, $language: Language!, $first: Int!, $after: String) { streamingCharts(country: $country, first: $first, after: $after, filter: ${filter}) { totalCount pageInfo { startCursor endCursor hasNextPage hasPreviousPage } edges { cursor streamingChartInfo { rank trend trendDifference topRank daysInTop3 daysInTop10 daysInTop100 daysInTop1000 updatedAt } node { ${this._cardNode("movieShow", opts)} } } } }`;
      const data = await this._gql(query, { country, language, first: this._firstOf(opts), after: opts.after || "" });
      return {
        status: true,
        result: this._snake(this._connection(data.streamingCharts, country, language, { category, objectType })),
      };
    } catch (e) {
      console.error("[JustWatch][ERR] charts:", e.message);
      return { status: false, result: e.message };
    }
  }

  async searchPeople({ q = "", query = "", ...opts } = {}) {
    console.log("[JustWatch] Menjalankan 'search_people'...");
    try {
      const kw = String(q || query || "").trim();
      if (!kw) throw new Error("Parameter 'q' (atau 'query') wajib diisi.");
      const country = this._countryOf(opts);
      const language = this._languageOf(opts);
      const gqlQuery = `query($country: Country!, $language: Language!, $first: Int!, $after: String, $filter: PersonFilter) { popularPeople(country: $country, first: $first, after: $after, filter: $filter) { totalCount pageInfo { startCursor endCursor hasNextPage hasPreviousPage } edges { cursor node { id objectId objectType content(country: $country, language: $language) { fullName dateOfBirth shortDescription } } } } }`;
      const data = await this._gql(gqlQuery, {
        country,
        language,
        first: this._firstOf(opts, 10),
        after: opts.after || "",
        filter: { searchQuery: kw },
      });
      return {
        status: true,
        result: this._snake({
          country,
          language,
          query: kw,
          totalCount: data.popularPeople.totalCount,
          pageInfo: data.popularPeople.pageInfo,
          items: (data.popularPeople.edges || []).map((e) => ({ cursor: e.cursor, ...this._cleanPerson(e.node) })),
        }),
      };
    } catch (e) {
      console.error("[JustWatch][ERR] search_people:", e.message);
      return { status: false, result: e.message };
    }
  }

  async filmography({ id = "", person_id = "", personId = "", ref = "", q = "", role = "", ...opts } = {}) {
    console.log("[JustWatch] Menjalankan 'filmography'...");
    try {
      const raw = String(person_id || personId || id || ref || q || "").trim();
      if (!raw) throw new Error("Parameter 'id' (tp...) wajib diisi.");
      const pid = /^\d+$/.test(raw) ? `tp${raw}` : await this._resolveId(raw).catch(() => raw);
      if (!/^tp\d+$/.test(pid)) throw new Error(`Filmography membutuhkan person id (tp...), diterima: ${raw}`);

      const check = await this._gql(
        "query($id: ID!, $country: Country!, $language: Language!) { node(id: $id) { id ... on Person { content(country: $country, language: $language) { fullName } } } }",
        { id: pid, country: this._countryOf(opts), language: this._languageOf(opts) }
      ).catch(() => null);
      if (!check?.node?.content) throw new Error(`Person JustWatch tidak ditemukan: ${pid}`);

      const filter = { personId: pid };
      if (role) filter.personRole = String(role).toUpperCase();
      const res = await this._popularQuery({ ...opts, filter }, opts.sortBy || opts.sort_by || "TRENDING");
      return {
        status: true,
        result: this._snake({ personId: pid, role: filter.personRole || null, ...res }),
      };
    } catch (e) {
      console.error("[JustWatch][ERR] filmography:", e.message);
      return { status: false, result: e.message };
    }
  }

  async person({ id = "", name = "", q = "", ref = "", ...opts } = {}) {
    console.log("[JustWatch] Menjalankan 'person'...");
    try {
      let target = String(id || ref || name || q || "").trim();
      if (!target) throw new Error("Parameter 'id' (tp...) atau 'name' wajib diisi.");
      if (/^\d+$/.test(target)) target = `tp${target}`;
      if (!/^tp\d+$/.test(target)) {
        const found = await this.searchPeople({ q: target, ...opts, first: 10 });
        if (!found.status) return found;
        const items = found.result.items || [];
        const exact = items.find((p) => p.name?.toLowerCase() === target.toLowerCase()) || items[0];
        if (!exact) throw new Error(`Person JustWatch tidak ditemukan untuk: ${target}`);
        target = exact.id;
      }

      const country = this._countryOf(opts);
      const language = this._languageOf(opts);
      const data = await this._gql(
        "query($id: ID!, $country: Country!, $language: Language!) { node(id: $id) { id __typename ... on Person { objectId objectType content(country: $country, language: $language) { fullName dateOfBirth shortDescription } } } }",
        { id: target, country, language }
      );
      if (!data.node?.content) throw new Error(`Person JustWatch tidak ditemukan: ${target}`);

      const counts = {};
      for (const role of [null, "ACTOR", "DIRECTOR", "GUEST_ACTOR"]) {
        const film = await this.filmography({ id: target, ...opts, role, first: 1 });
        counts[role || "ALL"] = film.status ? film.result.total_count : 0;
      }
      const top = await this.filmography({ id: target, ...opts, first: opts.filmographyFirst || opts.filmography_first || 10 });

      return {
        status: true,
        result: this._snake({
          ...this._cleanPerson(data.node),
          country,
          language,
          filmographyCounts: counts,
          filmography: top.status ? top.result.items : [],
        }),
      };
    } catch (e) {
      console.error("[JustWatch][ERR] person:", e.message);
      return { status: false, result: e.message };
    }
  }

  async seasons({ id = "", url = "", ref = "", q = "", ...opts } = {}) {
    console.log("[JustWatch] Menjalankan 'seasons'...");
    try {
      const target = ref || id || url || q;
      if (!target) throw new Error("Parameter 'id' show (ts...) atau 'url' wajib diisi.");
      const resolvedId = await this._resolveId(target);
      const country = this._countryOf(opts);
      const language = this._languageOf(opts);
      const withOffers = this._parseBool(opts.withOffers ?? opts.with_offers, true);
      const offersPart = withOffers ? ` offers(country: $country, platform: WEB) { ${OFFER} }` : "";

      const query = `query($id: ID!, $country: Country!, $language: Language!) { node(id: $id) { id __typename ... on Show { objectId objectType totalSeasonCount content(country: $country, language: $language) { title fullPath } seasons { id objectId objectType totalEpisodeCount${offersPart} content(country: $country, language: $language) { ${SEASON_CONTENT} ${CREDITS} } } } } }`;
      const data = await this._gql(query, { id: resolvedId, country, language });
      if (!data.node?.seasons) throw new Error(`Show JustWatch tidak ditemukan: ${resolvedId}`);

      const items = data.node.seasons
        .map((s) => ({
          ...this._cleanCard(s),
          credits: (s.content?.credits || []).map((c) => this._cleanCredit(c)),
        }))
        .sort((a, b) => (a.seasonNumber ?? 0) - (b.seasonNumber ?? 0));

      return {
        status: true,
        result: this._snake({
          id: resolvedId,
          title: data.node.content?.title || null,
          country,
          language,
          totalSeasonCount: data.node.totalSeasonCount,
          seasons: items,
        }),
      };
    } catch (e) {
      console.error("[JustWatch][ERR] seasons:", e.message);
      return { status: false, result: e.message };
    }
  }

  async episodes({ id = "", url = "", ref = "", q = "", ...opts } = {}) {
    console.log("[JustWatch] Menjalankan 'episodes'...");
    try {
      const target = ref || id || url || q;
      if (!target) throw new Error("Parameter 'id' show/season atau 'url' wajib diisi.");
      const resolvedId = await this._resolveId(target);
      const country = this._countryOf(opts);
      const language = this._languageOf(opts);
      const withOffers = this._parseBool(opts.withOffers ?? opts.with_offers, false);
      const offersPart = withOffers ? ` offers(country: $country, platform: WEB) { ${OFFER} }` : "";
      const ep = `id objectId objectType${offersPart} content(country: $country, language: $language) { ${EPISODE_CONTENT} ${CREDITS} }`;

      const query = `query($id: ID!, $country: Country!, $language: Language!) { node(id: $id) { id __typename ... on Show { objectId objectType content(country: $country, language: $language) { title fullPath } episodes { ${ep} } } ... on Season { objectId objectType show { id } content(country: $country, language: $language) { title fullPath seasonNumber } episodes { ${ep} } } } }`;
      const data = await this._gql(query, { id: resolvedId, country, language });
      if (!data.node?.episodes) throw new Error(`Show/Season JustWatch tidak ditemukan: ${resolvedId}`);

      const items = data.node.episodes
        .map((e) => ({
          ...this._cleanCard(e),
          credits: (e.content?.credits || []).map((c) => this._cleanCredit(c)),
        }))
        .sort((a, b) => (a.seasonNumber ?? 0) - (b.seasonNumber ?? 0) || (a.episodeNumber ?? 0) - (b.episodeNumber ?? 0));

      return {
        status: true,
        result: this._snake({
          id: resolvedId,
          title: data.node.content?.title || null,
          showId: data.node.show?.id || (resolvedId.startsWith("ts") && !resolvedId.startsWith("tss") ? resolvedId : null),
          country,
          language,
          total: items.length,
          episodes: items,
        }),
      };
    } catch (e) {
      console.error("[JustWatch][ERR] episodes:", e.message);
      return { status: false, result: e.message };
    }
  }

  async similar({ id = "", url = "", ref = "", q = "", ...opts } = {}) {
    console.log("[JustWatch] Menjalankan 'similar'...");
    try {
      const target = ref || id || url || q;
      if (!target) throw new Error("Parameter 'id' atau 'url' wajib diisi.");
      const resolvedId = await this._resolveId(target);
      const country = this._countryOf(opts);
      const language = this._languageOf(opts);
      const limit = Number(opts.limit || opts.first || 12) || 12;

      const query = `query($id: ID!, $country: Country!, $language: Language!) { node(id: $id) { id __typename ... on Movie { objectId objectType content(country: $country, language: $language) { title } similarTitles(country: $country, limit: ${limit}) { ${this._cardNode("movieShow", opts)} } } ... on Show { objectId objectType content(country: $country, language: $language) { title } similarTitles(country: $country, limit: ${limit}) { ${this._cardNode("movieShow", opts)} } } } }`;
      const data = await this._gql(query, { id: resolvedId, country, language });
      if (!data.node?.content) throw new Error(`Title JustWatch tidak ditemukan: ${resolvedId}`);

      const items = (data.node.similarTitles || []).map((c) => this._cleanCard(c));
      return {
        status: true,
        result: this._snake({
          id: resolvedId,
          title: data.node.content.title || null,
          country,
          language,
          total: items.length,
          items,
        }),
      };
    } catch (e) {
      console.error("[JustWatch][ERR] similar:", e.message);
      return { status: false, result: e.message };
    }
  }

  async freeMovies(opts = {}) {
    console.log("[JustWatch] Menjalankan 'free_movies'...");
    try {
      const country = this._countryOf(opts, "CA");
      const language = this._languageOf(opts);
      const page = await this._popularQuery(
        { ...opts, country, language, objectTypes: ["MOVIE"], packages: ["fre"], first: 1 },
        "POPULAR"
      );
      const result = await this._popularQuery(
        {
          ...opts,
          country,
          language,
          objectTypes: ["MOVIE"],
          packages: ["fre"],
          monetizationTypes: ["FREE", "ADS"],
          withOffers: this._parseBool(opts.withOffers ?? opts.with_offers, true),
          offerMonetizationTypes: ["FREE", "ADS"],
        },
        opts.sortBy || opts.sort_by || "POPULAR"
      );
      return {
        status: true,
        result: this._snake({
          ...result,
          providerPageTotal: page.totalCount,
          freeTotal: result.totalCount,
        }),
      };
    } catch (e) {
      console.error("[JustWatch][ERR] free_movies:", e.message);
      return { status: false, result: e.message };
    }
  }

  async providerCatalog({ provider = "", package: pkg = "", q = "", ...opts } = {}) {
    console.log("[JustWatch] Menjalankan 'provider_catalog'...");
    try {
      const target = String(provider || pkg || q || "").trim();
      if (!target) throw new Error("Parameter 'provider' (shortName, slug, atau nama) wajib diisi.");
      const country = this._countryOf(opts);
      const language = this._languageOf(opts);
      const provRes = await this.providers({ country, language, includeAddons: opts.includeAddons ?? opts.include_addons });
      if (!provRes.status) return provRes;

      const known = provRes.result.providers || [];
      const found =
        known.find((p) => p.short_name === target) ||
        known.find((p) => p.slug === target) ||
        known.find((p) => p.name.toLowerCase() === target.toLowerCase());
      if (!found) throw new Error(`Provider tidak dikenal '${target}' untuk ${country}`);

      const result = await this._popularQuery({ ...opts, country, language, packages: [found.short_name] }, opts.sortBy || opts.sort_by || "POPULAR");
      return {
        status: true,
        result: this._snake({
          provider: {
            name: found.name,
            short_name: found.short_name,
            package_id: found.package_id,
            slug: found.slug,
            monetization_types: found.monetization_types,
            icon: found.icon,
          },
          ...result,
        }),
      };
    } catch (e) {
      console.error("[JustWatch][ERR] provider_catalog:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "justwatch",
  aliases: ["jw", "where_to_watch"],
  description: "JustWatch Catalog, Search, Offers, Providers, Charts & People API (sumber: apis.justwatch.com)",
  category: "search",
  example: "/api/search/justwatch?action=search&q=naruto&country=ID&first=5&with_offers=true",
  required: ["action"],
  options: {
    action: [
      "search",
      "catalog",
      "popular",
      "trending",
      "detail",
      "offers",
      "providers",
      "free_providers",
      "countries",
      "languages",
      "genres",
      "new_titles",
      "upcoming",
      "price_drops",
      "premiere_upcoming",
      "charts",
      "person",
      "search_people",
      "filmography",
      "seasons",
      "episodes",
      "similar",
      "free_movies",
      "provider_catalog",
      "resolve_url",
      "app_info",
    ],
  },
  methods: ["GET", "POST"],
  path: "/api/search/justwatch",
  async execute({ action, req, res, ...params }) {
    const valid = [
      "search",
      "catalog",
      "popular",
      "trending",
      "detail",
      "offers",
      "providers",
      "free_providers",
      "countries",
      "languages",
      "genres",
      "new_titles",
      "upcoming",
      "price_drops",
      "premiere_upcoming",
      "charts",
      "person",
      "search_people",
      "filmography",
      "seasons",
      "episodes",
      "similar",
      "free_movies",
      "provider_catalog",
      "resolve_url",
      "app_info",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new JustWatch();
    try {
      let response;
      switch (action) {
        case "search":
          response = await api.search(params);
          break;
        case "catalog":
          response = await api.catalog(params);
          break;
        case "popular":
          response = await api.popular(params);
          break;
        case "trending":
          response = await api.trending(params);
          break;
        case "detail":
          response = await api.detail(params);
          break;
        case "offers":
          response = await api.offers(params);
          break;
        case "providers":
          response = await api.providers(params);
          break;
        case "free_providers":
          response = await api.freeProviders(params);
          break;
        case "countries":
          response = await api.countries(params);
          break;
        case "languages":
          response = await api.languages();
          break;
        case "genres":
          response = await api.genres(params);
          break;
        case "new_titles":
          response = await api.newTitles(params);
          break;
        case "upcoming":
          response = await api.upcoming(params);
          break;
        case "price_drops":
          response = await api.priceDrops(params);
          break;
        case "premiere_upcoming":
          response = await api.premiereUpcoming(params);
          break;
        case "charts":
          response = await api.charts(params);
          break;
        case "person":
          response = await api.person(params);
          break;
        case "search_people":
          response = await api.searchPeople(params);
          break;
        case "filmography":
          response = await api.filmography(params);
          break;
        case "seasons":
          response = await api.seasons(params);
          break;
        case "episodes":
          response = await api.episodes(params);
          break;
        case "similar":
          response = await api.similar(params);
          break;
        case "free_movies":
          response = await api.freeMovies(params);
          break;
        case "provider_catalog":
          response = await api.providerCatalog(params);
          break;
        case "resolve_url":
          response = await api.resolveUrl(params);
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