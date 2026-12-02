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
const restaurantManagement = document.getElementById("restaurant-management");
const cancelRestaurantButton = document.getElementById("cancel-restaurant");
const backToRestaurantsButton = document.getElementById("back-to-restaurants");
const editRestaurantButton = document.getElementById("edit-restaurant");
const managementRestaurantName = document.getElementById("management-restaurant-name");
const managementRestaurantDetails = document.getElementById("management-restaurant-details");
const menusList = document.getElementById("menus-list");
const addMenuButton = document.getElementById("add-menu");
const menuForm = document.getElementById("menu-form");
const menuError = document.getElementById("menu-error");
const cancelMenuButton = document.getElementById("cancel-menu");
const dishForm = document.getElementById("dish-form");
const dishFormTitle = document.getElementById("dish-form-title");
const dishError = document.getElementById("dish-error");
const dishPhotoField = document.getElementById("dish-photo");
const dishPhotoPreview = document.getElementById("dish-photo-preview");
const cancelDishButton = document.getElementById("cancel-dish");

let authMode = "login";
let currentAccount = null;
let selectedRestaurantId = null;
let editingRestaurantId = null;
let selectedMenuId = null;
let editingDishId = null;
let dishPreviewObjectUrl = null;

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

function saveRestaurants(restaurants) {
    localStorage.setItem("platefull_restaurants", JSON.stringify(restaurants));
}

function getDishAnalytics() {
    try {
        const analytics = JSON.parse(localStorage.getItem("platefull_dish_analytics") || "{}");
        return analytics && typeof analytics === "object" ? analytics : {};
    } catch {
        return {};
    }
}

function getAnalyticsForDish(dish) {
    const stored = getDishAnalytics()[dish.name] || {};
    const views = Number(stored.views ?? dish.analytics?.views ?? 0);
    const saves = Number(stored.saves ?? dish.analytics?.saves ?? 0);
    const reviews = Number(stored.reviews ?? dish.analytics?.reviews ?? 0);
    const recentViews = Number(stored.recentViews ?? dish.analytics?.recentViews ?? 0);
    const previousViews = Number(stored.previousViews ?? dish.analytics?.previousViews ?? 0);
    return {
        views: Number.isFinite(views) ? views : 0,
        saves: Number.isFinite(saves) ? saves : 0,
        reviews: Number.isFinite(reviews) ? reviews : 0,
        recentViews: Number.isFinite(recentViews) ? recentViews : 0,
        previousViews: Number.isFinite(previousViews) ? previousViews : 0
    };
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
    currentAccount = account;
    dashboardIntro.textContent = "Manage restaurants linked to " + account.email + ".";
    restaurantForm.reset();
    restaurantError.hidden = true;
    menuForm.hidden = true;
    dishForm.hidden = true;
    showRestaurantList();
    renderRestaurants(account);
    dashboard.showModal();
}

function showRestaurantList() {
    selectedRestaurantId = null;
    editingRestaurantId = null;
    restaurantList.hidden = false;
    startRestaurantButton.hidden = !currentAccount || currentAccount.role !== "owner";
    restaurantForm.hidden = true;
    restaurantManagement.hidden = true;
    menuForm.hidden = true;
    dishForm.hidden = true;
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
            if (restaurant.hours) {
                const hours = document.createElement("p");
                hours.textContent = "Hours: " + restaurant.hours;
                card.append(hours);
            }
            const actions = document.createElement("div");
            actions.className = "restaurant-card-actions";
            const manageButton = document.createElement("button");
            manageButton.type = "button";
            manageButton.className = "secondary-button";
            manageButton.textContent = "Manage restaurant";
            manageButton.addEventListener("click", () => openRestaurant(restaurant.id));
            actions.append(manageButton);
            card.append(actions);
            restaurantList.append(card);
        });
    }

    startRestaurantButton.hidden = !account || account.role !== "owner";
}

function getOwnedRestaurant(restaurantId) {
    return getRestaurants().find(restaurant =>
        restaurant.id === restaurantId && restaurant.ownerEmail === currentAccount.email
    );
}

