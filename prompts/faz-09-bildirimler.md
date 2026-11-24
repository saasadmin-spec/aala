# Faz 09 — Bildirimler

**Önce oku:** `docs/02-mimari.md` (bildirimler)

## Görevler
1. FCM web push: token kaydı (`users/{uid}.fcmTokens`), servis çalışanı, iOS PWA kontrolü.
2. Zamanlanmış fonksiyon (06:00 Europe/Istanbul): her aktif tenant için yalnızca `summary/current`
   okunur; vadesi gelen ve gecikmiş görevler rol ve kullanıcı tercihine göre bildirilir.
3. Bildirim gruplama: tek bildirimde "Bugün 3 iş: Sarıkız kuruya ayırma, ..." — bildirim yağmuru yok.
4. Kritik uyarılar (ör. doğum kaydı gecikmesi, arıza) için ayrı kanal.
5. Kullanıcı ayarları: bildirim saati, sessiz saatler, hangi türler.
6. Bildirime dokununca ilgili kart/onay ekranı açılır (derin bağlantı).

## Kabul ölçütleri
- 100 tenant simülasyonunda sabah taraması ≤ 100 okuma.
- Android Chrome ve iOS (ana ekrana eklenmiş) üzerinde gerçek cihaz testi.
