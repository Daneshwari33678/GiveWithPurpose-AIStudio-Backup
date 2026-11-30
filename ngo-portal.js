import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendEmailVerification
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  query,
  where,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js";
import { auth, db, firebaseConfig } from "./firebase.js";

const DEMO_NGOS = window.DEMO_NGOS || [];
const LOCAL_NGOS_KEY = "gwp_local_ngos";
const LOCAL_SESSION_NGO_KEY = "gwp_local_active_ngo";

let currentUser = null;
let currentUserDoc = null;
let currentNgoDoc = null;
let adminBearerToken = null; // Kept strictly in JS memory (never in localStorage/sessionStorage)
let isSubmittingNgoRegistration = false;

const isFirebaseReady = Boolean(auth && db && firebaseConfig);

// ---------- Registration Error Formatter ----------
function formatRegistrationError(err) {
  const code = err?.code || "";
  const message = String(err?.message || "");
  if (code === "permission-denied" || message.toLowerCase().includes("missing or insufficient permissions")) {
    return "Missing or insufficient Firestore permissions. Please ensure Firestore rules allow authenticated NGOs to create Pending Verification applications.";
  }
  if (code === "auth/weak-password") {
    return "Password must be at least 6 characters.";
  }
  if (code === "auth/invalid-email") {
    return "Please enter a valid organisation email address.";
  }
  return message || "Registration failed. Please check your details and try again.";
}

// ---------- Tab switching ----------
const tabButtons = document.querySelectorAll(".tab-btn");
const tabPanels = document.querySelectorAll(".tab-panel");

function switchTab(tabName) {
  tabButtons.forEach((btn) => btn.classList.toggle("active", btn.dataset.tab === tabName));
  tabPanels.forEach((panel) => panel.classList.toggle("active", panel.id === `tab-${tabName}`));
}

tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

document.getElementById("goToLoginTabBtn").addEventListener("click", () => switchTab("auth"));

if (window.location.hash === "#admin") {
  switchTab("admin");
} else if (window.location.hash === "#dashboard") {
  switchTab("dashboard");
}

// ---------- Local preview storage helpers (used only when Firebase env vars are unset) ----------
function getLocalNgos() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_NGOS_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveLocalNgos(list) {
  localStorage.setItem(LOCAL_NGOS_KEY, JSON.stringify(list));
}

function getLocalActiveNgoId() {
  return sessionStorage.getItem(LOCAL_SESSION_NGO_KEY) || "";
}

function setLocalActiveNgoId(id) {
  if (id) sessionStorage.setItem(LOCAL_SESSION_NGO_KEY, id);
  else sessionStorage.removeItem(LOCAL_SESSION_NGO_KEY);
}

// ---------- Demo NGO Catalog Rendering (never displays passwords) ----------
function renderDemoCatalog() {
  const container = document.getElementById("demoCatalogList");
  container.innerHTML = "";
  const localNgos = getLocalNgos();

  DEMO_NGOS.forEach((ngo) => {
    const tile = document.createElement("div");
    tile.className = "demo-ngo-tile";

    const head = document.createElement("div");
    head.className = "demo-ngo-tile-head";
    const name = document.createElement("h3");
    name.textContent = ngo.name;
    const badge = document.createElement("span");
    badge.className = "badge badge-demo";
    badge.textContent = "Pre-Verified Demo";
    head.append(name, badge);

    const city = document.createElement("p");
    city.textContent = `📍 ${ngo.city}, ${ngo.state} · ${ngo.focus}`;

    const email = document.createElement("p");
    email.textContent = `Email: ${ngo.contactEmail}`;

    const needs = document.createElement("p");
    needs.textContent = `Needs: 📚 ${ngo.needsBooks} Books · 👕 ${ngo.needsClothes} Clothes`;

    const actions = document.createElement("div");
    actions.style.marginTop = "8px";
    actions.style.display = "flex";
    actions.style.gap = "8px";
    actions.style.flexWrap = "wrap";

    const fillBtn = document.createElement("button");
    fillBtn.type = "button";
    fillBtn.className = "mini-btn";
    fillBtn.textContent = "Use Email in Login";
    fillBtn.addEventListener("click", () => {
      document.getElementById("ngoLoginEmail").value = ngo.contactEmail;
      document.getElementById("ngoLoginPassword").focus();
    });
    actions.appendChild(fillBtn);

    if (!isFirebaseReady) {
      const initializedLocal = localNgos.find((item) => item.id === ngo.id);
      if (initializedLocal) {
        const previewBtn = document.createElement("button");
        previewBtn.type = "button";
        previewBtn.className = "secondary-btn";
        previewBtn.style.padding = "5px 10px";
        previewBtn.style.fontSize = "12px";
        previewBtn.textContent = "Preview Dashboard →";
        previewBtn.addEventListener("click", () => {
          setLocalActiveNgoId(initializedLocal.id);
          refreshPortalState();
          switchTab("dashboard");
        });
        actions.appendChild(previewBtn);
      }
    }

    tile.append(head, city, email, needs, actions);
    container.appendChild(tile);
  });
}

