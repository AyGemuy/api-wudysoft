import axios from "axios";
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";

const WWW = "https://www.shazam.com";
const AMP = "https://amp.shazam.com";
const CDN = "https://cdn.shazam.com";
const ITUNES = "https://itunes.apple.com";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const APP_UA = "Shazam/17.3.0-261203 (Android 14; sdk 34)";

const NAV_HEADERS = {
  "user-agent": UA,
  accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "accept-language": "en-US,en;q=0.9",
  "accept-encoding": "gzip, deflate, br",
  "sec-ch-ua": '"Chromium";v="131", "Not_A Brand";v="24"',
  "sec-ch-ua-mobile": "?0",
  "sec-ch-ua-platform": '"Windows"',
  "sec-fetch-dest": "document",
  "sec-fetch-mode": "navigate",
  "sec-fetch-site": "none",
  "upgrade-insecure-requests": "1",
};
const APP_HEADERS = { "user-agent": APP_UA, accept: "*/*", "accept-language": "en-US" };

const SAMPLE_RATE = 16000;
const FRAME = 2048;
const HOP = 128;
const BINS = FRAME / 2 + 1;
const HISTORY = 256;
const PEAK_LAG = 45;
const REF_LAG = 48;
const FREQ_NEIGHBOURS = [2, 3, 6, 9];
const TIME_NEIGHBOURS = [4, 7, 14, 21, 28, 35, 42];
const SPREAD_LAGS = [1, 3, 6];
const FIRST_BIN = 10;
const LAST_BIN = 1014;
const MIN_POWER = 1 / 64;
const BAND_MARKERS = [0x60030040, 0x60030041, 0x60030042, 0x60030043];
const SIG_PREFIX = "data:audio/vnd.shazam.sig;base64,";
const DEFAULT_SEGMENT = 12;
const SAMPLE_RATE_IDS = { 8000: 1, 11025: 2, 16000: 3, 32000: 4, 44100: 5, 48000: 6 };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const bandOf = (hz) =>
  hz >= 250 && hz <= 519
    ? 0
    : hz >= 520 && hz <= 1449
    ? 1
    : hz >= 1450 && hz <= 3499
    ? 2
    : hz >= 3500 && hz <= 5500
    ? 3
    : -1;
const logMagnitude = (power) => Math.log(Math.max(power, MIN_POWER)) * 1477.3 + 6144;

const buildFft = (n) => {
  const rev = new Uint32Array(n);
  let bits = 0;
  while (1 << bits < n) bits++;
  for (let i = 0; i < n; i++) {
    let r = 0;
    for (let b = 0; b < bits; b++) r = (r << 1) | ((i >> b) & 1);
    rev[i] = r;
  }
  const cos = new Float64Array(n / 2);
  const sin = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) {
    cos[i] = Math.cos((2 * Math.PI * i) / n);
    sin[i] = Math.sin((2 * Math.PI * i) / n);
  }
  return (re, im) => {
    for (let i = 0; i < n; i++) {
      const j = rev[i];
      if (j > i) {
        const tr = re[i];
        re[i] = re[j];
        re[j] = tr;
        const ti = im[i];
        im[i] = im[j];
        im[j] = ti;
      }
    }
    for (let len = 2; len <= n; len *= 2) {
      const half = len / 2;
      const step = n / len;
      for (let i = 0; i < n; i += len) {
        for (let k = 0; k < half; k++) {
          const wr = cos[k * step];
          const wi = -sin[k * step];
          const a = i + k;
          const b = a + half;
          const tr = re[b] * wr - im[b] * wi;
          const ti = re[b] * wi + im[b] * wr;
          re[b] = re[a] - tr;
          im[b] = im[a] - ti;
          re[a] += tr;
          im[a] += ti;
        }
      }
    }
  };
};

const fft = buildFft(FRAME);

const hann = new Float64Array(FRAME);
for (let i = 0; i < FRAME; i++) hann[i] = Math.sin((Math.PI * (i + 1)) / (FRAME + 1)) ** 2;

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

