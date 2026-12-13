/**
 * Resolusi origin & host kanonik untuk NextAuth v4 (Google & GitHub OAuth).
 *
 * Mengatasi 3 penyebab utama redirect_uri_mismatch:
 *  1. Header reverse proxy (x-forwarded-host / x-forwarded-proto) yang berisi nilai berantai ("https, http")
 *     atau tidak konsisten di Netlify / Vercel / Koyeb / Render / Docker.
 *  2. Perbedaan apex vs www (mis. https://www.wudysoft.my.id vs https://wudysoft.my.id yang terdaftar di Console).
 *  3. Akses dari domain mirror/preview (mis. api-wudysoft.netlify.app, localhost) sementara OAuth App
 *     (terutama GitHub yang hanya mendukung 1 callback URL) terdaftar di origin kanonik.
 */
import * as cfg from "@/config/api";

const firstHeader = (v) =>
  String(Array.isArray(v) ? v[0] : v || "")
    .split(",")[0]
    .trim();

function cleanHost(raw) {
  const h = firstHeader(raw).toLowerCase();
  if (!h || /[\s/\\@]/.test(h)) return "";
  return h;
}

function stripWww(host) {
  return String(host || "")
    .toLowerCase()
    .replace(/^www\./, "");
}

function isLocalHost(host) {
  const h = String(host || "").toLowerCase();
  return (
    h === "localhost" ||
    h.startsWith("localhost:") ||
    h === "127.0.0.1" ||
    h.startsWith("127.0.0.1:") ||
    h === "[::1]" ||
    h.startsWith("[::1]:")
  );
}

/** Baca origin kanonik dari cfg.OAUTH_CALLBACK_ORIGIN (tanpa trailing slash). */
function getCanonicalOAuthOrigin() {
  const raw = String(cfg.OAUTH_CALLBACK_ORIGIN || "").trim();
  if (!raw) return "";
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" && u.protocol !== "http:") return "";
    return u.origin;
  } catch {
    return "";
  }
}

/** Tentukan origin request aktual yang aman dari header HTTP / proxy. */
function resolveRequestOrigin(req) {
  const headers = req?.headers || {};
  const host =
    cleanHost(headers["x-forwarded-host"]) || cleanHost(headers["x-original-host"]) || cleanHost(headers.host);

  let proto = firstHeader(headers["x-forwarded-proto"]).toLowerCase();
  if (proto !== "http" && proto !== "https") {
    const cfVisitor = headers["cf-visitor"];
    if (typeof cfVisitor === "string" && cfVisitor.includes("https")) proto = "https";
    else if (req?.socket?.encrypted) proto = "https";
    else proto = isLocalHost(host) ? "http" : "https";
  }

  if (!host) {
    const canonical = getCanonicalOAuthOrigin();
    if (canonical) return canonical;
    return cfg.DOMAIN_URL ? `https://${cfg.DOMAIN_URL}` : "http://localhost:3000";
  }

  return `${proto}://${host}`;
}

/** True bila kedua origin mewakili situs yang sama (termasuk alias www. ↔ apex). */
function isSameSiteOrigin(a, b) {
  if (!a || !b) return false;
  try {
    const ua = new URL(a);
    const ub = new URL(b);
    return stripWww(ua.host) === stripWww(ub.host);
  } catch {
    return false;
  }
}

/** True bila request berasal dari domain berbeda dari origin kanonik sehingga butuh OAuth bridge. */
function needsOAuthBridge(req) {
  const canonical = getCanonicalOAuthOrigin();
  if (!canonical) return false;
  const actual = resolveRequestOrigin(req);
  return !isSameSiteOrigin(actual, canonical);
}

/**
 * Siapkan objek request dengan header x-forwarded-host & x-forwarded-proto yang bersih
 * agar NextAuth v4 membentuk redirect_uri yang selalu konsisten.
 *
 * Pada host sibling www. (mis. www.wudysoft.my.id ketika kanonik = wudysoft.my.id),
 * header untuk aksi OAuth (signin/callback/providers) diarahkan ke host kanonik sehingga
 * Google & GitHub selalu menerima redirect_uri https://wudysoft.my.id/api/auth/callback/{provider}.
 */
function normalizeNextAuthRequest(req) {
  const actualOrigin = resolveRequestOrigin(req);
  const canonicalOrigin = getCanonicalOAuthOrigin();
  const actualUrl = new URL(actualOrigin);

  if (typeof process !== "undefined" && process.env) {
    process.env.AUTH_TRUST_HOST = "true";
    const envUrl = String(process.env.NEXTAUTH_URL || "").trim();
    if (envUrl && isLocalHost(envUrl.replace(/^https?:\/\//, "").split("/")[0]) && !isLocalHost(actualUrl.host)) {
      delete process.env.NEXTAUTH_URL;
    }
  }

  const nextauth = req?.query?.nextauth;
  const action = Array.isArray(nextauth) ? nextauth[0] : "";
  const isOAuthAction = action === "signin" || action === "callback" || action === "providers";
  const sameSiteSibling = Boolean(canonicalOrigin && isSameSiteOrigin(actualOrigin, canonicalOrigin));
  const usesCanonicalHost = Boolean(
    isOAuthAction && sameSiteSibling && canonicalOrigin && canonicalOrigin !== actualOrigin
  );

  const effectiveUrl = new URL(usesCanonicalHost ? canonicalOrigin : actualOrigin);
  const nextHeaders = {
    ...(req?.headers || {}),
    "x-forwarded-host": effectiveUrl.host,
    "x-forwarded-proto": effectiveUrl.protocol.replace(":", ""),
  };

  const reqForNextAuth = new Proxy(req, {
    get(target, prop, receiver) {
      if (prop === "headers") return nextHeaders;
      const val = Reflect.get(target, prop, receiver);
      return typeof val === "function" ? val.bind(target) : val;
    },
  });

  return {
    reqForNextAuth,
    actualOrigin,
    canonicalOrigin,
    effectiveOrigin: effectiveUrl.origin,
    usesCanonicalHost,
  };
}

export {
  cleanHost,
  stripWww,
  isLocalHost,
  getCanonicalOAuthOrigin,
  resolveRequestOrigin,
  isSameSiteOrigin,
  needsOAuthBridge,
  normalizeNextAuthRequest,
};
