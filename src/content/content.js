// Isolated world: click blocking, hiding ad boxes, pause state.
(() => {
  // Fallbacks: if a shared helper did not load, use a harmless stand-in so the rest of this script still works.
  for (const [name, stand] of [["nabBlocked", () => false], ["nabSmart", () => false], ["nabSafe", () => false], ["nabEvent", () => {}], ["nabLog", () => {}]]) {
    if (typeof globalThis[name] !== "function") globalThis[name] = stand;
  }
  const root = document.documentElement;
  let topHost = location.hostname;
  if (window !== top) {
    try { topHost = new URL([...location.ancestorOrigins].pop()).hostname; } catch {}
  }
  let custom = [];
  let x = {};
  let off = false, copying = false, quietVideo = false, style;
  addEventListener("play", e => {
    if (quietVideo && !navigator.userActivation.hasBeenActive) e.target.pause?.();
  }, true);
  for (const type of ["contextmenu", "copy", "cut", "selectstart"]) {
    addEventListener(type, e => copying && e.stopImmediatePropagation(), true);
  }

  let domRules = [], domTimer, domObs, loggedRules = false;
  const textMatch = (text, arg) => {
    const m = /^\/(.*)\/([a-z]*)$/.exec(arg);
    if (m) { try { return new RegExp(m[1], m[2]).test(text); } catch { return false; } }
    return text.includes(arg);
  };
  function runDom() {
    domTimer = 0;
    for (const [kind, sel, arg] of domRules) {
      try {
        for (const el of document.querySelectorAll(sel)) {
          if (kind === "T") { if (textMatch(el.textContent || "", arg)) el.style.setProperty("display", "none", "important"); }
          else if (kind === "C") el.classList.remove(...arg.split("|"));
          else for (const a of arg.split("|")) el.removeAttribute(a);
        }
      } catch {}
    }
  }
  function scheduleDom() {
    if (!domRules.length) { domObs?.disconnect(); domObs = null; return; }
    domTimer ||= setTimeout(runDom, 200);
    domObs ||= new MutationObserver(() => { domTimer ||= setTimeout(runDom, 300); });
    domObs.observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  }

  // Smart blocking: catches ads that no list knows yet, by how they look and behave.
  let smartErrors = 0, smartOn = false, smartObs, smartTimer, smartSeen = new WeakSet(), smartCount = 0;
  // Anything that is, holds, or sits on top of a video or audio player is never touched.
  const PLAYER = "video, audio, object, embed, [class*=player i], [id*=player i], [class*=video i], [id*=video i], [class*=jwplayer i], [class*=vjs i], [class*=plyr i], [class*=mejs i], [class*=controls i], [data-vjs-player], [data-player], [role=application], [aria-label*=player i], [aria-label*=video i], iframe[src*=youtube], iframe[src*=vimeo], iframe[src*=player], iframe[src*=embed]";
  const hasPlayer = el => !!(el.closest?.(PLAYER) || el.querySelector?.(PLAYER));
  const overPlayer = el => {
    const r = el.getBoundingClientRect();
    for (const v of document.querySelectorAll("video, iframe[src*=embed], iframe[src*=player], [class*=player i]")) {
      if (v === el || el.contains(v) || v.contains(el)) return true;
      const b = v.getBoundingClientRect();
      const w = Math.min(r.right, b.right) - Math.max(r.left, b.left), h = Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top);
      if (w > 0 && h > 0 && w * h > b.width * b.height * 0.3) return true;
    }
    return false;
  };
  const safeToHide = el => !document.fullscreenElement && !hasPlayer(el) && !overPlayer(el);
  const hidden = new Set();
  // Safety net: if something hidden turns out to hold a video, or a video starts playing inside or behind it, put it back.
  function smartRestore() {
    for (const el of hidden) {
      if (!el.isConnected || hasPlayer(el) || el.querySelector?.("video[src], video source")) {
        el.style.removeProperty("display"); hidden.delete(el); smartSeen.add(el);
        nabEvent(`Smart block restored an element on ${topHost} (it held a player)`);
      }
    }
  }
  addEventListener("play", e => {
    for (const el of hidden) if (el.contains(e.target)) { el.style.removeProperty("display"); hidden.delete(el); }
  }, true);
  // Tell the background what smart blocking did here, for "Why isn't this site working?" (at most 40 per page).
  let hitCount = 0;
  const report = (k, w) => { if (hitCount++ < 40) try { chrome.runtime.sendMessage({ smartHit: { k, w } }).catch(() => {}); } catch {} };
  document.addEventListener("nab-hit", e => { try { const d = JSON.parse(e.detail); report(String(d.k), String(d.u)); } catch {} }, true);
  // Human-check pages (Cloudflare, hCaptcha, reCAPTCHA) and their frames are never touched.
  let challengeAt = 0, challengeYes = false;
  const challenge = () => {
    if (Date.now() - challengeAt < 500) return challengeYes;
    challengeAt = Date.now();
    return challengeYes = nabSafe(location.hostname) || /^(just a moment|attention required|checking your browser|verify you are human|one more step)/i.test(document.title)
      || !!document.querySelector("iframe[src*='challenges.cloudflare.com'], .cf-turnstile, #challenge-form, #challenge-stage, [id^=cf-chl], iframe[src*='hcaptcha.com'], iframe[src*='recaptcha'], .h-captcha, .g-recaptcha");
  };
  const AD_WORD = /^(ad|ads|advert|advertisement|adslot|adunit|adbox|adwrap|adwrapper|adcontainer|adbanner|adframe|sponsored|sponsor|banner-ad|popunder)$/;
  const adLike = el => {
    const words = `${el.id} ${typeof el.className === "string" ? el.className : ""}`.toLowerCase().split(/[\s_-]+/);
    return words.some(w => AD_WORD.test(w)) || /^(ad|ads|advert)(-|_)/i.test(el.id || "");
  };
  const hide = (el, why) => {
    if (!safeToHide(el)) return;
    el.style.setProperty("display", "none", "important");
    hidden.add(el);
    smartSeen.add(el);
    report("hide", why);
    if (++smartCount <= 20) nabEvent(`Smart block on ${topHost}: ${why}`);
  };
  // A see-through layer over the whole page that exists only to catch your click.
  const trap = el => {
    const cs = getComputedStyle(el);
    if (cs.position !== "fixed" && cs.position !== "absolute") return false;
    if (cs.display === "none" || cs.visibility === "hidden" || cs.pointerEvents === "none") return false;
    const r = el.getBoundingClientRect();
    if (r.width < innerWidth * 0.8 || r.height < innerHeight * 0.8) return false;
    if ((parseInt(cs.zIndex, 10) || 0) < 100) return false;
    if (el.closest("dialog, [role=dialog], [aria-modal=true]") || el.querySelector("input, textarea, select, button, video, audio, canvas, form, [role=dialog]")) return false;
    const seeThrough = parseFloat(cs.opacity) < 0.05 || /rgba\(.*,\s*0\)|transparent/.test(cs.backgroundColor) && cs.backgroundImage === "none";
    return seeThrough && !el.textContent.trim() && !el.querySelector("img, svg, picture");
  };
  function smartCheck(el) {
    if (!(el instanceof HTMLElement) || smartSeen.has(el) || el === document.body || el === root) return;
    smartSeen.add(el);
    if (el.localName === "iframe" && el.src && nabSmart(el.src, topHost, "load")) return hide(el, "ad frame " + new URL(el.src, location.href).hostname);
    if (/^(a|div|span|section)$/.test(el.localName) && trap(el)) return hide(el, "click-trap overlay");
    // Boxes named like ads that hold a frame, an ad tag or nothing at all.
    if (adLike(el) && el.textContent.trim().length < 80 && (el.querySelector("iframe, ins, img, a[target=_blank]") || !el.children.length)) {
      const r = el.getBoundingClientRect();
      if (!(r.width > innerWidth * 0.9 && r.height > innerHeight * 0.9)) hide(el, "ad box #" + (el.id || el.className));
    }
  }
  function smartScan(nodes) {
    if (!smartOn || challenge()) return;
    // If smart blocking keeps failing on a page, it switches itself off there and the page carries on normally.
    try {
      for (const n of nodes || document.querySelectorAll("iframe, div, a, span, section")) {
        if (n.nodeType !== 1) continue;
        smartCheck(n);
        if (nodes) for (const c of n.querySelectorAll?.("iframe, div, a") || []) smartCheck(c);
      }
    } catch (e) {
      if (++smartErrors > 5) { smartOn = false; nabLog(e, "smart blocking"); }
    }
  }
  const smartQueue = new Set();
  const smartStart = () => {
    if (smartObs || !document.documentElement) return;
    smartObs = new MutationObserver(list => {
      if (!smartOn) return;
      for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1) smartQueue.add(n);
      smartTimer ||= setTimeout(() => { smartTimer = 0; const batch = [...smartQueue]; smartQueue.clear(); smartScan(batch); smartRestore(); }, 150);
    });
    smartObs.observe(document.documentElement, { childList: true, subtree: true });
    addEventListener("load", () => setTimeout(() => { smartRestore(); smartSeen = new WeakSet(); smartScan(); }, 1500));
  };
  smartStart();

  function apply(all) {
    const { enabled = true, pausedSites = [], custom: mine_ = [], zaps = {}, cookies = false, noPrompts = false, freeCopy = false, dark = false, noAuto = false } = all;
    x = all;
    custom = mine_;
    for (const [sel, el] of zapped) if (!(zaps[topHost] || []).includes(sel)) { el.style.removeProperty("display"); zapped.delete(sel); }
    off = !enabled || pausedSites.some(d => topHost === d || topHost.endsWith("." + d));
    root.toggleAttribute("data-nab-off", off);
    copying = !off && freeCopy;
    quietVideo = !off && noAuto;
    root.toggleAttribute("data-nab-quiet", !off && noPrompts);
    x = off ? {} : all;
    // A site fix (from "Why isn't this site working?") turns smart blocking off for that site.
    const fixed = Object.entries(all.siteFixes || {}).some(([d, f]) => f.noSmart && (topHost === d || topHost.endsWith("." + d)));
    const smartHere = all.smartBlock !== false && !fixed;
    // The page-level protections follow the same rule: a "Fix this site" turns them off on that site.
    const guards = fixed ? [] : [["fingerprint", "fp"], ["clipGuard", "clip"]].filter(([k]) => x[k]).map(([, t]) => t);
    root.setAttribute("data-nab-x", [...["noAlerts", "noLocation"].filter(k => x[k]), ...guards, ...(smartHere ? [] : ["noSmart"])].join(" "));
    smartOn = !off && smartHere;
    smartScan();
    if (off) { domRules = []; scheduleDom(); return style?.remove(); }
    const mine = (zaps[topHost] || []).map(s => `${s} { display: none !important; }`).join("\n");
    // Hide-element rules from downloaded lists (such as Bypass Paywalls Clean) for this site and its parent domains.
    const parts = topHost.split("."), listed = [], dom = [];
    for (let i = 0; i < parts.length - 1; i++) {
      for (const r of all["cos:" + parts.slice(i).join(".")] || []) (typeof r === "string" ? listed : dom).push(r);
    }
    // Sites with hide rules often also lock scrolling behind the paywall, so scrolling is unlocked there.
    const fromLists = listed.map(s => `${s}{display:none!important}`).join("\n") + (listed.length + dom.length ? "\nhtml,body{overflow:auto!important}" : "");
    domRules = dom;
    scheduleDom();
    if (window === top && listed.length + dom.length && !loggedRules) {
      loggedRules = true;
      nabEvent(`List rules on ${topHost}: ${listed.length} hide, ${dom.length} text/class/attribute`);
    }
    style ||= document.createElement("style");
    style.textContent = `
      ins.adsbygoogle, [id^="div-gpt-ad"], [id^="google_ads_iframe"],
      [id^="taboola-"], [id^="rc-widget"], .ad-banner, .adsbox, .OUTBRAIN, iframe[src*="doubleclick.net"],
      iframe[src*="googlesyndication.com"] { display: none !important; }\n` + mine + "\n" + fromLists + extraCss(dark) + (copying ? "\n* { user-select: text !important; }" : "") + (cookies ? `\n#onetrust-consent-sdk, #truste-consent-track, #usercentrics-root, .cky-consent-container, #cmplz-cookiebanner-container, #CybotCookiebotDialog, #qc-cmp2-container,
      #didomi-host, .cc-window, #cookie-law-info-bar, .fc-consent-root { display: none !important; }
      html, body { overflow: auto !important; }` : "");
    root.append(style);
  }

  function extraCss(dark) {
    let css = x.customCss ? "\n" + x.customCss : "";
    for (const group of Object.values(NAB_EXTRAS)) {
      for (const [key, [, rule]] of Object.entries(group)) {
        if (!x[key] || !rule) continue;
        css += "\n" + (rule.includes("{") ? rule : `${rule}{display:none!important}`);
      }
    }
    if (window !== top) return css;
    const filters = [dark && "invert(.9) hue-rotate(180deg)", x.grayscale && "grayscale(1)", x.nightLight && "sepia(.35)"].filter(Boolean);
    if (filters.length) css += `\nhtml{filter:${filters.join(" ")}!important}`;
    if (dark) css += "\nhtml{background:#fff}img,video,iframe,canvas{filter:invert(1) hue-rotate(180deg)}";
    if (x.bigText) css += "\nhtml{zoom:1.15}";
    return css;
  }
  addEventListener("paste", e => x.allowPaste && e.stopImmediatePropagation(), true);
  addEventListener("beforeunload", e => x.noLeavePrompt && e.stopImmediatePropagation(), true);
  addEventListener("click", e => {
    const a = x.sameTab && e.target.closest?.('a[target="_blank"]');
    if (a) a.target = "_self";
  }, true);
  // Tell the background which link you pressed, so it opens unless it's on a block list.
  // mousedown covers left, middle and right buttons; click covers the keyboard.
  for (const type of ["mousedown", "click"]) {
    addEventListener(type, e => {
      const a = e.isTrusted && e.target.closest?.("a[href]");
      if (!a) return;
      // A huge empty link laid over the page is an ad trap, not a link you chose.
      const r = a.getBoundingClientRect();
      if (!a.textContent.trim() && !a.querySelector("img, svg, video, picture") && r.width * r.height > innerWidth * innerHeight * 0.5) return;
      try { chrome.runtime.sendMessage({ clicked: a.href }).catch(() => {}); } catch {}
    }, true);
  }
  const load = () => chrome.storage.local.get(["enabled", "pausedSites", "custom", "zaps", "cookies", "noPrompts", "freeCopy", "dark", "noAuto", "smartBlock", "siteFixes", "customCss", ...NAB_KEYS, ...topHost.split(".").slice(0, -1).map((_, i, p) => "cos:" + topHost.split(".").slice(i).join("."))]).then(a => { try { apply(a); } catch (e) { nabLog(e, "page settings"); } }).catch(() => {});
  load();
  const NOISE = ["updateUrl", "updateCheck", "hookState", "vpn", "api", "stats", "activity", "errors", "log", "unsafe", "unsafeAt", "unsafeCount", "cosIndex", "listStats", "backup", "logActivity"];
  chrome.storage.onChanged.addListener((c, area) => {
    if (area === "local" && Object.keys(c).some(k => !NOISE.includes(k))) load();
  });

  for (const type of ["click", "auxclick"]) {
    addEventListener(type, e => { try {
      const a = e.target.closest?.("a[href]");
      if (!off && a && (nabBlocked(a.href) || (smartOn && !e.isTrusted && nabSmart(a.href, topHost)) || custom.some(d => a.hostname === d || a.hostname?.endsWith("." + d)))) {
        e.preventDefault();
        e.stopImmediatePropagation();
        nabEvent(`Blocked link click on ${topHost}: ${a.hostname}`);
        report("link", a.hostname);
      }
    } catch (err) { nabLog(err, "link check"); } }, true);
  }

  // Element hider: move over the page, press ↑ / ↓ to pick a bigger or smaller piece, click to hide it for good, Esc to cancel.
  // A see-through layer catches the mouse, so frames (ads, video embeds) can be picked and the page never sees the clicks.
  const unstable = s => /\d{4,}|[0-9a-f]{8}-[0-9a-f]{4}|[0-9a-f]{10,}/i.test(s) || s.length > 40;
  const stateClass = c => /^(active|open|opened|show|shown|visible|hidden|hover|focus|selected|current|loaded|is-|has-|js-)/i.test(c) || unstable(c);
  function selector(el) {
    const one = s => { try { const m = document.querySelectorAll(s); return m.length === 1 && m[0] === el; } catch { return false; } };
    const mark = n => {
      if (n.id && !unstable(n.id)) return "#" + CSS.escape(n.id);
      const cls = [...n.classList].filter(c => !stateClass(c)).slice(0, 3);
      return n.localName + cls.map(c => "." + CSS.escape(c)).join("");
    };
    const direct = mark(el);
    if (one(direct)) return direct;
    // Walk up until the path is unique, using tag, stable classes and position among same tags.
    const parts = [];
    for (let n = el; n && n !== document.body && n !== root; n = n.parentElement) {
      let part = mark(n);
      if (!part.startsWith("#") && n.parentElement) {
        const same = [...n.parentElement.children].filter(k => k.localName === n.localName);
        if (same.length > 1) part += `:nth-of-type(${same.indexOf(n) + 1})`;
      }
      parts.unshift(part);
      for (const s of [parts.join(" > "), "body > " + parts.join(" > ")]) if (one(s)) return s;
      if (part.startsWith("#")) break;
    }
    // Last resort: the exact position from the top of the page, which is always unique.
    const path = [];
    for (let n = el; n && n !== root; n = n.parentElement) path.unshift(`${n.localName}:nth-child(${n.parentElement ? [...n.parentElement.children].indexOf(n) + 1 : 1})`);
    return "html > " + path.join(" > ");
  }
  let stop;
  const zapped = new Map(); // selector -> element hidden straight away, so Undo can bring it back at once
  function toast(sel, el) {
    const bar = document.createElement("div"), undo = document.createElement("button");
    bar.style.cssText = "position:fixed;bottom:16px;right:16px;z-index:2147483647;background:#12103a;color:#fff;padding:10px 14px;border-radius:8px;font:14px system-ui";
    undo.textContent = "Undo";
    undo.style.cssText = "margin-left:12px;padding:4px 10px;border:0;border-radius:6px;background:#22d3ee;color:#08122b;cursor:pointer";
    undo.onclick = async () => {
      bar.remove();
      el.style.removeProperty("display");
      zapped.delete(sel);
      const { zaps = {} } = await chrome.storage.local.get("zaps");
      zaps[topHost] = (zaps[topHost] || []).filter(s => s !== sel);
      await chrome.storage.local.set({ zaps });
    };
    bar.append("Hidden.", undo);
    root.append(bar);
    setTimeout(() => bar.remove(), 8000);
  }
  function zap() {
    stop?.();
    const css = "position:fixed;pointer-events:none;box-sizing:border-box;";
    const layer = document.createElement("div"), box = document.createElement("div"), hint = document.createElement("div");
    layer.style.cssText = "position:fixed;inset:0;z-index:2147483646;cursor:crosshair;background:transparent";
    box.style.cssText = css + "z-index:2147483647;border:3px solid #22d3ee;background:rgba(34,211,238,.15);display:none";
    hint.style.cssText = css + "z-index:2147483647;top:12px;left:50%;transform:translateX(-50%);background:#12103a;color:#fff;padding:8px 12px;border-radius:8px;font:13px system-ui;white-space:nowrap";
    hint.textContent = "Click to hide · ↑ bigger · ↓ smaller · Esc to cancel";
    let target, chain = [], last = [0, 0];
    const show = () => {
      if (!target) return (box.style.display = "none");
      const r = target.getBoundingClientRect();
      Object.assign(box.style, { display: "block", left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
    };
    const pick = (x, y) => {
      layer.style.pointerEvents = "none";
      const el = document.elementFromPoint(x, y);
      layer.style.pointerEvents = "auto";
      if (el && el !== target && el !== root && el !== document.body) { target = el; chain = []; show(); }
    };
    const key = e => {
      if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); return stop(); }
      if (e.key === "ArrowUp" && target?.parentElement && target.parentElement !== document.body && target.parentElement !== root) { chain.push(target); target = target.parentElement; }
      else if (e.key === "ArrowDown" && chain.length) target = chain.pop();
      else return;
      e.preventDefault(); e.stopImmediatePropagation(); show();
    };
    const redraw = () => pick(...last);
    stop = () => { layer.remove(); box.remove(); hint.remove(); removeEventListener("keydown", key, true); removeEventListener("scroll", redraw, true); stop = null; };
    layer.addEventListener("mousemove", e => { last = [e.clientX, e.clientY]; pick(e.clientX, e.clientY); }, true);
    layer.addEventListener("wheel", e => { scrollBy({ left: e.deltaX, top: e.deltaY }); }, { passive: true });
    for (const t of ["mousedown", "mouseup", "pointerdown", "pointerup", "auxclick", "contextmenu", "dblclick", "touchstart", "touchend"]) {
      layer.addEventListener(t, e => { e.preventDefault(); e.stopImmediatePropagation(); }, true);
    }
    layer.addEventListener("click", async e => {
      e.preventDefault(); e.stopImmediatePropagation();
      pick(e.clientX, e.clientY);
      const el = target;
      stop();
      if (!el) return;
      const sel = selector(el);
      el.style.setProperty("display", "none", "important"); // gone right away; the saved rule keeps it gone
      zapped.set(sel, el);
      const { zaps = {} } = await chrome.storage.local.get("zaps");
      zaps[topHost] = [...new Set([...(zaps[topHost] || []), sel])];
      await chrome.storage.local.set({ zaps });
      toast(sel, el);
      nabEvent(`Hid an element on ${topHost}`);
    }, true);
    addEventListener("keydown", key, true);
    addEventListener("scroll", redraw, true);
    root.append(layer, box, hint);
  }

  chrome.runtime.onMessage.addListener(msg => {
    if (msg.zap) return zap();
    if (msg.toTop) return scrollTo({ top: 0 });
    if (msg.overlays) {
      for (const el of document.querySelectorAll("body *")) {
        const { position } = getComputedStyle(el), r = el.getBoundingClientRect();
        if ((position === "fixed" || position === "sticky") && r.width * r.height > innerWidth * innerHeight * 0.3) {
          el.style.setProperty("display", "none", "important");
        }
      }
      for (const el of [root, document.body]) el.style.setProperty("overflow", "auto", "important");
      return;
    }
    for (const img of document.images) {
      if (img.currentSrc === msg.hide || img.src === msg.hide) {
        img.style.setProperty("display", "none", "important");
      }
    }
  });
})();
