import axios from "axios";
import * as cheerio from "cheerio";

const BASE = "https://pesdb.net";
const HEAD = {
  "user-agent":
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36",
  "accept-language": "id-ID,id;q=0.9",
  referer: `${BASE}/efootball/players/`,
};

const POSITIONS = {
  GK: 0, CB: 1, LB: 2, RB: 3, DMF: 4, CMF: 5, LMF: 6,
  RMF: 7, AMF: 8, LWF: 9, RWF: 10, SS: 11, CF: 12,
};

const STYLES = [
  { id: "0", label: "Basic" }, { id: "1", label: "Goal Poacher" }, { id: "2", label: "Dummy Runner" },
  { id: "3", label: "Fox in the Box" }, { id: "4", label: "Prolific Winger" }, { id: "5", label: "Classic No. 10" },
  { id: "6", label: "Hole Player" }, { id: "7", label: "Box-to-Box" }, { id: "8", label: "Anchor Man" },
  { id: "10", label: "Extra Frontman" }, { id: "11", label: "Attacking Full-back" }, { id: "12", label: "Defensive Full-back" },
  { id: "13", label: "Deep-lying Forward" }, { id: "14", label: "Creative Playmaker" }, { id: "15", label: "Build Up" },
  { id: "18", label: "Roaming Flank" }, { id: "19", label: "Cross Specialist" }, { id: "20", label: "Orchestrator" },
  { id: "21", label: "Full-back Finisher" }, { id: "22", label: "Target Man" }, { id: "34", label: "Build-up GK" },
  { id: "35", label: "High Line GK" },
];

const STYLES2 = [
  { id: "0", label: "Basic" }, { id: "7", label: "Box-to-Box" }, { id: "8", label: "Anchor Man" },
  { id: "9", label: "The Destroyer" }, { id: "16", label: "Attacking GK" }, { id: "17", label: "Defensive GK" },
  { id: "23", label: "Press Back" }, { id: "24", label: "Front Line Pressure" }, { id: "25", label: "Front Line Poacher" },
  { id: "26", label: "Attack Outlet" }, { id: "27", label: "All-action Defender" }, { id: "28", label: "Pass Disruptor" },
  { id: "29", label: "Covering Role" }, { id: "30", label: "High Line Master" }, { id: "31", label: "Tough Marker" },
  { id: "32", label: "Deep Defender" }, { id: "33", label: "Sweeper GK" },
];

const CARD_TYPES = [
  { id: "standard", label: "Standard" }, { id: "legendary", label: "Legendary" },
  { id: "trending", label: "Trending" }, { id: "epic", label: "Epic" },
  { id: "big_time", label: "Big Time" }, { id: "highlight", label: "Highlight" },
  { id: "show_time", label: "Show Time" }, { id: "strike_arena", label: "Strike Arena" },
];

const LEAGUES = [
  { id: "0", label: "Other" }, { id: "1", label: "Scottish Premiership" }, { id: "2", label: "Danish League" },
  { id: "3", label: "VriendenLoterij Eredivisie" }, { id: "4", label: "English League" }, { id: "5", label: "English 2nd Division" },
  { id: "6", label: "Belgian League" }, { id: "7", label: "Ligue 1 McDonald's" }, { id: "8", label: "Ligue 2 BKT" },
  { id: "9", label: "Swiss League" }, { id: "10", label: "Italian League" }, { id: "11", label: "Italian 2nd Division" },
  { id: "12", label: "Spanish League" }, { id: "13", label: "Spanish 2nd Division" }, { id: "14", label: "Trendyol Süper Lig" },
  { id: "15", label: "Liga Portugal Betclic" }, { id: "16", label: "Other (Europe)" }, { id: "17", label: "Colombian League" },
  { id: "18", label: "Brasileirão Betano" }, { id: "19", label: "Brazilian 2nd Division" }, { id: "20", label: "Chilean League" },
  { id: "21", label: "Argentine League" }, { id: "22", label: "American League" }, { id: "23", label: "American League 2" },
  { id: "24", label: "Other (North & Central America)" }, { id: "25", label: "Korean League" },
  { id: "26", label: "2026/27 MEIJI YASUDA J1 LEAGUE" }, { id: "27", label: "2026/27 MEIJI YASUDA J2 LEAGUE" },
  { id: "28", label: "BYD SEALION 6 LEAGUE 1" }, { id: "29", label: "Liga Super Malaysia" },
  { id: "30", label: "AFC Champions League Elite™" }, { id: "31", label: "AFC Champions League Two™" },
  { id: "32", label: "Moroccan League" }, { id: "48", label: "Free Agent" },
];

