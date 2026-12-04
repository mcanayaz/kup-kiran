# Küp Kıran

Tarayıcıda çalışan blok bulmaca oyunu. `index.html` dosyasını çift tıklayıp açmak yeterli.

## Telefona kurma (PWA)
Oyun bir PWA: ana ekrana uygulama gibi eklenir, tam ekran ve çevrimdışı çalışır.
Bunun için **https** üzerinden yayınlanması gerekir (dosyayı çift tıklayınca kurulum çıkmaz).

1. Klasörü bir statik barındırmaya yükle (GitHub Pages, Netlify, Cloudflare Pages…).
   Gereken dosyalar: `index.html`, `manifest.webmanifest`, `sw.js`, `icons/`, `sounds/kenney/`.
2. Telefonda adresi aç:
   - **Android (Chrome):** Ayarlar ⚙ → *Uygulamayı Yükle*, ya da menü → *Uygulamayı yükle*.
   - **iPhone (Safari):** Paylaş → *Ana Ekrana Ekle*.

Bilgisayarda deneme: `node serve.js` → http://localhost:8080 (localhost'ta da kurulabilir).
Aynı Wi-Fi'deki telefondan oynamak için `HOST=0.0.0.0 node serve.js` (http olduğu için kurulum/çevrimdışı çalışmaz, sadece oynanır).

Güncelleme yaparken `sw.js` içindeki `VERSION` değerini artır (ör. `v2`); kurulu uygulamalar yeni dosyaları indirir.

## Temalar
Ayarlar (⚙) → Tema: Gece, Şeker, Neon, Orman, Retro.

## Ses paketleri
Ayarlar (⚙) → Ses Paketi:

| Paket | Kaynak |
|---|---|
| Klasik, Retro 8-bit, Marimba, Kristal | Kodda üretilen sentez sesler (dosya gerekmez) |
| Kenney Arayüz Sesleri | Gerçek kayıtlar, CC0 lisanslı, ayrıca indirilir |

### Kenney paketini kurma
1. https://kenney.nl/assets/interface-sounds adresine git → **Download** → "Continue without donating".
2. Zip'in içindeki `Audio` klasöründeki `.ogg` dosyalarını şu klasöre kopyala:
   `sounds/kenney/`  (ör. `sounds/kenney/select_001.ogg`)
3. Oyunu yenile. Ayarlar'da paket etkin görünür ve kaç sesin yüklendiği yazar.

Dosyası bulunmayan olaylar otomatik olarak "Klasik" sentez sese düşer.
Hangi olayın hangi dosyayı çaldığı `index.html` içinde `SOUND_PACKS.kenney.files` altında; istediğin dosya adıyla değiştirebilirsin.

## Lisanslar
- Ses efektleri: [Kenney "Interface Sounds"](https://kenney.nl/assets/interface-sounds), CC0 (kamu malı).
- Diğer tüm kod, grafik ve sentez sesler bu projeye aittir.
