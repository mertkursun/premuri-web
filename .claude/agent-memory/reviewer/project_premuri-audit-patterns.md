---
name: premuri-audit-patterns
description: Premuri denetimlerinde tekrar eden tuzaklar (bayat çalışma ağacı, site/uygulama sapma kalıpları)
metadata:
  type: project
---

apps/premuri-baby çalışma ağacı sık sık bayat/dal üzerinde (2026-12-03: fix/apple-token-revocation, origin/main'in 268 commit gerisinde). Uygulamayı her zaman `git archive origin/main` ile scratchpad'e çıkarıp oku.

**Why:** Gerçek davranış origin/main'de; çalışma ağacı eski olduğundan yanlış bulgu üretir.
**How to apply:** Denetimden önce `git rev-list --count HEAD..origin/main` bak.

Tekrar eden kalıplar: (1) site "yalnız siz başlattığınızda" yazar ama otomatik Groq/Resend akışları var (belge yükleme ad okuma, ilaç etkileşimi, Pro günlük özet); (2) uygulama rıza metinleri "Groq saklamaz/eğitmez" der, site bilerek demez; (3) premuri.app Hostinger park sayfası döndürür (200 ama başlık "Parked Domain") — durum koduna değil başlığa bak; (4) site özellik/plan listeleri lib/plans.ts ile kayar (Ücretsiz'de yetişkin bakım grubu yok).
