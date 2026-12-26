// Same three moments as the native app. Vibration works on Android; iOS Safari has no API, so it is a no-op there.
const PATTERNS = { selection: 8, play: 16, turn: [24, 50, 24] } as const;

export function touchFeedback(kind: keyof typeof PATTERNS = "selection") {
  if (document.visibilityState === "visible") navigator.vibrate?.(PATTERNS[kind] as number | number[]);
}
