// Reads the handful of facts about a local file that a delivery request needs
// beyond the URL: pixel size, byte size, and for clips duration, fps and frame
// count. Pure Node; no ffmpeg or external modules.
//
// The render queue parks a video task when those fields are missing, so they
// are not optional for the standalone video features (see docs/18).

import fs from 'node:fs';

function jpegSize(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) { i++; continue; }
    const marker = buf[i + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
    const len = buf.readUInt16BE(i + 2);
    const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isSof) return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    if (marker === 0xda || marker === 0xd9) break;
    i += 2 + len;
  }
  return null;
}

function pngSize(buf) {
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function readBoxHeader(buf, pos, end) {
  if (pos + 8 > end) return null;
  let size = buf.readUInt32BE(pos);
  const type = buf.toString('ascii', pos + 4, pos + 8);
  let header = 8;
  if (size === 1) {
    if (pos + 16 > end) return null;
    size = Number(buf.readBigUInt64BE(pos + 8));
    header = 16;
  } else if (size === 0) {
    size = end - pos;
  }
  if (size < header || pos + size > end) return null;
  return { type, start: pos, size, header, end: pos + size };
}

const CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'edts', 'dinf', 'udta']);

// Walks the box tree collecting just the values the delivery needs.
function parseMp4(buf) {
  const root = readBoxHeader(buf, 0, Math.min(buf.length, 1 << 30));
  if (!root || root.type !== 'ftyp') return null;
  let info = { timescale: 0, duration: 0, tracks: [], video: null };

  function walk(start, end) {
    let pos = start;
    while (pos + 8 <= end) {
      const b = readBoxHeader(buf, pos, end);
      if (!b) break;
      const body = b.start + b.header;
      const view = buf.subarray(0, b.end);
      if (b.type === 'mvhd') {
        const v = view[body];
        if (v === 1) {
          info.timescale = view.readUInt32BE(body + 20);
          info.duration = Number(view.readBigUInt64BE(body + 24));
        } else {
          info.timescale = view.readUInt32BE(body + 12);
          info.duration = view.readUInt32BE(body + 16);
        }
      } else if (b.type === 'tkhd') {
        const v = view[body];
        const off = v === 1 ? 88 : 76;
        const width = view.readUInt32BE(body + off) / 65536;
        const height = view.readUInt32BE(body + off + 4) / 65536;
        info.tracks.push({ width: Math.round(width), height: Math.round(height) });
      } else if (b.type === 'hdlr') {
        const handler = view.toString('ascii', body + 8, body + 12);
        const tr = info.tracks[info.tracks.length - 1];
        if (tr) tr.handler = handler;
      } else if (b.type === 'mdhd') {
        const v = view[body];
        const ts = v === 1 ? view.readUInt32BE(body + 20) : view.readUInt32BE(body + 12);
        const tr = info.tracks[info.tracks.length - 1];
        if (tr) tr.timescale = ts;
      } else if (b.type === 'stts') {
        const entries = view.readUInt32BE(body + 4);
        if (entries > 0) {
          const delta = view.readUInt32BE(body + 12);
          const tr = info.tracks[info.tracks.length - 1];
          if (tr && delta > 0) tr.delta = delta;
        }
      } else if (b.type === 'stsz') {
        const count = view.readUInt32BE(body + 8);
        const tr = info.tracks[info.tracks.length - 1];
        if (tr) tr.frames = count;
      }
      if (CONTAINERS.has(b.type)) walk(body, b.end);
      pos = b.end;
    }
  }
  walk(root.end, buf.length);

  const video = info.tracks.find((t) => t.handler === 'vide');
  if (!video) return null;
  const durationMs = info.timescale > 0 ? Math.round((info.duration / info.timescale) * 1000) : 0;
  let fps = 0;
  if (video.timescale > 0 && video.delta > 0) fps = video.timescale / video.delta;
  else if (video.frames > 0 && durationMs > 0) fps = video.frames / (durationMs / 1000);
  return {
    width: video.width,
    height: video.height,
    duration: durationMs,
    fps: Math.round(fps * 1000) / 1000,
    frames: video.frames || 0,
  };
}

function inspectMedia(file) {
  const buf = Buffer.isBuffer(file) ? file : fs.readFileSync(file);
  const sized = jpegSize(buf) || pngSize(buf);
  if (sized) {
    return {
      kind: 'photo', mime: jpegSize(buf) ? 'image/jpeg' : 'image/png',
      width: sized.width, height: sized.height, size: buf.length,
    };
  }
  const mp4 = parseMp4(buf);
  if (mp4) {
    return {
      kind: 'video', mime: 'video/mp4',
      width: mp4.width, height: mp4.height, size: buf.length,
      duration: mp4.duration, fps: mp4.fps, frames: mp4.frames,
      orientation_tag: 0,
    };
  }
  return { kind: null, width: 0, height: 0, size: buf.length };
}

// Builds the delivery form fields from the local file. Photos only need the
// three basic values; clips also need the timing set or the task is parked.
function mediaFields(file, kind) {
  const m = inspectMedia(file);
  const fields = { width: String(m.width), height: String(m.height), size: String(m.size) };
  if (m.kind === 'video' || kind === 'video') {
    fields.duration = String(m.duration || 0);
    fields.fps = String(m.fps || 0);
    fields.frames = String(m.frames || 0);
    fields.orientation_tag = String(m.orientation_tag || 0);
  }
  return fields;
}

export { inspectMedia, mediaFields, jpegSize, pngSize, parseMp4 };
