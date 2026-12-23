// What players see for each bot tier; the API keeps using the tier ids.
export const BOT_TIER_LABELS = {
  medio: "Neonato",
  forte: "Studente",
  esperto: "Anziano al bar",
} as const;

export type SelectableBotTier = keyof typeof BOT_TIER_LABELS;
