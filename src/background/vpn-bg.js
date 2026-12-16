// Proxy ("VPN") control. Only Chrome's traffic is affected.
const getVpn = async () => ({ servers: [], active: -1, bypass: [], webrtc: true, ...(await chrome.storage.local.get("vpn")).vpn });

async function applyVpn() {
  const vpn = await getVpn(), s = vpn.servers[vpn.active];
  if (s) {
    await chrome.proxy.settings.set({ scope: "regular", value: { mode: "fixed_servers", rules: {
      singleProxy: { scheme: s.scheme, host: s.host, port: s.port },
      bypassList: ["<local>", "localhost", "127.0.0.1", ...vpn.bypass]
    } } });
  } else await chrome.proxy.settings.clear({ scope: "regular" });
  // WebRTC can otherwise reveal your real address around a proxy.
  const policy = chrome.privacy.network.webRTCIPHandlingPolicy;
  if (s && vpn.webrtc) await policy.set({ value: "disable_non_proxied_udp" });
  else await policy.clear({});
  nabEvent(s ? `VPN on: ${s.name}` : "VPN off");
}
const runVpn = () => applyVpn().catch(e => nabLog(e, "VPN"));
chrome.storage.onChanged.addListener((c, area) => area === "local" && c.vpn && runVpn());
chrome.runtime.onStartup.addListener(runVpn);
chrome.runtime.onInstalled.addListener(runVpn);
chrome.proxy.onProxyError.addListener(e => nabLog(`${e.error} ${e.details}`, "VPN"));

// Sign in to the proxy. Website sign-in prompts are left alone.
const tried = new Set();
chrome.webRequest.onAuthRequired.addListener((d, reply) => {
  getVpn().then(vpn => {
    const s = vpn.servers[vpn.active];
    if (!d.isProxy || !s?.user || tried.has(d.requestId)) return reply({});
    tried.add(d.requestId);
    reply({ authCredentials: { username: s.user, password: s.pass } });
  }).catch(() => reply({}));
}, { urls: ["<all_urls>"] }, ["asyncBlocking"]);
const forget = d => tried.delete(d.requestId);
chrome.webRequest.onCompleted.addListener(forget, { urls: ["<all_urls>"] });
chrome.webRequest.onErrorOccurred.addListener(forget, { urls: ["<all_urls>"] });
