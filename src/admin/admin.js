const dnr = chrome.declarativeNetRequest;
// Settings you just changed are remembered here until Chrome confirms the save. Any redraw that happens in the
// meantime uses these values, so a checkbox can't flip back to an older value and then forward again.
const pending = new Map();
let saveSeq = 0;
const store = new Proxy(chrome.storage.local, {
  get(area, name) {
    if (name !== "set") { const v = area[name]; return typeof v === "function" ? v.bind(area) : v; }
    return async (items, ...rest) => {
      const keys = Object.keys(items || {}), seq = ++saveSeq;
      for (const k of keys) pending.set(k, { value: items[k], seq });
      const forget = () => { for (const k of keys) if (pending.get(k)?.seq === seq) pending.delete(k); };
      try {
        const result = await area.set(items, ...rest);
        setTimeout(forget, 700);
        return result;
      } catch (e) {
        // The save failed: show what is really stored again, and say so.
        forget();
        try { say("That setting could not be saved. It was put back."); } catch {}
        setTimeout(() => { try { render(); sync(); } catch {} }, 0);
        throw e;
      }
    };
  }
});
const $ = id => document.getElementById(id);
const DEFAULTS = { enabled: true, autoClose: "strict", custom: [], allowed: [], pausedSites: [], customCss: "", listPhish: true, listMalware: true, listAds: true, listMiners: true, dns: "off", devMode: false, devLogBlocked: false, trackers: true, smartBlock: true, stripParams: true, zaps: {}, cookies: false, noPrompts: false, freeCopy: false, noCookies: true, noReferrer: false, noPing: true, noSocial: false, noMiners: false, noFrames: false, noFonts: false, dark: false, noAuto: false, saver: false, https: false, gpc: true, focus: false, focusList: [] };
for (const key of NAB_KEYS) DEFAULTS[key] = false;
for (const key of NAB_DEFAULT_ON) DEFAULTS[key] = true;
DEFAULTS.dns = NAB_DEFAULT_DNS;
for (const l of NAB_LISTS) DEFAULTS[l.key] = l.def;
const CACHE = "nab-backup", KEY = "https://neon-ad-blocker.invalid/backup.json";
let sayTimer;
const say = text => {
  $("msg").textContent = text;
  clearTimeout(sayTimer);
  sayTimer = setTimeout(() => ($("msg").textContent = ""), 4000);
};
const settings = async () => {
  const s = await store.get(DEFAULTS);
  for (const [k, p] of pending) if (k in s) s[k] = p.value;
  return s;
};
const images = async () => (await dnr.getDynamicRules()).filter(r => r.id >= 1000);

function list(id, rows) {
  let h = $(id).previousElementSibling;
  while (h && h.tagName !== "H2") h = h.previousElementSibling;
  if (h) h.textContent = `${h.textContent.replace(/ \(\d+\)$/, "")} (${rows.length})`;
  if (!["log", "errors", "activity"].includes(id)) rows = [...rows].sort((a, b) => a[0].localeCompare(b[0]));
  $(id).replaceChildren(...rows.map(([text, label, run]) => {
    const li = document.createElement("li");
    li.append(Object.assign(document.createElement("span"), { textContent: text }));
    if (run) li.append(Object.assign(document.createElement("button"), { textContent: label, onclick: run }));
    return li;
  }));
  if (!rows.length) $(id).textContent = "Nothing here yet.";
}

