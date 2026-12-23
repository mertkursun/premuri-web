# Premuri: uygulama bilgi dosyası (tam sürüm)

Bu dosya, Premuri'yi hiç bilmeyen bir kişiye (ortak, metin yazarı) ya da bir yapay zekâya verilmek üzere hazırlandı. Kısa sürümün (`APP-INFO.md`) genişletilmiş hâlidir. İçindeki her madde uygulamanın geliştirme rehberinde ya da sitenin onaylı metinlerinde yazan bir özelliği anlatır. Burada yazmayan bir özelliği, sayıyı ya da fiyatı metne ekleme; emin değilsen sor. Kesinleşmemiş noktalar en sondaki "Doğrulanacaklar" bölümündedir; onları kesin bilgi gibi kullanma.

## 1. Tek cümleyle

Premuri, kendi sağlığını ve sevdiklerinin bakımını tek yerden takip etmeni sağlayan bir mobil uygulamadır: ilaçlar, ölçümler, randevular, belgeler ve acil durum araçları aileyle aynı yerde durur.

Ana slogan: **"Kendine de sevdiklerine de tek yerden bak."**

### 1.1 Kimin için

- Yaşlı ya da kronik hasta bir yakınına bakan, çoğu zaman ayrı şehirlerde yaşayan aile bireyleri
- Kendi ilaçlarını, ölçümlerini ve randevularını düzenli tutmak isteyen kişiler
- Bebeğine birden çok kişiyle (eş, babaanne, bakıcı) birlikte bakan ebeveynler
- Adet döngüsünü ya da gebeliğini gizlilik içinde takip etmek isteyen kadınlar

Kullanıcı teknik biri değildir ve çoğu zaman stres altındadır. Sadelik ve güven hissi her şeyin önünde gelir.

### 1.2 Pazar, platform, dil

- **Hedef pazar:** Amerika ve Avrupa (GDPR uyumlu). Site ve yasal metinler Türkiye'yi de kapsar (KVKK aydınlatma metni vardır).
- **Platformlar:** iPhone (iOS 16.4 ve üstü) ve Android. Bazı özellikler platforma göre değişir (ayrıntı ilgili maddelerde ve 10. bölümde).
- **Diller:** 6 dil. Türkçe, English, Deutsch, Français, Español, Italiano. Kullanıcının seçtiği dil hatırlatmalara da uygulanır.
- **Giriş yolları:** e-posta, Apple ile giriş (yalnız iOS), Google ile giriş (iOS ve Android). Gizlilik onayı kutusu işaretlenmeden kayıt olunmaz.
- **Yayın durumu:** kısa sürümdeki kural geçerlidir, "Yakında App Store'da" kullanılır (bkz. Doğrulanacaklar).

## 2. Kullanım şekilleri ve roller

### 2.1 Kurulumda sorulan soru: "Kimin için?"

İlk kurulumda beş seçenek çıkar:

- **Kendim için:** kişisel alan açılır. Tek kişiliktir, başkası göremez.
- **Yaşlı ya da hasta bir yakınım için:** yetişkin bakım grubu kurulur (Pro plan gerekir).
- **Bebeğim için:** bebek bakım grubu kurulur (Pro plan gerekir).
- **Bir bakım grubuna davet edildim:** 6 karakterlik davet koduyla gruba katılınır.
- **Acil durum davetim var:** yalnız acil haberleri alan "bildirim hesabı" açılır (bkz. 2.5).

Bir hesap birden çok alanda olabilir (örneğin kendi kişisel alanı ve annesinin bakım grubu). Profildeki "Hesap değiştir" ile alanlar arasında geçilir. Uygulama açılışta son kullanılan alanı getirir.

### 2.2 Kişisel alan

- Tek kişiliktir, ücretsizdir ve grup sayısına dahil değildir.
- Kişisel alanda uygulamanın vurgu rengi mavidir; gruplarda mordur.
- Döngü takibi, gebelik takibi ve doğum sonrası modu yalnız kişisel alanda açılır.
- Kişisel alanda bakım akışı yoktur (tek kişi olduğu için); yerine bakım takvimi kullanılır.

### 2.3 Bakım grubu ve roller

Bir grubun iki türü vardır: **yetişkin (hasta) bakım grubu** ve **bebek bakım grubu**. Tür grup kurulurken seçilir, sonra değiştirilemez.

- **Yönetici:** grubu kuran kişi (sahip) ya da sahibin yükselttiği kişi. Her şeyi yönetir: üyeler, davetler, izinler, grup ayarları.
- **Bakıcı:** aktif bakım yapar. Görev, ilaç, randevu ekleyebilir; doz kaydeder.
- **İzleyici:** salt okunur erişim. Uzaktaki akraba için. SOS başlatamaz, doz reddi kaydedemez.
- **Hasta:** bakım alan kişi. Sadeleştirilmiş, büyük öğeli bir ana ekran görür. Doz kaydı, görev tamamlama, ölçüm girme, "İyiyim", acil kişiler ve SOS her zaman açıktır. İlaç, randevu ve belge ekleme, düzenleme, silme yalnız yöneticinin verdiği izinle açılır (varsayılan: hepsi kapalı).
- **Kişisel:** kişisel alandaki tek kullanıcının rolü.

Bebek grubunda hasta rolü yoktur; bebeğin hesabı olmaz, yalnız adı ve bilgileri tutulur.

Her rol alt çubukta beş sekme görür. Görevler sekmesi kişisel ve hasta dışındaki rollerde, Ölçümler sekmesi yalnız kişisel ve hasta rolünde sekme olarak durur; diğerleri aynı ekrana ana sayfadan ulaşır.

### 2.4 Gruba katılma, davet, ayrılma

- **Davet kodu:** her rol için ayrı, 6 karakterlik kod (karışan 0/O/1/I harfleri kullanılmaz). Günde 10 hatalı deneme hakkı vardır. Hasta kodu tek kullanımlıktır ve yöneticinin seçtiği izinleri taşır.
- **Davet bağlantısı:** kod, premuri.app üzerinden açılan bir bağlantıyla da paylaşılabilir. Bağlantı uygulamayı açar ve kodu ön doldurur. Katılma her zaman kullanıcının "Gruba Katıl" dokunuşuyla olur, otomatik katılma yoktur.
- **E-postayla davet (mevcut hesaplar için):** yönetici bir e-posta adresine davet yollar. Davetli kabul edene kadar gruba girmez. Kabul etmeden önce yalnız davet edenin adını, rolü ve grubun türünü görür; grup adı, hasta adı ve grup verileri görünmez. Davet 14 gün geçerlidir. Davet uygulama içi bildirim kutusuna düşer, anlık bildirim gitmez. Aşırı davete karşı sınırlar vardır.
- **Başkasının grubuna katılmak** her planda, her rolde ücretsiz ve sınırsızdır.
- **Ayrılma:** sahip dışındaki herkes gruptan ayrılabilir. Ayrılan kişinin açık görev atamaları ve gelecek nöbetleri temizlenir.
- **Grubu silme:** yalnız sahip silebilir. Geri alınamaz; grubun kayıtları ve dosyaları silinir. Aboneliği iptal etmez, yalnız grup hakkı boşalır.
- **Yönetici devri yoktur:** sahip ve son yönetici gruptan ayrılamaz; çözüm grubu silmektir.

### 2.5 Yalnız bildirim alan acil kişi hesabı

- Komşu ya da uzaktaki bir yakın, gruba girmeden yalnız acil haberleri alabilir.
- Kendisine paylaşılan davet kodunu girer. Sonra yalnız şunları görür: kişinin adı, son 7 günün "İyiyim" durumu, bugünkü kaçan "İyiyim" uyarısı ve "Ben ilgileniyorum" düğmesi, son 24 saatteki SOS ve konumu.
- İlaç, ölçüm, belge gibi hiçbir sağlık kaydını görmez.
- İstediği an bağlantıdan ayrılabilir. Gebelik ve döngü haberlerini, bağlantıyı koparmadan ayrı ayrı kapatabilir.
- Profilde "Haber aldığım kişiler" satırından ulaşılır.

### 2.6 Hasta rolüne geçiş kuralları

- **Tek rol kuralı:** bir hesap aynı anda yalnız bir yerde "hasta" olabilir.
- Kişisel alanı olan biri bir gruba hasta olarak katılırsa kişisel alanı **askıya alınır**. Veri silinmez, yalnız o sürede kullanılmaz ve hesap değiştirme listesinde görünmez.
- Grubun sahibi kendi grubunda hasta olamaz. Başka bir grupta zaten hasta olan biri ikinci bir gruba hasta olarak katılamaz.
- Katılırken tek soru sorulur: "Kişisel verim gruba aktarılsın mı?" Varsayılan seçim yoktur, kullanıcı seçmek zorundadır. Aktarım bir **kopyadır**; kişisel kayıt yerinde kalır.
- Hasta gruptan ayrılır, çıkarılır, grup silinir ya da rolü değişirse kişisel alanı yeniden açılır. Uygulama "Grubun verisi kişisel alanına kopyalansın mı?" diye sorar. "Sonra" denirse bu teklif 30 gün bekler.
- Hasta kendi isteğiyle de dönebilir: Profildeki hesap değiştir düğmesi ve "Kişisel sağlık hesabım" satırı; uyarı, kopya sorusu ve onaydan oluşan üç adımlık bir akış.

### 2.7 Hasta izinleri

- Yönetici, hasta için üç modülde (İlaçlar, Randevular, Belgeler) ekleme, düzenleme, silme izinlerini **ayrı ayrı** verir. Toplam dokuz anahtar.
- İzinler davet sırasında ya da sonradan Grup ayarlarından verilir. Hasta kendi iznini değiştiremez.
- İzin kapalıysa ilgili düğme hiç görünmez.
- Hastanın izinli olarak yaptığı ekleme, düzenleme ve silmeler bakım akışına düşer; ekip görür.
- Kalıcı ilaç silme hastaya hiçbir izinle açılmaz.
- Yalnız belge ekleme izni olan hasta, kendi yüklediği belgeyi 10 dakika içinde düzeltebilir ya da silebilir.
- Hastanın yapay zekâ kullanımı grubun hakkından düşer. Hak bitince hastaya satın alma önerilmez, "yöneticine haber ver" denir.
- Kapsam dışı: görevler, bakım notu yazma, bebek grubu, kişisel alan.

## 3. Beş alan

Premuri beş alandan oluşur. Hepsi tek uygulamadadır, her biri ayrı açılır.

### 3.1 Kişisel sağlık bakımı

