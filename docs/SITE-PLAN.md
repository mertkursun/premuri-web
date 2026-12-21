# Premuri web: tasarım planı

## Yön: "Bir günün halkası"
Uygulamanın logosu bir halka: üç yay (bakım ekibi) ve ortada bir nokta (bakılan kişi). Site bu halkayı **24 saatlik bir kadran** olarak okur ve tek bir günü anlatır: sabah dozu, öğle ölçümü, akşam randevusu, gece bir olay. Sayfa kaydıkça gökyüzü gündüzden geceye döner, kadranın ibresi döner, saat sayaç gibi akar. Sebep: bakım işi "özellik listesi" değil, günün içindeki küçük, tekrar eden anların toplamı; hikâyeyi bu ritimle anlatmak tanıtımı jenerik "ekran + madde" düzeninden ayırır. Uygulamanın v4 görsel dilinden (mor/lavanta yüzey, Geist) bilinçli olarak ayrışıyor; yalnız logo yayları marka bağı olarak kalıyor.

## Bölümler (2026-12-05: ana sayfa 3B hikâyeyle açılır)
1. **Nav**: logo, TR/EN. Sabit, bulanık zemin.
2. **Hikâye** (`components/story3d`, sabit WebGL sahne + gerçek HTML paneller): tek bir bakımı anlatır — annenin bakımı, ayrı şehirlerde yaşayan aile. Sahne mahalle değil, uydurma bir bölge haritasıdır (gerçek coğrafya ve şehir adı yok): kıyı kasabası (annenin evi), şehir (senin evin, hastane, eczane), tepe kasabası (kardeşinin evi); arada deniz, nehir, yol, demiryolu ve sıradağ. Açılış (hero: başlık kart içinde değil gökyüzünün üstünde, sahne ekranı doldurur, üç ev güvenli alanda) + 8 durak. Kaydırma günün saatidir; tek renk iplik (`--halo-1`) annenin evini senin telefonuna ve kardeşinin telefonuna, iki telefonu da birbirine bağlar. Duraklar: sabah dozu (geniş plan, anne → sen), tansiyon ölçümü (annenin evi), randevu (şehir hastanesi: ses kaydı → görüşme özeti → kardeşin okur), eczane (fotoğrafla ekleme + etkileşim kontrolü), nöbet (kardeşinin kasabası ve telefonu), geciken akşam dozu (20:15, geniş alacakaranlık planı: bildirim önce nöbetçinin telefonuna gider, kardeşin arar, doz kaydedilir; senin telefonun sessiz), kaçan "İyiyim" (geniş gece planı: uyarı iki telefona gider, kardeşin arar; annen yanıt verince komşunun evi de aydınlanır), kapanış ("Üç ev, tek bakım" + App Store rozeti).
3. **Daha fazlası** (`sections/More`, `sections/BabyBlock`): ipliğin üç ucu marka halkasında birleşir; önce **bebek bakım grubu** bloğu (sesle kayıt, aşı kartı, WHO büyüme eğrileri; Günlük bakım ve Aşılar ekranlarıyla), sonra hikâyenin anlatmadığı 9 özellik (durum raporu, belgeler ve özetleri, hasta rolü ve izinler, gebelik, döngü, Apple Health, widget/Siri, acil tıbbi kart, altı dil).
4. **Dene** (`TakeDemo`): kaydırarak işaretleme demosu.
5. **Acil durum** (`Emergency`): 3 saniye basılı tut demosu, düşme algılama notları.
6. **Galeri** (8 ekran): ana sayfa, bakım akışı, randevu kaydı, fotoğrafla ekle, nöbet çizelgesi, durum raporu, döngü, gebelik.
7. **Güven**, 8. **Planlar**, 9. **Footer**.
Kaldırılanlar: Hero, "Bir günün halkası" (DayStory), kaydırma saati, Ayrıntılar karoları, tansiyon kartı (hepsi hikâyede ya da "Daha fazlası"nda).
2026-12-05 (5. tur): "iki kuşak" anlatısı, bebek ipliği, bakıcı/bebek durakları (sesli kayıt, aşı kartı), ofis binası ve mahalle sahnesi kaldırıldı; bebek bakımı "Daha fazlası"na, durum raporu "Daha fazlası" ve galeriye taşındı.
Hitap: ana sayfa "sen"; hukuki sayfalar resmî ("siz").
Hukuki ve destek sayfaları: `/privacy`, `/terms`, `/kvkk`, `/support`, `/delete-account`. `/hikaye` → `/` yönlendirir.

