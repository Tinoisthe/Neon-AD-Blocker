# 🛡️ Neon Ad Blocker

**Neon Ad Blocker** is an all-in-one, privacy-first content blocker backed by trusted community filter lists (including **FMHY**), built to eliminate ads and trackers without breaking the sites you rely on.

---

## ✨ Key Features

* **📡 Live Request Monitor:** Inspect every outgoing network request in real time. Easily pinpoint and block specific trackers, scripts, or ads without accidentally breaking page functionality.
* **🎛️ Granular Blocking Controls:** Take full control over your browsing experience by picking and choosing the exact elements, third-party scripts, and domains you want to block.
* **🕵️ Advanced Privacy Suite:** Minimize your digital footprint with fingerprinting-service blocking, tracker stripping, and privacy hardening toggles.
* **🌐 VPN & Local Proxy Support:** Seamlessly route your traffic through your preferred VPN or local proxy configuration.
* **🔒 DNS-Level Threat Protection:** Automatically queries **Cloudflare DNS** to verify domain safety and block malicious or phishing sites before they load, with backup resolvers if Cloudflare can't be reached.
* **🤝 Community-Driven Filter Lists:** Out-of-the-box support for curated, actively maintained lists (such as **FMHY**) alongside custom rule support.
* **🧠 Smart Blocking:** Catches new ad pop-ups, click-trap overlays and ad frames that no list knows yet, while leaving video players, sign-ins and human-check pages alone.
* **🩺 "Why isn't this site working?":** Scans the page, shows what was blocked and why, and offers a fix for just that site.
* **⬆️ Update check:** Checks an address you choose for a newer version and downloads the zip.

---

## ⚙️ Configuration

Open the settings page from the extension, then use the tabs on the left.

* **Live Mode:** Go to **Live** to view active domain requests in real time. Use **Block** on any domain to add it to your blocked list, or **Allow tabs** to let it open new tabs.
* **Filter Lists:** Go to **Blocking > More block lists** to enable or disable community lists (including FMHY), or **Lists > Import a block list** to add your own.
* **Privacy & DNS:** Go to **Privacy** to turn on tracker and fingerprinting-service blocking and **DNS protection** (Cloudflare Security or Family).
* **Site not working:** Open the toolbar popup on the broken page and press **Why isn't this site working?**
* **Updates:** Go to **System > Developer mode**, then **Developer > Update extension**.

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
