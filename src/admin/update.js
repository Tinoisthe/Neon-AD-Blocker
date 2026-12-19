// Developer page: check an address for a newer copy of this extension and download it.
// Chrome does not let an extension replace its own files, so the zip is saved for you to unzip over the folder, then Reload.
(() => {
  const out = $("updResult"), url = $("updUrl"), get = $("updDownload");
  const mine = chrome.runtime.getManifest();
  $("updVersion").textContent = `Installed: ${mine.name} version ${mine.version}`;
  // The update addresses are fixed. You can pick one, but never type or change an address, and anything saved earlier is ignored.
  const SOURCES = Object.freeze({
    github: Object.freeze({ label: "GitHub (Tinoisthe/Neon-AD-Blocker)", url: "https://github.com/Tinoisthe/Neon-AD-Blocker" }),
    neon: Object.freeze({ label: "Neon Next Generation website (zip)", url: "https://neonnextgeneration.com/extensions/neon-ad-blocker.zip" })
  });
  const pick = $("updSource");
  for (const [id, src] of Object.entries(SOURCES)) pick.append(new Option(src.label, id));
  let source = localStorage.updSource;
  if (!Object.hasOwn(SOURCES, source)) source = "github";
  pick.value = source;
  const address = () => SOURCES[Object.hasOwn(SOURCES, pick.value) ? pick.value : "github"].url;
  const showAddress = () => { url.textContent = address(); };
  pick.onchange = () => { localStorage.updSource = pick.value; showAddress(); get.hidden = true; latest = null; out.textContent = ""; };
  showAddress();
  store.remove("updateUrl").catch(() => {});
  $("updExt").onclick = () => chrome.tabs.create({ url: "chrome://extensions" });
  let latest; // { blob, name }

  const newer = (a, b) => { // is version a newer than b?
    const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
    return false;
  };
  const fetchOk = async (u, kind) => {
    if (!/^https:\/\//i.test(u)) throw new Error("The update address must start with https://");
    const res = await fetch(u, { signal: AbortSignal.timeout(30000), cache: "no-store" });
    if (!res.ok) throw new Error(`The address answered ${res.status}`);
    return kind === "json" ? res.json() : res;
  };

  // Turns the address into a link to a zip. Understands a GitHub repository, a small JSON file, or a direct zip link.
  async function findZip(address) {
    const gh = address.match(/^https:\/\/github\.com\/([^/]+)\/([^/#?]+)/i);
    if (gh && !/\.zip(\?|$)/i.test(address) && !/\/(archive|releases\/download)\//.test(address)) {
      const repo = gh[2].replace(/\.git$/, ""), api = `https://api.github.com/repos/${gh[1]}/${repo}`;
      try {
        const rel = await fetchOk(api + "/releases/latest", "json");
        const asset = (rel.assets || []).find(a => /\.zip$/i.test(a.name));
        return asset?.browser_download_url || rel.zipball_url;
      } catch {
        const info = await fetchOk(api, "json"); // no release: use the main branch
        return `https://codeload.github.com/${gh[1]}/${repo}/zip/refs/heads/${info.default_branch}`;
      }
    }
    if (/\.json(\?|$)/i.test(address)) {
      const meta = await fetchOk(address, "json");
      const link = meta.url || meta.zip || meta.download;
      if (!link) throw new Error("The JSON file needs a “url” pointing at the zip");
      return new URL(link, address).href;
    }
    return address;
  }

  // Reads manifest.json from inside the zip, so the version is the real one.
  async function zipManifest(buf) {
    const v = new DataView(buf), u8 = new Uint8Array(buf);
    let e = u8.length - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error("That address did not give a zip file");
    const count = v.getUint16(e + 10, true);
    let p = v.getUint32(e + 16, true), best;
    for (let i = 0; i < count && v.getUint32(p, true) === 0x02014b50; i++) {
      const nlen = v.getUint16(p + 28, true), xlen = v.getUint16(p + 30, true), clen = v.getUint16(p + 32, true);
      const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nlen));
      if (/(^|\/)manifest\.json$/.test(name) && !name.startsWith("__MACOSX/") && (!best || name.length < best.name.length)) {
        best = { name, method: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), off: v.getUint32(p + 42, true) };
      }
      p += 46 + nlen + xlen + clen;
    }
    if (!best) throw new Error("There is no manifest.json inside that zip");
    const start = best.off + 30 + v.getUint16(best.off + 26, true) + v.getUint16(best.off + 28, true);
    const data = u8.subarray(start, start + best.size);
    if (best.method === 0) return JSON.parse(new TextDecoder().decode(data));
    if (best.method !== 8) throw new Error("That zip uses a compression this check can't read");
    return JSON.parse(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text());
  }

  $("updCheck").onclick = async () => {
    const address = SOURCES[Object.hasOwn(SOURCES, pick.value) ? pick.value : "github"].url;
    get.hidden = true; latest = null;
    out.textContent = "Checking…";
    try {
      const zipUrl = await findZip(address);
      const res = await fetchOk(zipUrl);
      const buf = await res.arrayBuffer();
      if (buf.byteLength > 50 * 1024 * 1024) throw new Error("That file is too large to be this extension");
      const m = await zipManifest(buf);
      if (m.name !== mine.name) throw new Error(`That zip is “${m.name}”, not ${mine.name}, so it was not offered.`);
      latest = { blob: new Blob([buf], { type: "application/zip" }), name: `neon-ad-blocker-${m.version}.zip` };
      const isNew = newer(m.version, mine.version);
      out.textContent = isNew ? `Update available: version ${m.version} (you have ${mine.version}).`
        : m.version === mine.version ? `You are on the latest version (${mine.version}). You can still download it again.`
        : `The address has version ${m.version}, which is older than yours (${mine.version}).`;
      get.textContent = isNew ? `Download version ${m.version}` : `Download version ${m.version} anyway`;
      get.hidden = false;
      store.set({ updateCheck: { at: Date.now(), found: m.version } });
      nabEvent?.(`Update check: ${address} has version ${m.version}`);
    } catch (e) {
      out.textContent = "Couldn't check: " + (e.message || e);
      nabLog?.(e, "update check");
    }
  };
  get.onclick = () => {
    if (!latest) return;
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(latest.blob), download: latest.name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    out.textContent = `Saved ${latest.name}. Unzip it, replace your old extension folder with the new neon-ad-blocker folder, then press Reload on the extension at chrome://extensions.`;
  };
})();