## Hareket dili
- Tek yön: **zaman akar**. Scroll ilerlemesi `useScroll` ile saate, ibreye, gökyüzü rengine bağlanır; yükleme animasyonu halkanın yaylarını sırayla çizer (tek orkestre).
- Kullanıcı tetiklemeli: basılı tutma demosu. Başka hiçbir yerde "her bölümde fade-up" yok; girişler bölüme özgü (yay çizme, sayaç, yatay kayma).
- Lenis yumuşak kaydırma (yalnız hareket serbestse, dokunmatikte kapalı). `prefers-reduced-motion`: Lenis yok, kadran nihai durumda statik, sayaçlar sonuç değerinde.
- Ekranlar: görsel değil, uygulamanın gerçek tasarım token'larıyla (Inter, `lib/theme/tokens.ts` renkleri, 24/32 radius, DayRing, yüzen sekme çubuğu) React/CSS/SVG olarak çizilmiş 8 mock ekran (`src/components/phone/screens`, kayıt `registry.tsx`). Veri kurgusal, ağ yok; ekran görünür olunca kendi animasyonu (halka, sayaç, grafik, basılı tutma döngüsü) oynar.

## Palet (token: `src/styles/tokens.css`)
| Rol | Değer | Not |
|---|---|---|
| gündüz | `#EEF1FF` | hero, planlar |
| akşam | `#2A2152` | geçiş |
| gece | `#080B1A` | hikâye sonu, ayrıntılar, galeri |
| ink | `#12152B` | gündüz metni |
| halka 1/2/3 | `#4F6BEB` `#7A5CF0` `#D2559B` | logo yayları, tek marka bağı |
| lamba | `#FFC46B` | saat/doz vurgusu (sıcak ışık) |
| acil | `#FF4D63` | yalnız SOS sahnesi |

## Tipografi
- Başlık: **Bricolage Grotesque** (değişken, optik boyut; sıkı, karakterli)
- Gövde: **Inter** (uygulama ekranlarıyla aynı aile, mock ekranlar birebir tutarlı)
- Sayı/saat: **Instrument Serif** italik (kadran saati, fiyat yerine rakamlar; `tabular-nums`)
Üç aile, Google Fonts `<link>`; Türkçe karakterler (ğ ş ı İ ö ü ç) latin-ext ile gelir.

## Kapsam sınırları
- Gebelik normal bir özellik olarak anlatılır (bkz. `LEGAL-OPEN-ITEMS.md` C). Tıbbi iddia, "tedavi/teşhis" dili yok; telefon ekranları örnek verilidir ("Ekranlar örnek verilerle gösterilmiştir." dipnotu galeri altında).
- Düşme algılama uygulama açıkken (ön planda) çalışır ve her düşümü yakalamayı garanti etmez; site bunu söyler.
- Fiyat yazılmaz; deneme yalnız "uygunsa, Apple karar verir" biçiminde.


## Round 6 (2026-12-05): five areas, area pages, header menu

Site artık tek hikâye değil, beş alan etrafında kurulu. Tek kaynak: `src/config/areas.ts` (`AREAS`); ana sayfa girişi, hikâye dizini, header menüsü ve rotalar buradan okur, `public/sitemap.xml` elle aynı tutulur.

| Rota | Sayfa | Not |
|------|-------|-----|
| `/` | Intro (halka + beş alan) → Hikâyeler → ortak araçlar (More) → Dene → Acil durum → Galeri → Güven → Planlar | three.js yüklenmez |
| `/patient-care` | 3B hikâye (değişmedi) + `CareOutro` (iplikler, CTA, diğer alanlar) | three chunk yalnız burada |
| `/personal-health`, `/baby-care`, `/cycle-tracking`, `/pregnancy-tracking` | Ortak `AreaPage` + `AREAS` verisi | "Hikâyesi yakında" etiketi; hikâye gelince `hasStory: true` ve sayfaya eklenir |
| `/hikaye` | `/patient-care` yönlendirmesi (istemci + `render.yaml`) | |

- Beş alanın hepsi uygulamanın `main` dalında var; "Yakında" yalnız mağaza rozeti ve henüz yazılmamış hikâyeler için kullanılır.
- Döngü ve gebelik metinleri yalnız kayıt/takip anlatır; tahmin doğruluğu, doğurganlık, doğum kontrolü ya da tıbbi tavsiye iddiası yoktur, sayfalarda uygulamanın kendi uyarı cümlesi durur.
- Header: 1000px ve üstünde beş kısa bağlantı satır içi (`aria-current`), altında menü düğmesi + modal `<dialog>` (odak tuzağı ve Esc tarayıcıdan).
- `usePageMeta` başlık/açıklamaya ek olarak canonical ve OG/Twitter etiketlerini de sayfa başına günceller.
- "Daha fazlası" ızgarası altı ortak araca indi; bebek bloğu bebek sayfasına taşındı.

## Kişisel sağlık hikâyesi (2026-12-05): "Otuz günlük halka"

`/personal-health` artık `/patient-care` gibi 3B, kaydırmayla ilerleyen bir hikâye (`hasStory: true`). Marka halkası 30 karolu bir platforma dönüşür; ortada küçük bir ev var. Kaydırdıkça halka döner, o günün karosu öne gelir ve yükselir, geçen günler renkli kalır.

