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

    card.append(name, details, price);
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
