// Shared helpers for all pages.
const messageDiv = document.getElementById('message');

function showMessage(msg, isError = true) {
  messageDiv.textContent = msg;
  messageDiv.className = isError ? 'error' : 'success';
}

function clearMessage() {
  messageDiv.textContent = '';
  messageDiv.className = '';
}

async function postJSON(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = {};
  try { data = await res.json(); } catch (_) { /* non-JSON response */ }
  return { ok: res.ok, status: res.status, data };
}

// Must match server-side rules in server.js.
function validateCredentials(username, password) {
  if (!/^[A-Za-z0-9_.-]{3,30}$/.test(username)) {
    showMessage('Username must be 3-30 characters: letters, numbers, dot, dash or underscore.');
    return false;
  }
  if (password.length < 8 || password.length > 72) {
    showMessage('Password must be 8-72 characters.');
    return false;
  }
  return true;
}
