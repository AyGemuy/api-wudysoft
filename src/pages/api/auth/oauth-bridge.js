import jwt from "jsonwebtoken";
import { getServerSession } from "next-auth/next";
import { encode } from "next-auth/jwt";

import { authOptions, SESSION_MAX_AGE, safePicture } from "@/lib/auth";
import { getCanonicalOAuthOrigin, resolveRequestOrigin, isSameSiteOrigin } from "@/lib/authOrigin";
import * as rt from "@/lib/rateLimit";
import { safeNext } from "@/lib/safeNext";
import * as usr from "@/lib/users";
import * as cfg from "@/config/api";

const ALLOWED_PROVIDERS = new Set(["google", "github"]);
const BRIDGE_COOKIE = "wudysoft_oauth_bridge";

function parseCookies(header = "") {
  const out = {};
  String(header || "")
    .split(/;\s*/)
    .forEach(function (p) {
      const i = p.indexOf("=");
      if (i > 0) {
        const k = p.slice(0, i).trim();
        const raw = p.slice(i + 1);
        try {
          out[k] = decodeURIComponent(raw);
        } catch {
          out[k] = raw;
        }
      }
    });
  return out;
}

function isValidHttpOrigin(v) {
  try {
    const u = new URL(String(v || ""));
    return u.protocol === "https:" || u.protocol === "http:" ? u.origin : "";
  } catch {
    return "";
  }
}

function appendSetCk(res, value) {
  const prev = res.getHeader("Set-Cookie");
  if (!prev) res.setHeader("Set-Cookie", [value]);
  else if (Array.isArray(prev)) res.setHeader("Set-Cookie", [...prev, value]);
  else res.setHeader("Set-Cookie", [String(prev), value]);
}

function escapeHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderAutoOAuthPage(res, { provider, callbackUrl }) {
  const safeProvider = escapeHtml(provider);
  const safeCb = escapeHtml(callbackUrl);

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  return res.status(200).send(`<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Mengalihkan ke ${safeProvider}…</title>
  <style>
    body{margin:0;min-height:100vh;display:grid;place-items:center;background:#090d16;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif}
    .box{padding:24px 28px;border-radius:16px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);text-align:center;max-width:340px}
    .msg{font-size:14px;opacity:.85;margin:0 0 14px}
    button{padding:10px 18px;border-radius:10px;border:none;background:#38bdf8;color:#06121f;font-weight:600;cursor:pointer}
  </style>
</head>
<body>
  <div class="box">
    <p class="msg" id="m">Menghubungkan ke ${safeProvider}…</p>
    <form id="f" method="POST" action="/api/auth/signin/${safeProvider}">
      <input type="hidden" name="csrfToken" id="csrf" value="" />
      <input type="hidden" name="callbackUrl" value="${safeCb}" />
      <button type="submit">Lanjutkan ke ${safeProvider}</button>
    </form>
  </div>
  <script>
    (async function(){
      try {
        var r = await fetch('/api/auth/csrf', { credentials: 'same-origin' });
        var d = await r.json();
        if (!d || !d.csrfToken) throw new Error('csrf');
        document.getElementById('csrf').value = d.csrfToken;
        document.getElementById('f').submit();
      } catch (e) {
        document.getElementById('m').textContent = 'Gagal memulai sesi OAuth. Kembali ke halaman masuk…';
        setTimeout(function(){ window.location.replace('/auth?error=OAuthSignin'); }, 1200);
      }
    })();
  </script>
</body>
</html>`);
}

