// "Why isn't this site working?": remembers what was blocked in each tab, tests what verification pages need,
// and offers a fix for just that one site.
const tabBlocks = id => chrome.storage.session.get("blk" + id).then(s => s["blk" + id] || {});
let blockQueue = Promise.resolve();
const queueBlock = job => (blockQueue = blockQueue.then(job).catch(e => nabLog(e, "site check")));

const waiting = new Map(); // tab -> { host: { n, types, url, init } }
let waitTimer;
function flushBlocks() {
  clearTimeout(waitTimer);
  waitTimer = 0;
  for (const [tabId, add] of waiting) {
    queueBlock(async () => {
      const hosts = await tabBlocks(tabId);
      for (const [h, a] of Object.entries(add)) {
        const o = hosts[h] = typeof hosts[h] === "object" ? hosts[h] : { n: hosts[h] || 0, types: {}, url: a.url, init: a.init };
        o.n += a.n;
        for (const [t, c] of Object.entries(a.types)) o.types[t] = (o.types[t] || 0) + c;
      }
      await chrome.storage.session.set({ ["blk" + tabId]: hosts });
    });
  }
  waiting.clear();
}
const tabTop = new Map(); // tab -> the site in its address bar
chrome.webRequest.onBeforeRequest.addListener(d => {
  if (d.tabId < 0) return;
  waiting.delete(d.tabId);
  allowedWaiting.delete(d.tabId);
  tabTop.set(d.tabId, hostOf(d.url));
  queueBlock(() => chrome.storage.session.remove(["blk" + d.tabId, "smt" + d.tabId, "trk" + d.tabId]));
}, { urls: ["<all_urls>"], types: ["main_frame"] });
chrome.webRequest.onErrorOccurred.addListener(d => {
  if (d.tabId < 0 || d.error !== "net::ERR_BLOCKED_BY_CLIENT") return;
  const add = waiting.get(d.tabId) || {}, host = hostOf(d.url);
  if (!add[host] && Object.keys(add).length >= 60) return;
  const o = add[host] ||= { n: 0, types: {}, url: d.url.slice(0, 300), init: d.initiator || "" };
  o.n++;
  o.types[d.type] = (o.types[d.type] || 0) + 1;
  waiting.set(d.tabId, add);
  waitTimer ||= setTimeout(flushBlocks, 500);
}, { urls: ["<all_urls>"] });
chrome.tabs.onRemoved.addListener(id => { tabTop.delete(id); allowedWaiting.delete(id); chrome.storage.session.remove(["blk" + id, "smt" + id, "trk" + id]); });

// What smart blocking did on the page (pop-ups refused, ad frames hidden). Sent by the page scripts.
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!msg.smartHit || !sender.tab) return;
  const key = "smt" + sender.tab.id;
  queueBlock(async () => {
    const list = (await chrome.storage.session.get(key))[key] || [];
    if (list.length >= 40) return;
    list.push({ k: String(msg.smartHit.k).slice(0, 12), w: String(msg.smartHit.w).slice(0, 120) });
    await chrome.storage.session.set({ [key]: list });
  });
});

const RISKY = {
  noCookies: "Third-party cookies are blocked (can break sign-ins)", noFrames: "Third-party frames are blocked (videos, payments)",
  noFonts: "Web fonts are blocked", saver: "Data saver is blocking images and video", noReferrer: "Your referrer is hidden",
  https: "Pages are upgraded to HTTPS", dark: "Dark mode is on", noAuto: "Video autoplay is stopped", freeCopy: "Copy and right-click unlocking is on"
};
const RULE_NAMES = {
  2: "your blocked list", 4: "tracker blocking", 5: "focus mode", 6: "data saver", 9: "third-party cookie blocking", 10: "referrer hiding",
  11: "ping blocking", 12: "social widget blocking", 13: "crypto miner blocking", 14: "third-party frame blocking",
  15: "font blocking", 16: "third-party script blocking", 17: "websocket blocking", 18: "plugin blocking"
};
const ruleName = (id, set) => set === "ads" ? "the built-in ad list" : RULE_NAMES[id]
  || (id >= 500 && id < 600 ? "a site fix" : (id >= 80 && id < 100) || (id >= 600 && id < 620) ? "a downloaded list" : id >= 1000 ? "a hidden-image rule" : id >= 20 && id < 80 ? "an extra blocking switch" : "a blocking rule");

