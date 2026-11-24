# Faz 05 — Ana Ekran ("Bugün" + Büyük Butonlar)

**Önce oku:** `docs/09-tasarim-dili.md`, `docs/04-ses-ve-fotograf-girisi.md` (ana ekran düzeni), `docs/01-urun-vizyonu.md` (ilkeler)
**Ön koşul:** Faz 05a tamamlanmış olmalı; burada yalnızca 05a bileşenleri kullanılır.

## Hedef
Menüsüz mobil ana ekran ve masaüstü kabuğu.

## Görevler
1. Bugün kartları: `summary.openTasks`'tan; sıralama: gecikmiş → bugün → 7 gün içinde. Uyarılar kırmızı.
2. Kart eylemleri: `Yapıldı` (ön-doldurulmuş onay kartı açar), `Ertele` (1 gün / 3 gün / tarih seç).
3. Büyük mikrofon ve kamera butonları (Faz 06/07'ye kadar sahte işlevli: metin kutusu açar).
4. Onay kartı bileşeni (`ConfirmationCard`, çoklu satır, düzelt/iptal) — Faz 06'da sesle beslenecek;
   şimdi Bugün kartlarından ve elle form yedeğinden kullan.
5. Hayvan kartı (sesle açılacak): kimlik, durum, sonraki tarih, son 10 olay.
6. "Tüm ekranlar" yedek bağlantısı (hayvan listesi, ayarlar).
7. Masaüstü kabuğu: sol menü + boş dashboard alanı (Faz 10'da dolacak).
8. Erişilebilirlik ve saha koşulları `docs/09`'a göre; ekran görüntüleriyle öz-eleştiri.

## Kabul ölçütleri
- Herd-pilot fikstürüyle ana ekran tek okumayla (summary) açılıyor.
- Bir görevi "Yapıldı" ile kapatmak ≤ 2 dokunuş.
