---
name: premuri-hub-cards-visit-state
description: Round 11 kararları — hub kartlarının karakteri, izlenme durumunun yalnız bellekte tutulması, harita/bölüm geçişi
metadata:
  type: project
---

Hub alan kartları ev çatısının rengine bağlı (renkli kenar, ev biçimli ikon, cam zemin, hover/odakta kalkış); izlenme tikleri yalnız bellekte tutulur, sayfa yenilenince sıfırlanır; harita denizi "Hepsinde ortak" bölümüne yumuşak geçişle bağlanır.

**Why:** Kullanıcı (2026-12-06) kartları "düz kart" buldu, tiklerin yenilemede kalmasını istemedi, bölümün haritaya yapışık durmasını istemedi.

**How to apply:** sessionStorage/localStorage ile izlenme durumu geri getirilmez. Kartta "Sıradaki" metin etiketi yok (kullanıcı kaldırttı); sıradaki kart yalnız lamba rengi kenar/okla yanar, harita çipi kalır. Hub'ın tamamı 1485×812, 1440×780 ve 1366×768'de TR/EN ilk ekrana sığmalı (EN başlık iki satır). Kartlar başlıktan daha gürültülü olmamalı. İlgili: [[premuri-gate-and-reveals]], [[premuri-hub-world]].
