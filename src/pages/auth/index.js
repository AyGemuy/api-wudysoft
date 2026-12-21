import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import { useSession, signIn, getProviders } from "next-auth/react";
import { motion, AnimatePresence } from "framer-motion";
import Seo from "@/components/Seo";
import { Icons } from "@/components/Icons";
import { PROVIDER_ICONS, PROVIDER_LABELS } from "@/components/ProviderIcons";
import MathCheck from "@/components/MathCheck";
import AuthHero, { AuthScene } from "@/components/AuthHero";
import { sound } from "@/lib/interactiveEffects";
import { safeNext } from "@/lib/safeNext";
import { hardGo, logout, goAfterLogin } from "@/lib/nav";
import { authErrorMessage, passwordStrength } from "@/lib/authErrors";
import { toast } from "@/lib/toast";

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;
const STRENGTH_LABEL = ["Terlalu lemah", "Lemah", "Cukup", "Kuat", "Sangat kuat"];

function pwProblem(pw) {
  if (pw.length < 8) return "Minimal 8 karakter";
  if (pw.length > 72) return "Maksimal 72 karakter";
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return "Harus ada huruf dan angka";
  return "";
}

export default function AuthPage() {
  const router = useRouter();
  const { data: session, status } = useSession();

  const [busy, setBusy] = useState(""); // '', 'form', 'guest', 'forgot', 'autologin', provider-id
  const setErr = (m) => {
    if (m) toast.err(m);
  };
  const setInfo = (m) => {
    if (m) toast.ok(m);
  };
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [cap, setCap] = useState({ token: "", answer: "" });
  const [capKey, setCapKey] = useState(0);
  const [providers, setProviders] = useState([]);
  const [recovered, setRecovered] = useState(null);
  const [copiedPw, setCopiedPw] = useState(false);

  const nextUrl = safeNext(router.query.next, "/");
  const mode = router.query.mode === "signup" ? "signup" : router.query.mode === "forgot" ? "forgot" : "signin";
  const isSignup = mode === "signup";
  const isForgot = mode === "forgot";

  useEffect(() => {
    if (!router.isReady) return;
    if (router.query.error) setErr(authErrorMessage(router.query.error));
    else if (router.query.member) setErr("Halaman ini hanya untuk akun terdaftar. Masuk atau daftar dulu.");
  }, [router.isReady, router.query.error, router.query.member]);

  useEffect(() => {
    if (!router.isReady) return;
    if (status !== "authenticated" || !session?.user) return;
    // tamu yang ditolak halaman khusus akun terdaftar tidak boleh dilempar balik (itu yang membuat loop)
    if (session.user.isGuest && router.query.member) return;
    hardGo(nextUrl);
  }, [router.isReady, status, session, nextUrl, router.query.member]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    getProviders()
      .then((p) => setProviders(Object.values(p || {}).filter((x) => x.type === "oauth")))
      .catch(() => setProviders([]));
  }, []);

  const switchMode = (m) => {
    if (m === mode) return;
    sound.playClick();
    setConfirm("");
    setRecovered(null);
    setCopiedPw(false);
    const query = { ...router.query };
    if (m === "signup" || m === "forgot") query.mode = m;
    else delete query.mode;
    delete query.error;
    router.replace({ pathname: "/auth", query }, undefined, { shallow: true });
  };

  const strength = useMemo(() => passwordStrength(password), [password]);

  const problems = useMemo(() => {
    const p = {};
    if (email && !EMAIL_RE.test(email.trim())) p.email = "Format email tidak valid";
    if (isSignup && password) {
      const m = pwProblem(password);
      if (m) p.password = m;
    }
    if (isSignup && confirm && confirm !== password) p.confirm = "Password tidak sama";
    return p;
  }, [email, password, confirm, isSignup]);

  const canSubmit = isForgot
    ? EMAIL_RE.test(email.trim()) && cap.answer.length > 0
    : EMAIL_RE.test(email.trim()) &&
      password.length > 0 &&
      cap.answer.length > 0 &&
      (!isSignup || (!pwProblem(password) && confirm === password));

  const finish = (target) => goAfterLogin(target);
  const failed = (msg) => setErr(msg);

  const submit = async (e) => {
    e.preventDefault();
    if (!canSubmit || busy) return;
    sound.playClick();

    if (isForgot) {
      setBusy("forgot");
      setRecovered(null);
      setCopiedPw(false);
      try {
        const resp = await fetch("/api/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim(), captchaToken: cap.token, captchaAnswer: cap.answer }),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data?.ok) {
          failed(data?.message || "Gagal memulihkan password.");
          setBusy("");
          return;
        }
        setRecovered(data);
        setPassword(data.password || "");
        setShowPw(true);
        setInfo(data.message || "Password berhasil ditampilkan.");
        setBusy("");
      } catch {
        failed("Gagal menghubungi server. Periksa koneksi lalu coba lagi.");
        setBusy("");
      }
      return;
    }

    setBusy("form");
    try {
      const res = await signIn(isSignup ? "signup" : "credentials", {
        redirect: false,
        callbackUrl: nextUrl,
        email: email.trim(),
        password,
        captchaToken: cap.token,
        captchaAnswer: cap.answer,
        ...(isSignup ? { name: name.trim() } : {}),
      });
      if (res?.error) {
        failed(authErrorMessage(res.error));
        setCapKey((k) => k + 1);
        setBusy("");
        return;
      }
      setInfo(isSignup ? "Akun dibuat! Mengalihkan…" : "Berhasil masuk. Mengalihkan…");
      finish(nextUrl);
    } catch {
      failed("Gagal menghubungi server. Periksa koneksi lalu coba lagi.");
      setBusy("");
    }
  };

  const copyRecoveredPassword = async () => {
    if (!recovered?.password) return;
    sound.playClick();
    try {
      await navigator.clipboard.writeText(recovered.password);
      setCopiedPw(true);
      setInfo("Password disalin ke clipboard.");
      setTimeout(() => setCopiedPw(false), 2000);
    } catch {
      failed("Tidak bisa menyalin otomatis. Salin manual dari kotak password.");
    }
  };

  const loginWithRecovered = () => {
    if (!recovered?.email || !recovered?.password || busy) return;
    sound.playClick();
    setEmail(recovered.email);
    setPassword(recovered.password);
    setShowPw(true);
    switchMode("signin");
    setInfo("Data terisi. Jawab soal verifikasi lalu tekan Masuk.");
  };

  const guest = async () => {
    if (busy) return;
    if (!cap.answer) return failed("Jawab soal verifikasi matematika dulu.");
    sound.playClick();
    setBusy("guest");
    try {
      const res = await signIn("guest", {
        redirect: false,
        callbackUrl: nextUrl,
        captchaToken: cap.token,
        captchaAnswer: cap.answer,
      });
      if (res?.error) {
        failed(authErrorMessage(res.error));
        setCapKey((k) => k + 1);
        setBusy("");
      } else finish(nextUrl);
    } catch {
      failed("Terjadi gangguan saat membuat sesi tamu.");
      setBusy("");
    }
  };

  const oauth = (id) => {
    if (busy) return;
    sound.playClick();
    setBusy(id);
    const bridgeUrl = `/api/auth/oauth-bridge?action=start&provider=${encodeURIComponent(id)}&next=${encodeURIComponent(nextUrl)}`;
    window.location.assign(bridgeUrl);
  };

  if (status === "loading") {
    return (
      <div className="center">
        <div className="badge">Memeriksa sesi…</div>
      </div>
    );
  }

  if (session?.user && !(session.user.isGuest && router.query.member)) {
    return (
      <>
        <Seo title="Sesi Aktif" path="/auth" label="AKUN" description="Anda sudah masuk ke Wudysoft." noindex />
        <div className="center">
          <motion.div
            className="glass auth-card text-center"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
          >
            <AuthHero mode="active" />
            <div className="badge ok" style={{ margin: "4px auto 10px" }}>
              SESSION ACTIVE
            </div>
            <h3>{session.user.name}</h3>
            <p
              style={{
                fontSize: "0.8rem",
                fontFamily: "var(--font-mono)",
                color: "var(--muted)",
                wordBreak: "break-all",
              }}
            >
              {session.user.email || "Sesi tamu"}
            </p>
            <div style={{ display: "grid", gap: 10, marginTop: 16 }}>
              <button className="btn primary full" onClick={() => hardGo(nextUrl)}>
                <span>Masuk ke Dashboard</span>
                <Icons.ArrowRight size={16} />
              </button>
              <button className="btn full" style={{ color: "var(--err)" }} onClick={() => logout("/auth")}>
                <Icons.LogOut size={16} /> Ganti Akun / Logout
              </button>
            </div>
          </motion.div>
        </div>
      </>
    );
  }

  return (
    <>
      <Seo
        title={isForgot ? "Lupa Password" : isSignup ? "Daftar Akun" : "Masuk"}
        path="/auth"
        label="AKUN"
        description={
          isForgot
            ? "Pulihkan dan tampilkan password akun credential Wudysoft Anda."
            : isSignup
              ? "Buat akun Wudysoft dengan email atau GitHub/Google. Password disimpan terenkripsi."
              : "Masuk ke Wudysoft dengan email & password, GitHub, Google, atau sesi tamu instan."
        }
        noindex
      />
      <div className="center">
        <AuthScene>
          <motion.div className="glass auth-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
            <div style={{ textAlign: "center", marginBottom: 4 }}>
              <AuthHero mode={isForgot ? "forgot" : isSignup ? "signup" : "signin"} />
              <h2>{isForgot ? "Lupa Password" : isSignup ? "Buat Akun Baru" : "Otorisasi Akses"}</h2>
              <p style={{ fontSize: "0.8rem" }}>
                {isForgot
                  ? "Masukkan email akun credential Anda untuk langsung menampilkan password."
                  : isSignup
                    ? "Daftar dengan email, atau lanjutkan dengan GitHub / Google."
                    : "Masuk ke cluster API atau via OAuth."}
              </p>
            </div>

            {!isForgot && (
              <div className="auth-tabs" role="tablist">
                {[
                  { id: "signin", label: "Masuk" },
                  { id: "signup", label: "Daftar" },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={mode === t.id}
                    className={`auth-tab ${mode === t.id ? "active" : ""}`}
                    onClick={() => switchMode(t.id)}
                  >
                    {mode === t.id && (
                      <motion.span
                        layoutId="authTab"
                        className="auth-tab-bg"
                        transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      />
                    )}
                    <span className="auth-tab-label">{t.label}</span>
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={submit} noValidate style={{ display: "grid", gap: 12 }}>
              <AnimatePresence initial={false}>
                {isSignup && (
                  <motion.div
                    key="name"
                    className="field"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    style={{ overflow: "hidden" }}
                  >
                    <label htmlFor="a-name" className="lbl">
                      <Icons.User size={13} color="var(--a2)" /> Nama (opsional)
                    </label>
                    <input
                      id="a-name"
                      className="input"
                      autoComplete="name"
                      maxLength={32}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Nama tampilan"
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="field">
                <label htmlFor="a-email" className="lbl">
                  <Icons.Mail size={13} color="var(--a2)" /> Email
                </label>
                <input
                  id="a-email"
                  type="email"
                  name="email"
                  className="input"
                  autoComplete="email"
                  inputMode="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (recovered) setRecovered(null);
                  }}
                  placeholder="nama@mail.com"
                  aria-invalid={!!problems.email}
                />
                {problems.email && <small className="hint bad">{problems.email}</small>}
              </div>

              {!isForgot && (
                <div className="field">
                  <div className="lbl-row">
                    <label htmlFor="a-pass" className="lbl">
                      <Icons.Key size={13} color="var(--a2)" /> Password
                    </label>
                    {!isSignup && (
                      <button type="button" className="forgot-link" onClick={() => switchMode("forgot")}>
                        Lupa password?
                      </button>
                    )}
                  </div>
                  <div className="pw-wrap">
                    <input
                      id="a-pass"
                      type={showPw ? "text" : "password"}
                      name="password"
                      className="input"
                      autoComplete={isSignup ? "new-password" : "current-password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={isSignup ? "Min. 8 karakter, huruf & angka" : "••••••••"}
                      aria-invalid={!!problems.password}
                    />
                    <button
                      type="button"
                      className="pw-toggle"
                      onClick={() => setShowPw((v) => !v)}
                      aria-label={showPw ? "Sembunyikan password" : "Tampilkan password"}
                    >
                      {showPw ? "Sembunyi" : "Lihat"}
                    </button>
                  </div>
                  {isSignup && password && (
                    <div className="meter" aria-live="polite">
                      <div className="meter-bars">
                        {[1, 2, 3, 4].map((i) => (
                          <span key={i} className={i <= strength ? `on s${strength}` : ""} />
                        ))}
                      </div>
                      <small className={`hint ${problems.password ? "bad" : ""}`}>
                        {problems.password || STRENGTH_LABEL[strength]}
                      </small>
                    </div>
                  )}
                </div>
              )}

              <AnimatePresence initial={false}>
                {isSignup && (
                  <motion.div
                    key="confirm"
                    className="field"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    style={{ overflow: "hidden" }}
                  >
                    <label htmlFor="a-conf" className="lbl">
                      <Icons.ShieldCheck size={13} color="var(--a2)" /> Konfirmasi password
                    </label>
                    <input
                      id="a-conf"
                      type={showPw ? "text" : "password"}
                      className="input"
                      autoComplete="new-password"
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                      placeholder="Ulangi password"
                      aria-invalid={!!problems.confirm}
                    />
                    {problems.confirm && <small className="hint bad">{problems.confirm}</small>}
                  </motion.div>
                )}
              </AnimatePresence>

              <MathCheck
                onChange={setCap}
                reload={capKey + (isForgot ? 1000 : isSignup ? 2000 : 0)}
                disabled={!!busy}
              />

              <button
                type="submit"
                className="btn primary full"
                disabled={!canSubmit || !!busy}
                style={{ marginTop: 2 }}
              >
                {isForgot
                  ? busy === "forgot"
                    ? "Mencari password…"
                    : "Tampilkan Password"
                  : busy === "form"
                    ? "Memproses…"
                    : isSignup
                      ? "Daftar & Masuk"
                      : "Masuk dengan Akun"}{" "}
                <Icons.ArrowRight size={16} />
              </button>
            </form>

            {isForgot && recovered && (
              <motion.div
                className="pw-result"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                role="status"
                aria-live="polite"
              >
                <div className="pw-result-head">
                  <span className="badge ok">
                    {recovered.mode === "regenerated" ? "PASSWORD BARU AKTIF" : "PASSWORD DITEMUKAN"}
                  </span>
                  <span className="pw-result-email">{recovered.email}</span>
                </div>
                <div className="pw-result-box">
                  <code className="pw-result-val">{recovered.password}</code>
                  <button
                    type="button"
                    className="pw-copy-btn"
                    onClick={copyRecoveredPassword}
                    aria-label="Salin password"
                  >
                    {copiedPw ? <Icons.Check size={14} /> : <Icons.Copy size={14} />}
                    <span>{copiedPw ? "Disalin" : "Salin"}</span>
                  </button>
                </div>
                {recovered.message && <p className="pw-result-note">{recovered.message}</p>}
                <button type="button" className="btn primary full" disabled={!!busy} onClick={loginWithRecovered}>
                  {busy === "autologin" ? "Masuk…" : "Isi Form Masuk dengan Password Ini"}{" "}
                  <Icons.ArrowRight size={15} />
                </button>
              </motion.div>
            )}

            {isForgot ? (
              <p className="auth-foot" style={{ marginTop: 4 }}>
                <button type="button" className="link-btn" onClick={() => switchMode("signin")}>
                  Kembali ke Masuk
                </button>
                {" · "}
                <button type="button" className="link-btn" onClick={() => switchMode("signup")}>
                  Buat akun baru
                </button>
              </p>
            ) : (
              <>
                <div className="divider">
                  <span>atau lanjutkan dengan</span>
                </div>

                {providers.length > 0 && (
                  <div className="prov-grid" style={{ gridTemplateColumns: providers.length > 1 ? "1fr 1fr" : "1fr" }}>
                    {providers.map((p) => (
                      <button key={p.id} type="button" className="btn" disabled={!!busy} onClick={() => oauth(p.id)}>
                        {PROVIDER_ICONS[p.id] ? PROVIDER_ICONS[p.id](17) : <Icons.Key size={16} />}
                        <span>{busy === p.id ? "Mengalihkan…" : PROVIDER_LABELS[p.id] || p.name}</span>
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  className="btn full"
                  onClick={guest}
                  disabled={!!busy}
                  style={{ borderColor: "var(--a2)" }}
                >
                  <Icons.Zap size={16} color="var(--a2)" /> {busy === "guest" ? "Membuat sesi…" : "Masuk Instan (Tamu)"}
                </button>

                <p className="auth-foot">
                  {isSignup ? "Sudah punya akun?" : "Belum punya akun?"}{" "}
                  <button type="button" className="link-btn" onClick={() => switchMode(isSignup ? "signin" : "signup")}>
                    {isSignup ? "Masuk" : "Daftar gratis"}
                  </button>
                  {" · "}
                  <Link
                    href={`/auth/guest${router.query.next ? `?next=${encodeURIComponent(nextUrl)}` : ""}`}
                    className="link-btn"
                  >
                    Tamu dengan nama
                  </Link>
                </p>
                {!isSignup && (
                  <p className="auth-foot" style={{ marginTop: -4 }}>
                    Mendaftar lewat GitHub/Google? Gunakan tombol provider di atas.
                  </p>
                )}
              </>
            )}
          </motion.div>
        </AuthScene>
      </div>

      <style jsx>{`
        .auth-tabs {
          display: flex;
          padding: 4px;
          gap: 4px;
          border-radius: var(--r-l);
          background: color-mix(in srgb, var(--bg1) 45%, transparent);
          border: 1px solid var(--border);
        }
        .auth-tab {
          position: relative;
          flex: 1;
          padding: 9px 0;
          border: none;
          background: transparent;
          border-radius: var(--r-l);
          color: var(--muted);
          font-family: var(--font-mono);
          font-size: 0.8rem;
          cursor: pointer;
          transition: color 0.2s;
        }
        .auth-tab.active {
          color: var(--on-accent);
        }
        :global(.auth-tab-bg) {
          position: absolute;
          inset: 0;
          border-radius: var(--r-l);
          background: linear-gradient(135deg, var(--a1), var(--a3));
          box-shadow: 0 4px 14px var(--border-glow);
        }
        .auth-tab-label {
          position: relative;
        }
        .lbl-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .lbl {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .forgot-link {
          background: none;
          border: none;
          padding: 0;
          color: var(--a2);
          font-family: var(--font-mono);
          font-size: 0.72rem;
          cursor: pointer;
          text-decoration: underline;
          text-underline-offset: 3px;
        }
        .pw-wrap {
          position: relative;
        }
        .pw-wrap :global(.input) {
          padding-right: 74px;
        }
        .pw-toggle {
          position: absolute;
          right: 8px;
          top: 50%;
          transform: translateY(-50%);
          padding: 5px 9px;
          border: none;
          border-radius: var(--r-s);
          background: color-mix(in srgb, var(--text) 8%, transparent);
          color: var(--muted);
          font-family: var(--font-mono);
          font-size: 0.68rem;
          cursor: pointer;
        }
        .pw-result {
          display: grid;
          gap: 10px;
          padding: 12px;
          border-radius: var(--r-l);
          border: 1px solid color-mix(in srgb, var(--ok) 45%, var(--border));
          background: color-mix(in srgb, var(--ok) 10%, var(--bg1));
        }
        .pw-result-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          flex-wrap: wrap;
        }
        .pw-result-email {
          font-size: 0.72rem;
          font-family: var(--font-mono);
          color: var(--muted);
          word-break: break-all;
        }
        .pw-result-box {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 10px 12px;
          border-radius: var(--r-m);
          border: 1px solid var(--border);
          background: color-mix(in srgb, var(--bg1) 70%, transparent);
        }
        .pw-result-val {
          font-family: var(--font-mono);
          font-size: 1rem;
          font-weight: 700;
          letter-spacing: 0.04em;
          color: var(--text);
          word-break: break-all;
          user-select: all;
        }
        .pw-copy-btn {
          flex-shrink: 0;
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 6px 10px;
          border-radius: var(--r-s);
          border: 1px solid var(--border);
          background: color-mix(in srgb, var(--text) 8%, transparent);
          color: var(--text);
          font-family: var(--font-mono);
          font-size: 0.72rem;
          cursor: pointer;
        }
        .pw-result-note {
          margin: 0;
          font-size: 0.74rem;
          color: var(--muted);
          line-height: 1.45;
        }
        .hint {
          display: block;
          margin-top: 4px;
          font-size: 0.72rem;
          font-family: var(--font-mono);
          color: var(--muted);
        }
        .hint.bad {
          color: var(--err);
        }
        .meter {
          margin-top: 6px;
        }
        .meter-bars {
          display: flex;
          gap: 4px;
        }
        .meter-bars span {
          flex: 1;
          height: 4px;
          border-radius: 4px;
          background: color-mix(in srgb, var(--text) 12%, transparent);
          transition: background 0.25s;
        }
        .meter-bars span.on.s1 {
          background: var(--err);
        }
        .meter-bars span.on.s2 {
          background: var(--warn);
        }
        .meter-bars span.on.s3 {
          background: #84cc16;
        }
        .meter-bars span.on.s4 {
          background: var(--ok);
        }
        .divider {
          display: flex;
          align-items: center;
          gap: 10px;
          color: var(--muted);
          font-size: 0.7rem;
          font-family: var(--font-mono);
        }
        .divider::before,
        .divider::after {
          content: "";
          flex: 1;
          height: 1px;
          background: var(--border);
        }
        .prov-grid {
          display: grid;
          gap: 8px;
        }
        .auth-foot {
          text-align: center;
          font-size: 0.78rem;
          color: var(--muted);
        }
        .link-btn {
          background: none;
          border: none;
          padding: 0;
          color: var(--a2);
          font: inherit;
          cursor: pointer;
          text-decoration: underline;
          text-underline-offset: 3px;
        }
        :global(.ok-alert) {
          background: color-mix(in srgb, var(--ok) 14%, transparent) !important;
          border-color: color-mix(in srgb, var(--ok) 40%, transparent) !important;
          color: var(--ok) !important;
        }
      `}</style>
    </>
  );
}
