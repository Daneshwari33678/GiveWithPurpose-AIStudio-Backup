
/* =========================
   PRODUCT DATA
========================= */

const products = [

    {
        name: "Atomik Habits",
        category: "book",
        price: 100,
        seller: "Priya",
        city: "Bengaluru",
        sellerEmail: "priya.seller@givewithpurpose.demo",
        sellerPhone: "+91 98450 11223",
        transactions: 18,
        photo: "images/atomic_habits_book.jpg",
        icon: "📘"
    },

    {
        name: "11th Maths Textbook",
        category: "book",
        price: 80,
        seller: "Arjun",
        city: "Bengaluru",
        sellerEmail: "arjun.seller@givewithpurpose.demo",
        sellerPhone: "+91 98450 22334",
        transactions: 31,
        photo:"images/maths-book.png"
        
    },

    {
        name: "Potter Collection",
        category: "book",
        price: 300,
        seller: "Manya",
        city: "Mysuru",
        sellerEmail: "manya.seller@givewithpurpose.demo",
        sellerPhone: "+91 98450 33445",
        transactions: 12,
        photo: "images/potter_book_collection.jpg",
        icon: "📚"
    },

    {
        name: "Cotton T-Shirt",
        category: "clothes",
        price: 100,
        seller: "Riya",
        city: "Bengaluru",
        sellerEmail: "riya.seller@givewithpurpose.demo",
        sellerPhone: "+91 98450 44556",
        transactions: 9,
        photo: "images/cotton_tshirt_product.jpg",
        icon: "👕"
    },

    {
        name: "Denim Jacket",
        category: "clothes",
        price: 300,
        seller: "Rahul",
        city: "Chennai",
        sellerEmail: "rahul.seller@givewithpurpose.demo",
        sellerPhone: "+91 98450 55667",
        transactions: 24,
        
        photo:"images/denim-jacket.png"
    },

    {
        name: "Casual Dress",
        category: "clothes",
        price: 250,
        seller: "Asha",
        city: "Hyderabad",
        sellerEmail: "asha.seller@givewithpurpose.demo",
        sellerPhone: "+91 98450 66778",
        transactions: 16,
        photo: "images/casual_dress_product.jpg",
        icon: "👗"
    }

];


const i18nT = (key, vars, fallback) =>
    window.GWP_I18N ? window.GWP_I18N.t(key, vars) : (fallback ?? key);

let currentCategory = "all";

/* =========================
   DISPLAY PRODUCTS
========================= */

const escAttr = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function isSafeProductImage(src) {
    if (typeof src !== "string") return false;
    return src.startsWith("images/") || src.startsWith("https://") || /^data:image\/(jpeg|png|webp|gif);base64,/i.test(src);
}

