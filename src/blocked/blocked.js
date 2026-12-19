const $ = id => document.getElementById(id);
const host = location.hash.slice(1), store = chrome.storage.local;
$("host").textContent = host;
$("brand").textContent = NAB_BRAND;
const say = text => ($("note").textContent = text);

(async () => {
  const key = "blk" + host;
  const info = (await chrome.storage.session.get(key))[key] || { why: "A blocking rule stopped this page from loading.", key: null };
  const url = info.url || "https://" + host + "/";
  if (info.title) $("title").textContent = info.title;
  $("why").textContent = info.why;

  const add = (text, run, main) => {
    const b = Object.assign(document.createElement("button"), { textContent: text, className: main ? "main" : "" });
    b.onclick = async () => { b.disabled = true; try { await run(); } finally { b.disabled = false; } };
    $("actions").append(b);
  };
  // Rebuild the blocking rules, then try the page again.
  const retry = async text => {
    await chrome.runtime.sendMessage({ rebuild: true });
    say(text + " Loading the page…");
    nabEvent(`From the blocked page: ${text} (${host})`);
    setTimeout(() => (location.href = url), 400);
  };

  if (info.key === "custom") add("Remove it from my blocked domains", async () => {
    const { custom = [] } = await store.get("custom");
    await store.set({ custom: custom.filter(d => !(host === d || host.endsWith("." + d))) });
    await retry("Removed from your list.");
  }, true);
  else if (info.key === "lookalike") {
    add(`Go to the real site (${info.real})`, async () => { location.href = "https://" + info.real + "/"; }, true);
    add("I trust this site, open it", async () => {
      const { lookalikeOk = [] } = await store.get("lookalikeOk");
      await store.set({ lookalikeOk: [...new Set([...lookalikeOk, host])] });
      await retry("This site will not be warned about again.");
    });
    add("Turn off fake-site warnings", async () => { await store.set({ lookalike: false }); await retry("Fake-site warnings are off."); });
  }
  else if (info.key === "dns") add("Turn off DNS protection", async () => { await store.set({ dns: "off" }); await retry("DNS protection is off."); }, true);
  else if (info.key === "vpn") add("Turn the VPN off", async () => {
    const { vpn = {} } = await store.get("vpn");
    await store.set({ vpn: { ...vpn, active: -1 } });
    await retry("The VPN is off.");
  }, true);
  else if (info.key) add(`Turn off “${info.label || info.key}”`, async () => { await store.set({ [info.key]: false }); await retry("Setting turned off."); }, true);

  if (info.key !== "vpn") add("Pause blocking on this site and open it", async () => {
    const { pausedSites = [] } = await store.get("pausedSites");
    await store.set({ pausedSites: [...new Set([...pausedSites, host])] });
    await retry(`Paused on ${host}.`);
  }, !info.key);
  add("Try again", () => retry("Trying again."));
  add("Open admin area", () => chrome.runtime.openOptionsPage());
  add("Copy details", async () => {
    await navigator.clipboard.writeText(`${host}\n${info.why}\n${url}`);
    say("Details copied.");
  });
})();