function openRestaurant(restaurantId) {
    const restaurant = getOwnedRestaurant(restaurantId);
    if (!restaurant) {
        return;
    }

    selectedRestaurantId = restaurantId;
    restaurantList.hidden = true;
    startRestaurantButton.hidden = true;
    restaurantForm.hidden = true;
    restaurantManagement.hidden = false;
    managementRestaurantName.textContent = restaurant.name;
    managementRestaurantDetails.textContent = [restaurant.address, restaurant.hours, restaurant.phone].filter(Boolean).join(" · ");
    menuForm.hidden = true;
    dishForm.hidden = true;
    renderMenus(restaurant);
    renderDishAnalytics(restaurant);
}

function renderDishAnalytics(restaurant) {
    const summary = document.getElementById("analytics-summary");
    const trending = document.getElementById("trending-dishes");
    const tableBody = document.getElementById("analytics-table-body");
    summary.replaceChildren();
    trending.replaceChildren();
    tableBody.replaceChildren();

    const dishes = (Array.isArray(restaurant.menus) ? restaurant.menus : [])
        .flatMap(menu => Array.isArray(menu.dishes) ? menu.dishes : [])
        .map(dish => ({
            name: dish.name,
            ...getAnalyticsForDish(dish)
        }))
        .sort((a, b) => b.views - a.views);

    if (dishes.length === 0) {
        const empty = document.createElement("p");
        empty.className = "analytics-empty";
        empty.textContent = "Add dishes to see views, saves, and reviews.";
        summary.append(empty);
        return;
    }

    const totals = dishes.reduce((result, dish) => {
        result.views += dish.views;
        result.saves += dish.saves;
        result.reviews += dish.reviews;
        return result;
    }, { views: 0, saves: 0, reviews: 0 });

    [
        ["views", "Total dish views"],
        ["saves", "Dish saves"],
        ["reviews", "Reviews"]
    ].forEach(([key, label]) => {
        const stat = document.createElement("div");
        stat.className = "analytics-stat";
        const value = document.createElement("strong");
        value.textContent = totals[key].toLocaleString();
        const text = document.createElement("span");
        text.textContent = label;
        stat.append(value, text);
        summary.append(stat);
    });

    const rankedEngagement = dishes
        .map(dish => ({ ...dish, engagement: dish.views + dish.saves + dish.reviews }))
        .sort((a, b) => b.engagement - a.engagement);
    const averageEngagement = rankedEngagement.reduce((sum, dish) => sum + dish.engagement, 0)
        / rankedEngagement.length;
    const trendingDishes = rankedEngagement.filter(dish =>
        dish.recentViews > dish.previousViews ||
        (dish.engagement > 0 && dish.engagement >= averageEngagement)
    );

    if (trendingDishes.length === 0) {
        const label = document.createElement("p");
        label.className = "analytics-empty";
        label.textContent = "No trending dishes yet.";
        trending.append(label);
    } else {
        trendingDishes.slice(0, 3).forEach(dish => {
            const badge = document.createElement("span");
            badge.className = "trending-badge";
            badge.textContent = "Trending · " + dish.name;
            trending.append(badge);
        });
    }

    dishes.forEach((dish, index) => {
        const row = document.createElement("tr");
        const engagement = dish.views + dish.saves + dish.reviews;
        [
            String(index + 1),
            dish.name,
            dish.views.toLocaleString(),
            dish.saves.toLocaleString(),
            dish.reviews.toLocaleString(),
            engagement.toLocaleString()
        ].forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.append(cell);
        });
        tableBody.append(row);
    });
}

function showRestaurantProfile(restaurant = null) {
    editingRestaurantId = restaurant ? restaurant.id : null;
    restaurantList.hidden = true;
    startRestaurantButton.hidden = true;
    restaurantManagement.hidden = true;
    restaurantForm.hidden = false;
    restaurantError.hidden = true;
    restaurantForm.querySelector("h3").textContent = restaurant ? "Edit restaurant profile" : "Create a restaurant profile";
    restaurantForm.querySelector('button[type="submit"]').textContent = restaurant ? "Save changes" : "Save restaurant";
    document.getElementById("restaurant-name").value = restaurant ? restaurant.name : "";
    document.getElementById("restaurant-address").value = restaurant ? restaurant.address : "";
    document.getElementById("restaurant-description").value = restaurant ? restaurant.description || "" : "";
    document.getElementById("restaurant-hours").value = restaurant ? restaurant.hours || "" : "";
    document.getElementById("restaurant-phone").value = restaurant ? restaurant.phone || "" : "";
}

