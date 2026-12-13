// Solvr: the theme the user chose, put on <html> before the first paint (D-111). A separate file, not an inline
// script: the CSP of the app allows scripts only from its own files. Same key and values as src/theme/theme.ts.
(function () {
  try {
    var choice = window.localStorage.getItem("solvr-theme");
    if (choice === "light" || choice === "dark") document.documentElement.setAttribute("data-theme", choice);
  } catch (e) {
    // no storage: «as in the system»
  }
})();
