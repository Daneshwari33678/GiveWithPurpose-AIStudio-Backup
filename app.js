import { auth, db } from "./firebase.js";
import {
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged,
    sendPasswordResetEmail
}
  from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";
import { collection, addDoc, getDocs, getDoc, doc, query, where,
         updateDoc, increment, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js";

const tr = (key, vars, fallback) =>
  window.GWP_I18N ? window.GWP_I18N.t(key, vars) : (fallback ?? key);

let currentUser = null, userData = null, selectedNgo = null;
let lastLoadedNgos = null;
const ngoCache = {};
const ngoDetailsCache = {};
window.ngoDetailsCache = ngoDetailsCache;

function updateAuthButtonLabels() {
  const btn = document.querySelector(".login-btn");
  if (btn) {
    btn.textContent = currentUser
      ? tr("nav.logout", null, "Logout")
      : tr("nav.login", null, "Login");
  }
  const ngoNavBtn = document.getElementById("ngoPortalNavBtn");
  if (ngoNavBtn && ngoNavBtn.style.display !== "none") {
    ngoNavBtn.textContent = tr("nav.ngoDashboard", null, "🏢 NGO Dashboard");
  }
}

// ---------- Auth state ----------
if (auth && db) {
  onAuthStateChanged(auth, async (user) => {
    currentUser = user;
    userData = user ? (await getDoc(doc(db, "users", user.uid))).data() : null;
    const btn = document.querySelector(".login-btn");
    btn.textContent = user ? tr("nav.logout", null, "Logout") : tr("nav.login", null, "Login");
    btn.onclick = user ? () => signOut(auth) : () => window.openLogin();
    const ngoNavBtn = document.getElementById("ngoPortalNavBtn");
    if (ngoNavBtn) {
      if (userData?.role === "ngo") {
        ngoNavBtn.style.display = "inline-block";
        ngoNavBtn.href = "ngo-portal.html#dashboard";
        ngoNavBtn.textContent = tr("nav.ngoDashboard", null, "🏢 NGO Dashboard");
      } else {
        ngoNavBtn.style.display = "none";
      }
    }
    loadNgos(userData?.city || "");
  });
}

// ---------- Login ----------
document.getElementById("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = document.getElementById("loginMsg");
  if (!auth) {
    msg.textContent = tr("msg.firebaseNotConfiguredLogin", null, "Firebase is not configured. Set FIREBASE_API_KEY in environment to enable login.");
    return;
  }
  try {
    await signInWithEmailAndPassword(auth,
      document.getElementById("loginEmail").value,
      document.getElementById("loginPassword").value);
    msg.textContent = tr("msg.loggedIn", null, "✓ Logged in");
    setTimeout(() => closeModal("loginModal"), 1000);
  } catch (err) { msg.textContent = err.message; }
});

async function ensureUserData() {
  if (!userData && currentUser) {
    const snap = await getDoc(doc(db, "users", currentUser.uid));
    userData = snap.data();
    if (userData) loadNgos(userData.city);
  }
  return userData;
}

function compressImage(file, maxSize = 600) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = img.width * scale;
      c.height = img.height * scale;
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL("image/jpeg", 0.6));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

