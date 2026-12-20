import { supabase } from "./supabase.js";

// =====================================
// I DENIM BRAND - PRODUCT INVENTORY
// =====================================

// =====================================
// LOAD PRODUCTS
// =====================================

let products = [];

async function loadProductsFromSupabase() {
    const { data, error } = await supabase
        .from("products")
        .select("*")
        .not("created_by", "is", null)
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Supabase product loading error:", error.message);
        return;
    }

    const onlineProducts = (data || []).map(product => ({
        ...product,
        id: -Number(product.id),
        sizes: product.sizes || [],
        colors: product.colors || [],
        type: product.type || "",
        tag: product.tag || "NEW ARRIVAL"
    }));

    products = onlineProducts;

    renderProducts();
}
// =====================================
// SUPABASE REALTIME PRODUCT UPDATES
// =====================================

let productsRealtimeChannel = null;

function subscribeToProductChanges() {
    if (productsRealtimeChannel) {
        supabase.removeChannel(productsRealtimeChannel);
    }

    productsRealtimeChannel = supabase
        .channel("public-products-changes")
        .on(
            "postgres_changes",
            {
                event: "*",
                schema: "public",
                table: "products"
            },
            () => {
                loadProductsFromSupabase();
            }
        )
        .subscribe((status) => {
            if (status === "SUBSCRIBED") {
                console.log("I DENIM BRAND: live product updates connected.");
            }

            if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
                console.error("Supabase Realtime connection issue:", status);
            }
        });
}

// =====================================
// CURRENCY
// =====================================

function money(amount) {
    return new Intl.NumberFormat("en-NG", {
        style: "currency",
        currency: "NGN",
        maximumFractionDigits: 0
    }).format(amount);
}

// =====================================
// DISPLAY PRODUCTS
// =====================================

let currentCategory = "All";
let currentSearch = "";
let currentSort = "default";

function renderProducts() {
    const grid = document.getElementById("product-grid");
    if (!grid) return;

    let filtered = products.filter(product => {
        const matchesCategory =
            currentCategory === "All" ||
            product.category === currentCategory;

        const matchesSearch =
            `${product.name} ${product.type} ${product.category}`
                .toLowerCase()
                .includes(currentSearch.toLowerCase());

        return matchesCategory && matchesSearch;
    });

    if (currentSort === "low") {
        filtered.sort((a, b) => a.price - b.price);
    }

    if (currentSort === "high") {
        filtered.sort((a, b) => b.price - a.price);
    }

    if (filtered.length === 0) {
        grid.innerHTML = "<p>No matching jeans found.</p>";
        return;
    }

    grid.innerHTML = filtered.map(product => `
        <article class="product-card" onclick="openProduct(${product.id})">
            <div class="product-image">
                <img src="${product.image}" alt="${product.name}"
                    loading="lazy" onerror="this.style.display='none'">
                <span class="tag">${product.tag}</span>
            </div>
            <div class="product-info">
                <p>${product.category} / ${product.type}</p>
                <h3>${product.name}</h3>
                <div class="product-price">${money(product.price)}</div>
                <div class="stock-status ${product.stock === 0 ? 'out' : ''}">
                    ${product.stock > 0
                        ? `${product.stock} pieces available`
                        : "Out of stock"}
                </div>
                <p style="margin-top:12px;color:#233f59">VIEW PRODUCT ↗</p>
            </div>
        </article>
    `).join("");
}

// =====================================
// CATEGORY FILTER
// =====================================

function filterCategory(category) {
    currentCategory = category;

    document.querySelectorAll(".filter-btn").forEach(button => {
        button.classList.toggle(
            "active",
            button.textContent.trim() === category
        );
    });

    renderProducts();
}

// =====================================
// SEARCH
// =====================================

function toggleSearch() {
    document.getElementById("search-area").classList.toggle("show");
    document.getElementById("search-input").focus();
}

function searchProducts(value) {
    currentSearch = value;
    renderProducts();
}

// =====================================
// SORT PRODUCTS
// =====================================

function sortProducts(value) {
    currentSort = value;
    renderProducts();
}

// =====================================
// PRODUCT DETAILS
// =====================================

let selectedProduct = null;
let selectedSize = "";
let selectedColor = "";
let selectedQuantity = 1;

