import { useEffect } from "react";
import { touchFeedback } from "@/lib/haptics";

// The native app ticks on every press. On the web, any touch on a control does the same (cards have their own feedback).
export function useTapFeedback() {
  useEffect(() => {
    const press = (event: PointerEvent) => {
      if (event.pointerType !== "touch") return;
      const control = (event.target as Element | null)?.closest("button, a[href], [role=menuitem], [role=switch], summary");
      if (!control || control.matches(":disabled, [aria-disabled=true], [data-testid^=hand-card]")) return;
      touchFeedback();
    };
    document.addEventListener("pointerdown", press, { passive: true });
    return () => document.removeEventListener("pointerdown", press);
  }, []);
}
