# Kurumsal tanıtım: ana sayfa bloğu ve tür sayfaları (tasarım notu)

**Önizleme:** https://claude.ai/artifact/QzTttMrrA5d8b5JCS47whF (Design canvas; 5 artboard: ana sayfa 1440 / 390, üst çubuk durumları, `/kurumsal/bakim-evi` 1440 / 390)

Durum: önizleme, 2026-12-28. Kod yazılmadı. Tarayıcıda görsel doğrulama YAPILMADI (yerleşim kaynak okunarak denetlendi).

## 1. Fikir

Site gündüzden geceye akar; aile hikâyesi gece zemininde biter. Kurumsal blok bu gecenin içinde **bir gündüz bandıdır** (`--sky-day` zemin, beyaz kartlar, mürekkep metin): kurumun dünyası mesai, yani gündüz. Yeni marka dili yok; band, hero'nun gökyüzünü ve üst çubuktaki hale çizgisini (`--halo-1 → 2 → 3`) yeniden kullanır. Tür sayfaları bugünkü `EnterprisePage` gibi gece zemininde kalır.

## 2. Ana sayfa: bölüm sırası

| # | Bölüm | Değişiklik |
|---|-------|------------|
| 1 | Hub (hero) | DEĞİŞMEZ. Yalnız altına tek satırlık `orgline` eklenir |
| 2 | More, TakeDemo, Emergency, Gallery, Trust | DEĞİŞMEZ ("sen" hitabı) |
| 3 | **Kurumsal blok** (yeni) | Trust'tan sonra, Pricing'den önce ("siz" hitabı) |
| 4 | Pricing | DEĞİŞMEZ; `price__org` satırı blokla gereksizleşir (karar 5) |

### 2.1 Yönlendirme satırı (`orgline`)
- Yer: hub'ın `wrap`'i içinde, beş girişin ve haritanın altında, ortalı. İlk okunan aile sorusu olarak kalır; satır ilk ekranın alt kenarındadır.
- Biçim: koyu cam hap (`--glass`, iç çizgi `--glass-edge`), en az 44 px yükseklik, `Building2` simgesi `--lamp`, soru `--on-night-soft`, bağlantı beyaz + altı çizili + `ArrowRight`.
- Metin: "Bakım evi, huzurevi ya da evde bakım kurumu musunuz? **Kurumlar için Premuri →**". Tamamı tek `<a>`.
- 640 px altı: iki-üç satıra kırılır, radius 20, sola hizalı.
- Hikâye açıkken hub yerine hikâye çizildiği için satır görünmez.

### 2.2 Üst çubuk
| Durum | ≥ 481 px | ≤ 480 px |
|-------|----------|----------|
| Ana sayfa, harita | "Kurumlar için" yazı bağlantısı (bugünkü) | `Building2` simge düğmesi, 36 px görünür / 44 px dokunma, `aria-label="Kurumlar için"` |
| Ana sayfa, hikâye açık | Bağlantı kalır, "Haritadan çık"ın sağında (yeni) | Simge gizlenir (çubukta yer yok); yol alt bilgi |
| Kurumsal sayfalar | Bağlantı `aria-current="page"` (zemin `rgba(255,255,255,.12)`) | Logo yalnız işaret, simge dolu beyaz (`aria-current`) |

### 2.3 Kurumsal blok
- Zemin `--sky-day`, üst kenarda 3 px hale çizgisi; `padding-block: 100px 110px` (Pricing ile aynı ritim).
- Üst yazı "Kurumlar için" (`eyebrow`, renk `--day-accent`), başlık tek cümle: "Bakım veren kurumunuz için web konsolu ve mobil uygulama, tek yerde." (`clamp(2rem, 4.4vw, 3.5rem)`, Pricing başlığıyla aynı).
- Üç kart (`repeat(3, minmax(0,1fr))`, aralık 20): Evde bakım (`House`) · Bakım evi (`Building2`) · Huzurevi (`HeartHandshake`). Kart: beyaz, radius 24, iç boşluk 12; içindeki ekran radius 12 (24 = 12 + 12, eş merkezli). Ekran 16:10, altında üç madde (`Check`), en altta "İncele →" (44 px, altı çizili; görünmez ek: ": bakım evleri için Premuri").
- Altında iki düğme: **Panel demosunu aç** (dolu, mürekkep; sayfanın tek birincil eylemi) ve **Teklif al** (çerçeveli; tür seçilmemişse `/kurumsal#lead`). Altında demo notu.
- Madde metinleri (yalnız var olan özellikler):
  - Evde bakım: haftalık vardiya planı ve gün rotası · mobilde ziyarete giriş / çıkış · geciken doz, SOS, giriş yapılmayan vardiya tek uyarı akışında.
  - Bakım evi: yatak haritası ve doluluk · ilaç turunda bileklik okutma · vardiya devri ve olay kaydı.
  - Huzurevi: günlük bakım kayıtları ve değerlendirme formları · ziyaretçi kaydı ve vardiya çizelgesi · aileye özet bildirimi *(isteğe bağlı; kurumunuz açarsa)*.

