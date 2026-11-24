# 01 — Ürün Vizyonu

## Problem

Küçük ve orta ölçekli aile işletmeleri (5–300 baş) akıllı tasma, elektronik süt ölçer gibi
otomatik veri toplayan yatırımları finanse edemiyor. Bu yüzden tüm kayıtlar elle girilmek zorunda.
Saha görüşmelerinde tespit edilen üç bariyer:

1. Menülerde doğru ekranı bulmak (navigasyon yükü)
2. Verileri tek tek elle girmek (giriş yükü)
3. Doğru yönlendirmeye zamanında ulaşamamak (bilgi yükü)

## Çözüm fikri

- **Tek büyük buton:** sesle ve/veya fotoğrafla kayıt; sesle rapor ve analiz isteme.
- **"Bugün" kartları:** sistem, biyolojik takvim ve bakım planından günün işlerini kendisi çıkarır.
- **Danışman katmanı:** veteriner, bakım müdürü, KPI analisti ve CFO gibi davranan; ama hesaplarını
  deterministik motorla yapan ve sadece açıklamayı yapay zekâyla üreten bir asistan.
- **Masaüstü:** analiz, toplu düzenleme, ayarlar ve finansal tablolar için modern web uygulaması.

## Kullanıcı profilleri (pilotlar)

| Profil | Örnek | Modüller | Notlar |
|---|---|---|---|
| Sadece hayvancılık | Ürün sahibinin işletmesi (20 baş, TMR satın alıyor) | livestock | 6'lı paralel sağım, mekanik süt ölçer, ayrı padoklar |
| Karma işletme | Yakın pilot işletmeler | livestock + crop | Kendi kaba yemini üretiyor; hızlı geri bildirim verir |
| Veteriner / danışman | Birden çok işletmeye bakan hekim | Davetle erişim | İleride satış kanalı |
| Çalışan | Sağımcı, aile bireyi | Kısıtlı rol | Sadece kayıt + görev |

## Ürün ilkeleri

- Kayıt girmek 5 saniyeden uzun sürmemeli.
- Boş ekran yok: ilk günden geçmiş kayıtlar (defter fotoğrafları) veya örnek görevlerle dolu.
- Sistem soru sorulmasını beklemez; önemli olanı önce o söyler.
- Güven her şeydir: yanlış bir alarm, on doğru alarmdan daha çok hasar verir.

## Aşamalar

| Faz grubu | İçerik | Başarı ölçütü |
|---|---|---|
| A — MVP | Auth/tenant/onboarding, hayvan kaydı (küpe fotoğrafı), sesli olay girişi, üreme ve buzağı takvimi, Bugün kartları, bildirim | Pilotlarda kayıtların ≥ %70'i ses/fotoğrafla; onay kartında düzeltme oranı < %15 |
| B | Sağım modu ve süt kaydı, rapor kataloğu ve sesli rapor, temel KPI'lar, masaüstü dashboard | Haftalık aktif kullanım ≥ 5 gün |
| C | Ekipman bakım planı, finans ve yem stoğu (fatura fotoğrafı), bitkisel üretim çekirdeği | Karma pilotlarda "silajın ton maliyeti" hesaplanabiliyor |
| D | Danışman: protokoller, eğitim içerikleri, soru-cevap, CFO analizleri, hava durumu uyarıları | — |
| E | Cihaz entegrasyonu (akıllı tasma ağ geçidi) | — |

## MVP kapsamı dışında

Rasyon optimizasyonu, uydu görüntüsü, cihaz entegrasyonu, çok dilli arayüz, ödeme altyapısı.
Mimari bunlara kapı açık bırakır ama kod yazılmaz.

## Ölçülecek metrikler (ürün analitiği)

- Kayıt kaynağı dağılımı (ses / fotoğraf / form)
- Onay kartı: doğrudan onay, düzeltip onay, reddetme oranları (alan bazında)
- Görev kapatma süresi; ertelenen ve yok sayılan görevler
- Tenant başına günlük Firestore okuma/yazma ve AI çağrısı maliyeti
