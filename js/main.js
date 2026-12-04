// Giriş noktası: modülleri bağlar ve oyunu başlatır
import { themeId, applyTheme } from "./theme.js";
import { Sfx, probeFilePacks } from "./audio.js";
import * as progress from "./progress.js";
import * as ui from "./ui.js";
import * as game from "./game.js";
import * as tutorial from "./tutorial.js";

applyTheme(themeId);
ui.init();
tutorial.init();
game.init();
probeFilePacks(ui.renderSoundList);
progress.noteTheme(themeId);
// Eski rekorlara göre hak edilmiş rozetleri sessizce ver
progress.checkBadges({ score: +localStorage.getItem("kk_best") || 0, usedUndo: true }, true);
if (!localStorage.getItem("kk_tut_done")) tutorial.openTutorial();

// Otomatik testler için kanca (yalnızca ?debug ile)
if (location.search.includes("debug")) {
  window.__kk = Object.defineProperties({ game, progress }, {
    ...Object.getOwnPropertyDescriptors(game.debug),
    buffers: { get: () => Object.keys(Sfx.buffers).length },
    stats: { get: () => progress.stats },
    badges: { get: () => progress.badges },
  });
}

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
