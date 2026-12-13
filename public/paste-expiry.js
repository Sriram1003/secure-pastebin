(() => {
  const status = document.getElementById('expiry-status');
  const content = document.getElementById('paste-content');
  const heading = document.querySelector('main section h1');
  const time = document.getElementById('expiry-time');
  const expiresAt = Number(status?.dataset.expiresAt);
  if (!status || !content || !heading || !Number.isFinite(expiresAt) || expiresAt <= 0) return;

  if (time) time.textContent = `${new Date(expiresAt).toLocaleString()} (your local time)`;

  let timer;
  function checkExpiry() {
    window.clearTimeout(timer);
    const remaining = expiresAt - Date.now();
    if (remaining <= 0) {
      content.remove();
      document.getElementById('visit-note')?.remove();
      heading.textContent = 'Paste unavailable';
      status.textContent = 'This paste has expired.';
      document.title = 'Paste unavailable · Pastebin Lite';
      return;
    }
    timer = window.setTimeout(checkExpiry, Math.min(remaining, 60_000));
  }

  checkExpiry();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkExpiry();
  });
  window.addEventListener('pageshow', checkExpiry);
})();
