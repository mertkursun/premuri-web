# Apple App Review denetimi: site metinleri ve uygulamanın gerçek davranışı

Tarih: 2026-12-03 · Denetçi: reviewer (salt-okunur) · Durum: TASLAK, hukuki tavsiye değildir.

## 0. Kapsam ve yöntem (önce bunu oku)

- **Kaynak sürüm:** `apps/premuri-baby` çalışma ağacı `fix/apple-token-revocation` dalında ve `origin/main`'in **268 commit gerisinde**. Bu yüzden uygulamayı çalışma ağacından değil `origin/main` (78b827eb, 2026-12-03) üzerinden okudum (`git archive`, salt okunur). Aşağıdaki "uygulama:" yolları `origin/main`'e göre; satır numaraları o sürümden.
- **Apple belirteci iptali:** talimat gereği "uygulanıyor" varsayıldı. Dal `a3502a7e` (`fix/apple-token-revocation`) `origin/main`'de **yok**. Hesap-silme metninin ona göre doğrulanması gerekir (bkz. Ö8 ve §C).
- **Site:** `apps/premuri-web/src/i18n/locales/{tr,en}/*.json` (TR/EN satır sayıları eşit, aynı iddialar). JSON tek satırlı olduğu için site kanıtları `dosya › bölüm id` biçiminde.
- **Canlı kontrol:** `curl` ile `premuri.app` baktım (yalnız GET/HEAD, kişisel veri yok).
- STORE-PRIVACY-KIT.md `origin/main`'de (`docs/STORE-PRIVACY-KIT.md`); App Privacy karşılaştırması ona ve `app.json › ios.privacyManifests`'e göre.

## A. Özet

| Ağırlık | Adet |
|---|---|
| Kritik (review'u bloklar ya da yanıltıcı beyan) | **3** |
| Önemli (red riski ya da site/uygulama uyumsuzluğu) | **17** |
| Küçük | **9** |

Doğrulanmış olumlu noktalar: analitik/çökme SDK'sı yok (`package.json`), ATT/IDFA yok (`expo-tracking-transparency` yok, `NSPrivacyTracking=false`), Apple ile giriş + Google (4.8 sağlanıyor), uygulama içi hesap silme var (`app/profile/delete-account.tsx`), abonelik ekranında yenileme/ücret/Terms/Privacy/Restore var (`components/paywall/PaywallFooter.tsx`), `app.json` privacy manifest 14 veri türünü beyan ediyor, çocuk kategorisi değil, SOS/tıbbi uyarı metinleri sitede ve uygulamada var, saklama süreleri `prune-retention` ile büyük ölçüde örtüşüyor.

**En kritik 5 bulgu:** K1 (premuri.app park sayfası), K2 (çekirdek yapay zekâ akışlarında rıza yok), K3 (uygulamada doğrulanmamış "Groq saklamaz / eğitmez" cümleleri), Ö1 (sağlık verisi için ayrı açık rıza yok), Ö3 (otomatik hareketsizlik/İyiyim yükseltmesi ve ilaç arama akışları sitede yok/yanlış).

---

## B. Bulgular

Biçim: Ağırlık · Kural · Kanıt · Sorumlu · Düzeltme. "Sorumlu" = site metni / uygulama kodu / App Store Connect (ASC) / kullanıcı kararı.

### KRİTİK

#### K1. premuri.app şu an "Parked Domain (Hostinger)" sayfası döndürüyor
- **Kural:** 5.1.1(i) gizlilik politikası bağlantısı, 1.5 Support URL, 5.1.1(v) hesap silme erişimi, 2.1 tam çalışan bağlantılar.
- **Kanıt:** 2026-12-03 `curl https://premuri.app/{privacy,support,delete-account,card/}` hepsi HTTP 200 ama `<title>Parked Domain name on Hostinger DNS system</title>` (site yayınlanmamış). `dig premuri.app` → 2.57.91.91 (Hostinger). `render.yaml` "Not deployed from here". Uygulama bu adreslere bağlanıyor: `lib/legal.ts:2-3`, `components/paywall/PaywallFooter.tsx:13`, kayıt ekranı (`app/(auth)/register.tsx:132-140`). Ayrıca kod `premuri.app/{card,ack}` bekliyor (`supabase/functions/medical-card-view/index.ts:38`) ama uygulama geçici olarak `https://premuri.pages.dev` üretiyor (`lib/constants.ts:3-6`: "Temporary until premuri.app is registered"); `premuri.pages.dev/card/` sandbox'tan zaman aşımına uğradı (doğrulanamadı).
- **Sorumlu:** kullanıcı (DNS + Render yayını).
- **Düzeltme:** premuri-web'i Render'a deploy et, `premuri.app` ve `www` DNS'ini Render'a çevir; `/privacy`, `/terms`, `/support`, `/delete-account`, `/kvkk` 200 ve **gerçek içerik** dönmeli (park sayfası 200 döndüğü için yalnız durum koduna bakma; başlığı da kontrol et). `/card/` ve `/ack/` için `web-public/` ya aynı alan adında ayrı olarak servis edilmeli ya da SPA fallback'ten önce gelmeli (`render.yaml` şu an `/*` → `index.html` yeniden yazıyor, `/card/` SPA 404'ü döner). `PUBLIC_WEB_BASE_URL` ile `PUBLIC_SITE_URL` secret'ı eşit olmalı. Gönderimden önce: ASC'ye girilecek 4 URL'yi tarayıcıda aç.

