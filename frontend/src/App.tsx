import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from "react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { AnimatePresence, MotionConfig, motion, useMotionValue } from "framer-motion";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation, useNavigate } from "react-router-dom";
import { useAppUpdate } from "./hooks/useAppUpdate";
import { useEdgeSwipeBack } from "./hooks/useEdgeSwipeBack";
import { useTapFeedback } from "./hooks/useTapFeedback";
import { ScreenBackContext } from "./hooks/useScreenBack";
import { parentPath, screenDepth, screenKind, swipeBackEnabled, type ScreenKind } from "./lib/navigation";
import CardLoader from "./components/CardLoader";
import { ApiError } from "./lib/api";
import LandingPage from "./pages/LandingPage";
import NotFound from "./pages/NotFound";
import "./styles/arcade.css";
import "./styles/responsive.css";
import "./styles/phone.css";
import "./styles/install.css";
import { OfflineNotice } from "./components/Pwa";
import InstallGuide from "./components/install/InstallGuide";
import InstallBubble from "./components/install/InstallBubble";

const GameRoom = lazy(() => import("./pages/GameRoom"));
const GameTable = lazy(() => import("./pages/GameTable"));
const Profile = lazy(() => import("./pages/Profile"));
const Leaderboard = lazy(() => import("./pages/Leaderboard"));
const Practice = lazy(() => import("./pages/Practice"));
const LobbyPage = lazy(() => import("./pages/LobbyPage"));
const GoogleCallback = lazy(() => import("./pages/GoogleCallback"));
const Privacy = lazy(() => import("./pages/Privacy"));

// The free-tier backend can need about a minute to wake: retry server and network
// failures patiently, but never a 4xx answer.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) =>
        failureCount < 6 && !(error instanceof ApiError && error.status < 500),
      retryDelay: (attempt) => Math.min(2000 * (attempt + 1), 10_000),
    },
  },
});

interface Ctx { back: boolean; kind: ScreenKind; instant: boolean }

// Same springs as a native stack: a screen pushes over the old one, which drifts left and dims; going back reverses it.
const SPRING = { type: "spring", stiffness: 340, damping: 36, mass: 1 } as const;
const REST = { x: "0%", y: "0%", scale: 1, opacity: 1 };
const AWAY = {
  push: { x: "-22%", opacity: 0.6 },
  sheet: { scale: 0.95, opacity: 0.6 },
  fade: { opacity: 0 },
} as const;
const OFFSCREEN = {
  push: { x: "100%" },
  sheet: { y: "100%" },
  fade: { opacity: 0, y: 28 },
} as const;
// The table does not slide: the old screen fades out, then the table fades up, so the two never show at once.
const FADE = { duration: 0.18, ease: "easeOut" } as const;
const timing = (ctx: Ctx) => (ctx.instant ? { duration: 0 } : ctx.kind === "fade" ? FADE : SPRING);

const screen = {
  initial: (ctx: Ctx) => ({ ...(ctx.back ? AWAY[ctx.kind] : OFFSCREEN[ctx.kind]), zIndex: ctx.back ? 1 : 3 }),
  animate: (ctx: Ctx) => ({ ...REST, zIndex: ctx.back ? 1 : 3, transition: timing(ctx) }),
  exit: (ctx: Ctx) => ({ ...(ctx.back ? OFFSCREEN[ctx.kind] : AWAY[ctx.kind]), zIndex: ctx.back ? 3 : 1, transition: timing(ctx) }),
};

function AnimatedRoutes() {
  const location = useLocation();
  const navigate = useNavigate();
  const dragX = useMotionValue(0);
  const swiped = useRef(false);
  // Fetch the lobby early so the navbar never disappears behind a loading spinner.
  useEffect(() => {
    void import("./pages/LobbyPage");
    const idle = window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 800));
    idle(() => { void import("./pages/Profile"); void import("./pages/Leaderboard"); void import("./pages/Practice"); void import("./pages/GameRoom"); void import("./pages/GameTable"); });
  }, []);

  useEdgeSwipeBack(swipeBackEnabled(location.pathname), dragX, () => {
    swiped.current = true;
    navigate(parentPath(location.pathname));
  });
  useLayoutEffect(() => { dragX.set(0); }, [location.pathname, dragX]);

  const route = useRef<{ pathname: string; ctx: Ctx }>({ pathname: location.pathname, ctx: { back: false, kind: "push", instant: false } });
  if (route.current.pathname !== location.pathname) {
    const back = screenDepth(location.pathname) < screenDepth(route.current.pathname);
    // Going back, the screen that leaves decides the motion; going forward, the one that arrives does.
    const kind = screenKind(back ? route.current.pathname : location.pathname);
    route.current = { pathname: location.pathname, ctx: { back, kind, instant: swiped.current } };
    swiped.current = false;
  }
  const { ctx } = route.current;

  return (
    <MotionConfig reducedMotion="user">
      <motion.div style={{ x: dragX }}>
        <AnimatePresence
          mode={ctx.kind === "fade" ? "wait" : "popLayout"}
          initial={false}
          custom={ctx}
          onExitComplete={() => window.scrollTo({ top: 0, left: 0, behavior: "instant" })}
        >
          <motion.div
            key={location.pathname}
            className="screen"
            data-kind={screenKind(location.pathname)}
            data-back={ctx.back}
            custom={ctx}
            variants={screen}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <ScreenBackContext.Provider value={ctx.back}>
            <Suspense fallback={<CardLoader />}>
              <Routes location={location}>
                <Route path="/" element={<LandingPage />} />
                <Route path="/lobby" element={<LobbyPage />} />
                <Route path="/room/:roomCode" element={<GameRoom />} />
                <Route path="/game/:gameRoomCode" element={<GameTable />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/leaderboard" element={<Leaderboard />} />
                <Route path="/practice" element={<Practice />} />
                <Route path="/auth/google" element={<GoogleCallback />} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
            </ScreenBackContext.Provider>
          </motion.div>
        </AnimatePresence>
      </motion.div>
    </MotionConfig>
  );
}

const App = () => {
  useAppUpdate();
  useTapFeedback();

  return (
    <QueryClientProvider client={queryClient}>
      <Sonner visibleToasts={1} duration={2500} />
      <OfflineNotice />
      <BrowserRouter>
        <AnimatedRoutes />
        <InstallGuide />
        <InstallBubble />
      </BrowserRouter>
    </QueryClientProvider>
  );
};

export default App;
