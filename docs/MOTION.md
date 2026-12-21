# Hareket katmanı

Tek yön: zaman akar. Aşağıdaki her şey `prefers-reduced-motion` altında kapalı ya da nihai durumda statiktir; imleç efektleri yalnız `(hover: hover) and (pointer: fine)` cihazlarda çalışır. Yasal sayfalarda animasyon yoktur.

| # | Animasyon | Yer | Dosya | Tetik | Reduced motion / dokunmatik |
|---|---|---|---|---|---|
| 3 | Başlık kelime kelime maskeden yükselir | Bölüm başlıkları (görünce) | `ui/SplitText.tsx` | yükleme / görünüm | düz metin |
| 7 | Nav: kaydırınca daralan cam, sayfa ilerleme çizgisi | Nav | `Nav.tsx`, `Nav.css` | scroll | çizgi yok |
| 8 | TR/EN geçişinde sayfa çapraz solması (View Transitions) | Nav | `Nav.tsx` | tık | anında değişir |
| 9 | "Almak için kaydır": sürüklenebilir tutamaç, halka 0/1 → 1/1, konfeti, bakım ekibi noktaları | Dene bölümü | `sections/TakeDemo.tsx` | sürükle / tık / Enter-Boşluk | konfeti yok, halka anında |
| 11 | SOS: basılı tutunca dalgalar hızlanır, düğme titrer, parıltı büyür, titreşim (vibrate); gönderilince şok dalgası, kanal ikonları pop | Acil durum | `Emergency.tsx`, `Emergency.css` | basılı tut | titreme/dalga yok |
| 12 | Düşme adımları soldan sağa açılır | Acil durum | `Emergency.tsx` | görünüm | anında |
| 14 | Spotlight kenarlık + parıltı | Karolar, planlar | `hooks/usePointerFx.ts`, `styles/fx.css` | pointer | gizli |
| 15 | Manyetik butonlar | Store rozeti, SOS, yeniden dene | `usePointerFx.ts` (`data-magnetic`) | pointer | kapalı |
| 16 | Galeri: telefonlar merkeze doğru döner/küçülür (derinlik) | Galeri (masaüstü) | `hooks/useGalleryDepth.ts` | scroll | pinned şerit zaten kapalı |
| 17 | 3B bölge hikâyesi: kaydırma = günün saati; kamera giriş + 8 durak arasında kasabadan kasabaya süzülür (geniş planlar: açılış, sabah dozu, gece, kapanış; yakın planlar: annenin evi, hastane, eczane, kardeşinin kasabası), ipliklerde ışık darbeleri, randevuda kayıt çubukları → özet kâğıdı, nöbet ışığı senin telefonundan kardeşininkine uçar, geciken akşam dozunda halka annenin kapısında açık kalır, bildirim yalnız nöbetçinin ipliğinden gider, arama döner ve halka onaya kapanır; gece uyarısı iki telefona gider ve arama geri döner, sonunda komşunun evi yanar, sahne noktalarına sabitli HTML etiketler | Ana sayfa (ilk bölüm) | `components/story3d/` (`timeline.ts`, `scene/engine.ts`, `scene/rig.ts`, `scene/terrain.ts`, `scene/threads.ts`) | scroll | aynı duraklar düz sayfa + durak başına kadrajlı statik SVG bölge haritası (`StoryStatic.tsx`); WebGL yoksa ya da 3B parça yüklenemezse de aynı |
| 19 | Açılış (hero): şafak gökyüzü ve ufukta yarım güneş, ufka kadar süren arazi ve pus, süzülen bulutlar, kıyı hattında giden tren, denizde iki tekne, ipliklerde hafif darbe, çok hafif kamera salınımı; 3B yüklenene kadar aynı kadrajın düz SVG hâli, sonra çapraz geçiş | Ana sayfa ilk ekran | `story3d/Hero.tsx`, `Placeholder.tsx`, `scene/rig.ts` (`withDrift`, `hazeLine`), `scene/land.ts`, `scene/traffic.ts` | yükleme | statik SVG kadrajı + aynı başlık; salınım, bulut ve darbe yok |
| 18 | Hikâyeden sayfaya geçiş: ipliğin üç ucu (anne, sen, kardeşin) aşağı inip marka halkasında birleşir | "Daha fazlası" bölümü | `sections/More.tsx` | görünüm | çizili |
| 20 | Randevu ekranı: kayıt satırı (kırmızı nokta, süre, "Durdur") → kaydedilmiş ses (oynat, dalga, süre) → "Özet hazırlanıyor..." → görüşme özeti; kayıt sırasında özet kartında "Kayıttan kısa bir özet oluşturun." | Hikâye 3. durak telefonu, galeri | `phone/screens/VisitScreen.tsx`, `story.css` | scroll (sahnedeki "özet hazır" anıyla aynı konumda kayıt → özet; geri kaydırınca kayda döner); galeride görünüme girince | sonuç durumu (kayıt + özet) sabit, geçiş yok |

