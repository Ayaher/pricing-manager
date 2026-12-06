(function () {
  try {
    var stored = localStorage.getItem("bbex-theme");
    var isDark = stored
      ? stored === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches;
    if (isDark) document.documentElement.classList.add("dark");
  } catch (e) {
    /* localStorage unavailable */
  }
})();
