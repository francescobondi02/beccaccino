import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import ActionButton from '@/components/ActionButton';
import GameDialog from '@/components/GameDialog';
import ConfirmDialog from '@/components/ConfirmDialog';
import { FlagIcon, LogOutIcon, PlayIcon, VolumeIcon } from '@/components/LobbyIcons';
import MenuTile from '@/components/MenuTile';
import RoundProgress from '@/components/RoundProgress';
import { CenterToast, ScoreBoard, TimerBadge, TrickReview } from '@/components/Hud';
import useGameAnnouncements from '@/hooks/useGameAnnouncements';
import useReducedMotion from '@/hooks/useReducedMotion';
import LiveTable from '@/components/LiveTable';
import { colors } from '@/constants/theme';
import { useSession } from '@/context/SessionContext';
import useLiveGame from '@/hooks/useLiveGame';
import { cardImage } from '@/lib/cardImages';
import type { Card, Signal } from '@contract/cards';
import { cardKey, cardLabel, ourSide, signalIcons, signals, suits, teamOf } from '@/lib/game';
import { touchFeedback } from '@/lib/haptics';
import { playSound, setSoundEnabled, useSoundEnabled } from '@/lib/sound';
import type { SessionUser } from '@/lib/session';

function GameTable({ code, user }: { code: string; user: SessionUser }) {
  const router = useRouter();
  const { retry: retrySession } = useSession();
  const { snapshot, connection, error, needsLogin, busy, syncing, completedTrick, finishCollection, mutate, refresh } = useLiveGame(code);
  const [selection, setSelection] = useState<{ key: string; card: Card } | null>(null);
  const [signalChoice, setSignalChoice] = useState<{ key: string; signal: Signal } | null>(null);
  const [dialog, setDialog] = useState<'menu' | 'trump' | 'history' | 'abandon' | null>(null);
  const [now, setNow] = useState(Date.now);
  const soundOn = useSoundEnabled();
  const reduced = useReducedMotion() !== false;
  const { announcement, done } = useGameAnnouncements(snapshot?.game ?? null, completedTrick, user.id);
  const won = !!snapshot && snapshot.game.result?.winnerTeam === teamOf(snapshot.game.players, user.id);
  useEffect(() => { if (won) { touchFeedback('success'); playSound('win'); } }, [won]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => { setDialog('menu'); return true; });
    return () => listener.remove();
  }, []);

  if (needsLogin) return (
    <View style={styles.loading}>
      <Text accessibilityRole="alert" style={styles.body}>Sessione scaduta. Accedi di nuovo per ritrovare il tavolo.</Text>
      <ActionButton label="Accedi di nuovo" onPress={() => { retrySession(); router.replace('/account'); }} />
    </View>
  );
  if (!snapshot) return (
    <View style={styles.loading}>
      <ActivityIndicator accessibilityLabel="Collegamento al tavolo" color={colors.primary} />
      <Text style={styles.body}>{error ?? 'Collego il tuo tavolo…'}</Text>
      <ActionButton label="Riprova" onPress={() => void refresh()} />
      <ActionButton secondary label="Torna a Gioca" onPress={() => router.dismissTo('/play')} />
    </View>
  );
  const { game, clockOffset } = snapshot;
  const serverNow = now + clockOffset;
  const playable = game.playableCards;
  const presentingRound = game.status === 'choosing_briscola' && game.round.deal !== null &&
    serverNow < Date.parse(game.round.deal.reviewEndsAt);
  const showSummary = game.roundSummary !== null && serverNow < Date.parse(game.roundSummary.visibleUntil) && !completedTrick;
  const controlledByBot = game.players.some((p) => p.userId === user.id && p.botModel !== null);
  const enabled = connection === 'ready' && !busy && !syncing && !error && !completedTrick && !presentingRound;
  const leading = (game.trick?.cards.length ?? 0) === 0;
  const turnKey = `${game.round.number}:${game.trick?.number}:${game.turn?.userId}:${game.trick?.cards.length}`;
  const selected = selection?.key === turnKey && playable.some((card) => cardKey(card) === cardKey(selection.card))
    ? selection : null;
  const myTurn = game.turn?.userId === user.id && !controlledByBot;
  const canChoose = enabled && game.status === 'choosing_briscola' && game.round.callerUserId === user.id && !controlledByBot;
  const canPlay = enabled && game.status === 'playing' && myTurn;
  const remaining = game.turn?.deadline ? Math.max(0, Math.ceil((Date.parse(game.turn.deadline) - serverNow) / 1000)) : null;
  const paused = game.status === 'paused';
  const finished = game.result !== null && !completedTrick;
  const overlay = dialog !== null || paused || finished || showSummary;
  const closeDialog = () => setDialog(null);
  const practice = game.isPractice;
  const summary = game.roundSummary &&
    ourSide(game.players, user.id, game.roundSummary.score.team0.points, game.roundSummary.score.team1.points);
  const final = game.result && ourSide(game.players, user.id, game.result.finalScores.team0, game.result.finalScores.team1);
  const goHome = () => router.dismissTo('/play');
  const pause = async () => {
    setDialog('menu');
    if (practice && !paused && game.status !== 'finished') await mutate(`/api/rooms/${code}/pause`, {});
  };
  const leave = async () => {
    if (await mutate(`/api/rooms/${code}/leave`, {})) goHome();
  };
  const errorAlert = error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>;
  const signal = signalChoice?.key === turnKey ? signalChoice.signal : null;
  const signalPicker = canPlay && leading && <View style={styles.signalChoices}>
    <Text style={styles.signalTitle}>SEGNO?</Text>
    {signals.map((option) => <ActionButton key={option} compact secondary={signal !== option} selected={signal === option}
      label={option} glyph={`${signalIcons[option]} ${option.toUpperCase()}`}
      onPress={() => setSignalChoice(signal === option ? null : { key: turnKey, signal: option })} />)}
  </View>;
  // Tap-tap, the Gioca button and drag-to-table all end here; only cards the server marked legal are sent.
  const play = async (card = selected?.card) => {
    if (!canPlay || !card || !playable.some((legal) => cardKey(legal) === cardKey(card))) return false;
    const ok = await mutate(`/api/games/${code}/cards`, { ...card, signal: leading ? signal : null });
    if (ok) touchFeedback('play');
    return ok;
  };
  const controls = <>
    {remaining !== null && connection === 'ready' && !paused && <View style={styles.statusRow}><TimerBadge seconds={remaining} /></View>}
    {errorAlert}
    {error ? <ActionButton secondary label="Riprova" onPress={() => void refresh()} />
      : controlledByBot ? <ActionButton label="Riprendi controllo" disabled={!enabled}
        onPress={() => void mutate(`/api/rooms/${code}/resume-control`, {})} />
        : game.status === 'choosing_briscola' ? <ActionButton label="Scegli briscola" disabled={!canChoose} onPress={() => setDialog('trump')} />
          : <ActionButton label={busy ? 'Invio…' : 'Gioca'} disabled={!canPlay || !selected} onPress={() => void play()} />}
  </>;
  return <View style={styles.screen}>
    <LiveTable game={game} userId={user.id} selected={selected?.card ?? null}
      disabled={!canPlay} onSelect={(card) => setSelection({ key: turnKey, card })} onPlay={play}
      onMenu={() => void pause()} onHistory={() => setDialog('history')} controls={controls} prompt={signalPicker || null} completedTrick={completedTrick} onCollected={finishCollection} hidden={overlay} />
    <CenterToast message={announcement} onDone={done} reduced={reduced}
      sticky={connection !== 'ready' ? 'RICONNESSIONE…' : null} />
    <GameDialog title="Scegli la briscola" visible={dialog === 'trump' && !paused && !finished} onClose={closeDialog}>
      <View style={styles.cardRow}>{game.myHand.map((card, index) =>
        <Image key={cardKey(card)} source={cardImage(card)} accessible accessibilityLabel={cardLabel(card)}
          style={[styles.historyCard, index > 0 && styles.overlap]} />)}</View>
      <View style={styles.suitChoices}>{suits.map((suit) => <Pressable key={suit} accessibilityRole="button" accessibilityLabel={suit}
        accessibilityState={{ disabled: !canChoose }} disabled={!canChoose}
        onPress={() => { touchFeedback(); void mutate(`/api/games/${code}/briscola`, { suit }).then((ok) => { if (ok) closeDialog(); }); }}
        style={({ pressed }) => [styles.suit, pressed && styles.suitPressed, !canChoose && styles.suitDisabled]}>
        <Image source={cardImage({ suit, value: 'asso' })} accessible={false} style={styles.suitCard} />
        <Text style={styles.suitLabel}>{suit.toUpperCase()}</Text>
      </Pressable>)}</View>
      {errorAlert}
    </GameDialog>
    <GameDialog title={paused ? 'In pausa' : 'Menu'} visible={!finished && !showSummary && dialog !== 'abandon' && dialog !== 'history' && (dialog === 'menu' || paused)}
      onClose={paused ? undefined : closeDialog}>
      {errorAlert}
      {practice
        ? <ActionButton label={paused ? 'Riprendi' : 'Metti in pausa'} disabled={busy || connection !== 'ready'}
          icon={(color) => <PlayIcon color={color} />}
          onPress={() => { void mutate(`/api/rooms/${code}/${paused ? 'resume' : 'pause'}`, {}).then((ok) => { if (ok && paused) closeDialog(); }); }} />
        : <ActionButton label="Torna al tavolo" onPress={closeDialog} />}
      <View style={styles.tiles}>
        <MenuTile label="Suoni" selected={soundOn} icon={(color) => <VolumeIcon color={color} muted={!soundOn} />}
          onPress={() => setSoundEnabled(!soundOn)} />
        <MenuTile label="Esci" name={practice ? 'Torna a Gioca' : 'Esci e torna dopo'} disabled={practice && (!paused || busy)}
          icon={(color) => <LogOutIcon color={color} />} onPress={goHome} />
        <MenuTile danger label="Abbandona" name={practice ? 'Abbandona allenamento' : 'Abbandona partita'} disabled={busy}
          icon={(color) => <FlagIcon color={color} />} onPress={() => setDialog('abandon')} />
      </View>
      {!practice && <Text style={styles.caption}>Se esci, la partita continua e puoi rientrare da Gioca.</Text>}
    </GameDialog>
    <GameDialog title="Ultima presa" visible={dialog === 'history' && !paused && !finished} onClose={closeDialog}>
      {game.lastTrick && <TrickReview trick={game.lastTrick} players={game.players} userId={user.id} />}
    </GameDialog>
    <ConfirmDialog title="Abbandonare?" visible={dialog === 'abandon'} busy={busy} stay="Resta" confirm="Abbandona"
      text={practice ? 'L’allenamento si chiude e non conta per la classifica.' : 'Un bot prenderà il tuo posto e non potrai rientrare.'}
      onStay={() => setDialog('menu')} onConfirm={() => void leave()}>
      {errorAlert}
    </ConfirmDialog>
    <GameDialog title={`Fine mano ${game.roundSummary?.roundNumber ?? ''}`} visible={showSummary && !finished}>
      <RoundProgress us={summary?.[0] ?? 0} them={summary?.[1] ?? 0} />
    </GameDialog>
    <GameDialog title={won ? 'La partita è vostra!' : 'Vincono gli avversari'} visible={finished}>
      <View style={styles.finalBoard}><ScoreBoard us={final?.[0] ?? 0} them={final?.[1] ?? 0} /></View>
      <Text style={styles.caption}>{game.result?.totalRounds} mani giocate</Text>
      {errorAlert}
      <ActionButton label="Torna a Gioca" disabled={busy} onPress={() => void (practice ? leave() : goHome())} />
    </GameDialog>
  </View>;
}

