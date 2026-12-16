// Your own APIs: a site check service and a webhook. (Extra block lists are read by updateUnsafe.)
// Settings from older versions held one of each; turn them into lists.
let apiCache;
chrome.storage.onChanged.addListener((c, area) => { if (area === "local" && c.api) apiCache = null; });
const getApi = () => (apiCache ||= readApi().catch(e => { apiCache = null; throw e; }));
const readApi = async () => {
  const api = (await chrome.storage.local.get("api")).api || {};
  const old = url => (url ? [{ url, header: api.header || "", key: api.key || "" }] : []);
  return { ...api, checks: api.checks || old(api.checkUrl), hooks: api.hooks || old(api.webhook) };
};
const authHeaders = entry => (entry.header && entry.key ? { [entry.header]: entry.key } : {});
const checked = new Map();

async function askApi(check, host) {
  const id = check.url + host, hit = checked.get(id);
  if (hit && Date.now() - hit.at < hit.ttl) return hit.blocked;
  const res = await fetch(check.url.replace("{domain}", encodeURIComponent(host)),
    { headers: authHeaders(check), signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`Check API ${hostOf(check.url)} returned ${res.status}`);
  const { field = "blocked", cacheMins = 10 } = await getApi();
  // A dotted name such as data.malicious reaches into nested JSON.
  const blocked = field.split(".").reduce((o, k) => o?.[k], await res.json()) === true;
  checked.set(id, { blocked, at: Date.now(), ttl: cacheMins * 60000 });
  return blocked;
}
chrome.webNavigation.onBeforeNavigate.addListener(async d => {
  const host = hostOf(d.url);
  if (d.frameId !== 0 || !/^https?:/.test(d.url) || !host.includes(".")) return;
  const api = await getApi();
  const { enabled = true, pausedSites = [] } = await chrome.storage.local.get(["enabled", "pausedSites"]);
  if (!api.checks.length || !enabled || within(host, api.skip || []) || within(host, pausedSites) || api.checks.some(c => host === hostOf(c.url))) return;
  // All are asked at once; any one of them can block the site.
  const results = await Promise.allSettled(api.checks.map(c => askApi(c, host)));
  results.forEach(r => r.status === "rejected" && nabLog(r.reason, "check API"));
  const blocked = results.some(r => r.value === true);
  nabEvent(`Check API: ${host} ${blocked ? "blocked" : "allowed"}`);
  if (blocked) await showBlocked(d.tabId, host, d.url, { why: "One of your site check APIs blocked this site.", key: null }).catch(() => {});
});

// Discord and Slack reject plain JSON events: they need a message field.
function shape(url, body) {
  const text = body.event === "test" ? "Neon Ad Blocker: test message"
    : body.event === "ads_blocked" ? ("Neon Ad Blocker blocked requests\n" + body.sites.map(s =>
      `${s.site}: ${s.count} (${s.domains.map(d => `${d.host} x${d.n}`).join(", ")})`).join("\n")).slice(0, 1900)
    : body.event === "error" ? `Neon Ad Blocker error in ${body.where}: ${body.message}`
    : body.event === "daily" ? `Neon Ad Blocker ${body.day}: ${body.blocked} blocked, ${body.newTabs} new tabs`
    : `Neon Ad Blocker closed a pop-up: ${body.host} (from ${body.from || "unknown"})`;
  const h = hostOf(url);
  if (/(^|\.)discord(app)?\.com$/.test(h)) return { content: text, allowed_mentions: { parse: [] } };
  if (h === "hooks.slack.com" || h === "api.telegram.org") return { text };
  return { ...body, text };
}
async function record(url, ok, event) {
  const { deliveries = [] } = await chrome.storage.session.get("deliveries");
  await chrome.storage.session.set({ deliveries: [{ at: Date.now(), host: hostOf(url), ok, event }, ...deliveries].slice(0, 20) });
}
async function postHook(hook, body) {
  try {
    const message = shape(hook.url, body), plain = hostOf(hook.url) === "ntfy.sh";
    const res = await fetch(hook.url, { method: "POST", signal: AbortSignal.timeout(5000),
      headers: { "content-type": plain ? "text/plain" : "application/json", ...authHeaders(hook) },
      body: plain ? message.text : JSON.stringify(message) });
    if (!res.ok) throw new Error(`Webhook ${hostOf(hook.url)} returned ${res.status}: ${(await res.text()).slice(0, 200)}`);
    await record(hook.url, true, body.event);
    return { ok: true, status: "Webhook delivered." };
  } catch (e) {
    nabLog(e, "webhook");
    await record(hook.url, false, body.event);
    return { ok: false, status: String(e.message || e).slice(0, 160) };
  }
}
// The same address saved twice still gets one message.
const sendWebhook = async body => {
  const hooks = new Map((await getApi()).hooks.map(h => [h.url, h]));
  return Promise.all([...hooks.values()].map(h => postHook(h, body)));
};

// What has been sent is kept in local storage, so the time window survives restarts and reloads.
const windowMs = async () => ((await getApi()).repeatMins || 60) * 60000;
let stateQueue = Promise.resolve();
function withState(job) {
  const result = stateQueue.then(async () => {
    const { hookState = {} } = await chrome.storage.local.get("hookState");
    hookState.sent ||= {};
    hookState.pending ||= {};
    const value = await job(hookState);
    await chrome.storage.local.set({ hookState });
    return value;
  });
  stateQueue = result.catch(e => nabLog(e, "webhook"));
  return result;
}
// Returns only the keys not sent inside the window, and remembers them.
const fresh = async keys => {
  const span = await windowMs();
  return withState(state => {
    const now = Date.now();
    for (const k in state.sent) if (now - state.sent[k] >= span) delete state.sent[k];
    const unsent = keys.filter(k => !state.sent[k]);
    for (const k of unsent) state.sent[k] = now;
    return new Set(unsent);
  });
};
chrome.storage.onChanged.addListener(async (c, area) => {
  const entry = area === "local" && c.log?.newValue?.[0];
  if (entry && entry.at !== c.log.oldValue?.[0]?.at && (await getApi()).hooks.length && (await getApi()).events?.popups !== false) {
    const key = `popup ${entry.from} ${entry.host}`;
    if ((await fresh([key])).has(key)) {
      sendWebhook({ event: "popup_closed", host: entry.host, from: entry.from, time: new Date(entry.at).toISOString() });
    }
  }
});
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg.testWebhook) return;
  postHook(msg.testWebhook, { event: "test", time: new Date().toISOString() }).then(reply);
  return true;
});

