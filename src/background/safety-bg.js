// Fake-site warnings and tracking-link skipping. Both are off until you turn them on in Settings > Privacy.
chrome.webNavigation.onBeforeNavigate.addListener(d => {
  if (d.frameId !== 0 || !/^https?:/.test(d.url)) return;
  safetyCheck(d.tabId, d.url).catch(e => nabLog(e, "safety check"));
});

async function safetyCheck(tabId, url) {
  const s = await chrome.storage.local.get(["enabled", "lookalike", "skipRedirects", "lookalikeOk", "pausedSites"]);
  if (s.enabled === false || (!s.lookalike && !s.skipRedirects)) return;
  const host = hostOf(url);
  if (within(host, s.pausedSites || [])) return;

  // A tracking link (Google, Facebook, Reddit and more): go straight to the page it points at.
  if (s.skipRedirects) {
    const target = nabUnwrapLink(url);
    if (target) {
      nabEvent(`Skipped a tracking link from ${host} to ${hostOf(target)}`);
      await chrome.tabs.update(tabId, { url: target });
      return; // the new page is checked again as it loads
    }
  }

  // A site that looks like a copy of a well-known brand.
  if (s.lookalike && !within(host, s.lookalikeOk || [])) {
    const real = nabLookalike(host);
    if (real) {
      await showBlocked(tabId, host, url, {
        title: "This looks like a fake site",
        why: `${host} looks like a copy of ${real}. Fake sites like this are used to steal passwords and payment details. If you meant to visit ${real}, go there directly instead.`,
        key: "lookalike", label: "Fake-site warnings", real
      });
    }
  }
}
