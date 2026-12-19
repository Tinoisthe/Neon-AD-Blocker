// Redesign of the Dashboard, Blocking and Privacy pages. It only decorates what admin.js already built:
// every setting keeps its id and its handler. Uses $, store and settings from admin.js. Styles: admin.html, "Redesign".
(() => {
  const main = document.querySelector("main");
  if (!main) return;
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const h = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
  const labelOf = id => ($(id)?.closest("label")?.textContent || id).trim();
  const short = text => text.split(/\s*[:(]/)[0].trim();
  const isRow = p => p.matches("p") && p.querySelector(":scope > label > input[type=checkbox]");

  // Remember each card by its name before anything is added to its heading.
  const byName = {};
  for (const c of main.children) { const t = c.querySelector("h2"); if (t) byName[c.dataset.name = t.textContent] = c; }

  // A one-line explanation under each card heading.
  const HINTS = {
    "General": "The main switch and how aggressive blocking is.",
    "Website categories": "Block whole kinds of websites. Anything switched off stays allowed.",
    "Services": "Block services that watch, track or interrupt you in the background.",
    "Content": "Block types of page content to save data and cut clutter.",
    "Focus mode": "Block the distracting sites you list below while you work.",
    "Privacy and tracking": "Stop sites following you around the web.",
    "Privacy and safety tools": "Extra protection inside the pages you visit.",
    "Network security": "Stricter rules for connections. Some of these can break sites."
  };
  for (const [name, text] of Object.entries(HINTS)) byName[name]?.querySelector("h2").after(h("div", "cardhint", text));

  // Short switches become tiles you can scan at a glance; long ones stay as rows.
  for (const name of ["Website categories", "Services", "Content", "More block lists"]) {
    const c = byName[name];
    const rows = c ? $$(":scope > p", c).filter(isRow) : [];
    if (!rows.length) continue;
    const grid = h("div", "tilegrid");
    rows[0].before(grid);
    grid.append(...rows);
    for (const p of rows) p.classList.add("tile");
  }
  for (const page of ["Blocking", "Privacy"]) {
    for (const c of main.children) {
      if (c.dataset.page !== page) continue;
      for (const p of $$(":scope > p", c)) if (isRow(p)) p.classList.add("row");
    }
  }

  // "3 of 12 on" badge on every card that has switches.
  const badges = [];
  for (const c of main.children) {
    if (!["Blocking", "Privacy"].includes(c.dataset.page)) continue;
    const ids = $$("input[type=checkbox]", c).map(b => b.id).filter(Boolean);
    if (!ids.length) continue;
    const badge = h("span", "cnt");
    c.querySelector("h2").append(badge);
    badges.push([badge, ids]);
  }

  // Add a new full-width card at the top of a page.
  const wide = (page, name, cls) => {
    const sec = h("section", cls);
    sec.dataset.page = page; sec.dataset.wide = "1"; sec.dataset.name = name;
    sec.hidden = document.body.dataset.page !== page;
    const title = h("h2", "sr"); title.textContent = name;
    sec.append(title);
    const first = [...main.children].find(c => c.dataset.page === page);
    first ? first.before(sec) : main.append(sec);
    return sec;
  };

  const ring = (cls = "") => {
    const r = h("div", "ring " + cls), inner = h("div", "in"), b = h("b"), small = h("small");
    inner.append(b, small); r.append(inner);
    return { r, b, small, set: (pct, cap) => { r.style.setProperty("--p", pct); b.textContent = pct + "%"; small.textContent = cap; } };
  };

  // ---- Dashboard: status banner ----
  const KEY = ["enabled", "smartBlock", "trackers", "stripParams", "https", "gpc", "noCookies", "noPing", "dnt", "noLocation", "noMiners", "listPhish", "listMalware", "listAds", "listMiners"];
  const hero = wide("Dashboard", "Status", "hero-card");
  const heroRing = ring();
  heroRing.r.title = "How many of the main protection switches are on";
  const heroTitle = h("div", "herotitle"), heroDot = h("span", "dot"), heroText = h("span");
  heroTitle.append(heroDot, heroText);
  const heroSub = h("div", "herosub");
  const stat = label => { const d = h("div"), b = h("b"); d.append(b, label); return [d, b]; };
  const [sBlocked, nBlocked] = stat("blocked today"), [sTabs, nTabs] = stat("new tabs seen"), [sUnsafe, nUnsafe] = stat("unsafe domains listed");
  const stats = h("div", "herostats", sBlocked, sTabs, sUnsafe);
  const heroBody = h("div", "herotext", heroTitle, heroSub, stats);
  const power = h("button", "primary"), upd = h("button", "", "Update block lists"), live = h("button", "", "Open live view");
  power.onclick = () => $("quickPower").click();
  upd.onclick = () => $("quickUpdate").click();
  live.onclick = () => $("quickLive").click();
  hero.append(h("div", "hero", heroRing.r, heroBody, h("div", "heroact", power, upd, live)));
  byName["Quick controls"]?.classList.add("qc"); // its three buttons now live in the banner

  // ---- Blocking: overview ----
  const over = wide("Blocking", "Blocking overview");
  const OV = [["Block lists", "More block lists"], ["Site categories", "Website categories"], ["Services", "Services"], ["Content", "Content"]];
  const ovTiles = OV.map(([label, card]) => {
    const t = h("div", "ostat"), b = h("b"), meter = h("div", "meter"), fill = h("i");
    meter.append(fill); t.append(b, label, meter);
    return { t, b, fill, card };
  });
  over.append(h("div", "ostats", ...ovTiles.map(x => x.t)));

  // ---- Privacy: check with one-click fixes ----
  const RECS = ["trackers", "stripParams", "https", "gpc", "dnt", "noCookies", "noPing", "noLocation", "noMiners", "prFinger"].filter(id => $(id));
  const pc = wide("Privacy", "Privacy check");
  const pcRing = ring("sm");
  const pcTitle = h("div", "herotitle"), pcSub = h("div", "herosub");
  const pcAll = h("button", "primary", "Turn on all");
  const todo = h("div", "todo");
  pc.append(h("div", "hero", pcRing.r, h("div", "herotext", pcTitle, pcSub), h("div", "heroact", pcAll)), todo);
  pcAll.onclick = async () => {
    const s = await settings();
    await store.set(Object.fromEntries(RECS.filter(id => !s[id]).map(id => [id, true])));
    say("Recommended privacy switches are on. Reload open pages.");
  };

  // ---- Dashboard: active switches as chips, profiles with descriptions ----
  const chips = h("div", "chips");
  $("active")?.after(chips);
  const PROFILE_TEXT = { recommended: "Core blocking, tag removal and HTTPS upgrades.", privacy: "Everything that limits tracking.", reading: "Calmer pages with less motion and clutter." };
  for (const b of $$("[data-profile]")) b.dataset.desc = PROFILE_TEXT[b.dataset.profile] || "";

  // ---- Keep the numbers current ----
  async function refresh() {
    const s = await settings();
    const { stats: st = {}, unsafeCount = 0 } = await store.get(["stats", "unsafeCount"]);
    const today = st[new Date().toLocaleDateString("en-CA")] || { blocked: 0, tabs: 0 };

    const ids = KEY.filter(id => $(id)), on = ids.filter(id => s[id]).length;
    const pct = ids.length ? Math.round(on / ids.length * 100) : 0;
    heroRing.set(pct, "protected");
    hero.classList.toggle("off", !s.enabled);
    heroText.textContent = s.enabled ? "Blocking is on" : "Blocking is off";
    heroSub.textContent = !s.enabled ? "Nothing is being blocked right now." : pct === 100 ? "Every main protection switch is on."
      : `${on} of ${ids.length} main protection switches are on. See Privacy and Blocking to turn on more.`;
    nBlocked.textContent = today.blocked.toLocaleString(); nTabs.textContent = today.tabs.toLocaleString(); nUnsafe.textContent = unsafeCount.toLocaleString();
    power.textContent = s.enabled ? "Turn blocking off" : "Turn blocking on";

    for (const [badge, list] of badges) {
      const n = list.filter(id => s[id]).length;
      badge.textContent = `${n} of ${list.length} on`;
      badge.className = "cnt" + (n === list.length ? " all" : n ? " some" : "");
    }

    for (const o of ovTiles) {
      const c = byName[o.card];
      const list = c ? $$("input[type=checkbox]", c).map(b => b.id).filter(Boolean) : [], n = list.filter(id => s[id]).length;
      o.b.textContent = `${n} of ${list.length}`;
      o.fill.style.width = list.length ? `${n / list.length * 100}%` : "0";
    }

    const missing = RECS.filter(id => !s[id]);
    pcRing.set(RECS.length ? Math.round((RECS.length - missing.length) / RECS.length * 100) : 0, "private");
    pcTitle.textContent = missing.length ? "Room to tighten up" : "Your privacy settings look strong";
    pcSub.textContent = missing.length ? `${missing.length} recommended ${missing.length === 1 ? "switch is" : "switches are"} off. Switches that can break sites are never included.`
      : "All recommended privacy switches are on.";
    pcAll.hidden = !missing.length;
    todo.replaceChildren(...missing.map(id => {
      const b = h("button", "", "Turn on");
      b.onclick = () => store.set({ [id]: true });
      const name = h("span", "", short(labelOf(id)));
      name.title = labelOf(id);
      return h("div", "", name, b);
    }));

    const labels = $$("input[type=checkbox]").filter(b => s[b.id] && b.closest("main")).map(b => [short(labelOf(b.id)), labelOf(b.id)]);
    const seen = new Set(), uniq = labels.filter(([t]) => t && !seen.has(t) && seen.add(t));
    chips.replaceChildren(...(uniq.length ? uniq.slice(0, 40).map(([t, full]) => Object.assign(h("span", "", t), { title: full })) : [h("small", "", "None.")]),
      ...(uniq.length > 40 ? [h("small", "", `+${uniq.length - 40} more`)] : []));
  }
  let timer;
  const soon = () => { clearTimeout(timer); timer = setTimeout(refresh, 80); };
  chrome.storage.onChanged.addListener((c, area) => area === "local" && soon());
  main.addEventListener("change", soon);
  refresh();
  setTimeout(refresh, 700);
})();