// Pages that check you are human load these. Chrome is asked which of this extension's rules would touch each one.
const VERIFY_TESTS = [
  ["Cloudflare verification", "https://challenges.cloudflare.com/cdn-cgi/challenge-platform/h/b/turnstile/if/ov2/av0/rcv/0/0/normal/auto/", "sub_frame"],
  ["Cloudflare verification", "https://challenges.cloudflare.com/turnstile/v0/api.js", "script"],
  ["Cloudflare verification", "https://challenges.cloudflare.com/cdn-cgi/challenge-platform/h/g/orchestrate/chl_page/v1", "script"],
  ["hCaptcha", "https://js.hcaptcha.com/1/api.js", "script"],
  ["reCAPTCHA", "https://www.recaptcha.net/recaptcha/api.js", "script"]
];
// Chrome only allows this exact rule test for unpacked extensions ("Load unpacked"). Elsewhere it is skipped.
async function rulesFor(url, type, site, dyn) {
  const out = await dnr.testMatchOutcome({ url, type, initiator: "https://" + site });
  return (out.matchedRules || []).map(m => ({
    id: m.ruleId, name: ruleName(m.ruleId, m.rulesetId),
    action: m.rulesetId === "ads" ? "block" : dyn.get(m.ruleId)
  }));
}

