import net from "node:net";
import zlib from "node:zlib";
import axios from "axios";

const VERSION = "2.2.38.1258.1";
const AUTH_HOST = "login.ml.youngjoygame.com";
const AUTH_PORT = 30021;
const OP = {
  AUTH_SC: 0x70000201,
  UPGRADE: 0x70000501,
  UPGRADE_SC: 0x70000601,
  CONNECT: 0x7000914e,
  CONNECT_SC: 0x7000924e,
  ROLE: 0x7000f54e,
  ROLE_SC: 0x7000f64e,
  PROFILE: 0x70009f4f,
  PROFILE_SC: 0x7000a04f,
  STATS: 0x7000d694,
  STATS_SC: 0x7000d794,
  HISTORY: 0x7000d895,
  HISTORY_SC: 0x7000d995,
};

const TEMPLATES = {
  battleData: "cADRoq6eAQGCSEwAgIA=",
  checkUpgrade:
    "cADRoq6eAUFES1o5eU5mbCtlazZkNC9FemdtdExldU11eVNyUHJ0OW5XeSt5K1kwRkQzKzNrQis4VnVmUGwrbTlrcE9HSkYxN0FnPT1CDTIuMi4xNi4xMjMyLjEFgkhGB2FuZF91c2FKDjE1OC4xNDAuMTcwLjgxC9Oo/N8FDAFNAlVTDw9ZDxECTxICSURfExRAKTQ0X3Jlc291cmNlbWFuYWdlP3siZ3JvdXBfdGFnIjoiY29udHJvbCJ9QCk0MjJfY3BsdXNkb3dubG9hZD97Imdyb3VwX3RhZyI6ImNvbnRyb2wifUAhNzBfcHJvZF9tbGJicmVjX29ic2VydmVfMjAyNjAzMjU/QC03MF9wcm9kX21sYmJyZWNfYnV5X2ZpbHRlcl9zdHJhdGVneV8yMDI2MDMyNj9AMTcwX3Byb2RfbWxiYnJlY19taW5pYnV5X2ZpbHRlcl9zdHJhdGVneV8yMDI2MDMyNj9AFDYwX1NlYXNvbkhlcm9Qb29sXzI/QBNkaXNwYXRjaGVyXzg4Ml9vbGQ/QB44OF9lbnRlcl9iYXR0bGVfY29yeV8yP2NvbnRyb2xAGjg4Ml9haV9yZWNvbW1hbmRhdGlvbl9wcm8/QBc4OF9lbnRlcl9iYXR0bGVfY29yeV80P0ANMTZfbW9sYV9vbGQxP0AcMTZfcHNzX3ZlcnNpb24xX2hvdXlhbmd5YW5nP0ArMTZfYWlfcmVjb21tYW5kYXRpb25fb25seW0yX29sZHBsYXllcj90ZXN0MUASMTZfU2Vhc29uSGVyb1Bvb2w/QBwxNl9Mb3dSZXNPcmRlcl9uZXcwOTI4P3Rlc3QyQAwxNl9yZWRkb3RzMT9AFTE2X2VudGVyX2JhdHRsZV9jb3J5P0AVMTZfTG9naW5UaW1lT3B0aW1pemU/QBcxNl9Mb3dSZXNPcmRlcl9uZXcxMDIwP0AXMTZfTG93UmVzT3JkZXJfbmV3MTExMj9PFCBkZGUzN2ViNzQxNzg0YmEyYmVmYjY5NGY4YjE2NDhkNw8VtgEPFloPFwIPGAGAgA==",
  history: "cACCSAHRoq6eAYCA",
  loginInner:
    "cAABAQFFrwhwQFhhbmRfY2Q5ZTQ1OWVhNzA4YTk0OGQ1YzJmNWE2Y2E4ODM4Y2ZhODM0NTZhZWI3ZTg5OTIyMTQ2ZDU1YWQtZTVkMi00MDYyLTgwZmYtOTAwMTEwZmI0YzQ1QXtncHNfYWRpZD0xNDZkNTVhZC1lNWQyLTQwNjItODBmZi05MDAxMTBmYjRjNDUmYW5kcm9pZF9pZD1hODM0NTZhZWI3ZTg5OTIyJmRldmljZV91bmlxdWVfaWQ9Y2Q5ZTQ1OWVhNzA4YTk0OGQ1YzJmNWE2Y2E4ODM4Y2ZCDTIuMi4xNi4xMjMyLjFDB2FuZF91c2FEAmVuBQJJAlVTTREyMDE5LTIuMDEuMDA1Ni4wOE6IAWdwc19hZGlkPTE0NmQ1NWFkLWU1ZDItNDA2Mi04MGZmLTkwMDExMGZiNGM0NSZhbmRyb2lkX2lkPWE4MzQ1NmFlYjdlODk5MjImaWRmYT0maWRmdj0mb3NfdmVyc2lvbj0xMyZkZXZpY2VfbmFtZT0yMTA4MTExMVJHJmlzc2ltdWxhdG9yPTBvDwFABGlkZmFAJDE0NmQ1NWFkLWU1ZDItNDA2Mi04MGZmLTkwMDExMGZiNGM0NX8QEAFBPWJ1aWxkX2JyYW5kPVJlZG1pJmJ1aWxkX2RldmljZT1tZXJsaW54JmxvZ2luc3ZpcD0mY291bnRyaWVzPTSAfxNAB2FuZHJvaWRDJDE0NmQ1NWFkLWU1ZDItNDA2Mi04MGZmLTkwMDExMGZiNGM0NUQQYTgzNDU2YWViN2U4OTkyMkUkNjA1N2QxMmYtNTM4NC0xMmEyLTNmN2YtMWU1ZmQzMTA2YWQ1RiA3OTdjNTIzM2I5MTg4NTUwNmE4M2YwMzUwM2Y4YTE5OYBPFFhhbmRfY2Q5ZTQ1OWVhNzA4YTk0OGQ1YzJmNWE2Y2E4ODM4Y2ZhODM0NTZhZWI3ZTg5OTIyMTQ2ZDU1YWQtZTVkMi00MDYyLTgwZmYtOTAwMTEwZmI0YzQ1TxUgY2Q5ZTQ1OWVhNzA4YTk0OGQ1YzJmNWE2Y2E4ODM4Y2ZPFgxhb3NwX21lcmxpbnhPFwJlbg8YZQ8ZAU8afGNIQUJBVU1CTUVRQk1JQkJKUWkyVlVvNzVMMHY4bllFYnJTeTJudWhET0RvZ0RmcG9YZ2xRRG5xNGVMUUFmZ3d4UVJDS0dJMlkyUTBZbU5sT0daaU5UTm1ZV1psT0RjMU1HUmtORGRsWTJNNE9ESmlNbUV4Wm1NeE56ZUFPGyA3Yjc2ODllOWIzZDhmMDM5ZTUwMzQ1YjZkMGVhN2NiYQ8ctgEPHQVPJCQyZWE5YWVmMi0zZGRlLTRlNWMtYTY5MS0wOTM3ZDVhY2RmY2JPJQMxODIPJlpPKiBlZTliZjhhNDE2YWYzMjJhMTJkZDlmZjllNTAzNjc0NQ8sAoCA",
  netConnect:
    "cADRoq6eAUFEQi80MnVFakcrMUI0YnFFRjhiQnovRzVKNnNTODE0YzNpR2wwSHdFRWxpTWZaOUc1Mno5ZGhqUTdLT0NUR3ZpaEFnPT0CgkhEDTIuMi4xNi4xMjM1LjEGAkcOMTU4LjE0MC4xNzAuODFICTIxMTgxMjMyMkkCSURKEGUwNzQ3NDZkN2E4MjU0NTVLDTIuMi4yMy4xMjM1LjFNB2FuZF91c2FOF1hpYW9taSAyMTA4MTExMVJHLUFSTTY0Tw9YYW5kX2NkOWU0NTllYTcwOGE5NDhkNWMyZjVhNmNhODgzOGNmYTgzNDU2YWViN2U4OTkyMjE0NmQ1NWFkLWU1ZDItNDA2Mi04MGZmLTkwMDExMGZiNGM0NU8RDTIuMi4xNi4xMjMyLjFPEgBPExBhODM0NTZhZWI3ZTg5OTIyfxRAB2FuZHJvaWRBAEIAQyQxNDZkNTVhZC1lNWQyLTQwNjItODBmZi05MDAxMTBmYjRjNDVEEGE4MzQ1NmFlYjdlODk5MjJFJDYwNTdkMTJmLTUzODQtMTJhMi0zZjdmLTFlNWZkMzEwNmFkNUYgNzk3YzUyMzNiOTE4ODU1MDZhODNmMDM1MDNmOGExOTlHAEgAgA8XtwFPGABPGSQyZWE5YWVmMi0zZGRlLTRlNWMtYTY5MS0wOTM3ZDVhY2RmY2JPGgMxODOAgA==",
  roleInit:
    "cABlQQdhbmRfdXNhAgJDF1hpYW9taSAyMTA4MTExMVJHLUFSTTY0RAJlbgWAiXoGnR1HAklESFhhbmRfY2Q5ZTQ1OWVhNzA4YTk0OGQ1YzJmNWE2Y2E4ODM4Y2ZhODM0NTZhZWI3ZTg5OTIyMTQ2ZDU1YWQtZTVkMi00MDYyLTgwZmYtOTAwMTEwZmI0YzQ1SQgxODcyLDg2NEoQYTgzNDU2YWViN2U4OTkyMksATABNJDE0NmQ1NWFkLWU1ZDItNDA2Mi04MGZmLTkwMDExMGZiNGM0NU8PIEFuZHJvaWQgT1MgMTM7VFEzQS4yNTAxMDYuMDAzLlMzTxARMjAxOS0yLjAxLjAwNTYuMDhPERRQVC4gRWthIE1hcyBSZXB1Ymxpa08SAE8TAA8UBA8VAg8WAU8XAE8YBDIwMTl/GUARWGlhb21pIDIxMDgxMTExUkdBEkhhcmR3YXJlCTogTVQ2NzY5WkIITWFsaS1HNTIDnR0EAYBPGlpwNWFRWTdGYzY2VngzNmxEZTlJaG1HTmxsMDdKcmpRWSszRzc0d3lwYkQvQmYzN2RiN2J5ZkR4TGI2Rzl4SW80M0VCeHliRjVRK051Z1pjbUx4SzVkcWJpNTdPGw0yLjIuMTYuMTIzNS4xTxwNMi4yLjIzLjEyMzUuMU8dEGE4MzQ1NmFlYjdlODk5MjJPHiBjZDllNDU5ZWE3MDhhOTQ4ZDVjMmY1YTZjYTg4MzhjZk8fIDc5N2M1MjMzYjkxODg1NTA2YTgzZjAzNTAzZjhhMTk5DyABfyFAB2FuZHJvaWRBAEIAQyQxNDZkNTVhZC1lNWQyLTQwNjItODBmZi05MDAxMTBmYjRjNDVEEGE4MzQ1NmFlYjdlODk5MjJFJDYwNTdkMTJmLTUzODQtMTJhMi0zZjdmLTFlNWZkMzEwNmFkNUYgNzk3YzUyMzNiOTE4ODU1MDZhODNmMDM1MDNmOGExOTlHAEgAgE8iEmNvbS5tb2JpbGUubGVnZW5kc38kgA8lAU8mIDEyNWZjMDZiOGU1YmJhZDE2YzA3ZWQ0NzAzMTczNDVkDyfKstDXBg8otwFPKgBPKyQyZWE5YWVmMi0zZGRlLTRlNWMtYTY5MS0wOTM3ZDVhY2RmY2JPLAMxODNfMQJAE1N5c3RlbV9TdXJwcmlzZUNhcmRAGFN5c3RlbV9NYWluSW50ZXJmYWNlMjAyNA8yAg8z0QVPNCBhYTZhN2UwNzA5MmM3Y2VjMmUwOTcxMjljMjQwNTliY082AA86Ak87AE88AE8+AA8/AYCA",
};