function renderMenus(restaurant) {
    menusList.replaceChildren();
    const menus = Array.isArray(restaurant.menus) ? restaurant.menus : [];
    if (menus.length === 0) {
        const emptyState = document.createElement("div");
        emptyState.className = "restaurant-empty";
        const title = document.createElement("h3");
        title.textContent = "No menus yet";
        const text = document.createElement("p");
        text.textContent = "Create a menu, then add dishes to it.";
        emptyState.append(title, text);
        menusList.append(emptyState);
        return;
    }

    menus.forEach(menu => {
        const menuCard = document.createElement("article");
        menuCard.className = "menu-card";
        const header = document.createElement("div");
        header.className = "menu-card-header";
        const title = document.createElement("h4");
        title.textContent = menu.name;
        const addDishButton = document.createElement("button");
        addDishButton.type = "button";
        addDishButton.className = "secondary-button";
        addDishButton.textContent = "Add dish";
        addDishButton.addEventListener("click", () => showDishForm(menu.id));
        header.append(title, addDishButton);
        menuCard.append(header);

        if (menu.description) {
            const description = document.createElement("p");
            description.className = "menu-card-description";
            description.textContent = menu.description;
            menuCard.append(description);
        }

        const dishList = document.createElement("div");
        dishList.className = "dish-list";
        (Array.isArray(menu.dishes) ? menu.dishes : []).forEach(dish => {
            dishList.append(createDishCard(menu.id, dish));
        });
        if (dishList.childElementCount === 0) {
            const emptyDishes = document.createElement("p");
            emptyDishes.className = "menu-card-description";
            emptyDishes.textContent = "No dishes on this menu yet.";
            dishList.append(emptyDishes);
        }
        menuCard.append(dishList);
        menusList.append(menuCard);
    });
}

function createDishCard(menuId, dish) {
    const card = document.createElement("article");
    card.className = "dish-card";
    if (dish.photoData) {
        const image = document.createElement("img");
        image.src = dish.photoData;
        image.alt = dish.name;
        card.append(image);
    } else {
        const placeholder = document.createElement("div");
        placeholder.className = "dish-photo-placeholder";
        placeholder.textContent = "No photo";
        card.append(placeholder);
    }

    const details = document.createElement("div");
    details.className = "dish-card-details";
    const name = document.createElement("h5");
    name.textContent = dish.name;
    const category = document.createElement("p");
    category.textContent = dish.category + " · $" + Number(dish.price).toFixed(2);
    details.append(name, category);
    if (dish.description) {
        const description = document.createElement("p");
        description.textContent = dish.description;
        details.append(description);
    }
    const analytics = getAnalyticsForDish(dish);
    const metrics = document.createElement("p");
    metrics.textContent =
        analytics.views + " views · " +
        analytics.saves + " saves · " +
        analytics.reviews + " reviews";
    details.append(metrics);
    card.append(details);

    const actions = document.createElement("div");
    actions.className = "dish-card-actions";
    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "secondary-button";
    editButton.textContent = "Edit";
    editButton.addEventListener("click", () => showDishForm(menuId, dish.id));
    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "secondary-button";
    removeButton.textContent = "Remove";
    removeButton.addEventListener("click", () => removeDish(menuId, dish.id));
    actions.append(editButton, removeButton);
    card.append(actions);
    return card;
}

function showDishForm(menuId, dishId = null) {
    const restaurant = getOwnedRestaurant(selectedRestaurantId);
    const menu = restaurant && restaurant.menus.find(item => item.id === menuId);
    const dish = menu && dishId ? menu.dishes.find(item => item.id === dishId) : null;
    if (!menu || (dishId && !dish)) {
        return;
    }

    selectedMenuId = menuId;
    editingDishId = dishId;
    dishForm.reset();
    dishError.hidden = true;
    dishFormTitle.textContent = dish ? "Edit dish" : "Add a dish";
    document.getElementById("dish-name").value = dish ? dish.name : "";
    document.getElementById("dish-description").value = dish ? dish.description || "" : "";
    document.getElementById("dish-price").value = dish ? dish.price : "";
    document.getElementById("dish-category").value = dish ? dish.category : "";
    if (dishPreviewObjectUrl) {
        URL.revokeObjectURL(dishPreviewObjectUrl);
        dishPreviewObjectUrl = null;
    }
    dishPhotoPreview.hidden = true;
    dishPhotoPreview.removeAttribute("src");
    if (dish && dish.photoData) {
        dishPhotoPreview.src = dish.photoData;
        dishPhotoPreview.hidden = false;
    }
    menuForm.hidden = true;
    dishForm.hidden = false;
    document.getElementById("dish-name").focus();
}

