// Client-side submission and logout for submit page

document.addEventListener('DOMContentLoaded', () => {
    const dataForm = document.getElementById('data-form');
    const logoutBtn = document.getElementById('logout-btn');
    const messageDiv = document.getElementById('message');

    function showMessage(msg, isError = true) {
        messageDiv.textContent = msg;
        messageDiv.style.color = isError ? 'red' : 'green';
    }

    function clearMessage() {
        messageDiv.textContent = '';
    }

    dataForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearMessage();
        const dataInput = dataForm.data.value.trim();
        if (dataInput.length === 0) {
            showMessage('Data cannot be empty.');
            return;
        }
        try {
            const res = await fetch('/submit', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({data: dataInput})
            });
            const data = await res.json();
            if (res.ok) {
                showMessage('Data submitted successfully!', false);
                dataForm.reset();
            } else {
                showMessage(data.error || 'Submission failed.');
            }
        } catch (err) {
            showMessage('Error connecting to server.');
        }
    });

    logoutBtn.addEventListener('click', async () => {
        try {
            const res = await fetch('/logout', {method: 'POST'});
            if (res.ok) {
                showMessage('Logged out successfully.', false);
                window.location.href = 'login.html';
            } else {
                showMessage('Logout failed.');
            }
        } catch (err) {
            showMessage('Error connecting to server.');
        }
    });
});
