/* =====================================================================
   PlateFull - Ratings & Reviews (Mahdiya)
   ---------------------------------------------------------------------
   Loaded on every page, after that page's own script:
     00-home.html          "Popular Near You" cards open a dish's reviews
     customer-order.html   each dish shows its rating + a Reviews button
     deliver-orders.html   at "Delivered" the customer is asked to review

   User stories covered:
   R1  Rate and review a dish after delivery (stars required, comment
       optional, 500 characters max)
   R2  Add up to 3 photos to a review (JPG or PNG, 10 MB max each)
   R3  Verified reviews only: a customer can review a dish only if it was
       in their delivered order, and only once per order

   Everything is saved in this browser's localStorage, like the rest of
   the prototype:  platefull_reviews  (all reviews)
                   platefull_dish_catalog  (dish name -> restaurant)
   ===================================================================== */

// crypto.randomUUID only exists on secure (https / localhost / file) pages
// in newer browsers. The cart and orders depend on it, so without it
// "Add to cart" and "Place order" silently fail. Simple fallback:
if (typeof crypto !== "undefined" && typeof crypto.randomUUID !== "function") {
  crypto.randomUUID = () =>
    "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
      (Number(c) ^ (Math.random() * 16) >> (Number(c) / 4)).toString(16),
    );
}