async function isCanonBridgeOnline(canonicalOrigin) {
  const controller = new AbortController();
  const timer = setTimeout(function () {
    return controller.abort();
  }, 2500);
  try {
    const resp = await fetch(`${canonicalOrigin}/api/auth/oauth-bridge?action=ping`, {
      method: "GET",
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!resp.ok) return false;
    const data = await resp.json().catch(function () {
      return null;
    });
    return Boolean(data && data.ok && data.bridge);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export default {
  name: "oauth-bridge",
  aliases: [],
  description: "Endpoint Oauth Bridge",
  category: "auth",
  example: "/api/auth/oauth-bridge",
  required: [],
  optional: ["action", "provider", "next", "token"],
  methods: ["GET"],
  auth: true,
  path: "/api/auth/oauth-bridge",
  async execute({ req, res }) {
    res.setHeader("Cache-Control", "no-store, max-age=0");
    if (req.method !== "GET") {
      res.setHeader("Allow", ["GET"]);
      return res.status(405).json({ ok: false, error: "Method not allowed" });
    }

    const action = String(req.query.action || "start")
      .trim()
      .toLowerCase();
    const actualOrigin = resolveRequestOrigin(req);
    const canonicalOrigin = getCanonicalOAuthOrigin();
    const isHttps = actualOrigin.startsWith("https://");

    if (action === "ping") {
      return res.status(200).json({
        ok: true,
        bridge: true,
        origin: actualOrigin,
        canonicalOrigin: canonicalOrigin || actualOrigin,
      });
    }

    const rl = rt.check(`auth::bridge::${rt.who(req)}`, 30, 60_000);
    if (!rl.ok) {
      return res.redirect(
        302,
        `/auth?error=${encodeURIComponent(`Terlalu banyak percobaan. Coba lagi dalam ${rl.resetSec} detik.`)}`
      );
    }

    if (action === "start") {
      const provider = String(req.query.provider || "")
        .trim()
        .toLowerCase();
      const nextPath = safeNext(req.query.next, "/");
      if (!ALLOWED_PROVIDERS.has(provider)) {
        return res.redirect(302, "/auth?error=OAuthSignin");
      }

      if (!canonicalOrigin || isSameSiteOrigin(actualOrigin, canonicalOrigin)) {
        return renderAutoOAuthPage(res, {
          provider,
          callbackUrl: `${actualOrigin}${nextPath}`,
        });
      }

      const online = await isCanonBridgeOnline(canonicalOrigin);
      if (!online) {
        return renderAutoOAuthPage(res, {
          provider,
          callbackUrl: `${actualOrigin}${nextPath}`,
        });
      }

      const startToken = jwt.sign(
        {
          purpose: "oauth-bridge-start",
          provider,
          returnOrigin: actualOrigin,
          next: nextPath,
        },
        cfg.JWT_SECRET,
        { expiresIn: "5m" }
      );

      return res.redirect(
        302,
        `${canonicalOrigin}/api/auth/oauth-bridge?action=begin&token=${encodeURIComponent(startToken)}`
      );
    }

    if (action === "begin") {
      const rawToken = String(req.query.token || "").trim();
      if (!rawToken) return res.redirect(302, "/auth?error=OAuthBridgeInvalid");

      let payload;
      try {
        payload = jwt.verify(rawToken, cfg.JWT_SECRET);
      } catch {
        return res.redirect(302, "/auth?error=OAuthBridgeExpired");
      }

      const provider = String(payload?.provider || "").toLowerCase();
      const returnOrigin = isValidHttpOrigin(payload?.returnOrigin);
      const nextPath = safeNext(payload?.next, "/");
      if (payload?.purpose !== "oauth-bridge-start" || !ALLOWED_PROVIDERS.has(provider) || !returnOrigin) {
        return res.redirect(302, "/auth?error=OAuthBridgeInvalid");
      }

      const cookieVal = jwt.sign(
        { purpose: "oauth-bridge-cookie", returnOrigin, next: nextPath, provider },
        cfg.JWT_SECRET,
        { expiresIn: "5m" }
      );
      const flags = [
        `${BRIDGE_COOKIE}=${encodeURIComponent(cookieVal)}`,
        "Path=/",
        "HttpOnly",
        "SameSite=Lax",
        "Max-Age=300",
        ...(isHttps ? ["Secure"] : []),
      ].join("; ");
      appendSetCk(res, flags);

      return renderAutoOAuthPage(res, {
        provider,
        callbackUrl: `${actualOrigin}/api/auth/oauth-bridge?action=complete`,
      });
    }

    if (action === "complete") {
      const cookies = parseCookies(req.headers?.cookie);
      const rawCookie = cookies[BRIDGE_COOKIE];
      appendSetCk(res, `${BRIDGE_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${isHttps ? "; Secure" : ""}`);

      if (!rawCookie) return res.redirect(302, "/");

      let bridgeData;
      try {
        bridgeData = jwt.verify(rawCookie, cfg.JWT_SECRET);
      } catch {
        return res.redirect(302, "/auth?error=OAuthBridgeExpired");
      }

      const returnOrigin = isValidHttpOrigin(bridgeData?.returnOrigin);
      const nextPath = safeNext(bridgeData?.next, "/");
      if (bridgeData?.purpose !== "oauth-bridge-cookie" || !returnOrigin) {
        return res.redirect(302, "/auth?error=OAuthBridgeInvalid");
      }

      const session = await getServerSession(req, res, authOptions);
      if (!session?.user?.id) {
        return res.redirect(302, `${returnOrigin}/auth?error=OAuthCallback`);
      }

      const handoffToken = jwt.sign(
        {
          purpose: "oauth-bridge-handoff",
          next: nextPath,
          user: {
            id: session.user.id,
            email: session.user.email ?? null,
            name: session.user.name || "User",
            image: safePicture(session.user.image),
            role: session.user.role || "user",
            provider: session.user.provider || bridgeData.provider || "oauth",
            apiToken: session.user.apiToken || usr.mint(session.user.id),
          },
        },
        cfg.JWT_SECRET,
        { expiresIn: "60s" }
      );

      return res.redirect(
        302,
        `${returnOrigin}/api/auth/oauth-bridge?action=consume&token=${encodeURIComponent(handoffToken)}`
      );
    }

    if (action === "consume") {
      const rawToken = String(req.query.token || "").trim();
      if (!rawToken) return res.redirect(302, "/auth?error=OAuthBridgeInvalid");

      let payload;
      try {
        payload = jwt.verify(rawToken, cfg.JWT_SECRET);
      } catch {
        return res.redirect(302, "/auth?error=OAuthBridgeExpired");
      }

      const u = payload?.user;
      const nextPath = safeNext(payload?.next, "/");
      if (payload?.purpose !== "oauth-bridge-handoff" || !u?.id) {
        return res.redirect(302, "/auth?error=OAuthBridgeInvalid");
      }

      const jwtToken = await encode({
        secret: cfg.JWT_SECRET,
        maxAge: SESSION_MAX_AGE,
        token: {
          sub: String(u.id),
          id: String(u.id),
          email: u.email ?? null,
          name: u.name || "User",
          picture: safePicture(u.image),
          role: u.role || "user",
          provider: u.provider || "oauth",
          apiToken: u.apiToken || usr.mint(u.id),
          isGuest: false,
          isNewSignIn: true,
          syncedAt: Date.now(),
        },
      });

      const cookieName = isHttps ? "__Secure-next-auth.session-token" : "next-auth.session-token";
      const sessionCookie = [
        `${cookieName}=${jwtToken}`,
        "Path=/",
        "HttpOnly",
        "SameSite=Lax",
        `Max-Age=${SESSION_MAX_AGE}`,
        ...(isHttps ? ["Secure"] : []),
      ].join("; ");
      appendSetCk(res, sessionCookie);

      return res.redirect(302, `${actualOrigin}${nextPath}`);
    }

    return res.status(400).json({ ok: false, error: "Invalid bridge action" });
  },
};
