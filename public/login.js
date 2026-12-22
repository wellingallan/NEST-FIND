document.getElementById('login').addEventListener('submit', async (e) => {
  e.preventDefault();
  clearMessage();
  const form = e.target;
  const username = form.username.value.trim();
  const password = form.password.value; // never trim passwords

  if (!username || !password) return showMessage('Username and password required.');

  try {
    const { ok, data } = await postJSON('/login', { username, password });
    if (ok) {
      form.reset();
      window.location.href = 'submit.html';
    } else {
      showMessage(data.error || 'Login failed.');
    }
  } catch (err) {
    showMessage('Error connecting to server.');
  }
});
