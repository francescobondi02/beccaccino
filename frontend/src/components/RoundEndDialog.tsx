import { Crown } from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useTurnCountdown } from "@/hooks/useTurnCountdown";
import type { RoundSummary, Score } from "@contract/game";
import type { ReactNode } from "react";

interface RoundEndDialogProps {
  open: boolean;
  result: RoundSummary;
  totalPoints: Score;
  myTeam: number | null;
  callerName: string;
  // Local clock time (ms) when the next deal starts.
  endsAt: number | null;
  practiceActions?: ReactNode;
}

function TeamCard({ label, team, round, total, wins }: {
  label: string; team: number; round: number; total: number; wins: boolean;
}) {
  return (
    <div className="round-recap-team" data-winner={wins}>
      <div className="round-recap-team-head">
        <span>{label}<small>Sq. {team + 1}</small></span>
        {wins && <em>Vince</em>}
      </div>
      <p className="round-recap-points" aria-label={`${round} punti in questa smazzata`}>
        <b>{round}</b>
      </p>
      <p className="round-recap-caption">in questa smazzata</p>
      <p className="round-recap-total">Totale: {total} punti</p>
    </div>
  );
}

export default function RoundEndDialog({
  open, result, totalPoints, myTeam, callerName, endsAt, practiceActions,
}: RoundEndDialogProps) {
  const seconds = useTurnCountdown(endsAt);
  const ours = myTeam ?? 0;
  const theirs = ours === 0 ? 1 : 0;
  const teamPoints = (team: number, score: Score) => score[`team${team}` as "team0" | "team1"].points;

  return (
    <Dialog open={open}>
      <DialogContent className="round-recap [&>button:last-child]:hidden" onEscapeKeyDown={(event) => event.preventDefault()} onPointerDownOutside={(event) => event.preventDefault()}>
        <DialogHeader className="round-recap-head">
          <DialogTitle>Smazzata {result.roundNumber} conclusa</DialogTitle>
          <DialogDescription>
            {myTeam === result.winnerTeam ? <>La smazzata è <em>vostra!</em></> : <>La smazzata va <em>a Loro.</em></>}
          </DialogDescription>
        </DialogHeader>
        <div className="round-recap-teams">
          <TeamCard label="Noi" team={ours} round={teamPoints(ours, result.score)} total={teamPoints(ours, totalPoints)} wins={result.winnerTeam === ours} />
          <TeamCard label="Loro" team={theirs} round={teamPoints(theirs, result.score)} total={teamPoints(theirs, totalPoints)} wins={result.winnerTeam === theirs} />
        </div>
        <p className="round-recap-next"><Crown aria-hidden="true" />Prossima briscola: <strong>{callerName}</strong></p>
        {endsAt !== null && (
          <div className="round-recap-timer" role="status">
            <span className="round-recap-bar" aria-hidden="true"><span key={endsAt} style={{ animationDuration: `${Math.max(0, endsAt - Date.now())}ms` }} /></span>
            <span>Si riparte {seconds !== null && seconds > 0 ? `tra ${seconds}s` : "ora"}</span>
          </div>
        )}
        {practiceActions}
      </DialogContent>
    </Dialog>
  );
}