const HEROES = {
  1: "Miya", 2: "Balmond", 3: "Saber", 4: "Alice", 5: "Nana", 6: "Tigreal", 7: "Alucard", 8: "Karina", 9: "Akai", 10: "Franco",
  11: "Bane", 12: "Bruno", 13: "Clint", 14: "Rafaela", 15: "Eudora", 16: "Zilong", 17: "Fanny", 18: "Layla", 19: "Minotaur", 20: "Lolita",
  21: "Hayabusa", 22: "Freya", 23: "Gord", 24: "Natalia", 25: "Kagura", 26: "Chou", 27: "Sun", 28: "Alpha", 29: "Ruby", 30: "Yi Sun-shin",
  31: "Moskov", 32: "Johnson", 33: "Cyclops", 34: "Estes", 35: "Hilda", 36: "Aurora", 37: "Lapu-Lapu", 38: "Vexana", 39: "Roger", 40: "Karrie",
  41: "Gatotkaca", 42: "Harley", 43: "Irithel", 44: "Grock", 45: "Argus", 46: "Odette", 47: "Lancelot", 48: "Diggie", 49: "Hylos", 50: "Zhask",
  51: "Helcurt", 52: "Pharsa", 53: "Lesley", 54: "Jawhead", 55: "Angela", 56: "Gusion", 57: "Valir", 58: "Martis", 59: "Uranus", 60: "Hanabi",
  61: "Chang'e", 62: "Kaja", 63: "Selena", 64: "Aldous", 65: "Claude", 66: "Vale", 67: "Leomord", 68: "Lunox", 69: "Hanzo", 70: "Belerick",
  71: "Kimmy", 72: "Thamuz", 73: "Harith", 74: "Minsitthar", 75: "Kadita", 76: "Faramis", 77: "Badang", 78: "Khufra", 79: "Granger", 80: "Guinevere",
  81: "Esmeralda", 82: "Terizla", 83: "X.Borg", 84: "Ling", 85: "Dyrroth", 86: "Lylia", 87: "Baxia", 88: "Masha", 89: "Wanwan", 90: "Silvanna",
  91: "Cecilion", 92: "Carmilla", 93: "Atlas", 94: "Popol and Kupa", 95: "Yu Zhong", 96: "Luo Yi", 97: "Benedetta", 98: "Khaleed", 99: "Barats", 100: "Brody",
  101: "Yve", 102: "Mathilda", 103: "Paquito", 104: "Gloo", 105: "Beatrix", 106: "Phoveus", 107: "Natan", 108: "Aulus", 109: "Aamon", 110: "Valentina",
  111: "Edith", 112: "Floryn", 113: "Yin", 114: "Melissa", 115: "Xavier", 116: "Julian", 117: "Fredrinn", 118: "Joy", 119: "Novaria", 120: "Arlott",
  121: "Ixia", 122: "Nolan", 123: "Cici", 124: "Chip", 125: "Zhuxin", 126: "Suyou", 127: "Lukas", 128: "Kalea", 129: "Hirara", 130: "Marcel", 131: "Dori",
};

