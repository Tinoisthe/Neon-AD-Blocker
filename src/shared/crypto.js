// AES-256-GCM with a PBKDF2-SHA-256 key. Symmetric, so the passphrase is the weak point.
(() => {
  const ROUNDS = 600000;
  const text = new TextEncoder();
  const b64 = bytes => { let s = ""; for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b); return btoa(s); };
  const raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const material = pass => crypto.subtle.importKey("raw", text.encode(pass), "PBKDF2", false, ["deriveKey", "deriveBits"]);
  const params = salt => ({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ROUNDS });
  const aes = async (pass, salt) => crypto.subtle.deriveKey(params(salt), await material(pass),
    { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);

  globalThis.nabSeal = async (data, pass) => {
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const sealed = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aes(pass, salt), text.encode(JSON.stringify(data)));
    return { at: data.at, enc: 1, salt: b64(salt), iv: b64(iv), data: b64(sealed) };
  };
  // Throws if the passphrase is wrong or the file was altered.
  globalThis.nabOpen = async (box, pass) => JSON.parse(new TextDecoder().decode(
    await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw(box.iv) }, await aes(pass, raw(box.salt)), raw(box.data))));
})();
