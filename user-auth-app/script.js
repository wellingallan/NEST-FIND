// Client-side validation and UI control

document.addEventListener('DOMContentLoaded', () => {
    const registerForm = document.getElementById('register');
    const loginForm = document.getElementById('login');
    const dataForm = document.getElementById('data-form');
    const submitFormDiv = document.getElementById('submit-form');
    const formsDiv = document.getElementById('forms');
    const messageDiv = document.getElementById('message');
    const logoutBtn = document.getElementById('logout-btn');

    function showMessage(msg, isError = true) {
        messageDiv.textContent = msg;
        messageDiv.style.color = isError ? 'red' : 'green';
    }

    function clearMessage() {
        messageDiv.textContent = '';
    }

    // Basic client-side validation for username and password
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
                formsDiv.style.display = 'none';
                submitFormDiv.style.display = 'block';
            } else {
                showMessage(data.error || 'Login failed.');
            }
        } catch (err) {
            showMessage('Error connecting to server.');
        }
    });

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
                formsDiv.style.display = 'block';
                submitFormDiv.style.display = 'none';
            } else {
                showMessage('Logout failed.');
            }
        } catch (err) {
            showMessage('Error connecting to server.');
        }
    });
});
