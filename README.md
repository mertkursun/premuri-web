# Premuri Web

Tanıtım sitesi ve hukuki sayfalar (premuri.app). Vite + React + TypeScript, motion, Lenis, i18next (TR varsayılan, EN).

```
npm install
npm run dev        # geliştirme
npm run build      # tsc + vite build (yer tutucu uyarısını basar)
npm run lint
```

- Tasarım planı: `docs/SITE-PLAN.md`. Açık hukuki maddeler: `docs/LEGAL-OPEN-ITEMS.md`.
- Hukuki kimlik bilgileri tek yerden: `src/config/legal.ts`. App Store bağlantısı: `src/config/site.ts` (`APP_STORE_URL` boşken "Yakında" rozeti).
- Telefon ekranları görsel değildir: uygulamanın gerçek tasarımıyla çizilmiş React/CSS bileşenleridir (`src/components/phone`, ekran kaydı `registry.tsx`). Veriler kurgusaldır, ağ yoktur.
- Metinler `src/i18n/locales/{tr,en}/*.json`. Hukuki metinler `privacy|terms|kvkk|support|deleteAccount` isim alanlarında.
- Yayın: Render Static Site, `render.yaml` (rewrite ve güvenlik başlıkları dahil). Bu depo kendiliğinden deploy etmez.
