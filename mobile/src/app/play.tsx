import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import ActionButton from '@/components/ActionButton';
import FitScreen from '@/components/FitScreen';
import { ArrowRightIcon, ArrowUpRightIcon, BotIcon, HashIcon, PlusIcon } from '@/components/LobbyIcons';
import Offset from '@/components/Offset';
import OffsetPressable from '@/components/OffsetPressable';
import Panel from '@/components/Panel';
import ScreenHeader from '@/components/ScreenHeader';
import { colors, fonts, shared } from '@/constants/theme';
import { useSession } from '@/context/SessionContext';
import useSocketRefresh from '@/hooks/useSocketRefresh';
import type { LobbyRooms, Room } from '@contract/rooms';
import { botStartTimeoutMs, displayName } from '@/lib/game';
import { latestOnly } from '@/lib/latest';
import { touchFeedback } from '@/lib/haptics';
import { playSound } from '@/lib/sound';
import { sessionRequest, type SessionUser } from '@/lib/session';

type Lobby = { practice: Room | null; games: Room[]; open: Room[] };
// My practice table apart from my multiplayer rooms, started or not.
const readLobby = ({ activeGames, availableRooms }: LobbyRooms): Lobby => ({
  practice: activeGames.find((room) => room.isPractice) ?? null,
  games: activeGames.filter((room) => !room.isPractice), open: availableRooms });
const roomColors = [colors.primary, colors.pink, colors.purple];
const visibleRooms = 4;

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
    <OffsetPressable radius={10} disabled={disabled} onPress={onPress} style={styles.roomSlot}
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
  );
}

// The website lobby's three entry cards: coloured face, ink text, flat purple shadow.
function ModeCard({ color, icon, title, footer, label, disabled, onPress }: {
  color: string; icon: React.ReactNode; title: string; footer: string; label: string; disabled: boolean; onPress: () => void;
}) {
  return (
    <OffsetPressable radius={14} disabled={disabled} onPress={onPress} accessibilityLabel={label} style={styles.modeSlot}>
      <View style={[styles.mode, { backgroundColor: color }, disabled && styles.roomDisabled]}>
        <View style={styles.modeTop}>{icon}<ArrowUpRightIcon color={colors.ink} /></View>
        <Text style={styles.modeTitle}>{title}</Text>
        <View style={styles.modeFooter}>
          <Text style={styles.modeFooterText}>{footer}</Text>
          <ArrowRightIcon size={18} color={colors.ink} />
        </View>
      </View>
    </OffsetPressable>
  );
}

