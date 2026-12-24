import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import ActionButton from '@/components/ActionButton';
import FitScreen from '@/components/FitScreen';
import HomeHeroArt from '@/components/HomeHeroArt';
import Logo from '@/components/Logo';
import OutlineText from '@/components/OutlineText';
import SoundToggle from '@/components/SoundToggle';
import Ticker from '@/components/Ticker';
import { colors, fonts, hard, shared } from '@/constants/theme';
import { useSession } from '@/context/SessionContext';
import { touchFeedback } from '@/lib/haptics';
import { playSound } from '@/lib/sound';

const headline = { ...fonts.display, color: colors.text, fontSize: 38, lineHeight: 40, letterSpacing: -2 } as const;

function TextLink({ label, hint, onPress }: { label: string; hint: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} hitSlop={8}
      onPress={() => { touchFeedback(); playSound('tap'); onPress(); }}
      style={({ pressed }) => [styles.link, pressed && styles.linkPressed]}>
      <Text style={styles.linkText}>{label} ↗︎</Text>
    </Pressable>
  );
}

// Same hero as the website landing page: wordmark, headline, call to action on the left, violet stage on the right.
export default function HomeScreen() {
  const router = useRouter();
  const { state: session } = useSession();
  const signedIn = session.status === 'signedIn';
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Screen minus header, ticker strip and paddings: the stage fills the rest.
  const stageHeight = Math.max(200, height - insets.top - insets.bottom - 44 - 24 - 34 - 12);

  return (
    <SafeAreaView style={shared.screen}>
      <FitScreen>
        <View style={styles.content}>
          <View style={styles.header}>
            <Logo />
            <View style={styles.headerActions}>
              <SoundToggle />
              <Pressable accessibilityRole="button" disabled={session.status === 'loading'}
                accessibilityLabel={signedIn ? `Account di ${session.user.username}` : 'Accedi'}
                onPress={() => { touchFeedback(); playSound('tap'); router.navigate('/account'); }}
                style={({ pressed }) => [styles.profile, !signedIn && styles.profileGuest, pressed && styles.pressed]}>
                {signedIn && <View style={styles.avatar}><Text style={styles.avatarText}>{session.user.username.slice(0, 1).toUpperCase()}</Text></View>}
                <Text numberOfLines={1} style={[styles.profileName, !signedIn && styles.profileNameGuest]}>{signedIn ? session.user.username : 'Accedi'}</Text>
              </Pressable>
            </View>
          </View>
          <View style={styles.body}>
            <View style={styles.copy}>
              <View style={styles.wordmark}>
                <Text style={styles.wordmarkText}>BECCACCINO</Text>
                <View style={styles.badge}><Text style={styles.badgeText}>ONLINE</Text></View>
              </View>
              <View accessible accessibilityRole="header" accessibilityLabel="Non è solo fortuna.">
                <View style={styles.row} importantForAccessibility="no-hide-descendants">
                  <Text style={headline}>NON È </Text>
                  <OutlineText style={headline} color={colors.text}>SOLO</OutlineText>
                </View>
                <Text importantForAccessibility="no-hide-descendants" style={[headline, styles.accent]}>FORTUNA.</Text>
              </View>
              <Text style={shared.body}>Sfida la chat di gruppo. Trova il tuo socio.{'\n'}Fai quella presa che non si dimentica</Text>
              <View style={styles.actions}>
                <ActionButton bolt label="Fammi giocare" onPress={() => router.navigate('/play')} />
                <View style={styles.links}>
                  <TextLink label="Come si gioca" hint="Squadre, briscola e segni in cinque schede" onPress={() => router.navigate('/rules')} />
                  <TextLink label="Prova una presa" hint="Una presa guidata per imparare i comandi" onPress={() => router.navigate('/tutorial')} />
                </View>
              </View>
              <View style={styles.note}>
                <View style={styles.people} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  {[['G', colors.purple], ['L', colors.pink], ['M', colors.primary], ['Tu', '#282631']].map(([name, color]) => (
                    <View key={name} style={[styles.person, { backgroundColor: color }]}>
                      <Text style={[styles.personText, name === 'Tu' && { color: colors.text }]}>{name}</Text>
                    </View>
                  ))}
                </View>
                <Text style={shared.note}>4 giocatori. 2 squadre.{'\n'}<Text style={styles.noteStrong}>{'Un sacco di "ma le hai contate?"'}</Text></Text>
              </View>
            </View>
            <HomeHeroArt stageHeight={stageHeight} />
          </View>
        </View>
      </FitScreen>
      <View style={styles.tickerRoom} />
      <Ticker />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 24, paddingVertical: 10, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: 190, paddingLeft: 4, paddingRight: 14, height: 44,
    borderRadius: 22, borderWidth: 2, borderColor: colors.purple, backgroundColor: colors.surface },
  profileGuest: { paddingLeft: 18, borderRadius: 8, borderColor: colors.ink, backgroundColor: colors.primary },
  pressed: { transform: [{ translateX: 2 }, { translateY: 2 }] },
  avatar: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  avatarText: { color: colors.ink, fontSize: 16, fontWeight: '900', fontStyle: 'italic' },
  profileName: { flexShrink: 1, color: colors.text, fontSize: 14, fontWeight: '800' },
  profileNameGuest: { color: colors.ink },
  body: { flexDirection: 'row', alignItems: 'stretch', gap: 28 },
  copy: { flex: 1, justifyContent: 'center', gap: 10 },
  wordmark: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wordmarkText: { color: colors.pink, fontSize: 21, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.8 },
  badge: { paddingHorizontal: 9, paddingVertical: 2, borderRadius: 7, borderWidth: 2, borderColor: colors.ink, backgroundColor: colors.primary,
    ...hard(colors.purple, 3) },
  badgeText: { color: colors.ink, fontSize: 15, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.5 },
  row: { flexDirection: 'row', alignItems: 'center' },
  accent: { color: colors.primary, textShadowColor: '#9560ff70', textShadowOffset: { width: 3, height: 3 }, textShadowRadius: 0 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  links: { gap: 2 },
  link: { minHeight: 24, justifyContent: 'center' },
  linkPressed: { opacity: 0.6 },
  linkText: { color: colors.text, fontSize: 13, fontWeight: '700' },
  note: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  people: { flexDirection: 'row', paddingLeft: 6 },
  person: { width: 26, height: 26, marginLeft: -6, borderRadius: 8, borderWidth: 2, borderColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  personText: { color: '#15151b', fontSize: 11, fontWeight: '900' },
  noteStrong: { color: colors.text, fontWeight: '600' },
  tickerRoom: { height: 30 },
});
