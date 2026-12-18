import { useCallback } from "react";
import { useRouter } from "next/router";
import dynamic from "next/dynamic";
import { Gamepad2, Grid3x3, Crown, Spade, Sparkles, Dices, ImageIcon, Loader2 } from "lucide-react";
import Seo from "@/components/Seo";
import Tabs from "@/components/Tabs";
import { kit as s } from "@/components/PageKit";
import GlassCarousel from "@/components/GlassCarousel";
import { useTheme } from "@/components/ThemeContext";

// Tiap game dimuat hanya saat tab-nya dibuka → halaman awal tetap ringan.
const Loading = () => (
  <div className="glass" style={{ display: "grid", placeItems: "center", padding: 48, borderRadius: "var(--radius)" }}>
    <Loader2 size={22} className="spin" />
  </div>
);
const load = (fn) => dynamic(fn, { ssr: false, loading: Loading });

const GAMES = [
  { id: "tictactoe", label: "Tic-Tac-Toe", Icon: Grid3x3, Comp: load(() => import("@/components/games/tictactoe")) },
  { id: "chess", label: "Catur", Icon: Crown, Comp: load(() => import("@/components/games/chess")) },
  { id: "blackjack", label: "Blackjack", Icon: Spade, Comp: load(() => import("@/components/games/blackjack")) },
  { id: "akinator", label: "Akinator", Icon: Sparkles, Comp: load(() => import("@/components/games/akinator")) },
  { id: "ludo", label: "Ludo", Icon: Dices, Comp: load(() => import("@/components/games/ludo")) },
  {
    id: "tebak-gambar",
    label: "Tebak Gambar",
    Icon: ImageIcon,
    Comp: load(() => import("@/components/games/tebak-gambar")),
  },
];
const GAME_DESC = {
  tictactoe: "Tic-Tac-Toe klasik: kalahkan lawan dengan tiga tanda berurutan.",
  chess: "Catur lengkap dengan papan interaktif dan langkah legal.",
  blackjack: "Blackjack melawan bandar: capai 21 tanpa lewat.",
  akinator: "Akinator: pikirkan sebuah karakter dan biarkan ia menebaknya.",
  ludo: "Ludo seru untuk beberapa pemain: kocok dadu dan antar semua pion ke rumah.",
  "tebak-gambar": "Tebak Gambar: tebak jawaban dari petunjuk gambar secepat mungkin.",
};
const TABS = GAMES.map(({ id, label, Icon }) => ({ id, label, Icon }));

// SSR agar <Seo> memakai tab/game yang diminta pada HTML awal (crawler tidak menjalankan JS).
export async function getServerSideProps({ res }) {
  res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
  return { props: {} };
}

export default function GamesPage() {
  const router = useRouter();
  const { config } = useTheme();
  const g = typeof router.query.g === "string" ? router.query.g : "";
  const active = GAMES.find((x) => x.id === g) || GAMES[0];

  const pick = useCallback(
    (id) => {
      if (id === active.id) return;
      router.replace({ pathname: "/games", query: { g: id } }, undefined, { shallow: true, scroll: false });
    },
    [router, active.id]
  );

  const Game = active.Comp;
  return (
    <>
      <Seo
        title={`Main ${active.label} online · Arena Game`}
        path={active.id === GAMES[0].id ? "/games" : `/games?g=${active.id}`}
        label={`GAMES · ${active.label.toUpperCase()}`}
        chips={`${active.label},Online,Gratis,Browser`}
        description={`${GAME_DESC[active.id]} Mainkan langsung di browser, tanpa instal. Tersedia juga Tic-Tac-Toe, Catur, Blackjack, Akinator, Ludo, dan Tebak Gambar.`}
      />
      <div className={s.page}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <Gamepad2 size={20} color="var(--a2)" />
          <h1 style={{ fontSize: "1.15rem" }}>Arena Game</h1>
          <span className="badge">24 JAM SESI</span>
        </div>
        {config?.gameView === "carousel" ? (
          <GlassCarousel items={TABS} value={active.id} onChange={pick} label="Pilih game" />
        ) : (
          <Tabs tabs={TABS} value={active.id} onChange={pick} label="Pilih game" />
        )}
        <div key={active.id} role="tabpanel">
          <Game />
        </div>
      </div>
    </>
  );
}
