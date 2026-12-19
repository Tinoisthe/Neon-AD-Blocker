importScripts("/src/shared/errors.js", "/src/shared/domains.js", "/src/shared/companies.js", "/src/shared/extras.js", "/src/background/api-bg.js", "/src/background/vpn-bg.js", "/src/background/diag-bg.js", "/src/shared/safety.js", "/src/background/safety-bg.js");
const dnr = chrome.declarativeNetRequest;
const ALL = ["main_frame","sub_frame","script","image","xmlhttprequest","stylesheet","font","media","websocket","ping","object","other"];

// Rule 1 = everything off, 2 = your domains, 10-999 = paused sites, 1000+ = blocked images.
const EXTRA_ENTRIES = Object.values(NAB_EXTRAS).flatMap(Object.entries).filter(([, v]) => v[2]);
let needLists = false; // the big downloaded-list rules are rebuilt only when the list changes
// Fallbacks for rule rebuilding: one bad entry must not stop blocking.
let safeMode = 0; // 1 = rebuild with the basic rules only
const okDom = d => typeof d === "string" && d.length < 254 && /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/i.test(d);
async function sync() {
  const started = Date.now();
  const withLists = needLists; needLists = false;
  const { enabled = true, pausedSites = [], custom = [], stripParams = true, trackers = true, focus = false, focusList = [], saver = false, https = true, gpc = true, noCookies = true, noReferrer = false, noPing = true, noSocial = false, noMiners = true, noFrames = false, noFonts = false } = await chrome.storage.local.get(
    ["enabled", "pausedSites", "custom", "stripParams", "trackers", "focus", "focusList", "saver", "https", "gpc",
     "noCookies", "noReferrer", "noPing", "noSocial", "noMiners", "noFrames", "noFonts"]);
  const isListRule = id => (id >= 80 && id < 100) || (id >= 600 && id < 620);
  const removeRuleIds = (await dnr.getDynamicRules()).filter(r => r.id < 1000 && (withLists || !isListRule(r.id))).map(r => r.id);
  const addRules = pausedSites.filter(okDom).map((site, i) => ({
    id: i + 100, priority: 100, action: { type: "allowAllRequests" },
    condition: { requestDomains: [site], resourceTypes: ["main_frame"] }
  }));
  // Site fixes (from "Why isn't this site working?"): let chosen hosts through on that one site only.
  const { siteFixes = {} } = await chrome.storage.local.get("siteFixes");
  Object.entries(safeMode ? {} : siteFixes).filter(([site]) => okDom(site)).slice(0, 90).forEach(([site, f], i) => {
    const hosts = [...new Set([...(f.relax ? NAB_VERIFY : []), ...(f.hosts || [])])].filter(okDom);
    if (hosts.length) addRules.push({ id: 500 + i, priority: 50, action: { type: "allow" },
      condition: { requestDomains: hosts, initiatorDomains: [site, ...hosts], resourceTypes: ALL.filter(t => t !== "main_frame") } });
  });
  if (!enabled) addRules.push({ id: 1, priority: 100, action: { type: "allow" }, condition: { resourceTypes: ALL } });
  // The extension's own downloads (block lists, DNS checks, webhooks) must never be caught by its own block rules.
  addRules.push({ id: 950, priority: 100, action: { type: "allow" }, condition: { initiatorDomains: [chrome.runtime.id], resourceTypes: ALL } });
  if (custom.filter(okDom).length) addRules.push({ id: 2, priority: 1, action: { type: "block" }, condition: { requestDomains: custom.filter(okDom), resourceTypes: ALL } });
  if (stripParams) addRules.push({ id: 3, priority: 1,
    action: { type: "redirect", redirect: { transform: { queryTransform: { removeParams:
      ["utm_source","utm_medium","utm_campaign","utm_term","utm_content","fbclid","gclid","msclkid","mc_eid","igshid","dclid","yclid","twclid","ttclid","_hsenc","_hsmi","mkt_tok"] } } } },
    condition: { resourceTypes: ["main_frame"] } });
  if (trackers) addRules.push({ id: 4, priority: 1, action: { type: "block" }, condition: {
    requestDomains: ["google-analytics.com","hotjar.com","scorecardresearch.com","quantserve.com","mixpanel.com","clarity.ms","connect.facebook.net","analytics.tiktok.com","fullstory.com","segment.io","amplitude.com","crazyegg.com","mouseflow.com"],
    resourceTypes: ALL.filter(t => t !== "main_frame") } });
  const add = (id, action, condition) => addRules.push({ id, priority: 1, action, condition });
  if (focus && focusList.filter(okDom).length) add(5, { type: "block" }, { requestDomains: focusList.filter(okDom), resourceTypes: ["main_frame"] });
  if (saver) add(6, { type: "block" }, { resourceTypes: ["image", "media"] });
  if (https) add(7, { type: "upgradeScheme" }, { resourceTypes: ["main_frame"] });
  if (gpc) add(8, { type: "modifyHeaders", requestHeaders: [{ header: "sec-gpc", operation: "set", value: "1" }] }, { resourceTypes: ALL });
  const third = { domainType: "thirdParty", resourceTypes: ALL.filter(t => t !== "main_frame") };
  if (noCookies) addRules.push({ id: 9, priority: 1, condition: third, action: { type: "modifyHeaders",
    requestHeaders: [{ header: "cookie", operation: "remove" }], responseHeaders: [{ header: "set-cookie", operation: "remove" }] } });
  if (noReferrer) add(10, { type: "modifyHeaders", requestHeaders: [{ header: "referer", operation: "remove" }] }, third);
  if (noPing) add(11, { type: "block" }, { resourceTypes: ["ping"] });
  if (noSocial) add(12, { type: "block" }, { ...third, requestDomains: ["connect.facebook.net", "platform.twitter.com", "platform.linkedin.com", "assets.pinterest.com"] });
  if (noMiners) add(13, { type: "block" }, { requestDomains: ["coinhive.com", "coin-hive.com", "cryptoloot.pro", "webminepool.com"], resourceTypes: ALL });
  if (noFrames) add(14, { type: "block" }, { domainType: "thirdParty", resourceTypes: ["sub_frame"] });
  if (noFonts) add(15, { type: "block" }, { resourceTypes: ["font"] });
  const x = safeMode ? {} : await chrome.storage.local.get(NAB_KEYS);
  if (x.noScripts3p) add(16, { type: "block" }, { domainType: "thirdParty", resourceTypes: ["script"] });
  if (x.noSockets) add(17, { type: "block" }, { resourceTypes: ["websocket"] });
  if (x.noPlugins) add(18, { type: "block" }, { resourceTypes: ["object"] });
  if (x.dnt) add(19, { type: "modifyHeaders", requestHeaders: [{ header: "dnt", operation: "set", value: "1" }] }, { resourceTypes: ALL });
  EXTRA_ENTRIES.forEach(([key, v], i) => { if (x[key]) add(20 + i, v[3] || { type: "block" }, v[2]); });
  // Downloaded lists can hold up to 2 million domains, so they are split over rules 80-99 (100,000 each).
  const { unsafe = [] } = withLists && !safeMode ? await chrome.storage.local.get("unsafe") : {};
  for (let i = 0, n = 0; i < unsafe.length && n < 20; i += 100000, n++) {
    add(80 + n, { type: "block" }, { requestDomains: unsafe.slice(i, i + 100000), resourceTypes: ALL });
  }
  // Rules that only apply to third-party requests (EasyList and EasyPrivacy "$third-party" rules): the site itself still loads.
  const { unsafe3p = [] } = withLists && !safeMode ? await chrome.storage.local.get("unsafe3p") : {};
  for (let i = 0, n = 0; i < unsafe3p.length && n < 5; i += 100000, n++) {
    add(600 + n, { type: "block" }, { requestDomains: unsafe3p.slice(i, i + 100000), domainType: "thirdParty", resourceTypes: ALL.filter(t => t !== "main_frame") });
  }
  await dnr.updateDynamicRules({ removeRuleIds, addRules });
  perf({ syncMs: Date.now() - started, syncAt: Date.now(), syncRules: addRules.length, syncWithLists: withLists });
  nabEvent(`Rules rebuilt: ${addRules.length} active${withLists ? " (with lists)" : ""}`);
}
// Tries the full rule set; if that fails, the basic rules; if that fails too, clears our rules so nothing is left half-broken.
async function syncSafe() {
  const lists = needLists;
  try { return await sync(); } catch (e) { nabLog(e, "updating rules"); }
  safeMode = 1; needLists = lists;
  try {
    await sync();
    nabEvent("Rules rebuilt in safe mode (basic rules only) after an error");
    return;
  } catch (e) { nabLog(e, "updating rules (safe mode)"); } finally { safeMode = 0; needLists = true; }
  try {
    const ids = (await dnr.getDynamicRules()).filter(r => r.id < 1000).map(r => r.id);
    await dnr.updateDynamicRules({ removeRuleIds: ids });
    nabEvent("Custom rules cleared after repeated errors. The built-in ad list is still active.");
  } catch (e) { nabLog(e, "updating rules (clear)"); }
}
let queue = Promise.resolve();
// Timings for the Developer page. Kept in session storage, so they cost almost nothing.
const perfData = {};
const perf = o => { Object.assign(perfData, o); chrome.storage.session.set({ perf: perfData }).catch(() => {}); };
// Several quick changes become one rebuild.
let rebuildQueued = false;
const resync = () => {
  if (rebuildQueued) return queue;
  rebuildQueued = true;
  return (queue = queue.then(() => { rebuildQueued = false; return syncSafe(); }).catch(e => { rebuildQueued = false; nabLog(e, "updating rules"); }));
};
chrome.storage.onChanged.addListener((c, area) => {
  if (area === "local" && (c.unsafe || c.unsafe3p)) needLists = true;
  if (area === "local" && (c.unsafe || c.unsafe3p || NAB_KEYS.some(k => c[k]) || c.enabled || c.pausedSites || c.siteFixes || c.custom || c.stripParams || c.trackers || c.focus || c.focusList || c.saver || c.https || c.gpc || c.noCookies || c.noReferrer || c.noPing || c.noSocial || c.noMiners || c.noFrames || c.noFonts)) resync();
});

