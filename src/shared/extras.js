// Extra switches: [label, CSS or nothing]. All are off by default.
globalThis.NAB_EXTRAS = {
  "Look and reading": {
    grayscale: ["Grayscale websites"], nightLight: ["Warm night light"],
    reduceMotion: ["Stop animations", "*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}"],
    highlightLinks: ["Highlight links", "a[href]{text-decoration:underline!important;text-decoration-thickness:2px!important}"],
    bigText: ["Zoom pages to 115%"],
    readableFont: ["Use an easy-to-read font", "body,p,li,a,span,div,input,button{font-family:Verdana,sans-serif!important}"],
    lineSpacing: ["Wider line spacing", "p,li{line-height:1.8!important}"],
    dimImages: ["Dim images", "img{opacity:.6!important}img:hover{opacity:1!important}"],
    focusRing: ["Show a clear keyboard focus outline", ":focus-visible{outline:3px solid #f59e0b!important}"]
  },
  "Hide clutter": {
    hideComments: ["Comment sections", "#comments,#disqus_thread,ytd-comments,.comments-area"],
    hideNewsletter: ["Newsletter boxes", ".newsletter-popup,.newsletter-modal,#newsletter-popup,.mc-modal"],
    hideChat: ["Chat bubbles", "#intercom-container,.intercom-lightweight-app,#drift-widget,#hubspot-messages-iframe-container"],
    hideAppBanners: ["“Open in app” banners", ".smartbanner,.smart-banner,#smartbanner"],
    hideShorts: ["YouTube Shorts shelves", "ytd-reel-shelf-renderer,ytd-rich-shelf-renderer[is-shorts]"],
    hideEndscreens: ["YouTube end-screen suggestions", ".ytp-ce-element,.ytp-endscreen-content,.ytp-ce-covering-overlay"],
    hideAmazonSponsored: ["Amazon sponsored products", "[data-component-type=\"sp-sponsored-result\"],div[data-component-type=\"s-search-result\"]:has(.puis-sponsored-label-text)"],
    hideShare: ["Share button bars", ".share-buttons,.social-share,.addthis_toolbox,.sharethis-inline-share-buttons"],
    hideSignIn: ["Google sign-in prompts", "#credential_picker_container,#credential_picker_iframe"],
    hideSidebars: ["Sidebars", "aside"]
  },
  "Behaviour": {
    allowPaste: ["Allow pasting where sites block it"], noLeavePrompt: ["Stop “leave this page?” warnings"],
    sameTab: ["Open links in the same tab"], noAlerts: ["Silence alert boxes"], noLocation: ["Refuse location requests"]
  },
  "Stricter network": {
    noScripts3p: ["Block third-party scripts (breaks many sites)"], noSockets: ["Block WebSockets (breaks live chat)"],
    noPlugins: ["Block embedded plugins"], dnt: ["Send “Do Not Track”"]
  }
};
NAB_EXTRAS["Block site categories"] = {"catSocial": ["Social media", null, {"requestDomains": ["facebook.com", "instagram.com", "tiktok.com", "x.com", "twitter.com", "snapchat.com", "reddit.com"], "resourceTypes": ["main_frame", "sub_frame"]}], "catVideo": ["Video streaming", null, {"requestDomains": ["youtube.com", "netflix.com", "twitch.tv", "disneyplus.com", "primevideo.com", "vimeo.com"], "resourceTypes": ["main_frame", "sub_frame"]}], "catGambling": ["Gambling", null, {"requestDomains": ["bet365.com", "sportsbet.com.au", "ladbrokes.com.au", "pokerstars.com", "stake.com", "draftkings.com"], "resourceTypes": ["main_frame", "sub_frame"]}], "catAdult": ["Adult sites", null, {"requestDomains": ["pornhub.com", "xvideos.com", "xnxx.com", "xhamster.com", "onlyfans.com", "faphouse.com"], "resourceTypes": ["main_frame", "sub_frame"]}], "catShopping": ["Shopping", null, {"requestDomains": ["amazon.com", "amazon.com.au", "ebay.com", "ebay.com.au", "aliexpress.com", "temu.com", "shein.com"], "resourceTypes": ["main_frame", "sub_frame"]}], "catGames": ["Gaming", null, {"requestDomains": ["roblox.com", "steampowered.com", "epicgames.com", "poki.com", "crazygames.com", "miniclip.com"], "resourceTypes": ["main_frame", "sub_frame"]}], "catDating": ["Dating", null, {"requestDomains": ["tinder.com", "bumble.com", "hinge.co", "okcupid.com", "match.com"], "resourceTypes": ["main_frame", "sub_frame"]}], "catShort": ["Link shorteners", null, {"requestDomains": ["bit.ly", "tinyurl.com", "adf.ly", "ow.ly", "cutt.ly", "shorte.st"], "resourceTypes": ["main_frame", "sub_frame"]}]};
NAB_EXTRAS["Block services"] = {"svcReplay": ["Session recording", null, {"requestDomains": ["logrocket.com", "smartlook.com", "inspectlet.com", "luckyorange.com", "hotjar.com", "hotjar.io", "fullstory.com", "clarity.ms", "mouseflow.com", "crazyegg.com", "heapanalytics.com", "contentsquare.net", "contentsquare.com", "sessioncam.com", "quantummetric.com", "decibelinsight.com", "decibelinsight.net", "glassboxdigital.io", "openreplay.com", "lr-ingest.io", "logr-ingest.com", "smartlook.cloud", "luckyorange.net", "sessionrewind.com", "ptengine.com"], "resourceTypes": ["sub_frame", "script", "image", "xmlhttprequest", "stylesheet", "font", "media", "websocket", "ping", "object", "other"]}], "svcPush": ["Push notification services", null, {"requestDomains": ["onesignal.com", "pushwoosh.com", "pushcrew.com", "pushengage.com"], "resourceTypes": ["sub_frame", "script", "image", "xmlhttprequest", "stylesheet", "font", "media", "websocket", "ping", "object", "other"]}], "svcChat": ["Live chat services", null, {"requestDomains": ["intercom.io", "intercomcdn.com", "tawk.to", "drift.com", "crisp.chat"], "resourceTypes": ["sub_frame", "script", "image", "xmlhttprequest", "stylesheet", "font", "media", "websocket", "ping", "object", "other"]}], "svcComments": ["Comment services", null, {"requestDomains": ["disqus.com", "disquscdn.com"], "resourceTypes": ["sub_frame", "script", "image", "xmlhttprequest", "stylesheet", "font", "media", "websocket", "ping", "object", "other"]}], "svcTesting": ["A/B testing", null, {"requestDomains": ["optimizely.com", "visualwebsiteoptimizer.com", "abtasty.com"], "resourceTypes": ["sub_frame", "script", "image", "xmlhttprequest", "stylesheet", "font", "media", "websocket", "ping", "object", "other"]}], "svcAffiliate": ["Affiliate tracking", null, {"requestDomains": ["awin1.com", "shareasale.com", "anrdoezrs.net", "impactradius.com"], "resourceTypes": ["sub_frame", "script", "image", "xmlhttprequest", "stylesheet", "font", "media", "websocket", "ping", "object", "other"]}]};
NAB_EXTRAS["Block content"] = {"blk3pImg": ["Third-party images", null, {"domainType": "thirdParty", "resourceTypes": ["image"]}], "blk3pCss": ["Third-party stylesheets", null, {"domainType": "thirdParty", "resourceTypes": ["stylesheet"]}], "blkMedia": ["Audio and video files", null, {"resourceTypes": ["media"]}], "blkHttp": ["Insecure (HTTP) content inside pages", null, {"urlFilter": "|http://", "resourceTypes": ["sub_frame", "script", "image", "xmlhttprequest", "stylesheet", "font", "media", "websocket", "ping", "object", "other"]}], "blkFiles": ["Program downloads (.exe, .msi, .scr, .apk, .dmg)", null, {"regexFilter": "\\.(exe|msi|scr|apk|dmg)(\\?.*)?$", "resourceTypes": ["main_frame", "sub_frame"]}], "blkIp": ["Pages at bare IP addresses (includes your router)", null, {"regexFilter": "^https?://[0-9]+\\.[0-9]+\\.[0-9]+\\.[0-9]+[:/]", "resourceTypes": ["main_frame", "sub_frame"]}]};
NAB_EXTRAS["More site categories"] = {"catNews": ["News", null, {"requestDomains": ["news.com.au", "bbc.com", "cnn.com", "theguardian.com", "nytimes.com", "dailymail.co.uk"], "resourceTypes": ["main_frame", "sub_frame"]}], "catAI": ["AI chatbots", null, {"requestDomains": ["chatgpt.com", "claude.ai", "gemini.google.com", "perplexity.ai", "copilot.microsoft.com", "character.ai"], "resourceTypes": ["main_frame", "sub_frame"]}], "catForums": ["Forums", null, {"requestDomains": ["quora.com", "4chan.org", "stackexchange.com", "tumblr.com"], "resourceTypes": ["main_frame", "sub_frame"]}], "catMusic": ["Music streaming", null, {"requestDomains": ["spotify.com", "soundcloud.com", "music.apple.com", "deezer.com"], "resourceTypes": ["main_frame", "sub_frame"]}], "catFood": ["Food delivery", null, {"requestDomains": ["ubereats.com", "doordash.com", "menulog.com.au", "deliveroo.com"], "resourceTypes": ["main_frame", "sub_frame"]}], "catCrypto": ["Crypto trading", null, {"requestDomains": ["binance.com", "coinbase.com", "kraken.com", "crypto.com"], "resourceTypes": ["main_frame", "sub_frame"]}], "catChat": ["Web messaging", null, {"requestDomains": ["web.whatsapp.com", "discord.com", "web.telegram.org", "messenger.com"], "resourceTypes": ["main_frame", "sub_frame"]}]};
NAB_EXTRAS["More services"] = {"svcErrors": ["Error reporting", null, {"requestDomains": ["sentry.io", "bugsnag.com", "rollbar.com"], "resourceTypes": ["sub_frame", "script", "image", "xmlhttprequest", "stylesheet", "font", "media", "websocket", "ping", "object", "other"]}], "svcMarketing": ["Marketing automation", null, {"requestDomains": ["hs-analytics.net", "hsadspixel.net", "marketo.net", "pardot.com", "klaviyo.com"], "resourceTypes": ["sub_frame", "script", "image", "xmlhttprequest", "stylesheet", "font", "media", "websocket", "ping", "object", "other"]}], "svcConsent": ["Consent pop-up services", null, {"requestDomains": ["cookielaw.org", "cookiebot.com", "usercentrics.eu"], "resourceTypes": ["sub_frame", "script", "image", "xmlhttprequest", "stylesheet", "font", "media", "websocket", "ping", "object", "other"]}], "svcVideoAds": ["Video ad servers", null, {"requestDomains": ["imasdk.googleapis.com", "spotxchange.com", "springserve.com", "teads.tv"], "resourceTypes": ["sub_frame", "script", "image", "xmlhttprequest", "stylesheet", "font", "media", "websocket", "ping", "object", "other"]}], "svcNative": ["Sponsored content widgets", null, {"requestDomains": ["zergnet.com", "nativo.com", "triplelift.com", "sharethrough.com"], "resourceTypes": ["sub_frame", "script", "image", "xmlhttprequest", "stylesheet", "font", "media", "websocket", "ping", "object", "other"]}]};
NAB_EXTRAS["More privacy"] = {"prFinger": ["Block fingerprinting services", null, {"requestDomains": ["fingerprint.com", "fpjs.io", "fpnpmcdn.net"], "resourceTypes": ["sub_frame", "script", "image", "xmlhttprequest", "stylesheet", "font", "media", "websocket", "ping", "object", "other"]}], "prAdId": ["Block ad identity trackers", null, {"requestDomains": ["id5-sync.com", "rlcdn.com", "adsrvr.org", "bluekai.com", "demdex.net"], "resourceTypes": ["sub_frame", "script", "image", "xmlhttprequest", "stylesheet", "font", "media", "websocket", "ping", "object", "other"]}], "prBroker": ["Block data brokers", null, {"requestDomains": ["krxd.net", "agkn.com", "tapad.com", "exelator.com"], "resourceTypes": ["sub_frame", "script", "image", "xmlhttprequest", "stylesheet", "font", "media", "websocket", "ping", "object", "other"]}], "prMail": ["Block email open trackers", null, {"requestDomains": ["mailtrack.io", "mailfoogae.appspot.com", "yesware.com"], "resourceTypes": ["sub_frame", "script", "image", "xmlhttprequest", "stylesheet", "font", "media", "websocket", "ping", "object", "other"]}], "prHints": ["Hide detailed device information", null, {"resourceTypes": ["main_frame", "sub_frame", "script", "image", "xmlhttprequest", "stylesheet", "font", "media", "websocket", "ping", "object", "other"]}, {"type": "modifyHeaders", "requestHeaders": [{"header": "sec-ch-ua-model", "operation": "remove"}, {"header": "sec-ch-ua-platform-version", "operation": "remove"}, {"header": "sec-ch-ua-full-version-list", "operation": "remove"}, {"header": "sec-ch-ua-arch", "operation": "remove"}]}], "prEtag": ["Remove ETag tracking from other sites", null, {"domainType": "thirdParty", "resourceTypes": ["sub_frame", "script", "image", "xmlhttprequest", "stylesheet", "font", "media", "websocket", "ping", "object", "other"]}, {"type": "modifyHeaders", "requestHeaders": [{"header": "if-none-match", "operation": "remove"}], "responseHeaders": [{"header": "etag", "operation": "remove"}]}]};
Object.assign(NAB_EXTRAS["Stricter network"], {"st3pXhr": ["Block third-party data requests (breaks many sites)", null, {"domainType": "thirdParty", "resourceTypes": ["xmlhttprequest"]}], "st3pMedia": ["Block third-party audio and video", null, {"domainType": "thirdParty", "resourceTypes": ["media"]}], "st3pSocket": ["Block third-party WebSockets", null, {"domainType": "thirdParty", "resourceTypes": ["websocket"]}], "stPuny": ["Block lookalike (punycode) web addresses", null, {"regexFilter": "^https?://([^/]*\\.)?xn--", "resourceTypes": ["main_frame", "sub_frame"]}], "stAt": ["Block addresses with a hidden username", null, {"regexFilter": "^https?://[^/]*@", "resourceTypes": ["main_frame", "sub_frame"]}], "stPort": ["Block unusual port numbers", null, {"regexFilter": "^https?://[^/]+:[0-9]+/", "resourceTypes": ["main_frame", "sub_frame"]}], "stHttp": ["Block pages that aren\u2019t HTTPS", null, {"urlFilter": "|http://", "resourceTypes": ["main_frame"]}]});
// Privacy and safety tools. The page behaviour is in content/page.js, content/safety.js and background/safety-bg.js.
NAB_EXTRAS["Privacy and safety tools"] = {
  fingerprint: ["Anti-fingerprinting: tiny changes to canvas, audio and graphics checks, and generic hardware values"],
  clipGuard: ["Clipboard protection: no copying without a click, no “read more” tails, no swapped wallets or card numbers"],
  cookieReject: ["Answer cookie banners with “Reject all” instead of only hiding them"],
  lookalike: ["Warn about fake sites that imitate well-known brands"],
  skipRedirects: ["Skip tracking links (Google, Facebook, Reddit and more go straight to the real page)"],
  httpPassword: ["Warn before typing a password on an unencrypted page"],
  darkPatterns: ["Spot dark patterns: fake countdowns, “only 2 left” and guilt-trip buttons"]
};
globalThis.NAB_KEYS = Object.values(NAB_EXTRAS).flatMap(Object.keys);
// On by default (taken from the owner's own settings backup). Referrer hiding stays off because it can break sites.
globalThis.NAB_DEFAULT_ON = ["stripParams", "gpc", "noCookies", "noPing", "noMiners", "https", "dnt", "noLocation",
  "prFinger", "prAdId", "prBroker", "prMail", "prHints", "prEtag",
  "blkFiles", "blkHttp", "blkIp", "clipGuard", "cookieReject", "darkPatterns", "fingerprint", "httpPassword", "lookalike", "skipRedirects",
  "stAt", "stHttp", "stPort", "stPuny", "svcAffiliate", "svcErrors", "devMode"];
