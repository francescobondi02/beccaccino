import { lazy, Suspense, useEffect, useRef } from "react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { useAppUpdate } from "./hooks/useAppUpdate";
import CardLoader from "./components/CardLoader";
import { ApiError } from "./lib/api";
import LandingPage from "./pages/LandingPage";
import NotFound from "./pages/NotFound";
import "./styles/arcade.css";
import "./styles/responsive.css";
import "./styles/phone.css";
import { OfflineNotice, RotateNotice } from "./components/Pwa";

const GameRoom = lazy(() => import("./pages/GameRoom"));
const GameTable = lazy(() => import("./pages/GameTable"));
const Profile = lazy(() => import("./pages/Profile"));
const Leaderboard = lazy(() => import("./pages/Leaderboard"));
const Practice = lazy(() => import("./pages/Practice"));
const LobbyPage = lazy(() => import("./pages/LobbyPage"));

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

// Landing, lobby, then everything deeper: moving deeper slides left, going back slides right.
const pageDepth = (pathname: string) => (pathname === "/" ? 0 : pathname === "/lobby" ? 1 : 2);

const slide = {
  initial: (direction: number) => ({ opacity: 0, x: `${direction * 40}vw` }),
  animate: { opacity: 1, x: 0, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] as const } },
  exit: (direction: number) => ({ opacity: 0, x: `${direction * -40}vw`, transition: { duration: 0.26, ease: "easeIn" as const } }),
};

function AnimatedRoutes() {
  const location = useLocation();
  // Fetch the lobby early so the navbar never disappears behind a loading spinner.
  useEffect(() => { void import("./pages/LobbyPage"); }, []);
  const route = useRef({ pathname: location.pathname, direction: 1 });
  if (route.current.pathname !== location.pathname) {
    route.current = {
      pathname: location.pathname,
      direction: pageDepth(location.pathname) >= pageDepth(route.current.pathname) ? 1 : -1,
    };
  }
  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence
        mode="wait"
        initial={false}
        custom={route.current.direction}
        onExitComplete={() => window.scrollTo({ top: 0, left: 0, behavior: "instant" })}
      >
        <motion.div
          key={location.pathname}
          custom={route.current.direction}
          variants={slide}
          initial="initial"
          animate="animate"
          exit="exit"
        >
          <Suspense fallback={<CardLoader />}>
            <Routes location={location}>
              <Route path="/" element={<LandingPage />} />
              <Route path="/lobby" element={<LobbyPage />} />
              <Route path="/room/:roomCode" element={<GameRoom />} />
              <Route path="/game/:gameRoomCode" element={<GameTable />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/leaderboard" element={<Leaderboard />} />
              <Route path="/practice" element={<Practice />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </motion.div>
      </AnimatePresence>
    </MotionConfig>
  );
}

const App = () => {
  useAppUpdate();

  return (
    <QueryClientProvider client={queryClient}>
      <Sonner visibleToasts={1} duration={2500} />
      <OfflineNotice />
      <RotateNotice />
      <BrowserRouter>
        <AnimatedRoutes />
      </BrowserRouter>
    </QueryClientProvider>
  );
};

export default App;
