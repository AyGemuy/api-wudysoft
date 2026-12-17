/** Banner ilustrasi dari /assets/images/all-img (rasio terjaga, lazy, tanpa layout shift). */
const ART = {
  playground: { src: "/assets/images/all-img/image-1.png", w: 1096, h: 500, alt: "Bangun dan uji API lebih cepat" },
  compiler: { src: "/assets/images/all-img/image-2.png", w: 548, h: 250, alt: "Jalankan kode langsung" },
  chat: { src: "/assets/images/all-img/image-3.png", w: 1096, h: 500, alt: "Paste, bagikan, ngobrol realtime" },
};

function Banner({ name, max = 560, className = "", style }) {
  const a = ART[name];
  if (!a) return null;
  return (
    <img
      className={className}
      src={a.src}
      width={a.w}
      height={a.h}
      alt={a.alt}
      loading="lazy"
      decoding="async"
      draggable={false}
      style={{
        display: "block",
        width: "100%",
        maxWidth: max,
        height: "auto",
        borderRadius: "var(--r-l, 18px)",
        border: "1px solid var(--border)",
        boxShadow: "0 12px 34px color-mix(in srgb, var(--shadow-c, #000) 22%, transparent)",
        ...style,
      }}
    />
  );
}

export { Banner as default };
