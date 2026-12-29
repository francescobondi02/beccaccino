import { createPortal } from "react-dom";
import { useIsPresent } from "framer-motion";
import { ChevronDown, ChevronLeft, Download, Home, Play, User, LogOut, Trophy } from "lucide-react";
import BeccaMark from "@/components/BeccaMark";
import { useLocation, useNavigate } from "react-router-dom";
import {
  DropdownMenu,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ArcadeMenuContent, ArcadeMenuItem } from "@/components/ArcadeMenu";
import { Button } from "@/components/ui/button";
import Skeleton from "@/components/Skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/useAuth";
import { initials } from "@/lib/utils";
import { toast } from "sonner";
import { parentPath } from "@/lib/navigation";
import { isInstalledApp, openInstallGuide } from "@/lib/installGuide";

interface HeaderProps {
  onAuthenticate?: () => void;
  onBeforeNavigate?: () => Promise<boolean>;
}

const Header = ({ onAuthenticate, onBeforeNavigate }: HeaderProps) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user, loading, logout } = useAuth();
  const username = user?.username;
  // The navbar stays put while pages slide: the page that is leaving hands it over to the one arriving.
  const present = useIsPresent();

  const handleNavigate = async (path: string) => {
    if (onBeforeNavigate && !(await onBeforeNavigate())) return;
    navigate(path);
  };

  const handleLogout = async () => {
    let leftRoom = false;
    try {
      if (onBeforeNavigate) {
        if (!(await onBeforeNavigate())) return;
        leftRoom = true;
      }
      await logout();
      toast.success("Disconnessione effettuata");
    } catch {
      toast.error("Impossibile disconnettersi");
      if (leftRoom) navigate("/");
    }
  };

  // Secondary screens get the native "Indietro": one level up, through the same leave-room guard.

  if (!present) return null;

  // Portaled to <body> so the page transition in App.tsx never moves the navbar.
  return createPortal(
    <>
    <header className="club-header arcade-header">
      <div className="arcade-header-inner">
        {pathname !== "/" && (
          <button type="button" aria-label="Indietro" className="arcade-back" onClick={() => void handleNavigate(parentPath(pathname))}>
            <ChevronLeft aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          aria-label="Beccaccino, torna alla home"
          className="club-brand"
          onClick={() => void handleNavigate("/")}
        >
          <span className="club-brand-symbol" aria-hidden="true"><BeccaMark size={50} /></span>
          <span>BECCA<span className="club-brand-caption">VECCHIA SCUOLA. NUOVA ENERGIA.</span></span>
        </button>

        <div className="arcade-header-actions">
        {username ? (
          <div className="flex items-center gap-4">
            {pathname !== "/lobby" && (
              <button type="button" className="arcade-play" aria-label="Fammi giocare" onClick={() => void handleNavigate("/lobby")}>
                <Play aria-hidden="true" fill="currentColor" />
                <span aria-hidden="true">Fammi giocare</span>
              </button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" aria-label="Menu account" className="account-chip">
                  <Avatar className="arcade-avatar">
                    <AvatarFallback>{initials(username)}</AvatarFallback>
                  </Avatar>
                  <span className="account-chip-name">{username}</span>
                  <ChevronDown className="account-chip-caret" aria-hidden="true" />
                </button>
              </DropdownMenuTrigger>
              <ArcadeMenuContent>
                <ArcadeMenuItem icon={<User />} title="Profilo" description="Statistiche e partite" onSelect={() => void handleNavigate("/profile")} />
                <ArcadeMenuItem icon={<Trophy />} title="Classifica" description="I migliori giocatori" onSelect={() => void handleNavigate("/leaderboard")} />
                <DropdownMenuSeparator className="arcade-menu-separator" />
                {!isInstalledApp() && (
                  <ArcadeMenuItem icon={<Download />} title="Installa l'app" description="BECCA sulla tua Home" onSelect={openInstallGuide} />
                )}
                <ArcadeMenuItem icon={<LogOut />} title="Esci" description="Disconnetti l'account" onSelect={() => void handleLogout()} />
              </ArcadeMenuContent>
            </DropdownMenu>
          </div>
        ) : loading ? (
          <Skeleton className="h-11 w-32 rounded-full" />
        ) : (
          <Button onClick={() => onAuthenticate ? onAuthenticate() : void handleNavigate("/")} data-testid="open-auth-button">Accedi</Button>
        )}
        </div>
      </div>
    </header>
      <nav className="arcade-mobile-nav" aria-label="Navigazione principale">
        <button type="button" aria-current={pathname === "/" ? "page" : undefined} onClick={() => void handleNavigate("/")}><Home aria-hidden="true" />Home</button>
        <button type="button" aria-current={pathname === "/lobby" ? "page" : undefined} onClick={() => void handleNavigate("/lobby")}><Play aria-hidden="true" />Gioca</button>
        {username && <button type="button" aria-current={pathname === "/profile" ? "page" : undefined} onClick={() => void handleNavigate("/profile")}><User aria-hidden="true" />Profilo</button>}
        <button type="button" aria-current={pathname === "/leaderboard" ? "page" : undefined} onClick={() => void handleNavigate("/leaderboard")}><Trophy aria-hidden="true" />Classifica</button>
      </nav>
    </>,
    document.body,
  );
};

export default Header;
