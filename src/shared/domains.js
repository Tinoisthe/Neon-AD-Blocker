// Keep in step with rules.json
globalThis.NAB_DOMAINS = [
  "a1w3m3e3.exacdn.com",
  "rfghjm.org",
  "smartadserver.com",
  "openx.net",
  "casalemedia.com",
  "adform.net",
  "moatads.com",
  "mgid.com",
  "revcontent.com",
  "adsterra.com",
  "hilltopads.net",
  "juicyads.com",
  "doubleclick.net",
  "googlesyndication.com",
  "googleadservices.com",
  "adservice.google.com",
  "adsafeprotected.com",
  "adroll.com",
  "taboola.com",
  "outbrain.com",
  "adnxs.com",
  "criteo.com",
  "criteo.net",
  "amazon-adsystem.com",
  "pubmatic.com",
  "rubiconproject.com",
  "popads.net",
  "popcash.net",
  "propellerads.com",
  "exoclick.com",
  "a-zzz.com",
  "smappps.online",
  "faphouse.com",
  "aoonos.com",
  "ey43.com",
  "runative-syndicate.com"
];
globalThis.nabBlocked = url => {
  try {
    const h = new URL(url, location.href).hostname;
    return NAB_DOMAINS.some(d => h === d || h.endsWith('.' + d));
  } catch { return false; }
};

// Smart blocking: scores a URL on how ad-like it looks, for ad networks that no list knows yet.
// Safe hosts (video players, CDNs, sign-in, payments, captchas) are never judged, and anything that
// looks like a player, stream or embed loses points, so videos and page loading are left alone.
globalThis.NAB_SAFE = [
  "youtube.com", "youtube-nocookie.com", "ytimg.com", "googlevideo.com", "ggpht.com", "youtu.be",
  "vimeo.com", "vimeocdn.com", "dailymotion.com", "dmcdn.net", "twitch.tv", "ttvnw.net", "jtvnw.net",
  "netflix.com", "nflxvideo.net", "nflximg.net", "disneyplus.com", "bamgrid.com", "dssott.com", "primevideo.com", "aiv-cdn.net", "hulu.com", "hbomax.com", "max.com",
  "jwplayer.com", "jwpcdn.com", "jwpsrv.com", "brightcove.com", "brightcove.net", "bcovlive.io", "kaltura.com", "wistia.com", "wistia.net", "vidyard.com",
  "plyr.io", "videojs.com", "mux.com", "cloudflarestream.com", "akamaized.net", "akamaihd.net", "fastly.net", "cloudfront.net", "edgesuite.net",
  "jsdelivr.net", "cdnjs.cloudflare.com", "unpkg.com", "googleapis.com", "gstatic.com", "googleusercontent.com", "bootstrapcdn.com", "fontawesome.com", "jquery.com",
  "cloudflare.com", "cloudflareinsights.com", "challenges.cloudflare.com", "recaptcha.net", "hcaptcha.com", "arkoselabs.com",
  "accounts.google.com", "login.microsoftonline.com", "live.com", "apple.com", "paypal.com", "stripe.com", "stripe.network", "adyen.com", "braintreegateway.com",
  "spotify.com", "scdn.co", "soundcloud.com", "sndcdn.com", "bandcamp.com", "bbc.co.uk", "bbci.co.uk", "abc.net.au", "sbs.com.au",
  "tiktok.com", "tiktokcdn.com", "facebook.com", "fbcdn.net", "instagram.com", "cdninstagram.com", "twimg.com", "x.com", "twitter.com",
  "github.com", "githubusercontent.com", "wp.com", "wordpress.com", "shopify.com", "shopifycdn.com", "zoom.us", "zoom.com"
];
globalThis.nabSafe = h => NAB_SAFE.some(d => h === d || h.endsWith("." + d));
globalThis.nabSmartScore = (url, firstParty) => {
  let u;
  try { u = new URL(url, typeof location === "undefined" ? undefined : location.href); } catch { return 0; }
  if (!/^https?:$/.test(u.protocol)) return 0;
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  const site = h => h.split(".").slice(/\.(com|net|org|co|gov|edu)\.\w\w$/.test(h) ? -3 : -2).join(".");
  // Never judge the page you are on, its own subdomains, or a host known to be safe.
  if (firstParty && site(host) === site(String(firstParty).toLowerCase().replace(/^www\./, ""))) return 0;
  if (nabSafe(host)) return 0;
  const path = u.pathname.toLowerCase(), qs = u.search.toLowerCase();
  // Streams and media files are never treated as ads.
  if (/\.(m3u8|mpd|mp4|webm|mkv|m4s|m4a|mp3|ts|vtt|srt|woff2?|ttf|css|json|wasm)(\?|$)/.test(path + qs) || /\/(hls|dash|manifest|playlist|segments?|chunks?|stream|embed|player|video|videos|vod|live|media|cdn|static|assets)\b/.test(path)) return 0;
  let score = 0;
  const labels = host.split(".");
  const name = labels.slice(0, -1);
  const tokens = name.flatMap(l => l.split(/[-_]/));
  if (tokens.some(t => /^(ads?|adv|adx|adserv\w*|adsrv\w*|adtech|adnetwork|banners?|popunder|popads?|popcash|clickadu|syndication|trk|tracker|tracking|sponsor(ed)?|affiliates?|monetize|doubleclick)\d*$/.test(t))) score += 2;
  if (/(^|[.-])(ads?|adserver|adsrv|pop|trk|track|click|clicks|tds|banners?)\d*\./.test(host + ".")) score += 1;
  if (/^(xyz|top|click|online|site|icu|buzz|cfd|sbs|monster|quest|rest|cyou|bid|win|loan|racing|stream|download|zip|mov)$/.test(labels.at(-1))) score += 1;
  const first = labels[0];
  const vowels = (first.match(/[aeiou]/g) || []).length;
  if (first.length >= 8 && (/\d.*[a-z].*\d|[a-z].*\d.*[a-z].*\d/.test(first) || vowels / first.length < 0.2)) score += 1;
  if (/[?&](zone_?id|campaign_?id|click_?id|sub_?id|pub_?id|aff_?id|ad_?id|creative_?id|banner_?id|placement_?id|tracker_?id|clickref|cpa|cpc|cpm)=/.test(qs)) score += 2;
  if (/\/(adclick|ad_click|click\.php|redirect\.php|popunder|pop\.js|banner\.php|tds\/|ads?\/|adserver|afu\.php|invoke\.js|serve\.php)/.test(path)) score += 2;
  else if (/^\/(go|out|click|r|redirect|offer|visit)\/?$/.test(path) && qs.length > 40) score += 1;
  return score;
};
// Pop-ups and new tabs need 3 points. Scripts and frames that a page loads need 4, because
// blocking one of those can break the page, so only clear cases are touched.
globalThis.nabSmart = (url, firstParty, kind) => nabSmartScore(url, firstParty) >= (kind === "load" ? 4 : 3);

// Hosts that sites use to check you are human. "Fix this site" lets these through on that one site only.
globalThis.NAB_VERIFY = ["challenges.cloudflare.com", "hcaptcha.com", "recaptcha.net", "arkoselabs.com", "funcaptcha.com", "geetest.com", "captcha-delivery.com"];
