import { AnimatePresence, motion } from "framer-motion";
import {
  BatteryFull,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Copy,
  EllipsisVertical,
  Layers,
  Lock,
  RotateCw,
  Search,
  Share,
  SignalHigh,
  SquarePlus,
  Star,
  Wifi,
} from "lucide-react";
import BeccaMark from "@/components/BeccaMark";
type PhonePlatform = "ios" | "android";

// Sizes are in em: the stage sets the font size, so the whole phone scales with it.
const host = () => (typeof window === "undefined" ? "becca" : window.location.host);
const cx = (...names: (string | false)[]) => names.filter(Boolean).join(" ");

function StatusBar() {
  return (
    <div className="s-status" aria-hidden="true">
      <span>9:41</span>
      <span className="s-status-icons"><SignalHigh /><Wifi /><BatteryFull /></span>
    </div>
  );
}

function SitePage() {
  return (
    <div className="s-page">
      <div className="s-brand"><BeccaMark size={40} /><b>BECCA</b></div>
      <p className="s-kicker">BECCACCINO <em>ONLINE</em></p>
      <h4 className="s-hero">NON È <i>SOLO</i> <span>FORTUNA.</span></h4>
      <div className="s-art"><span /><span /><span /></div>
      <span className="s-cta">FAMMI GIOCARE</span>
    </div>
  );
}

function SafariBars({ highlight }: { highlight: "url" | "share" }) {
  return (
    <div className="s-safari">
      <div className={cx("s-url", highlight === "url" && "hl")}>
        <span className="s-aa">aA</span>
        <Lock /><b>{host()}</b><RotateCw />
      </div>
      <div className="s-tools">
        <ChevronLeft /><ChevronRight />
        <span className={cx("s-share", highlight === "share" && "hl")}><Share /></span>
        <BookOpen /><Layers />
      </div>
    </div>
  );
}

function AppIcon() {
  return <span className="s-appicon"><BeccaMark size={40} /></span>;
}

function ShareSheet() {
  return (
    <>
      <SitePage />
      <div className="s-dim" />
      <div className="s-sheet">
        <div className="s-sheet-head">
          <AppIcon />
          <span><b>BECCA</b><small>{host()}</small></span>
        </div>
        <ul className="s-actions">
          <li><span>Copia</span><Copy /></li>
          <li><span>Aggiungi ai preferiti</span><Star /></li>
          <li className="hl"><span>Aggiungi alla schermata Home</span><SquarePlus /></li>
          <li><span>Cerca nella pagina</span><Search /></li>
        </ul>
      </div>
    </>
  );
}

function AddToHome() {
  return (
    <div className="s-add">
      <div className="s-add-bar">
        <span>Annulla</span>
        <b>Aggiungi alla schermata Home</b>
        <span className="s-add-go hl">Aggiungi</span>
      </div>
      <div className="s-add-card">
        <AppIcon />
        <span><b>BECCA</b><small>{host()}</small></span>
      </div>
      <p>Un'icona verrà aggiunta alla schermata Home per aprire BECCA in un attimo.</p>
    </div>
  );
}

function HomeScreen() {
  return (
    <div className="s-home">
      <div className="s-grid">
        {Array.from({ length: 7 }, (_, index) => <span key={index} className="s-app" data-n={index} />)}
        <span className="s-app-new">
          <span className="s-sparks" aria-hidden="true">{Array.from({ length: 8 }, (_, index) => <i key={index} style={{ "--a": `${index * 45}deg` } as React.CSSProperties} />)}</span>
          <AppIcon />
          <em>BECCA</em>
        </span>
      </div>
      <span className="s-done">Pronta!</span>
      <div className="s-dock">{Array.from({ length: 4 }, (_, index) => <span key={index} className="s-app" data-n={index + 3} />)}</div>
    </div>
  );
}

function ChromePage({ menu }: { menu: boolean }) {
  return (
    <>
      <div className="a-top">
        <div className="a-url"><Lock /><b>{host()}</b></div>
        <span className="a-tabs">1</span>
        <span className={cx("a-more", !menu && "hl")}><EllipsisVertical /></span>
      </div>
      <div className="s-page a-page"><SitePage /></div>
      {menu && (
        <ul className="a-menu">
          <li>Nuova scheda</li>
          <li>Cronologia</li>
          <li>Download</li>
          <li className="hl">Installa app</li>
          <li>Condividi…</li>
        </ul>
      )}
    </>
  );
}

function InstallDialog() {
  return (
    <>
      <ChromePage menu={false} />
      <div className="s-dim" />
      <div className="a-dialog">
        <div className="a-dialog-head"><AppIcon /><span><b>Installare l'app?</b><small>{host()}</small></span></div>
        <div className="a-dialog-actions"><span>Annulla</span><span className="hl">Installa</span></div>
      </div>
    </>
  );
}

const IOS_SCENES = [
  () => <><SitePage /><SafariBars highlight="url" /></>,
  () => <><SitePage /><SafariBars highlight="share" /></>,
  () => <ShareSheet />,
  () => <AddToHome />,
  () => <HomeScreen />,
];

const ANDROID_SCENES = [
  () => <ChromePage menu={false} />,
  () => <ChromePage menu />,
  () => <InstallDialog />,
  () => <HomeScreen />,
];

export default function PhoneMockup({ platform, frame }: { platform: PhonePlatform; frame: number }) {
  const scenes = platform === "ios" ? IOS_SCENES : ANDROID_SCENES;
  const Scene = scenes[Math.min(frame, scenes.length - 1)];
  return (
    <div className="install-phone" data-platform={platform} aria-hidden="true">
      <span className="phone-btn" data-side="l1" /><span className="phone-btn" data-side="l2" />
      <span className="phone-btn" data-side="l3" /><span className="phone-btn" data-side="r1" />
      <div className="phone-body">
        <div className="phone-screen">
          <span className="phone-island" />
          <StatusBar />
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${platform}-${frame}`}
              className="scene"
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
            >
              <Scene />
            </motion.div>
          </AnimatePresence>
          <span className="phone-home-bar" />
        </div>
      </div>
    </div>
  );
}
