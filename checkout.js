import { auth, db } from "./firebase.js";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";
import {
  collection,
  addDoc,
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js";

const productRaw = sessionStorage.getItem("selectedProduct");
const checkoutMain = document.getElementById("checkoutMain");

function isSafeImageSrc(src) {
  if (typeof src !== "string") return false;
  return (
    src.startsWith("images/") ||
    src.startsWith("https://") ||
    src.startsWith("data:image/")
  );
}

function generateOrderId() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randPart = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `GWP-${datePart}-${randPart}`;
}

let parsedProduct = null;
if (productRaw) {
  try {
    parsedProduct = JSON.parse(productRaw);
  } catch {
    parsedProduct = null;
  }
}

if (!parsedProduct) {
  checkoutMain.innerHTML = `
    <div class="empty-state">
      <h2>No item selected for checkout</h2>
      <p>Choose an item from the marketplace first to proceed with checkout.</p>
      <a href="index.html" class="primary-btn" style="display:inline-block;width:auto;padding:12px 24px;">Return to Marketplace</a>
    </div>
  `;
} else {
  const product = parsedProduct;
  const unitPrice = Math.max(0, Number(product.price) || 0);

  let currentUser = null;
  let userProfile = null;
  let selectedMethod = "Demo UPI";

  const thumbEl = document.getElementById("checkoutProductThumb");
  if (isSafeImageSrc(product.photo)) {
    const img = document.createElement("img");
    img.src = product.photo;
    img.alt = product.name || "Product";
    thumbEl.textContent = "";
    thumbEl.appendChild(img);
  } else {
    thumbEl.textContent = product.icon || "📦";
  }

  document.getElementById("checkoutProductCategory").textContent = product.category || "Item";
  document.getElementById("checkoutProductName").textContent = product.name || "Pre-loved Item";
  document.getElementById("checkoutProductSeller").textContent = `Seller: ${product.seller || "Community Member"}`;
  document.getElementById("checkoutProductCondition").textContent = `Condition: ${product.condition || "Not specified"}`;
  document.getElementById("checkoutUnitPrice").textContent = `₹${unitPrice}`;

  const qtyInput = document.getElementById("checkoutQty");
  const placeOrderBtn = document.getElementById("placeOrderBtn");
  const statusMsg = document.getElementById("checkoutStatusMsg");

  function getQuantity() {
    const val = parseInt(qtyInput.value, 10);
    if (Number.isNaN(val) || val < 1) return 1;
    if (val > 20) return 20;
    return val;
  }

  function updateTotals() {
    const qty = getQuantity();
    qtyInput.value = qty;
    const subtotal = unitPrice * qty;
    document.getElementById("summaryQtyLabel").textContent = String(qty);
    document.getElementById("summaryUnitLabel").textContent = `₹${unitPrice}`;
    document.getElementById("summarySubtotal").textContent = `₹${subtotal}`;
    document.getElementById("summaryTotal").textContent = `₹${subtotal}`;
  }

  document.getElementById("qtyDecrease").addEventListener("click", () => {
    qtyInput.value = Math.max(1, getQuantity() - 1);
    updateTotals();
  });

  document.getElementById("qtyIncrease").addEventListener("click", () => {
    qtyInput.value = Math.min(20, getQuantity() + 1);
    updateTotals();
  });

  qtyInput.addEventListener("input", updateTotals);
  updateTotals();

  // Payment method selection
  const optionLabels = document.querySelectorAll(".payment-option");
  optionLabels.forEach((labelEl) => {
    const radio = labelEl.querySelector('input[type="radio"]');
    radio.addEventListener("change", () => {
      optionLabels.forEach((el) => el.classList.remove("selected"));
      labelEl.classList.add("selected");
      selectedMethod = radio.value;
      placeOrderBtn.textContent =
        selectedMethod === "Cash on Delivery"
          ? "Confirm Order (Cash on Delivery) →"
          : "Pay Now →";
    });
  });

  // Auth UI
  const authUserLabel = document.getElementById("authUserLabel");
  const headerAuthBtn = document.getElementById("headerAuthBtn");
  const authPromptBanner = document.getElementById("authPromptBanner");
  const demoModeBanner = document.getElementById("demoModeBanner");
  const authModal = document.getElementById("checkoutAuthModal");

  function openAuthModal() {
    authModal.classList.add("show");
  }

  function closeAuthModal() {
    authModal.classList.remove("show");
  }

  document.getElementById("openAuthModalBtn").addEventListener("click", openAuthModal);
  headerAuthBtn.addEventListener("click", openAuthModal);
  document.getElementById("closeAuthModalBtn").addEventListener("click", closeAuthModal);
  authModal.addEventListener("click", (e) => {
    if (e.target === authModal) closeAuthModal();
  });

  function prefillUserFields() {
    const nameEl = document.getElementById("buyerName");
    const emailEl = document.getElementById("buyerEmail");
    const cityEl = document.getElementById("addressCity");
    if (userProfile?.name && !nameEl.value) nameEl.value = userProfile.name;
    if (currentUser?.email && !emailEl.value) emailEl.value = currentUser.email;
    if (userProfile?.city && !cityEl.value) cityEl.value = userProfile.city;
  }

  if (!auth || !db) {
    demoModeBanner.style.display = "flex";
    authUserLabel.textContent = "Preview Mode";
  } else {
    onAuthStateChanged(auth, async (user) => {
      currentUser = user;
      if (user) {
        authUserLabel.textContent = user.email || "Signed in";
        headerAuthBtn.style.display = "none";
        authPromptBanner.style.display = "none";
        try {
          const snap = await getDoc(doc(db, "users", user.uid));
          userProfile = snap.exists() ? snap.data() : null;
        } catch {
          userProfile = null;
        }
        prefillUserFields();
      } else {
        userProfile = null;
        authUserLabel.textContent = "Not signed in";
        headerAuthBtn.style.display = "inline-block";
        authPromptBanner.style.display = "flex";
      }
    });
  }

  document.getElementById("checkoutLoginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = document.getElementById("checkoutLoginMsg");
    if (!auth) return;
    msg.textContent = "";
    try {
      await signInWithEmailAndPassword(
        auth,
        document.getElementById("checkoutLoginEmail").value.trim(),
        document.getElementById("checkoutLoginPassword").value
      );
      closeAuthModal();
    } catch (err) {
      msg.textContent = err.message;
    }
  });

  document.getElementById("checkoutSignupForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = document.getElementById("checkoutSignupMsg");
    if (!auth || !db) return;
    msg.textContent = "";
    try {
      const name = document.getElementById("checkoutSignupName").value.trim();
      const email = document.getElementById("checkoutSignupEmail").value.trim();
      const password = document.getElementById("checkoutSignupPassword").value;
      const city = document.getElementById("checkoutSignupCity").value.trim();
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      sendEmailVerification(cred.user).catch(() => {});
      await setDoc(doc(db, "users", cred.user.uid), {
        name,
        email,
        city,
        role: "user",
        points: 0,
        successfulTransactions: 0,
        createdAt: serverTimestamp()
      });
      closeAuthModal();
    } catch (err) {
      msg.textContent = err.message;
    }
  });

  // Form validation
  function clearErrors() {
    document.querySelectorAll(".field-error").forEach((el) => {
      el.textContent = "";
    });
    statusMsg.textContent = "";
  }

  function validateDeliveryForm() {
    clearErrors();
    let valid = true;

    const fullName = document.getElementById("buyerName").value.trim();
    const phone = document.getElementById("buyerPhone").value.trim();
    const email = document.getElementById("buyerEmail").value.trim();
    const addressLine = document.getElementById("addressLine").value.trim();
    const city = document.getElementById("addressCity").value.trim();
    const state = document.getElementById("addressState").value.trim();
    const pincode = document.getElementById("addressPincode").value.trim();
    const notes = document.getElementById("deliveryNotes").value.trim();

    if (fullName.length < 2) {
      document.getElementById("errBuyerName").textContent = "Please enter your full name.";
      valid = false;
    }
    if (!/^[0-9+\-\s]{8,15}$/.test(phone)) {
      document.getElementById("errBuyerPhone").textContent = "Enter a valid phone number.";
      valid = false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      document.getElementById("errBuyerEmail").textContent = "Enter a valid email address.";
      valid = false;
    }
    if (addressLine.length < 5) {
      document.getElementById("errAddressLine").textContent = "Please enter your street address.";
      valid = false;
    }
    if (city.length < 2) {
      document.getElementById("errAddressCity").textContent = "Please enter your city.";
      valid = false;
    }
    if (state.length < 2) {
      document.getElementById("errAddressState").textContent = "Please enter your state.";
      valid = false;
    }
    if (!/^[0-9]{5,6}$/.test(pincode)) {
      document.getElementById("errAddressPincode").textContent = "Enter a valid 6-digit PIN code.";
      valid = false;
    }

    if (!valid) return null;
    return { fullName, phone, email, addressLine, city, state, pincode, notes };
  }

  function simulatePayment(method) {
    const overlay = document.getElementById("processingOverlay");
    const spinner = document.getElementById("processingSpinner");
    const check = document.getElementById("processingCheck");
    const title = document.getElementById("processingTitle");
    const desc = document.getElementById("processingDesc");

    spinner.style.display = "block";
    check.style.display = "none";
    title.textContent =
      method === "Demo UPI"
        ? "Processing Demo UPI Payment..."
        : "Authorizing Demo Card Payment...";
    desc.textContent = "Simulating payment confirmation. No real money is charged.";
    overlay.classList.add("show");

    return new Promise((resolve) => {
      setTimeout(() => {
        spinner.style.display = "none";
        check.style.display = "grid";
        title.textContent = "Demo Payment Successful!";
        desc.textContent = "Saving your confirmed order...";
        setTimeout(() => {
          resolve();
        }, 700);
      }, 1300);
    });
  }

  placeOrderBtn.addEventListener("click", async () => {
    const activeUser = currentUser || auth?.currentUser || null;
    if (auth && db && !activeUser) {
      statusMsg.textContent = "Please sign in first to place your order.";
      openAuthModal();
      return;
    }

    const deliveryAddress = validateDeliveryForm();
    if (!deliveryAddress) {
      statusMsg.textContent = "Please fix the highlighted delivery details.";
      return;
    }

    const quantity = getQuantity();
    const totalAmount = unitPrice * quantity;
    const isCod = selectedMethod === "Cash on Delivery";
    const paymentStatus = isCod ? "Pay on Delivery" : "Paid (Demo)";
    const orderId = generateOrderId();

    placeOrderBtn.disabled = true;
    statusMsg.textContent = "";

    try {
      if (!isCod) {
        await simulatePayment(selectedMethod);
      }

      const orderPayload = {
        orderId,
        buyerUid: activeUser ? activeUser.uid : "demo-local-user",
        buyerEmail: activeUser?.email || deliveryAddress.email,
        product: {
          id: product.id || null,
          name: product.name || "Pre-loved Item",
          category: product.category || "item",
          condition: product.condition || "Not specified",
          seller: product.seller || "Community Member",
          photo: isSafeImageSrc(product.photo) ? product.photo : null,
          icon: product.icon || "📦"
        },
        price: unitPrice,
        quantity,
        totalAmount,
        deliveryAddress,
        paymentMethod: selectedMethod,
        paymentStatus,
        orderStatus: "Confirmed",
        createdAtIso: new Date().toISOString()
      };

      let firestoreDocId = null;
      if (auth && db && activeUser) {
        const docRef = await addDoc(collection(db, "orders"), {
          ...orderPayload,
          createdAt: serverTimestamp()
        });
        firestoreDocId = docRef.id;
      } else {
        // Local preview fallback only when Firebase env vars are unconfigured
        const existingDemo = JSON.parse(localStorage.getItem("gwp_demo_orders") || "[]");
        existingDemo.unshift(orderPayload);
        localStorage.setItem("gwp_demo_orders", JSON.stringify(existingDemo.slice(0, 25)));
      }

      sessionStorage.setItem(
        "lastConfirmedOrder",
        JSON.stringify({ ...orderPayload, firestoreDocId })
      );

      const queryStr = firestoreDocId
        ? `?docId=${encodeURIComponent(firestoreDocId)}`
        : `?orderId=${encodeURIComponent(orderId)}`;
      window.location.href = `order-confirmation.html${queryStr}`;
    } catch (err) {
      document.getElementById("processingOverlay").classList.remove("show");
      statusMsg.textContent = err?.message || "Could not place order. Please try again.";
      placeOrderBtn.disabled = false;
    }
  });
}