function displayProducts(items) {

    const container = document.getElementById("products");
    if (!container) return;

    container.innerHTML = "";

    items.forEach(product => {

        const card = document.createElement("div");

        card.className = "product-card";

        const catLabel = product.category === "book"
            ? i18nT("market.catBook", null, "📚 Book")
            : i18nT("market.catClothes", null, "👕 Clothing");
        const sellerPrefix = i18nT("market.sellerPrefix", null, "Seller:");
        const salesText = i18nT("market.salesCount", { count: product.transactions || 0 }, `${product.transactions || 0} sales`);
        const viewLabel = i18nT("market.viewItem", null, "View Item →");
        const safePhoto = isSafeProductImage(product.photo) ? product.photo : null;

        card.innerHTML = `

            <div class="product-image">
                ${safePhoto
                    ? `<img src="${escAttr(safePhoto)}" alt="${escAttr(product.name)}" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover">`
                    : escAttr(product.icon || "📦")}
            </div>

            <div class="product-info">

                <h3>${escAttr(product.name)}</h3>

                <div class="product-meta">

                    <span class="product-price">
                        ₹${escAttr(product.price)}
                    </span>

                    <span>
                        ${escAttr(catLabel)}
                    </span>

                </div>

                <div class="product-seller">

                    <span>
                        ${escAttr(sellerPrefix)} <strong>${escAttr(product.seller)}</strong>
                    </span>

                    <span>
                        ✓ ${escAttr(salesText)}
                    </span>

                </div>

                <button class="buy-button" type="button">
                    ${escAttr(viewLabel)}
                </button>

            </div>
        `;

        const buyBtn = card.querySelector(".buy-button");
        if (buyBtn) {
            buyBtn.addEventListener("click", () => viewProduct(product.name));
        }

        container.appendChild(card);

    });
}


/* =========================
   FILTER
========================= */

function filterProducts(category, button) {
    currentCategory = category;

    document.querySelectorAll(".filter-btn").forEach(btn => {
        btn.classList.remove("active");
    });

    if (button) button.classList.add("active");

    if (category === "all") {
        displayProducts(products);
    } else {
        displayProducts(
            products.filter(product => product.category === category)
        );
    }
}



/* =========================
   PRODUCT VIEW
========================= */

function viewProduct(name) {

    const product = products.find(item => item.name === name);

    if (!product) return;

    // Save selected product details
    sessionStorage.setItem(
        "selectedProduct",
        JSON.stringify(product)
    );

    // Open product details page
    window.location.href = "product-details.html";
}


/* =========================
   NAVIGATION
========================= */

function goToSection(id) {

    const section = document.getElementById(id);

    if (section) {
        section.scrollIntoView({
            behavior: "smooth"
        });
    }
}


/* =========================
   LOGIN
========================= */

function openLogin() {

    document.getElementById("loginModal")
        .classList.add("show");
}


function loginDemo() {

    const name =
        document.getElementById("loginName").value.trim();

    if (!name) {

        alert(i18nT("msg.enterYourName", null, "Please enter your name."));

        return;
    }

    closeModal("loginModal");

    alert(i18nT("msg.welcomeDemo", { name }, `Welcome, ${name}! 🌱\n\nYour GiveWithPurpose profile is ready.`));
}


/* =========================
   NGO DETAILS & DONATION
========================= */

const defaultNgos = Object.fromEntries(
    (window.DEMO_NGOS || []).map(ngo => [ngo.id, ngo])
);

function getLocalVerifiedNgos() {
    try {
        const list = JSON.parse(localStorage.getItem("gwp_local_ngos") || "[]");
        return list.filter(item => item && item.verified);
    } catch {
        return [];
    }
}

function renderLocalFallbackNgos() {
    if (window.__gwpUsingFirestoreNgos) return;
    const container = document.querySelector(".ngo-list");
    if (!container) return;
    const localVerified = getLocalVerifiedNgos();

    const mergedMap = new Map();
    (window.DEMO_NGOS || []).forEach(n => mergedMap.set(n.id, n));
    localVerified.forEach(n => mergedMap.set(n.id, n));
    const list = Array.from(mergedMap.values());
    if (!list.length) return;

    container.innerHTML = "";
    list.forEach(n => {
        if (!window.ngoDetailsCache) window.ngoDetailsCache = {};
        window.ngoDetailsCache[n.id] = n;

        const card = document.createElement("div");
        card.className = "ngo-card";
        card.setAttribute("role", "button");
        card.setAttribute("tabindex", "0");
        card.addEventListener("click", () => openNgoDetails(n.id));

        const top = document.createElement("div");
        top.className = "ngo-top";
        const logo = document.createElement("div");
        logo.className = "ngo-logo" + (n.logoColorClass ? ` ${n.logoColorClass}` : "");
        logo.textContent = (n.name || "N").charAt(0).toUpperCase();
        const headText = document.createElement("div");
        const h3 = document.createElement("h3");
        h3.textContent = n.name;
        const ver = document.createElement("span");
        ver.className = "verified";
        ver.textContent = n.isDemo
            ? i18nT("ngo.verifiedDemo", null, "✓ Verified · Pre-Verified Demo Account")
            : i18nT("ngo.verifiedOrg", null, "✓ Verified organisation");
        headText.append(h3, ver);
        top.append(logo, headText);

        const focusP = document.createElement("p");
        focusP.textContent = n.focus || "";

        const needBox = document.createElement("div");
        needBox.className = "need-box";
        const needSpan = document.createElement("span");
        needSpan.textContent = i18nT("ngo.currentlyNeeded", null, "Currently needed");
        const needsDiv = document.createElement("div");
        needsDiv.className = "needs";
        if ((n.needsBooks ?? 0) > 0) {
            const b = document.createElement("b");
            b.textContent = i18nT("ngo.booksCount", { count: n.needsBooks }, `📚 ${n.needsBooks} Books`);
            needsDiv.appendChild(b);
        }
        if ((n.needsClothes ?? 0) > 0) {
            const c = document.createElement("b");
            c.textContent = i18nT("ngo.clothesCount", { count: n.needsClothes }, `👕 ${n.needsClothes} Clothes`);
            needsDiv.appendChild(c);
        }
        needBox.append(needSpan, needsDiv);

        const bottom = document.createElement("div");
        bottom.className = "ngo-bottom";
        const loc = document.createElement("span");
        const distText = n.distance ? i18nT("ngo.away", { distance: n.distance }, `${n.distance} away`) : "";
        loc.textContent = `📍 ${[n.city, distText].filter(Boolean).join(" · ")}`;
        const btn = document.createElement("button");
        btn.textContent = i18nT("ngo.donateBtn", null, "Donate");
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            openDonation(n.id);
        });
        bottom.append(loc, btn);

        card.append(top, focusP, needBox, bottom);
        container.appendChild(card);
    });
}

renderLocalFallbackNgos();

function openNgoDetails(ngoKey) {
    const dynamicNgos = window.ngoDetailsCache || {};
    const localVerified = Object.fromEntries(getLocalVerifiedNgos().map(n => [n.id, n]));
    const ngo = dynamicNgos[ngoKey] || localVerified[ngoKey] || defaultNgos[ngoKey];
    if (!ngo) return;

    const modal = document.getElementById("ngoDetailsModal");
    const body = document.getElementById("ngoDetailsBody");
    if (!modal || !body) return;

    body.innerHTML = "";

    const header = document.createElement("div");
    header.className = "ngo-modal-header";

    const logo = document.createElement("div");
    logo.className = "ngo-logo" + (ngo.logoColorClass ? ` ${ngo.logoColorClass}` : "");
    logo.textContent = (ngo.name || "N").charAt(0).toUpperCase();

    const titleWrap = document.createElement("div");
    const title = document.createElement("h2");
    title.textContent = ngo.name || "Verified NGO";
    const verified = document.createElement("span");
    verified.className = "verified";
    verified.textContent = ngo.isDemo
        ? i18nT("ngo.verifiedDemoLong", null, "✓ Verified · Pre-Verified Demonstration Account")
        : ngo.verified
            ? i18nT("ngo.verifiedOrg", null, "✓ Verified organisation")
            : i18nT("ngo.pendingVerification", null, "⏳ Pending Verification");
    titleWrap.append(title, verified);
    header.append(logo, titleWrap);

    const focus = document.createElement("p");
    focus.className = "ngo-modal-focus";
    focus.textContent = ngo.focus || i18nT("ngo.modalFocusFallback", null, "Community support");

    const desc = document.createElement("p");
    desc.className = "ngo-modal-desc";
    desc.textContent = ngo.description || i18nT("ngo.modalDescFallback", null, "Accepting books and clothes donations from community members.");

    body.append(header, focus, desc);

    if (ngo.isDemo) {
        const demoNote = document.createElement("div");
        demoNote.className = "ngo-demo-disclaimer";
        demoNote.textContent =
            ngo.verificationNote ||
            i18nT("ngo.demoDisclaimer", null, "Pre-Verified Demonstration Account (Sample demo data — not a real government-verified organisation).");
        body.appendChild(demoNote);
    }

    const needBox = document.createElement("div");
    needBox.className = "need-box";
    const needLabel = document.createElement("span");
    needLabel.textContent = i18nT("ngo.currentlyNeeded", null, "Currently needed");
    const needsRow = document.createElement("div");
    needsRow.className = "needs";
    if ((ngo.needsBooks ?? 0) > 0) {
        const b = document.createElement("b");
        b.textContent = i18nT("ngo.booksCount", { count: ngo.needsBooks }, `📚 ${ngo.needsBooks} Books`);
        needsRow.appendChild(b);
    }
    if ((ngo.needsClothes ?? 0) > 0) {
        const c = document.createElement("b");
        c.textContent = i18nT("ngo.clothesCount", { count: ngo.needsClothes }, `👕 ${ngo.needsClothes} Clothes`);
        needsRow.appendChild(c);
    }
    if (!needsRow.children.length) {
        const b = document.createElement("b");
        b.textContent = i18nT("ngo.booksAndClothesWelcome", null, "📚 Books & 👕 Clothes welcome");
        needsRow.appendChild(b);
    }
    needBox.append(needLabel, needsRow);
    body.appendChild(needBox);

    if (Array.isArray(ngo.requirements) && ngo.requirements.length) {
        const reqHeader = document.createElement("h4");
        reqHeader.className = "ngo-req-heading";
        reqHeader.textContent = i18nT("ngo.sampleReqs", null, "Sample Donation Requirements");
        const reqList = document.createElement("div");
        reqList.className = "ngo-req-list";

        ngo.requirements.forEach(req => {
            const item = document.createElement("div");
            item.className = "ngo-req-item";
            const left = document.createElement("div");
            const rTitle = document.createElement("strong");
            rTitle.textContent = `${req.category === "Clothes" ? "👕" : "📚"} ${req.title}`;
            const rMeta = document.createElement("small");
            const urgText = i18nT("ngo.urgencyLabel", { urgency: req.urgency || "Medium" }, `Urgency: ${req.urgency || "Medium"}`);
            rMeta.textContent = `${urgText}${req.notes ? ` · ${req.notes}` : ""}`;
            left.append(rTitle, rMeta);

            const qtyBadge = document.createElement("span");
            qtyBadge.className = "ngo-req-qty";
            qtyBadge.textContent = i18nT("ngo.qtyNeeded", { count: req.quantityNeeded }, `${req.quantityNeeded} needed`);
            item.append(left, qtyBadge);
            reqList.appendChild(item);
        });
        body.append(reqHeader, reqList);
    }

    const infoList = document.createElement("div");
    infoList.className = "ngo-info-list";
    const distText = ngo.distance ? i18nT("ngo.away", { distance: ngo.distance }, `${ngo.distance} away`) : "";
    const rows = [
        [i18nT("ngo.infoLocation", null, "Location"), [ngo.city, ngo.state, distText].filter(Boolean).join(" · ")],
        [i18nT("ngo.infoDropoff", null, "Drop-off Address"), ngo.address || ngo.city || ""],
        [i18nT("ngo.infoHours", null, "Collection Hours"), ngo.timings || ""],
        [i18nT("ngo.infoEmail", null, "Email"), ngo.contactEmail || ""],
        [i18nT("ngo.infoPhone", null, "Phone"), ngo.contactPhone || ""],
        [i18nT("ngo.infoSummary", null, "Summary"), ngo.impactNote || ""]
    ];
    rows.forEach(([label, value]) => {
        if (!value) return;
        const row = document.createElement("div");
        row.className = "ngo-info-row";
        const l = document.createElement("span");
        l.textContent = label;
        const v = document.createElement("strong");
        v.textContent = value;
        row.append(l, v);
        infoList.appendChild(row);
    });

    const donateBtn = document.createElement("button");
    donateBtn.type = "button";
    donateBtn.className = "primary-btn full-btn";
    donateBtn.textContent = i18nT("ngo.donateToNgo", null, "Donate to this NGO →");
    donateBtn.addEventListener("click", () => {
        closeModal("ngoDetailsModal");
        window.openDonation(dynamicNgos[ngoKey] ? ngoKey : ngo.id);
    });

    body.append(infoList, donateBtn);
    modal.classList.add("show");
}

function openDonation() {

    document.getElementById("donationModal")
        .classList.add("show");
}


function submitDonation() {

    const type =
        document.getElementById("donationType").value;

    const rawQuantity =
        document.getElementById("donationQuantity").value.trim();

    const quantity = Number(rawQuantity);

    const delivery =
        document.getElementById("donationDelivery").value;

    if (!rawQuantity || !Number.isFinite(quantity) || quantity < 1 || !Number.isInteger(quantity)) {

        alert(i18nT("msg.enterValidQty", null, "Please enter a valid quantity (1 or more)."));

        return;
    }

    closeModal("donationModal");

    alert(i18nT("msg.donationCreatedDemo", { type, quantity, delivery },
        `Donation created successfully! 💚\n\nItem: ${type}\nQuantity: ${quantity}\nMethod: ${delivery}\n\nIn the final application, this donation will receive a tracking ID.`));
}


/* =========================
   SELL & AI IMAGE MODERATION
========================= */

const ALLOWED_UPLOAD_MIME_TYPES = new Set([
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "image/gif"
]);
const ALLOWED_UPLOAD_EXT_REGEX = /\.(jpe?g|png|webp|gif)$/i;

let sellPhotoState = {
    token: 0,
    fileRef: null,
    status: "idle", // idle | checking | approved | rejected | error
    photoDataUrl: null,
    reason: "",
    promise: null
};

function compressSellImage(file, maxSize = 700) {
    return new Promise((resolve, reject) => {
        const objectUrl = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            try {
                const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
                const c = document.createElement("canvas");
                c.width = Math.max(1, Math.round(img.width * scale));
                c.height = Math.max(1, Math.round(img.height * scale));
                c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
                resolve(c.toDataURL("image/jpeg", 0.72));
            } finally {
                URL.revokeObjectURL(objectUrl);
            }
        };
        img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            reject(new Error("Could not read image file."));
        };
        img.src = objectUrl;
    });
}

function setSellModerationStatus(statusType, text) {
    const statusEl = document.getElementById("sellPhotoModerationStatus");
    if (!statusEl) return;
    statusEl.className = "moderation-status";
    if (!statusType || statusType === "idle") {
        statusEl.textContent = "";
        return;
    }
    statusEl.classList.add("show", `is-${statusType}`);
    statusEl.textContent = text;
}

function setSellPreview(dataUrl) {
    const wrap = document.getElementById("sellPhotoPreviewWrap");
    const img = document.getElementById("sellPhotoPreview");
    if (!wrap || !img) return;
    if (dataUrl) {
        img.src = dataUrl;
        wrap.classList.add("show");
    } else {
        img.removeAttribute("src");
        wrap.classList.remove("show");
    }
}

function resetSellPhoto({ keepMessage = false } = {}) {
    sellPhotoState.token += 1;
    sellPhotoState.fileRef = null;
    sellPhotoState.status = "idle";
    sellPhotoState.photoDataUrl = null;
    sellPhotoState.reason = "";
    sellPhotoState.promise = null;
    const input = document.getElementById("sellPhoto");
    if (input) input.value = "";
    setSellPreview(null);
    if (!keepMessage) {
        setSellModerationStatus("idle", "");
    }
}

async function moderateSellFile(file, metadata = {}) {
    if (!file) {
        resetSellPhoto();
        return { ok: true, photo: null };
    }

    const mime = String(file.type || "").toLowerCase();
    const hasAllowedExt = ALLOWED_UPLOAD_EXT_REGEX.test(file.name || "");
    if ((mime && !ALLOWED_UPLOAD_MIME_TYPES.has(mime)) || (!mime && !hasAllowedExt)) {
        resetSellPhoto();
        sellPhotoState.status = "rejected";
        const msg = i18nT("sell.modInvalidType", null, "Unsupported file type. Please upload a JPG, PNG, WebP, or GIF image.");
        setSellModerationStatus("rejected", msg);
        return { ok: false, photo: null, reason: msg };
    }

    const token = ++sellPhotoState.token;
    sellPhotoState.fileRef = file;
    sellPhotoState.status = "checking";
    sellPhotoState.photoDataUrl = null;
    sellPhotoState.reason = "";
    setSellModerationStatus("checking", i18nT("sell.modChecking", null, "Scanning image with AI safety moderation..."));

    const task = (async () => {
        try {
            const dataUrl = await compressSellImage(file);
            if (token !== sellPhotoState.token) return { ok: false, stale: true, photo: null };

            const titleVal = metadata.title ?? document.getElementById("sellTitle")?.value.trim() ?? "";
            const categoryVal = metadata.category ?? document.getElementById("sellCategory")?.value ?? "";
            const descVal = metadata.description ?? document.getElementById("sellDescription")?.value.trim() ?? "";

            const res = await fetch("/api/moderate-image", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    imageDataUrl: dataUrl,
                    title: titleVal,
                    category: categoryVal,
                    description: descVal
                })
            });

            const payload = await res.json().catch(() => ({}));
            if (token !== sellPhotoState.token) return { ok: false, stale: true, photo: null };

            if (res.ok && payload.approved === true) {
                sellPhotoState.status = "approved";
                sellPhotoState.photoDataUrl = dataUrl;
                sellPhotoState.reason = payload.reason || "";
                setSellPreview(dataUrl);
                setSellModerationStatus("approved", i18nT("sell.modApproved", null, "✓ Image passed AI safety check"));
                return { ok: true, photo: dataUrl };
            }

            const input = document.getElementById("sellPhoto");
            if (input) input.value = "";
            setSellPreview(null);
            sellPhotoState.fileRef = null;
            sellPhotoState.photoDataUrl = null;

            if (!res.ok || payload.error) {
                const errReason = payload.error || payload.reason || `HTTP ${res.status}`;
                sellPhotoState.status = "error";
                sellPhotoState.reason = errReason;
                setSellModerationStatus(
                    "error",
                    i18nT("sell.modError", { reason: errReason }, `⚠ Unable to verify image safety: ${errReason}`)
                );
                return { ok: false, photo: null, reason: errReason };
            }

            const reason = String(payload.reason || "").trim();
            sellPhotoState.status = "rejected";
            sellPhotoState.reason = reason;
            setSellModerationStatus(
                "rejected",
                reason
                    ? i18nT("sell.modRejectedWithReason", { reason }, `✕ Image blocked: ${reason}`)
                    : i18nT("sell.modRejected", null, "✕ Image blocked by AI safety moderation.")
            );
            return { ok: false, photo: null, reason };
        } catch (err) {
            if (token !== sellPhotoState.token) return { ok: false, stale: true, photo: null };
            const input = document.getElementById("sellPhoto");
            if (input) input.value = "";
            setSellPreview(null);
            sellPhotoState.fileRef = null;
            sellPhotoState.status = "error";
            sellPhotoState.photoDataUrl = null;
            sellPhotoState.reason = err?.message || "Network error";
            setSellModerationStatus(
                "error",
                i18nT("sell.modError", { reason: sellPhotoState.reason }, `⚠ Unable to verify image safety: ${sellPhotoState.reason}`)
            );
            return { ok: false, photo: null, reason: sellPhotoState.reason };
        }
    })();

    sellPhotoState.promise = task;
    return task;
}

window.gwpResetSellPhoto = resetSellPhoto;
window.gwpEnsurePhotoModerated = async (metadata = {}) => {
    const file = document.getElementById("sellPhoto")?.files?.[0] || null;
    if (!file) {
        return { ok: true, photo: null };
    }
    if (sellPhotoState.status === "checking" && sellPhotoState.promise && sellPhotoState.fileRef === file) {
        return await sellPhotoState.promise;
    }
    if (sellPhotoState.status === "approved" && sellPhotoState.fileRef === file && sellPhotoState.photoDataUrl) {
        return { ok: true, photo: sellPhotoState.photoDataUrl };
    }
    return await moderateSellFile(file, metadata);
};

const sellPhotoInput = document.getElementById("sellPhoto");
if (sellPhotoInput) {
    sellPhotoInput.addEventListener("change", () => {
        const file = sellPhotoInput.files?.[0] || null;
        if (!file) {
            resetSellPhoto();
            return;
        }
        moderateSellFile(file);
    });
}

const sellPhotoClearBtn = document.getElementById("sellPhotoClearBtn");
if (sellPhotoClearBtn) {
    sellPhotoClearBtn.addEventListener("click", () => {
        resetSellPhoto();
    });
}

function openSell() {
    if (sellPhotoState.status === "rejected" || sellPhotoState.status === "error") {
        resetSellPhoto();
    }
    document.getElementById("sellModal")
        .classList.add("show");
}


async function submitSell() {

    const title =
        document.getElementById("sellTitle").value.trim();

    const category =
        document.getElementById("sellCategory").value;

    const price =
        document.getElementById("sellPrice").value;

    if (!title || !price) {

        alert(i18nT("msg.enterNameAndPrice", null, "Please enter the item name and price."));

        return;
    }

    const submitBtn = document.getElementById("sellSubmitBtn");
    if (submitBtn) submitBtn.disabled = true;

    try {
        const mod = await window.gwpEnsurePhotoModerated({ title, category });
        if (!mod.ok) {
            return;
        }

        const catKey = category.toLowerCase() === "book" ? "book" : "clothes";
        products.push({
            name: title,
            category: catKey,
            price: Number(price),
            photo: mod.photo,
            seller: "Community Member",
            city: "Bengaluru",
            transactions: 0,
            description: document.getElementById("sellDescription")?.value.trim() || "",
            condition: document.getElementById("sellCondition")?.value || "Good",
            icon: catKey === "book" ? "📘" : "👕"
        });
        displayProducts(currentCategory === "all" ? products : products.filter(p => p.category === currentCategory));
        resetSellPhoto();
        closeModal("sellModal");

        alert(i18nT("msg.itemListedDemo", { title, category, price }, `Your item has been listed! 🏷️\n\n${title}\n${category}\n₹${price}`));
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}


/* =========================
   VOLUNTEER
========================= */

function joinVolunteer() {

    openLogin();

}


/* =========================
   CLOSE MODAL
========================= */

function closeModal(id) {

    document.getElementById(id)
        .classList.remove("show");
}


/* =========================
   LANGUAGE
========================= */

if (window.GWP_I18N) {
    window.GWP_I18N.bindLanguageSelect(document.getElementById("languageSelect"));
    window.GWP_I18N.onChange(() => {
        const items = currentCategory === "all"
            ? products
            : products.filter(p => p.category === currentCategory);
        displayProducts(items);
        renderLocalFallbackNgos();
    });
}


/* =========================
   CLOSE MODAL WHEN CLICKING
   OUTSIDE THE BOX
========================= */

document.querySelectorAll(".modal").forEach(modal => {

    modal.addEventListener("click", function(event) {

        if (event.target === modal) {
            modal.classList.remove("show");
        }

    });

});


/* =========================
   START WEBSITE
========================= */

displayProducts(products);