// Auto-close pop-ups. Each new tab is watched for 15 seconds to catch redirects.
const hostOf = url => { try { return new URL(url).hostname; } catch { return ""; } };
const within = (h, list) => list.some(d => h === d || h.endsWith("." + d));
const site = h => h.split(".").slice(/\.(com|net|org|co|gov|edu)\.\w\w$/.test(h) ? -3 : -2).join(".");

// The downloaded list is kept as a Set so each check is a few lookups, even with millions of domains.
let unsafeCache;
const getUnsafe = async () => (unsafeCache ||= new Set((await chrome.storage.local.get("unsafe")).unsafe || []));
chrome.storage.onChanged.addListener((c, area) => { if (area === "local" && c.unsafe) unsafeCache = null; });
const inSet = (h, set) => { const p = h.split("."); for (let i = 0; i < p.length - 1; i++) if (set.has(p.slice(i).join("."))) return true; return false; };

let logQueue = Promise.resolve();
// Search results, including right-click "Search Google for…", are never pop-ups.
function isSearch(url) {
  try {
    const { hostname, pathname } = new URL(url);
    if (hostname === "lens.google.com") return true;
    if (/^(www\.)?google\.(com|[a-z]{2}|com?\.[a-z]{2})$/.test(hostname)) return /^\/(search|searchbyimage)$/.test(pathname);
    if (/^(www\.)?bing\.com$/.test(hostname)) return pathname === "/search";
    return /^(duckduckgo\.com|search\.brave\.com|search\.yahoo\.com)$/.test(hostname);
  } catch { return false; }
}
async function check(tabId, url, from, mine) {
  const s = await chrome.storage.local.get(["enabled", "autoClose", "pausedSites", "allowed", "custom", "smartBlock", "siteFixes"]);
  const h = hostOf(url);
  const { enabled = true, autoClose = "strict", pausedSites = [], allowed = [], custom = [] } = s;
  if (!h || !enabled || autoClose === "off" || within(from, pausedSites) || within(h, allowed)) return;
  const listed = within(h, [...NAB_DOMAINS, ...custom]) || inSet(h, await getUnsafe());
  // Smart blocking: a new tab that looks like an ad and that you did not open by clicking a link.
  const smart = s.smartBlock !== false && !mine && !Object.entries(s.siteFixes || {}).some(([d, f]) => f.noSmart && within(from, [d])) && nabSmart(url, from);
  if (!listed && !smart && !(!mine && !isSearch(url) && autoClose === "strict" && from && site(h) !== site(from))) {
    nabEvent(`Kept new tab: ${h} (from ${from || "unknown"})`);
    return;
  }
  try { await chrome.tabs.remove(tabId); } catch { return; }
  nabEvent(`Closed pop-up: ${h} (from ${from || "unknown"})`);
  await (logQueue = logQueue.then(async () => {
    const { log = [] } = await chrome.storage.local.get("log");
    await chrome.storage.local.set({ log: [{ host: h, from, at: Date.now() }, ...log].slice(0, 50) });
  }).catch(e => nabLog(e, "history")));
}

