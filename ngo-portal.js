import {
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

const tr = (key, vars, fallback) =>
  window.GWP_I18N ? window.GWP_I18N.t(key, vars) : (fallback ?? key);

const DEMO_NGOS = window.DEMO_NGOS || [];
const LOCAL_NGOS_KEY = "gwp_local_ngos";
const LOCAL_SESSION_NGO_KEY = "gwp_local_active_ngo";

let currentUser = null;
let currentUserDoc = null;
let currentNgoDoc = null;
let ngoLoadError = "";
let isSubmittingNgoRegistration = false;
let isSigningInNgo = false;

const isFirebaseReady = Boolean(auth && db && firebaseConfig);

// ---------- Registration Error Formatter ----------
function formatRegistrationError(err) {
  const code = err?.code || "";
  const message = String(err?.message || "");
  if (code === "permission-denied" || message.toLowerCase().includes("missing or insufficient permissions")) {
    return tr("portal.errPermissions", null, "Missing or insufficient Firestore permissions. Please ensure Firestore rules allow authenticated NGOs to create Pending Verification applications.");
  }
  if (code === "auth/weak-password") {
    return tr("portal.errWeakPassword", null, "Password must be at least 6 characters.");
  }
  if (code === "auth/invalid-email") {
    return tr("portal.errInvalidEmail", null, "Please enter a valid organisation email address.");
  }
  return message || tr("portal.errRegFailed", null, "Registration failed. Please check your details and try again.");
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

if (window.location.hash === "#dashboard") {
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
    badge.textContent = tr("portal.preVerifiedBadge", null, "Pre-Verified Demo");
    head.append(name, badge);

    const city = document.createElement("p");
    city.textContent = `📍 ${ngo.city}, ${ngo.state} · ${ngo.focus}`;

    const email = document.createElement("p");
    email.textContent = `${tr("portal.rowEmail", null, "Email")}: ${ngo.contactEmail}`;

    const needs = document.createElement("p");
    needs.textContent = `${tr("ngo.currentlyNeeded", null, "Currently needed")}: ${tr("ngo.booksCount", { count: ngo.needsBooks }, `📚 ${ngo.needsBooks} Books`)} · ${tr("ngo.clothesCount", { count: ngo.needsClothes }, `👕 ${ngo.needsClothes} Clothes`)}`;

    const actions = document.createElement("div");
    actions.style.marginTop = "8px";
    actions.style.display = "flex";
    actions.style.gap = "8px";
    actions.style.flexWrap = "wrap";

    const fillBtn = document.createElement("button");
    fillBtn.type = "button";
    fillBtn.className = "mini-btn";
    fillBtn.textContent = tr("portal.useEmailBtn", null, "Use Email in Login");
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
        previewBtn.textContent = tr("portal.previewDashBtn", null, "Preview Dashboard →");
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
  box.textContent = tr("modal.loading", null, "Loading...");
  if (!isFirebaseReady || !currentUser) {
    document.getElementById("dashDonationsCount").textContent = "0";
    box.textContent = tr("portal.incomingPreview", null, "Incoming donor submissions appear here when connected to Firestore.");
    return;
  }
  try {
    const snap = await getDocs(query(collection(db, "donations"), where("ngoId", "==", ngoId)));
    const donations = snap.docs
      .map((d) => d.data())
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    document.getElementById("dashDonationsCount").textContent = String(donations.length);
    if (!donations.length) {
      box.textContent = tr("portal.noIncoming", null, "No donations directed to your NGO yet.");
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
      meta.textContent = tr("portal.deliveryMeta", { delivery: d.delivery || "Not specified" }, `Delivery: ${d.delivery || "Not specified"}`);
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
  const emptyTitle = emptyEl.querySelector("h2");
  const emptySub = emptyEl.querySelector(".card-sub");
  const emptyBtn = document.getElementById("goToLoginTabBtn");

  if (!ngo) {
    emptyEl.style.display = "block";
    contentEl.style.display = "none";
    if (isFirebaseReady && currentUser) {
      emptyTitle.textContent = ngoLoadError
        ? tr("portal.unableToLoad", null, "Unable to Load NGO Application")
        : tr("portal.noNgoAppTitle", null, "No NGO Application Found");
      emptySub.textContent =
        ngoLoadError ||
        tr("portal.noNgoAppSub", { email: currentUser.email || "user" },
          `Signed in as ${currentUser.email || "user"}, but no NGO record exists for this account yet. Submit the NGO registration form to apply.`);
      emptyBtn.textContent = tr("portal.goToLoginRegBtn", null, "Go to NGO Login & Registration →");
    } else {
      emptyTitle.textContent = tr("portal.dashSignInTitle", null, "Sign in as an NGO");
      emptySub.textContent = tr("portal.dashSignInSub", null,
        "Log in with a verified, demonstration, or newly registered NGO account to view and manage your dashboard.");
      emptyBtn.textContent = tr("portal.goToLoginBtn", null, "Go to NGO Login →");
    }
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
    bannerText.textContent = tr("portal.bannerDemo", null,
      "✓ Verified (Pre-Verified Demonstration Account) — Sample demo profile for presentation only (not a government-verified entity; cannot approve other NGOs).");
  } else if (ngo.verified) {
    bannerText.textContent = tr("portal.bannerVerified", null,
      "✓ Verified NGO — Your organisation and requirements are live in the public Donate section.");
  } else if (isRejected) {
    bannerText.textContent = tr("portal.bannerRejected", null,
      "✕ Application Rejected — Your registration was not approved by an administrator and is hidden from public listings.");
  } else {
    bannerText.textContent = tr("portal.bannerPending", null,
      "⏳ Pending Verification — Your registration is awaiting approval by an authorised administrator before appearing publicly.");
  }
  const statusPill = document.createElement("span");
  statusPill.className = "badge " + (ngo.verified ? "badge-verified" : isRejected ? "badge-rejected" : "badge-pending");
  statusPill.textContent = ngo.verified
    ? tr("portal.statusVerified", null, "Verified")
    : isRejected
      ? tr("portal.statusRejected", null, "Rejected")
      : tr("portal.statusPending", null, "Pending Verification");
  banner.append(bannerText, statusPill);

  const requirements = Array.isArray(ngo.requirements) ? ngo.requirements : [];
  document.getElementById("dashBooksNeed").textContent = String(ngo.needsBooks ?? 0);
  document.getElementById("dashClothesNeed").textContent = String(ngo.needsClothes ?? 0);
  document.getElementById("dashReqCount").textContent = String(requirements.length);

  // Profile details
  document.getElementById("dashProfileMeta").textContent = ngo.isDemo
    ? tr("portal.demoProfileMeta", null, "Pre-Verified Demonstration Organisation Profile")
    : tr("portal.regProfileMeta", null, "Registered Organisation Profile");

  const regRefNumber = ngo.registrationReferenceNumber || ngo.documentReference || "";
  const docRefLabel = ngo.documentName && ngo.documentName !== regRefNumber ? ngo.documentName : "";

  const profileBox = document.getElementById("dashProfileDetails");
  profileBox.innerHTML = "";
  const profileRows = [
    [tr("portal.rowOrg", null, "Organisation"), ngo.name],
    [tr("portal.rowRegType", null, "Registration Type"), ngo.registrationType],
    [tr("portal.rowRegRef", null, "Registration Ref. No."), regRefNumber],
    [tr("portal.rowDocRef", null, "Document Reference"), docRefLabel],
    [tr("portal.rowVerification", null, "Verification"), statusPill.textContent],
    [tr("portal.rowFocus", null, "Focus Area"), ngo.focus],
    [tr("portal.rowCity", null, "City"), ngo.city],
    [tr("portal.rowAddress", null, "Address"), ngo.address],
    [tr("portal.rowEmail", null, "Email"), ngo.contactEmail],
    [tr("portal.rowPhone", null, "Phone"), ngo.contactPhone],
    [tr("portal.rowHours", null, "Hours"), ngo.timings || "Mon - Sat, 9:30 AM - 5:30 PM"]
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
    empty.textContent = tr("portal.noReqsYet", null, "No donation requirements listed yet. Add one below.");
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
      const reqMetaPrefix = tr("portal.reqMeta", {
        needed: req.quantityNeeded,
        fulfilled: req.fulfilled || 0,
        urgency: req.urgency || "Medium"
      }, `Needed: ${req.quantityNeeded} · Fulfilled: ${req.fulfilled || 0} · Urgency: ${req.urgency || "Medium"}`);
      meta.textContent = `${reqMetaPrefix}${req.notes ? ` · ${req.notes}` : ""}`;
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
      delBtn.textContent = tr("portal.removeBtn", null, "Remove");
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
    msg.textContent = tr("portal.errReqInvalid", null, "Enter a valid requirement title and quantity (1 or more).");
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
    msg.textContent = tr("portal.msgReqAdded", null, "✓ Requirement listing added.");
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
      msg.textContent = tr("portal.errNoLocalNgo", null, "No matching NGO found in local preview. Please register a new NGO.");
      return;
    }
    setLocalActiveNgoId(found.id);
    await refreshPortalState();
    switchTab("dashboard");
    return;
  }

  isSigningInNgo = true;
  try {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    currentUser = cred.user;
    await refreshPortalState();

    if (ngoLoadError) {
      msg.className = "status-msg error";
      msg.textContent = ngoLoadError;
      return;
    }

    if (!currentNgoDoc) {
      msg.className = "status-msg error";
      msg.textContent = tr(
        "portal.errNoNgoFound",
        null,
        "Signed in, but no NGO application was found for this account. Please register your NGO to view the NGO dashboard."
      );
      return;
    }

    msg.textContent = tr("portal.msgSignedIn", null, "✓ Signed in.");
    switchTab("dashboard");
  } catch (err) {
    msg.className = "status-msg error";
    msg.textContent = err.message;
  } finally {
    isSigningInNgo = false;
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
    msg.textContent = tr("portal.errRequiredFields", null, "Please complete all required organisation fields.");
    return;
  }

  if (password.length < 6) {
    msg.className = "status-msg error";
    msg.textContent = tr("portal.errWeakPassword", null, "Password must be at least 6 characters.");
    return;
  }

  if (!registrationReferenceNumber) {
    msg.className = "status-msg error";
    msg.textContent = tr("portal.errRefNumberRequired", null, "Please enter your government registration certificate or reference number.");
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
        throw new Error(tr("portal.errEmailExistsLocal", null, "An NGO with this email is already registered."));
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
      msg.textContent = tr(
        "portal.msgRegisteredLocal",
        null,
        "✓ NGO registration submitted! Your reference number is saved and status is Pending Verification until an administrator approves it."
      );
      isSubmittingNgoRegistration = false;
      await refreshPortalState();
      switchTab("dashboard");
      return;
    }

    msg.textContent = tr("portal.msgCreatingAccount", null, "Creating organisation account...");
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
            throw new Error(tr("portal.errEmailAlreadyNgo", null, "An NGO with this email is already registered. Please sign in using NGO Sign In."));
          }
        } catch (signInErr) {
          if (signInErr.message && (signInErr.message.includes("already registered") || signInErr.message === tr("portal.errEmailAlreadyNgo"))) {
            throw signInErr;
          }
          throw new Error(tr("portal.errEmailAlreadyExists", null, "An account with this email already exists. Please use NGO Sign In or enter the existing password."));
        }
      } else {
        throw authErr;
      }
    }

    // Save user profile (if not already present) and NGO application in Firestore
    msg.textContent = tr("portal.msgSavingNgo", null, "Saving NGO application...");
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
    msg.textContent = tr(
      "portal.msgRegistered",
      null,
      "✓ NGO registered successfully! Your application is Pending Verification until approved by an administrator."
    );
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