async function diagnose(tabId, host) {
  flushBlocks();
  await blockQueue;
  const keys = ["enabled", "pausedSites", "custom", "focus", "focusList", "zaps", "log", "vpn", "siteFixes", "noSocial", "noScripts3p", "noPing", ...Object.keys(RISKY), ...NAB_KEYS];
  const s = await chrome.storage.local.get(keys);
  const paused = within(host, s.pausedSites || []), off = s.enabled === false;
  const site = host.replace(/^www\./, "");
  const fixKey = Object.keys(s.siteFixes || {}).find(d => within(host, [d]));
  const found = [], hosts = [];
  let smartHits = 0, customHits = [];
  if (off) found.push("Blocking is turned off, so this extension's blocking is unlikely to be the cause.");
  if (paused) found.push("This site is paused, so this extension's blocking is unlikely to be the cause.");
  if (fixKey) found.push(`Fixes are already applied to ${fixKey}. Remove them below to test without.`);
  const vpn = s.vpn?.servers?.[s.vpn.active];
  if (vpn) found.push(`VPN “${vpn.name}” is on. Some sites refuse VPNs, and pausing doesn't turn it off.`);
  if (!off && !paused) {
    if (within(host, s.custom || [])) found.push("This site is on your blocked domains list.");
    else if (within(host, NAB_DOMAINS)) found.push("This site is on the built-in ad list.");
    else if (inSet(host, await getUnsafe())) found.push("This site is on a downloaded block list.");
    if (s.focus && within(host, s.focusList || [])) found.push("Focus mode is blocking this site.");

    // Requests that were blocked on this page, and the rule behind each.
    const blocked = Object.entries(await tabBlocks(tabId)).map(([h, v]) => [h, typeof v === "object" ? v : { n: v, types: {}, url: "", init: "" }]).sort((a, b) => b[1].n - a[1].n);
    let canTest = !!dnr.testMatchOutcome, dyn = new Map();
    try { dyn = new Map((await dnr.getDynamicRules()).map(r => [r.id, r.action.type])); } catch {}
    const unsafe = await getUnsafe();
    for (const [h, v] of blocked.slice(0, 12)) {
      const type = Object.keys(v.types).sort((a, b) => v.types[b] - v.types[a])[0] || "other";
      let why = "";
      if (canTest && v.url) {
        try { why = (await rulesFor(v.url, type, site, dyn)).filter(r => r.action === "block").map(r => r.name)[0] || ""; } catch { canTest = false; }
      }
      if (!why) why = within(h, s.custom || []) ? "your blocked list" : within(h, NAB_DOMAINS) ? "the built-in ad list" : inSet(h, unsafe) ? "a downloaded list"
        : type === "sub_frame" && s.noFrames ? "third-party frame blocking" : type === "font" && s.noFonts ? "font blocking"
        : (type === "image" || type === "media") && s.saver ? "data saver" : "a block rule (or another extension)";
      // Likely needed: sign-in, video and verification hosts, and the site's own servers.
      const needed = nabSafe(h) || within(h, NAB_VERIFY) || within(h, [site]) || h.split(".").slice(-2).join(".") === site.split(".").slice(-2).join(".");
      hosts.push({ host: h, n: v.n, type, why, needed });
    }
    const wanted = [...NAB_VERIFY, ...hosts.filter(h => h.needed).map(h => h.host)];
    customHits = (s.custom || []).filter(e => wanted.some(v => v === e || v.endsWith("." + e)));
    if (customHits.length) found.push(`Your blocked list contains ${customHits.join(", ")}, which blocks pages this site needs (such as the Cloudflare human check). “Remove from my blocked list” fixes it on every site.`);
    if (blocked.length) found.push(`Blocked on this page: ${blocked.length} host(s), ${blocked.reduce((a, [, v]) => a + v.n, 0)} request(s).`);

    // Would the usual "are you human" pages get through this extension's rules?
    if (canTest) {
      const problems = new Map();
      for (const [label, url, type] of VERIFY_TESTS) {
        try {
          for (const r of await rulesFor(url, type, site, dyn)) {
            if (r.action === "block") problems.set(label, [...(problems.get(label) || []), "blocked by " + r.name]);
            else if (r.action === "modifyHeaders" && (r.id === 9 || r.id === 10)) problems.set(label, [...(problems.get(label) || []), "changed by " + r.name]);
          }
        } catch { break; }
      }
      if (problems.size) for (const [label, why] of problems) found.push(`${label} would be ${[...new Set(why)].join(" and ")}. “Fix this site” lets it through here only.`);
      else found.push("Verification pages (Cloudflare, hCaptcha, reCAPTCHA) pass through this extension's rules. If one still fails, the cause is likely another extension, your VPN or your network.");
    }
    const smart = (await chrome.storage.session.get("smt" + tabId))["smt" + tabId] || [];
    smartHits = smart.length;
    if (smart.length) found.push(`Page tools (smart blocking and the privacy and safety tools) acted ${smart.length} time(s) on this page (${[...new Set(smart.map(e => e.k))].join(", ")}), for example: ${smart[0].w}.`);

    const labels = Object.assign({}, ...Object.values(NAB_EXTRAS));
    const on = [...Object.keys(RISKY).filter(k => s[k]).map(k => RISKY[k]), ...NAB_KEYS.filter(k => s[k]).map(k => labels[k][0])];
    if (on.length) found.push("Switches on that can affect sites: " + on.join("; "));
    const hidden = s.zaps?.[host]?.length;
    if (hidden) found.push(`You've hidden ${hidden} item(s) here. Try “Show everything hidden here”.`);
  }
  const closed = (s.log || []).filter(e => e.from === host).slice(0, 3).map(e => e.host);
  if (closed.length) found.push("New tabs recently closed from this site: " + closed.join(", "));
  return { found, hosts, site, smartHits, customHits, fixed: fixKey || "", canPause: !off && !paused };
}
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg.diagnose) return;
  diagnose(msg.diagnose.tabId, msg.diagnose.host).then(reply, e => { nabLog(e, "site check"); reply(null); });
  return true;
});

// "Fix this site": lets chosen hosts (and the usual verification hosts) through on that one site, and turns smart blocking off there.
const okName = s => typeof s === "string" && /^[a-z0-9]([a-z0-9.-]{0,98}[a-z0-9])?$/i.test(s);
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg.fixSite && !msg.unfixSite) return;
  if (!sender.url?.startsWith(chrome.runtime.getURL(""))) return; // only this extension's own pages may change fixes
  (async () => {
    const { siteFixes = {} } = await chrome.storage.local.get("siteFixes");
    if (msg.unfixSite) {
      if (!okName(msg.unfixSite)) throw new Error("Bad site name");
      delete siteFixes[msg.unfixSite];
    } else {
      const site = String(msg.fixSite.site || "").toLowerCase().replace(/^www\./, "");
      if (!okName(site)) throw new Error("Bad site name");
      const add = (msg.fixSite.hosts || []).filter(okName).map(h => h.toLowerCase()).slice(0, 30);
      if (!siteFixes[site] && Object.keys(siteFixes).length >= 90) throw new Error("Too many site fixes");
      siteFixes[site] = { relax: true, noSmart: true, hosts: [...new Set([...(siteFixes[site]?.hosts || []), ...add])].slice(0, 40), at: Date.now() };
      nabEvent(`Site fix for ${site}: allowing ${[...NAB_VERIFY, ...add].join(", ")}`);
    }
    await chrome.storage.local.set({ siteFixes });
    await resync();
  })().then(() => reply({ ok: true }), e => { nabLog(e, "site fix"); reply({ ok: false }); });
  return true;
});

