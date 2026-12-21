# Ekran uyumu: gerçek uygulama ve site

Sitedeki telefon ekranları kodla çizilir (`src/components/phone/`). Referanslar: `raw-screens/` (gitignored, gerçek kişisel veri içerir; hiçbir şey commit edilmez, koda gerçek ad/ilaç/foto taşınmadı), kullanıcının ana ekran görüntüsü ve `apps/premuri-baby` kodu (`components/`, `app/`, `lib/i18n/locales/{tr,en}.json`, `lib/theme/tokens.ts`). Veri kurgusaldır. Açık tema çizilir; karanlık tema yalnız acil durum ekranında (uygulamada da o ekran her iki temada koyudur) ve gece paneli kartlarında vardır. Sitede ayrıca karanlık tema anahtarı yoktur.

Ortak: "Ortak Işık" token'ları (`tokens.ts` birebir), Inter, yarıçaplar (kart 24, panel 32, buton 18, kaydırma rayı 20), Lucide ikonları (House, Pill, CalendarDays, HeartPulse, Menu), yüzen hap tab bar (aktif sekme etiketli, `flex 2.3`), yuvarlak başlık düğmeleri (geri, yardım "?", artı/ayar). Uygulamanın iki alanı da çizilir: kişisel (mavi vurgu) ve bakım grubu (mor vurgu).

