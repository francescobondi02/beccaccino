import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import ActionButton from '@/components/ActionButton';
import Entrance from '@/components/Entrance';
import FitScreen from '@/components/FitScreen';
import NewGameMenu from '@/components/NewGameMenu';
import OffsetPressable from '@/components/OffsetPressable';
import PracticeSetup from '@/components/PracticeSetup';
import Panel from '@/components/Panel';
import ScreenHeader from '@/components/ScreenHeader';
import { colors, fonts, shared } from '@/constants/theme';
import { useSession } from '@/context/SessionContext';
import useSocketRefresh from '@/hooks/useSocketRefresh';
import type { BotTier } from '@contract/cards';
import type { LobbyRooms, Room } from '@contract/rooms';
import { botStartTimeoutMs, displayName } from '@/lib/game';
import { latestOnly } from '@/lib/latest';
import { sessionRequest, SessionHttpError, type SessionUser } from '@/lib/session';

type Lobby = { practice: Room | null; games: Room[]; open: Room[] };
// My practice table apart from my multiplayer rooms, started or not.
const readLobby = ({ activeGames, availableRooms }: LobbyRooms): Lobby => ({
  practice: activeGames.find((room) => room.isPractice) ?? null,
  games: activeGames.filter((room) => !room.isPractice), open: availableRooms });
const roomColors = [colors.primary, colors.pink, colors.purple];

function Seats({ room }: { room: Room }) {
  return (
    <View style={styles.seats}>{[0, 1, 2, 3].map((index) =>
      <View key={index} style={[styles.seat, index < room.players.length && styles.seatTaken]} />)}</View>
  );
}

function RoomCard({ room, index, label, me, disabled, onPress }: {
  room: Room; index: number; label: string; me: number; disabled: boolean; onPress: () => void;
}) {
  const names = room.isPractice ? `${room.pausedAt ? 'In pausa · ' : ''}Contro i bot`
    : room.players.map((p) => p.userId === me ? 'Tu' : displayName(p.user.username))
      .sort((a, b) => Number(b === 'Tu') - Number(a === 'Tu')).join(', ');
  return (
    <Entrance index={index} style={styles.roomSlot}>
    <OffsetPressable radius={10} disabled={disabled} onPress={onPress}
      accessibilityLabel={room.isPractice ? `${label} ${room.code}, ${names}` : `${label} ${room.code}, ${room.players.length} su 4: ${names}`}>
      <View style={[styles.room, { backgroundColor: roomColors[index % roomColors.length] }, disabled && styles.roomDisabled]}>
        <View style={styles.roomText}>
          <Text style={styles.roomCode}>{room.code}</Text>
          <Text numberOfLines={1} style={styles.roomNames}>{names}</Text>
        </View>
        <Seats room={room} />
        <Text style={styles.roomAction}>{label.toUpperCase()} ›</Text>
      </View>
    </OffsetPressable>
    </Entrance>
  );
}

