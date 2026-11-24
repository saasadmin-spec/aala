# 09 — Tasarım Dili

> Yeni bir ekran veya bileşen yapmadan önce bu dokümanı oku. Yalnızca buradaki tasarım
> değişkenlerini (token) kullan. Tailwind'in varsayılan renk paleti projede kapalıdır.

## Fikir

Uygulama bir "yazılım" değil, ahırda ve tarlada kullanılan bir **saha aleti**. Görsel kimlik,
işin kendi dünyasından gelir:

- **Kulak küpesi:** sarı plastik, kalın siyah rakam, uzaktan okunur. Hayvanın arayüzdeki yüzü budur.
- **Galvaniz ve beton:** sakin, soğuk gri yüzeyler; süs yok.
- **Makine göstergesi:** iri, tabular rakamlar; tek bakışta okunur durum.

Cesaret tek yerde harcanır: **büyük mikrofon butonu ve dinleme anı.** Geri kalan her şey
sakin, disiplinli ve hızlıdır.

## Renkler

### Temel palet

| Token | Ad | Açık tema | Koyu tema (sabah sağımı) | Kullanım |
|---|---|---|---|---|
| `--tag` | Küpe sarısı | `#F2C230` | `#F2C230` | Birincil eylem, mikrofon, küpe yüzeyi. Metin üzerinde değil, yüzey olarak |
| `--ink` | Mürekkep | `#1E211D` | `#ECEFE9` | Ana metin, küpe rakamları |
| `--ground` | Zemin | `#EEF1EF` | `#161916` | Sayfa arka planı |
| `--surface` | Yüzey | `#FFFFFF` | `#22261F` | Kartlar, sayfalar |
| `--steel` | Galvaniz | `#6F7A75` | `#9AA49F` | İkincil metin, çizgiler, pasif simgeler |
| `--pasture` | Mera | `#2F6B3F` | `#6FB07F` | Tamamlandı, olumlu sonuç |
| `--alarm` | Kızıl | `#C2362B` | `#F0675B` | **Yalnızca** gecikmiş ve acil durumlar |

Kurallar:
- Kızıl, ekranda aynı anda en fazla bir veya iki öğede görünür. Her şey acilse hiçbir şey acil değildir.
- Sarı üzerinde her zaman `--ink` (açık temada da koyu temada da `#1E211D`) kullanılır.
- Gölge yok denecek kadar az: yalnızca alttan açılan sayfalar (sheet) ve mikrofon butonu gölge taşır.
- Gradyan yalnızca mikrofon butonunun dinleme halinde; başka hiçbir yerde süs amaçlı gradyan yok.

### Biyolojik aşama renkleri

Bilgi taşır, süs değildir. Uygulamanın her yerinde (küpe şeridi, liste, takvim, grafik) aynıdır
ve **hiçbir zaman tek başına kullanılmaz**: yanında her zaman aşamanın adı veya kısaltması bulunur
(renk körlüğü ve güneş altında okunabilirlik için).

| Aşama | Token | Renk | Kısaltma |
|---|---|---|---|
| Süt buzağı | `--stage-suckling` | `#7DB4D6` | SB |
| Sütten kesilmiş buzağı | `--stage-weaned` | `#3D9A92` | KB |
| Düve | `--stage-heifer` | `#9A7BCB` | DÜ |
| Gebe düve | `--stage-preg-heifer` | `#5E3F98` | GD |
| Dana | `--stage-bull` | `#9B6A3E` | DA |
| Sağmal inek | `--stage-lactating` | `#2D5EA6` | SĞ |
| Kuru dönem | `--stage-dry` | `#C7762C` | KR |

Yakın kuru (doğuma ≤ 21 gün) ayrı bir renk değil, kuru dönem şeridine eklenen çapraz taramadır.

## Tipografi

- Aile: **Archivo** (değişken font; ağırlık ve **genişlik** ekseni). Tek aile, karakteri genişlik
  ekseninden gelir: küpe rakamları dar ve kalın (`wdth 75–80`, `wght 800`), gövde metni normal genişlikte.
- Yedek yığın: `"Archivo", "Segoe UI", Roboto, system-ui, sans-serif`
- Faz 05a'da doğrula: Türkçe karakterler (ğ Ğ ş Ş ı İ ç Ç ö Ö ü Ü) ve `tnum` (tabular rakam)
  özelliği. Biri eksikse alternatif aile seçilir ve `KARARLAR.md`'ye yazılır.
- Tüm sayılar `font-variant-numeric: tabular-nums`.

### Ölçek (mobil)

| Token | Boyut / satır | Kullanım |
|---|---|---|
| `--t-tag` | 64 / 64, wdth 78, wght 800 | Küpe kartındaki kısa numara |
| `--t-display` | 34 / 38, wght 750 | Ekran başlığı (nadiren) |
| `--t-title` | 24 / 30, wght 700 | Kart başlığı, hayvan adı |
| `--t-body` | 18 / 26, wght 450 | Gövde (sahada 16 küçük kalıyor) |
| `--t-meta` | 15 / 20, wght 500 | Tarih, ikincil bilgi |
| `--t-num-lg` | 40 / 44, wdth 85, wght 750 | KPI değeri, litre |

