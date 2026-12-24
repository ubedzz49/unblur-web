// Runs before paint so there's no flash of the wrong look or layout: restores the colour and
// font theme last applied on this device, and the density/content-width prefs.
function buildThemeInit() {
  return `
(function () {
  try {
    var root = document.documentElement;
    // the look (lib/looks.ts) saved on this device, so a page never flashes the wrong colours
    var look = JSON.parse(localStorage.getItem("unblur:look") || "null");
    if (look && look.theme) root.setAttribute("data-theme", look.theme);
    if (look && look.font) root.setAttribute("data-font", look.font);
    var layoutPrefs = localStorage.getItem("unblur:layout-prefs");
    if (layoutPrefs) {
      var prefs = JSON.parse(layoutPrefs);
      root.setAttribute("data-density", prefs.density === "compact" ? "compact" : "comfortable");
      root.setAttribute("data-content-width", prefs.contentWidth === "wide" ? "wide" : "normal");
    }
  } catch (e) {}
})();
`;
}

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: buildThemeInit() }} />;
}
