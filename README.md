# Block Bloom

Tarayıcıda çalışan blok bulmaca oyunu.

**Çalıştırma:** `node serve.js` → http://localhost:8080
(Kod ES modüllerine bölündüğü için `index.html` dosyasını çift tıklayarak açmak artık çalışmaz; tarayıcılar `file://` üzerinden modül yüklemez.)

## Modlar
Ana menüde kodla üretilen sakin bir müzik çalar (Ayarlar → Menü müziği ile kapatılır; ses düğmesi ve ses seviyesi de etkiler).

Açılışta renkli ana menü gelir; mod oradan seçilir, sol üstteki ← ile menüye dönülür.

- **🗺️ Macera:** 60 bölüm; her bölüm tahtada dağınık küplerle başlar, bir görev ve hamle sınırı vardır: 🎯 puana ulaş, 💥 hat sil, 💎⭐❤️ taş topla (taşlar tahtada ve tepsideki parçaların üstünde gelir; taşlı küp silinen bir hatta patlarsa toplanır, üstteki sayaç düşer), 🪨 başlangıç kayalarının hepsini kır. Kalan hamleye göre 1–3 yıldız; bölüm bitince sıradaki açılır. Her 10 bölüm bir piksel resmi (Roket, Balon, Fener, Yelkenli, Ağaç, Kale) parça parça tamamlar. Bölümler sabit tohumludur ve üretilirken bir bot tarafından çözülebilirlikleri denetlenir.
- **Klasik:** sınırsız oyun, 3 geri alma hakkı. Skor arttıkça seviye yükselir (500 / 1.500 / 3.000 / 5.000 puan) ve büyük parçalar sıklaşır.
- **📅 Günlük:** herkes aynı başlangıç tahtasını ve aynı parça sırasını alır; seri tutulur, sonuç paylaşılabilir.
- **⏱ Süreli:** 90 saniye; süre ilk parçayı alınca başlar. Silinen her hat +3 sn kazandırır. Seviye sistemi burada da geçerli.

## Proje yapısı
| Dosya | İçerik |
|---|---|
| `js/core.js` | Saf oyun mantığı: şekiller, tahta, puan, zorluk, günlük bulmaca (DOM yok, testli) |
| `js/menu.js` | Ana menü ve macera haritası |
| `js/adventure.js` | Macera ilerlemesi (yıldızlar) ve resim albümü |
| `js/game.js` | Oyun durumu, çizim, dokunma, modlar, kayıt, geri alma, kutlamalar |
| `js/theme.js` | Temalar, tema kilitleri, blok çizimi |
| `js/audio.js` | Ses motoru, ses paketleri, titreşim |
| `js/progress.js` | İstatistikler ve rozetler |
| `js/ui.js` | Ayarlar, istatistik ekranı, bildirimler, PWA kurulumu |
| `js/tutorial.js` | "Nasıl oynanır?" anlatımı |
| `js/fxlayer.js` | Tam ekran konfeti katmanı |
| `js/i18n.js` | Türkçe / İngilizce sözlük; dil Ayarlar → Dil'den seçilir (ilk açılışta cihaz dili) |
| `js/main.js` | Giriş noktası |
| `css/style.css` | Stiller |

## Testler
```
npm install          # yalnızca uçtan uca test için (puppeteer-core)
npm test             # mantık testleri (node:test); bir bot 30 macera bölümünün hepsini bitirebildiğini doğrular
npm run test:e2e     # tarayıcıda duman testi (Edge/Chrome; yol için CHROME_PATH)
```

## Telefona kurma (PWA)
Oyun bir PWA: ana ekrana uygulama gibi eklenir, tam ekran ve çevrimdışı çalışır.
Bunun için **https** üzerinden yayınlanması gerekir (dosyayı çift tıklayınca kurulum çıkmaz).

1. Klasörü bir statik barındırmaya yükle (GitHub Pages, Netlify, Cloudflare Pages…).
   Gereken dosyalar: `index.html`, `css/`, `js/`, `manifest.webmanifest`, `sw.js`, `icons/`, `sounds/kenney/`.
2. Telefonda adresi aç:
   - **Android (Chrome):** Ayarlar ⚙ → *Uygulamayı Yükle*, ya da menü → *Uygulamayı yükle*.
   - **iPhone (Safari):** Paylaş → *Ana Ekrana Ekle*.

Bilgisayarda deneme: `node serve.js` → http://localhost:8080 (localhost'ta da kurulabilir).
Aynı Wi-Fi'deki telefondan oynamak için `HOST=0.0.0.0 node serve.js` (http olduğu için kurulum/çevrimdışı çalışmaz, sadece oynanır).

Güncelleme yaparken `sw.js` içindeki `VERSION` değerini artır (ör. `v2`); kurulu uygulamalar yeni dosyaları indirir.

## Temalar
Ayarlar (⚙) → Tema. Gece baştan açıktır; diğerleri rozet topladıkça açılır:

| Tema | Gereken rozet |
|---|---|
| Şeker | 1 |
| Orman | 3 |
| Neon | 6 |
| Retro | 10 |

Bir kez kullanılan tema, istatistikler sıfırlansa bile açık kalır. Kilitler eklenmeden önce seçili olan tema da açık kalır.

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
Hangi olayın hangi dosyayı çaldığı `js/audio.js` içinde `SOUND_PACKS.kenney.files` altında; istediğin dosya adıyla değiştirebilirsin.

## Lisanslar
- Ses efektleri: [Kenney "Interface Sounds"](https://kenney.nl/assets/interface-sounds), CC0 (kamu malı).
- Diğer tüm kod, grafik ve sentez sesler bu projeye aittir.

## Android uygulaması (Capacitor)
Web kodunun aynısı Capacitor 6 ile Android uygulamasına paketlenir (`android/` klasörü). Uygulama kimliği `io.github.mcanayaz.blockbloom`.

Gerekenler: Android SDK (platform 34) ve JDK 17 (Android Studio'nun `jbr` klasöründeki yeterli).

```
npm install
npm run android:sync                 # web dosyalarını www/ altına kopyalar ve android/ projesine aktarır
cd android
set JAVA_HOME=C:\Program Files\Android\Android Studio\jbr
gradlew assembleDebug                # → android/app/build/outputs/apk/debug/app-debug.apk
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

- Web'de bir değişiklik yaptıktan sonra `npm run android:sync` ve yeniden derleme gerekir.
- Simge kaynağı `icons/icon.svg` (bloklardan çiçek). Android katmanları `assets/icon-foreground.png` ve `assets/icon-background.png`; değiştirince `npx capacitor-assets generate --android`, ardından `android/app/src/main/res/mipmap-anydpi-v26/ic_launcher*.xml` dosyalarındaki `inset` satırlarını kaldır (araç simgeyi gereksiz küçültüyor).
- Antivirüs HTTPS taraması (ör. Avast) Gradle indirmelerinde "PKIX path building failed" hatası verirse, antivirüsün kök sertifikasını eklediğin bir truststore kopyasıyla derle: `gradlew assembleDebug -Djavax.net.ssl.trustStore=<dosya> -Djavax.net.ssl.trustStorePassword=changeit`.
- Uygulamada Android geri tuşu: pencereyi kapatır → oyundan menüye döner → ana menüde uygulamadan çıkar.
- CSS eski WebView'lara (Chrome 83) uyumlu tutulur: flex `gap`, `inset`, `aspect-ratio` gibi yeni özellikler yedeksiz kullanılmamalı.
