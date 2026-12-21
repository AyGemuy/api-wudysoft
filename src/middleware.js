import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import * as cfg from "@/config/api";
import * as rl from "./lib/rateLimit";
import { safeNext } from "./lib/safeNext";

/** Halaman yang wajib login. Tambahkan path lain di sini bila perlu. */
const PROTECTED = [
  "/playground",
  "/webhooks",
  "/profile",
  "/tools/db",
  "/tools/upload",
  "/community",
  "/rooms",
  "/tools/code-share",
  "/tools/pastes",
];
/** Pengecualian: path + query yang tetap publik walau berada di bawah halaman terproteksi. */
const PUBLIC_EXCEPTIONS = [
  (p, q) => p === "/profile" && q.get("tab") === "kontak",
  (p) => /^\/tools\/(code-share|pastes)\/[^/]+$/.test(p), // tautan bagikan tetap publik
];
/** Hanya akun member (bukan tamu). Tamu diarahkan ke /auth?member=1 (tanpa loop, form tetap tampil). */
const MEMBER_ONLY = ["/webhooks", "/tools/db", "/tools/upload"];
const isMemberOnly = (p) => MEMBER_ONLY.some((b) => p === b || p.startsWith(`${b}/`));
const DEFAULT_AFTER_LOGIN = "/";

// Endpoint internal / polling / aset publik yang tidak perlu dibatasi oleh global middleware limit
const RATE_LIMIT_EXEMPT = /^\/api\/(auth|stats|live|live-socket|health|openapi|avatar|media|og|preview)(\/|$)/;

// User-Agent crawler pembuat preview tautan
const BOT_UA =
  /(facebookexternalhit|facebot|whatsapp|telegrambot|twitterbot|discordbot|slackbot|linkedinbot|skypeuripreview|redditbot|pinterest|embedly|vkshare|line-poker|signal|mastodon|bluesky|iframely)/i;

// NextAuth memilih nama cookie (secure / biasa) dari protokol request (AUTH_TRUST_HOST di lib/auth.js);
// di sini kita ikuti protokol yang sama, lalu coba mode lain sebagai cadangan.
const isHttps = (req) =>
  (req.headers.get("x-forwarded-proto") || req.nextUrl.protocol.replace(":", "")).split(",")[0].trim() === "https";

const isProtected = (p, q = new URLSearchParams()) =>
  PROTECTED.some((b) => p === b || p.startsWith(`${b}/`)) && !PUBLIC_EXCEPTIONS.some((f) => f(p, q));
const isAuthRoot = (p) => p === "/auth" || p === "/auth/";

async function readSession(req) {
  const preferSecure = isHttps(req);
  for (const secureCookie of [preferSecure, !preferSecure]) {
    try {
      const token = await getToken({ req, secret: cfg.JWT_SECRET, secureCookie });
      if (token && !token.revoked) return token;
    } catch {
      /* coba mode cookie berikutnya */
    }
  }
  return null;
}

function withSecurityHeaders(res, req) {
  if (req && isHttps(req)) res.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  res.headers.set("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  res.headers.set("X-DNS-Prefetch-Control", "on");
  res.headers.set("X-Permitted-Cross-Domain-Policies", "none");
  res.headers.set("X-Frame-Options", "SAMEORIGIN");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  return res;
}

export async function middleware(req) {
  const { pathname, search } = req.nextUrl;

  // 1. Global safety-net rate limit per IP untuk /api/* (limit per-route ditangani withRateLimit).
  //    Endpoint internal/polling/aset & preflight OPTIONS/HEAD dikecualikan agar tidak 429 sendiri.
  let rlResult = null;
  if (
    pathname.startsWith("/api") &&
    req.method !== "OPTIONS" &&
    req.method !== "HEAD" &&
    !RATE_LIMIT_EXEMPT.test(pathname)
  ) {
    const globalLimit = Math.max((Number(cfg.LIMIT_POINTS) || 30) * 4, 120);
    const windowMs = Math.max(1000, (Number(cfg.LIMIT_DURATION) || 60) * 1000);
    rlResult = rl.check(`mw::global::${rl.who(req)}`, globalLimit, windowMs);
    if (!rlResult.ok) {
      return withSecurityHeaders(
        new NextResponse(
          JSON.stringify({
            ok: false,
            error: "Terlalu banyak permintaan (Rate limit exceeded). Coba lagi nanti.",
            limit: rlResult.limit,
            remaining: 0,
            retryAfter: rlResult.resetSec,
          }),
          {
            status: 429,
            headers: {
              "Content-Type": "application/json",
              "Retry-After": String(rlResult.resetSec),
              "X-RateLimit-Limit": String(rlResult.limit),
              "X-RateLimit-Remaining": "0",
              "X-RateLimit-Reset": String(rlResult.resetSec),
            },
          }
        ),
        req
      );
    }
  }

  // 1b. Crawler link-preview (WhatsApp, Telegram, Discord, dst.) yang membuka route API
  if (
    req.method === "GET" &&
    pathname.startsWith("/api/") &&
    !/^\/api\/(auth|avatar|og|preview|live|socket|stats|media)/.test(pathname) &&
    BOT_UA.test(req.headers.get("user-agent") || "")
  ) {
    const url = req.nextUrl.clone();
    url.pathname = "/api/preview";
    url.search = `?p=${encodeURIComponent(`${pathname}${search}`)}`;
    return NextResponse.rewrite(url);
  }

  // 2. Guard halaman terproteksi & halaman /auth
  if (isProtected(pathname, req.nextUrl.searchParams) || isAuthRoot(pathname)) {
    const session = await readSession(req);

    if (isProtected(pathname, req.nextUrl.searchParams) && !session) {
      const url = req.nextUrl.clone();
      url.pathname = "/auth";
      url.search = "";
      url.searchParams.set("next", safeNext(`${pathname}${search}`, DEFAULT_AFTER_LOGIN));
      return withSecurityHeaders(NextResponse.redirect(url), req);
    }

    if (session && session.isGuest && isMemberOnly(pathname)) {
      const url = req.nextUrl.clone();
      url.pathname = "/auth";
      url.search = "";
      url.searchParams.set("next", safeNext(`${pathname}${search}`, DEFAULT_AFTER_LOGIN));
      url.searchParams.set("member", "1");
      return withSecurityHeaders(NextResponse.redirect(url), req);
    }

    if (isAuthRoot(pathname) && session) {
      // Tamu yang ditolak halaman khusus member harus tetap bisa melihat form login (hindari loop).
      if (session.isGuest && req.nextUrl.searchParams.get("member"))
        return withSecurityHeaders(NextResponse.next(), req);
      let dest = safeNext(req.nextUrl.searchParams.get("next"), DEFAULT_AFTER_LOGIN);
      // Tamu tidak boleh dilempar kembali ke halaman khusus member.
      if (session.isGuest && isMemberOnly(new URL(dest, "http://x").pathname)) dest = DEFAULT_AFTER_LOGIN;
      return withSecurityHeaders(NextResponse.redirect(new URL(dest, req.url)), req);
    }
  }

  const res = withSecurityHeaders(NextResponse.next(), req);
  if (rlResult) {
    res.headers.set("X-RateLimit-Global-Limit", String(rlResult.limit));
    res.headers.set("X-RateLimit-Global-Remaining", String(rlResult.remaining));
  }
  if (isProtected(pathname, req.nextUrl.searchParams) || isAuthRoot(pathname)) {
    res.headers.set("Cache-Control", "private, no-store, max-age=0");
  }
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|assets/|icons/|favicon.ico|sw.js|manifest.json|og.jpg|workbox-).*)"],
};
