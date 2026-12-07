// Android uygulaması (Capacitor) içinde çalışırken gereken küçük uyarlamalar.
// Web'de window.Capacitor yoktur; bu modül hiçbir şey yapmaz.
import * as menu from "./menu.js";
import * as game from "./game.js";

export const isNative = !!window.Capacitor?.isNativePlatform?.();

// Android geri tuşu: açık pencereyi kapat → oyundan menüye dön → ana menüdeyse uygulamadan çık
export function initNative() {
  if (!isNative) return;
  document.documentElement.classList.add("native");
  const App = window.Capacitor.Plugins?.App;
  if (!App) return;
  App.addListener("backButton", () => {
    const open = document.querySelector(".overlay.show");
    if (open) {
      if (open.id === "tutorial") document.getElementById("tutSkip").click();
      else if (open.id === "overlay") menu.back();
      else open.classList.remove("show");
      return;
    }
    if (document.getElementById("app").dataset.screen !== "home") { menu.back(); return; }
    game.saveNow();
    App.exitApp();
  });
  // Uygulama arka plana geçerken oyunu kaydet
  App.addListener("pause", () => game.saveNow());
}