function readDishPhoto(file) {
    return new Promise((resolve, reject) => {
        if (file.size > 5 * 1024 * 1024) {
            reject(new Error("Choose an image smaller than 5 MB."));
            return;
        }
        if (!file.type.startsWith("image/")) {
            reject(new Error("Choose a valid image file."));
            return;
        }

        const imageUrl = URL.createObjectURL(file);
        const image = new Image();
        image.onload = () => {
            try {
                const maxDimension = 1000;
                const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
                const canvas = document.createElement("canvas");
                canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
                canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
                const context = canvas.getContext("2d");
                if (!context) {
                    throw new Error("Could not process the selected image.");
                }
                context.drawImage(image, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL("image/jpeg", 0.78));
            } catch (error) {
                reject(error);
            } finally {
                URL.revokeObjectURL(imageUrl);
            }
        };
        image.onerror = () => {
            URL.revokeObjectURL(imageUrl);
            reject(new Error("Could not read the selected image."));
        };
        image.src = imageUrl;
    });
}

function removeDish(menuId, dishId) {
    if (!window.confirm("Remove this dish from the menu?")) {
        return;
    }
    const restaurants = getRestaurants();
    const restaurant = restaurants.find(item =>
        item.id === selectedRestaurantId && item.ownerEmail === currentAccount.email
    );
    const menu = restaurant && restaurant.menus.find(item => item.id === menuId);
    if (!menu) {
        return;
    }
    menu.dishes = menu.dishes.filter(dish => dish.id !== dishId);
    try {
        saveRestaurants(restaurants);
        renderMenus(restaurant);
        renderDishAnalytics(restaurant);
    } catch {
        dashboardIntro.textContent = "Could not remove this dish. Browser storage may be unavailable.";
    }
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
    showRestaurantProfile();
    document.getElementById("restaurant-name").focus();
});
cancelRestaurantButton.addEventListener("click", () => {
    if (editingRestaurantId) {
        openRestaurant(editingRestaurantId);
    } else {
        showRestaurantList();
    }
});
backToRestaurantsButton.addEventListener("click", () => {
    showRestaurantList();
    renderRestaurants(currentAccount);
});
editRestaurantButton.addEventListener("click", () => {
    const restaurant = getOwnedRestaurant(selectedRestaurantId);
    if (restaurant) {
        showRestaurantProfile(restaurant);
    }
});

restaurantForm.addEventListener("submit", event => {
    event.preventDefault();
    restaurantError.hidden = true;

    if (!currentAccount || currentAccount.role !== "owner") {
        restaurantError.textContent = "Log in with a restaurant owner account to add a restaurant.";
        restaurantError.hidden = false;
        return;
    }

    const name = document.getElementById("restaurant-name").value.trim();
    const address = document.getElementById("restaurant-address").value.trim();
    const description = document.getElementById("restaurant-description").value.trim();
    const hours = document.getElementById("restaurant-hours").value.trim();
    const phone = document.getElementById("restaurant-phone").value.trim();
    if (name.length < 2 || !address) {
        restaurantError.textContent = "Enter a restaurant name and address.";
        restaurantError.hidden = false;
        return;
    }

    try {
        const restaurants = getRestaurants();
        let restaurantId = editingRestaurantId;
        if (editingRestaurantId) {
            const restaurant = restaurants.find(item =>
                item.id === editingRestaurantId && item.ownerEmail === currentAccount.email
            );
            if (!restaurant) {
                restaurantError.textContent = "That restaurant could not be found in your account.";
                restaurantError.hidden = false;
                return;
            }
            Object.assign(restaurant, { name, address, description, hours, phone });
        } else {
            restaurantId = crypto.randomUUID();
            restaurants.push({
                id: restaurantId,
                ownerEmail: currentAccount.email,
                name,
                address,
                description,
                hours,
                phone,
                menus: []
            });
        }
        saveRestaurants(restaurants);
        restaurantForm.reset();
        editingRestaurantId = null;
        openRestaurant(restaurantId);
    } catch {
        restaurantError.textContent = "Could not save this restaurant. Browser storage may be full.";
        restaurantError.hidden = false;
    }
});

