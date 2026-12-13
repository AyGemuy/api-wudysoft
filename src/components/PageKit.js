import { useCallback } from "react";
import { toast } from "@/lib/toast";
import { Reveal, TextReveal } from "@/components/motion/index";
import s from "@/styles/pagekit.module.css";

/** Kepala halaman seragam: badge kecil, judul beranimasi, dan deskripsi. */
function PageHead({ Icon, badge, title, desc }) {
  return (
    <header className="pg-head">
      <Reveal variant="down">
        <div className="badge ok" style={{ marginBottom: 8, display: "inline-flex", alignItems: "center", gap: 6 }}>
          {Icon && <Icon size={14} color="var(--a2)" />} <span>{badge}</span>
        </div>
      </Reveal>
      <h1>
        <TextReveal as="span" text={title} by="word" />
      </h1>
      {desc && (
        <Reveal as="p" variant="blur" delay={0.15}>
          {desc}
        </Reveal>
      )}
    </header>
  );
}

/**
 * Toast global bertema: `const [toast, flash] = useToast();` — tetap kompatibel (`{toast}` kini null),
 * pesan tampil lewat <ToastHost /> di _app.js. flash(pesan, 'ok' | 'err' | 'warn' | 'info').
 */
function useToast() {
  const flash = useCallback((m, type = "ok", opts) => toast(m, type, opts), []);
  return [null, flash];
}

export { s as kit, PageHead, useToast };
