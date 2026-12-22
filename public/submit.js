const dataForm = document.getElementById('data-form');

dataForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearMessage();
  const value = dataForm.data.value.trim();
  if (!value) return showMessage('Data cannot be empty.');

  try {
    const { ok, status, data } = await postJSON('/submit', { data: value });
    if (ok) {
      showMessage('Data submitted successfully!', false);
      dataForm.reset();
    } else if (status === 401) {
      window.location.href = 'login.html';
    } else {
      showMessage(data.error || 'Submission failed.');
    }
  } catch (err) {
    showMessage('Error connecting to server.');
  }
});

document.getElementById('logout-btn').addEventListener('click', async () => {
  try {
    const { ok } = await postJSON('/logout');
    if (ok) window.location.href = 'login.html';
    else showMessage('Logout failed.');
  } catch (err) {
    showMessage('Error connecting to server.');
  }
});
