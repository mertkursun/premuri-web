# Hareket katmanı

Tek yön: zaman akar. Aşağıdaki her şey `prefers-reduced-motion` altında kapalı ya da nihai durumda statiktir; imleç efektleri yalnız `(hover: hover) and (pointer: fine)` cihazlarda çalışır. Yasal sayfalarda animasyon yoktur.

| # | Animasyon | Yer | Dosya | Tetik | Reduced motion / dokunmatik |
|---|---|---|---|---|---|
| 1 | İmleci izleyen halo (yaylı) | Hero | `hooks/useHeroPointer.ts` | pointer | yok / yok |
| 2 | Telefonda 3D eğim + halka sürüklenmesi | Hero | `useHeroPointer.ts`, `Hero.tsx` | pointer | dinlenme konumu |
| 3 | Başlık kelime kelime maskeden yükselir | Hero (yükleme), tüm bölüm başlıkları (görünce) | `ui/SplitText.tsx` | yükleme / görünüm | düz metin |
| 4 | Halkada 8 doz boncuğu sırayla yanar, sonra ışık dolaşır | Hero halkası | `ui/BrandRing.tsx`, `Hero.css` | yükleme | statik |
| 5 | Kaydırınca gökyüzü paralaksı: bulutlar sürüklenip kaybolur, iki katmanlı yıldız + kırpışma | Gün hikâyesi | `ui/SkyLayer.tsx` | scroll | hikâye zaten statik |
| 6 | Kaydırma ilerleme saati (24 saatlik mini kadran, sağ üst) | Ana sayfa | `ui/ScrollClock.tsx` | scroll | gizli; <1100px gizli |
| 7 | Nav: kaydırınca daralan cam, sayfa ilerleme çizgisi | Nav | `Nav.tsx`, `Nav.css` | scroll | çizgi yok |
| 8 | TR/EN geçişinde sayfa çapraz solması (View Transitions) | Nav | `Nav.tsx` | tık | anında değişir |
| 9 | "Almak için kaydır": sürüklenebilir tutamaç, halka 0/1 → 1/1, konfeti, bakım ekibi noktaları | Dene bölümü | `sections/TakeDemo.tsx` | sürükle / tık / Enter-Boşluk | konfeti yok, halka anında |
| 10 | Tansiyon sparkline'ı kaydırdıkça çizilir, okuma sayar | Dene bölümü | `sections/BpCard.tsx` | scroll | tam çizili |
| 11 | SOS: basılı tutunca dalgalar hızlanır, düğme titrer, parıltı büyür, titreşim (vibrate); gönderilince şok dalgası, kanal ikonları pop | Acil durum | `Emergency.tsx`, `Emergency.css` | basılı tut | titreme/dalga yok |
| 12 | Düşme adımları soldan sağa açılır | Acil durum | `Emergency.tsx` | görünüm | anında |
| 13 | Ayrıntı karoları clip-path ile alttan açılır, tansiyon sayacı sayar | Ayrıntılar | `Details.tsx`, `ui/CountUp.tsx` | görünüm | anında |
| 14 | Spotlight kenarlık + parıltı | Karolar, planlar | `hooks/usePointerFx.ts`, `styles/fx.css` | pointer | gizli |
| 15 | Manyetik butonlar | Store rozeti, SOS, yeniden dene | `usePointerFx.ts` (`data-magnetic`) | pointer | kapalı |
| 16 | Galeri: telefonlar merkeze doğru döner/küçülür (derinlik) | Galeri (masaüstü) | `hooks/useGalleryDepth.ts` | scroll | pinned şerit zaten kapalı |

## Performans notları
- Yalnız `transform`, `opacity`, `translate`, `clip-path`; `will-change` yalnız hero eğimi, halo, bulut/yıldız ve galeri öğelerinde.
- Tüm pointer efektleri tek delegasyonlu dinleyici (`usePointerFx`, rAF'e bağlı); hero halo/eğim kendi bölümünde yaylı motion value.
- Galeri derinliği ve saat metinleri React render'ı olmadan doğrudan DOM'a yazılır.
- Gözlem tuzağı: maske/clip-path içindeki öğeleri `whileInView` ile izleme (kesişmez); gözlem her zaman kırpılmayan kapsayıcıdan yapılır.
- Yeni bağımlılık yok.
