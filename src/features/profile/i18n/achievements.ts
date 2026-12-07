const names: Record<string, [string, string]> = {
  first_session: ['Langkah Pertama', 'First Session'],
  sessions_100: ['100 Sesi', '100 Sessions'],
  streak_7: ['Konsisten: 7 hari', 'Consistency: 7 days'],
  streak_30: ['Konsisten: 30 hari', 'Consistency: 30 days'],
  streak_100: ['Konsisten: 100 hari', 'Consistency: 100 days'],
  triple_gold: ['Triple Gold', 'Triple Gold'],
  food_30: ['Jurnal Makanan: 30 hari', 'Food Journal: 30 days'],
};

export const achievementKeys = Object.keys(names);
export const achievementName = (key: string, locale: 'id' | 'en') =>
  names[key]?.[locale === 'id' ? 0 : 1] ?? key;
