const dishes = [
  {
    name: "Margherita Pizza",
    cuisine: "Italian",
    restaurant: "Bella Notte Trattoria",
    price: 16.99,
  },
  {
    name: "Tiramisu",
    cuisine: "Italian",
    restaurant: "Bella Notte Trattoria",
    price: 8.5,
  },
  {
    name: "Spicy Tuna Roll",
    cuisine: "Japanese",
    restaurant: "Sakura Street",
    price: 14.0,
  },
  {
    name: "Tonkotsu Ramen",
    cuisine: "Japanese",
    restaurant: "Sakura Street",
    price: 17.5,
  },
  {
    name: "Carne Asada Tacos",
    cuisine: "Mexican",
    restaurant: "Casa Verde Taqueria",
    price: 13.0,
  },
  {
    name: "Lamb Biryani",
    cuisine: "Indian",
    restaurant: "Saffron & Spice",
    price: 18.0,
  },
];

const searchForm = document.getElementById("dish-search-form");
const searchInput = document.getElementById("dish-search-input");
const cuisineFilter = document.getElementById("cuisine-filter");
const dishGrid = document.getElementById("dish-grid");
const resultCount = document.getElementById("dish-result-count");
const emptyState = document.getElementById("dish-empty-state");

const cuisines = [...new Set(dishes.map((dish) => dish.cuisine))];

cuisines.forEach((cuisine) => {
  const option = document.createElement("option");
  option.value = cuisine;
  option.textContent = cuisine;
  cuisineFilter.append(option);
});

function renderDishes() {
  const searchText = searchInput.value.trim().toLowerCase();
  const selectedCuisine = cuisineFilter.value;

  const matches = dishes.filter((dish) => {
    const matchesText =
      dish.name.toLowerCase().includes(searchText) ||
      dish.cuisine.toLowerCase().includes(searchText);

    const matchesCuisine =
      selectedCuisine === "all" || dish.cuisine === selectedCuisine;

    return matchesText && matchesCuisine;
  });

  dishGrid.replaceChildren();
  resultCount.textContent = `${matches.length} dish${matches.length === 1 ? "" : "es"} found`;
  emptyState.hidden = matches.length > 0;

  matches.forEach((dish) => {
    const card = document.createElement("article");
    card.className = "dish-card";

    const name = document.createElement("h3");
    name.textContent = dish.name;

    const details = document.createElement("p");
    details.textContent = `${dish.cuisine} · ${dish.restaurant}`;

    const price = document.createElement("p");
    price.textContent = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(dish.price);

    const customizeButton = document.createElement("button");
    customizeButton.type = "button";
    customizeButton.textContent = "Customize";
    customizeButton.dataset.dishName = dish.name;

    card.append(name, details, price, customizeButton);
    dishGrid.append(card);
  });
}

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  renderDishes();
});

searchInput.addEventListener("input", renderDishes);
cuisineFilter.addEventListener("change", renderDishes);

renderDishes();

const customizeDialog = document.getElementById("customize-dialog");
const customizeForm = document.getElementById("customize-form");
const cartDialog = document.getElementById("cart-dialog");
const cartItemsElement = document.getElementById("cart-items");
const cartCountElement = document.getElementById("cart-count");

let selectedDish = null;

function formatPrice(amount) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);
}

function getCart() {
  try {
    const cart = JSON.parse(localStorage.getItem("platefull_cart") || "[]");
    return Array.isArray(cart) ? cart : [];
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem("platefull_cart", JSON.stringify(cart));
}

function getDishAnalytics() {
  try {
    const analytics = JSON.parse(
      localStorage.getItem("platefull_dish_analytics") || "{}",
    );
    return analytics && typeof analytics === "object" ? analytics : {};
  } catch {
    return {};
  }
}

function updateDishAnalytics(dishName, update) {
  const analytics = getDishAnalytics();
  const current = analytics[dishName] || {
    views: 0,
    saves: 0,
    reviews: 0,
    recentViews: 0,
    previousViews: 0,
  };
  analytics[dishName] = { ...current, ...update(current) };
  localStorage.setItem("platefull_dish_analytics", JSON.stringify(analytics));
}

function updateCustomizePrice() {
  if (!selectedDish) return;

  const portion = customizeForm.querySelector('input[name="portion"]:checked');
  const toppings = [
    ...customizeForm.querySelectorAll('input[name="topping"]:checked'),
  ];

  const extraPrice =
    Number(portion.dataset.extra) +
    toppings.reduce(
      (total, topping) => total + Number(topping.dataset.extra),
      0,
    );

  document.getElementById("customize-price").textContent = formatPrice(
    selectedDish.price + extraPrice,
  );
}

function renderCart() {
  const cart = getCart();
  cartItemsElement.replaceChildren();

  document.getElementById("cart-empty-state").hidden = cart.length > 0;
  cartCountElement.textContent = cart.length;

  cart.forEach((item) => {
    const row = document.createElement("article");
    row.className = "cart-item";

    const description = document.createElement("p");
    const toppingText = item.toppings.length
      ? `, ${item.toppings.join(", ")}`
      : "";
    description.textContent = `${item.name} — ${item.portion}${toppingText}`;

    const instructions = document.createElement("p");
    instructions.textContent = item.instructions
      ? `Instructions: ${item.instructions}`
      : "No special instructions";

    const price = document.createElement("strong");
    price.textContent = formatPrice(item.price);

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.textContent = "Remove";
    removeButton.dataset.removeCartItem = item.id;

    row.append(description, instructions, price, removeButton);
    cartItemsElement.append(row);
  });

  const total = cart.reduce((sum, item) => sum + item.price, 0);
  document.getElementById("cart-total").textContent = formatPrice(total);
}

document.getElementById("dish-grid").addEventListener("click", (event) => {
  const button = event.target.closest("[data-dish-name]");
  if (!button) return;

  selectedDish = dishes.find((dish) => dish.name === button.dataset.dishName);
  if (!selectedDish) return;
  updateDishAnalytics(selectedDish.name, (current) => ({
    views: current.views + 1,
    recentViews: current.recentViews + 1,
  }));

  customizeForm.reset();
  document.getElementById("customize-dish-name").textContent =
    `${selectedDish.name} — ${formatPrice(selectedDish.price)}`;

  updateCustomizePrice();
  customizeDialog.showModal();
});

customizeForm.addEventListener("change", updateCustomizePrice);

customizeForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!selectedDish) return;

  const portion = customizeForm.querySelector('input[name="portion"]:checked');
  const toppings = [
    ...customizeForm.querySelectorAll('input[name="topping"]:checked'),
  ];

  const extraPrice =
    Number(portion.dataset.extra) +
    toppings.reduce(
      (total, topping) => total + Number(topping.dataset.extra),
      0,
    );

  const cart = getCart();
  cart.push({
    id: crypto.randomUUID(),
    name: selectedDish.name,
    portion: portion.value,
    toppings: toppings.map((topping) => topping.value),
    instructions: document.getElementById("special-instructions").value.trim(),
    price: selectedDish.price + extraPrice,
  });

  saveCart(cart);
  updateDishAnalytics(selectedDish.name, (current) => ({
    saves: current.saves + 1,
  }));
  renderCart();
  customizeDialog.close();
});

