interface TurnClockProps {
  // Local clock times in milliseconds, already corrected for server skew.
  startsAt: number;
  endsAt: number;
  // Whole seconds left; also re-renders the clock once a second.
  seconds: number;
}

const RADIUS = 9;

// A small clock face. The hand starts at 12 o'clock and sweeps clockwise. The lit wedge is the
// time left: it runs from the hand clockwise back to 12, so it is eaten by the hand's leading
// edge and both move the same way. The sweep is a CSS animation for the remaining time (smooth,
// no per-frame React work); the inline values are the fallback for reduced motion, refreshed
// every second.
export default function TurnClock({ startsAt, endsAt, seconds }: TurnClockProps) {
  const total = Math.max(1, endsAt - startsAt);
  const now = Date.now();
  const elapsed = Math.min(total, Math.max(0, now - startsAt));
  const done = elapsed / total;
  const remaining = Math.max(0, endsAt - now);
  const urgent = seconds <= 10;

  return (
    <span
      className="turn-clock"
      data-urgent={urgent}
      role="timer"
      aria-label={`${seconds} secondi rimanenti`}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <circle className="turn-clock-face" cx="12" cy="12" r="11" />
        <g key={endsAt}>
          <circle
            className="turn-clock-wedge"
            cx="12"
            cy="12"
            r={RADIUS / 2}
            pathLength={100}
            style={{ strokeDashoffset: -done * 100, animationDuration: `${remaining}ms` }}
          />
          <g className="turn-clock-hand" style={{ rotate: `${done * 360}deg`, animationDuration: `${remaining}ms`, "--hand-start": `${done * 360}deg` } as React.CSSProperties}>
            <line x1="12" y1="12" x2="12" y2="4.5" />
          </g>
        </g>
        <circle className="turn-clock-pin" cx="12" cy="12" r="1.6" />
      </svg>
      <b>{seconds}s</b>
    </span>
  );
}
