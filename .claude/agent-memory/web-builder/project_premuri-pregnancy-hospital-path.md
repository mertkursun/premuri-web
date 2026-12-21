---
name: premuri-pregnancy-hospital-path
description: 2026-12-21 revizyonu — gebelik yolu 12 durak, hastanede biter; kasılma durağı kaldırıldı; belgeden uygulanmayan iddialar
metadata:
  type: project
---

2026-12-21: kullanıcının revizyon belgesine göre gebelik hikâyesi 12 durak (start, week, checkups, food, photo, scan, kicks, call, mind, bag, labor, closing; haftalar 5/8/12/14/18/20/28/30/33/35/40/40). Yol artık hastanenin kapısında biter (`stones.ts` TO = `buildingById("hospital")`, VIA yeniden çizildi; bebek evi değil). Kasılma zamanlayıcısı durağı belgede yok, kaldırıldı; son taşların atışı doğum durağına bağlandı.

**Why:** Belgenin son satırı "Yol bebek bakım evine değil hastaneye ulaşsın." Round 9'daki "yol bebek evine varmalı" kararını geçersiz kılar ([[premuri-pregnancy-stone-path]]).

**How to apply:**
- Uygulamayla çelişip siteye konmayanlar: tehlike işaretleri kaynağında "Sağlık Bakanlığı" yok (yalnız CDC Hear Her, ACOG, WHO); "doğumdan sonra en az 1 yıl" iddiası yok (doğum sonrası modu 12 hafta); bebek grubunda "bakımını paylaşacağın kişileri ücretsiz davet" yalnız kısmen doğru (Free: yönetici dahil 2 bakıcı).
- Doğrulananlar: karın fotoğrafı haftalık yerel hatırlatması VAR (`lib/pregnancy/bellyReminder.ts`), hareket sayacı çevrimdışı kuyruğu (`offlineQueue.ts`), 2 sn basılı tutma (`HOLD_TO_SEND_MS`), en çok 5 alıcı (`PREGNANCY_MAX_RECIPIENTS`).
- Doğrulamada başka ajanların HMR değişiklikleri hikâyeyi sıfırlayabilir; tek garip sıçrama görürsen geçişi tekrarla.
