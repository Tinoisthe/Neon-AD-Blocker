// In-page safety tools. Each one is a switch (off by default) in Settings > Privacy and Appearance:
//   cookieReject  answers cookie banners with "Reject all"
//   httpPassword  warns before you type a password on an unencrypted page
//   darkPatterns  outlines fake countdowns, pressure messages and guilt-trip buttons
// "Fix this site" and "Pause here" turn all of them off for that site.
(async () => {
  for (const [name, stand] of [["nabEvent", () => {}], ["nabLog", () => {}]]) if (typeof globalThis[name] !== "function") globalThis[name] = stand;
  let s;
  try { s = await chrome.storage.local.get(["enabled", "pausedSites", "siteFixes", "cookieReject", "httpPassword", "darkPatterns"]); } catch { return; }
  const host = location.hostname.replace(/^www\./, "");
  const covers = (list = []) => list.some(d => host === d || host.endsWith("." + d));
  if (s.enabled === false || covers(s.pausedSites) || covers(Object.keys(s.siteFixes || {}))) return;
  const report = (k, w) => { try { chrome.runtime.sendMessage({ smartHit: { k, w } }).catch(() => {}); } catch {} };
  const visible = el => !!(el && el.getClientRects().length && getComputedStyle(el).visibility !== "hidden");
  const safely = fn => { try { fn(); } catch (e) { nabLog(e, "page safety tools"); } };

  // ---- Cookie banners: click "Reject all" (or the closest thing) so the site records that you said no. ----
  if (s.cookieReject) {
    // Buttons that the common cookie-banner services use for "reject".
    const KNOWN = [
      "#onetrust-reject-all-handler", ".ot-pc-refuse-all-handler", "#CybotCookiebotDialogBodyButtonDecline",
      "#CybotCookiebotDialogBodyLevelButtonLevelOptinDeclineAll", "#didomi-notice-disagree-button", ".didomi-continue-without-agreeing",
      "[data-testid=uc-deny-all-button]", "#uc-btn-deny-banner", ".osano-cm-denyAll", ".cmplz-deny", ".cky-btn-reject",
      "[data-tid=banner-decline]", ".iubenda-cs-reject-btn", "#cn-refuse-cookie", ".fc-cta-do-not-consent", "#truste-consent-required",
      ".qc-cmp2-summary-buttons button[mode=secondary]", "button[aria-label='Reject all' i]", "button[aria-label='Reject cookies' i]"
    ].join(",");
    const BOXES = "[id*=cookie i],[class*=cookie i],[id*=consent i],[class*=consent i],[id*=gdpr i],[class*=gdpr i],[id*=cmp i],[class*=cmp-],[role=dialog],[aria-modal=true]";
    const REJECT = /^(reject( all)?( cookies)?|decline( all)?( cookies)?|deny( all)?|refuse( all)?|only (strictly )?necessary( cookies)?|(use )?(strictly )?necessary( cookies)?( only)?|continue without (accepting|agreeing)|i do not accept|no,? thanks|disagree|do not (consent|accept)|allow necessary( cookies)?( only)?)\.?$/i;
    const done = new WeakSet();
    let clicks = 0;
    const tryReject = () => {
      if (clicks >= 3) return;
      let target = [...document.querySelectorAll(KNOWN)].find(b => !done.has(b) && visible(b));
      if (!target) {
        for (const box of document.querySelectorAll(BOXES)) {
          if (!visible(box) || box.textContent.length > 4000) continue;
          target = [...box.querySelectorAll("button,a[role=button],[role=button],input[type=button],input[type=submit]")]
            .find(b => !done.has(b) && visible(b) && REJECT.test((b.textContent || b.value || "").trim()));
          if (target) break;
        }
      }
      if (!target) return;
      done.add(target);
      clicks++;
      target.click();
      nabEvent(`Answered a cookie banner on ${host}`);
      report("cookies", "rejected a cookie banner");
    };
    // Banners often appear a moment after the page loads, so look for about 12 seconds.
    const until = Date.now() + 12000;
    const watch = new MutationObserver(() => { if (Date.now() > until) return watch.disconnect(); safely(tryReject); });
    safely(tryReject);
    for (const ms of [600, 1500, 3000, 6000]) setTimeout(() => safely(tryReject), ms);
    watch.observe(document.documentElement, { childList: true, subtree: true });
    setTimeout(() => watch.disconnect(), 12500);
  }

  // ---- A password box on a page that isn't encrypted. ----
  if (s.httpPassword && location.protocol === "http:") {
    const h = location.hostname;
    const local = h === "localhost" || h === "[::1]" || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h) || h.endsWith(".local");
    if (!local) {
      let shown = false;
      document.addEventListener("focusin", e => {
        if (shown || !e.target?.matches?.("input[type=password]")) return;
        shown = true;
        const bar = document.createElement("div"), msg = document.createElement("span");
        bar.style.cssText = "position:fixed;top:0;left:0;right:0;z-index:2147483647;background:#7f1d1d;color:#fff;padding:10px 14px;font:14px system-ui;display:flex;gap:10px;align-items:center;flex-wrap:wrap";
        msg.textContent = "This page is not encrypted. Anything you type here, including this password, can be read by others on the network.";
        const secure = Object.assign(document.createElement("button"), { textContent: "Try the secure version", onclick: () => (location.href = location.href.replace(/^http:/, "https:")) });
        const close = Object.assign(document.createElement("button"), { textContent: "Dismiss", onclick: () => bar.remove() });
        for (const b of [secure, close]) b.style.cssText = "padding:4px 10px;border:0;border-radius:6px;cursor:pointer";
        bar.append(msg, secure, close);
        document.documentElement.append(bar);
        report("password", "password box on an unencrypted page");
      }, true);
    }
  }

  // ---- Dark patterns: pressure tricks are outlined and explained, nothing is hidden or changed. ----
  if (s.darkPatterns) {
    const style = document.createElement("style");
    style.textContent = "[data-nab-dark]{outline:2px dashed #f59e0b!important;outline-offset:2px!important}";
    document.documentElement.append(style);
    const TESTS = [
      ["fake scarcity", /\bonly\s+\d+\s+(left|remaining|in stock|available|rooms? left)\b/i],
      ["pressure from other people", /\b\d+\s+(people|others|customers|shoppers|users|guests)\s+(are\s+)?(viewing|looking|watching|browsing|have this in (their|your) (cart|basket))\b/i],
      ["pressure from recent sales", /\b\d+\s+(sold|bought|booked)\s+(in the last|today|recently|in the past)\b/i],
      ["guilt-trip button", /^no[,.]?\s+(thanks|thank you)[,.]?\s+i\s+(don'?t|do not|hate|prefer|like|want|would rather|already)\b/i],
      ["guilt-trip button", /^i\s+(don'?t|do not)\s+want\s+to\s+(save|win|be|get|miss|lose|protect)\b/i]
    ];
    const URGENT = /\b(sale|offer|deal|ends|expires|hurry|limited|today only|flash|last chance)\b/i;
    const CLOCK = /^\D{0,24}\b\d{1,2}:\d{2}(:\d{2})?\b\D{0,16}$/;
    const MARKETING = /(newsletter|marketing|promotion|offers|special deals|third.party|partners?|share my (data|details))/i;
    // The words around a time: its own small container, never the whole page.
    const nearbyText = el => {
      const p = el.parentElement;
      return p && !/^(BODY|HTML|MAIN|ARTICLE)$/.test(p.tagName) && p.textContent.length < 160 ? p.textContent : "";
    };
    const marked = new WeakSet();
    let count = 0;
    const mark = (el, kind, why) => {
      if (marked.has(el) || count >= 40) return;
      marked.add(el);
      count++;
      el.setAttribute("data-nab-dark", kind);
      el.title = `Neon Ad Blocker: ${kind}. ${why}`;
      report("dark", `${kind}: ${(el.textContent || "").trim().slice(0, 50)}`);
    };
    const scan = () => {
      for (const el of document.querySelectorAll("button,a,span,div,p,li,label,strong,b,em,small,h1,h2,h3,h4")) {
        if (el.children.length > 3 || marked.has(el)) continue;
        const text = (el.textContent || "").trim();
        if (text.length < 4 || text.length > 140) continue;
        for (const [kind, re] of TESTS) if (re.test(text)) {
          // Outline the innermost element that says it, not every box around it.
          if (![...el.children].some(c => re.test((c.textContent || "").trim()))) mark(el, kind, "Designed to rush you or make you feel bad for saying no.");
          break;
        }
        if (!marked.has(el) && !el.children.length && CLOCK.test(text) && URGENT.test(nearbyText(el))) mark(el, "countdown timer", "Countdowns like this are often fake and reset when the page reloads.");
      }
      for (const box of document.querySelectorAll("input[type=checkbox]:checked")) {
        const label = box.closest("label") || (box.id && document.querySelector(`label[for="${CSS.escape(box.id)}"]`)) || box.parentElement;
        if (label && MARKETING.test(label.textContent || "")) mark(label, "pre-ticked box", "Marketing or data sharing was ticked for you. Untick it if you don't want it.");
      }
    };
    let scans = 0, timer = 0;
    const later = () => { timer ||= setTimeout(() => { timer = 0; if (++scans < 25) safely(scan); }, 1500); };
    safely(scan);
    new MutationObserver(later).observe(document.documentElement, { childList: true, subtree: true });
  }
})();
