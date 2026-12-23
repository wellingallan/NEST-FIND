document.getElementById('register').addEventListener('submit', async (e) => {
  e.preventDefault();
  clearMessage();
  const form = e.target;
  const username = form.username.value.trim();
  const password = form.password.value; // never trim passwords

  if (!validateCredentials(username, password)) return;

  try {
    const { ok, data } = await postJSON('/register', { username, password, role: form.elements.role.value });
    if (ok) {
      showMessage('Registration successful! You can now log in.', false);
      form.reset();
    } else {
      showMessage(data.error || 'Registration failed.');
    }
  } catch (err) {
    showMessage('Error connecting to server.');
  }
});
