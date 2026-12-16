// Dashboard cards and the API page. Uses $, store, settings, list, say and updateUnsafe from admin.js.
(() => {
  async function dashboard() {
    const { stats = {}, log = [], unsafeCount = 0, errors = [] } = await store.get(["stats", "log", "unsafeCount", "errors"]);
    const key = d => d.toLocaleDateString("en-CA");
    const today = stats[key(new Date())] || { blocked: 0, tabs: 0 };
    $("tiles").replaceChildren(...[["Blocked today", today.blocked], ["New tabs seen today", today.tabs], ["Listed unsafe domains", unsafeCount.toLocaleString()], ["Errors", errors.length]].map(([label, n]) => {
      const tile = document.createElement("div");
      tile.append(Object.assign(document.createElement("b"), { textContent: n }), label);
      return tile;
    }));
    const week = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - 6 + i);
      return [d.toLocaleDateString(undefined, { weekday: "short" }), stats[key(d)]?.blocked || 0];
    });
    const most = Math.max(1, ...week.map(w => w[1]));
    $("week").replaceChildren(...week.map(([day, n]) => {
      const col = document.createElement("div"), bar = document.createElement("i");
      bar.style.height = `${(n / most) * 80}px`;
      col.append(String(n), bar, day);
      return col;
    }));
    list("recent", log.slice(0, 5).map(e => [`${e.host} (from ${e.from || "unknown"})`]));
    const s = await settings();
    $("quickPower").textContent = s.enabled ? "Turn blocking off" : "Turn blocking on";
  }
  $("quickPower").onclick = async () => { await store.set({ enabled: !(await settings()).enabled }); dashboard(); };
  $("quickUpdate").onclick = () => updateUnsafe();
  $("quickLive").onclick = () => [...document.querySelectorAll("nav button")].find(b => b.textContent === "Live").click();
  chrome.storage.onChanged.addListener((c, area) => area === "local" && (c.stats || c.log || c.unsafeCount || c.errors || c.enabled) && dashboard());
  dashboard();

  const secure = url => !url || /^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)[:/])/.test(url);
  const getApi = async () => (await store.get("api")).api || {};
  const KINDS = { checks: ["checkRows", "https://api.example.com/check?d={domain}"], hooks: ["hookRows", "https://example.com/hook"] };
  function addRow(kind, entry = {}) {
    const [box, hint] = KINDS[kind];
    if ($(box).children.length >= 5) return say("You can add up to 5.");
    const row = document.createElement("div");
    row.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;padding:8px 0;border-bottom:1px solid var(--line)";
    for (const [name, label, type] of [["url", hint, "url"], ["header", "Header, e.g. X-API-Key", "text"], ["key", "API key (optional)", "password"]]) {
      const input = Object.assign(document.createElement("input"), { name, type, placeholder: label, value: entry[name] || "", autocomplete: "off" });
      input.setAttribute("aria-label", label);
      input.style.flex = name === "url" ? "1 1 100%" : "1 1 120px";
      row.append(input);
    }
    const test = Object.assign(document.createElement("button"), { textContent: "Test", onclick: () => testRow(kind, read(row)) });
    const remove = Object.assign(document.createElement("button"), { textContent: "Remove", onclick: async () => { row.remove(); await save(); } });
    row.append(test, remove);
    $(box).append(row);
  }
  const read = row => Object.fromEntries([...row.querySelectorAll("input")].map(i => [i.name, i.value.trim()]));
  const rows = kind => [...$(KINDS[kind][0]).children].map(read).filter(e => e.url);
  const valid = (kind, e) => {
    if (!secure(e.url)) return "Addresses must start with https:// (or http://localhost).";
    if (kind === "checks" && !e.url.includes("{domain}")) return "Each check address needs {domain} in it.";
    if (e.header && !/^[A-Za-z0-9-]+$/.test(e.header)) return "A header name isn't valid.";
  };
  async function testRow(kind, e) {
    const problem = e.url ? valid(kind, e) : "Enter an address first.";
    if (problem) return say(problem);
    if (kind === "hooks") return say((await chrome.runtime.sendMessage({ testWebhook: e })).status);
    try {
      const res = await fetch(e.url.replace("{domain}", "example.com"),
        { headers: e.header && e.key ? { [e.header]: e.key } : {}, signal: AbortSignal.timeout(5000) });
      const data = await res.json();
      say(res.ok && typeof field(data) === "boolean" ? `Working. example.com blocked: ${field(data)}` : `Unexpected reply (${res.status}).`);
    } catch { say("Couldn't reach the API, or it didn't send JSON."); }
  }
  const field = data => ($("apiField").value.trim() || "blocked").split(".").reduce((o, k) => o?.[k], data);
  async function deliveries() {
    const { deliveries: all = [] } = await chrome.storage.session.get("deliveries");
    list("deliveries", all.map(d => [`${new Date(d.at).toLocaleTimeString()} ${d.ok ? "✓" : "✗"} ${d.host}: ${d.event}`]));
  }
  chrome.storage.onChanged.addListener((c, area) => area === "session" && c.deliveries && deliveries());
  deliveries();
  $("tryRun").onclick = async () => {
    const host = $("tryHost").value.trim().toLowerCase(), checks = rows("checks");
    if (!/^[a-z0-9.-]+\.[a-z0-9-]+$/.test(host)) return say("Enter a domain like example.com.");
    if (!checks.length) return say("Add a check API first.");
    const problem = checks.map(e => valid("checks", e)).find(Boolean);
    if (problem) return say(problem);
    const lines = await Promise.all(checks.map(async e => {
      const name = new URL(e.url).hostname;
      try {
        const res = await fetch(e.url.replace("{domain}", encodeURIComponent(host)),
          { headers: e.header && e.key ? { [e.header]: e.key } : {}, signal: AbortSignal.timeout(5000) });
        return `${name}: ${res.ok ? (field(await res.json()) === true ? "blocked" : "allowed") : "error " + res.status}`;
      } catch { return `${name}: no usable reply`; }
    }));
    $("tryResult").textContent = lines.join("\n");
  };
  $("apiExport").onclick = async () => {
    const api = await getApi();
    const strip = entries => (entries || []).map(({ url, header }) => ({ url, header }));
    const url = URL.createObjectURL(new Blob([JSON.stringify({ ...api, key: undefined, checks: strip(api.checks), hooks: strip(api.hooks) }, null, 2)], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: "neon-api-settings.json" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  $("apiImport").onchange = async e => {
    try {
      const data = JSON.parse(await e.target.files[0].text());
      for (const kind of ["checks", "hooks"]) $(KINDS[kind][0]).replaceChildren();
      for (const kind of ["checks", "hooks"]) for (const entry of (data[kind] || []).slice(0, 5)) addRow(kind, entry);
      $("apiLists").value = (data.lists || []).join("\n");
      say("Loaded. Check the addresses, add any keys, then press Save.");
    } catch { say("That file isn't a valid API settings file."); }
    e.target.value = "";
  };
  async function fill() {
    const api = await getApi();
    $("apiBlocked").checked = !!api.reportBlocked;
    $("evPopups").checked = api.events?.popups !== false;
    $("evErrors").checked = !!api.events?.errors;
    $("evDaily").checked = !!api.events?.daily;
    $("apiWindow").value = api.repeatMins || 60;
    $("apiField").value = api.field || "blocked";
    $("apiCache").value = api.cacheMins || 10;
    $("apiSkip").value = (api.skip || []).join("\n");
    $("apiLists").value = (api.lists || []).join("\n");
    const old = url => (url ? [{ url, header: api.header, key: api.key }] : []);
    for (const e of api.checks || old(api.checkUrl)) addRow("checks", e);
    for (const e of api.hooks || old(api.webhook)) addRow("hooks", e);
  }
  async function save() {
    const api = {
      lists: $("apiLists").value.split("\n").map(s => s.trim()).filter(Boolean),
      reportBlocked: $("apiBlocked").checked, checks: rows("checks"), hooks: rows("hooks"),
      events: { popups: $("evPopups").checked, errors: $("evErrors").checked, daily: $("evDaily").checked },
      repeatMins: Number($("apiWindow").value),
      field: $("apiField").value.trim() || "blocked",
      cacheMins: Math.min(1440, Math.max(1, Number($("apiCache").value) || 10)),
      skip: $("apiSkip").value.split("\n").map(s => s.trim().toLowerCase()).filter(Boolean)
    };
    const problem = api.lists.every(secure) ? [...api.checks.map(e => valid("checks", e)), ...api.hooks.map(e => valid("hooks", e))].find(Boolean)
      : "Addresses must start with https:// (or http://localhost).";
    if (problem) return say(problem);
    await store.set({ api });
    say("API settings saved.");
    return true;
  }
  $("addCheck").onclick = () => addRow("checks");
  $("addHook").onclick = () => addRow("hooks");
  for (const b of document.querySelectorAll(".apiSave")) b.onclick = save;
  $("apiBlocked").onchange = $("apiWindow").onchange = save;
  $("apiLoad").onclick = async () => { if (await save()) updateUnsafe(); };
  fill();
})();