const SKILLS = [
  { param: "s_scissors_feint", label: "Scissors Feint" }, { param: "s_double_touch", label: "Double Touch" },
  { param: "s_flip_flap", label: "Flip Flap" }, { param: "s_marseille_turn", label: "Marseille Turn" },
  { param: "s_sombrero", label: "Sombrero" }, { param: "s_chop_turn", label: "Chop Turn" },
  { param: "s_cut_behind_turn", label: "Cut Behind & Turn" }, { param: "s_scotch_move", label: "Scotch Move" },
  { param: "s_tap_trick", label: "Tap Trick" }, { param: "s_sole_control", label: "Sole Control" },
  { param: "s_momentum_dribbling", label: "Momentum Dribbling" }, { param: "s_acceleration_burst", label: "Acceleration Burst" },
  { param: "s_magnetic_feet", label: "Magnetic Feet" }, { param: "s_heading", label: "Heading" },
  { param: "s_bullet_header", label: "Bullet Header" }, { param: "s_long_range_curler", label: "Long-range Curler" },
  { param: "s_blitz_curler", label: "Blitz Curler" }, { param: "s_chip_shot_control", label: "Chip Shot Control" },
  { param: "s_knuckle_shot", label: "Knuckle Shot" }, { param: "s_dipping_shot", label: "Dipping Shot" },
  { param: "s_rising_shot", label: "Rising Shot" }, { param: "s_long_range_shooting", label: "Long-range Shooting" },
  { param: "s_low_screamer", label: "Low Screamer" }, { param: "s_snap_strike", label: "Snap Strike" },
  { param: "s_acrobatic_finishing", label: "Acrobatic Finishing" }, { param: "s_heel_trick", label: "Heel Trick" },
  { param: "s_first_time_shot", label: "First-time Shot" }, { param: "s_phenomenal_finishing", label: "Phenomenal Finishing" },
  { param: "s_willpower", label: "Willpower" }, { param: "s_one_touch_pass", label: "One-touch Pass" },
  { param: "s_through_passing", label: "Through Passing" }, { param: "s_weighted_pass", label: "Weighted Pass" },
  { param: "s_pinpoint_crossing", label: "Pinpoint Crossing" }, { param: "s_edged_crossing", label: "Edged Crossing" },
  { param: "s_outside_curler", label: "Outside Curler" }, { param: "s_rabona", label: "Rabona" },
  { param: "s_no_look_pass", label: "No Look Pass" }, { param: "s_game_changing_pass", label: "Game-changing Pass" },
  { param: "s_visionary_pass", label: "Visionary Pass" }, { param: "s_phenomenal_pass", label: "Phenomenal Pass" },
  { param: "s_low_lofted_pass", label: "Low Lofted Pass" }, { param: "s_gk_low_punt", label: "GK Low Punt" },
  { param: "s_gk_high_punt", label: "GK High Punt" }, { param: "s_long_throw", label: "Long Throw" },
  { param: "s_gk_long_throw", label: "GK Long Throw" }, { param: "s_penalty_specialist", label: "Penalty Specialist" },
  { param: "s_gk_penalty_saver", label: "GK Penalty Saver" }, { param: "s_gk_directing_defence", label: "GK Directing Defence" },
  { param: "s_gk_spirit_roar", label: "GK Spirit Roar" }, { param: "s_gamesmanship", label: "Gamesmanship" },
  { param: "s_man_marking", label: "Man Marking" }, { param: "s_track_back", label: "Track Back" },
  { param: "s_interception", label: "Interception" }, { param: "s_blocker", label: "Blocker" },
  { param: "s_aerial_superiority", label: "Aerial Superiority" }, { param: "s_sliding_tackle", label: "Sliding Tackle" },
  { param: "s_long_reach_tackle", label: "Long-reach Tackle" }, { param: "s_power_tackle", label: "Power Tackle" },
  { param: "s_fortress", label: "Fortress" }, { param: "s_acrobatic_clearance", label: "Acrobatic Clearance" },
  { param: "s_aerial_fort", label: "Aerial Fort" }, { param: "s_shadow_hunt", label: "Shadow Hunt" },
  { param: "s_captaincy", label: "Captaincy" }, { param: "s_attack_trigger", label: "Attack Trigger" },
  { param: "s_super_sub", label: "Super-sub" }, { param: "s_fighting_spirit", label: "Fighting Spirit" },
  { param: "s_attacking_surge", label: "Attacking Surge" },
];

const AI_STYLES = [
  { param: "p_trickster", label: "Trickster" }, { param: "p_mazing_run", label: "Mazing Run" },
  { param: "p_speeding_bullet", label: "Speeding Bullet" }, { param: "p_incisive_run", label: "Incisive Run" },
  { param: "p_long_ball_expert", label: "Long Ball Expert" }, { param: "p_early_cross", label: "Early Cross" },
  { param: "p_long_ranger", label: "Long Ranger" },
];