function LobbyView({ user }: { user: SessionUser }) {
  const router = useRouter();
  const [lobby, setLobby] = useState<Lobby | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState('');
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
    try {
      const path = await action(signal);
      if (!signal.aborted) router.push(path as never);
    } catch (cause) {
      if (signal.aborted) return;
      await load();
      if (!signal.aborted) setError(cause instanceof Error ? cause.message : 'Operazione non riuscita.');
    } finally {
      if (!signal.aborted) setPending(null);
    }
  };
  const startPractice = () => act('practice', async (signal) =>
    `/game/${(await sessionRequest('/api/rooms/practice', signal, { tier: 'forte' }, botStartTimeoutMs) as Room).code}`);
  const create = () => act('create', async (signal) =>
    `/room/${(await sessionRequest('/api/rooms', signal, {}) as Room).code}`);
  const join = (roomCode: string) => act(`join:${roomCode}`, async (signal) =>
    `/room/${(await sessionRequest(`/api/rooms/${roomCode}/join`, signal, {}) as Room).code}`);
  const validCode = /^[A-Z0-9]{6}$/.test(code);
  // My own tables first: the practice game (paused or not), then my multiplayer rooms.
  const mine = lobby ? [...(lobby.practice ? [lobby.practice] : []), ...lobby.games].slice(0, 2) : [];

  return (
    <View style={styles.lobby}>
      <View style={styles.modes}>
        <ModeCard color={colors.primary} icon={<PlusIcon color={colors.ink} />} title="Crea una stanza."
          footer={pending === 'create' ? 'Creo la stanza…' : 'Si gioca'} label="Crea una stanza"
          disabled={!lobby || pending !== null} onPress={() => void create()} />
        {lobby?.practice
          ? <ModeCard color={colors.pink} icon={<BotIcon color={colors.ink} />} title="Scalda la mano." footer="Riprendi" label="Riprendi"
            disabled={pending !== null} onPress={() => router.push(`/game/${lobby.practice!.code}`)} />
          : <ModeCard color={colors.pink} icon={<BotIcon color={colors.ink} />} title="Scalda la mano."
            footer={pending === 'practice' ? 'Preparo il tavolo…' : 'Allenati con i bot'} label="Allenati con i bot"
            disabled={!lobby || pending !== null} onPress={() => void startPractice()} />}
        <Offset color={colors.purpleDeep} depth={4} radius={14} style={styles.modeSlot}>
          <View style={[styles.mode, { backgroundColor: colors.purple }]}>
            <View style={styles.modeTop}><HashIcon color={colors.ink} /></View>
            <Text style={styles.modeTitle}>Hai il codice?</Text>
            <View style={styles.codeRow}>
              <TextInput accessibilityLabel="Codice stanza" placeholder="ABC123" placeholderTextColor="#8d86a6"
                value={code} onChangeText={(value) => setCode(value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                autoCapitalize="characters" autoCorrect={false} maxLength={6} returnKeyType="go"
                onSubmitEditing={() => { if (validCode) void join(code); }}
                selectionColor={colors.primary} style={styles.codeInput} />
              <Pressable accessibilityRole="button" accessibilityLabel="Entra" disabled={!validCode || pending !== null}
                onPress={() => { touchFeedback(); playSound('tap'); void join(code); }}
                style={[styles.codeGo, (!validCode || pending !== null) && styles.codeGoOff]}>
                <ArrowRightIcon size={22} color={validCode ? colors.primary : '#8d86a6'} />
              </Pressable>
            </View>
          </View>
        </Offset>
      </View>
      {pending === 'practice' && <Text style={shared.note}>Il primo avvio dei bot può richiedere fino a un minuto e mezzo.</Text>}
      <View style={styles.main}>
        <View style={styles.listHeader}>
          <Text accessibilityRole="header" style={styles.listTitle}>{mine.length ? 'LE TUE PARTITE' : 'STANZE APERTE'}</Text>
          <View accessible accessibilityLabel={online ? 'Aggiornamento dal vivo attivo' : 'Aggiornamento dal vivo non disponibile'}
            style={styles.live}>
            <View style={[styles.liveDot, online && styles.liveDotOn]} />
            <Text style={styles.liveText}>{online ? 'Connesso' : 'Offline'}</Text>
          </View>
        </View>
        {error && <Text accessibilityRole="alert" style={shared.error}>{error}</Text>}
        {!lobby && !error && <ActivityIndicator accessibilityLabel="Carico le stanze" color={colors.primary} />}
        <View style={styles.rooms}>
          {mine.map((room, index) => <RoomCard key={room.code} room={room} index={index} label={room.isPractice ? 'Riprendi' : 'Rientra'}
            me={user.id} disabled={pending !== null} onPress={() => router.push(`/${room.started ? 'game' : 'room'}/${room.code}`)} />)}
        </View>
        {mine.length > 0 && lobby && lobby.open.length > 0 && <Text accessibilityRole="header" style={styles.listTitle}>STANZE APERTE</Text>}
        <View style={styles.rooms}>
          {lobby?.open.slice(0, visibleRooms - mine.length).map((room, index) =>
            <RoomCard key={room.code} room={room} index={index + 1} label="Entra" me={user.id}
              disabled={pending !== null} onPress={() => void join(room.code)} />)}
        </View>
        {lobby && lobby.open.length === 0 && mine.length === 0 && (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Nessuna stanza aperta.</Text>
            <Text style={shared.body}>Creane una e condividi il codice: i posti vuoti li possono coprire i bot.</Text>
          </View>
        )}
        {lobby && lobby.open.length > visibleRooms - mine.length &&
          <Text style={shared.note}>Altre stanze disponibili: entra con il codice.</Text>}
      </View>
    </View>
  );
}

export default function PlayScreen() {
  const router = useRouter();
  const { state: session } = useSession();
  return (
    <SafeAreaView style={shared.screen}>
      <ScreenHeader title="Scegli come" accent="giocare." onBack={() => router.dismissTo('/')} />
      <FitScreen>
        {session.status === 'signedIn' ? <LobbyView key={session.user.id} user={session.user} /> : (
          <Panel style={styles.signedOut}>
            <Text style={shared.eyebrow}>✳︎  SERVE UN ACCOUNT</Text>
            <Text accessibilityRole="header" style={styles.title}>Siediti al tavolo.</Text>
            <Text style={shared.body}>Accedi con il tuo account BECCA per allenarti con i bot o giocare con gli amici.</Text>
            <ActionButton bolt label="Accedi per giocare" onPress={() => router.navigate('/account')} />
          </Panel>
        )}
      </FitScreen>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  lobby: { gap: 12, paddingHorizontal: 24, paddingVertical: 12, maxWidth: 960, width: '100%', alignSelf: 'center' },
  modes: { flexDirection: 'row', gap: 14 },
  modeSlot: { flex: 1 },
  mode: { height: 146, justifyContent: 'space-between', padding: 14, borderRadius: 14, borderWidth: 2, borderColor: colors.ink },
  modeTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 28 },
  modeTitle: { ...fonts.display, color: colors.ink, fontSize: 22, lineHeight: 26, letterSpacing: -0.8 },
  modeFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8,
    borderTopWidth: 1, borderTopColor: '#14141640' },
  modeFooterText: { color: colors.ink, fontSize: 14, fontWeight: '800' },
  main: { gap: 10 },
  rooms: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  roomSlot: { width: '48.6%' },
  signedOut: { maxWidth: 520, alignSelf: 'center', margin: 20 },
  title: { ...fonts.display, color: colors.text, fontSize: 28 },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  codeInput: { flex: 1, height: 44, borderRadius: 8, borderWidth: 2, borderColor: colors.ink, paddingHorizontal: 12,
    color: colors.text, backgroundColor: '#241d33', fontSize: 16, fontWeight: '800', letterSpacing: 3 },
  codeGo: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: colors.ink },
  codeGoOff: { opacity: 0.55 },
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
