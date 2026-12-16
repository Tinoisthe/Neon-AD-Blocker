// VPN controls, shared by the popup and the admin page.
(() => {
  const el = id => document.getElementById(id);
  const get = async () => ({ servers: [], active: -1, bypass: [], webrtc: true, ...(await chrome.storage.local.get("vpn")).vpn });
  const set = async change => chrome.storage.local.set({ vpn: { ...(await get()), ...change } });
  const note = text => {
    const out = el("msg") || el("status");
    out.textContent = text;
  };
  async function draw() {
    const vpn = await get();
    el("vpnPick").replaceChildren(new Option("VPN off", -1), ...vpn.servers.map((s, i) => new Option(`VPN: ${s.name}`, i)));
    el("vpnPick").value = vpn.active;
    if (!el("vpnList")) return;
    el("vpnRtc").checked = vpn.webrtc;
    if (document.activeElement !== el("vpnBypass")) el("vpnBypass").value = vpn.bypass.join("\n");
    el("vpnList").replaceChildren(...vpn.servers.map((s, i) => {
      const li = document.createElement("li");
      const remove = Object.assign(document.createElement("button"), { textContent: "Remove", onclick: () => set({
        servers: vpn.servers.filter((_, n) => n !== i),
        active: vpn.active === i ? -1 : vpn.active - (vpn.active > i ? 1 : 0)
      }) });
      li.append(`${s.name}: ${s.scheme}://${s.host}:${s.port}`, remove);
      return li;
    }));
    if (!vpn.servers.length) el("vpnList").textContent = "No servers yet.";
  }
  el("vpnPick").onchange = async e => { await set({ active: Number(e.target.value) }); note("VPN changed. Reload open pages."); };
  if (el("vpnAdd")) {
    el("vpnAdd").onclick = async () => {
      const value = id => el(id).value.trim();
      const host = value("vpnHost"), port = Number(value("vpnPort")), scheme = value("vpnScheme"), user = value("vpnUser");
      if (!/^[a-z0-9.-]+$/i.test(host) || !Number.isInteger(port) || port < 1 || port > 65535) return note("Enter a server name and a port from 1 to 65535.");
      if (user && scheme.startsWith("socks")) return note("Chrome can't sign in to SOCKS proxies. Use HTTPS, or leave the username empty.");
      const { servers } = await get();
      await set({ servers: [...servers, { name: value("vpnName") || host, scheme, host, port, user, pass: el("vpnPass").value }] });
      for (const id of ["vpnName", "vpnHost", "vpnPort", "vpnUser", "vpnPass"]) el(id).value = "";
      note("Server added. Choose it from the VPN menu to connect.");
    };
    const preset = (name, port) => async () => {
      const { servers } = await get();
      if (servers.some(s => s.host === "127.0.0.1" && s.port === port)) return note(`${name} is already in your list.`);
      await set({ servers: [...servers, { name, scheme: "socks5", host: "127.0.0.1", port, user: "", pass: "" }] });
      note(`${name} added. Start its app, then choose it from the VPN menu.`);
    };
    el("vpnWarp").onclick = preset("Cloudflare WARP", 40000);
    el("vpnWg").onclick = preset("WireGuard (wireproxy)", 25344);
    el("vpnRtc").onchange = e => set({ webrtc: e.target.checked });
    el("vpnSave").onclick = async () => {
      await set({ bypass: el("vpnBypass").value.split("\n").map(s => s.trim()).filter(Boolean) });
      note("Bypass list saved.");
    };
    el("vpnIp").onclick = async () => {
      el("vpnIpResult").textContent = "Checking…";
      try {
        const res = await fetch("https://www.cloudflare.com/cdn-cgi/trace", { cache: "no-store", signal: AbortSignal.timeout(8000) });
        const info = Object.fromEntries((await res.text()).trim().split("\n").map(l => l.split("=")));
        el("vpnIpResult").textContent = `Your address: ${info.ip} (${info.loc})`;
      } catch { el("vpnIpResult").textContent = "Couldn't connect. Check the server details, or turn the VPN off."; }
    };
  }
  chrome.storage.onChanged.addListener((c, area) => area === "local" && c.vpn && draw());
  draw();
})();
