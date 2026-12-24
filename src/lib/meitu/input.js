// Mengubah input pengguna (URL / base64 / data URI) menjadi Buffer + jenis media,
// plus helper bersama untuk route wink-hd & zawa-hd.
import dns from "node:dns/promises";
import net from "node:net";
import { imageSize } from "image-size";

const MAX_IMAGE = 15 * 1024 * 1024;
const MAX_VIDEO = 60 * 1024 * 1024;

// Alamat internal yang tidak boleh diambil server (cegah SSRF).
const blocked = new net.BlockList();
for (const [ip, bits] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 3],
])
  blocked.addSubnet(ip, bits, "ipv4");
// IPv6: hanya global unicast (2000::/3) yang diizinkan.
const global6 = new net.BlockList();
global6.addSubnet("2000::", 3, "ipv6");

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function assertPublic(raw) {
  let u;
  try {
    u = new URL(raw);
  } catch {
    throw new HttpError(400, "URL tidak valid");
  }
  if (!/^https?:$/.test(u.protocol)) throw new HttpError(400, "URL harus http/https");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  const list = await dns.lookup(host, { all: true }).catch(() => []);
  if (!list.length) throw new HttpError(400, "Host URL tidak ditemukan");
  for (const { address, family } of list) {
    const bad = family === 6 ? !global6.check(address, "ipv6") : blocked.check(address, "ipv4");
    if (bad) throw new HttpError(400, "URL menuju alamat internal tidak diizinkan");
  }
  return u;
}

async function download(url) {
  let target = url;
  for (let hop = 0; hop < 5; hop++) {
    const u = await assertPublic(target);
    const res = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(30000) });
    const next = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && next) {
      target = new URL(next, u).href;
      continue;
    }
    if (!res.ok) throw new HttpError(400, `Gagal mengunduh sumber: HTTP ${res.status}`);
    const chunks = [];
    let size = 0;
    for await (const c of res.body) {
      size += c.length;
      if (size > MAX_VIDEO) throw new HttpError(413, "File terlalu besar (maks 60 MB)");
      chunks.push(c);
    }
    return Buffer.concat(chunks);
  }
  throw new HttpError(400, "Terlalu banyak redirect");
}

function sniff(b) {
  const at = (from, to) => b.toString("latin1", from, to);
  if (b[0] === 0xff && b[1] === 0xd8) return { ext: "jpg", mime: "image/jpeg", video: false };
  if (at(1, 4) === "PNG") return { ext: "png", mime: "image/png", video: false };
  if (at(0, 4) === "RIFF" && at(8, 12) === "WEBP") return { ext: "webp", mime: "image/webp", video: false };
  if (at(4, 8) === "ftyp") {
    const brand = at(8, 12);
    if (/^(heic|heix|mif1|avif)/.test(brand)) return null;
    return brand === "qt  "
      ? { ext: "mov", mime: "video/quicktime", video: true }
      : { ext: "mp4", mime: "video/mp4", video: true };
  }
  return null;
}

async function loadMedia(input) {
  if (typeof input !== "string" || !input.trim()) throw new HttpError(400, "Parameter 'url' atau 'image' diperlukan");
  const s = input.trim();
  const data = /^https?:\/\//i.test(s)
    ? await download(s)
    : Buffer.from(s.replace(/^data:[^,]*,/, ""), "base64");
  const kind = data.length > 12 ? sniff(data) : null;
  if (!kind) throw new HttpError(400, "Format tidak didukung (JPG, PNG, WEBP, MP4, MOV)");
  if (data.length > (kind.video ? MAX_VIDEO : MAX_IMAGE))
    throw new HttpError(413, `File terlalu besar (maks ${kind.video ? 60 : 15} MB)`);
  let width, height;
  if (!kind.video) {
    try {
      ({ width, height } = imageSize(data));
    } catch {
      throw new HttpError(400, "Gambar rusak / tidak terbaca");
    }
  }
  return { data, width, height, filename: `input.${kind.ext}`, ...kind };
}

/** Polling sampai selesai atau `until` terlewati. `check()` → { status, ... } */
async function waitUntil(check, until, pollMs = 4000) {
  while (Date.now() + pollMs < until) {
    await new Promise((r) => setTimeout(r, pollMs));
    const out = await check().catch(() => null);
    if (out && out.status !== "processing") return out;
  }
  return { status: "processing" };
}

/** Lama menunggu (detik) dari parameter `wait`, dibatasi 0..50. */
function waitSeconds(wait, fallback) {
  const n = wait === undefined || wait === "" ? fallback : Number(wait);
  return Number.isFinite(n) ? Math.min(50, Math.max(0, n)) : fallback;
}

/** Format respons seragam: hasil, atau task_id + URL cek status. */
function reply(res, route, taskId, state) {
  if (state.status === "failed") return res.status(502).json({ ok: false, task_id: taskId, ...state });
  const out = { ok: true, task_id: taskId, ...state };
  if (state.status === "processing") out.check = `${route}?action=status&task_id=${encodeURIComponent(taskId)}`;
  return res.status(200).json(out);
}

const fail = (res, err) =>
  res.status(err.status || 502).json({ ok: false, error: err.message || "Terjadi kesalahan" });

export { HttpError, loadMedia, waitUntil, waitSeconds, reply, fail };