// Removes entries from "your blocked list" (only from this extension's own pages).
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg.unblock) return;
  if (!sender.url?.startsWith(chrome.runtime.getURL(""))) return;
  (async () => {
    const drop = new Set((msg.unblock || []).filter(okName).map(h => h.toLowerCase()));
    const { custom = [] } = await chrome.storage.local.get("custom");
    await chrome.storage.local.set({ custom: custom.filter(e => !drop.has(e)) });
    nabEvent(`Removed from your blocked list: ${[...drop].join(", ")}`);
    await resync();
  })().then(() => reply({ ok: true }), e => { nabLog(e, "site fix"); reply({ ok: false }); });
  return true;
});

// ---- Privacy grade ----
// Requests to known tracking companies that were NOT blocked are remembered per page (blocked ones are already in "blk").
const allowedWaiting = new Map(); // tab -> { host: requests }
let allowedTimer;
function flushAllowed() {
  clearTimeout(allowedTimer);
  allowedTimer = 0;
  for (const [tabId, add] of allowedWaiting) {
    queueBlock(async () => {
      const key = "trk" + tabId, hosts = (await chrome.storage.session.get(key))[key] || {};
      for (const [h, n] of Object.entries(add)) hosts[h] = (hosts[h] || 0) + n;
      await chrome.storage.session.set({ [key]: hosts });
    });
  }
  allowedWaiting.clear();
}
chrome.webRequest.onCompleted.addListener(d => {
  if (d.tabId < 0 || d.type === "main_frame") return;
  const host = hostOf(d.url);
  if (!nabCompany(host)) return;
  const top = tabTop.get(d.tabId) || hostOf(d.initiator);
  if (!top || nabSiteOf(top) === nabSiteOf(host)) return; // the site's own servers are not tracking
  const add = allowedWaiting.get(d.tabId) || {};
  if (!add[host] && Object.keys(add).length >= 80) return;
  add[host] = (add[host] || 0) + 1;
  allowedWaiting.set(d.tabId, add);
  allowedTimer ||= setTimeout(flushAllowed, 700);
}, { urls: ["<all_urls>"] });

async function gradeFor(tabId, host, insecure) {
  flushBlocks();
  flushAllowed();
  await blockQueue;
  const blocked = await tabBlocks(tabId);
  const allowed = (await chrome.storage.session.get("trk" + tabId))["trk" + tabId] || {};
  const rows = new Map();
  for (const [h, v] of Object.entries(blocked)) {
    if (nabSiteOf(h) === nabSiteOf(host)) continue;
    rows.set(h, { host: h, blocked: typeof v === "object" ? v.n : v, allowed: 0 });
  }
  for (const [h, n] of Object.entries(allowed)) {
    const r = rows.get(h) || { host: h, blocked: 0, allowed: 0 };
    r.allowed += n;
    rows.set(h, r);
  }
  const caught = (await chrome.storage.session.get("smt" + tabId))["smt" + tabId] || [];
  const fingerprintHits = caught.filter(e => ["canvas", "audio", "graphics"].includes(e.k)).length;
  return nabGrade({ hosts: [...rows.values()], fingerprintHits, insecure });
}
// Grades for several tabs at once: [{ tabId, host, insecure }] -> [{ tabId, host, grade, score, ... }]
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg.grades) return;
  Promise.all(msg.grades.slice(0, 40).map(async t => ({ tabId: t.tabId, host: t.host, ...(await gradeFor(t.tabId, t.host, !!t.insecure)) })))
    .then(reply, e => { nabLog(e, "privacy grade"); reply(null); });
  return true;
});
