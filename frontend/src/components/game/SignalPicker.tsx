import { AnimatePresence, motion } from "framer-motion";
import type { Signal } from "@contract/cards";

type Choice = Signal | "none";

const OPTIONS: { value: Choice; label: string; hint: string }[] = [
  { value: "striscio", label: "Striscio", hint: "Inclusa la carta giocata, ho almeno 3 carte di questo seme" },
  { value: "busso", label: "Busso", hint: "Gioca la carta più alta di questo seme" },
  { value: "volo", label: "Volo", hint: "Non ho più carte di questo seme" },
  { value: "none", label: "Niente", hint: "Gioca la carta senza dire nulla" },
];

// The bubbles rise from below the hand, the middle two first, then the outer two.
const RISE_ORDER = [1, 0, 0, 1];
const WIDTH = 100;
const GAP = 8;

interface SignalPickerProps {
  open: boolean;
  // Choosing an option plays the selected card; null means no signal.
  onSelect: (signal: Signal | null) => void;
}

// Comic bubbles that bud out of the player's pill like liquid, after a card has been picked.
// The blobs sit in a "goo" filtered layer; the readable buttons live in a plain layer on top
// so text stays sharp.
export default function SignalPicker({ open, onSelect }: SignalPickerProps) {
  return (
    <AnimatePresence>
      {open && (
        <div className="signal-picker" role="group" aria-label="Vuoi dichiarare un segnale con questa carta?">
          <svg className="signal-picker-defs" aria-hidden="true" focusable="false">
            <defs>
              <filter id="signal-goo">
                <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="blur" />
                <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -9" result="goo" />
                <feComposite in="SourceGraphic" in2="goo" operator="atop" />
              </filter>
            </defs>
          </svg>
          <div className="signal-picker-goo" aria-hidden="true">
            {OPTIONS.map((option, index) => (
              <motion.span
                key={option.value}
                className="signal-picker-blob"
                data-signal={option.value}
                style={{ left: index * (WIDTH + GAP) }}
                initial={{ y: 56, scale: 0.35, opacity: 1 }}
                animate={{ y: 0, scale: 1, opacity: 0, transition: { type: "spring", stiffness: 170, damping: 14, delay: RISE_ORDER[index] * 0.06, opacity: { delay: 0.55 + RISE_ORDER[index] * 0.06, duration: 0.25 } } }}
                exit={{ y: 40, scale: 0.35, opacity: 1, transition: { duration: 0.2 } }}
              />
            ))}
          </div>
          {OPTIONS.map((option, index) => (
            <motion.button
              key={option.value}
              type="button"
              className="signal-picker-option"
              data-signal={option.value}
              data-testid={`signal-option-${option.value}`}
              title={option.hint}
              style={{ left: index * (WIDTH + GAP) }}
              onClick={() => onSelect(option.value === "none" ? null : option.value)}
              initial={{ opacity: 0, y: 44, scale: 0.7 }}
              animate={{ opacity: 1, y: 0, scale: 1, transition: { delay: 0.12 + RISE_ORDER[index] * 0.06, type: "spring", stiffness: 320, damping: 17 } }}
              exit={{ opacity: 0, y: 28, scale: 0.7, transition: { duration: 0.14 } }}
            >
              {option.label}
            </motion.button>
          ))}
        </div>
      )}
    </AnimatePresence>
  );
}