const SORTS = [
  "time_added", "id", "name", "shirt_name", "name_ja", "name_zh", "shirt_number", "shirt_number_national",
  "team_name", "nationality", "overall_rating", "overall_at_max_level", "age", "height", "weight", "max_level",
  "player_value", "sum_of_abilities", "avg_of_abilities", "offensive_awareness", "ball_control", "dribbling",
  "tight_possession", "low_pass", "lofted_pass", "finishing", "heading", "set_piece_taking", "curl",
  "defensive_awareness", "tackling", "aggression", "defensive_engagement", "gk_awareness", "gk_catching",
  "gk_parrying", "gk_reflexes", "gk_reach", "speed", "acceleration", "kicking_power", "jumping",
  "physical_contact", "balance", "stamina", "rating_as_gk", "rating_as_cb", "rating_as_lb", "rating_as_rb",
  "rating_as_dmf", "rating_as_cmf", "rating_as_lmf", "rating_as_rmf", "rating_as_amf", "rating_as_lwf",
  "rating_as_rwf", "rating_as_ss", "rating_as_cf", "neck_length", "neck_size", "shoulder_height",
  "shoulder_width", "chest_measurement", "waist_size", "arm_size", "arm_length", "thigh_size", "calf_size",
  "leg_length", "leg_coverage_radius", "arm_coverage_radius", "jump_height", "torso_collision", "leg_length_height",
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class EFootball {
  constructor() {
    this.base = BASE;
    this.headers = HEAD;
    this.client = axios.create({
      baseURL: this.base,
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

  _findIn(list, q) {
    const s = String(q).toLowerCase();
    return list.find((x) => x.label.toLowerCase() === s) || list.find((x) => x.label.toLowerCase().includes(s));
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

  async _getHtml(path, params) {
    const r = await this._request({ url: path, params });
    if (r.status !== 200) throw new Error(`${path}: HTTP ${r.status}`);
    if (typeof r.data !== "string") throw new Error(`${path}: response bukan HTML`);
    return cheerio.load(r.data);
  }

  async _catalog(name) {
    const r = await this._request({
      url: "/search-options.php",
      params: { catalog: name },
      headers: { accept: "application/json" },
    });
    if (r.status !== 200 || !Array.isArray(r.data)) {
      throw new Error(`catalog ${name}: HTTP ${r.status}`);
    }
    return r.data;
  }

  _cardOf($, el) {
    const a = $(el).find(".efootball-result-name a").first();
    const img = $(el).find(".efootball-result-image img").first();
    const alt = img.attr("alt") || "";
    const m = alt.match(/—\s*([A-Z]+),\s*OVR\s*(\d+),\s*MAX\s*(\d+)/);
    const href = a.attr("href") || $(el).find(".efootball-result-image").attr("href") || "";
    const pack = $(el).find(".efootball-result-pack").first();

    return {
      name: a.text().trim(),
      id: (href.match(/-(\d+)$/) || [])[1] || "",
      position: m ? m[1] : "",
      overall: m ? Number(m[2]) : 0,
      maxOverall: m ? Number(m[3]) : 0,
      cardType: $(el).find(".card-type").first().text().trim(),
      pack: pack.text().trim(),
      packId: (pack.attr("href") || "").match(/featured=(\d+)/)?.[1] || "",
      image: img.attr("src") ? new URL(img.attr("src"), this.base).toString() : "",
      url: href ? new URL(href, this.base).toString() : "",
    };
  }

  async _searchPlayers(params) {
    const $ = await this._getHtml("/efootball/players/", params);
    const players = $(".efootball-result-card")
      .map((_, el) => this._cardOf($, el))
      .get()
      .filter((p) => p.name && p.url);
    const totalText = $("body").text().match(/([\d,]+)\s+results/);
    return {
      total: totalText ? this._num(totalText[1]) : players.length,
      players,
    };
  }

  async _playersBy(params, limit = 20) {
    const found = await this._searchPlayers({ sort: "overall_at_max_level", order: "desc", ...params });
    return { total: found.total, players: found.players.slice(0, limit) };
  }

  async _detailOf(url) {
    const path = url.startsWith("http") ? new URL(url).pathname : url;
    const $ = await this._getHtml(path);

    const name = $("#player-name").first().text().trim();
    if (!name) throw new Error("detail: pemain tidak ditemukan");

    const heroDl = {};
    $(".player-hero-summary dl > div").each((_, el) => {
      heroDl[$(el).find("dt").text().trim()] = $(el).find("dd").text().trim().replace(/\s+/g, " ");
    });

    const styles = $(".playing-style-row strong").map((_, el) => $(el).text().trim()).get();
    const clubRow = $(".player-club-row a").map((_, el) => $(el).text().trim()).get();

    const stats = {};
    $(".ability-group").each((_, g) => {
      const group = $(g).find("h3").first().text().trim();
      const rows = {};
      $(g).find(".ability-row").each((__, el) => {
        rows[$(el).find("span").first().text().trim()] = this._num($(el).find("strong").first().text());
      });
      if (group && Object.keys(rows).length) stats[group] = rows;
    });

    const info = {};
    $(".player-info-panel dl > div").each((_, el) => {
      const k = $(el).find("dt").first().text().trim();
      const v = $(el).find("dd").first().text().trim().replace(/\s+/g, " ");
      if (k && v && !(k in info)) info[k] = v;
    });

    const skillCols = $(".combined-skill-column");
    const skills = skillCols.eq(0).find(".skill-chips a").map((_, el) => $(el).text().trim()).get();
    const aiStyles = skillCols.eq(1).find(".skill-chips a").map((_, el) => $(el).text().trim()).get();

    const img = $(".player-hero-card img").first().attr("src") || "";
    const footer = $(".player-hero-footer").text().replace(/\s+/g, " ").trim();

    const versions = $(".other-version-card")
      .map((_, el) => {
        const a = $(el).find("a.other-version-card-image").first();
        const href = a.attr("href") || "";
        return {
          cardType: $(el).find(".card-type").first().text().trim(),
          pack: $(el).find(".other-version-pack").first().text().trim(),
          id: (href.match(/-(\d+)$/) || [])[1] || "",
          url: href ? new URL(href, this.base).toString() : "",
        };
      })
      .get()
      .filter((v) => v.url);

    return {
      name,
      id: (path.match(/-(\d+)\/?$/) || [])[1] || "",
      position: $("[data-current-position]").first().text().trim(),
      secondaryPositions: (info["Secondary Positions"] || "").split(",").map((s) => s.trim()).filter(Boolean),
      overall: this._num($("[data-current-overall]").first().text()),
      maxOverall: this._num($("[data-current-max]").first().text()),
      cardType: $(".player-hero-card-type").first().text().trim(),
      attackingStyle: styles[0] || "",
      defensiveStyle: styles[1] || "",
      nationality: info.Nationality || clubRow[0] || "",
      club: info.Club || (clubRow.length > 1 ? clubRow[1] : ""),
      league: info.League || "",
      height: heroDl.Height || info.Height || "",
      weight: heroDl.Weight || info.Weight || "",
      age: this._num(heroDl.Age || info.Age),
      rating: heroDl.Rating || "",
      strongerFoot: heroDl["Stronger Foot"] || info["Stronger Foot"] || "",
      weakFootUsage: info["Weak Foot Usage"] || "",
      weakFootAccuracy: info["Weak Foot Accuracy"] || "",
      form: info.Form || "",
      injuryResistance: info["Injury Resistance"] || "",
      packInfo: footer,
      physique: Object.fromEntries(
        $(".player-info-panel")
          .filter((_, el) => /Physique|Derived/.test($(el).find("h3").first().text()))
          .find("dl > div")
          .map((_, el) => [[$(el).find("dt").first().text().trim(), $(el).find("dd").first().text().trim()]])
          .get()
          .filter(([k, v]) => k && v)
      ),
      boosters: $(".progression-booster-list").text().replace(/\s+/g, " ").trim(),
      stats,
      skills,
      aiPlayingStyles: aiStyles,
      image: img ? new URL(img, this.base).toString() : "",
      url: this.base + path,
      otherVersions: versions,
    };
  }

  async _resolvePlayer(input) {
    const q = String(input || "").trim();
    if (/^https?:\/\//.test(q) || q.startsWith("/efootball/players/") || q.startsWith("/efootball/authentic/")) {
      return this._detailOf(q);
    }
    const found = await this._searchPlayers({ name: q, sort: "overall_at_max_level", order: "desc" });
    if (!found.players.length) throw new Error(`pemain tidak ditemukan: ${q}`);
    return this._detailOf(found.players[0].url);
  }

  async home() {
    console.log("[eFootball] Menjalankan 'home'...");
    try {
      const $ = await this._getHtml("/efootball/");
      const packs = $(".home-packs-section .pack-card-link")
        .map((_, el) => {
          const href = $(el).attr("href") || "";
          return {
            name: $(el).find("h3").first().text().trim(),
            type: $(el).find(".pack-card-type").first().text().trim(),
            players: this._num($(el).find(".pack-card-meta span").first().text()),
            date: $(el).find("time").first().attr("datetime") || "",
            url: href ? new URL(href, this.base).toString() : "",
          };
        })
        .get()
        .filter((p) => p.name);

      const players = $(".home-player-card")
        .map((_, el) => {
          const a = $(el).find("a").first();
          const href = a.attr("href") || "";
          const img = $(el).find("img").first().attr("src") || "";
          return {
            name: $(el).find("h2").first().text().trim(),
            id: (href.match(/-(\d+)$/) || [])[1] || "",
            image: img ? new URL(img, this.base).toString() : "",
            url: href ? new URL(href, this.base).toString() : "",
          };
        })
        .get()
        .filter((p) => p.name && p.url);

      if (!packs.length && !players.length) throw new Error("home: hasil kosong");
      return { status: true, result: this._snake({ latestPacks: packs, latestPlayers: players }) };
    } catch (e) {
      console.error("[eFootball][ERR] home:", e.message);
      return { status: false, result: e.message };
    }
  }

  async search({ q = "", name = "", query = "", limit = 20, ...flags } = {}) {
    console.log("[eFootball] Menjalankan 'search'...");
    try {
      const term = String(q || name || query || "").trim();
      const params = { sort: "overall_at_max_level", order: "desc" };
      if (term && term !== "all") params.name = term;
      if (flags.page) params.page = Math.max(1, this._num(flags.page) || 1);

      if (flags.pos) {
        const p = String(flags.pos).toUpperCase();
        if (!(p in POSITIONS)) throw new Error(`posisi tidak dikenal: ${flags.pos}`);
        params["pos[0]"] = POSITIONS[p];
      }
      if (flags.type) {
        const t =
          this._findIn(CARD_TYPES, String(flags.type).replace(/-/g, " ")) ||
          CARD_TYPES.find((x) => x.id === String(flags.type));
        if (!t) throw new Error(`tipe kartu tidak dikenal, pilihan: ${CARD_TYPES.map((x) => x.id).join(", ")}`);
        params.type = t.id;
      }
      if (flags.style) {
        const s = this._findIn(STYLES, flags.style);
        if (!s) throw new Error(`playing style tidak dikenal: ${flags.style}`);
        params["playing_style[0]"] = s.id;
      }
      if (flags.skill) {
        const s = this._findIn(SKILLS, flags.skill);
        if (!s) throw new Error(`skill tidak dikenal: ${flags.skill}`);
        params[s.param] = 1;
      }
      if (flags.club) {
        const c = this._findIn(await this._catalog("clubs"), flags.club);
        if (!c) throw new Error(`club tidak ditemukan: ${flags.club}`);
        params.team_id = c.id;
      }
      if (flags.nationality) {
        const n = this._findIn(await this._catalog("nationalities"), flags.nationality);
        if (!n) throw new Error(`negara tidak ditemukan: ${flags.nationality}`);
        params.nationality_id = n.id;
      }
      if (flags.league) {
        const l = this._findIn(LEAGUES, flags.league);
        if (!l) throw new Error(`liga tidak ditemukan: ${flags.league}`);
        params["league[0]"] = l.id;
      }
      if (flags.foot) params.foot = /left|kiri/i.test(flags.foot) ? 1 : 0;
      if (flags.condition) params["condition[0]"] = "EDCBA".indexOf(String(flags.condition).toUpperCase());
      if (flags.availability) params.availability = flags.availability;

      const ranges = {
        overall_min: "overall_rating[min]", "overall-min": "overall_rating[min]",
        overall_max: "overall_rating[max]", "overall-max": "overall_rating[max]",
        max_min: "overall_at_max_level[min]", "max-min": "overall_at_max_level[min]",
        max_max: "overall_at_max_level[max]", "max-max": "overall_at_max_level[max]",
        age_min: "age[min]", "age-min": "age[min]",
        age_max: "age[max]", "age-max": "age[max]",
        height_min: "height[min]", "height-min": "height[min]",
        height_max: "height[max]", "height-max": "height[max]",
        weight_min: "weight[min]", "weight-min": "weight[min]",
        weight_max: "weight[max]", "weight-max": "weight[max]",
        speed_min: "speed[min]", "speed-min": "speed[min]",
        finishing_min: "finishing[min]", "finishing-min": "finishing[min]",
        dribbling_min: "dribbling[min]", "dribbling-min": "dribbling[min]",
        stamina_min: "stamina[min]", "stamina-min": "stamina[min]",
        value_max: "player_value[max]", "value-max": "player_value[max]",
      };
      for (const [k, v] of Object.entries(ranges)) {
        if (flags[k] !== undefined && flags[k] !== "") params[v] = flags[k];
      }

      if (flags.sort) {
        if (!SORTS.includes(flags.sort)) {
          throw new Error("sort tidak dikenal, contoh: overall_at_max_level, speed, finishing, age, height");
        }
        params.sort = flags.sort;
      }
      if (flags.order) params.order = flags.order === "asc" ? "asc" : "desc";

      const found = await this._searchPlayers(params);
      if (!found.players.length) throw new Error(`pemain tidak ditemukan: ${term || "filter ini"}`);

      return {
        status: true,
        result: this._snake({
          query: term,
          page: params.page || 1,
          total: found.total,
          players: found.players.slice(0, Math.min(24, Math.max(1, Number(limit) || 20))),
        }),
      };
    } catch (e) {
      console.error("[eFootball][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async detail({ q = "", name = "", url = "" } = {}) {
    console.log("[eFootball] Menjalankan 'detail'...");
    try {
      const target = String(url || q || name || "").trim();
      if (!target) throw new Error("Parameter 'q' (nama/url pemain) wajib diisi.");
      const data = await this._resolvePlayer(target);
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[eFootball][ERR] detail:", e.message);
      return { status: false, result: e.message };
    }
  }

  async packs({ q = "latest", name = "", slug = "" } = {}) {
    console.log("[eFootball] Menjalankan 'packs'...");
    try {
      const target = String(slug || name || q || "latest").trim();
      const $ = await this._getHtml("/efootball/packs/");
      const list = $(".pack-card-link")
        .map((_, el) => {
          const href = $(el).attr("href") || "";
          return {
            name: $(el).find("h3").first().text().trim(),
            type: $(el).find(".pack-card-type").first().text().trim(),
            players: this._num($(el).find(".pack-card-meta span").first().text()),
            date: $(el).find("time").first().attr("datetime") || $(el).find("time").first().text().trim(),
            slug: href.replace("/efootball/packs/", ""),
            url: href ? new URL(href, this.base).toString() : "",
          };
        })
        .get()
        .filter((p) => p.name && p.url);

      if (!list.length) throw new Error("packs: hasil kosong");
      if (target.toLowerCase() === "latest" || target.toLowerCase() === "list") {
        return { status: true, result: this._snake({ total: list.length, packs: list.slice(0, 30) }) };
      }

      const hit = list.find((p) => p.slug === target || p.name.toLowerCase().includes(target.toLowerCase()));
      if (!hit) throw new Error(`pack tidak ditemukan: ${target}`);

      const $p = await this._getHtml(`/efootball/packs/${hit.slug}`);
      const players = $p(".home-player-card")
        .map((_, el) => {
          const a = $p(el).find("a").first();
          const href = a.attr("href") || "";
          const img = $p(el).find("img").first().attr("src") || "";
          return {
            name: $p(el).find("h2").first().text().trim(),
            id: (href.match(/-(\d+)$/) || [])[1] || "",
            image: img ? new URL(img, this.base).toString() : "",
            url: href ? new URL(href, this.base).toString() : "",
          };
        })
        .get()
        .filter((p) => p.name && p.url);

      return { status: true, result: this._snake({ ...hit, total: players.length, players }) };
    } catch (e) {
      console.error("[eFootball][ERR] packs:", e.message);
      return { status: false, result: e.message };
    }
  }

  async manager({ q = "top", name = "" } = {}) {
    console.log("[eFootball] Menjalankan 'manager'...");
    try {
      const target = String(name || q || "top").trim();
      const r = await this._request({
        url: "/progression-managers.php",
        headers: { accept: "application/json" },
      });
      if (r.status !== 200 || !r.data || !Array.isArray(r.data.items)) {
        throw new Error(`manager: HTTP ${r.status}`);
      }

      const all = r.data.items
        .map((m) => ({
          id: String(m.id),
          name: m.label,
          proficiency: m.proficiency,
          boosters: (m.boosters || []).map((b) => ({ stat: b.label, add: b.add })),
        }))
        .sort((a, b) => b.proficiency - a.proficiency);

      const list =
        target.toLowerCase() === "top"
          ? all.slice(0, 20)
          : all.filter((m) => m.name.toLowerCase().includes(target.toLowerCase())).slice(0, 20);

      if (!list.length) throw new Error(`manager tidak ditemukan: ${target}`);
      return { status: true, result: this._snake({ query: target, total: list.length, managers: list }) };
    } catch (e) {
      console.error("[eFootball][ERR] manager:", e.message);
      return { status: false, result: e.message };
    }
  }

  async compare({ q = "", p1 = "", p2 = "", player1 = "", player2 = "" } = {}) {
    console.log("[eFootball] Menjalankan 'compare'...");
    try {
      let aInput = player1 || p1;
      let bInput = player2 || p2;
      if (!aInput || !bInput) {
        const parts = String(q || "")
          .split(/\s+vs\s+|\s*\|\s*/i)
          .map((s) => s.trim())
          .filter(Boolean);
        if (parts.length !== 2) {
          throw new Error('Format compare: q="Haaland vs Mbappe" atau player1=...&player2=...');
        }
        [aInput, bInput] = parts;
      }

      const [a, b] = await Promise.all([this._resolvePlayer(aInput), this._resolvePlayer(bInput)]);
      const flat = (p) => Object.assign({}, ...Object.values(p.stats));
      const fa = flat(a);
      const fb = flat(b);
      const stats = {};
      for (const k of Object.keys(fa)) {
        if (k in fb) stats[k] = { [a.name]: fa[k], [b.name]: fb[k], diff: fa[k] - fb[k] };
      }

      const slim = (p) => ({
        name: p.name,
        position: p.position,
        overall: p.overall,
        maxOverall: p.maxOverall,
        cardType: p.cardType,
        club: p.club,
        nationality: p.nationality,
        attackingStyle: p.attackingStyle,
        skills: p.skills,
        image: p.image,
        url: p.url,
      });

      return {
        status: true,
        result: this._snake({
          players: [slim(a), slim(b)],
          overallDiff: a.maxOverall - b.maxOverall,
          stats,
        }),
      };
    } catch (e) {
      console.error("[eFootball][ERR] compare:", e.message);
      return { status: false, result: e.message };
    }
  }

  async top({ pos = "", q = "CF", limit = 10 } = {}) {
    console.log("[eFootball] Menjalankan 'top'...");
    try {
      const p = String(pos || q || "CF").trim().toUpperCase();
      if (!(p in POSITIONS)) {
        throw new Error(`posisi tidak dikenal, pilihan: ${Object.keys(POSITIONS).join(", ")}`);
      }
      const found = await this._searchPlayers({
        "pos[0]": POSITIONS[p],
        sort: "overall_at_max_level",
        order: "desc",
      });
      if (!found.players.length) throw new Error(`top ${p}: hasil kosong`);
      const lim = Math.min(24, Math.max(1, this._num(limit) || 10));
      return { status: true, result: this._snake({ position: p, total: found.total, players: found.players.slice(0, lim) }) };
    } catch (e) {
      console.error("[eFootball][ERR] top:", e.message);
      return { status: false, result: e.message };
    }
  }

  async latest({ mode = "", q = "latest", page = 1 } = {}) {
    console.log("[eFootball] Menjalankan 'latest'...");
    try {
      const m = String(mode || q || "latest").trim().toLowerCase();
      const params =
        m === "trending"
          ? { type: "trending", sort: "overall_at_max_level", order: "desc" }
          : { sort: "time_added", order: "desc" };
      if (page) params.page = Math.max(1, this._num(page) || 1);

      const found = await this._searchPlayers(params);
      if (!found.players.length) throw new Error("latest: hasil kosong");
      return {
        status: true,
        result: this._snake({
          mode: m === "trending" ? "trending" : "latest",
          total: found.total,
          players: found.players.slice(0, 20),
        }),
      };
    } catch (e) {
      console.error("[eFootball][ERR] latest:", e.message);
      return { status: false, result: e.message };
    }
  }

  async random() {
    console.log("[eFootball] Menjalankan 'random'...");
    try {
      const r = await this._request({
        method: "post",
        url: "/efootball/players/random/",
        maxRedirects: 0,
      });
      const loc = r.headers?.location;
      if (!loc) throw new Error(`random: HTTP ${r.status}`);
      return { status: true, result: this._snake(await this._detailOf(new URL(loc, this.base).pathname)) };
    } catch (e) {
      console.error("[eFootball][ERR] random:", e.message);
      return { status: false, result: e.message };
    }
  }

  async club({ q = "", name = "", club = "" } = {}) {
    console.log("[eFootball] Menjalankan 'club'...");
    try {
      const target = String(club || name || q || "").trim();
      if (!target) throw new Error("Parameter 'q' (nama club) wajib diisi.");
      const clubs = await this._catalog("clubs");
      const hit = this._findIn(clubs, target);
      if (!hit) throw new Error(`club tidak ditemukan: ${target}`);
      const matches = clubs.filter((c) => c.label.toLowerCase().includes(target.toLowerCase())).slice(0, 10);
      const found = await this._playersBy({ team_id: hit.id });
      return {
        status: true,
        result: this._snake({ club: hit, matches, totalPlayers: found.total, players: found.players }),
      };
    } catch (e) {
      console.error("[eFootball][ERR] club:", e.message);
      return { status: false, result: e.message };
    }
  }

  async nationality({ q = "", name = "", nationality = "" } = {}) {
    console.log("[eFootball] Menjalankan 'nationality'...");
    try {
      const target = String(nationality || name || q || "list").trim();
      const list = await this._catalog("nationalities");
      if (target.toLowerCase() === "list") {
        return { status: true, result: this._snake({ total: list.length, nationalities: list }) };
      }
      const hit = this._findIn(list, target);
      if (!hit) throw new Error(`negara tidak ditemukan: ${target}`);
      const found = await this._playersBy({ nationality_id: hit.id });
      return {
        status: true,
        result: this._snake({ nationality: hit, totalPlayers: found.total, players: found.players }),
      };
    } catch (e) {
      console.error("[eFootball][ERR] nationality:", e.message);
      return { status: false, result: e.message };
    }
  }

  async league({ q = "list", name = "", league = "" } = {}) {
    console.log("[eFootball] Menjalankan 'league'...");
    try {
      const target = String(league || name || q || "list").trim();
      if (target.toLowerCase() === "list") {
        return { status: true, result: this._snake({ total: LEAGUES.length, leagues: LEAGUES }) };
      }
      const hit = this._findIn(LEAGUES, target);
      if (!hit) throw new Error(`liga tidak ditemukan: ${target}`);
      const found = await this._playersBy({ "league[0]": hit.id });
      return {
        status: true,
        result: this._snake({ league: hit, totalPlayers: found.total, players: found.players }),
      };
    } catch (e) {
      console.error("[eFootball][ERR] league:", e.message);
      return { status: false, result: e.message };
    }
  }

  async skill({ q = "list", name = "", skill = "" } = {}) {
    console.log("[eFootball] Menjalankan 'skill'...");
    try {
      const target = String(skill || name || q || "list").trim();
      if (target.toLowerCase() === "list") {
        return {
          status: true,
          result: this._snake({
            total: SKILLS.length,
            skills: SKILLS.map((s) => s.label),
            aiPlayingStyles: AI_STYLES.map((s) => s.label),
          }),
        };
      }
      const hit = this._findIn(SKILLS, target);
      if (hit) {
        const found = await this._playersBy({ [hit.param]: 1 });
        return { status: true, result: this._snake({ skill: hit.label, totalPlayers: found.total, players: found.players }) };
      }
      const ai = this._findIn(AI_STYLES, target);
      if (ai) {
        const found = await this._playersBy({ [ai.param]: 1 });
        return {
          status: true,
          result: this._snake({ aiPlayingStyle: ai.label, totalPlayers: found.total, players: found.players }),
        };
      }
      throw new Error(`skill tidak ditemukan: ${target}`);
    } catch (e) {
      console.error("[eFootball][ERR] skill:", e.message);
      return { status: false, result: e.message };
    }
  }

  async style({ q = "list", name = "", style = "" } = {}) {
    console.log("[eFootball] Menjalankan 'style'...");
    try {
      const target = String(style || name || q || "list").trim();
      if (target.toLowerCase() === "list") {
        return {
          status: true,
          result: this._snake({
            playingStyles: STYLES.map((s) => s.label),
            defensiveStyles: STYLES2.map((s) => s.label),
            cardTypes: CARD_TYPES,
          }),
        };
      }
      const hit = this._findIn(STYLES, target);
      if (hit) {
        const found = await this._playersBy({ "playing_style[0]": hit.id });
        return { status: true, result: this._snake({ playingStyle: hit.label, totalPlayers: found.total, players: found.players }) };
      }
      const hit2 = this._findIn(STYLES2, target);
      if (hit2) {
        const found = await this._playersBy({ "playing_style_2[0]": hit2.id });
        return {
          status: true,
          result: this._snake({ defensiveStyle: hit2.label, totalPlayers: found.total, players: found.players }),
        };
      }
      throw new Error(`style tidak ditemukan: ${target}`);
    } catch (e) {
      console.error("[eFootball][ERR] style:", e.message);
      return { status: false, result: e.message };
    }
  }

  async updates({ q = "latest", version = "", category = "new", page = 1 } = {}) {
    console.log("[eFootball] Menjalankan 'updates'...");
    try {
      const $ = await this._getHtml("/efootball/updates/");
      const versions = $(".update-release-card")
        .map((_, el) => ({
          version: $(el).find("h2,h3").first().text().trim().replace(/^Version\s*/i, ""),
          categories: $(el)
            .find('a[href*="/updates/"]')
            .map((__, a) => ({
              name: $(a).text().trim().replace(/\s+/g, " "),
              url: new URL($(a).attr("href"), this.base).toString(),
            }))
            .get(),
        }))
        .get()
        .filter((v) => v.version);

      if (!versions.length) throw new Error("updates: hasil kosong");
      const raw = String(version || q || "latest").trim();
      if (!version && (raw.toLowerCase() === "latest" || raw.toLowerCase() === "list")) {
        return { status: true, result: this._snake({ total: versions.length, versions: versions.slice(0, 10) }) };
      }

      const parts = raw.split(/\s+/);
      const ver = parts[0].replace(/^v/i, "");
      const cat = String(parts[1] || category || "new").toLowerCase();
      if (!["new", "modified", "removed", "transfers"].includes(cat)) {
        throw new Error("kategori: new, modified, removed, transfers");
      }

      const pg = Math.max(1, this._num(page) || 1);
      const $u = await this._getHtml(`/efootball/updates/${ver}/${cat}`, { page: pg });
      const players = $u(".player-results-table tbody tr")
        .map((_, el) => {
          const cells = $u(el).find("td").map((__, c) => $u(c).text().trim()).get();
          const href = $u(el).find("a").first().attr("href") || "";
          return {
            position: cells[0] || "",
            name: cells[1] || "",
            club: cells[2] || "",
            nationality: cells[3] || "",
            overall: this._num(cells[4]),
            url: href ? new URL(href, this.base).toString() : "",
          };
        })
        .get()
        .filter((p) => p.name);

      if (!players.length) throw new Error(`updates ${ver} ${cat}: hasil kosong`);
      const meta = $u(".update-detail-meta").text().replace(/\s+/g, " ").trim();
      return { status: true, result: this._snake({ version: ver, category: cat, page: pg, meta, total: players.length, players }) };
    } catch (e) {
      console.error("[eFootball][ERR] updates:", e.message);
      return { status: false, result: e.message };
    }
  }

  async authentic({ q = "", name = "", url = "" } = {}) {
    console.log("[eFootball] Menjalankan 'authentic'...");
    try {
      const target = String(url || name || q || "").trim();
      if (!target) throw new Error("Parameter 'q' (nama pemain) wajib diisi.");
      if (/^https?:\/\//.test(target) || target.startsWith("/efootball/authentic/")) {
        return { status: true, result: this._snake(await this._detailOf(target)) };
      }

      const $ = await this._getHtml("/efootball/authentic/players/", { name: target });
      const players = $(".efootball-result-card")
        .map((_, el) => this._cardOf($, el))
        .get()
        .filter((p) => p.name && p.url);
      if (!players.length) throw new Error(`pemain authentic tidak ditemukan: ${target}`);

      const detail = await this._detailOf(new URL(players[0].url).pathname);
      return { status: true, result: this._snake({ query: target, total: players.length, players, detail }) };
    } catch (e) {
      console.error("[eFootball][ERR] authentic:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "efootball",
  aliases: ["/api/game/efootball", "/api/tools/efootball", "/api/search/efootball"],
  description: "eFootball / PESDB Player, Pack, Manager, Compare & Update Scraper API (pesdb.net)",
  example: "?action=search&q=Haaland",
  required: ["action"],
  options: {
    action: [
      "home",
      "search",
      "detail",
      "latest",
      "random",
      "packs",
      "manager",
      "compare",
      "top",
      "club",
      "nationality",
      "league",
      "skill",
      "style",
      "updates",
      "authentic",
    ],
  },
  methods: ["GET", "POST"],
  async execute({ action, req, res, ...params }) {
    const valid = [
      "home",
      "search",
      "detail",
      "latest",
      "random",
      "packs",
      "manager",
      "compare",
      "top",
      "club",
      "nationality",
      "league",
      "skill",
      "style",
      "updates",
      "authentic",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new EFootball();
    try {
      let response;
      switch (action) {
        case "home":
          response = await api.home();
          break;
        case "search":
          response = await api.search(params);
          break;
        case "detail":
          response = await api.detail(params);
          break;
        case "latest":
          response = await api.latest(params);
          break;
        case "random":
          response = await api.random();
          break;
        case "packs":
          response = await api.packs(params);
          break;
        case "manager":
          response = await api.manager(params);
          break;
        case "compare":
          response = await api.compare(params);
          break;
        case "top":
          response = await api.top(params);
          break;
        case "club":
          response = await api.club(params);
          break;
        case "nationality":
          response = await api.nationality(params);
          break;
        case "league":
          response = await api.league(params);
          break;
        case "skill":
          response = await api.skill(params);
          break;
        case "style":
          response = await api.style(params);
          break;
        case "updates":
          response = await api.updates(params);
          break;
        case "authentic":
          response = await api.authentic(params);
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