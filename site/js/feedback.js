// Feedback row in Contact: opens in place, posts to /api/feedback.
const row = document.getElementById('fb');
if (row) {
  const btn = row.querySelector('.it'), form = row.querySelector('form'), ta = form.querySelector('textarea'),
    span = btn.querySelector('span'), icon = btn.querySelector('i'), send = form.querySelector('.send'), err = form.querySelector('.err');
  const grow = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
  const setOpen = (on) => {
    row.classList.toggle('on', on); btn.setAttribute('aria-expanded', on); form.hidden = !on; icon.textContent = on ? '×' : '+';
    if (on) { grow(); ta.focus({ preventScroll: true }); }
  };
  btn.addEventListener('click', () => { if (!row.classList.contains('done')) setOpen(!row.classList.contains('on')); });
  ta.addEventListener('input', grow);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const message = ta.value.trim();
    if (!message) { err.textContent = 'Write something first.'; ta.focus(); return; }
    err.textContent = ''; send.disabled = true; send.textContent = 'Sending';
    let ok = false, why = '';
    try {
      const r = await fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, email: form.email.value.trim(), website: form.website.value }) });
      ok = r.ok; if (!ok) why = (await r.json().catch(() => ({}))).error || '';
    } catch {}
    send.disabled = false; send.textContent = 'Send';
    if (ok) { setOpen(false); row.classList.add('done'); span.textContent = 'Thanks, got it.'; icon.textContent = '✓'; btn.setAttribute('aria-disabled', 'true'); return; }
    // Only claim success when the server says the note was kept.
    err.textContent = why === 'email' ? 'That email doesn’t look right.' : why === 'busy' ? 'Too many at once. Try again in a few minutes.' : 'Couldn’t send it. Try again, or email me instead.';
  });
}
