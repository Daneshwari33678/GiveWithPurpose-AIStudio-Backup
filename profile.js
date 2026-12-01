import { auth, db } from "./firebase.js";
import { onAuthStateChanged }
  from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";
import { doc, getDoc, collection, query, where, getDocs }
  from "https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js";

const tr = (key, vars, fallback) =>
  window.GWP_I18N ? window.GWP_I18N.t(key, vars) : (fallback ?? key);

const esc = s => String(s ?? "").replace(/[&<>"']/g,
  c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const formatOrderDate = (order) => {
  if (order.createdAt?.seconds) {
    return new Date(order.createdAt.seconds * 1000).toLocaleDateString();
  }
  if (order.createdAtIso) {
    return new Date(order.createdAtIso).toLocaleDateString();
  }
  return "";
};

const renderPurchaseHistoryHtml = (orders) => {
  if (!orders.length) return `<p>${esc(tr("profile.noPurchases", null, "No purchases yet."))}</p>`;
  return orders.map(o => {
    const productName = o.product?.name || o.productName || "Pre-loved Item";
    const qty = o.quantity || 1;
    const total = o.totalAmount ?? ((o.price || 0) * qty);
    const dateStr = formatOrderDate(o);
    const qtyLabel = tr("profile.qtyLabel", { qty }, `Qty ${qty}`);
    return `
      <div class="profile-row purchase-history-row">
        <div>
          <strong>${esc(productName)}</strong>
          <small class="purchase-meta">
            ${esc(o.orderId || "")}${dateStr ? ` · ${esc(dateStr)}` : ""} · ${esc(qtyLabel)} · ${esc(o.paymentMethod || "")}
          </small>
        </div>
        <div class="purchase-right">
          <strong>₹${esc(total)}</strong>
          <span class="order-status-pill">${esc(o.orderStatus || "Confirmed")}</span>
        </div>
      </div>`;
  }).join("");
};

const shouldAutoOpenProfile = () =>
  new URLSearchParams(window.location.search).get("openProfile") === "1";

// show the Profile button only when logged in (or when local preview orders exist without Firebase)
if (auth) {
  onAuthStateChanged(auth, user => {
    document.getElementById("profileBtn").style.display = user ? "inline-block" : "none";
    if (user && shouldAutoOpenProfile()) {
      window.openProfile();
    }
  });
} else {
  const demoOrders = JSON.parse(localStorage.getItem("gwp_demo_orders") || "[]");
  if (demoOrders.length > 0) {
    document.getElementById("profileBtn").style.display = "inline-block";
    if (shouldAutoOpenProfile()) {
      setTimeout(() => window.openProfile(), 100);
    }
  }
}

window.openProfile = async () => {
  if (!auth || !db) {
    const demoOrders = JSON.parse(localStorage.getItem("gwp_demo_orders") || "[]");
    if (!demoOrders.length) return window.openLogin();
    document.getElementById("profileModal").classList.add("show");
    document.getElementById("profileBody").innerHTML = `
      <h2>${esc(tr("profile.previewTitle", null, "Preview Profile"))}</h2>
      <p>${esc(tr("profile.previewSub", null, "Local preview mode (configure Firebase to sync across devices)"))}</p>
      <div class="profile-stats">
        <div><strong>0</strong><small>${esc(tr("profile.points", null, "Points"))}</small></div>
        <div><strong>0</strong><small>${esc(tr("profile.donated", null, "Donated"))}</small></div>
        <div><strong>${demoOrders.length}</strong><small>${esc(tr("profile.purchases", null, "Purchases"))}</small></div>
        <div><strong>0</strong><small>${esc(tr("profile.listings", null, "Listings"))}</small></div>
      </div>
      <h3>${esc(tr("profile.purchaseHistory", null, "Purchase History"))}</h3>
      ${renderPurchaseHistoryHtml(demoOrders)}
    `;
    return;
  }

  const user = auth.currentUser;
  if (!user) return window.openLogin();

  document.getElementById("profileModal").classList.add("show");
  const body = document.getElementById("profileBody");
  body.innerHTML = esc(tr("modal.loading", null, "Loading..."));

  try {
    const [uSnap, dSnap, lSnap, oSnap] = await Promise.all([
      getDoc(doc(db, "users", user.uid)),
      getDocs(query(collection(db, "donations"), where("donorUid", "==", user.uid))),
      getDocs(query(collection(db, "listings"), where("sellerUid", "==", user.uid))),
      getDocs(query(collection(db, "orders"), where("buyerUid", "==", user.uid)))
    ]);

    const u = uSnap.data();
    if (!u) { body.innerHTML = esc(tr("msg.profileNotFound", null, "Profile not found. Please log out and sign up again.")); return; }

    // newest first (sorted here to avoid needing a Firestore index)
    const donations = dSnap.docs.map(d => d.data())
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    const listings = lSnap.docs.map(d => d.data());
    const orders = oSnap.docs.map(d => d.data())
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    const itemsDonated = donations.reduce((sum, d) => sum + (d.quantity || 0), 0);

    body.innerHTML = `
      <h2>${esc(u.name)}</h2>
      <p>${esc(u.email)} · 📍 ${esc(u.city)}<br>
         ${user.emailVerified
           ? esc(tr("profile.emailVerified", null, "✓ Email verified"))
           : esc(tr("profile.emailNotVerified", null, "⚠ Email not verified"))}</p>

      ${u.role === "ngo" ? `<p><a href="ngo-portal.html#dashboard" class="ngo-portal-cta" style="margin-top:4px;">${esc(tr("profile.openNgoDashboard", null, "Open NGO Dashboard →"))}</a></p>` : ""}

      <div class="profile-stats">
        <div><strong>${u.points || 0}</strong><small>${esc(tr("profile.points", null, "Points"))}</small></div>
        <div><strong>${itemsDonated}</strong><small>${esc(tr("profile.itemsDonated", null, "Items donated"))}</small></div>
        <div><strong>${orders.length}</strong><small>${esc(tr("profile.purchases", null, "Purchases"))}</small></div>
        <div><strong>${listings.length}</strong><small>${esc(tr("profile.listings", null, "Listings"))}</small></div>
      </div>

      <h3>${esc(tr("profile.purchaseHistory", null, "Purchase History"))}</h3>
      ${renderPurchaseHistoryHtml(orders)}

      <h3>${esc(tr("profile.myDonations", null, "My donations"))}</h3>
      ${donations.length ? donations.map(d => `
        <div class="profile-row">
          <span>${esc(d.quantity)} × ${esc(d.type)} → ${esc(d.ngoName || tr("profile.anyNgo", null, "Any NGO"))}</span>
          <small>${esc(d.status)}</small>
        </div>`).join("") : `<p>${esc(tr("profile.noDonations", null, "No donations yet."))}</p>`}

      <h3>${esc(tr("profile.myListings", null, "My listings"))}</h3>
      ${listings.length ? listings.map(l => `
        <div class="profile-row">
          <span>${esc(l.title)} · ₹${esc(l.price)}</span>
          <small>${esc(l.status)}</small>
        </div>`).join("") : `<p>${esc(tr("profile.noListings", null, "No listings yet."))}</p>`}
    `;
  } catch (err) {
    body.innerHTML = esc(tr("profile.loadError", { msg: err.message }, "Could not load profile: " + err.message));
  }
};

if (window.GWP_I18N) {
  window.GWP_I18N.onChange(() => {
    const btn = document.getElementById("profileBtn");
    if (btn) btn.textContent = tr("nav.profile", null, "👤 Profile");
    if (document.getElementById("profileModal")?.classList.contains("show")) {
      window.openProfile();
    }
  });
}