| Durak | Gün | Sahne | Telefon |
|---|---|---|---|
| 1 | 1 | İlaç kutusu, tarama ışığı, yazı satırları; ardından ikinci kutu ve arada uyarı işareti (YZ, tek karoda iki vuruş) | `medPhotoSolo` → etkileşim uyarısı |
| 2 | 9 | 4-9. gün karolarında sütunlar, halka boyunca eğilim çizgisi | `vitals` |
| 3 | 14 | Karoya inen kâğıt, tarama, özet satırları (YZ) | `lab` |
| 4 | 16 | Önceki günlerin karolarında "İyiyim" işaretleri; bugünün işareti boş halka, son saat geçince karo nabız atar, iplik önce ilk acil kişiye sonra sıradakine çekilir; "İyiyim" deyince işaret yanar, iplikler yeşile döner | `checkinSolo` (yeni) |
| 5 | 19 | Gece; karo kırmızı, iki acil kişiye iplik; ertesi karo yeşil, iplikler yeşil | `home` |
| 6 | 21 | Karoda QR'lı acil kart; arkasındaki telefonun vizörü koda kapanır, kartın bilgileri o telefonda belirir (YZ değil) | `card` |
| 7 | 24 | Ses dalgası, üç maddelik özet (YZ) | `visitSolo` |
| 8 | 30 | Karolar durum raporuna katlanır | `reportSolo` |

- Üç YZ durağı (ilaç, tahlil, randevu) tek imzayı paylaşır: tarama ışığı + beliren satırlar + panelde "Yapay zekâ" etiketi + çipte mor nokta.
- Metin kuralları: tanı yok ("bilgi amaçlıdır / doktoruna sor"); SOS metni kanalları plana göre söyler (bildirim ve e-posta her planda; SMS ve arama Plus/Pro), konum yalnız izin zaten verilmişse eklenir; düşme algılama ana sayfadaki kadar koşullu anlatılır (2026-12-07 denetimi).
- Kapanış: CTA + kişisel alanın altı özelliği (`areas:items.personal.features.*`) + diğer alanlar (`PersonalOutro`).
- Ana sayfa "Nasıl çalışır?" bölümünde iki ana kart (kişisel + hasta bakımı), üç küçük kart.
- Önizleme kareleri: `docs/story-3d-preview/personal/`.
- Sekiz durak (2. tur): 21. gün acil kart durağı eklendi; SOS (19) → İyiyim (20) → kart (21) tek bir güvenlik bölümü olarak okunur. Kart durağının iddiaları: kartta kan grubu, alerjiler, ilaçlar, aranacak kişiler; QR yazdırılır; okutan kişi kartı tarayıcıda açar, uygulama gerekmez; bağlantı süresi seçilir (24 saat - 1 yıl) ve iptal edilebilir. Kaynak: `supabase/functions/medical-card-view` (herkese açık, `verify_jwt = false`), `app/emergency/medical-card*.tsx`, `lib/medicalCard/ttl.ts`.

## Bebek bakım hikâyesi (2026-12-05): "Bebek odası: bir gece, sonra bir yıl"

`/baby-care` artık 3B hikâye (`hasStory: true`). Tek bir bebek odasının kesiti: beşik, koltuk, gece lambası, pencere, boy cetveli ve beşiğin üstünde dönence. Dönence durak göstergesidir: her durağın bir figürü var (ay, bulut, güneş, kalp, kalkan, yıldız, marka halkası); kaydırdıkça döner, o anın figürü öne gelir, alçalır ve parlar. İlk yarı bir gece (ışık ve lamba), ikinci yarı aylar (pencerede mevsim, duvarda takvim ve eğri).

| Durak | An | Sahne | Telefon |
|---|---|---|---|
| 1 | 03:10 | Koltukta ebeveyn ve bebek; ses halkaları, YZ kâğıdı (tarama + satırlar) | `babyVoice` (yeni) |
| 2 | 03:40 | Bebek beşikte, yanında saat; oda kararır | `babyLogNight` |
| 3 | 07:30 | Gün ışığı; diğer ebeveynin telefonunda gecenin üç satırı | `babyLogMorning` |
| 4 | 11:00 | Babaanne beşiğin yanında, biberon | `babyLogNoon` |
| 5 | 3. ay | Aşı kartı YZ imzasıyla okunur; takvimde iki doz dolar, sıradaki doz sarı; cetvele ilk çizgi | `vaccines` |
| 6 | 6. ay | Cetvelde çizgiler, yanında büyüme eğrisi | `growth` (yeni) |
| 7 | Bir yıl sonra | Akşam, herkes odada, pencerede çiçek açmış ağaç | `babyLog` |

- İddiaların dayanağı (uygulama, salt okunur): `baby-voice-log` (ses ve metin saklanmaz; satırlar "Okunanları kontrol et" adımında onaylanır), `baby-card-scan` (aşı adı, tarih, kontrol tarihi, kilo, boy, baş çevresi; "Sen onaylamadan hiçbir şey kaydedilmez"), `run-baby-reminders` (7 gün ve 1 gün önce; o gün nöbette olan + yöneticiler), `baby.growth.*` (WHO yüzdelik bandı ve medyanı), `baby.scan.consent.*` (grup bazında ayrı YZ izni).
- Coordinator'ın "2. ay" durağı "3. ay" yapıldı: çizili `vaccines` ekranı "Deniz · 3 ay" diyor.
- Ana sayfa "Nasıl çalışır?": üç ana kart (ilk satır), iki küçük kart.
- Kapanış: `StoryOutro` (kişisel ile ortak): CTA + alanın özellikleri + alan uyarısı + diğer alanlar.
- Önizleme kareleri: `docs/story-3d-preview/baby/`.

