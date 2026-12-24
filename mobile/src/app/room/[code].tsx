import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, Share, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import ActionButton from '@/components/ActionButton';
import FitScreen from '@/components/FitScreen';
import GameDialog from '@/components/GameDialog';
import Offset from '@/components/Offset';
import ScreenHeader from '@/components/ScreenHeader';
import { ShareIcon } from '@/components/LobbyIcons';
import WaitingTable from '@/components/WaitingTable';
import { colors, fonts, shared } from '@/constants/theme';
import { useSession } from '@/context/SessionContext';
import useCloseOrHome from '@/hooks/useCloseOrHome';
import useSocketRefresh from '@/hooks/useSocketRefresh';
import type { BotTier } from '@contract/cards';
import type { Room } from '@contract/rooms';
import { botStartTimeoutMs, botTierLabels, botTiers } from '@/lib/game';
import { touchFeedback } from '@/lib/haptics';
import { latestOnly } from '@/lib/latest';
import { sessionRequest, SessionHttpError, type SessionUser } from '@/lib/session';

const defaultBotTier: BotTier = 'medio';

// `registerBack` is how the header's back button (and Android's back key) reach this screen's leave confirmation.
function WaitingRoomView({ code, user, registerBack }: { code: string; user: SessionUser; registerBack: (ask: (() => void) | null) => void }) {
  const router = useRouter();
  const [room, setRoom] = useState<Room | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const lifetime = useRef(new AbortController());
  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    return () => controller.abort();
  }, []);
  const navigate = useRef(router.replace);
  useEffect(() => { navigate.current = router.replace; });
  const toGame = useCallback(() => navigate.current(`/game/${code}`), [code]);
  const [begin] = useState(latestOnly);
  // The room was on screen before the game started.
  const shown = useRef(false);
  const load = useCallback(async () => {
    const signal = lifetime.current.signal;
    const latest = begin();
    try {
      const next = await sessionRequest(`/api/rooms/${code}`, signal) as Room;
      if (signal.aborted || !latest()) return;
      if (next.started) {
        if (shown.current) touchFeedback('success');
        toGame();
        return;
      }
      shown.current = true;
      setRoom(next);
      setError(null);
    } catch (cause) {
      if (!signal.aborted && latest()) setError(cause instanceof Error ? cause.message : 'Non riesco a leggere la stanza.');
    }
  }, [begin, code, toGame]);
  useEffect(() => { void load(); }, [load]);
  useSocketRefresh(
    (socket) => socket.emit('join_room', { roomCode: code }),
    'room_changed', () => void load());

  // Resolves true on success, otherwise the failure (already shown) or false when another action is running.
  const act = async (path: string, body: unknown, timeoutMs?: number): Promise<unknown> => {
    if (busy) return false;
    setBusy(true);
    setError(null);
    try {
      await sessionRequest(path, lifetime.current.signal, body, timeoutMs);
      await load();
      return true;
    } catch (cause) {
      // Reload first: a successful reload clears errors, and this one must stay visible.
      await load();
      if (!lifetime.current.signal.aborted) setError(cause instanceof Error ? cause.message : 'Operazione non riuscita.');
      return cause;
    } finally {
      if (!lifetime.current.signal.aborted) setBusy(false);
    }
  };
  const leave = async () => {
    const result = await act(`/api/rooms/${code}/leave`, { onlyIfWaiting: true });
    if (result === true) router.replace('/play');
    else if (result instanceof SessionHttpError && result.status === 409) toGame();
  };
  const waitingInRoom = room !== null;
  useEffect(() => {
    if (!waitingInRoom) return;
    registerBack(() => setConfirmLeave(true));
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { setConfirmLeave(true); return true; });
    return () => { registerBack(null); subscription.remove(); };
  }, [registerBack, waitingInRoom]);
  const setBots = (tier: BotTier | null) => { if (room?.botTier !== tier) void act(`/api/rooms/${code}/bots`, { tier }); };

  if (!room) return (
    <View style={styles.center}>
      {error ? <>
        <Text accessibilityRole="alert" style={shared.error}>{error}</Text>
        <ActionButton label="Riprova" onPress={() => void load()} />
        <ActionButton secondary label="Torna a Gioca" onPress={() => router.replace('/play')} />
      </> : <ActivityIndicator accessibilityLabel="Entro nella stanza" color={colors.primary} />}
    </View>
  );
  const me = room.players.find((p) => p.userId === user.id);
  const hint = !me || me.team === null ? 'Scegli una squadra per continuare.'
    : me.isReady ? 'Sei pronto. Aspettiamo gli altri giocatori.'
      : room.botTier ? 'Quando tutti sono pronti, si parte. Ai posti liberi pensano i bot.'
        : 'Si parte quando tutti e quattro sono pronti.';
  return (
    <>
      <FitScreen>
        <View style={styles.layout}>
          <View style={styles.body}>
            <View style={styles.side}>
              <View style={styles.codeRow}>
                <Offset color={colors.purple} depth={5} radius={12} style={styles.codeSlot}>
                  <View accessible accessibilityLabel={`Codice stanza ${code.split('').join(' ')}`} style={styles.ticket}>
                    <Text style={styles.ticketLabel}>CODICE STANZA</Text>
                    <Text style={styles.ticketCode}>{code}</Text>
                  </View>
                </Offset>
                <ActionButton compact secondary icon={(color) => <ShareIcon color={color} />} label="Invita amici"
                  onPress={() => void Share.share({ message: `Giochiamo a Beccaccino su BECCA! Codice stanza: ${code}` })} />
              </View>
              <View style={styles.bots}>
                <Text accessibilityRole="header" style={styles.botsTitle}>Si parte anche in pochi.</Text>
                <View style={styles.botsToggle}>
                  <Text style={styles.botsLabel}>Completa i posti liberi con bot</Text>
                  <Switch accessibilityLabel="Completa i posti liberi con bot"
                    accessibilityHint="Ogni modifica ai bot azzera i pronti di tutti." value={room.botTier !== null} disabled={busy}
                    trackColor={{ false: colors.line, true: colors.primary }} thumbColor={colors.text}
                    onValueChange={(on) => setBots(on ? defaultBotTier : null)} />
                </View>
                <View style={styles.tiers}>
                  {botTiers.map((tier) => {
                    const selected = room.botTier === tier;
                    const off = room.botTier === null || busy;
                    return (
                      <Pressable key={tier} accessibilityRole="button" accessibilityLabel={botTierLabels[tier]}
                        accessibilityState={{ selected, disabled: off }} disabled={off}
                        onPress={() => { touchFeedback(); setBots(tier); }}
                        style={[styles.tier, selected && styles.tierOn, room.botTier === null && styles.tierOff]}>
                        <Text style={[styles.tierText, selected && styles.tierTextOn]}>{botTierLabels[tier]}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>
            <View style={styles.main}>
              <WaitingTable players={room.players} userId={user.id} botTier={room.botTier} height={238}
                canSit={(team) => !!me && me.team !== team && !me.isReady && !busy
                  && room.players.filter((p) => p.team === team).length < 2}
                onSit={(team) => void act(`/api/rooms/${code}/choose-team`, { team })} />
            </View>
          </View>
          {error && <Text accessibilityRole="alert" style={shared.error}>{error}</Text>}
          <View style={styles.footer}>
            <Text accessibilityLiveRegion="polite" style={styles.hint}>{hint}</Text>
            <ActionButton compact secondary label="Lascia la stanza" disabled={busy} onPress={() => setConfirmLeave(true)} />
            <ActionButton bolt={!me?.isReady && !busy} label={busy ? 'Preparo il tavolo…' : me?.isReady ? 'Non pronto' : 'Sono pronto!'}
              secondary={me?.isReady} disabled={busy || !me || me.team === null}
              onPress={() => void act(`/api/rooms/${code}/ready`, { isReady: !me?.isReady }, botStartTimeoutMs)} />
          </View>
        </View>
      </FitScreen>
      <GameDialog title="Uscire dalla stanza?" visible={confirmLeave} onClose={() => setConfirmLeave(false)}>
        <Text style={styles.text}>Liberi il tuo posto. Potrai rientrare con il codice finché la partita non inizia.</Text>
        <ActionButton label="Esci dalla stanza" disabled={busy} onPress={() => void leave()} />
        <ActionButton secondary label="Resta" onPress={() => setConfirmLeave(false)} />
      </GameDialog>
    </>
  );
}

export default function RoomScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { state: session } = useSession();
  const router = useRouter();
  const close = useCloseOrHome();
  const askLeave = useRef<(() => void) | null>(null);
  const registerBack = useCallback((ask: (() => void) | null) => { askLeave.current = ask; }, []);
  const valid = /^[A-Za-z0-9]{6,12}$/.test(code ?? '');
  return (
    <SafeAreaView style={shared.screen}>
      <ScreenHeader title="Il tavolo è" accent="quasi pronto." accentColor={colors.primary}
        onBack={() => (askLeave.current ?? close)()} />
      {valid && session.status === 'signedIn'
        ? <WaitingRoomView key={`${session.user.id}:${code}`} code={code} user={session.user} registerBack={registerBack} />
        : <View style={styles.center}>
          <Text style={styles.text}>{session.status === 'loading' ? 'Verifico la sessione…' : 'Accedi per entrare nella stanza.'}</Text>
          <ActionButton label={valid ? 'Accedi' : 'Torna a Gioca'} onPress={() => router.replace(valid ? '/account' : '/play')} />
        </View>}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 14, padding: 24 },
  layout: { gap: 10, paddingHorizontal: 24, paddingVertical: 12, maxWidth: 960, width: '100%', alignSelf: 'center' },
  body: { flexDirection: 'row', gap: 20 },
  side: { width: 252, gap: 12 },
  main: { flex: 1 },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  codeSlot: { flex: 1 },
  ticket: { alignItems: 'center', paddingVertical: 8, borderRadius: 12, borderWidth: 2, borderColor: colors.ink, backgroundColor: colors.primary },
  ticketLabel: { color: colors.ink, fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  ticketCode: { ...fonts.display, color: colors.ink, fontSize: 30, lineHeight: 34, letterSpacing: 3 },
  bots: { gap: 10, padding: 12, borderRadius: 14, borderWidth: 2, borderColor: colors.purple, backgroundColor: colors.surface },
  botsTitle: { ...fonts.display, color: colors.text, fontSize: 16, letterSpacing: -0.4 },
  botsToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  botsLabel: { flex: 1, color: colors.text, fontSize: 13, fontWeight: '700' },
  tiers: { flexDirection: 'row', gap: 6 },
  tier: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2, borderRadius: 8, borderWidth: 2,
    borderColor: colors.purple, backgroundColor: colors.background },
  tierOn: { borderColor: colors.ink, backgroundColor: colors.pink },
  tierOff: { opacity: 0.4 },
  tierText: { color: colors.text, fontSize: 11, fontWeight: '800', textAlign: 'center' },
  tierTextOn: { color: colors.ink },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line },
  hint: { ...fonts.display, flex: 1, color: colors.text, fontSize: 15, lineHeight: 19, letterSpacing: -0.3 },
  text: { ...fonts.body, color: colors.muted, fontSize: 15, lineHeight: 22 },
});