function LobbyView({ user }: { user: SessionUser }) {
  const router = useRouter();
  const [lobby, setLobby] = useState<Lobby | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeRoom, setActiveRoom] = useState<string | null>(null);
  const [settingUp, setSettingUp] = useState(false);
  const request = useRef<AbortController | null>(null);
  const [begin] = useState(latestOnly);

  const load = useCallback(async () => {
    const signal = request.current?.signal;
    if (!signal) return;
    const latest = begin();
    try {
      const next = readLobby(await sessionRequest('/api/rooms/available', signal) as LobbyRooms);
      if (!signal.aborted && latest()) { setLobby(next); setError(null); }
    } catch (cause) {
      if (!signal.aborted && latest()) setError(cause instanceof Error ? cause.message : 'Non riesco a caricare le stanze.');
    }
  }, [begin]);
  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    request.current = controller;
    setPending(null);
    void load();
    return () => { controller.abort(); request.current = null; };
  }, [load]));
  const { online } = useSocketRefresh((socket) => socket.emit('join_lobby'), 'lobby_changed', () => void load());

  // Every action that creates or joins a room goes through here: one at a time, errors shown inline.
  const act = async (key: string, action: (signal: AbortSignal) => Promise<string>) => {
    const signal = request.current?.signal;
    if (!signal || pending) return;
    setPending(key);
    setError(null);
    setActiveRoom(null);
    try {
      const path = await action(signal);
      if (!signal.aborted) router.push(path as never);
    } catch (cause) {
      if (signal.aborted) return;
      await load();
      if (!signal.aborted) {
        setError(cause instanceof Error ? cause.message : 'Operazione non riuscita.');
        setActiveRoom(cause instanceof SessionHttpError ? cause.activeRoomCode ?? null : null);
      }
    } finally {
      if (!signal.aborted) setPending(null);
    }
  };
  const startPractice = (tier: BotTier) => act('practice', async (signal) =>
    `/game/${(await sessionRequest('/api/rooms/practice', signal, { tier }, botStartTimeoutMs) as Room).code}`);
  const create = () => act('create', async (signal) =>
    `/room/${(await sessionRequest('/api/rooms', signal, {}) as Room).code}`);
  const join = (roomCode: string) => act(`join:${roomCode}`, async (signal) =>
    `/room/${(await sessionRequest(`/api/rooms/${roomCode}/join`, signal, {}) as Room).code}`);
  // My own tables first: the practice game (paused or not), then my multiplayer rooms.
  const mine = lobby ? [...(lobby.practice ? [lobby.practice] : []), ...lobby.games] : [];

  return (
    <View style={styles.body}>
      <ScrollView contentContainerStyle={styles.lobby} showsVerticalScrollIndicator={false}>
        <View style={styles.listHeader}>
          <Text accessibilityRole="header" style={styles.listTitle}>{mine.length ? 'LE TUE PARTITE' : 'STANZE APERTE'}</Text>
          <View accessible accessibilityLabel={online ? 'Aggiornamento dal vivo attivo' : 'Aggiornamento dal vivo non disponibile'}
            style={styles.live}>
            <View style={[styles.liveDot, online && styles.liveDotOn]} />
            <Text style={styles.liveText}>{online ? 'Connesso' : 'Offline'}</Text>
          </View>
        </View>
        {error && <Text accessibilityRole="alert" style={shared.error}>{error}</Text>}
        {activeRoom && <ActionButton compact label={`Rientra in ${activeRoom}`}
          onPress={() => router.push(`/${[...(lobby?.games ?? [])].find((room) => room.code === activeRoom)?.started ? 'game' : 'room'}/${activeRoom}` as never)} />}
        {!lobby && !error && <ActivityIndicator accessibilityLabel="Carico le stanze" color={colors.primary} />}
        <View style={styles.rooms}>
          {mine.map((room, index) => <RoomCard key={room.code} room={room} index={index} label={room.isPractice ? 'Riprendi' : 'Rientra'}
            me={user.id} disabled={pending !== null} onPress={() => router.push(`/${room.started ? 'game' : 'room'}/${room.code}`)} />)}
        </View>
        {mine.length > 0 && lobby && lobby.open.length > 0 && <Text accessibilityRole="header" style={styles.listTitle}>STANZE APERTE</Text>}
        <View style={styles.rooms}>
          {lobby?.open.map((room, index) =>
            <RoomCard key={room.code} room={room} index={index + 1} label="Entra" me={user.id}
              disabled={pending !== null} onPress={() => void join(room.code)} />)}
        </View>
        {lobby && lobby.open.length === 0 && mine.length === 0 && (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Nessuna stanza aperta.</Text>
            <Text style={shared.body}>Tocca + per crearne una o allenarti con i bot.</Text>
          </View>
        )}
      </ScrollView>
      <NewGameMenu busy={pending !== null || !lobby}
        create={{ label: 'Crea stanza', a11y: 'Crea una stanza', busyLabel: pending === 'create' ? 'Creo…' : undefined,
          disabled: !lobby || pending !== null, onPress: () => void create() }}
        practice={lobby?.practice
          ? { label: 'Pratica', a11y: 'Riprendi allenamento', disabled: pending !== null, onPress: () => router.push(`/game/${lobby.practice!.code}`) }
          : { label: 'Pratica', a11y: 'Allenati con i bot', busyLabel: pending === 'practice' ? 'Preparo…' : undefined,
            disabled: !lobby || pending !== null, onPress: () => setSettingUp(true) }}
        onJoin={(roomCode) => void join(roomCode)} />
      <PracticeSetup visible={settingUp} starting={pending === 'practice'} onClose={() => setSettingUp(false)}
        onStart={(tier) => { void startPractice(tier).then(() => setSettingUp(false)); }} />
    </View>
  );
}

export default function PlayScreen() {
  const router = useRouter();
  const { state: session } = useSession();
  return (
    <SafeAreaView style={shared.screen}>
      <ScreenHeader title="Scegli come" accent="giocare." onBack={() => router.dismissTo('/')} />
      {session.status === 'signedIn' ? <LobbyView key={session.user.id} user={session.user} /> : (
        <FitScreen>
          <Panel style={styles.signedOut}>
            <Text style={shared.eyebrow}>✳︎  SERVE UN ACCOUNT</Text>
            <Text accessibilityRole="header" style={styles.title}>Siediti al tavolo.</Text>
            <Text style={shared.body}>Accedi con il tuo account BECCA per allenarti con i bot o giocare con gli amici.</Text>
            <ActionButton bolt label="Accedi per giocare" onPress={() => router.navigate('/account')} />
          </Panel>
        </FitScreen>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  lobby: { gap: 12, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 120, maxWidth: 960, width: '100%', alignSelf: 'center' },
  rooms: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  roomSlot: { flexGrow: 1, flexBasis: 320 },
  signedOut: { maxWidth: 520, alignSelf: 'center', margin: 20 },
  title: { ...fonts.display, color: colors.text, fontSize: 28 },
  listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  listTitle: { ...fonts.display, color: colors.primary, fontSize: 18 },
  live: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 28, borderRadius: 14, borderWidth: 1,
    borderColor: colors.line },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.line },
  liveDotOn: { backgroundColor: colors.primary },
  liveText: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  empty: { gap: 6, padding: 18, borderRadius: 12, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.line },
  emptyTitle: { ...fonts.display, color: colors.text, fontSize: 20 },
  room: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingHorizontal: 16, paddingVertical: 8,
    borderRadius: 10, borderWidth: 2, borderColor: colors.ink },
  roomDisabled: { opacity: 0.6 },
  roomText: { flex: 1 },
  roomCode: { ...fonts.display, color: colors.ink, fontSize: 20, letterSpacing: 1 },
  roomNames: { color: colors.ink, fontSize: 12, fontWeight: '600' },
  seats: { flexDirection: 'row', gap: 4 },
  seat: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: colors.ink },
  seatTaken: { backgroundColor: colors.ink },
  roomAction: { color: colors.ink, fontSize: 13, fontWeight: '900', fontStyle: 'italic' },
});