addMenuButton.addEventListener("click", () => {
    menuForm.reset();
    menuError.hidden = true;
    dishForm.hidden = true;
    menuForm.hidden = false;
    document.getElementById("menu-name").focus();
});
cancelMenuButton.addEventListener("click", () => {
    menuForm.hidden = true;
});
menuForm.addEventListener("submit", event => {
    event.preventDefault();
    menuError.hidden = true;
    const name = document.getElementById("menu-name").value.trim();
    const description = document.getElementById("menu-description").value.trim();
    const restaurants = getRestaurants();
    const restaurant = restaurants.find(item =>
        item.id === selectedRestaurantId && item.ownerEmail === currentAccount.email
    );
    if (!restaurant || name.length < 2) {
        menuError.textContent = "Enter a menu name.";
        menuError.hidden = false;
        return;
    }

    try {
        restaurant.menus = Array.isArray(restaurant.menus) ? restaurant.menus : [];
        restaurant.menus.push({
            id: crypto.randomUUID(),
            name,
            description,
            dishes: []
        });
        saveRestaurants(restaurants);
        menuForm.reset();
        menuForm.hidden = true;
        renderMenus(restaurant);
    } catch {
        menuError.textContent = "Could not save this menu. Browser storage may be full.";
        menuError.hidden = false;
    }
});

cancelDishButton.addEventListener("click", () => {
    dishForm.hidden = true;
    if (dishPreviewObjectUrl) {
        URL.revokeObjectURL(dishPreviewObjectUrl);
        dishPreviewObjectUrl = null;
    }
    dishPhotoPreview.hidden = true;
    dishPhotoPreview.removeAttribute("src");
});
dishPhotoField.addEventListener("change", () => {
    const file = dishPhotoField.files[0];
    if (!file) {
        return;
    }
    if (dishPreviewObjectUrl) {
        URL.revokeObjectURL(dishPreviewObjectUrl);
    }
    dishPreviewObjectUrl = URL.createObjectURL(file);
    dishPhotoPreview.src = dishPreviewObjectUrl;
    dishPhotoPreview.hidden = false;
});
dishForm.addEventListener("submit", async event => {
    event.preventDefault();
    dishError.hidden = true;

    const name = document.getElementById("dish-name").value.trim();
    const description = document.getElementById("dish-description").value.trim();
    const price = Number(document.getElementById("dish-price").value);
    const category = document.getElementById("dish-category").value;
    if (name.length < 2 || !Number.isFinite(price) || price < 0 || !category) {
        dishError.textContent = "Enter a dish name, valid price, and category.";
        dishError.hidden = false;
        return;
    }

    const restaurants = getRestaurants();
    const restaurant = restaurants.find(item =>
        item.id === selectedRestaurantId && item.ownerEmail === currentAccount.email
    );
    const menu = restaurant && restaurant.menus.find(item => item.id === selectedMenuId);
    if (!menu) {
        dishError.textContent = "Could not find the menu for this dish.";
        dishError.hidden = false;
        return;
    }

    try {
        const existingDish = editingDishId
            ? menu.dishes.find(item => item.id === editingDishId)
            : null;
        if (editingDishId && !existingDish) {
            dishError.textContent = "Could not find the dish to edit.";
            dishError.hidden = false;
            return;
        }
        const photoFile = dishPhotoField.files[0];
        const photoData = photoFile ? await readDishPhoto(photoFile) : existingDish ? existingDish.photoData || "" : "";
        const dish = {
            id: existingDish ? existingDish.id : crypto.randomUUID(),
            name,
            description,
            price,
            category,
            photoData,
            analytics: existingDish?.analytics || getAnalyticsForDish({ name })
        };
        menu.dishes = Array.isArray(menu.dishes) ? menu.dishes : [];
        if (existingDish) {
            Object.assign(existingDish, dish);
        } else {
            menu.dishes.push(dish);
        }
        saveRestaurants(restaurants);
        dishForm.reset();
        dishForm.hidden = true;
        if (dishPreviewObjectUrl) {
            URL.revokeObjectURL(dishPreviewObjectUrl);
            dishPreviewObjectUrl = null;
        }
        dishPhotoPreview.hidden = true;
        dishPhotoPreview.removeAttribute("src");
        renderMenus(restaurant);
        renderDishAnalytics(restaurant);
    } catch (error) {
        dishError.textContent = error instanceof Error
            ? error.message
            : "Could not save this dish. Browser storage may be full.";
        dishError.hidden = false;
    }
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