export default function GameScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { state: session } = useSession();
  const router = useRouter();
  if (!/^[A-Za-z0-9]{6,12}$/.test(code ?? '') || session.status !== 'signedIn') return (
    <View style={styles.loading}>
      <Text style={styles.body}>{session.status === 'loading' ? 'Verifico la sessione…' : 'Accedi per ritrovare il tuo tavolo.'}</Text>
      <ActionButton label="Account" onPress={() => router.replace('/account')} />
    </View>
  );
  return <GameTable key={`${session.user.id}:${code}`} code={code} user={session.user} />;
}
const styles = StyleSheet.create({
  screen: { flex: 1 },
  loading: { flex: 1, justifyContent: 'center', padding: 24, gap: 16, backgroundColor: colors.background },
  body: { color: colors.text, fontSize: 16, lineHeight: 23 },
  caption: { color: colors.muted, fontSize: 13, textAlign: 'center' },
  error: { color: '#ffb4b4', fontSize: 14 },
  cardRow: { flexDirection: 'row', justifyContent: 'center', paddingVertical: 4 },
  historyCard: { width: 58, height: 92, borderRadius: 5, borderWidth: 1.5, borderColor: '#0d0816', backgroundColor: '#fffef8', resizeMode: 'contain' },
  overlap: { marginLeft: -16 },
  tiles: { flexDirection: 'row', gap: 10 },
  suitChoices: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  suit: { flex: 1, alignItems: 'center', gap: 6, padding: 8, paddingBottom: 10, borderRadius: 14, borderWidth: 3, borderColor: '#0d0816',
    borderBottomWidth: 7, backgroundColor: '#7b4ddb' },
  suitPressed: { transform: [{ translateY: 3 }, { scale: 0.97 }], borderBottomWidth: 4 },
  suitDisabled: { opacity: 0.5 },
  suitCard: { width: 60, height: 95, borderRadius: 5, resizeMode: 'contain', backgroundColor: '#fffef8' },
  suitLabel: { color: colors.text, fontSize: 12, fontWeight: '900', fontStyle: 'italic' },
  finalBoard: { alignItems: 'center', transform: [{ scale: 1.5 }], marginVertical: 18 },
  signalChoices: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  signalTitle: { color: colors.text, fontSize: 13, fontWeight: '900', fontStyle: 'italic', textShadowColor: '#0d0816', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6 },
});
