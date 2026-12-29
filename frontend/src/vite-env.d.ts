/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** OAuth client id of the Google sign-in button; unset hides the button. */
  readonly VITE_GOOGLE_CLIENT_ID?: string;
}
