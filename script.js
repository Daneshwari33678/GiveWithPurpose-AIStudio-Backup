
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


/* =========================
   DISPLAY PRODUCTS
========================= */

function displayProducts(items) {

    const container = document.getElementById("products");

    container.innerHTML = "";

    items.forEach(product => {

        const card = document.createElement("div");

        card.className = "product-card";

        card.innerHTML = `

            <div class="product-image">
                ${product.photo
                    ? `<img src="${product.photo}" alt="${product.name}" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover">`
                    : product.icon}
            </div>

            <div class="product-info">

                <h3>${product.name}</h3>

                <div class="product-meta">

                    <span class="product-price">
                        ₹${product.price}
                    </span>

                    <span>
                        ${product.category === "book" ? "📚 Book" : "👕 Clothing"}
                    </span>

                </div>

                <div class="product-seller">

                    <span>
                        Seller: <strong>${product.seller}</strong>
                    </span>

                    <span>
                        ✓ ${product.transactions} sales
                    </span>

                </div>

                <button
                    class="buy-button"
                    onclick="viewProduct('${product.name}')"
                >
                    View Item →
                </button>

            </div>
        `;

        container.appendChild(card);

    });
}


/* =========================
   FILTER
========================= */

function filterProducts(category, button) {

    document.querySelectorAll(".filter-btn").forEach(btn => {
        btn.classList.remove("active");
    });

    button.classList.add("active");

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

        alert("Please enter your name.");

        return;
    }

    closeModal("loginModal");

    alert(
        `Welcome, ${name}! 🌱\n\n` +
        `Your GiveWithPurpose profile is ready.`
    );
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
    const container = document.querySelector(".ngo-list");
    if (!container) return;
    const localVerified = getLocalVerifiedNgos();
    if (!localVerified.length) return;

    const mergedMap = new Map();
    (window.DEMO_NGOS || []).forEach(n => mergedMap.set(n.id, n));
    localVerified.forEach(n => mergedMap.set(n.id, n));
    const list = Array.from(mergedMap.values());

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
        ver.textContent = n.isDemo ? "✓ Verified · Pre-Verified Demo Account" : "✓ Verified organisation";
        headText.append(h3, ver);
        top.append(logo, headText);

        const focusP = document.createElement("p");
        focusP.textContent = n.focus || "";

        const needBox = document.createElement("div");
        needBox.className = "need-box";
        const needSpan = document.createElement("span");
        needSpan.textContent = "Currently needed";
        const needsDiv = document.createElement("div");
        needsDiv.className = "needs";
        if ((n.needsBooks ?? 0) > 0) {
            const b = document.createElement("b");
            b.textContent = `📚 ${n.needsBooks} Books`;
            needsDiv.appendChild(b);
        }
        if ((n.needsClothes ?? 0) > 0) {
            const c = document.createElement("b");
            c.textContent = `👕 ${n.needsClothes} Clothes`;
            needsDiv.appendChild(c);
        }
        needBox.append(needSpan, needsDiv);

        const bottom = document.createElement("div");
        bottom.className = "ngo-bottom";
        const loc = document.createElement("span");
        loc.textContent = `📍 ${[n.city, n.distance].filter(Boolean).join(" · ")}`;
        const btn = document.createElement("button");
        btn.textContent = "Donate";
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
        ? "✓ Verified · Pre-Verified Demonstration Account"
        : ngo.verified
            ? "✓ Verified organisation"
            : "⏳ Pending Verification";
    titleWrap.append(title, verified);
    header.append(logo, titleWrap);

    const focus = document.createElement("p");
    focus.className = "ngo-modal-focus";
    focus.textContent = ngo.focus || "Community support";

    const desc = document.createElement("p");
    desc.className = "ngo-modal-desc";
    desc.textContent = ngo.description || "Accepting books and clothes donations from community members.";

    body.append(header, focus, desc);

    if (ngo.isDemo) {
        const demoNote = document.createElement("div");
        demoNote.className = "ngo-demo-disclaimer";
        demoNote.textContent =
            ngo.verificationNote ||
            "Pre-Verified Demonstration Account (Sample demo data — not a real government-verified organisation).";
        body.appendChild(demoNote);
    }

    const needBox = document.createElement("div");
    needBox.className = "need-box";
    const needLabel = document.createElement("span");
    needLabel.textContent = "Currently needed";
    const needsRow = document.createElement("div");
    needsRow.className = "needs";
    if ((ngo.needsBooks ?? 0) > 0) {
        const b = document.createElement("b");
        b.textContent = `📚 ${ngo.needsBooks} Books`;
        needsRow.appendChild(b);
    }
    if ((ngo.needsClothes ?? 0) > 0) {
        const c = document.createElement("b");
        c.textContent = `👕 ${ngo.needsClothes} Clothes`;
        needsRow.appendChild(c);
    }
    if (!needsRow.children.length) {
        const b = document.createElement("b");
        b.textContent = "📚 Books & 👕 Clothes welcome";
        needsRow.appendChild(b);
    }
    needBox.append(needLabel, needsRow);
    body.appendChild(needBox);

    if (Array.isArray(ngo.requirements) && ngo.requirements.length) {
        const reqHeader = document.createElement("h4");
        reqHeader.className = "ngo-req-heading";
        reqHeader.textContent = "Sample Donation Requirements";
        const reqList = document.createElement("div");
        reqList.className = "ngo-req-list";

        ngo.requirements.forEach(req => {
            const item = document.createElement("div");
            item.className = "ngo-req-item";
            const left = document.createElement("div");
            const rTitle = document.createElement("strong");
            rTitle.textContent = `${req.category === "Clothes" ? "👕" : "📚"} ${req.title}`;
            const rMeta = document.createElement("small");
            rMeta.textContent = `Urgency: ${req.urgency || "Medium"}${req.notes ? ` · ${req.notes}` : ""}`;
            left.append(rTitle, rMeta);

            const qtyBadge = document.createElement("span");
            qtyBadge.className = "ngo-req-qty";
            qtyBadge.textContent = `${req.quantityNeeded} needed`;
            item.append(left, qtyBadge);
            reqList.appendChild(item);
        });
        body.append(reqHeader, reqList);
    }

    const infoList = document.createElement("div");
    infoList.className = "ngo-info-list";
    const rows = [
        ["Location", [ngo.city, ngo.state, ngo.distance].filter(Boolean).join(" · ")],
        ["Drop-off Address", ngo.address || ngo.city || ""],
        ["Collection Hours", ngo.timings || ""],
        ["Email", ngo.contactEmail || ""],
        ["Phone", ngo.contactPhone || ""],
        ["Summary", ngo.impactNote || ""]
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
    donateBtn.textContent = "Donate to this NGO →";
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

        alert("Please enter a valid quantity (1 or more).");

        return;
    }

    closeModal("donationModal");

    alert(
        `Donation created successfully! 💚\n\n` +
        `Item: ${type}\n` +
        `Quantity: ${quantity}\n` +
        `Method: ${delivery}\n\n` +
        `In the final application, this donation will receive a tracking ID.`
    );
}


/* =========================
   SELL
========================= */

function openSell() {

    document.getElementById("sellModal")
        .classList.add("show");
}


function submitSell() {

    const title =
        document.getElementById("sellTitle").value.trim();

    const category =
        document.getElementById("sellCategory").value;

    const price =
        document.getElementById("sellPrice").value;

    if (!title || !price) {

        alert("Please enter the item name and price.");

        return;
    }

    closeModal("sellModal");

    alert(
        `Your item has been listed! 🏷️\n\n` +
        `${title}\n` +
        `${category}\n` +
        `₹${price}`
    );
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

document
    .getElementById("languageSelect")
    .addEventListener("change", function () {

        alert(
            `Language selected: ${this.value}\n\n` +
            `Multilingual support will be connected to the final application.`
        );

    });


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