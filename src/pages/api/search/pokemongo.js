import axios from "axios";
import * as cheerio from "cheerio";

const BASE = "https://pokemon-go-api.github.io/pokemon-go-api";
const DUCK = "https://raw.githubusercontent.com/bigfoott/ScrapedDuck/data";
const HEAD = {
  "user-agent":
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36",
  "accept-language": "id-ID,id;q=0.9",
  referer: `${BASE}/`,
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cache = {};

class PokemonGo {
  constructor() {
    this.base = BASE;
    this.duckBase = DUCK;
    this.headers = HEAD;
    this.client = axios.create({
      timeout: 25_000,
      headers: this.headers,
      validateStatus: () => true,
    });
  }

  _snake(obj) {
    if (obj === null || obj === undefined) return obj;
    if (Array.isArray(obj)) return obj.map((item) => this._snake(item));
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

  _num(v) {
    const n = Number(String(v || "").replace(/[^0-9.-]/g, ""));
    return Number.isFinite(n) ? n : 0;
  }

  _stripHtml(s) {
    return cheerio.load(String(s || "")).text().replace(/\s+/g, " ").trim();
  }

  _typeName(t) {
    return t?.names?.English || "";
  }

  _className(p) {
    if (!p?.pokemonClass) return "";
    return p.pokemonClass.replace("POKEMON_CLASS_", "").toLowerCase().replace("_", " ");
  }

  _maxCp(stats, cpm) {
    if (!stats) return 0;
    return Math.max(
      10,
      Math.floor(((stats.attack + 15) * Math.sqrt(stats.defense + 15) * Math.sqrt(stats.stamina + 15) * cpm * cpm) / 10)
    );
  }

  _slim(p) {
    return {
      dex: p.dexNr,
      name: p.names?.English || "",
      id: p.id,
      formId: p.formId,
      generation: p.generation,
      types: [this._typeName(p.primaryType), this._typeName(p.secondaryType)].filter(Boolean),
      class: this._className(p),
      stats: p.stats,
      maxCp40: this._maxCp(p.stats, 0.7903),
      maxCp50: this._maxCp(p.stats, 0.8403),
      image: p.assets?.image || "",
      shinyImage: p.assets?.shinyImage || "",
    };
  }

  _moveSlim(m, elite) {
    return {
      name: m.names?.English || "",
      id: m.id,
      type: this._typeName(m.type),
      power: m.power,
      energy: m.energy,
      durationMs: m.durationMs,
      elite: Boolean(elite),
      pvp: m.combat ? { power: m.combat.power, energy: m.combat.energy, turns: m.combat.turns } : null,
    };
  }

  _movesOf(p) {
    return {
      quick: [
        ...Object.values(p.quickMoves || {}).map((m) => this._moveSlim(m, false)),
        ...Object.values(p.eliteQuickMoves || {}).map((m) => this._moveSlim(m, true)),
      ],
      charged: [
        ...Object.values(p.cinematicMoves || {}).map((m) => this._moveSlim(m, false)),
        ...Object.values(p.eliteCinematicMoves || {}).map((m) => this._moveSlim(m, true)),
      ],
    };
  }

  _findPokemon(list, q) {
    const s = String(q).trim().toLowerCase();
    if (/^\d+$/.test(s)) return list.find((p) => p.dexNr === Number(s));
    return (
      list.find((p) => p.names?.English?.toLowerCase() === s) ||
      list.find((p) => p.id?.toLowerCase() === s.replace(/[\s-]/g, "_")) ||
      list.find((p) => p.names?.English?.toLowerCase().includes(s))
    );
  }

  _evoSlim(list, e) {
    const target = list.find((p) => p.formId === e.formId) || list.find((p) => p.id === e.id);
    return {
      name: target ? target.names?.English : e.id,
      dex: target ? target.dexNr : 0,
      candies: e.candies,
      item: e.item ? e.item.names?.English || "" : "",
      quests: (e.quests || []).map((x) => x.names?.English || "").filter(Boolean),
    };
  }

  _detailOf(list, p) {
    return {
      ...this._slim(p),
      names: p.names,
      moves: this._movesOf(p),
      evolutions: (p.evolutions || []).map((e) => this._evoSlim(list, e)),
      megaEvolutions: Object.values(p.megaEvolutions || {}).map((m) => ({
        name: m.names?.English || "",
        types: [this._typeName(m.primaryType), this._typeName(m.secondaryType)].filter(Boolean),
        stats: m.stats,
        energyCost: m.energyCost,
        image: m.assets?.image || "",
        shinyImage: m.assets?.shinyImage || "",
      })),
      hasMegaEvolution: Boolean(p.hasMegaEvolution),
      hasGigantamaxEvolution: Boolean(p.hasGigantamaxEvolution),
      regionForms: Object.values(p.regionForms || {}).map((r) => ({
        name: r.names?.English || "",
        formId: r.formId,
        types: [this._typeName(r.primaryType), this._typeName(r.secondaryType)].filter(Boolean),
        stats: r.stats,
        image: r.assets?.image || "",
        shinyImage: r.assets?.shinyImage || "",
      })),
      costumes: (p.assetForms || [])
        .filter((a) => a.costume)
        .map((a) => ({
          costume: a.costume,
          form: a.form || "",
          isFemale: Boolean(a.isFemale),
          image: a.image,
          shinyImage: a.shinyImage || "",
        })),
    };
  }

  async _request(config, tries = 3) {
    for (let i = 1; ; i++) {
      let res;
      try {
        res = await this.client({ ...config, headers: { ...this.headers, ...(config.headers || {}) } });
      } catch (e) {
        if (i >= tries) throw e;
        await sleep(i * 1000);
        continue;
      }
      if (![429, 502, 503, 504].includes(res.status) || i >= tries) return res;
      const wait = Number(res.headers?.["retry-after"]) * 1000 || i * 1500;
      if (wait > 10_000) return res;
      await sleep(wait);
    }
  }

  _getJson(key, url) {
    if (!cache[key]) {
      cache[key] = (async () => {
        const r = await this._request({ url, headers: { accept: "application/json" } });
        if (r.status !== 200) throw new Error(`${key}: HTTP ${r.status}`);
        if (!r.data || typeof r.data !== "object") throw new Error(`${key}: response bukan JSON`);
        return r.data;
      })().catch((e) => {
        delete cache[key];
        throw e;
      });
    }
    return cache[key];
  }

  _pokedex() {
    return this._getJson("pokedex", `${this.base}/api/pokedex.json`);
  }

  _typesData() {
    return this._getJson("types", `${this.base}/api/types.json`);
  }

  _raidData() {
    return this._getJson("raidboss", `${this.base}/api/raidboss.json`);
  }

  _duck(name) {
    return this._getJson(name, `${this.duckBase}/${name}.json`);
  }

  async search({ q = "", name = "", type = "", gen = "", ...flags } = {}) {
    console.log("[PokemonGo] Menjalankan 'search'...");
    try {
      const term = String(q || name || "").trim();
      const list = await this._pokedex();
      let found = list;

      if (term && term !== "all") {
        const s = term.toLowerCase();
        found = found.filter((p) => p.names?.English?.toLowerCase().includes(s) || String(p.dexNr) === s);
      }
      if (type) {
        const t = String(type).toLowerCase();
        found = found.filter((p) =>
          [this._typeName(p.primaryType), this._typeName(p.secondaryType)].some((x) => x.toLowerCase() === t)
        );
      }
      if (gen) found = found.filter((p) => p.generation === this._num(gen));
      if (flags.class) {
        const cls = String(flags.class).toLowerCase();
        found = found.filter((p) => this._className(p).includes(cls));
      }

      if (!found.length) throw new Error(`pokemon tidak ditemukan: ${term}`);
      return {
        status: true,
        result: this._snake({ query: term, total: found.length, pokemon: found.slice(0, 20).map((p) => this._slim(p)) }),
      };
    } catch (e) {
      console.error("[PokemonGo][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async detail({ q = "", name = "", dex = "", id = "" } = {}) {
    console.log("[PokemonGo] Menjalankan 'detail'...");
    try {
      const target = String(q || name || dex || id || "").trim();
      if (!target) throw new Error("Parameter 'q' (nama/dex pokemon) wajib diisi.");
      const list = await this._pokedex();
      const p = this._findPokemon(list, target);
      if (!p) throw new Error(`pokemon tidak ditemukan: ${target}`);
      return { status: true, result: this._snake(this._detailOf(list, p)) };
    } catch (e) {
      console.error("[PokemonGo][ERR] detail:", e.message);
      return { status: false, result: e.message };
    }
  }

  async moves({ q = "list", name = "", type = "", kind = "" } = {}) {
    console.log("[PokemonGo] Menjalankan 'moves'...");
    try {
      const term = String(name || q || "list").trim();
      const list = await this._pokedex();
      const all = new Map();

      for (const p of list) {
        const mv = this._movesOf(p);
        for (const k of ["quick", "charged"]) {
          for (const m of mv[k]) {
            if (!all.has(m.id)) all.set(m.id, { ...m, kind: k, users: [] });
            all.get(m.id).users.push(p.names?.English || p.id);
          }
        }
      }

      let found = [...all.values()];
      if (type) found = found.filter((m) => m.type.toLowerCase() === String(type).toLowerCase());
      if (kind) found = found.filter((m) => m.kind === String(kind).toLowerCase());
      if (term.toLowerCase() !== "list") {
        const s = term.toLowerCase();
        found = found.filter((m) => m.name.toLowerCase().includes(s));
      }

      if (!found.length) throw new Error(`move tidak ditemukan: ${term}`);
      found.sort((a, b) => b.power - a.power);

      return {
        status: true,
        result: this._snake({
          query: term,
          total: found.length,
          moves: found.slice(0, 20).map((m) => ({
            name: m.name,
            kind: m.kind,
            type: m.type,
            power: m.power,
            energy: m.energy,
            durationMs: m.durationMs,
            elite: m.elite,
            pvp: m.pvp,
            totalUsers: m.users.length,
            users: m.users.slice(0, 10),
          })),
        }),
      };
    } catch (e) {
      console.error("[PokemonGo][ERR] moves:", e.message);
      return { status: false, result: e.message };
    }
  }

  async raid({ q = "all", tier = "" } = {}) {
    console.log("[PokemonGo] Menjalankan 'raid'...");
    try {
      const target = String(tier || q || "all").trim().toLowerCase();
      const data = await this._raidData();
      const tiers = {};

      for (const [tKey, bosses] of Object.entries(data.currentList || {})) {
        if (tKey.startsWith("shadow")) continue;
        if (target !== "all" && !tKey.toLowerCase().includes(target.replace("star", "").trim())) continue;
        tiers[tKey] = bosses.map((b) => ({
          name: b.names?.English || "",
          types: b.types,
          shiny: Boolean(b.shiny),
          cpRange: b.cpRange,
          cpRangeBoost: b.cpRangeBoost,
          weatherBoost: b.weather,
          counters: b.counter,
          image: b.assets?.image || "",
          shinyImage: b.assets?.shinyImage || "",
        }));
      }

      if (!Object.keys(tiers).length) throw new Error("tier raid tidak ditemukan (contoh: all, lvl1, lvl3, lvl5, mega)");
      return { status: true, result: this._snake({ tiers }) };
    } catch (e) {
      console.error("[PokemonGo][ERR] raid:", e.message);
      return { status: false, result: e.message };
    }
  }

  async shadow() {
    console.log("[PokemonGo] Menjalankan 'shadow'...");
    try {
      const data = await this._raidData();
      const tiers = {};

      for (const [tKey, bosses] of Object.entries(data.currentList || {})) {
        if (!tKey.startsWith("shadow")) continue;
        tiers[tKey] = bosses.map((b) => ({
          name: b.names?.English || "",
          types: b.types,
          shiny: Boolean(b.shiny),
          cpRange: b.cpRange,
          cpRangeBoost: b.cpRangeBoost,
          weatherBoost: b.weather,
          counters: b.counter,
          image: b.assets?.image || "",
        }));
      }

      if (!Object.keys(tiers).length) throw new Error("shadow raid lagi kosong");
      return { status: true, result: this._snake({ tiers }) };
    } catch (e) {
      console.error("[PokemonGo][ERR] shadow:", e.message);
      return { status: false, result: e.message };
    }
  }

  async eggs({ q = "all", egg_type = "" } = {}) {
    console.log("[PokemonGo] Menjalankan 'eggs'...");
    try {
      const target = String(egg_type || q || "all").trim().toLowerCase().replace(/\s/g, "");
      const list = await this._duck("eggs");
      const found =
        target === "all" ? list : list.filter((e) => String(e.eggType || "").replace(/\s/g, "").toLowerCase() === target);

      if (!found.length) throw new Error("egg tidak ditemukan (pilihan: 1km, 2km, 5km, 7km, 10km, 12km, all)");
      return {
        status: true,
        result: this._snake({
          total: found.length,
          eggs: found.slice(0, 40).map((e) => ({
            name: e.name,
            eggType: e.eggType,
            shiny: Boolean(e.canBeShiny),
            cp: e.combatPower,
            rarity: e.rarity,
            adventureSync: Boolean(e.isAdventureSync),
            giftExchange: Boolean(e.isGiftExchange),
            regional: Boolean(e.isRegional),
            image: e.image,
          })),
        }),
      };
    } catch (e) {
      console.error("[PokemonGo][ERR] eggs:", e.message);
      return { status: false, result: e.message };
    }
  }

  async research({ q = "all" } = {}) {
    console.log("[PokemonGo] Menjalankan 'research'...");
    try {
      const target = String(q || "all").trim().toLowerCase();
      const list = await this._duck("research");
      const tasks = list.map((r) => ({
        task: this._stripHtml(r.text),
        rewards: (r.rewards || []).map((x) => ({
          name: x.name,
          shiny: Boolean(x.canBeShiny),
          cp: x.combatPower,
          image: x.image,
        })),
      }));

      const found =
        target === "all"
          ? tasks
          : tasks.filter(
              (t) =>
                t.task.toLowerCase().includes(target) ||
                t.rewards.some((x) => String(x.name || "").toLowerCase().includes(target))
            );

      if (!found.length) throw new Error(`research tidak ditemukan: ${target}`);
      return { status: true, result: this._snake({ total: found.length, tasks: found.slice(0, 30) }) };
    } catch (e) {
      console.error("[PokemonGo][ERR] research:", e.message);
      return { status: false, result: e.message };
    }
  }

  async events({ q = "upcoming", mode = "" } = {}) {
    console.log("[PokemonGo] Menjalankan 'events'...");
    try {
      const target = String(mode || q || "upcoming").trim().toLowerCase();
      const list = await this._duck("events");
      const now = Date.now();
      let found = list.filter((e) => e.start && e.end);

      if (target === "upcoming") {
        found = found.filter((e) => new Date(e.end).getTime() >= now);
      } else if (target !== "all") {
        found = found.filter(
          (e) =>
            String(e.name || "").toLowerCase().includes(target) ||
            String(e.eventType || "").toLowerCase().includes(target)
        );
      }

      found.sort((a, b) => new Date(a.start) - new Date(b.start));
      if (!found.length) throw new Error(`event tidak ditemukan: ${target}`);

      return {
        status: true,
        result: this._snake({
          total: found.length,
          events: found.slice(0, 20).map((e) => ({
            name: e.name,
            type: e.eventType,
            heading: e.heading,
            start: e.start,
            end: e.end,
            image: e.image,
            link: e.link,
          })),
        }),
      };
    } catch (e) {
      console.error("[PokemonGo][ERR] events:", e.message);
      return { status: false, result: e.message };
    }
  }

  async weather({ q = "all" } = {}) {
    console.log("[PokemonGo] Menjalankan 'weather'...");
    try {
      const target = String(q || "all").trim().toLowerCase();
      const list = await this._typesData();
      const byWeather = {};

      for (const t of list) {
        const w = t.weatherBoost?.names?.English;
        if (!w) continue;
        if (!byWeather[w]) byWeather[w] = [];
        byWeather[w].push(t.type);
      }

      const found = Object.entries(byWeather)
        .filter(([w]) => target === "all" || w.toLowerCase().includes(target))
        .map(([w, types]) => ({ weather: w, boostedTypes: types }));

      if (!found.length) throw new Error(`cuaca tidak ditemukan: ${target}`);
      return { status: true, result: this._snake({ total: found.length, weather: found }) };
    } catch (e) {
      console.error("[PokemonGo][ERR] weather:", e.message);
      return { status: false, result: e.message };
    }
  }

  async type({ q = "", type = "" } = {}) {
    console.log("[PokemonGo] Menjalankan 'type'...");
    try {
      const target = String(type || q || "").trim();
      if (!target) throw new Error("Parameter 'q' (tipe pokemon) wajib diisi.");

      const [types, list] = await Promise.all([this._typesData(), this._pokedex()]);
      const t = types.find((x) => x.type.toLowerCase() === target.toLowerCase());
      if (!t) throw new Error(`tipe tidak dikenal, pilihan: ${types.map((x) => x.type).join(", ")}`);

      const pokemon = list.filter((p) => [this._typeName(p.primaryType), this._typeName(p.secondaryType)].includes(t.type));

      return {
        status: true,
        result: this._snake({
          type: t.type,
          weakTo: t.doubleDamageFrom,
          resistTo: t.halfDamageFrom,
          immuneTo: t.noDamageFrom,
          weatherBoost: t.weatherBoost?.names?.English || null,
          totalPokemon: pokemon.length,
          topAttack: pokemon
            .slice()
            .sort((a, b) => (b.stats?.attack || 0) - (a.stats?.attack || 0))
            .slice(0, 10)
            .map((p) => this._slim(p)),
        }),
      };
    } catch (e) {
      console.error("[PokemonGo][ERR] type:", e.message);
      return { status: false, result: e.message };
    }
  }

  async counters({ q = "", name = "", pokemon = "" } = {}) {
    console.log("[PokemonGo] Menjalankan 'counters'...");
    try {
      const target = String(pokemon || name || q || "").trim();
      if (!target) throw new Error("Parameter 'q' (nama pokemon) wajib diisi.");

      const [types, list] = await Promise.all([this._typesData(), this._pokedex()]);
      const p = this._findPokemon(list, target);
      if (!p) throw new Error(`pokemon tidak ditemukan: ${target}`);

      const myTypes = [this._typeName(p.primaryType), this._typeName(p.secondaryType)].filter(Boolean);
      const mult = {};

      for (const t of types) {
        let m = 1;
        for (const mine of myTypes) {
          const def = types.find((x) => x.type === mine);
          if (!def) continue;
          if (def.doubleDamageFrom.includes(t.type)) m *= 1.6;
          if (def.halfDamageFrom.includes(t.type)) m *= 0.625;
          if (def.noDamageFrom.includes(t.type)) m *= 0.390625;
        }
        if (m !== 1) mult[t.type] = Math.round(m * 1000) / 1000;
      }

      const weak = Object.entries(mult)
        .filter(([, m]) => m > 1)
        .sort((a, b) => b[1] - a[1]);

      const attackers = weak.slice(0, 3).map(([t, m]) => ({
        type: t,
        multiplier: m,
        pokemon: list
          .filter((x) => [this._typeName(x.primaryType), this._typeName(x.secondaryType)].includes(t))
          .sort((a, b) => (b.stats?.attack || 0) - (a.stats?.attack || 0))
          .slice(0, 5)
          .map((x) => this._slim(x)),
      }));

      return {
        status: true,
        result: this._snake({
          pokemon: this._slim(p),
          weaknesses: Object.fromEntries(weak),
          resistances: Object.fromEntries(
            Object.entries(mult)
              .filter(([, m]) => m < 1)
              .sort((a, b) => a[1] - b[1])
          ),
          topCounters: attackers,
        }),
      };
    } catch (e) {
      console.error("[PokemonGo][ERR] counters:", e.message);
      return { status: false, result: e.message };
    }
  }

  async generation({ q = "list", gen = "" } = {}) {
    console.log("[PokemonGo] Menjalankan 'generation'...");
    try {
      const target = String(gen || q || "list").trim().toLowerCase();
      const list = await this._pokedex();

      if (target === "list") {
        const gens = {};
        for (const p of list) gens[p.generation] = (gens[p.generation] || 0) + 1;
        return {
          status: true,
          result: this._snake({
            generations: Object.entries(gens).map(([g, total]) => ({ generation: Number(g), total })),
          }),
        };
      }

      const gNum = this._num(target);
      const found = list.filter((p) => p.generation === gNum);
      if (!found.length) throw new Error("generasi tidak ditemukan (pilihan 1-9 atau list)");
      return {
        status: true,
        result: this._snake({
          generation: gNum,
          total: found.length,
          pokemon: found.slice(0, 30).map((p) => this._slim(p)),
        }),
      };
    } catch (e) {
      console.error("[PokemonGo][ERR] generation:", e.message);
      return { status: false, result: e.message };
    }
  }

  async legendary({ q = "legendary", ...flags } = {}) {
    console.log("[PokemonGo] Menjalankan 'legendary'...");
    try {
      const target = String(flags.class || q || "legendary").trim().toLowerCase();
      const list = await this._pokedex();
      const found = list.filter((p) => this._className(p).includes(target));
      if (!found.length) throw new Error("class tidak ditemukan (pilihan: legendary, mythic, ultra beast)");
      return {
        status: true,
        result: this._snake({
          class: target,
          total: found.length,
          pokemon: found.slice(0, 40).map((p) => this._slim(p)),
        }),
      };
    } catch (e) {
      console.error("[PokemonGo][ERR] legendary:", e.message);
      return { status: false, result: e.message };
    }
  }

  async mega({ q = "all", name = "" } = {}) {
    console.log("[PokemonGo] Menjalankan 'mega'...");
    try {
      const target = String(name || q || "all").trim().toLowerCase();
      const list = await this._pokedex();
      const megas = [];

      for (const p of list) {
        for (const m of Object.values(p.megaEvolutions || {})) {
          megas.push({
            name: m.names?.English || "",
            base: p.names?.English || "",
            dex: p.dexNr,
            types: [this._typeName(m.primaryType), this._typeName(m.secondaryType)].filter(Boolean),
            stats: m.stats,
            energyCost: m.energyCost,
            image: m.assets?.image || "",
            shinyImage: m.assets?.shinyImage || "",
          });
        }
      }

      const found =
        target === "all"
          ? megas
          : megas.filter((m) => m.name.toLowerCase().includes(target) || m.base.toLowerCase().includes(target));
      if (!found.length) throw new Error(`mega tidak ditemukan: ${target}`);
      return { status: true, result: this._snake({ total: found.length, mega: found.slice(0, 40) }) };
    } catch (e) {
      console.error("[PokemonGo][ERR] mega:", e.message);
      return { status: false, result: e.message };
    }
  }

  async costume({ q = "", name = "" } = {}) {
    console.log("[PokemonGo] Menjalankan 'costume'...");
    try {
      const target = String(name || q || "all").trim();
      const list = await this._pokedex();

      if (target.toLowerCase() === "all") {
        const found = list
          .map((p) => ({
            name: p.names?.English || "",
            dex: p.dexNr,
            totalCostumes: (p.assetForms || []).filter((a) => a.costume).length,
          }))
          .filter((p) => p.totalCostumes > 0)
          .sort((a, b) => b.totalCostumes - a.totalCostumes);
        return { status: true, result: this._snake({ total: found.length, pokemon: found.slice(0, 30) }) };
      }

      const p = this._findPokemon(list, target);
      if (!p) throw new Error(`pokemon tidak ditemukan: ${target}`);
      const costumes = this._detailOf(list, p).costumes;
      return {
        status: true,
        result: this._snake({ pokemon: p.names?.English || "", dex: p.dexNr, total: costumes.length, costumes }),
      };
    } catch (e) {
      console.error("[PokemonGo][ERR] costume:", e.message);
      return { status: false, result: e.message };
    }
  }

  async item({ q = "", name = "" } = {}) {
    console.log("[PokemonGo] Menjalankan 'item'...");
    try {
      const target = String(name || q || "").trim().toLowerCase().replace(/\s+/g, "-");
      if (!target) throw new Error("Parameter 'q' (nama item, misal: poke-ball) wajib diisi.");

      const list = await this._getJson("items", "https://pokeapi.co/api/v2/item?limit=3000");
      const hit = list.results.find((x) => x.name === target) || list.results.find((x) => x.name.includes(target));
      if (!hit) throw new Error(`item tidak ditemukan: ${target}`);

      const d = await this._getJson(`item-${hit.name}`, hit.url);
      const en = (arr) => {
        const x = (arr || []).find((y) => y.language?.name === "en");
        return x ? x.effect || x.flavor_text || x.name || "" : "";
      };

      return {
        status: true,
        result: this._snake({
          name: hit.name,
          id: d.id,
          category: d.category?.name || null,
          cost: d.cost,
          attributes: (d.attributes || []).map((a) => a.name),
          effect: en(d.effect_entries),
          flavorText: en(d.flavor_text_entries),
          sprite: d.sprites?.default || "",
        }),
      };
    } catch (e) {
      console.error("[PokemonGo][ERR] item:", e.message);
      return { status: false, result: e.message };
    }
  }

  async evolution({ q = "", name = "", pokemon = "" } = {}) {
    console.log("[PokemonGo] Menjalankan 'evolution'...");
    try {
      const target = String(pokemon || name || q || "").trim();
      if (!target) throw new Error("Parameter 'q' (nama pokemon) wajib diisi.");

      const list = await this._pokedex();
      const p = this._findPokemon(list, target);
      if (!p) throw new Error(`pokemon tidak ditemukan: ${target}`);

      const pre = list
        .filter((x) => (x.evolutions || []).some((e) => e.id === p.id))
        .map((x) => ({ name: x.names?.English || "", dex: x.dexNr }));

      const chain = [];
      const walk = (cur, depth) => {
        if (depth > 3) return;
        for (const e of cur.evolutions || []) {
          chain.push({ from: cur.names?.English || "", ...this._evoSlim(list, e) });
          const next = list.find((x) => x.id === e.id);
          if (next) walk(next, depth + 1);
        }
      };
      walk(p, 0);

      return {
        status: true,
        result: this._snake({ pokemon: p.names?.English || "", dex: p.dexNr, evolvesFrom: pre, evolutions: chain }),
      };
    } catch (e) {
      console.error("[PokemonGo][ERR] evolution:", e.message);
      return { status: false, result: e.message };
    }
  }

  async top({ q = "attack", stat = "", type = "", gen = "" } = {}) {
    console.log("[PokemonGo] Menjalankan 'top'...");
    try {
      const targetStat = String(stat || q || "attack").trim().toLowerCase();
      if (!["attack", "defense", "stamina"].includes(targetStat)) {
        throw new Error("stat tidak dikenal, pilihan: attack, defense, stamina");
      }

      const list = await this._pokedex();
      let found = list.slice();
      if (type) {
        const t = String(type).toLowerCase();
        found = found.filter((p) =>
          [this._typeName(p.primaryType), this._typeName(p.secondaryType)].some((x) => x.toLowerCase() === t)
        );
      }
      if (gen) found = found.filter((p) => p.generation === this._num(gen));
      found.sort((a, b) => (b.stats?.[targetStat] || 0) - (a.stats?.[targetStat] || 0));

      return {
        status: true,
        result: this._snake({
          stat: targetStat,
          total: found.length,
          pokemon: found.slice(0, 20).map((p) => this._slim(p)),
        }),
      };
    } catch (e) {
      console.error("[PokemonGo][ERR] top:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "pokemongo",
  aliases: ["/api/game/pokemongo", "/api/tools/pokemongo", "/api/search/pokemongo"],
  description: "Pokemon GO Pokedex, Moves, Raid, Shadow, Eggs, Events, Counters & Evolution API (pokemon-go-api.github.io)",
  example: "?action=search&q=Pikachu",
  required: ["action"],
  options: {
    action: [
      "search",
      "detail",
      "moves",
      "raid",
      "shadow",
      "eggs",
      "research",
      "events",
      "weather",
      "type",
      "counters",
      "generation",
      "legendary",
      "mega",
      "costume",
      "item",
      "evolution",
      "top",
    ],
  },
  methods: ["GET", "POST"],
  async execute({ action, req, res, ...params }) {
    const valid = [
      "search",
      "detail",
      "moves",
      "raid",
      "shadow",
      "eggs",
      "research",
      "events",
      "weather",
      "type",
      "counters",
      "generation",
      "legendary",
      "mega",
      "costume",
      "item",
      "evolution",
      "top",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new PokemonGo();
    try {
      let response;
      switch (action) {
        case "search":
          response = await api.search(params);
          break;
        case "detail":
          response = await api.detail(params);
          break;
        case "moves":
          response = await api.moves(params);
          break;
        case "raid":
          response = await api.raid(params);
          break;
        case "shadow":
          response = await api.shadow();
          break;
        case "eggs":
          response = await api.eggs(params);
          break;
        case "research":
          response = await api.research(params);
          break;
        case "events":
          response = await api.events(params);
          break;
        case "weather":
          response = await api.weather(params);
          break;
        case "type":
          response = await api.type(params);
          break;
        case "counters":
          response = await api.counters(params);
          break;
        case "generation":
          response = await api.generation(params);
          break;
        case "legendary":
          response = await api.legendary(params);
          break;
        case "mega":
          response = await api.mega(params);
          break;
        case "costume":
          response = await api.costume(params);
          break;
        case "item":
          response = await api.item(params);
          break;
        case "evolution":
          response = await api.evolution(params);
          break;
        case "top":
          response = await api.top(params);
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