## Döngü ve Gebelik tek sayfa (2026-12-05)

- `/cycle-tracking` ve `/pregnancy-tracking` kaldırıldı (yayına çıkmadılar, yönlendirme yok); tek rota `/cycle-and-pregnancy`, çapalar `#cycle` ve `#pregnancy`.
- `src/config/areas.ts`: `AREAS` beş alan olarak kalır (ana sayfa halkası beş yay); `PAGES` dört sayfa (kişisel, hasta bakımı, bebek, döngü ve gebelik). Menü, "Nasıl çalışır?", "Diğer alanlar" ve rotalar `PAGES`'ten; halka bağlantıları `areaHref` ile çapaya gider.
- Sayfa: ortak `AreaPage`; üstte iki ekran, altta iki yarı (her biri kendi başlığı, özellik listesi ve uyarısıyla). Birleşik 3B hikâye sonraki turda sayfanın üstünü alacak.

## Döngü ve Gebelik hikâyesi: "Halka açılır" (2026-12-05)

- `/cycle-and-pregnancy` artık 3B hikâye (ortak Spec kabuğu, sekiz durak, `timeline` count = 8). `AreaPage` silindi; dört sayfanın dördü de hikâye.
- İki perde. I. perde (koy, ay, halka; duraklar 1–4) kendi başına biter: dördüncü durakta kapanış cümlesi ve App Store rozeti var. II. perde (yamaç, kırk taş, üç teras; duraklar 5–8) "Bir gün, istersen" ile başlar.
- Çapalar: `#cycle` hikâyenin başı; `#pregnancy` beşinci durağın kamera oturmuş anı (I. perde izlenmeden açılır). Ana sayfa halkasının gebelik bağlantısı buraya iner.
- Plana bağlı özellikler durak panelinde küçük bir satırla yazar (`stops.<id>.plan`); son durak `/baby-care` hikâyesine bağlanır.
- Bu hikâyeye özel altı telefon ekranı ve metinleri sayfanın kendi parçasında (`story3d/dial/screens`, `storyCycle.json`); ana pakete girmez.
- "Nasıl çalışır?": dört hikâye kartı, ikişerli iki sıra.

## Döngü ve Gebelik hikâyesi yeniden: "Pencere önü" (2026-12-05)

Koy/yamaç dünyası kaldırıldı (kullanıcı konuyla bağ kuramadı); yukarıdaki "Halka açılır" bölümünün sahne anlatımı geçersiz. Rota, çapalar (`#cycle` başlangıç, `#pregnancy` 5. durak), sekiz durak, iki perde, 4. duraktaki gerçek bitiş, "Bir gün, istersen", iddialar, plan satırları, telefon ekranları ve outro aynen kaldı.

- Tek sabit kadraj: bir evin penceresi, pervaz, saksıda çiçek, perde kenarı, pencerenin yanında duvar takvimi, içeriden sıcak lamba ışığı. Kamera uçmaz; duraklar arasında yalnız hafifçe yaklaşır.
- Tek süreklilik: **duvar takvimi**. I. perdede 28 günlük sayfa (adet günleri dolu, diğer kayıtlar nokta, biten her sayfa altta bir şerit, sıradaki için tahmin şeridi çerçeveli); II. perdede 40 haftalık sayfa.
- I. perde: ay pencereden her döngüde bir kez geçer ve evre değiştirir; çiçek dolunaya doğru açılır, adete doğru kapanır.
- II. perde: şafak; pervaza ikinci saksı gelir, filiz haftada bir yaprak verir (40). Pencerenin dışındaki ağaç üç trimesterde çiçek, yaz yeşili, sonbahar olur.

| # | Durak | Sahne |
|---|---|---|
| 1 | İlk kayıt | Takvimde ilk işaretler, çiçek tomurcuk, hilal |
| 2 | Üçüncü döngü [YZ] | YZ taraması takvimin üstünden geçer; pervazda özet kartı yazılır; takvimin altında üç şerit + tahmin |
| 3 | Partner | Pervaza ikinci fincan, odada ikinci sıcak ışık, "Adet yaklaşıyor" etiketi |
| 4 | Sayfa tamamlanır | Dolunay pencerenin ortasında, çiçek tam açık; kapanış cümlesi + App Store |
| 5 | 12. hafta [YZ] | Çay fincanı ve tabak, üstünden YZ taraması, not kartı; filiz küçük |
| 6 | 20. hafta [YZ] | Pencere kasasına yaslı ultrason çıktısı (soyut çizim) taranır; iki fotoğraf kartı |
| 7 | 38. hafta | Pervazda zamanlayıcı ve sıklaşan halkalar, "Haber gitti"; tabure üstünde hastane çantası |
| 8 | Bebek odasının penceresi | Saksı kalkar, bebek odasının penceresine konur: duvar bebek odası rengine döner, perde ve takvim kalır geride, dönence görünür; `/baby-care` bağlantısı |

