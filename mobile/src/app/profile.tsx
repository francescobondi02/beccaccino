import { Redirect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Keyboard, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import ActionButton from '@/components/ActionButton';
import ConfirmDialog from '@/components/ConfirmDialog';
import Entrance from '@/components/Entrance';
import { CrownIcon, UsersIcon } from '@/components/LobbyIcons';
import ScreenHeader from '@/components/ScreenHeader';
import { colors, fonts, hard, shared } from '@/constants/theme';
import { useSession } from '@/context/SessionContext';
import { readUser, sessionRequest, SessionHttpError, type SessionUser } from '@/lib/session';

type RecentGame = {
  id: number; code: string; date: string; result: 'Vittoria' | 'Sconfitta';
  myTeamPoints: number; opponentTeamPoints: number; teammates: string[]; opponents: string[];
};
type UserStats = { totalGames: number; wins: number; winRate: number; totalPoints: number; recentGames: RecentGame[] };

// Render can be asleep on the first request: give it time before calling it a failure.
const statsTimeoutMs = 35_000;
// Mirrors backend/src/utils/validateUsername.ts.
const usernameMin = 3;
const usernameMax = 20;

function StatTile({ label, value, background, light, index }: { label: string; value: string | number; background: string; light?: boolean; index: number }) {
  const color = light ? colors.text : colors.ink;
  return (
    <Entrance index={index} style={styles.tileSlot}>
      <View accessible accessibilityLabel={`${label}: ${value}`} style={[styles.tile, { backgroundColor: background }]}>
        <Text style={[styles.tileValue, { color }]}>{value}</Text>
        <Text numberOfLines={1} style={[styles.tileLabel, { color }]}>{label.toUpperCase()}</Text>
      </View>
    </Entrance>
  );
}

function GameRow({ game, index }: { game: RecentGame; index: number }) {
  const won = game.result === 'Vittoria';
  const date = new Date(game.date).toLocaleDateString('it-IT');
  const partners = game.teammates.length ? ` · con ${game.teammates.join(', ')}` : '';
  return (
    <Entrance index={index + 4}>
    <View accessible accessibilityLabel={`${game.result} contro ${game.opponents.join(', ')}, ${game.myTeamPoints} a ${game.opponentTeamPoints}, ${date}`}
      style={styles.game}>
      <View style={[styles.gameIcon, { backgroundColor: won ? colors.primary : colors.purple }]}>
        {won ? <CrownIcon size={20} color={colors.ink} /> : <UsersIcon size={20} color={colors.text} />}
      </View>
      <View style={styles.gameText}>
        <Text numberOfLines={1} style={styles.gameTitle}>vs {game.opponents.join(', ')}</Text>
        <Text numberOfLines={1} style={styles.gameMeta}>{date}{partners}</Text>
      </View>
      <View style={styles.gameScore}>
        <Text style={[styles.gameResult, { color: won ? colors.primary : colors.pink }]}>{game.result.toUpperCase()}</Text>
        <Text style={styles.gameMeta}>{game.myTeamPoints} - {game.opponentTeamPoints}</Text>
      </View>
    </View>
    </Entrance>
  );
}

function Profile({ user }: { user: SessionUser }) {
  const router = useRouter();
  const { logout, updateUser } = useSession();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(user.username);
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    sessionRequest('/api/users/me/stats', controller.signal, undefined, statsTimeoutMs).then(
      (data) => { setStats(data as UserStats); setFailed(false); },
      () => { if (!controller.signal.aborted) setFailed(true); },
    );
    return () => controller.abort();
  }, [attempt]);
  const reload = useCallback(() => { setFailed(false); setStats(null); setAttempt((value) => value + 1); }, []);

  const startEditing = () => { setDraft(user.username); setNameError(null); setEditing(true); };
  const stopEditing = () => { Keyboard.dismiss(); setEditing(false); };
  const saveName = async () => {
    const name = draft.trim();
    if (name.length < usernameMin || name.length > usernameMax) { setNameError(`Da ${usernameMin} a ${usernameMax} caratteri.`); return; }
    if (name === user.username) { stopEditing(); return; }
    setSaving(true);
    setNameError(null);
    try {
      updateUser(readUser(await sessionRequest('/api/users/me', new AbortController().signal, { username: name }, undefined, 'PATCH')));
      stopEditing();
    } catch (cause) {
      setNameError(cause instanceof SessionHttpError && cause.status === 409 ? 'Questo nome utente è già in uso.'
        : cause instanceof Error ? cause.message : 'Non riesco a cambiare il nome.');
    } finally {
      setSaving(false);
    }
  };

  const leave = () => { router.dismissTo('/'); void logout(); };
  const deleteAccount = async () => {
    setDeleting(true);
    setError(null);
    try {
      await sessionRequest('/api/users/me', new AbortController().signal, undefined, undefined, 'DELETE');
      setConfirmDelete(false);
      leave();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Non riesco a eliminare l’account.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <SafeAreaView style={shared.screen}>
      <ScreenHeader title="Il mio" accent="profilo" accentColor={colors.primary} onBack={() => router.dismissTo('/')} />
      <View style={styles.layout}>
        <ScrollView style={styles.side} contentContainerStyle={styles.sideContent} showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          <View style={styles.identity}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{user.username.slice(0, 2).toUpperCase()}</Text></View>
            <View style={styles.identityText}>
              <Text style={styles.eyebrow}>NOME UTENTE</Text>
              {editing
                ? <TextInput accessibilityLabel="Nome utente" value={draft} onChangeText={setDraft} maxLength={usernameMax} autoFocus
                  autoCapitalize="none" autoCorrect={false} autoComplete="username" textContentType="username" returnKeyType="done"
                  onSubmitEditing={() => void saveName()} selectionColor={colors.primary} style={styles.nameInput} />
                : <Text numberOfLines={1} accessibilityRole="header" style={styles.username}>{user.username}</Text>}
            </View>
          </View>
          {editing && <>
            <Text accessibilityRole={nameError ? 'alert' : undefined} style={nameError ? shared.error : shared.note}>
              {nameError ?? `Da ${usernameMin} a ${usernameMax} caratteri`}</Text>
            <View style={styles.editRow}>
              <View style={styles.editCell}><ActionButton compact label={saving ? 'Salvo…' : 'Salva'} disabled={saving} onPress={() => void saveName()} /></View>
              <View style={styles.editCell}><ActionButton compact secondary label="Annulla" disabled={saving} onPress={stopEditing} /></View>
            </View>
          </>}
          <ActionButton bolt label="Fammi giocare" onPress={() => router.navigate('/play')} />
          {!editing && <ActionButton secondary label="Cambia nome" onPress={startEditing} />}
          <ActionButton secondary label="Esci dall’account" onPress={leave} />
          <ActionButton secondary compact label="Elimina account" onPress={() => { setError(null); setConfirmDelete(true); }} />
        </ScrollView>
        <ScrollView style={styles.main} contentContainerStyle={styles.mainContent} showsVerticalScrollIndicator={false}>
          {failed ? (
            <View accessibilityRole="alert" style={styles.state}>
              <Text style={styles.stateTitle}>Impossibile caricare le statistiche</Text>
              <ActionButton compact label="Riprova" onPress={reload} />
            </View>
          ) : !stats ? (
            <View accessible accessibilityRole="progressbar" accessibilityLabel="Carico le statistiche" style={styles.state}>
              <ActivityIndicator accessible={false} color={colors.primary} />
            </View>
          ) : <>
            <Text accessibilityRole="header" style={styles.section}>I TUOI NUMERI.</Text>
            <View style={styles.tiles}>
              <StatTile index={0} label="Partite" value={stats.totalGames} background={colors.purple} light />
              <StatTile index={1} label="Vittorie" value={stats.wins} background={colors.primary} />
              <StatTile index={2} label="% vittorie" value={`${stats.winRate}%`} background={colors.pink} />
              <StatTile index={3} label="Punti" value={stats.totalPoints} background={colors.purpleDeep} light />
            </View>
            <Text accessibilityRole="header" style={styles.section}>PARTITE RECENTI.</Text>
            {stats.recentGames.length === 0
              ? <Text style={shared.body}>Nessuna partita completata ancora. Gioca la prima per vedere i tuoi numeri!</Text>
              : stats.recentGames.map((game, index) => <GameRow key={game.id} game={game} index={index} />)}
          </>}
        </ScrollView>
      </View>
      <ConfirmDialog title="Eliminare l’account?" visible={confirmDelete} busy={deleting} stay="Annulla" confirm="Elimina"
        text="Non si può annullare: tutti i tuoi dati verranno eliminati per sempre."
        onStay={() => setConfirmDelete(false)} onConfirm={() => void deleteAccount()}>
        {error && <Text accessibilityRole="alert" style={shared.error}>{error}</Text>}
      </ConfirmDialog>
    </SafeAreaView>
  );
}