const RANK_GROUPS = [
  ["Warrior", 1, 10, 3], ["Elite", 11, 25, 3], ["Master", 26, 45, 4], ["Grandmaster", 46, 75, 5],
  ["Epic", 76, 105, 5], ["Legend", 106, 135, 5], ["Mythic", 136, 160, 0], ["Mythical Honor", 161, 185, 0],
  ["Mythical Glory", 186, 235, 0], ["Glorious Mythic", 236, 9999, 0],
];
const DIVS = { 3: ["III", "II", "I"], 4: ["IV", "III", "II", "I"], 5: ["V", "IV", "III", "II", "I"] };
const COLLECTOR_TITLES = [
  "Kolektor Amatir", "Kolektor Junior", "Kolektor Senior", "Kolektor Ahli", "Kolektor Ternama",
  "Kolektor Terhormat", "Kolektor Juragan", "Kolektor Sultan", "Kolektor Galaxy",
];
const COLLECTOR_POINTS = [1000, 4000, 10000, 22000, 44000, 84000, 160000, 280000, 500000];
const COLLECTION_QUALITY = { 1: "common", 2: "exceptional", 3: "deluxe", 4: "exquisite", 5: "grand", 6: "supreme" };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const heroName = (id) => HEROES[id] || `Hero #${id}`;
const iso = (sec) => (Number(sec) > 0 ? new Date(Number(sec) * 1000).toISOString() : null);

function rankOf(value) {
  const level = Number(value);
  if (!Number.isFinite(level) || level <= 0) return null;
  const g = RANK_GROUPS.find((x) => level >= x[1] && level <= x[2]);
  if (!g) return "Unranked";
  if (!g[3]) return g[0];
  const span = (g[2] - g[1] + 1) / g[3];
  const idx = Math.min(g[3] - 1, Math.floor((level - g[1]) / span));
  return `${g[0]} ${DIVS[g[3]][idx]}`;
}

function collectorTitleOf(level, points) {
  const lv = Number(level);
  if (Number.isFinite(lv) && lv >= 1) {
    const tier = Math.min(COLLECTOR_TITLES.length - 1, Math.floor(lv / 5));
    const sub = ["V", "IV", "III", "II", "I"][lv % 5];
    return `${COLLECTOR_TITLES[tier]} ${sub}`;
  }
  const pts = Number(points);
  if (Number.isFinite(pts) && pts >= 1000) {
    let tier = 0;
    COLLECTOR_POINTS.forEach((v, i) => {
      if (pts >= v) tier = i;
    });
    return COLLECTOR_TITLES[tier];
  }
  return null;
}

const profileUrlOf = (facePath) =>
  !facePath ? null : facePath.startsWith("http") ? facePath : `https://akmpicture.youngjoygame.com/${facePath.replace(/^\/+/, "")}`;

