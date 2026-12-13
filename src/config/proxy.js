/** Daftar proxy CORS bersama; `cors` dan `url` hanya berbeda pada proxy khususnya. */
const shared = [
  { name: "prox", url: "https://prox.26bruunjorl.workers.dev/" },
  { name: "wave", url: "https://plain-wave-6f5f.apis1.workers.dev/" },
  { name: "hill", url: "https://young-hill-815e.apis3.workers.dev/" },
  { name: "icy", url: "https://icy-morning-72e2.apis2.workers.dev/" },
  { name: "fazri", url: "https://cors.fazri.workers.dev/" },
  { name: "spring", url: "https://spring-night-57a1.3540746063.workers.dev/" },
  { name: "sizable", url: "https://cors.sizable.workers.dev/" },
  { name: "jiashu", url: "https://jiashu.1win.eu.org/" },
];

const corsOnly = [
  { name: "artemisandros", url: "https://cors.artemisandros.workers.dev/?" },
  { name: "r2d2", url: "https://cors.r2d2.to/?" },
];

const urlOnly = [
  { name: "caliph", url: "https://cors.caliph.my.id/" },
  { name: "seep", url: "https://seep.eu.org/" },
  { name: "codefrau", url: "https://cors.codefrau.workers.dev/" },
];

/** Buat pemilih proxy acak; `pick(["fazri"])` membatasi ke nama tertentu. */
function make(list) {
  const rnd = (a) => a[Math.floor(Math.random() * a.length)].url;
  const pick = (names) => {
    const f = Array.isArray(names) ? list.filter((p) => names.includes(p.name)) : [];
    return rnd(f.length ? f : list);
  };
  pick.toString = () => rnd(list);
  return { url: pick };
}

// Urutan lama dipertahankan: proxy khusus di depan, lalu proxy bersama.
const cors = make([...corsOnly, ...shared]);
const url = make([...urlOnly, ...shared]);

export { cors, url };