// The watch is registered at once so an early redirect can't slip past it.
const pending = new Map();
// Links you pressed yourself (left, middle or right button) in the last minute.
const chosen = new Map();
const youChose = url => Date.now() - (chosen.get(url) || 0) < 60000;
chrome.runtime.onMessage.addListener(m => {
  if (!m.clicked) return;
  for (const [url, at] of chosen) if (Date.now() - at > 60000) chosen.delete(url);
  chosen.set(m.clicked, Date.now());
});

chrome.webNavigation.onCreatedNavigationTarget.addListener(d => {
  const ready = (async () => {
    const from = hostOf((await chrome.tabs.get(d.sourceTabId).catch(() => ({}))).url);
    const mine = youChose(d.url);
    const watch = { from, at: Date.now(), mine };
    await chrome.storage.session.set({ ["p" + d.tabId]: watch });
    return watch;
  })();
  pending.set(d.tabId, ready);
  ready.then(w => check(d.tabId, d.url, w.from, w.mine));
});
async function recheck(tabId, url) {
  const w = (await pending.get(tabId)) || (await chrome.storage.session.get("p" + tabId))["p" + tabId];
  if (w && Date.now() - w.at < 15000) check(tabId, url, w.from, w.mine);
}
chrome.webNavigation.onBeforeNavigate.addListener(d => { if (d.frameId === 0) recheck(d.tabId, d.url); });
// Catches server redirects, which don't start a new navigation.
chrome.tabs.onUpdated.addListener((tabId, change) => { if (change.url) recheck(tabId, change.url); });
chrome.tabs.onRemoved.addListener(id => pending.delete(id));

function setSeasonIcon() {
  const name = new Date().getMonth() === 11 ? "santa" : "fox";
  chrome.action.setIcon({ path: { 16: `icons/${name}16.png`, 32: `icons/${name}32.png` } });
}

chrome.runtime.onStartup.addListener(setSeasonIcon);

chrome.runtime.onInstalled.addListener(async () => {
  // The admin PIN was removed: delete any saved PIN so nobody is locked out, and carry the old FMHY switch over.
  const old = await chrome.storage.local.get(["unsafeList"]);
  await chrome.storage.local.remove(["pin", "cosmetic"]);
  if (old.unsafeList === "off") await chrome.storage.local.set({ listFmhy: false, listFmhyHosts: false, listFmhyBasic: false });
  await chrome.storage.local.remove("unsafeList");
  const { strictByDefault } = await chrome.storage.local.get("strictByDefault");
  if (!strictByDefault) await chrome.storage.local.set({ autoClose: "strict", strictByDefault: true });
  // Privacy and tracking switches are on by default: switch on any that were never set (a switch you turned off stays off).
  const have = await chrome.storage.local.get([...NAB_DEFAULT_ON, "dns"]);
  const fresh = Object.fromEntries(NAB_DEFAULT_ON.filter(k => have[k] === undefined).map(k => [k, true]));
  if (have.dns === undefined) fresh.dns = NAB_DEFAULT_DNS;
  if (Object.keys(fresh).length) await chrome.storage.local.set(fresh);
  setSeasonIcon();
  await (queue = queue.then(async () => {
    const old = (await dnr.getDynamicRules())
      .filter(r => r.id >= 1000 && r.condition.resourceTypes?.includes("script")).map(r => r.id);
    await dnr.updateDynamicRules({ removeRuleIds: old });
    await syncSafe();
  }).catch(e => nabLog(e, "install")));
  await dnr.setExtensionActionOptions({ displayActionCountAsBadgeText: true });
  chrome.action.setBadgeBackgroundColor({ color: "#7c3aed" });
  chrome.contextMenus.removeAll(() => chrome.contextMenus.create({
    id: "block-image", title: "Block this ad image", contexts: ["image"]
  }, () => {
    chrome.contextMenus.create({ id: "block-link", title: "Block this link\u2019s website", contexts: ["link"] });
    chrome.contextMenus.create({ id: "zap", title: "Hide something on this page", contexts: ["page", "frame"] });
  }));
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "block-link") {
    const h = hostOf(info.linkUrl).replace(/^www\./, "");
    if (!h.includes(".") || h === hostOf(info.pageUrl).replace(/^www\./, "")) return;
    const { custom = [] } = await chrome.storage.local.get("custom");
    await chrome.storage.local.set({ custom: [...new Set([...custom, h])] });
    return;
  }
  if (info.menuItemId !== "block-image" || !/^https?:/.test(info.srcUrl || "")) return;
  const rules = await dnr.getDynamicRules();
  const id = Math.max(999, ...rules.map(r => r.id)) + 1;
  await dnr.updateDynamicRules({
    addRules: [{
      id, priority: 1, action: { type: "block" },
      condition: { urlFilter: "|" + info.srcUrl.split("#")[0] + "|", resourceTypes: ["image"] }
    }]
  });
  chrome.tabs.sendMessage(tab.id, { hide: info.srcUrl }, { frameId: info.frameId }).catch(() => {});
});

chrome.commands.onCommand.addListener(async (command, tab) => {
  const h = hostOf(tab?.url);
  if (command === "hide-element") return chrome.tabs.sendMessage(tab.id, { zap: true }, { frameId: 0 }).catch(() => {});
  if (command !== "toggle-site" || !h) return;
  await chrome.alarms.clear("resume:" + h);
  const { pausedSites = [] } = await chrome.storage.local.get("pausedSites");
  await chrome.storage.local.set({ pausedSites: within(h, pausedSites) ? pausedSites.filter(s => !within(h, [s])) : [...pausedSites, h] });
  await queue;
  chrome.tabs.reload(tab.id);
});