// ---------- Header & Auth State ----------
const userLabel = document.getElementById("portalUserLabel");
const logoutBtn = document.getElementById("portalLogoutBtn");

logoutBtn.addEventListener("click", async () => {
  adminBearerToken = null;
  if (isFirebaseReady && auth.currentUser) {
    await signOut(auth);
  } else {
    setLocalActiveNgoId("");
    refreshPortalState();
  }
});

// ---------- Render NGO Dashboard ----------
function computeRequirementTotals(requirements) {
  return requirements.reduce(
    (acc, req) => {
      const remaining = Math.max(0, Number(req.quantityNeeded) || 0);
      if ((req.category || "").toLowerCase() === "clothes") acc.clothes += remaining;
      else acc.books += remaining;
      return acc;
    },
    { books: 0, clothes: 0 }
  );
}

async function saveNgoRequirements(ngoId, requirements) {
  const totals = computeRequirementTotals(requirements);
  if (isFirebaseReady && currentUser) {
    await updateDoc(doc(db, "ngos", ngoId), {
      requirements,
      needsBooks: totals.books,
      needsClothes: totals.clothes
    });
  } else {
    const localList = getLocalNgos();
    const idx = localList.findIndex((item) => item.id === ngoId);
    if (idx >= 0) {
      localList[idx].requirements = requirements;
      localList[idx].needsBooks = totals.books;
      localList[idx].needsClothes = totals.clothes;
      saveLocalNgos(localList);
    }
  }
  currentNgoDoc.requirements = requirements;
  currentNgoDoc.needsBooks = totals.books;
  currentNgoDoc.needsClothes = totals.clothes;
  renderDashboard(currentNgoDoc);
}

async function renderIncomingDonations(ngoId) {
  const box = document.getElementById("dashIncomingDonations");
  box.textContent = "Loading...";
  if (!isFirebaseReady || !currentUser) {
    document.getElementById("dashDonationsCount").textContent = "0";
    box.textContent = "Incoming donor submissions appear here when connected to Firestore.";
    return;
  }
  try {
    const snap = await getDocs(query(collection(db, "donations"), where("ngoId", "==", ngoId)));
    const donations = snap.docs
      .map((d) => d.data())
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    document.getElementById("dashDonationsCount").textContent = String(donations.length);
    if (!donations.length) {
      box.textContent = "No donations directed to your NGO yet.";
      return;
    }
    box.innerHTML = "";
    donations.forEach((d) => {
      const row = document.createElement("div");
      row.className = "req-item";
      const left = document.createElement("div");
      const strong = document.createElement("strong");
      strong.textContent = `${d.quantity} × ${d.type}`;
      const meta = document.createElement("div");
      meta.className = "req-meta";
      meta.textContent = `Delivery: ${d.delivery || "Not specified"}`;
      left.append(strong, meta);

      const badge = document.createElement("span");
      badge.className = "badge badge-verified";
      badge.textContent = d.status || "pending";
      row.append(left, badge);
      box.appendChild(row);
    });
  } catch (err) {
    box.textContent = err.message || "Could not load donations.";
  }
}

