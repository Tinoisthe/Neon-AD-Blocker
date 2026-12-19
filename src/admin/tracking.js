// Live tab extras: privacy grades for open tabs, who is tracking you, and the feed of recent blocks.
// Uses $ from admin.js and the company table from shared/companies.js.
(() => {
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const kinds = list => list.map(k => NAB_KIND_LABEL[k] || k).join(", ");
  const onLive = () => document.body.dataset.page === "Live" && !document.hidden;
  const ago = at => { const s = Math.max(0, Math.round((Date.now() - at) / 1000)); return s < 60 ? `${s}s ago` : `${Math.round(s / 60)}m ago`; };
  const badge = letter => el("b", { textContent: letter, style: `display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:50%;background:${NAB_GRADE_COLORS[letter]};color:#070b1a;font-size:17px;flex:none` });

  // ---- Privacy grades for every open tab, worst first ----
  async function drawGrades() {
    if (!onLive()) return;
    const tabs = (await chrome.tabs.query({})).filter(t => /^https?:/.test(t.url || ""));
    const asked = tabs.map(t => ({ tabId: t.id, host: new URL(t.url).hostname, insecure: t.url.startsWith("http:") }));
    const results = asked.length ? await chrome.runtime.sendMessage({ grades: asked }).catch(() => null) : [];
    const box = $("gradeRows");
    if (!results) return;
    const counts = {};
    for (const r of results) counts[r.grade] = (counts[r.grade] || 0) + 1;
    $("gradeSummary").replaceChildren(...["A", "B", "C", "D", "F"].filter(g => counts[g]).map(g =>
      el("span", { className: "chip", style: `--c:${NAB_GRADE_COLORS[g]}`, textContent: `${g} · ${counts[g]} tab${counts[g] === 1 ? "" : "s"}` })));
    if (!results.length) return box.replaceChildren(el("p", { textContent: "Open a website in another tab to see its grade." }));
    // Keep a row open if you were reading it.
    const open = new Set([...box.querySelectorAll("details[open]")].map(d => d.dataset.tab));
    box.replaceChildren(...results.sort((a, b) => a.score - b.score).map(r => {
      const line = el("summary", { style: "display:flex;align-items:center;gap:10px;cursor:pointer;list-style:none" }, badge(r.grade),
        el("span", { style: "flex:1;min-width:0;overflow-wrap:anywhere" }, el("strong", { textContent: r.host }), el("br"),
          el("small", { textContent: [`score ${r.score}`, `${r.trackerHosts} tracker${r.trackerHosts === 1 ? "" : "s"}`, `${r.companies.length} ${r.companies.length === 1 ? "company" : "companies"}`, r.gotThrough.length && `${r.gotThrough.length} not blocked`].filter(Boolean).join(" · ") })));
      const body = el("div", { style: "margin:8px 0 0 42px;font-size:13px" });
      if (!r.companies.length && !r.notes.length && !r.strangers.length) body.append(el("p", { textContent: "No trackers seen on this page so far." }));
      for (const c of r.companies.slice(0, 12)) body.append(el("p", { style: "margin:3px 0", textContent: `${c.name} (${kinds(c.kinds)}): ${c.requests} request${c.requests === 1 ? "" : "s"}, ${c.blocked} blocked` }));
      if (r.strangers.length) body.append(el("p", { style: "margin:3px 0", textContent: `Other blocked hosts: ${r.strangers.slice(0, 6).join(", ")}${r.strangers.length > 6 ? ` and ${r.strangers.length - 6} more` : ""}` }));
      for (const n of r.notes) body.append(el("p", { style: "margin:3px 0", textContent: "⚠ " + n }));
      if (r.gotThrough.length) body.append(el("p", { style: "margin:3px 0", textContent: `Not blocked: ${r.gotThrough.join(", ")}` }));
      body.append(el("button", { textContent: "Go to this tab", onclick: async () => { const t = await chrome.tabs.update(r.tabId, { active: true }); chrome.windows.update(t.windowId, { focused: true }); } }));
      const row = el("details", { style: "padding:8px 0;border-bottom:1px solid var(--line)" }, line, body);
      row.dataset.tab = r.tabId;
      row.open = open.has(String(r.tabId));
      return row;
    }));
  }

  // ---- Who is tracking you, and the recent-blocks feed (both from the live data) ----
  async function drawCompanies() {
    if (!onLive()) return;
    const { live = {} } = await chrome.storage.session.get("live");
    const site = $("livePage").value;
    const byCompany = new Map();
    for (const r of Object.values(live.rows || {})) {
      if (site && r.from !== site) continue;
      const who = nabCompany(r.host);
      if (!who || nabSiteOf(r.from) === nabSiteOf(r.host)) continue;
      const c = byCompany.get(who.name) || { name: who.name, kinds: new Set(), hosts: new Set(), requests: 0, blocked: 0 };
      c.kinds.add(who.kind); c.hosts.add(r.host); c.requests += Math.max(r.count, r.blocked); c.blocked += r.blocked;
      byCompany.set(who.name, c);
    }
    const list = [...byCompany.values()].sort((a, b) => b.requests - a.requests).slice(0, 12), top = Math.max(1, ...list.map(c => c.requests));
    $("companyRows").replaceChildren(...(list.length ? list.map(c => {
      const bar = el("div", { style: "position:relative;height:6px;margin-top:5px;border-radius:3px;background:var(--line);overflow:hidden" });
      bar.innerHTML = `<i style="position:absolute;inset:0 auto 0 0;width:${c.requests / top * 100}%;background:var(--accent)"></i><i style="position:absolute;inset:0 auto 0 0;width:${c.blocked / top * 100}%;background:#f87171"></i>`;
      return el("div", { className: "live-row" }, el("span", {}, el("strong", { textContent: c.name }),
        el("small", { textContent: `${kinds([...c.kinds])} · ${c.requests} request${c.requests === 1 ? "" : "s"}, ${c.blocked} blocked · ${c.hosts.size} domain${c.hosts.size === 1 ? "" : "s"}` }), bar));
    }) : [el("p", { textContent: "No known tracking companies seen yet. Browse a site while this tab is open." })]));

    const feed = (live.feed || []).filter(f => !site || f.from === site).slice(-25).reverse();
    $("feedRows").replaceChildren(...(feed.length ? feed.map(f => {
      const who = nabCompany(f.host);
      return el("p", { style: "margin:4px 0;overflow-wrap:anywhere", textContent: `${ago(f.at)} · ${f.from} → ${f.host}${who ? ` (${who.name}, ${NAB_KIND_LABEL[who.kind]})` : ""}${f.type ? ` · ${f.type.replace("_", " ")}` : ""}` });
    }) : [el("p", { textContent: "Nothing has been blocked recently." })]));
  }
  $("livePage").addEventListener("change", drawCompanies);
  setInterval(drawCompanies, 2000);
  setInterval(drawGrades, 5000);
  drawCompanies();
  drawGrades();
  // Grades also refresh the moment the Live tab is opened.
  document.addEventListener("click", e => { if (e.target.closest?.('nav button[data-tab="Live"]')) setTimeout(() => { drawGrades(); drawCompanies(); }, 200); });
})();
