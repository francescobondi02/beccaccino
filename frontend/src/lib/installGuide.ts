export const INSTALL_GUIDE_KEY = "becca.installGuide";
export const OPEN_INSTALL_GUIDE_EVENT = "becca:install-guide";
export const INSTALL_GUIDE_SEEN_EVENT = "becca:install-guide-seen";
export const INSTALL_BUBBLE_KEY = "becca.installBubble";

export type InstallPlatform = "ios" | "android" | "windows" | "mac";
export type MacBrowser = "safari" | "chromium";
// Chrome and Edge install the same way on Windows and Mac; Safari on Mac has its own flow.
export type InstallFlow = "ios" | "android" | "windows" | "mac-chromium" | "mac-safari";

export interface InstallStep {
  title: string;
  text: string;
}

const CHROMIUM_STEPS: InstallStep[] = [
  { title: "Apri BECCA in Chrome o Edge", text: "L'installazione funziona dai browser Chromium." },
  { title: "Clicca l'icona Installa", text: "Nella barra degli indirizzi, a destra: un monitor con una freccia." },
  { title: "Conferma con Installa", text: "BECCA si apre in una finestra tutta sua, con la sua icona." },
];

export const INSTALL_STEPS: Record<InstallFlow, InstallStep[]> = {
  ios: [
    { title: "Apri BECCA in Safari", text: "Se sei in un'altra app, tocca il link e scegli Apri in Safari." },
    { title: "Tocca Condividi", text: "È l'icona con la freccia verso l'alto, nella barra in basso." },
    { title: "Aggiungi alla schermata Home", text: "Scorri il menu verso l'alto e scegli questa voce." },
    { title: "Conferma con Aggiungi", text: "BECCA compare tra le tue app, pronta a partire." },
  ],
  android: [
    { title: "Apri il menu di Chrome", text: "Tocca i tre puntini in alto a destra." },
    { title: "Scegli Installa app", text: "Se non la vedi, cerca Aggiungi a schermata Home." },
    { title: "Conferma e gioca", text: "BECCA compare tra le tue app, a schermo intero." },
  ],
  windows: CHROMIUM_STEPS,
  "mac-chromium": CHROMIUM_STEPS,
  "mac-safari": [
    { title: "Apri BECCA in Safari", text: "Serve Safari 17 o successivo, su macOS Sonoma." },
    { title: "Clicca Condividi", text: "L'icona con la freccia, nella barra degli strumenti." },
    { title: "Scegli Aggiungi al Dock", text: "È nel menu che si apre." },
    { title: "Conferma con Aggiungi", text: "BECCA compare nel Dock, pronta a partire." },
  ],
};

// One scene per step, plus a final "done" scene that belongs to the last step.
export const INSTALL_FRAMES: Record<InstallFlow, number> = {
  ios: 5,
  android: 4,
  windows: 4,
  "mac-chromium": 4,
  "mac-safari": 5,
};

export const flowOf = (platform: InstallPlatform, macBrowser: MacBrowser): InstallFlow =>
  platform === "mac" ? `mac-${macBrowser}` : platform;

export function detectPlatform(
  nav: Pick<Navigator, "userAgent" | "platform" | "maxTouchPoints">,
): InstallPlatform {
  if (/iPhone|iPad|iPod/.test(nav.userAgent)) return "ios";
  // iPadOS reports itself as a Mac with a touch screen.
  if (nav.platform === "MacIntel" && nav.maxTouchPoints > 1) return "ios";
  if (/Android/.test(nav.userAgent)) return "android";
  if (/Macintosh|Mac OS X/.test(nav.userAgent)) return "mac";
  return "windows";
}

export const detectMacBrowser = (userAgent: string): MacBrowser =>
  /Chrome|Chromium|Edg|OPR/.test(userAgent) ? "chromium" : "safari";

// Firefox cannot install web apps on a computer.
export const isFirefoxDesktop = (userAgent: string): boolean =>
  /Firefox/.test(userAgent) && !/Android|iPhone|iPad|iPod/.test(userAgent);

export function isInstalledApp(): boolean {
  return Boolean(
    window.matchMedia?.("(display-mode: standalone)").matches ||
      ("standalone" in navigator && (navigator as Navigator & { standalone?: boolean }).standalone === true),
  );
}

export function hasSeenInstallGuide(): boolean {
  try {
    return localStorage.getItem(INSTALL_GUIDE_KEY) !== null;
  } catch {
    return true;
  }
}

export function markInstallGuideSeen(): void {
  try {
    localStorage.setItem(INSTALL_GUIDE_KEY, String(Date.now()));
    window.dispatchEvent(new Event(INSTALL_GUIDE_SEEN_EVENT));
  } catch {
    // Private mode: the guide may show again, which is harmless.
  }
}

export function openInstallGuide(): void {
  window.dispatchEvent(new Event(OPEN_INSTALL_GUIDE_EVENT));
}

export function isInstallBubbleHidden(): boolean {
  try {
    return localStorage.getItem(INSTALL_BUBBLE_KEY) !== null;
  } catch {
    return true;
  }
}

export function hideInstallBubble(): void {
  try {
    localStorage.setItem(INSTALL_BUBBLE_KEY, "hidden");
  } catch {
    // The bubble may come back next visit, which is harmless.
  }
}
