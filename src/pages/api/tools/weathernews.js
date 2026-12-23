import axios from "axios";

const APLAPI = "https://aplapi.weathernews.jp";
const MLTAPI = "https://mltapi.weathernews.jp";
const SITE = "https://site.weathernews.jp";
const APLTILE = "https://apltile.weathernews.jp";

const WX_CODE_NOTE =
  "Weather (WX) codes are returned raw and unmapped: no verified code-to-label table was found, so no label is invented.";
const WIND_DIRECTION_NOTE =
  "Wind direction is a raw 1-16 index; the exact compass origin was not verified, so it is not converted to a compass label.";
const PREMIUM_FRAME_NOTE =
  "Frames flagged premium by Weathernews are always excluded by this module; only their counts are reported.";

const RAIN_REGION_PATHS = {
  global: "glbl",
  jp: "jp",
  japan: "jp",
  america: "us",
  america_alaska: "us_ak",
  america_hawaii: "us_hi",
  australia: "au",
  brazil: "br",
  europe: "eu",
  guam: "gu",
  italy: "it",
  puertorico: "pr",
  taiwan: "tw",
  thailand: "th",
  turkey: "tr",
  vietnam: "vn",
};

class Weathernews {
  constructor() {
    this.ua = "okhttp/4.12.0";
    this.client = axios.create({
      timeout: 20_000,
      headers: {
        "user-agent": this.ua,
        accept: "application/json",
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
    return s === "true" || s === "1" || s === "yes";
  }

  _clean(value) {
    if (Array.isArray(value)) return value.map((v) => this._clean(v)).filter((item) => item !== undefined);
    if (value && typeof value === "object") {
      const out = {};
      for (const [key, item] of Object.entries(value)) {
        const cleaned = this._clean(item);
        if (cleaned !== undefined && !(Array.isArray(cleaned) && !cleaned.length)) out[key] = cleaned;
      }
      return Object.keys(out).length ? out : undefined;
    }
    if (value === undefined || value === "") return undefined;
    return value;
  }

  _num(value) {
    return value === -999 || value === "-999" ? null : value ?? null;
  }

  _iso(epoch) {
    return Number.isFinite(epoch) && epoch > 0 ? new Date(epoch * 1000).toISOString() : undefined;
  }

  _stripHtml(text) {
    return String(text || "").replace(/<BR\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").trim();
  }

  _parseLatLon(lat, lon) {
    const latNum = lat === "" || lat === null || lat === undefined ? NaN : Number(lat);
    const lonNum = lon === "" || lon === null || lon === undefined ? NaN : Number(lon);
    if (!Number.isFinite(latNum) || !Number.isFinite(lonNum) || Math.abs(latNum) > 90 || Math.abs(lonNum) > 180) {
      throw new Error(`Koordinat lat/lon tidak valid: lat=${lat}, lon=${lon}`);
    }
    return { lat: latNum, lon: lonNum };
  }

  async _req(url) {
    const res = await this.client.get(url);
    if (res.status >= 400) {
      throw new Error(`Weathernews HTTP ${res.status} untuk ${url}`);
    }
    if (!res.data || typeof res.data !== "object") {
      throw new Error(`Weathernews mengembalikan non-JSON (HTTP ${res.status}) untuk ${url}`);
    }
    return res.data;
  }

  _observation(raw = {}, keys) {
    return this._clean({
      time: raw[keys.time],
      timeIso: this._iso(raw[keys.time]),
      weatherCode: this._num(raw[keys.weather]),
      temperatureC: this._num(raw[keys.temperature]),
      pressureHpa: this._num(raw[keys.pressure]),
      precipitationMm: this._num(raw[keys.precipitation]),
      humidityPercent: this._num(raw[keys.humidity]),
      windDirectionIndex: this._num(raw[keys.windDirection]),
      windSpeedMs: this._num(raw[keys.windSpeed]),
      feel: raw.FEEL,
    });
  }

  async pinpointForecast({ lat, lon, lang = "", include_past = false } = {}) {
    console.log("[Weathernews] Menjalankan 'pinpoint'...");
    try {
      const coords = this._parseLatLon(lat, lon);
      const langParam = lang ? `&lang=${encodeURIComponent(lang)}` : "";
      const data = await this._req(
        `${APLAPI}/lbd/global/pinpoint/v1/?os=android&version=70504&lat=${coords.lat}&lon=${coords.lon}${langParam}`
      );
      if (data.status === "NG" || !data.forecast) {
        throw new Error(`Global pinpoint forecast tidak tersedia untuk lat=${coords.lat} lon=${coords.lon}`);
      }

      const includePast = this._parseBool(include_past, false);
      const update = data.update_time;
      const hourlyAll = data.forecast.srf || [];
      const dailyAll = data.forecast.mrf || [];
      const hourly = includePast ? hourlyAll : hourlyAll.filter((item) => item.time >= update - 3600);
      const daily = includePast ? dailyAll : dailyAll.filter((item) => item.time + 86400 > update);

      return {
        status: true,
        result: this._snake(
          this._clean({
            cityName: data.cityname,
            latitude: data.lat,
            longitude: data.lon,
            timezone: data.timezone,
            updateTime: update,
            updateTimeIso: this._iso(update),
            weatherCodeNote: WX_CODE_NOTE,
            windDirectionNote: WIND_DIRECTION_NOTE,
            observation: this._observation(data.observation, {
              time: "time",
              weather: "weather",
              temperature: "temperature",
              pressure: "pressure",
              precipitation: "precipitation",
              humidity: "humidity",
              windDirection: "wind_direction",
              windSpeed: "wind_speed",
            }),
            fiveMinute: (data.forecast.goten || []).map((item) => ({
              time: item.time,
              timeIso: this._iso(item.time),
              weatherCode: this._num(item.weather),
            })),
            fourDays: (data.forecast.four_days || []).map((item) =>
              this._clean({
                time: item.time,
                timeIso: this._iso(item.time),
                weatherCode: this._num(item.weather),
                precipitationMm: this._num(item.precipitation),
                rainChancePercent: this._num(item.rain_chance),
                temperatureMaxC: this._num(item.temperature_max),
                temperatureMinC: this._num(item.temperature_min),
                temperatureMaxYesterdayC: this._num(item.temperature_max_yesterday),
                temperatureMinYesterdayC: this._num(item.temperature_min_yesterday),
                windDirectionIndex: this._num(item.wind_direction),
                windSpeedMs: this._num(item.wind_speed),
                sunriseIso: this._iso(item.sunrise),
                sunsetIso: this._iso(item.sunset),
                moonriseIso: this._iso(item.moonrise),
                moonsetIso: this._iso(item.moonset),
              })
            ),
            hourlyCount: hourly.length,
            hourlyTotalCount: hourlyAll.length,
            hourly: hourly.map((item) =>
              this._clean({
                time: item.time,
                timeIso: this._iso(item.time),
                weatherCode: this._num(item.weather),
                temperatureC: this._num(item.temperature),
                precipitationMm: this._num(item.precipitation),
                windDirectionIndex: this._num(item.wind_direction),
                windSpeedMs: this._num(item.wind_speed),
              })
            ),
            dailyCount: daily.length,
            dailyTotalCount: dailyAll.length,
            daily: daily.map((item) =>
              this._clean({
                time: item.time,
                timeIso: this._iso(item.time),
                weatherCode: this._num(item.weather),
                temperatureMaxC: this._num(item.temperature_max),
                temperatureMinC: this._num(item.temperature_min),
                precipitationMm: this._num(item.precipitation),
                rainChancePercent: this._num(item.rain_chance),
              })
            ),
            livingIndex: (data.living_index || []).map((item) =>
              this._clean({
                type: item.type || item.ptype || item.title,
                title: item.title,
                value: item.value,
                url: item.url,
              })
            ),
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] pinpoint:", e.message);
      return { status: false, result: e.message };
    }
  }

  async japanForecast({ lat, lon, areacode = "", include_past = false } = {}) {
    console.log("[Weathernews] Menjalankan 'japan_forecast'...");
    try {
      let query;
      if (areacode) {
        query = `areacode=${encodeURIComponent(areacode)}`;
      } else {
        const coords = this._parseLatLon(lat, lon);
        query = `lat=${coords.lat}&lon=${coords.lon}`;
      }

      const data = await this._req(`${MLTAPI}/lba/wxdata/api_wxfcst/v4/?ver=207050400&${query}`);
      if (data.status === "NG" || !data.srf) {
        throw new Error("Forecast Jepang tidak ditemukan (areacode hanya mendukung kode JP.* seperti JP.TOK).");
      }

      const includePast = this._parseBool(include_past, false);
      const update = data.update_time;
      const hourlyAll = data.srf || [];
      const hourly = includePast ? hourlyAll : hourlyAll.filter((item) => item.time >= update - 3600);
      const mrfTime = data.mrf_attr?.time;
      const dailyAll = (data.mrf || []).map((item, idx) => ({
        ...item,
        time: mrfTime + idx * (data.mrf_attr?.stride || 86400),
      }));
      const daily = includePast ? dailyAll : dailyAll.filter((item) => item.time + 86400 > update);
      const ttTime = data.today_tomorrow_attr?.time;

      return {
        status: true,
        result: this._snake(
          this._clean({
            cityCode: data.JCODE,
            cityName: data.JCODENAME,
            areaCode: data.areacode,
            latitude: data.lat,
            longitude: data.lon,
            timezone: data.timezone,
            updateTime: update,
            updateTimeIso: this._iso(update),
            location: data.location_info
              ? this._clean({
                  areaCode: data.location_info.areacode,
                  country: data.location_info.r1,
                  prefectureOrState: data.location_info.r2,
                  city: data.location_info.r3,
                  district: data.location_info.r4,
                  postcode: data.location_info.postcode,
                  area: data.location_info.area,
                  pointName: data.location_info.point_name,
                })
              : undefined,
            observation: this._observation(data.observation, {
              time: "date",
              weather: "WX",
              temperature: "AIRTMP",
              pressure: "ARPRSS",
              precipitation: "PREC",
              humidity: "RHUM",
              windDirection: "WNDDIR",
              windSpeed: "WNDSPD",
            }),
            hourlyTitle: data.srftitle,
            hourlyComment: data.srfcomment,
            hourlyCount: hourly.length,
            hourlyTotalCount: hourlyAll.length,
            hourly: hourly.map((item) =>
              this._clean({
                time: item.time,
                timeIso: this._iso(item.time),
                weatherCode: this._num(item.WX),
                temperatureC: this._num(item.TEMP),
                precipitationMm: this._num(item.PREC),
                humidityPercent: this._num(item.RHUM),
                pressureHpa: this._num(item.ARPRSS),
                windDirectionIndex: this._num(item.WNDDIR),
                windSpeedMs: this._num(item.WNDSPD),
              })
            ),
            dailyTitle: data.mrftitle,
            dailyComment: data.mrfcomment,
            dailyCount: daily.length,
            dailyTotalCount: dailyAll.length,
            daily: daily.map((item) =>
              this._clean({
                time: item.time,
                timeIso: this._iso(item.time),
                holiday: item.holiday,
                weatherCode: this._num(item.WX),
                temperatureMaxC: this._num(item.MAXT),
                temperatureMinC: this._num(item.MINT),
                precipitationMm: this._num(item.PREC),
                rainChancePercent: this._num(item.POP),
                reliability: item.reliability,
              })
            ),
            todayTomorrow: (data.today_tomorrow || []).map((item, idx) =>
              this._clean({
                time: ttTime + idx * (data.today_tomorrow_attr?.stride || 86400),
                timeIso: this._iso(ttTime + idx * (data.today_tomorrow_attr?.stride || 86400)),
                holiday: item.holiday,
                weatherCode: this._num(item.WX),
                temperatureMaxC: this._num(item.TMAX),
                temperatureMaxDiffC: this._num(item.TMAX_DIFF),
                temperatureMinC: this._num(item.TMIN),
                temperatureMinDiffC: this._num(item.TMIN_DIFF),
                precipitationMm: this._num(item.PREC),
                rainChanceAmPercent: this._num(item.POP_AM),
                rainChancePmPercent: this._num(item.POP_PM),
                windDirectionIndex: this._num(item.WNDDIR),
                windSpeedMs: this._num(item.WNDSPD),
                sunrise: item.sunrise,
                sunset: item.sunset,
              })
            ),
            warnings: data.warn_ary_v3
              ? this._clean({
                  time: data.warn_ary_v3.atime,
                  timeIso: this._iso(data.warn_ary_v3.atime),
                  warnLevel: data.warn_ary_v3.warn_level,
                  list: data.warn_ary_v3.list,
                })
              : undefined,
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] japan_forecast:", e.message);
      return { status: false, result: e.message };
    }
  }

  async weathernewsLive({ lat = 35.694003, lon = 139.753634 } = {}) {
    console.log("[Weathernews] Menjalankan 'live'...");
    try {
      const coords = this._parseLatLon(lat, lon);
      const data = await this._req(
        `${MLTAPI}/lba/wxdata/api_wxfcst/v4/?ver=207050400&lat=${coords.lat}&lon=${coords.lon}&is_premium=0&is_pro=0&version=70504`
      );
      const card = (data.wnilive || [])[0];
      if (!card) throw new Error("Kartu Weathernews LiVE tidak ditemukan.");
      const videos = card.videos || [];
      const current = videos.find((v) => v.live) || videos[0];

      return {
        status: true,
        result: this._snake(
          this._clean({
            card: card.card,
            youtubeId: card.youtubeID,
            youtubeUrl: card.youtubeID ? `https://www.youtube.com/watch?v=${card.youtubeID}` : undefined,
            isLive: Boolean(current?.live),
            currentTitle: current?.title,
            videoCount: videos.length,
            videos: videos.map((v) =>
              this._clean({
                youtubeId: v.id,
                youtubeUrl: v.id ? `https://www.youtube.com/watch?v=${v.id}` : undefined,
                title: v.title,
                thumbnail: v.thumbnail,
                publishedAt: v.publishedAt,
                publishedAtIso: this._iso(v.publishedAt),
                durationSeconds: v.duration,
                isLive: Boolean(v.live),
              })
            ),
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] live:", e.message);
      return { status: false, result: e.message };
    }
  }

  async fiveMinuteForecast({ lat, lon } = {}) {
    console.log("[Weathernews] Menjalankan 'five_minute'...");
    try {
      const coords = this._parseLatLon(lat, lon);
      const data = await this._req(`${APLAPI}/lba/wxdata/api_fcst5m/?lat=${coords.lat}&lon=${coords.lon}&past=1`);
      if (data.status === "NG") {
        throw new Error(
          `Prakiraan 5-menit JP tidak mencakup lat=${coords.lat} lon=${coords.lon} (reason ${data.reason}); gunakan action=pinpoint.`
        );
      }
      return {
        status: true,
        result: this._snake(
          this._clean({
            updateTime: data.update_time,
            updateTimeIso: this._iso(data.update_time),
            weatherCodeNote: WX_CODE_NOTE,
            entries: (data.fcst || []).map((item) =>
              this._clean({
                time: item.tm,
                timeIso: this._iso(item.tm),
                localTime: item.ts,
                weatherCode: this._num(item.fcst),
                starVisibilityText: item.fstr,
              })
            ),
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] five_minute:", e.message);
      return { status: false, result: e.message };
    }
  }

  _mapPlace(item) {
    return this._clean({
      locationId: item.locid,
      name: item.name,
      address: item.address,
      addressWithCountry: item.address_with_country,
      fullAddress: item.full_address,
      city: item.city,
      state: item.state,
      country: item.country,
      countryCode: item.cc,
      regionCode: item.region_code,
      latitude: item.lat,
      longitude: item.lon,
    });
  }

  async searchLocation({ q = "", query = "", limit = 20 } = {}) {
    console.log("[Weathernews] Menjalankan 'search_location'...");
    try {
      const text = String(q || query || "").trim();
      if (!text) throw new Error("Parameter 'q' (atau 'query') wajib diisi.");
      const data = await this._req(`${APLAPI}/lbd/geo/v1/search?query=${encodeURIComponent(text)}`);
      const list = Array.isArray(data) ? data : [];
      const lim = Number(limit) || 20;
      return {
        status: true,
        result: this._snake(
          this._clean({
            query: text,
            count: Math.min(list.length, lim),
            totalCount: list.length,
            results: list.slice(0, lim).map((i) => this._mapPlace(i)),
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] search_location:", e.message);
      return { status: false, result: e.message };
    }
  }

  async reverseLocation({ lat, lon } = {}) {
    console.log("[Weathernews] Menjalankan 'reverse_location'...");
    try {
      const coords = this._parseLatLon(lat, lon);
      const data = await this._req(`${APLAPI}/lbd/geo/v1/point?lat=${coords.lat}&lon=${coords.lon}`);
      const list = Array.isArray(data) ? data : [];
      return {
        status: true,
        result: this._snake(
          this._clean({
            latitude: coords.lat,
            longitude: coords.lon,
            count: list.length,
            results: list.map((i) => this._mapPlace(i)),
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] reverse_location:", e.message);
      return { status: false, result: e.message };
    }
  }

  async warnings() {
    console.log("[Weathernews] Menjalankan 'warnings'...");
    try {
      const data = await this._req(`${SITE}/app/warning_v3/warn-list.json`);
      const areas = data.data || [];
      return {
        status: true,
        result: this._snake(
          this._clean({
            areaCount: areas.length,
            activeAreaCount: areas.filter((i) => i.level > 0).length,
            areas: areas.map((i) => ({ areaName: i.areaname, level: i.level })),
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] warnings:", e.message);
      return { status: false, result: e.message };
    }
  }

  _mapWarningCity(item) {
    return this._clean({
      cityCode: item.citycode,
      cityName: item.cityname,
      prefecture: item.pref,
      alarms: item.alarms,
      rank: item.rank,
      dateText: item.datestr,
      time: item.timet,
      timeIso: this._iso(item.timet),
    });
  }

  async warningCities({ prefecture = "tokyo", active_only = false, limit = "" } = {}) {
    console.log("[Weathernews] Menjalankan 'warning_cities'...");
    try {
      const pref = String(prefecture || "tokyo").trim().toLowerCase();
      const data = await this._req(`${SITE}/app/warning_v3/matome/${encodeURIComponent(pref)}.json`);
      const cities = [];
      for (const parent of data.parent || []) {
        for (const group of parent.matome || []) {
          for (const child of group.child || []) {
            cities.push({ ...this._mapWarningCity(child), parentAreaName: parent.areaname });
          }
        }
      }
      const activeOnly = this._parseBool(active_only, false);
      const filtered = activeOnly ? cities.filter((c) => c.alarms?.length) : cities;
      const lim = Number(limit) || filtered.length;
      return {
        status: true,
        result: this._snake(
          this._clean({
            prefecture: pref,
            dateText: data.datestr,
            count: Math.min(filtered.length, lim),
            totalCount: cities.length,
            activeCount: cities.filter((c) => c.alarms?.length).length,
            cities: filtered.slice(0, lim),
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] warning_cities:", e.message);
      return { status: false, result: e.message };
    }
  }

  async activeWarnings({ limit = 50 } = {}) {
    console.log("[Weathernews] Menjalankan 'active_warnings'...");
    try {
      const data = await this._req(`${SITE}/app/warning_v3/allcity.json`);
      const list = Array.isArray(data) ? data : data.data || [];
      const active = list.filter((i) => i.alarms?.length);
      const lim = Number(limit) || 50;
      return {
        status: true,
        result: this._snake(
          this._clean({
            cityCount: list.length,
            activeCount: active.length,
            count: Math.min(active.length, lim),
            cities: active.slice(0, lim).map((i) => this._mapWarningCity(i)),
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] active_warnings:", e.message);
      return { status: false, result: e.message };
    }
  }

  async warningHistory({ city_code = "", prefecture = "japan", limit = 10 } = {}) {
    console.log("[Weathernews] Menjalankan 'warning_history'...");
    try {
      const lim = Number(limit) || 10;
      const target = city_code ? `loc=${encodeURIComponent(city_code)}` : `pref=${encodeURIComponent(prefecture || "japan")}`;
      const data = await this._req(`${SITE}/api/warn-v2/history/wx?${target}&limit=${lim}`);
      const list = Array.isArray(data) ? data : data.data || data.history || [];
      return {
        status: true,
        result: this._snake(
          this._clean({
            count: list.length,
            entries: list.map((item) =>
              this._clean({
                areaCode: item.areacode,
                areaName: item.areaname,
                areaRomaji: item.arearoma,
                alarms: item.alarms,
                comment: item.comment,
                dateText: item.datestr,
                time: item.timet,
                timeIso: this._iso(item.timet),
              })
            ),
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] warning_history:", e.message);
      return { status: false, result: e.message };
    }
  }

  async earthquakeJapan({ limit = 10, include_points = false } = {}) {
    console.log("[Weathernews] Menjalankan 'earthquake_jp'...");
    try {
      const data = await this._req("https://mws.cdn.weathernews.jp/s/quake/json/quake.json");
      const list = Array.isArray(data) ? data : [];
      const lim = Number(limit) || 10;
      const includePoints = this._parseBool(include_points, false);

      return {
        status: true,
        result: this._snake(
          this._clean({
            count: Math.min(list.length, lim),
            totalCount: list.length,
            earthquakes: list.slice(0, lim).map((item) => {
              const shindo = {};
              for (const key of ["S1", "S2", "S3", "S4", "S5-", "S5+", "S6-", "S6+", "S7"]) {
                if (item[key]) {
                  shindo[key] = this._clean({
                    label: item[key].shindo,
                    pointsText: includePoints ? this._stripHtml(item[key].point) : undefined,
                  });
                }
              }
              return this._clean({
                id: item.id,
                timeText: item.atime,
                epicenterName: item.spot,
                magnitude: item.spotmag ? Number(item.spotmag) : undefined,
                depthText: item.spotdep,
                maxShindoRank: item.maxrank,
                maxShindoLabel: item.maxclass,
                tsunamiNote: item.wave,
                mapImage: item.imgsrc,
                shindo,
              });
            }),
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] earthquake_jp:", e.message);
      return { status: false, result: e.message };
    }
  }

  async earthquakeWorld({ min_magnitude = "", limit = 20 } = {}) {
    console.log("[Weathernews] Menjalankan 'earthquake_world'...");
    try {
      const data = await this._req(`${SITE}/app/glbl/quake/world/list.json`);
      let list = data.points || [];
      if (min_magnitude !== "" && min_magnitude !== undefined) {
        list = list.filter((i) => i.magnitude >= Number(min_magnitude));
      }
      const lim = Number(limit) || 20;
      return {
        status: true,
        result: this._snake(
          this._clean({
            count: Math.min(list.length, lim),
            totalCount: (data.points || []).length,
            earthquakes: list.slice(0, lim).map((item) =>
              this._clean({
                id: item.source_id,
                name: item.name,
                latitude: item.lat,
                longitude: item.lon,
                depthKm: item.depth === 888 ? null : this._num(item.depth),
                magnitude: item.magnitude,
                magnitudeType: item.mag_type,
                source: item.source,
                countries: item.country,
                time: item.time,
                timeIso: this._iso(item.time),
              })
            ),
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] earthquake_world:", e.message);
      return { status: false, result: e.message };
    }
  }

  async tropicalCyclones() {
    console.log("[Weathernews] Menjalankan 'cyclones'...");
    try {
      const data = await this._req(`${SITE}/app/glbl/tc/list.json`);
      const list = data.points || [];
      return {
        status: true,
        result: this._snake(
          this._clean({
            count: list.length,
            cyclones: list.map((item) =>
              this._clean({
                stormId: item.storm_id,
                name: item.name,
                category: item.category,
                latitude: item.lat,
                longitude: item.lon,
                windKt: item.wind_kt,
                pressureMb: item.pressure_mb,
                directionDeg: item.dir_deg,
                speedKmh: item.spd_kmh,
                isFinal: item.is_final,
                time: item.time,
                timeIso: this._iso(item.time),
                detailUrl: item.url,
              })
            ),
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] cyclones:", e.message);
      return { status: false, result: e.message };
    }
  }

  async tsunamiStatus() {
    console.log("[Weathernews] Menjalankan 'tsunami'...");
    try {
      const [zoom, image] = await Promise.all([
        this._req(`${SITE}/app/tsunami/zoommap/json/latest_v3.json`),
        this._req("https://mws.cdn.weathernews.jp/s/tsunami_v2/json/image.json"),
      ]);
      return {
        status: true,
        result: this._snake(
          this._clean({
            active: zoom.cleared !== 1 && image.publish === "true",
            cleared: zoom.cleared === 1,
            publish: image.publish,
            announcedTime: zoom.announced_tm,
            announcedTimeIso: this._iso(zoom.announced_tm),
            publishTime: zoom.publish_time,
            publishTimeIso: this._iso(zoom.publish_time),
            message: zoom.yoho_body,
            forecastText: zoom.fcst?.length ? zoom.fcst : undefined,
            observations: zoom.obs?.length ? zoom.obs : undefined,
            earthquakes: zoom.quakes?.length ? zoom.quakes : undefined,
            waveMapImage: image.imgsrc,
            banner: zoom.banner ? this._clean({ title: zoom.banner.title, url: zoom.banner.url }) : undefined,
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] tsunami:", e.message);
      return { status: false, result: e.message };
    }
  }

  async volcanoStatus() {
    console.log("[Weathernews] Menjalankan 'volcano'...");
    try {
      const [top, flash, info, chisho] = await Promise.all([
        this._req("https://weathernews.jp/s/volcano/json/top.json"),
        this._req("https://weathernews.jp/s/volcano/json/funkasokuho.json"),
        this._req("https://weathernews.jp/s/volcano/json/info.json"),
        this._req("https://weathernews.jp/s/volcano/json/chisho_dotop.json"),
      ]);
      const list = top.list || [];
      return {
        status: true,
        result: this._snake(
          this._clean({
            watchedCount: list.length,
            eruptionFlash: this._clean({ display: flash.display, message: flash.msg }),
            info: this._clean({ title: info.title, detail: info.detail, image: info.img, validTime: info.validtm || undefined }),
            crustalMovement: this._clean({ display: chisho.display, message: chisho.top_com }),
            volcanoes: list.map((i) =>
              this._clean({ name: i.name, volcanoName: i.volcano_name, url: i.url, rakurakuUrl: i.rakuraku_url })
            ),
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] volcano:", e.message);
      return { status: false, result: e.message };
    }
  }

  async overlayModes({ scope = "jp" } = {}) {
    console.log("[Weathernews] Menjalankan 'overlay_modes'...");
    try {
      const url =
        scope === "global"
          ? `${SITE}/app/json/radar/global_overlay_mode.json`
          : `${SITE}/app/json/radar/overlay_mode_5350.json`;
      const data = await this._req(url);
      const modes = data.overlay || [];
      return {
        status: true,
        result: this._snake(
          this._clean({
            scope,
            updateTime: data.update_time,
            updateTimeIso: this._iso(data.update_time),
            count: modes.length,
            modes: modes.map((i) =>
              this._clean({
                mode: i.mode,
                title: i.title,
                dataType: i.data_type,
                firstSelect: i.first_select,
                catalogUrl: i.url,
                legend: i.legend,
                legends: i.legends,
                headline: i.headline,
                icon: i.img,
              })
            ),
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] overlay_modes:", e.message);
      return { status: false, result: e.message };
    }
  }

  async rainRegions() {
    console.log("[Weathernews] Menjalankan 'rain_regions'...");
    try {
      const data = await this._req(`${APLTILE}/glbl/amagumo/app`);
      const regions = [];
      if (data.global) {
        regions.push({
          region: "global",
          title: data.global.title,
          catalogUrl: data.global.url,
          maxZoom: data.global.max_zoom,
          switchZoom: data.global.switch_zoom,
          bbox: data.global.bbox,
        });
      }
      for (const [region, item] of Object.entries(data.local || {})) {
        regions.push(
          this._clean({
            region,
            title: item.title,
            catalogUrl: item.url,
            maxZoom: item.max_zoom,
            switchZoom: item.switch_zoom,
            bbox: item.bbox,
          })
        );
      }
      return {
        status: true,
        result: this._snake(this._clean({ count: regions.length, regions })),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] rain_regions:", e.message);
      return { status: false, result: e.message };
    }
  }

  _mapFrames(data, limit) {
    const framesAll = data.tile || data.data || [];
    const premium = framesAll.filter((f) => f.isPremium);
    const frames = framesAll.filter((f) => !f.isPremium);
    const lim = Number(limit) || frames.length;
    return {
      maxZoom: data.max_zoom ?? data.maxZoom,
      divideIndexList: data.divide_index_list,
      pointUrlTemplate: typeof data.point === "string" ? data.point : undefined,
      totalFrameCount: framesAll.length,
      premiumFrameCount: premium.length,
      forecastFrameCount: framesAll.filter((f) => f.isForecast).length,
      framesReturned: Math.min(frames.length, lim),
      premiumNote: PREMIUM_FRAME_NOTE,
      frames: frames.slice(0, lim).map((f) =>
        this._clean({
          time: f.tm,
          timeIso: this._iso(f.tm),
          label: f.label,
          isPremium: false,
          isForecast: Boolean(f.isForecast),
          tileTemplate: f.d,
          tileForm: f.d?.includes("{z}") ? "templated" : "directory-prefix",
        })
      ),
    };
  }

  async _frameCatalog(name, url, limit) {
    try {
      const data = await this._req(url);
      return {
        status: true,
        result: this._snake(this._clean({ catalog: name, catalogUrl: url, ...this._mapFrames(data, limit) })),
      };
    } catch (e) {
      console.error(`[Weathernews][ERR] ${name}:`, e.message);
      return { status: false, result: e.message };
    }
  }

  rainCatalog({ region = "global", limit = "" } = {}) {
    const path = RAIN_REGION_PATHS[region] || region;
    return this._frameCatalog(`rain-${region}`, `${APLTILE}/${path}/amagumo/app/i`, limit);
  }

  rainSnowCatalog({ limit = "" } = {}) {
    return this._frameCatalog("rain-snow-jp", "https://tile.weathernews.jp/4/json/ameyuki_1800.json", limit);
  }

  satelliteCatalog({ limit = "" } = {}) {
    return this._frameCatalog(
      "satellite-global-cloud",
      "https://wxtech-tile.weathernews.jp/tile/apl/radar/global/cloud",
      limit
    );
  }

  snowDepthCatalog({ limit = "" } = {}) {
    return this._frameCatalog("snow-depth-jp", "https://tile.weathernews.jp/1/json/snowdepth.json", limit);
  }

  thunderCatalog({ limit = "" } = {}) {
    return this._frameCatalog("thunder-global", `${APLTILE}/glbl/thunder/app/i`, limit);
  }

  warningMapCatalog({ limit = "" } = {}) {
    return this._frameCatalog("warning-global", `${APLTILE}/glbl/warning/app/i`, limit);
  }

  async satellitePoint({ lat, lon, limit = "" } = {}) {
    console.log("[Weathernews] Menjalankan 'satellite_point'...");
    try {
      const coords = this._parseLatLon(lat, lon);
      const catalog = await this._req("https://wxtech-tile.weathernews.jp/tile/apl/radar/global/cloud");
      if (!catalog.point) throw new Error("Katalog satelit tidak menyediakan point base URL.");
      const data = await this._req(`${catalog.point}/${coords.lat}_${coords.lon}`);
      const entriesAll = Object.entries(data || {}).sort(([a], [b]) => a.localeCompare(b));
      const lim = Number(limit) || entriesAll.length;
      return {
        status: true,
        result: this._snake(
          this._clean({
            latitude: coords.lat,
            longitude: coords.lon,
            pointBaseUrl: catalog.point,
            count: Math.min(entriesAll.length, lim),
            totalCount: entriesAll.length,
            entries: entriesAll.slice(0, lim).map(([timeIso, raw]) => ({ timeIso, raw })),
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] satellite_point:", e.message);
      return { status: false, result: e.message };
    }
  }

  async warningCountries() {
    console.log("[Weathernews] Menjalankan 'warning_countries'...");
    try {
      const data = await this._req(`${APLTILE}/glbl/warning/app/table`);
      const countries = Object.entries(data.country_list || {}).map(([code, item]) => ({
        code,
        name: item.name,
        enabled: item.enabled,
      }));
      return {
        status: true,
        result: this._snake(
          this._clean({
            count: countries.length,
            enabledCount: countries.filter((i) => i.enabled).length,
            countries,
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] warning_countries:", e.message);
      return { status: false, result: e.message };
    }
  }

  async thunderPointsJapan() {
    console.log("[Weathernews] Menjalankan 'thunder_points_jp'...");
    try {
      const data = await this._req("https://tile.weathernews.jp/1/thunder/json/latest.json");
      const framesAll = data.data || [];
      const premium = framesAll.filter((f) => f.isPremium);
      const frames = framesAll.filter((f) => !f.isPremium);
      return {
        status: true,
        result: this._snake(
          this._clean({
            announcedTime: data.announced_tm,
            announcedTimeIso: this._iso(data.announced_tm),
            legend: data.legend,
            totalFrameCount: framesAll.length,
            premiumFrameCount: premium.length,
            framesReturned: frames.length,
            premiumNote: PREMIUM_FRAME_NOTE,
            strikeCount: frames.reduce((sum, f) => sum + (f.pos?.length || 0), 0),
            frames: frames.map((f) =>
              this._clean({
                time: f.tm,
                timeIso: this._iso(f.tm),
                label: f.label,
                isPremium: false,
                isForecast: Boolean(f.isForecast),
                strikes: (f.pos || []).map((pos) =>
                  this._clean({
                    time: pos.tm,
                    timeIso: this._iso(pos.tm),
                    latitude: pos.lat,
                    longitude: pos.lon,
                    type: pos.type,
                  })
                ),
              })
            ),
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] thunder_points_jp:", e.message);
      return { status: false, result: e.message };
    }
  }

  async tileUrl({ region = "global", lat, lon, zoom = 5, template = "" } = {}) {
    console.log("[Weathernews] Menjalankan 'tile_url'...");
    try {
      const coords = this._parseLatLon(lat, lon);
      const z = Number(zoom);
      if (!Number.isInteger(z) || z < 0 || z > 22) throw new Error("Parameter 'zoom' harus integer 0-22.");

      let frameTemplate = template;
      let frameMeta = null;
      if (!frameTemplate) {
        const rain = await this.rainCatalog({ region });
        if (!rain.status) return rain;
        const frames = rain.result.frames || [];
        frameMeta = frames[frames.length - 1];
        frameTemplate = frameMeta?.tile_template;
      }
      if (!frameTemplate) throw new Error("Template tile tidak ditemukan.");

      const scale = 2 ** z;
      const x = Math.min(Math.max(Math.floor(((coords.lon + 180) / 360) * scale), 0), scale - 1);
      const latRad = (coords.lat * Math.PI) / 180;
      const y = Math.min(
        Math.max(Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * scale), 0),
        scale - 1
      );
      const url = frameTemplate.includes("{z}")
        ? frameTemplate.replace("{z}", z).replace("{x}", x).replace("{y}", y)
        : `${frameTemplate.replace(/\/$/, "")}/${z}_${x}_${y}.png`;

      return {
        status: true,
        result: this._snake(this._clean({ region, z, x, y, url, frame: frameMeta })),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] tile_url:", e.message);
      return { status: false, result: e.message };
    }
  }

  async precipPoint({ lat, lon, include_past = false, limit = "" } = {}) {
    console.log("[Weathernews] Menjalankan 'precip_point'...");
    try {
      const coords = this._parseLatLon(lat, lon);
      const data = await this._req(`${APLAPI}/lba/wxdata/radar_prec/?ver=70504&lat=${coords.lat}&lon=${coords.lon}`);
      if (data.auth !== "OK") {
        throw new Error(`Precipitation point tidak diizinkan secara anonim untuk lat=${coords.lat} lon=${coords.lon}`);
      }
      const list = data.prec_list || [];
      const now = Math.floor(Date.now() / 1000);
      const entries = this._parseBool(include_past, false) ? list : list.filter((i) => i.tm >= now - 3600);
      const lim = Number(limit) || entries.length;
      return {
        status: true,
        result: this._snake(
          this._clean({
            latitude: coords.lat,
            longitude: coords.lon,
            count: Math.min(entries.length, lim),
            totalCount: list.length,
            entries: entries.slice(0, lim).map((i) =>
              this._clean({
                time: i.tm,
                timeIso: this._iso(i.tm),
                precipitationMm: this._num(i.prec),
                rank: i.rank,
                code: i.code,
                text: i.text,
              })
            ),
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] precip_point:", e.message);
      return { status: false, result: e.message };
    }
  }

  async basemapStyle({ country = "JP", dark = false, lang = "en" } = {}) {
    console.log("[Weathernews] Menjalankan 'basemap_style'...");
    try {
      const mode = this._parseBool(dark, false) ? "android_dark" : "android_standard";
      const url = `${APLTILE}/glbl/basemap/app?country=${encodeURIComponent(country)}&mode=${mode}&lang=${encodeURIComponent(lang)}`;
      const data = await this._req(url);
      return {
        status: true,
        result: this._snake(
          this._clean({
            styleUrl: url,
            name: data.name,
            version: data.version,
            layerCount: data.layers?.length,
            sources: data.sources ? Object.keys(data.sources) : undefined,
            glyphs: data.glyphs,
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] basemap_style:", e.message);
      return { status: false, result: e.message };
    }
  }

  async livecamList({ prefecture = "", lat = "", lon = "", limit = 20 } = {}) {
    console.log("[Weathernews] Menjalankan 'livecam_list'...");
    try {
      const data = await this._req("https://gvs.weathernews.jp/livecam/list.json");
      let list = data.list || [];
      if (prefecture) list = list.filter((i) => i.pref === prefecture);
      if (lat !== "" && lon !== "") {
        const coords = this._parseLatLon(lat, lon);
        const dist = (i) => (i.lat - coords.lat) ** 2 + (i.lon - coords.lon) ** 2;
        list = [...list].sort((a, b) => dist(a) - dist(b));
      }
      const lim = Number(limit) || 20;
      return {
        status: true,
        result: this._snake(
          this._clean({
            count: Math.min(list.length, lim),
            totalCount: (data.list || []).length,
            cameras: list.slice(0, lim).map((i) =>
              this._clean({
                cameraId: i.camid,
                name: i.name,
                latitude: i.lat,
                longitude: i.lon,
                directionIndex: i.dir,
                type: i.type,
                cityCode: i.citycode,
                prefecture: i.pref,
                latestImage: i.image,
              })
            ),
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] livecam_list:", e.message);
      return { status: false, result: e.message };
    }
  }

  async livecamDetail({ camera_id = "", id = "", limit = "" } = {}) {
    console.log("[Weathernews] Menjalankan 'livecam_detail'...");
    try {
      const cid = String(camera_id || id || "").trim();
      if (!/^[A-Za-z0-9_-]+$/.test(cid)) throw new Error("Parameter 'camera_id' (dari livecam_list) wajib diisi.");
      const data = await this._req(`https://gvs.weathernews.jp/livecam/${encodeURIComponent(cid)}/detail.json`);
      const free = data.free || [];
      const premium = data.premium || [];
      const lim = Number(limit) || free.length;
      return {
        status: true,
        result: this._snake(
          this._clean({
            cameraId: cid,
            name: data.name,
            latitude: data.lat,
            longitude: data.lon,
            prefecture: data.pref,
            cityCode: data.citycode,
            directionIndex: data.direction,
            baseUrl: data.baseurl,
            freeFrameCount: free.length,
            premiumFrameCount: premium.length,
            framesReturned: Math.min(free.length, lim),
            premiumNote: PREMIUM_FRAME_NOTE,
            frames: free.slice(0, lim).map((f) =>
              this._clean({
                time: f.time,
                timeIso: this._iso(f.time),
                file: f.file,
                imageUrl: data.baseurl && f.file ? `${data.baseurl}${f.file}` : undefined,
              })
            ),
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] livecam_detail:", e.message);
      return { status: false, result: e.message };
    }
  }

  async newsTopics() {
    console.log("[Weathernews] Menjalankan 'news_topics'...");
    try {
      const data = await this._req(`${SITE}/app/json/topics/picup.json`);
      const list = data.topics || [];
      return {
        status: true,
        result: this._snake(
          this._clean({
            count: list.length,
            topics: list.map((i) =>
              this._clean({
                title: i.title,
                url: i.url,
                thumbnail: i.thumb_url,
                channel: i.ch,
                editedTime: i.edit_tm,
                editedTimeIso: this._iso(i.edit_tm),
              })
            ),
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] news_topics:", e.message);
      return { status: false, result: e.message };
    }
  }

  async tabMenu({ limit = "" } = {}) {
    console.log("[Weathernews] Menjalankan 'tab_menu'...");
    try {
      const data = await this._req(`${SITE}/app/android/tabmenu/tabmenu.json`);
      const webChannels = data.webch || [];
      const lim = Number(limit) || webChannels.length;
      return {
        status: true,
        result: this._snake(
          this._clean({
            webChannelCount: webChannels.length,
            menuGroupCount: Array.isArray(data.menu) ? data.menu.length : undefined,
            webChannels: webChannels.slice(0, lim).map((i) =>
              this._clean({
                channel: i.ch,
                tag: i.tag,
                title: i.title,
                url: i.url,
                icon: i.icon,
                isNew: i.is_new,
              })
            ),
            menu: data.menu,
            menuZero: data.menu_zero,
            smartAlarm: data.smart_alarm,
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] tab_menu:", e.message);
      return { status: false, result: e.message };
    }
  }

  async featureFlags() {
    console.log("[Weathernews] Menjalankan 'feature_flags'...");
    try {
      const data = await this._req(`${SITE}/app/json/flag/global_feature_flag_70400.json`);
      return { status: true, result: this._snake({ flags: data }) };
    } catch (e) {
      console.error("[Weathernews][ERR] feature_flags:", e.message);
      return { status: false, result: e.message };
    }
  }

  async appConfig() {
    console.log("[Weathernews] Menjalankan 'app_config'...");
    try {
      const [menu, flags, recommend, quakeStartup] = await Promise.all([
        this.tabMenu({ limit: 10 }),
        this.featureFlags(),
        this._req(`${SITE}/app/json/startup/android_recommend_5140.json`).catch(() => undefined),
        this._req(`${SITE}/app/qt/startup.json`).catch(() => undefined),
      ]);
      return {
        status: true,
        result: this._snake(
          this._clean({
            tabMenu: menu.status ? menu.result : undefined,
            featureFlags: flags.status ? flags.result.flags : undefined,
            startupRecommend: recommend,
            quakeStartup,
          })
        ),
      };
    } catch (e) {
      console.error("[Weathernews][ERR] app_config:", e.message);
      return { status: false, result: e.message };
    }
  }

  regionalVideo({ region = "kanto" } = {}) {
    const regions = ["hokkaido", "tohoku", "kanto", "chubu", "kinki", "chugoku", "kyusyu"];
    const reg = String(region || "kanto").trim().toLowerCase();
    if (!regions.includes(reg)) {
      return { status: false, result: `Region harus salah satu dari: ${regions.join(", ")}` };
    }
    return {
      status: true,
      result: { region: reg, url: `https://mwsgvs.weathernews.jp/jpmobile/update/${reg}.mp4` },
    };
  }
}

export default {
  name: "weathernews",
  aliases: ["wni", "weather_jp"],
  description: "Weathernews Global & Japan Forecast, Radar, Quake, Tsunami, Volcano & Livecam API (weathernews.jp)",
  example: "?action=pinpoint&lat=-6.2088&lon=106.8456",
  required: ["action"],
  options: {
    action: [
      "pinpoint",
      "japan_forecast",
      "live",
      "five_minute",
      "search_location",
      "reverse_location",
      "warnings",
      "warning_cities",
      "active_warnings",
      "warning_history",
      "earthquake_jp",
      "earthquake_world",
      "cyclones",
      "tsunami",
      "volcano",
      "overlay_modes",
      "rain_regions",
      "rain_catalog",
      "rain_snow_catalog",
      "satellite_catalog",
      "satellite_point",
      "snow_depth_catalog",
      "thunder_catalog",
      "warning_map_catalog",
      "warning_countries",
      "thunder_points_jp",
      "tile_url",
      "precip_point",
      "basemap_style",
      "livecam_list",
      "livecam_detail",
      "news_topics",
      "tab_menu",
      "feature_flags",
      "app_config",
      "regional_video",
    ],
  },
  methods: ["GET", "POST"],
  async execute({ action, req, res, ...params }) {
    const valid = [
      "pinpoint",
      "japan_forecast",
      "live",
      "five_minute",
      "search_location",
      "reverse_location",
      "warnings",
      "warning_cities",
      "active_warnings",
      "warning_history",
      "earthquake_jp",
      "earthquake_world",
      "cyclones",
      "tsunami",
      "volcano",
      "overlay_modes",
      "rain_regions",
      "rain_catalog",
      "rain_snow_catalog",
      "satellite_catalog",
      "satellite_point",
      "snow_depth_catalog",
      "thunder_catalog",
      "warning_map_catalog",
      "warning_countries",
      "thunder_points_jp",
      "tile_url",
      "precip_point",
      "basemap_style",
      "livecam_list",
      "livecam_detail",
      "news_topics",
      "tab_menu",
      "feature_flags",
      "app_config",
      "regional_video",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new Weathernews();
    try {
      let response;
      switch (action) {
        case "pinpoint":
          response = await api.pinpointForecast(params);
          break;
        case "japan_forecast":
          response = await api.japanForecast(params);
          break;
        case "live":
          response = await api.weathernewsLive(params);
          break;
        case "five_minute":
          response = await api.fiveMinuteForecast(params);
          break;
        case "search_location":
          response = await api.searchLocation(params);
          break;
        case "reverse_location":
          response = await api.reverseLocation(params);
          break;
        case "warnings":
          response = await api.warnings();
          break;
        case "warning_cities":
          response = await api.warningCities(params);
          break;
        case "active_warnings":
          response = await api.activeWarnings(params);
          break;
        case "warning_history":
          response = await api.warningHistory(params);
          break;
        case "earthquake_jp":
          response = await api.earthquakeJapan(params);
          break;
        case "earthquake_world":
          response = await api.earthquakeWorld(params);
          break;
        case "cyclones":
          response = await api.tropicalCyclones();
          break;
        case "tsunami":
          response = await api.tsunamiStatus();
          break;
        case "volcano":
          response = await api.volcanoStatus();
          break;
        case "overlay_modes":
          response = await api.overlayModes(params);
          break;
        case "rain_regions":
          response = await api.rainRegions();
          break;
        case "rain_catalog":
          response = await api.rainCatalog(params);
          break;
        case "rain_snow_catalog":
          response = await api.rainSnowCatalog(params);
          break;
        case "satellite_catalog":
          response = await api.satelliteCatalog(params);
          break;
        case "satellite_point":
          response = await api.satellitePoint(params);
          break;
        case "snow_depth_catalog":
          response = await api.snowDepthCatalog(params);
          break;
        case "thunder_catalog":
          response = await api.thunderCatalog(params);
          break;
        case "warning_map_catalog":
          response = await api.warningMapCatalog(params);
          break;
        case "warning_countries":
          response = await api.warningCountries();
          break;
        case "thunder_points_jp":
          response = await api.thunderPointsJapan();
          break;
        case "tile_url":
          response = await api.tileUrl(params);
          break;
        case "precip_point":
          response = await api.precipPoint(params);
          break;
        case "basemap_style":
          response = await api.basemapStyle(params);
          break;
        case "livecam_list":
          response = await api.livecamList(params);
          break;
        case "livecam_detail":
          response = await api.livecamDetail(params);
          break;
        case "news_topics":
          response = await api.newsTopics();
          break;
        case "tab_menu":
          response = await api.tabMenu(params);
          break;
        case "feature_flags":
          response = await api.featureFlags();
          break;
        case "app_config":
          response = await api.appConfig();
          break;
        case "regional_video":
          response = api.regionalVideo(params);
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