function renderDashboard(ngo) {
  const emptyEl = document.getElementById("ngoDashboardEmpty");
  const contentEl = document.getElementById("ngoDashboardContent");

  if (!ngo) {
    emptyEl.style.display = "block";
    contentEl.style.display = "none";
    return;
  }

  emptyEl.style.display = "none";
  contentEl.style.display = "block";

  const statusVal = ngo.verificationStatus || (ngo.verified ? "Verified" : "Pending Verification");
  const isRejected = !ngo.verified && statusVal === "Rejected";

  const banner = document.getElementById("ngoVerificationBanner");
  banner.className = "notice-banner " + (ngo.verified ? "notice-info" : isRejected ? "notice-danger" : "notice-warning");
  banner.innerHTML = "";

  const bannerText = document.createElement("span");
  if (ngo.verified && ngo.isDemo) {
    bannerText.textContent =
      "✓ Verified (Pre-Verified Demonstration Account) — Sample demo profile for presentation only (not a government-verified entity; cannot approve other NGOs).";
  } else if (ngo.verified) {
    bannerText.textContent = "✓ Verified NGO — Your organisation and requirements are live in the public Donate section.";
  } else if (isRejected) {
    bannerText.textContent =
      "✕ Application Rejected — Your registration was not approved by an administrator and is hidden from public listings.";
  } else {
    bannerText.textContent =
      "⏳ Pending Verification — Your registration is awaiting approval by an authorised administrator before appearing publicly.";
  }
  const statusPill = document.createElement("span");
  statusPill.className = "badge " + (ngo.verified ? "badge-verified" : isRejected ? "badge-rejected" : "badge-pending");
  statusPill.textContent = statusVal;
  banner.append(bannerText, statusPill);

  const requirements = Array.isArray(ngo.requirements) ? ngo.requirements : [];
  document.getElementById("dashBooksNeed").textContent = String(ngo.needsBooks ?? 0);
  document.getElementById("dashClothesNeed").textContent = String(ngo.needsClothes ?? 0);
  document.getElementById("dashReqCount").textContent = String(requirements.length);

  // Profile details
  document.getElementById("dashProfileMeta").textContent = ngo.isDemo
    ? "Pre-Verified Demonstration Organisation Profile"
    : "Registered Organisation Profile";

  const regRefNumber = ngo.registrationReferenceNumber || ngo.documentReference || "";
  const docRefLabel = ngo.documentName && ngo.documentName !== regRefNumber ? ngo.documentName : "";

  const profileBox = document.getElementById("dashProfileDetails");
  profileBox.innerHTML = "";
  const profileRows = [
    ["Organisation", ngo.name],
    ["Registration Type", ngo.registrationType],
    ["Registration Ref. No.", regRefNumber],
    ["Document Reference", docRefLabel],
    ["Verification", statusVal],
    ["Focus Area", ngo.focus],
    ["City", ngo.city],
    ["Address", ngo.address],
    ["Email", ngo.contactEmail],
    ["Phone", ngo.contactPhone],
    ["Hours", ngo.timings || "Mon - Sat, 9:30 AM - 5:30 PM"]
  ];
  profileRows.forEach(([label, val]) => {
    if (!val) return;
    const row = document.createElement("div");
    row.className = "req-item";
    const s = document.createElement("span");
    s.style.color = "var(--muted)";
    s.style.fontSize = "13px";
    s.textContent = label;
    const b = document.createElement("strong");
    b.style.fontSize = "13px";
    b.style.textAlign = "right";
    b.textContent = val;
    row.append(s, b);
    profileBox.appendChild(row);
  });

  // Requirements list
  const reqListEl = document.getElementById("dashRequirementsList");
  reqListEl.innerHTML = "";
  if (!requirements.length) {
    const empty = document.createElement("p");
    empty.className = "card-sub";
    empty.textContent = "No donation requirements listed yet. Add one below.";
    reqListEl.appendChild(empty);
  } else {
    requirements.forEach((req, index) => {
      const row = document.createElement("div");
      row.className = "req-item";

      const left = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = `${req.category === "Clothes" ? "👕" : "📚"} ${req.title}`;
      const meta = document.createElement("div");
      meta.className = "req-meta";
      meta.textContent = `Needed: ${req.quantityNeeded} · Fulfilled: ${req.fulfilled || 0} · Urgency: ${req.urgency || "Medium"}${req.notes ? ` · ${req.notes}` : ""}`;
      left.append(title, meta);

      const actions = document.createElement("div");
      actions.className = "req-actions";

      const decBtn = document.createElement("button");
      decBtn.type = "button";
      decBtn.className = "mini-btn";
      decBtn.textContent = "-5";
      decBtn.addEventListener("click", async () => {
        const next = requirements.map((item, i) =>
          i === index ? { ...item, quantityNeeded: Math.max(1, (Number(item.quantityNeeded) || 1) - 5) } : item
        );
        await saveNgoRequirements(ngo.id, next);
      });

      const incBtn = document.createElement("button");
      incBtn.type = "button";
      incBtn.className = "mini-btn";
      incBtn.textContent = "+5";
      incBtn.addEventListener("click", async () => {
        const next = requirements.map((item, i) =>
          i === index ? { ...item, quantityNeeded: (Number(item.quantityNeeded) || 0) + 5 } : item
        );
        await saveNgoRequirements(ngo.id, next);
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "danger-btn";
      delBtn.textContent = "Remove";
      delBtn.addEventListener("click", async () => {
        const next = requirements.filter((_, i) => i !== index);
        await saveNgoRequirements(ngo.id, next);
      });

      actions.append(decBtn, incBtn, delBtn);
      row.append(left, actions);
      reqListEl.appendChild(row);
    });
  }

  renderIncomingDonations(ngo.id);
}

// ---------- Add Requirement Form ----------
document.getElementById("addRequirementForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = document.getElementById("reqFormMsg");
  msg.className = "status-msg";
  if (!currentNgoDoc) return;

  const title = document.getElementById("reqTitle").value.trim();
  const category = document.getElementById("reqCategory").value;
  const qty = Number(document.getElementById("reqQty").value);
  const urgency = document.getElementById("reqUrgency").value;
  const notes = document.getElementById("reqNotes").value.trim();

  if (!title || !Number.isInteger(qty) || qty < 1) {
    msg.className = "status-msg error";
    msg.textContent = "Enter a valid requirement title and quantity (1 or more).";
    return;
  }

  try {
    const existing = Array.isArray(currentNgoDoc.requirements) ? currentNgoDoc.requirements : [];
    const next = [
      ...existing,
      {
        id: `req-${Date.now()}`,
        category,
        title,
        quantityNeeded: qty,
        fulfilled: 0,
        urgency,
        notes
      }
    ];
    await saveNgoRequirements(currentNgoDoc.id, next);
    document.getElementById("addRequirementForm").reset();
    document.getElementById("reqQty").value = "20";
    msg.textContent = "✓ Requirement listing added.";
  } catch (err) {
    msg.className = "status-msg error";
    msg.textContent = err.message;
  }
});

// ---------- NGO Login ----------
document.getElementById("ngoLoginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = document.getElementById("ngoLoginMsg");
  msg.className = "status-msg";
  msg.textContent = "";

  const email = document.getElementById("ngoLoginEmail").value.trim();
  const password = document.getElementById("ngoLoginPassword").value;

  if (!isFirebaseReady) {
    const found = getLocalNgos().find(
      (n) => (n.contactEmail || "").toLowerCase() === email.toLowerCase()
    );
    if (!found) {
      msg.className = "status-msg error";
      msg.textContent =
        "No matching NGO found in local preview. Register a new NGO or initialise Demo NGOs in the Admin tab.";
      return;
    }
    setLocalActiveNgoId(found.id);
    await refreshPortalState();
    switchTab("dashboard");
    return;
  }

  try {
    await signInWithEmailAndPassword(auth, email, password);
    msg.textContent = "✓ Signed in.";
    switchTab("dashboard");
  } catch (err) {
    msg.className = "status-msg error";
    msg.textContent = err.message;
  }
});

