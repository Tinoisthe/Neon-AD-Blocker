# 🛡️ Neon Ad Blocker

**Neon Ad Blocker** is an all-in-one, privacy-first content blocker backed by trusted community filter lists (including **FMHY**), built to eliminate ads and trackers without breaking the sites you rely on.

---

## ✨ Key Features

* **📡 Live Request Monitor:** Inspect every outgoing network request in real time. Easily pinpoint and block specific trackers, scripts, or ads without accidentally breaking page functionality. Each domain shows the company behind it, with a "Who is tracking you" breakdown and a feed of recent blocks.
* **🎛️ Granular Blocking Controls:** Take full control over your browsing experience by picking and choosing the exact elements, third-party scripts, and domains you want to block.
* **🕵️ Advanced Privacy Suite:** Minimize your digital footprint with anti-fingerprinting noise, fingerprinting-service blocking, session-recording blocking, tracker stripping, and privacy hardening toggles.
* **🌐 VPN & Local Proxy Support:** Seamlessly route your traffic through your preferred VPN or local proxy configuration.
* **🔒 DNS-Level Threat Protection:** Automatically queries **Cloudflare DNS** to verify domain safety and block malicious or phishing sites before they load, with backup resolvers if Cloudflare can't be reached.
* **🤝 Community-Driven Filter Lists:** Merges the lists behind the popular ad blockers: **EasyList** and **EasyPrivacy** (Adblock Plus), **uBlock Origin** (filters, privacy, badware), **AdGuard** (Base and Tracking Protection) and **HaGeZi Multi PRO**, with **Peter Lowe's** list, **OISD** and **FMHY**, alongside custom rule support. Each list tries its official address first and a mirror second.
* **📊 Privacy grade (A–F):** Every page gets a grade for how much it tried to track you, shown in the popup and, for all your open tabs, in the Live tab. It counts tracking domains, the companies behind them, session recording, fingerprinting and unencrypted pages. A blocked tracker still counts against the page.
* **🧠 Smart Blocking:** Catches new ad pop-ups, click-trap overlays and ad frames that no list knows yet, while leaving video players, sign-ins and human-check pages alone.
* **🩺 "Why isn't this site working?":** Scans the page, shows what was blocked and why, and offers a fix for just that site.
* **🧬 Anti-fingerprinting:** Adds tiny, invisible changes to canvas, audio and graphics checks and reports generic hardware values, so sites can't pick you out without cookies.
* **📋 Clipboard protection:** Stops sites copying without a click, removes “read more at…” tails from copied text, and stops copied wallet addresses and card numbers being swapped.
* **🍪 Cookie banners answered:** Clicks “Reject all” (or the closest option) for you, so the site records that you said no, instead of only hiding the banner.
* **🎣 Fake-site warnings:** Warns about look-alike sites imitating well-known brands, including swapped letters (`paypa1`), other-alphabet look-alikes and `paypal.com.evil.xyz` tricks.
* **🔗 Tracking-link skipping:** Google, Facebook, Reddit, LinkedIn and others send you straight to the real page instead of through a tracker.
* **🚩 Dark-pattern spotter:** Outlines fake countdowns, “only 2 left” pressure and guilt-trip buttons, and pre-ticked marketing boxes, and explains them. Nothing is hidden.
* **🔑 Password safety:** Warns before you type a password on an unencrypted page, and checks passwords against known breaches without sending the password.
* **🐞 Report a problem:** One click opens a pre-filled GitHub issue with the site name and what the scan found. Nothing is sent until you submit it.
* **⬆️ Update check:** Checks one of two fixed addresses (GitHub or neonnextgeneration.com) for a newer version and downloads the zip.

---

## ⚙️ Configuration

Open the settings page from the extension, then use the tabs on the left.

* **Live Mode:** Go to **Live** to see privacy grades for your open tabs, who is tracking you, and active domain requests in real time. Use **Block** on any domain to add it to your blocked list, or **Allow tabs** to let it open new tabs.
* **Filter Lists:** Go to **Blocking > More block lists** to enable or disable community lists (EasyList, EasyPrivacy, uBlock Origin, AdGuard, HaGeZi, FMHY and more), or **Lists > Import a block list** to add your own. The ad-blocker lists block whole domains, and rules that only apply to third-party requests never stop a site from loading itself.
* **Privacy & DNS:** Go to **Privacy** to turn on tracker and fingerprinting-service blocking and **DNS protection** (Cloudflare Security or Family).
* **Privacy and safety tools:** Go to **Privacy > Privacy and safety tools** to turn on anti-fingerprinting, clipboard protection, cookie-banner answers, fake-site warnings, tracking-link skipping, the unencrypted-password warning and the dark-pattern spotter. They are on by default; switch off any you don't want. **Privacy > Check a password** checks a password against known breaches.
* **Site not working:** Open the toolbar popup on the broken page and press **Why isn't this site working?**
* **Layout:** Go to **Dashboard > Layout** to change how the whole app is arranged: Classic, Top bar, Icon rail, Settings sheet or Dock. Only the arrangement changes, not the colours.
* **Defaults:** Every block list, the privacy and tracking switches, the stricter-network and safety switches, DNS protection (Cloudflare Security) and Developer mode are on by default. Hiding the referrer stays off because it can break sites.
* **Updates:** Go to **System > Developer mode**, then **Developer > Update extension**. Choose GitHub or the Neon Next Generation website; the addresses are fixed and can't be edited.

---

## 📁 Folder Layout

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
   │  ├─ diag-bg.js       "Why isn't this site working?" scan and site fixes
   │  └─ safety-bg.js     Fake-site warnings and tracking-link skipping
   ├─ content/            Runs inside web pages
   │  ├─ content.js       Hiding, smart blocking, element hider
   │  ├─ page.js          Page-level pop-up, script, fingerprint and clipboard guards
   │  └─ safety.js        Cookie banners, password warning, dark patterns
   ├─ shared/             Used by more than one part
   │  ├─ errors.js  domains.js  extras.js  crypto.js  vpn.js  safety.js  companies.js
   ├─ popup/              Toolbar popup (popup.html, popup.js, diag.js)
   ├─ admin/              Settings page (admin.html, admin.js, update.js, breach.js, live.js, tracking.js, dash.js, layout.js)
   └─ blocked/            "Site blocked" page
```

## 📦 Install

1. Unzip. You get one folder called `neon-ad-blocker`.
2. Open `chrome://extensions`, turn on Developer mode, press **Load unpacked**, and choose that folder
   (the one that contains `manifest.json`).

## 🔄 Update

Download the new zip (**Developer > Update extension**), unzip it, delete the old extension
folder's files, put the new `neon-ad-blocker` folder in its place, then press **Reload** on the extension.

---

## 🤖 AI Disclosure

In the spirit of transparency, AI tools were utilized during the development of this project for:
* **Filter List Aggregation:** Assisting in compiling, deduplicating, and formatting community-maintained filter lists.
* **Debugging & Troubleshooting:** Identifying edge cases, resolving rule conflicts, and refining codebase stability.
* **Documentation:** Drafting and structuring this `README.md`.

---

## 🤝 Contributing

Contributions, filter suggestions, and bug reports are welcome! Feel free to open an [Issue](../../issues) or submit a Pull Request.

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.

---

© 2026 Neon Next Generation PTY LTD. All rights reserved.  
ABN 86 686 080 704