class Shazam {
  constructor() {
    this.ua = UA;
    this.appUa = APP_UA;
    this.client = axios.create({
      timeout: 30_000,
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

  _parseBool(val, def = true) {
    if (val === undefined || val === null || val === "") return def;
    if (typeof val === "boolean") return val;
    const s = String(val).trim().toLowerCase();
    return s !== "false" && s !== "0" && s !== "no";
  }

  _fingerprint(samples) {
    const total = Math.floor(samples.length / HOP);
    const powerHistory = [];
    const spreadHistory = [];
    for (let i = 0; i < HISTORY; i++) {
      powerHistory.push(new Float64Array(BINS));
      spreadHistory.push(new Float64Array(BINS));
    }
    const peaks = [[], [], [], []];
    const frame = new Float64Array(FRAME);
    const re = new Float64Array(FRAME);
    const im = new Float64Array(FRAME);
    let count = 0;
    const slot = (lag) => (((count - 1 - lag + HISTORY * 4) % HISTORY) + HISTORY) % HISTORY;

    while (count < total) {
      const base = count * HOP;
      for (let i = 0; i < FRAME; i++) {
        const idx = base + i;
        frame[i] = idx < samples.length ? samples[idx] * hann[i] : 0;
      }
      re.set(frame);
      im.fill(0);
      fft(re, im);

      const power = new Float64Array(BINS);
      for (let i = 0; i < BINS; i++) {
        power[i] = Math.max((re[i] * re[i] + im[i] * im[i]) / 131072, 1e-10);
      }
      const spread = Float64Array.from(power);
      for (let i = 0; i < BINS - 2; i++) {
        spread[i] = Math.max(power[i], power[i + 1], power[i + 2]);
      }

      count++;
      for (const lag of SPREAD_LAGS) {
        const target = spreadHistory[slot(lag)];
        for (let i = 0; i < BINS; i++) if (spread[i] > target[i]) target[i] = spread[i];
      }
      powerHistory[slot(0)] = power;
      spreadHistory[slot(0)] = spread;

      if (count > PEAK_LAG) {
        const frameIndex = count - 1 - PEAK_LAG;
        const candidate = powerHistory[slot(PEAK_LAG)];
        const reference = spreadHistory[slot(REF_LAG)];
        const neighbours = [];
        for (const distance of TIME_NEIGHBOURS) {
          neighbours.push(spreadHistory[slot(REF_LAG - distance)]);
          neighbours.push(spreadHistory[slot(REF_LAG + distance)]);
        }

        for (let bin = FIRST_BIN; bin <= LAST_BIN; bin++) {
          const value = candidate[bin];
          if (value < MIN_POWER || value < reference[bin - 1]) continue;
          let strong = true;
          for (const distance of FREQ_NEIGHBOURS) {
            if (!(value > reference[bin - 1 - distance] && value > reference[bin - 1 + distance])) {
              strong = false;
              break;
            }
          }
          if (strong) {
            for (const neighbour of neighbours) {
              if (!(value > neighbour[bin - 1])) {
                strong = false;
                break;
              }
            }
          }
          if (!strong) continue;

          const magnitude = logMagnitude(value);
          const below = logMagnitude(candidate[bin - 1]);
          const above = logMagnitude(candidate[bin + 1]);
          const curvature = magnitude * 2 - below - above;
          const offset = Math.trunc(((above - below) * 32) / curvature);
          const refined = (bin * 64 + offset) & 0xffff;
          const band = bandOf(Math.floor((refined * 125) / 1024));
          if (band < 0) continue;
          peaks[band].push([frameIndex, magnitude & 0xffff, refined]);
        }
      }
    }
    return { sampleRate: SAMPLE_RATE, sampleCount: samples.length, peaks };
  }

  _encodePeaks(list) {
    const out = [];
    let previous = 0;
    for (const [index, magnitude, refined] of list) {
      let delta = index - previous;
      if (delta >= 255) {
        const escape = Buffer.alloc(4);
        escape.writeUInt32LE(index);
        out.push(255, ...escape);
        delta = 0;
      }
      const tail = Buffer.alloc(4);
      tail.writeUInt16LE(magnitude, 0);
      tail.writeUInt16LE(refined, 2);
      out.push(delta, ...tail);
      previous = index;
    }
    return out;
  }

  _encodeSignature({ sampleRate, sampleCount, peaks }) {
    const bands = peaks.map((list, band) => [band, list]).filter(([, list]) => list.length);
    bands.sort((a, b) => a[0] - b[0]);
    const body = [];
    for (const [band, list] of bands) {
      const marker = Buffer.alloc(4);
      marker.writeUInt32LE(BAND_MARKERS[band]);
      const encoded = this._encodePeaks(list);
      const length = Buffer.alloc(4);
      length.writeUInt32LE(encoded.length);
      body.push(...marker, ...length, ...encoded);
      while (body.length % 4) body.push(0);
    }
    const bodyLength = body.length + 8;
    const padded = sampleCount + Math.trunc((sampleRate * 24) / 100);
    const words = [
      0xcafe2580,
      0,
      bodyLength,
      0x94119c00,
      0,
      0,
      0,
      (SAMPLE_RATE_IDS[sampleRate] || 3) << 27,
      0,
      0,
      padded,
      (15 << 19) + 0x40000,
      0x40000000,
      bodyLength,
    ];
    const header = Buffer.alloc(words.length * 4);
    words.forEach((word, i) => header.writeUInt32LE(word >>> 0, i * 4));
    const raw = Buffer.concat([header, Buffer.from(body)]);
    raw.writeUInt32LE(crc32(raw.subarray(8)), 4);
    return SIG_PREFIX + raw.toString("base64");
  }

  _parseWav(buffer) {
    if (
      buffer.length < 44 ||
      buffer.toString("ascii", 0, 4) !== "RIFF" ||
      buffer.toString("ascii", 8, 12) !== "WAVE"
    ) {
      return null;
    }
    let offset = 12;
    let format = null;
    let data = null;
    while (offset + 8 <= buffer.length) {
      const id = buffer.toString("ascii", offset, offset + 4);
      const size = buffer.readUInt32LE(offset + 4);
      const start = offset + 8;
      if (id === "fmt ") {
        format = {
          code: buffer.readUInt16LE(start),
          channels: buffer.readUInt16LE(start + 2),
          rate: buffer.readUInt32LE(start + 4),
          bits: buffer.readUInt16LE(start + 14),
        };
      } else if (id === "data") {
        data = buffer.subarray(start, Math.min(start + size, buffer.length));
      }
      offset = start + size + (size % 2);
      if (format && data) break;
    }
    if (!format || !data) return null;
    if (format.code !== 1 && format.code !== 3) return null;

    const width = format.bits / 8;
    const frames = Math.floor(data.length / (width * format.channels));
    const mono = new Float64Array(frames);
    for (let i = 0; i < frames; i++) {
      let sum = 0;
      for (let c = 0; c < format.channels; c++) {
        const pos = (i * format.channels + c) * width;
        const value =
          format.code === 3
            ? data.readFloatLE(pos)
            : format.bits === 16
            ? data.readInt16LE(pos) / 32768
            : format.bits === 8
            ? (data.readUInt8(pos) - 128) / 128
            : data.readInt32LE(pos) / 2147483648;
        sum += value;
      }
      mono[i] = sum / format.channels;
    }
    return { rate: format.rate, mono };
  }

  _resample(mono, rate) {
    if (rate === SAMPLE_RATE) {
      return Int16Array.from(mono, (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32767))));
    }
    const ratio = rate / SAMPLE_RATE;
    const length = Math.floor(mono.length / ratio);
    const out = new Int16Array(length);
    for (let i = 0; i < length; i++) {
      const pos = i * ratio;
      const left = Math.floor(pos);
      const frac = pos - left;
      const a = mono[left] || 0;
      const b = mono[left + 1] ?? a;
      out[i] = Math.max(-32768, Math.min(32767, Math.round((a + (b - a) * frac) * 32767)));
    }
    return out;
  }

  _decodeWithFfmpeg(buffer) {
    const args = ["-v", "error", "-i", "pipe:0", "-f", "s16le", "-ac", "1", "-ar", String(SAMPLE_RATE), "pipe:1"];
    const result = spawnSync("ffmpeg", args, { input: buffer, maxBuffer: 1 << 28 });
    if (result.error) {
      throw new Error(`shazam: ffmpeg tidak tersedia (${result.error.code || result.error.message})`);
    }
    if (result.status !== 0) {
      throw new Error(
        `shazam: ffmpeg gagal (${result.stderr?.toString().trim().slice(0, 200) || result.status})`
      );
    }
    const pcm = result.stdout;
    return new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length >> 1);
  }