// ---------- Normal NGO Registration (Always starts as Pending Verification) ----------
document.getElementById("ngoRegisterForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = document.getElementById("ngoRegisterMsg");
  const submitBtn = document.getElementById("ngoRegisterBtn");
  msg.className = "status-msg";
  msg.textContent = "";

  const name = document.getElementById("regNgoName").value.trim();
  const email = document.getElementById("regNgoEmail").value.trim();
  const password = document.getElementById("regNgoPassword").value;
  const registrationType = document.getElementById("regNgoType").value.trim();
  const city = document.getElementById("regNgoCity").value.trim();
  const phone = document.getElementById("regNgoPhone").value.trim();
  const address = document.getElementById("regNgoAddress").value.trim();
  const focus = document.getElementById("regNgoFocus").value.trim();
  const description = document.getElementById("regNgoDesc").value.trim();
  const registrationReferenceNumber = document.getElementById("regNgoRefNumber").value.trim();
  const documentReferenceInput = document.getElementById("regNgoDocRef").value.trim();
  const booksNeed = Math.max(0, parseInt(document.getElementById("regBooksNeed").value || "0", 10) || 0);
  const clothesNeed = Math.max(0, parseInt(document.getElementById("regClothesNeed").value || "0", 10) || 0);

  if (!name || !email || !registrationType || !city || !phone || !address || !focus || !description) {
    msg.className = "status-msg error";
    msg.textContent = "Please complete all required organisation fields.";
    return;
  }

  if (password.length < 6) {
    msg.className = "status-msg error";
    msg.textContent = "Password must be at least 6 characters.";
    return;
  }

  if (!registrationReferenceNumber) {
    msg.className = "status-msg error";
    msg.textContent = "Please enter your government registration certificate or reference number.";
    return;
  }

  const documentReference = documentReferenceInput || registrationReferenceNumber;

  const initialRequirements = [];
  if (booksNeed > 0) {
    initialRequirements.push({
      id: `req-${Date.now()}-b`,
      category: "Books",
      title: "Books & Study Materials",
      quantityNeeded: booksNeed,
      fulfilled: 0,
      urgency: "Medium",
      notes: ""
    });
  }
  if (clothesNeed > 0) {
    initialRequirements.push({
      id: `req-${Date.now()}-c`,
      category: "Clothes",
      title: "Clean Reusable Clothes",
      quantityNeeded: clothesNeed,
      fulfilled: 0,
      urgency: "Medium",
      notes: ""
    });
  }

  const ngoDocPayload = {
    name,
    registrationType,
    registrationReferenceNumber,
    documentReference,
    documentName: documentReferenceInput || "",
    focus,
    description,
    city,
    address,
    contactEmail: email,
    contactPhone: phone,
    timings: "Mon - Sat, 9:30 AM - 5:30 PM",
    needsBooks: booksNeed,
    needsClothes: clothesNeed,
    requirements: initialRequirements,
    verified: false,
    verificationStatus: "Pending Verification",
    isDemo: false,
    canApproveNgos: false
  };

  submitBtn.disabled = true;
  isSubmittingNgoRegistration = true;

  try {
    if (!isFirebaseReady) {
      const localNgos = getLocalNgos();
      if (localNgos.some((n) => (n.contactEmail || "").toLowerCase() === email.toLowerCase())) {
        throw new Error("An NGO with this email is already registered.");
      }
      const newId = `ngo-${Date.now()}`;
      localNgos.unshift({
        id: newId,
        ...ngoDocPayload,
        createdAtIso: new Date().toISOString()
      });
      saveLocalNgos(localNgos);
      setLocalActiveNgoId(newId);
      document.getElementById("ngoRegisterForm").reset();
      msg.textContent =
        "✓ NGO registration submitted! Your reference number is saved and status is Pending Verification until an administrator approves it.";
      isSubmittingNgoRegistration = false;
      await refreshPortalState();
      switchTab("dashboard");
      return;
    }

    msg.textContent = "Creating organisation account...";
    let uid = null;
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      uid = cred.user.uid;
      sendEmailVerification(cred.user).catch(() => {});
    } catch (authErr) {
      if (authErr.code === "auth/email-already-in-use") {
        try {
          const cred = await signInWithEmailAndPassword(auth, email, password);
          uid = cred.user.uid;
          const existingNgo = await getDoc(doc(db, "ngos", uid)).catch(() => null);
          if (existingNgo && existingNgo.exists()) {
            throw new Error("An NGO with this email is already registered. Please sign in using NGO Sign In.");
          }
        } catch (signInErr) {
          if (signInErr.message && signInErr.message.includes("already registered")) {
            throw signInErr;
          }
          throw new Error("An account with this email already exists. Please use NGO Sign In or enter the existing password.");
        }
      } else {
        throw authErr;
      }
    }

    // Save user profile (if not already present) and NGO application in Firestore
    msg.textContent = "Saving NGO application...";
    const existingUserSnap = await getDoc(doc(db, "users", uid)).catch(() => null);
    if (!existingUserSnap || !existingUserSnap.exists()) {
      await setDoc(doc(db, "users", uid), {
        name,
        email,
        city,
        role: "ngo",
        isDemo: false,
        canApproveNgos: false,
        points: 0,
        successfulTransactions: 0,
        createdAt: serverTimestamp()
      });
    }

    await setDoc(doc(db, "ngos", uid), {
      ...ngoDocPayload,
      ownerUid: uid,
      createdAt: serverTimestamp()
    });

    document.getElementById("ngoRegisterForm").reset();
    msg.textContent =
      "✓ NGO registered successfully! Your application is Pending Verification until approved by an administrator.";
    isSubmittingNgoRegistration = false;
    await refreshPortalState();
    switchTab("dashboard");
  } catch (err) {
    msg.className = "status-msg error";
    msg.textContent = formatRegistrationError(err);
  } finally {
    isSubmittingNgoRegistration = false;
    submitBtn.disabled = false;
  }
});

