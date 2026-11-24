# 04 — Ses ve Fotoğraf Girişi

## Ana ekran düzeni (mobil)

1. **Bugün kartları** (üst): vadesi gelen/yaklaşan görevler. Her kartta tek dokunuş: `Yapıldı`, `Ertele`.
   "Yapıldı" ilgili olayı ön-doldurulmuş onay kartıyla açar (ör. "Sarıkız kuruya ayrıldı").
2. **Mikrofon butonu** (orta, ekranın büyük kısmı): basılı tut veya dokun-başlat/dokun-bitir (ayar).
3. **Kamera butonu** (yanında, daha küçük).
4. Alt bölümde yalnızca: bekleyen onaylar rozeti, çevrimdışı/kuyruk göstergesi.

Menü yok. Raporlar, hayvan listesi, ayarlar sesle veya masaüstünden açılır; ayrıca köşede küçük
bir "tüm ekranlar" bağlantısı yedek olarak bulunur.

## Ses akışı

```
kayıt (MediaRecorder; Android: webm/opus, iOS: mp4/aac — ikisini de destekle)
  → çevrimiçi mi? hayır → IndexedDB kuyruğu → "işlenmeyi bekliyor"
  → evet → AiProvider.interpret({ audio, context, tools })
  → ToolCall[] → zod doğrulama → domain doğrulama (uyarı/hata listesi)
  → Onay kartı(ları) → kullanıcı onay / düzelt / reddet
  → kural motoru → writeBatch
```

### Modele giden bağlam (her istekte)

- Bugünün tarihi ve gün adı (Europe/Istanbul) — "dün", "geçen salı" çözümlemesi için
- Tenant modülleri, özellik bayrakları (`features`) ve kullanıcının rolü; tohumlama yapan kişilerin isimleri (`profile.inseminationBy`)
- `summary.aliasIndex` + hayvanların `shortTag`, `name`, `stage`, `repro` kısa listesi
- Parsel ve ekipman takma adları (varsa)
- Araç şemaları (aşağıda)
- Sistem talimatı: Türkçe tarım ağzı, sayılar ("on iki buçuk" = 12.5), "son dört hane" alışkanlığı,
  belirsizlikte `clarify` aracını kullanma zorunluluğu, asla tarih/doz hesaplamama

300 hayvan üstü sürülerde bağlam boyutu için iki adımlı çözüm (önce transkript, sonra bulanık
eşleşen aday hayvanlar) — MVP'de gerekmez, `KARARLAR.md`'de not.

### Araç (tool) kataloğu — v1

| Araç | Amaç | Parametreler (özet) |
|---|---|---|
| `record_events` | Bir veya daha fazla olay kaydı | `events: { type, animalRefs[], date, time?, payload }[]` |
| `show_report` | Rapor kataloğundan bir rapor aç | `reportId`, `params` (hayvan, tarih aralığı, grup) |
| `show_animal` | Hayvan kartını aç | `animalRef` |
| `ask_advisor` | Danışman sorusu | `question`, `topic` (`health`, `feeding`, `repro`, `finance`, `equipment`, `crop`) |
| `complete_task` | Bugün kartındaki görevi kapat | `taskRef` |
| `correct_pending` | Bekleyen onay kartını düzelt | `field`, `newValue` |
| `undo_last` | Son kaydı iptal et (void) | — |
| `clarify` | Belirsizlikte tek soru sor | `question`, `options[]` |

`animalRefs` model tarafından **serbest metin** olarak döner ("Sarıkız", "312"); eşleme istemcide
`aliasIndex` + `shortTag` ile deterministik yapılır. Eşleşme yoksa veya birden fazlaysa `clarify`
kartı gösterilir. Model asla `animalId` uydurmaz.

### Domain doğrulama örnekleri (uyarı üretir, engellemez)

- Gebe olduğu kayıtlı hayvana tohumlama → "Kayıtlarda gebe görünüyor, yine de kaydedilsin mi?"
- Erkek hayvana sağım/tohumlama → hata
- Gelecek tarihli olay → hata
- Arınma süresindeki inek için süt kaydı → bilgi notu

## Onay kartı

- Büyük punto, tek bakışta okunur: hayvan adı + küpe, olay, tarih, ayrıntılar.
- Birden fazla olay tek listede; her satır ayrı açılıp düzeltilebilir.
- Düğmeler: `Onayla` (büyük), `Düzelt`, `İptal`.
- Sesle düzeltme: kart açıkken mikrofon `correct_pending` bağlamında çalışır ("hayır, Benekli değil Pamuk").
- İsteğe bağlı sesli geri okuma (Speech Synthesis) — eller meşgulken.
- Her onay/düzeltme alan bazında analitik olayı üretir (düzeltme oranı ölçümü).

## Sağım modu

- Kullanıcı modu açar; oturum boyunca kesintili dinleme (her ifade ayrı segment).
- Tipik ifade: "Sarıkız on dört, Benekli on bir buçuk, üç yüz on iki dokuz".
- Oturum sonunda tek onay listesi; eksik hayvanlar (sağmal olup ölçümü olmayan) ayrıca gösterilir.
- Düğmeli Bluetooth kulaklık desteği (medya düğmesi ile segment başlat/bitir — tarayıcı desteği test edilecek).
- Bireysel ölçüm her gün zorunlu değil; ayarlardan "test günü" sıklığı (ör. ayda 2). Ara günlerde `herd_milk_total`.

## Fotoğraf akışı

| Kullanım | Çıktı | Not |
|---|---|---|
| Kulak küpesi | `earTag` → mevcut hayvanı aç veya yeni hayvan taslağı | İlk kurulumda toplu mod: art arda fotoğraf |
| Fatura / irsaliye | `transaction` taslağı (+ `feed_purchase` olayı) | Tutar, KDV, tedarikçi, kalemler |
| Ekipman etiket plakası | `equipment` taslağı | Marka, model, seri no |
| Sağlık fotoğrafı | İlgili olaya ek | **Teşhis üretilmez** |
| Defter sayfası / eski kayıt | Toplu olay taslakları (import) | Hepsi onay listesinden geçer |
| ÇKS belgesi (crop) | Parsel listesi taslağı | Ada/parsel, alan |

Görseller istemcide yeniden boyutlandırılır (uzun kenar ≤ 1600 px, JPEG ~0.7). Storage'a yalnızca
olaya eklenmesi istenen görseller yüklenir; OCR için kullanılan görsel varsayılan olarak saklanmaz.

## Çevrimdışı kuyruk

- Durumlar: `queued → processing → awaiting_confirmation → done | failed`.
- Bağlantı gelince sırayla işlenir; sonuç bir bildirim + ana ekranda "N kayıt onay bekliyor".
- Kuyruktaki kayıt 7 günden eskiyse kullanıcıya sorulur (tarih bağlamı eskimiş olabilir).
- Ses kaydındaki göreli tarihler ("dün") **kayıt anının** tarihine göre çözülür; işleme anına göre değil.

## Değerlendirme veri seti

- `tests/fixtures/utterances/*.json`: gerçek sesli mesaj deneyinden derlenen ifadeler.
  Format: `{ "text": "...", "context": "herd-pilot", "expected": [ToolCall] , "notes": "" }`
- `pnpm eval:voice`: metin girdileriyle (ve varsa ses dosyalarıyla) modeli çalıştırır; araç seçimi,
  hayvan eşleme, tarih ve sayı doğruluğunu ayrı ayrı raporlar. Prompt değişikliklerinden önce ve
  sonra çalıştırılır; gerilemede değişiklik birleştirilmez.
