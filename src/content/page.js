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
  const active = () => (navigator.userActivation ? navigator.userActivation.isActive : true);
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
  // ---- Anti-fingerprinting: tiny changes to what canvas, audio and graphics checks read back, and generic hardware values. ----
  // Off unless the switch is on. A different random seed is used on every page load, so it can't be matched between sites.
  const fp = () => !safeFrame && has("fp") && !document.documentElement.hasAttribute("data-nab-off");
  try {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    const rand = n => { let x = (seed ^ Math.imul(n + 1, 2654435761)) >>> 0; x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; };
    // Flips the lowest bit of a few colour values (a change of 1 out of 255).
    const nudge = data => {
      const pixels = (data.length / 4) | 0, count = Math.min(24, pixels);
      for (let i = 0; i < count; i++) data[Math.floor(rand(i) * pixels) * 4 + (i % 3)] ^= 1;
    };
    const ctx2d = CanvasRenderingContext2D.prototype, realGet = ctx2d.getImageData;
    const noisyCopy = src => {
      if (src.width * src.height < 256) return null; // tiny canvases are left alone
      const copy = document.createElement("canvas");
      copy.width = src.width; copy.height = src.height;
      const c = copy.getContext("2d");
      c.drawImage(src, 0, 0);
      const img = realGet.call(c, 0, 0, copy.width, copy.height);
      nudge(img.data);
      c.putImageData(img, 0, 0);
      return copy;
    };
    const dataUrl = HTMLCanvasElement.prototype.toDataURL, blob = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toDataURL = function (...a) {
      try { if (fp()) { const c = noisyCopy(this); if (c) { hit("canvas", "toDataURL"); return dataUrl.apply(c, a); } } } catch {}
      return dataUrl.apply(this, a);
    };
    HTMLCanvasElement.prototype.toBlob = function (cb, ...a) {
      try { if (fp()) { const c = noisyCopy(this); if (c) { hit("canvas", "toBlob"); return blob.call(c, cb, ...a); } } } catch {}
      return blob.call(this, cb, ...a);
    };
    ctx2d.getImageData = function (...a) {
      const img = realGet.apply(this, a);
      try { if (fp() && img.data.length >= 1024) { nudge(img.data); hit("canvas", "getImageData"); } } catch {}
      return img;
    };
    if (window.AudioBuffer) {
      const seen = new WeakSet(), channel = AudioBuffer.prototype.getChannelData;
      AudioBuffer.prototype.getChannelData = function (n) {
        const d = channel.call(this, n);
        try { if (fp() && !seen.has(d)) { seen.add(d); for (let i = 0; i < d.length; i += 100) d[i] += (rand(i) - 0.5) * 3e-7; hit("audio", "getChannelData"); } } catch {}
        return d;
      };
    }
    if (window.AnalyserNode) {
      const freq = AnalyserNode.prototype.getFloatFrequencyData;
      AnalyserNode.prototype.getFloatFrequencyData = function (arr) {
        freq.call(this, arr);
        try { if (fp()) for (let i = 0; i < arr.length; i += 8) arr[i] += (rand(i) - 0.5) * 0.01; } catch {}
      };
    }
    for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
      if (!C) continue;
      const real = C.prototype.getParameter;
      C.prototype.getParameter = function (p) {
        try { if (fp() && (p === 37445 || p === 37446)) { hit("graphics", "GPU name"); return p === 37445 ? "Google Inc." : "ANGLE (Generic GPU)"; } } catch {}
        return real.call(this, p);
      };
    }
    for (const [name, cap] of [["hardwareConcurrency", 4], ["deviceMemory", 8]]) {
      const d = Object.getOwnPropertyDescriptor(Navigator.prototype, name);
      if (!d?.get) continue;
      Object.defineProperty(Navigator.prototype, name, { ...d, get() { const v = d.get.call(this); return fp() && typeof v === "number" ? Math.min(v, cap) : v; } });
    }
  } catch {}

  // ---- Clipboard protection: no copying without a click, no "read more" tails, no swapped wallets or card numbers. ----
  const clip = () => !safeFrame && has("clip") && !document.documentElement.hasAttribute("data-nab-off");
  try {
    if (window.Clipboard) for (const name of ["writeText", "write"]) {
      const real = Clipboard.prototype[name];
      if (!real) continue;
      Clipboard.prototype[name] = function (...a) {
        if (clip() && !active()) { hit("clipboard", "blocked copy without a click"); return Promise.reject(new DOMException("Copying needs a click or key press", "NotAllowedError")); }
        return real.apply(this, a);
      };
    }
    const exec = Document.prototype.execCommand;
    Document.prototype.execCommand = function (cmd, ...r) {
      if (clip() && /^(copy|cut)$/i.test(cmd) && !active()) { hit("clipboard", "blocked copy without a click"); return false; }
      return exec.call(this, cmd, ...r);
    };
    // What looks like a wallet address, bank account number or card number.
    const SENSITIVE = /^(0x[a-fA-F0-9]{40}|(bc1|[13])[a-zA-HJ-NP-Z0-9]{25,62}|[A-Z]{2}\d{2}[A-Z0-9 ]{11,30}|(?:\d[ -]?){13,19})$/;
    const setData = DataTransfer.prototype.setData;
    DataTransfer.prototype.setData = function (type, value) {
      try {
        if (clip() && typeof value === "string" && /^text\/plain/i.test(type)) {
          const picked = String(getSelection()).trim();
          if (picked && value !== picked) {
            if (value.startsWith(picked) && value.length > picked.length) { value = picked; hit("clipboard", "removed text added to a copy"); }
            else if (SENSITIVE.test(picked)) { value = picked; hit("clipboard", "stopped a swapped number or address"); }
          }
        }
      } catch {}
      return setData.call(this, type, value);
    };
  } catch {}
})();
