---
name: premuri-pregnancy-baby-expansion
description: Gebelik 8 durak, Bebek Bakımı 10 durak (2026-12-07); uygulamayla çelişen noktalar ve durak ekleme kalıbı
metadata:
  type: project
---

2026-12-07: Gebelik yolu 4 → 8 durak (week, food, scan, call, bag, counters, labor, closing), Bebek Bakımı 8 → 10 (dose, prep eklendi). TR metin kullanıcı onaylı, birebir.

**Why:** Uygulamada olup sitede anlatılmayan özellikler (gelişim kartı, tehlike işaretleri, çanta, doğum başladı, erken doz uyarısı, doktora hazırlık).

**How to apply:**
- Durak eklerken: gebelikte `path/moments.ts` içindeki `PATH_STOP_IDS` tek kaynak; bebekte anahtar başına yedi liste var (SITE-PLAN'da sayılı), hepsi birlikte uzar.
- Uygulamayla çelişen ve koordinatöre bildirilen noktalar: doğum ekranında "Doktoru ara" yok (yalnız hastane + yol tarifi); erken doz sayfası "Babaanne" değil üyenin adını yazar (telefonda "Sevim 2 saat önce verdi.").
- Doğrulananlar: 14 tehlike işareti, 140/90 eşiği (`lib/pregnancy/thresholds.ts`), en çok 5 alıcı, doğum planında 7 soru.
- On duraklı hikâyede ekran görüntüsü betiği `p10.mjs`; bkz. [[premuri-web-verify-setup]] ve [[premuri-cycle-five-stops]].

**2026-12-21 güncelleme:** Bebek Bakımı revizyon belgesiyle 12 durağa çıktı (`tasks`, `visit`, `solids` eklendi; `dose` çıktı); listeler 13 girdili. Belgedeki iddialardan uygulamada yapısı olmayan: ek gıda "tepki/sevdi" alanı (yalnız serbest metin "Ne yedi?"); Free/Plus'ta bakıcı sayısı 2 (sen dahil), bu yüzden büyükanneye plan satırı eklendi. Ayrıntı: SITE-PLAN › "Bebek Bakımı on iki durak".
