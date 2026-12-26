import { useEffect, useRef } from "react";
import { animate, type MotionValue } from "framer-motion";
import { touchFeedback } from "@/lib/haptics";

const EDGE = 28;
const COMMIT_RATIO = 0.3;
const COMMIT_VELOCITY = 0.6;

// iOS-style back swipe: start at the left edge and drag right. The page follows the finger and either slides away
// (navigating back) or springs back. Touch only.
export function useEdgeSwipeBack(enabled: boolean, x: MotionValue<number>, onCommit: () => void) {
  const commit = useRef(onCommit);
  useEffect(() => { commit.current = onCommit; });

  useEffect(() => {
    if (!enabled) return;
    let start: { x: number; y: number; id: number } | null = null;
    let active = false;
    let last = { x: 0, t: 0 };
    let velocity = 0;

    const down = (event: PointerEvent) => {
      if (event.pointerType !== "touch" || event.clientX > EDGE) return;
      start = { x: event.clientX, y: event.clientY, id: event.pointerId };
      last = { x: event.clientX, t: event.timeStamp };
      velocity = 0;
    };
    const move = (event: PointerEvent) => {
      if (!start || event.pointerId !== start.id) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (!active) {
        if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 10) { start = null; return; }
        if (dx < 10) return;
        active = true;
        touchFeedback();
      }
      const elapsed = event.timeStamp - last.t;
      if (elapsed > 0) velocity = (event.clientX - last.x) / elapsed;
      last = { x: event.clientX, t: event.timeStamp };
      x.set(Math.min(Math.max(dx, 0), window.innerWidth));
    };
    const end = () => {
      if (!start) return;
      start = null;
      if (!active) return;
      active = false;
      const travelled = x.get();
      if (travelled > window.innerWidth * COMMIT_RATIO || velocity > COMMIT_VELOCITY) {
        void animate(x, window.innerWidth, { duration: 0.18, ease: "easeOut" }).then(() => commit.current());
      } else {
        void animate(x, 0, { type: "spring", stiffness: 400, damping: 34 });
      }
    };

    window.addEventListener("pointerdown", down, { passive: true });
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
  }, [enabled, x]);
}