export default function ProfileScreen() {
  const { state } = useSession();
  if (state.status === 'loading') return <SafeAreaView style={[shared.screen, styles.center]}><ActivityIndicator color={colors.primary} /></SafeAreaView>;
  if (state.status !== 'signedIn') return <Redirect href="/account" />;
  return <Profile key={state.user.id} user={state.user} />;
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  layout: { flex: 1, flexDirection: 'row', gap: 20, paddingHorizontal: 20 },
  side: { width: 270, flexGrow: 0 },
  sideContent: { gap: 12, paddingVertical: 14 },
  main: { flex: 1 },
  mainContent: { gap: 12, paddingVertical: 14, paddingBottom: 30 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  avatar: { width: 64, height: 64, borderRadius: 16, borderWidth: 3, borderColor: colors.ink, backgroundColor: colors.purple,
    alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-4deg' }], ...hard(colors.purpleDeep, 4) },
  avatarText: { ...fonts.display, color: colors.ink, fontSize: 26 },
  identityText: { flex: 1 },
  eyebrow: { color: colors.pink, fontSize: 10, fontWeight: '800', letterSpacing: 1.4 },
  username: { ...fonts.display, color: colors.text, fontSize: 26 },
  nameInput: { minHeight: 44, borderRadius: 7, borderWidth: 2, borderColor: colors.primary, paddingHorizontal: 12, color: colors.text,
    backgroundColor: colors.background, fontSize: 20, fontWeight: '800' },
  editRow: { flexDirection: 'row', gap: 10 },
  editCell: { flex: 1 },
  section: { ...fonts.display, color: colors.primary, fontSize: 18 },
  tiles: { flexDirection: 'row', gap: 10 },
  tileSlot: { flex: 1 },
  tile: { paddingVertical: 12, paddingHorizontal: 8, alignItems: 'center', borderRadius: 12, borderWidth: 3, borderColor: colors.ink,
    ...hard(colors.ink, 3) },
  tileValue: { ...fonts.display, fontSize: 30, lineHeight: 34 },
  tileLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },
  game: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 12, borderWidth: 2, borderColor: colors.line,
    backgroundColor: colors.surface },
  gameIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  gameText: { flex: 1 },
  gameTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  gameMeta: { color: colors.muted, fontSize: 12 },
  gameScore: { alignItems: 'flex-end' },
  gameResult: { ...fonts.display, fontSize: 14 },
  state: { alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 40 },
  stateTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
});
