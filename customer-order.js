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
  renderCart();

  window.location.href = "deliver-orders.html";
});