| Ekran | Gerçek kaynak | Önceki farklar | Durum |
|---|---|---|---|
| Ana sayfa (kişisel) | Kullanıcı görüntüsü + `app/(tabs)/index.tsx`, `SoloDashboard`, `DayRingPanel`, `NextDoseCard` | Fotoğraf yerine logo, "Almak için kaydır" yerine "Vermek için kaydır", koyu halka paneli, "Yardım Çağır" / "İyiyim" / gecikti kartı / kısayol kartları yoktu, tab bar farklı (Randevular, Görevler, Profil) | Giderildi |
| Ana sayfa (bakım grubu, hikâye adımı 1) | `GroupDashboard` | Aynı | Giderildi: mor alan, rol rozeti, ekip avatarları, "Vermek için kaydır", İyiyim yok |
| İlaçlar | `03-meds`, `MedicationCard`, `MedicationStockChip` | Kart yapısı, segment (Aktif/Arşivlendi/Silinenler), "+" düğmesi, stok çipi yoktu; uydurma ilerleme çubuğu vardı | Giderildi (30 dk kilit durumu kodla: Kilitli çipi) |
| Ölçümler | `06-vitals`, `BpHero`, `VitalTile`, `vitalMeta` | Altı karo ve Apple Health düğmesi yoktu; tab bar farklıydı | Giderildi |
| Randevu detayı + yapay zekâ özeti | `app/appointments/[id].tsx`, `RecordingCard`, `SummaryCard`, `SuggestionCard` | Başlık, konum kartı, ses kartı, "Görüşme özeti" kartı ve "Önerilen adımlar" bölümü farklıydı | Giderildi |
| Acil durum (SOS) | `app/emergency/alert.tsx`, `SosHoldRing`, `SosSentView`, `SosReachSummary` | Halka/disk ölçüleri, başlık, kanal listesi ve kişi listesi uydurmaydı | Giderildi (basılı tut, ardından "Uyarı Gönderildi" özeti) |
| Döngü | `app/cycle/index.tsx`, `CycleStatusHero`, `CycleMonthGrid`, `CycleLegend` | Kırmızı kesikli çember, "Gizli mod" çipi, tab bar | Giderildi: ay ızgarası primary renkli, açıklama satırları gerçek legend |
| Bakım grubu | `app/group/members.tsx`, `MemberCard`, `RoleBadge` | Davet kodu kartı ve paylaş düğmesi gerçek ekranda yok; üye kartı, rozet ve nöbet satırı farklıydı | Giderildi |
| Gebelik merkezi | `10-pregnancy`, `PregnancyHubContent`, `DevelopmentCard`, `PregnancyToolGrid` | Halka/ayar düzeni, "Bebeğin bu hafta" ve kontrol kartları ve araç karoları farklıydı | Giderildi |
| Bakım akışı (hikâye 1. durak) | `raw-screens/story/03-care-feed.png` + `lib/careFeed/model.ts` | Kartlı liste, tek filtre sırası, alarm düğmesi yoktu | Gerçek görüntüye göre: alarm düğmesi, ikonlu tür çipleri, kişi çipleri, gün başlığı (gün kalın + tarih), kartsız iplikli satırlar, kalın ad + cümle, ikonlu alt satır. Cümle uygulamadaki tek kalıp: "{{name}} ilacı verdi" |
| Fotoğrafla ekle + etkileşim uyarısı (4. durak) | `raw-screens/story/05-medications-scan.png` + `medications.interactionWarning*` | Uydurma kutu fotoğrafı ve form alanları vardı | Gerçek görüntüye göre: bilgi kutusu, yapay zekâ notu, "Fotoğraf çek", "Galeriden seç". Etkileşim uyarısı yalnız koddan (yerel uyarı penceresi; uygulamada ilaç formunda çıkar, burada giriş ekranının üstünde gösteriliyor); gövdesi iskelet satır |
| Günlük bakım ("Daha fazlası" bebek bloğu) | `raw-screens/story/11-baby-log.png` | "Sesle" karosu vurguluydu, "Duyulan" kartı ekrana aitti gibi çizilmişti | Gerçek görüntüye göre: altı eşit beyaz karo (ikon kutulu), "Bugün · tarih" başlığı, 2×2 toplam ızgarası (boşlar "—"), kayıt kartları, "Daha eski kayıtlar". Sesle kayıt sayfası (kayıt/inceleme adımları) çizilmedi: görüntüsü yok |
| Durum raporu (galeri) | `raw-screens/19-status-report-dark.png` + PRD rapor bölümü | Yeni | Gerçek görüntüye göre; açık tema çizildi (referans koyu); bölüm satırı (İlaç uyumu) PRD'den |
| Aşılar ("Daha fazlası" bebek bloğu) | `raw-screens/story/12-baby-vaccines.png` | Mor "Sıradaki aşı" paneli, tek listede satırlar, alt bağlantı vardı | Gerçek görüntüye göre: "+" düğmesi, özet kartı (ad · yaş, "Sıradaki: …", önerilen yaş, "N doz yapıldı"), "Karttan veya defterden ekle" + "Aşı listesi (PDF)" satırları, yaş grubu başlıkları, doz başına kart ve "Yapıldı" çipi |
| Randevu detayı: ses kaydı + görüşme özeti (3. durak, galeri) | `components/features/appointments/detail/RecordingCard.tsx`, `SummaryCard.tsx`, `appointments.detail.*` (yalnız kod; `raw-screens/story/13-appointments.png` takvim sekmesini gösteriyor, detay ekranının görüntüsü yok) | Yeni (5. tur) | Koda göre: gece paneli içinde kayıt satırı (kırmızı nokta, süre, "Durdur"), ardından oynat düğmesi + dalga + süre + "Ses kaydı · {{ad}} kaydetti"; "Görüşme özeti" kartında "Özet hazırlanıyor...", onay işaretli maddeler ve "Özet hata içerebilir; kararları doktorunla doğrula."; altında "Önerilen adımlar". Uygulamada kayıt sırasında dalga yok (dalga kayıttan sonra oynatıcıda); özet "Özet oluştur" düğmesiyle başlar, sitede bu dokunuş atlanır: telefon, sahne "özet hazır" anına gelince kayıttan özete geçer. Randevu başlık kartı ve madde metinleri örnek veri |
| Nöbet çizelgesi (5. durak) | `raw-screens/story/04-duty.png` | Tek kartta satırlar, "Bugün" çipi vardı | Gerçek görüntüye göre: yuvarlak hafta düğmeleri, aralık + "Bu hafta", gün başına kart (kısaltma + gün sayısı), geçmiş günler soluk ve kilitli, bugün çerçeveli, alt açıklama. Atanmış gün satırı (avatar + ad) tahmin: görüntüde yalnız "Herkes sorumlu" var |
| Bildirimler: geciken doz (6. durak) | Görüntü yok (geciken doz durumu yakalanmadı); yerleşim `raw-screens/story/07-notifications.png`, içerik koddan: `app/notifications.tsx`, `ImportantAlertsSection`, `LateDoseRow`, `NotificationRow`, `notifications.*`, sunucu metni `doseLate.first` / `doseLate.body` | Yeni ekran | Başlık, "Önemli" altında uyarı renkli sabit satır (saat ikonu, "ilaç · saat", "… için doz 15 dakika gecikti"), "Tümünü okundu yap", "Bugün" altında okunmamış bildirim satırı (uyarı tonunda ilaç ikonu, başlık, iki satır gövde, saat, nokta). Doz kaydedilince (`live`): sabit satır kalkar, bildirim okunmuş görünür. Örnek veri: Nur Hanım, Metformin. Bildirim başlığına grup adı eklenip eklenmediği doğrulanmadı |
| Eksik check-in uyarıları (7. durak) | `raw-screens/story/06-group-checkin-escalation.png` (yönetici olmayan görünüm) + `escalation.*` | Başlık ortalıydı, "Nasıl çalışır?" yoktu | Başlık sola hizalı, büyük alt metin, "Nasıl çalışır?" satırı gerçek görüntüye göre. Anahtar ve bekleme satırları (yönetici formu) yalnız koddan: görüntü yönetici olmayan hesaptan |