#### K2. Üçüncü taraf yapay zekâya kişisel/sağlık verisi, çekirdek akışlarda açık rıza olmadan gidiyor (5.1.2(i))
- **Kural:** 5.1.2(i): kişisel veriyi üçüncü taraf yapay zekâyla paylaşmadan önce paylaşımı, kimle paylaşıldığını açıkça belirt ve **açık izin** al.
- **Kanıt (rıza ekranı olan):** döngü yapay zekâsı (`components/features/cycle/ai/CycleAiConsentSheet.tsx`), gebelik ilaç/yiyecek (`PregnancyAiConsentSheet`), gebelik ultrason (`PregnancyScanAiConsentSheet`), bebek aşı kartı/ses (`lib/i18n/locales/tr.json:9338-9345`).
- **Kanıt (rıza ekranı OLMAYAN, Groq'a giden):**
  - Randevu sesi + metin → Whisper ve özet: `lib/aiSummary.ts:17` (`generate-appointment-summary`); kullanıcıya yalnız "Özet oluştur" düğmesi (`tr.json:739`), sağlayıcı adı geçmiyor.
  - Belge analizi (sigorta/tahlil görüntüsü): `lib/documentAnalysis.ts:36-41`; yalnız "Yapay zekâ analizi yapılıyor..." (`tr.json:1497`).
  - İlaç kutusu fotoğrafı: `lib/medPhoto.ts:139`, ekranda yalnız kota notu (`tr.json:2447`).
  - **Otomatik, kullanıcı eylemi olmadan:** her belge yüklemesinden hemen sonra görüntü Groq'a gider (ad okuma): `hooks/useUploadHolderCheck.ts:6`, `lib/documents/holderCheck.ts:41`; ilaç eklerken ilaç listesi etkileşim kontrolü için Groq'a gider: `hooks/useMedicationSave.ts:223` → `supabase/functions/check-drug-interactions/index.ts:8,139`; Pro gruplarda cron her gün özet paragrafı için Groq'a istatistik gönderir: `supabase/functions/send-daily-digest/index.ts:34-45,228,256-260` (yalnız sayılar/evet-hayır, ilaç adı yok: `_shared/digestCore.ts:297`).
  - İlaç yan etki ve KÜB özeti: `supabase/functions/get-drug-side-effects`, `get-titck-drug-info` (yalnız ilaç adı, kimlik yok).
- **Sitede ne yazıyor:** `privacy › ai`: "yalnız siz başlattığınızda çalışır ... Hassas özelliklerde (ör. döngü, bebek kartı okuma) ayrı bir açık rıza istenir"; `home › details.ai`: "Sağlayıcıya yalnız siz başlattığınızda gider." Randevu/belge/ilaç kutusu ve otomatik akışlar için bu **doğru değil** (üç otomatik akış kullanıcı başlatmıyor) ve ayrı rıza yok.
- **Sorumlu:** uygulama kodu (rıza ekranı) **ve** site metni.
- **Düzeltme (uygulama):** ilk Groq'a gidecek işlemden önce tek, kalıcı, geri alınabilir bir "Yapay zekâ ile işleme" rıza ekranı (sağlayıcı adı Groq, ABD, hangi veri, hangi özellikler; Profil › Yasal'dan geri alma). Rıza yokken: belge yükleme ad okuması, ilaç etkileşimi ve ilaç yan etkisi çağrıları yapılmamalı (kural tabanlı yedekle ya da "rıza ver" yönlendirmesi); sunucu tarafında da rıza bayrağı kontrol edilmeli (Pro günlük özet dahil, ya da bu özellik için ayrı açma düğmesi). Önerilen rıza metni:
  - TR: "Randevu ses kayıtlarını, belge ve ilaç kutusu fotoğraflarını, ilaç adlarını ve özet için gereken metinleri, yalnız bu özellikleri çalıştırmak için, yapay zekâ sağlayıcımız Groq'a (ABD) göndermeyi kabul ediyorum. İstediğim an Ayarlar'dan geri alabilirim; geri alırsam bu özellikler çalışmaz."
  - EN: "I agree to send appointment audio, document and medication box photos, medication names and the text needed for summaries to our AI provider Groq (USA), only to run these features. I can withdraw this at any time in Settings; if I do, these features stop working."
- **Düzeltme (site, uygulama düzeldikten sonra):** bkz. Ö2'deki yeni "Yapay zekâ kullanımı" bölümü.

#### K3. Uygulamada kullanıcıya gösterilen rıza metinleri sağlayıcı davranışı hakkında doğrulanmamış iddia içeriyor
- **Kural:** 5.1.2(i) rıza gerçek bilgiye dayanmalı; 2.3 yanıltıcı beyan; ekip kararı ("Groq 'saklamaz' iddiası YOK").
- **Kanıt:** `lib/i18n/locales/tr.json:4778` "Sağlayıcı: Groq (ABD). Verilerini model eğitmek için kullanmaz, saklamaz."; `:4779` "sağlayıcı verilerimi model eğitmek için kullanmaz" (rıza onay kutusunun kendisi); `:6785` "Groq (ABD) işler; saklanmaz."; `:7329` "fotoğraf orada saklanmaz"; `:9341` "sağlayıcı fotoğrafı saklamaz". Aynı satır numaralarında en/de/fr/es/it. `docs/LEGAL-OPEN-ITEMS.md` B.3 ve güncelleme notu: sözleşmede (ZDR/DPA) doğrulama kaydı yok. Site bu cümleyi bilerek yazmıyor; uygulama yazıyor, yani **site ile uygulama çelişiyor**.
- **Sorumlu:** kullanıcı kararı (Groq ZDR/DPA yazılı teyidi) ve uygulama kodu (6 dilde metin).
- **Düzeltme:** Groq ile ZDR/DPA yazılı doğrulanamıyorsa 5 yerde 6 dilde şu biçime çevir. TR: "Sağlayıcı: Groq (ABD). Verilerin yalnız isteğini işlemek için gönderilir." / EN: "Provider: Groq (USA). Your data is sent only to process your request." (`saklamaz / eğitmez` yok). Yazılı teyit gelirse hem uygulama hem site aynı doğrulanmış cümleyi kullanmalı.

### ÖNEMLİ

#### Ö1. Sağlık verisi için ayrı, belirli açık rıza yok; site "kullanmanızla verdiğiniz açık rıza" diyor
- **Kural:** 5.1.1(ii)/5.1.3 (sağlık verisi izni), KVKK m.6 (açık rıza: belirli konuya, bilgilendirmeye dayalı, aydınlatmadan ayrı), GDPR m.9(2)(a).
- **Kanıt:** Kayıt tek onay kutusu: "Gizlilik Politikası'nı ve Kullanım Koşulları'nı kabul ediyorum" (`app/(auth)/register.tsx:37,55,124-128`; `tr.json:93`). Sosyal girişte de aynı kutu (`:151`). Ayrı açık rıza yalnız döngü, gebelik, bebek, kilit ekranı kartı, partner paylaşımı için var (`tr.json:4140,6335,6471,6512`). Çekirdek sağlık verisi (ilaç, ölçüm, randevu notu, belge, acil kart, bakılan kişinin verisi) için ayrı rıza yok. Site: `privacy › health`: "uygulamayı kullanmanızla verdiğiniz açık rızaya dayanarak işleriz"; `kvkk › basis`: "uygulamayı kullanıp bu verileri girmenizle ... verilir".
- **Sorumlu:** kullanıcı kararı + uygulama kodu (onay ekranı) + site metni.
- **Düzeltme:** kayıt/ilk kullanımda, politika onayından ayrı bir "Sağlık verilerimin işlenmesine açık rıza veriyorum" kutusu (zorunlu ama ayrı, tarih/sürüm kaydıyla). Sonra site metni:
  - TR: "Sağlık verileri, uygulamada size sunulan ayrı açık rıza ekranını onaylamanızla işlenir; rızayı istediğiniz an Ayarlar'dan geri alabilirsiniz. Döngü, gebelik, bebek, kilit ekranı kartı, partner paylaşımı ve yapay zekâ için ayrıca o özelliğe özel rıza alınır."
  - EN: "Health data is processed once you confirm the separate explicit-consent screen shown in the app; you can withdraw it at any time in Settings. Cycle, pregnancy, baby, lock-screen card, partner sharing and AI features each ask for their own consent."
  - Avukat: rıza geri alındığında çekirdek özelliklerin nasıl davranacağı (hesap kullanılamaz mı) tanımlanmalı.

