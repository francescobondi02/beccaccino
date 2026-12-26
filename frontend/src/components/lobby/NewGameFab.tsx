import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { ArrowRight, Bot, Hash, Plus } from "lucide-react";
import { touchFeedback } from "@/lib/haptics";

interface NewGameFabProps {
  roomCode: string;
  onRoomCodeChange: (roomCode: string) => void;
  onCreateRoom: () => void;
  onPractice: () => void;
  onJoinByCode: () => void;
  disabled?: boolean;
}

// Up, up-left, left: an arc around the button, like the native app.
const ARC = [{ dx: 0, dy: -112 }, { dx: -79, dy: -79 }, { dx: -112, dy: 0 }] as const;
const TINTS = ["hsl(72 100% 63%)", "hsl(327 100% 73%)", "hsl(260 100% 75%)"] as const;
const SPRING = { type: "spring", stiffness: 240, damping: 15, mass: 0.85 } as const;
const CODE_WIDTH = 236;
const tint = (index: number) => ({ "--tint": TINTS[index] }) as CSSProperties;

// The pointer drags a specular highlight across the glass.
const track = (event: PointerEvent<HTMLElement>) => {
  const rect = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty("--mx", `${((event.clientX - rect.left) / rect.width) * 100}%`);
  event.currentTarget.style.setProperty("--my", `${((event.clientY - rect.top) / rect.height) * 100}%`);
};

// The native "+": liquid glass bubbles bud out of it on springs. Shown on landscape phones only (see phone.css).
export default function NewGameFab({ roomCode, onRoomCodeChange, onCreateRoom, onPractice, onJoinByCode, disabled = false }: NewGameFabProps) {
  const [open, setOpen] = useState(false);
  const [codeMode, setCodeMode] = useState(false);
  const codeInput = useRef<HTMLInputElement>(null);

  const close = () => { setOpen(false); setCodeMode(false); };
  const choose = (action: () => void) => () => { touchFeedback("play"); close(); action(); };
  const toggle = () => { touchFeedback(); if (open) close(); else setOpen(true); };

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  useEffect(() => { if (codeMode) codeInput.current?.focus(); }, [codeMode]);

  const leave = (index: number) => ({ x: 0, y: 0, scale: 0.2, rotate: -75, opacity: 0, transition: { duration: 0.18, delay: (ARC.length - 1 - index) * 0.03 } });
  const arrive = (index: number, wide: boolean) => ({
    x: ARC[index].dx, y: ARC[index].dy, rotate: 0,
    scale: codeMode && !wide ? 0.5 : 1, opacity: codeMode && !wide ? 0 : 1,
    width: wide && codeMode ? CODE_WIDTH : 56,
    transition: { ...SPRING, delay: codeMode ? 0 : index * 0.07 },
  });

  return (
    <MotionConfig reducedMotion="user">
      <div className="new-game-fab" data-open={open} data-code={codeMode}>
        <svg className="new-game-defs" aria-hidden="true" focusable="false">
          <defs>
            <filter id="fab-goo" filterUnits="userSpaceOnUse" x="-320" y="-320" width="640" height="640" colorInterpolationFilters="sRGB">
              <feGaussianBlur in="SourceGraphic" stdDeviation="9" result="blur" />
              <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -11" />
            </filter>
          </defs>
        </svg>

        <AnimatePresence>
          {open && (
            <motion.button
              type="button"
              className="new-game-scrim"
              aria-label="Chiudi"
              tabIndex={-1}
              onClick={close}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
            />
          )}
        </AnimatePresence>

        {/* The liquid: solid blobs in a gooey layer that stretch out of the plus, then melt away behind the glass. */}
        <div className="new-game-goo" aria-hidden="true">
          <span className="new-game-blob new-game-blob-fab" />
          <AnimatePresence>
            {open && ARC.map(({ dx, dy }, index) => (
              <motion.span
                key={index}
                className="new-game-blob"
                style={{ background: TINTS[index] }}
                initial={{ x: 0, y: 0, scale: 0.9, opacity: 1 }}
                animate={{
                  x: dx, y: dy, scale: 1, opacity: 0,
                  transition: { ...SPRING, delay: index * 0.07, opacity: { delay: 0.5 + index * 0.07, duration: 0.35 } },
                }}
                exit={{ x: 0, y: 0, scale: 0.9, opacity: 1, transition: { duration: 0.2, delay: (ARC.length - 1 - index) * 0.03 } }}
              />
            ))}
          </AnimatePresence>
        </div>

        <AnimatePresence>
          {open && (
            <>
              <motion.div className="new-game-bubble" style={tint(0)} initial={leave(0)} animate={arrive(0, false)} exit={leave(0)}>
                <motion.button type="button" className="glass-orb" aria-label="Crea una stanza" disabled={disabled} onClick={choose(onCreateRoom)} onPointerMove={track} whileTap={{ scale: 0.86 }}>
                  <Plus aria-hidden="true" />
                </motion.button>
                <span aria-hidden="true">Crea stanza</span>
              </motion.div>

              <motion.div className="new-game-bubble" style={tint(1)} initial={leave(1)} animate={arrive(1, false)} exit={leave(1)}>
                <motion.button type="button" className="glass-orb" aria-label="Allenati con i bot" onClick={choose(onPractice)} onPointerMove={track} whileTap={{ scale: 0.86 }}>
                  <Bot aria-hidden="true" />
                </motion.button>
                <span aria-hidden="true">Pratica</span>
              </motion.div>

              <motion.form
                className="new-game-bubble"
                data-wide={codeMode}
                style={tint(2)}
                initial={leave(2)}
                animate={arrive(2, true)}
                exit={leave(2)}
                onSubmit={(event) => { event.preventDefault(); if (roomCode.trim()) { touchFeedback("play"); close(); onJoinByCode(); } }}
              >
                {codeMode ? (
                  <>
                    <input
                      ref={codeInput}
                      className="glass-orb glass-code"
                      aria-label="Codice stanza"
                      placeholder="ABC123"
                      value={roomCode}
                      maxLength={6}
                      autoComplete="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      onChange={(event) => onRoomCodeChange(event.target.value.toUpperCase())}
                      onPointerMove={track}
                    />
                    <motion.button type="submit" className="glass-orb" aria-label="Entra con il codice" disabled={disabled} onPointerMove={track} whileTap={{ scale: 0.86 }}>
                      <ArrowRight aria-hidden="true" />
                    </motion.button>
                  </>
                ) : (
                  <>
                    <motion.button type="button" className="glass-orb" aria-label="Entra con un codice" onClick={() => setCodeMode(true)} onPointerMove={track} whileTap={{ scale: 0.86 }}>
                      <Hash aria-hidden="true" />
                    </motion.button>
                    <span aria-hidden="true">Codice</span>
                  </>
                )}
              </motion.form>
            </>
          )}
        </AnimatePresence>

        <motion.button
          type="button"
          className="new-game-toggle"
          aria-label="Nuova partita"
          aria-expanded={open}
          onClick={toggle}
          onPointerMove={track}
          whileTap={{ scale: 0.84 }}
          animate={{ scale: open ? [1, 0.86, 1.1, 1] : 1 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
        >
          <motion.span animate={{ rotate: open ? 135 : 0 }} transition={{ type: "spring", stiffness: 300, damping: 14 }}>
            <Plus aria-hidden="true" />
          </motion.span>
        </motion.button>
      </div>
    </MotionConfig>
  );
}