function openProduct(id) {
    selectedProduct = products.find(product => product.id === id);
    if (!selectedProduct) return;

    selectedSize = selectedProduct.sizes[0] || "";
    selectedColor = selectedProduct.colors[0] || "";
    selectedQuantity = 1;

    const detail = document.getElementById("product-detail");

    detail.innerHTML = `
        <div class="detail-image">
            <img src="${selectedProduct.image}" alt="${selectedProduct.name}"
                style="width:100%;height:100%;object-fit:cover"
                onerror="this.style.display='none'">
        </div>
        <div class="detail-info">
            <p class="eyebrow">${selectedProduct.category} COLLECTION</p>
            <h2>${selectedProduct.name}</h2>
            <div class="detail-price">${money(selectedProduct.price)}</div>
            <p>${selectedProduct.description || ""}</p>
            <p><strong>Style:</strong> ${selectedProduct.type || ""}</p>

            <p class="option-label">SELECT SIZE</p>
            <div class="option-group">
                ${selectedProduct.sizes.map(size => `
                    <button class="${size === selectedSize ? 'selected' : ''}"
                        onclick="selectSize('${size}', this)">${size}</button>
                `).join("")}
            </div>

            <p class="option-label">SELECT COLOUR</p>
            <div class="option-group">
                ${selectedProduct.colors.map(color => `
                    <button class="${color === selectedColor ? 'selected' : ''}"
                        onclick="selectColor('${color}', this)">${color}</button>
                `).join("")}
            </div>

            <p class="option-label">AVAILABLE STOCK</p>
            <p>${selectedProduct.stock} pieces</p>

            <div class="quantity">
                <button onclick="changeQuantity(-1)">−</button>
                <span id="quantity-value">1</span>
                <button onclick="changeQuantity(1)">+</button>
            </div>

            <button class="primary-btn detail-add"
                onclick="addToCart()"
                ${selectedProduct.stock === 0 ? "disabled" : ""}>
                ${selectedProduct.stock === 0 ? "OUT OF STOCK" : "ADD TO SHOPPING BAG"}
            </button>
        </div>
    `;

    document.getElementById("product-modal").classList.add("show");
}

function closeProduct() {
    document.getElementById("product-modal").classList.remove("show");
}

function selectSize(size, button) {
    selectedSize = size;
    button.parentElement.querySelectorAll("button")
        .forEach(btn => btn.classList.remove("selected"));
    button.classList.add("selected");
}

function selectColor(color, button) {
    selectedColor = color;
    button.parentElement.querySelectorAll("button")
        .forEach(btn => btn.classList.remove("selected"));
    button.classList.add("selected");
}

function changeQuantity(amount) {
    if (!selectedProduct || selectedProduct.stock <= 0) return;

    selectedQuantity += amount;
    selectedQuantity = Math.max(1, selectedQuantity);
    selectedQuantity = Math.min(selectedProduct.stock, selectedQuantity);

    document.getElementById("quantity-value").textContent = selectedQuantity;
}

// =====================================
// SHOPPING CART
// =====================================

let cart = [];

try {
    cart = JSON.parse(localStorage.getItem("idenim-cart") || "[]");
} catch (error) {
    console.error("Could not load shopping cart:", error);
    cart = [];
}

function saveCart() {
    localStorage.setItem("idenim-cart", JSON.stringify(cart));
    updateCartCount();
}

function addToCart() {
    if (!selectedProduct || selectedProduct.stock <= 0) return;

    if (selectedQuantity > selectedProduct.stock) {
        alert("Not enough stock available.");
        return;
    }

    const existing = cart.find(item =>
        item.id === selectedProduct.id &&
        item.size === selectedSize &&
        item.color === selectedColor
    );

    const alreadyInCart = existing ? existing.quantity : 0;

    if (alreadyInCart + selectedQuantity > selectedProduct.stock) {
        alert("You have reached the available stock limit.");
        return;
    }

    if (existing) {
        existing.quantity += selectedQuantity;
    } else {
        cart.push({
            id: selectedProduct.id,
            name: selectedProduct.name,
            price: selectedProduct.price,
            image: selectedProduct.image,
            size: selectedSize,
            color: selectedColor,
            quantity: selectedQuantity
        });
    }

    saveCart();
    closeProduct();
    alert("Added to your shopping bag!");
}

function updateCartCount() {
    const count = cart.reduce((sum, item) => sum + item.quantity, 0);
    const element = document.getElementById("cart-count");
    if (element) element.textContent = count;
}

function openCart() {
    renderCart();
    document.getElementById("cart-modal").classList.add("show");
}

function closeCart() {
    document.getElementById("cart-modal").classList.remove("show");
}

function renderCart() {
    const container = document.getElementById("cart-items");
    if (!container) return;

    if (cart.length === 0) {
        container.innerHTML = "<p>Your shopping bag is empty.</p>";
    } else {
        container.innerHTML = cart.map((item, index) => `
            <div class="cart-item">
                <img src="${item.image}" alt="${item.name}">
                <div class="cart-item-info">
                    <strong>${item.name}</strong>
                    <p>Size: ${item.size} | Colour: ${item.color}</p>
                    <p>Quantity: ${item.quantity}</p>
                    <strong>${money(item.price * item.quantity)}</strong>
                </div>
                <button class="remove-item" onclick="removeFromCart(${index})">Remove</button>
            </div>
        `).join("");
    }

    const total = cart.reduce(
        (sum, item) => sum + item.price * item.quantity, 0
    );

    document.getElementById("cart-total").textContent = money(total);
}

function removeFromCart(index) {
    cart.splice(index, 1);
    saveCart();
    renderCart();
}

// =====================================
// PREMIUM CHECKOUT SYSTEM
// =====================================

let activePaymentReference = null;
let paymentPollTimer = null;
let paymentExpiryTimer = null;
let paymentExpiresAt = null;
let paymentChecking = false;

const INTERNATIONAL_DELIVERY_FEE = 50000; // Temporary fee in NGN