- Düz çizim (`sill/SillMap.tsx`): statik sayfa, WebGL yer tutucu ve ana sayfa kartı aynı pencereyi çizer.
- Önizleme kareleri: `docs/story-3d-preview/cycle-pregnancy/` (eski koy kareleri silindi).

## Bebek hikâyesi: ateş gecesi durağı (2026-12-05)

Sekiz durak oldu. "11:00 babaanne" ile "3. ay aşı" arasına **"Başka bir gece"** girdi: gece, lamba açık, ebeveyn beşiğin yanında, küçük kayıt kartı (termometre + satırlar). Dönence figürü: damla. Telefon önce Büyüme › Ateş sekmesini (bağlantı satırı + iki kurgusal ölçüm), sonra "Ateş ve tehlike işaretleri" ekranını gösterir. YZ etiketi yok.

- Dayanak (uygulama, salt okunur): `app/baby/fever.tsx`, `lib/baby/feverSigns.ts` (yalnız NHS alıntılanır; AAP ve WHO yalnız kaynak satırı + bağlantı; "The app adds no sentence of its own, no dose, no threshold and no order"), `components/features/baby/BabyDangerSignList.tsx` ("Kaynak: yayıncı, tarih", "Sayfa: …", "Kaynağı aç", çeviri notu), `GrowthBody.tsx` + `GrowthFeverLink.tsx` (Ateş sekmesi, bağlantı satırı), `growthText.ts` (satır: değer, "gün · saat · kaydeden"), `log/CareTimelineRow.tsx` (günlükte "Ateş ölçümü · değer", saat ve kaydeden).
- Site metninde eşik, doz, tıbbi yönlendirme yok; işaret alıntıları sitede tekrarlanmaz.
- Aşılar özelliğinin ikonu `ShieldCheck` oldu (`config/areas.ts`).

## Döngü ve Gebelik hikâyesi yeniden: "Kadran" (2026-12-06, pencere önü sahnesinin yerine)

Pencere önü de reddedildi: dünya metaforları (koy, pencere, saksı) konunun önüne geçiyordu. Yeni karar: metafor yok; uygulamanın kendi halkası kahraman. Yukarıdaki "Halka açılır" ve "Pencere önü" bölümleri tarihçe olarak duruyor; geçerli olan bu bölüm.

- İki paralel hikâye, tek sayfa. "Döngü | Gebelik" anahtarı (`dial/DialSwitch.tsx`, `role="tablist"`, ok tuşları / Home / End) hangi kadranın oynayacağını seçer. Sekme adreste yaşar: `#cycle` ve `#pregnancy` (`router/history.ts` → `useHash`, `replaceHash`). Ana sayfa halkasındaki döngü ve gebelik yayları kendi sekmesine iner. Biri diğerinin devamı değil; "Bir gün, istersen" köprüsü ve saksı taşıma sonu kaldırıldı. Her hikâyenin kendi sonu ve App Store rozeti var.
- Sekme değişince three.js yeniden yüklenmez: iki sekme aynı `SpecStory`, aynı tembel `DialCanvas` ve aynı `SceneSpec`'i kullanır (`dial/dialConfig.ts`); sahne `dialMode.tab`'ı her karede okur, eski kadran yana döner, yenisi gelir. Kaydırma o hikâyenin başına alınır.
- Kadran uygulamanın halkalarıyla aynı kurallarla çizilir (kaynak: `apps/premuri/components/features/cycle/CycleRing.tsx`, `components/features/pregnancy/PregnancyProgressRing.tsx`, `TrimesterNotches.tsx`, `lib/cycle/statusText.ts`, `lib/cycle/predict.ts`):
  - Döngü: 28 dilim; dolu yay 1. günden bugüne, renk `--halo-1 → --halo-2 → --halo-3`; adet günleri sürerken 1,38 kat geniş; tepede kesik çizgi = sonraki adet için tahmin aralığı (ilk döngülerde ±3 gün, üç ölçülmüş döngüden sonra ölçülen yayılım; hikâyede ±1 gün), dolu yay kesik çizginin 6° gerisinde durur; ortadaki sayı adet sürerken adetin günü, değilse adete kalan gün; birim "gün".
  - Gebelik: 40 dilim; dolu yay `--halo-1 → --halo-2`; kesik çizgi 37–42. hafta; 14. ve 28. haftada çentik; ortada hafta sayısı, birim "hafta". Uygulamada trimester rengi yok; sitede dış kenarda üç ince trimester yayı var (istenen "üç trimester rengi" için eklendi, uygulamadan fark).
- Duraklar (başlıklar kullanıcının sorduğu sorular):

