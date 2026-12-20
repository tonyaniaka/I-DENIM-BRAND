
import { supabase } from "./supabase.js";

let products = [];
let adminUserId = null;
let selectedImage = "";

const loginSection = document.getElementById("admin-login");
const loginForm = document.getElementById("admin-login-form");
const loginMessage = document.getElementById("login-message");
const dashboard = document.querySelector(".admin-container");

const form = document.getElementById("product-form");
const imageInput = document.getElementById("product-image");
const preview = document.getElementById("image-preview");
const adminMessage = document.getElementById("admin-message");
const productsContainer = document.getElementById("admin-products");

// Hide dashboard until an authorised admin logs in.
if (dashboard) dashboard.style.display = "none";

// =====================================
// SAFE HTML TEXT
// =====================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

// =====================================
// LOAD ONLY THIS ADMIN'S PRODUCTS
// =====================================

async function loadProducts() {
    if (!adminUserId) return;

    const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("created_by", adminUserId)
        .order("created_at", { ascending: false });

    if (error) {
        alert("Could not load products: " + error.message);
        return;
    }

    products = data || [];
    renderAdminProducts();
}

// =====================================
// SHOW DASHBOARD
// =====================================

function showDashboard() {
    if (loginSection) {
        loginSection.style.display = "none";
    }

    if (dashboard) {
        dashboard.style.display = "block";
    }

    loadProducts();
}

// =====================================
// CHECK IF USER IS AN ADMIN
// =====================================

async function verifyAdmin(userId) {
    const { data, error } = await supabase.rpc("is_admin");

    if (error || data !== true) {
        await supabase.auth.signOut();
        adminUserId = null;

        if (loginMessage) {
            loginMessage.textContent =
                "You are not authorised as an admin.";
        }

        return false;
    }

    adminUserId = userId;
    return true;
}

// =====================================
// CHECK EXISTING LOGIN SESSION
// =====================================

async function checkAdmin() {
    const { data, error } = await supabase.auth.getSession();

    if (error || !data.session) return;

    const authorised = await verifyAdmin(data.session.user.id);

    if (authorised) {
        showDashboard();
    }
}

// =====================================
// ADMIN LOGIN
// =====================================

if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        if (loginMessage) {
            loginMessage.textContent = "Signing in...";
        }

        const email =
            document.getElementById("admin-email")?.value.trim();

        const password =
            document.getElementById("admin-password")?.value;

        const { data, error } =
            await supabase.auth.signInWithPassword({
                email,
                password
            });

        if (error) {
            if (loginMessage) {
                loginMessage.textContent =
                    "Invalid email or password.";
            }
            return;
        }

        const authorised = await verifyAdmin(data.user.id);

        if (!authorised) return;

        if (loginMessage) {
            loginMessage.textContent = "";
        }

        showDashboard();
    });
}

// =====================================
// LOGOUT
// =====================================

async function logoutAdmin() {
    const { error } = await supabase.auth.signOut();

    if (error) {
        alert("Could not log out: " + error.message);
        return;
    }

    window.location.reload();
}

const logoutButton = document.createElement("button");

logoutButton.textContent = "LOG OUT";
logoutButton.type = "button";

logoutButton.style.cssText =
    "padding:12px 20px;margin:20px 0;cursor:pointer;";

logoutButton.addEventListener("click", logoutAdmin);

if (dashboard) {
    dashboard.prepend(logoutButton);
}

// =====================================
// IMAGE PREVIEW
// =====================================

if (imageInput) {
    imageInput.addEventListener("change", () => {
        const file = imageInput.files?.[0];

        if (!file) return;

        if (!file.type.startsWith("image/")) {
            alert("Please select a valid image.");
            imageInput.value = "";
            return;
        }

        if (file.size > 1024 * 1024) {
            alert("Please choose an image smaller than 1MB.");
            imageInput.value = "";
            return;
        }

        const reader = new FileReader();

        reader.onload = (event) => {
            selectedImage = event.target.result;

            if (preview) {
                preview.src = selectedImage;
                preview.style.display = "block";
            }
        };

        reader.onerror = () => {
            alert("Could not read this image. Please try another.");
            selectedImage = "";
        };

        reader.readAsDataURL(file);
    });
}

