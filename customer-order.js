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
    price.textContent = formatPrice(dish.price);

    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Customize";
    button.dataset.dishName = dish.name;

    card.append(name, details, price, button);
    dishGrid.append(card);
  });
}

[...new Set(dishes.map((dish) => dish.cuisine))].forEach((cuisine) => {
  const option = document.createElement("option");
  option.value = cuisine;
  option.textContent = cuisine;
  cuisineFilter.append(option);
});

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  renderDishes();
});
searchInput.addEventListener("input", renderDishes);
cuisineFilter.addEventListener("change", renderDishes);

function updateCustomizePrice() {
  if (!selectedDish) return;

  const portion = customizeForm.querySelector('input[name="portion"]:checked');
  const toppings = [
    ...customizeForm.querySelectorAll('input[name="topping"]:checked'),
  ];
  const extras =
    Number(portion.dataset.extra) +
    toppings.reduce((sum, topping) => sum + Number(topping.dataset.extra), 0);

  document.getElementById("customize-price").textContent = formatPrice(
    selectedDish.price + extras,
  );
}

dishGrid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-dish-name]");
  if (!button) return;

  selectedDish = dishes.find((dish) => dish.name === button.dataset.dishName);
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
  const extras =
    Number(portion.dataset.extra) +
    toppings.reduce((sum, topping) => sum + Number(topping.dataset.extra), 0);

  const cart = getCart();
  cart.push({
    id: crypto.randomUUID(),
    name: selectedDish.name,
    portion: portion.value,
    toppings: toppings.map((topping) => topping.value),
    instructions: document.getElementById("special-instructions").value.trim(),
    price: selectedDish.price + extras,
  });

  saveCart(cart);
  renderCart();
  customizeDialog.close();
});

function renderCart() {
  const cart = getCart();
  cartItemsElement.replaceChildren();
  document.getElementById("cart-empty-state").hidden = cart.length > 0;
  cartCountElement.textContent = cart.length;

  cart.forEach((item) => {
    const row = document.createElement("article");
    row.className = "cart-item";

    const description = document.createElement("p");
    description.textContent =
      `${item.name} — ${item.portion}` +
      (item.toppings.length ? `, ${item.toppings.join(", ")}` : "");

    const instructions = document.createElement("p");
    instructions.textContent = item.instructions
      ? `Instructions: ${item.instructions}`
      : "No special instructions";

    const price = document.createElement("strong");
    price.textContent = formatPrice(item.price);

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.textContent = "Remove";
    removeButton.dataset.removeId = item.id;

    row.append(description, instructions, price, removeButton);
    cartItemsElement.append(row);
  });

  document.getElementById("cart-total").textContent = formatPrice(
    cart.reduce((sum, item) => sum + item.price, 0),
  );
}

cartItemsElement.addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove-id]");
  if (!button) return;

  saveCart(getCart().filter((item) => item.id !== button.dataset.removeId));
  renderCart();
});

document.getElementById("open-cart-button").addEventListener("click", () => {
  renderCart();
  cartDialog.showModal();
});
document
  .getElementById("close-cart")
  .addEventListener("click", () => cartDialog.close());
document
  .getElementById("cancel-customize")
  .addEventListener("click", () => customizeDialog.close());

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

  localStorage.setItem("platefull_current_order", JSON.stringify(order));
  saveCart([]);
  window.location.href = "deliver-orders.html";
});

renderDishes();
renderCart();