// ---------- Admin Verification & Demo Account Initialisation ----------
let needsFirstRunAdminSetup = false;

async function refreshAdminUi() {
  const blockedBanner = document.getElementById("adminBlockedBanner");
  const authCard = document.getElementById("adminAuthCard");
  const controls = document.getElementById("adminControls");

  // Explicitly block demo NGOs and non-admin NGO accounts from verifying other NGOs
  if (currentUserDoc && (currentUserDoc.isDemo || currentUserDoc.role === "ngo" || currentUserDoc.canApproveNgos === false && currentUserDoc.role !== "admin")) {
    blockedBanner.style.display = "flex";
    authCard.style.display = "none";
    controls.style.display = "none";
    return;
  }
  if (currentNgoDoc) {
    blockedBanner.style.display = "flex";
    authCard.style.display = "none";
    controls.style.display = "none";
    return;
  }

  blockedBanner.style.display = "none";

  const isFirestoreAdmin = Boolean(currentUserDoc && currentUserDoc.role === "admin");
  let isServerSessionAdmin = false;
  if (adminBearerToken) {
    try {
      const checkRes = await fetch("/api/admin/session", {
        headers: { Authorization: `Bearer ${adminBearerToken}` }
      });
      isServerSessionAdmin = checkRes.ok;
    } catch {
      isServerSessionAdmin = false;
    }
  }

  if (isFirestoreAdmin || isServerSessionAdmin) {
    authCard.style.display = "none";
    controls.style.display = "block";
    loadAdminNgoQueue();
    return;
  }

  controls.style.display = "none";
  authCard.style.display = "block";

  try {
    const res = await fetch("/api/admin/status");
    const status = await res.json();
    needsFirstRunAdminSetup = Boolean(status.needsFirstRunSetup);
    const subtitle = document.getElementById("adminAuthSubtitle");
    const label = document.getElementById("adminPasscodeLabel");
    const btn = document.getElementById("adminPasscodeBtn");
    if (needsFirstRunAdminSetup) {
      subtitle.textContent =
        "First-run setup: create an administrator passcode on the server to unlock NGO verification and demo account initialisation.";
      label.textContent = "Create Administrator Passcode (min 6 characters)";
      btn.textContent = "Set & Unlock Admin Panel →";
    } else {
      subtitle.textContent =
        "Enter the administrator passcode (or sign in with an admin account) to approve NGOs and initialise demo accounts.";
      label.textContent = "Administrator Passcode";
      btn.textContent = "Verify Administrator →";
    }
  } catch {
    // Ignore status fetch error
  }
}