## 3. Tür sayfası iskeleti (`/kurumsal/bakim-evi` örneği)

1. Üst çubuk + **tür seçici** (Evde bakım · Bakım evi · Huzurevi; hap içinde üç bağlantı, etkin olan beyaz)
2. **Hero**: üst yazı, başlık, kısa giriş, `Panel demosunu aç` (dolu beyaz) + `Teklif al` (çerçeveli, forma kayar), demo notu; sağda tesis panosu ekranı. Demo düğmesi formdan önce.
3. **Bir gün**: beş adım, hale çizgisi üzerinde düğümler. Sabah devri → ilaç turu ve bileklik okutma → olay kaydı → aileye haber (*isteğe bağlı*) → akşam devri. Her adımda "Mobil / Konsol" hapı. Saat yazılmaz ("Sabah", "İlaç saati", "Gün içinde", "Ardından", "Akşam").
4. **Konsol ekranları**: 2 × 2 kart (Yatak haritası, İlaç çizelgesi, Olaylar, Devir) + demo bağlantısı.
5. **Aile tarafı**: aile özeti bildirimi ve olayda aileye bildirim "İsteğe bağlı" hapıyla; ziyaretçi kaydı; telefon maketi.
6. **Veri ve KVKK**: dört kart, yalnız dört gerçek: İrlanda (AB) barındırma · iki adımlı konsol girişi · değiştirilemeyen erişim kayıtları · sözleşme tarafı Fabrica BT Danışmanlık Ltd. Şti., veri sorumlusu kurum.
7. **Kurulum**: dört adım (görüşme ve sözleşme · tesis yapısı · personel · sakinler); rakamlar `--font-num` italik.
8. **Sık sorulanlar**: `<details>` listesi, ilki açık.
9. **Başvuru formu**: mevcut `LeadForm`, kurum türü önseçili.

### Üç türde değişen bölümler
Aynı kalan: üst çubuk, tür seçici, hero düzeni, Veri ve KVKK, form, alt bilgi.

| Bölüm | Evde bakım | Bakım evi | Huzurevi |
|-------|-----------|-----------|----------|
| Sözcükler | Hasta, Bakıcı | Sakin, Bakım personeli | Sakin, Bakım personeli |
| Hero ekranı | Vardiya planı | Tesis panosu | Tesis panosu |
| Bir gün | vardiya planı → ziyarete giriş → doz ve görev kaydı → uyarı → çıkış ve rapor | sabah devri → ilaç turu → olay → aileye haber → akşam devri | sabah devri → ilaç turu → günlük bakım → ziyaretçi → akşam devri |
| Konsol ekranları | Vardiya planı, Gün rotası, Uyarılar, Raporlar | Yatak haritası, İlaç çizelgesi, Olaylar, Devir | Tesis panosu, Günlük bakım, Ziyaretçiler, Değerlendirme formları |
| İsteğe bağlı geçenler | Ziyaret haritası | Aile özeti, olayda aileye bildirim | Aile özeti |
| Kurulum 2. ve 4. adım | Hasta grupları ve rıza · bakıcı atama | Tesis yapısı · sakin kabulü ve bileklik | Tesis yapısı · sakin kabulü |
| Formda önseçim | `home_care` | `care_home` | `nursing_home` |

Uygulama önerisi: tek `EnterpriseTypePage` bileşeni + tür başına bir yapılandırma nesnesi ve `enterprise.json` altında `types.<tür>.*` anahtarları.

## 4. Token'lar

Kullanılan mevcutlar (`src/styles/tokens.css`): `--sky-day`, `--sky-night`, `--ink`, `--ink-soft`, `--on-night`, `--on-night-soft`, `--halo-1/2/3`, `--lamp`, `--surface-night`, `--line-night`, `--glass`, `--glass-edge`, `--radius-card`, `--radius-pill`, `--gutter`, `--max`, `--font-display`, `--font-body`, `--font-num`, `--ease-out`, `--reveal-*`.

Yeni (3), yalnız gündüz bandı için:

