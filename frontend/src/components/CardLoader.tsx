import { useEffect, useState, type CSSProperties } from "react";
import LandingCardArtwork from "@/components/lobby/LandingCardArtwork";

const CARDS = ["asso_denari", "tre_spade", "re_coppe", "cavallo_bastoni", "due_denari"] as const;
// A sleeping free-tier backend can take about a minute to answer.
const SLOW_AFTER_MS = 6000;

interface CardLoaderProps {
  label?: string;
}

export default function CardLoader({ label = "Carico il tavolo" }: CardLoaderProps) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="card-loader" role="status" aria-label={label}>
      <div className="card-loader-table" aria-hidden="true">
        <span className="card-loader-deck" />
        {CARDS.map((card, index) => (
          <span key={card} className="card-loader-card" style={{ "--i": index } as CSSProperties}>
            <LandingCardArtwork className="club-card" card={card} />
          </span>
        ))}
      </div>
      <p className="card-loader-label" aria-hidden="true">{label}…</p>
      <p className="card-loader-slow" data-visible={slow} aria-hidden={!slow}>
        Il server si sta svegliando. Ci vuole al massimo un minuto.
      </p>
    </div>
  );
}