## Performans notları
- Yalnız `transform`, `opacity`, `translate`, `clip-path`; `will-change` yalnız hero eğimi, halo, bulut/yıldız ve galeri öğelerinde.
- Tüm pointer efektleri tek delegasyonlu dinleyici (`usePointerFx`, rAF'e bağlı); hero halo/eğim kendi bölümünde yaylı motion value.
- Galeri derinliği ve saat metinleri React render'ı olmadan doğrudan DOM'a yazılır.
- Gözlem tuzağı: maske/clip-path içindeki öğeleri `whileInView` ile izleme (kesişmez); gözlem her zaman kırpılmayan kapsayıcıdan yapılır.
- `three` (fiber yok, adlandırılmış içe aktarımlar) yalnız tembel yüklenen `SceneCanvas` parçasındadır; parça ilk boyamadan sonra `requestIdleCallback` ile istenir, metin ve paneller ana pakettedir.
- 3B sahne: DPR dokunmatikte 1,5 / imleçte 2 ile sınırlı, gölge haritası ve post-processing yok, pencere ve ağaçlar instanced; sahne ekranda değilken ya da sekme gizliyken çizim durur.


## Round 6c: home intro (scroll-driven, text column swaps)

- Otomatik geçiş yok (6b, kullanıcı isteği); 6c'de halkanın altındaki beş kartlık şerit kaldırıldı, halka sağ tarafı dolduracak kadar büyütüldü, sol sütun kaydırmayla değişen metin oldu.
- Giriş `position: sticky` ile sabitlenir. Sayfa açılışında genel başlık + mağaza rozeti ve telefonda açılış ekranı durur (halka dinlenmede). Kaydırma başlar başlamaz (ilerlemenin %1,5'i, `LEAD_UNTIL`) 1. alan etkin olur; her alan kendi yayı dolmaya başladığı anda etkinleşir, yay o alanın payı boyunca dolar. Bölüm yüksekliği `100svh + 5 × 68svh` (toplam 3,4 ekran sabit mesafe; `PER_AREA_SVH`). Yerel kaydırma, zorla yapışma yok (masaüstünde sitenin mevcut Lenis'i).
- `AreaRing`: her yay, kendi alanından önceki adım boyunca `pathLength` 0→1 dolar ve dolu kalır; yay tamamlanınca (`floor(progress × 6)` eşiği) o alanın düğümü yanar, telefon ekranı 0,5 sn opaklık + ölçekle değişir. Geri kaydırınca tersine işler.
- Sol sütun: altı panel aynı ızgara hücresinde üst üste durur (yükseklik en uzun metne göre ayrılır, TR/EN'de sıçrama olmaz); etkin panel 0,3 sn opaklık + 14px kayma ile gelir. Alan paneli: ikon + "n / 5", alan adı, tek cümle, "Sayfasını aç" bağlantısı.
- Beş bağlantı her zaman DOM sırasında odaklanabilir; birine odaklanmak kaydırmadan o alanı gösterir. Halka düğümleri yalnız işaretçi kısayoludur: üstüne gelince adı görünür, tıklayınca sayfa o alanın adımına gider.
- Halka boyutu `min(46vw, 100svh − 176px, 700px)`; 900px altında `min(88vw, 100svh − 356px)`, metin üstte halka altta.
- `prefers-reduced-motion`: sabitleme yok (`intro--static`); başlık, ardından beş alan bağlantılarıyla düz liste; halkada yalnız seçili yay dolu.
- Hikâyeler kartları ve alan sayfaları yalnız kullanıcı tetiklemeli hover hareketi ve başlıkta `SplitText` kullanır.
- 6d: adım 0'da telefon açılış ekranını (işaret + yazı) gösterir; ilk kaydırmada metinle birlikte kişisel ana ekrana geçer. Açılış ekranı çıkarken 1,07 ölçeğe büyüyerek solar ("uygulama açılıyor" hissi); diğer geçişler aynı. 900px altında metin nav'ın hemen altına hizalanır, halka kalan alanda ortalanır.

## Kişisel sağlık hikâyesi: halka sahnesi

- Altyapı ortak: `scene/engine.ts` bir `SceneSpec` alır (`builders`, `chips`, `frameAt`, `hazeRange`). Hasta bakımı `careSpec.ts`, kişisel `personal/scene/ringSpec.ts`. `SceneMount` ortak; `SceneCanvas` ve `PersonalCanvas` iki ayrı tembel sınır. `three` tek ortak parçada (`SceneMount`, ~140 kB gzip) kalır; `/` onu yüklemez.
- Her şey `pos = progress * 7` değerinin saf fonksiyonu (`personal/days.ts`): `dayAt`, `ringTurn`, `litAmount`, `liftAmount`, `foldAmount`. Zamanlayıcı yok; yalnız tarama ışığı ve SOS nabzı `time` ile salınır.
- Kamera yine sabit açıda; yalnız kaydırır ve yakınlaşır (`PERSONAL_BOUNDS`). Halka döner, kamera dönmez.
- Hasta bakımı haritasından hafif: 30 karo + ev + birkaç küçük nesne; arazi, ağaç, sis yok.
- Azaltılmış hareket / WebGL yok: `PersonalStatic` her durak için düz SVG (`RingMap`) + panel gösterir; tuval hiç kurulmaz. Mobilde panel altta, sahne üstte (hasta bakımıyla aynı düzen).
- Durak sayısı artık hikâyeye özel: `timeline.ts` işlevleri isteğe bağlı `count` alır (varsayılan 7 = hasta bakımı), `SceneSpec.stopCount` motoru ölçekler; kişisel hikâye 8 durak (`PERSONAL_COUNT`).
- Acil kart durağı (`personal/scene/card.ts`) YZ imzasını kullanmaz: ışık perdesi ve kendiliğinden yazılan satır yok. Kendi hareketi: dört köşeli vizör QR'a kapanır (alan rengi), sonra karşı telefonun ekranında üç renkli satır belirir.

## Bebek hikâyesi: oda sahnesi ve ortak kabuklar

- `SpecStory` / `SpecScroll` / `SpecStatic` + `StoryConfig` (`storyConfig.ts`): SceneSpec kullanan hikâyelerin ortak kaydırma ve statik kabuğu. Kişisel hikâye de buna taşındı (`personal/personalConfig.ts`); hasta bakımı kendi `Story3D` kabuğunda kalır. `FlatPlaceholder` açılış karesini SVG ile kamerayla hizalar.
- YZ imzası tek modülde: `scene/aiSignature.ts` (`scanLight`, `textLines`); kişisel halka ve bebek odası aynı kodu kullanır.
- Oda (`baby/room.ts`, `baby/scene/*`): her şey `pos`'un saf fonksiyonu. Kamera dönmez, yalnız üç kadraj arasında yaklaşıp uzaklaşır (bütün oda, arka köşe, sol duvar). Zamanı ışık taşır: `darkness`, `lampGlow`, `sunbeam` anahtar başına; pencere camı ve ağaç rengi anahtarlar arasında geçer. Üç ışık: gök dolgusu, güneş, lamba (nokta ışık); gölge haritası yok.
- Dönence: `figureAngle`, `figureFront`; yalnız hafif salınım `time` kullanır.
- `baby/spots.ts` saf konumlar: çip katmanı three.js içe aktarmadan okur (aksi hâlde three sayfa parçasına sızıyordu).
- Hikâye metinleri (`storyPersonal`, `storyBaby`) sayfa parçasında kaydedilir (`i18n/storyNs.ts`), ana parçada değil.
- Azaltılmış hareket / WebGL yok: `SpecStatic` + `RoomMap` (düz SVG oda).

## Döngü ve Gebelik hikâyesi (2026-12-05)

- Tek çizgi: halkayı çizen beyaz çizgi (`cove/scene/line.ts`, `piece`) II. perdede kıyıdan çıkıp taşları izler. Ay her turda halkayı bir kez dolaşır (`moonTurns`), su `tide` ile yükselip çekilir; halka tam üç turda kapanır ve öyle kalır.
- Yamaç I. perde bitene kadar yoktur; 4→5 geçişinde yerden yükselir (`hillRise`). Işık durak anahtarına göre: koyda ay ışığı, teraslarda ilkbahar, yaz, sonbahar, kapıda akşam.
- Yapay zekâ durakları (2, 5, 6) diğer hikâyelerle aynı imzayı kullanır (`scene/aiSignature.ts`). Ay, bebek hikâyesindeki dönencenin ilk figürüyle aynı çizimdir.
- Azaltılmış hareket ve WebGL yokken: `SpecStatic` + `CoveMap` (düz SVG).

## Döngü ve Gebelik hikâyesi: pencere önü sahnesi (2026-12-05, koy sahnesinin yerine)

- `sill/world.ts` saf matematik: oda koordinatı `at(u, y, w)` (duvar kameraya bakar), `moonTurns` (3,5 geçiş; son durakta dolunay ortada), `lapOf`, `bloom`, `daysMarked`, `weekAt`, `daybreak`, `nursery`. Her şey `pos`'un fonksiyonu.
- Sahne tek bir döndürülmüş grupta kurulur (`scene/room.ts › roomOf`): x duvar boyunca, y yukarı, z izleyiciye. Kamera ortak sabit kameradır; kadrajlar (`SILL_BOUNDS`) yalnız birkaç birim oynar. Sis yok.
- Hareketler: ayın geçişi ve evresi (`sky.ts`), çiçeğin açılıp kapanması ve filizin 40 yaprağı (`plants.ts`), takvim işaretleri/hafta hücreleri ve takvimin üstünden geçen YZ taraması (`calendar.ts`), pervazdaki anlar (`moments.ts`). Son durakta saksı kalkıp ortaya konur, duvar rengi ve pencere bebek odasına döner.
- Işık: gök dolgusu + yön ışığı + iki nokta ışık (oda lambası; partner durağında ikinci ışık). Gölge haritası yok.
- Dar ekranda son durakta sahne `CLOSING_LIFT` kadar yukarı alınır; kısa ve dar pencerede panel notları gizlenir (`sill.css`).
- Azaltılmış hareket / WebGL yok: `SillMap` düz çizimi, durak başına.

## Bebek hikâyesi: ateş gecesi (2026-12-05)

- `baby/stops.ts` sekiz durak; anahtar başına listeler (`DARKNESS`, `LAMP`, `SUNBEAM`, cam ve ağaç renkleri, kadrajlar) bir gece anahtarı kazandı. `moments.ts › addFever`: kart belirir, iki satır yazılır, `MOMENT.signs` anında kaynak satırı yanar ve telefon ekranı değişir. Kırmızı uyarı, siren yok.

## Döngü ve Gebelik hikâyesi: kadran sahnesi (2026-12-06, pencere önü sahnesinin yerine)

- `dial/world.ts` saf matematik: kadran koordinatı `onDial(x, y, z)` (kameraya dönük, `LEAN` kadar geriye yatık), `around(share, radius)` (tepeden saat yönünde), `cycleDays` / `cycleLit` / `cycleRange` / `cyclesKept`, `weekAt` / `weekShare`. Her şey `pos`'un fonksiyonu; iki yönde de sarılır.
- Kamera neredeyse durur (`dial/framing.ts`): duraklar arasında yalnız küçük yakınlaşma; açılışta kadran metnin yanında. Hareket kadrandadır: dilimler dolar, işaret ve ibre ilerler, etkin dilim hafifçe kalkar ve parlar, noktalı çerçeve kaydırmayla döner, 1→2 arasında kadran üç tur atar ve her turda arkaya bir geçmiş halkası eklenir. Boşta birkaç derecelik yavaş salınım (`scene/rig.ts`, `SWAY`).
- Sekme değişimi: `dialMode.tab` → `rig.blend` (`SWITCH_RATE`); eski kadran 90° yana döner, yenisi karşıdan gelir. Sahne, tuval ve three.js aynı kalır.
- YZ imzası diğer hikâyelerle aynı (`scene/aiSignature.ts`): 2. durakta bütün kadranın üzerinden, 5. ve 6. durakta nesnenin üzerinden geçer; sonra satırlar yazılır.
- Sayılar ve çizgiler 2D tuvale basılır (`scene/face.ts`): dilim çizgileri ve gün / hafta numaraları bir kez, ortadaki sayı yalnız değişince.
- Azaltılmış hareket / WebGL yok: `DialMap` düz çizimi, durak başına; anahtar çalışır.

## Hub: launch and return (Round 7)

- **One camera store** (`hub/flight.ts`): `fly(from, to, ms)` and `viewAt(size, now)`; the flat SVG map (viewBox) and the lazy WebGL map (`hubSpec.frameAt`) read the same flight. `viewOf(spot, size)` in `hub/world.ts` is the single source of every framing (hub, and one close shot per area; the care spot is the care story's own opening frame).
- **Launch:** click → `fly("hub", area, 950 ms)` → `navigateWithTransition` (View Transitions cross-fade; page code preloaded during the flight; history state `openedFrom: "/"`). Reduced motion, modified clicks, and a hub map that is out of view (narrow screens, list rows) navigate without a flight.
- **Story opening:** `hub/MapGate.tsx`, a fixed flat map at the same house framing that pushes in (scale 1.6 at the house) and fades over the story's scene in ~1 s. Care has no gate: its hero is the map. Not a geometric zoom into the interior, on purpose.
- **Return (scroll-driven):** `hub/MapExit.tsx`, a pinned flat map after the outro; scroll progress mixes `viewOf(area)` → `viewOf("hub")` (reached at 78 %, held after that). At 98.5 % the story is marked seen and `leaveTo("/")` runs: `history.back()` when the page was opened from the hub, otherwise `replaceState`; scroll is put at the top (`jumpToTop`, also stops a gliding Lenis scroll). The same wheel gesture then simply scrolls the home page. Scrolling up at the hub cannot re-enter the story.
- **Leaving mid-story** ("← Harita" or browser back): the hub opens at that house and flies out in 1.2 s; nothing is marked seen.
- `history.scrollRestoration` is `manual` site-wide (`router/history.ts`); `useScrollReset` already put every page at its top or anchor.

## Care: one live map for `/` and `/patient-care` (Round 7b)

- **`hub/WorldStage.tsx` is mounted in `App.tsx`, above the routes**, for the home page and the care story (motion on, WebGL available). One canvas, one scene (`hub/worldSpec.ts` = the care scene), never remounted between the two routes. The sky colour, clouds/stars, dawn + sun and the chips live in the same stage. Fixed, viewport-sized; on the hub it is translated with the page scroll so it leaves with the hero.
- **`world.story` (0..1, `scene/worldState.ts`)** says how much of the story is on the map: camera = mix(hub frame, story frame), night/dusk, light keys, haze, people, icons, threads, phones and chips all scale with it. `storyShare(now)` = hub↔care flight share × (1 − pull-out).
- **Entry:** click → page held still (`hub/scrollLock.ts`, no scrollbar change) → `fly("hub","care", 950 ms)` → `navigateFrom` (plain pushState, no View Transition). If the live map is still loading, the click waits for it. The hub's column (and on narrow screens its cover) fades out; the care hero fades in.
- **End:** no outro. After the last stop a 150svh tail drives `flow.exit`; the camera is on the hub's frame at 80 %, held to 98.5 %, then seen-mark + `leaveTo("/")`. `useScrollReset` is a layout effect, so the hub never paints at the old scroll position.
- **Mid-story "← Harita" / back:** the hub mounts and flies care → hub (1.2 s) on the same map; the story position is forgotten when the flight ends. A history step from the hub into the story flies in; a direct visit opens on the story.
- Other four areas are unchanged (flight, View Transition, MapGate, MapExit); on narrow screens every map stage is now one viewport tall with the page covering the lower half (`.hub__cover`), so all framings share `viewOf`.
- Frame strips: `docs/story-3d-preview/hub/continuity/` (`desktop-*`, `small-*`; entry and exit).

## Round 8 — tek sayfa, evin içinden çıkan hikâyeler (2026-12-06)

- Hikâye bir adres değil, ana sayfanın durumudur: `history.pushState({ story })`, URL hep `/`. Geri = merkeze dönüş; yenileme = merkez.
- Tek canlı harita (`WorldStage`) hiç sökülmez. İç sahneler (halka, bebek odası, kadran) kendi şeffaf canvas'larıyla haritanın üstüne **kayıtlı** (register) biner: aynı kamera açısı, `hub/join.ts` bir harita karesini iç sahne karesine birebir çevirir; iki kamera tek hareket eder.
- Tek sayı her şeyi sürer: `emergence.amount` (0 = haritadaki ev, 1 = hikâye). Girişte zamanla (1150 ms, uçuş bittikten ve iç sahnenin ilk karesi çizildikten sonra), çıkışta kuyruk bölümünün kaydırmasıyla (`TAIL.fadeEnd` 0.44), yarıda bırakmada 750 ms geri sayımla.
- Halka: plaza evin altından yayılır, 30 karo sırayla yükselir (`RISE`), harita hikâyenin göğüne çekilir. Bebek: çatı kalkıp solar, ön duvarlar iner (`baby/scene/lid.ts`). Kadran: evin penceresinden ölçeklenerek büyür; harita %80 perde + 7 px bulanıklıkla arkada kalır.
- Hiçbir şey tek karede açılıp kapanmaz: iç etiketler `presence`, merkez halkaları/etiketleri `hubMarks` içinde yumuşatılır, "← Harita" opaklıkla gelir gider.
- Gök: gece → çivit → gül → gün (`skyRamp.ts`); gri-kahve ara ton yok.
- Yakalama yardımı (yalnızca dev): `/?slow=3` zamanlı hareketleri yavaşlatır (`hub/pace.ts`).

## Round 9 — Gebelik: "Kırk Taşlı Yol" (2026-12-06)

- Gebelik artık kadranda değil, canlı haritanın kendisinde oynar (hasta bakımı gibi). Kadran yalnız Döngü'nün; `dial/` içindeki gebelik modu (`dialMode`, sekme geçişi, `pregnancyMoments`, gebelik halkası) kaldırıldı.
- `story3d/path/stones.ts` saf matematik: gebelik evinin kapısından pembe çatılı bebek evinin kapısına Catmull-Rom eğrisi, eşit aralıklı 40 taş (`STONES`), `weekAt(pos)` (kapı, 12, 20, 38, 40), durak kadrajları (`PATH_BOUNDS`), `pathViewAt(pos, size)`.
- Durum: `path/walk.ts` (`share`, `pos`, `isHoming`); `hub/worldSpec.ts` her karede `pathShare(now)` ve kaydırmadan (`pathProgress`) günceller. Kamera `join.mapView` içinde: `mixView(hub, pathViewAt(pos), share)`; giriş uçuşu, kaydırma, yarıda bırakma ve sondaki geri çekilme aynı karışım, kesinti yok.
- Sahne `path/scene/stonePath.ts`, `WORLD_SPEC.builders` içinde: üç `InstancedMesh` (gövde, ışık, kontrol halkası) + fener. Taşlar hikâye gelirken kapıdan başlayarak sırayla yükselir, giderken batar (sondaki geri çekilmede bebek evindekiler en son). Haftası gelen taş yanar; kontrol haftaları büyük ve halkalı; kasılma durağında son üç taş atar (önce düzensiz, `REGULAR_AT` sonrası düzenli).
- Shader'lar haritanın ilk karelerinde derlenir (`WARM_FRAMES`: taşlar sıfır ölçekle çizilir); ilk girişte uzun görev yok.
- Etiketler `path/chips.ts` (`WorldStage` içinde, `storyPregnancy` ad alanı ana pakette). Hub işaretleri `1 - max(world.story, walk.share)` ile söner.
- Azaltılmış hareket / WebGL yok: `PathStatic` + `PathMap` (düz harita üzerinde taşlar), sonunda "Haritaya dön".
- Ölçüm (prod, :4174, başlı Chrome, ANGLE Metal): gebelik giriş ×3, tam kaydırma, Esc, Geri; Döngü ve Bebek aynı dizi: 34 ms üstü kare ve uzun görev yok.
- Kareler: `docs/story-3d-preview/hub/continuity/pregnancy-entry|exit-NN.jpg`, `pregnancy-walk-tr-*.jpg`.
- Açılış kadrajı (düzeltme): ilk taşlar evin kameraya bakan (+x) yanından çıkar; açılış kadrajı ev + ilk 12 taş, sis çizgisi hasta bakımı açılışıyla aynı. Açılış metninin arkasına denk gelen ağaçlar dikilmez (`isBehindOpeningText`). Düz sayfanın açılışı 3B kameranın kadrajıyla çizilir.

## Round 10 — merkez kapısı ve bölüm girişleri (2026-12-06)

### Kaydırma kapısı (`hub/useScrollGate.ts`, `hub/HubGate.tsx`)
- Merkezin alt ortasında ok. Sayfa tepedeyken ilk tekerlek/trackpad hareketi sayfayı kaydırmaz: yutulur, ok bir vuruş yapar (halka + dalış); aynı sürede ikinci hareket ikinci vuruşu alır. `armMs` (600 ms) sonra ok yanar (lamba rengi); sonraki hareket sayfayı normal kaydırır.
- Trackpad ataleti: olaylar arasında `gapMs` (110 ms) boşluk olana kadar aynı hareket sayılır ve yutulur; en çok `maxMs` (1800 ms).
- Tepeye dönünce (48 px'ten fazla uzaklaşmış olmak şartıyla) kapı yeniden kapanır. Hikâyeden dönüşte `quietMs` (900 ms, atalet sürerse en çok 2200 ms) boyunca tekerlek sessizce yutulur.
- Yalnız `wheel` dinlenir: klavye, Tab, dokunma, kaydırma çubuğu hiç tutulmaz. Azaltılmış harekette ve 900 px altında kapı yok (dar ekranda ok da yok). Oka basmak ilk bölüme götürür.

### Bölüm girişleri: tek sistem (`ui/Reveal.tsx`, `ui/Reveal.css`, `ui/scrollLinked.ts`)
- Token'lar (`tokens.css`): `--reveal-distance: 28px`, `--reveal-duration: 0.7s`, `--reveal-stagger: 70ms`, eğri `--ease-out`. Görünürlük eşiği `REVEAL.amount = 0.25`, bir kez.
- `<Reveal as index from>`: öğe görünüme girince yükselir (ya da `from="side"` ile yandan gelir) ve belirir; `index` her adımda bir `--reveal-stagger` bekler. Hareket transform + opacity üzerinde CSS geçişi: yerleşim kaymaz, kare başına betik çalışmaz. Gizli durum yalnız `prefers-reduced-motion: no-preference` altında tanımlı.
- Kaydırmaya bağlı olanlar: `useDrift(ref, px)` (öğe görünümden geçerken sayfaya karşı hafifçe kayar), `usePass(ref)` (0..1; kaydırmayla çizilen çizgi).
- Başlıklar `SplitText` ile kelime kelime yükselmeye devam eder.
- Bölümler: Ortak araçlar (üst yazı, giriş, kartlar satır içinde sıralı) · Dene (metin sıralı; kart `useDrift`) · Acil durum (metin sıralı; SOS gösterimi yükselir) · Ekranlar (giriş metni sıralı; şerit zaten kaydırmaya bağlı) · Verilerin (sağdaki dört madde yandan sıralı gelir; yanlarındaki çizgi `usePass` ile çizilir) · Planlar (kartlar sıralı; öne çıkan plan 0.96'dan büyür, ışığı açılır, `useDrift` ile komşularından biraz yüksekte gezer).
- Planlar artık komşularıyla aynı gece zemininde (`--sky-night`, kart `--surface-night`, çizgi `--line-night`).

## Round 11: hub cards, visit state, map-to-section join (2026-12-06)

- **Area cards (`.hub__entry`)**: glass ground tinted with the area colour, a leading edge in the roof colour (wider on hover/focus/next), a house-shaped icon tile (`clip-path`), lift + area glow + arrow travel on hover and `:focus-visible`; the matching house lights on the map as before (`data-on`). The offered card carries the lamp colour (edge and arrow) with no text label on the row; the map chip still names it. First load only (`data-first`): rows arrive staggered (`hub-row`, 70 ms apart, CSS, off under reduced motion).
- **Visit state** (`hub/session.ts`) lives in memory only: nothing is written to sessionStorage; a fresh load starts with no ticks and offers the first area.
- **Join**: `.hub::after` deepens the map's last 96 px of sea toward the night ground and fills any hub height below the map; `.more` continues that gradient and has 230 px of top room (`--map-sea` comes from `SEA_COLOR`). Narrow screens keep the plain night ground.
- **First-screen fit**: the whole hub (headline, intro, five rows, badge, gate arrow) fits 1485×812, 1440×780 and 1366×768 in TR and EN: tighter rows (58 px min, 6 px padding), gaps scaled with `svh`, and the EN headline held to two lines (`:lang(en)`: wider column, smaller clamp, `text-wrap: balance`).

## Round 12: care story, late dose stop and the neighbour (2026-12-07)

- **New stop `late`** (key 6, between `duty` and `night`; the story now has 8 stops incl. the closing, `STOP_COUNT = 8`). Camera: the mother's house, the house on duty, both phones and the two threads between them. Light: a `LATE` key between evening and night; the region now falls asleep on the way to the night stop (`asleep` is tied to `KEY.night`).
- **Beat** (`LATE_AT` in `scene/events.ts`, drawn by `scene/lateDose.ts`): the dose badge stays inside an open, breathing ring at the mother's door with "20:00 · akşam dozu bekliyor"; at `alert` the label turns to "20:15 · doz hâlâ kayıtsız", the ring breathes faster and one pulse runs along the sibling's thread only ("Bildirim önce nöbetçiye", their phone beats; "Senin telefonun sessiz" over yours, whose thread does not pulse); at `call` the call thread returns to the mother's house ("Kardeşin arıyor"); at `taken` the ring closes into the check ("Doz kaydedildi") and the panel's phone clears its alert.
- **Night**: after the mother answers (`WAKE_AT.gran`), the house next door (`NEIGHBOUR`, an existing house of the coastal town) lights its windows, a small light sits on its roof and the label "Komşusu da haberdar" appears beside it (`WAKE_AT.neighbour`). It is timed after her answer because a linked emergency contact receives the check-in news; in this story the escalation never reaches the contacts.
- **Static version**: the late stop has its own framed map (care threads + call, pulse on the sibling's thread, duty ring); the neighbour's window is lit on the night map.

## Round 13: personal story rework (2026-12-07)

- **Order** (still 8 stops): meds (day 1) · vitals (9) · lab (14) · check-in (16, new) · sos (19, night) · card (21) · visit (24) · closing (30). Camera: the check-in uses the SOS framing (the contacts stand outside the ring); sky and light keys keep their pattern (night only at key 5).
- **Meds, two beats on one tile** (`MOMENT.second`, `MOMENT.warning`): scan and written lines on the first box; the second box drops in, the scan runs again, the lines give way to the warning bar, its mark and two lamp-coloured lines. The phone turns from the photo screen to the interaction warning at `MOMENT.warning`.
- **Check-in** (`scene/checkin.ts`, `MOMENT.reminded / firstContact / nextContact / answered`): six earlier tiles carry a small okay-coloured mark; today's is an empty lamp ring. At `reminded` the tile pulses (lamp) and the label says you were asked first; at `firstContact` a thread is drawn to the first contact, at `nextContact` to the other; at `answered` the mark lights, the pulse stops and both threads turn to the okay colour. Contacts and their threads are shared with the SOS (`scene/contacts.ts`).
- **Static page**: the check-in map draws the two contacts and their threads like the SOS map; the meds stop shows the warning state of its phone.

## Round 16: scroll leads through the map (2026-12-19)

Replaces "the visitor clicks an area" as the main way in (Rounds 7, 10 and 11 said the hub never takes the scroll and that nothing is offered after the cycle story: both no longer hold). Rows and houses stay as shortcuts.

- **Chain** (`sections/Hub.tsx`, `hub/useChain.ts`, `hub/useHubLaunch.ts`): on the live map the hub always has an *offer*: the first area on a fresh page, the area after a story watched to its end (`nextArea`, plain `HUB_ORDER`, all five), the same story again after one left half-way. Scrolling enters the offer with the same flight as a click. After the last story there is no offer and the scroll goes down to the sections. A shortcut story's end offers the area after it.
- **Wide pointer screens: the wheel gate** (`hub/useScrollGate.ts`, `onPass`). Gesture 1 at the top is absorbed, the arrow beats, and after `armMs` (600 ms) the gate is lit: the offered area comes forward (ring and name on the map, its row lifted) and the arrow, now a pill, reads "Kaydırmaya devam et: <alan>" (fresh page at rest: "Kaydırarak başla: <alan>"). The next separate gesture (a pause of `gapMs` 110 ms, or one unbroken stream longer than `maxMs` 1800 ms) is absorbed too and launches the story; the page stays put until the story opens. Back from a story the momentum is swallowed first (`quietMs` 900 ms, at most 2200 ms), so the least time on the hub between two stories is about 1.5 s. Pressing the pill opens the offered story. Still wheel only: keys, the scrollbar, focus and touch are never held.
- **Touch and narrow screens: the card at the hub's foot** (`hub/HubOnward.tsx`). An in-flow card under the list names the offered story; a bar fills while its zone travels from the bottom of the viewport to 45 % of its height, and full, the story opens (the page goes to its top, then the flight). Only a scroll the visitor is making counts (a touch or wheel event within 3 s); returning from a story it is deaf for 1.2 s. Nothing is prevented or pinned. Pressing the card opens the story.
- **Leaving the map** (`hub/mapExit.ts`, button in `Nav.tsx`): "Haritadan çık" sits in the nav bar while the visitor is on the hub or in a story (under 480 px the wordmark gives way to it). On the hub it scrolls to `#more` and hands it the focus. In a story it closes the story first (`closeStory`; an interior goes back into its house through the existing retreat, then the hub mounts and flies back as after Esc) and the hub carries out the pending exit as it mounts. It is inert (`aria-disabled`) during the launch flight. Leaving by the button, or by scrolling past the hub any other way (less than 40 % of the viewport still shows the hub), turns the chain off for the visit (`session.ts`, `hasLeftMap`): coming back up, the gate is the plain Round 10 gate and the card a plain shortcut. Opening a story by hand turns the chain on again.
- **Up at a story's top** (`stories/useStoryTopExit.ts`): a wheel gesture that begins at the top and goes up 140 px (slow steps add up within 1.2 s), or a finger pulled down 96 px from the top, closes the story like Esc. The hub's gate then starts at rest, so nothing is re-entered without two fresh gestures.
- **No live map** (reduced motion, no WebGL): none of the above takes the scroll. `hub/StoryEnd.tsx` ends each story with three buttons: "Sıradaki hikâye: <alan>", "Haritadan çık", "Haritaya dön".
