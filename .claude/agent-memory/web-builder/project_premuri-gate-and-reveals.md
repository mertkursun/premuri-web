---
name: premuri-gate-and-reveals
description: Round 10 (2026-12-06) — merkez kaydırma kapısı, bölümlerin ortak Reveal sistemi, Planlar gece zemininde, üst çubukta Harita düğmesi yok
metadata:
  type: project
---

Kullanıcı kararları: hikâyede üst çubukta "Harita" düğmesi yok (Esc / Geri / sona kaydırma); merkezde alt ortada ok ve ilk tekerlek hareketini yutan kapı; ana sayfa bölümleri tek Reveal sistemiyle girer; Planlar beyaz değil gece zemininde.

**Why:** Hikâyeden dönünce sayfanın hemen aşağı kaymasını istemedi; bölümler durağan, Planlar'ın beyazı sayfanın bütünlüğünü bozuyordu.

**How to apply:**
- Kapı yalnız `wheel` dinler; klavye, dokunma, kaydırma çubuğu, azaltılmış hareket asla tutulmaz. Bunu bozacak genişletme yapma.
- Yeni bölüm öğeleri `ui/Reveal` + `tokens.css` içindeki `--reveal-*` ile girer; ayrı fade/slide yazma. Kaydırmaya bağlı işler `ui/scrollLinked.ts`.
- macOS dosya sistemi büyük/küçük harf ayırmaz: `Reveal.tsx` yanına `reveal.ts` koyma.
- Ölçümde başlı Chrome ara sıra uzun görevsiz tek kare boşluğu (150–500 ms) gösterir; tekrar koşup doğrula. Bkz. [[premuri-pregnancy-stone-path]].