chrome.alarms.onAlarm.addListener(async ({ name }) => {
  if (!name.startsWith("resume:")) return;
  const { pausedSites = [] } = await chrome.storage.local.get("pausedSites");
  await chrome.storage.local.set({ pausedSites: pausedSites.filter(s => s !== name.slice(7)) });
});

// Context menu extras, OFF badge, tooltip and first-run page.
chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === "install") chrome.runtime.openOptionsPage();
  showState();
});
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "zap") chrome.tabs.sendMessage(tab.id, { zap: true }, { frameId: 0 }).catch(() => {});
});
async function showState() {
  const { enabled = true } = await chrome.storage.local.get("enabled");
  chrome.action.setBadgeText({ text: enabled ? "" : "OFF" });
  chrome.action.setTitle({ title: `Neon Ad Blocker: ${enabled ? "on" : "off"}` });
}
chrome.runtime.onStartup.addListener(showState);
chrome.storage.onChanged.addListener(c => c.enabled && showState());

// Drop timers for sites that are no longer paused, and forget closed tabs.
chrome.storage.onChanged.addListener(async c => {
  if (!c.pausedSites) return;
  const paused = c.pausedSites.newValue || [];
  for (const { name } of await chrome.alarms.getAll()) {
    if (name.startsWith("resume:") && !paused.includes(name.slice(7))) chrome.alarms.clear(name);
  }
});
chrome.tabs.onRemoved.addListener(id => chrome.storage.session.remove("p" + id));
// An address you type yourself is not a pop-up.
// Remember the last real page of each tab, so an ad that hijacks the tab can be sent back to it.
chrome.webNavigation.onCommitted.addListener(d => {
  if (d.frameId === 0 && /^https?:/.test(d.url)) chrome.storage.session.set({ ["last" + d.tabId]: d.url });
});
chrome.tabs.onRemoved.addListener(id => chrome.storage.session.remove("last" + id));
chrome.webNavigation.onCommitted.addListener(d => {
  if (d.frameId === 0 && d.transitionQualifiers.includes("from_address_bar")) chrome.storage.session.remove("p" + d.tabId);
});