| # | Sekme | Başlık | Kadranda |
|---|---|---|---|
| 1 | Döngü | Adetim ne zaman? | Adet günleri birer birer dolar (geniş dilim), gün kartı; kesik çizgili tahmin belirir |
| 2 | Döngü | Bu ay neden farklı? [YZ, Pro] | Üç bitmiş döngü kadranın arkasında ince halka olur; YZ ışığı geçer, özet kartı yazılır |
| 3 | Döngü | Eşim bilsin mi? [Plus ve Pro] | "Adet yaklaşıyor" noktasından bir işaret küçük telefona gider |
| 4 | Döngü | Kaydım kimde? | Hatırlatma işareti ve depolama seçimi kartı (sunucu / yalnız bu cihaz); son + rozet |
| 5 | Gebelik | Bunu yiyebilir miyim? (12. hafta) [YZ] | Tabak ve fincan taranır, not kartı yazılır |
| 6 | Gebelik | Ultrasonda ne yazıyor? (20. hafta) [YZ] | Çıktı (soyut çizim) taranır, ölçüm satırları dolar; iki karın fotoğrafı kartı |
| 7 | Gebelik | Bu kasılma mı? (38. hafta) | Zamanlayıcı halkaları sıklaşır; haber ancak gönderilince küçük telefona gider |
| 8 | Gebelik | Sonra ne olur? (40. hafta) | Kadran tamamlanır; iki etiket (doğum haftası, isimler) yanında bekler; `/baby-care` bağlantısı + rozet |

- Zemin: gök, bulut, oda yok; durak başına renk tonu değişen koyu zemin (`DIAL_SKY`) ve kadranın arkasında tek yumuşak ışık (`dial.css`). Açılış metni açık renk, arkasında perde yok.
- Düz çizim (`dial/DialMap.tsx`): statik sayfa, WebGL yer tutucu ve ana sayfa "Nasıl çalışır?" kartı aynı kadranı çizer. Statik sayfada da anahtar var.
- Dar ekran: kadran üstte, panel altta, anahtar en altta (başparmak). Panel notları dar ekranda gizlenir; aynı uyarılar hemen alttaki bölümde yazar.
- Metin: `storyCycle.json` (döngü sekmesi + bütün telefon ekranı metinleri) ve `storyPregnancy.json` (gebelik sekmesi); birim ve anahtar etiketi `areas.json → dial`.
- Bilinen fark: 8. durakta kadran 40. haftayı, paneldeki örnek gebelik ekranı (ortak `pregnancy` ekranı) 24 hafta 3 günü gösterir.
- Önizleme kareleri: `docs/story-3d-preview/cycle-pregnancy/` (pencere önü kareleri silindi).

## Round 7: one world, hub and spokes (2026-12-06)

- **Home hero = the map hub** (`src/components/sections/Hub.tsx`, `src/components/hub/`). The region map of the care story is the world of the whole site; each area is a house on it. The pinned AreaRing intro and the "Nasıl çalışır?" stories section are gone. The hub does not pin or hijack scroll; More, Dene, Acil durum, Galeri, Güven, Planlar follow as before.
- **Five entries, fixed order:** Hasta Bakımı, Kişisel Sağlık, Döngü, Gebelik, Bebek Bakımı (`HUB_ORDER`). The list is the accessible path (real links); houses are a pointer shortcut (`tabIndex=-1`).
- **Houses** (`scene/layout.ts` `AREA_HOMES`, `hub/world.ts` `HUB_HOUSES`): care = the three homes of the story (focus previews the thread); personal = "your" home in the city; cycle = a city tower; pregnancy = a separate house in the coast town (deliberately not the cycle home); baby = a house on the hill-town plateau.
- **Routes unchanged.** Header = logo + TR/EN; on every non-home page a "← Harita" link. `NavMenu`, `OtherAreas`, `AreaRing`, `Intro`, `Stories` and their i18n keys are deleted.
- **Story page order:** story, then the outro (CTA, feature list, disclaimers) as the last panel, then the pull-out (`hub/MapExit.tsx`). With reduced motion the pull-out is a plain "Haritaya dön" link (`hub/StoryEnd.tsx`).
- **Seen / next:** sessionStorage only (`hub/session.ts`). A story watched to the end is marked seen (check on the entry, lamp glow on the house); the next area in the order is offered (pulse on entry and house, "Sıradaki" tag). After Döngü nothing is offered, so it never reads as the way into Gebelik. Gebelik's pull-out points at the baby house.

## Round 8 — tek sayfa (2026-12-06)

- Rotalar: `/` + hukuki/destek sayfaları. `/patient-care`, `/personal-health`, `/baby-care`, `/cycle-and-pregnancy`, `/hikaye` → `/` (istemci + `render.yaml`), sitemap'ten çıkarıldı.
- Beş hikâye ana sayfanın durumu; alan sayfaları, StoryOutro/CareOutro, MapGate/MapExit, Döngü | Gebelik anahtarı ve alan başına özellik listeleri kaldırıldı (özellik listeleri artık hiçbir yerde yok).
- Hukuki bağlantılar: yalnızca merkezdeki footer'da (hikâye açıkken footer gizli).
- Hareket azaltma / WebGL yok: düz harita merkezi, hikâyeler aynı sayfada statik bölümler + "Haritaya dön".

