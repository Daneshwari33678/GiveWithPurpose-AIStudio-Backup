import { auth, db } from "./firebase.js";
import { onAuthStateChanged }
  from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";
import { doc, getDoc, collection, query, where, getDocs }
  from "https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js";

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
  if (!orders.length) return "<p>No purchases yet.</p>";
  return orders.map(o => {
    const productName = o.product?.name || o.productName || "Pre-loved Item";
    const qty = o.quantity || 1;
    const total = o.totalAmount ?? ((o.price || 0) * qty);
    const dateStr = formatOrderDate(o);
    return `
      <div class="profile-row purchase-history-row">
        <div>
          <strong>${esc(productName)}</strong>
          <small class="purchase-meta">
            ${esc(o.orderId || "")}${dateStr ? ` · ${esc(dateStr)}` : ""} · Qty ${esc(qty)} · ${esc(o.paymentMethod || "")}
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
      <h2>Preview Profile</h2>
      <p>Local preview mode (configure Firebase to sync across devices)</p>
      <div class="profile-stats">
        <div><strong>0</strong><small>Points</small></div>
        <div><strong>0</strong><small>Donated</small></div>
        <div><strong>${demoOrders.length}</strong><small>Purchases</small></div>
        <div><strong>0</strong><small>Listings</small></div>
      </div>
      <h3>Purchase History</h3>
      ${renderPurchaseHistoryHtml(demoOrders)}
    `;
    return;
  }

  const user = auth.currentUser;
  if (!user) return window.openLogin();

  document.getElementById("profileModal").classList.add("show");
  const body = document.getElementById("profileBody");
  body.innerHTML = "Loading...";

  try {
    const [uSnap, dSnap, lSnap, oSnap] = await Promise.all([
      getDoc(doc(db, "users", user.uid)),
      getDocs(query(collection(db, "donations"), where("donorUid", "==", user.uid))),
      getDocs(query(collection(db, "listings"), where("sellerUid", "==", user.uid))),
      getDocs(query(collection(db, "orders"), where("buyerUid", "==", user.uid)))
    ]);

    const u = uSnap.data();
    if (!u) { body.innerHTML = "Profile not found. Please log out and sign up again."; return; }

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
         ${user.emailVerified ? "✓ Email verified" : "⚠ Email not verified"}</p>

      ${u.role === "ngo" ? `<p><a href="ngo-portal.html#dashboard" class="ngo-portal-cta" style="margin-top:4px;">Open NGO Dashboard →</a></p>` : ""}
      ${u.role === "admin" ? `<p><a href="ngo-portal.html#admin" class="ngo-portal-cta" style="margin-top:4px;">Open Admin Verification Portal →</a></p>` : ""}

      <div class="profile-stats">
        <div><strong>${u.points || 0}</strong><small>Points</small></div>
        <div><strong>${itemsDonated}</strong><small>Items donated</small></div>
        <div><strong>${orders.length}</strong><small>Purchases</small></div>
        <div><strong>${listings.length}</strong><small>Listings</small></div>
      </div>

      <h3>Purchase History</h3>
      ${renderPurchaseHistoryHtml(orders)}

      <h3>My donations</h3>
      ${donations.length ? donations.map(d => `
        <div class="profile-row">
          <span>${esc(d.quantity)} × ${esc(d.type)} → ${esc(d.ngoName || "Any NGO")}</span>
          <small>${esc(d.status)}</small>
        </div>`).join("") : "<p>No donations yet.</p>"}

      <h3>My listings</h3>
      ${listings.length ? listings.map(l => `
        <div class="profile-row">
          <span>${esc(l.title)} · ₹${esc(l.price)}</span>
          <small>${esc(l.status)}</small>
        </div>`).join("") : "<p>No listings yet.</p>"}
    `;
  } catch (err) {
    body.innerHTML = "Could not load profile: " + esc(err.message);
  }
};