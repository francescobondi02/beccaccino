import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import ActionButton from '@/components/ActionButton';
import GameDialog from '@/components/GameDialog';
import { BotIcon } from '@/components/LobbyIcons';
import { colors, fonts } from '@/constants/theme';
import { botTierLabels } from '@/lib/game';
import { touchFeedback } from '@/lib/haptics';
import type { BotTier } from '@contract/cards';

type Tier = keyof typeof botTierLabels;
const tiers = Object.keys(botTierLabels) as Tier[];
const tones: Record<Tier, string> = { medio: colors.primary, forte: colors.pink, esperto: colors.purple };

// The website's "Scegli la sfida": pick how strong the three bots are, then start. A practice table is yours alone.
export default function PracticeSetup({ visible, starting, onClose, onStart }: {
  visible: boolean; starting: boolean; onClose: () => void; onStart: (tier: BotTier) => void;
}) {
  const [tier, setTier] = useState<Tier>('forte');
  return (
    <GameDialog title="Scegli la sfida." visible={visible} onClose={starting ? undefined : onClose}>
      <Text style={styles.text}>I bot hanno imparato giocando contro sé stessi. Scelgono briscola, carte e segni.</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Difficoltà dei bot" style={styles.tiers}>
        {tiers.map((value) => (
          <Pressable key={value} accessibilityRole="radio" accessibilityState={{ selected: tier === value, disabled: starting }}
            accessibilityLabel={botTierLabels[value]} disabled={starting} onPress={() => { touchFeedback('selection'); setTier(value); }}
            style={({ pressed }) => [styles.tier, tier === value && { backgroundColor: tones[value], borderColor: colors.ink }, pressed && styles.pressed]}>
            <BotIcon size={26} color={tier === value ? colors.ink : colors.text} />
            <Text style={[styles.tierLabel, tier === value && { color: colors.ink }]}>{botTierLabels[value]}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.note}>Gli allenamenti non contano per la classifica e si possono mettere in pausa.</Text>
      {starting && <View accessible accessibilityRole="progressbar" accessibilityLabel="Preparo il tavolo" style={styles.busy}>
        <ActivityIndicator accessible={false} color={colors.primary} />
        <Text style={styles.note}>Il primo avvio dei bot può richiedere fino a un minuto e mezzo.</Text>
      </View>}
      <ActionButton bolt label={starting ? 'Preparo il tavolo…' : 'Inizia la partita'} disabled={starting} onPress={() => onStart(tier)} />
    </GameDialog>
  );
}

const styles = StyleSheet.create({
  text: { color: colors.text, fontSize: 15, lineHeight: 21 },
  tiers: { flexDirection: 'row', gap: 10 },
  tier: { flex: 1, minHeight: 76, alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 12, borderWidth: 2, borderColor: colors.purple,
    backgroundColor: colors.background },
  tierLabel: { ...fonts.label, color: colors.text, fontSize: 13, textAlign: 'center' },
  pressed: { transform: [{ scale: 0.96 }] },
  note: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  busy: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
