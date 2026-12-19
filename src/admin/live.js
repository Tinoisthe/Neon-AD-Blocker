// Live view on the admin page. Uses $, store, settings and say from admin.js.
(() => {
  let paused = false;
  $("liveLimit").value = localStorage.liveLimit || "25";
  const site = h => h.split(".").slice(/\.(com|net|org|co|gov|edu)\.\w\w$/.test(h) ? -3 : -2).join(".");
  async function draw(force) {
    if (document.body.dataset.page === "Live" && !document.hidden) chrome.runtime.sendMessage({ liveBeat: true }).catch(() => {});
    if (paused && !force) return;
    const { live = {} } = await chrome.storage.session.get("live");
    const now = Math.floor(Date.now() / 2000);
    const series = key => Array.from({ length: 30 }, (_, i) => live[key]?.[now - 29 + i] || 0);
    const total = series("ticks"), blocked = series("bticks"), top = Math.max(1, ...total);
    const rects = (values, color) => values.map((n, i) =>
      `<rect x="${i * 10 + 1}" y="${60 - n / top * 58}" width="8" height="${n / top * 58}" rx="1.5" fill="${color}"></rect>`).join("");
    const hover = total.map((n, i) => {
      const ago = (29 - i) * 2, b = blocked[i], pct = n + b ? Math.round(b / (n + b) * 100) : 0;
      return `<rect x="${i * 10}" y="0" width="10" height="60" fill="transparent"><title>${ago ? ago + "s ago" : "Now"}: ${n} allowed, ${b} blocked${b ? ` (${pct}% blocked)` : ""}</title></rect>`;
    }).join("");
    $("chart").innerHTML = rects(total, "var(--accent)") + rects(blocked, "#f87171") + hover;
    const sumTotal = total.reduce((a, b) => a + b, 0), sumBlocked = blocked.reduce((a, b) => a + b, 0);
    $("liveLegend").textContent = `Last minute, one bar per 2 seconds. Purple: allowed. Red: blocked. ` +
      `${sumTotal} allowed, ${sumBlocked} blocked (${sumTotal + sumBlocked ? Math.round(sumBlocked / (sumTotal + sumBlocked) * 100) : 0}% blocked), ` +
      `peak ${Math.max(...total)} per 2s, average ${(sumTotal / 30).toFixed(1)} per 2s. Hover a bar for details.`;

    const all = Object.values(live.rows || {});
    const picker = $("livePage"), chosen = picker.value;
    const pages = [...new Set(all.map(r => r.from))].sort();
    if (document.activeElement !== picker) {
      picker.replaceChildren(new Option("All sites", ""), ...pages.map(p => new Option(p, p)));
      picker.value = pages.includes(chosen) ? chosen : "";
    }
    const hosts = {};
    for (const r of all) {
      if (picker.value && r.from !== picker.value) continue;
      const h = hosts[r.host] ||= { host: r.host, count: 0, blocked: 0, tabs: 0, at: 0, third: false, types: {} };
      h.count += r.count; h.blocked += r.blocked; h.tabs += r.tabs; h.at = Math.max(h.at, r.at);
      h.third ||= r.from.includes(".") && site(r.from) !== site(r.host);
      for (const [t, n] of Object.entries(r.types || {})) h.types[t] = (h.types[t] || 0) + n;
    }
    const list = Object.values(hosts);
    const sum = key => list.reduce((n, h) => n + h[key], 0);
    $("liveStats").replaceChildren(...[["Requests", sum("count")], ["Blocked", sum("blocked")], ["Domains", list.length], ["New tabs", sum("tabs")]].map(([label, n]) => {
      const tile = document.createElement("div");
      tile.append(Object.assign(document.createElement("b"), { textContent: n }), label);
      return tile;
    }));
    // Don't rebuild rows under the pointer, or clicks get lost.
    if (!force && $("liveRows").matches(":hover")) return;

    const q = $("liveFind").value.trim().toLowerCase(), show = $("liveShow").value, sort = $("liveSort").value;
    const rows = list.filter(h => h.host.includes(q) && (show === "all" || (show === "third" && h.third) ||
      (show === "blocked" && h.blocked) || (show === "tabs" && h.tabs)))
      .sort((a, b) => b[sort] - a[sort]);
    const limit = Number($("liveLimit").value) || 25, shown = rows.slice(0, limit);
    const maxCount = Math.max(1, ...shown.map(h => h.count)), totalCount = Math.max(1, sum("count"));
    const ago = at => { const s = Math.max(0, Math.round((Date.now() - at) / 1000)); return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)}m ago` : `${Math.round(s / 3600)}h ago`; };
    const { custom, allowed } = await settings();
    const toggle = async (key, host, verb) => {
      const s = await settings();
      const has = s[key].includes(host);
      await store.set({ [key]: has ? s[key].filter(d => d !== host) : [...s[key], host] });
      say(`${has ? "Removed" : verb} ${host}.`);
      draw(true);
    };
    $("liveRows").replaceChildren(...shown.map(r => {
      const row = document.createElement("div"), info = document.createElement("span");
      row.className = "live-row";
      const tags = [r.third && "third party", r.blocked && `${r.blocked} blocked`, r.tabs && `${r.tabs} new tab(s)`].filter(Boolean);
      const share = (r.count / totalCount * 100).toFixed(r.count / totalCount < 0.1 ? 1 : 0), rate = r.count ? Math.round(r.blocked / r.count * 100) : 0;
      const types = Object.entries(r.types).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t, n]) => `${t.replace("_", " ")} ${n}`);
      const head = document.createElement("div");
      head.className = "live-head";
      head.append(Object.assign(document.createElement("strong"), { textContent: r.host }),
        ...[r.third && ["third", "third party"], r.blocked && ["blk", `${r.blocked} blocked`], r.tabs && ["tab", `${r.tabs} new tab${r.tabs === 1 ? "" : "s"}`]]
          .filter(Boolean).map(([c, t]) => Object.assign(document.createElement("span"), { className: "pill " + c, textContent: t })));
      info.append(head,
        Object.assign(document.createElement("small"), { textContent: [...(nabCompany(r.host) ? [`${nabCompany(r.host).name}, ${NAB_KIND_LABEL[nabCompany(r.host).kind]}`] : []), `${r.count} requests (${share}% of all)`, rate ? `${rate}% blocked` : "none blocked", `last ${ago(r.at)}`, ...types].join(" · ") }));
      const bar = document.createElement("div");
      bar.title = `${r.host}: ${r.count} requests, ${r.blocked} blocked, ${share}% of all requests`;
      bar.style.cssText = "position: relative; height: 6px; margin-top: 5px; border-radius: 3px; background: var(--line); overflow: hidden";
      bar.innerHTML = `<i style="position:absolute;inset:0 auto 0 0;width:${r.count / maxCount * 100}%;background:var(--accent)"></i>` +
        `<i style="position:absolute;inset:0 auto 0 0;width:${Math.min(r.blocked, r.count) / maxCount * 100}%;background:#f87171"></i>`;
      info.append(bar);
      row.append(info, Object.assign(document.createElement("button"), {
        textContent: custom.includes(r.host) ? "Unblock" : "Block", className: custom.includes(r.host) ? "" : "danger", onclick: () => toggle("custom", r.host, "Blocked") }));
      if (r.tabs) row.append(Object.assign(document.createElement("button"), {
        textContent: allowed.includes(r.host) ? "Disallow tabs" : "Allow tabs", onclick: () => toggle("allowed", r.host, "Allowed tabs from") }));
      return row;
    }));
    $("liveNote").textContent = rows.length ? `Showing ${shown.length} of ${rows.length} domains. Bar length: requests compared with the busiest domain shown. Red: blocked.` : "";
    if (!rows.length) $("liveRows").textContent = "Nothing to show. Browse a site in another tab, or change the filters.";
    return shown;
  }
  $("liveLimit").onchange = () => { localStorage.liveLimit = $("liveLimit").value; draw(true); };
  for (const id of ["livePage", "liveShow", "liveSort"]) $(id).onchange = () => draw(true);
  $("liveFind").oninput = () => draw(true);
  $("livePause").onclick = () => {
    paused = !paused;
    document.body.classList.toggle("live-paused", paused);
    $("livePause").textContent = paused ? "Resume" : "Pause";
    draw(true);
  };
  $("liveClear").onclick = async () => { await chrome.runtime.sendMessage({ clearLive: true }); draw(true); };
  $("liveCopy").onclick = async () => {
    const rows = (await draw(true)) || [];
    await navigator.clipboard.writeText(rows.map(r => r.host).join("\n"));
    say(`Copied ${rows.length} domains.`);
  };
  setInterval(draw, 2000);
  draw(true);
})();
