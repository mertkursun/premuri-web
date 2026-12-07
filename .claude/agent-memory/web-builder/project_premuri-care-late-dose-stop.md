---
name: premuri-care-late-dose-stop
description: Round 12 — Hasta Bakımı hikâyesi 8 durak; geciken doz durağı ve komşu anının doğruluk kuralları
metadata:
  type: project
---

Hasta Bakımı hikâyesi 2026-12-07'de 8 durağa çıktı: `duty` ile `night` arasına `late` (Akşam · 20:15, geciken doz) eklendi; gece durağında annenin komşusunun evi yanıyor ("Komşusu da haberdar").

**Why:** Koordinatör hikâyeyi app koduyla denetledi; geciken doz bildirimi nöbet durağında yalnız bir cümleydi, kullanıcı ayrı durak istedi.

**How to apply:**
- Geciken doz iddiaları app'teki `doseAlertCore.ts` ile sınırlı: 15 dk sonra önce o günün nöbetçisine, ulaşılamazsa ya da süre (varsayılan 30 dk) dolunca bütün ekibe; izleyicilere asla; push'ta ilaç adı yok; yalnız grup o gün nöbet çizelgesini kullanıyorsa.
- Komşu anı annenin yanıtından SONRA gelir: bağlı acil kişi "İyiyim" haberini alır (`daily-checkin-notify`), ama bu hikâyede kardeş "Ben ilgileniyorum"a bastığı için kademeli takip acil kişilere hiç ulaşmaz. Komşuyu uyarı anında yakmak yanlış iddia olur.
- Durak eklerken kamera anahtarına bağlı diziler birlikte güncellenir: `SKY_COLORS`, `LIGHT_KEYS`, `FITS`, `STOP_COUNT`, StaticMap `SHOWN`/`PULSING`.
- `chipSpecs.ts` three.js içe aktarmamalı (ana parçaya three girer); sahne dosyalarından sabit almak yerine `layout.ts` kullan.
- `story.css` içinde `.t-alert` etkileşim uyarısı penceresine ait; yeni sınıf adlarını önce ara.
İlgili: [[premuri-home-story-decisions]]
