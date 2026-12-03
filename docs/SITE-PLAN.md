# Premuri web: tasarım planı

## Yön: "Bir günün halkası"
Uygulamanın logosu bir halka: üç yay (bakım ekibi) ve ortada bir nokta (bakılan kişi). Site bu halkayı **24 saatlik bir kadran** olarak okur ve tek bir günü anlatır: sabah dozu, öğle ölçümü, akşam randevusu, gece bir olay. Sayfa kaydıkça gökyüzü gündüzden geceye döner, kadranın ibresi döner, saat sayaç gibi akar. Sebep: bakım işi "özellik listesi" değil, günün içindeki küçük, tekrar eden anların toplamı; hikâyeyi bu ritimle anlatmak tanıtımı jenerik "ekran + madde" düzeninden ayırır. Uygulamanın v4 görsel dilinden (mor/lavanta yüzey, Geist) bilinçli olarak ayrışıyor; yalnız logo yayları marka bağı olarak kalıyor.

## Bölümler
1. **Nav**: logo, TR/EN, App Store rozeti ("Yakında" ya da bağlantı). Sabit, bulanık zemin.
2. **Hero**: gündüz gökyüzü, yaylar çizilerek açılan halka, telefon halkanın içinde. Başlık: "Bakım bir kişinin değil, bir halkanın işi."
3. **Bir günün halkası** (sabitlenmiş, ~420vh): 4 an, her an için telefon ekranı geçişi, sayaçla akan saat, gün defteri. Gökyüzü gündüzden geceye kayar.
4. **Ayrıntılar**: her karoda kendi minik hareketi olan 7 yüzey (Bluetooth tansiyon, yapay zekâ özeti, döngü takibi, acil kart/kilit ekranı, bebek grubu, gebelik takibi ("hazırlık aşamasında", tarih vaadi yok), 6 dil).
5. **Acil durum** (etkileşimli demo): 3 saniye basılı tut → halka dolar → bildirim kanalları sırayla yanar. Düşme algılama ve acil kart notları.
6. **Galeri** (8 ekran): masaüstünde dikey kaydırma yatay şeride dönüşür (ölçülen mesafe), 900px altında scroll-snap.
7. **Güven**: AB'de saklama, reklam yok, izleme yok (App Privacy ile birebir).
8. **Planlar**: Ücretsiz / Plus / Pro, fiyat yok ("fiyat App Store'da gösterilir"). Şafak: açık zemine dönüş.
9. **Footer**: Gizlilik, Koşullar, KVKK, Destek, Hesap silme.
Hukuki ve destek sayfaları: `/privacy`, `/terms`, `/kvkk`, `/support`, `/delete-account`.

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
- Gebelik tanıtılır ama kesin tarih/"yayında" iması yoktur (yayın derlemesinde kapalı, hekim onayı bekliyor; bkz. `LEGAL-OPEN-ITEMS.md` C). Tıbbi iddia, "tedavi/teşhis" dili yok; örnek değerler "örnek görünüm" etiketli.
- Düşme algılama uygulama açıkken (ön planda) çalışır ve her düşümü yakalamayı garanti etmez; site bunu söyler.
- Fiyat yazılmaz; deneme yalnız "uygunsa, Apple karar verir" biçiminde.
