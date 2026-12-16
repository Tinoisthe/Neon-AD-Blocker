document.getElementById("why").onclick = async () => {
  const out = document.getElementById("whyResult");
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  let url = tab?.url || "";
  // On our own "Site blocked" page, check the site that was blocked.
  if (url.startsWith(chrome.runtime.getURL("src/blocked/blocked.html"))) url = "https://" + (url.split("#")[1] || "").split(/[|?&/]/)[0];
  if (!/^https?:/.test(url)) return (out.textContent = "Open a website first. Extensions can't check Chrome's own pages.");
  const host = new URL(url).hostname;
  out.textContent = "Scanning this page…";
  const result = await chrome.runtime.sendMessage({ diagnose: { tabId: tab.id, host } });
  if (!result) return (out.textContent = "The check failed. See the error log.");
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const lines = result.found.length ? result.found : ["Nothing from this extension stands out. Reload the page and check again, or try turning other extensions off."];
  const parts = lines.map(text => el("p", { textContent: text }));

  // Hosts that were blocked here. Ones that look needed (sign-in, video, verification, the site's own servers) start ticked.
  const boxes = [];
  if (result.hosts.length) {
    parts.push(el("p", { textContent: "Blocked here. Tick what this site needs:" }));
    for (const h of result.hosts) {
      const box = el("input", { type: "checkbox", checked: h.needed, value: h.host });
      boxes.push(box);
      parts.push(el("label", { style: "display:block;margin:4px 0" }, box, ` ${h.host} (${h.n}) – ${h.why}`));
    }
  }
  const done = async message => {
    out.textContent = "Applying…";
    const r = await chrome.runtime.sendMessage(message);
    if (!r?.ok) return (out.textContent = "That didn't work. See the error log.");
    setTimeout(async () => { await chrome.tabs.update(tab.id, { url }); window.close(); }, 500);
  };
  if (result.customHits?.length) parts.push(el("button", {
    textContent: "Remove from my blocked list: " + result.customHits.join(", "),
    onclick: () => done({ unblock: result.customHits })
  }));
  if (result.canPause) {
    parts.push(el("button", {
      textContent: result.fixed ? "Update fix and reload" : "Fix this site and reload",
      onclick: () => done({ fixSite: { site: result.site, hosts: boxes.filter(b => b.checked).map(b => b.value) } })
    }));
    parts.push(el("p", { style: "margin:4px 0;color:#8a97c4", textContent: "Lets the ticked hosts and the usual human-check pages through on this site only, and turns smart blocking off here. Ads are still blocked." }));
  }
  if (result.fixed) parts.push(el("button", { textContent: "Remove this site's fix", onclick: () => done({ unfixSite: result.fixed }) }));
  if (result.canPause) {
    parts.push(el("button", {
      textContent: "Pause here and reload",
      onclick: async () => {
        const { pausedSites = [] } = await chrome.storage.local.get("pausedSites");
        await chrome.storage.local.set({ pausedSites: [...new Set([...pausedSites, host])] });
        setTimeout(async () => { await chrome.tabs.update(tab.id, { url }); window.close(); }, 700);
      }
    }));
  }
  out.replaceChildren(...parts);
};