// Blocked-ad reports: everything is saved up and sent as ONE message per time window.
let report = {}, reportTimer;
async function sendReport() {
  const api = await getApi();
  if (!api.hooks.length || !api.reportBlocked) return;
  const span = await windowMs();
  const due = await withState(state => {
    for (const [site, hosts] of Object.entries(report)) {
      const saved = (state.pending[site] ||= {});
      for (const [h, n] of Object.entries(hosts)) saved[h] = (saved[h] || 0) + n;
    }
    report = {};
    if (!Object.keys(state.pending).length) return null;
    const next = (state.lastReport || 0) + span;
    if (Date.now() < next) {
      chrome.alarms.create("hook-report", { when: next });
      return null;
    }
    const batch = state.pending;
    state.pending = {};
    state.lastReport = Date.now();
    return batch;
  });
  if (!due) return;
  const total = hosts => Object.values(hosts).reduce((a, b) => a + b, 0);
  const sites = Object.entries(due).sort((a, b) => total(b[1]) - total(a[1])).slice(0, 10).map(([site, hosts]) => ({
    site, count: total(hosts),
    domains: Object.entries(hosts).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([host, n]) => ({ host, n }))
  }));
  await sendWebhook({ event: "ads_blocked", sites, time: new Date().toISOString() });
}
const runReport = () => sendReport().catch(e => nabLog(e, "webhook"));
chrome.alarms.onAlarm.addListener(a => a.name === "hook-report" && runReport());
chrome.storage.onChanged.addListener((c, area) => area === "local" && c.api && runReport());
chrome.runtime.onStartup.addListener(runReport);
chrome.webRequest.onErrorOccurred.addListener(async d => {
  if (d.tabId < 0 || d.error !== "net::ERR_BLOCKED_BY_CLIENT") return;
  const api = await getApi();
  if (!api.hooks.length || !api.reportBlocked) return;
  const tab = await chrome.tabs.get(d.tabId).catch(() => ({}));
  const blocked = hostOf(d.url);
  const site = (d.type !== "main_frame" && hostOf(tab.url)) || hostOf(d.initiator) || blocked;
  const domains = (report[site] ||= {});
  domains[blocked] = (domains[blocked] || 0) + 1;
  reportTimer ||= setTimeout(() => { reportTimer = 0; runReport(); }, 15000);
}, { urls: ["<all_urls>"] });

// Optional error reports and a daily summary.
chrome.storage.onChanged.addListener(async (c, area) => {
  const entry = area === "local" && c.errors?.newValue?.[0];
  // Webhook failures are never reported to the webhook, or they would loop.
  if (!entry || entry.where === "webhook" || entry.at === c.errors.oldValue?.[0]?.at) return;
  const api = await getApi();
  if (!api.events?.errors || !api.hooks.length) return;
  const key = `error ${entry.where} ${entry.message.slice(0, 80)}`;
  if ((await fresh([key])).has(key)) sendWebhook({ event: "error", where: entry.where, message: entry.message.slice(0, 300) });
});
async function scheduleDaily() {
  if (!(await chrome.alarms.get("daily-report"))) chrome.alarms.create("daily-report", { delayInMinutes: 60, periodInMinutes: 1440 });
}
chrome.runtime.onStartup.addListener(scheduleDaily);
chrome.runtime.onInstalled.addListener(scheduleDaily);
chrome.alarms.onAlarm.addListener(async a => {
  if (a.name !== "daily-report" || !(await getApi()).events?.daily) return;
  const day = new Date(Date.now() - 86400000).toLocaleDateString("en-CA");
  const { stats = {} } = await chrome.storage.local.get("stats");
  sendWebhook({ event: "daily", day, blocked: stats[day]?.blocked || 0, newTabs: stats[day]?.tabs || 0 });
});