Kaldırılan ekranlar (2026-12-05, artık hiçbir bölümde gösterilmiyor): İlaçlar, Acil durum (SOS), Bakım grubu üyeleri. Randevu detayı 5. turda ses kaydı ve özetle yeniden çizildi. Ana sayfa (kişisel ve bakım grubu), Ölçümler, Döngü, Gebelik duruyor.

## Kalan farklar (dürüst liste)
- Hikâye ekranları gerçek görüntüyle karşılaştırıldı (2026-12-05); randevu detayı (ses kaydı + özet) hariç: görüntüsü yok, yalnız koddan çizildi. Görüntüsü olmayan diğer parçalar: etkileşim uyarı penceresi, sesle kayıt sayfası, nöbet çizelgesinde atanmış gün satırı, check-in uyarılarının yönetici formu. Bunlar kod ve i18n metinlerinden çizildi.
- Yeni ekranların EN metinleri uygulamanın `en.json` dosyasından; EN görüntüsü yok.
- Gerçek ekran görüntüleri yok: takvim, gebelik haftaları ve kontrol takvimi içeriği, döngü, randevu detayı. Bu ekranlar yalnız `premuri-baby` kodu ve i18n metinlerinden çizildi, piksel karşılaştırması yapılamadı.
- Profil fotoğrafı yerine baş harfli avatar; gebelik "Bebeğin bu hafta" çizimi (rahim illüstrasyonu) sadeleştirilmiş daire.
- Gebelik 2. ve 3. izlem hafta aralıkları ve "4 hafta içinde" etiketi örnek veridir; gerçek takvim kaynaktan gelir.
- Ana sayfa halkasında tek bir bakım adımı (0/1) gösterilir; gerçekte günün tüm adımları (görev, randevu, iyiyim) boncuk olur.
- Ana sayfada "Sıradaki ilaç" kartı kaydırma sonrası kaybolur (uygulamadaki gibi); rayın kendi tamamlanma animasyonu sitedeki gösteri için basitleştirildi.
- Tab bar cam/bulanıklık efekti CSS `backdrop-filter` ile yaklaşıktır.
- Karanlık tema ekranları (`*-dark.png`) kodlanmadı; yalnız SOS ve gece panelleri koyudur.
- Ölçümler, ilaçlar, ana sayfa alt kısımları (Apple Health sonrası kartlar, "Bugünkü ilaçlar", ana sayfa listeleri) çerçeve dışında kaldığı için çizilmedi.


## Round 6: screens reused outside the story

Yeni çizim yok; var olan ekranlar yeniden kullanıldı: giriş halkası ve hikâye kartları `home`, `homeCare`, `babyLog`, `cycle`, `pregnancy`; alan sayfaları ayrıca `vitals`, `report`, `vaccines`. Hasta bakımı kartı `StaticMap` (açılış karesi) kullanır; stilleri `StaticMap.css` dosyasına ayrıldı.

## Round 6d: launch screen (home intro, step 0)

| Ekran | Gerçek kaynak | Durum |
|---|---|---|
| Açılış ekranı (`splash`) | `apps/premuri/app.json` → `expo-splash-screen` (`backgroundColor: #F2F0FA`, koyu `#0B0F1E`), `assets/icon.png` | Açık tema arka planı (`--a-bg`, aynı değer) üzerinde sitenin SVG işareti + "Premuri" yazısı. Fark: uygulamanın eklenti ayarında görsel tanımlı değil (yalnız arka plan rengi); işaret + yazı düzeni site için çizildi. Giriş ekranı yerine açılış seçildi: sağlayıcı logosu ve form alanı gerektirmiyor. |

## Kişisel sağlık hikâyesi