document.getElementById("open-cart-button").addEventListener("click", () => {
  renderCart();
  cartDialog.showModal();
});

document.getElementById("close-cart").addEventListener("click", () => {
  cartDialog.close();
});

document.getElementById("cancel-customize").addEventListener("click", () => {
  customizeDialog.close();
});

cartItemsElement.addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove-cart-item]");
  if (!button) return;

  const updatedCart = getCart().filter(
    (item) => item.id !== button.dataset.removeCartItem,
  );
  saveCart(updatedCart);
  renderCart();
});

renderCart();

const orderDialog = document.getElementById("order-dialog");
const orderStatuses = [
  "confirmed",
  "preparing",
  "prepared",
  "out for delivery",
  "delivered",
];

function getCurrentOrder() {
  try {
    return JSON.parse(
      localStorage.getItem("platefull_current_order") || "null",
    );
  } catch {
    return null;
  }
}

function saveCurrentOrder(order) {
  localStorage.setItem("platefull_current_order", JSON.stringify(order));
}

function renderOrder() {
  const order = getCurrentOrder();
  const noOrderMessage = document.getElementById("no-order-message");
  const orderNumber = document.getElementById("order-number");
  const orderStatus = document.getElementById("order-status");
  const statusList = document.getElementById("order-status-list");
  const completeMessage = document.getElementById("order-complete");
  const advanceButton = document.getElementById("advance-order-status");

  noOrderMessage.hidden = Boolean(order);
  statusList.hidden = !order;
  completeMessage.hidden = !order || !order.complete;
  advanceButton.hidden = !order || order.complete;

  if (!order) {
    orderNumber.textContent = "";
    orderStatus.textContent = "";
    return;
  }

  orderNumber.textContent = `Order #${order.id.slice(0, 8)}`;
  orderStatus.textContent = `Current status: ${order.status.replace(/\b\w/g, (letter) => letter.toUpperCase())}`;

  const currentIndex = orderStatuses.indexOf(order.status);

  statusList.querySelectorAll("li[data-status]").forEach((item, index) => {
    item.classList.toggle("is-complete", index < currentIndex);
    item.classList.toggle("is-current", index === currentIndex);

    if (index === currentIndex) {
      item.setAttribute("aria-current", "step");
    } else {
      item.removeAttribute("aria-current");
    }
  });
}

document.getElementById("place-order-button").addEventListener("click", () => {
  const cart = getCart();

  if (cart.length === 0) {
    alert("Your cart is empty.");
    return;
  }

  const order = {
    id: crypto.randomUUID(),
    items: cart,
    total: cart.reduce((sum, item) => sum + item.price, 0),
    status: "confirmed",
    complete: false,
  };

  saveCurrentOrder(order);
  saveCart([]);
  renderCart();
  cartDialog.close();
  renderOrder();
  orderDialog.showModal();
});

document.getElementById("track-order-button").addEventListener("click", () => {
  renderOrder();
  orderDialog.showModal();
});

document
  .getElementById("advance-order-status")
  .addEventListener("click", () => {
    const order = getCurrentOrder();
    if (!order) return;

    const currentIndex = orderStatuses.indexOf(order.status);
    const nextStatus = orderStatuses[currentIndex + 1];
    if (!nextStatus) return;

    order.status = nextStatus;
    order.complete = nextStatus === "delivered";

    saveCurrentOrder(order);
    renderOrder();
  });

document.getElementById("close-order-dialog").addEventListener("click", () => {
  orderDialog.close();
});
