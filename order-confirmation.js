import { auth, db } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js";

const tr = (key, vars, fallback) =>
  window.GWP_I18N ? window.GWP_I18N.t(key, vars) : (fallback ?? key);

let currentRenderedOrder = null;
let notFoundShown = false;

function isSafeImageSrc(src) {
  if (typeof src !== "string") return false;
  return (
    src.startsWith("images/") ||
    src.startsWith("https://") ||
    src.startsWith("data:image/")
  );
}

function renderOrder(order) {
  currentRenderedOrder = order;
  document.getElementById("confirmOrderId").textContent =
    tr("confirm.orderIdLabel", { id: order.orderId || "N/A" }, `Order ID: ${order.orderId || "N/A"}`);

  const thumbEl = document.getElementById("confirmProductThumb");
  if (isSafeImageSrc(order.product?.photo)) {
    const img = document.createElement("img");
    img.src = order.product.photo;
    img.alt = order.product.name || "Ordered item";
    thumbEl.textContent = "";
    thumbEl.appendChild(img);
  } else {
    thumbEl.textContent = order.product?.icon || "📦";
  }

  document.getElementById("confirmProductName").textContent = order.product?.name || "Pre-loved Item";
  document.getElementById("confirmProductSeller").textContent =
    `${tr("market.sellerPrefix", null, "Seller:")} ${order.product?.seller || "Community Member"}`;
  document.getElementById("confirmUnitPrice").textContent = `₹${order.price ?? 0}`;
  document.getElementById("confirmQuantity").textContent = String(order.quantity ?? 1);
  document.getElementById("confirmTotalAmount").textContent = `₹${order.totalAmount ?? 0}`;

  document.getElementById("confirmOrderStatus").textContent = order.orderStatus || "Confirmed";
  document.getElementById("confirmPaymentMethod").textContent = order.paymentMethod || "—";
  document.getElementById("confirmPaymentStatus").textContent = order.paymentStatus || "—";

  const addr = order.deliveryAddress || {};
  document.getElementById("confirmRecipient").textContent =
    [addr.fullName, addr.phone].filter(Boolean).join(" · ") || "—";
  document.getElementById("confirmAddress").textContent =
    [addr.addressLine, addr.city, addr.state, addr.pincode].filter(Boolean).join(", ") || "—";
}

function renderNotFound() {
  notFoundShown = true;
  document.getElementById("confirmationMain").innerHTML = `
    <div class="empty-state">
      <h2>${tr("confirm.unavailableTitle", null, "Order details unavailable")}</h2>
      <p>${tr("confirm.unavailableDesc", null, "We could not find this order or you do not have permission to view it.")}</p>
      <a href="index.html" class="primary-btn" style="display:inline-block;width:auto;padding:12px 24px;">${tr("checkout.returnMarket", null, "Back to Marketplace")}</a>
    </div>
  `;
}

if (window.GWP_I18N) {
  window.GWP_I18N.onChange(() => {
    if (currentRenderedOrder) renderOrder(currentRenderedOrder);
    else if (notFoundShown) renderNotFound();
  });
}

const params = new URLSearchParams(window.location.search);
const docId = params.get("docId");
const orderIdParam = params.get("orderId");

let cachedOrder = null;
try {
  const cachedRaw = sessionStorage.getItem("lastConfirmedOrder");
  cachedOrder = cachedRaw ? JSON.parse(cachedRaw) : null;
} catch {
  cachedOrder = null;
}

if (
  cachedOrder &&
  ((!docId && !orderIdParam) ||
    (docId && cachedOrder.firestoreDocId === docId) ||
    (orderIdParam && cachedOrder.orderId === orderIdParam))
) {
  renderOrder(cachedOrder);
} else if (docId && auth && db) {
  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      renderNotFound();
      return;
    }
    try {
      const snap = await getDoc(doc(db, "orders", docId));
      if (!snap.exists()) {
        renderNotFound();
        return;
      }
      const order = snap.data();
      if (order.buyerUid !== user.uid) {
        renderNotFound();
        return;
      }
      renderOrder(order);
    } catch {
      renderNotFound();
    }
  });
} else if (orderIdParam && (!auth || !db)) {
  try {
    const demoOrders = JSON.parse(localStorage.getItem("gwp_demo_orders") || "[]");
    const found = demoOrders.find((o) => o.orderId === orderIdParam);
    if (found) renderOrder(found);
    else renderNotFound();
  } catch {
    renderNotFound();
  }
} else {
  renderNotFound();
}