async function renderNow() {
  const s = await settings();
  $("enabled").checked = s.enabled;
  $("autoClose").value = s.autoClose;
  $("dns").value = s.dns;
  $("trackers").checked = s.trackers;
  $("stripParams").checked = s.stripParams;
  $("cookies").checked = s.cookies;
  $("noPrompts").checked = s.noPrompts;
  $("smartBlock").checked = s.smartBlock;
  $("freeCopy").checked = s.freeCopy;
  for (const id of ["dark", "noAuto", "saver", "https", "gpc", "focus", "noCookies", "noReferrer", "noPing", "noSocial", "noMiners", "noFrames", "noFonts"]) $(id).checked = s[id];
  list("zaps", Object.entries(s.zaps).flatMap(([h, all]) => all.map(sel => [`${h}: ${sel}`, "Show again",
    () => store.set({ zaps: { ...s.zaps, [h]: all.filter(x => x !== sel) } })])));
  for (const key of ["custom", "allowed", "pausedSites", "focusList"]) {
    list(key, s[key].map(d => [d, "Remove", () => store.set({ [key]: s[key].filter(x => x !== d) })]));
  }
  list("images", (await images()).map(r => [r.condition.urlFilter.replace(/^\||\|$/g, ""), "Unblock",
    async () => { await dnr.updateDynamicRules({ removeRuleIds: [r.id] }); render(); }]));
  const { log = [] } = await store.get("log");
  const today = log.filter(e => new Date(e.at).toDateString() === new Date().toDateString()).length;
  $("stats").textContent = `${today} closed today, ${log.length} in history (the last 50 are kept).`;
  const { errors = [] } = await store.get("errors");
  const where = $("errWhere"), chosen = where.value, sources = [...new Set(errors.map(e => e.where))].sort();
  if (document.activeElement !== where) {
    where.replaceChildren(new Option(`All sources (${errors.reduce((n, e) => n + (e.count || 1), 0)})`, ""),
      ...sources.map(w => new Option(`${w} (${errors.filter(e => e.where === w).reduce((n, e) => n + (e.count || 1), 0)})`, w)));
    where.value = sources.includes(chosen) ? chosen : "";
  }
  const q = $("errFind").value.trim().toLowerCase();
  list("errors", errors.filter(e => (!where.value || e.where === where.value) && (!q || `${e.where} ${e.message}`.toLowerCase().includes(q)))
    .map(e => {
      const text = `${new Date(e.at).toLocaleString()} [${e.where}]${e.count > 1 ? ` x${e.count}` : ""} ${e.message}`;
      return [text, "Copy", async () => { await navigator.clipboard.writeText(text); say("Error copied."); }];
    }));
  const rules = await dnr.getDynamicRules();
  $("diag").textContent = [
    NAB_BRAND,
    `Version: ${chrome.runtime.getManifest().version}`,
    `Browser: ${navigator.userAgent}`,
    `Built-in rule sets on: ${(await dnr.getEnabledRulesets()).join(", ") || "none"}`,
    `Added rules: ${rules.length}`,
    `Blocking: ${s.enabled ? "on" : "off"}, pop-ups: ${s.autoClose}, paused sites: ${s.pausedSites.length}`
  ].join("\n");
  list("log", log.map(e => [`${e.host} (from ${e.from || "unknown"}), ${new Date(e.at).toLocaleString()}`,
    s.allowed.includes(e.host) ? "" : "Allow",
    s.allowed.includes(e.host) ? null : () => store.set({ allowed: [...s.allowed, e.host] })]));
  const top = Object.entries(log.reduce((a, e) => ({ ...a, [e.host]: (a[e.host] || 0) + 1 }), {}))
    .sort((a, b) => b[1] - a[1]).slice(0, 3).map(([h, n]) => `${h} (${n})`);
  $("overview").textContent = `${NAB_DOMAINS.length} built-in domains, ${s.custom.length} of yours, ` +
    `${Object.values(s.zaps).flat().length} hidden elements. Most closed pop-ups: ${top.join(", ") || "none yet"}.`;
  const { backup } = await store.get("backup");
  $("saved").textContent = backup?.at ? `Local backup saved ${new Date(backup.at).toLocaleString()}.` : "No local backup yet.";
  filter();
}

// Many storage changes in a row draw the page once, not once each.
let renderWait;
const render = () => (renderWait ||= new Promise(done => setTimeout(async () => { renderWait = null; await renderNow(); done(); }, 120)));