| Ekran | Gerçek kaynak | Durum |
|---|---|---|
| Tahlil sonucu (`lab`, yeni) | `apps/premuri/src/components/features/documents/LabAnalysisCard.tsx`, `documents.detail.*` (başlık "Tahlil Sonucu Analizi", `labDisclaimer`) | Belge kartı + YZ rozetli analiz kartı, üç bulgu ve durum çipleri, uygulamanın uyarı metni. Değerler kurgusal. |
| Acil tıbbi kart (`card`, yeni) | `apps/premuri/app/emergency/medical-card.tsx`, `components/features/medicalCard/MedicalCardView.tsx`, `CardSection.tsx`, `medicalCard.*` metinleri | Başlık + alt yazı; "Hasta", "Sağlık", "İlaçlar", "Acil durum kişileri" bölümleri (etiket üstte, değer altta), arama düğmesi, "QR kodla paylaş". Fark: "Doktor" bölümü, "Geçmiş ameliyatlar" ve "Sigara kullanımı" satırları çerçeveye sığmadığı için çizilmedi. Kilit ekranı girişi (2026-12-21) `components/features/lockCard/LockCardEntry.tsx` + `lockCard.title`, `lockCard.entry.offIos`, `lockCard.chipOff`: paylaş düğmesinin altında, kapalı durumda iOS metniyle ("Siri ile, kilidi açmadan göster"). Girişin çerçeveye sığması için alt yazı ile "Ad", "Doğum yılı" ve "Kronik hastalıklar" satırları çıkarıldı ("Hasta" bölümünde yalnız kan grubu, "Sağlık"ta yalnız alerjiler). Bölüm başlığı uygulamadaki gibi "Hasta" (kişisel hesap için ayrı metin yok). Değerler kurgusal. |
| İlaç detayı: stok (`stock`, yeni, 2. durak) | Görüntü yok; koddan: `app/medications/[id].tsx` (`medications.detailPageTitle`), `MedDetailHeaderCard`, `DetailTimeBadges`, `StockStatusCard`, `lib/medicationStock.ts` (≤ 7 gün az, ≤ 3 gün kritik), metinler `medications.stockChip.*`, `stockOfTotal`, `orderFromPharmacy`, `refill.action`, `doseWaiting` | Başlık "İlaç Detayı" + düzenle düğmesi; büyük ad, doz satırı, bugünkü doz çipleri ("✓ 08:00", "20:00 bekliyor"); "Stok" kartı: kırmızı çip "Stok kritik · 2 gün", çubuk (%13), "30 tabletten 4 kaldı", "Eczaneden iste" bağlantısı, "Stoku yenile" yumuşak düğmesi; ardından "Son geçmiş" kartı (`RecentDosesSection`: "Bugün 08:00", "Aldın", "Alındı" çipi). Çıkarılanlar: ilaç fotoğrafı, hafta halkaları, yan etkiler, tarih ve ilaç bilgisi bölümleri, alt işlemler. Değerler kurgusal (günde iki doz, 4 tablet = 2 gün). Sonuç durumu yok (`neverLive`) |
| Kişisel tema (`medPhotoSolo`, `visitSolo`, `reportSolo`) | `apps/premuri/lib/theme/tokens.ts` → `personalAccentColors` (açık tema `primary #3A5BD9`, `primarySoft #E0E8FF`, `tabActive #9DB6FF`) | Aynı bileşenler `space="personal"` ile; yalnız vurgu rengi değişir (mavi), nötrler ve durum renkleri aynı. Sitenin `.app` varsayılanı zaten bu değerler; `.app--care` mor. Durum raporunda çip "Hasta: Ayşe Yılmaz" (kişisel örnek kullanıcı). `/patient-care` ve galeri `medPhoto`, `visit`, `report` anahtarlarıyla mor temada kalır. |
| İyiyim ayarları (`checkinSolo`, yeni, 4. durak) | Görüntü yok; koddan: `app/group/checkin-escalation.tsx` (kişisel mod), `PersonalCheckInSettings`, `CheckInFeatureToggle`, `EscalationForm`, `LadderPreview`, metinler `checkinFeature.*`, `checkinEscalation.personal*`, `escalation.preview.*` | Başlık "İyiyim"; "İyiyim'i kullan" anahtarı; "Unutursam haber ver" bölümü (hatırlatma notu, anahtar, son saat 10:00); "Son saatten sonra ne olur" kartı: son saatte sana bildirim, +30 dk ve +45 dk bağlı kişilere anlık bildirim, alt not. Çıkarılanlar: "Bu kişilere haber gider" kartı, ikinci son saat, bekleme süreleri, kaydet düğmesi, "Nasıl çalışır?". Kişi adları kurgusal. Sonuç durumu yok (`neverLive`) |
| Yeniden kullanılanlar | `vitals`, `home`, `lab` | Yeni çizim yok; zaten kişisel temada. |

## Bebek bakım hikâyesi

Tema: uygulamada bebek grubuna özel vurgu rengi yok (`lib/theme/tokens.ts` yalnız `personalAccentColors` tanımlar); bebek grubu bakım grubuyla aynı mor vurguyu kullanır. Ekranlar `space="care"`.

