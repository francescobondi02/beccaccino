import { Download } from "lucide-react";
import PhoneMockup from "@/components/install/PhoneMockup";
import { isInstalledApp, openInstallGuide } from "@/lib/installGuide";

// Profile page: the way back to the install guide, with a peek of the finished home screen.
export default function InstallCard() {
  if (isInstalledApp()) return null;
  return (
    <section className="install-card" aria-labelledby="install-card-title" data-testid="install-card">
      <div className="install-card-copy">
        <h3 id="install-card-title">BECCA sulla tua <span>Home.</span></h3>
        <p>Un tocco e il tavolo è aperto, a schermo intero. Gratis, senza passare dallo store.</p>
        <button type="button" className="install-primary" onClick={openInstallGuide}>
          <Download aria-hidden="true" /> Guarda come si fa
        </button>
      </div>
      <div className="install-card-phone" aria-hidden="true">
        <PhoneMockup platform="ios" frame={4} />
      </div>
    </section>
  );
}
