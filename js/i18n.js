// Dil desteği: Türkçe ve İngilizce. t("anahtar", { değişken }) metni seçili dilde döndürür.
// HTML'deki sabit metinler data-i18n (içerik) ve data-i18n-title (ipucu) öznitelikleriyle çevrilir.

export const LANGS = { tr: "Türkçe", en: "English" };

const saved = localStorage.getItem("kk_lang");
export const lang = LANGS[saved] ? saved : (navigator.language || "").toLowerCase().startsWith("tr") ? "tr" : "en";
export const locale = lang === "tr" ? "tr-TR" : "en-US";

// Dil değişince sayfa yeniden yüklenir (oyun önce kaydedilir): tüm metinler tek yerden, tutarlı yenilenir
export function setLang(l) {
  if (!LANGS[l] || l === lang) return false;
  localStorage.setItem("kk_lang", l);
  return true;
}

const D = {
  tr: {
    // Genel / üst çubuk
    "hdr.back": "Geri", "hdr.stats": "İstatistikler ve rozetler", "hdr.undo": "Geri al (Ctrl+Z)", "hdr.sound": "Ses",
    "hdr.restart": "Yeniden başla", "hdr.settings": "Ayarlar",
    // Ana menü
    "mode.adventure": "Macera", "mode.classic": "Klasik", "mode.daily": "Günlük", "mode.timed": "Süreli",
    "home.advNew": "Görevleri bitir, resimleri tamamla", "home.advProg": "Bölüm {n} · ⭐ {s}/{max}",
    "home.classic": "En iyi: {best} · 3 geri alma", "home.timed": "En iyi: {best} · 90 saniye",
    "home.dailyDone": "✅ Bugün bitti · 🔥 {n} gün", "home.dailyNew": "Herkes aynı bulmacayı oynar",
    // Harita
    "map.title": "Macera", "map.picDone": "🖼️ {name} tamamlandı!", "map.picProg": "Resim: %{p}",
    "pic.0": "Roket", "pic.1": "Balon", "pic.2": "Fener", "pic.3": "Yelkenli", "pic.4": "Ağaç", "pic.5": "Kale",
    // Oyun bilgisi
    "info.daily": "Günlük #{n} · {date}", "info.streak": " · 🔥 {n} gün", "info.noUndo": " · geri alma yok",
    "info.adv": "Bölüm {n} · {m} hamle kaldı", "info.level": "Seviye {n}", "info.timerHint": " · ilk parçayla başlar",
    "goal.score": "puan", "goal.lines": "hat", "goal.d": "elmas", "goal.s": "yıldız", "goal.h": "kalp", "goal.r": "kaya",
    // Açılır yazılar
    "pop.undo": "Geri alındı", "pop.combo": "Kombo x{n}", "pop.sec": "+{n} sn", "pop.clean": "Tahta Temiz! +{n}",
    "pop.level": "Seviye {n}!", "pop.w2": "Güzel!", "pop.w3": "Harika!", "pop.w4": "Muhteşem!", "pop.w5": "Efsane!",
    // Oyun sonu
    "over.title": "Oyun Bitti", "over.score": "Skorun", "over.advWin": "Bölüm {n} Tamam!", "over.outOfMoves": "Hamle Bitti",
    "over.noSpace": "Yer Kalmadı", "over.daily": "Günlük #{n} Bitti", "over.timeUp": "Süre Doldu!", "over.noMoves": "Hamle Kalmadı",
    "over.picture": "🖼️ Resim tamamlandı: {name}!", "over.dailyBest": "Bugünün rekoru!", "over.newBest": "Yeni rekor!",
    "over.next": "Sonraki Bölüm ▶", "over.again": "Tekrar Oyna", "over.retry": "Tekrar Dene", "over.share": "Paylaş",
    "over.undo": "Son hamleyi geri al", "over.menu": "Menüye dön",
    "over.dailyRes": "Bugünün en iyisi: <b>{best}</b> · 🔥 Seri: <b>{st} gün</b><br>Yeni bulmaca: <b>{t}</b>",
    "over.movesLeft": "Kalan hamle: <b>{n}</b>", "over.goal": "Görev: <b>{g}</b>",
    "over.timedRes": "En iyi süreli skor: <b>{best}</b> · Seviye <b>{lv}</b>",
    // Paylaşım
    "share.text": "Block Bloom Günlük #{day}: {score} puan", "share.streak": " · 🔥 {n} günlük seri",
    "share.copied": "Panoya kopyalandı!", "share.fail": "Kopyalanamadı",
    // İstatistikler
    "stats.title": "İstatistikler", "stats.badges": "Rozetler", "stats.ok": "Tamam", "stats.reset": "İstatistikleri sıfırla",
    "stats.resetQ": "İstatistikler ve rozetler silinsin mi? Rekorların, kayıtlı oyunların ve kullandığın temalar kalır.",
    "st.games": "Bitirilen oyun", "st.bestC": "En iyi skor (klasik)", "st.bestT": "En iyi skor (süreli)", "st.avg": "Ortalama skor",
    "st.lines": "Silinen hat", "st.combo": "En uzun kombo", "st.multi": "Tek hamlede en çok hat", "st.clears": "Tahta temizleme",
    "st.blocks": "Yerleştirilen blok", "st.days": "Günlük oynanan gün", "st.streak": "En uzun günlük seri", "st.days.v": "{n} gün",
    "st.timed": "Süreli oyun",
    // Bildirimler
    "toast.badge": "Yeni rozet", "toast.theme": "Yeni tema açıldı",
    // Ayarlar
    "set.title": "Ayarlar", "set.lang": "Dil", "set.theme": "Tema", "set.sound": "Ses Paketi", "set.other": "Diğer",
    "set.music": "Menü müziği", "set.musicD": "Ana menüde sakin bir melodi",
    "set.vibe": "Titreşim", "set.vibeD": "Yerleştirme, silme ve oyun sonunda hafif titreşim",
    "set.howto": "Nasıl oynanır?", "set.howtoD": "Kısa anlatımı yeniden göster", "set.app": "Uygulama", "set.ok": "Tamam",
    "set.listen": "Dinle", "set.lock": "🔒 {n} rozet", "set.lockT": "{n} rozet topladığında açılır (şu an {c})",
    "set.kenneyOk": "Gerçek kayıtlar (CC0) — {n}/{t} ses yüklendi",
    "set.kenneyNo": "Dosyalar bulunamadı — README'deki adımlarla sounds/kenney klasörüne kur",
    "inst.prompt": "Ana ekrana ekle, çevrimdışı da oyna.", "inst.btn": "Uygulamayı Yükle",
    "inst.ios": "Yüklemek için Safari'de <b>Paylaş</b> düğmesine, ardından <b>Ana Ekrana Ekle</b>'ye dokun.",
    "inst.other": "Tarayıcı menüsünden \"Ana ekrana ekle\" / \"Uygulamayı yükle\" seçeneğini kullan.",
    // Temalar ve ses paketleri
    "theme.gece": "Gece", "theme.seker": "Şeker", "theme.orman": "Orman", "theme.neon": "Neon", "theme.retro": "Retro",
    "snd.klasik": "Klasik", "sndD.klasik": "Yumuşak tıklar ve parlak arpejler",
    "snd.retro": "Retro 8-bit", "sndD.retro": "Kare dalga, atari salonu havası",
    "snd.marimba": "Marimba", "sndD.marimba": "Ahşap vurmalı, sıcak ve sakin",
    "snd.kristal": "Kristal", "sndD.kristal": "Cam çanlar, uzun parıltılı yankı",
    "snd.kenney": "Kenney Arayüz Sesleri", "sndD.kenney": "Gerçek kayıtlar (CC0)",
    // Öğretici
    "tut.skip": "Atla", "tut.next": "İleri", "tut.start": "Başla", "tut.hold": "parçayı tut", "tut.great": "Harika!",
    "tut.t0": "Sürükle ve bırak", "tut.x0": "Alttaki parçalardan birini tutup tahtaya sürükle. Parçalar döndürülemez, göründüğü gibi yerleşir.",
    "tut.t1": "Satırı ya da sütunu doldur", "tut.x1": "Dolan satır ve sütunlar patlar, puan kazanırsın. Aynı anda birden fazla hat silersen puan katlanır.",
    "tut.t2": "Kombo yap, yer açık tut", "tut.x2": "Üst üste silmeler kombo yapar. Hiçbir parça sığmayınca oyun biter. Süreli modda her silme sana zaman kazandırır.",
    // Rozetler
    "b.ilk_adim": "İlk Adım", "bd.ilk_adim": "İlk oyununu bitir",
    "b.ilk_hat": "Patlat!", "bd.ilk_hat": "İlk hattını sil",
    "b.ikili": "Çift Vuruş", "bd.ikili": "Tek hamlede 2 hat sil",
    "b.dortlu": "Dörtlü Patlama", "bd.dortlu": "Tek hamlede 4 hat sil",
    "b.temiz": "Tertemiz", "bd.temiz": "Tahtayı tamamen temizle",
    "b.kombo5": "Kombo Ustası", "bd.kombo5": "x5 komboya ulaş",
    "b.kombo10": "Durdurulamaz", "bd.kombo10": "x10 komboya ulaş",
    "b.skor1k": "Binlik", "bd.skor1k": "Bir oyunda 1.000 puan",
    "b.skor3k": "Üç Bin", "bd.skor3k": "Bir oyunda 3.000 puan",
    "b.skor10k": "On Bin", "bd.skor10k": "Bir oyunda 10.000 puan",
    "b.saf": "Saf Oyun", "bd.saf": "Klasikte geri almadan 1.000 puan",
    "b.hizli": "Hızlı Eller", "bd.hizli": "Süreli modda 500 puan",
    "b.zaman": "Zamana Karşı", "bd.zaman": "Süreli modda 1.500 puan",
    "b.hat100": "Yüz Hat", "bd.hat100": "Toplam 100 hat sil",
    "b.hat1000": "Bin Hat", "bd.hat1000": "Toplam 1.000 hat sil",
    "b.oyun25": "Müdavim", "bd.oyun25": "25 oyun bitir",
    "b.gunluk1": "Günün Oyuncusu", "bd.gunluk1": "İlk günlük bulmacanı bitir",
    "b.seri3": "Üç Gün", "bd.seri3": "3 günlük seri yap",
    "b.seri7": "Bir Hafta", "bd.seri7": "7 günlük seri yap",
    "b.macera1": "Yola Çık", "bd.macera1": "İlk macera bölümünü bitir",
    "b.resim1": "İlk Resim", "bd.resim1": "Macerada bir resmi tamamla",
    "b.yildiz45": "Yıldız Avcısı", "bd.yildiz45": "Macerada 45 yıldız topla",
    "b.macera_tum": "Macera Ustası", "bd.macera_tum": "{n} bölümün hepsini bitir",
    "b.kasif": "Kâşif", "bd.kasif": "5 temanın hepsini dene",
  },
  en: {
    "hdr.back": "Back", "hdr.stats": "Stats and badges", "hdr.undo": "Undo (Ctrl+Z)", "hdr.sound": "Sound",
    "hdr.restart": "Restart", "hdr.settings": "Settings",
    "mode.adventure": "Adventure", "mode.classic": "Classic", "mode.daily": "Daily", "mode.timed": "Timed",
    "home.advNew": "Complete quests, reveal pictures", "home.advProg": "Level {n} · ⭐ {s}/{max}",
    "home.classic": "Best: {best} · 3 undos", "home.timed": "Best: {best} · 90 seconds",
    "home.dailyDone": "✅ Done today · 🔥 {n} days", "home.dailyNew": "Everyone plays the same puzzle",
    "map.title": "Adventure", "map.picDone": "🖼️ {name} complete!", "map.picProg": "Picture: {p}%",
    "pic.0": "Rocket", "pic.1": "Balloon", "pic.2": "Lighthouse", "pic.3": "Sailboat", "pic.4": "Tree", "pic.5": "Castle",
    "info.daily": "Daily #{n} · {date}", "info.streak": " · 🔥 {n} days", "info.noUndo": " · no undo",
    "info.adv": "Level {n} · {m} moves left", "info.level": "Level {n}", "info.timerHint": " · starts with your first piece",
    "goal.score": "points", "goal.lines": "lines", "goal.d": "diamonds", "goal.s": "stars", "goal.h": "hearts", "goal.r": "rocks",
    "pop.undo": "Undone", "pop.combo": "Combo x{n}", "pop.sec": "+{n}s", "pop.clean": "Board Clear! +{n}",
    "pop.level": "Level {n}!", "pop.w2": "Nice!", "pop.w3": "Great!", "pop.w4": "Amazing!", "pop.w5": "Legendary!",
    "over.title": "Game Over", "over.score": "Your score", "over.advWin": "Level {n} Complete!", "over.outOfMoves": "Out of Moves",
    "over.noSpace": "No Space Left", "over.daily": "Daily #{n} Done", "over.timeUp": "Time's Up!", "over.noMoves": "No Moves Left",
    "over.picture": "🖼️ Picture complete: {name}!", "over.dailyBest": "Today's best!", "over.newBest": "New record!",
    "over.next": "Next Level ▶", "over.again": "Play Again", "over.retry": "Try Again", "over.share": "Share",
    "over.undo": "Undo last move", "over.menu": "Back to menu",
    "over.dailyRes": "Today's best: <b>{best}</b> · 🔥 Streak: <b>{st} days</b><br>Next puzzle: <b>{t}</b>",
    "over.movesLeft": "Moves left: <b>{n}</b>", "over.goal": "Goal: <b>{g}</b>",
    "over.timedRes": "Best timed score: <b>{best}</b> · Level <b>{lv}</b>",
    "share.text": "Block Bloom Daily #{day}: {score} points", "share.streak": " · 🔥 {n}-day streak",
    "share.copied": "Copied to clipboard!", "share.fail": "Couldn't copy",
    "stats.title": "Statistics", "stats.badges": "Badges", "stats.ok": "OK", "stats.reset": "Reset statistics",
    "stats.resetQ": "Delete statistics and badges? Your records, saved games and themes you've used are kept.",
    "st.games": "Games finished", "st.bestC": "Best score (classic)", "st.bestT": "Best score (timed)", "st.avg": "Average score",
    "st.lines": "Lines cleared", "st.combo": "Longest combo", "st.multi": "Most lines in one move", "st.clears": "Board clears",
    "st.blocks": "Blocks placed", "st.days": "Daily puzzles played", "st.streak": "Longest daily streak", "st.days.v": "{n} days",
    "st.timed": "Timed games",
    "toast.badge": "New badge", "toast.theme": "New theme unlocked",
    "set.title": "Settings", "set.lang": "Language", "set.theme": "Theme", "set.sound": "Sound Pack", "set.other": "Other",
    "set.music": "Menu music", "set.musicD": "A calm tune on the main menu",
    "set.vibe": "Vibration", "set.vibeD": "Light vibration when placing, clearing and at game over",
    "set.howto": "How to play?", "set.howtoD": "Show the short tutorial again", "set.app": "App", "set.ok": "OK",
    "set.listen": "Listen", "set.lock": "🔒 {n} badges", "set.lockT": "Unlocks at {n} badges (you have {c})",
    "set.kenneyOk": "Real recordings (CC0) — {n}/{t} sounds loaded",
    "set.kenneyNo": "Files not found — install them into sounds/kenney as described in the README",
    "inst.prompt": "Add to your home screen and play offline.", "inst.btn": "Install App",
    "inst.ios": "To install, tap <b>Share</b> in Safari, then <b>Add to Home Screen</b>.",
    "inst.other": "Use \"Add to Home screen\" / \"Install app\" in your browser menu.",
    "theme.gece": "Night", "theme.seker": "Candy", "theme.orman": "Forest", "theme.neon": "Neon", "theme.retro": "Retro",
    "snd.klasik": "Classic", "sndD.klasik": "Soft clicks and bright arpeggios",
    "snd.retro": "Retro 8-bit", "sndD.retro": "Square waves, arcade vibes",
    "snd.marimba": "Marimba", "sndD.marimba": "Wooden percussion, warm and calm",
    "snd.kristal": "Crystal", "sndD.kristal": "Glass bells with a long shimmering echo",
    "snd.kenney": "Kenney Interface Sounds", "sndD.kenney": "Real recordings (CC0)",
    "tut.skip": "Skip", "tut.next": "Next", "tut.start": "Start", "tut.hold": "hold a piece", "tut.great": "Great!",
    "tut.t0": "Drag and drop", "tut.x0": "Grab one of the pieces below and drag it onto the board. Pieces can't be rotated; they fit as shown.",
    "tut.t1": "Fill a row or column", "tut.x1": "Full rows and columns pop and earn points. Clear several lines at once to multiply your score.",
    "tut.t2": "Make combos, keep space free", "tut.x2": "Back-to-back clears build combos. The game ends when no piece fits. In Timed mode every clear buys you time.",
    "b.ilk_adim": "First Step", "bd.ilk_adim": "Finish your first game",
    "b.ilk_hat": "Pop!", "bd.ilk_hat": "Clear your first line",
    "b.ikili": "Double Hit", "bd.ikili": "Clear 2 lines in one move",
    "b.dortlu": "Quad Blast", "bd.dortlu": "Clear 4 lines in one move",
    "b.temiz": "Spotless", "bd.temiz": "Clear the whole board",
    "b.kombo5": "Combo Master", "bd.kombo5": "Reach a x5 combo",
    "b.kombo10": "Unstoppable", "bd.kombo10": "Reach a x10 combo",
    "b.skor1k": "Grand", "bd.skor1k": "1,000 points in one game",
    "b.skor3k": "Three Grand", "bd.skor3k": "3,000 points in one game",
    "b.skor10k": "Ten Grand", "bd.skor10k": "10,000 points in one game",
    "b.saf": "Pure Play", "bd.saf": "1,000 points in Classic without undo",
    "b.hizli": "Quick Hands", "bd.hizli": "500 points in Timed mode",
    "b.zaman": "Against the Clock", "bd.zaman": "1,500 points in Timed mode",
    "b.hat100": "Hundred Lines", "bd.hat100": "Clear 100 lines in total",
    "b.hat1000": "Thousand Lines", "bd.hat1000": "Clear 1,000 lines in total",
    "b.oyun25": "Regular", "bd.oyun25": "Finish 25 games",
    "b.gunluk1": "Player of the Day", "bd.gunluk1": "Finish your first daily puzzle",
    "b.seri3": "Three Days", "bd.seri3": "Reach a 3-day streak",
    "b.seri7": "One Week", "bd.seri7": "Reach a 7-day streak",
    "b.macera1": "Set Out", "bd.macera1": "Finish your first adventure level",
    "b.resim1": "First Picture", "bd.resim1": "Complete a picture in Adventure",
    "b.yildiz45": "Star Hunter", "bd.yildiz45": "Collect 45 stars in Adventure",
    "b.macera_tum": "Adventure Master", "bd.macera_tum": "Finish all {n} levels",
    "b.kasif": "Explorer", "bd.kasif": "Try all 5 themes",
  },
};

export function t(key, vars) {
  let s = D[lang][key] ?? D.tr[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  return s;
}

// HTML'deki sabit metinleri çevir
export function applyStatic(root = document) {
  document.documentElement.lang = lang;
  root.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll("[data-i18n-title]").forEach(el => { el.title = t(el.dataset.i18nTitle); });
}

// Testler için: iki dilde aynı anahtarlar var mı?
export const _dicts = D;
