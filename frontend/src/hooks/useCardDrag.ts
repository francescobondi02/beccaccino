import { useEffect, useRef } from "react";
import { touchFeedback } from "@/lib/haptics";

const DROP_DISTANCE = 70;
const MIN_DISTANCE = 8;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

interface CardDragOptions {
  enabled: boolean;
  // Resolves false to send the card back.
  onDrop: () => Promise<boolean> | boolean;
  onActiveChange?: (active: boolean) => void;
  // A mostly horizontal touch slides over the hand instead of dragging the card; the parent finds the card under the finger.
  onScrub?: (x: number, y: number) => void;
  onScrubEnd?: (cancelled: boolean) => void;
}

// Same gesture as the native app: drag a hand card up onto the table to play it. A tap still reaches the card's click
// handler because the drag only starts after 8 px. The card follows the pointer, tilting and growing as it rises,
// and springs back when released too low. It uses the individual `translate`/`rotate`/`scale` properties, so the
// card's own `transform` (hover lift, selection) is left alone.
export function useCardDrag<T extends HTMLElement>({ enabled, onDrop, onActiveChange, onScrub, onScrubEnd }: CardDragOptions) {
  const ref = useRef<T | null>(null);
  const latest = useRef({ onDrop, onActiveChange, onScrub, onScrubEnd });
  useEffect(() => { latest.current = { onDrop, onActiveChange, onScrub, onScrubEnd }; });

  useEffect(() => {
    const element = ref.current;
    if (!enabled || !element) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    let start: { x: number; y: number } | null = null;
    let active = false;
    let travelled = { x: 0, y: 0 };
    // The card's resting pose in the hand fan (CSS `translate`/`rotate`), which the drag starts from and returns to.
    let rest = { x: 0, y: 0, angle: 0 };
    const readRest = () => {
      const style = getComputedStyle(element);
      const [x = 0, y = 0] = style.translate === "none" ? [] : style.translate.split(" ").map(parseFloat);
      rest = { x, y, angle: style.rotate === "none" ? 0 : parseFloat(style.rotate) };
    };
    let scrubbing = false;

    const place = (dx: number, dy: number) => {
      const reach = clamp(-dy / (DROP_DISTANCE * 2), 0, 1);
      element.style.translate = `${rest.x + dx}px ${rest.y + dy}px`;
      element.style.rotate = `${rest.angle + clamp(dx / 160, -1, 1) * 9}deg`;
      element.style.scale = String(1 + reach * 0.12);
    };
    const clear = () => { element.style.translate = element.style.rotate = element.style.scale = element.style.zIndex = ""; delete element.dataset.dragging; };
    const settle = () => {
      if (reduced) { clear(); return; }
      const from = { translate: element.style.translate, rotate: element.style.rotate || "0deg", scale: element.style.scale || "1" };
      const spring = element.animate([from, { translate: `${rest.x}px ${rest.y}px`, rotate: `${rest.angle}deg`, scale: "1" }], { duration: 420, easing: "cubic-bezier(.34, 1.56, .64, 1)" });
      spring.onfinish = spring.oncancel = clear;
    };

    const down = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      start = { x: event.clientX, y: event.clientY };
    };
    const move = (event: PointerEvent) => {
      if (!start) return;
      travelled = { x: event.clientX - start.x, y: event.clientY - start.y };
      if (scrubbing) { latest.current.onScrub?.(event.clientX, event.clientY); return; }
      if (!active) {
        if (Math.hypot(travelled.x, travelled.y) < MIN_DISTANCE) return;
        if (event.pointerType === "touch" && latest.current.onScrub && Math.abs(travelled.x) > Math.abs(travelled.y) * 1.3) {
          scrubbing = true;
          element.setPointerCapture(event.pointerId);
          latest.current.onScrub(event.clientX, event.clientY);
          return;
        }
        readRest();
        active = true;
        element.setPointerCapture(event.pointerId);
        element.dataset.dragging = "true";
        element.style.zIndex = "40";
        touchFeedback();
        latest.current.onActiveChange?.(true);
      }
      place(travelled.x, travelled.y);
    };
    const endScrub = (cancelled: boolean) => {
      scrubbing = false;
      start = null;
      // The click that follows a scrub must not also select or play the card.
      element.dataset.justDragged = "true";
      setTimeout(() => delete element.dataset.justDragged, 0);
      latest.current.onScrubEnd?.(cancelled);
    };
    const up = () => {
      if (scrubbing) { endScrub(false); return; }
      const moved = active;
      start = null;
      if (!moved) return;
      active = false;
      latest.current.onActiveChange?.(false);
      // The click that follows a drag must not also select or play the card.
      element.dataset.justDragged = "true";
      setTimeout(() => delete element.dataset.justDragged, 0);
      if (travelled.y > -DROP_DISTANCE) { settle(); return; }
      void Promise.resolve(latest.current.onDrop()).then((played) => { if (!played) settle(); });
    };
    const cancel = () => {
      if (scrubbing) { endScrub(true); return; }
      if (!active) { start = null; return; }
      start = null;
      active = false;
      latest.current.onActiveChange?.(false);
      settle();
    };

    element.style.touchAction = "none";
    element.addEventListener("pointerdown", down);
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerup", up);
    element.addEventListener("pointercancel", cancel);
    const noMenu = (event: Event) => event.preventDefault();
    element.addEventListener("contextmenu", noMenu);
    return () => {
      element.removeEventListener("contextmenu", noMenu);
      element.removeEventListener("pointerdown", down);
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerup", up);
      element.removeEventListener("pointercancel", cancel);
      element.style.touchAction = "";
      if (active) latest.current.onActiveChange?.(false);
      if (scrubbing) latest.current.onScrubEnd?.(true);
    };
  }, [enabled]);

  return ref;
}
