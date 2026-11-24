/** Arayüz metinleri. JSX'e doğrudan metin yazılmaz; anahtarlar buradan gelir. */
export const tr = {
  'app.name': 'Sürü Asistanı',
  'app.tagline': 'Konuşarak veya fotoğraf çekerek kayıt girin.',
  'shell.mobile.placeholder': "Ana ekran Faz 05'te geliyor.",
  'shell.desktop.placeholder': "Analiz masası Faz 10'da geliyor.",
  'shell.desktop.nav.today': 'Bugün',
  'dev.reads': 'Okuma',
  'dev.writes': 'Yazma',
} as const;

export type TrKey = keyof typeof tr;
