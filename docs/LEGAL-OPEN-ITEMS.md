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
9. Hesap silme sayfasındaki Apple yeniden yetkilendirme/erişim kaldırma cümlesi güncellendi (kullanıcı kararı); `fix/apple-token-revocation` dalı main'e girip secret'lar ve gerçek cihaz testiyle doğrulanmadan yayına çıkmamalı (APPLE-REVIEW-AUDIT Ö8, §C-1).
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
- Veri sorumlusu: Fabrica BT Danışmanlık Ltd. Şti. (2026-12-26, kullanıcı kararı; önceki: şahıs). MERSİS, ticaret sicil no ve imza yetkilisi uygulama yayına çıkarken eklenecek. İletişim: support@premuri.app.
- Uygulanacak hukuk, yurt dışı aktarım dayanağı ve GoMarketMe saklama ifadesi `legal.ts` yerine doğrudan metinlere yazıldı (TR/EN). GoMarketMe herkese açık bir saklama süresi yayımlamıyor; metinde sayı yok, "sözleşme süresince" deniyor.
- Sorumluluk maddesindeki "hukuki inceleme bekliyor" notu kullanıcı beyanıyla (inceleme yapıldı) kaldırıldı.
- Groq: kullanıcı "saklatmıyoruz" dedi; sözleşmede (ZDR/DPA) doğrulama kaydı yok. Metinde "saklamaz" cümlesi yok.
- Apple belirteci iptali: `delete-user-data` içinde UYGULANMIYOR (yalnız log). Siteden "iptal edilir" cümlesi kaldırıldı. Uygulama tarafında 5.1.1(v) için yapılmalı.
- Adres: kullanıcı kararıyla tüm sayfalardan kaldırıldı; başvuru yalnızca e-postayla. VERBİS: ana faaliyet sağlık verisi işleme ise muafiyet dışında kalınabilir; avukatla teyit edilmeli.

## Güncelleme 2026-12-04 (Apple review denetimi, `docs/APPLE-REVIEW-AUDIT.md` bölüm B)

