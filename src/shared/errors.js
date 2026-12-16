// Records this extension's own errors (last 100). The background worker does the writing.
globalThis.NAB_BRAND = "\u00a9 2026 Neon Next Generation PTY LTD. All rights reserved.";
(() => {
  const mine = chrome.runtime.getURL("");
  const inWorker = typeof window === "undefined";
  const inPage = !inWorker && location.protocol !== "chrome-extension:";
  let queue = Promise.resolve();
  const save = entry => (queue = queue.then(async () => {
    const { errors = [] } = await chrome.storage.local.get("errors");
    // The same error again becomes one entry with a count, so a repeating fault can't fill the log.
    const same = e => e.where === entry.where && e.message.split("\n")[0] === entry.message.split("\n")[0];
    const old = errors.find(same);
    const next = old ? { ...old, at: entry.at, count: (old.count || 1) + 1 } : { ...entry, count: 1, first: entry.at };
    await chrome.storage.local.set({ errors: [next, ...errors.filter(e => e !== old)].slice(0, 100) });
  }).catch(() => {}));

  globalThis.nabLog = (err, where) => {
    const entry = { at: Date.now(), where, message: String(err?.stack || err).slice(0, 600) };
    if (inWorker) return save(entry);
    try { chrome.runtime.sendMessage({ nabError: entry }).catch(() => {}); } catch {}
  };
  if (inWorker) chrome.runtime.onMessage.addListener(m => { if (m.nabError) save(m.nabError); });

  // Activity log: batched so busy pages don't hammer storage.
  let buffer = [], timer;
  const flush = () => {
    const batch = buffer.reverse(); buffer = []; timer = 0;
    queue = queue.then(async () => {
      const { activity = [], logActivity = true } = await chrome.storage.local.get(["activity", "logActivity"]);
      if (logActivity) await chrome.storage.local.set({ activity: [...batch, ...activity].slice(0, 500) });
    }).catch(() => {});
  };
  const add = entry => { buffer.push(entry); timer ||= setTimeout(flush, 3000); };
  globalThis.nabEvent = message => {
    const entry = { at: Date.now(), message: String(message).slice(0, 300) };
    if (inWorker) return add(entry);
    try { chrome.runtime.sendMessage({ nabEvent: entry }).catch(() => {}); } catch {}
  };
  if (inWorker) chrome.runtime.onMessage.addListener(m => { if (m.nabEvent) add(m.nabEvent); });

  const where = inWorker ? "background" : inPage ? "page script" : location.pathname.slice(1);
  addEventListener("error", e => {
    if (!inPage || e.filename?.startsWith(mine)) nabLog(e.error || e.message, where);
  });
  addEventListener("unhandledrejection", e => {
    if (!inPage || String(e.reason?.stack).includes(mine)) nabLog(e.reason, where);
  });
})();