// DNS protection: ask a filtering resolver about each site you open.
const RESOLVERS = { security: "https://security.cloudflare-dns.com/dns-query", family: "https://family.cloudflare-dns.com/dns-query" };
const answers = new Map();
// If the first resolver cannot be reached, the next one is asked. Standard DNS-over-HTTPS (binary) is used for the
// backups, so any resolver that follows the standard works. A blocked site is one the resolver answers with 0.0.0.0.
const BACKUPS = {
  security: ["https://dns.adguard-dns.com/dns-query", "https://dns.adguard.com/dns-query"],
  family: ["https://family.adguard-dns.com/dns-query", "https://dns-family.adguard.com/dns-query"]
};
const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
function dnsPacket(host) {
  const out = [0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0];
  for (const label of host.split(".")) { out.push(label.length); for (const c of label) out.push(c.charCodeAt(0) & 127); }
  out.push(0, 0, 1, 0, 1); // end of name, type A, class IN
  return new Uint8Array(out);
}
function dnsSaysBlocked(buf) {
  const v = new Uint8Array(buf);
  if (v.length < 12) throw new Error("Bad DNS answer");
  const skipName = p => { while (p < v.length) { const n = v[p]; if (n === 0) return p + 1; if ((n & 192) === 192) return p + 2; p += n + 1; } return p; };
  let pos = 12;
  for (let i = v[4] << 8 | v[5]; i > 0; i--) pos = skipName(pos) + 4;
  for (let i = v[6] << 8 | v[7]; i > 0 && pos < v.length; i--) {
    pos = skipName(pos);
    const type = v[pos] << 8 | v[pos + 1], len = v[pos + 8] << 8 | v[pos + 9];
    if (type === 1 && len === 4 && v.slice(pos + 10, pos + 14).every(x => x === 0)) return true;
    pos += 10 + len;
  }
  return false;
}
const asks = {
  json: async (mode, host) => {
    const res = await fetch(`${RESOLVERS[mode]}?name=${encodeURIComponent(host)}&type=A`,
      { headers: { accept: "application/dns-json" }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) throw new Error("DNS lookup failed: " + res.status);
    return ((await res.json()).Answer || []).some(a => a.data === "0.0.0.0");
  },
  wire: async (url, host) => {
    const res = await fetch(`${url}?dns=${b64url(dnsPacket(host))}`,
      { headers: { accept: "application/dns-message" }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) throw new Error("DNS lookup failed: " + res.status);
    return dnsSaysBlocked(await res.arrayBuffer());
  }
};
let dnsFirst = {}; // the resolver that worked last time is tried first
async function dnsBlocked(mode, host) {
  const key = mode + host, hit = answers.get(key);
  if (hit && Date.now() - hit.at < 600000) return hit.blocked;
  const tries = [["Cloudflare", () => asks.json(mode, host)], ...(BACKUPS[mode] || []).map(u => [hostOf(u), () => asks.wire(u, host)])];
  const start = dnsFirst[mode] || 0, failures = [];
  for (let n = 0; n < tries.length; n++) {
    const i = (start + n) % tries.length, [label, run] = tries[i];
    try {
      const blocked = await run();
      if (i !== start) nabEvent(`DNS protection: ${tries[start][0]} unreachable, used ${label}`);
      dnsFirst[mode] = i;
      answers.set(key, { blocked, at: Date.now() });
      return blocked;
    } catch (e) { failures.push(`${label}: ${String(e.message || e).slice(0, 60)}`); }
  }
  throw new Error("No DNS resolver reachable (" + failures.join("; ") + ")");
}
chrome.webNavigation.onBeforeNavigate.addListener(async d => {
  const host = hostOf(d.url);
  if (d.frameId !== 0 || !/^https?:/.test(d.url) || !/[a-z]/.test(host) || !host.includes(".")) return;
  const { dns = NAB_DEFAULT_DNS, enabled = true, pausedSites = [] } = await chrome.storage.local.get(["dns", "enabled", "pausedSites"]);
  if (!enabled || !RESOLVERS[dns] || within(host, pausedSites)) return;
  try {
    const bad = await dnsBlocked(dns, host);
    nabEvent(`DNS check: ${host} ${bad ? "blocked" : "allowed"}`);
    if (bad) await showBlocked(d.tabId, host, d.url, { why: "DNS protection (Cloudflare) flagged this site.", key: "dns", label: "DNS protection" });
  } catch (e) { if (!/No tab with id/.test(e.message)) nabLog(e, "DNS protection"); }
});

// Block lists: downloaded when the browser starts and then every 5 hours, so they stay current.
// Understands plain domains, hosts files, ||domain^ filters and simple "site##selector" hide rules.
const DOMAIN = /^[a-z0-9_]([a-z0-9_-]*[a-z0-9])?(\.[a-z0-9_]([a-z0-9_-]*[a-z0-9])?)*\.[a-z][a-z0-9-]*$/;
const UNSUPPORTED = /:(has-text|xpath|matches-[\w-]+|style|remove|upward|-abp-[\w-]+|contains|watch-attr|min-text-length|others|nth-ancestor|if|if-not)\(|\+js\(|[{}]/;
const MAX_HIDE = 50000;
// Turns the part after "##" into a rule: a plain CSS selector (string), or [kind, selector, argument] for
// "hide if text matches" (T), "remove class" (C) and "remove attribute" (A). Anything fancier is skipped.
function cosmeticRule(sel) {
  if (!sel || sel.length > 300) return null;
  const js = /^\+js\((.*)\)$/.exec(sel);
  if (js) {
    const [name, a = "", ...rest] = js[1].split(",").map(x => x.trim()), extra = rest.join(",").trim();
    if (extra && (UNSUPPORTED.test(extra) || /:(has-text|contains)\(/.test(extra))) return null;
    const names = a.split("|").filter(Boolean);
    if (/^(rc|remove-class)$/.test(name) && names.length && names.every(n => /^[\w-]+$/.test(n))) return ["C", extra || names.map(n => "." + n).join(","), names.join("|")];
    if (/^(ra|remove-attr)$/.test(name) && names.length && names.every(n => /^[\w:-]+$/.test(n))) return ["A", extra || names.map(n => `[${n}]`).join(","), names.join("|")];
    return null;
  }
  const t = /^(.+?):(?:has-text|-abp-contains|contains)\((.+)\)$/.exec(sel);
  if (t) {
    if (UNSUPPORTED.test(t[1]) || /:(has-text|contains|-abp-contains)\(/.test(t[1])) return null;
    if (/\)\s*:[a-z-]+\(/.test(t[2])) return null;
    const re = /^\/(.*)\/([a-z]*)$/.exec(t[2]);
    if (re) { try { new RegExp(re[1], re[2]); } catch { return null; } }
    return ["T", t[1], t[2]];
  }
  return UNSUPPORTED.test(sel) ? null : sel;
}
// Options a domain rule may carry and still be turned into a plain domain block.
// "important", "document" and similar still mean the whole domain is bad. "third-party" means only when another site loads it.
const WHOLE_DOMAIN_OPTIONS = new Set(["all", "document", "doc", "popup", "important"]);
function ruleScope(options) {
  let third = false;
  for (const o of options.toLowerCase().split(",")) {
    if (o === "third-party" || o === "3p") third = true;
    else if (!WHOLE_DOMAIN_OPTIONS.has(o)) return ""; // script-only, image-only, domain=… and so on can't be a domain block
  }
  return third ? "3p" : "all";
}
// domains: block everywhere. thirdParty: block only when loaded by another site. hide: page-hiding rules (null = skip them).
function parseList(text, domains, hide, thirdParty) {
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line || line[0] === "!" || line[0] === "[" || line.startsWith("@@")) continue;
    // Hide rules: "site.com,other.com##.selector"
    const at = line.indexOf("##");
    if (at > 0) {
      if (!hide) continue;
      const rule = cosmeticRule(line.slice(at + 2).trim());
      if (!rule || hide.count >= MAX_HIDE) continue;
      for (const site of line.slice(0, at).split(",")) {
        const h = site.trim().toLowerCase();
        if (!DOMAIN.test(h)) continue;
        const rows = (hide.rules[h] ||= []);
        if (rows.length < 200 && !rows.some(r => String(r) === String(rule))) { rows.push(rule); hide.count++; }
      }
      continue;
    }
    if (line[0] === "#" || /#[@?$%]+#/.test(line)) continue;
    let d, target = domains;
    if (line.startsWith("||")) {
      const m = /^\|\|([^/^$*|:]+)\^?(?:\$(.+))?$/.exec(line);
      if (!m) continue;
      d = m[1];
      if (m[2]) {
        const scope = ruleScope(m[2]);
        if (!scope) continue;
        if (scope === "3p") { if (!thirdParty) continue; target = thirdParty; }
      }
    } else {
      d = line.split("#")[0].trim().split(/\s+/).pop();
    }
    d = d.toLowerCase().replace(/^\*\./, "").replace(/\.$/, "");
    if (DOMAIN.test(d) && d !== "localhost.localdomain" && d.includes(".")) target.add(d);
  }
}
async function updateUnsafe() {
  const s = await chrome.storage.local.get({ ...Object.fromEntries(NAB_LISTS.map(l => [l.key, l.def])), api: null, devMode: false });
  const sources = [...NAB_LISTS.filter(l => s[l.key]), ...(s.api?.lists || []).map(url => ({ key: "api:" + url, label: url, urls: [url] }))];
  try {
    const all = new Set(), all3p = new Set(), hide = { rules: {}, count: 0 }, failed = [], stats = {};
    // All lists download at the same time; each tries its addresses in order. They are then read one by one.
    const fetchFirst = async src => {
      let why = "";
      for (const url of src.urls) {
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const res = await fetch(url, { cache: "no-cache", signal: AbortSignal.timeout(90000) });
            if (!res.ok) throw new Error(`Download failed (${res.status}): ${url}`);
            return { text: await res.text(), url };
          } catch (e) {
            why = String(e.message || e).slice(0, 120);
            nabEvent(`List address failed, trying the next one: ${why}`);
            if (!(e instanceof TypeError) || attempt) break; // a network error gets one more try; other errors move on
            await new Promise(r => setTimeout(r, 2500));
          }
        }
      }
      return { why };
    };
    // Six at a time, so a slow or busy connection is not hit with every download at once.
    const pool = async (items, size, fn) => {
      const out = new Array(items.length);
      let next = 0;
      await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
        while (next < items.length) { const i = next++; out[i] = await fn(items[i]); }
      }));
      return out;
    };
    if (sources.length && navigator.onLine === false) {
      nabEvent("Block list update skipped: no internet connection. It will try again soon.");
      chrome.alarms.create("unsafe-retry", { delayInMinutes: 10 });
      return { ok: false, status: "You appear to be offline. The lists will update when you are back online." };
    }
    const t0 = Date.now(), got = await pool(sources, 6, fetchFirst), t1 = Date.now();
    const errs = [];
    for (let i = 0; i < sources.length; i++) {
      const src = sources[i], g = got[i];
      if (g.text == null) {
        // Only a list whose every address failed counts as an error.
        errs.push({ name: src.label || src.key, why: g.why });
        failed.push(src.urls[0]);
        stats[src.key] = { ok: false, why: g.why, url: hostOf(src.urls[0]), at: Date.now() };
        continue;
      }
      const before = all.size, before3p = all3p.size, beforeHide = hide.count;
      parseList(g.text, all, src.cosmetic === false ? null : hide, all3p);
      got[i] = null; // let the downloaded text go
      stats[src.key] = { ok: true, added: all.size - before, thirdParty: all3p.size - before3p, hidden: hide.count - beforeHide, url: hostOf(g.url), at: Date.now() };
      if (s.devMode) nabEvent(`List ${src.label || src.key}: +${all.size - before} domains, +${hide.count - beforeHide} hide rules from ${hostOf(g.url)}`);
    }
    if (errs.length) {
      if (errs.length >= 3 && errs.every(e => /failed to fetch|network|timed? ?out|aborted/i.test(e.why))) {
        // Everything failing the same way points at the connection, not at the lists.
        const { vpn, st3pXhr } = await chrome.storage.local.get(["vpn", "st3pXhr"]);
        const server = vpn?.servers?.[vpn.active];
        const hints = [server ? `The VPN server “${server.name}” is switched on. If it isn't running, every download fails: turn the VPN off to test.` : "",
          st3pXhr ? "“Block third-party data requests” is on." : "",
          "Otherwise check your internet connection, any proxy, and your firewall or antivirus."].filter(Boolean).join(" ");
        nabLog(new Error(`${errs.length} of ${sources.length} block lists couldn't be downloaded (${errs[0].why}). ${hints}`), "unsafe list");
      } else for (const e of errs) nabLog(new Error(`${e.name}: ${e.why}`), "unsafe list");
      chrome.alarms.create("unsafe-retry", { delayInMinutes: 10 });
    } else chrome.alarms.clear("unsafe-retry");
    perf({ listDownloadMs: t1 - t0, listParseMs: Date.now() - t1, listAt: Date.now(), listSources: sources.length, listFailed: failed.length });
    // One broken source must not stop the others, or wipe what was already loaded.
    const { cosIndex = [] } = await chrome.storage.local.get("cosIndex");
    if (failed.length) {
      const old = await chrome.storage.local.get(["unsafe", "unsafe3p", ...cosIndex.map(h => "cos:" + h)]);
      for (const d of old.unsafe || []) all.add(d);
      for (const d of old.unsafe3p || []) all3p.add(d);
      for (const h of cosIndex) {
        const rows = old["cos:" + h] || [];
        const mine = (hide.rules[h] ||= []);
        for (const r of rows) if (mine.length < 200 && !mine.some(m => String(m) === String(r))) mine.push(r);
      }
    }
    if (sources.length && !all.size && !hide.count) throw new Error("The downloaded lists had no domains");
    const unsafe = [...all].slice(0, NAB_MAX_DOMAINS);
    for (const d of all) all3p.delete(d); // already blocked everywhere
    const unsafe3p = [...all3p].slice(0, 500000);
    const saved = { unsafe, unsafe3p, unsafeCount: unsafe.length + unsafe3p.length, cosIndex: Object.keys(hide.rules), listStats: stats, unsafeAt: Date.now() };
    for (const [h, rows] of Object.entries(hide.rules)) saved["cos:" + h] = rows;
    await chrome.storage.local.set(saved);
    const stale = cosIndex.filter(h => !hide.rules[h]).map(h => "cos:" + h);
    if (stale.length) await chrome.storage.local.remove(stale);
    nabEvent(`Block lists updated: ${unsafe.length} domains, ${unsafe3p.length} third-party-only domains, ${hide.count} hide rules`);
    return { ok: !failed.length, status: `Loaded ${unsafe.length.toLocaleString()} blocked domains, ${unsafe3p.length.toLocaleString()} third-party-only domains and ${hide.count.toLocaleString()} hide rules.` + (failed.length ? ` ${failed.length} list(s) failed; see the error log.` : "") };
  } catch (e) {
    nabLog(e, "unsafe list");
    return { ok: false, status: "Couldn’t download a list. See the error log." };
  }
}
const scheduleUnsafe = () => chrome.alarms.create("unsafe", { periodInMinutes: NAB_UPDATE_MINUTES });
chrome.runtime.onInstalled.addListener(() => { needLists = true; scheduleUnsafe(); updateUnsafe(); });
chrome.runtime.onStartup.addListener(async () => {
  scheduleUnsafe();
  const { unsafeAt = 0 } = await chrome.storage.local.get("unsafeAt");
  if (Date.now() - unsafeAt > NAB_UPDATE_MINUTES * 60000) updateUnsafe();
});
chrome.alarms.onAlarm.addListener(a => (a.name === "unsafe" || a.name === "unsafe-retry") && updateUnsafe());
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg.updateUnsafe) return;
  scheduleUnsafe();
  updateUnsafe().then(reply);
  return true;
});

