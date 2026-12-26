import { createContext, useContext } from "react";

// True while the screen is showing because the user went back to it. Entrance animations skip then, so a
// screen you return to looks like the one you left instead of "reloading".
export const ScreenBackContext = createContext(false);
export const useScreenBack = () => useContext(ScreenBackContext);
