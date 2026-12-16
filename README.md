# Neon Next Gen Ad Blocker

## Folder layout

```
neon-ad-blocker/
├─ manifest.json          Extension definition (load this folder in Chrome)
├─ icons/                 Toolbar and page icons
├─ rules/
│  └─ rules.json          Built-in ad block rules
└─ src/
   ├─ background/         Service worker: rules, pop-up closing, DNS, VPN, site scan
   │  ├─ background.js    Main worker (loads the other files in this folder)
   │  ├─ api-bg.js        API settings
   │  ├─ vpn-bg.js        VPN / proxy
   │  └─ diag-bg.js       "Why isn't this site working?" scan and site fixes
   ├─ content/            Runs inside web pages
   │  ├─ content.js       Hiding, smart blocking, element hider
   │  └─ page.js          Page-level pop-up and script guards
   ├─ shared/             Used by more than one part
   │  ├─ errors.js  domains.js  extras.js  crypto.js  vpn.js
   ├─ popup/              Toolbar popup (popup.html, popup.js, diag.js)
   ├─ admin/              Settings page (admin.html, admin.js, update.js, live.js, dash.js)
   └─ blocked/            "Site blocked" page
```

## Install
1. Unzip. You get one folder called `neon-ad-blocker`.
2. Open `chrome://extensions`, turn on Developer mode, press **Load unpacked**, and choose that folder
   (the one that contains `manifest.json`).

## Update
Download the new zip (Settings > Developer > Update extension), unzip it, delete the old extension
folder's files, put the new `neon-ad-blocker` folder in its place, then press **Reload** on the extension.
