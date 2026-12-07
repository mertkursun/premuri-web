---
name: premuri-personal-story-rework
description: Round 13 — Kişisel Sağlık hikâyesi yeni durak sırası, İyiyim durağı ve doğruluk sınırları
metadata:
  type: project
---

Kişisel Sağlık hikâyesi 2026-12-07'de yeniden kuruldu (yine 8 durak): ilaç (1. gün, kutu + etkileşim tek durakta) · ölçüm (9) · tahlil (14) · İyiyim / "Unutursam haber ver" (16, yeni) · SOS (19) · kart (21) · randevu (24) · kapanış (30).

**Why:** Koordinatör kişisel alanı app koduyla denetledi; İyiyim ve "Unutursam haber ver" yalnız yaşayan biri için en güçlü ama anlatılmayan özellikti.

**How to apply:**
- İyiyim iddiaları: varsayılan kapalı; günde bir dokunuş bağlı acil kişilere bildirim; son saat (varsayılan 10:00) geçince önce kullanıcıya, +30 dk ilk kişi, sonra 15 dk arayla, en çok üç; kişisel alanda otomatik arama yok; bildirim her planda, SMS Plus ve Pro.
- SOS: bildirim ve e-posta her planda; SMS ve (SMS ulaşmazsa) otomatik arama Plus/Pro; konum yalnız izin zaten verilmişse; düşme algılama ana sayfadaki kadar koşullu.
- Ölçümde Apple Health = kullanıcının başlattığı içe aktarma (otomatik eşitleme iddiası yok); 7 günlük tansiyon protokolü ve durum raporu Pro.
- Fotoğraftan ilaç okumada yapay zekâ rızası koşulu app'te doğrulanmadı; metne "rızan varsa" eklenmedi.
İlgili: [[premuri-care-late-dose-stop]]
