---
name: premuri-pregnancy-stone-path
description: Round 9 (2026-12-06) — Gebelik hikâyesi kadrandan çıktı, canlı haritada "Kırk Taşlı Yol" oldu; kadran yalnız Döngü
metadata:
  type: project
---

Gebelik hikâyesi canlı haritanın kendisinde oynar (hasta bakımı gibi `WORLD_SPEC` içinde); gebelik evinin kapısından pembe çatılı bebek evinin kapısına 40 taş. Kadran yalnız Döngü'nündür, gebelik modu kaldırıldı.

**Why:** Kullanıcı gebelik için ayrı sahne istedi; yolun gerçekten bebek evine varması ve dönüşte "Bebek Bakımı"nın yanması şart. Bkz. [[premuri-single-page-emergence]].

**How to apply:**
- Harita üstünde oynayan hikâyeler (care, pregnancy) uçuş bitince açılır (`ON_MAP`), iç sahne/emergence kullanmaz.
- Yeni görünmez nesneler haritanın ilk karelerinde sıfır ölçekle çizilmeli; yoksa ilk girişte shader derlemesi ~170 ms uzun görev yapar (InstancedMesh + instanceColor ayrı program).
- Kontrol haftaları "örnek takvim"dir; 14–28 / 37–42 aralıkları metinden çıkarıldı, geri ekleme.
- Ölçüm betiği `m1.mjs` artık `walk` modunu da bilir (tam kaydırma).
