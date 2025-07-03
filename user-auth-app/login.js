// Client-side validation and submission for login page

document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('login');
    const messageDiv = document.getElementById('message');

    function showMessage(msg, isError = true) {
        messageDiv.textContent = msg;
        messageDiv.style.color = isError ? 'red' : 'green';
    }

    function clearMessage() {
        messageDiv.textContent = '';
    }

    function validateUserInput(username, password) {
        if (username.length < 3) {
            showMessage('Username must be at least 3 characters long.');
            return false;
        }
        if (password.length < 6) {
            showMessage('Password must be at least 6 characters long.');
            return false;
        }
        return true;
    }

    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearMessage();
        const username = loginForm.username.value.trim();
        const password = loginForm.password.value.trim();

        if (!validateUserInput(username, password)) return;

        try {
            const res = await fetch('/login', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({username, password})
            });
            const data = await res.json();
            if (res.ok) {
                showMessage('Login successful!', false);
                loginForm.reset();
                // Redirect to data submission page or show submission form
                window.location.href = 'submit.html';
            } else {
                showMessage(data.error || 'Login failed.');
            }
        } catch (err) {
            showMessage('Error connecting to server.');
        }
    });
});