// =====================================
// ADD NEW PRODUCT
// =====================================

if (form) {
    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        if (!adminUserId) {
            alert("Please log in as an admin first.");
            return;
        }

        if (!selectedImage) {
            alert("Please upload a product photograph.");
            return;
        }

        const product = {
            name: document.getElementById("product-name").value.trim(),

            price: Number(
                document.getElementById("product-price").value
            ),

            category:
                document.getElementById("product-category").value,

            type:
                document.getElementById("product-type").value,

            sizes: document.getElementById("product-sizes").value
                .split(",")
                .map(value => value.trim())
                .filter(Boolean),

            colors: document.getElementById("product-colors").value
                .split(",")
                .map(value => value.trim())
                .filter(Boolean),

            stock: Number(
                document.getElementById("product-stock").value
            ),

            description:
                document.getElementById("product-description").value.trim(),

            image: selectedImage,

            tag: "NEW ARRIVAL",

            // Records the admin who added this product.
            created_by: adminUserId
        };

        if (!product.name || product.price <= 0) {
            alert("Please enter a valid product name and price.");
            return;
        }

        const submitButton =
            form.querySelector('button[type="submit"]');

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = "SAVING PRODUCT...";
        }

        const { error } = await supabase
            .from("products")
            .insert([product]);

        if (submitButton) {
            submitButton.disabled = false;
            submitButton.textContent = "ADD PRODUCT TO STOCK";
        }

        if (error) {
            alert("Product could not be saved: " + error.message);
            return;
        }

        form.reset();

        selectedImage = "";

        if (preview) {
            preview.src = "";
            preview.style.display = "none";
        }

        if (adminMessage) {
            adminMessage.textContent =
                "Product saved online successfully!";
        }

        await loadProducts();
    });
}

// =====================================
// DISPLAY ADMIN PRODUCTS
// =====================================

function renderAdminProducts() {
    if (!productsContainer) return;

    if (products.length === 0) {
        productsContainer.innerHTML = `
            <p>You haven't added any products yet.</p>
        `;
        return;
    }

    productsContainer.innerHTML = products.map(product => `
        <div class="admin-product">

            <img
                src="${escapeHTML(product.image)}"
                alt="${escapeHTML(product.name)}"
            >

            <div>
                <strong>${escapeHTML(product.name)}</strong>

                <p>
                    ₦${Number(product.price).toLocaleString("en-NG")}
                </p>

                <p>Stock: ${escapeHTML(product.stock)}</p>
            </div>

            <button
                type="button"
                class="delete-product-btn"
                data-id="${escapeHTML(product.id)}"
            >
                DELETE PRODUCT
            </button>

        </div>
    `).join("");
}

// =====================================
// DELETE PRODUCT
// =====================================

if (productsContainer) {
    productsContainer.addEventListener("click", async (event) => {
        const button = event.target.closest(".delete-product-btn");

        if (!button) return;

        const id = button.dataset.id;

        if (!adminUserId) {
            alert("Please log in again.");
            return;
        }

        if (!confirm("Are you sure you want to delete this product?")) {
            return;
        }

        button.disabled = true;
        button.textContent = "DELETING...";

        const { error } = await supabase
            .from("products")
            .delete()
            .eq("id", id)
            .eq("created_by", adminUserId);

        if (error) {
            alert("Could not delete product: " + error.message);
            button.disabled = false;
            button.textContent = "DELETE PRODUCT";
            return;
        }

        await loadProducts();
    });
}

// =====================================
// START ADMIN SYSTEM
// =====================================

checkAdmin();