function readVar(buf, pos) {
  let v = 0n, s = 0n, i = pos;
  for (;;) {
    if (i >= buf.length) throw new Error("truncated varint");
    const b = buf[i++];
    v |= BigInt(b & 127) << s;
    if (!(b & 128)) break;
    s += 7n;
    if (s > 70n) throw new Error("varint too long");
  }
  return { value: v, next: i };
}

function writeVar(val) {
  let r = BigInt(val);
  const o = [];
  do {
    let b = Number(r & 127n);
    r >>= 7n;
    if (r) b |= 128;
    o.push(b);
  } while (r);
  return Buffer.from(o);
}

function sdpHead(buf, pos) {
  const b = buf[pos++];
  const type = b >> 4;
  let tag = b & 15;
  if (tag === 15) {
    const e = readVar(buf, pos);
    tag = Number(e.value);
    pos = e.next;
  }
  return { type, tag, next: pos };
}

function decNode(buf, pos) {
  const h = sdpHead(buf, pos);
  let i = h.next;
  if (h.type === 0 || h.type === 1) {
    const v = readVar(buf, i);
    return [{ tag: h.tag, type: h.type, v: h.type ? -v.value : v.value }, v.next];
  }
  if (h.type === 2) return [{ tag: h.tag, type: 2, v: buf.readFloatLE(i) }, i + 4];
  if (h.type === 3) return [{ tag: h.tag, type: 3, v: buf.readDoubleLE(i) }, i + 8];
  if (h.type === 4) {
    const l = readVar(buf, i);
    return [{ tag: h.tag, type: 4, raw: Buffer.from(buf.subarray(l.next, l.next + Number(l.value))) }, l.next + Number(l.value)];
  }
  if (h.type === 5) {
    const c = readVar(buf, i), items = [];
    let cur = c.next;
    for (let k = 0n; k < c.value; k++) {
      const [n, nx] = decNode(buf, cur);
      items.push(n);
      cur = nx;
    }
    return [{ tag: h.tag, type: 5, items }, cur];
  }
  if (h.type === 6) {
    const c = readVar(buf, i), entries = [];
    let cur = c.next;
    for (let k = 0n; k < c.value; k++) {
      const [a, an] = decNode(buf, cur);
      const [b, bn] = decNode(buf, an);
      entries.push([a, b]);
      cur = bn;
    }
    return [{ tag: h.tag, type: 6, entries }, cur];
  }
  if (h.type === 7) {
    const fields = [];
    let cur = i;
    while (cur < buf.length && buf[cur] >> 4 !== 8) {
      const [n, nx] = decNode(buf, cur);
      fields.push(n);
      cur = nx;
    }
    cur = sdpHead(buf, cur).next;
    return [{ tag: h.tag, type: 7, fields }, cur];
  }
  if (h.type === 8) return [{ tag: h.tag, type: 8 }, i];
  throw new Error("unknown sdp type " + h.type);
}

const decodeSdp = (buf) => {
  const n = [];
  let c = 0;
  while (c < buf.length) {
    const [x, nx] = decNode(buf, c);
    n.push(x);
    c = nx;
  }
  return n;
};

const writeHead = (tag, type) =>
  tag < 15 ? Buffer.from([(type << 4) | tag]) : Buffer.concat([Buffer.from([(type << 4) | 15]), writeVar(tag)]);

function encNode(n) {
  const h = writeHead(n.tag, n.type);
  if (n.type === 0 || n.type === 1) return Buffer.concat([h, writeVar(n.type ? -n.v : n.v)]);
  if (n.type === 2) { const b = Buffer.alloc(4); b.writeFloatLE(n.v); return Buffer.concat([h, b]); }
  if (n.type === 3) { const b = Buffer.alloc(8); b.writeDoubleLE(n.v); return Buffer.concat([h, b]); }
  if (n.type === 4) return Buffer.concat([h, writeVar(n.raw.length), n.raw]);
  if (n.type === 5) return Buffer.concat([h, writeVar(n.items.length), ...n.items.map(encNode)]);
  if (n.type === 6) return Buffer.concat([h, writeVar(n.entries.length), ...n.entries.flatMap(([a, b]) => [encNode(a), encNode(b)])]);
  if (n.type === 7) return Buffer.concat([h, ...n.fields.map(encNode), writeHead(0, 8)]);
  return h;
}

const encodeSdp = (nodes) => Buffer.concat(nodes.map(encNode));
const sdpTag = (nodes, t) => (Array.isArray(nodes) ? nodes.find((n) => n.tag === t) || null : null);
const sdpInt = (nodes, t, fb = 0) => { const f = sdpTag(nodes, t); return f && (f.type === 0 || f.type === 1) ? Number(f.v) : fb; };
const sdpBig = (nodes, t, fb = "0") => { const f = sdpTag(nodes, t); return f && (f.type === 0 || f.type === 1) ? String(f.v) : fb; };
const sdpText = (nodes, t) => { const f = sdpTag(nodes, t); return f && f.type === 4 ? f.raw.toString("utf8") : null; };
const fieldsOf = (node) => (node && node.type === 7 && node.fields) || [];

function setSdp(nodes, t, value) {
  const f = sdpTag(nodes, t);
  if (!f) return;
  if (typeof value === "string") {
    f.type = 4;
    f.raw = Buffer.from(value, "utf8");
    delete f.v;
  } else {
    const b = BigInt(value);
    f.type = b < 0n ? 1 : 0;
    f.v = b < 0n ? -b : b;
    delete f.raw;
  }
  delete f.items;
  delete f.entries;
  delete f.fields;
}

const authWrap = (inner) => {
  const p = zlib.zstdCompressSync(inner);
  const h = Buffer.alloc(4);
  h.writeUInt16BE(0x1000, 0);
  h.writeUInt16BE(p.length + 4, 2);
  return Buffer.concat([h, p]);
};

const innerFrame = (op, seq, body) => {
  const h = Buffer.alloc(6);
  h.writeUInt32BE(op >>> 0, 0);
  h[4] = seq & 255;
  h[5] = 0x45;
  return Buffer.concat([h, writeVar(body.length - 1), body]);
};