// Activity log: record what the extension does.
const short = url => { try { const u = new URL(url); return (u.host + u.pathname).slice(0, 160); } catch { return url; } };
// Chrome only reports individual blocked requests for unpacked (Load unpacked) extensions.
// Only real blocks are logged. Header-changing rules (GPC, Do Not Track and so on) match nearly
// every request without blocking anything.
let ruleActions;
const seen = new Map();
chrome.storage.onChanged.addListener((c, area) => { if (area === "local") ruleActions = null; });
dnr.onRuleMatchedDebug?.addListener(async ({ request, rule }) => {
  if (rule.rulesetId !== "ads") {
    ruleActions ||= dnr.getDynamicRules().then(all => new Map(all.map(r => [r.id, r.action.type])));
    if ((await ruleActions).get(rule.ruleId) !== "block") return;
  }
  const by = rule.rulesetId === "ads" ? "ad list" : rule.ruleId === 2 ? "your blocked list"
    : rule.ruleId >= 80 && rule.ruleId < 100 ? "downloaded list" : rule.ruleId >= 1000 ? "blocked image" : "setting";
  const line = `Blocked by ${by} on ${hostOf(request.initiator) || "address bar or link"}: ${request.type} ${short(request.url)}`;
  if (Date.now() - (seen.get(line) || 0) < 10000) return;
  if (seen.size > 500) seen.clear();
  seen.set(line, Date.now());
  nabEvent(line);
});
chrome.runtime.onInstalled.addListener(d => nabEvent(`Extension ${d.reason}: version ${chrome.runtime.getManifest().version}`));
chrome.runtime.onStartup.addListener(() => nabEvent("Browser started"));
// Settings check: a damaged or wrongly typed setting (from a bad import, say) is put back to a safe value instead of breaking things.
const HEAL = { enabled: "boolean", autoClose: "mode", custom: "array", allowed: "array", pausedSites: "array", focusList: "array", zaps: "object", siteFixes: "object" };
async function healSettings() {
  const got = await chrome.storage.local.get(Object.keys(HEAL)), fix = {};
  for (const [k, t] of Object.entries(HEAL)) {
    const v = got[k];
    if (v === undefined) continue;
    const ok = t === "array" ? Array.isArray(v) : t === "object" ? !!v && typeof v === "object" && !Array.isArray(v)
      : t === "mode" ? ["listed", "strict", "off"].includes(v) : typeof v === t;
    if (!ok) fix[k] = t === "array" ? [] : t === "object" ? {} : t === "mode" ? "strict" : true;
    else if (t === "array" && v.some(e => typeof e !== "string")) fix[k] = v.filter(e => typeof e === "string");
  }
  if (!Object.keys(fix).length) return;
  await chrome.storage.local.set(fix);
  nabLog(new Error("Repaired settings: " + Object.keys(fix).join(", ")), "settings check");
}
healSettings().catch(e => nabLog(e, "settings check"));
chrome.contextMenus.onClicked.addListener(info => nabEvent(`Right-click menu: ${info.menuItemId}`));
chrome.commands.onCommand.addListener(command => nabEvent(`Shortcut: ${command}`));
chrome.alarms.onAlarm.addListener(a => nabEvent(`Timer fired: ${a.name}`));
const QUIET = ["updateUrl", "updateCheck", "hookState", "vpn", "stats", "activity", "errors", "log", "backup", "unsafeAt", "unsafeCount", "cosIndex", "listStats"];
chrome.storage.onChanged.addListener((c, area) => {
  if (area !== "local") return;
  for (const [key, { newValue }] of Object.entries(c)) {
    if (QUIET.includes(key) || key.startsWith("cos:")) continue;
    const value = Array.isArray(newValue) ? `${newValue.length} items` : typeof newValue === "object" ? "updated" : String(newValue).slice(0, 60);
    nabEvent(`Setting ${key}: ${value}`);
  }
});