| Ekran | Gerçek kaynak | Durum |
|---|---|---|
| Sesle kayıt (`babyVoice`, yeni) | `components/features/baby/log/VoiceReviewStep.tsx`, `HeardTile.tsx`, `VoiceCaptureSteps.tsx`, `baby.voice.*` | İki durum: kayıt ("Kaydediliyor", ipucu, "Durdur") ve kontrol ("Okunanları kontrol et", "Duyulan" kutusu, işaretli satır + "Düzenle", "Seçilenleri kaydet (1)", "Vazgeç"). Fark: uygulamada alt sayfa (sheet); sitede tam ekran çizildi. |
| Büyüme (`growth`, yeni) | `components/features/baby/GrowthBody.tsx`, `GrowthChart*.tsx`, `GrowthLegend.tsx`, `baby.growth.*` | Sekmeler, WHO bandı + medyan + ölçüm noktaları, açıklama satırları, "Ölçümler" listesi, "Ateş ve tehlike işaretleri" bağlantısı. Farklar: sekme adları dar alana sığsın diye "Baş" (uygulamada "Baş çevresi"); yüzdelik çizgileri (3·15·50·85·97) tek bant olarak; yüzdelik sayısı (Plus) çizilmedi. Değerler kurgusal. |
| Günlük bakım saat sürümleri (`babyLogNight`, `babyLogMorning`, `babyLogNoon`) | `app/baby/log/index.tsx`, `baby.log.*` | Aynı bileşen, `moment` prop'u; yalnız toplamlar ve satırlar değişir. |
| Görevler (`BabyTasksScreen`, yeni, "Görev atama" durağı) | Görüntü yok; koddan: `app/(tabs)/tasks.tsx`, `components/features/tasks/TaskRow.tsx`, `TaskInfoLine.tsx`, `TaskAssignee.tsx`, `lib/taskPrefs.ts`, `tasks.*` metinleri | Geri düğmeli başlık, segment (Hepsi · Bana atanan · Tamamlanan), "Bugün" ve "Yaklaşan" bölümleri; satırda ikon, başlık, zaman + tekrar ("her ay", "her hafta"), sağda atanan kişinin avatarı ya da "Herkes" diski. `live`: ilk satır yeni görev olarak parlar. Farklar: durum ikonu (`TaskLeadingTile`) yerine alışveriş/tartı ikonu; bölüm sayaçları ve kaydırma ipucu çizilmedi. Görev adları kurgusal. |
| Randevu detayı, bebek kontrolü (`BabyVisitScreen`, yeni, "Kontrol" durağı) | Yetişkin `visit` ekranıyla aynı kaynak (`RecordingCard`, `SummaryCard`, `SuggestionsSection`, `appointments.detail.*`); bebek grubunda randevu modülü açık (`lib/groupKind.ts` `appointments: BOTH`) | Aynı iki durum (kayıt → özet). "Önerilen adımlar"da iki öneri: görev ve bakım notu (`appointment_suggestions` türleri görev / randevu / bakım notu). Özet maddeleri ve kontrol adı kurgusal; uyarı satırı uygulamanınki ("kararları doktorunla doğrula"), panel dipnotu belgeninki. |
| Günlük bakım, ek gıda günü (`babyLog.firstBowl`, `BabySolidScreen`) | `app/baby/log/index.tsx`, `CareTotalsTiles.tsx` ("Ek gıda: {{total}}"), `CareTimelineRow.tsx` (ek gıda satırı: başlık "Ek gıda", alt satır saat · kişi, altında "Ne yedi?" metni; bakım notu salt okunur satır), `baby.logSheet.solidLabel` | Ek gıda kaydı yalnız serbest metin ("Ne yedi?", zorunlu) + saat saklar; ayrı "tepki" ya da "sevdi" alanı yok: örnek metin bu alana ve bir bakım notuna yazıldı. |
| Doktora hazırlık (`babyPrep`, veri güncellendi) | `app/baby/summary.tsx`, `baby.summary.*` | Kontrol 6. aya alındı (önceki: 9. ay); sorular ek gıdaya geçişi sorar. |
| Yeniden kullanılanlar | `babyLog`, `vaccines` | Yeni çizim yok. Erken doz ekranı (`babyDose`) hikâyeden çıktı (belgede durak yok); bileşen ve anahtarları kayıt defterinde duruyor. |

## Döngü ve Gebelik hikâyesi ekranları (2026-12-05)

Kişisel alan (mavi vurgu); uygulamada döngü ve gebelik yalnız kişisel hesapta açılır (`lib/cycle/access.ts`). Metinler uygulamanın `lib/i18n/locales/{tr,en}.json` anahtarlarından alındı; değerler örnektir.