function parseInner(raw) {
  const opcode = raw.readUInt32BE(0);
  for (let i = 4; i < Math.min(raw.length - 1, 24); i++) {
    if (raw[i] !== 0x45 && raw[i] !== 0x46) continue;
    const d = readVar(raw, i + 1);
    const end = d.next + Number(d.value) + 1;
    if (end <= raw.length) return { opcode, body: raw.subarray(d.next, end), consumed: end };
  }
  throw new Error("cannot parse auth frame");
}

function readZoneFrame(buf) {
  if (buf.length < 9) return null;
  const length = buf.readUInt32BE(0);
  if (length < 9 || length > buf.length) return null;
  const opcode = buf.readUInt32BE(4);
  let pos = 8;
  for (let a = 0; a < 3; a++) {
    try {
      pos = readVar(buf, pos).next;
    } catch {
      return null;
    }
    if (pos < length && (buf[pos] === 0x45 || buf[pos] === 0x46)) {
      const d = readVar(buf, pos + 1);
      if (d.next + Number(d.value) + 1 === length) return { length, opcode, body: buf.subarray(d.next, length) };
    }
  }
  return { length, opcode, body: buf.subarray(9, length) };
}

function pushInner(raw, push) {
  let rest = raw;
  while (rest.length >= 7) {
    let f = null;
    try { f = parseInner(rest); } catch { f = null; }
    if (!f) {
      const z = readZoneFrame(rest);
      if (!z) return;
      push(z);
      rest = rest.subarray(z.length);
      continue;
    }
    push(f);
    rest = rest.subarray(f.consumed);
  }
}

const zoneFrame = (op, seq, msgId, body, flag = 0) => {
  const mid = flag ? Buffer.concat([Buffer.from([flag & 255]), writeVar(msgId)]) : writeVar(msgId);
  const payload = Buffer.concat([Buffer.from([seq & 255]), mid, Buffer.from([0x45]), writeVar(body.length - 1), body]);
  const outer = Buffer.alloc(8);
  outer.writeUInt32BE(payload.length + 8, 0);
  outer.writeUInt32BE(op >>> 0, 4);
  return Buffer.concat([outer, payload]);
};

class TcpLink {
  constructor(host, port, timeout, label) {
    this.host = host;
    this.port = port;
    this.timeout = timeout;
    this.label = label;
    this.buffer = Buffer.alloc(0);
    this.frames = [];
    this.waiters = [];
    this.closed = false;
  }
  open() {
    return new Promise((resolve, reject) => {
      let done = false;
      const timer = setTimeout(() => {
        if (!done) { done = true; this.close(); reject(new Error(`${this.label} connect timeout`)); }
      }, this.timeout);
      this.socket = net.connect({ host: this.host, port: this.port });
      this.socket.setNoDelay(true);
      this.socket.once("connect", () => { if (!done) { done = true; clearTimeout(timer); resolve(); } });
      this.socket.once("error", (e) => { this.closed = true; if (!done) { done = true; clearTimeout(timer); reject(e); } });
      this.socket.on("data", (c) => this.receive(c));
      this.socket.on("close", () => {
        this.closed = true;
        while (this.waiters.length) this.waiters.shift().reject(new Error(`${this.label} connection closed`));
      });
    });
  }
  receive(chunk) {
    if (chunk.toString("latin1").startsWith("muse:")) {
      this.blocked = chunk.toString("utf8").trim();
      this.close();
      return;
    }
    this.buffer = Buffer.concat([this.buffer, chunk]);
    for (;;) {
      if (this.buffer.length >= 4 && this.buffer.readUInt16BE(0) === 0x1000) {
        const total = this.buffer.readUInt16BE(2);
        if (total < 4 || this.buffer.length < total) return;
        const raw = zlib.zstdDecompressSync(this.buffer.subarray(4, total));
        this.buffer = this.buffer.subarray(total);
        pushInner(raw, (f) => this.push(f));
        continue;
      }
      const f = readZoneFrame(this.buffer);
      if (!f) return;
      this.buffer = this.buffer.subarray(f.length);
      this.push(f);
    }
  }
  push(frame) {
    const w = this.waiters.shift();
    if (w) w.resolve(frame);
    else this.frames.push(frame);
  }
  read(timeout = this.timeout) {
    if (this.frames.length) return Promise.resolve(this.frames.shift());
    if (this.blocked) return Promise.reject(new Error(this.blocked));
    if (this.closed) return Promise.reject(new Error(`${this.label} connection closed`));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const i = this.waiters.findIndex((e) => e.resolve === resolve);
        if (i >= 0) this.waiters.splice(i, 1);
        reject(new Error(`${this.label} server did not respond`));
      }, timeout);
      this.waiters.push({
        resolve: (f) => { clearTimeout(timer); resolve(f); },
        reject: (e) => { clearTimeout(timer); reject(new Error(this.blocked || e.message)); },
      });
    });
  }
  async expect(opcode, timeout = this.timeout) {
    const end = Date.now() + timeout;
    for (;;) {
      const left = end - Date.now();
      if (left <= 0) throw new Error(`${this.label} no answer opcode 0x${opcode.toString(16)}`);
      const f = await this.read(left);
      if (f.opcode === opcode) return f;
    }
  }
  writeRaw(buf) {
    if (this.closed) throw new Error(`${this.label} connection closed`);
    this.socket.write(buf);
  }
  close() {
    this.closed = true;
    if (this.socket) this.socket.destroy();
  }
}

