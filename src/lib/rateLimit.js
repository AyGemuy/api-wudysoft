import { LRUCache } from "lru-cache";
import * as cfg from "@/config/api";

const defaultTtlMs = Math.max(1000, (Number(cfg.LIMIT_DURATION) || 60) * 1000);
const defaultLimit = Math.max(1, Number(cfg.LIMIT_POINTS) || 30);

const store =
  globalThis.__lruRateLimitStore ||
  (globalThis.__lruRateLimitStore = new LRUCache({
    max: 10000,
    ttl: defaultTtlMs,
    updateAgeOnGet: false,
  }));

function normalizeIp(raw) {
  const ip = String(raw || "")
    .split(",")[0]
    .trim();
  if (!ip) return "";
  return ip.startsWith("::ffff:") ? ip.slice(7) : ip;
}

function readHeader(req, name) {
  if (!req?.headers) return "";
  if (typeof req.headers.get === "function") return req.headers.get(name) || "";
  return req.headers[name] || req.headers[name.toLowerCase()] || "";
}

const who = (req) => {
  const candidates = [
    readHeader(req, "x-nf-client-connection-ip"),
    readHeader(req, "cf-connecting-ip"),
    readHeader(req, "true-client-ip"),
    readHeader(req, "x-vercel-forwarded-for"),
    readHeader(req, "x-forwarded-for"),
    readHeader(req, "x-real-ip"),
    req?.ip,
    req?.socket?.remoteAddress,
  ];
  for (const c of candidates) {
    const ip = normalizeIp(c);
    if (ip) return ip;
  }
  return "127.0.0.1";
};

function check(key, limit = defaultLimit, windowMs = defaultTtlMs) {
  const safeLimit = Math.max(1, Number(limit) || defaultLimit);
  const safeWindow = Math.max(1000, Number(windowMs) || defaultTtlMs);
  const now = Date.now();
  let record = store.get(key);
  if (!record || record.reset <= now) {
    record = { count: 0, reset: now + safeWindow };
  }
  record.count += 1;
  const ttlRemaining = Math.max(1, record.reset - now);
  store.set(key, record, { ttl: ttlRemaining });
  const remaining = Math.max(0, safeLimit - record.count);
  const resetSec = Math.max(1, Math.ceil(ttlRemaining / 1000));
  return {
    ok: record.count <= safeLimit,
    remaining,
    resetSec,
    limit: safeLimit,
  };
}

function limit(handler, { limit = defaultLimit, windowMs = defaultTtlMs, skip } = {}) {
  if (typeof handler !== "function") return handler;
  if (handler.__wudysoftRateLimited) return handler;

  const wrapped = async function rateLimitedHandler(req, res) {
    if (req?.method === "OPTIONS" || (typeof skip === "function" && skip(req))) {
      return handler(req, res);
    }
    try {
      const route = String(req?.url || "").split("?")[0] || "/";
      const ip = who(req);
      const key = `route::${route}::${ip}`;
      const r = check(key, limit, windowMs);
      if (!res.headersSent) {
        res.setHeader("X-RateLimit-Limit", String(r.limit));
        res.setHeader("X-RateLimit-Remaining", String(r.remaining));
        res.setHeader("X-RateLimit-Reset", String(r.resetSec));
      }
      if (!r.ok) {
        if (!res.headersSent) res.setHeader("Retry-After", String(r.resetSec));
        return res.status(429).json({
          ok: false,
          error: "Terlalu banyak permintaan (Rate limit exceeded). Coba lagi nanti.",
          limit: r.limit,
          remaining: 0,
          retryAfter: r.resetSec,
        });
      }
    } catch (err) {
      // Fail-open: masalah rate limiter tidak boleh menjatuhkan endpoint API dengan 500
      console.error("[RATE_LIMIT] error:", err?.message || err);
    }
    return handler(req, res);
  };
  wrapped.__wudysoftRateLimited = true;
  return wrapped;
}

export { store, who, check, limit };