(() => {
  const REVIEWS_KEY = "platefull_reviews";
  const CATALOG_KEY = "platefull_dish_catalog";
  const ORDER_KEY = "platefull_current_order";
  const MAX_COMMENT = 500;
  const MAX_PHOTOS = 3;
  const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
  const RATING_WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

  /* ---------- saved data ---------- */

  function readJSON(key, fallback) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "null");
      return value ?? fallback;
    } catch {
      return fallback;
    }
  }

  function storageWorks() {
    try {
      localStorage.setItem("platefull_test", "1");
      localStorage.removeItem("platefull_test");
      return true;
    } catch {
      return false;
    }
  }

  const getReviews = () => {
    const reviews = readJSON(REVIEWS_KEY, []);
    return Array.isArray(reviews) ? reviews : [];
  };
  const saveReviews = (reviews) => localStorage.setItem(REVIEWS_KEY, JSON.stringify(reviews));
  const getOrder = () => readJSON(ORDER_KEY, null);
  const saveOrder = (order) => localStorage.setItem(ORDER_KEY, JSON.stringify(order));

  // Remembers which restaurant each dish comes from, so the delivery page
  // (which doesn't have the dish list) can show restaurant names too
  function rememberDishes(list) {
    try {
      const catalog = readJSON(CATALOG_KEY, {});
      list.forEach(({ name, restaurant }) => {
        if (name) catalog[name] = restaurant || catalog[name] || "";
      });
      localStorage.setItem(CATALOG_KEY, JSON.stringify(catalog));
    } catch {
      /* storage unavailable: names just show without a restaurant */
    }
  }
  const restaurantFor = (dishName) => readJSON(CATALOG_KEY, {})[dishName] || "";

  function reviewsForDish(dishName) {
    return getReviews()
      .filter((review) => review.dishName === dishName && !review.hidden)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  // Sample ratings each dish starts with (the same numbers the home page's
  // "Popular Near You" cards were written with). New reviews are added on
  // top of these, so the average recalculates when someone rates a dish.
  const STARTING_RATINGS = {
    "Margherita Pizza": { average: 4.9, count: 10 },
    "Tiramisu": { average: 4.75, count: 12 },
    "Spicy Tuna Roll": { average: 4.5, count: 6 },
    "Tonkotsu Ramen": { average: 4.5, count: 10 },
    "Carne Asada Tacos": { average: 4.5, count: 12 },
    "Lamb Biryani": { average: 4.31, count: 16 },
  };

  // average + count include the starting ratings; written = reviews customers posted here
  function ratingSummary(dishName) {
    const reviews = reviewsForDish(dishName);
    const start = STARTING_RATINGS[dishName] || { average: 0, count: 0 };
    const count = start.count + reviews.length;
    const total = start.average * start.count + reviews.reduce((sum, review) => sum + review.rating, 0);
    return { count, average: count ? total / count : 0, written: reviews.length };
  }

  /* ---------- dish photos (imageFolder/dishes/, see imageFolder/CREDITS.md) ---------- */

  const FALLBACK_PHOTO = "imageFolder/hunger_plate.jpg";
  const dishPhoto = (dishName) =>
    `imageFolder/dishes/${dishName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.jpg`;

  // Shows the dish's photo, or the plate placeholder if that file isn't there yet
  function setDishPhoto(image, dishName) {
    image.addEventListener("error", () => {
      if (!image.src.endsWith(FALLBACK_PHOTO)) image.src = FALLBACK_PHOTO;
    });
    image.src = dishPhoto(dishName);
  }

  const starText = (rating) => "★".repeat(Math.round(rating)) + "☆".repeat(5 - Math.round(rating));

  function reviewerName() {
    const session = readJSON("platefull_session", null);
    return session && session.name ? session.name : "PlateFull customer";
  }

  /* ---------- verified-review rules (R3) ---------- */

  function deliveredDishNames(order) {
    if (!order || order.status !== "delivered" || !Array.isArray(order.items)) return [];
    return [...new Set(order.items.map((item) => item.name))];
  }

  const hasReviewed = (orderId, dishName) =>
    getReviews().some((review) => review.orderId === orderId && review.dishName === dishName);

  function canReview(orderId, dishName) {
    const order = getOrder();
    return Boolean(
      order &&
        order.id === orderId &&
        deliveredDishNames(order).includes(dishName) &&
        !hasReviewed(orderId, dishName),
    );
  }

  /* ---------- popups (added to every page) ---------- */

  document.body.insertAdjacentHTML(
    "beforeend",
    `
    <dialog id="review-prompt-dialog" class="review-dialog" aria-labelledby="review-prompt-title">
      <div class="auth-dialog-header">
        <div>
          <p class="auth-eyebrow">Order delivered</p>
          <h2 id="review-prompt-title">How was your order?</h2>
        </div>
        <button type="button" class="auth-close" data-close-dialog aria-label="Close">&times;</button>
      </div>
      <p class="review-muted">Rate each dish so other diners know what's worth ordering.</p>
      <ul id="review-prompt-list" class="review-prompt-list"></ul>
      <div class="review-prompt-actions">
        <button type="button" class="secondary-button" id="review-prompt-later">Maybe later</button>
      </div>
      <p class="review-note">Only customers who received a dish can review it.</p>
    </dialog>

    <dialog id="write-review-dialog" class="review-dialog" aria-labelledby="write-review-title">
      <div class="auth-dialog-header">
        <div>
          <p class="auth-eyebrow">Rate your order</p>
          <h2 id="write-review-title">How was your dish?</h2>
        </div>
        <button type="button" class="auth-close" data-close-dialog aria-label="Close">&times;</button>
      </div>
      <p class="review-dish-line">
        <span id="write-review-dish" class="review-muted"></span>
        <span class="verified-badge">&#10003; Verified order</span>
      </p>
      <form id="write-review-form" novalidate>
        <fieldset class="star-picker">
          <legend>Your rating <span class="required-mark">*</span></legend>
          <div id="star-buttons" class="star-buttons"></div>
          <p id="star-label" class="review-muted">Tap a star to rate (required)</p>
        </fieldset>
        <div class="form-field">
          <label for="review-comment">Your review <span class="optional">(optional)</span></label>
          <textarea id="review-comment" rows="4" maxlength="500" placeholder="What did you like? Would you order it again?"></textarea>
          <p id="review-count" class="password-help review-count">0 / 500</p>
        </div>
        <div class="form-field">
          <span class="field-label">Add photos <span class="optional">(optional)</span></span>
          <div class="review-photo-row">
            <div id="review-photo-previews" class="review-photo-previews"></div>
            <input id="review-photos" class="visually-hidden" type="file" accept="image/jpeg,image/png" multiple />
            <label for="review-photos" id="review-photo-label" class="review-add-photo"><span aria-hidden="true">+</span> Add photo</label>
          </div>
          <p class="password-help">Up to 3 photos &middot; JPG or PNG &middot; 10 MB max each</p>
        </div>
        <p class="auth-error" id="review-error" role="alert" hidden></p>
        <div class="form-actions">
          <button type="button" class="secondary-button" id="cancel-review">Cancel</button>
          <button type="submit" class="auth-submit">Submit review</button>
        </div>
      </form>
    </dialog>

    <dialog id="dish-reviews-dialog" class="review-dialog review-dialog-wide" aria-labelledby="dish-reviews-title">
      <div class="auth-dialog-header">
        <div>
          <p class="auth-eyebrow" id="dish-reviews-restaurant">Reviews</p>
          <h2 id="dish-reviews-title">Dish</h2>
        </div>
        <button type="button" class="auth-close" data-close-dialog aria-label="Close">&times;</button>
      </div>
      <img id="dish-reviews-photo" class="dish-reviews-photo" alt="" />
      <p id="dish-reviews-summary" class="review-summary"></p>
      <div id="dish-reviews-list" class="dish-reviews-list"></div>
      <button type="button" class="auth-submit dish-reviews-order" id="dish-reviews-order">Order this dish</button>
    </dialog>

    <div id="review-toast" class="review-toast" role="status" hidden></div>
    `,
  );

  const $ = (id) => document.getElementById(id);
  const promptDialog = $("review-prompt-dialog");
  const writeDialog = $("write-review-dialog");
  const reviewsDialog = $("dish-reviews-dialog");
  const reviewForm = $("write-review-form");
  const reviewError = $("review-error");
  const photosInput = $("review-photos");

  document.querySelectorAll("[data-close-dialog]").forEach((button) =>
    button.addEventListener("click", () => button.closest("dialog").close()),
  );

  /* ---------- toast message ---------- */

  let toastTimer = null;
  function showToast(message, actionLabel, action) {
    const toast = $("review-toast");
    toast.replaceChildren();
    const text = document.createElement("span");
    text.textContent = message;
    toast.append(text);
    if (actionLabel) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = actionLabel;
      button.addEventListener("click", () => {
        toast.hidden = true;
        action();
      });
      toast.append(button);
    }
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast.hidden = true), 6000);
  }

  /* ---------- R1: prompt after delivery ---------- */

  function openReviewPrompt() {
    const order = getOrder();
    const names = deliveredDishNames(order);
    if (names.length === 0) return;

    const list = $("review-prompt-list");
    list.replaceChildren();
    names.forEach((name) => {
      const item = document.createElement("li");
      item.className = "review-prompt-item";
      const thumb = document.createElement("img");
      thumb.className = "review-thumb";
      thumb.alt = "";
      setDishPhoto(thumb, name);
      const text = document.createElement("div");
      text.className = "review-prompt-text";
      const title = document.createElement("strong");
      title.textContent = name;
      const restaurant = document.createElement("span");
      restaurant.textContent = restaurantFor(name);
      text.append(title, restaurant);
      item.append(thumb, text);

      if (hasReviewed(order.id, name)) {
        const done = document.createElement("span");
        done.className = "verified-badge";
        done.textContent = "✓ Reviewed";
        item.append(done);
      } else {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "auth-submit review-small-button";
        button.textContent = "Write review";
        button.addEventListener("click", () => {
          promptDialog.close();
          openWriteReview(name);
        });
        item.append(button);
      }
      list.append(item);
    });

    const allDone = names.every((name) => hasReviewed(order.id, name));
    $("review-prompt-title").textContent = allDone ? "Thanks for your reviews!" : "How was your order?";
    $("review-prompt-later").textContent = allDone ? "Done" : "Maybe later";
    if (!promptDialog.open) promptDialog.showModal();
  }

  $("review-prompt-later").addEventListener("click", () => promptDialog.close());

  /* ---------- R1 + R2: write a review ---------- */

  let draft = { orderId: null, dishName: "", restaurant: "", rating: 0, photos: [] };

  function renderStars() {
    document.querySelectorAll("#star-buttons .star-button").forEach((button) => {
      const value = Number(button.dataset.value);
      button.classList.toggle("is-on", value <= draft.rating);
      button.setAttribute("aria-pressed", String(value === draft.rating));
    });
    $("star-label").textContent = draft.rating
      ? `${draft.rating} of 5 · ${RATING_WORDS[draft.rating]}`
      : "Tap a star to rate (required)";
  }

  for (let value = 1; value <= 5; value++) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "star-button";
    button.dataset.value = value;
    button.textContent = "★";
    button.setAttribute("aria-label", `${value} star${value === 1 ? "" : "s"}`);
    button.addEventListener("click", () => {
      draft.rating = value;
      reviewError.hidden = true;
      renderStars();
    });
    $("star-buttons").append(button);
  }

  const updateCount = () => ($("review-count").textContent = `${$("review-comment").value.length} / ${MAX_COMMENT}`);
  $("review-comment").addEventListener("input", updateCount);

  function renderPhotoPreviews() {
    const box = $("review-photo-previews");
    box.replaceChildren();
    draft.photos.forEach((photo, index) => {
      const wrap = document.createElement("div");
      wrap.className = "review-photo";
      const image = document.createElement("img");
      image.src = photo;
      image.alt = `Review photo ${index + 1}`;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "review-photo-remove";
      remove.setAttribute("aria-label", `Remove photo ${index + 1}`);
      remove.textContent = "×";
      remove.addEventListener("click", () => {
        draft.photos.splice(index, 1);
        renderPhotoPreviews();
      });
      wrap.append(image, remove);
      box.append(wrap);
    });
    const full = draft.photos.length >= MAX_PHOTOS;
    photosInput.disabled = full;
    $("review-photo-label").classList.toggle("is-disabled", full);
  }

  // Shrinks a photo so it fits in browser storage
  function resizePhoto(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        try {
          const scale = Math.min(1, 800 / Math.max(image.naturalWidth, image.naturalHeight));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
          canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
          canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.75));
        } catch (error) {
          reject(error);
        } finally {
          URL.revokeObjectURL(url);
        }
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Could not read that photo."));
      };
      image.src = url;
    });
  }

  function showReviewError(message) {
    reviewError.textContent = message;
    reviewError.hidden = false;
  }

  photosInput.addEventListener("change", async () => {
    reviewError.hidden = true;
    const files = [...photosInput.files];
    photosInput.value = "";
    for (const file of files) {
      if (draft.photos.length >= MAX_PHOTOS) {
        showReviewError(`You can add up to ${MAX_PHOTOS} photos.`);
        break;
      }
      if (!["image/jpeg", "image/png"].includes(file.type)) {
        showReviewError(`"${file.name}" isn't a JPG or PNG photo.`);
        continue;
      }
      if (file.size > MAX_PHOTO_BYTES) {
        showReviewError(`"${file.name}" is over 10 MB.`);
        continue;
      }
      try {
        draft.photos.push(await resizePhoto(file));
      } catch (error) {
        showReviewError(error.message);
      }
    }
    renderPhotoPreviews();
  });

  function openWriteReview(dishName) {
    const order = getOrder();
    if (!order || !canReview(order.id, dishName)) return;
    draft = { orderId: order.id, dishName, restaurant: restaurantFor(dishName), rating: 0, photos: [] };
    reviewForm.reset();
    reviewError.hidden = true;
    $("write-review-title").textContent = `How was the ${dishName}?`;
    $("write-review-dish").textContent = [draft.restaurant, "Delivered"].filter(Boolean).join(" · ");
    renderStars();
    renderPhotoPreviews();
    updateCount();
    writeDialog.showModal();
  }

  reviewForm.addEventListener("submit", (event) => {
    event.preventDefault();
    reviewError.hidden = true;
    const comment = $("review-comment").value.trim();

    if (!draft.rating) return showReviewError("Please choose a star rating before submitting.");
    if (comment.length > MAX_COMMENT) return showReviewError(`Please shorten your comment to ${MAX_COMMENT} characters.`);
    if (!canReview(draft.orderId, draft.dishName)) {
      return showReviewError("You can only review dishes from your delivered order, once per order.");
    }

    const reviews = getReviews();
    reviews.push({
      id: crypto.randomUUID(),
      orderId: draft.orderId,
      dishName: draft.dishName,
      restaurant: draft.restaurant,
      rating: draft.rating,
      comment,
      photos: draft.photos,
      reviewer: reviewerName(),
      verified: true,
      createdAt: new Date().toISOString(),
    });
    try {
      saveReviews(reviews);
    } catch {
      return showReviewError("Your review couldn't be saved. Browser storage may be full, so try fewer photos.");
    }
    writeDialog.close();

    // Every dish in the order reviewed: thank them and go back to the home page
    const order = getOrder();
    const allReviewed = deliveredDishNames(order).every((name) => hasReviewed(order.id, name));
    if (allReviewed) {
      showToast("Thanks for reviewing your order! Taking you to the home page…");
      setTimeout(() => (location.href = "00-home.html"), 2500);
      return;
    }
    showToast(`Thanks! Your review of the ${draft.dishName} is posted.`);
    openReviewPrompt();
  });

  $("cancel-review").addEventListener("click", () => {
    writeDialog.close();
    openReviewPrompt();
  });

  /* ---------- R3: see a dish's verified reviews ---------- */

  let reviewsDish = "";

  function openDishReviews(dishName, restaurant) {
    reviewsDish = dishName;
    const reviews = reviewsForDish(dishName);
    const { count, average, written } = ratingSummary(dishName);

    $("dish-reviews-restaurant").textContent = restaurant || restaurantFor(dishName) || "Reviews";
    $("dish-reviews-title").textContent = dishName;
    setDishPhoto($("dish-reviews-photo"), dishName);
    $("dish-reviews-photo").alt = dishName;
    $("dish-reviews-summary").replaceChildren();
    if (count) {
      const stars = document.createElement("span");
      stars.className = "review-stars";
      stars.textContent = starText(average);
      $("dish-reviews-summary").append(`${average.toFixed(1)} `, stars, ` · ${count} rating${count === 1 ? "" : "s"}`);
    } else {
      $("dish-reviews-summary").textContent = "No ratings yet";
    }

    const list = $("dish-reviews-list");
    list.replaceChildren();
    if (written === 0) {
      const empty = document.createElement("p");
      empty.className = "review-muted";
      empty.textContent = "No written reviews yet. Order this dish to be the first to review it.";
      list.append(empty);
    }

    reviews.forEach((review) => {
      const card = document.createElement("article");
      card.className = "review-card";

      const head = document.createElement("div");
      head.className = "review-card-head";
      const avatar = document.createElement("span");
      avatar.className = "review-avatar";
      avatar.setAttribute("aria-hidden", "true");
      avatar.textContent = review.reviewer.charAt(0).toUpperCase();
      const who = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = review.reviewer;
      const date = document.createElement("span");
      date.textContent = new Date(review.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      who.append(name, date);
      const badge = document.createElement("span");
      badge.className = "verified-badge";
      badge.textContent = "✓ Verified order";
      head.append(avatar, who, badge);

      const stars = document.createElement("p");
      stars.className = "review-stars";
      stars.textContent = starText(review.rating);
      stars.setAttribute("aria-label", `${review.rating} out of 5 stars`);
      card.append(head, stars);

      if (review.comment) {
        const comment = document.createElement("p");
        comment.className = "review-comment";
        comment.textContent = review.comment;
        card.append(comment);
      }
      if (review.photos.length) {
        const photos = document.createElement("div");
        photos.className = "review-card-photos";
        review.photos.forEach((src, index) => {
          const image = document.createElement("img");
          image.src = src;
          image.alt = `Photo ${index + 1} from ${review.reviewer}'s review`;
          photos.append(image);
        });
        card.append(photos);
      }
      list.append(card);
    });

    reviewsDialog.showModal();
  }

  /* =====================================================================
     Page: customer-order.html (search, customize, cart)
     ===================================================================== */

  const dishGrid = document.getElementById("dish-grid");
  if (dishGrid) {
    if (typeof dishes !== "undefined") rememberDishes(dishes);

    // Steps to follow, under "Search dishes"
    const steps = document.createElement("p");
    steps.className = "demo-steps";
    steps.textContent = "Try it: Customize a dish → Add to cart → Cart → Place order → on the tracking page, Simulate next status until Delivered → rate your dishes.";
    document.querySelector("#dish-search h2").after(steps);

    if (!storageWorks()) {
      const warning = document.createElement("p");
      warning.className = "auth-error";
      warning.setAttribute("role", "alert");
      warning.textContent = "This browser is blocking saved data for this page, so the cart and reviews can't work. Open the site directly in Chrome, Edge or Safari (not inside a file preview).";
      steps.after(warning);
    }

    // Rating + Reviews button on each dish card
    function addRatingsToDishCards() {
      dishGrid.querySelectorAll(".dish-card").forEach((card) => {
        if (card.dataset.reviewsAdded) return;
        card.dataset.reviewsAdded = "true";
        const customize = card.querySelector("[data-dish-name]");
        if (!customize) return;
        const dishName = customize.dataset.dishName;
        const { count, average } = ratingSummary(dishName);

        const rating = document.createElement("div");
        rating.className = "dish-rating";
        if (count) {
          const stars = document.createElement("span");
          stars.className = "review-stars";
          stars.setAttribute("aria-hidden", "true");
          stars.textContent = starText(average);
          rating.append(stars, ` ${average.toFixed(1)} (${count})`);
        } else {
          rating.textContent = "No ratings yet";
        }

        const photo = document.createElement("img");
        photo.className = "dish-card-photo";
        photo.alt = dishName;
        setDishPhoto(photo, dishName);
        card.prepend(photo);

        const reviewsButton = document.createElement("button");
        reviewsButton.type = "button";
        reviewsButton.className = "reviews-button";
        reviewsButton.textContent = "Reviews";
        reviewsButton.addEventListener("click", () => openDishReviews(dishName));

        const buttons = document.createElement("div");
        buttons.className = "dish-card-buttons";
        customize.replaceWith(buttons);
        buttons.append(customize, reviewsButton);
        card.insertBefore(rating, buttons);
      });
    }
    new MutationObserver(addRatingsToDishCards).observe(dishGrid, { childList: true });
    addRatingsToDishCards();

    // Opens the customize popup for a dish (used by "Order this dish")
    function startOrdering(dishName) {
      document.getElementById("dish-search-input").value = "";
      document.getElementById("cuisine-filter").value = "all";
      if (typeof renderDishes === "function") renderDishes();
      const button = dishGrid.querySelector(`[data-dish-name="${CSS.escape(dishName)}"]`);
      if (button) {
        button.click();
      } else {
        showToast(`${dishName} isn't on the order menu yet. Here are the dishes you can order.`);
      }
    }
    $("dish-reviews-order").addEventListener("click", () => {
      reviewsDialog.close();
      startOrdering(reviewsDish);
    });

    // Coming from the home page: customer-order.html?dish=Tiramisu
    const wanted = new URLSearchParams(location.search).get("dish");
    if (wanted) startOrdering(wanted);

    // Confirm "Add to cart" worked (it used to close with no feedback)
    let cartCountBefore = 0;
    dishGrid.addEventListener("click", (event) => {
      if (event.target.closest("[data-dish-name]") && typeof getCart === "function") cartCountBefore = getCart().length;
    });
    const customizeForm = document.getElementById("customize-form");
    if (customizeForm && typeof getCart === "function") {
      customizeForm.addEventListener("submit", () => {
        if (getCart().length > cartCountBefore) {
          showToast(`Added ${selectedDish.name} to your cart.`, "View cart", () => document.getElementById("open-cart-button").click());
        } else {
          showToast("That dish couldn't be added to the cart in this browser. Try Chrome or Edge.");
        }
      });
    }
  }

  /* =====================================================================
     Page: deliver-orders.html (order tracking)
     ===================================================================== */

  const advanceButton = document.getElementById("advance-order-status");
  if (advanceButton && document.getElementById("order-status-list")) {
    // Explain the demo button
    const hint = document.createElement("p");
    hint.className = "password-help demo-hint";
    hint.textContent = "Demo: there's no real restaurant or driver yet, so click this to move the order along. At Delivered you'll be asked to rate your dishes.";
    advanceButton.after(hint);

    // "Rate your order" button once delivered
    const rateButton = document.createElement("button");
    rateButton.type = "button";
    rateButton.id = "rate-order-button";
    rateButton.className = "auth-submit";
    rateButton.textContent = "Rate your order";
    document.getElementById("order-complete").after(rateButton);
    rateButton.addEventListener("click", openReviewPrompt);

    // "Order something" link when there's no order yet
    const noOrder = document.getElementById("no-order-message");
    const orderLink = document.createElement("a");
    orderLink.href = "customer-order.html";
    orderLink.className = "auth-submit order-link";
    orderLink.textContent = "Start ordering";
    noOrder.after(orderLink);

    function refreshTrackingExtras() {
      const order = getOrder();
      rateButton.hidden = deliveredDishNames(order).length === 0;
      hint.hidden = advanceButton.hidden;
      orderLink.hidden = Boolean(order);
    }

    // Runs after deliver-orders.js's own click handler
    advanceButton.addEventListener("click", () => {
      refreshTrackingExtras();
      const order = getOrder();
      if (order && order.status === "delivered" && !order.reviewPrompted) {
        order.reviewPrompted = true;
        saveOrder(order);
        openReviewPrompt();
      }
    });
    refreshTrackingExtras();
  }

  /* =====================================================================
     Page: 00-home.html ("Popular Near You")
     ===================================================================== */

  const featuredLinks = document.querySelectorAll(".featured li a");
  if (featuredLinks.length) {
    const cardInfo = [...featuredLinks].map((link) => ({
      link,
      name: link.querySelector("h3").textContent.trim(),
      restaurant: link.querySelector("p").textContent.trim(),
    }));
    rememberDishes(cardInfo);

    // Each card shows its dish's photo and its rating recalculated with new reviews
    cardInfo.forEach(({ link, name }) => {
      const image = link.querySelector("img");
      if (image) setDishPhoto(image, name);
      const stars = link.querySelector("div span:first-child");
      const label = link.querySelector("div span:last-child");
      const { count, average } = ratingSummary(name);
      if (stars && label && count) {
        stars.style.setProperty("--rating", average.toFixed(2));
        stars.setAttribute("aria-label", `${average.toFixed(1)} out of 5 stars`);
        label.textContent = `${average.toFixed(1)} (${count})`;
      }
    });

    // Cards used to link to "#" (jump to top). Now they open the dish's reviews.
    cardInfo.forEach(({ link, name, restaurant }) => {
      link.addEventListener("click", (event) => {
        event.preventDefault();
        openDishReviews(name, restaurant);
      });
    });

    $("dish-reviews-order").addEventListener("click", () => {
      location.href = `customer-order.html?dish=${encodeURIComponent(reviewsDish)}`;
    });
  } else if (!dishGrid) {
    // Pages without a dish list can't order from the reviews popup
    $("dish-reviews-order").hidden = true;
  }
})();
