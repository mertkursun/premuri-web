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
- Dil adrese bağlıdır: Türkçe düz adreslerde (`/`, `/privacy`, `/kurumsal…`), İngilizce `/en` altında (`/en`, `/en/privacy`); kurum sayfalarının İngilizcesi `/enterprise…` adreslerinde kalır. Tarayıcı dili ya da önceki seçim dili değiştirmez, otomatik yönlendirme yoktur; TR/EN düğmesi aynı sayfanın öbür dildeki adresine götürür. Konsol kendi dil seçimini korur.
- Arama motorları: `npm run build` sonunda `scripts/prerender.mjs`, her açık sayfa için kendi başlığı, canonical adresi, hreflang etiketleri, yapılandırılmış verisi ve düz metniyle `dist/<yol>/index.html` yazar; ayrıca `dist/shell.html` (geri kalan her adres) ve `dist/sitemap.xml`. Sayfa listesi tek yerde: `src/seo/routes.ts`. Yeni bir açık sayfa eklenince `render.yaml`'a rewrite kuralı da eklenir (yoksa build durur).
- Google Search Console doğrulaması: `src/config/site.ts` içindeki `GOOGLE_SITE_VERIFICATION` (yalnız `content` değeri). Boşken etiket yazılmaz.
- Google Analytics 4: ölçüm kimliği `src/config/site.ts` içindeki `GA_MEASUREMENT_ID` ("G-..."). Boşken hiçbir şey gönderilmez ve çerez çubuğu görünmez. Yalnız premuri.app ve www'de, yalnız ziyaretçi kabul ederse çalışır (`src/analytics`); konsol, yönetim paneli ve kişiye özel bağlantı sayfalarında hiç çalışmaz. Google'ın betiği (gtag.js) kullanılmaz: site her ölçümü kendisi, yalnız seçtiği alanlarla `https://www.google-analytics.com/g/collect` adresine gönderir (`src/analytics/ga4.ts`; çerezler `src/analytics/session.ts`). Bu yüzden `render.yaml`'daki Content-Security-Policy'de yalnız `connect-src` içinde bu adres vardır; `script-src` değişmez.
