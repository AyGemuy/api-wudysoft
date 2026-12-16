import * as cap from "@/lib/captcha";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import GithubProvider from "next-auth/providers/github";
import crypto from "crypto";
import * as cfg from "@/config/api";
import * as rl from "@/lib/rateLimit";
import { isSameSiteOrigin } from "@/lib/authOrigin";
import * as usr from "@/lib/users";

if (typeof process !== "undefined" && process.env) process.env.AUTH_TRUST_HOST = "true";

const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 hari

const ipOf = (req) => rl.who(req);

function throttle(scope, req, limit, windowMs = 60_000) {
  const r = rl.check(`auth::${scope}::${ipOf(req)}`, limit, windowMs);
  if (!r.ok) throw new usr.AuthErr(`Terlalu banyak percobaan. Coba lagi dalam ${r.resetSec} detik.`, "RATE_LIMITED");
}

function toClientError(err, fallback) {
  if (err instanceof usr.AuthErr) return new Error(err.message);
  console.error("[AUTH]", err);
  return new Error(fallback);
}

const hasOAuth = (id, secret) => Boolean(id && secret);
const SYNC_EVERY_MS = 5 * 60 * 1000;

const safePicture = (v) =>
  typeof v === "string" && v.length > 0 && v.length <= 300 && !v.startsWith("data:") ? v : null;

async function syncOAuthUser(user, account, profile) {
  if (user.__synced) return;
  const verified = account.provider === "google" ? profile?.email_verified === true : Boolean(user.email);
  const db = await usr.oauth({
    provider: account.provider,
    providerId: account.providerAccountId,
    email: user.email,
    name: user.name,
    image: user.image,
    emailVerified: verified,
  });
  user.id = db.id;
  user.name = db.name;
  user.email = db.email;
  user.image = db.image;
  user.role = db.role;
  user.apiToken = usr.mint(db.id);
  user.__synced = true;
}

