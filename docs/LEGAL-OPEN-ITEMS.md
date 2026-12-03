# Hukuki ve yayın öncesi açık maddeler

Durum: **TASLAK, hukuki tavsiye değildir.** Metinler `src/i18n/locales/{tr,en}/{privacy,terms,kvkk,support,deleteAccount}.json` içinde; kimlik bilgileri tek yerden `src/config/legal.ts` ile gelir. Yer tutucular (`[...]`) sayfada sarı vurguyla görünür ve `npm run build` sırasında uyarı basar. "Son güncelleme" tarihi 2026-12-03 (`src/config/site.ts`).

## A. `src/config/legal.ts` ile doldurulacak değerler
| Sabit | Neden gerekli |
|---|---|
| `company` (şirket unvanı) | Veri sorumlusu, KVKK m.10, Kullanım Koşulları tarafı |
| `address` | KVKK başvuru adresi, politika, koşullar |
| `mersis`, `kep` | KVKK aydınlatma metni, başvuru kanalı |
| `verbis` | VERBİS'e kayıt yükümlülüğü (sağlık verisi, sicil eşiği) var mı, kayıtlı mı? Avukat belirler |
| `email` | Gizlilik, destek, veri talepleri. Repoda `privacy@premuri.app` geçiyor ama alan adı posta kutusu kurulduğu doğrulanmadı |
| `governingLaw` | Uygulanacak hukuk ve yetkili mahkeme (Kullanım Koşulları) |
| `transferMechanism` | KVKK m.9 (standart sözleşme + Kurul'a bildirim) ve GDPR Ch. V (SCC / EU-US DPF) dayanağı: Groq, Twilio, Vonage, Resend, Expo, RevenueCat, Google, GoMarketMe |
| `affiliateRetention` | GoMarketMe saklama süresi (sağlayıcı sabit süre vermiyor; öneri: kampanya bitiminden 24 ay) |

## B. Avukat onayı gereken konular
1. Tüm metinler (gizlilik, koşullar, KVKK) hukuki incelemeden geçmedi. Koşullardaki sorumluluk sınırı bölümü bilerek `[HUKUKİ İNCELEME BEKLİYOR]` bırakıldı.
2. Sağlık verisi ve bebek verisi için açık rıza ifadeleri (KVKK m.6/3, GDPR Art. 9(2)(a) ve Art. 8; tek ebeveynin rızasının yeterliliği).
3. Groq (ses, görsel, metin) için "saklamama / eğitimde kullanmama" koşulu sözleşmeyle doğrulanmadı; sitede "sağlayıcı saklamaz" denmedi, doğrulanınca eklenebilir.
4. Hareketsiz hesaplar için genel saklama kuralı yok; döngü kayıtlarında süreye bağlı otomatik silme yok (kullanıcı silene kadar). Kabul edilebilir mi?
5. GoMarketMe: iki mod (yalnız yönlendirme kodu / bağlantı+kod) ve cihaz bilgisi alanları sağlayıcıdan yazılı teyit edilmedi. Sayfadaki paragraf "yalnız yönlendirme kodu" moduna göre yazıldı; bağlantı modu açılırsa metin güncellenir. App Privacy'de Purchase History (DAM) ve Device ID (DAM) buna bağlı. AB'de cihaza erişim için rıza gerekip gerekmediği (ePrivacy m.5/3).
6. ABD alt bölümü: FTC Health Breach Notification Rule, Washington My Health My Data Act, CCPA/CPRA kapsamı ve ayrı "Consumer Health Data Privacy Policy" gerekip gerekmediği. Sitede ayrı ABD sayfası yok.
7. Veri ihlali bildirim prosedürü (KVKK 72 saat, GDPR Art. 33 72 saat); sayfada yalnız genel taahhüt var.
8. Kullanım Koşulları'nda Apple 3.1.2 metni (24 saat iptal, deneme süresinin kullanılmayan kısmı) Apple'ın standart ifadesine göre yazıldı; Apple EULA bağlantısı kullanıldı, özel EULA yüklenirse App Store Connect'te güncellenmeli.
9. Hesap silme sayfasında "Apple belirteci iptal edilir" ifadesi, sunucuda `APPLE_*` secret'ları tanımlıysa doğrudur (kodda yoksa log ile atlanıyor). Secret'lar kurulana kadar cümle kaldırılmalı.
10. Çocuklar: COPPA yorumu (uygulama çocuklara yönelik değil, veriyi ebeveyn girer) teyit edilmeli.

## C. Gebelik modülü
Gebelik modülü yayındadır ve sitede normal bir özellik olarak anlatılır: özellik kutusu, galeri ekranı, ana sayfadaki "Açık rıza ile" etiketi. Sitede tıbbi iddia yoktur; "bilgilendirme amaçlıdır, tıbbi tavsiye değildir" dili korunur. Gizlilik sayfasındaki "Gebelik takibi" bölümü etkin özelliği anlatır (ayrı açık rıza, işlenen veri türleri, paylaşımın varsayılan kapalı olması). Hukuki incelemede kontrol edilecekler:
- Gebelik açık rıza metninin (KVKK m.6, GDPR m.9(2)(a)) uygulamadaki ifadeyle birebir uyumu ve sürüm/yenileme akışı.
- Gizlilik sayfasındaki veri tablosu ve App Store Connect "App Privacy" beyanının gebelik verilerini (kilo, kasılma, hareket, belirti, fotoğraf, not) kapsadığı; kapsamıyorsa `docs/STORE-PRIVACY-KIT.md` §1.3 ile birlikte güncelleme.
- Hesap silmede gebelik kayıtlarının ve fotoğrafların silindiği (`delete-user-data` kapsamı).

## D. Mağaza ve site eşleşmesi
- App Store Connect "App Privacy" `docs/STORE-PRIVACY-KIT.md` §1.3 ile birebir; sitedeki veri tablosu aynı satırları kullanır. GoMarketMe için §1.5 kararı değişirse tablo ve beyan birlikte güncellenmeli.
- ASC'ye girilecek URL'ler: Privacy Policy `https://premuri.app/privacy`; Terms `https://premuri.app/terms`; Support `https://premuri.app/support`; hesap silme `https://premuri.app/delete-account`.
- `APP_STORE_URL` (`src/config/site.ts`) boş: site "Yakında App Store'da" rozeti gösterir. Yayında doldurulacak.
- `public/og.png` paylaşım görseli üretilmiştir; marka değişirse yenilenmeli.

## E. Doğrulanmayan olgular (sayfada yazıldığı için kontrol edin)
- Kayıt ekranındaki gizlilik onayı ve Apple/Google giriş metinleriyle sayfa dili uyumlu mu?
- Saklama süreleri (`prune-retention`) canlı cron ile aynı mı (acil kart görüntüleme 90 gün, bildirim kutusu 90 gün vb.).
- Silinen veri listesi `delete-user-data` Edge Function'ının gerçek kapsamıyla satır satır karşılaştırılmadı.

## Güncelleme 2026-12-03 (kullanıcı kararları)
- Veri sorumlusu: Mustafa Mert Kurşun (şahıs). MERSİS, KEP ve VERBİS satırları kaldırıldı. İletişim: support@premuri.app.
- Uygulanacak hukuk, yurt dışı aktarım dayanağı ve GoMarketMe saklama ifadesi `legal.ts` yerine doğrudan metinlere yazıldı (TR/EN). GoMarketMe herkese açık bir saklama süresi yayımlamıyor; metinde sayı yok, "sözleşme süresince" deniyor.
- Sorumluluk maddesindeki "hukuki inceleme bekliyor" notu kullanıcı beyanıyla (inceleme yapıldı) kaldırıldı.
- Groq: kullanıcı "saklatmıyoruz" dedi; sözleşmede (ZDR/DPA) doğrulama kaydı yok. Metinde "saklamaz" cümlesi yok.
- Apple belirteci iptali: `delete-user-data` içinde UYGULANMIYOR (yalnız log). Siteden "iptal edilir" cümlesi kaldırıldı. Uygulama tarafında 5.1.1(v) için yapılmalı.
- Adres: kullanıcı kararıyla tüm sayfalardan kaldırıldı; başvuru yalnızca e-postayla. VERBİS: ana faaliyet sağlık verisi işleme ise muafiyet dışında kalınabilir; avukatla teyit edilmeli.
