document.getElementById('f').addEventListener('submit', async (e) => {
  e.preventDefault();
  clearMessage();
  const form = e.target;
  const body = Object.fromEntries(new FormData(form));
  if (form.dataset.url === '/reset') body.token = location.hash.slice(1);
  try {
    const { ok, data } = await postJSON(form.dataset.url, body);
    showMessage(ok ? data.message : data.error || 'Request failed.', !ok);
    if (ok) form.reset();
  } catch (_) {
    showMessage('Error connecting to server.');
  }
});
