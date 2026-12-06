---
name: premuri-single-page-emergence
description: Round 8 kararı — tek sayfa, hikâyeler haritadaki evin içinden çıkar; çapraz geçiş ve rota yasak
metadata:
  type: project
---

2026-12-06 (Round 8): Site tek sayfa; beş hikâye `/` üzerinde history state ile açılır, alan rotaları `/`'a yönlenir. İç sahneler (halka, bebek odası, kadran) ayrı şeffaf canvas ama canlı haritanın üstünde kamerası kayıtlı; tek sayı `emergence.amount` giriş/çıkışı sürer (bkz. [[premuri-hub-world]]).

**Why:** Kullanıcı "her şey tek sayfada dönsün" dedi ve iki farklı çizim arasında çapraz geçişi, kesmeyi, tek karede beliren öğeyi reddetti; ilk yüklemede düz harita → 3B değişimini de istemiyor.

**How to apply:** Yeni bir geçiş eklerken opaklıkla iki sahneyi değiştirme; sahneyi evin konumuna/ölçeğine kaydet (`hub/join.ts`) ve öğeleri `emergence` ile sırayla getir. Yeni rota açma. Yazılım GL'de yoğun kare için dev'de `/?slow=3`; iki başsız tarayıcıyı aynı anda çalıştırma (süreler bozuluyor).

Kare takılmaları (2026-12-06, gerçek GPU ölçümü): geçiş sırasında hiçbir şey kurulmaz/sökülmez. İç sahneler merkez boşken tek paylaşılan renderer'da önceden kurulur ve saklanır (`story3d/scene/warm.ts`); ana sayfa bölümleri hikâye boyunca `content-visibility: hidden` ile takılı kalır; paylaşılan `lit()` malzemeleri asla dispose edilmez (edilirse harita shader'ları yeniden derlenir, 700 ms donma). Ölçüm: yüklü Chrome, headed, `--use-angle=metal`, prod önizleme; ikinci `vite preview` kilit yüzünden açılmıyor, var olan önizleme aynı `dist`'i sunar.
