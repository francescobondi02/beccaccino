import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Check, Download, Pause, Play, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import {
  INSTALL_FRAMES,
  INSTALL_STEPS,
  OPEN_INSTALL_GUIDE_EVENT,
  detectMacBrowser,
  detectPlatform,
  flowOf,
  hasSeenInstallGuide,
  isFirefoxDesktop,
  isInstalledApp,
  markInstallGuideSeen,
  type InstallPlatform,
  type MacBrowser,
} from "@/lib/installGuide";
import BrowserMockup from "@/components/install/BrowserMockup";
import PhoneMockup from "@/components/install/PhoneMockup";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const SHOW_DELAY_MS = 1400;
const FRAME_MS = 3200;
const LAST_FRAME_MS = 4600;
const PERKS = ["Schermo intero", "Avviso quando tocca a te", "Gratis, senza store"];
const PLATFORMS: { id: InstallPlatform; label: string }[] = [
  { id: "ios", label: "iPhone" },
  { id: "android", label: "Android" },
  { id: "windows", label: "Windows" },
  { id: "mac", label: "macOS" },
];
const MAC_BROWSERS: { id: MacBrowser; label: string }[] = [
  { id: "safari", label: "Safari" },
  { id: "chromium", label: "Chrome o Edge" },
];

// A 12-point burst for the sticker, drawn as an SVG polygon.
const BURST = Array.from({ length: 24 }, (_, index) => {
  const radius = index % 2 === 0 ? 50 : 38;
  const angle = (index * Math.PI) / 12;
  return `${(50 + radius * Math.sin(angle)).toFixed(1)},${(50 - radius * Math.cos(angle)).toFixed(1)}`;
}).join(" ");

