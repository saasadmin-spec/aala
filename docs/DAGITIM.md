# Dağıtım kılavuzu (dev ortamı: `aala-1a8bb`)

Sıra önemlidir: önce Firebase tarafı (1–4), sonra web (5–6), sonra deneme (7).
Dal: `claude/keen-sagan-i3m2xn`. Ham dosyalar:
`https://github.com/saasadmin-spec/aala/blob/claude/keen-sagan-i3m2xn/<dosya>` (Raw düğmesi → tümünü kopyala).

## 0. Ön koşullar (bir kez)
- Firebase konsolu > ⚙ Proje ayarları > **Kullanım ve faturalandırma**: plan **Blaze** (Functions ve Storage için şart).
- Google Cloud konsolu > **Faturalandırma > Bütçeler ve uyarılar**: küçük bir aylık bütçe alarmı kur (ör. 5–10 USD; ücretsiz kotalar içinde kalmak hedef).

## 1. Firestore
1. Konsol > **Firestore Database**: veritabanı yoksa oluştur — konum **europe-west1**, **üretim modu**.
2. **Kurallar** sekmesi: `firestore.rules` içeriğinin tamamını yapıştır > **Yayınla**.
3. İndeks gerekmez (bileşik sorgu yok).

## 2. Storage (yalnızca logo için; atlanırsa uygulama yine çalışır)
1. Konsol > **Storage > Başlayın**: konum **europe-west1** (sonradan değişmez), üretim modu.
2. **Kurallar** sekmesi: `storage.rules` içeriğini yapıştır > **Yayınla**.
3. Kova adını not al (Storage ekranının üstünde; `aala-1a8bb.firebasestorage.app` veya `….appspot.com`).

## 3. Authentication
1. **Sign-in method**: **Google**'ı etkinleştir (destek e-postası seç). **E-posta/Parola**'yı etkinleştir ve **"E-posta bağlantısı (parolasız giriş)"** kutusunu aç.
2. **Settings > Authorized domains**: `localhost` ve Vercel alan adını (`aala-weld.vercel.app`) ekle. Önizleme (preview) adresleriyle denenecekse onların alan adı da eklenmeli.

## 4. Cloud Functions (Cloud Shell)
Dağıtılacak: `createTenant`, `createInvite`, `acceptInvite`, `onMemberWrite` (europe-west1).

1. https://shell.cloud.google.com → proje olarak `aala-1a8bb` seç (`gcloud config set project aala-1a8bb`).
2. Kodu getir (özel depo olduğu için en kolay yol): GitHub'da dalı aç > **Code > Download ZIP**; Cloud Shell'de **⋮ > Upload** ile yükle:
   ```bash
   unzip aala-*.zip && cd aala-*/
   ```
   (Alternatif: `gh auth login` sonra `gh repo clone saasadmin-spec/aala -- -b claude/keen-sagan-i3m2xn`.)
3. Araçlar ve bağımlılıklar:
   ```bash
   corepack enable && corepack prepare pnpm@latest --activate
   pnpm install --frozen-lockfile
   firebase --version || npm i -g firebase-tools
   firebase login --no-localhost
   ```
4. Dağıt (`predeploy` paketi kendisi derler):
   ```bash
   firebase deploy --only functions --project aala-1a8bb
   ```
   - İlk dağıtımda API'leri etkinleştirmek için "evet" de. `onMemberWrite` (Firestore tetikleyicisi) ilk seferde **Eventarc izinleri** yüzünden hata verebilir: 2–3 dakika bekleyip aynı komutu tekrarla.
   - Başarıda 4 fonksiyon listelenir. Kontrol: Konsol > **Functions**.

## 5. Web yapılandırması
Konsol > ⚙ Proje ayarları > **Genel > Uygulamalarınız**: web uygulaması yoksa ekle (`</>`); `firebaseConfig` değerlerini al.

Vercel > Project > **Settings > Environment Variables** (Production ve Preview):

| Ad | Değer |
|---|---|
| `VITE_FIREBASE_API_KEY` | `apiKey` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` (`aala-1a8bb.firebaseapp.com`) |
| `VITE_FIREBASE_PROJECT_ID` | `aala-1a8bb` |
| `VITE_FIREBASE_STORAGE_BUCKET` | 2. adımdaki kova adı |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` |
| `VITE_FIREBASE_APP_ID` | `appId` |
| `VITE_APP_ENV` | `dev` |
| `VITE_USE_EMULATORS` | `false` (**`true` bırakılırsa canlı uygulama emulator'a bağlanır ve çalışmaz**) |

Bu değişkenler derleme anında gömülür: değiştirince **yeniden dağıtım** gerekir. `VITE_APP_CHECK_SITE_KEY` şimdilik gerekmez (App Check Faz 04 öncesi).

## 6. Web dağıtımı
Vercel `main` dalını yayınlar. Dev dalındaki kod `main`'e birleşince canlıya çıkar (PR → birleştir). Alternatif: dalın Vercel önizleme adresiyle denemek (alan adı 3. adımda yetkilendirilmiş olmalı).

## 7. Deneme listesi
1. Siteyi aç → `/giris` → Google ile giriş → onboarding → "İşletmemi oluştur" → özet ekranı.
2. Konsol > Firestore: `tenants/{id}` (profile, modules, features, settings, consent), `members/{uid}` (owner), `summary/current`, `tasks/*` var mı.
3. Ayarlar > İşletme profili: değiştir, kaydet. Logo yükle (Storage açıksa).
4. Ayarlar > Ekip: Veteriner daveti üret, bağlantıyı başka tarayıcı/hesapla aç, kabul et.
5. Hata varsa: Konsol > Functions > **Günlükler**, tarayıcı konsolu (F12). Hatayı olduğu gibi bana yapıştırın.

## Geri alma
- Kurallar: konsol > Kurallar > **Geçmiş**'ten önceki sürüme dön.
- Functions: önceki commit'i dağıtmak ya da `firebase functions:delete <ad> --region europe-west1`.

## Sorun giderme
- **"Couldn't find firebase-functions package in your source code"**: `dist-functions` içinde `node_modules` yok. `firebase.json` `predeploy` artık `pnpm --filter @suru/functions build:deploy` çalıştırır (derler ve `dist-functions` içinde `npm install` yapar). Eski bir kopyada elle: `pnpm --filter @suru/functions build`, ardından `cd dist-functions && npm install --no-audit --no-fund && cd ..`, `firebase.json`'dan `predeploy` satırını kaldırıp `firebase deploy --only functions --project aala-1a8bb`.
- **`corepack: command not found`** (Cloud Shell): `npm install -g pnpm@10.28.0` (gerekirse `sudo` ile).