| Durak | Ekran (site) | Uygulama karşılığı |
| --- | --- | --- |
| 1 | `dial/screens/CycleLogScreen` | `app/cycle/log.tsx`, `tags.tsx` (akış, belirtiler, Etiketlerim) |
| 1b (`mode`, 2026-12-07) | `dial/screens/CycleModeScreen` | `components/features/cycle/CycleModePicker.tsx` (beş radyo kartı, aynı sıra ve ikonlar; metinler `cycle.mode.*` birebir; "Hamile kalmaya çalışıyorum" seçili). Yakalama ile karşılaştırılmadı; kart ölçüleri telefon çerçevesine sığsın diye küçültüldü. Perimenopoz notu ve folik asit önerisi kartı çizilmedi. |
| 2 | `dial/screens/CycleAiScreen` | `app/cycle/insights.tsx` (kutucuklar, Son döngünün özeti, Doktoruna sorabileceğin sorular; Pro) |
| 3 | `dial/screens/PartnerScreen` | `app/cycle/partner.tsx` (Paylaşılanlar, dört haber türü) |
| 4 | `cycle` (kayıtlı ekran) | `app/cycle/index.tsx` |
| 5 | `dial/screens/FoodScreen` | `app/pregnancy/food.tsx` (İşaretler, listede yok, Yapay zekâ notu) |
| 6 | `dial/screens/ScanScreen` | `app/pregnancy/scans` (okunuyor, Değerleri kontrol et, taslak). Ultrason görüntüsü çizimdir, gerçek fotoğraf yok. |
| 7 | `dial/screens/ContractionsScreen` | `app/pregnancy/contractions.tsx` (Son 1 saat, 5-1-1 bildirimi, Yakınlarıma haber ver) |
| 8 | `pregnancy` (kayıtlı ekran) | `app/pregnancy/index.tsx` |

Uygulama ekranlarının düzeni koddan okunmadı; başlıklar, etiketler ve durum metinleri i18n anahtarlarından alındı, yerleşim sitenin ekran setiyle kuruldu.

## Bebek hikâyesi: ateş durağı ekranı (2026-12-05)

| Site ekranı | Uygulama kaynağı | Not |
|---|---|---|
| `babyFever` (1. durum: Büyüme › Ateş) | `GrowthBody.tsx`, `GrowthFeverLink.tsx`, `GrowthLogRow.tsx`, `baby.growth.*` | Sekmeler (Ateş seçili), "Ateş ve tehlike işaretleri / Resmî kaynaklardan liste" satırı, "Ölçümler" altında iki satır (değer; gün · saat · kaydeden). Değerler kurgusal. Sekme adı dar alanda "Baş". |
| `babyFever` (2. durum: Ateş ve tehlike işaretleri) | `app/baby/fever.tsx`, `BabyDangerSignList.tsx`, `EmergencyActionBar.tsx`, `baby.fever.*` | Acil hattı düğmesi, "Doktoru ara", "SOS"; "Kaynak: NHS, 3 Ocak 2024", "Sayfa: …", "Kaynağı aç", TR'de çeviri notu; AAP yalnız kaynak satırı + bağlantı. **Bilinçli fark:** NHS'ten alıntılanan işaret kartları ve giriş cümlesi sitede yazılmadı, boş çizgili kart olarak çizildi (site tıbbi içerik tekrarlamaz). WHO bölümü sığmadığı için çizilmedi. Acil numara bölgeye göre değişir; çizimde 112. |

Döngü ve Gebelik: telefon ekranları değişmedi, yalnız klasör `story3d/sill/screens` oldu (sonra `story3d/dial/screens`).

Kadran turu (2026-12-06): telefon ekranları değişmedi, klasör `story3d/dial/screens` oldu. Kadranın kendisi uygulamanın halka bileşenlerine göre çizildi: `components/features/cycle/CycleRing.tsx` (dolu yay 1. günden bugüne, halo-1→2→3; adet sürerken kalın; tepede kesik çizgili tahmin aralığı, 6° boşluk), `components/features/pregnancy/PregnancyProgressRing.tsx` + `TrimesterNotches.tsx` (halo-1→2; 37–42. hafta kesik çizgi; 14. ve 28. hafta çentikleri), ortadaki sayı ve birim `lib/cycle/statusText.ts`, `cycle.hero.unit`, `pregnancy.hub.heroUnit`. Farklar: sitede dilimli (28 / 40) ve üç boyutlu; gün / hafta numaraları, ibre ve gebelik kadranındaki üç ince trimester yayı uygulamada yok. 4. durakta kadran telefondaki döngü ekranıyla aynı günü gösterir (Adetine 9 gün); 8. durakta kadran 40. haftada, ortak gebelik ekranı 24 hafta 3 günde kalır.

## Round 7 changes (2026-12-06)

- `PregnancyScreen` has a `variant` prop (`mid` default, `term`). The pregnancy story's last stop uses `term` (40 hafta 0 gün, ring full) so the phone agrees with the dial at week 40. Week-40 card copy (karpuz, ~51 cm, 3460 g, due-week sentence) is taken from the app's `docs/PREGNANCY-REVIEWER-CHECKLIST.md` week table. **Not checked against a capture:** the exact "Doğuma 0 gün" line at 40w0d and what the checkup list shows after the fourth visit; the variant therefore omits the checkup rows.
- Cycle stop 4: unchanged. The dial still turns back to day 19 to match the `cycle` registry screen; no late-cycle capture of the app was available to draw a completed-cycle state from.
- Cycle and pregnancy AI stops now carry a one-line "Bilgi amaçlıdır; tıbbi tavsiye değildir." under the panel text at every width (`noteShort`).