// ---------- Sell / list an item ----------
const origSubmitSell = window.submitSell;
window.submitSell = async () => {
  if (!auth || !db) return origSubmitSell ? origSubmitSell() : alert(tr("msg.firebaseNotConfigured", null, "Firebase is not configured."));
  if (!currentUser) return alert(tr("msg.pleaseLoginFirst", null, "Please log in first"));
  if (!(await ensureUserData())) return alert(tr("msg.profileNotFound", null, "Profile not found. Please log out and sign up again."));
  const title = document.getElementById("sellTitle").value.trim();
  const category = document.getElementById("sellCategory").value.toLowerCase();
  const price = Number(document.getElementById("sellPrice").value);
  const description = document.getElementById("sellDescription").value.trim();
  const condition = document.getElementById("sellCondition").value;
  if (!title || !price || !description || !condition)
    return alert(tr("msg.fillAllFields", null, "Please fill all fields"));

  const submitBtn = document.getElementById("sellSubmitBtn");
  if (submitBtn) submitBtn.disabled = true;

  try {
    let photo = null;
    if (typeof window.gwpEnsurePhotoModerated === "function") {
      const mod = await window.gwpEnsurePhotoModerated({ title, category, description });
      if (!mod.ok) return;
      photo = mod.photo;
    } else {
      const file = document.getElementById("sellPhoto").files[0];
      photo = file ? await compressImage(file) : null;
    }

    const sellerPhone = document.getElementById("sellPhone")?.value.trim() || "";
    await addDoc(collection(db, "listings"), {
      title, category, price, description, condition, type: "sell",
      photo,
      moderationStatus: photo ? "approved" : "none",
      sellerUid: currentUser.uid, sellerName: userData.name,
      sellerEmail: userData.email || currentUser.email || "",
      sellerPhone,
      city: userData.city, status: "available",
      createdAt: serverTimestamp()
    });
    if (typeof window.gwpResetSellPhoto === "function") window.gwpResetSellPhoto();
    alert(tr("msg.itemListed", null, "Item listed!"));
    loadListings();
    closeModal("sellModal");
  } catch (err) {
    alert(err.message);
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
};

const escHtml = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function renderFirestoreNgos(docs) {
  window.__gwpUsingFirestoreNgos = true;
  document.querySelector(".ngo-list").innerHTML = docs.map((n) => {
    ngoCache[n.id] = n.name;
    ngoDetailsCache[n.id] = n;
    const badgeText = n.isDemo
      ? tr("ngo.verifiedDemo", null, "✓ Verified · Pre-Verified Demo Account")
      : tr("ngo.verifiedOrg", null, "✓ Verified organisation");
    const booksBadge = n.needsBooks > 0
      ? `<b>${escHtml(tr("ngo.booksCount", { count: n.needsBooks }, `📚 ${n.needsBooks} Books`))}</b>`
      : "";
    const clothesBadge = n.needsClothes > 0
      ? `<b>${escHtml(tr("ngo.clothesCount", { count: n.needsClothes }, `👕 ${n.needsClothes} Clothes`))}</b>`
      : "";
    return `
    <div class="ngo-card" onclick="openNgoDetails('${escHtml(n.id)}')" role="button" tabindex="0">
      <div class="ngo-top">
        <div class="ngo-logo">${escHtml((n.name || "N")[0])}</div>
        <div><h3>${escHtml(n.name)}</h3><span class="verified">${escHtml(badgeText)}</span></div>
      </div>
      <p>${escHtml(n.focus || "")}</p>
      <div class="need-box"><span>${escHtml(tr("ngo.currentlyNeeded", null, "Currently needed"))}</span>
        <div class="needs">
          ${booksBadge}
          ${clothesBadge}
        </div>
      </div>
      <div class="ngo-bottom"><span>📍 ${escHtml(n.city || "")}</span>
        <button onclick="event.stopPropagation(); openDonation('${escHtml(n.id)}')">${escHtml(tr("ngo.donateBtn", null, "Donate"))}</button></div>
    </div>`;
  }).join("");
}

// ---------- Verified NGOs (Demo + Admin-Approved; Pending NGOs stay hidden) ----------
async function loadNgos(city) {
  if (!db) return;
  const snap = await getDocs(query(collection(db, "ngos"), where("verified", "==", true)));
  if (snap.empty) return; // keeps fallback demo cards if Firestore ngos not seeded yet

  const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  if (city) {
    docs.sort((a, b) => Number((b.city || "") === city) - Number((a.city || "") === city));
  }
  lastLoadedNgos = docs;
  renderFirestoreNgos(docs);
}

// ---------- Donate ----------
const origOpenDonation = window.openDonation;
window.openDonation = (ngoId) => {
  selectedNgo = ngoId ? { id: ngoId, name: ngoCache[ngoId] } : null;
  origOpenDonation();
};

const origSubmitDonation = window.submitDonation;
window.submitDonation = async () => {
  if (!auth || !db) return origSubmitDonation ? origSubmitDonation() : alert(tr("msg.firebaseNotConfigured", null, "Firebase is not configured."));
  if (!currentUser) return alert(tr("msg.pleaseLoginFirst", null, "Please log in first"));
  if (!(await ensureUserData())) return alert(tr("msg.profileNotFound", null, "Profile not found. Please log out and sign up again."));
  const rawQty = document.getElementById("donationQuantity").value.trim();
  const quantity = Number(rawQty);
  if (!rawQty || !Number.isFinite(quantity) || quantity < 1 || !Number.isInteger(quantity)) {
    return alert(tr("msg.enterValidQty", null, "Please enter a valid quantity (1 or more)."));
  }
  try {
    await addDoc(collection(db, "donations"), {
      donorUid: currentUser.uid,
      ngoId: selectedNgo?.id ?? null, ngoName: selectedNgo?.name ?? null,
      type: document.getElementById("donationType").value,
      quantity,
      delivery: document.getElementById("donationDelivery").value,
      status: "pending", createdAt: serverTimestamp()
    });
    await updateDoc(doc(db, "users", currentUser.uid), { points: increment(quantity * 5) });
    alert(tr("msg.donationCreated", null, "Donation created! Points added."));
    closeModal("donationModal");
  } catch (err) { alert(err.message); }
};

const demoCount = products.length;   // your 6 demo items from script.js

function resolveListingPhoto(title, photo) {
  if (photo) return photo;
  const t = String(title || "").toLowerCase();
  if (t.includes("sweater") || t.includes("woolen")) return "images/woolen_sweater_product.jpg";
  if (t.includes("blue") && (t.includes("t-shirt") || t.includes("tshirt") || t.includes("shirt"))) {
    return "images/blue_tshirt_product.jpg";
  }
  if (t.includes("science")) return "images/ninth_science_textbook.jpg";
  if (t.includes("math")) return "images/maths-book.png";
  if (t.includes("denim") || t.includes("jacket")) return "images/denim-jacket.png";
  if (t.includes("atomic") || t.includes("atomik") || t.includes("habit")) return "images/atomic_habits_book.jpg";
  if (t.includes("potter")) return "images/potter_book_collection.jpg";
  if (t.includes("dress")) return "images/casual_dress_product.jpg";
  if (t.includes("t-shirt") || t.includes("tshirt") || t.includes("shirt")) return "images/cotton_tshirt_product.jpg";
  return null;
}

async function loadListings() {
  if (!db) return;
  products.length = demoCount;       // avoids duplicates on reload
  const snap = await getDocs(query(collection(db, "listings"),
    where("status", "==", "available")));
  snap.docs.forEach(d => {
    const l = d.data();
   products.push({
    id: d.id,
    name: l.title,
    category: l.category,
    price: l.price,
    photo: resolveListingPhoto(l.title, l.photo),
    seller: l.sellerName,
    sellerUid: l.sellerUid || null,
    city: l.city || null,
    sellerEmail: l.sellerEmail || null,
    sellerPhone: l.sellerPhone || null,
    transactions: l.transactions || 0,
    description: l.description || "No description provided yet.",
    condition: l.condition || "Not specified",
    reviews: l.reviews || [],
    icon: l.category === "book" ? "📘" : "👕"
});
  });
  displayProducts(products);
}
loadListings();
window.resetPassword = async () => {
    if (!auth) {
        alert(tr("msg.firebaseNotConfiguredReset", null, "Firebase is not configured. Set FIREBASE_API_KEY in environment to enable password reset."));
        return;
    }
    const email = document.getElementById("loginEmail").value.trim();

    if (!email) {
        alert(tr("msg.enterRegisteredEmail", null, "Please enter your registered email first."));
        return;
    }

    try {
        await sendPasswordResetEmail(auth, email);
        alert(tr("msg.resetEmailSent", null, "Password reset email sent! Check your inbox."));
    } catch (error) {
        alert(error.message);
    }
};

if (window.GWP_I18N) {
  window.GWP_I18N.onChange(() => {
    updateAuthButtonLabels();
    if (lastLoadedNgos && lastLoadedNgos.length) {
      renderFirestoreNgos(lastLoadedNgos);
    }
  });
}