// Live connections: which domains each site contacts. Kept only until the browser closes.
let live = { rows: {}, ticks: {} }, liveTimer;
const liveReady = chrome.storage.session.get("live").then(s => { if (s.live) live = s.live; });
let dayBuffer = {};
async function saveStats() {
  const add = dayBuffer;
  dayBuffer = {};
  if (!Object.keys(add).length) return;
  const { stats = {} } = await chrome.storage.local.get("stats");
  for (const [day, d] of Object.entries(add)) {
    const t = (stats[day] ||= { blocked: 0, tabs: 0, hosts: {} });
    t.blocked += d.blocked; t.tabs += d.tabs;
    for (const [h, n] of Object.entries(d.hosts)) t.hosts[h] = (t.hosts[h] || 0) + n;
    t.hosts = Object.fromEntries(Object.entries(t.hosts).sort((a, b) => b[1] - a[1]).slice(0, 50));
  }
  await chrome.storage.local.set({ stats: Object.fromEntries(Object.entries(stats).sort().slice(-30)) });
}
async function note(from, host, field, type) {
  await liveReady;
  if (!host) return;
  const key = `${from} ${host}`;
  const row = live.rows[key] ||= { from, host, count: 0, blocked: 0, tabs: 0, at: 0 };
  row[field]++;
  if (field === "count" && type) (row.types ||= {})[type] = (row.types[type] || 0) + 1;
  if (field === "blocked") {
    const feed = (live.feed ||= []);
    feed.push({ at: Date.now(), from, host, type: type || "" });
    if (feed.length > 60) feed.shift();
    const t = Math.floor(Date.now() / 2000), ticks = (live.bticks ||= {});
    ticks[t] = (ticks[t] || 0) + 1;
    for (const old in ticks) if (old < t - 30) delete ticks[old];
  }
  if (field !== "count") {
    const day = new Date().toLocaleDateString("en-CA");
    const d = (dayBuffer[day] ||= { blocked: 0, tabs: 0, hosts: {} });
    d[field]++;
    d.hosts[host] = (d.hosts[host] || 0) + 1;
  }
  row.at = Date.now();
  if (field === "count") {
    const t = Math.floor(Date.now() / 2000);
    live.ticks[t] = (live.ticks[t] || 0) + 1;
    for (const old in live.ticks) if (old < t - 30) delete live.ticks[old];
  }
  liveTimer ||= setTimeout(() => {
    liveTimer = 0;
    saveStats().catch(e => nabLog(e, "statistics"));
    live.rows = Object.fromEntries(Object.entries(live.rows).sort((a, b) => b[1].at - a[1].at).slice(0, 400));
    chrome.storage.session.set({ live }).catch(e => nabLog(e, "live view"));
  }, 2000);
}
const urls = { urls: ["<all_urls>"] };
const pageOf = d => hostOf(d.initiator) || (d.type === "main_frame" ? "(address bar or link)" : "(unknown)");
// Counting every request costs time, so it only runs while the Live tab is open (it pings every 2 seconds).
let liveUntil = 0;
chrome.runtime.onMessage.addListener(m => { if (m.liveBeat) liveUntil = Date.now() + 6000; });
chrome.webRequest.onBeforeRequest.addListener(d => { if (Date.now() < liveUntil && d.tabId >= 0) note(pageOf(d), hostOf(d.url), "count", d.type); }, urls);
let devLogBlocked = false;
chrome.storage.local.get("devLogBlocked").then(s => (devLogBlocked = !!s.devLogBlocked));
chrome.storage.onChanged.addListener((c, area) => area === "local" && c.devLogBlocked && (devLogBlocked = !!c.devLogBlocked.newValue));
chrome.webRequest.onErrorOccurred.addListener(d => {
  if (devLogBlocked && d.error === "net::ERR_BLOCKED_BY_CLIENT") nabEvent(`Blocked ${d.type} ${short(d.url)} on ${pageOf(d)}`);
  if (d.tabId >= 0 && d.error === "net::ERR_BLOCKED_BY_CLIENT") note(pageOf(d), hostOf(d.url), "blocked", d.type);
}, urls);
chrome.webNavigation.onCreatedNavigationTarget.addListener(async d => {
  const tab = await chrome.tabs.get(d.sourceTabId).catch(() => ({}));
  note(hostOf(tab.url) || "(unknown)", hostOf(d.url), "tabs");
});
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg.clearLive) return;
  live = { rows: {}, ticks: {} };
  chrome.storage.session.set({ live }).then(() => reply(true));
  return true;
});

