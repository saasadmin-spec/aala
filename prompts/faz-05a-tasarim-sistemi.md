# Faz 05a — Tasarım Sistemi (Faz 05'ten önce)

**Önce oku:** `docs/09-tasarim-dili.md` (tamamı), `docs/04-ses-ve-fotograf-girisi.md` (ana ekran düzeni)

## Hedef
Tasarım dilini kodun temeline gömmek: token'lar, font, temel bileşenler ve görsel doğrulama düzeni.

## Görevler
1. Tailwind yapılandırması: varsayılan renk paletini kapat; `docs/09`'daki renkleri CSS değişkenleri
   olarak tanımla (açık/koyu tema), Tailwind'e yalnızca bu değişkenleri bağla. Tipografi ölçeği,
   boşluk, köşe yuvarlaklığı hiyerarşisi token olarak.
2. Font: Archivo değişken fontunu yerel olarak paketle (çevrimdışı için CDN'e bağımlı olma).
   Türkçe karakter ve `tnum` testi yap; sonucu `KARARLAR.md`'ye yaz.
3. Temel bileşenler + Storybook benzeri basit bir "bileşen vitrini" sayfası (`/dev/components`):
   `EarTag` (lg/sm, aşama şeridi, arınma noktası), `MicButton` (bekleme/dinleme/işleme/çevrimdışı),
   `ConfirmationSheet`, `TaskCard` (normal/gecikmiş/ertelendi), `StageBadge`, `BigButton`, `KpiValue`.
4. Tema değiştirici (sistem / açık / koyu) ve `prefers-reduced-motion` desteği.
5. Playwright görsel test: vitrin sayfasının mobil ve masaüstü ekran görüntüleri; her bileşen
   değişikliğinde görüntüleri al ve `docs/09`'daki "Yapma listesi"ne göre öz-eleştiri yaz.
6. ESLint kuralı veya basit betik: JSX içinde ham hex renk ve Tailwind varsayılan renk sınıfı kullanımını yakala.

## Kabul ölçütleri
- Vitrin sayfası telefonda güneş altında ve eldivenle denendi; ürün sahibi onayladı.
- Kod tabanında token dışı renk kullanımı yok (betik temiz).
- Kontrast denetimi: metinler AA, küpe rakamları AAA.