export default function InstallGuide() {
  const { pathname } = useLocation();
  const reducedMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState<InstallPlatform>(() => detectPlatform(navigator));
  const [macBrowser, setMacBrowser] = useState<MacBrowser>(() => detectMacBrowser(navigator.userAgent));
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [busy, setBusy] = useState(false);
  const opened = useRef(false);
  const sheet = useRef<HTMLDivElement>(null);

  const flow = flowOf(platform, macBrowser);
  const steps = INSTALL_STEPS[flow];
  const frames = INSTALL_FRAMES[flow];
  const noInstallHere = isFirefoxDesktop(navigator.userAgent) && (platform === "windows" || platform === "mac");
  const activeStep = Math.min(frame, steps.length - 1);
  const running = open && playing && !reducedMotion;

  const show = useCallback(() => {
    if (isInstalledApp()) return;
    setFrame(0);
    setOpen(true);
  }, []);

  const close = useCallback(() => {
    markInstallGuideSeen();
    setOpen(false);
  }, []);

  // First visit: a short moment after the landing page appears. Automated browsers never get it.
  useEffect(() => {
    if (opened.current || pathname !== "/" || navigator.webdriver || hasSeenInstallGuide() || isInstalledApp()) return;
    const timer = window.setTimeout(() => { opened.current = true; show(); }, SHOW_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [pathname, show]);

  useEffect(() => {
    const capture = (event: Event) => {
      if (!("prompt" in event) || !("userChoice" in event)) return;
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
    };
    const installed = () => { setInstallEvent(null); close(); };
    window.addEventListener(OPEN_INSTALL_GUIDE_EVENT, show);
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener(OPEN_INSTALL_GUIDE_EVENT, show);
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", installed);
    };
  }, [show, close]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(
      () => setFrame((current) => (current + 1) % frames),
      frame === frames - 1 ? LAST_FRAME_MS : FRAME_MS,
    );
    return () => window.clearTimeout(timer);
  }, [running, frame, frames]);

  const installNow = async () => {
    if (!installEvent) return;
    setBusy(true);
    try {
      await installEvent.prompt();
      await installEvent.userChoice;
      setInstallEvent(null);
      close();
    } catch (error) {
      console.error("Unable to install BECCA:", error);
    } finally {
      setBusy(false);
    }
  };

  const choosePlatform = (next: InstallPlatform) => {
    setPlatform(next);
    setFrame(0);
  };

  const chooseMacBrowser = (next: MacBrowser) => {
    setMacBrowser(next);
    setFrame(0);
  };

  const stepMs = useMemo(() => `${frame === frames - 1 ? LAST_FRAME_MS : FRAME_MS}ms`, [frame, frames]);
  const phone = flow === "ios" || flow === "android";

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) close(); }}>
      <DialogContent
        ref={sheet}
        className="install-sheet max-w-none gap-0 p-0"
        data-testid="install-guide"
        onOpenAutoFocus={(event) => { event.preventDefault(); sheet.current?.focus(); }}
      >
        <div className="install-copy">
          <p className="install-eyebrow"><Sparkles aria-hidden="true" /> BECCA IN TASCA</p>
          <DialogTitle className="install-title">
            PORTA BECCA <span>SULLA TUA HOME.</span>
          </DialogTitle>
          <DialogDescription className="install-lead">
            Un'icona, zero download dallo store. Apri il tavolo in un lampo, a schermo intero.
          </DialogDescription>
          <ul className="install-perks" aria-label="Vantaggi">
            {PERKS.map((perk) => <li key={perk}><Check aria-hidden="true" />{perk}</li>)}
          </ul>

          <div className="install-tabs" role="group" aria-label="Il tuo dispositivo">
            {PLATFORMS.map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={platform === id} onClick={() => choosePlatform(id)}>{label}</button>
            ))}
          </div>
          {platform === "mac" && (
            <div className="install-tabs install-tabs--sub" role="group" aria-label="Il tuo browser">
              {MAC_BROWSERS.map(({ id, label }) => (
                <button key={id} type="button" aria-pressed={macBrowser === id} onClick={() => chooseMacBrowser(id)}>{label}</button>
              ))}
            </div>
          )}
          {noInstallHere && <p className="install-note" role="note">Firefox non permette di installare le app: apri BECCA in Chrome, Edge o Safari.</p>}

          <ol className="install-steps" style={{ "--step-ms": stepMs } as React.CSSProperties}>
            {steps.map((step, index) => {
              const state = index < activeStep ? "done" : index === activeStep ? "active" : "next";
              return (
                <li key={`${flow}-${step.title}`} data-state={state}>
                  <button type="button" aria-current={state === "active" ? "step" : undefined} onClick={() => setFrame(index)}>
                    <span className="install-step-num">{state === "done" ? <Check aria-hidden="true" /> : index + 1}</span>
                    <span className="install-step-body">
                      <b>{step.title}</b>
                      <span className="install-step-text"><span>{step.text}</span></span>
                    </span>
                    {state === "active" && running && frame < frames && <i key={frame} className="install-step-progress" aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
          </ol>

          <div className="install-actions">
            {installEvent ? (
              <>
                <button type="button" className="install-primary" disabled={busy} onClick={() => void installNow()}>
                  <Download aria-hidden="true" /> Installa ora
                </button>
                <button type="button" className="install-later" onClick={close}>Più tardi</button>
              </>
            ) : (
              <>
                <button type="button" className="install-primary" onClick={close}>Ho capito</button>
                <span className="install-hint">Rivedi la guida dal menu del profilo.</span>
              </>
            )}
          </div>
        </div>

        <div className="install-stage">
          <span className="install-blob" data-tone="pink" aria-hidden="true" />
          <span className="install-blob" data-tone="lime" aria-hidden="true" />
          {phone ? <PhoneMockup platform={flow} frame={frame} /> : <BrowserMockup flow={flow} frame={frame} />}
          <span className="install-sticker install-sticker--pink" aria-hidden="true">NIENTE STORE.<br />SOLO GIOCO.</span>
          <svg className="install-burst" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
            <polygon points={BURST} />
            <text x="50" y="46" textAnchor="middle">GRATIS</text>
            <text x="50" y="62" textAnchor="middle">PER SEMPRE</text>
          </svg>
          {!reducedMotion && (
            <button type="button" className="install-pause" aria-label={playing ? "Metti in pausa l'animazione" : "Riprendi l'animazione"} onClick={() => setPlaying((value) => !value)}>
              {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
