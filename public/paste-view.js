(() => {
  const root = document.getElementById('paste-view');
  const status = document.getElementById('paste-status');
  const content = document.getElementById('paste-content');
  const note = document.getElementById('visit-note');
  const heading = document.querySelector('main section h1');
  const id = root?.dataset.pasteId;
  if (!id || !status || !content || !note || !heading) return;

  let deadline;
  let timer;
  function unavailable(message) {
    window.clearTimeout(timer);
    content.textContent = '';
    content.hidden = true;
    note.hidden = true;
    heading.textContent = 'Paste unavailable';
    status.textContent = message;
    document.title = 'Paste unavailable · Pastebin Lite';
  }
  function checkExpiry() {
    window.clearTimeout(timer);
    if (deadline === undefined) return;
    const remaining = deadline - performance.now();
    if (remaining <= 0) {
      unavailable('This paste has expired.');
      return;
    }
    timer = window.setTimeout(checkExpiry, Math.min(remaining, 60_000));
  }

  async function load() {
    try {
      const response = await fetch(`/api/pastes/${encodeURIComponent(id)}`, { cache: 'no-store' });
      if (response.status === 404) {
        unavailable('This paste has expired, reached its view limit, or does not exist.');
        return;
      }
      if (!response.ok) throw new Error('Read failed');
      const paste = await response.json();
      content.textContent = paste.content;
      content.hidden = false;
      note.hidden = false;
      status.textContent = paste.remaining_views === null
        ? 'No view limit'
        : `${paste.remaining_views} views remaining after this visit`;
      if (paste.expires_at) {
        const expiresAt = new Date(paste.expires_at);
        const time = document.createElement('time');
        time.dateTime = expiresAt.toISOString();
        time.textContent = `${expiresAt.toLocaleString()} (your local time)`;
        status.append(' · Expires at ', time);
        deadline = performance.now() + Number(paste.remaining_ms);
        checkExpiry();
      } else {
        status.append(' · No time limit');
      }
    } catch {
      unavailable('We could not load this paste. Please try again later.');
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkExpiry();
  });
  window.addEventListener('pageshow', checkExpiry);
  load();
})();
