/** Arayüz metinleri. JSX'e doğrudan metin yazılmaz; anahtarlar buradan gelir. */
export const tr = {
  'app.name': 'Sürü Asistanı',
  'app.tagline': 'Konuşarak veya fotoğraf çekerek kayıt girin.',
  'shell.mobile.placeholder': "Ana ekran Faz 05'te geliyor.",
  'shell.desktop.placeholder': "Analiz masası Faz 10'da geliyor.",
  'shell.desktop.nav.today': 'Bugün',
  'auth.error.popupBlocked': 'Giriş penceresi engellendi. Tarayıcıda açılır pencereye izin verin.',
  'auth.error.network': 'Bağlantı yok. İnternete bağlanınca tekrar deneyin.',
  'auth.error.invalidEmail': 'E-posta adresi geçersiz görünüyor.',
  'auth.error.linkInvalid':
    'Bu giriş bağlantısı geçersiz veya süresi dolmuş. Yeni bir bağlantı isteyin.',
  'auth.error.emailMismatch': 'Bağlantının gönderildiği e-posta adresini yazın.',
  'auth.error.unknown': 'Giriş yapılamadı. Biraz sonra tekrar deneyin.',
  'tenant.error.limit': 'Bu hesapla daha fazla işletme oluşturulamaz.',
  'tenant.error.invalid': 'Cevaplarda bir sorun var. Gözden geçirip tekrar deneyin.',
  'tenant.error.failed': 'İşletme oluşturulamadı. Tekrar deneyin; kaydınız çiftlenmez.',
  'tenant.error.claimsPending':
    'İşletmeniz oluşturuldu, yetkiler hazırlanıyor. Birkaç saniye sonra tekrar deneyin.',
  'dev.reads': 'Okuma',
  'dev.writes': 'Yazma',

  'stage.suckling_calf': 'Süt buzağı',
  'stage.weaned_calf': 'Sütten kesilmiş buzağı',
  'stage.heifer': 'Düve',
  'stage.pregnant_heifer': 'Gebe düve',
  'stage.young_bull': 'Dana',
  'stage.lactating_cow': 'Sağmal inek',
  'stage.dry_cow': 'Kuru dönem',
  'stage.abbr.suckling_calf': 'SB',
  'stage.abbr.weaned_calf': 'KB',
  'stage.abbr.heifer': 'DÜ',
  'stage.abbr.pregnant_heifer': 'GD',
  'stage.abbr.young_bull': 'DA',
  'stage.abbr.lactating_cow': 'SĞ',
  'stage.abbr.dry_cow': 'KR',
  'stage.closeUp': 'Yakın kuru',

  'tag.withdrawal': 'Arınma süresinde',
  'task.done': 'Yapıldı',
  'task.snooze': 'Ertele',
  'task.snoozed': 'Ertelendi',
  'task.overdue': 'Gecikmiş',
  'kpi.insufficient': 'Henüz yeterli veri yok, eğilim olarak yorumlayın',
  'kpi.sample': 'n = {n}',

  'mic.idle': 'Konuşmak için dokunun',
  'mic.listening': 'Dinliyorum',
  'mic.processing': 'İşleniyor',
  'mic.offline': 'Kaydediliyor, bağlantı gelince işlenecek',

  'sheet.confirm': 'Onayla',
  'sheet.confirmed': 'Onaylandı',
  'sheet.edit': 'Düzelt',
  'sheet.title': 'Bu kayıtlar doğru mu?',

  'theme.system': 'Sistem',
  'theme.light': 'Açık',
  'theme.dark': 'Koyu',
} as const;

export type TrKey = keyof typeof tr;
