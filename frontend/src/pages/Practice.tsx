import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Bot, Loader2, Users } from "lucide-react";
import Header from "@/components/Header";
import AuthErrorState from "@/components/AuthErrorState";
import { toast } from "sonner";
import { apiPost } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { handleActiveRoomConflict } from "@/lib/roomRedirect";
import { BOT_TIER_LABELS, type SelectableBotTier } from "@/lib/botTiers";
import CardsIcon from "@/components/CardsIcon";
import "@/styles/waiting-room.css";

const TIERS = Object.entries(BOT_TIER_LABELS).map(([tier, label]) => ({ tier: tier as SelectableBotTier, label }));

const Practice = () => {
  const navigate = useNavigate();
  const {
    user,
    loading: authLoading,
    error: authError,
    retry: retryAuth,
  } = useAuth({ redirectOnFail: true });
  const [starting, setStarting] = useState(false);
  const [selectedTier, setSelectedTier] = useState<SelectableBotTier>("forte");

  const startPractice = async () => {
    setStarting(true);
    try {
      const data = await apiPost<{ code: string }>("/rooms/practice", { tier: selectedTier });
      navigate(`/game/${data.code}`);
    } catch (error) {
      if (handleActiveRoomConflict(error, navigate)) return;
      toast.error(
        error instanceof Error ? error.message : "Impossibile iniziare la partita",
      );
      setStarting(false);
    }
  };

  if (authError) {
    return <AuthErrorState onRetry={retryAuth} />;
  }

  if (authLoading || !user) {
    return (
      <div
        className="min-h-screen bg-background flex items-center justify-center"
        role="status"
        aria-label="Verifica sessione"
      >
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  const seats = [
    { name: user.username, role: "Giocatore", team: 1, bot: false },
    { name: "Bot socio", role: "Il tuo socio", team: 1, bot: true },
    { name: "Bot avversario", role: "Avversario", team: 2, bot: true },
    { name: "Bot avversario", role: "Avversario", team: 2, bot: true },
  ];

  return (
    <div className="circolo-shell">
      <Header />

      <main className="waiting-room-main">
        <div className="waiting-room-heading">
          <div>
            <p className="circolo-kicker">Tavolo d'allenamento · 2 squadre, 4 posti</p>
            <h1>Allenati contro <em>i bot</em></h1>
            <p className="text-muted-foreground">Gioca con un socio e due avversari controllati dal computer.</p>
          </div>
        </div>

        <div className="waiting-room-layout">
          <section aria-labelledby="practice-players-title" className="waiting-room-players">
            <div className="waiting-room-section-heading">
              <h2 id="practice-players-title"><Users aria-hidden="true" />Chi c'è al tavolo</h2>
              <span className="text-sm text-muted-foreground">Giocatori: 4 / 4</span>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {seats.map((seat, index) => (
                <Card key={index} className={`circolo-surface ${seat.bot ? "" : "ring-2 ring-primary"}`}>
                  <CardContent className="p-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className={`w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center font-bold text-lg ${seat.bot ? "bg-secondary text-muted-foreground" : "bg-gradient-primary text-primary-foreground"}`}>
                        {seat.bot ? <Bot className="h-6 w-6" aria-hidden="true" /> : seat.name.slice(0, 1).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate font-semibold" title={seat.name}>{seat.name}</p>
                          {!seat.bot && <Badge variant="secondary" className="text-xs">Tu</Badge>}
                        </div>
                        <p className="text-sm text-muted-foreground">{seat.role}</p>
                        <Badge variant="outline" className="text-xs mt-1">Squadra {seat.team}</Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>

          <section aria-labelledby="practice-bots-title" className="waiting-room-bots">
            <div className="waiting-room-section-heading">
              <h2 id="practice-bots-title"><Bot aria-hidden="true" />Scegli la sfida.</h2>
            </div>
            <p className="text-sm text-muted-foreground">I bot hanno imparato giocando contro sé stessi. Scelgono briscola, carte e segni.</p>
            <fieldset className="waiting-room-difficulty" disabled={starting}>
              <legend>Difficoltà dei bot</legend>
              <div>
                {TIERS.map(({ tier, label }) => (
                  <label key={tier}>
                    <input type="radio" name="practice-tier" value={tier} checked={tier === selectedTier} onChange={() => setSelectedTier(tier)} />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <p className="text-xs text-muted-foreground">Gli allenamenti non contano per la classifica e si possono mettere in pausa.</p>
          </section>
        </div>

        <div className="waiting-room-footer">
          <div role="status" className="text-sm text-muted-foreground">Il tavolo è pronto: tu e tre bot.</div>
          <div className="waiting-room-actions">
            <Button variant="ghost" size="lg" className="text-muted-foreground" onClick={() => navigate("/lobby")}>
              <ArrowLeft aria-hidden="true" />
              Torna alla lobby
            </Button>
            <Button size="lg" className="waiting-room-ready" disabled={starting} onClick={startPractice} data-testid="start-practice-button">
              {starting ? <Loader2 className="animate-spin" aria-hidden="true" /> : <CardsIcon />}
              {starting ? "Preparo il tavolo…" : "Inizia la partita"}
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Practice;