### Site metninde giderilenler (TR + EN)
- **Ö1 (kısmen):** "kullanmanızla verdiğiniz açık rıza" ifadesi kaldırıldı. Metin gerçek mekanizmayı anlatır: kayıtta Gizlilik Politikası ve Koşullar onayı; döngü, gebelik, bebek, kilit ekranı kartı ve partner paylaşımı için ayrı açık rıza (`privacy › health`, `kvkk › basis`, `terms › service`).
- **Ö2:** `privacy › ai` yeniden yazıldı (tüm Groq akışları, kendiliğinden çalışanlar: belgede ad okuma, ilaç etkileşimi, Pro günlük özet; "yalnız siz başlattığınızda" kaldırıldı). Groq tablo satırı, `home › details.ai`, KVKK amaçları buna göre güncellendi. "Groq saklamaz/eğitmez" cümlesi YOK.
- **Ö3:** ilaç adı arama (RxNav + openFDA, İspanyolcada AEMPS/CIMA, hesap kimliği gitmez, IP görülebilir).
- **Ö4:** İyiyim/hareketsizlik yükseltmesi, ücretsiz planda sınırlı SOS SMS, SOS'a gebelik satırı ve bebek adı/yaşı (`privacy › sos`, Twilio satırı, `support › faq`, `home › sos`, fiyat listesi, KVKK amaçları).
- **Ö5:** takvim eşitleme, Apple Sağlık'a yazma, ultrason/karın/bebek fotoğrafları, hassas bilgi satırı (gebelik), KVKK kategorileri, hesap silmede Sağlık kayıtlarının kalması.
- **Ö7:** Ücretsiz plan ilk madde ("Kişisel alan; başkasının bakım grubuna ücretsiz katılım").
- **Ö8 (yalnız menü adı):** silme adımlarında "Diğer" sekmesi. Apple belirteci cümlesine dokunulmadı.
- **Ö9 (kısmen):** RevenueCat satın alma kaydının ayrıca tutulabileceği "Neler kalır" listesine eklendi (silme API'si kodda çağrılmıyor).
- **Ö10 (metin kısmı):** reklam/analitik/çökme SDK'sı yok, yalnız RevenueCat ve GoMarketMe cümlesi.
- **Ö14 (kısmen):** KVKK kategori/amaç listeleri güncellendi. Adres ve VERBİS metne dokunulmadı (kullanıcı kararı: adres yok, yalnız e-posta; VERBİS avukatla teyit edildi).
- **Ö15 (ara metin):** GoMarketMe teknik bilgi cümlesi "cihaz modeli ve sistem sürümü" içerecek şekilde genişletildi; yazılı teyit hâlâ beklenir.
- **Ö17:** güvenli depolama cümlesi daraltıldı; `family-storage` önbelleği anlatıldı.
- **M1, M2, M8, M9:** acil numara (112/911), saklama süreleri (cihaz kaydı, geç doz, acil teslim, gebelik uyarıları), Bluetooth tansiyon ifadesi ve "yanlış okumak yok" kaldırıldı, İyiyim/hareketsizlik "garanti değildir".

### Uygulama / ASC / kullanıcı kararı bekleyenler (sitede yapılmadı)
- **K1** premuri.app yayını (DNS + Render); **K2** çekirdek yapay zekâ akışları için rıza ekranı; **K3** uygulamadaki "saklamaz/eğitmez" cümleleri (6 dil) ya da Groq ZDR/DPA yazılı teyidi.
- **Ö1 rıza ekranı kısmı:** uygulama ayrı sağlık verisi rızası alırsa `privacy › health`, `kvkk › basis`, `terms › service` ve Ö2 metni yeniden güncellenmeli. K2 rıza ekranı gelirse `privacy › ai` ve `home › details.ai`'ye "yapay zekâ rızasını verdikten sonra çalışır" cümlesi eklenmeli (şu an uygulamada böyle bir ekran olmadığı için yazılmadı).
- **Ö6** izin metinleri ve gereksiz rehber izni; **Ö10** ASC App Privacy anketi (site "birebir uyumlu" der; anket kit §1.3'e göre doldurulmadan yayınlama); **Ö11** gebelik içeriği hekim onayı; **Ö12** eczane komisyon bağlantıları; **Ö13** üye ekleme onayı (sitede "davet" ifadesi duruyor); **Ö16** EULA/deneme/20 eklenti ürünü (ASC).
- **Ö8** Apple belirteci: dal main'e girince doğrulama.
- **M3–M7:** M4 (barındırma sağlayıcıları, domain kararından sonra), M5 (18 yaş), M6 (yanıt süresi) kullanıcı kararı; M7 ek eylem gerekmiyor.

### Sitede yazılı ama doğrulanmamış (kontrol edin)
- "Ücretsiz planda sınırlı sayıda SOS SMS": kota rakamı yazılmadı, kullanıcı doğrulamalı (§C-7).
- Hareketsizlik izlemesinin varsayılan durumu ve kimin açtığı; metin "açıksa" der.
- Retention: "Cihazınızdaki yerel veriler çıkışta temizlenir" ve `family-storage` önbelleğinin çıkışta temizlendiği doğrulanmadı (§C-9).

## Güncelleme 2026-12-04 (uygulama dallarındaki düzeltmelere göre site metni)
Uygulama dallarında şu maddeler giderildi; **birleştirme ve yayın bekliyor** (migration'lar ve yeni build gerekli). Site metni bu son hâle göre yazıldı, bu yüzden uygulama yayına çıkmadan site canlıya alınmamalı.
- **K2:** tek, ayrı, geri alınabilir "Yapay zekâ ile işleme" rızası (Profil › Yasal ve Gizlilik › Rızalar); rıza yoksa Groq'a veri gitmez, sunucu da zorunlu kılar; kendiliğinden çalışan akışlar rıza yoksa atlanır. Site: `privacy › ai`, `kvkk › purposes/basis`, `home › details.ai`, `support › faq`.
- **K3:** Groq'un veriyi saklamadığı ve eğitimde kullanmadığı **kullanıcı beyanıyla** (Groq hesabında sıfır veri saklama, ZDR) sitede yazıldı: `privacy › providers` (Groq satırı), `privacy › ai`, `kvkk › transfer`. Sözleşmeden/yazılı ZDR-DPA kaydı repoda yok; avukat/kayıt için belge saklanmalı.
- **Ö1:** ayrı tam ekran "Sağlık verilerimin işlenmesine açık rıza" (hesap açan herkes ve mevcut kullanıcılar ilk açılışta; kabulsüz kullanılamaz; tarih ve sürüm sunucuda). Site: `privacy › health`, `kvkk › basis`, `terms › service`; veri tablosuna ve KVKK kategori/amaçlarına "rıza kaydı (tür, sürüm, tarih)" eklendi. Not: sitedeki veri tablosu "App Store Connect beyanıyla birebir" der; yeni satır için ASC App Privacy anketi kontrol edilmeli (Ö10).
- **Ö6:** iOS'ta Rehber izni kaldırıldı, sistem kişi seçicisi kullanılıyor (Android'de seçilen kişi için sistem izni istenebilir). Site: `privacy › data` Kişiler satırı.
- **Ö11:** gebelik modülü mağaza sürümünde açık, hekim onayı gerekmiyor; Türkiye kullanıcısı TR takvimini, GB/DE kendi takvimini, diğerleri genel takvimi görür. Site: `privacy › pregnancy`, `home › preg`.
- **Ö13:** üye ekleme artık davetle (14 gün, reddet/iptal, yalnız uygulama içi bildirim, hesapsız için 6 karakterlik kod). Site: yeni `privacy › groups` bölümü, `terms › groups`, `support › faq`.
- Eczane bağlantılarında (Amazon/DocMorris) komisyon kullanılmıyor; sitede komisyon iddiası yok (yalnız GoMarketMe influencer programı).

Birleştirme sonrası kontrol: migration'lar uygulandı mı, yeni build mağazada mı, rıza ekranı metni site ile uyumlu mu (özellikle "Groq saklamaz/eğitmez" cümlesi ve rıza geri alma yolu).

## Güncelleme 2027-01-01 (sitede Google Analytics; analitik metni avukat onaylı)
Sitede (yalnız premuri.app ve www) rızaya bağlı Google Analytics 4 çalışıyor. Google'ın betiği kullanılmıyor; ölçümü site kendisi, yalnız seçtiği alanlarla gönderiyor (`src/analytics`). Metin: `privacy › site-analytics` (TR ve EN).

Onaylandı (2027-01-01, site sahibinin bildirimiyle avukat onayı):
- `privacy › site-analytics` bölümünün metni, yurt dışına aktarım (Google LLC, ABD) anlatımı dahil.

Hâlâ açık:
- `privacy › providers` tablosuna ve `kvkk` metnine Google eklenmedi; onay yalnız analitik bölümü için bildirildi, bu iki yerin gerekip gerekmediği ayrıca sorulmalı.
- Metindeki "2 ay" saklama süresi Google Analytics'teki ayarla aynı olmalı (Yönetici › Veri saklama); ayar değişirse metin de değişir.
- Ana sayfadaki "İzleme yok" kartı (`home › trust.track`) uygulamayı anlatıyor ama "uygulamada" demiyor; sitede analitik açıkken yanlış anlaşılabilir.
- Analitik bölümü değişirse (gönderilen alanlar, çerezler, süreler) onay yenilenmelidir.