function createAuthOptions({ actualOrigin = "", canonicalOrigin = "" } = {}) {
  const allowedOrigins = new Set([actualOrigin, canonicalOrigin].filter(Boolean));

  return {
    providers: [
      CredentialsProvider({
        id: "credentials",
        name: "Email & Password",
        credentials: {
          email: { label: "Email", type: "email" },
          password: { label: "Password", type: "password" },
          captchaToken: { type: "text" },
          captchaAnswer: { type: "text" },
        },
        async authorize(credentials, req) {
          try {
            throttle("login", req, 10);
            cap.need(credentials?.captchaToken, credentials?.captchaAnswer);
            const ip = ipOf(req);
            const user = await usr.login({ email: credentials?.email, password: credentials?.password, ip });
            return { ...user, apiToken: usr.mint(user.id), isGuest: false };
          } catch (err) {
            throw toClientError(err, "Gagal masuk. Coba lagi.");
          }
        },
      }),

      CredentialsProvider({
        id: "signup",
        name: "Daftar",
        credentials: {
          name: { label: "Nama", type: "text" },
          email: { label: "Email", type: "email" },
          password: { label: "Password", type: "password" },
          captchaToken: { type: "text" },
          captchaAnswer: { type: "text" },
        },
        async authorize(credentials, req) {
          try {
            throttle("signup", req, 5, 10 * 60_000);
            cap.need(credentials?.captchaToken, credentials?.captchaAnswer);
            const user = await usr.signup({
              name: credentials?.name,
              email: credentials?.email,
              password: credentials?.password,
              ip: ipOf(req),
            });
            return { ...user, apiToken: usr.mint(user.id), isGuest: false };
          } catch (err) {
            throw toClientError(err, "Gagal membuat akun. Coba lagi.");
          }
        },
      }),

      CredentialsProvider({
        id: "guest",
        name: "Tamu",
        credentials: {
          name: { label: "Nama", type: "text" },
          captchaToken: { type: "text" },
          captchaAnswer: { type: "text" },
        },
        async authorize(credentials, req) {
          try {
            throttle("guest", req, 15);
            cap.need(credentials?.captchaToken, credentials?.captchaAnswer);
          } catch (err) {
            throw toClientError(err, "Terlalu banyak percobaan.");
          }
          const id = `guest_${crypto.randomUUID()}`;
          const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
          return {
            id,
            name: usr.tidy(credentials?.name, `Operative-${suffix}`),
            // Data acak khusus tamu. Domain .invalid dijamin tidak pernah dipakai email asli.
            email: `guest-${crypto.randomBytes(6).toString("hex")}@guest.invalid`,
            image: `https://api.dicebear.com/9.x/bottts-neutral/svg?seed=${crypto.randomBytes(8).toString("hex")}`,
            isGuest: true,
          };
        },
      }),

      ...(hasOAuth(cfg.GOOGLE_CLIENT_ID, cfg.GOOGLE_CLIENT_SECRET)
        ? [
            GoogleProvider({
              clientId: cfg.GOOGLE_CLIENT_ID,
              clientSecret: cfg.GOOGLE_CLIENT_SECRET,
              authorization: { params: { prompt: "select_account" } },
            }),
          ]
        : []),
      ...(hasOAuth(cfg.GITHUB_ID, cfg.GITHUB_SECRET)
        ? [
            GithubProvider({
              clientId: cfg.GITHUB_ID,
              clientSecret: cfg.GITHUB_SECRET,
            }),
          ]
        : []),
    ],

    session: { strategy: "jwt", maxAge: SESSION_MAX_AGE },
    jwt: { maxAge: SESSION_MAX_AGE },

    callbacks: {
      async redirect({ url, baseUrl }) {
        const preferredBase = actualOrigin || baseUrl;
        try {
          const base = new URL(preferredBase);
          const target = new URL(url, base);
          if (
            target.origin === base.origin ||
            target.origin === new URL(baseUrl).origin ||
            allowedOrigins.has(target.origin) ||
            isSameSiteOrigin(target.origin, base.origin)
          ) {
            return target.href;
          }
        } catch {}
        return preferredBase;
      },

      async signIn({ user, account, profile }) {
        if (account?.type === "oauth") {
          try {
            await syncOAuthUser(user, account, profile);
          } catch (err) {
            if (err instanceof usr.AuthErr && err.code === "OAUTH_EMAIL_CONFLICT")
              return "/auth?error=OAuthAccountNotLinked";
            if (err instanceof usr.AuthErr) return `/auth?error=${encodeURIComponent(err.message)}`;
            console.error("[AUTH] sinkron OAuth gagal:", err?.message);
            user.id = `${account.provider}:${account.providerAccountId}`;
            user.role = "user";
          }
        }
        return true;
      },

      async jwt({ token, user, account, trigger }) {
        if (user) {
          token.isNewSignIn = true;
          token.isGuest = Boolean(user.isGuest);
          token.id = user.id;
          token.email = user.email ?? null;
          token.name = user.name;
          token.picture = safePicture(user.image);
          token.role = user.role || (user.isGuest ? "guest" : "user");
          token.provider = user.isGuest
            ? "guest"
            : account?.provider === "signup"
              ? "credentials"
              : account?.provider || "credentials";
          token.apiToken = user.apiToken || (user.isGuest ? undefined : usr.mint(user.id));
          token.syncedAt = Date.now();
          return token;
        }

        token.isNewSignIn = false;

        const stale = !token.syncedAt || Date.now() - token.syncedAt > SYNC_EVERY_MS;
        if (!token.isGuest && token.id && (trigger === "update" || stale)) {
          try {
            const doc = await usr.byId(token.id);
            if (doc) {
              token.name = doc.name || token.name;
              token.email = doc.email ?? token.email;
              token.picture = safePicture(doc.image);
              token.role = doc.role || "user";
            } else if (/^[a-f0-9]{24}$/i.test(String(token.id))) {
              token.revoked = true;
            }
            token.syncedAt = Date.now();
          } catch {}
        }
        return token;
      },

      async session({ session, token }) {
        if (token?.revoked) return { ...session, user: undefined, expires: new Date(0).toISOString() };
        if (token && session.user) {
          session.user.id = token.id;
          session.user.email = token.email ?? null;
          session.user.name = token.name;
          session.user.image = token.picture || null;
          session.user.role = token.role || "user";
          session.user.isGuest = Boolean(token.isGuest);
          session.user.isNewSignIn = Boolean(token.isNewSignIn);
          session.user.apiToken = token.apiToken;
          session.user.provider = token.provider || (token.isGuest ? "guest" : "credentials");
        }
        return session;
      },
    },

    pages: {
      signIn: "/auth",
      signOut: "/auth",
      error: "/auth",
    },

    secret: cfg.JWT_SECRET,
    debug: false,
  };
}

const authOptions = createAuthOptions();

export { SESSION_MAX_AGE, safePicture, createAuthOptions, authOptions };
