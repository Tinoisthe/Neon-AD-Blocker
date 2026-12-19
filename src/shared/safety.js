// Fake-site detection and tracking-link unwrapping. Used by the background worker only.

// Punycode (RFC 3492) decoder, so look-alike letters inside "xn--" names can be compared with real brand names.
globalThis.nabPunyDecode = input => {
  const base = 36, tMin = 1, tMax = 26, skew = 38, damp = 700;
  let n = 128, i = 0, bias = 72;
  const out = [];
  const basic = Math.max(0, input.lastIndexOf("-"));
  for (let j = 0; j < basic; j++) out.push(input.charCodeAt(j));
  for (let idx = basic > 0 ? basic + 1 : 0; idx < input.length;) {
    const oldi = i;
    for (let w = 1, k = base; ; k += base) {
      if (idx >= input.length) throw new RangeError("bad punycode");
      const c = input.charCodeAt(idx++);
      const digit = c >= 48 && c <= 57 ? c - 22 : c >= 65 && c <= 90 ? c - 65 : c >= 97 && c <= 122 ? c - 97 : base;
      if (digit >= base) throw new RangeError("bad punycode");
      i += digit * w;
      const t = k <= bias ? tMin : k >= bias + tMax ? tMax : k - bias;
      if (digit < t) break;
      w *= base - t;
    }
    const len = out.length + 1;
    let delta = oldi === 0 ? Math.floor((i - oldi) / damp) : (i - oldi) >> 1;
    delta += Math.floor(delta / len);
    let k = 0;
    while (delta > ((base - tMin) * tMax) >> 1) { delta = Math.floor(delta / (base - tMin)); k += base; }
    bias = k + Math.floor((base - tMin + 1) * delta / (delta + skew));
    n += Math.floor(i / len);
    i %= len;
    out.splice(i++, 0, n);
  }
  return String.fromCodePoint(...out);
};

