// Redesign of the remaining pages (VPN, Lists, History, Appearance, API, System, Developer) plus card icons for every page.
// Like redesign.js it only decorates what admin.js built; every id and handler stays. Uses $, store and settings from admin.js.
(() => {
  const main = document.querySelector("main");
  if (!main) return;
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const h = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
  const nameOf = c => ([...c.querySelector("h2").childNodes].find(n => n.nodeType === 3)?.textContent || "").replace(/ \(\d+\)$/, "").trim();
  const byName = {};
  for (const c of main.children) byName[nameOf(c)] = c;
  const PAGES = ["VPN", "Lists", "History", "Appearance", "API", "System", "Developer"];
  const onPages = [...main.children].filter(c => PAGES.includes(c.dataset.page));
  for (const c of onPages) c.classList.add("pg2");

  // ---- Icons (drawn with a CSS mask, so a heading rewritten by list() keeps its icon) ----
  const P = {
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    cloud: '<path d="M7 18a4 4 0 010-8 5 5 0 019.6-1A4.5 4.5 0 0117 18z"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
    server: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-5-5"/>',
    ban: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
    pause: '<circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/>',
    eyeoff: '<path d="M3 3l18 18M10.6 6.2A9.6 9.6 0 0112 6c6 0 10 6 10 6a17 17 0 01-3.2 3.8M6.5 7.5C3.8 9.3 2 12 2 12s4 7 10 7c1.6 0 3-.4 4.3-1M9.9 9.9a3 3 0 004.2 4.2"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
    bars: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
    doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/>',
    sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    palette: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 010 18z" fill="black"/>',
    type: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5"/>',
    code: '<path d="M16 18l6-6-6-6M8 6l-6 6 6 6"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    save: '<path d="M5 3h12l3 3v15H5z"/><path d="M8 3v6h8V3M8 21v-7h8v7"/>',
    pulse: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    refresh: '<path d="M20 11a8 8 0 10-2.3 5.7M20 4v7h-7"/>',
    db: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    box: '<path d="M12 3l9 5v8l-9 5-9-5V8z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
    gauge: '<path d="M4 18a9 9 0 1116 0"/><path d="M12 14l4-5"/>',
    send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3"/>',
    wrench: '<path d="M14.7 6.3a4 4 0 005 5L21 13l-8 8-4-4 8-8z"/><path d="M5 19l-2 2"/>',
    grid: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>',
    terminal: '<path d="M4 17l6-5-6-5M12 19h8"/>'
  };
  const maskUrl = d => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'>${d}</svg>`)}")`;
  const ICON_FOR = {
    // existing pages
    "Today": "bars", "Blocked, last 7 days": "bars", "Recent pop-ups": "alert", "Overview": "doc", "Active switches": "check", "Profiles": "sliders", "Layout": "layers",
    "General": "sliders", "More block lists": "list", "Website categories": "globe", "Services": "layers", "Content": "image", "Focus mode": "eyeoff",
    "Privacy and tracking": "eye", "Privacy and safety tools": "shield", "Network security": "lock", "DNS protection": "server", "Secure DNS in Chrome": "globe", "Check a password": "key",
    // VPN
    "Connection": "globe", "Free: Cloudflare WARP": "cloud", "WireGuard": "key", "Servers": "server", "Leaks and exceptions": "shield",
    // Lists
    "Test a website": "search", "Your blocked domains": "ban", "Import a block list": "upload", "Allowed pop-up sites": "check", "Paused sites": "pause", "Hidden page elements": "eyeoff", "Blocked images": "image",
    // History
    "Daily totals": "bars", "Most blocked": "ban", "Closed pop-ups": "alert", "Activity log": "clock",
    // Appearance
    "Look and reading": "type", "Hide clutter": "eyeoff", "Page behaviour": "sliders", "Your own CSS": "code",
    // API
    "Your block list addresses": "list", "Site check API": "search", "Try a site check": "flask", "Webhook": "send", "Webhook deliveries": "clock", "API options": "sliders", "Import and export": "save",
    // System
    "Health check": "pulse", "Error log": "alert", "Diagnostics": "doc", "Tools": "wrench", "Storage": "db", "Save and restore settings": "save", "Developer mode": "terminal", "Reset": "trash",
    // Developer
    "Developer options": "sliders", "Performance": "gauge", "Scheduled tasks": "clock", "Build information": "box", "Update extension": "refresh", "Block list sources": "list",
    "Dynamic rules": "layers", "Storage inspector": "db", "Rule tester": "flask", "Developer actions": "bolt"
  };
  for (const [name, key] of Object.entries(ICON_FOR)) {
    const c = byName[name];
    if (!c || !P[key]) continue;
    c.classList.add("has-ic");
    c.style.setProperty("--ic", maskUrl(P[key]));
  }
  byName["Reset"]?.classList.add("danger-zone");

  // ---- One-line explanations for cards that have none ----
  const HINTS = {
    "Servers": "Add a proxy server from your VPN provider, or run your own.",
    "Leaks and exceptions": "Prevent address leaks and choose sites that skip the VPN.",
    "Test a website": "Check whether a site would be blocked.",
    "Your blocked domains": "Sites you chose to block.",
    "Import a block list": "Paste many domains at once.",
    "Allowed pop-up sites": "Sites that are allowed to open pop-ups.",
    "Paused sites": "Blocking is switched off on these sites.",
    "Hidden page elements": "Parts of pages you hid yourself.",
    "Blocked images": "Images you chose to block.",
    "Daily totals": "How many items were blocked each day.",
    "Most blocked": "The sites blocked most often.",
    "Activity log": "A running record of what the extension did.",
    "Look and reading": "Change how websites look and read.",
    "Hide clutter": "Remove common annoyances from pages.",
    "Page behaviour": "Stop pages doing things you didn't ask for.",
    "Your own CSS": "Add your own styles to every page you visit.",
    "Try a site check": "See what your check APIs say about a site.",
    "Webhook deliveries": "Recent messages sent to your webhooks.",
    "Health check": "Run a quick self-test of the extension.",
    "Diagnostics": "Details to include when you report a problem.",
    "Tools": "Handy shortcuts for the extension itself.",
    "Storage": "What the extension keeps on this computer.",
    "Reset": "Danger zone. These actions cannot be undone.",
    "Performance": "Measure how much work blocking does.",
    "Scheduled tasks": "Timers the extension has running.",
    "Block list sources": "Where the block lists come from.",
    "Storage inspector": "Read and edit stored values. Be careful: a wrong edit can break the extension.",
    "Rule tester": "Check whether a URL would be blocked."
  };
  for (const [name, text] of Object.entries(HINTS)) {
    const c = byName[name];
    if (c && c.classList.contains("pg2")) c.querySelector("h2").after(h("div", "cardhint", text));
  }

  // ---- Switch rows, tiles and badges (same look as Blocking and Privacy) ----
  const isRow = p => p.matches("p") && p.querySelector(":scope > label > input[type=checkbox]");
  for (const name of ["Look and reading", "Hide clutter"]) {
    const c = byName[name];
    const rows = c ? $$(":scope > p", c).filter(isRow) : [];
    if (!rows.length) continue;
    const grid = h("div", "tilegrid");
    rows[0].before(grid);
    grid.append(...rows);
    for (const p of rows) p.classList.add("tile");
  }
  const badges = [];
  for (const c of onPages) {
    for (const p of $$(":scope > p", c)) if (isRow(p)) p.classList.add("row");
    const ids = $$("input[type=checkbox]", c).map(b => b.id).filter(Boolean);
    if (ids.length < 3) continue;
    const badge = h("span", "cnt");
    c.querySelector("h2").append(badge);
    badges.push([badge, ids]);
  }

  // ---- Buttons: destructive ones in red, the main action of a card in the accent colour ----
  const DANGER = /^(Clear|Remove all|Reset)/i;
  const PRIMARY = /^(Add |Save(?! to)|Run check|Check for update|Import|Ask my|Test$|Block$|Allow$|Pause$|Update now|Measure now|Load rules|Download backup)/i;
  for (const c of onPages) {
    for (const b of $$("button", c)) {
      const t = b.textContent.trim();
      if (DANGER.test(t)) b.classList.add("danger"); else if (PRIMARY.test(t)) b.classList.add("primary");
    }
  }

  // ---- Summary strips at the top of each page ----
  const wide = (page, name, cls = "") => {
    const sec = h("section", cls);
    sec.dataset.page = page; sec.dataset.wide = "1";
    sec.hidden = document.body.dataset.page !== page;
    const title = h("h2", "sr"); title.textContent = name;
    sec.append(title);
    const first = [...main.children].find(c => c.dataset.page === page);
    first ? first.before(sec) : main.append(sec);
    return sec;
  };
  const countOf = name => {
    const c = byName[name], t = c && [...c.querySelector("h2").childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join("");
    return Number(t?.match(/\((\d+)\)\s*$/)?.[1] || 0);
  };
  const switches = (name, s) => {
    const ids = byName[name] ? $$("input[type=checkbox]", byName[name]).map(b => b.id).filter(Boolean) : [];
    return [ids.filter(id => s[id]).length, ids.length];
  };
  const lines = id => ($(id)?.value || "").split("\n").map(x => x.trim()).filter(Boolean).length;
  const manifest = (() => { try { return chrome.runtime.getManifest(); } catch { return {}; } })();

  const tiles = [];
  const strip = (page, name, specs) => {
    const sec = wide(page, name);
    const grid = h("div", "ostats");
    for (const spec of specs) {
      const t = h("div", "ostat"), b = h("b"), meter = h("div", "meter"), fill = h("i");
      meter.append(fill);
      t.append(b, spec.label);
      if (spec.pct) t.append(meter);
      if (spec.go && byName[spec.go]) {
        t.classList.add("go"); t.tabIndex = 0; t.setAttribute("role", "button");
        const go = () => byName[spec.go].scrollIntoView({ behavior: "smooth", block: "start" });
        t.onclick = go; t.onkeydown = e => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), go());
      }
      grid.append(t);
      tiles.push({ spec, b, fill });
    }
    sec.append(grid);
    return sec;
  };

  strip("Lists", "Lists overview", [
    { label: "Your blocked domains", val: () => countOf("Your blocked domains"), go: "Your blocked domains" },
    { label: "Allowed pop-up sites", val: () => countOf("Allowed pop-up sites"), go: "Allowed pop-up sites" },
    { label: "Paused sites", val: () => countOf("Paused sites"), go: "Paused sites" },
    { label: "Hidden page elements", val: () => countOf("Hidden page elements"), go: "Hidden page elements" },
    { label: "Blocked images", val: () => countOf("Blocked images"), go: "Blocked images" }
  ]);
  strip("History", "History overview", [
    { label: "Blocked, all time", val: c => c.total.toLocaleString() },
    { label: "Days recorded", val: () => countOf("Daily totals"), go: "Daily totals" },
    { label: "Pop-ups closed", val: () => countOf("Closed pop-ups"), go: "Closed pop-ups" },
    { label: "Sites in most blocked", val: () => countOf("Most blocked"), go: "Most blocked" },
    { label: "Activity entries", val: () => countOf("Activity log"), go: "Activity log" }
  ]);
  const sw = (label, card) => ({ label, go: card, val: c => { const [n, m] = switches(card, c.s); return `${n} of ${m}`; }, pct: c => { const [n, m] = switches(card, c.s); return m ? n / m * 100 : 0; } });
  strip("Appearance", "Appearance overview", [
    sw("Look and reading", "Look and reading"), sw("Hide clutter", "Hide clutter"), sw("Page behaviour", "Page behaviour"),
    { label: "Your own CSS", go: "Your own CSS", val: c => (c.s.customCss || "").trim() ? `${c.s.customCss.length.toLocaleString()} characters` : "Not used" }
  ]);
  strip("API", "API overview", [
    { label: "Block list addresses", val: () => lines("apiLists"), go: "Your block list addresses" },
    { label: "Site check APIs", val: () => $("checkRows")?.children.length || 0, go: "Site check API" },
    { label: "Webhooks", val: () => $("hookRows")?.children.length || 0, go: "Webhook" },
    { label: "Recent deliveries", val: () => countOf("Webhook deliveries"), go: "Webhook deliveries" }
  ]);
  strip("System", "System overview", [
    { label: "Version", val: () => manifest.version || "?" },
    { label: "Errors logged", val: () => countOf("Error log"), go: "Error log" },
    { label: "Local storage used", val: () => $("usage")?.textContent.match(/[\d.,]+ [KMG]?B/)?.[0] || "?", go: "Storage" },
    { label: "Developer mode", val: c => c.dev.devMode ? "On" : "Off", go: "Developer mode" }
  ]);
  strip("Developer", "Developer overview", [
    { label: "Version", val: () => manifest.version || "?" },
    { label: "Log every blocked request", val: c => c.dev.devLogBlocked ? "On" : "Off", go: "Developer options" },
    { label: "Developer mode", val: c => c.dev.devMode ? "On" : "Off" }
  ]);

  // VPN: a status banner instead of tiles
  const vpnSec = wide("VPN", "VPN status", "hero-card");
  const icon = h("div", "bigicon");
  icon.style.setProperty("--ic", maskUrl(P.globe));
  const vTitle = h("div", "herotitle"), vDot = h("span", "dot"), vText = h("span");
  vTitle.append(vDot, vText);
  const vSub = h("div", "herosub"), vIp = h("div", "herosub");
  const stat = label => { const d = h("div"), b = h("b"); d.append(b, label); return [d, b]; };
  const [sServers, nServers] = stat("servers saved"), [sRtc, nRtc] = stat("WebRTC leak protection"), [sBypass, nBypass] = stat("sites skip the VPN");
  const vOff = h("button", "", "Turn VPN off"), vCheck = h("button", "primary", "Check my IP address");
  vCheck.onclick = () => $("vpnIp")?.click();
  vpnSec.append(h("div", "hero", icon, h("div", "herotext", vTitle, vSub, vIp, h("div", "herostats", sServers, sRtc, sBypass)), h("div", "heroact", vCheck, vOff)));
  let vpnNow = {};
  vOff.onclick = () => store.set({ vpn: { servers: [], active: -1, bypass: [], webrtc: true, ...vpnNow, active: -1 } });

  // ---- Keep everything current ----
  async function refresh() {
    const s = await settings();
    const { stats = {} } = await store.get(["stats"]);
    const { vpn = {} } = await store.get(["vpn"]);
    const v = { servers: [], active: -1, bypass: [], webrtc: true, ...vpn };
    vpnNow = v;
    const dev = await store.get(["devMode", "devLogBlocked"]);
    const ctx = { s, dev, total: Object.values(stats).reduce((a, d) => a + (d?.blocked || 0), 0) };
    for (const t of tiles) {
      t.b.textContent = t.spec.val(ctx);
      if (t.spec.pct) t.fill.style.width = `${Math.max(0, Math.min(100, t.spec.pct(ctx)))}%`;
    }
    for (const [badge, list] of badges) {
      const n = list.filter(id => s[id]).length;
      badge.textContent = `${n} of ${list.length} on`;
      badge.className = "cnt" + (n === list.length ? " all" : n ? " some" : "");
    }
    const server = v.servers[v.active];
    vpnSec.classList.toggle("idle", !server);
    vText.textContent = server ? `Connected through ${server.name}` : "VPN is off";
    vSub.textContent = server ? `${server.scheme}://${server.host}:${server.port}. This covers Chrome only, not other apps.`
      : v.servers.length ? "Chrome is using your normal connection. Pick a server in Connection to turn the VPN on." : "Chrome is using your normal connection. Add a server below to get started.";
    vIp.textContent = $("vpnIpResult")?.textContent || "";
    vIp.hidden = !vIp.textContent;
    nServers.textContent = v.servers.length;
    nRtc.textContent = v.webrtc ? "On" : "Off";
    nBypass.textContent = v.bypass.length;
    vOff.hidden = !server;
  }
  let timer;
  const soon = () => { clearTimeout(timer); timer = setTimeout(refresh, 120); };
  chrome.storage.onChanged.addListener((c, area) => area === "local" && soon());
  main.addEventListener("change", soon);
  main.addEventListener("input", soon);
  // Counts in headings, list rows and IP results change without any storage event, so watch for them.
  new MutationObserver(muts => {
    if (muts.some(m => { const el = m.target.nodeType === 1 ? m.target : m.target.parentElement; return el && !el.closest("[data-wide], .cnt"); })) soon();
  }).observe(main, { childList: true, subtree: true, characterData: true });
  refresh();
  for (const ms of [400, 1200, 3000]) setTimeout(refresh, ms);
})();
