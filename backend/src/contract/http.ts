import type { GameState } from "./game";

// A 409 from a game move carries the current state.
export type ErrorBody = {
  error: string;
  activeRoomCode?: string;
  state?: GameState;
  // Google sign-in: a password account already uses the Google email.
  code?: "google_email_in_use";
  username?: string;
};
