// Street fix round 4: keep the bench's tab in front on the phone. The phone's Chrome may have other tabs open, and a
// bench tab left in the background freezes (boss lane 1 lost a route to a 21-minute frame). drive-bench reuses its tab
// with a new URL, so the tab is brought to the front again whenever its (id, url) pair changes.
// Usage: node tools/dev/street-fix/phone-front.mjs <preview port> [cdp=http://localhost:9222]   (runs until killed)
const port = process.argv[2], cdp = process.argv[3] ?? 'http://localhost:9222';
const seen = new Set();
for (;;) {
  try {
    const tabs = await (await fetch(`${cdp}/json/list`)).json();
    for (const t of tabs) {
      if (t.type !== 'page' || !t.url.includes(`localhost:${port}`)) continue;
      const key = `${t.id}|${t.url}`;
      if (seen.has(key)) continue;
      await fetch(`${cdp}/json/activate/${t.id}`);
      seen.add(key);
      console.log(`${new Date().toISOString()} front ${t.id} ${t.url}`);
    }
  } catch { /* the phone's Chrome is not answering right now: try again */ }
  await new Promise((r) => setTimeout(r, 2000));
}