#### Ö2. Yapay zekâ bölümü eksik/yanlış (site)
- **Kanıt:** `privacy › ai` listesi: randevu özeti, belge/ilaç kutusu okuma, belgede ad kontrolü, aşı kartı okuma, ses dökümü, döngü özeti. Eksik: ilaç etkileşim kontrolü (`hooks/useMedicationSave.ts:223`), ilaç yan etki özeti, KÜB özeti (`get-titck-drug-info`), belge analizi (sigorta/tahlil), gebelik ilaç/yiyecek notu ve ultrason okuma, bebek aşı eşleştirme, Pro günlük özet paragrafı (`send-daily-digest`). `privacy › providers` Groq satırı aynı eksik.
- **Sorumlu:** site metni (K2 uygulama düzeltmesinden sonra).
- **Düzeltme (tam bölüm, `privacy › ai` yerine):**
  - TR: "Yapay zekâ özellikleri yapay zekâ sağlayıcımız Groq'a (ABD) veri gönderir: randevu ses kaydı ve özeti, belge analizi, belgede ad okuma (belge yüklendikten hemen sonra), ilaç kutusu fotoğrafı okuma, ilaç etkileşimi ve yan etki özeti (ilaç adları), aşı kartı ve defter okuma, sesli bebek kaydı, döngü ve gebelik özetleri, gebelik ilaç ve yiyecek notları. Pro planda bakım grubunun günlük özeti için günlük sayılar (ör. verilen/atlanan doz sayısı; ilaç adı, ad ya da ölçüm içermez) bir cümlelik not için gönderilir. Bu işlemler uygulamadaki yapay zekâ rızanızı onayladıktan sonra çalışır ve rızayı Ayarlar'dan geri alabilirsiniz. Hassas özelliklerde (döngü, gebelik, bebek) ayrıca o özelliğe özel rıza istenir. Sağlayıcının verileri saklayıp saklamadığı ve model eğitiminde kullanıp kullanmadığı konusunda bir taahhüt vermiyoruz; veriler yalnız isteğinizi işlemek için gönderilir. Çıktılar bilgilendirme amaçlıdır; tanı, tedavi ya da ilaç önerisi değildir. Hiçbir şey siz onaylamadan göreve, randevuya ya da kayda dönüştürülmez."
  - EN: "AI features send data to our AI provider Groq (USA): appointment audio and summaries, document analysis, name reading on uploaded documents (right after upload), medication box photo reading, interaction and side-effect summaries (medication names), vaccination card and booklet reading, baby voice logging, cycle and pregnancy summaries, pregnancy medication and food notes. On Pro, daily counts of a care group (for example the number of doses given or missed; no medication names, names or measurements) are sent for a one-sentence note. These run after you confirm the in-app AI consent, which you can withdraw in Settings. Sensitive features (cycle, pregnancy, baby) ask for their own consent. We make no promise about whether the provider stores the data or uses it for model training; data is sent only to process your request. Outputs are informational; they are not a diagnosis, treatment or medication advice. Nothing is turned into a task, appointment or record without your confirmation."
  - `home › details.ai.body` "Sağlayıcıya yalnız siz başlattığınızda gider." → TR: "Yapay zekâ rızanızı verdikten sonra, ilgili özellik çalıştığında gider." / EN: "Sent only after you give AI consent, when the relevant feature runs."

#### Ö3. İlaç adı arama: site yanlış anlatıyor (3 ayrı dış servis, Türkçe dahil)
- **Kanıt:** `lib/drugAutocomplete.ts:27-28` (RxNav, AEMPS), `:117` (cima.aemps.es), `:213` (api.fda.gov), `:249` (RxNav); `searchDrugs` `:297-336`: **Türkçe dahil her dilde** `searchRxNorm` da çağrılıyor (`titck_first` kolu `Promise.all([searchTitck, searchRxNorm])`), RxNorm kolu önce openFDA'ya gidiyor. İspanyolcada ayrıca AEMPS. Çağıran: `components/ui/MedicineAutocomplete.tsx:73`, `hooks/useMedicationDraft.ts:64` (yazarken, dokunma gerekmez). Site: `privacy › providers.after`: "Uygulama dili Türkçe değilken ... NIH RxNav" (yalnız RxNav, yalnız Türkçe dışı). `STORE-PRIVACY-KIT.md` §1.3 Search History satırı da aynı yanlış varsayıma dayanıyor.
- **Sorumlu:** site metni (ve kit); isteğe bağlı uygulama kodu (Türkçede RxNav/FDA çağrısını kapatmak).
- **Düzeltme (site):**
  - TR: "İlaç adı yazarken öneriler, cihazınızdan doğrudan ABD Ulusal Sağlık Enstitüleri (NIH) RxNav ve ABD FDA (openFDA) hizmetlerinden, İspanyolca kullanımda ayrıca İspanya ilaç ajansı AEMPS (CIMA) hizmetinden alınır; yazdığınız arama metni bu hizmetlere gider ve hesabınızla ilişkilendirilmez. Bu hizmetlerin kendi politikaları geçerlidir."
  - EN: "While you type a medication name, suggestions are fetched directly from your device from the US National Institutes of Health (NIH) RxNav and US FDA (openFDA) services and, when the app language is Spanish, also from the Spanish Medicines Agency (AEMPS, CIMA). Your search text is sent to these services and is not linked to your account. Their own policies apply."
  - "hesabınızla ilişkilendirilmez" ifadesini yalnız istemci doğrudan çağırdığı için yazdım (hesap kimliği gönderilmiyor); IP adresleri bu hizmetlerce görülür, bunu da eklemek istersen: "IP adresiniz bu hizmetlerce görülebilir."

#### Ö4. Otomatik yükseltme (İyiyim/hareketsizlik) ve SOS kapsamı sitede yok ya da eksik
- **Kanıt:**
  - Cron: eksik günlük İyiyim → kademeli bildirim, SMS, arama: `supabase/functions/run-checkin-escalations/index.ts:22-48`.
  - Hareketsizlik: arka plan görevi HealthKit/Health Connect adım sayısını okuyor, düşükse sunucuda yükseltme açıyor (`lib/activityMonitor.ts:1-6,39-50,150-170`; `lib/activityTask.ts`).
  - Ücretsiz planda da otomatik SOS SMS var (aylık kota, en çok 3 kişi): `supabase/functions/_shared/emergencyFreeSms.ts:1-12`. Bebek grubunda SOS SMS'ine bebeğin adı ve yaşı giriyor (`_shared/babySosLine.ts:1-6,78`, `inFreeSms: true`); gebelik satırı (hafta, tahmini doğum tarihi, hastane adı) kişisel alanda "SOS'ta göster" anahtarı açıksa SMS ve push'a ekleniyor (`_shared/pregnancyCore.ts:173-188,277-296`; `emergencyDispatchCore.ts:120-151`).
  - Site: `privacy › sos`: SOS ve "düşme algılaması"; "Mesajda adınız ve konum bağlantınız bulunur"; `support › faq`: "SMS ve otomatik arama Plus ya da Pro gerektirir"; `home › sos.lead`: "Plus ile acil kişilere SMS ve otomatik arama da eklenir"; `home › pricing.free` SMS yok. İyiyim kademesi/hareketsizlik hiçbir sayfada anlatılmıyor.
