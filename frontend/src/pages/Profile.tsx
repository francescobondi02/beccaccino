import { useState, useEffect, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { initials } from "@/lib/utils";
import Header from "@/components/Header";
import CardLoader from "@/components/CardLoader";
import NotificationsToggle from "@/components/NotificationsToggle";
import InstallCard from "@/components/install/InstallCard";
import Skeleton from "@/components/Skeleton";
import AuthErrorState from "@/components/AuthErrorState";
import {
  Trophy,
  Users,
  Star,
  Zap,
  ArrowUpRight,
  Edit2,
  Trash2,
  Loader2,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { apiGet, apiPatch, apiDelete } from "@/lib/api";

// Mirrors backend/src/utils/validateUsername.ts.
const USERNAME_MAX_LENGTH = 20;
import { useAuth, type AuthUser } from "@/hooks/useAuth";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface RecentGame {
  id: number;
  code: string;
  date: string;
  result: "Vittoria" | "Sconfitta";
  myTeamPoints: number;
  opponentTeamPoints: number;
  teammates: string[];
  opponents: string[];
}

interface UserStats {
  totalGames: number;
  wins: number;
  winRate: number;
  totalPoints: number;
  recentGames: RecentGame[];
}

const Profile = () => {
  const navigate = useNavigate();
  const {
    user,
    loading: authLoading,
    error: authError,
    retry: retryAuth,
    setUser,
    clearUser,
  } = useAuth({ redirectOnFail: true });
  const username = user?.username ?? "";
  const [isEditing, setIsEditing] = useState(false);
  const [showAllGames, setShowAllGames] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  // Cached, so coming back to the profile shows the numbers at once and refreshes them quietly.
  const statsQuery = useQuery({
    queryKey: ["stats", user?.id],
    queryFn: () => apiGet<UserStats>("/users/me/stats"),
    enabled: Boolean(user?.id),
    staleTime: 30_000,
  });
  const stats = statsQuery.data ?? null;
  const statsStatus: "loading" | "error" | "ready" = stats
    ? "ready"
    : statsQuery.isError ? "error" : "loading";
  const fetchStats = useCallback(() => { void statsQuery.refetch(); }, [statsQuery]);

  useEffect(() => {
    if (statsQuery.error) console.error("Error fetching stats:", statsQuery.error);
  }, [statsQuery.error]);

  useEffect(() => {
    if (!user) return;
    setNewUsername(user.username);
  }, [user]);

  const cancelEditing = () => {
    setIsEditing(false);
    setNewUsername(username);
  };

  const handleSaveUsername = async () => {
    if (!newUsername.trim()) {
      toast.error("Il nome non può essere vuoto");
      return;
    }

    if (newUsername.trim().length < 3) {
      toast.error("Il nome deve avere almeno 3 caratteri");
      return;
    }

    if (newUsername.trim() === username) {
      setIsEditing(false);
      return;
    }

    setIsSaving(true);
    try {
      const updatedUser = await apiPatch<AuthUser>("/users/me", {
        username: newUsername.trim(),
      });
      setUser(updatedUser);
      setNewUsername(updatedUser.username);
      setIsEditing(false);
      toast.success("Nome aggiornato con successo!");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Errore nell'aggiornamento"
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    try {
      await apiDelete("/users/me");
      await clearUser();
      toast.success("Account eliminato");
      navigate("/", { replace: true });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Errore nell'eliminazione"
      );
    }
  };

  if (authError) {
    return <AuthErrorState onRetry={retryAuth} />;
  }

  if (!user || authLoading) {
    return <CardLoader label="Carico il profilo" />;
  }

  return (
    <div className="circolo-shell">
      <Header />

      <main className="arcade-dashboard">
        <section className="arcade-dashboard-hero" aria-labelledby="profile-title">
          <div className="arcade-dashboard-copy">
            <span className="club-eyebrow"><Zap size={15} /> IL TUO ANGOLO DI BECCA</span>
            <h1 id="profile-title" className="arcade-page-title">Il mio <em>profilo</em></h1>
            <p>Il tuo nome. Le tue vittorie.<br />La prossima partita è tutta da scrivere.</p>
          </div>
          <Card className="arcade-player-card">
            <CardHeader className="arcade-player-heading flex-row space-y-0">
              <span className="arcade-player-avatar" aria-hidden="true">{initials(username)}</span>
              <h2>Nome utente</h2>
            </CardHeader>
            <CardContent>
              {isEditing ? (
                <form
                  className="arcade-name-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void handleSaveUsername();
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Escape" && !isSaving) cancelEditing();
                  }}
                >
                  <Label htmlFor="username" className="sr-only">Nome utente</Label>
                  <Input
                    id="username"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    maxLength={USERNAME_MAX_LENGTH}
                    autoComplete="username"
                    autoFocus
                    aria-describedby="username-hint"
                  />
                  <p id="username-hint">Da 3 a 20 caratteri</p>
                  <div className="arcade-name-actions">
                    <Button type="submit" variant="gradient" disabled={isSaving}>
                      {isSaving ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Salvataggio...
                        </>
                      ) : (
                        "Salva"
                      )}
                    </Button>
                    <Button type="button" variant="outline" onClick={cancelEditing} disabled={isSaving}>
                      Annulla
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="arcade-name-view">
                  <p className="arcade-username">{username}</p>
                  <Button onClick={() => setIsEditing(true)} variant="gradient" size="sm">
                    <Edit2 className="h-4 w-4 mr-2" />
                    Cambia
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        <div className="space-y-6">
          {statsStatus === "loading" && (
            <div role="status" aria-label="Caricamento statistiche" className="space-y-4">
              <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                {[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-24" />)}
              </div>
              {[0, 1, 2].map((item) => <Skeleton key={item} className="h-16" />)}
            </div>
          )}

          {statsStatus === "error" && (
            <Card
              className="bg-gradient-card border-destructive/50"
              role="alert"
            >
              <CardContent className="p-8 text-center">
                <AlertCircle className="h-10 w-10 mx-auto mb-3 text-destructive" />
                <p className="font-medium">
                  Impossibile caricare le statistiche
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-4"
                  onClick={fetchStats}
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Riprova
                </Button>
              </CardContent>
            </Card>
          )}

          {statsStatus === "ready" && stats && (
            <>
              <section aria-labelledby="profile-stats-title">
                <div className="arcade-section-heading">
                  <h2 id="profile-stats-title">I tuoi numeri.</h2>
                  <span>Partite completate</span>
                </div>
                <div className="arcade-stats-grid">
                  {[
                    { label: "Partite", value: stats.totalGames, Icon: Users, tone: "purple" },
                    { label: "Vittorie", value: stats.wins, Icon: Trophy, tone: "lime" },
                    { label: "% vittorie", value: `${stats.winRate}%`, Icon: Star, tone: "pink" },
                    { label: "Punti", value: stats.totalPoints, Icon: Zap, tone: "purple" },
                  ].map(({ label, value, Icon, tone }) => (
                    <Card key={label} className="arcade-stat" data-tone={tone}>
                      <CardContent>
                        <Icon size={22} aria-hidden="true" />
                        <p className="arcade-stat-value">{value}</p>
                        <p>{label}</p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </section>

              <Card className="arcade-history-card">
                <CardHeader>
                  <div className="arcade-section-heading">
                    <h2>Partite recenti</h2>
                    <span>La tua ultima mano, e non solo.</span>
                  </div>
                </CardHeader>
                <CardContent>
                  {stats.recentGames.length === 0 ? (
                    <div className="text-center py-8">
                      <Users className="h-12 w-12 mx-auto mb-3 text-muted-foreground opacity-50" />
                      <p className="text-muted-foreground">
                        Nessuna partita completata ancora
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Gioca la tua prima partita per vedere le statistiche!
                      </p>
                      <Button asChild className="mt-5"><Link to="/lobby">Vai ai tavoli <ArrowUpRight className="ml-2 h-4 w-4" /></Link></Button>
                    </div>
                  ) : (
                    <>
                    <ol className="arcade-match-list" data-expanded={showAllGames ? "" : undefined}>
                      {stats.recentGames.map((game, index) => (
                        <li
                          key={game.id}
                          className="arcade-match-row"
                          data-result={game.result}
                          data-extra={index >= 5 ? "" : undefined}
                        >
                          <span className="arcade-match-icon" aria-hidden="true">{game.result === "Vittoria" ? <Trophy size={20} /> : <Users size={20} />}</span>
                          <div className="min-w-0 flex-1">
                            <p className="font-medium">
                              vs {game.opponents.join(", ")}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {new Date(game.date).toLocaleDateString("it-IT")}
                              {game.teammates.length > 0 && (
                                <span className="ml-2">
                                  (con {game.teammates.join(", ")})
                                </span>
                              )}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="arcade-match-result">
                              {game.result}
                            </p>
                            <p className="arcade-match-score">
                              {game.myTeamPoints} - {game.opponentTeamPoints}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ol>
                    {stats.recentGames.length > 5 && (
                      <button type="button" className="arcade-more" aria-expanded={showAllGames} onClick={() => setShowAllGames((value) => !value)}>
                        {showAllGames ? "Mostra meno" : `Mostra tutte (${stats.recentGames.length})`}
                      </button>
                    )}
                    </>
                  )}
                </CardContent>
              </Card>
            </>
          )}

          <InstallCard />

          <NotificationsToggle />

          <p className="arcade-legal-link"><Link to="/privacy">Informativa sulla privacy</Link></p>

          <details className="arcade-account-settings">
            <summary>Gestione account</summary>
            <Card className="mt-4 border-destructive/30">
              <CardHeader>
                <CardTitle className="text-destructive">Eliminazione account</CardTitle>
              </CardHeader>
              <CardContent>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" className="w-full">
                      <Trash2 className="h-4 w-4 mr-2" />
                      Elimina account
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="bg-card">
                    <AlertDialogHeader>
                      <AlertDialogTitle>Sei sicuro?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Questa azione non può essere annullata. Tutti i tuoi dati
                        verranno eliminati permanentemente.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Annulla</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={handleDeleteAccount}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        Elimina
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </CardContent>
            </Card>
          </details>
        </div>
      </main>
    </div>
  );
};

export default Profile;
