const authDialog = document.getElementById("auth-dialog");
const authForm = document.getElementById("auth-form");
const authTitle = document.getElementById("auth-title");
const authSubmit = document.getElementById("auth-submit");
const authError = document.getElementById("auth-error");
const authClose = document.getElementById("auth-close");
const nameField = document.getElementById("auth-name");
const emailField = document.getElementById("auth-email");
const passwordField = document.getElementById("auth-password");
const tabs = [...document.querySelectorAll("[data-auth-tab]")];
const navButtons = [...document.querySelectorAll("[data-auth-mode]")];
const rightAlign = document.querySelector(".navbar .rightAlign");

let authMode = "login";

function getAccounts() {
    try {
        return JSON.parse(localStorage.getItem("platefull_accounts") || "[]");
    } catch {
        return [];
    }
}

function saveAccounts(accounts) {
    localStorage.setItem("platefull_accounts", JSON.stringify(accounts));
}

async function hashPassword(password) {
    const bytes = new TextEncoder().encode(password);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return [...new Uint8Array(digest)]
        .map(byte => byte.toString(16).padStart(2, "0"))
        .join("");
}

function showError(message) {
    authError.textContent = message;
    authError.hidden = false;
}

function clearError() {
    authError.textContent = "";
    authError.hidden = true;
}

function setAuthMode(mode) {
    authMode = mode;
    const isSignup = mode === "signup";

    tabs.forEach(tab => {
        tab.setAttribute("aria-selected", String(tab.dataset.authTab === mode));
    });
    document.querySelectorAll(".signup-only").forEach(element => {
        element.hidden = !isSignup;
    });
    nameField.required = isSignup;
    passwordField.autocomplete = isSignup ? "new-password" : "current-password";
    authTitle.textContent = isSignup ? "Create an account" : "Welcome back";
    authSubmit.textContent = isSignup ? "Create account" : "Login";
    clearError();
}

function openAuth(mode = "login") {
    setAuthMode(mode);
    authForm.reset();
    setAuthMode(mode);
    authDialog.showModal();
    window.setTimeout(() => {
        (mode === "signup" ? nameField : emailField).focus();
    }, 0);
}

function logout() {
    localStorage.removeItem("platefull_session");
    renderSession();
}

function renderSession() {
    const session = localStorage.getItem("platefull_session");
    if (!session) {
        rightAlign.innerHTML =
            '<button type="button" class="nav-button" data-auth-mode="signup">Sign Up</button>' +
            '<button type="button" class="nav-button btn-login" data-auth-mode="login">Login</button>';
        navButtons.splice(0, navButtons.length, ...document.querySelectorAll("[data-auth-mode]"));
        navButtons.forEach(button => {
            button.addEventListener("click", () => openAuth(button.dataset.authMode));
        });
        return;
    }

    let account;
    try {
        account = JSON.parse(session);
    } catch {
        localStorage.removeItem("platefull_session");
        renderSession();
        return;
    }

    rightAlign.innerHTML =
        '<button type="button" class="nav-button" id="account-name" aria-label="Log out ' + escapeHtml(account.name) + '">' +
        escapeHtml(account.name) + '</button>' +
        '<button type="button" class="nav-button btn-login" id="logout-button">Logout</button>';
    document.getElementById("logout-button").addEventListener("click", logout);
}

function escapeHtml(value) {
    const element = document.createElement("span");
    element.textContent = value;
    return element.innerHTML;
}

tabs.forEach(tab => {
    tab.addEventListener("click", () => setAuthMode(tab.dataset.authTab));
});
navButtons.forEach(button => {
    button.addEventListener("click", () => openAuth(button.dataset.authMode));
});
authClose.addEventListener("click", () => authDialog.close());
authDialog.addEventListener("click", event => {
    if (event.target === authDialog) {
        authDialog.close();
    }
});

authForm.addEventListener("submit", async event => {
    event.preventEventDefault?.();
    event.preventDefault();
    clearError();

    const name = nameField.value.trim();
    const email = emailField.value.trim().toLowerCase();
    const password = passwordField.value;

    if (!email || !emailField.checkValidity()) {
        showError("Enter a valid email address.");
        emailField.focus();
        return;
    }
    if (authMode === "signup" && name.length < 2) {
        showError("Enter your name.");
        nameField.focus();
        return;
    }
    if (password.length < 8) {
        showError("Password must be at least 8 characters.");
        passwordField.focus();
        return;
    }

    authSubmit.disabled = true;

    try {
        const passwordHash = await hashPassword(password);
        const accounts = getAccounts();

        if (authMode === "signup") {
            if (accounts.some(account => account.email === email)) {
                showError("An account with that email already exists.");
                return;
            }

            const account = { name, email, passwordHash };
            saveAccounts([...accounts, account]);
            localStorage.setItem("platefull_session", JSON.stringify({ name, email }));
            authDialog.close();
            renderSession();
            return;
        }

        const account = accounts.find(item => item.email === email);
        if (!account || account.passwordHash !== passwordHash) {
            showError("Email or password is incorrect.");
            return;
        }

        localStorage.setItem("platefull_session", JSON.stringify({ name: account.name, email: account.email }));
        authDialog.close();
        renderSession();
    } catch {
        showError("Authentication could not be completed. Please try again.");
    } finally {
        authSubmit.disabled = false;
    }
});

renderSession();