- **Sorumlu:** site metni; doğrulama: kullanıcı (hangi plana hangi kanal).
- **Düzeltme (`privacy › sos` sonuna ek paragraf):**
  - TR: "Açtığınızda, günlük İyiyim bildirimini zamanında yapmazsanız ya da (bakım grubu yöneticisi açtıysa) adım sayınız uzun süre çok düşük kalırsa Premuri önce sizi, sonra bağlı kişilerinizi bildirim, SMS ve (Plus/Pro) otomatik arama ile arar. Hareketsizlik izleme için Apple Sağlık ya da Health Connect'ten günlük adım sayınız okunur ve eşik altındaysa sunucuya yalnız 'düşük hareket' olayı gider. Ücretsiz planda SOS için sınırlı sayıda SMS gönderilebilir. SOS mesajına, kişisel alanınızda açtıysanız gebelik satırı (hafta, tahmini doğum tarihi, hastane adı), bebek grubunda bebeğin adı ve yaşı eklenir."
  - EN: "If you turn it on and you do not send your daily I'm-fine check-in in time, or (when the group admin has turned it on) your step count stays very low for a long time, Premuri first reminds you, then notifies your linked contacts by push, SMS and (Plus/Pro) automated call. For inactivity monitoring your daily step count is read from Apple Health or Health Connect and only a 'low activity' event is sent to the server when it is below the threshold. On the Free plan a limited number of SOS SMS may be sent. The SOS message can include your pregnancy line (week, estimated due date, hospital name) if you turned it on in your personal space, and the baby's name and age in a baby group."
  - Ayrıca `support › faq` ve `home › sos.lead`/`pricing`: "SOS SMS ve arama Plus/Pro; Ücretsiz planda sınırlı SMS" olarak düzelt (kota rakamını kullanıcı doğrulasın, kodda `consume_free_sos_sms` aylık kotası var, değeri okumadım).
  - `kvkk › purposes` listesine de "İyiyim ve hareketsizlik yükseltmesi" ekle.

#### Ö5. Veri envanteri eksikleri (site tablosu ve uygulama)
- **Kanıt:**
  - Takvim eşitleme (isteğe bağlı): "Premuri Health" takvimine ilaç, ölçüm, randevu yazıyor, 60 gün ileriye (`lib/nativeCalendar.ts:10-18,160-195`); `app.json` `calendarPermission`. Site hiçbir yerde cihaz takvimini anmıyor; takvim iCloud/Google ile eşitlenebilir.
  - Apple Sağlık'a **yazma**: adımlar, adet akışı günleri, gebelik kaydı (`app.json` `NSHealthUpdateUsageDescription`, `lib/accountDeletionCleanup.ts`). Hesap silmede yalnız gebelik kayıtları Sağlık'tan temizleniyor (`lib/accountDeletionCleanup.ts:3-27`); adet ve adım kayıtları Sağlık'ta kalıyor. Site `privacy` yazmayı anlatmıyor; `deleteAccount › deleted` bunu söylemiyor.
  - Fotoğraf satırı: ultrason, karın fotoğrafı ve bebek fotoğrafları yok (`privacy › data` "Fotoğraf ve video" satırı yalnız belge, ilaç kutusu, profil, aşı kartı).
  - Hassas bilgi satırı: yalnız "cinsel ilişki ve gebelik testi"; gebelik kaydı ve doğum sonrası durumu da "Sensitive Info" olarak beyan edilmiş (`app.json` privacyManifests `SensitiveInfo`; kit §1.3).
  - Konum: kayıtlı/aranan "yakındaki sağlık kurumu" Google Places'a konum gidiyor, sitede var; hastane yol tarifi Google Haritalar'a açılıyor (`LaborSentView.tsx:33`), sitede yok (küçük).
  - Eczane bağlantıları: bkz. Ö12.
- **Sorumlu:** site metni.
- **Düzeltme:** `privacy › data` tablosuna/`after` metnine:
  - TR: "Takvim (isteğe bağlı): Takvim eşitlemesini açarsanız ilaç saatleri, ölçüm ve randevu başlıkları cihazınızdaki 'Premuri Health' takvimine yazılır; cihazınızın takvim hesabı (ör. iCloud) bunu kendi politikasıyla eşitleyebilir. Apple Sağlık'a yazma (isteğe bağlı): girdiğiniz adım sayıları, açtığınızda adet akışı günleri ve gebelik kaydınız Apple Sağlık'a yazılır; hesabı silmek yalnız gebelik kayıtlarını Sağlık'tan siler, diğerlerini Sağlık uygulamasından kaldırabilirsiniz."
  - EN: "Calendar (optional): if you turn on calendar sync, medication times, measurements and appointment titles are written to a 'Premuri Health' calendar on your device; your calendar account (for example iCloud) may sync it under its own policy. Writing to Apple Health (optional): step counts you enter and, if you turn them on, menstrual flow days and your pregnancy record are written to Apple Health; deleting your account removes only pregnancy records from Health, other entries can be removed in the Health app."
  - Fotoğraf satırına "ultrason ve karın fotoğrafları, bebek fotoğrafları"; Hassas bilgi satırına "gebelik kaydı ve doğum sonrası durum" ekle.
  - `deleteAccount › deleted` sonuna: TR "Apple Sağlık'a yazdığınız adet ve adım kayıtları silinmez; Sağlık uygulamasından kaldırın." / EN "Menstrual and step entries you wrote to Apple Health are not deleted; remove them in the Health app."

#### Ö6. İzin metinleri gerçek kullanımı tam anlatmıyor (5.1.1)
- **Kanıt:** `app.json` (+ `locales/native/*.json`):
  - `NSLocationWhenInUseUsageDescription` (`app.json:21`): yalnız "acil durumlarda ... paylaşmak için"; ama konum "yakındaki sağlık tesisi" aramasında da kullanılıyor (`components/ui/LocationSearch.tsx:23`, `lib/location.ts:12`).
  - `NSHealthShareUsageDescription`: adım verisinin hareketsizlik yükseltmesi için de kullanıldığını söylemiyor (`lib/activityMonitor.ts`).
  - `NSContactsUsageDescription` ve **tam rehber izni gereksiz isteniyor**: `Contacts.requestPermissionsAsync()` (`app/emergency/create-contact.tsx:93`) sistem kişi seçicisinden (`presentContactPickerAsync`, `:98`) önce çağrılıyor; seçici izin gerektirmez. Reddedilirse özellik kullanılamıyor. 5.1.1(iii) veri minimizasyonu.
- **Sorumlu:** uygulama kodu + `app.json`/`locales/native` metinleri.
- **Düzeltme:** Konum metni: "...acil durumlarda bakım grubunuzla paylaşmak ve yakınınızdaki sağlık kurumlarını bulmak için konumunuzu kullanır." Sağlık metnine: "...adım verinizi, siz açarsanız hareketsizlik uyarısı için de okur." Rehber izin isteğini kaldır (yalnız seçici). 6 dilde güncelle.

#### Ö7. Planlar: sitedeki Ücretsiz/Plus listesi uygulamayla çelişiyor
- **Kanıt:** `home › pricing.free.items[0]` "Kişisel alan ve bakım grubu"; Plus "Ücretsiz plandaki her şey". Uygulama: yetişkin bakım grubu kurmak **yalnız Pro** (`lib/plans.ts:22,36,50`; `supabase/migrations/20261223000001_plan_group_kinds.sql:3-8`: free/plus "adult groups NO", baby grubu 1 adet). Başkasının grubuna katılmak ücretsiz doğru. Plus "Ana ekran widget'ı" doğru (`plans.ts:257`), "Döngüde ayrıntılı geçmiş + partner" doğru, Pro "Döngü için yapay zekâ", "Durum raporu PDF" doğru.
- **Sorumlu:** site metni (ve App Store açıklamasıyla tutarlılık).
- **Düzeltme:** `pricing.free.items[0]` → TR "Kişisel alan; başkasının bakım grubuna ücretsiz katılım" / EN "Personal space; join anyone's care group for free". `pricing.pro.items` zaten "Yetişkin bakım grubu" diyor; Plus'ta "Ek bakıcı eklentisi" doğru. Ücretsiz "Ayda 3 yapay zekâ özeti" `aiMonthlyLimit: 3` ile uyumlu.

