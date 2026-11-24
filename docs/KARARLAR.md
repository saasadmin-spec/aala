# Mimari Karar Kayıtları (ADR)

Biçim: `## KNNN — Başlık` / Tarih / Durum (önerildi, kabul, değişti) / Bağlam / Karar / Sonuçlar

## K001 — Yazmalar istemciden, mutabakat sunucuda
Durum: kabul (başlangıç). Bkz. `02-mimari.md` "Neden yazmalar istemciden?".

## K002 — AI sağlayıcısı soyutlanır
Durum: kabul. `AiProvider` arayüzü; ilk uygulama Firebase AI Logic (Gemini). Model adı `config/`'te.
Ses girişini doğrudan anlayan ve fonksiyon çağrısı destekleyen bir model şart.

## K003 — Firestore konumu
Durum: **karar bekliyor** (öneri `europe-west1`). Sonradan değiştirilemez; Faz 00'da kesinleştir.

## K004 — Hava durumu sağlayıcısı
Durum: karar bekliyor (ticari kullanım lisansı kontrol edilecek).
