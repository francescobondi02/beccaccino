import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Download, X } from "lucide-react";
import {
  INSTALL_GUIDE_SEEN_EVENT,
  hasSeenInstallGuide,
  hideInstallBubble,
  isInstallBubbleHidden,
  isInstalledApp,
  openInstallGuide,
} from "@/lib/installGuide";

// Only where nothing is being played: the table and the waiting room stay clear.
const PAGES = ["/", "/lobby"];

// A small reminder that shows once the first-visit guide has been closed.
export default function InstallBubble() {
  const { pathname } = useLocation();
  const [seen, setSeen] = useState(hasSeenInstallGuide);
  const [hidden, setHidden] = useState(isInstallBubbleHidden);

  useEffect(() => {
    const onSeen = () => setSeen(true);
    window.addEventListener(INSTALL_GUIDE_SEEN_EVENT, onSeen);
    return () => window.removeEventListener(INSTALL_GUIDE_SEEN_EVENT, onSeen);
  }, []);

  if (!seen || hidden || !PAGES.includes(pathname) || isInstalledApp()) return null;
  return (
    <div className="install-bubble" data-testid="install-bubble">
      <button type="button" className="install-bubble-go" aria-label="Installa BECCA sulla Home" title="Installa BECCA" onClick={openInstallGuide}>
        <Download aria-hidden="true" />
      </button>
      <button type="button" className="install-bubble-hide" aria-label="Nascondi il promemoria di installazione" onClick={() => { hideInstallBubble(); setHidden(true); }}>
        <X aria-hidden="true" />
      </button>
    </div>
  );
}