class GameSession {
  constructor(link, timeout) { this.link = link; this.timeout = timeout; this.msgId = 0; this.seq = 0; }
  async request(op, expect, body, flag = 0, retries = 1) {
    let err = null;
    for (let a = 0; a <= retries; a++) {
      if (this.link.closed) throw new Error("game connection closed");
      try {
        this.msgId += 1;
        this.seq = (this.seq % 250) + 1;
        this.link.writeRaw(zoneFrame(op, flag ? 1 : this.seq, this.msgId, body, flag));
        return await this.link.expect(expect, this.timeout);
      } catch (e) {
        err = e;
        if (this.link.closed || a >= retries) break;
        await sleep(600);
      }
    }
    throw err;
  }
  async profile(roleId, zoneId) {
    const n = decodeSdp(Buffer.from(TEMPLATES.battleData, "base64"));
    setSdp(n[0].fields, 0, roleId);
    setSdp(n[0].fields, 1, zoneId);
    const f = await this.request(OP.PROFILE, OP.PROFILE_SC, encodeSdp(n));
    return decodePlayerBase((sdpTag(decodeSdp(f.body), 0) || { fields: [] }).fields || []);
  }
  async stats(roleId, zoneId) {
    const n = decodeSdp(Buffer.from(TEMPLATES.battleData, "base64"));
    setSdp(n[0].fields, 0, roleId);
    setSdp(n[0].fields, 1, zoneId);
    const f = await this.request(OP.STATS, OP.STATS_SC, encodeSdp(n), 1, 2);
    return decodeGameStats(f.body);
  }
  close() { this.link.close(); }
}

const plain = (n) => {
  if (!n) return null;
  if (n.type === 0 || n.type === 1) return String(n.v);
  if (n.type === 2 || n.type === 3) return Number(n.v);
  if (n.type === 4) return n.raw.toString("utf8");
  if (n.type === 5) return n.items.map(plain);
  if (n.type === 6) return n.entries.map(([a, b]) => [plain(a), plain(b)]);
  if (n.type === 7) { const o = {}; for (const f of n.fields) o[f.tag] = plain(f); return o; }
  return null;
};

function decodeCollection(node) {
  if (!node || node.type !== 7) return null;
  const f = node.fields;
  const qualities = { supreme: 0, grand: 0, exquisite: 0, deluxe: 0, exceptional: 0, common: 0 };
  for (const [k, v] of (sdpTag(f, 4) || {}).entries || []) {
    const name = COLLECTION_QUALITY[sdpInt([k], 0)];
    if (name) qualities[name] = sdpInt([v], 0);
  }
  return {
    level: sdpInt(f, 0), points: sdpInt(f, 1), nextLevelPoints: sdpInt(f, 10),
    qualities, season: sdpInt(f, 9), rawTags: Object.fromEntries(f.map((x) => [x.tag, plain(x)])),
  };
}

function decodePlayerBase(fields) {
  const rankLevel = sdpInt(fields, 6);
  return {
    roleId: sdpInt(fields, 0), zoneId: sdpInt(fields, 1), name: sdpText(fields, 2), level: sdpInt(fields, 3),
    faceId: sdpInt(fields, 4), rankLevel, rank: rankOf(rankLevel), highestRankPoints: sdpInt(fields, 148),
    lastLoginAt: iso(sdpInt(fields, 21)), facePath: sdpText(fields, 14), signature: sdpText(fields, 19),
    creditScore: sdpInt(fields, 20), achievementScore: sdpInt(fields, 8), totalMatches: sdpInt(fields, 22),
    battleLikes: sdpInt(fields, 24), following: sdpInt(fields, 25), followers: sdpInt(fields, 149),
    likes: sdpInt(fields, 77), heroCount: sdpInt(fields, 9), skinCount: sdpInt(fields, 10),
    teamId: sdpBig(fields, 34), squadNameRaw: sdpText(fields, 40), status: sdpInt(fields, 15),
    certified: sdpInt(fields, 16), countryCode: sdpText(fields, 136),
    collection: decodeCollection(sdpTag(fields, 118)),
    rawTags: Object.fromEntries(fields.map((f) => [f.tag, plain(f)])),
  };
}

const decodeHeroDatas = (nodes) =>
  (nodes || []).map((item) => {
    const f = fieldsOf(item), id = sdpInt(f, 0), matches = sdpInt(f, 1), wins = sdpInt(f, 2);
    return {
      hero: heroName(id), heroId: id, matches, wins,
      winRate: matches > 0 ? Number(((wins / matches) * 100).toFixed(2)) : 0,
      mmr: null, skinId: sdpInt(f, 3), rawTags: Object.fromEntries(f.map((x) => [x.tag, plain(x)])),
    };
  });

function decodeBattleRecord(nodes) {
  return (nodes || []).map((item) => {
    const f = fieldsOf(item), d = fieldsOf(sdpTag(f, 7)), winCamp = sdpInt(f, 3), camp = sdpInt(d, 1);
    return {
      battleId: sdpBig(f, 0), duration: sdpInt(f, 1), time: sdpInt(f, 2), date: iso(sdpInt(f, 2)),
      result: winCamp && camp ? (winCamp === camp ? "WIN" : "LOSE") : null,
      pvpType: sdpInt(f, 4), hero: heroName(sdpInt(d, 3)), heroId: sdpInt(d, 3),
      kills: sdpInt(d, 5), deaths: sdpInt(d, 6), assists: sdpInt(d, 7), gold: sdpInt(d, 8),
      heroDamage: sdpInt(d, 12), damageTaken: null, towerDamage: sdpInt(d, 13),
      rawTags: Object.fromEntries(d.map((x) => [x.tag, plain(x)])),
    };
  });
}

function decodeGameStats(body) {
  const nodes = decodeSdp(body);
  const fields = (sdpTag(nodes, 0) || { fields: [] }).fields || [];
  const baseFields = (sdpTag(fields, 19) || {}).fields || [];
  const total = sdpInt(fields, 0), wins = sdpInt(fields, 1);
  return {
    totalMatches: total, wins, losses: Math.max(0, total - wins),
    winRate: total > 0 ? Number(((wins / total) * 100).toFixed(2)) : 0,
    mvp: sdpInt(fields, 5), loseMvp: sdpInt(fields, 23),
    kills: { double: sdpInt(fields, 6), triple: sdpInt(fields, 7), maniac: sdpInt(fields, 8), savage: sdpInt(fields, 9), overFive: sdpInt(fields, 10) },
    avg: { kda: sdpInt(fields, 11) / 100, teamParticipation: sdpInt(fields, 12) / 10, gold: sdpInt(fields, 13), heroDamage: sdpInt(fields, 14), damageTaken: sdpInt(fields, 15), towerDamage: sdpInt(fields, 16) },
    seasonMaxRankLevel: sdpInt(fields, 24),
    rawTags: Object.fromEntries(fields.filter((f) => f.type === 0 || f.type === 1).map((f) => [f.tag, Number(f.v)])),
    profile: decodePlayerBase(baseFields),
    heroes: decodeHeroDatas((sdpTag(fields, 30) || {}).items),
    matches: decodeBattleRecord((sdpTag(fields, 31) || {}).items),
  };
}

