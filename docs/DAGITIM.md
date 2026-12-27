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
   - Başarıda 6 fonksiyon listelenir. Kontrol: Konsol > **Functions**.
   - Yerelden de dağıtılabilir: `pnpm install`, `firebase login`, ardından aynı komut (`pnpm exec firebase …` ya da `./node_modules/.bin/firebase …`).
5. **Servis hesabı rolleri (yeni projede bir kez; yoksa `createTenant` çalışmaz).** Fonksiyonlar varsayılan compute hesabıyla çalışır. Org politikası bu hesaba Editor vermediği için şu rolleri elle ver (`<PROJE_NO>` = Proje ayarları'ndaki proje numarası; `aala-1a8bb` için `1097814557893`):
   ```bash
   SA="serviceAccount:<PROJE_NO>-compute@developer.gserviceaccount.com"
   gcloud projects add-iam-policy-binding aala-1a8bb --member="$SA" --role="roles/datastore.user" --condition=None
   gcloud projects add-iam-policy-binding aala-1a8bb --member="$SA" --role="roles/firebaseauth.admin" --condition=None
   ```
   - `roles/datastore.user`: Firestore yazma (yoksa günlükte `7 PERMISSION_DENIED`).
   - `roles/firebaseauth.admin`: custom claims (yoksa `FirebaseAuthError: insufficient permission`).
   - `roles/eventarc.eventReceiver`: `onMemberWrite` tetikleyicisi için (4. adımdaki Eventarc notu).
   - `roles/aiplatform.user`: sesli giriş (`interpretVoice`, Faz 06). Vertex AI API açık olmalı.
   - IAM değişikliği 1–3 dakikada yayılır; hemen denerseniz aynı hata görülebilir.
6. **Sürüm uyumu:** istemci ile fonksiyon şeması birlikte değişir. Domain/zod şeması ya da callable girdisi değişen her PR'da web (Vercel, `main` birleşimi) ve `firebase deploy --only functions` **birlikte** yapılmalı. Kural veya indeks değiştiyse `--only functions,firestore:rules,firestore:indexes`. `storage.rules` değiştiyse listeye `storage` eklenir (Faz 07). Aksi halde canlı web yeni alanı gönderir, eski fonksiyon `INVALID_ARGUMENT` ("Cevaplarda bir sorun var") ile reddeder.

## 5. Web yapılandırması
Konsol > ⚙ Proje ayarları > **Genel > Uygulamalarınız**: web uygulaması yoksa ekle (`</>`); `firebaseConfig` değerlerini al.

Vercel > Project > **Settings > Environment Variables** (Production ve Preview):

| Ad | Değer |
|---|---|
| `VITE_FIREBASE_API_KEY` | `apiKey` |
| `VITE_FIREBASE_AUTH_DOMAIN` | Production: uygulamanın kendi alan adı (`aala-weld.vercel.app`); aşağıdaki nota bakın |
| `VITE_FIREBASE_PROJECT_ID` | `aala-1a8bb` |
| `VITE_FIREBASE_STORAGE_BUCKET` | 2. adımdaki kova adı |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` |
| `VITE_FIREBASE_APP_ID` | `appId` |
| `VITE_APP_ENV` | `dev` |
| `VITE_USE_EMULATORS` | `false` (**`true` bırakılırsa canlı uygulama emulator'a bağlanır ve çalışmaz**) |

**Giriş alan adı (iPhone için gerekli).** Safari üçüncü taraf depolamayı engellediği için giriş yardımcıları uygulamayla aynı adresten sunulur: `vercel.json` `/__/*` isteklerini `aala-1a8bb.firebaseapp.com`'a vekiller. Sıra önemlidir:
1. Vekil canlıda olsun (`https://aala-weld.vercel.app/__/auth/handler` boş bir Firebase sayfası vermeli, uygulamayı değil).
2. Google Cloud Console > APIs & Services > Credentials > "Web client (auto created by Google Service)" > **Authorized redirect URIs**: `https://aala-weld.vercel.app/__/auth/handler` ekle (eskisini silme).
3. Firebase > Authentication > Settings > Authorized domains: `aala-weld.vercel.app` var mı bak.
4. Vercel'de Production için `VITE_FIREBASE_AUTH_DOMAIN=aala-weld.vercel.app` yap ve **yeniden dağıt**. 2. adım yapılmadan yapılırsa Google girişi her cihazda `redirect_uri_mismatch` ile bozulur.

Kaynak: Firebase "redirect best practices", seçenek 3. Alan adı değişirse 2–4 tekrarlanır.

Bu değişkenler derleme anında gömülür: değiştirince **yeniden dağıtım** gerekir. `VITE_APP_CHECK_SITE_KEY` şimdilik gerekmez (App Check Faz 04 öncesi).

### Uydu haritası anahtarı (Faz 13, isteğe bağlı)
1. location.arcgis.com'da ArcGIS Location Platform hesabı açın. Ücretsiz katman yeterli; **pay-as-you-go'yu açmayın** (açılırsa aşım ücretlidir).
2. Developer credentials > API key > **Genel uygulama**. Ayrıcalık olarak yalnızca **Altlık harita stilleri servisi**.
3. Yönlendirici (referrer): uygulamanın adresi. Kutuya yazdıktan sonra **Ekle**'ye basın, sonra öge sayfasında Ayarlar > Yönlendiriciler'den kaydedildiğini doğrulayın (sihirbaz özeti bunu göstermiyor).
4. Öge sayfasında **API anahtarı oluştur**, anahtarı hemen kopyalayın (yeniden gösterilmez).
5. Vercel'e `VITE_ESRI_API_KEY` olarak (Production) ekleyip yeniden dağıtın. Boşsa sokak haritası görünür.

**Yenileme:** anahtar en fazla bir yıl geçerli. Mevcut anahtarın (`suru-asistani-harita`) son günü **2027-12-26**; bu tarihten önce yenisini üretip Vercel'deki değeri değiştirin, yeniden dağıtın.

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
- **Günlükte `createTenant başarısız Error: 7 PERMISSION_DENIED`**: servis hesabında `roles/datastore.user` yok (4. bölüm, adım 5).
- **Günlükte `FirebaseAuthError: … insufficient permission`**: servis hesabında `roles/firebaseauth.admin` yok (4. bölüm, adım 5).
- **Onboarding sonunda "Cevaplarda bir sorun var" (`INVALID_ARGUMENT`)**: dağıtılmış fonksiyon web'den eski (4. bölüm, adım 6). Fonksiyonları güncel `main`'den yeniden dağıt.
- **Dağıtımda "Unhandled error cleaning up build images"**: zararsız. Artifact Registry'de `gcf-artifacts` için temizlik politikası: `firebase functions:artifacts:setpolicy --location europe-west1 --days 1 -f` (`aala-1a8bb`'de zaten tanımlı). Uyarıdaki `gcr/images` bağlantısı artık çalışmaz (Container Registry kapatıldı).
- **`corepack: command not found`** (Cloud Shell): `npm install -g pnpm@10.28.0` (gerekirse `sudo` ile).