## Gebelik ve bebek hikâyelerinin yeni ekranları (2026-12-07)

Hepsi uygulama kodundan ve `lib/i18n/locales/{tr,en}.json` dizgilerinden çizildi; gerçek yakalamayla karşılaştırılmadı. Değerler kurgusal.

| Durak | Ekran (site) | Uygulama karşılığı |
| --- | --- | --- |
| Gebelik `week` | `path/screens/DevelopmentScreen` | `app/pregnancy/development.tsx` (hafta şeridi, kart, ortalama notu, kaynak satırı). 8. hafta: ahududu, 1,6 cm, metin `development.weeks.8` (`lib/pregnancy/development/weeks.ts`). Rahim çizimi yerine düz bir daire var. |
| Gebelik `call` | `path/screens/DangerScreen` | `app/pregnancy/danger-signs.tsx` (14 işaretten ilk beşi, acil hat / doktor / SOS, kaynak). Acil numara örnek olarak 112. |
| Gebelik `bag` | `path/screens/BagScreen` | `app/pregnancy/hospital-bag.tsx` (ilerleme, bölümler, "Senin eklediğin"). Sayılar örnek: 12/38. |
| Gebelik `labor` | `path/screens/LaborScreen` | `app/pregnancy/labor.tsx`: önce onay kartı (Kime gidecek, Gidecek mesaj, hastane, basılı tut), `live` olunca gönderildi görünümü (Hastaneyi ara, Yol tarifi). Uygulamada bu ekranda "Doktoru ara" düğmesi yok. |
| Bebek `dose` | `phone/screens/BabyDoseScreen` (`babyDose`) | `components/features/medications/DoseIntervalWarningSheet.tsx` (`medications.intervalWarning.*`) ve ilaç ayrıntısındaki "En az aralık (girilen)" satırı. Sayfa alt tabaka yerine ortada kart olarak çizildi. |
| Bebek `prep` | `phone/screens/BabyPrepScreen` (`babyPrep`) | `app/baby/summary.tsx` (`baby.summary.*`): dört bölüm, Sorularım, Randevuya ekle, PDF olarak paylaş (Pro). Bakım notları ve günlük bakım toplamları bölümleri çizilmedi. |

## Döngü hikâyesi revizyonu (2026-12-21)

| Durak | Ekran | Gerçek kaynak | Durum |
|---|---|---|---|
| `ring` (Gizlilik, 5.) | `dial/screens/CyclePrivacyScreen` (yeni; önceki `cycle` kayıtlı ekranının yerine) | `app/cycle/settings.tsx`, `CyclePrivacyGroup`, `CycleStorageGroup` + `StorageModeRow`, `CycleDataGroup`; metinler `cycle.settings.privacy.*`, `cycle.settings.switcherPrivacy.hint`, `cycle.storage.{groupTitle,row,device}`, `cycle.settings.data.*` | Başlık "Döngü ayarları"; Gizlilik: "Gizli bildirimler" (açık, uygulamada varsayılan açık) ve "Uygulama değiştiricide gizle"; Depolama: "Verilerimi nerede sakla · Yalnız bu cihazda · şifreli"; Verilerin: "Döngü takibini kapat", "Döngü verilerimi sil" (tehlike tonlu ikon). Çizilmeyenler: akıntı/cinsel ilişki anahtarları, yedekleme/geri yükleme satırları, CSV dışa aktarma, takip/ilaç/hatırlatma/eşitleme grupları. Yakalama ile karşılaştırılmadı (yalnız koddan) |

