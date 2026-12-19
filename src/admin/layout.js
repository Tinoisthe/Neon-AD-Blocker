// Layout switcher (Dashboard > Layout): changes how the whole app is arranged, not its colours.
// Uses $ from admin.js. The styles are in admin.html under "App layouts".
(() => {
  const box = (...r) => r.map(([x, y, w, h, o = 1]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="currentColor" opacity="${o}"/>`).join("");
  const cards = (x0, y0, cols, w, rows = 2) => Array.from({ length: cols * rows }, (_, i) => [x0 + (i % cols) * (w + 3), y0 + Math.floor(i / cols) * 22, w, 19, .3]);
  const LAYOUTS = [
    ["classic", "Classic", "Menu on the left, cards in two columns (what you have now).",
      [[2, 2, 16, 60], ...cards(22, 4, 2, 34)]],
    ["topbar", "Top bar", "Brand, tabs and search on one top bar, cards in three columns.",
      [[2, 2, 92, 8], ...cards(3, 14, 3, 28, 2)]],
    ["rail", "Icon rail", "A thin icon menu that opens when you point at it, and three wide columns.",
      [[2, 2, 6, 60], ...cards(12, 4, 3, 24, 2)]],
    ["sheet", "Settings sheet", "One centred column, heading on the left of each card.",
      [[2, 2, 16, 60], ...[0, 1, 2].flatMap(i => [[24, 6 + i * 19, 14, 4], [42, 6 + i * 19, 50, 14, .3]])]],
    ["dock", "Dock", "A floating menu pill at the bottom, cards in an even grid.",
      [...cards(3, 4, 3, 28, 2), [26, 54, 44, 7, 1]]]
  ];
  const thumb = shapes => `<svg viewBox="0 0 96 64" aria-hidden="true"><rect x="0.5" y="0.5" width="95" height="63" rx="5" fill="none" stroke="currentColor" opacity=".35"/>${box(...shapes)}</svg>`;
  const pick = $("layoutPick"), valid = id => LAYOUTS.some(l => l[0] === id);
  let saved; try { saved = localStorage.appLayout; } catch {}
  const set = id => {
    if (!valid(id)) id = "classic";
    document.body.dataset.layout = id;
    for (const b of pick.children) b.setAttribute("aria-pressed", String(b.dataset.layout === id));
    try { localStorage.appLayout = id; } catch {}
  };
  pick.replaceChildren(...LAYOUTS.map(([id, name, tip, shapes]) => {
    const b = document.createElement("button");
    b.className = "lay";
    b.innerHTML = thumb(shapes) + "<b></b><small></small>";
    b.querySelector("b").textContent = name;
    b.querySelector("small").textContent = tip;
    b.dataset.layout = id;
    b.onclick = () => set(id);
    return b;
  }));
  // The icon-only menus need a tooltip for each tab.
  for (const b of document.querySelectorAll("nav button[data-tab]")) b.title = b.dataset.tab;
  set(saved);
})();