class Mlbb {
  constructor() {
    this.version = VERSION;
    this.client = axios.create({ timeout: 20_000, validateStatus: () => true });
  }

  _snake(obj) {
    if (obj === null || obj === undefined) return obj;
    if (Array.isArray(obj)) return obj.map((item) => this._snake(item));
    if (typeof obj === "object" && obj.constructor === Object) {
      const result = {};
      for (const key of Object.keys(obj)) {
        const snakeKey = key.replace(/([a-z])([A-Z])/g, "$1_$2").replace(/@/g, "at_").toLowerCase();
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

  _parseTarget(value, server) {
    const m = String(value || "").trim().match(/^(\d{3,})\s*(?:[\(\[]\s*(\d{2,})\s*[\)\]]|[,/|:\-\s]\s*(\d{2,}))?$/);
    if (!m) return null;
    const zone = server || m[2] || m[3];
    if (!zone) return null;
    return { roleId: Number(m[1]), zoneId: Number(zone) };
  }

  async _guestAttempt(host, timeout) {
    const auth = new TcpLink(host, AUTH_PORT, timeout, "auth");
    await auth.open();
    let account, sessionKey, ip, zoneHost, zonePort, authZone, serverVersion;
    try {
      auth.writeRaw(authWrap(Buffer.from(TEMPLATES.loginInner, "base64")));
      const af = await auth.expect(OP.AUTH_SC, timeout);
      const an = (sdpTag(decodeSdp(af.body), 0) || { fields: [] }).fields || [];
      account = sdpInt(an, 0);
      sessionKey = sdpText(an, 1);
      ip = sdpText(an, 7);
      const zf = sdpTag(an, 2);
      authZone = zf && zf.fields ? sdpInt(zf.fields, 0) : null;
      if (!account || !sessionKey) throw new Error("auth rejected");

      const up = decodeSdp(Buffer.from(TEMPLATES.checkUpgrade, "base64"));
      setSdp(up[0].fields, 0, account);
      setSdp(up[0].fields, 1, sessionKey);
      if (authZone) setSdp(up[0].fields, 5, authZone);
      if (ip) setSdp(up[0].fields, 10, ip);
      auth.writeRaw(authWrap(innerFrame(OP.UPGRADE, 1, encodeSdp(up))));

      const uf = await auth.expect(OP.UPGRADE_SC, timeout);
      const ufFields = (sdpTag(decodeSdp(uf.body), 0) || { fields: [] }).fields || [];
      const server = sdpText(ufFields, 1);
      serverVersion = sdpText(ufFields, 2);
      if (!server) throw new Error("no zone address");
      const parts = server.split(":");
      zoneHost = parts[0];
      zonePort = Number(parts[1]) || 30103;
    } finally {
      auth.close();
    }

    const link = new TcpLink(zoneHost, zonePort, timeout, "zone");
    await link.open();
    const session = new GameSession(link, timeout);
    try {
      const conn = decodeSdp(Buffer.from(TEMPLATES.netConnect, "base64"));
      setSdp(conn[0].fields, 0, account);
      setSdp(conn[0].fields, 1, sessionKey);
      if (authZone) setSdp(conn[0].fields, 2, authZone);
      if (ip) setSdp(conn[0].fields, 7, ip);
      if (serverVersion) {
        setSdp(conn[0].fields, 4, serverVersion);
        setSdp(conn[0].fields, 11, serverVersion);
        setSdp(conn[0].fields, 17, serverVersion);
      }
      await session.request(OP.CONNECT, OP.CONNECT_SC, encodeSdp(conn));
      await sleep(350);
      const role = decodeSdp(Buffer.from(TEMPLATES.roleInit, "base64"));
      if (serverVersion) {
        setSdp(role[0].fields, 27, serverVersion);
        setSdp(role[0].fields, 28, serverVersion);
      }
      await session.request(OP.ROLE, OP.ROLE_SC, encodeSdp(role), 0, 2);
    } catch (e) {
      session.close();
      throw e;
    }
    return session;
  }

  async _guestLogin(timeout = 15_000) {
    const hosts = [AUTH_HOST, AUTH_HOST, "newlogin.ml.youngjoygame.com", AUTH_HOST, AUTH_HOST];
    const attempts = [];
    for (const host of hosts) {
      try {
        return await this._guestAttempt(host, timeout);
      } catch (e) {
        attempts.push({ host, error: e.message });
        if (/muse:|turned off/i.test(e.message)) break;
        await sleep(1000);
      }
    }
    throw new Error(`guest login gagal ${attempts.length}x: ${attempts.map((a) => `${a.host}=${a.error}`).join(" | ")}`);
  }

  async _nicknameFallback(roleId, zoneId) {
    const urls = [
      `https://mlbb-api.isan.eu.org/find?id=${roleId}&zone=${zoneId}`,
      `https://api.isan.eu.org/nickname/ml?id=${roleId}&zone=${zoneId}`,
    ];
    for (const url of urls) {
      try {
        const res = await this.client.get(url, { headers: { "User-Agent": "mlbb-tool/1.0" }, timeout: 10_000 });
        if (res.data?.success && res.data?.name) {
          return { name: res.data.name, country: res.data.countryName || res.data.country || null, source: url.split("/")[2] };
        }
      } catch {}
    }
    return null;
  }

  _scanStrings(obj, pathStr, out, depth = 0) {
    if (depth > 5 || obj === null || obj === undefined) return out;
    if (typeof obj === "string") { out.push({ path: pathStr, value: obj }); return out; }
    if (Array.isArray(obj)) { obj.forEach((v, i) => this._scanStrings(v, `${pathStr}.${i}`, out, depth + 1)); return out; }
    if (typeof obj === "object") { for (const [k, v] of Object.entries(obj)) this._scanStrings(v, pathStr ? `${pathStr}.${k}` : k, out, depth + 1); }
    return out;
  }

  async stalk({ id = "", role_id = "", server = "", zone = "", zone_id = "", target = "", q = "", debug = false } = {}) {
    console.log("[MLBB] Menjalankan 'stalk'...");
    const parsed = this._parseTarget(target || role_id || id || q, server || zone || zone_id);
    if (!parsed) {
      return { status: false, result: "Format tidak valid. Gunakan id + server (misal: id=558519744&server=3488)." };
    }

    const { roleId, zoneId } = parsed;
    let session = null;
    try {
      session = await this._guestLogin();
      const profile = await session.profile(roleId, zoneId);
      const stats = await session.stats(roleId, zoneId);
      const p = { ...stats.profile };
      for (const [k, v] of Object.entries(profile)) {
        if (v !== null && v !== undefined && v !== 0 && v !== "" && v !== "0") p[k] = v;
        else if (p[k] === undefined) p[k] = v;
      }

      const matches = stats.matches || [];
      const last = matches[0] || null;
      const knownMax = Math.max(p.rankLevel || 0, stats.seasonMaxRankLevel || 0);
      const chrono = [...matches].sort((a, b) => a.time - b.time);
      let streak = 0, bestStreak = 0;
      for (const m of chrono) { streak = m.result === "WIN" ? streak + 1 : 0; bestStreak = Math.max(bestStreak, streak); }

      const out = {
        source: "game-protocol",
        name: p.name || stats.profile.name || null,
        id: roleId,
        server: zoneId,
        profileUrl: profileUrlOf(p.facePath),
        facePath: p.facePath || null,
        level: p.level || null,
        currentTier: p.rank || null,
        maxTier: rankOf(knownMax) || p.rank || null,
        heroCount: p.heroCount || null,
        skinCount: p.skinCount || null,
        skin: p.collection?.qualities || null,
        collectorLevel: p.collection?.level || null,
        collectorPoints: p.collection?.points || null,
        collectorTitle: p.collection ? collectorTitleOf(p.collection.level, p.collection.points) : null,
        winRate: stats.winRate,
        squadId: p.teamId && p.teamId !== "0" ? p.teamId : null,
        squadName: (p.squadNameRaw || stats.profile.squadNameRaw || "").trim() || null,
        achievement: p.achievementScore || stats.profile.achievementScore || null,
        creditsScore: p.creditScore || null,
        totalMatchPlay: stats.totalMatches,
        totalWins: stats.wins,
        totalMvp: stats.mvp,
        mvpLoss: stats.loseMvp,
        doubleKill: stats.kills.double,
        tripleKill: stats.kills.triple,
        maniac: stats.kills.maniac,
        savage: stats.kills.savage,
        legendary: stats.kills.overFive,
        kda: stats.avg.kda,
        teamParticipation: stats.avg.teamParticipation,
        top3Heroes: [...stats.heroes].sort((a, b) => b.matches - a.matches).slice(0, 3).map(({ rawTags, ...h }) => h),
        followers: p.followers || null,
        following: p.following || null,
        likes: p.likes || p.battleLikes || null,
        lastLoginAt: p.lastLoginAt || stats.profile.lastLoginAt || null,
        country: p.countryCode || null,
        lastMatchDate: last?.date || null,
        lastMatchDuration: last?.duration || null,
        lastMatchHeroName: last?.hero || null,
        previouslyUsedHeroes: [...new Set(matches.slice(1).map((m) => m.hero))],
        longestWinStreak: matches.length ? bestStreak : null,
        recentMatches: this._parseBool(debug, false) ? matches : matches.map(({ rawTags, ...m }) => m),
      };

      return { status: true, result: this._snake(out) };
    } catch (e) {
      console.error("[MLBB][ERR] stalk game-protocol:", e.message);
      const nick = await this._nicknameFallback(roleId, zoneId);
      if (nick) {
        return {
          status: true,
          result: this._snake({
            source: nick.source,
            id: roleId,
            server: zoneId,
            name: nick.name,
            country: nick.country,
            note: `Game protocol fallback: ${e.message}`,
          }),
        };
      }
      return { status: false, result: e.message };
    } finally {
      if (session) session.close();
    }
  }

  heroes({ q = "", query = "" } = {}) {
    const kw = String(q || query || "").trim().toLowerCase();
    const list = Object.entries(HEROES)
      .filter(([id, name]) => !kw || name.toLowerCase().includes(kw) || id === kw)
      .map(([id, name]) => ({ id: Number(id), name }));
    return { status: true, result: { total: list.length, heroes: list } };
  }

  async version() {
    try {
      const res = await this.client.get("https://itunes.apple.com/lookup?bundleId=com.mobile.legends", { timeout: 10_000 });
      const r = res.data?.results?.[0];
      return {
        status: true,
        result: this._snake({
          app: "Mobile Legends: Bang Bang",
          package: "com.mobile.legends",
          clientVersion: this.version,
          store: r ? { version: r.version, updatedAt: r.currentVersionReleaseDate } : null,
        }),
      };
    } catch (e) {
      return { status: false, result: e.message };
    }
  }
}

export default {
  name: "mlbb",
  aliases: ["ml", "mobilelegends"],
  description: "Mobile Legends: Bang Bang Account Stalker API (game protocol + fallback)",
  category: "stalker",
  example: "/api/stalker/mlbb/v5?action=stalk&id=558519744&server=3488",
  required: ["action"],
  options: {
    action: ["stalk", "heroes", "version"],
  },
  methods: ["GET", "POST"],
  path: "/api/stalker/mlbb/v5",
  async execute({ action, req, res, ...params }) {
    const valid = ["stalk", "heroes", "version"];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new Mlbb();
    try {
      let response;
      switch (action) {
        case "stalk":
          response = await api.stalk(params);
          break;
        case "heroes":
          response = api.heroes(params);
          break;
        case "version":
          response = await api.version();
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