document.getElementById("adminPasscodeForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = document.getElementById("adminAuthMsg");
  msg.className = "status-msg";
  msg.textContent = "";

  const passcode = document.getElementById("adminPasscodeInput").value.trim();
  const endpoint = needsFirstRunAdminSetup ? "/api/admin/claim" : "/api/admin/verify";

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passcode })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Administrator verification failed.");
    adminBearerToken = data.token;
    document.getElementById("adminPasscodeInput").value = "";
    await refreshAdminUi();
  } catch (err) {
    msg.className = "status-msg error";
    msg.textContent = err.message;
  }
});

async function loadAdminNgoQueue() {
  const queueEl = document.getElementById("adminNgoQueue");
  const queueMsg = document.getElementById("adminQueueMsg");
  if (queueMsg) {
    queueMsg.className = "status-msg";
    queueMsg.textContent = "";
  }
  queueEl.textContent = "Loading NGOs...";

  let ngos = [];
  if (isFirebaseReady) {
    try {
      const snap = await getDocs(collection(db, "ngos"));
      ngos = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (err) {
      queueEl.textContent =
        "Could not read Firestore NGOs (" + err.message + "). Ensure your signed-in account has role: 'admin' in Firestore.";
      return;
    }
  } else {
    ngos = getLocalNgos();
  }

  // Sort Pending Verification first
  ngos.sort((a, b) => Number(Boolean(a.verified)) - Number(Boolean(b.verified)));

  if (!ngos.length) {
    queueEl.textContent = "No NGOs registered or initialised yet.";
    return;
  }

  queueEl.innerHTML = "";
  ngos.forEach((ngo) => {
    const row = document.createElement("div");
    row.className = "admin-ngo-row";

    const info = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = ngo.name;
    const meta = document.createElement("div");
    meta.className = "req-meta";
    const typeText = ngo.registrationType ? `${ngo.registrationType} · ` : "";
    meta.textContent = `${typeText}${ngo.city || ""} · ${ngo.contactEmail || ""} · ${ngo.isDemo ? "Pre-Verified Demo Account" : "Registered NGO"}`;
    info.append(title, meta);

    const refNumber = ngo.registrationReferenceNumber || ngo.documentReference || "";
    if (refNumber || ngo.documentName) {
      const refMeta = document.createElement("div");
      refMeta.className = "req-meta";
      const parts = [];
      if (refNumber) parts.push(`Ref. No: ${refNumber}`);
      if (ngo.documentName && ngo.documentName !== refNumber) parts.push(`Doc Ref: ${ngo.documentName}`);
      refMeta.textContent = parts.join(" · ");
      info.appendChild(refMeta);
    }

    const right = document.createElement("div");
    right.style.display = "flex";
    right.style.alignItems = "center";
    right.style.gap = "8px";
    right.style.flexWrap = "wrap";

    const statusVal = ngo.verificationStatus || (ngo.verified ? "Verified" : "Pending Verification");
    const isRejected = !ngo.verified && statusVal === "Rejected";

    const badge = document.createElement("span");
    badge.className = "badge " + (ngo.verified ? "badge-verified" : isRejected ? "badge-rejected" : "badge-pending");
    badge.textContent = statusVal;
    right.appendChild(badge);

    if (!ngo.verified) {
      const approveBtn = document.createElement("button");
      approveBtn.type = "button";
      approveBtn.className = "primary-btn";
      approveBtn.style.padding = "7px 12px";
      approveBtn.style.fontSize = "12px";
      approveBtn.textContent = "Approve ✓";
      approveBtn.addEventListener("click", async () => {
        await updateNgoVerification(ngo.id, "Verified");
      });
      right.appendChild(approveBtn);
    }

    if (!ngo.isDemo && statusVal !== "Rejected") {
      const rejectBtn = document.createElement("button");
      rejectBtn.type = "button";
      rejectBtn.className = "danger-btn";
      rejectBtn.textContent = ngo.verified ? "Revoke / Reject" : "Reject";
      rejectBtn.addEventListener("click", async () => {
        await updateNgoVerification(ngo.id, "Rejected");
      });
      right.appendChild(rejectBtn);
    }

    row.append(info, right);
    queueEl.appendChild(row);
  });
}

async function updateNgoVerification(ngoId, statusText) {
  const queueMsg = document.getElementById("adminQueueMsg");
  const verified = statusText === "Verified";
  if (isFirebaseReady) {
    try {
      await updateDoc(doc(db, "ngos", ngoId), {
        verified,
        verificationStatus: statusText,
        approvedAt: verified ? serverTimestamp() : null,
        reviewedAt: serverTimestamp()
      });
      if (queueMsg) {
        queueMsg.className = "status-msg";
        queueMsg.textContent = `✓ Updated organisation status to ${statusText}.`;
      }
    } catch (err) {
      if (queueMsg) {
        queueMsg.className = "status-msg error";
        queueMsg.textContent = "Could not update verification status: " + (err.message || "Permission denied.");
      }
      return;
    }
  } else {
    const list = getLocalNgos();
    const idx = list.findIndex((item) => item.id === ngoId);
    if (idx >= 0) {
      list[idx].verified = verified;
      list[idx].verificationStatus = statusText;
      saveLocalNgos(list);
    }
  }
  loadAdminNgoQueue();
}

// ---------- Initialise 4 Pre-Verified Demo NGOs ----------
document.getElementById("initDemoNgosForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = document.getElementById("initDemoNgosMsg");
  const btn = document.getElementById("initDemoNgosBtn");
  const password = document.getElementById("demoInitPassword").value;

  msg.className = "status-msg";
  msg.textContent = "";

  if (password.length < 6) {
    msg.className = "status-msg error";
    msg.textContent = "Presentation password must be at least 6 characters.";
    return;
  }

  btn.disabled = true;

  if (!isFirebaseReady) {
    const existing = getLocalNgos();
    const merged = [...existing];
    DEMO_NGOS.forEach((demo) => {
      const idx = merged.findIndex((item) => item.id === demo.id);
      const record = { ...demo, createdAtIso: new Date().toISOString() };
      if (idx >= 0) merged[idx] = record;
      else merged.push(record);
    });
    saveLocalNgos(merged);
    document.getElementById("demoInitPassword").value = "";
    msg.textContent = "✓ Initialised 4 pre-verified demo NGO accounts in local preview storage.";
    btn.disabled = false;
    renderDemoCatalog();
    loadAdminNgoQueue();
    return;
  }

  // Use a secondary Firebase app instance so creating/updating demo accounts does NOT sign out the admin
  let secondaryApp = null;
  try {
    secondaryApp = initializeApp(firebaseConfig, `demoSeeder_${Date.now()}`);
    const secondaryAuth = getAuth(secondaryApp);
    const results = [];

    for (const demo of DEMO_NGOS) {
      let uid = null;
      try {
        const cred = await createUserWithEmailAndPassword(secondaryAuth, demo.contactEmail, password);
        uid = cred.user.uid;
      } catch (authErr) {
        if (authErr.code === "auth/email-already-in-use") {
          const cred = await signInWithEmailAndPassword(secondaryAuth, demo.contactEmail, password);
          uid = cred.user.uid;
        } else {
          throw authErr;
        }
      }

      await setDoc(doc(db, "users", uid), {
        name: demo.name,
        email: demo.contactEmail,
        city: demo.city,
        role: "ngo",
        isDemo: true,
        canApproveNgos: false,
        points: 0,
        successfulTransactions: 0,
        createdAt: serverTimestamp()
      });

      await setDoc(doc(db, "ngos", uid), {
        ...demo,
        id: uid,
        ownerUid: uid,
        verified: true,
        verificationStatus: "Verified",
        isDemo: true,
        canApproveNgos: false,
        createdAt: serverTimestamp()
      });

      results.push(demo.name);
      await signOut(secondaryAuth);
    }

    document.getElementById("demoInitPassword").value = "";
    msg.textContent = `✓ Initialised ${results.length} pre-verified demo NGO accounts in Firebase Auth & Firestore.`;
    loadAdminNgoQueue();
  } catch (err) {
    msg.className = "status-msg error";
    msg.textContent = err.message || "Could not initialise demo NGO accounts.";
  } finally {
    if (secondaryApp) {
      await deleteApp(secondaryApp).catch(() => {});
    }
    btn.disabled = false;
  }
});