globalThis.NAB_DEFAULT_DNS = "security";

// Downloadable block lists. def = on by default. Extra urls are tried in order if the first fails.
globalThis.NAB_MAX_DOMAINS = 2000000;
globalThis.NAB_UPDATE_MINUTES = 300; // checked every 5 hours
(() => {
  const FMHY = "https://raw.githubusercontent.com/fmhy/FMHYFilterlist/main/";
  const EL = "https://raw.githubusercontent.com/easylist/easylist/master/";
  const UBO = "https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/";
  const HZ = "https://raw.githubusercontent.com/hagezi/dns-blocklists/main/";
  globalThis.NAB_LISTS = [
    { key: "listFmhy", def: true, label: "FMHY filter list (full)", urls: [FMHY + "filterlist.txt"] },
    { key: "listFmhyHosts", def: true, label: "FMHY basic hosts", urls: [FMHY + "filterlist-basic-hosts.txt"] },
    { key: "listFmhyBasic", def: true, label: "FMHY basic domains", urls: [FMHY + "filterlist-basic-domains.txt"] },
    { key: "listGenAI", def: true, label: "Stevo’s generative AI blocklist", urls: ["https://raw.githubusercontent.com/Stevoisiak/Stevos-AI-Blocklist/refs/heads/main/GenAI-Blocklist.txt"] },
    { key: "listOisd", def: true, label: "OISD big (ads, trackers, malware)", urls: ["https://big.oisd.nl"] },
    { key: "listBpc", def: true, label: "Bypass Paywalls Clean filter", urls: [
      "https://gitflic.ru/project/magnolia1234/bypass-paywalls-clean-filters/blob/raw?file=bpc-paywall-filter.txt",
      "https://github.com/bpc-clone/bypass-paywalls-clean-filters/raw/main/bpc-paywall-filter.txt",
      "https://gitlab.com/magnolia1234/bypass-paywalls-clean-filters/-/raw/main/bpc-paywall-filter.txt"] },
    { key: "listPhish", def: true, label: "Phishing sites (Phishing Army)", urls: ["https://phishing.army/download/phishing_army_blocklist.txt"] },
    { key: "listMalware", def: true, label: "Malware sites (URLhaus)", urls: ["https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-hosts-online.txt"] },
    { key: "listAds", def: true, label: "Ads and malware hosts (StevenBlack, large)", urls: ["https://raw.githubusercontent.com/StevenBlack/hosts/master/hosts"] },
    { key: "listMiners", def: true, label: "Crypto miners (NoCoin)", urls: ["https://raw.githubusercontent.com/hoshsadiq/adblock-nocoin-list/master/hosts.txt"] },
    // The lists behind the popular ad blockers. They block whole domains only (cosmetic: false), so pages stay fast.
    // The official address is tried first and a mirror second.
    { key: "listEasyList", def: true, cosmetic: false, label: "EasyList (Adblock Plus ad servers)", urls: [
      "https://easylist.to/easylist/easylist.txt", EL + "easylist/easylist_adservers.txt", EL + "easylist/easylist_thirdparty.txt"] },
    { key: "listEasyPrivacy", def: true, cosmetic: false, label: "EasyPrivacy (trackers)", urls: [
      "https://easylist.to/easylist/easyprivacy.txt", EL + "easyprivacy/easyprivacy_thirdparty.txt"] },
    { key: "listUbo", def: true, label: "uBlock Origin filters", urls: [
      "https://ublockorigin.github.io/uAssets/filters/filters.txt", UBO + "filters.txt"] },
    { key: "listUboPrivacy", def: true, cosmetic: false, label: "uBlock Origin privacy", urls: [
      "https://ublockorigin.github.io/uAssets/filters/privacy.txt", UBO + "privacy.txt"] },
    { key: "listUboBadware", def: true, cosmetic: false, label: "uBlock Origin badware risks", urls: [
      "https://ublockorigin.github.io/uAssets/filters/badware.txt", UBO + "badware.txt"] },
    { key: "listPeterLowe", def: true, cosmetic: false, label: "Peter Lowe’s ad and tracking servers", urls: [
      "https://pgl.yoyo.org/adservers/serverlist.php?hostformat=hosts&showintro=0&mimetype=plaintext"] },
    { key: "listAdGuardBase", def: true, cosmetic: false, label: "AdGuard Base filter", urls: [
      "https://filters.adtidy.org/extension/ublock/filters/2.txt", "https://raw.githubusercontent.com/AdguardTeam/FiltersRegistry/master/filters/filter_2_Base/filter.txt"] },
    { key: "listAdGuardTrack", def: true, cosmetic: false, label: "AdGuard Tracking Protection filter", urls: [
      "https://filters.adtidy.org/extension/ublock/filters/3.txt"] },
    { key: "listHagezi", def: true, cosmetic: false, label: "HaGeZi Multi PRO (ads, trackers, malware)", urls: [
      HZ + "wildcard/pro-onlydomains.txt", "https://cdn.jsdelivr.net/gh/hagezi/dns-blocklists@latest/wildcard/pro-onlydomains.txt", HZ + "adblock/pro.txt"] }
  ];
})();
