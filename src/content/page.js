// Page world: the only place where overriding window.open affects the site.
(() => {
  // Helpers are captured once, here, so a site that changes or removes globals later can't break this script.
  // If they are missing, or throw, the check simply says "no" and the site carries on normally.
  const _blocked = globalThis.nabBlocked, _smart = globalThis.nabSmart, _safe = globalThis.nabSafe;
  const blocked = (...a) => { try { return typeof _blocked === "function" && !!_blocked(...a); } catch { return false; } };
  const smartUrl = (...a) => { try { return typeof _smart === "function" && !!_smart(...a); } catch { return false; } };
  if (window.Notification) {
    const ask = Notification.requestPermission;
    Notification.requestPermission = function (callback) {
      if (!document.documentElement.hasAttribute("data-nab-quiet")) return ask.apply(this, arguments);
      callback?.("default");
      return Promise.resolve("default");
    };
  }
  const has = key => document.documentElement.getAttribute("data-nab-x")?.split(" ").includes(key);
  const alertBox = window.alert;
  window.alert = function (...args) { if (!has("noAlerts")) alertBox.apply(this, args); };
  if (window.Geolocation) {
    for (const name of ["getCurrentPosition", "watchPosition"]) {
      const real = Geolocation.prototype[name];
      Geolocation.prototype[name] = function (ok, fail, options) {
        if (!has("noLocation")) return real.call(this, ok, fail, options);
        fail?.({ code: 1, PERMISSION_DENIED: 1, message: "Blocked" });
        return 0;
      };
    }
  }
  // Smart blocking is on unless the content script says otherwise (so it also works before settings load).
  // Frames on safe hosts (such as the Cloudflare check) are left completely alone.
  let safeFrame = false;
  try { safeFrame = typeof _safe === "function" && !!_safe(location.hostname); } catch {}
  const hit = (k, u) => { try { document.dispatchEvent(new CustomEvent("nab-hit", { detail: JSON.stringify({ k, u: String(u).slice(0, 120) }) })); } catch {} };
  const smart = () => !safeFrame && !document.documentElement.hasAttribute("data-nab-off") && !has("noSmart");
  const active = () => navigator.userActivation?.isActive;
  const open = window.open;
  window.open = function (url, ...rest) {
    const off = document.documentElement.hasAttribute("data-nab-off");
    if (!off && url && blocked(url)) return null;
    // A pop-up opened with no click or key press behind it, or to an ad-looking address, is not one you asked for.
    if (smart() && url && (!active() || smartUrl(url, location.hostname))) { hit("popup", url); return null; }
    if (smart() && !url && !active()) { hit("popup", "blank window"); return null; }
    return open.call(this, url, ...rest);
  };
  // Pop-under trick: a script builds a hidden link and clicks it.
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (smart() && (!this.isConnected || !active()) && (this.target === "_blank" || smartUrl(this.href, location.hostname) || blocked(this.href))) { hit("link", this.href); return; }
    return click.call(this);
  };
  // Ad scripts and frames added by code: refuse addresses that score as ads.
  const bad = (el, value) => { try { const r = !!(smart() && value && el.ownerDocument && smartUrl(String(value), location.hostname, "load")); if (r) hit(el.localName, value); return r; } catch { return false; } };
  for (const [Ctor, attr] of [[HTMLScriptElement, "src"], [HTMLIFrameElement, "src"]]) {
    const desc = Object.getOwnPropertyDescriptor(Ctor.prototype, attr);
    if (!desc?.set) continue;
    Object.defineProperty(Ctor.prototype, attr, { ...desc, set(v) { return desc.set.call(this, bad(this, v) ? "about:blank" : v); } });
  }
  const setAttr = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (name, value) {
    if (/^(script|iframe)$/i.test(this.localName) && /^src$/i.test(name) && bad(this, value)) value = "about:blank";
    return setAttr.call(this, name, value);
  };
})();
