import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  EllipsisVertical,
  Lock,
  Minus,
  MonitorDown,
  PanelLeft,
  Plus,
  Puzzle,
  RotateCw,
  Share,
  Square,
  X,
} from "lucide-react";
import BeccaMark from "@/components/BeccaMark";
import type { InstallFlow } from "@/lib/installGuide";

// Sizes are in em: the stage sets the font size, so the whole window scales with it.
const host = () => (typeof window === "undefined" ? "becca" : window.location.host);
const cx = (...names: (string | false)[]) => names.filter(Boolean).join(" ");
type Os = "windows" | "mac";

function Lights() {
  return <span className="w-lights" aria-hidden="true"><i /><i /><i /></span>;
}

function Controls() {
  return <span className="w-controls" aria-hidden="true"><Minus /><Square /><X /></span>;
}

function DesktopSite() {
  return (
    <div className="w-site">
      <div className="w-site-copy">
        <div className="s-brand"><BeccaMark size={40} /><b>BECCA</b></div>
        <p className="s-kicker">BECCACCINO <em>ONLINE</em></p>
        <h4 className="s-hero">NON È <i>SOLO</i> <span>FORTUNA.</span></h4>
        <span className="s-cta">FAMMI GIOCARE</span>
      </div>
      <div className="s-art"><span /><span /><span /></div>
    </div>
  );
}

function ChromiumBar({ os, highlight }: { os: Os; highlight: "url" | "install" | null }) {
  return (
    <div className="w-chrome">
      <div className="w-tabstrip">
        {os === "mac" && <Lights />}
        <span className="w-tab"><BeccaMark size={16} />BECCA</span>
        <Plus className="w-plus" />
        {os === "windows" && <Controls />}
      </div>
      <div className="w-toolbar">
        <ChevronLeft /><ChevronRight /><RotateCw />
        <div className={cx("w-url", highlight === "url" && "hl")}>
          <Lock /><b>{host()}</b>
          <span className={cx("w-install", highlight === "install" && "hl")}><MonitorDown /></span>
        </div>
        <Puzzle /><EllipsisVertical />
      </div>
    </div>
  );
}

function SafariBar({ highlight }: { highlight: "url" | "share" }) {
  return (
    <div className="w-safari">
      <Lights /><PanelLeft /><ChevronLeft /><ChevronRight />
      <div className={cx("w-url", "w-url--center", highlight === "url" && "hl")}><Lock /><b>{host()}</b><RotateCw /></div>
      <span className={cx("w-share", highlight === "share" && "hl")}><Share /></span>
      <Plus />
    </div>
  );
}

function AppIcon() {
  return <span className="s-appicon"><BeccaMark size={40} /></span>;
}

function Window({ children }: { children: React.ReactNode }) {
  return <div className="w-window">{children}</div>;
}

function InstallPopup() {
  return (
    <div className="w-pop">
      <div className="w-pop-head"><AppIcon /><span><b>Installare BECCA?</b><small>{host()}</small></span></div>
      <div className="w-pop-actions"><span>Annulla</span><span className="hl">Installa</span></div>
    </div>
  );
}

function ShareMenu() {
  return (
    <ul className="w-menu">
      <li>Aggiungi a Elenco lettura</li>
      <li>Aggiungi ai preferiti</li>
      <li className="hl">Aggiungi al Dock…</li>
      <li>Mail</li>
      <li>Messaggi</li>
    </ul>
  );
}

function DockDialog() {
  return (
    <>
      <div className="s-dim" />
      <div className="w-dialog">
        <b>Aggiungi al Dock</b>
        <div className="w-dialog-card"><AppIcon /><span><b>BECCA</b><small>{host()}</small></span></div>
        <div className="w-pop-actions"><span>Annulla</span><span className="hl">Aggiungi</span></div>
      </div>
    </>
  );
}

function Desktop({ os }: { os: Os }) {
  return (
    <div className="w-desk" data-os={os}>
      <div className="w-app">
        <div className="w-app-title">{os === "mac" && <Lights />}<b>BECCA</b>{os === "windows" && <Controls />}</div>
        <DesktopSite />
      </div>
      <span className="w-done">Pronta!</span>
      <div className="w-dock">
        {Array.from({ length: 4 }, (_, index) => <span key={index} className="s-app" data-n={index} />)}
        <span className="s-app-new w-dock-new"><AppIcon /></span>
        {Array.from({ length: 2 }, (_, index) => <span key={index + 4} className="s-app" data-n={index + 4} />)}
      </div>
    </div>
  );
}

const chromium = (os: Os) => [
  () => <Window><ChromiumBar os={os} highlight="url" /><DesktopSite /></Window>,
  () => <Window><ChromiumBar os={os} highlight="install" /><DesktopSite /></Window>,
  () => <Window><ChromiumBar os={os} highlight={null} /><DesktopSite /><InstallPopup /></Window>,
  () => <Desktop os={os} />,
];

const SCENES: Record<Exclude<InstallFlow, "ios" | "android">, (() => React.ReactElement)[]> = {
  windows: chromium("windows"),
  "mac-chromium": chromium("mac"),
  "mac-safari": [
    () => <Window><SafariBar highlight="url" /><DesktopSite /></Window>,
    () => <Window><SafariBar highlight="share" /><DesktopSite /></Window>,
    () => <Window><SafariBar highlight="share" /><DesktopSite /><ShareMenu /></Window>,
    () => <Window><SafariBar highlight="share" /><DesktopSite /><DockDialog /></Window>,
    () => <Desktop os="mac" />,
  ],
};

export default function BrowserMockup({ flow, frame }: { flow: Exclude<InstallFlow, "ios" | "android">; frame: number }) {
  const scenes = SCENES[flow];
  const Scene = scenes[Math.min(frame, scenes.length - 1)];
  return (
    <div className="install-win" data-os={flow === "windows" ? "windows" : "mac"} data-browser={flow === "mac-safari" ? "safari" : "chromium"} aria-hidden="true">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${flow}-${frame}`}
          className="scene"
          initial={{ opacity: 0, scale: 0.985 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
        >
          <Scene />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