(() => {
  // [name used in addresses, the real site]. Names under 5 letters are left out because they match too much by accident.
  const BRANDS = [
    ["paypal", "paypal.com"], ["google", "google.com"], ["microsoft", "microsoft.com"], ["outlook", "outlook.com"],
    ["apple", "apple.com"], ["icloud", "icloud.com"], ["amazon", "amazon.com"], ["facebook", "facebook.com"],
    ["instagram", "instagram.com"], ["whatsapp", "whatsapp.com"], ["netflix", "netflix.com"], ["spotify", "spotify.com"],
    ["discord", "discord.com"], ["steampowered", "steampowered.com"], ["steamcommunity", "steamcommunity.com"],
    ["github", "github.com"], ["linkedin", "linkedin.com"], ["twitter", "twitter.com"], ["dropbox", "dropbox.com"],
    ["adobe", "adobe.com"], ["coinbase", "coinbase.com"], ["binance", "binance.com"], ["metamask", "metamask.io"],
    ["blockchain", "blockchain.com"], ["kraken", "kraken.com"], ["revolut", "revolut.com"], ["trustwallet", "trustwallet.com"],
    ["chase", "chase.com"], ["wellsfargo", "wellsfargo.com"], ["bankofamerica", "bankofamerica.com"], ["citibank", "citibank.com"],
    ["barclays", "barclays.co.uk"], ["santander", "santander.com"], ["capitalone", "capitalone.com"], ["americanexpress", "americanexpress.com"],
    ["mastercard", "mastercard.com"], ["commbank", "commbank.com.au"], ["westpac", "westpac.com.au"], ["mygov", "my.gov.au"],
    ["auspost", "auspost.com.au"], ["telstra", "telstra.com.au"], ["optus", "optus.com.au"], ["dhl", "dhl.com"],
    ["fedex", "fedex.com"], ["usps", "usps.com"], ["royalmail", "royalmail.com"], ["ebay", "ebay.com"], ["walmart", "walmart.com"],
    ["roblox", "roblox.com"], ["epicgames", "epicgames.com"], ["youtube", "youtube.com"], ["tiktok", "tiktok.com"],
    ["snapchat", "snapchat.com"], ["reddit", "reddit.com"], ["twitch", "twitch.tv"], ["docusign", "docusign.com"],
    ["wetransfer", "wetransfer.com"], ["yahoo", "yahoo.com"], ["cloudflare", "cloudflare.com"], ["stripe", "stripe.com"],
    ["shopify", "shopify.com"], ["booking", "booking.com"], ["airbnb", "airbnb.com"]
  ].filter(([name]) => name.length >= 5);
  const BY_NAME = new Map(BRANDS);
  const ODD_ENDINGS = new Set(["xyz", "top", "click", "buzz", "icu", "cfd", "sbs", "rest", "cyou", "monster", "quest", "work", "support", "zip",
    "mov", "tk", "ml", "ga", "cf", "gq", "link", "bond", "lol", "surf", "vip", "win", "loan", "bid"]);
  const WORDS = new Set(["login", "signin", "secure", "security", "verify", "verification", "account", "accounts", "support", "update", "billing",
    "wallet", "confirm", "helpdesk", "recover", "unlock", "suspended", "service", "auth", "authentication", "online", "alert", "payment"]);
  const SECOND_LEVEL = new Set(["com", "net", "org", "co", "gov", "edu", "ac"]);
  const TLD_LIKE = new Set(["com", "net", "org", "co", "gov", "edu", "io", "me", "us", "uk", "au"]);
  // Letters from other alphabets (and similar shapes) that look like Latin letters.
  const SAME = {
    "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "х": "x", "у": "y", "і": "i", "ј": "j", "ѕ": "s", "ԁ": "d", "ӏ": "l", "һ": "h",
    "ԛ": "q", "ԝ": "w", "ɡ": "g", "ɑ": "a", "ı": "i", "ο": "o", "α": "a", "ρ": "p", "ν": "v", "ι": "i", "κ": "k", "ѵ": "v", "ո": "n", "ս": "u"
  };
  const flat = s => [...s].map(c => SAME[c] || c).join("");
  // Spellings a person could mistake for the real name: paypa1, arnazon, micr0soft, g00gle.
  const variants = label => {
    const base = flat(label).replace(/0/g, "o").replace(/3/g, "e").replace(/5/g, "s");
    const out = new Set([base, base.replace(/1/g, "l"), base.replace(/1/g, "i")]);
    for (const v of [...out]) out.add(v.replace(/rn/g, "m").replace(/vv/g, "w").replace(/cl/g, "d"));
    for (const v of [...out]) for (let i = 0; i < v.length; i++) { // one "i" and "l" swapped: netfiix, paypai
      if (v[i] === "i" || v[i] === "l") out.add(v.slice(0, i) + (v[i] === "i" ? "l" : "i") + v.slice(i + 1));
    }
    return out;
  };
  const registrableLength = labels => {
    const n = labels.length;
    return n >= 3 && labels[n - 1].length === 2 && SECOND_LEVEL.has(labels[n - 2]) ? 3 : 2;
  };
  // Returns the real site a host seems to imitate (for example "paypal.com"), or "" if it looks fine.
  globalThis.nabLookalike = host => {
    host = String(host || "").toLowerCase().replace(/\.$/, "");
    if (!host.includes(".") || /^\d+(\.\d+){3}$/.test(host)) return "";
    const labels = host.split(".").map(l => {
      if (!l.startsWith("xn--")) return l;
      try { return nabPunyDecode(l.slice(4)); } catch { return l; }
    });
    const keep = registrableLength(labels), tld = labels.at(-1);
    const reg = labels.slice(-keep), sub = labels.slice(0, -keep), regLabel = reg[0];
    const tokens = regLabel.split("-");
    const odd = ODD_ENDINGS.has(tld), word = tokens.some(t => WORDS.has(t));
    for (const [name, site] of BRANDS) {
      if (regLabel === name) { if (odd) return site; continue; } // the real name on a normal ending is fine
      if (variants(regLabel).has(name)) return site; // paypa1.com, arnazon.com, a look-alike alphabet
      if (word && tokens.some(t => t === name || variants(t).has(name))) return site; // paypal-secure-login.com
      for (let i = 0; i + 1 < sub.length; i++) if (sub[i] === name && TLD_LIKE.has(sub[i + 1])) return site; // paypal.com.evil.xyz
      if ((odd || word) && sub.includes(name)) return site; // login.paypal.evil.xyz
    }
    return "";
  };

  // Tracking links: [host pattern, path pattern, names of the address parameter that holds the real page].
  const REDIRECTORS = [
    [/^(www\.)?google\.[a-z.]+$/, /^\/url$/, ["url", "q"]],
    [/^(l|lm)\.facebook\.com$/, /^\/l\.php$/, ["u"]],
    [/^l\.instagram\.com$/, /^\/$/, ["u"]],
    [/^out\.reddit\.com$/, /./, ["url"]],
    [/^(www\.)?linkedin\.com$/, /^\/(safety\/go|redir\/redirect)\/?$/, ["url"]],
    [/^(www\.|away\.)?vk\.com$/, /^\/away\.php$/, ["to"]],
    [/^(www\.)?duckduckgo\.com$/, /^\/l\/?$/, ["uddg"]],
    [/^(www\.|m\.)?youtube\.com$/, /^\/redirect$/, ["q"]],
    [/^steamcommunity\.com$/, /^\/linkfilter\/?$/, ["url", "u"]]
  ];
  // Returns the real address behind a tracking link, or "".
  globalThis.nabUnwrapLink = url => {
    let u;
    try { u = new URL(url); } catch { return ""; }
    if (!/^https?:$/.test(u.protocol)) return "";
    for (const [hostRe, pathRe, params] of REDIRECTORS) {
      if (!hostRe.test(u.hostname) || !pathRe.test(u.pathname)) continue;
      for (const p of params) {
        const v = u.searchParams.get(p);
        if (!v) continue;
        try {
          const t = new URL(v);
          if (/^https?:$/.test(t.protocol) && t.hostname !== u.hostname) return t.href;
        } catch {}
      }
    }
    return "";
  };
})();