- İlaç hatırlatmaları; alınan doz tek kaydırışla işaretlenir, günün halkası dolar
- İlaç kutusunun fotoğrafından ad, doz ve sıklık okunur; kaydetmeden önce kullanıcı kutuyla karşılaştırır
- Yeni ilaç, listedeki diğer ilaçlarla karşılaştırılır; olası etkileşim önce kullanıcıya gösterilir
- Ölçümler (tansiyon, nabız, şeker, kilo vb.) ve son günlerin eğilimi
- 7 günlük ev tansiyon protokolü: sabah ve akşam ölçümlerini hatırlatmalarla yürütür (Pro)
- Apple Health ve Health Connect'ten ölçüm aktarma (bağlantıyı kullanıcı başlatır)
- Bluetooth tansiyon cihazından ölçüm aktarma (Plus ve Pro)
- Randevular; görüşmenin ses kaydından yapay zekâ ile kısa özet ve önerilen adımlar
- Belgeler (tahlil, reçete, rapor, sigorta); tahlil ve sigorta belgelerinde okunması kolay özet
- Görevler ve bakım takvimi
- Günlük "İyiyim" (kişisel alanda isteğe bağlı, varsayılan kapalı): günde bir dokunuş. İstenirse "Unutursam haber ver" açılır; saat geçerse önce kullanıcıya sorulur, sonra sırayla acil kişilerine haber gider
- İkinci "İyiyim": aynı gün için isteğe bağlı ikinci bir son saat
- Acil tıbbi kart, acil kişiler, SOS, düşme algılama
- Kendi bakım yükü ekranı (dün geceki uyku isteğe bağlı olarak eklenir)
- Durum raporu: son 30 günün ilaç, doz ve ölçüm özeti tek PDF'te (Pro)
- Ana ekran widget'ı (Plus ve Pro), Siri kestirmeleri
- Döngü takibi, gebelik takibi ve doğum sonrası modu bu alanın içinde açılır

### 3.2 Hasta bakım grubu (yetişkin)

- Aile bir bakım grubunda toplanır. Roller: yönetici, bakıcı, izleyici (salt okunur), hasta (sadeleştirilmiş ekran)
- Gruba 6 karakterlik davet koduyla, davet bağlantısıyla ya da e-posta davetiyle katılınır
- **Yönetici ana ekranı:** özet sayılar, ilaç kartı, üyeler, tükenmişlik uyarısı, acil durum düğmesi
- **Bakıcı ana ekranı:** kendisine atanan görevler, ilaç kartı, randevular, kendi bakım yükü puanı
- **Hasta ana ekranı:** gün halkası ve "İyiyim", bugünün nöbetçisi, sıradaki doz, acil durum düğmesi, izin verilen modül kartları (İlaçlar, Randevular, Belgeler), acil kart girişi, bakım akışı
- **İzleyici:** görevleri, ilaçları, randevuları ve üyeleri salt okunur görür
- Bakım akışı: kim, ne zaman, ne yaptı; tek akışta
- Nöbet çizelgesi: hangi gün kim nöbetçi
- Geciken doz bildirimi önce günün nöbetçisine, doz yine kaydedilmezse bütün ekibe gider; bildirimde ilaç adı yazmaz
- "Doz verildi" bildirimi: bir doz kaydedilince ekibe sessiz bir bildirim gider
- Hasta "İyiyim"e basmazsa ekip haberdar olur; biri "Ben ilgileniyorum" derse takip durur
- Bakım yükü ekranı: kimin ne kadar üstlendiğini gösterir, denge bozulursa nöbetleri yeniden dağıtmayı önerir
- Görevler, bakım notları, ortak takvim, belgeler, ölçümler
- Yönetici, hastanın ilaç, randevu ve belge ekleyip düzenleyebilmesine tek tek izin verir
- Hasta bir dozu bilerek almadıysa bu ayrıca kaydedilir ("almadı"), "kaçırıldı" ile karışmaz
- Hasta kendi telefonunda widget, Siri ve kilit ekranı acil kartını kullanabilir
- Kişiyle ilgili her bildirimin başlığında grup adı, metninde hasta adı yazar; böylece birden çok kişiye bakan biri haberin kimin için olduğunu anlar

### 3.3 Bebek bakım grubu

Bebek grubu ayrı bir uygulama ya da mod değildir; bir grup türüdür. Roller yönetici, bakıcı ve izleyicidir.

**Kurulum ve profil**
- Bebeğin adı, doğum tarihi, cinsiyeti (büyüme eğrileri için), doğum kilosu, doğum haftası, ülke
- ABD'de aşı takvimi için yayıncı seçimi (CDC ya da AAP) kullanıcıya bırakılır
- Bebek verisi için ebeveynin açık rızası istenir
- İsteğe bağlı: annenin gebelikte yaptırdığı iki aşının tarihi (yalnız bebek bilgileri ekranında ve durum raporunda görünür)
- Gebelik takibinden gelen kullanıcı, "Bebeğim doğdu" dedikten sonra bebek grubunu kurarken bazı alanları kendi gebelik kaydından doldurabilir (işaretlediği alanlar; sunucu iki kaydı birbirine bağlamaz)

**Günlük bakım**
- Beslenme (emzirme, biberon, ek gıda), bez ve uyku günlüğü; kimin kaydettiği görünür
- Sesle kayıt: "Sol göğüs, on dakika emdi" cümlesi günlük satırına çevrilir, kullanıcı onaylar. Kayıt en çok 60 saniyedir; ses ve dökümü saklanmaz. Sesle ilaç ya da doz satırı üretilmez
- Günlük çizelgesine ateş, doz ve bakım notları salt okunur eklenir
- Hedef, ortalama ya da yorum gösterilmez

**Aşılar ve kontroller**
- Aşı takvimi doğum tarihine ve ülkeye göre resmî kaynaktan gelir. Yedi ülkenin takvimi vardır
- Sıradaki doz 7 gün ve 1 gün önce hatırlatılır. Hatırlatmada yalnız bebeğin adı yazar, aşı adı yazmaz. Anlık bildirim o günün nöbetçilerine ve yöneticilere gider (nöbet yoksa herkese); bildirim kutusuna herkes için düşer
- Takvimin yeni sürümü yayımlanırsa bir kez haber verilir ve "Gözden geçirdim" onayı istenir
- Durum etiketleri olgusaldır (yaklaşıyor, zamanı geldi, yapıldı, planlanmadı gibi); "gecikmiş" kelimesi kullanılmaz
- Elle aşı eklenebilir (ad, tarih, yer, seri no, not, fotoğraf)
- Aşı kartının ya da kontrol defterinin fotoğrafından aşılar, tarihler ve ölçümler okunur (en çok 4 sayfa). Onaylanmadan hiçbir şey kaydedilmez; satırlar işaretsiz gelir. Doktorun serbest notu okunmaz. Fotoğraf yalnız kullanıcı isterse kayıtlara eklenir
- Ülke ya da yayıncı değişirse eski kayıtlar silinmez; "Önceki takvimden kayıtlar" altında durur ve yeni takvimdeki dozlarla eşleştirilebilir
- Kontrol takvimi: yapılan işaretlenir, sonuç etiketi ve defter sayfası fotoğrafı eklenebilir, randevuya bağlanabilir
- Aşı listesi kreş için PDF alınabilir (yalnız yapılmış aşılar; "resmî belge değildir" notuyla)