## Round 9 — Gebelik: "Kırk Taşlı Yol" (2026-12-06)

- Gebelik hikâyesi haritada: gebelik evinin kapısından çıkan kırk taş (her taş bir hafta) nehri geçip yaylaya tırmanır ve pembe çatılı bebek evinin kapısında biter. Hikâye bitince kamera merkeze döner, sıradaki "Bebek Bakımı" yanar.
- Dört durak, telefon ekranları, plan etiketleri ve doğrulanmış metin kuralları aynı (12, 20, 38, 40. hafta). Yalnız kadrandan söz eden metin değişti: açılış (üst başlık, başlık, giriş), gösterge ve son durağın ilk cümlesi; TR + EN.
- Büyük taşlar örnek bir kontrol takvimidir (8, 12, 16, 20, 24, 28, 32, 36, 38); uygulamada takvim ülkeye göre gelir, gösterge "örnek takvim" der. 14–28 / 37–42 aralıkları artık metinde yok, sahnede de çizilmiyor.
- Döngü kadranda kalır; kadran kodu yalnız döngü için.

## Round 10 — merkez kapısı, bölüm girişleri, planlar (2026-12-06)

- Üst çubuktaki "← Harita" düğmesi kaldırıldı; hikâyeden çıkış: Esc, tarayıcının Geri'si, sona kadar kaydırma. (Hukuki sayfalardaki "Harita" bağlantısı duruyor.)
- Merkezin altında ok + kaydırma kapısı; bölümlerin ortak giriş sistemi; Planlar gece zemininde. Ayrıntı: `docs/MOTION.md` Round 10.

## Round 11: hub cards, visit state, map-to-section join (2026-12-06)

- **Area cards (`.hub__entry`)**: glass ground tinted with the area colour, a leading edge in the roof colour (wider on hover/focus/next), a house-shaped icon tile (`clip-path`), lift + area glow + arrow travel on hover and `:focus-visible`; the matching house lights on the map as before (`data-on`). The offered card carries the lamp colour (edge and arrow) with no text label on the row; the map chip still names it. First load only (`data-first`): rows arrive staggered (`hub-row`, 70 ms apart, CSS, off under reduced motion).
- **Visit state** (`hub/session.ts`) lives in memory only: nothing is written to sessionStorage; a fresh load starts with no ticks and offers the first area.
- **Join**: `.hub::after` deepens the map's last 96 px of sea toward the night ground and fills any hub height below the map; `.more` continues that gradient and has 230 px of top room (`--map-sea` comes from `SEA_COLOR`). Narrow screens keep the plain night ground.
- **First-screen fit**: the whole hub (headline, intro, five rows, badge, gate arrow) fits 1485×812, 1440×780 and 1366×768 in TR and EN: tighter rows (58 px min, 6 px padding), gaps scaled with `svh`, and the EN headline held to two lines (`:lang(en)`: wider column, smaller clamp, `text-wrap: balance`).

## Round 12: care story has 8 stops (2026-12-07)

A "late dose" stop (Akşam · 20:15) sits between duty and night: the alert goes to the person on duty first, then to the whole team. The duty stop keeps the roster and the care load only. The night stop shows the neighbour (linked emergency contact) hearing that the mother is fine. Details in MOTION.md (Round 12) and SCREEN-PARITY.md (6. durak).

## Döngü hikâyesi: beş durak (2026-12-07)

- Sıra: `entry` (Adetim ne zaman?) → `mode` (Hangi dönemdeyim?, yeni) → `pattern` → `partner` → `ring`. `DIAL_COUNT = DIAL_STOPS.length`; anahtar başına diziler altı girdili (`DIAL_SKY`, `CYCLE_DAYS_AT = [19, 29, 36, 126, 138, 159]`, `RANGE_DAYS_AT`, `DIAL_BOUNDS`). Açılış metni "beş soru".
- `mode` durağında kadran: ikinci döngünün 8. günü (ortada "20 gün"), arkada geçmiş halkası yok. Sol üstte beş satırlı mod kartı belirir, ikinci satır (hamile kalmaya çalışıyorum) yanar; ardından dilimlerin iç kenarında 9–15. günler arasına sarı kesik yay tek tek çizilir (`FERTILE`, `scene/modeMoment.ts`) ve "Tahmini doğurgan pencere" etiketi çıkar. Kesik çizgi = tahmin (göstergeyle aynı dil). Yay yalnız bu durakta görünür; başka modda çizilmez. Düz çizimde (`DialMap`) aynı yay `.dialmap__fertile`.
- Uygulamadan fark: uygulama doğurgan pencereyi halkada değil takvim ızgarasında işaretler; kadrandaki yay sitenin anlatımıdır. Pencerenin günleri (9–15) 28 günlük örnek döngü içindir.
- Dört eski durağın metni güçlendirildi (hızlı kayıt / Siri, PMS tahmini ve bilgilendirme notu, partner = bağlı acil kişi, gizli bildirimler, gecikme → gebelik testi sorusu, verileri sil). TR kullanıcı onaylı; EN karşılığı yazıldı.
- Temizlik: `storyCycle.json` içinden kullanılmayan `chips.food/scan/counters/closing/told` silindi. `screen.food/scan/timer` ve `dial/screens/{Food,Scan,Contractions,PregnancyTerm}Screen` duruyor: gebelik taş yolu (`story3d/path/pathStops.ts`) kullanıyor.

