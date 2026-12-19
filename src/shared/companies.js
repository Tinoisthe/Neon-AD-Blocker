// Who is behind a tracking domain, and the privacy grade built from that. Used by the background worker, the popup and the Live tab.
(() => {
  // [company, kind, domains]. Kinds: ads, analytics, social, replay (session recording), fingerprint.
  const COMPANIES = [
    ["Google", "ads", ["doubleclick.net", "googlesyndication.com", "googleadservices.com", "googletagservices.com", "adservice.google.com", "2mdn.net", "admob.com", "googleads.g.doubleclick.net"]],
    ["Google", "analytics", ["google-analytics.com", "googletagmanager.com", "analytics.google.com", "app-measurement.com", "googleoptimize.com"]],
    ["Meta", "social", ["connect.facebook.net", "facebook.net", "pixel.facebook.com", "an.facebook.com"]],
    ["Amazon", "ads", ["amazon-adsystem.com", "assoc-amazon.com", "serving-sys.com"]],
    ["Microsoft", "ads", ["bat.bing.com", "ads.microsoft.com", "adnxs.com", "adnxs-simple.com"]],
    ["Microsoft", "replay", ["clarity.ms"]],
    ["LinkedIn", "ads", ["ads.linkedin.com", "px.ads.linkedin.com", "snap.licdn.com"]],
    ["X (Twitter)", "ads", ["ads-twitter.com", "static.ads-twitter.com"]],
    ["X (Twitter)", "analytics", ["analytics.twitter.com"]],
    ["TikTok", "analytics", ["analytics.tiktok.com", "business-api.tiktok.com", "ads.tiktok.com"]],
    ["Pinterest", "ads", ["ct.pinterest.com", "ads.pinterest.com", "analytics.pinterest.com"]],
    ["Snap", "ads", ["sc-static.net", "tr.snapchat.com", "ads.snapchat.com"]],
    ["Reddit", "ads", ["events.redditmedia.com", "ads.reddit.com", "alb.reddit.com"]],
    ["Adobe", "analytics", ["omtrdc.net", "2o7.net", "adobedtm.com", "adobedc.net", "demdex.net"]],
    ["Adobe", "ads", ["everesttech.net"]],
    ["Oracle", "ads", ["bluekai.com", "addthis.com", "addthisedge.com", "eloqua.com", "moatads.com"]],
    ["Criteo", "ads", ["criteo.com", "criteo.net"]],
    ["Taboola", "ads", ["taboola.com", "taboolasyndication.com"]],
    ["Outbrain", "ads", ["outbrain.com", "zemanta.com"]],
    ["The Trade Desk", "ads", ["adsrvr.org"]],
    ["Magnite", "ads", ["rubiconproject.com", "magnite.com"]],
    ["PubMatic", "ads", ["pubmatic.com"]],
    ["OpenX", "ads", ["openx.net", "openx.com"]],
    ["Index Exchange", "ads", ["casalemedia.com", "indexww.com"]],
    ["Media.net", "ads", ["media.net"]],
    ["Quantcast", "analytics", ["quantserve.com", "quantcount.com"]],
    ["Comscore", "analytics", ["scorecardresearch.com", "zqtk.net"]],
    ["Nielsen", "analytics", ["imrworldwide.com", "exelator.com"]],
    ["Salesforce", "ads", ["krxd.net", "exacttarget.com", "pardot.com"]],
    ["LiveRamp", "ads", ["rlcdn.com", "liveramp.com"]],
    ["Lotame", "ads", ["crwdcntrl.net"]],
    ["Neustar", "ads", ["agkn.com"]],
    ["Yahoo", "ads", ["advertising.com", "ads.yahoo.com", "analytics.yahoo.com", "adtechus.com", "bluelithium.com"]],
    ["Yandex", "analytics", ["mc.yandex.ru", "an.yandex.ru"]],
    ["Baidu", "analytics", ["hm.baidu.com", "pos.baidu.com"]],
    ["Integral Ad Science", "ads", ["adsafeprotected.com"]],
    ["DoubleVerify", "ads", ["doubleverify.com"]],
    ["LiveIntent", "ads", ["liadm.com"]],
    ["33Across", "ads", ["33across.com", "tynt.com"]],
    ["Sovrn", "ads", ["sovrn.com", "lijit.com"]],
    ["TripleLift", "ads", ["3lift.com"]],
    ["Sharethrough", "ads", ["sharethrough.com"]],
    ["GumGum", "ads", ["gumgum.com"]],
    ["Teads", "ads", ["teads.tv"]],
    ["Adform", "ads", ["adform.net"]],
    ["Smart AdServer", "ads", ["smartadserver.com"]],
    ["MediaMath", "ads", ["mathtag.com"]],
    ["AppLovin", "ads", ["applovin.com"]],
    ["ironSource", "ads", ["ironsrc.com"]],
    ["Tapad", "ads", ["tapad.com"]],
    ["ID5", "ads", ["id5-sync.com"]],
    ["BidSwitch", "ads", ["bidswitch.net"]],
    ["Yieldmo", "ads", ["yieldmo.com"]],
    ["Mixpanel", "analytics", ["mixpanel.com"]],
    ["Segment", "analytics", ["segment.com", "segment.io"]],
    ["Amplitude", "analytics", ["amplitude.com"]],
    ["Heap", "analytics", ["heapanalytics.com"]],
    ["Optimizely", "analytics", ["optimizely.com"]],
    ["VWO", "analytics", ["visualwebsiteoptimizer.com", "vwo.com"]],
    ["New Relic", "analytics", ["nr-data.net"]],
    ["HubSpot", "analytics", ["hs-analytics.net", "hsadspixel.net", "hs-banner.com", "hs-scripts.com"]],
    ["Marketo", "analytics", ["marketo.net", "mktoresp.com"]],
    ["Klaviyo", "analytics", ["klaviyo.com"]],
    ["AppsFlyer", "analytics", ["appsflyer.com"]],
    ["Adjust", "analytics", ["adjust.com"]],
    ["Kochava", "analytics", ["kochava.com"]],
    ["Branch", "analytics", ["branch.io"]],
    ["Piwik PRO", "analytics", ["piwik.pro"]],
    ["Hotjar", "replay", ["hotjar.com", "hotjar.io"]],
    ["FullStory", "replay", ["fullstory.com"]],
    ["LogRocket", "replay", ["logrocket.com", "lr-ingest.io", "logr-ingest.com"]],
    ["Mouseflow", "replay", ["mouseflow.com"]],
    ["Smartlook", "replay", ["smartlook.com", "smartlook.cloud"]],
    ["Crazy Egg", "replay", ["crazyegg.com"]],
    ["Lucky Orange", "replay", ["luckyorange.com", "luckyorange.net"]],
    ["Inspectlet", "replay", ["inspectlet.com"]],
    ["Contentsquare", "replay", ["contentsquare.net", "contentsquare.com"]],
    ["Quantum Metric", "replay", ["quantummetric.com"]],
    ["Fingerprint", "fingerprint", ["fingerprint.com", "fpjs.io", "fpnpmcdn.net"]],
    ["LexisNexis ThreatMetrix", "fingerprint", ["threatmetrix.com"]],
    ["TransUnion iovation", "fingerprint", ["iovation.com"]]
  ];
  const MAP = new Map();
  for (const [name, kind, domains] of COMPANIES) for (const d of domains) MAP.set(d, { name, kind });
  globalThis.NAB_KIND_LABEL = { ads: "advertising", analytics: "analytics", social: "social tracking", replay: "session recording", fingerprint: "fingerprinting" };

  // The registrable part of a host ("cdn.example.co.uk" -> "example.co.uk").
  globalThis.nabSiteOf = host => {
    const parts = String(host || "").toLowerCase().split(".");
    const n = parts.length;
    return parts.slice(n >= 3 && parts[n - 1].length === 2 && /^(com|net|org|co|gov|edu|ac)$/.test(parts[n - 2]) ? -3 : -2).join(".");
  };
  // {name, kind} for a known tracking domain (the host or any parent of it), or null.
  globalThis.nabCompany = host => {
    for (let h = String(host || "").toLowerCase(); h.includes("."); h = h.slice(h.indexOf(".") + 1)) {
      const hit = MAP.get(h);
      if (hit) return hit;
    }
    return null;
  };

  // The privacy grade. It scores what a page TRIED to do, so a blocked tracker still counts against the page.
  //   hosts: [{ host, blocked, allowed }] for other sites' requests on this page.
  //   fingerprintHits: canvas/audio/graphics reads that were caught. insecure: the page is plain http.
  globalThis.nabGrade = ({ hosts = [], fingerprintHits = 0, insecure = false }) => {
    const known = [], strangers = [];
    for (const h of hosts) {
      const who = nabCompany(h.host);
      if (who) known.push({ ...h, ...who });
      else if (h.blocked > 0 && !(typeof nabSafe === "function" && nabSafe(h.host))) strangers.push(h);
    }
    const byCompany = new Map();
    for (const k of known) {
      const c = byCompany.get(k.name) || { name: k.name, hosts: 0, requests: 0, blocked: 0, kinds: new Set() };
      c.hosts++; c.requests += k.blocked + k.allowed; c.blocked += k.blocked; c.kinds.add(k.kind);
      byCompany.set(k.name, c);
    }
    const companies = [...byCompany.values()].map(c => ({ ...c, kinds: [...c.kinds] })).sort((a, b) => b.requests - a.requests);
    const trackerHosts = known.length + strangers.length;
    const replay = known.filter(k => k.kind === "replay").length;
    const fingerprint = known.filter(k => k.kind === "fingerprint").length + (fingerprintHits > 0 ? 1 : 0);
    const gotThrough = known.filter(k => k.allowed > 0).map(k => k.host);
    const penalty = Math.min(40, trackerHosts * 2) + Math.min(30, companies.length * 3) + (replay ? 15 : 0) + (fingerprint ? 15 : 0) + (insecure ? 10 : 0);
    const score = Math.max(0, 100 - penalty);
    const grade = score >= 90 ? "A" : score >= 75 ? "B" : score >= 60 ? "C" : score >= 40 ? "D" : "F";
    const notes = [];
    if (replay) notes.push(`${replay} session-recording service${replay > 1 ? "s" : ""} (record your mouse and typing)`);
    if (fingerprint) notes.push("tried to fingerprint your browser");
    if (insecure) notes.push("the page is not encrypted (http)");
    return { grade, score, trackerHosts, companies, replay, fingerprint, gotThrough, notes, strangers: strangers.map(s => s.host) };
  };
  globalThis.NAB_GRADE_COLORS = { A: "#34d399", B: "#a3e635", C: "#fbbf24", D: "#fb923c", F: "#f87171" };
})();
