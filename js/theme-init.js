(function () {
  try {
    var stored = localStorage.getItem("bbex-theme");
    var isDark = stored
      ? stored === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches;
    if (isDark) document.documentElement.classList.add("dark");
    if (localStorage.getItem("bbex-values-hidden") === "true") {
      document.documentElement.classList.add("hide-values");
    }
  } catch (e) {
    /* localStorage unavailable */
  }
})();