// Works out why one of our rules blocked a page, so the "Site blocked" page can offer to turn it off.
const EXTRA_RULES = Object.values(NAB_EXTRAS).flatMap(Object.entries).filter(([, v]) => v[2]).map(([key, v]) => ({ key, label: v[0] }));
const STATIC_RULES = { 2: { key: "custom", label: "Your blocked domains" }, 4: { key: "trackers", label: "Block common trackers" },
  5: { key: "focus", label: "Focus mode" }, 12: { key: "noSocial", label: "Block social media widgets" },
  13: { key: "noMiners", label: "Block crypto miners" }, 14: { key: "noFrames", label: "Block all third-party frames" } };
function ruleReason(rule) {
  if (!rule) return null;
  if (rule.rulesetId === "ads") return { why: "The built-in ad list blocked this address.", key: null };
  const id = rule.ruleId;
  const hit = STATIC_RULES[id] || (id >= 20 && id < 80 && EXTRA_RULES[id - 20]);
  if (hit) return { why: `The setting “${hit.label}” blocked this address.`, key: hit.key, label: hit.label };
  if (id >= 80 && id < 100) return { why: "A downloaded block list (such as OISD or FMHY) blocked this address.", key: null };
  return null;
}
// Shows the "Site blocked" page with the reason, and records it in the activity log.
async function showBlocked(tabId, host, url, info) {
  nabEvent(`Page not loaded: ${host}. ${info.why}`);
  await chrome.storage.session.set({ ["blk" + host]: { ...info, url } });
  await chrome.tabs.update(tabId, { url: chrome.runtime.getURL("src/blocked/blocked.html") + "#" + host });
}
// A VPN server that can't be reached makes every page fail, so say so instead of leaving Chrome's error page.
const PROXY_ERRORS = ["net::ERR_PROXY_CONNECTION_FAILED", "net::ERR_TUNNEL_CONNECTION_FAILED", "net::ERR_NO_SUPPORTED_PROXIES", "net::ERR_PROXY_AUTH_UNSUPPORTED", "net::ERR_PROXY_CERTIFICATE_INVALID"];
chrome.webRequest.onErrorOccurred.addListener(async d => {
  if (d.tabId < 0 || d.frameId !== 0 || !PROXY_ERRORS.includes(d.error) || !/^https?:/.test(d.url)) return;
  try {
    const vpn = await getVpn(), s = vpn.servers[vpn.active];
    if (!s) return;
    await showBlocked(d.tabId, hostOf(d.url), d.url, { why: `The VPN server “${s.name}” (${s.host}:${s.port}) couldn’t be reached: ${d.error.slice(5)}.`, key: "vpn", title: "Couldn’t connect" });
  } catch (e) { nabLog(e, "VPN page"); }
}, { urls: ["<all_urls>"], types: ["main_frame"] });

// Show our "Site blocked" page instead of Chrome's error when one of our rules blocks a page.
chrome.webRequest.onErrorOccurred.addListener(async d => {
  if (d.tabId < 0 || d.frameId !== 0 || d.error !== "net::ERR_BLOCKED_BY_CLIENT") return;
  const host = hostOf(d.url);
  try {
    let ours = false, info = null;
    // testMatchOutcome only checks this extension's rules, so other blockers' pages are left alone.
    if (dnr.testMatchOutcome) {
      const hits = (await dnr.testMatchOutcome({ url: d.url, type: "main_frame", tabId: d.tabId })).matchedRules;
      ours = hits.length > 0;
      info = ruleReason(hits[0]);
    } else {
      const { custom = [] } = await chrome.storage.local.get("custom");
      if (within(host, custom)) { ours = true; info = { why: "This site is on your blocked domains list.", key: "custom" }; }
      else if (within(host, NAB_DOMAINS)) { ours = true; info = { why: "The built-in ad list blocked this address.", key: null }; }
      else if (inSet(host, await getUnsafe())) { ours = true; info = { why: "A downloaded block list blocked this address.", key: null }; }
    }
    if (!ours) return;
    // A page that sends the tab to a blocked address (an ad redirect) is stopped, and you stay on the site.
    // Typed addresses and links you click yourself still get the "Site blocked" page.
    const pageStarted = !!d.initiator && !/^chrome-extension:/.test(d.initiator);
    const youClicked = youChose(d.url);
    const last = (await chrome.storage.session.get("last" + d.tabId))["last" + d.tabId];
    if (pageStarted && !youClicked && last && hostOf(last) !== host) {
      nabEvent(`Ad redirect to ${host} stopped; staying on ${hostOf(last)}`);
      await chrome.tabs.update(d.tabId, { url: last });
      return;
    }
    await showBlocked(d.tabId, host, d.url, info || { why: "One of your blocking settings stopped this page from loading. Open the admin area and check Blocking and Privacy.", key: null });
  } catch (e) {
    if (!/No tab with id/.test(e.message)) nabLog(e, "blocked page");
  }
}, { urls: ["<all_urls>"], types: ["main_frame"] });

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg.rebuild) return;
  needLists = true;
  resync().then(() => reply(true));
  return true;
});

chrome.runtime.onMessage.addListener((msg, sender, reply) => { if (msg.ping) reply(true); });
