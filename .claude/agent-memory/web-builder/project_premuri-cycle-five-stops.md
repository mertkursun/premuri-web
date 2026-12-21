---
name: premuri-cycle-five-stops
description: Döngü kadranı beş durak oldu (mode durağı, tahmini doğurgan pencere yayı); doğruluk sınırları ve temizlik kararı
metadata:
  type: project
---

Döngü hikâyesi 2026-12-07'de beş durağa çıktı. 2026-12-21 revizyon belgesiyle sıra mode → entry → pattern → partner → ring oldu; TR metin belgeden birebir, korunur. Son durak (ring) artık Gizlilik: kendi telefon ekranı `CyclePrivacyScreen`.

**Why:** Uygulamadaki beş takip modu sitede hiç anlatılmıyordu; kullanıcı onayladı.

**How to apply:**
- Doğurgan pencere yalnız `mode` durağında, kesik (tahmini) yay olarak görünür; hiçbir yerde doğum kontrol iması yok, "tahmini" sözcüğü düşmez.
- Uygulama pencereyi halkada değil takvimde gösterir; kadrandaki yay site anlatımıdır (SITE-PLAN'da yazılı).
- Gövde metni "gebe kalmaya çalışıyorum" der, telefon ekranı uygulamanın dizgisini ("Hamile kalmaya çalışıyorum") birebir taşır; koordinatöre bildirildi.
- `dial/screens` içindeki gebelik ekranları ve `storyCycle` `screen.food/scan/timer` ölü değil: `story3d/path/pathStops.ts` kullanır. Silme.
- Beş duraklı hikâyede ekran görüntüsü betiği `p5.mjs` (bölen 5); bkz. [[premuri-web-verify-setup]].
- Kadran sayacı (2026-12-21, kullanıcı hata bildirdi): orta sayı her yerde "adete kalan gün" geri sayımı; gün değeri `world.ts` `CYCLE_DAYS_AT` hiç azalmaz, üç döngü atlaması kadranı döndürmez (geçmiş halkalar `KEPT_AT` ile anahtara bağlı). Adet günlerinde 1..5 ileri sayma, yay kapağı (son günler gri kalıyordu) ve daralan tahmin aralığı kullanıcıya hata gibi göründü: aralık sabit ±3 gün, dolu yay son güne kadar ilerler. Geri alma.
