import { MotionConfig } from "framer-motion";
import { Link } from "react-router-dom";
import BeccaMark from "@/components/BeccaMark";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import CardsIcon from "@/components/CardsIcon";
import ArcadeHero from "./ArcadeHero";

export default function ArcadeLobby({ onPlay }: { onPlay: () => void }) {
  const motionStopped = useReducedMotion();

  return (
    <MotionConfig reducedMotion={motionStopped ? "always" : "user"}>
      <div className="arcade-lobby arcade-home">
        <a className="club-skip" href="#main-content">Vai al contenuto</a>
        <main id="main-content" tabIndex={-1}>
          <div className="club-preview arcade-live-hero" data-motion={motionStopped ? "off" : "on"}>
            <div className="club-main">
              <ArcadeHero onPlay={onPlay} motionStopped={motionStopped} />
            </div>
            <section className="club-bottom-note arcade-bottom-note">
              <span className="club-brand-symbol" aria-hidden="true"><BeccaMark size={64} /></span>
              <p>ESCI DALLA CHAT.<br /><em>ENTRA IN PARTITA.</em></p>
              <button className="club-button" onClick={onPlay}>FAMMI GIOCARE <CardsIcon size={22} /></button>
            </section>
          </div>
        </main>
        <footer className="club-footer"><span>BECCA <span>©</span> {new Date().getFullYear()}</span><span>IL BECCACCINO, DOVE VUOI TU.</span><Link to="/privacy">Privacy</Link></footer>
      </div>
    </MotionConfig>
  );
}
