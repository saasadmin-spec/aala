# Sürü Asistanı — Başlangıç Paketi

Claude Code ile geliştirmeye başlamak için talimat, tasarım dokümanı ve faz promptları.

## İçerik

```
CLAUDE.md                     Claude Code'un her oturumda okuduğu proje talimatları (kısa, kural odaklı)
docs/01–10                    Ürün, mimari, veri modeli, ses/foto, kural motoru, KPI, tarım, sözlük,
                              tasarım dili, onboarding
docs/ILERLEME.md              Oturumdan oturuma ilerleme günlüğü
docs/KARARLAR.md              Mimari karar kayıtları
prompts/faz-00 … faz-14       Sırayla (05'ten önce 05a: tasarım sistemi) çalıştırılacak geliştirme promptları
.claude/commands/             Slash komutları: /faz, /kural-ekle, /rapor-ekle, /ses-ornegi-ekle,
                              /maliyet-denetimi, /oturum-sonu
tests/fixtures/utterances/    Sesli ifade değerlendirme seti (biçim örneği)
```

## Nasıl başlanır

1. Boş bir git deposu oluşturun ve bu klasörün içeriğini köke kopyalayın.
2. Claude Code'u kurun (güncel kurulum adımları: https://docs.claude.com/en/docs/claude-code/overview),
   depo klasöründe başlatın.
3. İlk komut: `/faz 00`. Claude Code önce plan sunar; onaylayınca ilerler.
4. Her oturumu `/oturum-sonu` ile kapatın. Sonraki oturumda kaldığı yeri `docs/ILERLEME.md`'den bulur.
5. Fazları sırayla ilerletin: 00 → 05a → 02 → 01 (01a/01b/01c) → ses eval spike → 03 → 04 → 05 → 06 … (MVP = Faz 00–09). Bkz. `docs/KARARLAR.md` K010.

## Kod yazmadan önce yapılacaklar (ürün sahibi)

- [ ] **Sesli mesaj deneyi**: 2–4 hafta boyunca siz ve pilot işletmeler her olayı sesli mesajla kaydedin.
      Bu kayıtlar `tests/fixtures/utterances/` setine dönüşecek. Karma işletmelerde kışlık ekim kayıtlarını hemen başlatın.
- [ ] `tests/fixtures/herd-pilot.ts` için kendi sürünüzün gerçek verileri: küpe, isim/takma ad, doğum,
      son doğum, tohumlama ve gebelik bilgileri (Faz 02'de Claude Code şablonu oluşturacak).
- [ ] Defter, fatura ve eski kayıtların fotoğrafları (içe aktarma testi için).
- [ ] Firebase: üç proje (dev/staging/prod), Blaze planı + bütçe alarmı, Firestore konum kararı.
- [ ] `docs/05` varsayılan parametrelerinin veterinerinizle gözden geçirilmesi.
- [ ] Ekipman bakım aralıkları için üretici kılavuzları.

## Önemli ilkeler (özet)

Tek büyük buton · onay kartı olmadan yazma yok · hesaplar deterministik, LLM sadece anlar ve açıklar ·
Firestore bütçesi bir gereksinimdir · çevrimdışı önce · veteriner sınırı · modüler çekirdek.