## Gebelik sekiz durak, Bebek Bakımı on durak (2026-12-07)

- Gebelik (Kırk Taşlı Yol): `week`(8) → `food`(12) → `scan`(20) → `call`(30) → `bag`(34) → `counters`(38) → `labor`(40) → `closing` (Doğumdan sonra). `PATH_STOP_IDS` tek kaynak (`path/moments.ts`); `PATH_COUNT`, `PATH_KEY`, `WEEK_AT`, `PATH_BOUNDS` ondan türer. Açılış "sekiz soru".
  - Sahne dili aynı: fener durağın haftasındaki taşta durur, etiket haftayı yazar. `week` durağında kontrol taşları hafifçe kabarır ve "Büyük taş: kontrol haftası" etiketi 12. hafta taşına çıkar. Son üç taşın atımı `counters`'ta başlar, `labor`'da düzenli sürer. "Haber gitti" etiketi artık `labor` durağında, telefon gönderildi durumuna geçince çıkar (`SENT_AT`).
  - `storyPregnancy.json` `chips`: döngüden kalan `entry/pattern/partner/ring/estimate` silindi.
- Bebek Bakımı: `feed, sleep, handover, grandma, fever, dose, vaccine, growth, prep, closing`. Anahtar başına listeler on bir girdili (`BABY_SKY`, `DARKNESS`, `LAMP`, `SUNBEAM`, `BABY_BOUNDS`, `PANE_COLORS`, `FOLIAGE_COLORS`); dönencede on figür (yeni: ilaç şişesi, soru listesi).
  - `dose`: gündüz; diğer ebeveyn odada, elindeki telefonda sarı uyarı satırı ve iki seçenek belirir; "Babaanne 2 saat önce verdi" etiketi (alert tonu).
  - `prep`: gündüz; koltuğun yanında bir kâğıtta satırlar birer birer dolar, son ikisi sorular (alan rengi). Yapay zekâ imzası yok.

## Bebek Bakımı on iki durak (2026-12-21, revizyon belgesi)

- Sıra: `feed`(İlk gece) → `sleep`(Bez ve uyku) → `handover`(Günlük) → `grandma`(Bakım paylaşımı) → `tasks`(Görev atama, yeni) → `fever` → `vaccine` → `growth` → `prep`(Kontrole giderken) → `visit`(Kontrol, yeni, YZ) → `solids`(Ek gıda, yeni) → `closing`(Bir yıl). `dose` durağı çıktı (belgede yok). Kicker'lar belgenin ekran başlıkları; sahne etiketleri (`chips`) saat/ay olarak kaldı.
- Anahtar başına listeler on üç girdili; dönencede on iki figür (yeni: işaretli kutu, konuşma balonu, kâse; ilaç şişesi çıktı). Sahne: `tasks` öğleden sonra, diğer ebeveynin telefonunda yeni görev satırı + "Yeni görev: Can" etiketi; `visit` ses halkaları, sonra YZ kâğıdında özet (`scene/checkup.ts`); `solids` yan masada kâse ve kaşık, yanında iki satırlı günlük kartı.
- Yeni ekranlar hikâyenin kendi parçasında (`story3d/baby/babyScreens.tsx`): `BabyTasksScreen`, `BabyVisitScreen`, `BabyLogScreen moment="firstBowl"`. Dipnotlar `stops.<id>.notes`.

## Round 16: scroll leads through the map (2026-12-19)

- **The scroll is the way in.** On the hub, scrolling brings the offered area forward and then enters its story; each story's end offers the next in `HUB_ORDER` (all five: the "nothing after Döngü" rule of Round 7 is gone, the offer only names the area); after Bebek Bakımı the scroll goes down to "Hepsinde ortak". Rows and houses remain shortcuts; after a shortcut story the chain goes on with the area after it. This replaces "the hub does not pin or hijack scroll" (Round 7) on the live map.
- **"Haritadan çık"** in the nav bar, on the hub and in every story: closes any open story and goes down to the first section under the map. Once the visitor has left the map, scrolling on the hub no longer opens stories during that visit.
- Scrolling up at a story's top goes back to the hub. Esc and the browser's Back work as before.
- Without a live map (reduced motion, no WebGL) nothing takes the scroll: each story ends with "Sıradaki hikâye", "Haritadan çık" and "Haritaya dön".
- Mechanics and thresholds: `docs/MOTION.md`, Round 16.
