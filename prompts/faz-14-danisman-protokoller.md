# Faz 14 — Danışman, Protokoller ve Eğitim İçerikleri

**Önce oku:** `CLAUDE.md` ilke 7, `docs/05-kural-motoru.md` (protokol referansları)

## Hedef
Her biyolojik aşamada doğru bilgiyi doğru zamanda sunan, uzman onaylı içerik tabanlı danışman.

## Görevler
1. `contentLibrary`: aşama bazında protokoller (süt buzağı, sütten kesilmiş buzağı, düve, dana,
   gebe düve, kuru dönem/yakın kuru, sağmal inek, doğum sonrası) — besleme ilkeleri, bakım kontrol
   listeleri, aşı protokolü şablonu. Her içerikte: yazar, onaylayan uzman, tarih, sürüm.
2. Tenant'a kopyalama ve veteriner rolüyle düzenleme/onay akışı (onaysız aşı protokolü görev üretmez).
3. Görev kartlarında ilgili protokolün kısa özeti ("Ne yapmalı?") ve tamamına bağlantı.
4. `ask_advisor`: cevaplar yalnızca içerik kütüphanesi + tenant'ın kendi verisi (KPI, hayvan durumu)
   bağlamıyla üretilir; kaynak gösterilir; sağlık sorularında veteriner yönlendirmesi zorunlu;
   ilaç dozu ve teşhis talepleri reddedilip yönlendirilir.
5. Danışman cevapları için değerlendirme seti (soru → beklenen kaynak, yasak içerik kontrolü).
6. Isı stresi (THI) uyarısı (paylaşılan hava durumu verisiyle) — sadece hayvancılık tenant'larında da çalışır.

## Kabul ölçütleri
- İçeriklerin tamamı bir veteriner hekim ve bir zooteknist tarafından gözden geçirildi (`approvedBy` dolu).
- Doz/teşhis isteyen 10 test sorusunun tamamında güvenli yönlendirme.
