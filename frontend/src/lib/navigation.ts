// Screen families, named after the native app's Expo Router animations.
export type ScreenKind = "push" | "sheet" | "fade";

// push: slide_from_right (Gioca, waiting room). sheet: slide_from_bottom (profile). fade: fade_from_bottom (the table).
export const screenKind = (pathname: string): ScreenKind =>
  pathname.startsWith("/game/") ? "fade" : pathname === "/profile" || pathname === "/leaderboard" ? "sheet" : "push";

// Home, then Gioca (and the sheets opened from the header), then rooms and the table. Moving to a lower number is "back".
export const screenDepth = (pathname: string): number =>
  pathname === "/" ? 0 : pathname === "/lobby" || pathname === "/profile" || pathname === "/leaderboard" || pathname === "/privacy" ? 1 : pathname.startsWith("/game/") ? 3 : 2;

export const parentPath = (pathname: string): string =>
  pathname === "/lobby" || pathname === "/profile" || pathname === "/leaderboard" || pathname === "/privacy" ? "/" : "/lobby";

// Like the native app, the room and the table cannot be swiped away: leaving them has a confirmation.
export const swipeBackEnabled = (pathname: string): boolean => pathname === "/lobby" || pathname === "/practice";