#### Ö8. Hesap silme sayfası: adım adı ve Apple belirteci
- **Kanıt:** Site: "Alt menüden Profil sekmesine gidin; 'Hesap' bölümünde Hesabı Sil'e dokunun". Uygulama: sekmenin adı **"Diğer"** (`app/(tabs)/_layout.tsx:56-60`, `tr.json:2906 tabs.more`); satır "Hesabı Sil" çıkış grubunda (`hooks/useProfileMenu.ts:200-208`; ayrıca Yasal ve Gizlilik › "Hesabımı ve Verilerimi Silme"); onay `DELETE` yazmak (`app/profile/delete-account.tsx:14`) doğru; silme tamamlanınca oturum kapanıyor (`:50`) doğru. Sunucu: `supabase/functions/delete-user-data/index.ts:178-203` Apple iptali `origin/main`'de yalnız log ("revocation is not implemented yet"). Dal `a3502a7e`: silme sırasında Apple'dan **yeniden yetkilendirme** isteniyor, kod refresh token'a çevrilip iptal ediliyor, "hata ya da eksik secret silmeyi engellemez".
- **Sorumlu:** site metni (dal birleşince); uygulama/sunucu: dal + Supabase secret'ları.
- **Düzeltme (site, dal main'e girip doğrulandıktan sonra):**
  - Adım 2-3: TR "Alt menüden Diğer sekmesine gidin, Hesap bölümündeki Hesabı Sil'e dokunun." / EN "Open the More tab, then tap Delete account in the Account section."
  - Apple girişi: TR "Apple ile giriş yaptıysanız silme sırasında Apple sizden yeniden onay ister; böylece Premuri'nin Apple Kimliği erişimi iptal edilir. Bu adım başarısız olursa hesabınız yine silinir; erişimi Ayarlar › Apple Kimliğiniz › Giriş ve Güvenlik › Apple ile Giriş'ten kaldırabilirsiniz." / EN "If you signed in with Apple, Apple asks you to confirm again during deletion so Premuri's Apple ID access is revoked. If that step fails your account is still deleted; you can remove the access in Settings › Your Apple ID › Sign-In & Security › Sign in with Apple."
  - **Gönderimden önce doğrulanacak (bkz. §C):** `APPLE_CLIENT_ID/TEAM_ID/KEY_ID/PRIVATE_KEY` Supabase secret'ları tanımlı mı, gerçek cihazda Apple hesabıyla silme + `appleid.apple.com/auth/revoke` sonucu, eski oturumlarda (yeniden yetkilendirme olmadan) davranış.
- Not: `LEGAL-OPEN-ITEMS.md` B.9 maddesi eski; güncellenmeli.

#### Ö9. "Neler silinir" listesi satır satır doğrulanamadı; bilinen eksikler
- **Kanıt:** `delete-user-data/index.ts:206-229` açıkça `care_group_members`, `daily_checkins`, `profiles` siler, sonra `auth.admin.deleteUser`; geri kalanı FK `on delete cascade/set null` ile düşüyor (tek satırlı `references auth.users/profiles` taramasında "on delete"siz satır bulmadım; çok satırlı tanımları taramadım). Depolama temizliği `removeStorage` (`:122-150`). Site `deleteAccount › deleted` listesi genel doğru; sahibi olmadığınız gruplarda kayıtlarınızın "silinme kurallarına göre kaldırılır ya da kişi bağlantısı boşaltılarak kalır" ifadesi migration'larla uyumlu (set null). Doğrulanmayan: her tablo için gerçek silme (özellikle `user_devices`, `cycle_*`, `pregnancies`, `baby_*`, `ai_credit_ledger` anonimleşme, RevenueCat aboneliği).
- **Sorumlu:** kullanıcı/QA (uçtan uca silme testi: doluluk testi hesabı oluştur → sil → `select count(*)` tüm `user_id` tablolarında).
- **Düzeltme:** metin değişikliği şimdilik gerekmez; test sonucuna göre `deleted`/`kept` listesini güncelle. RevenueCat müşteri kaydı silinmiyor olabilir (RevenueCat'ten silme API'si çağrılmıyor, `delete-user-data` içinde yok): metne "Abonelik sağlayıcınızdaki (RevenueCat) satın alma kaydı, yasal ve muhasebe yükümlülükleri için ayrıca tutulabilir" ekle ya da silme API'sini çağır.

#### Ö10. App Privacy beyanı: site "birebir uyumlu" diyor, ama ASC anketi ve manifest farklı noktalarda
- **Kanıt:** `privacy › data` giriş cümlesi: "App Store Connect'teki Uygulama Gizliliği beyanımızla birebir uyumludur". `docs/STORE-PRIVACY-KIT.md:24` E3: anket boştu. `app.json` privacyManifests: Device ID amaçları `AppFunctionality + DeveloperAdvertising`, Purchase History `AppFunctionality + Analytics + DeveloperAdvertising`; site tablosunda "Analytics" amacı ve "Developer's Advertising or Marketing" ifadesi yok, `privacy › tracking`: "analitik ... SDK'sı bulunmaz". RevenueCat paneli ve GoMarketMe atıf SDK'sı ASC'de Analytics/DAM beyan ediliyor. Ayrıca manifestte **Coarse/Product Interaction** yok (tutarlı), ama ASC'de "Data Not Linked/Used to Track" boş kalmalı.
- **Sorumlu:** ASC (kullanıcı) + site metni.
- **Düzeltme:** ASC anketini kit §1.3-1.4'e göre doldur; sonra site cümlesini koru. `privacy › tracking` son cümlesi:
  - TR: "Uygulamada reklam, reklam ağı, davranış analitiği ya da çökme raporlama SDK'sı bulunmaz. Yalnız abonelik (RevenueCat) ve iş ortaklığı (GoMarketMe, özellik açıkken) SDK'ları vardır; satın alma kayıtları bu amaçlarla kullanılır."
  - EN: "The app contains no advertising, ad network, behavioural analytics or crash-reporting SDK. Its only third-party SDKs are for subscriptions (RevenueCat) and the affiliate programme (GoMarketMe, while the feature is on); purchase records are used for those purposes."
- **Doğrulanamayan:** `EXPO_PUBLIC_GOMARKETME_ENABLED` üretimde `1` mi (`lib/affiliateTracking.ts:10-15`; .env okunmadı). Kapalıysa site GoMarketMe bölümünü "özellik açıkken" diye bıraktığın için doğru kalır, ama ASC'de DAM beyanı gereksiz (fazla beyan zararsız).

#### Ö11. Tıbbi/doğruluk iddiaları: gebelik içeriği "doktor onayı olmadan" yayında
- **Kanıt:** Gebelik modülü artık yayın derlemesinde açık: `lib/pregnancy/release.ts:13-24` yalnız `requiredForRelease` maddelerinin `approved` olmasını arıyor; onay "kaynak kontrolü, hekim incelemesi yok": `lib/pregnancy/reviewStatus.ts:70-80` (`reviewedBy: "Source check: ACOG, NICE ... (Premuri team, no physician review)"`, `basis: "sources"`); commit `b5a1ff74` "open F17 medical content on a source check", `42c98006`. İçerik: hareket sayacı kuralı, 5-1-1 kasılma, tehlike işaretleri, kilo bandı, PHQ-9 duygudurum taraması, doğum sonrası tehlike işaretleri, yapay zekâ gebelik ilaç/yiyecek notu ("Yapay zekâ üretti ... doktor incelemesinden geçmedi", `tr.json:7696`). Türkiye/DE/GB kontrol takvimleri `reviewStatus: "draft"` (`lib/pregnancy/schedule/tr.ts:42`); hangi takvimi TR kullanıcısı görür doğrulanmadı. Mevcut uyarılar iyi: "Bu bir teşhis değildir" (`tr.json:4630,4663`), açık rıza metninde "tıbbi tavsiye vermediğini... acil durumda 112" (`:6337`). Site: `home › details.preg`, `screens.json › preg` yalnız "bilgilendirme amaçlıdır; tıbbi tavsiye değildir" ve tıbbi iddia yok (doğru).
- **Kural:** 1.4.1 (tıbbi uygulamalar daha sıkı incelenir; yanlış bilgi zarar verebilir; doğruluk iddiası için metodoloji/kaynak açıklanmalı), 5.1.3.
- **Sorumlu:** kullanıcı kararı (hekim imzası ya da gebelik/PHQ-9/yapay zekâ ilaç notunu ilk sürümde kapatmak); App Review notu.
- **Düzeltme:** (a) İnceleme notlarına kaynakların listesini ve "bilgilendirme, tanı değil" cümlesini koy; (b) mümkünse bir hekim incelemesi alıp `reviewStatus.ts` imzasını güncelle; (c) onaysız kalacaksa ilk sürümde AI gebelik ilaç/yiyecek notunu ve PHQ-9'u kapat. Sitede ek iddia gerekmez; mevcut "bilgilendirme" dili korunmalı. Mevcut sitede kaynak göstermeden "WHO çizgileriyle", "resmî kaynaktan" ifadeleri var (`home › details.baby`): uygulamada kaynak bağlantıları (`lib/baby/officialSources.ts`) olduğu için kabul edilebilir.

#### Ö12. Eczane bağlantıları: veri ve komisyon açıklaması site/politikada eksik
- **Kanıt:** `lib/affiliate.ts:6-24`: Amazon `&tag=`, DocMorris `?aid=` komisyon kimlikleri env'den (`EXPO_PUBLIC_AMAZON_AFFILIATE_ID`, `EXPO_PUBLIC_DOCMORRIS_AFFILIATE_ID`); ilaç adı arama sorgusu olarak bu sitelere gidiyor (`components/features/medications/detail/PharmacyOrderSheet.tsx:11`; Türkçede yok, `affiliate.ts:39-42`). Site: `privacy › providers.after`: "ilaç adı yalnız o anda ilgili siteye iletilir" (komisyon etiketi söylenmiyor). Kit §2.2 "Bazı bağlantılar iş ortaklığı bağlantısı olabilir" diyor ama site almamış.
- **Kural:** 5.1.3(i)/(iii) sağlık bağlamında toplanan verinin üçüncü taraflara pazarlama/komisyon amacıyla açıklanması; 5.1.2 şeffaflık.
- **Sorumlu:** kullanıcı kararı (env'de kimlikler tanımlı mı?) + site metni.
- **Düzeltme:** İki seçenek: (1) komisyon kimliklerini üretimde tanımlama ve metni değiştirmeme; (2) tanımlıysa metne ekle: TR "Bu bağlantıların bir kısmı iş ortaklığı bağlantısıdır; alışveriş yaparsanız Premuri komisyon alabilir. İlaç adı arama sorgusu olarak sitenin URL'sine eklenir." / EN "Some of these links are affiliate links; if you buy something Premuri may earn a commission. The medication name is added to the site's URL as a search query." Sağlık verisiyle komisyon bağlantısı 5.1.3 açısından riskli; (1) önerilir. `EXPO_PUBLIC_*` değerleri okunmadı (doğrulanamadı).

#### Ö13. Bakım grubuna üye ekleme: eklenen kişinin onayı yok, hesap varlığı sızıyor (1.2 / 5.1.1)
- **Kanıt:** `add_member_by_email` yöneticinin e-postasıyla **mevcut bir hesabı doğrudan gruba ekler** (kabul adımı yok) (`supabase/migrations/20261114000009_add_member_by_email.sql:1-12`; `lib/groups.ts:135-153`; `hooks/useInviteMember.ts:122`). Hata kodları `USER_NOT_FOUND` / `ALREADY_MEMBER` yöneticiye hesap var/yok bilgisini verir (yönetici yetkisi kontrolü önce yapılıyor, sızıntı yalnız yöneticilere). Eklenen kişi "gruptan ayrılabilir" (Koşullar). Raporlama/engelleme özelliği yok (`grep` ile bulunamadı); içerik kapalı grup içi, herkese açık UGC yok.
- **Sitede:** `privacy › scope` "gruba davet edilebilir", `terms › groups`. "Davet" kelimesi gerçek davranışı (doğrudan ekleme) anlatmıyor.
- **Sorumlu:** uygulama kodu/kullanıcı kararı; site metni.
- **Düzeltme:** (a) en az: eklenen kişiye bildirim + tek dokunuşla ayrılma/engelleme; (b) tercih: davet-kabul akışı. Site (şimdilik): TR "Bir yönetici, e-posta adresini bildiği mevcut bir Premuri hesabını gruba ekleyebilir; eklendiğinizde bildirim alır ve gruptan istediğiniz an ayrılabilirsiniz." / EN "A group admin can add an existing Premuri account by e-mail address; you are notified when added and can leave the group at any time." (Bildirim gönderildiğini doğrulamadım; metni yalnız gerçekten gidiyorsa kullan.)

#### Ö14. KVKK aydınlatma: yapı eksiksiz değil
- **Kanıt:** `kvkk › controller`: "Mustafa Mert Kurşun (şahıs). İletişim: e-posta"; adres yok (bilinçli karar). `kvkk › apply`: "e-postayla gönderebilirsiniz". 
- **Yorum (karar hakkında):** (1) Adres olmaması Apple'ı bloklamaz; ancak Başvuru Usul ve Esasları Tebliği m.5 başvuru kanallarını (yazılı/noter, KEP, güvenli e-imza, ya da sistemde kayıtlı e-posta) sayıyor; düz e-posta yalnız **kayıtlı** adresten gelirse geçerli. Adres yoksa yazılı/noter kanalı kullanılamaz. Kurul'a şikâyet hakkı metinde var, iyi. (2) AB'de uygulama satacak ücretli geliştiriciler için Apple "trader status" (DSA) adres/telefon ister ve App Store'da AB'de gösterir; adres paylaşmama kararıyla çelişir, ASC'de ayrıca bildirilecek (kullanıcı kararı). (3) Ana faaliyeti özel nitelikli (sağlık) veri işlemek olan veri sorumlusunda VERBİS muafiyeti (sicil/çalışan eşiği) uygulanmayabilir; avukata sor (kaldırılan VERBİS satırı yeniden değerlendirilmeli, `LEGAL-OPEN-ITEMS.md` son madde). (4) Yurt dışı aktarım: 2024 değişikliği sonrası standart sözleşmenin Kurul'a 5 iş günü içinde bildirimi gerekir; metinde "standart sözleşme" geçiyor ama bildirim yapıldığı doğrulanmadı.
- **Sorumlu:** kullanıcı kararı + avukat.
- **Düzeltme (metin, bağlı olarak):** `kvkk › apply` sonuna: TR "Başvurunuzu, Premuri hesabınıza kayıtlı e-posta adresinden göndermeniz kimlik doğrulamayı kolaylaştırır." / EN "Sending your request from the e-mail address registered to your Premuri account makes identity verification easier."
- Eksik kategori: `kvkk › categories` Sağlık satırında hareketsizlik/adım ve takvim yok (Ö4, Ö5 ile birlikte güncelle).

#### Ö15. Sağlık verisi üçüncü taraflara: GoMarketMe ve diğer SDK'lar
- **Kanıt:** GoMarketMe'ye ad/e-posta/sağlık verisi geçirilmiyor: yalnız `initialize`, `syncAllTransactions`, `redeemReferralCode` (`lib/affiliateTracking.ts:36-63`, `components/features/AffiliateReferral.tsx`). Sentry/analitik yok (`package.json` taraması). RevenueCat'e yalnız UUID. Kit §1.5: SDK ikili dosyasında cihaz özellik dizeleri (`model`, `systemVersion`, `identifierForVendor`) var; hangi modda hangisinin gönderildiği yazılı doğrulanmadı. SDK'da kendi `PrivacyInfo.xcprivacy` yok.
- **Sonuç:** "sağlık verisi GoMarketMe/Sentry'ye gitmiyor" **doğrulandı** (kodda böyle bir geçiş yok). "Teknik bilgi: yalnız uygulama ve SDK sürümü" cümlesi (`privacy › affiliate`) **doğrulanmadı**; cihaz modeli/OS sürümü de gidiyor olabilir.
- **Sorumlu:** kullanıcı (GoMarketMe'den yazılı teyit + proxy ile ağ testi) → site metni.
- **Düzeltme:** teyit gelene kadar `privacy › affiliate` "teknik bilgiler (uygulama ve SDK sürümü)" → TR "teknik bilgiler (ör. uygulama ve SDK sürümü, cihaz modeli ve sistem sürümü)" / EN "technical details (for example app and SDK version, device model and system version)". Link modu açılmayacak (kit kararı) ve ATT gerekmiyor.

#### Ö16. Abonelik (3.1.2): site tutarlı; iki tutarsızlık
- **Doğrulanan:** paywall metinleri otomatik yenileme, 24 saat iptal, ücret yenileme öncesi 24 saatte, ödeme Apple Kimliği'nden, Restore, Terms/Privacy bağlantıları ve deneme için ayrı açıklama (`components/paywall/PaywallFooter.tsx:34-70`, `tr.json:1707-1714`). Site `terms › subscriptions/trial/addons/lapse` bununla örtüşüyor; fiyatın sitede olmaması sorun değil (fiyat zaten uygulama ekranında ve App Store'da, 3.1.2 uygulama içi gösterimi ister; site için zorunluluk yok).
- **Tutarsızlık 1:** Paywall "Kullanım Koşulları" bağlantısı **Apple standart EULA**'ya gidiyor (`PaywallFooter.tsx:12`), kayıt ekranı `premuri.app/terms`'e. Sitedeki Koşullar EULA ile birlikte uygulanır diyor (doğru). ASC "License Agreement" alanını standart EULA olarak bırak ve açıklama metnine her iki bağlantıyı koy (kullanıcı).
- **Tutarsızlık 2:** Deneme: `terms › trial` ve `pricing.fine` "Pro aylık planda ... sunulabilir". Kod mevcut (`lib/trial`); ASC'de tanıtım teklifinin (introductory offer) ürün üzerinde gerçekten tanımlı olduğu doğrulanamadı. Tanımlı değilse paywall deneme metnini göstermemeli, sitedeki cümle "sunulabilir" ifadesiyle zaten güvenli.
- Eklenti birimi: `premuri_seat_N`/`premuri_group_N` ürünleri (N=1..10; `lib/plans.ts:95-125`) ASC'de **20 ayrı abonelik ürünü** olmalı; hepsi inceleme için hazır olmalı (kullanıcı kontrolü; doğrulanamadı).

#### Ö17. Güvenlik/yerel depolama cümlesi fazla geniş
- **Kanıt:** `privacy › security`: "Hassas yerel veriler cihazın güvenli depolamasında (Keychain / Keystore) tutulur". Oturum anahtarları SecureStore + AES (`lib/supabase.ts:13-14`), doğru. Ama `family-storage` (bakım grubu ve üye profilleri) şifresiz AsyncStorage'ta kalıcı (`store/familyStore.ts:138-139`; `types/index.ts:61-67` üye profili). İlaç hatırlatma bağlamı grup/rol kimliği (`lib/medicationReminderBackground.ts:26`, ilaç adı yok).
- **Sorumlu:** site metni (veya uygulama: `family-storage`'ı SecureStore/kısmi `partialize` ile sınırla).
- **Düzeltme (site):** TR "Oturum anahtarlarınız ve yerel şifreli döngü veritabanınız cihazın güvenli depolamasında (Keychain / Keystore) tutulur; bakım grubu önbelleği (grup ve üye adları) cihazın uygulama alanında saklanır ve çıkışta temizlenir." / EN "Your session keys and the local encrypted cycle database are kept in the device's secure storage (Keychain / Keystore); the care-group cache (group and member names) is stored in the app's storage on the device and cleared on sign-out." ("çıkışta temizlenir" doğrulanamadı: `signOut` akışını okumadım; kullanıcı doğrulamadan cümleyi yazma.)

### KÜÇÜK

- **M1. Acil numara:** site her yerde "Türkiye'de 112" (`footer.disclaimer`, `terms › medical`, `support.intro`, `home › sos.fine`); uygulama 6 dil ve çok ülke (`tr.json:1557` "112 veya 911"). EN sitede: "your local emergency number (112 in Türkiye and the EU, 911 in the US)". Sorumlu: site metni.
- **M2. Saklama listesi eksik kalemler (site):** `privacy › retention`'a ekle: cihaz kayıtları 90 gün hareketsizlikten sonra, geç doz uyarı kayıtları 30 gün, acil bildirim teslim kayıtları 90 gün, gebelik uyarı bildirim satırları 30 gün (`supabase/functions/prune-retention/index.ts:9-26,45`). Sitedeki "bildirim kutusu 90 gün" doğru; gebelik satırları 30 gün olduğu için "günlük özetler ve bildirim kutusu: 90 gün (gebelik uyarıları 30 gün)" olmalı. Sorumlu: site.
- **M3. "Profil" yerine "Diğer"** (Ö8'de verildi) ve `support › faq` "Ayarlar" gibi yollar için gerçek menü adlarını (`Diğer › Yasal ve Gizlilik`) kullan.
- **M4. Alt işleyici/barındırma:** QR kart ve onay sayfaları şu an Cloudflare Pages'ta (`premuri.pages.dev`, `lib/constants.ts:6`, `web-public/_headers` "Cloudflare Pages response headers"). Domain taşınınca değişir; taşınmazsa Cloudflare'i barındırma sağlayıcısı olarak `privacy › providers`'a ekle. Ayrıca site Render'da barındırılacak (`render.yaml`), Render ve Hostinger (e-posta MX: `mx1.hostinger.com`) da işleyici sayılabilir; ziyaretçi IP günlükleri için tek cümle.
- **M5. Minimum yaş:** `terms`/`privacy` "çocuklara yönelik değil" diyor ama minimum yaş yok; uygulamada yaş kapısı yok (`app/(auth)/register.tsx`). Öneri: Koşullar › Hesap: TR "Premuri'yi kullanmak için 18 yaşını doldurmuş olmanız gerekir." / EN "You must be at least 18 to use Premuri." ve ASC yaş derecelendirme anketi (tıbbi bilgi: sık/yoğun, yeni anket) tutarlı doldurulmalı.
- **M6. Destek sayfası:** Apple Support URL için yeterli (iletişim, SSS, hesap silme, abonelik iptali) ama yanıt süresi ve çalışma günü yok. Öneri: "Genellikle 2 iş günü içinde yanıtlarız" (gerçekse). `support@premuri.app` posta kutusunun çalıştığı doğrulanamadı (MX Hostinger'a gidiyor ama gönderim/alım test edilmedi).
- **M7. Sitedeki "ekran" iddiaları:** `home › gallery` "uygulamanın ekranlarına göre yeniden çizilmiştir", `note`: örnek veri. `docs/SCREEN-PARITY.md` kalan farkları dürüstçe listeliyor; yanıltıcı iddia görmedim. App Store ekran görüntüleri (store-publisher) bu gerçek ekranlardan üretilmeli, siteden değil. Gebelik/döngü ekran görüntüleri kullanılırsa özelliğin yayında olduğundan emin ol (Ö11).
- **M8. Altı dil iddiası doğru:** `app.json` `locales` de/en/es/fr/it/tr; uygulama içi metinler 6 dil. Bluetooth tansiyon aleti: standart GATT profil kullanıyor (`lib/bpDevice/gatt.ts`); "uyumlu" cihaz listesi uygulamada/sitede yok; `home › story.measure` "yanlış okumak yok" mutlak iddia. Öneri: TR "Standart Bluetooth tansiyon profilini destekleyen cihazlardan ölçüm alınır; Premuri kendisi ölçüm yapmaz." / EN "Readings are received from devices that support the standard Bluetooth blood-pressure profile; Premuri does not measure anything itself." ve "yanlış okumak yok" ifadesini çıkar (1.4.1: ölçüm iddiası).
- **M9. Terms çelişkisi yok ama eksik:** Koşullar'da "yapay zekâ, SOS, düşme algılama" uyarıları var (iyi); İyiyim/hareketsizlik yükseltmesi ve ücretsiz SOS SMS için de "garanti değildir" cümlesi `terms › medical`'e eklensin: TR "İyiyim ve hareketsizlik uyarıları da garanti değildir." / EN "Check-in and inactivity alerts are likewise not guaranteed."

---

## C. Doğrulanamayanlar ve kullanıcıdan gereken teyitler

1. **Apple token iptali (dal `a3502a7e`):** main'e girince şunları doğrula: Supabase secret'ları (`APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`) tanımlı; gerçek Apple hesabıyla silme akışı (yeniden yetkilendirme çıkıyor mu, `revoke` 200 dönüyor mu); Google ile girişte iptal gerekmiyor (zorunlu değil). Site metnini yalnız bundan sonra güncelle.
2. **premuri.app yayını (K1)** ve `premuri.pages.dev/card/` erişimi; `PUBLIC_SITE_URL` secret'ı.
3. **Groq sözleşme durumu:** ZDR/DPA/eğitim kullanımı yazılı teyit (K3). Yoksa uygulamadaki 5 cümle kaldırılmalı.
4. **`EXPO_PUBLIC_GOMARKETME_ENABLED`, `EXPO_PUBLIC_AMAZON_AFFILIATE_ID`, `EXPO_PUBLIC_DOCMORRIS_AFFILIATE_ID`** üretim değerleri (.env okunmadı). GoMarketMe yazılı cevabı ve ağ testi (kit §4-5).
5. **ASC:** App Privacy anketi (kit §1.3), `NSPrivacyCollectedDataTypes` ile eşleşmesi, ATT yok beyanı; yaş derecelendirme; kategori (Medical ya da Health & Fitness; "Medical" daha sıkı 1.4.1 incelemesi getirir); License Agreement; AB trader status adres/telefon; Pro aylık deneme teklifinin ürün üzerinde tanımlı olduğu; 20 eklenti ürünü ve yapay zekâ paketi ürünlerinin onaya hazır olması; demo hesap (kit E5: tek cihaz kuralı yüzünden inceleyici "başka cihazda açık" ekranına düşebilir).
6. **Silme uçtan uca testi** (Ö9) ve RevenueCat kaydının silinip silinmediği.
7. **Ücretsiz plan SOS SMS kotası** (rakam), hareketsizlik izleme varsayılan açık mı kapalı mı (`checkin_escalation_settings.use_inactivity`), eklenen üyeye bildirim gidip gitmediği (Ö13).
8. **Gebelik içeriği:** TR kullanıcısı hangi kontrol takvimini görüyor (TR/DE/GB takvimleri `draft`), hekim incelemesi planı (Ö11).
9. **Çıkışta yerel önbellek temizliği** (`family-storage`) (Ö17).
10. Kontrol etmediklerim: Edge Function'ların tüm girdi doğrulamaları, RLS politikaları (bu denetim hukuki/yayın uyumuna odaklıydı; `docs/SECURITY-REVIEW-*.md` ayrı), Android'e özgü izinler, Siri/App Intents veri akışı, widget'ların kilit ekranında sağlık bilgisi göstermesi (iOS: `PremuriPatientWidget` sıradaki doz zamanı; ilaç adı gösteriyor mu bakılmadı).

## D. Öncelik sırası (gönderimden önce)

1. K1 siteyi canlıya al.  2. K2+K3 yapay zekâ rıza ekranı ve Groq metinleri.  3. Ö1 ayrı sağlık rızası.  4. Ö2-Ö5, Ö7 site metinlerini doğru haline getir (bu dosyadaki TR/EN metinleri).  5. Ö6 izin metinleri ve gereksiz rehber izni.  6. ASC App Privacy + yaş + EULA.  7. Ö8 token iptali main'e girince site güncellemesi.  8. Ö11/Ö12/Ö13 kullanıcı kararları.

## Durum notu 2026-12-04
K2, K3 (kullanıcı beyanıyla Groq sıfır veri saklama), Ö1, Ö6, Ö11 ve Ö13 **uygulama dallarında giderildi; birleştirme/yayın bekliyor** (migration'lar ve yeni build gerekli). Site metinleri (TR/EN) bu son hâle göre güncellendi: ayrı yapay zekâ rızası, ayrı tam ekran sağlık verisi açık rızası, davetle üye ekleme, sistem kişi seçicisi, gebelik takvimi ülkeye göre. Ayrıntı ve kalan kontroller: `docs/LEGAL-OPEN-ITEMS.md` (Güncelleme 2026-12-04, ikinci bölüm). Ö10 (ASC App Privacy anketi) ve Ö12 (eczane bağlantılarında komisyon kullanılmıyor, site komisyon iddiası içermiyor) için kullanıcı kararları geçerli.