const NIGERIAN_STATES = [
    "Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa",
    "Benue", "Borno", "Cross River", "Delta", "Ebonyi", "Edo",
    "Ekiti", "Enugu", "Gombe", "Imo", "Jigawa", "Kaduna", "Kano",
    "Katsina", "Kebbi", "Kogi", "Kwara", "Lagos", "Nasarawa",
    "Niger", "Ogun", "Ondo", "Osun", "Oyo", "Plateau", "Rivers",
    "Sokoto", "Taraba", "Yobe", "Zamfara", "FCT"
];

const STATE_DELIVERY_REGIONS = {
    "Adamawa": "north", "Bauchi": "north", "Benue": "north",
    "Borno": "north", "Gombe": "north", "Jigawa": "north",
    "Kaduna": "north", "Kano": "north", "Katsina": "north",
    "Kebbi": "north", "Kogi": "north", "Kwara": "north",
    "Nasarawa": "north", "Niger": "north", "Plateau": "north",
    "Sokoto": "north", "Taraba": "north", "Yobe": "north",
    "Zamfara": "north", "FCT": "north",
    "Akwa Ibom": "south", "Bayelsa": "south", "Cross River": "south",
    "Delta": "south", "Edo": "south", "Rivers": "south",
    "Ekiti": "west", "Lagos": "west", "Ogun": "west",
    "Ondo": "west", "Osun": "west", "Oyo": "west",
    "Abia": "east", "Anambra": "east", "Ebonyi": "east",
    "Enugu": "east", "Imo": "east"
};

const DELIVERY_FEES = { north: 10000, south: 6000, west: 6000, east: 5000 };

function getCheckoutShippingFee() {
    const country = document.getElementById("customer-country")?.value || "Nigeria";
    if (country !== "Nigeria") return INTERNATIONAL_DELIVERY_FEE;

    const state = document.getElementById("customer-state")?.value || "";
    const region = STATE_DELIVERY_REGIONS[state];
    return region ? DELIVERY_FEES[region] : 0;
}

function updateCheckoutTotals() {
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const shipping = getCheckoutShippingFee();
    document.getElementById("checkout-subtotal").textContent = money(subtotal);
    document.getElementById("checkout-shipping").textContent = shipping ? money(shipping) : "Select state";
    document.getElementById("checkout-total").textContent = money(subtotal + shipping);
}

function setupDeliveryFields() {
    const country = document.getElementById("customer-country");
    const stateWrap = document.getElementById("customer-state-wrap");
    if (!country || !stateWrap) return;

    const renderStateField = () => {
        if (country.value === "Nigeria") {
            stateWrap.innerHTML = `
                <label for="customer-state">STATE *</label>
                <select id="customer-state" required>
                    <option value="">Select your state</option>
                    ${NIGERIAN_STATES.map(state => `<option value="${state}">${state}</option>`).join("")}
                </select>`;
        } else {
            stateWrap.innerHTML = `
                <label for="customer-state">STATE / REGION *</label>
                <input type="text" id="customer-state" required placeholder="Enter state or region">`;
        }
        document.getElementById("customer-state").addEventListener("change", updateCheckoutTotals);
        document.getElementById("customer-state").addEventListener("input", updateCheckoutTotals);
        updateCheckoutTotals();
    };

    country.addEventListener("change", renderStateField);
    renderStateField();
}

