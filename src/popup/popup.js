const $ = id => document.getElementById(id);
let enabled, pausedSites, host = "";

const covers = d => host === d || host.endsWith("." + d);
function render(note = "") {
  const paused = pausedSites.some(covers);
  $("siteName").textContent = host;
  $("status").textContent = (!enabled ? "Blocking is off everywhere."
    : paused ? `Paused on ${host}.` : "Blocking ads and pop-ups.") + note;
  $("power").textContent = enabled ? "Turn off" : "Turn on";
  $("site").textContent = paused ? "Resume on this site" : "Pause on this site";
  $("site").disabled = !host || !enabled;
  $("zap").disabled = !host || !enabled || paused;
  $("hour").disabled = $("snooze").disabled = !host || !enabled || paused;
  chrome.storage.local.get("zaps").then(({ zaps = {} }) => {
    const n = zaps[host]?.length || 0;
    $("undo").disabled = $("showAll").disabled = !n;
    $("undo").textContent = `Undo last hide (${n})`;
  });
}
async function change() {
  await chrome.storage.local.set({ enabled, pausedSites });
  render(" Reload the page to apply.");
}
$("power").onclick = () => { enabled = !enabled; change(); };
async function unhide(all) {
  const { zaps = {} } = await chrome.storage.local.get("zaps");
  zaps[host] = all ? [] : (zaps[host] || []).slice(0, -1);
  await chrome.storage.local.set({ zaps });
  render();
}
$("undo").onclick = () => unhide(false);
$("showAll").onclick = () => unhide(true);
const snooze = async delayInMinutes => {
  await chrome.alarms.create("resume:" + host, { delayInMinutes });
  pausedSites = [...pausedSites, host];
  change();
};
$("snooze").onclick = () => snooze(10);
$("hour").onclick = () => snooze(60);
$("reload").onclick = () => chrome.tabs.reload().then(() => window.close());
$("site").onclick = () => {
  chrome.alarms.clear("resume:" + host);
  pausedSites = pausedSites.some(covers) ? pausedSites.filter(s => !covers(s)) : [...pausedSites, host];
  change();
};
$("zap").onclick = async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try { await chrome.tabs.sendMessage(tab.id, { zap: true }, { frameId: 0 }); window.close(); }
  catch { render(" Reload the page first, then try again."); }
};
$("admin").onclick = () => chrome.runtime.openOptionsPage();

(async () => {
  if (new Date().getMonth() === 11) $("logo").src = "/icons/santa48.png";
  ({ enabled = true, pausedSites = [] } = await chrome.storage.local.get(["enabled", "pausedSites"]));
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (/^https?:/.test(tab?.url || "")) host = new URL(tab.url).hostname;
  render();
})();

chrome.storage.local.get("log").then(({ log = [] }) => {
  const today = new Date().toDateString();
  $("count").textContent = `Pop-ups closed today: ${log.filter(e => new Date(e.at).toDateString() === today).length}`;
});

$("overlays").onclick = async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try { await chrome.tabs.sendMessage(tab.id, { overlays: true }, { frameId: 0 }); window.close(); }
  catch { render(" Reload the page first, then try again."); }
};
$("mute").onclick = async () => {
  const tabs = await chrome.tabs.query({ audible: true });
  await Promise.all(tabs.map(t => chrome.tabs.update(t.id, { muted: true })));
  render(` Muted ${tabs.length} tab(s).`);
};
$("dupes").onclick = async () => {
  const tabs = await chrome.tabs.query({ currentWindow: true });
  const seen = new Set(tabs.filter(t => t.active || t.pinned).map(t => t.url));
  const extra = tabs.filter(t => {
    if (t.active || t.pinned || !/^https?:/.test(t.url || "")) return false;
    return seen.has(t.url) || !seen.add(t.url);
  });
  await chrome.tabs.remove(extra.map(t => t.id));
  render(` Closed ${extra.length} duplicate(s).`);
};

const current = async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
$("cleanLink").onclick = async () => {
  const url = new URL((await current()).url);
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_|mc_|_hs)|^(fbclid|gclid|dclid|msclkid|igshid|yclid|twclid|ttclid|mkt_tok)$/.test(key)) url.searchParams.delete(key);
  }
  await navigator.clipboard.writeText(url.href);
  render(" Link copied.");
};
$("toTop").onclick = async () => {
  const tab = await current();
  try { await chrome.tabs.sendMessage(tab.id, { toTop: true }, { frameId: 0 }); window.close(); }
  catch { render(" Reload the page first, then try again."); }
};
$("muteTab").onclick = async () => {
  const tab = await current();
  await chrome.tabs.update(tab.id, { muted: !tab.mutedInfo.muted });
  render(tab.mutedInfo.muted ? " Tab unmuted." : " Tab muted.");
};

$("brand").textContent = NAB_BRAND;