for (const form of document.forms) {
  form.onsubmit = async e => {
    e.preventDefault();
    const input = form.querySelector("input"), key = form.dataset.key;
    let host = "";
    try { host = new URL("http://" + input.value.trim().replace(/^\w+:\/\//, "")).hostname.replace(/^www\./, ""); } catch {}
    if (!host.includes(".")) return say("Enter a domain like example.com.");
    const s = await settings();
    await store.set({ [key]: [...new Set([...s[key], host])] });
    input.value = "";
    say(`Added ${host}.`);
  };
}
$("enabled").onchange = e => store.set({ enabled: e.target.checked });
$("autoClose").onchange = e => store.set({ autoClose: e.target.value });
for (const id of ["trackers", "smartBlock", "stripParams", "cookies", "noPrompts", "freeCopy", "dark", "noAuto", "saver", "https", "gpc", "focus", "noCookies", "noReferrer", "noPing", "noSocial", "noMiners", "noFrames", "noFonts"]) $(id).onchange = e => store.set({ [id]: e.target.checked });
$("clearErrors").onclick = () => store.remove("errors");
$("errWhere").onchange = () => render();
$("errFind").oninput = () => render();
$("errDownload").onclick = async () => {
  const { errors = [] } = await store.get("errors");
  const text = JSON.stringify({ brand: NAB_BRAND, diagnostics: $("diag").textContent.split("\n"), errors: errors.map(e => ({ ...e, at: new Date(e.at).toISOString(), first: e.first && new Date(e.first).toISOString() })) }, null, 2);
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  Object.assign(document.createElement("a"), { href: url, download: "neon-ad-blocker-errors.json" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$("copyReport").onclick = async () => {
  const { errors = [] } = await store.get("errors");
  const lines = errors.map(e => `${new Date(e.at).toISOString()} [${e.where}]${e.count > 1 ? ` x${e.count}` : ""} ${e.message}`);
  await navigator.clipboard.writeText([$("diag").textContent, "", ...lines].join("\n"));
  say("Error report copied.");
};
$("clearLog").onclick = () => store.remove("log");

const snapshot = async () => ({ at: Date.now(), settings: await settings(), images: (await images()).map(r => r.condition.urlFilter) });

const pack = async () => {
  const data = await snapshot(), pass = $("pass").value;
  if (pass && pass.length < 12) { say("Use a passphrase of at least 12 characters."); throw new Error("Passphrase too short"); }
  return pass ? nabSeal(data, pass) : data;
};
async function restore(data) {
  if (data?.enc) {
    if (!$("pass").value) return say("Enter the backup passphrase first.");
    try { data = await nabOpen(data, $("pass").value); }
    catch { return say("Wrong passphrase, or the backup is damaged."); }
  }
  if (!data?.settings) return say("No saved backup found.");
  const clean = {};
  for (const [k, v] of Object.entries(DEFAULTS)) {
    const x = data.settings[k];
    const ok = Array.isArray(v) ? Array.isArray(x) && x.every(d => /^[a-z0-9.-]+$/.test(d)) : typeof x === typeof v;
    clean[k] = ok ? x : v;
  }
  if (!["listed", "strict", "off"].includes(clean.autoClose)) clean.autoClose = "strict";
  clean.zaps = {};
  for (const [h, all] of Object.entries(data.settings.zaps || {})) {
    if (Array.isArray(all)) clean.zaps[h] = all.filter(s => typeof s === "string" && !/[{}]/.test(s));
  }
  const filters = (Array.isArray(data.images) ? data.images : []).filter(f => /^\|https?:[\x21-\x7e]+$/.test(f));
  await dnr.updateDynamicRules({
    removeRuleIds: (await images()).map(r => r.id),
    addRules: filters.map((urlFilter, i) => ({ id: 1000 + i, priority: 1, action: { type: "block" }, condition: { urlFilter, resourceTypes: ["image"] } }))
  });
  await store.set(clean);
  await render();
  say("Settings restored.");
}

$("saveLocal").onclick = async () => { await store.set({ backup: await pack() }); say("Saved to local storage."); render(); };
$("loadLocal").onclick = async () => restore((await store.get("backup")).backup);
$("saveCache").onclick = async () => {
  await (await caches.open(CACHE)).put(KEY, new Response(JSON.stringify(await pack())));
  say("Saved to cache.");
};
$("loadCache").onclick = async () => restore(await (await (await caches.open(CACHE)).match(KEY))?.json());
$("export").onclick = async () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(await pack())], { type: "application/json" }));
  Object.assign(document.createElement("a"), { href: url, download: "neon-ad-blocker-backup.json" }).click();
};
$("file").onchange = async e => {
  if (e.target.files[0]?.size > 1e6) return say("That file is too large.");
  try { await restore(JSON.parse(await e.target.files[0].text())); }
  catch { say("That file isn't a valid backup."); }
  e.target.value = "";
};
chrome.storage.onChanged.addListener((c, area) => area === "local" && Object.keys(c).some(k => !["hookState", "activity", "errors", "unsafeAt", "stats", "unsafe", "unsafeCount", "cosIndex", "listStats"].includes(k) && !k.startsWith("cos:")) && render());
render();

const toHost = text => {
  try {
    const h = new URL("http://" + text.trim().replace(/^\w+:\/\//, "")).hostname.replace(/^www\./, "");
    return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(h) && /[a-z]/.test(h) ? h : "";
  } catch { return ""; }
};
function filter() {
  const q = $("filter").value.trim().toLowerCase(), main = document.querySelector("main");
  if (!main) return;
  for (const card of main.children) {
    const title = card.querySelector("h2").textContent.toLowerCase().includes(q);
    for (const el of card.querySelectorAll("li, p:has(input[type=checkbox]), #liveRows > div")) {
      el.style.display = !q || title || el.textContent.toLowerCase().includes(q) ? "" : "none";
    }
    card.hidden = (card.dataset.page === "Developer" && !document.body.dataset.dev) || (q ? !card.textContent.toLowerCase().includes(q) : card.dataset.page !== document.body.dataset.page);
  }
}
$("filter").oninput = filter;

$("test").onclick = async () => {
  const h = toHost($("testInput").value);
  if (!h) return ($("testResult").textContent = "Enter a domain like example.com.");
  const s = await settings();
  const match = list => list.find(d => h === d || h.endsWith("." + d));
  const { unsafe = [] } = await store.get("unsafe");
  if (s.enabled && match(unsafe)) return ($("testResult").textContent = `${h} is on the unsafe sites list.`);
  const built = match(NAB_DOMAINS), own = match(s.custom);
  $("testResult").textContent = !s.enabled ? "Blocking is off, so nothing is blocked."
    : built || own ? `${h} is on ${built ? "the built-in" : "your"} block list.`
    : `${h} is not on the ad or custom lists. The tracker list isn't checked here.`;
};

$("import").onclick = async () => {
  // Accepts plain domains, hosts-file lines and ||domain^ filters.
  const found = $("bulk").value.split("\n")
    .filter(line => !/^\s*(#|!|@@)/.test(line))
    .map(line => toHost(line.split("#")[0].trim().replace(/^(0\.0\.0\.0|127\.0\.0\.1)\s+/, "").replace(/^\|\|/, "").replace(/\^$/, "")))
    .filter(Boolean);
  if (!found.length) return say("No domains found in that text.");
  const { custom } = await settings();
  const next = [...new Set([...custom, ...found])].slice(0, 5000);
  await store.set({ custom: next });
  $("bulk").value = "";
  const n = next.length - custom.length;
  say(`Added ${n} new domain${n === 1 ? "" : "s"}.`);
};

$("reset").onclick = async () => {
  if (!confirm("Delete all settings, lists, history and local backups?")) return;
  await dnr.updateDynamicRules({ removeRuleIds: (await images()).map(r => r.id) });
  await chrome.alarms.clearAll();
  await caches.delete(CACHE);
  await store.clear();
  await store.set(DEFAULTS);
  say("Everything has been reset.");
  chrome.runtime.sendMessage({ updateUnsafe: true }).catch(() => {});
};

$("csv").onclick = async () => {
  const { log = [] } = await store.get("log");
  if (!log.length) return say("There's no history to download.");
  const text = ["time,closed,from", ...log.map(e => `${new Date(e.at).toISOString()},${e.host},${e.from}`)].join("\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  Object.assign(document.createElement("a"), { href: url, download: "closed-popups.csv" }).click();
};

$("copyList").onclick = async () => { await navigator.clipboard.writeText((await settings()).custom.join("\n")); say("List copied."); };
$("txt").onclick = async () => {
  const url = URL.createObjectURL(new Blob([(await settings()).custom.join("\n")], { type: "text/plain" }));
  Object.assign(document.createElement("a"), { href: url, download: "my-block-list.txt" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
for (const b of document.querySelectorAll("[data-clear]")) b.onclick = () => {
  if (confirm("Are you sure?")) store.set({ [b.dataset.clear]: DEFAULTS[b.dataset.clear] });
};
$("unblockAll").onclick = async () => {
  if (!confirm("Unblock every image you blocked?")) return;
  await dnr.updateDynamicRules({ removeRuleIds: (await images()).map(r => r.id) });
  render();
};
$("testInput").onkeydown = e => e.key === "Enter" && $("test").click();
addEventListener("keydown", e => {
  if (e.key === "/" && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); $("filter").focus(); }
});

// Build the extra switches, then a button to turn them all off.
const before = $("custom").parentElement === document.body ? document.forms[0].previousElementSibling : null;
for (const [title, items] of Object.entries(NAB_EXTRAS)) {
  const nodes = [Object.assign(document.createElement("h2"), { textContent: title })];
  for (const [key, [label]] of Object.entries(items)) {
    const p = document.createElement("p"), l = document.createElement("label");
    const box = Object.assign(document.createElement("input"), { type: "checkbox", id: key });
    box.onchange = () => store.set({ [key]: box.checked });
    l.append(box, " " + label); p.append(l); nodes.push(p);
  }
  (before || $("reset").closest("p").previousElementSibling).before(...nodes);
}
const offButton = Object.assign(document.createElement("button"), { textContent: "Turn all extras off",
  onclick: () => store.set(Object.fromEntries(NAB_KEYS.map(k => [k, false]))) });
$("reset").parentElement.prepend(offButton, " ");
const sync = async () => { const s = await settings(); for (const k of NAB_KEYS) $(k).checked = s[k]; };
chrome.storage.onChanged.addListener((c, area) => area === "local" && NAB_KEYS.some(k => c[k]) && sync());
sync();

// Sidebar pages: each heading becomes a card, then settings are moved to the card they belong in.
const PAGES = {
  Dashboard: ["Today", "Blocked, last 7 days", "Quick controls", "Recent pop-ups", "Overview", "Active switches", "Profiles", "Layout"],
  Blocking: ["General", "More block lists", "Website categories", "Services", "Content", "Focus mode"],
  Privacy: ["Privacy and tracking", "Privacy and safety tools", "Network security", "DNS protection", "Secure DNS in Chrome", "Check a password"],
  VPN: ["Connection", "Free: Cloudflare WARP", "WireGuard", "Servers", "Leaks and exceptions"],
  Appearance: ["Look and reading", "Hide clutter", "Page behaviour", "Your own CSS"],
  Lists: ["Test a website", "Your blocked domains", "Import a block list", "Allowed pop-up sites", "Paused sites", "Hidden page elements", "Blocked images"],
  Live: ["Live connections", "Who is tracking you", "Recent blocks", "Privacy grades"],
  History: ["Daily totals", "Most blocked", "Closed pop-ups", "Activity log"],
  API: ["Your block list addresses", "Site check API", "Try a site check", "Webhook", "Webhook deliveries", "API options", "Import and export"],
  System: ["Health check", "Error log", "Diagnostics", "Tools", "Storage", "Save and restore settings", "Developer mode", "Reset"],
  Developer: ["Developer options", "Performance", "Scheduled tasks", "Build information", "Update extension", "Block list sources", "Dynamic rules", "Storage inspector", "Rule tester", "Developer actions"]
};
const main = document.createElement("main"), nav = document.querySelector("nav");
const search = $("filter").closest("p");
const cards = {};
let card;
for (const el of [...document.body.children]) {
  if (el.tagName === "SCRIPT" || (!card && el.tagName !== "H2")) continue;
  if (el.tagName === "H2") main.append(card = cards[el.textContent] = document.createElement("section"));
  card.append(el);
}
// Attach now: getElementById can’t find anything in a detached element.
nav.after(main);
const rename = (from, to) => {
  if (!cards[from]) return;
  cards[from].querySelector("h2").textContent = to;
  cards[to] = cards[from];
  delete cards[from];
};
const merge = (from, to) => {
  if (!cards[from] || !cards[to]) return;
  cards[to].append(...[...cards[from].children].filter(el => el.tagName !== "H2"));
  cards[from].remove();
  delete cards[from];
};
const move = (to, ...ids) => {
  for (const id of ids) {
    const row = $(id)?.closest("p");
    if (row && cards[to]) cards[to].append(row);
  }
};
rename("Settings", "General");
rename("Block site categories", "Website categories");
rename("Block services", "Services");
rename("Block content", "Content");
rename("Privacy and protection", "Privacy and tracking");
rename("Stricter network", "Network security");
rename("Behaviour", "Page behaviour");
rename("Focus mode sites", "Focus mode");
rename("Storage details", "Storage");
merge("More site categories", "Website categories");
merge("More services", "Services");
merge("More privacy", "Privacy and tracking");
merge("Storage used", "Storage");
move("General", "enabled", "autoClose", "smartBlock", "trackers");
move("Content", "saver", "noFrames", "noFonts");
move("Services", "noSocial");
move("Privacy and tracking", "stripParams", "gpc", "dnt", "noCookies", "noPing", "noLocation", "noReferrer");
move("Network security", "https", "noMiners");
move("Look and reading", "dark");
move("Hide clutter", "cookies");
move("Page behaviour", "noAuto", "noPrompts", "freeCopy");
if (cards["Focus mode"] && $("focus")) cards["Focus mode"].querySelector("h2").after($("focus").closest("p"));
const shortcut = [...main.querySelectorAll("p")].find(p => p.textContent.startsWith("Shortcut:"));
if (shortcut) cards.Tools?.append(shortcut);
for (const [page, names] of Object.entries(PAGES)) {
  for (const name of names) {
    if (!cards[name]) continue;
    cards[name].dataset.page = page;
    main.append(cards[name]);
  }
}
for (const el of main.children) el.dataset.page ||= "System";
const title = Object.assign(document.createElement("div"), { id: "title" });
main.before(title);
function show(page) {
  document.body.dataset.page = page;
  title.textContent = page;
  $("filter").value = "";
  for (const el of main.querySelectorAll("li, p, #liveRows > div")) el.style.display = "";
  for (const c of main.children) c.hidden = c.dataset.page !== page;
  for (const b of nav.querySelectorAll("button")) b.toggleAttribute("aria-current", b.textContent === page);
}
// Sidebar: brand, search, grouped tabs with icons, and a status footer.
const ICONS = {
  Dashboard: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>',
  Blocking: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  Privacy: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  VPN: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  Lists: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  Live: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  History: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  Appearance: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 010 18z" fill="currentColor"/>',
  API: '<path d="M16 18l6-6-6-6M8 6l-6 6 6 6"/>',
  System: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  Developer: '<path d="M4 17l6-5-6-5M12 19h8"/>'
};
const NAV_GROUPS = [["", ["Dashboard"]], ["Protection", ["Blocking", "Privacy", "VPN", "Lists"]], ["Monitor", ["Live", "History"]],
  ["Customise", ["Appearance"]], ["Advanced", ["API", "System", "Developer"]]];
const brand = document.querySelector("h1");
brand.replaceChildren(Object.assign(document.createElement("img"), { src: "/icons/fox48.png", alt: "" }),
  Object.assign(document.createElement("span"), { innerHTML: "Neon Ad Blocker<small>Settings</small>" }));
const foot = Object.assign(document.createElement("div"), { className: "navfoot" });
foot.innerHTML = '<span class="dot"></span><b></b><small></small>';
foot.querySelector("small").textContent = "Version " + chrome.runtime.getManifest().version;
const showStatus = async () => {
  const { enabled = true } = await chrome.storage.local.get("enabled");
  foot.classList.toggle("off", !enabled);
  foot.querySelector("b").textContent = enabled ? "Blocking is on" : "Blocking is off";
};
showStatus();
chrome.storage.onChanged.addListener((c, area) => area === "local" && c.enabled && showStatus());
$("filter").placeholder = "Search lists";
$("filter").setAttribute("aria-label", "Search all lists");
nav.replaceChildren(brand, search, ...NAV_GROUPS.flatMap(([label, pages]) => [
  ...(label ? [Object.assign(document.createElement("div"), { className: "navgroup", textContent: label })] : []),
  ...pages.map(p => {
    const b = document.createElement("button");
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[p]}</svg>`;
    b.append(Object.assign(document.createElement("span"), { textContent: p }));
    b.onclick = () => show(p);
    b.dataset.tab = p;
    if (p === "Developer") b.hidden = localStorage.nabDev !== "1";
    return b;
  })]), foot);
show("Dashboard");

const PROFILES = {
  recommended: { enabled: true, trackers: true, stripParams: true, https: true, noPing: true },
  privacy: { trackers: true, stripParams: true, https: true, gpc: true, dnt: true, noPing: true, noCookies: true, noReferrer: true, noLocation: true },
  reading: { reduceMotion: true, readableFont: true, lineSpacing: true, hideNewsletter: true, hideChat: true, cookies: true }
};
for (const b of document.querySelectorAll("[data-profile]")) b.onclick = async () => {
  await store.set(PROFILES[b.dataset.profile]);
  say(`${b.textContent} profile applied. Reload open pages.`);
};

async function extrasInfo() {
  const s = await settings();
  const on = [...document.querySelectorAll("input[type=checkbox]")].filter(box => s[box.id]).map(box => box.parentElement.textContent.trim());
  $("active").textContent = on.join(", ") || "None.";
  if (document.activeElement !== $("customCss")) $("customCss").value = s.customCss;
  $("usage").textContent = `${(await store.getBytesInUse(null) / 1024).toFixed(1)} KB in local storage.`;
}
chrome.storage.onChanged.addListener((c, area) => area === "local" && extrasInfo());
extrasInfo();
$("saveCss").onclick = async () => { await store.set({ customCss: $("customCss").value.slice(0, 20000) }); say("CSS saved."); };

$("dns").onchange = e => store.set({ dns: e.target.value });

async function unsafeInfo() {
  const { unsafeCount = 0, unsafeAt } = await store.get(["unsafeCount", "unsafeAt"]);
  $("unsafeStatus").textContent = unsafeAt ? `${unsafeCount.toLocaleString()} domains, updated ${new Date(unsafeAt).toLocaleString()}. Checked every 5 hours.` : "Not downloaded yet. Press Update now.";
}
const updateUnsafe = async () => {
  say("Downloading the lists…");
  const result = await chrome.runtime.sendMessage({ updateUnsafe: true });
  say(result.status);
  unsafeInfo();
};
$("updateUnsafe").onclick = updateUnsafe;
chrome.storage.onChanged.addListener((c, area) => area === "local" && unsafeInfo());
unsafeInfo();

chrome.storage.onChanged.addListener(c => c.errors && render());
const line = e => `${new Date(e.at).toLocaleTimeString()} ${e.message}`;
async function showActivity() {
  const { activity = [], logActivity = true } = await store.get(["activity", "logActivity"]);
  $("logActivity").checked = logActivity;
  list("activity", activity.map(e => [line(e)]));
  filter();
}
chrome.storage.onChanged.addListener(c => (c.activity || c.logActivity) && showActivity());
showActivity();
$("logActivity").onchange = e => store.set({ logActivity: e.target.checked });
$("clearActivity").onclick = () => store.remove("activity");
$("copyActivity").onclick = async () => {
  const { activity = [] } = await store.get("activity");
  await navigator.clipboard.writeText(activity.map(line).join("\n"));
  say("Activity copied.");
};
$("testError").onclick = () => { nabLog("Test entry: the error log is working.", "test"); say("Test error added."); };

// Lists defined in extras.js get their checkbox here, so adding a list never needs an HTML change.
for (const l of NAB_LISTS) {
  if ($(l.key)) continue;
  const row = document.createElement("p"), label = document.createElement("label");
  label.append(Object.assign(document.createElement("input"), { type: "checkbox", id: l.key }), " " + l.label);
  row.append(label);
  (cards["More block lists"] || document.body).append(row);
}
for (const { key: id } of NAB_LISTS) {
  settings().then(s => ($(id).checked = s[id]));
  $(id).onchange = async e => { await store.set({ [id]: e.target.checked }); updateUnsafe(); };
}
chrome.storage.onChanged.addListener((c, area) => area === "local" && NAB_LISTS.some(l => c[l.key]) && settings().then(s => NAB_LISTS.forEach(l => ($(l.key).checked = s[l.key]))));
async function historyInfo() {
  const { stats = {} } = await store.get("stats");
  const days = Object.entries(stats).sort().reverse();
  list("daily", days.map(([day, d]) => [`${day}: ${d.blocked} blocked, ${d.tabs} new tabs`]));
  const hosts = {};
  for (const [, d] of days) for (const [h, n] of Object.entries(d.hosts)) if (d.blocked) hosts[h] = (hosts[h] || 0) + n;
  const top = Object.entries(hosts).sort((a, b) => b[1] - a[1]).slice(0, 15);
  list("topBlocked", top.map(([h, n]) => [`${h}: ${n}`]));
  const names = (await (store.getKeys ? store.getKeys() : Object.keys(await store.get(null)))).filter(k => !k.startsWith("cos:"));
  const rows = await Promise.all(names.map(async key => [key, await store.getBytesInUse(key)]));
  list("storageRows", rows.sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => [`${k}: ${(n / 1024).toFixed(1)} KB`]));
}
historyInfo();
chrome.storage.onChanged.addListener(c => c.stats && historyInfo());
$("statsClear").onclick = () => store.remove("stats");
$("statsCsv").onclick = async () => {
  const { stats = {} } = await store.get("stats");
  const text = ["day,blocked,new_tabs", ...Object.entries(stats).map(([day, d]) => `${day},${d.blocked},${d.tabs}`)].join("\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  Object.assign(document.createElement("a"), { href: url, download: "daily-totals.csv" }).click();
};
$("health").onclick = async () => {
  const { unsafeCount = 0, errors = [], enabled = true } = await store.get(["unsafeCount", "errors", "enabled"]);
  const check = (ok, text) => `${ok ? "✓" : "✗"} ${text}`;
  $("healthResult").textContent = [
    check(enabled, "Blocking is on"),
    check((await dnr.getEnabledRulesets()).includes("ads"), "Built-in ad list is loaded"),
    check(unsafeCount, `${unsafeCount.toLocaleString()} blocked domains loaded`),
    check(!errors.length, `${errors.length} errors logged`),
    check(await chrome.extension.isAllowedIncognitoAccess(), "Allowed in Incognito (optional)")
  ].join("\n");
};
$("reloadExt").onclick = () => chrome.runtime.reload();
$("openShortcuts").onclick = () => chrome.tabs.create({ url: "chrome://extensions/shortcuts" });
$("openExt").onclick = () => chrome.tabs.create({ url: "chrome://extensions/?id=" + chrome.runtime.id });

// Branding footer.
main.after(Object.assign(document.createElement("footer"), { textContent: NAB_BRAND, style: "margin: 8px 0 0; color: var(--dim); font-size: 13px" }));

// Developer mode: shows the Developer page and records more detail.
const devTab = nav.querySelector('[data-tab="Developer"]');
document.body.dataset.dev = localStorage.nabDev === "1" ? "1" : "";
async function applyDev() {
  const { devMode = false } = await store.get("devMode");
  $("devMode").checked = devMode;
  localStorage.nabDev = devMode ? "1" : "";
  document.body.dataset.dev = devMode ? "1" : "";
  devTab.hidden = !devMode;
  if (!devMode && document.body.dataset.page === "Developer") show("Dashboard");
  if (devMode) devRefresh();
}
$("devMode").onchange = e => { store.set({ devMode: e.target.checked }); say(e.target.checked ? "Developer mode on." : "Developer mode off."); };
chrome.storage.onChanged.addListener((c, area) => area === "local" && c.devMode && applyDev());
chrome.storage.onChanged.addListener((c, area) => area === "local" && document.body.dataset.dev && (c.listStats || c.unsafe) && devRefresh());

const preview = (value, limit = 20000) => {
  const text = JSON.stringify(value, (k, v) => Array.isArray(v) && v.length > 5 ? [...v.slice(0, 5), `… ${v.length - 5} more`]
    : v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length > 25 ? { ...Object.fromEntries(Object.entries(v).slice(0, 25)), "…": `${Object.keys(v).length - 25} more keys` } : v, 2);
  return text.length > limit ? text.slice(0, limit) + "\n… (shortened)" : text;
};
async function devRefresh() {
  const rules = await dnr.getDynamicRules();
  const bytes = await store.getBytesInUse(null);
  const extra = [
    `Extension ID: ${chrome.runtime.id}`,
    `Dynamic rules: ${rules.length} of ${dnr.MAX_NUMBER_OF_DYNAMIC_RULES ?? "?"}`,
    `Static rules left: ${await dnr.getAvailableStaticRuleCount?.() ?? "?"}`,
    `Local storage: ${(bytes / 1048576).toFixed(2)} MB`,
    `Developer mode: on`
  ];
  $("devInfo").textContent = [$("diag").textContent, ...extra].join("\n");
  const { listStats = {} } = await store.get("listStats");
  const names = Object.fromEntries(NAB_LISTS.map(l => [l.key, l.label]));
  list("devLists", Object.entries(listStats).map(([key, v]) => [
    `${names[key] || key.replace(/^api:/, "")}: ` + (v.ok ? `+${v.added.toLocaleString()} new domains, +${v.hidden.toLocaleString()} hide rules (${v.url}, ${new Date(v.at).toLocaleTimeString()})`
      : `FAILED, ${v.why} (${v.url})`)]));
  await devMeasure();
  const keys = (await (store.getKeys ? store.getKeys() : Object.keys(await store.get(null)))).filter(k => !k.startsWith("cos:")).sort(), chosen = $("devKey").value;
  $("devKey").replaceChildren(...keys.map(k => new Option(k, k)));
  if (keys.includes(chosen)) $("devKey").value = chosen;
}
$("devRefresh").onclick = devRefresh;
async function devMeasure() {
  const { perf = {} } = await chrome.storage.session.get("perf");
  const t = Date.now(), alive = await chrome.runtime.sendMessage({ ping: true }).then(() => Date.now() - t).catch(() => -1);
  const { unsafeCount = 0, cosIndex = [] } = await store.get(["unsafeCount", "cosIndex"]);
  const at = n => (n ? new Date(n).toLocaleTimeString() : "not yet this session");
  const mem = performance.memory ? `${(performance.memory.usedJSHeapSize / 1048576).toFixed(1)} MB` : "not available";
  $("devPerf").textContent = [
    `Background worker answered in ${alive < 0 ? "no reply" : alive + " ms"}${alive > 200 ? " (it was asleep and had to start)" : ""}`,
    `Last rule rebuild: ${perf.syncMs ?? "-"} ms, ${perf.syncRules ?? "-"} rules${perf.syncWithLists ? ", including the big lists" : ""} (${at(perf.syncAt)})`,
    `Last list update: download ${perf.listDownloadMs ?? "-"} ms, reading ${perf.listParseMs ?? "-"} ms, ${perf.listSources ?? "-"} lists, ${perf.listFailed ?? 0} failed (${at(perf.listAt)})`,
    `Blocked domains loaded: ${unsafeCount.toLocaleString()} of 2,000,000 allowed`,
    `Sites with hide rules: ${cosIndex.length.toLocaleString()}`,
    `Admin page memory: ${mem}`
  ].join("\n");
  list("devAlarms", (await chrome.alarms.getAll()).map(a => [`${a.name}: next ${new Date(a.scheduledTime).toLocaleString()}${a.periodInMinutes ? `, every ${a.periodInMinutes} min` : ""}`]));
}
$("devPerfRefresh").onclick = devMeasure;
settings().then(s => ($("devLogBlocked").checked = s.devLogBlocked));
$("devLogBlocked").onchange = e => store.set({ devLogBlocked: e.target.checked });
$("devSave").onclick = async () => {
  const key = $("devKey").value;
  if (!key || key === "unsafe" || key.startsWith("cos:")) return say("That key is too large to edit here.");
  let value;
  try { value = JSON.parse($("devEditBox").value); } catch { return say("That isn’t valid JSON."); }
  if (!confirm(`Replace the saved value of “${key}”? A wrong value can break the extension.`)) return;
  await store.set({ [key]: value });
  say(`Saved ${key}.`);
};
$("devBundle").onclick = async () => {
  const [{ perf = {} }, errors, activity, rules, alarms] = await Promise.all([chrome.storage.session.get("perf"), store.get("errors"), store.get("activity"),
    dnr.getDynamicRules(), chrome.alarms.getAll()]);
  const { listStats = {}, unsafeCount = 0 } = await store.get(["listStats", "unsafeCount"]);
  const bundle = { brand: NAB_BRAND, made: new Date().toISOString(), diagnostics: $("diag").textContent.split("\n"), settings: await settings(),
    listStats, unsafeCount, perf, errors: errors.errors || [], activity: (activity.activity || []).slice(0, 100),
    dynamicRules: rules.map(r => ({ id: r.id, action: r.action.type, domains: r.condition.requestDomains?.length })),
    alarms: alarms.map(a => ({ name: a.name, next: new Date(a.scheduledTime).toISOString(), every: a.periodInMinutes })) };
  const url = URL.createObjectURL(new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" }));
  Object.assign(document.createElement("a"), { href: url, download: "neon-ad-blocker-debug.json" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$("devClearErrors").onclick = async () => { await store.remove(["errors", "activity"]); say("Errors and activity cleared."); };
$("devCopy").onclick = async () => { await navigator.clipboard.writeText($("devInfo").textContent); say("Build information copied."); };
$("devRules").onclick = async () => { $("devRulesOut").textContent = preview(await dnr.getDynamicRules(), 60000); };
$("devView").onclick = async () => {
  const key = $("devKey").value;
  if (!key) return;
  const value = (await store.get(key))[key], json = JSON.stringify(value, null, 2) || "";
  $("devStoreOut").textContent = key + ":\n" + preview(value);
  $("devEditBox").value = json.length < 100000 && key !== "unsafe" ? json : "";
};
$("devTest").onclick = async () => {
  if (!dnr.testMatchOutcome) return ($("devTestOut").textContent = "This Chrome can’t test rules (it needs an unpacked extension).");
  try {
    const url = $("devUrl").value.trim();
    new URL(url);
    const { matchedRules } = await dnr.testMatchOutcome({ url, type: $("devType").value, initiator: "https://example.com" });
    const host = new URL(url).hostname, { unsafe = [] } = await store.get("unsafe");
    const listed = unsafe.some(d => host === d || host.endsWith("." + d));
    $("devTestOut").textContent = (matchedRules.length ? "Matched: " + matchedRules.map(r => `${r.rulesetId || "dynamic"} #${r.ruleId}`).join(", ") : "No rule matched.") + (listed ? "\n" + host + " is on a downloaded list." : "");
  } catch (e) { $("devTestOut").textContent = "Enter a full address such as https://example.com/ad.js"; }
};
$("devUpdate").onclick = updateUnsafe;
$("devRebuild").onclick = async () => { await chrome.runtime.sendMessage({ rebuild: true }); say("Rules rebuilt."); devRefresh(); };
$("devClearLists").onclick = async () => {
  if (!confirm("Remove the downloaded lists? They download again at the next update.")) return;
  const { cosIndex = [] } = await store.get("cosIndex");
  await store.remove(["unsafe", "unsafeCount", "cosIndex", ...cosIndex.map(h => "cos:" + h), "listStats", "unsafeAt"]);
  say("Downloaded lists cleared.");
};
applyDev();

// Sidebar footer, under the last tab (System, or Developer when developer mode is on).
{
  const box = Object.assign(document.createElement("div"), { className: "navlinks" });
  box.style.cssText = "margin-top: 14px; padding: 12px 8px 0; border-top: 1px solid var(--line); font-size: 12px; color: var(--dim); display: grid; gap: 8px";
  const link = (href, text, icon) => {
    const a = Object.assign(document.createElement("a"), { href, target: "_blank", rel: "noopener noreferrer" });
    a.style.cssText = "display: flex; align-items: center; gap: 8px; color: var(--ink); text-decoration: none; font-size: 14px";
    if (icon) a.insertAdjacentHTML("beforeend", icon);
    a.append(text);
    return a;
  };
  const discord = '<svg width="20" height="20" viewBox="0 0 24 24" fill="#5865F2" aria-hidden="true"><path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.74 19.74 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.1 13.1 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.292a.074.074 0 0 1 .078-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .079.009c.12.1.246.199.373.293a.077.077 0 0 1-.006.127 12.3 12.3 0 0 1-1.873.892.076.076 0 0 0-.04.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.84 19.84 0 0 0 6.002-3.03.077.077 0 0 0 .031-.055c.5-5.177-.838-9.674-3.549-13.66a.06.06 0 0 0-.031-.028zM8.02 15.331c-1.183 0-2.157-1.086-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.095 2.157 2.419 0 1.333-.956 2.419-2.157 2.419zm7.975 0c-1.183 0-2.157-1.086-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.095 2.157 2.419 0 1.333-.946 2.419-2.157 2.419z"/></svg>';
  box.append(link("https://discord.gg/TCyUSF3dbH", "Join our community", discord), link("https://neonnextgeneration.com/", "Our site: neonnextgeneration.com"),
    Object.assign(document.createElement("span"), { textContent: NAB_BRAND }));
  nav.append(box);
}