Durak sırası belgeye göre değişti: mode → entry → pattern → partner → ring. Kadran artık kayıtlı `cycle` ekranının "9 gün" değerine bağlı değil; sayaç bütün hikâye boyunca yalnız geri sayar (yeni döngüde bir kez 28'e döner).

## Gebelik hikâyesi 12 durak (2026-12-21)

Revizyon belgesine göre yol 12 durağa çıktı ve hastanenin kapısında biter (bebek evinde değil). Kasılma zamanlayıcısı durağı belgede olmadığı için kaldırıldı (`ContractionsScreen` ve `PregnancyTermScreen` artık kullanılmıyor). Yeni ekranlar uygulama kodundan ve `lib/i18n/locales/{tr,en}.json` dizgilerinden çizildi; gerçek yakalamayla karşılaştırılmadı. Değerler kurgusal.

| Durak | Ekran (site) | Uygulama karşılığı |
| --- | --- | --- |
| `start` (5. hafta) | `path/screens/DatingScreen` | `app/pregnancy/setup.tsx` › `PregnancyDatingStep` (üç yöntem kartı, aynı sıra ve ikonlar), `DatingDateField`, `DatingPreview`; metinler `pregnancy.setup.dating.*`, `pregnancy.dating.*`, saklama satırı `pregnancy.setup.consent.storage`. Fark: adım göstergesi çizilmedi; saklama satırı uygulamada rıza adımındadır, burada tarih adımının altına alındı. |
| `checkups` (12. hafta) | `path/screens/CheckupsScreen` | `app/pregnancy/checkups.tsx`, `CheckupCard`, `TodayMarker`, `ScheduleSourceFooter`; TR takvimi `lib/pregnancy/schedule/tr.ts` (1. izlem 0–13, NT 11–14, AFP 16–20, 2. izlem 18–24); ikonlar `CHECKUP_ICONS`. Fark: trimester başlığı, "…" eylem düğmesi ve "Bu kontrole fotoğraf ekle" bağlantısı çizilmedi; kaynak satırı kısaltıldı. |
| `photo` (18. hafta) | `path/screens/BellyScreen` | `app/pregnancy/belly/index.tsx`, `BellyWeekGrid`, `BellyWeekCell`, `BellyReminderRow`; metinler `pregnancy.belly.*`. Fotoğraflar çizimdir (gerçek görüntü yok). Fark: ipucu kartı çizilmedi. |
| `kicks` (28. hafta) | `path/screens/KicksScreen` | `app/pregnancy/kicks.tsx`, `KickCounterPanel`, `KickCounterButton` (Footprints), `KickSessionList` (`pregnancy.offlineNote`); `live`: sonuç kartı + "Yeni sayım". Fark: "Hareketler her zamankinden az mı?" satırı çizilmedi. |
| `mind` (33. hafta) | `path/screens/MoodScreen` | `app/pregnancy/symptoms.tsx`, `SymptomWeave`, `TodaySymptomCard`, `MentalHealthRows`; altı duygu `pregnancy.symptoms.moods.*`. Fark: belirti çipleri ve uyku seçimi çizilmedi; dokuma tek satır boncuk dizisi. |
| `closing` (doğumdan sonra) | `path/screens/PostpartumScreen` | `app/postpartum/index.tsx`, `PostpartumHero`, `PostpartumWeekBeads`, `SixWeekCheckRow`, `PostpartumToolGrid`, `EmergencyActionBar`; metinler `postpartum.*`. Fark: "Doktoru ara" düğmesi ve 12 haftayı kapatma önerisi çizilmedi. Acil numara örnek olarak 112. |

## Hasta bakımı hikâyesi: yeni duraklar (2026-12-21)

Ekranlar `src/components/story3d/care/` altında (yalnız bu hikâyenin parçası; kayıt defterine eklenmedi). Hepsi bakım grubu temasında (`space="care"`), uygulama kodu ve `lib/i18n/locales/{tr,en}.json` dizgilerinden çizildi; gerçek yakalamayla karşılaştırılmadı. Kişi adları ve değerler kurgusal (anne Nur Hanım, sen Ayşe, kardeşin Mehmet, bakıcı Selin Kaya).

| Durak | Ekran (site) | Uygulama karşılığı | Farklar |
| --- | --- | --- | --- |
| `appt` (Randevu oluşturma, 10:00) | `care/ApptScreen` | `app/appointments/create.tsx` (`appointments.newAppointment`, `title`, `category*`, `location`, `date`, `time`, `questionsForDoctor`, `scheduleAppointment`) | "Notlar" alanı ve döngü özeti ekleme satırı sığmadığı için çizilmedi; konum arama kutusu sabit değer olarak; kategori şeridi üç çiple. `live`: kaydet düğmesi bir kez basılır. |
| `visit` (bakım hikâyesi) | `care/VisitCareScreen` → `VisitScreen` (`recorderKey`) | Aynı randevu detayı | Kaydı kardeş aldığı için alt satır `visit.audioBySibling` ("Mehmet kaydetti"); kişisel hikâye `visit.audioBy` ile aynı kalır. |
| `notes` (Bakım notları, 22:45) | `care/CareNotesScreen` | `app/care-notes/index.tsx`, `CareNoteCard` (`careNote.careNotes`, "+" düğmesi) | Kartta avatar + yazar + gün, üç satır önizleme. Gün metni ("Bugün", "Dün") örnek; uygulamadaki tarih biçimi doğrulanmadı. Silme düğmesi çizilmedi. `live`: en üstteki not vurguyla gelir. |
| `tasks` (Görevler, 23:00) | `care/TasksScreen` | `app/(tabs)/tasks.tsx`, `TaskRow`, `TaskInfoLine`, `TaskAssignee` (`tasks.filterAll/Mine/Done`, `sectionTomorrow`, `sectionUpcoming`, `repeatEvery.*`) | Sekme çubuğu yerine yığın başlığı (sitenin kit'inde Görevler sekmesi yok); öndeki kare tek ikonla (uygulamada duruma göre değişir); "Herkes" ataması grup ikonuyla. |
