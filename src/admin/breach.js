// Settings > Privacy > Check a password. Uses the Pwned Passwords range service: only 5 characters of a SHA-1 hash are sent.
(() => {
  const out = $("pwResult"), box = $("pwCheck");
  const check = async () => {
    const password = box.value;
    if (!password) return (out.textContent = "Type a password first.");
    out.textContent = "Checking…";
    try {
      const bytes = new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(password)));
      const hash = [...bytes].map(b => b.toString(16).padStart(2, "0")).join("").toUpperCase();
      const res = await fetch("https://api.pwnedpasswords.com/range/" + hash.slice(0, 5), { headers: { "Add-Padding": "true" }, signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error("The service answered " + res.status);
      const line = (await res.text()).split(/\r?\n/).find(l => l.startsWith(hash.slice(5) + ":"));
      const times = line ? parseInt(line.split(":")[1], 10) : 0;
      out.textContent = times
        ? `Found ${times.toLocaleString()} times in known breaches. Don't use this password anywhere.`
        : "Not found in known breaches. That doesn't make it strong. Longer is better.";
    } catch (e) {
      out.textContent = "Couldn't check: " + (e.message || e);
      nabLog?.(e, "password check");
    }
    box.value = "";
  };
  $("pwGo").onclick = check;
  box.onkeydown = e => { if (e.key === "Enter") check(); };
})();