Masaüstünde gövde 16, meta 14; başlık ölçeği aynı kalır.

Yapma: büyük harfle yazılmış etiketler, başlıkta tek kelimeyi farklı renk/italik yapmak,
her başlığın üstüne küçük açıklama etiketi koymak, monospace font.

## Biçim ve boşluk

- Taban birim 4 px. Ekran kenar boşluğu mobilde 16, masaüstünde 32.
- Dokunma hedefi en az **56 px**; birincil eylemler **72 px** yükseklik; mikrofon **168 px** çap.
- Köşe yuvarlaklığı hiyerarşiktir, her şeye aynı değer verilmez:
  - Küpe kartı: üst köşeler 28, alt köşeler 10 (gerçek küpe silüeti) + üstte delik dairesi
  - Görev kartı ve liste satırı: 8
  - Alttan açılan sayfa (onay kartı): üst köşeler 24
  - Düğmeler: 14; mikrofon: tam daire
- Çizgiler 1 px `--steel` %25 opaklık. Kartlar arası ayrım çoğunlukla boşlukla sağlanır.

## İmza bileşenleri

### Küpe kartı (`EarTag`)
Sarı yüzey, üstte delik, ortada iri kısa numara, altında hayvan adı (`--t-title`), en altta
aşama renk şeridi + kısaltma. Arınma süresindeki hayvanda sağ üstte kızıl nokta. Listelerde
küçük boyutu (`EarTag size="sm"`, numara 28 px) kullanılır.

### Mikrofon butonu (`MicButton`)
Ekranın alt yarısında, başparmak erişiminde. Beklemede: düz sarı daire, ortada mikrofon simgesi.
Dinlerken: dairenin çevresinde sesin şiddetine tepki veren kalın halka + kısa çubuk dalga
(tek animasyonlu an). İşlerken: halka yavaş döner. Çevrimdışıyken: buton çalışır, altında
"Kaydediliyor, bağlantı gelince işlenecek" yazar.

### Onay kartı (`ConfirmationSheet`)
Alttan açılır. Her olay bir satır: solda küçük küpe, ortada olay cümlesi ("Kuruya ayrıldı"),
altında tarih. Altta tam genişlikte sarı "Onayla" (72 px), yanında metin düğmesi "Düzelt".
Düşük güvenli alanlar `--alarm` değil, kesikli alt çizgiyle işaretlenir (dikkat, alarm değil).

### Görev kartı (`TaskCard`)
Solda tarih bloğu (gün numarası iri), ortada iş cümlesi ve hayvan, sağda tek dokunuş "Yapıldı".
Gecikmiş görevde tarih bloğu kızıl. Kaydırınca "Ertele".

## Hareket

- Tek koreografili an: mikrofon dinleme → onay kartının alttan gelişi.
- Kullanıcı eylemine cevap veren geçişler (açılma, onay) 180–240 ms, `ease-out`.
- Sayfa açılışlarında giriş animasyonu, kartlarda hover efekti yok.
- `prefers-reduced-motion`: dalga animasyonu yerine statik "Dinliyorum" göstergesi.

## Mobil ve masaüstü

- **Mobil — saha aleti:** az öğe, iri tipografi, tek el. Ana ekran: Bugün listesi + mikrofon + kamera.
- **Masaüstü — analiz masası:** aynı token'lar, daha yoğun bilgi. Sol tarafta dar gezinme,
  orta alanda gösterge ızgarası, üstte her zaman görünen sorgu çubuğu ("Bir şey sorun veya kaydedin").

## Metin (mikro kopya)

- Çiftçinin dilini kullan: "Sarıkız kuruya ayrıldı", "Yarın hatırlatırım", "Tohumlandı".
- Düğme ne yapacaksa onu söyler ve akış boyunca aynı adı taşır: "Onayla" → "Onaylandı".
- Hata mesajı ne olduğunu ve ne yapılacağını söyler, özür dilemez:
  "Küpe numarası okunamadı. Daha yakından tekrar çekin."
- Boş ekran bir sonraki adımı söyler: "Henüz hayvan yok. İlk küpenin fotoğrafını çekin."
- Teknik kelime yok: "senkronizasyon" değil "bağlantı gelince gönderilecek".

## Yapma listesi

- Tailwind varsayılan renkleri (`blue-500`, `gray-100` vb.)
- Her içeriği aynı beyaz kartlara bölmek, her şeye aynı köşe ve gölge
- Süs amaçlı gradyan, cam efekti, renkli arka plan lekeleri
- Büyük harfli etiketler, `A · B · C` biçiminde meta satırları, metne eklenen "→"
- Aşama rengini adı olmadan tek başına kullanmak
- Kızılı uyarı olmayan bir şey için kullanmak

## Doğrulama

- Her yeni ekranın Playwright ile mobil (390×844) ve masaüstü (1440×900) ekran görüntüsü alınır
  ve bu dokümana göre öz-eleştiri yapılır.
- Saha testi: güneş altında okunabilirlik, eldivenle kullanım, koyu temada sabah karanlığı.
- Kontrast: metinler WCAG AA, küpe rakamları AAA.
