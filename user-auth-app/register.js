// Client-side validation and submission for registration page

document.addEventListener('DOMContentLoaded', () => {
    const registerForm = document.getElementById('register');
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

    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearMessage();
        const username = registerForm.username.value.trim();
        const password = registerForm.password.value.trim();

        if (!validateUserInput(username, password)) return;

        try {
            const res = await fetch('/register', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({username, password})
            });
            const data = await res.json();
            if (res.ok) {
                showMessage('Registration successful! You can now log in.', false);
                registerForm.reset();
            } else {
                showMessage(data.error || 'Registration failed.');
            }
        } catch (err) {
            showMessage('Error connecting to server.');
        }
    });
});
