import axios from "axios";
import * as cheerio from "cheerio";
import { deflateSync, inflateSync } from "node:zlib";

const BASE = "https://www.imagetools.to";
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36";

const CATEGORIES = {
  popular: "Most popular",
  convert: "Format converters",
  edit: "Editing",
  layout: "Transform & layout",
  effects: "Effects",
  pdf: "PDF & documents",
  social: "Social media",
  bulk: "Bulk processing",
  color: "Colour",
  dev: "Metadata & developer",
  generators: "Generators",
};

const MODELS = [
  { name: "ISNet q8 segmentation", file: "isnet-q8.onnx", tools: ["Remove Background", "Background Changer", "Product Photo Maker", "Text Behind Image", "Sticker Maker"] },
  { name: "Real-ESRGAN x4", file: "realesr-x4.onnx", tools: ["AI Image Upscaler"] },
  { name: "MI-GAN inpainting", file: "migan-512.onnx", tools: ["Object Remover"] },
];

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

let catalogCache = null;

class ImageTools {
  constructor() {
    this.base = BASE;
    this.ua = UA;
    this.client = axios.create({
      baseURL: this.base,
      timeout: 25_000,
      headers: { "user-agent": this.ua, accept: "text/html,application/xhtml+xml" },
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

  _parseBool(val, def = true) {
    if (val === undefined || val === null || val === "") return def;
    if (typeof val === "boolean") return val;
    const s = String(val).trim().toLowerCase();
    return s !== "false" && s !== "0" && s !== "no";
  }

  _clean(text) {
    return String(text || "")
      .replace(/<[^>]+>/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/\s+/g, " ")
      .trim();
  }

  async _getText(path) {
    const res = await this.client.get(path, { responseType: "text", transformResponse: [(d) => d] });
    if (res.status >= 400) throw new Error(`GET ${path} failed with HTTP ${res.status}`);
    return String(res.data || "");
  }

  async _resolvePng(input) {
    if (!input) throw new Error("Parameter 'image' (atau 'url') PNG wajib diisi.");
    if (Buffer.isBuffer(input)) return input;
    if (input instanceof Uint8Array) return Buffer.from(input);
    if (typeof input === "string") {
      const trimmed = input.trim();
      if (trimmed.startsWith("data:")) {
        return Buffer.from(trimmed.split(",")[1] || "", "base64");
      }
      if (/^https?:\/\//i.test(trimmed)) {
        const res = await axios.get(trimmed, { responseType: "arraybuffer", timeout: 30_000 });
        return Buffer.from(res.data);
      }
      return Buffer.from(trimmed, "base64");
    }
    throw new Error("Format 'image' tidak didukung.");
  }

  async catalog() {
    console.log("[ImageTools] Menjalankan 'catalog'...");
    try {
      if (catalogCache) return { status: true, result: catalogCache };
      const html = await this._getText("/");
      const $ = cheerio.load(html);
      const list = [];

      $("section[id]").each((_, sec) => {
        const secId = $(sec).attr("id");
        const category = CATEGORIES[secId];
        if (!category) return;
        $(sec)
          .find('a.tc[href^="/"]')
          .each((__, card) => {
            const $card = $(card);
            const href = $card.attr("href") || "";
            const slug = href.replace(/^\/|\/$/g, "");
            if (!slug || slug.includes("/")) return;
            const name = this._clean($card.find(".tc-n").first().text()).replace(/ New$/, "");
            const description = this._clean($card.find(".tc-d").first().text());
            const isNew =
              $card.find('[class*="new"]').length > 0 ||
              $card
                .find("span")
                .toArray()
                .some((s) => $(s).text().trim() === "New");
            list.push({
              slug,
              name,
              description,
              category,
              categoryId: secId,
              url: `${this.base}/${slug}/`,
              isNew,
            });
          });
      });

      const categories = Object.entries(CATEGORIES).map(([id, name]) => ({
        id,
        name,
        count: list.filter((t) => t.categoryId === id).length,
      }));

      catalogCache = this._snake({ total: list.length, categories, tools: list });
      return { status: true, result: catalogCache };
    } catch (e) {
      console.error("[ImageTools][ERR] catalog:", e.message);
      return { status: false, result: e.message };
    }
  }

  async tools({ category = "", q = "", query = "" } = {}) {
    const catRes = await this.catalog();
    if (!catRes.status) return catRes;
    let list = catRes.result.tools || [];
    if (category) {
      const target = String(category).toLowerCase();
      list = list.filter((t) => t.category_id === target || t.category.toLowerCase() === target);
    }
    const needle = String(q || query || "").trim().toLowerCase();
    if (needle) {
      list = list.filter((t) => `${t.name} ${t.slug} ${t.description} ${t.category}`.toLowerCase().includes(needle));
    }
    return { status: true, result: { total: list.length, tools: list } };
  }

  async toolInfo({ slug = "", q = "" } = {}) {
    console.log("[ImageTools] Menjalankan 'tool_info'...");
    try {
      const cleanSlug = String(slug || q || "").replace(/^\/|\/$/g, "").trim();
      if (!cleanSlug) throw new Error("Parameter 'slug' wajib diisi.");
      const html = await this._getText(`/${cleanSlug}/`);
      const $ = cheerio.load(html);
      const title = this._clean($("title").first().text());
      const description = this._clean($('meta[name="description"]').attr("content"));
      const toolsRes = await this.tools();
      const known = toolsRes.status ? toolsRes.result.tools.find((t) => t.slug === cleanSlug) || null : null;

      return {
        status: true,
        result: this._snake({
          slug: cleanSlug,
          url: `${this.base}/${cleanSlug}/`,
          title,
          description,
          catalog: known,
          clientSide: !/FormData|WebSocket|\/api\//.test(html),
        }),
      };
    } catch (e) {
      console.error("[ImageTools][ERR] tool_info:", e.message);
      return { status: false, result: e.message };
    }
  }

  async models() {
    console.log("[ImageTools] Menjalankan 'models'...");
    try {
      const list = await Promise.all(
        MODELS.map(async (model) => {
          const url = `${this.base}/models/${model.file}`;
          const res = await this.client.head(url);
          return {
            ...model,
            url,
            status: res.status,
            bytes: Number(res.headers["content-length"]) || null,
            contentType: res.headers["content-type"] || null,
          };
        })
      );
      return { status: true, result: this._snake(list) };
    } catch (e) {
      console.error("[ImageTools][ERR] models:", e.message);
      return { status: false, result: e.message };
    }
  }

  async appInfo() {
    const catRes = await this.catalog();
    if (!catRes.status) return catRes;
    return {
      status: true,
      result: this._snake({
        name: "imagetools.to",
        base: this.base,
        totalTools: catRes.result.total,
        categories: catRes.result.categories,
        accountsCreated: 0,
        serverApi: false,
        processing: "100% client-side in browser (Canvas/WASM/ONNX)",
      }),
    };
  }

  _crc32(buffer) {
    let crc = 0xffffffff;
    for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 255] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
  }

  _chunk(type, data) {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(this._crc32(body));
    return Buffer.concat([length, body, crc]);
  }

  _decodePng(input) {
    const buffer = Buffer.from(input);
    if (buffer.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") {
      throw new Error("Input harus berupa gambar PNG yang valid.");
    }
    let offset = 8;
    let width = 0;
    let height = 0;
    let bitDepth = 8;
    let colorType = 6;
    let palette = null;
    let transparency = null;
    const idat = [];

    while (offset < buffer.length) {
      const length = buffer.readUInt32BE(offset);
      const type = buffer.toString("ascii", offset + 4, offset + 8);
      const data = buffer.subarray(offset + 8, offset + 8 + length);
      if (type === "IHDR") {
        width = data.readUInt32BE(0);
        height = data.readUInt32BE(4);
        bitDepth = data[8];
        colorType = data[9];
        if (data[12]) throw new Error("Interlaced PNG tidak didukung.");
      }
      if (type === "PLTE") palette = data;
      if (type === "tRNS") transparency = data;
      if (type === "IDAT") idat.push(data);
      offset += 12 + length;
    }

    const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[colorType];
    if (!channels || ![8, 16].includes(bitDepth)) {
      throw new Error(`Unsupported PNG colorType ${colorType} bitDepth ${bitDepth}`);
    }

    const bytesPerPixel = channels * (bitDepth / 8);
    const stride = width * bytesPerPixel;
    const raw = inflateSync(Buffer.concat(idat));
    const rows = Buffer.alloc(height * stride);

    for (let y = 0; y < height; y++) {
      const filter = raw[y * (stride + 1)];
      const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
      const out = rows.subarray(y * stride, (y + 1) * stride);
      const prev = y ? rows.subarray((y - 1) * stride, y * stride) : null;
      for (let x = 0; x < stride; x++) {
        const left = x >= bytesPerPixel ? out[x - bytesPerPixel] : 0;
        const up = prev ? prev[x] : 0;
        const upLeft = prev && x >= bytesPerPixel ? prev[x - bytesPerPixel] : 0;
        let predictor = 0;
        if (filter === 1) predictor = left;
        if (filter === 2) predictor = up;
        if (filter === 3) predictor = Math.floor((left + up) / 2);
        if (filter === 4) {
          const p = left + up - upLeft;
          const pa = Math.abs(p - left);
          const pb = Math.abs(p - up);
          const pc = Math.abs(p - upLeft);
          predictor = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
        }
        out[x] = (row[x] + predictor) & 255;
      }
    }

    const pixels = new Uint8ClampedArray(width * height * 4);
    const step = bitDepth / 8;
    for (let i = 0; i < width * height; i++) {
      const src = i * bytesPerPixel;
      const dst = i * 4;
      if (colorType === 0) {
        pixels[dst] = pixels[dst + 1] = pixels[dst + 2] = rows[src];
        pixels[dst + 3] = 255;
      } else if (colorType === 2) {
        pixels[dst] = rows[src];
        pixels[dst + 1] = rows[src + step];
        pixels[dst + 2] = rows[src + step * 2];
        pixels[dst + 3] = 255;
      } else if (colorType === 3) {
        const idx = rows[src];
        pixels[dst] = palette[idx * 3];
        pixels[dst + 1] = palette[idx * 3 + 1];
        pixels[dst + 2] = palette[idx * 3 + 2];
        pixels[dst + 3] = transparency?.[idx] ?? 255;
      } else if (colorType === 4) {
        pixels[dst] = pixels[dst + 1] = pixels[dst + 2] = rows[src];
        pixels[dst + 3] = rows[src + step];
      } else if (colorType === 6) {
        pixels[dst] = rows[src];
        pixels[dst + 1] = rows[src + step];
        pixels[dst + 2] = rows[src + step * 2];
        pixels[dst + 3] = rows[src + step * 3];
      }
    }
    return { width, height, pixels };
  }

  _encodePng({ width, height, pixels }) {
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0);
    ihdr.writeUInt32BE(height, 4);
    ihdr[8] = 8;
    ihdr[9] = 6;
    const raw = Buffer.alloc(height * (width * 4 + 1));
    for (let y = 0; y < height; y++) {
      Buffer.from(pixels.buffer, pixels.byteOffset + y * width * 4, width * 4).copy(raw, y * (width * 4 + 1) + 1);
    }
    return Buffer.concat([
      Buffer.from("89504e470d0a1a0a", "hex"),
      this._chunk("IHDR", ihdr),
      this._chunk("IDAT", deflateSync(raw, { level: 9 })),
      this._chunk("IEND", Buffer.alloc(0)),
    ]);
  }

  _wrapFileResponse(buf, mime, filename, extra = {}) {
    return {
      status: true,
      result: this._snake({
        filename,
        mime,
        size: buf.length,
        ...extra,
        base64: `data:${mime};base64,${buf.toString("base64")}`,
      }),
      _buffer: buf,
      _mime: mime,
    };
  }

  async _transformPng(params, fn, outName = "output.png") {
    try {
      const buf = await this._resolvePng(params.image || params.url || params.img);
      const image = this._decodePng(buf);
      fn(image.pixels, image.width, image.height);
      const out = this._encodePng(image);
      return this._wrapFileResponse(out, "image/png", outName, { width: image.width, height: image.height });
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  grayscale(params = {}) {
    return this._transformPng(
      params,
      (pixels) => {
        for (let i = 0; i < pixels.length; i += 4) {
          const v = Math.round(0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]);
          pixels[i] = pixels[i + 1] = pixels[i + 2] = v;
        }
      },
      "grayscale.png"
    );
  }

  invert(params = {}) {
    return this._transformPng(
      params,
      (pixels) => {
        for (let i = 0; i < pixels.length; i += 4) {
          pixels[i] = 255 - pixels[i];
          pixels[i + 1] = 255 - pixels[i + 1];
          pixels[i + 2] = 255 - pixels[i + 2];
        }
      },
      "invert.png"
    );
  }

  sepia(params = {}) {
    return this._transformPng(
      params,
      (pixels) => {
        for (let i = 0; i < pixels.length; i += 4) {
          const r = pixels[i];
          const g = pixels[i + 1];
          const b = pixels[i + 2];
          pixels[i] = Math.min(255, r * 0.393 + g * 0.769 + b * 0.189);
          pixels[i + 1] = Math.min(255, r * 0.349 + g * 0.686 + b * 0.168);
          pixels[i + 2] = Math.min(255, r * 0.272 + g * 0.534 + b * 0.131);
        }
      },
      "sepia.png"
    );
  }

  adjust(params = {}) {
    const brightness = Number(params.brightness) || 0;
    const contrast = Number(params.contrast) || 0;
    const saturation = Number(params.saturation) || 0;
    return this._transformPng(
      params,
      (pixels) => {
        const factor = (259 * (contrast + 255)) / (255 * (259 - contrast));
        for (let i = 0; i < pixels.length; i += 4) {
          const r = factor * (pixels[i] + brightness - 128) + 128;
          const g = factor * (pixels[i + 1] + brightness - 128) + 128;
          const b = factor * (pixels[i + 2] + brightness - 128) + 128;
          const gray = 0.299 * r + 0.587 * g + 0.114 * b;
          const amount = 1 + saturation / 100;
          pixels[i] = gray + (r - gray) * amount;
          pixels[i + 1] = gray + (g - gray) * amount;
          pixels[i + 2] = gray + (b - gray) * amount;
        }
      },
      "adjusted.png"
    );
  }

  threshold(params = {}) {
    const level = params.level !== undefined ? Number(params.level) : 128;
    return this._transformPng(
      params,
      (pixels) => {
        for (let i = 0; i < pixels.length; i += 4) {
          const value = 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2] >= level ? 255 : 0;
          pixels[i] = pixels[i + 1] = pixels[i + 2] = value;
        }
      },
      "threshold.png"
    );
  }

  _resizeBuf(input, width, height) {
    const source = this._decodePng(input);
    const w = Number(width);
    if (!w || w < 1) throw new Error("Parameter 'width' wajib diisi (> 0).");
    const targetHeight = Number(height) || Math.round((source.height * w) / source.width);
    const pixels = new Uint8ClampedArray(w * targetHeight * 4);
    for (let y = 0; y < targetHeight; y++) {
      for (let x = 0; x < w; x++) {
        const src = (Math.floor((y * source.height) / targetHeight) * source.width + Math.floor((x * source.width) / w)) * 4;
        const dst = (y * w + x) * 4;
        pixels.set(source.pixels.subarray(src, src + 4), dst);
      }
    }
    return { buffer: this._encodePng({ width: w, height: targetHeight, pixels }), width: w, height: targetHeight };
  }

  async resize(params = {}) {
    try {
      const buf = await this._resolvePng(params.image || params.url || params.img);
      const out = this._resizeBuf(buf, params.width, params.height);
      return this._wrapFileResponse(out.buffer, "image/png", "resized.png", { width: out.width, height: out.height });
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  async crop(params = {}) {
    try {
      const buf = await this._resolvePng(params.image || params.url || params.img);
      const source = this._decodePng(buf);
      const x = Number(params.x) || 0;
      const y = Number(params.y) || 0;
      const cropWidth = Number(params.width) || source.width - x;
      const cropHeight = Number(params.height) || source.height - y;
      const pixels = new Uint8ClampedArray(cropWidth * cropHeight * 4);
      for (let row = 0; row < cropHeight; row++) {
        pixels.set(
          source.pixels.subarray(((y + row) * source.width + x) * 4, ((y + row) * source.width + x + cropWidth) * 4),
          row * cropWidth * 4
        );
      }
      const out = this._encodePng({ width: cropWidth, height: cropHeight, pixels });
      return this._wrapFileResponse(out, "image/png", "cropped.png", { width: cropWidth, height: cropHeight });
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  async flip(params = {}) {
    try {
      const buf = await this._resolvePng(params.image || params.url || params.img);
      const source = this._decodePng(buf);
      const horizontal = this._parseBool(params.horizontal, true);
      const pixels = new Uint8ClampedArray(source.pixels.length);
      for (let y = 0; y < source.height; y++) {
        for (let x = 0; x < source.width; x++) {
          const src = (y * source.width + x) * 4;
          const dst = ((horizontal ? y : source.height - 1 - y) * source.width + (horizontal ? source.width - 1 - x : x)) * 4;
          pixels.set(source.pixels.subarray(src, src + 4), dst);
        }
      }
      const out = this._encodePng({ ...source, pixels });
      return this._wrapFileResponse(out, "image/png", "flipped.png", { width: source.width, height: source.height });
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  async rotate90(params = {}) {
    try {
      const buf = await this._resolvePng(params.image || params.url || params.img);
      const source = this._decodePng(buf);
      const clockwise = this._parseBool(params.clockwise, true);
      const width = source.height;
      const height = source.width;
      const pixels = new Uint8ClampedArray(source.pixels.length);
      for (let y = 0; y < source.height; y++) {
        for (let x = 0; x < source.width; x++) {
          const src = (y * source.width + x) * 4;
          const dst = (clockwise ? x * width + (width - 1 - y) : (height - 1 - x) * width + y) * 4;
          pixels.set(source.pixels.subarray(src, src + 4), dst);
        }
      }
      const out = this._encodePng({ width, height, pixels });
      return this._wrapFileResponse(out, "image/png", "rotated.png", { width, height });
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  async blur(params = {}) {
    try {
      const buf = await this._resolvePng(params.image || params.url || params.img);
      const source = this._decodePng(buf);
      const radius = Math.min(Math.max(Number(params.radius) || 2, 1), 15);
      const pixels = new Uint8ClampedArray(source.pixels.length);
      for (let y = 0; y < source.height; y++) {
        for (let x = 0; x < source.width; x++) {
          let r = 0, g = 0, b = 0, a = 0, count = 0;
          for (let dy = -radius; dy <= radius; dy++) {
            for (let dx = -radius; dx <= radius; dx++) {
              const sx = x + dx;
              const sy = y + dy;
              if (sx < 0 || sy < 0 || sx >= source.width || sy >= source.height) continue;
              const src = (sy * source.width + sx) * 4;
              r += source.pixels[src];
              g += source.pixels[src + 1];
              b += source.pixels[src + 2];
              a += source.pixels[src + 3];
              count++;
            }
          }
          const dst = (y * source.width + x) * 4;
          pixels[dst] = r / count;
          pixels[dst + 1] = g / count;
          pixels[dst + 2] = b / count;
          pixels[dst + 3] = a / count;
        }
      }
      const out = this._encodePng({ ...source, pixels });
      return this._wrapFileResponse(out, "image/png", "blurred.png", { width: source.width, height: source.height });
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  _parseColor(color) {
    if (Array.isArray(color) && color.length >= 3) return [color[0], color[1], color[2], color[3] ?? 255];
    if (typeof color === "string") {
      const s = color.trim();
      if (s.startsWith("#")) {
        const { r, g, b } = this._hexToRgbRaw(s);
        return [r, g, b, 255];
      }
      if (s.startsWith("[")) {
        try {
          const arr = JSON.parse(s);
          return [arr[0] ?? 0, arr[1] ?? 0, arr[2] ?? 0, arr[3] ?? 255];
        } catch {}
      }
      const parts = s.split(",").map(Number);
      if (parts.length >= 3 && parts.every((n) => !Number.isNaN(n))) {
        return [parts[0], parts[1], parts[2], parts[3] ?? 255];
      }
    }
    return [0, 0, 0, 255];
  }

  async addBorder(params = {}) {
    try {
      const buf = await this._resolvePng(params.image || params.url || params.img);
      const source = this._decodePng(buf);
      const size = Number(params.size) || 10;
      const rgba = this._parseColor(params.color);
      const width = source.width + size * 2;
      const height = source.height + size * 2;
      const pixels = new Uint8ClampedArray(width * height * 4);
      for (let i = 0; i < width * height; i++) pixels.set(rgba, i * 4);
      for (let y = 0; y < source.height; y++) {
        pixels.set(
          source.pixels.subarray(y * source.width * 4, (y + 1) * source.width * 4),
          ((y + size) * width + size) * 4
        );
      }
      const out = this._encodePng({ width, height, pixels });
      return this._wrapFileResponse(out, "image/png", "bordered.png", { width, height });
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  circleCrop(params = {}) {
    return this._transformPng(
      params,
      (pixels, width, height) => {
        const cx = width / 2;
        const cy = height / 2;
        const radius = Math.min(width, height) / 2;
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            if ((x - cx) ** 2 + (y - cy) ** 2 > radius ** 2) pixels[(y * width + x) * 4 + 3] = 0;
          }
        }
      },
      "circle.png"
    );
  }

  async pixelate(params = {}) {
    try {
      const buf = await this._resolvePng(params.image || params.url || params.img);
      const size = Number(params.size) || 8;
      const source = this._decodePng(buf);
      const small = this._resizeBuf(buf, Math.max(1, Math.round(source.width / size)), Math.max(1, Math.round(source.height / size)));
      const back = this._resizeBuf(small.buffer, source.width, source.height);
      return this._wrapFileResponse(back.buffer, "image/png", "pixelated.png", { width: source.width, height: source.height });
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  async compressPng(params = {}) {
    try {
      const buf = await this._resolvePng(params.image || params.url || params.img);
      const decoded = this._decodePng(buf);
      const out = this._encodePng(decoded);
      return this._wrapFileResponse(out, "image/png", "compressed.png", { width: decoded.width, height: decoded.height });
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  async pngToBmp(params = {}) {
    try {
      const buf = await this._resolvePng(params.image || params.url || params.img);
      const { width, height, pixels } = this._decodePng(buf);
      const rowSize = Math.ceil((width * 3) / 4) * 4;
      const dataSize = rowSize * height;
      const buffer = Buffer.alloc(54 + dataSize);
      buffer.write("BM");
      buffer.writeUInt32LE(buffer.length, 2);
      buffer.writeUInt32LE(54, 10);
      buffer.writeUInt32LE(40, 14);
      buffer.writeInt32LE(width, 18);
      buffer.writeInt32LE(-height, 22);
      buffer.writeUInt16LE(1, 26);
      buffer.writeUInt16LE(24, 28);
      buffer.writeUInt32LE(dataSize, 34);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const src = (y * width + x) * 4;
          const dst = 54 + y * rowSize + x * 3;
          buffer[dst] = pixels[src + 2];
          buffer[dst + 1] = pixels[src + 1];
          buffer[dst + 2] = pixels[src];
        }
      }
      return this._wrapFileResponse(buffer, "image/bmp", "output.bmp", { width, height });
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  async pngToPpm(params = {}) {
    try {
      const buf = await this._resolvePng(params.image || params.url || params.img);
      const { width, height, pixels } = this._decodePng(buf);
      const body = Buffer.alloc(width * height * 3);
      for (let i = 0; i < width * height; i++) {
        body[i * 3] = pixels[i * 4];
        body[i * 3 + 1] = pixels[i * 4 + 1];
        body[i * 3 + 2] = pixels[i * 4 + 2];
      }
      const out = Buffer.concat([Buffer.from(`P6\n${width} ${height}\n255\n`), body]);
      return this._wrapFileResponse(out, "image/x-portable-pixmap", "output.ppm", { width, height });
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  _hexToRgbRaw(hex) {
    const value = String(hex || "").replace("#", "");
    return {
      r: parseInt(value.slice(0, 2), 16),
      g: parseInt(value.slice(2, 4), 16),
      b: parseInt(value.slice(4, 6), 16),
    };
  }

  _rgbToHexRaw(r, g, b) {
    return `#${[r, g, b]
      .map((value) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, "0"))
      .join("")}`;
  }

  async averageColor(params = {}) {
    try {
      const buf = await this._resolvePng(params.image || params.url || params.img);
      const { pixels } = this._decodePng(buf);
      let r = 0, g = 0, b = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        r += pixels[i];
        g += pixels[i + 1];
        b += pixels[i + 2];
      }
      const count = pixels.length / 4;
      const hex = this._rgbToHexRaw(Math.round(r / count), Math.round(g / count), Math.round(b / count));
      return { status: true, result: { hex, ...this._hexToRgbRaw(hex) } };
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  async palette(params = {}) {
    try {
      const buf = await this._resolvePng(params.image || params.url || params.img);
      const limit = Number(params.limit) || 8;
      const { pixels } = this._decodePng(buf);
      const counts = new Map();
      for (let i = 0; i < pixels.length; i += 4) {
        const key = this._rgbToHexRaw(pixels[i] & 248, pixels[i + 1] & 248, pixels[i + 2] & 248);
        counts.set(key, (counts.get(key) || 0) + 1);
      }
      const items = [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, limit)
        .map(([hex, count]) => ({ hex, count, percent: Number(((count / (pixels.length / 4)) * 100).toFixed(2)) }));
      return { status: true, result: { total: items.length, palette: items } };
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  async histogram(params = {}) {
    try {
      const buf = await this._resolvePng(params.image || params.url || params.img);
      const { pixels } = this._decodePng(buf);
      const bins = Array(256).fill(0);
      for (let i = 0; i < pixels.length; i += 4) {
        bins[Math.round(0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2])]++;
      }
      return { status: true, result: { bins } };
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  async asciiArt(params = {}) {
    try {
      const buf = await this._resolvePng(params.image || params.url || params.img);
      const width = Number(params.width) || 40;
      const source = this._decodePng(buf);
      const height = Math.max(1, Math.round((width * source.height) / source.width / 2));
      const small = this._decodePng(this._resizeBuf(buf, width, height).buffer);
      const chars = " .:-=+*#%@";
      const lines = [];
      for (let y = 0; y < height; y++) {
        let line = "";
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          const value = 0.299 * small.pixels[i] + 0.587 * small.pixels[i + 1] + 0.114 * small.pixels[i + 2];
          line += chars[Math.min(9, Math.floor(value / 25.6))];
        }
        lines.push(line);
      }
      return { status: true, result: { width, height, ascii: lines.join("\n") } };
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  async imageToBase64(params = {}) {
    try {
      const buf = await this._resolvePng(params.image || params.url || params.img);
      const mime = params.mime || "image/png";
      return { status: true, result: { mime, size: buf.length, base64: `data:${mime};base64,${buf.toString("base64")}` } };
    } catch (e) {
      return { status: false, result: e.message };
    }
  }

  hexToRgb({ hex = "" } = {}) {
    if (!hex) return { status: false, result: "Parameter 'hex' wajib diisi." };
    return { status: true, result: this._hexToRgbRaw(hex) };
  }

  rgbToHex({ r = 0, g = 0, b = 0 } = {}) {
    return { status: true, result: { hex: this._rgbToHexRaw(Number(r), Number(g), Number(b)) } };
  }

  contrastRatio({ first = "#ffffff", second = "#000000" } = {}) {
    const lum = (hex) => {
      const { r, g, b } = this._hexToRgbRaw(hex);
      return [r, g, b]
        .map((v) => {
          const c = v / 255;
          return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        })
        .reduce((sum, v, idx) => sum + v * [0.2126, 0.7152, 0.0722][idx], 0);
    };
    const [light, dark] = [lum(first), lum(second)].sort((a, b) => b - a);
    return { status: true, result: { first, second, ratio: Number(((light + 0.05) / (dark + 0.05)).toFixed(2)) } };
  }

  gradientSvg({ width = 800, height = 600, from = "#6366f1", to = "#ec4899" } = {}) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Number(width) || 800}" height="${Number(height) || 600}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${this._clean(from)}"/><stop offset="1" stop-color="${this._clean(to)}"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`;
    return {
      status: true,
      result: { svg },
      _buffer: Buffer.from(svg, "utf8"),
      _mime: "image/svg+xml",
    };
  }

  placeholderSvg({ width = 600, height = 400, text = "" } = {}) {
    const w = Number(width) || 600;
    const h = Number(height) || 400;
    const label = text || `${w}×${h}`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#e5e7eb"/><text x="50%" y="50%" font-family="sans-serif" font-size="32" fill="#6b7280" text-anchor="middle" dominant-baseline="middle">${this._clean(label)}</text></svg>`;
    return {
      status: true,
      result: { svg },
      _buffer: Buffer.from(svg, "utf8"),
      _mime: "image/svg+xml",
    };
  }
}

export default {
  name: "imagetools",
  aliases: ["imgtools", "pngtools"],
  description: "ImageTools.to Catalog, AI Model Info & Local PNG/SVG/Color Engine API (sumber: imagetools.to)",
  category: "tools",
  example: "/api/tools/imagetools?action=catalog",
  required: ["action"],
  options: {
    action: [
      "catalog",
      "tools",
      "search",
      "tool_info",
      "models",
      "app_info",
      "grayscale",
      "invert",
      "sepia",
      "adjust",
      "threshold",
      "resize",
      "crop",
      "flip",
      "rotate90",
      "blur",
      "border",
      "circle_crop",
      "pixelate",
      "compress_png",
      "png_to_bmp",
      "png_to_ppm",
      "average_color",
      "palette",
      "histogram",
      "ascii",
      "base64",
      "hex_to_rgb",
      "rgb_to_hex",
      "contrast",
      "gradient_svg",
      "placeholder_svg",
    ],
  },
  methods: ["GET", "POST"],
  path: "/api/tools/imagetools",
  async execute({ action, req, res, ...params }) {
    const valid = [
      "catalog", "tools", "search", "tool_info", "models", "app_info",
      "grayscale", "invert", "sepia", "adjust", "threshold", "resize", "crop",
      "flip", "rotate90", "blur", "border", "circle_crop", "pixelate",
      "compress_png", "png_to_bmp", "png_to_ppm", "average_color", "palette",
      "histogram", "ascii", "base64", "hex_to_rgb", "rgb_to_hex", "contrast",
      "gradient_svg", "placeholder_svg",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const fileBuffer = req?.file?.buffer || null;
    const merged = { ...params, ...(fileBuffer ? { image: fileBuffer } : {}) };
    const api = new ImageTools();

    try {
      let response;
      switch (action) {
        case "catalog": response = await api.catalog(); break;
        case "tools": response = await api.tools(merged); break;
        case "search": response = await api.tools(merged); break;
        case "tool_info": response = await api.toolInfo(merged); break;
        case "models": response = await api.models(); break;
        case "app_info": response = await api.appInfo(); break;
        case "grayscale": response = await api.grayscale(merged); break;
        case "invert": response = await api.invert(merged); break;
        case "sepia": response = await api.sepia(merged); break;
        case "adjust": response = await api.adjust(merged); break;
        case "threshold": response = await api.threshold(merged); break;
        case "resize": response = await api.resize(merged); break;
        case "crop": response = await api.crop(merged); break;
        case "flip": response = await api.flip(merged); break;
        case "rotate90": response = await api.rotate90(merged); break;
        case "blur": response = await api.blur(merged); break;
        case "border": response = await api.addBorder(merged); break;
        case "circle_crop": response = await api.circleCrop(merged); break;
        case "pixelate": response = await api.pixelate(merged); break;
        case "compress_png": response = await api.compressPng(merged); break;
        case "png_to_bmp": response = await api.pngToBmp(merged); break;
        case "png_to_ppm": response = await api.pngToPpm(merged); break;
        case "average_color": response = await api.averageColor(merged); break;
        case "palette": response = await api.palette(merged); break;
        case "histogram": response = await api.histogram(merged); break;
        case "ascii": response = await api.asciiArt(merged); break;
        case "base64": response = await api.imageToBase64(merged); break;
        case "hex_to_rgb": response = api.hexToRgb(merged); break;
        case "rgb_to_hex": response = api.rgbToHex(merged); break;
        case "contrast": response = api.contrastRatio(merged); break;
        case "gradient_svg": response = api.gradientSvg(merged); break;
        case "placeholder_svg": response = api.placeholderSvg(merged); break;
        default:
          return res.status(400).json({
            status: false,
            error: `Action tidak valid: ${action}`,
            valid_actions: valid,
          });
      }

      if (response.status && response._buffer) {
        if (params.raw === true || params.raw === "true") {
          res.setHeader("Content-Type", response._mime || "application/octet-stream");
          return res.status(200).send(response._buffer);
        }
        delete response._buffer;
        delete response._mime;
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