**Büyüme ve ateş**
- Kilo, boy ve baş çevresi WHO büyüme eğrilerinin üstünde gösterilir. Sayısal yüzdelik ve ayrıntılı çizgiler de grafikte görünür (bebek grubu Pro ile kurulduğu için dahildir)
- Yorum, renk anlamı ya da uyarı yoktur; prematüre bebekte yalnız doğum haftası bilgisi gösterilir
- Birimler ülkeye göre gelir (ABD'de imperial, diğerlerinde metrik)
- Ateş kaydı; hangi işaretlerde yardım isteneceği için resmî kaynağın listesi gösterilir (NHS alıntısı; diğer kaynaklar bağlantıyla)

**İlaçlar**
- İlaçta "en az kaç saat arayla" bilgisi (kullanıcının doktorundan duyduğu aralık; uygulama değer önermez): doz verilmeden önce kimin, ne zaman verdiği gösterilir, "Yine de kaydet" ya da "Vazgeç" seçilir

**Doktora hazırlık**
- Kontrol özeti: son kontrolden (yoksa doğumdan) bu yana olanlar tek ekranda
- "Sorularım" listesi; sorular randevuya eklenebilir
- Özetin PDF'i durum raporu olarak alınır (Pro)

**Acil durum ve paylaşım**
- Acil kartta bebek bölümü: yaş, doğum kilosu, doğum haftası, kan grubu ve aşı durumunun olgusal özeti
- Kart paylaşımında "Dadı" ve "Kreş" etiketleri, bebeğe özel baskı
- Yönetici ve bakıcı ana sayfadaki "Yardım çağır" ile SOS gönderir; mesajda bebeğin yaşı yazar

**Bebek grubunda olmayanlar**
- "İyiyim" ve kaçan "İyiyim" takibi, hastanın kendi SOS'u, hastaya özel cihaz özellikleri (kilit ekranı kartı gibi), sigorta belgesi özeti, yetişkin ölçümleri
- Vardiya devri özelliği kaldırıldı, geri eklenmeyecek

**Kaynak ilkesi:** bebek alanında uygulamanın kendi tıbbi cümlesi yoktur. Takvim resmî belgenin aktarımıdır, büyüme WHO sayısıdır, ateş listesi alıntıdır. Her bilgi ekranının altında kaynak, sürüm tarihi ve "Güncel bilgi için sağlık kuruluşunuza danışın" notu durur.

### 3.4 Döngü takibi

Yalnız kişisel alanda, isteğe bağlı ve ayrı açık rızayla açılır.

**Kayıt**
- Adet günleri ve akış düzeyi (lekelenme, hafif, orta, yoğun)
- Belirtiler, ruh hâli, ağrı düzeyi (0 ile 10 arası) ve ağrı yeri
- İsteğe bağlı: akıntı, cinsel ilişki, gebelik testi, not
- Kişisel etiketler
- Kanama miktarı puanı ve sıcak basması sayısı gibi ek alanlar
- "Adetim bitti" işareti; kayıtsız günler "tahmini adet" olarak gösterilir

**Tahmin ve modlar**
- Sonraki adet için tahmin (her yerde "tahmini" olarak gösterilir)
- Beş mod: yalnız takip, hamile kalmaya çalışıyorum, doğum kontrol, doğum sonrası, perimenopoz. Gebelik sırasında takip duraklatılır
- Perimenopoz modunda tek tarih yerine aralık gösterilir; doğurganlık, evre ve PMS bilgileri gizlenir
- Tahmini evre bilgisi yalnız yeterince düzenli kayıt olduğunda gösterilir

**İçgörüler**
- Ücretsiz: kayıt, tahmin, hatırlatmalar, takvim, son 3 döngü, evre metinleri, perimenopoz modu
- Plus: tüm geçmiş, evreye göre belirtiler, eğilimler, olası PMS günleri
- Pro: ovulasyon testi ve bazal vücut ısısı girişi ile inceltilmiş doğurgan pencere; yapay zekâ ile son döngünün özeti ve doktora sorulabilecek sorular
- Yapay zekâ özeti döngü başına bir kez üretilir, günde iki kez yenilenebilir; sorular günde üç kez istenebilir. Ek yapay zekâ paketi bu özelliği açmaz

**Partner paylaşımı (Plus)**
- Partner, kişisel alandaki bağlı bir acil kişidir; tek kişi seçilir, ayrı rıza istenir
- Yalnız kullanıcının açtığı haberler gider: "adet başladı", "adet yaklaşıyor", "olası PMS günleri", "doğurgan pencere" (sonuncusu yalnız hamile kalmaya çalışma modunda)
- Bildirim metni gizlidir: "(ad) seninle bir güncelleme paylaştı"
- Belirti, not ve ölçüm asla paylaşılmaz
- Partner, bağlantıyı koparmadan döngü haberlerini kendisi kapatabilir

**Gizlilik**
- Hatırlatmalar yalnız cihazda kurulur; gizli mod varsayılan olarak açıktır ve hatırlatmada yalnız "Bir hatırlatman var" yazar
- Uygulama değiştiricide ekran gizlenir (iOS'ta bulanıklık; Android'de ekran görüntüsü de engellenir); varsayılan açıktır
- "Yalnız bu cihazda" seçeneği: kayıtlar sunucu yerine cihazda, şifreli bir veritabanında tutulur. Parolayla şifreli yedek alınabilir
- Döngü verisi bakım grubuna, bakım akışına, acil karta, SOS ve "İyiyim" metinlerine, Siri'ye, cihaz takvimine ve analitiğe girmez

**Bağlantılar ve dışa aktarma**
- Apple Health ve Health Connect ile eşitleme: yalnız akış günleri; ayrı izin istenir
- Kayıtlar CSV olarak dışa aktarılır (cihazda üretilir)
- Durum raporuna döngü bölümü eklenebilir (Pro; varsayılan kapalı; not, cinsel ilişki, akıntı ve test bilgileri asla girmez)
- Döngü özeti bir randevunun "doktora sorular" alanına eklenebilir; eklemeden önce sonuçları açıkça gösterilir
- Widget'a döngü satırı eklenebilir (Plus; kullanıcı açarsa); kilit ekranı satırı her zaman gizli biçimdedir ("4 gün" gibi)
- Hızlı kayıt: Siri'de nötr bir ifadeyle ("Premuri'de hızlı kayıt"), widget'tan ya da Android kısayolundan adet başlangıcı onay ekranı açılır; uygulama açılmadan kayıt yazılmaz
- Doğum kontrol hapı için "21 gün al, 7 gün ara" gibi döngüsel ilaç sıklığı vardır; hap ile döngü verisi birbirine bağlanmaz

**Kapatma ve silme**
- Kapat: veri kalır, işlenmez, paylaşım biter
- Sil: tüm döngü verisi tek akışla silinir; istenirse Sağlık uygulamasındaki Premuri kayıtları da silinir
- Plan düşerse veri kalır; yalnız ücretli özelliklere giriş durur

### 3.5 Gebelik takibi

Yalnız kişisel alanda, ayrı açık rızayla açılır. Profilde "Gebelik takibi" satırı kişisel alanda her zaman görünür.

**Ana ekran ve hafta takibi**
- Tahmini doğum tarihi üç yoldan girilir: son adet tarihi, doğum tarihi ya da ultrason
- Hafta hafta gelişim kartı (4. ile 42. haftalar): bebeğin o haftaki ölçüsü, meyve karşılaştırması, kısa not
- Kontrol takvimi ülkeye göre gelir (Türkiye, Birleşik Krallık, Almanya; diğer ülkelerde uluslararası takvim); yapılan işaretlenir, randevuya bağlanabilir
- Kilo grafiği: kilo kayıtları önerilen aralık bandıyla birlikte gösterilir. Bant dışında yalnız "Doktorunla konuşabilirsin." yazar; renk ya da uyarı simgesi yoktur

**Araçlar**
- Kasılma zamanlayıcısı; kasılmalar belirli bir sıklığa ulaşınca bir bilgi ekranı açılır, haber verme otomatik değildir
- Hareket (tekme) sayacı: 10 hareketin kaç dakikada geldiğini tutar
- Tehlike işaretleri tek ekranda: 14 işaret, altında acil numara, doktor ve SOS düğmeleri
- Hastane çantası listesi: hazır şablon (anne, bebek, belgeler, refakatçi bölümleri) ve kendi eklediklerin
- Doğum planı: tercihler ve not; PDF olarak paylaşılır (cihazda üretilir)
- İsim listesi (yalnız cihazda tutulur)
- Belirti, ruh hâli ve uyku kalitesi günlüğü; son haftaların eğilimi
- Ruh hâli soruları (standart bir tarama anketi): yanıtlar ve puan saklanmaz; gerekirse destek ekranına yönlendirir
- Destek ekranı: ülkeye göre destek hatları (bkz. 10. bölüm ve Doğrulanacaklar)
- İlaç gözden geçirme: gebelikte ilaçlar için sabit uyarı bandı ve (Türkiye'de) resmî ilaç bilgisi bağlantısı ücretsizdir

**Fotoğraflar**
- Ultrason albümü: ücretsiz planda gebelik başına 12 fotoğraf; Plus ve Pro'da sınırsız
- Ultrason çıktısının fotoğrafından ölçümler taslak olarak doldurulur (Plus ve Pro); kullanıcı onaylamadan kaydedilmez
- Karın fotoğrafları haftalara göre birikir (her planda 45, haftada bir fotoğraf); haftalık hatırlatma kurulabilir ("Bir hatırlatman var" metniyle)
- Fotoğraflar yüklenirken konum bilgisi silinir

**Yapay zekâ (Plus ve Pro)**
- İlaç notu: ilaç için "doktorunla konuş", "dikkat" ya da "reçete edilmedikçe kaçın" düzeyinde kısa not. "Güvenli" düzeyi yoktur
- "Bunu yiyebilir miyim?": 67 öğelik dikkat isteyen yiyecekler listesi ücretsizdir ve çevrimdışı çalışır. Listede olmayan yiyecek yapay zekâya sorulabilir. Liste "yiyebilirsin" demez
- Ultrason değer okuma (yukarıda)
- Ücretsiz planda ek yapay zekâ paketi bu özellikleri açmaz

**Haber verme**
- "Doğum başladı": düğme 2 saniye basılı tutulur, seçilen en çok beş kişiye haber gider. Mesajda yalnız ad ve olay yazar; hafta ya da ölçüm yazmaz. Kullanıcı açtıysa hastanenin adı ve konumu eklenir
- Kasılmalar sıklaşınca da aynı kişilere haber gönderilebilir (kullanıcı başlatır)
- Bildirim her planda; SMS Plus ve Pro'da
- Alıcı bu haberleri kendi tarafından kapatabilir

**Acil yüzeylerde gebelik satırı (her biri ayrı anahtar, varsayılan kapalı)**
- Acil tıbbi kartta, kilit ekranı kartında ve SOS mesajında "Gebe, kaçıncı hafta, tahmini doğum tarihi, hastane" satırı gösterilebilir
- Tahmini doğum tarihinin üstünden 28 gün geçince satır her yerden kendiliğinden kalkar

**Diğer**
- Apple Sağlık'a gebelik kaydı yazılabilir (yalnız iOS, isteğe bağlı, yalnız yazma)
- Durum raporuna gebelik bölümü eklenir (Pro); kasılma, hareket, hastane ve doktor bilgisi girmez
- 36. haftadan sonra ek "İyiyim" önerisi çıkar
- Kasılma ve hareket kayıtları çevrimdışıyken cihazda bekler, bağlantı gelince eşitlenir

**Sonlandırma ve silme**
- "Bebeğim doğdu" ya da "Gebeliğim sona erdi" seçilir; **gebeliğin sonucu hiçbir yerde saklanmaz**, kimseye bildirim gitmez
- Biten kayıt, kullanıcı silene kadar salt okunur kalır
- "Gebelik verilerimi sil" tüm kayıtları ve fotoğrafları siler

### 3.6 Doğum sonrası modu

- "Bebeğim doğdu" seçildikten sonra ya da profilde "Doğum sonrası" seçilince önerilir
- Doğum tarihi yalnız cihazda tutulur; sunucuya yeni veri gitmez, bildirim ve yapay zekâ yoktur
- Ana sayfada bir kart: özet ve 6. hafta kontrolü hatırlatması (randevu oluşturmaya götürür)
- Doğum sonrası tehlike işaretleri, ruh hâli soruları ve destek ekranı
- 84. günden sonra modu kapatma sorusu bir kez çıkar

## 4. Ortak modüller

### 4.1 İlaçlar

- **İlaç ekleme:** ad, doz, sıklık (belirli saatler, aralıklı, gerektiğinde, döngüsel), stok, fotoğraf, kısa kullanım notu (bildirimlerde asla yazmaz)
- **Ad önerileri:** yazarken ilaç adı önerilir (Türkçede Türkiye'nin resmî ilaç listesi, diğer dillerde uluslararası bir ilaç sözlüğü)
- **Fotoğrafla ekleme:** kutunun fotoğrafından ad, doz ve sıklık okunur; kaydetmeden önce kullanıcı kutuyla karşılaştırır. Her planda vardır; her okuma bir yapay zekâ hakkı kullanır
- **Hatırlatma:** doz saatinde cihazda bildirim. Bakıcı ve yönetici için bildirimde hasta adı yazar; ilaç adı yazmaz
- **Kaydırarak onay:** doz, sağa kaydırarak işaretlenir; yanlışlıkla dokunmayı önler. Ekran okuyucuda çift dokunmak yeterlidir
- **30 dakika kilidi:** doz kaydedilince 30 dakikalık kilit başlar; aynı kişi tekrar veremez. Geri sayım gösterilir
- **"Al" ve "ver" dili:** metin, dozu kimin kaydettiğine göre değişir. Kişisel alanda ve hastanın kendi kaydında "aldın"; bakıcı kaydında "(ad) verdi"
- **Geçmiş:** kim, ne zaman verdi; tüm dozlar ilaç ayrıntısında
- **Etkileşim ve yan etki:** yeni ilaç listedeki ilaçlarla karşılaştırılır; yan etkiler yapay zekâ ile özetlenir. Doktorun yerine geçmez
- **Stok:** 7 gün kalınca sarı, 3 gün kalınca kırmızı. "Stoku yenile" ile kutu eklenir. "Eczaneden iste" yakındaki eczaneleri (Türkiye'de nöbetçi eczaneleri) gösterir; diğer dillerde çevrimiçi eczane bağlantıları açılır
- **Bilinçli doz reddi:** "Bu dozu almıyorum" ya da "Bu dozu vermiyorum". İsteğe bağlı neden (istemedi, kendini iyi hissetmiyor, doktor söyledi, diğer) ve kısa not. "Alındı" sayılmaz, "kaçırıldı" da sayılmaz; ayrı kaydedilir. Aynı gün geri alınabilir. Yönetici, bakıcı, hasta ve kişisel kullanıcı kaydedebilir. Ekibe giden bildirimde ilaç adı, neden ve not yazmaz; yalnız hasta adı ve planlı saat. Neden ve not yalnız ilaç ayrıntısındaki geçmişte görünür
- **"Doz verildi" bildirimi:** ekibe sessiz bildirim; metinde ilaç adı ve veren kişinin adı yoktur. Art arda kayıtlar 3 dakikalık pencerede tek bildirimde toplanır. Her üye kendi tarafında kapatabilir
- **Geciken doz:** nöbet çizelgesi kullanılıyorsa, doz saatinden 15 dakika sonra kayıt yoksa önce o günün nöbetçilerine bildirim gider. Nöbetçilere ulaşılamıyorsa hemen, ulaşılıyorsa yöneticinin seçtiği süre (15 ile 60 dakika arası, varsayılan 30) sonra yönetici ve bakıcılara bir kez gider. Kayıt gelince uyarı sessizce kapanır
- **Arşivleme:** ilaç arşivlenebilir ve geri alınabilir

### 4.2 Randevular

- Başlık, yer, tarih, notlar, "doktora sorular" alanı, doktor notları
- **Ses kaydı:** görüşme kaydedilir; kayıt silinince ya da yeniden kaydedilince eski dosya da silinir
- **Yapay zekâ özeti:** kayıt yazıya dökülür ve kısa özet çıkarılır
- **Önerilen adımlar:** özetle birlikte görev, yeni randevu ya da bakım notu önerileri gelir. "Ekle" önceden doldurulmuş formu açar, "Geç" öneriyi kapatır. Kullanıcı onaylamadan hiçbir şey eklenmez; ilaç listesine dokunulmaz
- Randevular bakım takviminde de görünür

### 4.3 Görevler

- Başlık, açıklama, atanan kişi, tarih, tekrar
- Liste bölümleri: gecikmiş, bugün, yaklaşan, tarihsiz; ayrıca tamamlananlar
- Tamamlama sola kaydırarak ya da ayrıntıdaki düğmeyle yapılır; "Geri al" seçeneği çıkar
- Yönetici, bakıcı, kişisel kullanıcı ve hasta tamamlayabilir
- Görev atanınca kişiye uygulama içi bildirim düşer

### 4.4 Nöbet çizelgesi

- İsteğe bağlıdır, tüm planlarda ücretsizdir; kişisel alanda yoktur
- Haftalık görünüm; bir güne birden çok nöbetçi atanabilir. "Haftayı kopyala" var olanları koruyarak eksikleri ekler
- Yönetici herkesi, bakıcı yalnız kendini atar
- Ana sayfada "Bugün: (nöbetçi)" satırı; hasta da görür
- Geciken doz bildirimi ve bebek aşı hatırlatması nöbetçiye göre yönlenir
- **Uyku saatleri:** her üye Profilde kendi uyku saatlerini girebilir (isteğe bağlı, varsayılan kapalı). Bu saatlerde kişi "ulaşılamaz" sayılır; ekip bu saatleri görmez

### 4.5 Ölçümler

- Tansiyon, nabız, şeker, kilo gibi türler; elle giriş, geçmiş ve grafik
- Uygulama değerleri yorumlamaz; yalnız gösterir ve eğilimi çizer
- **Sağlık bağlantıları:** Apple Health (iOS) ve Health Connect (Android). İzin yalnız kullanıcı "Bağla"ya dokununca istenir
- **Bluetooth tansiyon cihazı:** cihaz eşlenir, ölçüm bitince değer uygulamaya düşer (Plus ve Pro)
- **7 günlük ev tansiyon protokolü** (Pro)
- Bebek grubunda yalnız kilo, boy, baş çevresi ve ateş girilir

### 4.6 Belgeler

- Türler: tahlil, reçete, rapor, sigorta
- **Yapay zekâ özeti:** yalnız ayrıntıdaki "Yapay zekâ özeti oluştur" düğmesiyle, tahlil ve sigorta belgelerinde. Bir yapay zekâ hakkı kullanır; uygulama dilinde yazılır
- **İsim kontrolü:** yüklerken belgedeki ad, beklenen adla (kişisel alanda kullanıcının, grupta hastanın adı) karşılaştırılır. Uyuşmazsa uyarı çıkar: "İptal" ya da "Yine de yükle". Bu kontrol yapay zekâ hakkından düşmez

### 4.7 Bakım notları

- Tarihli serbest notlar; ekip görür. Randevu önerilerinden de oluşturulabilir

### 4.8 Bakım akışı

- Grupta kimin ne yaptığını zaman sırasıyla gösterir: verilen ve reddedilen dozlar, ölçümler, eklenen randevu ve belgeler, nöbet atamaları, hastanın izinli değişiklikleri gibi olaylar
- Yönetici, bakıcı, izleyici ve hasta görür; kişisel alanda yoktur
- Kullanıcının kendi olayları "Sen" diye yazılır
- Ölçümlerde yalnız tür görünür; değer ve not görünmez
- Bildirim üretmez; tüm planlarda ücretsizdir

### 4.9 Takvim

- Takvim sekmesinde iki bölüm: **Randevular** ve **Bakım takvimi**
- Bakım takvimi dozları, görevleri ve randevuları günlere dizer; hafta şeridi ve ay geçişi vardır; cihazın takvimiyle eşitlenebilir
- Kişisel kullanıcı ve hasta, son 30 günün "İyiyim" geçmişini burada görür

### 4.10 Tükenmişlik ve bakım yükü

- Bakım yükü puanı, kişinin üstlendiği görev, verdiği doz ve harcadığı saatten hesaplanır (en çok 100). 70 ve üstünde uyarı çıkar
- İsteğe bağlı: dün geceki uyku Sağlık uygulamasından okunur ve yalnız kişinin kendi puanına eklenir; cihazda kalır, sunucuya yazılmaz
- Yönetici, bakıcı ve kişisel kullanıcı görür; hasta ve izleyici görmez
- Yük belirgin biçimde dengesizse yöneticiye nöbetleri yeniden dağıtma önerisi çıkar
- Bir nefes egzersizi ekranı vardır

### 4.11 Durum raporu (Pro)

- Son 30 günün ilaç, doz ve ölçüm özeti tek PDF'te; doktora götürmek için
- PDF cihazda üretilir
- "Kaçırıldı (tahmini)" ve "Almadı" ayrı sütunlardır; yüzde ya da uyum oranı yoktur
- Bebek grubunda rapor bebeğe göre düzenlenir: doğum bilgileri, ölçümler (yüzdelik yok), yapılan aşı ve kontroller, bakım toplamları
- Kişisel alanda isteğe bağlı döngü ve gebelik bölümleri eklenebilir
- Adı her yerde "durum raporu"dur

### 4.12 Bildirimler ekranı

- Ana sayfadaki zil, okunmamış sayısını gösterir
- Sunucudan gelen her bildirim burada da durur (90 gün)
- **"Önemli" uyarılar** en üstte, sebep giderilene kadar kalır: stoğu azalan ilaçlar, bugünkü gecikmiş dozlar, kişisel alanda eksik acil tıbbi kart
- Yalnız kutuya düşen (anlık bildirim gitmeyen) haberler: stok azaldı, yeni üye katıldı, görev atandı, gruba davet edildin
- Kutu, bulunulan alana göre çalışır; diğer alanlarda okunmamış varsa ayrı bir blokta gösterilir ve dokununca o alana geçilir
- **Bildirim tercihleri** Profilde: "doz verildi" bildirimi ve pazarlama bildirimleri buradan açılıp kapatılır
- Bildirim izni, sistemin penceresi doğrudan açılmadan önce uygulamanın kendi açıklama ekranıyla istenir

### 4.13 Ana ekran widget'ı (Plus ve Pro)

- Profilden açılır. Kullanıcının kendi planına bakılır; ücretsiz plana düşünce kendiliğinden kapanır
- Kişisel kullanıcı ve hasta: sıradaki doz saati, kısa durum satırı ("Sıradaki ilaç, 2 saat sonra" gibi) ve "İyiyim" düğmesi
- Yönetici, bakıcı ve izleyici: bakım verilen kişinin adı ve günün halkası; düğme yoktur
- Bulunulan alanı izler; alan değişince, gruptan ayrılınca ya da çıkışta boşalır
- Android'de widget yalnız bilgi gösterir

### 4.14 Siri ve kestirmeler (iOS)

- Kişisel kullanıcı ve hasta için beş komut: "İyiyim", "ilacımı aldım", "sıradaki ilaç", "sıradaki randevu", "Acil kartımı göster"
- "İyiyim" ve "ilacımı aldım" uygulamayı açar ve tek dokunuşla onay ister
- "Sıradaki ilaç" ve "sıradaki randevu", Profilde "Siri ile kullan" açıksa uygulamayı açmadan söylenir (varsayılan kapalı)
- Yetişkin bakım grubunda bakıcılar için yalnız okuma komutları: hastanın sıradaki ilacı, sıradaki randevu
- Bebek grubunda: sıradaki ilaç, aşı, kontrol ve "İlacı verdim"
- Plan şartı yoktur

### 4.15 Onboarding (ilk tanıtım)

- 10 adım: karşılama, üç soru (kimin için, en çok ne, kaç kişi), kişisel sonuç, üç özellik adımı, güven, teklif
- Cevaplar yalnız cihazda tutulur; sunucuya ya da analitiğe gitmez
- Onboarding izin istemez ve satın alma yaptırmaz
- Cevaba göre kurulum ekranındaki seçenek önceden işaretlenir; kullanıcının seçimi her zaman geçerlidir
- Son adımda birincil düğme "Ücretsiz planla başla"dır

### 4.16 Ekran turları

- Bir ekrana ilk girişte kısa bir tanıtım turu oynar; başlıktaki "?" ile her zaman yeniden açılır
- Turlar role göre değişir; her adımda "Atla" vardır
- SOS, satın alma ve giriş ekranlarında bilerek tur yoktur

### 4.17 Hesap ve ayarlar

- Profil düzenleme, e-posta ve şifre değiştirme, dil, erişilebilirlik, müsaitlik ve uyku saatleri, acil numara ayarı
- Cihazlarım, veri saklama, yasal ve gizlilik (rızalar), abonelik
- Hesap, uygulamanın içinden silinebilir
- "Premuri'yi değerlendir" satırı mağaza sayfasını açar. Puanlama penceresi yalnız başarılı bir işin ardından çıkar; hata, SOS, kaçan doz ya da satın alma akışında ve hasta rolünde asla istenmez

## 5. Güvenlik ve acil durum

### 5.1 SOS

- Düğme **3 saniye** basılı tutulur
- Haber bakım ekibine ve acil kişilere gider
- **Her planda ücretsiz:** anlık bildirim, uygulama içi uyarı, e-posta, konum bağlantısı, WhatsApp bağlantıları
- **Plus ve Pro:** otomatik SMS ve otomatik sesli arama
- İzleyici SOS başlatamaz
- Sunucu tarafında sıklık sınırı vardır (5 dakikada bir)
- Gönderimden sonra kime ulaşıldığını gösteren bir sonuç kartı çıkar
- Telefonun kendi acil özelliklerini anlatan bir rehber ekranı vardır
- E-posta alan kişi tek tıkla bu e-postalardan çıkabilir

### 5.2 Konum

- Konum, düğmeye basılmaya başlandığında önceden alınır; izin SOS anında sorulmaz
- En çok 3 saniye beklenir; alınamazsa SOS konumsuz gider. SOS hiçbir zaman konum yüzünden başarısız olmaz
- Yalnız uygulama açıkken alınır; koordinat cihazda saklanmaz

### 5.3 Düşme algılama

- Kullanıcı açarsa çalışır
- Uygulama açıkken sert bir düşüşten sonra hareketsizlik sürerse "İyi misin?" diye sorar; 30 saniye yanıt gelmezse SOS gönderir
- Yalnız uygulama açıkken çalışır ve her düşmeyi yakalamayı garanti etmez

### 5.4 "İyiyim" ve ikinci "İyiyim"

- Günde bir dokunuş. Hasta için her zaman vardır; kişisel alanda isteğe bağlıdır (Profil, Sağlık, "İyiyim"; varsayılan kapalı)
- Hasta basınca ekibi, kişisel kullanıcı basınca kendi acil kişileri bilgilendirilir
- Bastıktan sonra kısa bir sonuç ekranı çıkar ("N kişiye bildirildi" ya da "Ekibin bilgilendirildi"); WhatsApp ile de paylaşılabilir
- Düğme gün içinde "İyiyim, saat" makbuzuna dönüşür; ertesi gün geri gelir
- İsteğe bağlı yerel hatırlatma: son saatten 30 dakika önce, genel bir metinle
- **İkinci "İyiyim"** (yalnız kişisel alanda, isteğe bağlı): ilk son saatten en az 4 saat sonrasına, aynı güne ikinci bir son saat konur. Örneğin sabah ve akşam

### 5.5 "Unutursam haber ver" merdiveni

- Son saate kadar "İyiyim" gelmezse sunucu adım adım haber verir
- **Grupta (hasta için):** ekip üyelerine ve acil kişilere sırayla haber gider. Biri "Ben ilgileniyorum" derse takip durur. Yöneticinin ana sayfasında, grupta hasta varken bu özelliği açmayı öneren bir kart çıkar
- **Kişisel alanda:** önce kullanıcının kendisine sorulur, sonra bağlı acil kişilerine sırayla haber gider. Arama yapılmaz
- Ücretsiz planda da açılabilir: Premuri hesabı bağlı kişilere anlık bildirim gider. SMS ve arama Plus ve Pro'dadır
- SMS'lerde günlük sınırlar vardır (kişisel merdivende son saat başına en çok 3 SMS)
- Ayar ekranında "Nasıl çalışır?" açıklaması bulunur

### 5.6 Acil kişiler

- Ad, telefon, isteğe bağlı e-posta, öncelik sırası
- Her kişinin yanında, ona hangi yoldan ulaşılabildiğini gösteren bir durum simgesi vardır
- **Davet:** kişiye 8 karakterlik bir kod paylaşılır (7 gün geçerli). Kişi kodu girince hesabı bağlanır ve acil haberleri uygulamadan alır (bkz. 2.5). Kod bağlantıyla da paylaşılabilir
- Davet eden bağlantıyı kaldırabilir; kişi de kendisi ayrılabilir

### 5.7 Acil kişi eşleşme isteği

- Bir acil kişi eklenince ya da telefonu, e-postası değişince, bu bilgiyle eşleşen Premuri hesaplarına uygulama içinde bir **istek** düşer: "(ad) seni acil kişi olarak eklemek istiyor."
- İstek bağlantı kurmaz. "Kabul et" düğmesi yoktur; bağlantı yalnız ekleyenin paylaştığı davet kodu girilince kurulur. İstek kartında iki seçenek vardır: "Kodu gir" ve "Reddet"
- **Gizlilik kuralı:** ekleyen kişi, girdiği telefon ya da e-postanın bir Premuri hesabına ait olup olmadığını hiçbir yerden öğrenemez. Ret, süre dolumu ya da kapalı tercih ekleyene hiçbir şey göstermez
- Alıcı yalnız ekleyenin profil adını görür; telefon, e-posta, grup adı görünmez
- İstek 30 gün bekler. Reddedilen istek aynı gruptan yeniden gelemez
- Herkes "Acil kişi isteklerini al" anahtarıyla bu istekleri kapatabilir (varsayılan açık)
- Bu özelliğin açılması sunucu tarafında ayrı bir karara bağlıdır (bkz. 10. bölüm)

### 5.8 Acil tıbbi kart

- Kan grubu, alerjiler, ilaçlar, aranacak kişiler ve diğer acil bilgiler tek kartta. İsteğe bağlı: doktor adı ve telefonu, talimat notu
- **QR kod ve paylaşım bağlantısı:** kart, premuri.app üzerinde açılan bir sayfayla paylaşılır. Etkin paylaşım sayısı sınırlıdır; kart yazdırılabilir ve görsel olarak paylaşılabilir
- **Kilitli telefonda kart:** kartın sahibi (yalnız kişisel kullanıcı ve hasta, kendi telefonunda) kartını kilit açmadan gösterebilir. iPhone'da Siri, Eylem Düğmesi ya da Kestirmeler ile "Acil kartımı göster"; Android'de Hızlı Ayarlar kutucuğu "Acil kart". İsteğe bağlıdır, varsayılan kapalıdır, ayrı rıza istenir; plan şartı yoktur
- Kilit ekranı kartına doktor bilgisi, talimat notu, e-posta ve kimlik bilgisi girmez
- Kapatma, çıkış, hesap değişimi ya da gruptan ayrılmada cihazdaki kart temizlenir
- Kişisel alanda kart eksikse Bildirimler ekranında "Önemli" uyarısı durur

### 5.9 Tek aktif cihaz kuralı

- Bir hesap aynı anda tek cihazda açık kalır
- Başka bir cihaz hesabı tutuyorsa ikinci cihazın girişi reddedilir (devir ya da bekleme yoktur)
- Eski cihaz 14 gün hareketsiz kalırsa (Apple'ın gizli e-posta adresiyle açılmış hesaplarda 72 saat) yeni cihaz devralır
- Kurtarma: e-postaya gelen kodla "Tüm cihazlardan çıkış yap"
- Profilde "Cihazlarım" ekranı vardır
- Bağlantı yokken kimse bu kural yüzünden giriş dışında kalmaz

## 6. Yapay zekâ

### 6.1 Nerelerde kullanılıyor

- İlaç kutusu fotoğrafından ad, doz, sıklık okuma
- İlaç etkileşimi kontrolü ve yan etki özeti
- Randevu ses kaydının yazıya dökülmesi, özeti ve önerilen adımlar
- Belge özeti (tahlil, sigorta) ve belgedeki isim kontrolü (isim kontrolü hak kullanmaz)
- Döngü: son döngü özeti ve doktora sorular (Pro)
- Gebelik: ilaç notu, ultrason değer okuma, yiyecek sorusu (Plus ve Pro)
- Bebek: aşı kartı ve kontrol defteri okuma, tanınmayan aşı adını takvimle eşleştirme, sesle günlük kaydı

### 6.2 Rıza kuralları

- Yapay zekâ ile işleme tek, ayrı ve geri alınabilir bir rızadır. İlk kullanımda neyin, kime (yapay zekâ sağlayıcısı Groq, ABD) ve neden gideceği gösterilir
- "Şimdi değil" denirse hiçbir şey gönderilmez
- Kendiliğinden çalışan akışlar rıza yoksa sormaz, sessizce atlar
- Döngü, gebelik ve bebek alanlarının kendi ek yapay zekâ rızaları vardır; genel rıza bunların ön koşuludur. Bebek alanında bu rıza gruba aittir
- Rıza Profilde "Yasal ve Gizlilik" altından geri alınır
- Hastanın yapay zekâ kullanımı için hastanın kendi rızası aranır

### 6.3 Kota

- Aylık hak plana göredir: Ücretsiz 3, Plus 30, Pro sınırsız. Kişisel alanda kullanıcının kendi planına, grupta grup sahibinin planına bakılır (grup kurmak Pro gerektirir)
- Önce grubun aylık hakkı kullanılır. Bitince, işlemi yapan kişinin kendi ek yapay zekâ paketi varsa ondan düşer. Grup sahibinin ek paketi başkası için harcanmaz
- İşlem başarısız olursa hak iade edilir
- Bazı özelliklerin ayrıca günlük sınırı vardır (örneğin gebelik ilaç notu ve yiyecek sorusu günde 20, bebek kart okuma günde 20, ultrason okuma günde 10, sesle kayıt günde 30)
- Hak bitince bir bilgi kartı çıkar: kendi planı Ücretsiz ya da Plus olan herkese "Ek yapay zekâ al", plan sahibine "Planı yükselt"

### 6.4 Gönderilmeyen veriler ve sınırlar

- Döngü özetinde yalnız sayılar ve sabit kodlar gider; tarih, ad, not, cinsel ilişki, akıntı, test ve ısı değeri gitmez
- Gebelik ilaç notunda yalnız ilaç adı, etken madde, gebelik dönemi ve dil gider; yanıt saklanmaz
- Bebek kart okumada doktorun serbest notu okunmaz; geçici fotoğraf işlemden sonra silinir; okunan satırlar sunucuda saklanmaz
- Sesle kayıtta ses ve dökümü saklanmaz
- Yapay zekâ yanıtları yasak ifadelere karşı süzülür; "güvenli" gibi kesin hüküm veren düzeyler yoktur
- Çıktılar hata içerebilir; her zaman kullanıcının onayı ve "doktorunla doğrula" anlamı korunur

## 7. Planlar ve satın alma

Fiyat yazma; fiyatlar mağazadan gelir ve uygulamada mağazanın gösterdiği biçimde görünür.

### 7.1 Plan tablosu

| | Ücretsiz | Plus | Pro |
|---|---|---|---|
| Kişisel alan | Var | Var | Var |
| Başkasının grubuna katılmak | Ücretsiz, sınırsız | Ücretsiz, sınırsız | Ücretsiz, sınırsız |
| Bebek bakım grubu kurmak | Yok | Yok | 1 grup |
| Yetişkin (hasta) bakım grubu kurmak | Yok | Yok | 1 grup |
| Kurulabilen grup sayısı | 0 | 0 | 2 (1 bebek + 1 yetişkin) |
| Grup başına bakıcı (yönetici dahil) | Grup kurulamaz | Grup kurulamaz | 4 |
| İzleyici ve hasta üyeler | Sınırsız, ücretsiz | Sınırsız, ücretsiz | Sınırsız, ücretsiz |
| "Ek bakıcı" eklentisi | Yok | Yok | Var (en çok 10) |
| "Ek grup" eklentisi | Yok | Yok | Var (en çok 10) |
| Yapay zekâ kullanımı | Ayda 3 | Ayda 30 | Sınırsız |
| Ek yapay zekâ paketi | Alınabilir | Alınabilir | Satılmaz (gerekmez) |
| SOS: bildirim, e-posta, konum bağlantısı | Var | Var | Var |
| SOS: otomatik SMS ve arama | Yok | Var | Var |
| SOS: kendi hattından SMS düğmesi | Doğrulanacak | Var | Var |
| "Unutursam haber ver": bildirim | Var | Var | Var |
| "Unutursam haber ver": SMS (grupta ayrıca arama) | Yok | Var | Var |
| Gebelik haberleri: bildirim | Var | Var | Var |
| Gebelik haberleri: SMS | Yok | Var | Var |
| İlaç kutusu fotoğrafından ekleme | Var (yapay zekâ hakkıyla) | Var | Var |
| Bluetooth tansiyon cihazı | Yok | Var | Var |
| 7 günlük ev tansiyon protokolü | Yok | Yok | Var |
| Ana ekran widget'ı | Yok | Var | Var |
| Durum raporu (PDF) | Yok | Yok | Var |
| Döngü: kayıt, tahmin, son 3 döngü, CSV | Var | Var | Var |
| Döngü: tüm geçmiş, içgörüler, PMS, partner paylaşımı | Yok | Var | Var |
| Döngü: yapay zekâ özeti, ovulasyon testi ve vücut ısısı | Yok | Yok | Var |
| Gebelik: tüm araçlar, yiyecek listesi | Var | Var | Var |
| Gebelik: yapay zekâ (ilaç notu, ultrason okuma, yiyecek sorusu) | Yok | Var | Var |
| Gebelik: ultrason albümü | 12 fotoğraf | Sınırsız | Sınırsız |
| Gebelik: karın fotoğrafları | 45 | 45 | 45 |
| Bebek: takvim, kayıt, hatırlatma, ateş, kart, aşı listesi PDF'i | Grup kurulamaz | Grup kurulamaz | Var |
| Bebek: aşı kartı okuma | Grup kurulamaz | Grup kurulamaz | Var |
| Bebek: büyüme grafiğinde sayısal yüzdelik ve ayrıntı | Grup kurulamaz | Grup kurulamaz | Var |
| Nöbet çizelgesi, bakım akışı, Siri, kilit ekranı acil kartı | Var | Var | Var |

### 7.2 Temel kurallar

- Bir grubun planı, grubun sahibinin etkin aboneliğidir. Üyeler ayrıca ödeme yapmaz
- Bakım grubu kurmak (bebek ya da yetişkin) her zaman Pro gerektirir. Ücretsiz ve Plus planlarında grup kurulamaz
- Pro tam olarak 1 bebek grubu ve 1 yetişkin grubu içerir; fazlası "Ek grup" eklentisiyle alınır
- Yönetici (sahip) bakıcı sayısına dahildir: Pro'da sahip ve 3 bakıcı
- Widget için kullanıcının kendi planına bakılır, grubun planına değil
- SOS, bildirimler, mevcut üyeler ve gruba katılma hiçbir zaman plana bağlı değildir
- Ücretsiz ya da Plus kullanıcı kurulumda "Yetişkin" ya da "Bebek" grubu seçerse Pro tanıtım ekranı açılır

### 7.3 Eklentiler (aylık, otomatik yenilenen)

- **Ek bakıcı:** seçilen tek bir gruba 1 bakıcı koltuğu ekler. Yalnız Pro'da alınır. En çok 10 adet. Koltuk bir gruba atanır, başka gruba taşınabilir; atanmamış koltuk hiçbir yerde sayılmaz
- **Ek grup:** sahip olunabilen grup sayısını 1 artırır (yetişkin ya da bebek). Yalnız Pro'da alınır. En çok 10 adet
- Eklentiyi grup sahibi satın alır; her biri ayrı ayrı iptal edilebilir
- Eklentiler ekranında her birim, bağlı olduğu grup ve durumu listelenir
- Süresi dolan ya da temel planı düşen eklenti silinmez ama sayılmaz; yenilenince aynı gruba döner

### 7.4 Ek yapay zekâ paketleri

- İki paket vardır: 25 hak ve 60 hak
- Tek seferlik satın alınır, süresi dolmaz
- Hak satın alan kişiye aittir; devredilmez, Aile Paylaşımı ile paylaşılmaz
- Yalnız kendi planı Ücretsiz ya da Plus olanlar satın alabilir
- Aylık hak bitince devreye girer. Sınırsız planda hiç düşmez
- Döngü yapay zekâsını ve ücretsiz planda gebelik yapay zekâsını açmaz
- İade olursa en çok kalan bakiye kadar düşülür; harcanan geri alınmaz

### 7.5 Deneme

- Ücretsiz deneme yalnız **Pro aylık** planda sunulabilir. Pro yıllıkta ve Plus'ta yoktur
- Uygun olup olmadığına mağaza karar verir (Apple Kimliği başına); Premuri'ye hangi yöntemle giriş yapıldığına bağlı değildir
- Süre ve deneme sonrası fiyat mağazadan gelir; metne sayı olarak yazma
- Deneme bitince abonelik aylık fiyattan otomatik sürer; kullanıcı istediği an iptal eder. Deneme sırasında iptal edilirse deneme sonuna kadar Pro kalır, ücret alınmaz
- Uygunluk bilinmiyorsa ya da teklif mağazada tanımlı değilse deneme hiç gösterilmez
- Abonelik ekranında "Deneme sürüyor, ücret şu tarihte başlar" bilgisi ve "Denemeyi iptal et" bağlantısı durur
- Deneme bitmek üzereyken bir hatırlatma bildirimi gönderilir (işlemsel bildirim)

### 7.6 Teklif kodları ve diğer

- Premuri'nin kendi kupon sistemi yoktur. Yalnız Apple teklif kodları kullanılır: satın alma ekranının altındaki ve Abonelik ekranındaki "Kodun var mı?" bağlantısı Apple'ın kod sayfasını açar (yalnız iOS)
- Abonelikler otomatik yenilenir ve mağaza ayarlarından istenildiği an iptal edilir
- Fiyatlar uygulamaya hiçbir zaman elle yazılmaz

### 7.7 Plan düşünce ne olur (72 saat kuralı)

- **Hiçbir şey silinmez.** Hiçbir üye gruptan çıkarılmaz
- Ücretli abonelik bittiğinde ya da plan küçüldüğünde, yeni planın kapsamadığı gruplar için **72 saatlik geçiş süresi** başlar. Bu sürede her şey eskisi gibi çalışır ve sahibe geri sayım gösterilir
- 72 saat sonunda kapsam dışı grupta **yalnız yeni kayıt yazma kilitlenir**. Okuma, SOS, gruptan ayrılma ve grubu silme açık kalır. Doz kaydı ve doz reddi de açık kalır
- Kapsam dışı sayılanlar: sahibi Pro'da olmayan (ücretsiz ya da Plus'a düşen) her grup, bebek grubu da yetişkin grubu da; ayrıca Pro'da kotayı aşan gruplar ve bakıcı sayısı sınırı aşan gruplar
- Ücretsiz ve Plus planları hiçbir grubu kapsamaz; bebek grubu için istisna yoktur
- Kilit, sahip Pro'ya geçince **anında** açılır; bakıcı sınırı yüzünden kilitlenen Pro grubunda sahip bir bakıcıyı izleyiciye çevirince ya da çıkarınca da açılır
- Ek grup ya da Ek bakıcı eklentisi biterse yalnız o eklentiye bağlı grup etkilenir
- Kural değişikliği (2026-12-23): sahibi Pro'da olmayan mevcut gruplara da aynı 72 saat tanınır, sonra salt okunur olurlar. Hiçbir şey silinmez
- Döngü ve gebelikte plan düşünce veri kalır; yalnız ücretli özelliklere giriş ve SMS gönderimi durur. Ultrason albümündeki hiçbir fotoğraf gizlenmez

## 8. Gizlilik ve veri

### 8.1 Rızalar

- **Gizlilik Politikası ve Koşullar onayı:** kayıt için zorunlu
- **Sağlık verisi rızası:** politika onayından ayrı bir açık rıza. Verilmeden uygulama kullanılamaz; reddetmek çıkış demektir. Uygulama içinden geri alınmaz; geri alma hesap silme ya da destek yoluyla olur
- **Yapay zekâ ile işleme rızası:** isteğe bağlı, geri alınabilir (bkz. 6.2)
- **Pazarlama bildirimi rızası:** isteğe bağlı, varsayılan kapalı, hiçbir akışı engellemez, geri alınabilir. "İzin ver" ve "Şimdi değil" aynı ağırlıkta gösterilir. Hasta rolüne ve yalnız bildirim alan hesaba sorulmaz
- **Döngü rızası:** takibi açarken; ayrıca yapay zekâ ve partner paylaşımı için ayrı rızalar
- **Gebelik rızaları:** dört ayrı rıza (temel takip, acil yüzeylerde gösterme, haber verme, yapay zekâ); ultrason okuma için ayrıca rıza
- **Bebek rızası:** ebeveynin (yasal temsilci) açık rızası; yapay zekâ okuması için ayrı grup rızası
- **Kilit ekranı acil kartı rızası:** ayrı
- **Kullanım istatistikleri:** cihaz düzeyinde, varsayılan kapalı, açık izinle
- Rıza metinleri sürümlüdür; metin değişince yeniden sorulur

### 8.2 Verinin nerede durduğu

- Ana veritabanı İrlanda'dadır (AB)
- Yapay zekâ, SMS, arama, e-posta, bildirim, abonelik ve hata raporlama sağlayıcılarının bir kısmı ABD'dedir
- Yalnız cihazda duranlar: onboarding cevapları, isim listesi, doğum sonrası modunun doğum tarihi, dün geceki uyku bilgisi, ruh hâli sorularının yanıtları (hiç saklanmaz), "yalnız bu cihazda" seçilmişse döngü kayıtları
- Tarih ya da sağlık bilgisi taşıyan cihaz kayıtları telefonun güvenli deposunda tutulur
- PDF'ler (durum raporu, doğum planı, aşı listesi) ve CSV cihazda üretilir

### 8.3 Kim neyi görebilir

- Bakım grubundaki kayıtları yalnız o grubun üyeleri görür; izleyici salt okunur
- Kişisel alan yalnız sahibine aittir
- Döngü, gebelik ve doğum sonrası kayıtlarını yalnız sahibi görür. Bakım grubuna, bakım akışına, günlük özete, bakım yükü puanına ve analitiğe girmez. Gebelik bilgisi acil karta, kilit ekranı kartına ve SOS'a yalnız kullanıcı ilgili anahtarı açarsa tek satır olarak girer
- Bağlı acil kişi yalnız acil haberleri görür (bkz. 2.5)
- E-postayla davet edilen kişi kabul edene kadar hiçbir grup verisini göremez
- Herkese açık acil kart sayfasında yalnız kartın izin verilen alanları görünür; bebekte aşı durumu görünmez
- Reklam gösterilmez; veriler reklam amacıyla kullanılmaz; uygulamalar arası izleme yapılmaz

### 8.4 Bildirim metinlerinde yazmayanlar

- İlaç adı hiçbir bildirimde yazmaz
- Geciken doz: hasta adı var; ilaç adı ve nöbetçi adı yok
- "Doz verildi": hasta adı ve "bir doz"; ilaç adı ve veren kişinin adı yok
- Doz reddi: hasta adı ve planlı saat; ilaç adı, neden ve not yok
- Bebek aşı hatırlatması: yalnız bebeğin adı; aşı adı yok
- Döngü: cihaz hatırlatmasında yalnız "Bir hatırlatman var"; partnere "seninle bir güncelleme paylaştı"
- Gebelik haberi: ad ve olay; hafta, ölçüm ve (bildirimde) hastane yok. Hastane adı yalnız kullanıcı açtıysa ve yalnız SMS'te
- Acil kişi isteği: yalnız ekleyenin adı
- Pazarlama bildirimleri: sağlık verisi, sayı, fiyat, süre yok
- İlaçtaki kısa kullanım notu bildirimlere girmez

### 8.5 Pazarlama ve yaşam döngüsü bildirimleri

- Pazarlama bildirimi yalnız rıza varsa gider; yerel günde en çok bir tane
- Hasta rolündeki kullanıcıya pazarlama bildirimi asla gitmez
- Son 24 saatte acil durum ya da kaçan "İyiyim" takibi olan kullanıcıya hiçbir tanıtım mesajı gitmez
- Uyku saatlerinde gönderilmez
- Rıza istemeyen iki işlemsel bildirim vardır: "gruba yeni üye katıldı" ve "denemen bitiyor"
- Pazarlama e-postası, SMS'i ya da araması yoktur
- Ana sayfada, halkanın altında aynı anda en çok bir bilgi kartı çıkabilir (deneme bitti, rıza, aileyi davet et, Pro özelliklerini dene); hasta ana ekranında asla çıkmaz

### 8.6 Saklama süreleri (kaynaklarda yazanlar)

- Bildirim kutusu: 90 gün (gebelik haberleri 30 gün)
- Hastanın izinli değişikliklerinin izi: 365 gün
- Geciken doz uyarı kayıtları: 30 gün; "doz verildi" bildirim kayıtları: 30 gün
- Doz reddi kaydı: 180 gün; nedeni ve notu 30 gün sonra silinir
- Döngü partner haber kayıtları: 90 gün
- Gebelik haber olayları: 30 gün; teslim kayıtları: 90 gün
- Bebek hatırlatma kayıtları: 400 gün; kart okuma için geçici fotoğraf: işlem sonunda, en geç 24 saatte
- Pazarlama gönderim kayıtları: 180 gün; deneme kaydı: bitişten 180 gün sonra
- Kullanım istatistikleri: 180 gün
- Acil kişi eşleşme istekleri: bekleyen 30 gün; kabul edilen ve süresi dolan 90 gün; iptal edilen 30 gün. Reddedilen istek, hesap ya da grup silinene kadar saklanır
- Davetler: acil kişi kodu 7 gün, gruba e-posta daveti 14 gün
- Hasta rolünden dönüşte kopya teklifi: 30 gün
- Günlük bebek bakım kayıtları süresizdir; satır satır silinir

### 8.7 Silme yolları

- **Hesap silme:** uygulamanın içinden. Hesaba bağlı tüm veriler ve dosyalar silinir. Apple ile giriş yapanlarda Apple'daki yetki de iptal edilir
- **Grubu silme:** sahip siler; grubun kayıtları ve dosyaları silinir
- **Döngü verilerimi sil:** tüm döngü verisi; istenirse Sağlık uygulamasındaki Premuri kayıtları
- **Gebelik verilerimi sil:** tüm gebelik kayıtları, fotoğraflar ve Sağlık'taki kayıt. Döngü verisine dokunmaz
- Tek tek: belgeler, ses kayıtları, fotoğraflar, bakım kayıtları
- Kullanım istatistiklerini kapatmak, bekleyen kayıtları ve kimliği siler
- Çıkış yapınca cihazdaki hatırlatmalar, widget, Siri ve kilit ekranı kartı temizlenir

### 8.8 Alt işleyiciler (geliştirme rehberinde adı geçenler)

- Supabase: veritabanı, kimlik doğrulama, dosya depolama, sunucu fonksiyonları (İrlanda)
- Groq: yapay zekâ ile işleme (ABD)
- Twilio: SMS
- Vonage: otomatik sesli arama
- Resend: e-posta
- Expo: anlık bildirim
- RevenueCat: abonelik ve satın alma
- Sentry: hata ve çökme raporları (ABD)
- GoMarketMe: iş ortaklığı programı
- Apple ve Google: giriş, mağaza, Sağlık bağlantıları

## 9. Teknik özet

- **Uygulama:** React Native ve Expo (SDK 58, yeni mimari), TypeScript. iOS 16.4 ve üstü; Android
- **Gezinme:** Expo Router (dosya tabanlı)
- **Durum yönetimi:** Zustand
- **Çok dillilik:** i18next, 6 dil
- **Backend:** Supabase (Postgres veritabanı, kimlik doğrulama, dosya depolama, sunucu fonksiyonları, gerçek zamanlı kanal). Bölge: İrlanda. Veriye erişim satır düzeyinde güvenlik kurallarıyla sınırlanır; limitler ve yetkiler sunucuda zorlanır, uygulama yalnız ön kontrol yapar
- **Zamanlanmış işler:** kaçan "İyiyim" takibi, geciken doz uyarıları, bebek aşı hatırlatmaları, döngü paylaşım zamanlayıcısı, yaşam döngüsü bildirimleri, acil kişi eşleşmesi, bildirim teslim kontrolü ve saklama süresi temizliği
- **Yapay zekâ:** Groq üzerinde üç tür model: metin, görsel okuma ve sesi yazıya dökme. Anahtarlar yalnız sunucudadır
- **Bildirim:** Expo Notifications (sunucu bildirimleri ve cihazda kurulan yerel hatırlatmalar). Android'de ayrı bildirim kanalları vardır (ilaçlar, acil yükseltmeler, ipuçları)
- **Acil mesaj kanalları:** Twilio (SMS), Vonage (otomatik arama), Resend (e-posta)
- **Satın alma:** RevenueCat; abonelik durumu sunucuya mağaza olaylarıyla yazılır
- **Sağlık verisi bağlantıları:** Apple HealthKit, Android Health Connect, Bluetooth tansiyon cihazı
- **Cihaz özellikleri:** ana ekran ve kilit ekranı widget'ı, Siri ve Kestirmeler (App Intents), Android Hızlı Ayarlar kutucuğu, ses kaydı, kamera, konum, hareket sensörü
- **Yerel güvenli depolama:** telefonun güvenli deposu; döngü için isteğe bağlı şifreli yerel veritabanı (SQLCipher)
- **Animasyon:** Lottie (yalnız onboarding)
- **Hata izleme:** Sentry; yalnız hata ve çökme, kullanıcı kimliği gönderilmez, ekran kaydı ve performans izleme yok; döngü, gebelik ve doğum sonrası ekranlarının adları raporlarda gizlenir
- **Kullanım istatistikleri:** kendi sunucusuna giden, kimliksiz, rızaya bağlı adım sayımı; sağlık verisi, ad, fiyat, rol, grup türü içermez
- **Evrensel bağlantılar:** premuri.app üzerinden davet bağlantıları ve acil kart sayfası
- **Kalite:** tip denetimi, lint ve otomatik testler her değişiklikten önce çalıştırılır

## 10. Bilinen sınırlar ve henüz açık olmayanlar

**Kurulum ve hesap**
- Apple ve Google ile giriş düğmeleri görünür; sağlayıcı ayarları tamamlanana kadar dokununca "henüz kullanılamıyor" mesajı çıkar
- Yönetici devri yoktur; sahip gruptan ayrılamaz, yalnız grubu silebilir
- Tek cihaz kuralı gereği aynı hesap iki telefonda aynı anda açık kalamaz

**Satın alma**
- Ücretsiz deneme, mağazada teklif tanımlanana kadar uygulamada görünmez; onboarding'deki deneme tanıtımı da kapalıdır
- Deneme Android'de sınanmadı
- Teklif kodları yalnız iOS'ta kullanılır

**Bildirimler**
- Pazarlama ve yaşam döngüsü bildirimleri sunucuda bir anahtarla açılır; varsayılan kapalıdır ve şu anki değeri doğrulanmadı
- Günlük özet bildiriminin sunucu görevi durdurulmuş durumda
- iOS aynı anda en çok 64 yerel bildirim tutar; ilaç, döngü ve gebelik hatırlatmaları bu sınırı paylaşır

**Acil durum**
- Düşme algılama yalnız uygulama açıkken çalışır ve her düşmeyi yakalamayı garanti etmez
- SOS'ta konum yalnız uygulama açıkken ve izin önceden verilmişse eklenir
- Acil kişi eşleşme isteği sunucuda bir anahtarla açılır. Yeni sürüm mağazada yayımlanmadan ve avukat onayı gelmeden açılmayacak; şu anki değeri doğrulanmadı
- Eşleşmede telefon numarası doğrulanmış değildir. Aynı numarayı çok sayıda hesapta kullanan biri sınırlı bir bilgi çıkarabilir; kötü niyetli hesaplarla bir kişinin istek kutusu geçici olarak doldurulabilir (istek kaybolmaz, gecikir)
- Gebelik haberlerini SMS ile alan ama Premuri hesabı bağlı olmayan kişinin bu haberlerden kendi çıkma yolu yoktur
- Kişisel "Unutursam haber ver" merdiveninde arama yapılmaz

**"İyiyim"**
- Saat dilimi: düğme ve hatırlatmalar telefonun o anki saatini, sunucu takibi ise kayıtlı saat dilimini kullanır. Seyahatte uygulama yeniden eşitlenene kadar ikisi farklı saatlerde işleyebilir; uyarı gösterilmez

**İlaçlar**
- Bilinçli doz reddi yalnız belirli saatli dozlarda vardır; aralıklı ve "gerektiğinde" ilaçlarda düğme yoktur. Geri alma yalnız aynı gün yapılır
- Reddedilen dozdan sonra aynı ilaç yine verilirse kayıt bir sonraki açık doza sayılır; düzeltme yolu "Geri al"dır
- "Stoku yenile" düğmesi hasta için izne bağlıdır, ama doz kaydı stoku her durumda düşürür
- Hasta izinlerinin dosya depolama tarafı gerçek ortamda henüz elle sınanmadı

**Döngü**
- Partnere zamanlanmış haberler ("adet yaklaşıyor", "olası PMS günleri") uygulama açılmazsa son tahmine göre ve yalnız bir sonraki döngü için gider
- "Yalnız bu cihazda" modunda yapay zekâ notları saklanmaz; cihazdaki dosya açılamazsa sunucuya kendiliğinden dönülmez

**Gebelik**
- Bu sürümde yok: kullanıcının kendisine sunucudan bildirim, widget ve Siri satırı, CSV, bakım grubunda gebelik
- Kontrol takvimleri yalnız üç ülke için özeldir (Türkiye, Birleşik Krallık, Almanya); diğer ülkelerde uluslararası takvim gösterilir
- Tıbbi içeriklerin bir bölümü hekim onayından geçmemiştir; onay şartı kaldırılmıştır ve içerik "bilgilendirme amaçlıdır, doktorunuza danışın, acilde 112" uyarılarıyla sunulur
- Ruh hâli anketinin resmî çevirileri doğrulanmayı bekliyor; Türkiye için ulusal bir destek hattı listelenmiyor
- Gebelik güvenlik incelemesinde bir madde açık duruyor

**Bebek**
- Aşı hatırlatmasının saati grup sahibinin saat dilimine göre sabah 09:00'dur; alıcının saat dilimine göre değildir
- Elle eklenen aşılar, kontroller ve taramalar hatırlatma almaz
- Bebek grubunda hasta rolü, "İyiyim" ve kilit ekranı kartı yoktur
- Vardiya devri kaldırıldı

**Platform farkları**
- Android'de widget yalnız bilgi gösterir
- Siri komutları yalnız iOS'tadır; Android'de kilit ekranı kartı Hızlı Ayarlar kutucuğuyla açılır
- Apple Sağlık'a gebelik yazma yalnız iOS'tadır
- Bazı bildirim ayrıntıları (örneğin davet paylaşımının tamamlandığını anlama) Android'de ayırt edilemez

**Hata izleme**
- Hata ve çökme raporlarının hukuki dayanağı için avukat onayı bekleniyor; sunucu tarafı hata izleme ertelendi

## 11. Yazım kuralları (mutlaka uy)

**Ton:** sakin, sade, güven veren. Kullanıcıya "sen" diye hitap edilir. Abartı, ünlem ve pazarlama klişesi yok. Kısa cümleler.

**Zorunlu sınırlar:**
- Premuri tıbbi cihaz değildir; tanı koymaz, tedavi önermez, doktorun yerini tutmaz. Metinler bunu ima bile etmemeli.
- "Doktor raporu" yazma; doğru ad her zaman **"durum raporu"**.
- Yapay zekâ çıktıları için "özet hata içerebilir, doktorunla doğrula" anlamı korunmalı. "Doğru", "kesin", "güvenilir teşhis" gibi sözler yasak.
- Döngü tahminleri "tahmini"dir ve doğum kontrol yöntemi olarak sunulamaz.
- Yiyecek listesi "yiyebilirsin" demez; yalnız dikkat isteyenleri gösterir.
- Ölçümler yorumlanmaz; uygulama yalnız gösterir ve eğilimi çizer.
- Düşme algılama yalnız uygulama açıkken çalışır ve her düşmeyi yakalamayı garanti etmez.
- Premuri acil servisin yerini tutmaz; ciddi durumda yerel acil numara aranır (Türkiye ve AB'de 112, ABD'de 911).
- "Hayat kurtarır", "en iyi", "tek", "%100 güvenli", kullanıcı sayısı, puan, ödül gibi kanıtlanamayan iddialar yazma.
- Uygulama henüz App Store'da yayında değil: "Yakında App Store'da" kullan, "hemen indir" yazma.
- Türkçe karakterler eksiksiz kullanılmalı (ç, ş, ğ, ı, ö, ü, İ).

## 12. Hazır örnek cümleler (mevcut siteden)

- "Kendine de sevdiklerine de tek yerden bak."
- "Beş alan, tek uygulama."
- "İlacını aldın mı? Tek kaydırışla işaretle."
- "Günün halkası dolar, bakım ekibin görür; kimseye mesaj yazman gerekmez."
- "3 saniye basılı tut. Gerisini halka halleder."
- "Ayrı şehirlerdesiniz. Annenin bakımı tek yerde."
- "Sağlık verisi hassastır. Bunu tasarımın başına koyduk."
- "Önce ücretsiz başla, ihtiyaç büyüdükçe genişlet."

## 13. Doğrulanacaklar

Aşağıdaki noktalar kaynaklar arasında çelişiyor ya da kaynakta yeterince açık değil. Netleşene kadar metinlerde kesin bilgi gibi kullanma.

1. **Ücretsiz planda "kendi hattından SMS" düğmesi var mı?** Site (ana sayfa ve gizlilik politikası) ücretsiz planda SOS'ta kendi hattından SMS gönderilebildiğini söylüyor. Geliştirme rehberinin plan tablosu ve acil protokol bölümü ise ücretsiz planda bu düğmenin de gizli olduğunu söylüyor. Rehberin kendi içinde de bir yerde bu düğme ücretsiz planın kanalları arasında sayılıyor.
2. **Analitik ve çökme raporlama.** Sitenin ana sayfasında "analitik ya da çökme raporlama SDK'sı yoktur" yazıyor. Geliştirme rehberinde ise rızaya bağlı kullanım istatistikleri ve Sentry ile hata ve çökme raporlama var; sitenin gizlilik politikası da bu ikisini anlatıyor. Ana sayfa cümlesi güncel değil gibi görünüyor.
3. **Hata ve çökme raporlarının varsayılanı.** Rehbere göre varsayılan açık, cihaz düzeyinde kapatılabiliyor ve avukat onayı bekleniyor. Yayına bu hâliyle çıkıp çıkmayacağı kesin değil.
4. **Düşme algılama ayrıntıları.** Özellik sitede ve kısa sürümde anlatılıyor (30 saniye, yalnız uygulama açıkken); geliştirme rehberinde ayrı bir bölümü yok. Hangi rollerde ve planlarda açık olduğu kaynaklarda yazmıyor.
5. **Yayın durumu ve platform.** Kısa sürüm "henüz App Store'da yayında değil" diyor. Rehberde Android desteği kodda var, ancak Android'in mağazada yayımlanıp yayımlanmayacağı ve tarihi yazmıyor.
6. **Hedef pazar.** Rehber "Amerika ve Avrupa" diyor; site Türkçe ve KVKK metni içeriyor. Türkiye'nin birincil pazar sayılıp sayılmadığı net değil.
7. **Deneme süresi.** Rehberde planlanan süre geçiyor, ama uygulama süreyi mağazadan okuyor ve teklif mağazada henüz tanımlı olmayabilir. Metinde süre yazılmamalı; denemenin yayında olup olmadığı doğrulanmalı.
8. **Gebelik alanında taslak içeriklerin görünürlüğü.** Hekim onayı şartı kaldırıldı. Ruh hâli anketi (çevirileri yer tutucu), destek hatları listesi ve yiyecek listesi gibi "taslak" işaretli içeriklerin mağaza sürümünde görünüp görünmediği rehberde çelişkili okunuyor.
9. **Sunucu anahtarları.** Pazarlama ve yaşam döngüsü bildirimleri ile acil kişi eşleşme isteğinin canlıda açık mı kapalı mı olduğu doğrulanmadı.
10. **Günlük özet.** Sunucudaki günlük özet görevi durdurulmuş. Kullanıcıya bugün bir günlük özet bildirimi gidip gitmediği (cihazda kurulan gün raporu dahil) net değil.
11. **Sosyal giriş.** Apple ve Google ile girişin canlıda çalışır durumda olup olmadığı rehberde "kullanıcının yapacakları" arasında duruyor.
12. **Ayrıntısı kaynakta olmayan ekranlar.** Nefes egzersizi, konum ekranı, veri saklama ekranı, erişilebilirlik ayarları ve acil numara ayarı rehberde yalnız ad olarak geçiyor; ne yaptıkları anlatılmıyor.
13. **Acil tıbbi kart alanlarının tam listesi ve paylaşım sınırı.** Rehberde kartın altı zorunlu alanı olduğu ve etkin paylaşım sayısının sınırlı olduğu geçiyor, ama alanların tam listesi yazmıyor.
14. **Ölçüm türlerinin tam listesi.** Kaynaklarda tansiyon, nabız, şeker, kilo örnek olarak geçiyor; tam liste yazmıyor.
15. **Bebek takvimindeki yedi ülke.** Rehber yedi ülkenin birlikte yayında olduğunu söylüyor, ama ülkelerin adlarını tek tek saymıyor.
16. **Ek yapay zekâ paketi ve Plus'ta gebelik yapay zekâsı.** Rehbere göre ek paket ücretsiz planda gebelik yapay zekâsını açmaz, Plus'ta aylık hak bitince geçerlidir. Döngü yapay zekâsını hiçbir durumda açmaz. Metin yazarken bu ayrım karışmamalı.
17. **Hata izleme ve iş ortaklığı sağlayıcıları.** Sentry ve GoMarketMe rehberde geçiyor; sitedeki alt işleyici listesinin bunları güncel biçimde içerip içermediği kontrol edilmeli.