function createCheckoutPage() {
    if (document.getElementById("checkout-modal")) return;

    const style = document.createElement("style");
    style.id = "checkout-styles";

    style.textContent = `
        .checkout-modal-content {
            width:94%;max-width:1050px;max-height:94vh;overflow-y:auto;
            background:#f8f6f1;padding:42px;border-radius:5px;
            position:relative;box-shadow:0 30px 100px rgba(0,0,0,.25);
        }
        .checkout-heading{text-align:center;margin-bottom:35px}
        .checkout-heading .eyebrow{letter-spacing:5px;color:#a88b55;font-size:10px;font-weight:700}
        .checkout-heading h2{font-family:'Playfair Display',serif;color:#233f59;font-size:42px;font-weight:500;margin:12px 0}
        .checkout-heading p{color:#77736d;font-size:13px;line-height:1.8}
        .checkout-layout{display:grid;grid-template-columns:1.2fr .8fr;gap:30px;align-items:start}
        .checkout-section-title{font-family:'Playfair Display',serif;color:#233f59;font-size:25px;font-weight:500;margin-bottom:20px}
        .checkout-form label{display:block;color:#555;font-size:11px;margin:0 0 7px;letter-spacing:.5px}
        .checkout-form input,.checkout-form textarea,.checkout-form select{
            display:block;width:100%;padding:15px;margin-bottom:15px;
            border:1px solid #e4ded3;background:white;color:#171717;
            outline:none;font-family:inherit;font-size:13px;border-radius:2px;
        }
        .checkout-form input:focus,.checkout-form textarea:focus,.checkout-form select:focus{
            border-color:#233f59;box-shadow:0 0 0 3px rgba(35,63,89,.07)
        }
        .checkout-form textarea{min-height:85px;resize:vertical}
        .checkout-two-columns{display:grid;grid-template-columns:1fr 1fr;gap:12px}
        .checkout-summary-box{background:white;padding:27px;border:1px solid #e7e1d7;height:fit-content}
        .checkout-summary-box h3{font-family:'Playfair Display',serif;color:#233f59;font-size:25px;font-weight:500;margin-bottom:20px}
        .checkout-summary-item,.checkout-summary-line{
            display:flex;justify-content:space-between;gap:12px;
            padding:14px 0;border-bottom:1px solid #eee9e0;font-size:12px;color:#555;line-height:1.8
        }
        .checkout-summary-item strong,.checkout-summary-line strong{color:#233f59;white-space:nowrap}
        .checkout-total{display:flex;justify-content:space-between;margin-top:20px;padding-top:17px;border-top:1px solid #233f59;color:#233f59;font-weight:700;font-size:17px}
        .checkout-submit,.transfer-action{
            width:100%;margin-top:15px;padding:18px;background:#233f59;color:white;
            border:none;letter-spacing:1.5px;font-size:11px;font-weight:600;cursor:pointer;transition:.3s
        }
        .checkout-submit:hover,.transfer-action:hover{background:#385d7c}
        .checkout-submit:disabled,.transfer-action:disabled{opacity:.55;cursor:not-allowed}
        .checkout-secure{text-align:center;color:#77736d;font-size:10px;line-height:1.8;margin-top:20px;letter-spacing:1px}
        #checkout-message{font-size:12px;line-height:1.7;margin-top:15px;color:#a33}
        .transfer-panel{display:none;background:white;padding:35px;margin-top:15px;border:1px solid #e7e1d7;box-shadow:0 15px 45px rgba(35,63,89,.07)}
        .transfer-top{text-align:center;padding-bottom:25px;border-bottom:1px solid #eee9e0}
        .transfer-icon{width:58px;height:58px;margin:0 auto 15px;display:grid;place-items:center;border-radius:50%;background:#edf1f4;color:#233f59;font-size:25px}
        .transfer-panel h3{color:#233f59;font-family:'Playfair Display',serif;font-size:30px;font-weight:500;margin-bottom:10px}
        .transfer-top p{font-size:12px;color:#77736d;line-height:1.7}
        .transfer-amount-box{background:#233f59;color:white;text-align:center;padding:25px 15px;margin:22px 0}
        .transfer-amount-box span{display:block;font-size:10px;letter-spacing:2px;margin-bottom:9px;color:#d5e0e8}
        .transfer-amount-box strong{font-family:'Playfair Display',serif;font-size:34px;font-weight:500}
        .transfer-detail{padding:17px 0;border-bottom:1px solid #eee9e0}
        .transfer-detail span{display:block;font-size:10px;color:#888;letter-spacing:1.5px;margin-bottom:7px}
        .transfer-detail strong{color:#233f59;font-size:16px;font-weight:700;overflow-wrap:anywhere}
        .transfer-account-row{display:flex;justify-content:space-between;align-items:center;gap:12px}
        .transfer-copy{background:#233f59;color:white;padding:11px 16px;border:none;font-size:10px;letter-spacing:1px;cursor:pointer}
        .transfer-reference{background:#f8f6f1;padding:15px;margin-top:20px;font-size:11px;color:#77736d;overflow-wrap:anywhere}
        .transfer-reference strong{color:#233f59;display:block;margin-top:6px;font-size:13px}
        .transfer-status{margin-top:20px;padding:17px;background:#f1f4f6;color:#233f59;font-size:12px;line-height:1.8;border-left:3px solid #385d7c}
        .transfer-status.paid{background:#e8f5ec;color:#176b39;border-color:#27834a}
        .transfer-status.failed{background:#fff0ed;color:#a33;border-color:#c0392b}
        .transfer-status.review{background:#fff7e8;color:#79551b;border-color:#c28a26}
        .transfer-expiry{font-size:12px;color:#77736d;margin-top:17px;text-align:center}
        .transfer-expiry strong{color:#233f59}
        .transfer-warning{margin-top:18px;font-size:11px;line-height:1.8;color:#77736d;text-align:center}
        .transfer-done{display:none;width:100%;padding:16px;margin-top:20px;border:none;background:#233f59;color:white;font-size:11px;letter-spacing:1.5px;cursor:pointer}
        .transfer-secondary{display:none;width:100%;padding:15px;margin-top:10px;border:1px solid #233f59;background:white;color:#233f59;font-size:11px;letter-spacing:1px;cursor:pointer}
        .transfer-secondary:hover{background:#f1f4f6}
        @media(max-width:650px){
            .checkout-modal-content{padding:35px 17px}
            .checkout-layout{grid-template-columns:1fr;gap:25px}
            .checkout-summary-box{padding:20px}
            .transfer-panel{padding:22px 16px}
            .transfer-panel h3{font-size:26px}
            .transfer-amount-box strong{font-size:28px}
            .transfer-account-row{align-items:flex-start;flex-direction:column}
            .transfer-copy{width:100%}
            .checkout-two-columns{gap:8px}
            .checkout-heading h2{font-size:34px}
        }
    `;

    document.head.appendChild(style);

    const modal = document.createElement("div");
    modal.id = "checkout-modal";
    modal.className = "modal";

    modal.innerHTML = `
        <div class="modal-content checkout-modal-content">
            <button class="close-btn" onclick="closeCheckout()">×</button>

            <div class="checkout-heading">
                <p class="eyebrow">I DENIM BRAND</p>
                <h2>Checkout.</h2>
                <p>Complete your order and get your favourite denim delivered.</p>
            </div>

            <div class="checkout-layout">
                <div>
                    <h3 class="checkout-section-title">Personal Information</h3>

                    <form class="checkout-form" id="checkout-form">
                        <div class="checkout-two-columns">
                            <div>
                                <label>FIRST NAME *</label>
                                <input id="customer-first-name" required autocomplete="given-name" placeholder="First name">
                            </div>
                            <div>
                                <label>LAST NAME *</label>
                                <input id="customer-last-name" required autocomplete="family-name" placeholder="Last name">
                            </div>
                        </div>

                        <label>EMAIL ADDRESS *</label>
                        <input type="email" id="customer-email" required autocomplete="email" placeholder="you@example.com">

                        <label>PHONE NUMBER *</label>
                        <input type="tel" id="customer-phone" required autocomplete="tel" placeholder="080XXXXXXXX">

                        <h3 class="checkout-section-title" style="margin-top:28px">Delivery Address</h3>

                        <label>STREET ADDRESS *</label>
                        <input type="text" id="customer-address" required autocomplete="street-address" placeholder="House number and street">

                        <div class="checkout-two-columns">
                            <div>
                                <label>CITY *</label>
                                <input type="text" id="customer-city" required placeholder="City">
                            </div>
                            <div>
                                <div id="customer-state-wrap">
                                    <label for="customer-state">STATE *</label>
                                    <select id="customer-state" required>
                                        <option value="">Select your state</option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        <div class="checkout-two-columns">
                            <div>
                                <label>LOCAL GOVERNMENT AREA</label>
                                <input type="text" id="customer-lga" placeholder="LGA">
                            </div>
                            <div>
                                <label for="customer-country">COUNTRY *</label>
                                <select id="customer-country" required>
                                    <option value="Nigeria">Nigeria</option>
                                    <option value="Togo">Togo</option>
                                    <option value="United Kingdom">United Kingdom (UK)</option>
                                    <option value="Cameroon">Cameroon</option>
                                    <option value="Ghana">Ghana</option>
                                </select>
                            </div>
                        </div>

                        <label>DELIVERY INSTRUCTIONS (OPTIONAL)</label>
                        <textarea id="delivery-notes" placeholder="Additional directions or delivery instructions"></textarea>

                        <label>PROMO CODE</label>
                        <input type="text" id="checkout-coupon" placeholder="Promo codes will be available soon" disabled>

                        <button type="submit" class="checkout-submit">
                            CONTINUE TO PAYMENT →
                        </button>

                        <p id="checkout-message"></p>
                    </form>
                </div>

                <div class="checkout-summary-box">
                    <h3>Your Order</h3>
                    <div id="checkout-summary"></div>

                    <div class="checkout-summary-line">
                        <span>Subtotal</span>
                        <strong id="checkout-subtotal"></strong>
                    </div>
                    <div class="checkout-summary-line">
                        <span>Shipping</span>
                        <strong id="checkout-shipping"></strong>
                    </div>
                    <div class="checkout-total">
                        <span>Total</span>
                        <span id="checkout-total"></span>
                    </div>

                    <p class="checkout-secure">
                        SECURE BANK TRANSFER PAYMENT
                        <br>DENIM. ELEGANCE. CONFIDENCE.
                    </p>
                </div>
            </div>

            <div class="transfer-panel" id="transfer-panel">
                <div class="transfer-top">
                    <div class="transfer-icon" id="transfer-icon">₦</div>
                    <h3 id="transfer-heading">Complete Your Transfer</h3>
                    <p id="transfer-instructions">Transfer the exact amount to the account below.</p>
                </div>

                <div class="transfer-amount-box">
                    <span>EXACT AMOUNT TO PAY</span>
                    <strong id="transfer-amount"></strong>
                </div>

                <div class="transfer-detail">
                    <span>BANK NAME</span>
                    <strong id="transfer-bank"></strong>
                </div>

                <div class="transfer-detail">
                    <span>ACCOUNT NAME</span>
                    <strong id="transfer-name"></strong>
                </div>

                <div class="transfer-detail">
                    <span>ACCOUNT NUMBER</span>
                    <div class="transfer-account-row">
                        <strong id="transfer-number"></strong>
                        <button type="button" class="transfer-copy" onclick="copyTransferAccount()">COPY ACCOUNT</button>
                    </div>
                </div>

                <div class="transfer-reference">
                    ORDER REFERENCE
                    <strong id="transfer-reference"></strong>
                </div>

                <div class="transfer-status" id="transfer-status">
                    Waiting for your bank transfer...
                </div>

                <p class="transfer-expiry" id="transfer-expiry"></p>

                <p class="transfer-warning">
                    Transfer the exact amount shown. Your order is confirmed only after Paystack verifies your payment.
                    Never transfer to an expired account.
                </p>

                <button type="button" class="transfer-action" id="verify-transfer-button"
                    onclick="verifyTransferManually()">
                    I'VE TRANSFERRED — VERIFY PAYMENT
                </button>

                <button type="button" class="transfer-secondary" id="regenerate-account-button"
                    onclick="regenerateTransferAccount()">
                    GENERATE NEW ACCOUNT
                </button>

                <button type="button" class="transfer-done" id="transfer-done"
                    onclick="closeCheckout()">
                    CONTINUE SHOPPING
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    document.getElementById("checkout-form")
        .addEventListener("submit", processCheckout);

    setupDeliveryFields();
}

// =====================================
// OPEN CHECKOUT
// =====================================

function checkout() {
    if (!cart.length) {
        alert("Your shopping bag is empty.");
        return;
    }

    createCheckoutPage();
    closeCart();

    if (activePaymentReference) {
        document.querySelector(".checkout-layout").style.display = "none";
        document.getElementById("transfer-panel").style.display = "block";
        document.getElementById("checkout-modal").classList.add("show");
        return;
    }

    const summary = document.getElementById("checkout-summary");

    summary.innerHTML = cart.map(item => `
        <div class="checkout-summary-item">
            <span>
                ${item.name}<br>
                Size ${item.size} · ${item.color} × ${item.quantity}
            </span>
            <strong>${money(item.price * item.quantity)}</strong>
        </div>
    `).join("");

    const subtotal = cart.reduce(
        (sum, item) => sum + item.price * item.quantity, 0
    );

    updateCheckoutTotals();

    document.getElementById("checkout-message").textContent = "";

    document.querySelector(".checkout-layout").style.display = "grid";
    document.getElementById("transfer-panel").style.display = "none";

    const submit = document.querySelector("#checkout-form button[type='submit']");
    submit.disabled = false;
    submit.textContent = "CONTINUE TO PAYMENT →";

    document.getElementById("checkout-modal").classList.add("show");
}

// =====================================
// CLOSE CHECKOUT
// =====================================

function closeCheckout() {
    document.getElementById("checkout-modal")?.classList.remove("show");
}

// =====================================
// PROCESS CHECKOUT
// =====================================

async function processCheckout(event) {
    event.preventDefault();

    const message = document.getElementById("checkout-message");
    const submit = document.querySelector("#checkout-form button[type='submit']");

    const firstName = document.getElementById("customer-first-name").value.trim();
    const lastName = document.getElementById("customer-last-name").value.trim();

    const customer = {
        first_name: firstName,
        last_name: lastName,
        name: `${firstName} ${lastName}`.trim(),
        email: document.getElementById("customer-email").value.trim(),
        phone: document.getElementById("customer-phone").value.trim(),
        address: document.getElementById("customer-address").value.trim(),
        city: document.getElementById("customer-city").value.trim(),
        state: document.getElementById("customer-state").value.trim(),
        country: document.getElementById("customer-country").value,
        lga: document.getElementById("customer-lga").value.trim(),
        notes: document.getElementById("delivery-notes").value.trim()
    };

    const requiredFields = [
        customer.first_name,
        customer.last_name,
        customer.email,
        customer.phone,
        customer.address,
        customer.city,
        customer.state
    ];

    if (requiredFields.some(value => !value)) {
        message.textContent = "Please complete all required fields.";
        return;
    }

    if (!cart.length) {
        message.textContent = "Your shopping bag is empty.";
        return;
    }

    if (cart.some(item =>
        !Number.isInteger(item.id) ||
        item.id >= 0 ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1
    )) {
        message.textContent =
            "Some items are not registered in the online inventory yet. Please use products uploaded to the store's Supabase inventory.";
        return;
    }

    submit.disabled = true;
    submit.textContent = "PREPARING YOUR PAYMENT...";
    message.textContent = "Please wait while we generate your bank account.";

    try {
        const { data, error } = await supabase.functions.invoke("hyper-api", {
            body: {
                action: "initialize",
                ...customer,
                items: cart.map(item => ({
                    id: item.id,
                    quantity: item.quantity
                }))
            }
        });

        if (error) {
            throw new Error(data?.error || error.message);
        }

        if (!data?.success || !data?.account_number) {
            throw new Error(data?.error || "Could not generate your bank account.");
        }

        showTransferAccount(data);

    } catch (error) {
        console.error("Checkout error:", error);

        message.textContent = error.message || "Payment could not be started.";

        submit.disabled = false;
        submit.textContent = "CONTINUE TO PAYMENT →";
    }
}

// =====================================
// DISPLAY BANK TRANSFER ACCOUNT
// =====================================

function showTransferAccount(data) {
    activePaymentReference = data.reference;

    paymentExpiresAt = data.expires_at
        ? new Date(data.expires_at).getTime()
        : null;

    localStorage.setItem("idenim-payment-reference", data.reference);

    document.querySelector(".checkout-layout").style.display = "none";
    document.getElementById("transfer-panel").style.display = "block";

    document.getElementById("transfer-heading").textContent = "Complete Your Transfer";
    document.getElementById("transfer-icon").textContent = "₦";

    document.getElementById("transfer-amount").textContent =
        money(Number(data.amount) / 100);

    document.getElementById("transfer-bank").textContent =
        data.bank_name || "Not provided";

    document.getElementById("transfer-name").textContent =
        data.account_name || "Not provided";

    document.getElementById("transfer-number").textContent =
        data.account_number;

    document.getElementById("transfer-reference").textContent =
        data.reference;

    document.getElementById("transfer-instructions").textContent =
        data.display_text || "Transfer the exact amount to this account.";

    document.querySelector(".transfer-copy").style.display = "block";
    document.getElementById("verify-transfer-button").style.display = "block";
    document.getElementById("verify-transfer-button").disabled = false;
    document.getElementById("verify-transfer-button").textContent =
        "I'VE TRANSFERRED — VERIFY PAYMENT";

    document.getElementById("regenerate-account-button").style.display = "none";
    document.getElementById("transfer-done").style.display = "none";

    setPaymentStatus(
        "pending",
        "Waiting for your bank transfer. Your order is not yet paid."
    );

    startExpiryCountdown();
    startPaymentPolling(data.reference);
}

// =====================================
// PAYMENT STATUS
// =====================================

function setPaymentStatus(type, message) {
    const status = document.getElementById("transfer-status");
    if (!status) return;

    status.className = "transfer-status";

    if (type === "paid") status.classList.add("paid");
    if (type === "failed") status.classList.add("failed");
    if (type === "review") status.classList.add("review");

    status.textContent = message;
}

// =====================================
// COPY ACCOUNT NUMBER
// =====================================

async function copyTransferAccount() {
    const account = document.getElementById("transfer-number").textContent;

    try {
        await navigator.clipboard.writeText(account);

        const button = document.querySelector(".transfer-copy");
        const original = button.textContent;

        button.textContent = "COPIED!";

        setTimeout(() => {
            button.textContent = original;
        }, 2000);

    } catch {
        alert("Account number: " + account);
    }
}

// =====================================
// ACCOUNT EXPIRY COUNTDOWN
// =====================================

function startExpiryCountdown() {
    if (paymentExpiryTimer) {
        clearInterval(paymentExpiryTimer);
    }

    function updateCountdown() {
        const element = document.getElementById("transfer-expiry");
        if (!element) return;

        if (!paymentExpiresAt || Number.isNaN(paymentExpiresAt)) {
            element.textContent = "Account expiry information is unavailable.";
            return;
        }

        const remaining = paymentExpiresAt - Date.now();

        if (remaining <= 0) {
            element.innerHTML =
                "<strong>ACCOUNT EXPIRED.</strong> Do not transfer to this account.";

            document.getElementById("regenerate-account-button").style.display = "block";

            clearInterval(paymentExpiryTimer);
            paymentExpiryTimer = null;
            return;
        }

        const hours = Math.floor(remaining / 3600000);
        const minutes = Math.floor((remaining % 3600000) / 60000);
        const seconds = Math.floor((remaining % 60000) / 1000);

        element.innerHTML =
            `ACCOUNT EXPIRY: <strong>${hours ? hours + "h " : ""}${minutes}m ${seconds}s</strong>`;
    }

    updateCountdown();
    paymentExpiryTimer = setInterval(updateCountdown, 1000);
}

// =====================================
// MANUAL PAYMENT VERIFICATION - FIXED
// =====================================

async function verifyTransferManually() {
    if (!activePaymentReference) {
        setPaymentStatus(
            "failed",
            "No active payment reference found. Please generate a new account."
        );
        return;
    }

    if (paymentChecking) {
        setPaymentStatus(
            "pending",
            "A payment check is already running. Please wait a moment."
        );
        return;
    }

    paymentChecking = true;

    const button = document.getElementById("verify-transfer-button");

    button.disabled = true;
    button.textContent = "CHECKING PAYMENT...";

    setPaymentStatus(
        "pending",
        "Connecting to Paystack to check your payment..."
    );

    try {
        await verifyPayment(activePaymentReference);

    } catch (error) {
        console.error("Manual verification error:", error);

        setPaymentStatus(
            "failed",
            "Could not verify payment. Please try again."
        );

    } finally {
        paymentChecking = false;

        if (activePaymentReference && button) {
            button.disabled = false;
            button.textContent = "I'VE TRANSFERRED — VERIFY PAYMENT";
        }
    }
}

// =====================================
// VERIFY PAYMENT WITH BACKEND - FIXED
// =====================================

async function verifyPayment(reference) {
    try {
        const { data, error } = await supabase.functions.invoke("hyper-api", {
            body: {
                action: "verify",
                reference
            }
        });

        if (error) {
            console.error("Verification request error:", error);

            setPaymentStatus(
                "failed",
                "We couldn't reach the payment server. Please try again."
            );
            return;
        }

        if (data?.success && data.status === "paid") {
            paymentSuccessful(reference);
            return;
        }

        if (data?.status === "review") {
            setPaymentStatus(
                "review",
                data.message || "Your payment requires manual review."
            );
            return;
        }

        if (data?.status === "failed") {
            setPaymentStatus(
                "failed",
                data.message || "Payment failed."
            );
            return;
        }

        if (data?.status === "pending") {
            setPaymentStatus(
                "pending",
                "PAYMENT NOT RECEIVED YET. Please complete your bank transfer before trying again."
            );
            return;
        }

        console.error("Unexpected verification response:", data);

        setPaymentStatus(
            "failed",
            "Unexpected response from the payment server. Please contact support."
        );

    } catch (error) {
        console.error("Payment verification error:", error);

        setPaymentStatus(
            "failed",
            "Payment verification is temporarily unavailable. Please try again."
        );
    }
}

// =====================================
// GENERATE A NEW TRANSFER ACCOUNT
// =====================================

async function regenerateTransferAccount() {
    if (!activePaymentReference || paymentChecking) return;

    paymentChecking = true;

    const button = document.getElementById("regenerate-account-button");

    button.disabled = true;
    button.textContent = "GENERATING NEW ACCOUNT...";

    try {
        const oldReference = activePaymentReference;

        const { data, error } = await supabase.functions.invoke("hyper-api", {
            body: {
                action: "regenerate",
                reference: oldReference
            }
        });

        if (error) {
            throw new Error(data?.error || error.message);
        }

        if (data?.status === "paid" && data.success) {
            paymentSuccessful(oldReference);
            return;
        }

        if (data?.status !== "pending" || !data.account_number) {
            throw new Error(
                data?.message || data?.error || "Could not generate a new account."
            );
        }

        if (paymentPollTimer) {
            clearInterval(paymentPollTimer);
            paymentPollTimer = null;
        }

        showTransferAccount(data);

    } catch (error) {
        console.error("Account regeneration error:", error);

        setPaymentStatus(
            "review",
            error.message || "Could not generate a new account."
        );

    } finally {
        paymentChecking = false;

        button.disabled = false;
        button.textContent = "GENERATE NEW ACCOUNT";
    }
}

// =====================================
// PAYMENT SUCCESS
// =====================================

function paymentSuccessful(reference) {
    if (paymentPollTimer) {
        clearInterval(paymentPollTimer);
        paymentPollTimer = null;
    }

    if (paymentExpiryTimer) {
        clearInterval(paymentExpiryTimer);
        paymentExpiryTimer = null;
    }

    activePaymentReference = null;
    paymentExpiresAt = null;

    cart = [];
    saveCart();

    localStorage.removeItem("idenim-payment-reference");

    setPaymentStatus(
        "paid",
        "PAYMENT CONFIRMED! Your order has been successfully received."
    );

    document.getElementById("transfer-heading").textContent =
        "Thank You For Your Order!";

    document.getElementById("transfer-icon").textContent = "✓";

    document.querySelector(".transfer-copy").style.display = "none";

    document.getElementById("verify-transfer-button").style.display = "none";
    document.getElementById("regenerate-account-button").style.display = "none";

    document.getElementById("transfer-expiry").textContent =
        "Your payment has been confirmed. Thank you for choosing I DENIM BRAND.";

    document.getElementById("transfer-done").style.display = "block";

    console.log("Confirmed paid order:", reference);
}

// =====================================
// AUTOMATIC PAYMENT STATUS CHECKING
// =====================================

function startPaymentPolling(reference) {
    if (paymentPollTimer) {
        clearInterval(paymentPollTimer);
    }

    async function checkPayment() {
        if (activePaymentReference !== reference || paymentChecking) return;

        paymentChecking = true;

        try {
            await verifyPayment(reference);
        } finally {
            paymentChecking = false;
        }
    }

    checkPayment();
    paymentPollTimer = setInterval(checkPayment, 12000);
}

// =====================================
// MOBILE MENU
// =====================================

function toggleMenu() {
    document.querySelector(".nav-links").classList.toggle("open");
}

// =====================================
// NEWSLETTER - DEMO
// =====================================

function subscribeNewsletter(event) {
    event.preventDefault();

    const email = document.getElementById("newsletter-email").value;

    document.getElementById("newsletter-message").textContent =
        "Thank you for your interest! Newsletter registration will be connected soon.";

    console.log("Newsletter email:", email);

    event.target.reset();
}

// =====================================
// MAKE FUNCTIONS AVAILABLE TO HTML
// =====================================

Object.assign(window, {
    renderProducts,
    filterCategory,
    toggleSearch,
    searchProducts,
    sortProducts,
    openProduct,
    closeProduct,
    selectSize,
    selectColor,
    changeQuantity,
    addToCart,
    updateCartCount,
    openCart,
    closeCart,
    removeFromCart,
    checkout,
    closeCheckout,
    copyTransferAccount,
    verifyTransferManually,
    regenerateTransferAccount,
    startPaymentPolling,
    toggleMenu,
    subscribeNewsletter
});

// =====================================
// INITIALIZE WEBSITE
// =====================================

renderProducts();
updateCartCount();
loadProductsFromSupabase();
subscribeToProductChanges();