// ---------- Refresh Portal State ----------
async function refreshPortalState() {
  renderDemoCatalog();

  if (!isFirebaseReady) {
    document.getElementById("previewModeBanner").style.display = "flex";
    const activeId = getLocalActiveNgoId();
    currentNgoDoc = activeId ? getLocalNgos().find((n) => n.id === activeId) || null : null;
    currentUserDoc = currentNgoDoc
      ? { role: "ngo", isDemo: Boolean(currentNgoDoc.isDemo), canApproveNgos: false }
      : null;

    if (currentNgoDoc) {
      userLabel.textContent = `${currentNgoDoc.name} (${currentNgoDoc.isDemo ? "Demo NGO" : "NGO"})`;
      logoutBtn.style.display = "inline-block";
    } else {
      userLabel.textContent = "Preview Mode";
      logoutBtn.style.display = "none";
    }
    renderDashboard(currentNgoDoc);
    await refreshAdminUi();
    return;
  }

  if (currentUser) {
    userLabel.textContent = currentUser.email || "Signed in";
    logoutBtn.style.display = "inline-block";
    try {
      const uSnap = await getDoc(doc(db, "users", currentUser.uid));
      currentUserDoc = uSnap.exists() ? uSnap.data() : null;
      const nSnap = await getDoc(doc(db, "ngos", currentUser.uid));
      currentNgoDoc = nSnap.exists() ? { id: nSnap.id, ...nSnap.data() } : null;
    } catch {
      currentUserDoc = null;
      currentNgoDoc = null;
    }
  } else {
    currentUserDoc = null;
    currentNgoDoc = null;
    userLabel.textContent = "Not signed in";
    logoutBtn.style.display = "none";
  }

  renderDashboard(currentNgoDoc);
  await refreshAdminUi();
}

if (isFirebaseReady) {
  onAuthStateChanged(auth, async (user) => {
    currentUser = user;
    if (isSubmittingNgoRegistration) return;
    await refreshPortalState();
  });
} else {
  refreshPortalState();
}