  async _toSamples(input) {
    if (!input) {
      throw new Error("Parameter 'audio' (atau 'url') wajib diisi.");
    }
    if (input instanceof Int16Array) return input;

    let buffer = input;
    if (typeof input === "string") {
      const trimmed = input.trim();
      if (trimmed.startsWith("data:")) {
        buffer = Buffer.from(trimmed.split(",")[1] || "", "base64");
      } else if (/^https?:\/\//i.test(trimmed)) {
        const res = await this.client.get(trimmed, {
          responseType: "arraybuffer",
          timeout: 60_000,
          validateStatus: () => true,
        });
        if (res.status >= 400) {
          throw new Error(`shazam: gagal unduh audio [${res.status}]`);
        }
        buffer = Buffer.from(res.data);
      } else {
        buffer = Buffer.from(trimmed, "base64");
      }
    }

    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
      throw new Error("shazam: input audio tidak valid atau kosong.");
    }

    const wav = this._parseWav(buffer);
    return wav ? this._resample(wav.mono, wav.rate) : this._decodeWithFfmpeg(buffer);
  }

  _middleSegment(samples, seconds = DEFAULT_SEGMENT) {
    const limit = seconds * SAMPLE_RATE;
    if (samples.length <= limit) return samples;
    const middle = samples.length >> 1;
    const half = limit >> 1;
    return samples.subarray(middle - half, middle - half + limit);
  }

  async _signature(input, { seconds = DEFAULT_SEGMENT } = {}) {
    const samples = this._middleSegment(await this._toSamples(input), Number(seconds) || DEFAULT_SEGMENT);
    return {
      uri: this._encodeSignature(this._fingerprint(samples)),
      samplems: Math.trunc((samples.length * 1000) / SAMPLE_RATE),
      createdAt: Date.now(),
    };
  }

  async _itunes(path, params = {}) {
    const url = new URL(`${ITUNES}/${path}`);
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
    });
    const res = await this.client.get(url.href, { validateStatus: () => true });
    if (res.status >= 400) throw new Error(`shazam: itunes ${res.status}`);
    if (res.data?.errorMessage) throw new Error(`shazam: itunes ${res.data.errorMessage}`);
    return res.data?.results || [];
  }

  async _shazamKeys(appleIds, { country = "US", locale = "en" } = {}) {
    const ids = [...new Set(appleIds)].filter(Boolean);
    if (!ids.length) return {};
    const out = {};
    for (let i = 0; i < ids.length; i += 100) {
      const batch = ids.slice(i, i + 100);
      const url = `${WWW}/services/sd/s/a2st/${country}/${locale}/${batch.join(",")}`;
      const headers = { ...NAV_HEADERS, accept: "application/json, text/plain, */*", referer: `${WWW}/` };
      let map = {};
      for (let attempt = 0; attempt < 4; attempt++) {
        if (attempt) await sleep(5000 * attempt);
        const res = await this.client.get(url, { headers, validateStatus: () => true });
        if (res.status >= 400) continue;
        if (res.data && typeof res.data === "object" && !res.data.error) {
          map = res.data;
          break;
        }
      }
      Object.assign(out, map);
    }
    return out;
  }

  _toApple(r) {
    return {
      id: r.trackId || r.collectionId || r.artistId,
      type:
        r.kind === "music-video"
          ? "video"
          : r.wrapperType === "collection"
          ? "album"
          : r.wrapperType === "artist"
          ? "artist"
          : "song",
      title: r.trackName || r.collectionName || r.artistName,
      artist: r.artistName,
      album: r.collectionName,
      genre: r.primaryGenreName,
      release: r.releaseDate,
      trackCount: r.trackCount,
      explicit: r.trackExplicitness === "explicit",
      artwork: {
        60: r.artworkUrl60 || null,
        100: r.artworkUrl100 || null,
        300: (r.artworkUrl100 || "").replace("100x100", "300x300") || null,
        600: (r.artworkUrl100 || "").replace("100x100", "600x600") || null,
      },
      previewUrl: r.previewUrl || null,
      trackTimeMillis: r.trackTimeMillis || null,
      collectionViewUrl: r.collectionViewUrl || null,
      trackViewUrl: r.trackViewUrl || null,
      isrc: r.isrc || null,
    };
  }

  async _fetchTrack(key, { language = "en-US", country = "US", device = "iphone", includeRaw = false } = {}) {
    const url = `${AMP}/discovery/v5/${language}/${country}/${device}/-/track/${encodeURIComponent(
      key
    )}?shazamapiversion=v3&video=v3`;
    const res = await this.client.get(url, { headers: APP_HEADERS, validateStatus: () => true });
    if (res.status >= 400) throw new Error(`shazam: track ${res.status}`);

    const data = res.data || {};
    const metadata = {};
    for (const section of data.sections || []) {
      for (const item of section.metadata || []) metadata[item.title] = item.text;
    }
    const actions = []
      .concat(data.hub?.actions || [])
      .concat(...(data.hub?.options || []).map((o) => [].concat(o.actions || [])));
    const preview = actions.find((a) => a.type === "uri" && /audio-ssl|\.m4a/.test(a.uri || ""))?.uri || null;

    const payload = {
      key: data.key,
      title: data.title,
      subtitle: data.subtitle,
      artist: data.artists?.[0]?.name || data.subtitle,
      artistId: data.artists?.[0]?.id || null,
      artistAdamId: data.artists?.[0]?.adamid || null,
      album: metadata.Album || null,
      label: metadata.Label || null,
      released: metadata.Released || null,
      genre: (data.genres?.primary || "").split("|")[0] || null,
      isrc: data.isrc || null,
      albumAdamId: data.albumadamid || null,
      artwork: data.images?.coverart || data.images?.background || data.share?.image || null,
      avatar: data.share?.avatar || null,
      url: data.share?.href || `https://www.shazam.com/song/${data.key}`,
      preview,
      explicit: data.hub?.explicit ?? null,
      providers: (data.hub?.providers || []).map((p) => p.type),
      relatedUrl: data.sections?.find((s) => s.type === "RELATED")?.url || null,
    };
    if (includeRaw) payload.raw = data;
    return payload;
  }

  async recognize({
    audio = "",
    url = "",
    input = "",
    limit = 1,
    country = "US",
    language = "en-US",
    device = "iphone",
    seconds = DEFAULT_SEGMENT,
    enrich = true,
    timezone = "UTC",
    include_raw = false,
  } = {}) {
    console.log("[Shazam] Menjalankan 'recognize'...");
    try {
      const sig = await this._signature(audio || url || input, { seconds });
      const tagUrl = `${AMP}/discovery/v5/${language}/${country}/${device}/-/tag/${crypto
        .randomUUID()
        .toUpperCase()}/${crypto
        .randomUUID()
        .toUpperCase()}?sync=true&webv3=true&sampling=true&connected=&shazamapiversion=v3&sharehub=true&hublv5minorversion=v5.1&hidelb=true&video=v3`;

      const body = {
        geolocation: {},
        signature: { uri: sig.uri, samplems: sig.samplems },
        timestamp: sig.createdAt || Date.now(),
        timezone,
        requestType: "recognize",
      };

      const res = await this.client.post(tagUrl, body, {
        headers: { ...APP_HEADERS, "content-type": "application/json" },
        validateStatus: () => true,
      });
      if (res.status >= 400) throw new Error(`shazam: recognize ${res.status}`);

      const answer = res.data || {};
      const matches = answer.matches || [];
      const picked = matches.slice(0, Math.max(Number(limit) || 1, 1)).map((m) => ({
        key: m.id,
        offset: m.offset,
        timeSkew: m.timeskew,
        frequencySkew: m.frequencyskew,
        track: null,
      }));

      const shouldEnrich = this._parseBool(enrich, true);
      const includeRaw = this._parseBool(include_raw, false);
      if (shouldEnrich && picked.length) {
        const tracks = await Promise.all(
          picked.map((m) => this._fetchTrack(m.key, { country, language, device, includeRaw }).catch(() => null))
        );
        picked.forEach((m, i) => {
          m.track = tracks[i];
        });
      }

      return {
        status: true,
        result: this._snake({
          tagId: answer.tagid || null,
          timestamp: answer.timestamp || null,
          timezone: answer.timezone || null,
          signature: { samplems: sig.samplems, peaks: null },
          matches: picked,
          noMatch: picked.length === 0,
        }),
      };
    } catch (e) {
      console.error("[Shazam][ERR] recognize:", e.message);
      return { status: false, result: e.message };
    }
  }

  async track({ key = "", id = "", language = "en-US", country = "US", device = "iphone", include_raw = false } = {}) {
    console.log("[Shazam] Menjalankan 'track'...");
    try {
      const targetKey = String(key || id || "").trim();
      if (!targetKey) throw new Error("Parameter 'key' (atau 'id') wajib diisi.");
      const data = await this._fetchTrack(targetKey, {
        language,
        country,
        device,
        includeRaw: this._parseBool(include_raw, false),
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[Shazam][ERR] track:", e.message);
      return { status: false, result: e.message };
    }
  }

  async youtube({ key = "", id = "", query = "", q = "", country = "GB", device = "iphone" } = {}) {
    console.log("[Shazam] Menjalankan 'youtube'...");
    try {
      const targetKey = String(key || id || "").trim();
      if (!targetKey) throw new Error("Parameter 'key' (atau 'id') wajib diisi.");
      const searchQ = query || q || "";
      const url = `${CDN}/video/v3/-/${country}/${device}/${encodeURIComponent(
        targetKey
      )}/youtube/video?q=${encodeURIComponent(searchQ)}`;
      const res = await this.client.get(url, { headers: APP_HEADERS, validateStatus: () => true });
      if (res.status >= 400) throw new Error(`shazam: youtube ${res.status}`);

      const data = res.data || {};
      const watch = data.actions?.find((a) => a.uri && /youtube\.com|youtu\.be/.test(a.uri))?.uri || null;
      return {
        status: true,
        result: this._snake({
          caption: data.caption || null,
          thumbnail: data.image?.url || null,
          url: watch || null,
        }),
      };
    } catch (e) {
      console.error("[Shazam][ERR] youtube:", e.message);
      return { status: false, result: e.message };
    }
  }

  async geolocate() {
    console.log("[Shazam] Menjalankan 'geolocate'...");
    try {
      const res = await this.client.get(`${WWW}/geo-health`, {
        headers: { "user-agent": UA, accept: "application/json", referer: `${WWW}/` },
        validateStatus: () => true,
      });
      if (res.status >= 400) throw new Error(`shazam: geolocate ${res.status}`);
      return {
        status: true,
        result: {
          latitude: Number(res.headers["x-shz-lat"]),
          longitude: Number(res.headers["x-shz-lng"]),
        },
      };
    } catch (e) {
      console.error("[Shazam][ERR] geolocate:", e.message);
      return { status: false, result: e.message };
    }
  }

  async search({ q = "", query = "", text = "", term = "", limit = 25, country = "US" } = {}) {
    console.log("[Shazam] Menjalankan 'search'...");
    try {
      const keyword = String(text || q || query || term || "").trim();
      if (!keyword) throw new Error("Parameter 'q' (atau 'text') wajib diisi.");
      const lim = Number(limit) || 25;

      const [songs, albums, artists] = await Promise.all([
        this._itunes("search", { term: keyword, entity: "song", limit: Math.min(lim, 50), country }),
        this._itunes("search", { term: keyword, entity: "album", limit: Math.min(lim, 10), country }),
        this._itunes("search", { term: keyword, entity: "musicArtist", limit: Math.min(lim, 10), country }),
      ]);

      const map = await this._shazamKeys(
        songs.map((s) => s.trackId),
        { country }
      );

      return {
        status: true,
        result: this._snake({
          songs: songs.map((s) => ({ ...this._toApple(s), shazamKey: map[s.trackId] || null })),
          albums: albums.map((a) => this._toApple(a)),
          artists: artists.map((a) => this._toApple(a)),
        }),
      };
    } catch (e) {
      console.error("[Shazam][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async lookup({ id = "", country = "US" } = {}) {
    console.log("[Shazam] Menjalankan 'lookup'...");
    try {
      const targetId = String(id || "").trim();
      if (!targetId) throw new Error("Parameter 'id' wajib diisi.");
      const r = await this._itunes("lookup", { id: targetId, country, entity: "song,album" });
      if (!r.length) throw new Error(`shazam: lookup ${targetId} tidak ditemukan.`);
      const main = this._toApple(r[0]);
      main.linked = r.slice(1).map((item) => this._toApple(item));
      return { status: true, result: this._snake(main) };
    } catch (e) {
      console.error("[Shazam][ERR] lookup:", e.message);
      return { status: false, result: e.message };
    }
  }

  async song({ id = "", apple_id = "", appleId = "", country = "US", include_raw = false } = {}) {
    console.log("[Shazam] Menjalankan 'song'...");
    try {
      const targetId = String(apple_id || appleId || id || "").trim();
      if (!targetId) throw new Error("Parameter 'id' (Apple ID) wajib diisi.");
      const r = await this._itunes("lookup", { id: targetId, country });
      if (!r.length) throw new Error(`shazam: apple id ${targetId} tidak ditemukan.`);

      const base = this._toApple(r[0]);
      const keys = await this._shazamKeys([targetId], { country });
      const key = keys[targetId] || null;
      const includeRaw = this._parseBool(include_raw, false);

      return {
        status: true,
        result: this._snake({
          ...base,
          shazamKey: key,
          shazam: key ? await this._fetchTrack(key, { country, includeRaw }).catch(() => null) : null,
        }),
      };
    } catch (e) {
      console.error("[Shazam][ERR] song:", e.message);
      return { status: false, result: e.message };
    }
  }

  async artist({ id = "", artist_id = "", artistId = "", country = "US" } = {}) {
    console.log("[Shazam] Menjalankan 'artist'...");
    try {
      const targetId = String(artist_id || artistId || id || "").trim();
      if (!targetId) throw new Error("Parameter 'id' (Artist ID) wajib diisi.");
      const r = await this._itunes("lookup", { id: targetId, country, entity: "song", limit: 200 });
      if (!r.length) throw new Error(`shazam: artist ${targetId} tidak ditemukan.`);
      const main = this._toApple(r[0]);
      main.topSongs = r.slice(1, 51).map((item) => this._toApple(item));
      return { status: true, result: this._snake(main) };
    } catch (e) {
      console.error("[Shazam][ERR] artist:", e.message);
      return { status: false, result: e.message };
    }
  }

  async album({ id = "", album_id = "", albumId = "", country = "US" } = {}) {
    console.log("[Shazam] Menjalankan 'album'...");
    try {
      const targetId = String(album_id || albumId || id || "").trim();
      if (!targetId) throw new Error("Parameter 'id' (Album ID) wajib diisi.");
      const r = await this._itunes("lookup", { id: targetId, country, entity: "song" });
      if (!r.length) throw new Error(`shazam: album ${targetId} tidak ditemukan.`);
      const main = this._toApple(r[0]);
      main.tracks = r.slice(1).map((item) => this._toApple(item));
      return { status: true, result: this._snake(main) };
    } catch (e) {
      console.error("[Shazam][ERR] album:", e.message);
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "shazam",
  aliases: ["/api/tools/music_id","/api/tools/recognize"],
  description: "Shazam Audio Recognition & Music Lookup API (sumber: shazam.com / itunes.apple.com)",
  category: "tools",
  example: "/api/tools/shazam?action=search&q=believer",
  required: ["action"],
  options: {
    action: ["recognize", "search", "track", "youtube", "lookup", "song", "artist", "album", "geolocate"],
  },
  methods: ["GET", "POST"],
  path: "/api/tools/shazam",
  async execute({ action, req, res, ...params }) {
    const valid = ["recognize", "search", "track", "youtube", "lookup", "song", "artist", "album", "geolocate"];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new Shazam();
    try {
      let response;
      switch (action) {
        case "recognize": {
          const fileBuffer = req?.file?.buffer || null;
          response = await api.recognize({
            ...params,
            audio: fileBuffer || params.audio || params.url || params.input,
          });
          break;
        }
        case "search":
          response = await api.search(params);
          break;
        case "track":
          response = await api.track(params);
          break;
        case "youtube":
          response = await api.youtube(params);
          break;
        case "lookup":
          response = await api.lookup(params);
          break;
        case "song":
          response = await api.song(params);
          break;
        case "artist":
          response = await api.artist(params);
          break;
        case "album":
          response = await api.album(params);
          break;
        case "geolocate":
          response = await api.geolocate();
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