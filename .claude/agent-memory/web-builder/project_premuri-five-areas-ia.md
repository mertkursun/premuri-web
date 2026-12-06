---
name: premuri-five-areas-ia
description: 2026-12-05 Round 6 — site beş alan etrafında; 3B hikâye /hasta-bakimi'nde, diğer dört alan ortak AreaPage ile, hikâyeleri sonra eklenecek
metadata:
  type: project
---

2026-12-05'te kullanıcı siteyi beş alan etrafında yeniden kurdurdu: Kişisel sağlık bakımı, Hasta bakım grubu, Bebek bakım grubu, Döngü takibi, Gebelik takibi. Ana sayfa artık halka girişi + "Hikâyeler" dizini; 3B hikâye `/hasta-bakimi` sayfasında. Bu, [[premuri-home-story-decisions]] içindeki "hikâye ana sayfa" kararının yerini aldı.

**Why:** Kullanıcı önce "bu uygulama ne yapar" görmek, sonra her alanın hikâyesine ayrı sayfada gitmek istiyor; diğer dört alanın hikâyesi "sonra eklenecek".

**How to apply:** Yeni alan hikâyesi istendiğinde `src/config/areas.ts` içinde `hasStory: true` yap ve hikâyeyi o alanın sayfasına ekle (CarePage örnek). Döngü/gebelik metinlerinde yalnız kayıt-takip; tahmin doğruluğu, doğurganlık, doğum kontrolü, tıbbi tavsiye iddiası yok. Three.js `/` üzerinde yüklenmemeli.

Giriş halkası kaydırmaya bağlı olmalı: kullanıcı otomatik ilerleyen sürümü reddetti ("otomatik kendisi ilerlemesin, scroll yaptıkça halka ilerlesin"). Otomatik döngü/zamanlayıcı önerme.

Güncelleme (2026-12-05, aynı gün): rotalar İngilizce oldu (`/personal-health`, `/patient-care`, `/baby-care`, `/cycle-tracking`, `/pregnancy-tracking`). Kişisel sağlığın hikâyesi yapıldı ("Otuz günlük halka", 30 karo, yedi durak). Kalan üç alan (bebek, döngü, gebelik) hâlâ AreaPage. Yeni hikâye için `scene/engine.ts` bir `SceneSpec` alıyor; hasta bakımını kopyalama, yeni spec + kendi tembel Canvas sarmalayıcısı yaz. Kullanıcının onayladığı içerik kuralı: yapay zekâ durakları tek görsel imza (tarama ışığı + beliren satırlar + "Yapay zekâ" etiketi) paylaşır ve tanı koymaz; SOS metni plandan bağımsız kalır, konum/kart paylaşımı vaat edilmez.

2. tur (2026-12-05): kullanıcı kişisel hikâyede telefon ekranlarının kişisel hesap temasında (mavi) olmasını ve acil QR kartın kendi durağını almasını istedi; hikâye sekiz durak. Ekran teması için bileşeni kopyalama: `space` prop'u + registry'de `*Solo` anahtarı. Durak sayısı hikâyeye özel (`SceneSpec.stopCount`, `timeline` işlevlerinde `count`).

3. hikâye (2026-12-05): bebek bakımı `/baby-care` ("Bebek odası: bir gece, sonra bir yıl"; tek oda, dönence durak göstergesi). Kalan iki alan (döngü, gebelik) AreaPage. Yeni hikâye için kalıp: `StoryConfig` + `SpecStory` kabuğu, `StoryOutro`, `registerStoryNs` (metin sayfa parçasında), YZ imzası `scene/aiSignature.ts`. Dikkat: çip/konum dosyaları three.js içe aktaran modüllerden bir şey almasın (three sayfa parçasına sızar; saf konumlar ayrı dosyada). macOS'ta `personalStory.tsx` ile `PersonalStory.tsx` aynı dosyadır; ad çakışmasına dikkat.

**2026-12-05 güncelleme:** Döngü ve gebelik tek sayfa: `/cycle-and-pregnancy` (çapalar `#cycle`, `#pregnancy`); eski iki rota silindi. `AREAS` beş alan kalır (halka), menü/hikâye dizini/diğer alanlar `PAGES` (dört sayfa) üzerinden. Birleşik 3B hikâye sonraki turda sayfanın üstünü alacak.

**2026-12-05 (hikâye):** `/cycle-and-pregnancy` artık "Halka açılır" 3B hikâyesi (story3d/cove, 8 durak, iki perde). Kullanıcı kuralı: döngü asla gebeliğin ön hazırlığı gibi okunmamalı; I. perde kendi sonuyla biter, `#pregnancy` doğrudan II. perdeye iner. Plan adları duraklarda yazılır. AreaPage silindi.

**2026-12-05 güncelleme:** Döngü ve Gebelik hikâyesinin koy/yamaç dünyası kullanıcı tarafından reddedildi ("konuyla bağ kuramadım"); yerine "Pencere önü" (`story3d/sill/`) geldi: tek sabit kadraj, pencere + pervaz + saksı + duvar takvimi. Bebek hikâyesi sekiz durak (ateş gecesi eklendi).
**Why:** soyut manzara metaforları (koy, yamaç, taşlar) konuyu taşımadı; kullanıcı ev içi, somut, sıcak sahneleri (bebek odası gibi) tercih ediyor.
**How to apply:** yeni hikâye sahnesi önerirken konuyla doğrudan ilişkili, gündelik bir mekân seç; uçan kamera yerine sabit kadraj içinde değişim.

**2026-12-06 güncelleme:** "Pencere önü" de reddedildi ("hikâye oturmuyor"); yerine "Kadran" (`story3d/dial/`) geldi: metafor yok, uygulamanın kendi halkası büyük bir 3B kadran. İki paralel hikâye (Döngü | Gebelik anahtarı, sekme `#cycle` / `#pregnancy` adresinde), dörder durak, başlıklar kullanıcının sorduğu sorular. İki sekme aynı Canvas ve `SceneSpec`'i paylaşır (`dialMode.tab`). Kullanıcı ayrıca açılış metninin arkasındaki açık perdeyi ve beyaz bulutları istemedi.
**Why:** dünya metaforları (koy, pencere, saksı) konunun önüne geçti; bu sayfada ev içi sahne önerisi de tutmadı.
**How to apply:** Döngü ve Gebelik için yeni dünya/mekân önerme; ürünün kendi görselini (halka, ekran) kahraman yap ve uygulamadaki bileşenle aynı kurallarla çiz (dilim, renk, kesik çizgili tahmin, birim). Önceki paragraftaki "gündelik mekân seç" önerisi bu sayfa için geçersiz. Telefon ekranı ile sahnedeki sayı aynı günü/haftayı göstermeli (8. durakta hâlâ 40 ile 24 hafta 3 gün farkı var).
