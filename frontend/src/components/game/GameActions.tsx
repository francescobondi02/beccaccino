import { useState } from "react";
import { Loader2, LogOut, MoreHorizontal, Pause } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ArcadeMenuContent, ArcadeMenuItem } from "@/components/ArcadeMenu";
import { Button } from "@/components/ui/button";

interface GameActionsProps {
  isPausing?: boolean;
  isLeaving: boolean;
  onPause?: () => void;
  onLeave: () => void;
  // "menu" collapses pause and abandon behind one icon button; "inline" shows both.
  layout?: "inline" | "menu";
}

type Confirmation = "pause" | "abandon";

export default function GameActions({
  isPausing = false,
  isLeaving,
  onPause,
  onLeave,
  layout = "inline",
}: GameActionsProps) {
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const busy = isPausing || isLeaving;
  const abandonTestId = onPause ? "abandon-practice-button" : "abandon-multiplayer-button";

  const pauseIcon = isPausing ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Pause className="h-4 w-4" aria-hidden="true" />;

  return (
    <>
      {layout === "menu" ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" disabled={busy} aria-label="Menu partita" data-tooltip="Menu partita" data-testid="game-menu-button">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <MoreHorizontal className="h-4 w-4" aria-hidden="true" />}
            </Button>
          </DropdownMenuTrigger>
          <ArcadeMenuContent>
            {onPause && (
              <ArcadeMenuItem icon={<Pause />} title="Pausa e torna alla lobby" description="Riprendi quando vuoi" onSelect={() => setConfirmation("pause")} testId="pause-practice-button" />
            )}
            <ArcadeMenuItem
              icon={<LogOut />}
              title="Abbandona"
              description={onPause ? "Chiude l'allenamento" : "Un bot gioca al tuo posto"}
              danger
              onSelect={() => setConfirmation("abandon")}
              testId={abandonTestId}
            />
          </ArcadeMenuContent>
        </DropdownMenu>
      ) : (
        <div className="flex flex-wrap justify-end gap-2">
          {onPause && (
            <Button variant="outline" size="sm" onClick={() => setConfirmation("pause")} disabled={busy} data-testid="pause-practice-button">
              {pauseIcon}
              Pausa e torna alla lobby
            </Button>
          )}
          <Button variant="destructive" size="sm" onClick={() => setConfirmation("abandon")} disabled={busy} data-testid={abandonTestId}>
            <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
            Abbandona
          </Button>
        </div>
      )}
      <AlertDialog open={confirmation !== null} onOpenChange={(open) => { if (!open) setConfirmation(null); }}>
        <AlertDialogContent className="bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmation === "pause" ? "Mettere in pausa l'allenamento?" : onPause ? "Abbandonare l'allenamento?" : "Abbandonare la partita?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmation === "pause"
                ? "Torni alla lobby e potrai riprendere la partita quando vuoi."
                : onPause
                  ? "La partita verrà chiusa e non potrai riprenderla."
                  : "Un bot continuerà al tuo posto. L'abbandono è definitivo: non potrai riprendere il controllo. La partita conterà nelle statistiche e in classifica."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmation === "pause" ? onPause : onLeave}
              className={confirmation === "pause" ? "flex items-center" : "flex items-center bg-destructive text-destructive-foreground hover:bg-destructive/90"}
            >
              {confirmation === "pause" ? <Pause className="mr-2 h-4 w-4" aria-hidden="true" /> : <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />}
              {confirmation === "pause" ? "Metti in pausa" : "Abbandona"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