| Token | Değer | Gerekçe |
|-------|-------|---------|
| `--surface-day` | `#ffffff` | Gündüz zemininde kart yüzeyi; bugün yalnız gece yüzeyi var |
| `--line-day` | `rgba(18, 21, 43, 0.1)` | Gündüz kartının çizgisi (`--line-night`'ın karşılığı) |
| `--day-accent` | `color-mix(in oklab, var(--halo-2) 62%, var(--ink))` | `--lamp` gündüz zemininde okunmaz; hub kicker'ındaki karışımın adlandırılmış hâli (önizlemede `#5241a5`) |

Kontrast (elle hesap, tarayıcıda ölçülmedi): `--ink-soft` / `--sky-day` ≈ 7:1; `--day-accent` / `--sky-day` ≈ 7:1; beyaz / `--ink` düğme ≈ 17:1. Uygulamada tarayıcıda ölçülmeli.

Konsol maketleri `src/console/styles/tokens.css` değerleriyle çizildi; yayında gerçek ekran görüntüsü kullanılacağı için siteye konsol token'ı taşınmaz.

## 5. Hareket

- Tümü sitenin `Reveal` / `SplitText` değerleriyle: 28 px + opaklık, 0,7 sn, `cubic-bezier(0.2, 0, 0, 1)`, 70 ms kademe.
- Kurumsal blok: üst yazı → başlık (SplitText) → kartlar soldan sağa (`index` 0, 1, 2) → düğmeler. Kart içindeki ekran karttan 70 ms sonra 12 px oturur. Hale çizgisi `scaleX` ile soldan çizilir (0,7 sn, `transform-origin: left`).
- "Bir gün": çizgi scroll ilerlemesiyle çizilir (üst çubuktaki `nav__progress` ile aynı teknik), düğümler çizgi ulaşınca belirir.
- Düğmeler: basınca `scale: 0.96`, 150 ms `ease-out` (mevcut `ent__cta`). Hover yalnız `@media (hover: hover)`.
- `prefers-reduced-motion`: yalnız opaklık; çizgiler çizilmiş gelir.

## 6. Duyarlı kırılımlar

| Genişlik | Değişen |
|----------|---------|
| ≤ 1000 px | Tür sayfası hero ve iki sütunlu bölümler tek sütun; Veri ve Kurulum 2 sütun; "Bir gün" dikey (çizgi solda) |
| ≤ 900 px | Kurumsal blokta kartlar tek sütun (Pricing ile aynı eşik); konsol ekranları tek sütun |
| ≤ 640 px | Bölüm boşlukları 64 px; Veri, Kurulum, form tek sütun; düğmeler tam genişlik; `orgline` çok satır |
| ≤ 480 px | Üst çubukta yazı yerine simge |

Önizlemede bu eşikler kapsayıcı sorgusuyla (`@container`) yazıldı; sitede aynı değerlerle `@media`.

## 7. Erişilebilirlik

- Gündüz bandı ve gece bölümleri ayrı `section` + `aria-labelledby`; kart başlıkları `h3`.
- "İncele" bağlantılarının erişilebilir adı türü içerir. Simge düğmesinde `aria-label`.
- "İsteğe bağlı" bilgisi renkle değil yazıyla taşınır. Maketlerde durum = simge + yazı.
- Form alanları etiketli, girişler 16 px, kenar çizgisi 3:1 hedefli.

## 8. Açık kararlar

1. **Bakım evi modülü yayında mı?** Mevcut `/enterprise` metni "oda, kat ya da bölüm için ayrı kayıt tutulmaz" diyor ve modül bilerek anlatılmıyordu. Bu sayfa yatak haritası, ilaç turu, bileklik, devir ve olay kaydını iddia eder; modül müşteriye açılmadan yayınlanmamalı.
2. **Huzurevi ile bakım evinin farkı.** Huzurevi kartındaki üç madde konsol menüsünden türetildi; ürün sahibi doğrulamalı. Fark yoksa iki tür tek sayfada birleşebilir.
3. **"Panel klinik ayrıntı göstermez" iddiası** tesis kipinde (ilaç çizelgesi konsolda) geçerli değil; bakım evi ve huzurevi sayfalarında kullanılmadı. Mevcut `/enterprise` metni de buna göre gözden geçirilmeli.
4. **Demo tesis ekranlarını içeriyor mu?** "Panel demosunu aç" bakım evi sayfasında tesis panosunu vaat ediyor; demo kurumu tesis kipinde değilse düğme metni ya da demo değişmeli.
5. **Rotalar ve eski sayfa.** Öneri: `/kurumsal` (genel, mevcut sayfa) + `/kurumsal/evde-bakim`, `/kurumsal/bakim-evi`, `/kurumsal/huzurevi`; `/enterprise` genel sayfada kalır. Pricing'deki `price__org` satırı kaldırılabilir. `orgline`'ın yeri (hub'ın altı / kicker'ın üstü) de bu kararla birlikte onaylanmalı.
