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

## Kalan farklar (dürüst liste)
- Gerçek ekran görüntüleri yok: takvim, gebelik haftaları ve kontrol takvimi içeriği, döngü, SOS, bakım grubu üyeleri, randevu detayı. Bu ekranlar yalnız `premuri-baby` kodu ve i18n metinlerinden çizildi, piksel karşılaştırması yapılamadı.
- Profil fotoğrafı yerine baş harfli avatar; gebelik "Bebeğin bu hafta" çizimi (rahim illüstrasyonu) sadeleştirilmiş daire.
- Gebelik 2. ve 3. izlem hafta aralıkları ve "4 hafta içinde" etiketi örnek veridir; gerçek takvim kaynaktan gelir.
- Ana sayfa halkasında tek bir bakım adımı (0/1) gösterilir; gerçekte günün tüm adımları (görev, randevu, iyiyim) boncuk olur.
- Ana sayfada "Sıradaki ilaç" kartı kaydırma sonrası kaybolur (uygulamadaki gibi); rayın kendi tamamlanma animasyonu sitedeki gösteri için basitleştirildi.
- Tab bar cam/bulanıklık efekti CSS `backdrop-filter` ile yaklaşıktır.
- Karanlık tema ekranları (`*-dark.png`) kodlanmadı; yalnız SOS ve gece panelleri koyudur.
- Ölçümler, ilaçlar, ana sayfa alt kısımları (Apple Health sonrası kartlar, "Bugünkü ilaçlar", ana sayfa listeleri) çerçeve dışında kaldığı için çizilmedi.