// ---------- Refresh Portal State ----------
async function refreshPortalState() {
  renderDemoCatalog();
  ngoLoadError = "";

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
      userLabel.textContent = tr("portal.previewMode", null, "Preview Mode");
      logoutBtn.style.display = "none";
    }
    renderDashboard(currentNgoDoc);
    return;
  }

  if (currentUser) {
    userLabel.textContent = currentUser.email || "Signed in";
    logoutBtn.style.display = "inline-block";

    try {
      const uSnap = await getDoc(doc(db, "users", currentUser.uid));
      currentUserDoc = uSnap.exists() ? uSnap.data() : null;
    } catch {
      currentUserDoc = null;
    }

    try {
      const nSnap = await getDoc(doc(db, "ngos", currentUser.uid));
      currentNgoDoc = nSnap.exists() ? { id: nSnap.id, ...nSnap.data() } : null;
    } catch (err) {
      currentNgoDoc = null;
      ngoLoadError = formatRegistrationError(err);
    }
  } else {
    currentUserDoc = null;
    currentNgoDoc = null;
    userLabel.textContent = tr("portal.notSignedIn", null, "Not signed in");
    logoutBtn.style.display = "none";
  }

  renderDashboard(currentNgoDoc);
}

if (window.GWP_I18N) {
  window.GWP_I18N.onChange(() => {
    renderDemoCatalog();
    if (!isFirebaseReady && !currentNgoDoc) {
      userLabel.textContent = tr("portal.previewMode", null, "Preview Mode");
    } else if (!currentUser) {
      userLabel.textContent = tr("portal.notSignedIn", null, "Not signed in");
    }
    renderDashboard(currentNgoDoc);
  });
}

if (isFirebaseReady) {
  onAuthStateChanged(auth, async (user) => {
    currentUser = user;
    if (isSubmittingNgoRegistration || isSigningInNgo) return;
    await refreshPortalState();
  });
} else {
  refreshPortalState();
}
