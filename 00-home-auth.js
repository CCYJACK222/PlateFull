const authDialog = document.getElementById("auth-dialog");
const authForm = document.getElementById("auth-form");
const authTitle = document.getElementById("auth-title");
const authSubmit = document.getElementById("auth-submit");
const authError = document.getElementById("auth-error");
const authClose = document.getElementById("auth-close");
const nameField = document.getElementById("auth-name");
const emailField = document.getElementById("auth-email");
const passwordField = document.getElementById("auth-password");
const roleField = document.getElementById("auth-role");
const tabs = [...document.querySelectorAll("[data-auth-tab]")];
const rightAlign = document.querySelector(".navbar .rightAlign");
const dashboard = document.getElementById("owner-dashboard");
const dashboardClose = document.getElementById("dashboard-close");
const dashboardLogout = document.getElementById("dashboard-logout");
const dashboardIntro = document.getElementById("dashboard-intro");
const restaurantList = document.getElementById("restaurant-list");
const startRestaurantButton = document.getElementById("start-restaurant");
const restaurantForm = document.getElementById("restaurant-form");
const restaurantError = document.getElementById("restaurant-error");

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

function getRestaurants() {
    return JSON.parse(localStorage.getItem("platefull_restaurants") || "[]");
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
    roleField.value = "customer";
    clearError();
}

function openAuth(mode = "login") {
    authForm.reset();
    setAuthMode(mode);
    authDialog.showModal();
    window.setTimeout(() => {
        (mode === "signup" ? nameField : emailField).focus();
    }, 0);
}

function logout() {
    if (dashboard.open) {
        dashboard.close();
    }
    localStorage.removeItem("platefull_session");
    renderSession();
}

function renderSession() {
    const session = localStorage.getItem("platefull_session");
    if (!session) {
        rightAlign.innerHTML =
            '<button type="button" class="nav-button" data-auth-mode="signup">Sign Up</button>' +
            '<button type="button" class="nav-button btn-login" data-auth-mode="login">Login</button>';
        rightAlign.querySelectorAll("[data-auth-mode]").forEach(button => {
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

    const accountControl = account.role === "owner"
        ? '<button type="button" class="nav-button" id="account-name" aria-label="Open restaurant dashboard for ' + escapeHtml(account.name) + '">' + escapeHtml(account.name) + '</button>'
        : '<span class="nav-greeting">Hi, ' + escapeHtml(account.name) + '</span>';
    rightAlign.innerHTML = accountControl +
        '<button type="button" class="nav-button btn-login" id="logout-button">Logout</button>';
    document.getElementById("logout-button").addEventListener("click", logout);
    const accountButton = document.getElementById("account-name");
    if (accountButton) {
        accountButton.addEventListener("click", () => openDashboard(account));
    }
}

function escapeHtml(value) {
    const element = document.createElement("span");
    element.textContent = value;
    return element.innerHTML;
}

function openDashboard(account) {
    dashboardIntro.textContent = "Manage restaurants linked to " + account.email + ".";
    restaurantForm.reset();
    restaurantForm.hidden = true;
    restaurantError.hidden = true;
    renderRestaurants(account);
    dashboard.showModal();
}

function renderRestaurants(account) {
    const restaurants = getRestaurants().filter(restaurant => restaurant.ownerEmail === account.email);
    restaurantList.replaceChildren();

    if (restaurants.length === 0) {
        const emptyState = document.createElement("div");
        emptyState.className = "restaurant-empty";
        const title = document.createElement("h3");
        title.textContent = "No restaurant yet";
        const text = document.createElement("p");
        text.textContent = "Add your restaurant to start setting up your PlateFull presence.";
        emptyState.append(title, text);
        restaurantList.append(emptyState);
    } else {
        restaurants.forEach(restaurant => {
            const card = document.createElement("article");
            card.className = "restaurant-card";
            const title = document.createElement("h3");
            title.textContent = restaurant.name;
            const address = document.createElement("p");
            address.textContent = restaurant.address;
            card.append(title, address);
            if (restaurant.description) {
                const description = document.createElement("p");
                description.textContent = restaurant.description;
                card.append(description);
            }
            restaurantList.append(card);
        });
    }

    startRestaurantButton.hidden = !account || account.role !== "owner";
}

tabs.forEach(tab => {
    tab.addEventListener("click", () => setAuthMode(tab.dataset.authTab));
});
document.querySelectorAll("[data-auth-mode]").forEach(button => {
    button.addEventListener("click", () => openAuth(button.dataset.authMode));
});
authClose.addEventListener("click", () => authDialog.close());
authDialog.addEventListener("click", event => {
    if (event.target === authDialog) {
        authDialog.close();
    }
});

dashboardClose.addEventListener("click", () => dashboard.close());
dashboardLogout.addEventListener("click", logout);
dashboard.addEventListener("click", event => {
    if (event.target === dashboard) {
        dashboard.close();
    }
});
startRestaurantButton.addEventListener("click", () => {
    restaurantForm.hidden = false;
    startRestaurantButton.hidden = true;
    document.getElementById("restaurant-name").focus();
});

restaurantForm.addEventListener("submit", event => {
    event.preventDefault();
    restaurantError.hidden = true;

    const account = JSON.parse(localStorage.getItem("platefull_session") || "null");
    if (!account || account.role !== "owner") {
        restaurantError.textContent = "Log in with a restaurant owner account to add a restaurant.";
        restaurantError.hidden = false;
        return;
    }

    const name = document.getElementById("restaurant-name").value.trim();
    const address = document.getElementById("restaurant-address").value.trim();
    const description = document.getElementById("restaurant-description").value.trim();
    if (name.length < 2 || !address) {
        restaurantError.textContent = "Enter a restaurant name and address.";
        restaurantError.hidden = false;
        return;
    }

    const restaurants = getRestaurants();
    restaurants.push({
        id: crypto.randomUUID(),
        ownerEmail: account.email,
        name,
        address,
        description
    });
    localStorage.setItem("platefull_restaurants", JSON.stringify(restaurants));
    restaurantForm.reset();
    restaurantForm.hidden = true;
    renderRestaurants(account);
});

authForm.addEventListener("submit", async event => {
    event.preventDefault();
    clearError();

    const name = nameField.value.trim();
    const email = emailField.value.trim().toLowerCase();
    const password = passwordField.value;
    const role = roleField.value;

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

            const account = { name, email, passwordHash, role };
            saveAccounts([...accounts, account]);
            const session = { name, email, role };
            localStorage.setItem("platefull_session", JSON.stringify(session));
            authDialog.close();
            renderSession();
            if (role === "owner") {
                openDashboard(session);
            }
            return;
        }

        const account = accounts.find(item => item.email === email);
        if (!account || (account.role || "customer") !== role || account.passwordHash !== passwordHash) {
            showError("Email or password is incorrect for that account type.");
            return;
        }

        const session = { name: account.name, email: account.email, role: account.role || "customer" };
        localStorage.setItem("platefull_session", JSON.stringify(session));
        authDialog.close();
        renderSession();
        if (session.role === "owner") {
            openDashboard(session);
        }
    } catch {
        showError("Authentication could not be completed. Please try again.");
    } finally {
        authSubmit.disabled = false;
    }
});

try {
    renderSession();
    const session = JSON.parse(localStorage.getItem("platefull_session") || "null");
    if (session && session.role === "owner") {
        openDashboard(session);
    }
} catch {
    localStorage.removeItem("platefull_session");
}
