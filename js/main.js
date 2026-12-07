// Giriş noktası: modülleri bağlar ve oyunu başlatır
import { themeId, applyTheme } from "./theme.js";
import { applyStatic } from "./i18n.js";
import { Sfx, probeFilePacks } from "./audio.js";
import * as progress from "./progress.js";
import * as ui from "./ui.js";
import * as game from "./game.js";
import * as tutorial from "./tutorial.js";
import * as menu from "./menu.js";
import { isNative, initNative } from "./native.js";

applyStatic();
applyTheme(themeId);
ui.init();
tutorial.init();
game.init();
menu.init();
initNative();
probeFilePacks(ui.renderSoundList);
// Tarayıcılar sesi ancak ilk dokunuştan sonra açar: ilk dokunuşta ses motoru (ve menü müziği) başlar.
// Android uygulamasında WebView dokunuş beklemez (Capacitor izin veriyor): müzik açılışta başlar.
const unlockAudio = () => { Sfx.init(); removeEventListener("pointerdown", unlockAudio, true); };
addEventListener("pointerdown", unlockAudio, true);
if (isNative) Sfx.init();
progress.noteTheme(themeId);
// Eski rekorlara göre hak edilmiş rozetleri sessizce ver
progress.checkBadges({ score: +localStorage.getItem("kk_best") || 0, usedUndo: true }, true);
if (!localStorage.getItem("kk_tut_done")) tutorial.openTutorial();

// Otomatik testler için kanca (yalnızca ?debug ile)
if (location.search.includes("debug")) {
  window.__kk = Object.defineProperties({ game, progress, menu }, {
    ...Object.getOwnPropertyDescriptors(game.debug),
    buffers: { get: () => Object.keys(Sfx.buffers).length },
    stats: { get: () => progress.stats },
    badges: { get: () => progress.badges },
  });
}

// Android uygulamasında dosyalar zaten pakette: service worker gerekmez
if ("serviceWorker" in navigator && location.protocol !== "file:" && !isNative) {
  // Yeni sürüm kurulup devreye girince sayfayı bir kez yenile: güncelleme tek açılışta görünür.
  // İlk kurulumda (önceden denetleyen yokken) yenileme yapılmaz.
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || reloaded) return;
    reloaded = true;
    game.saveNow();
    location.reload();
  });
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").then(reg => {
      // Uygulama arka plandan öne gelince de güncelleme denetle
      document.addEventListener("visibilitychange", () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => {});
  });
}
