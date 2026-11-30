// Shared demonstration NGO catalog (sample presentation data only — no passwords or secrets).
// Clearly marked as pre-verified demonstration accounts, not real government-verified organisations.
window.DEMO_NGOS = [
  {
    id: "demo-sahaya-vidya",
    name: "Sahaya Vidya Learning Trust",
    shortKey: "sahaya",
    logoColorClass: "",
    focus: "Education & School Supplies",
    description:
      "Community learning initiative supporting government and low-income schools with textbooks, notebooks, and essential student wear.",
    city: "Bengaluru",
    state: "Karnataka",
    distance: "3.8 km away",
    address: "14th Cross, Indiranagar Stage 2, Bengaluru 560038",
    timings: "Mon - Sat, 9:30 AM - 6:00 PM",
    contactEmail: "contact@sahayavidya.demo",
    contactPhone: "+91 80 4100 2201",
    impactNote: "Demonstration profile: supports 8 community study centres.",
    verified: true,
    verificationStatus: "Verified",
    isDemo: true,
    canApproveNgos: false,
    verificationNote:
      "Pre-Verified Demonstration Account (Sample demo data — not a government-verified organisation).",
    needsBooks: 100,
    needsClothes: 40,
    requirements: [
      {
        id: "req-sv-1",
        category: "Books",
        title: "Class 6–10 Maths & Science Textbooks",
        quantityNeeded: 60,
        fulfilled: 18,
        urgency: "High",
        notes: "Clean pages without missing chapters preferred."
      },
      {
        id: "req-sv-2",
        category: "Books",
        title: "English & Kannada Storybooks",
        quantityNeeded: 40,
        fulfilled: 12,
        urgency: "Medium",
        notes: "Suitable for ages 7 to 13."
      },
      {
        id: "req-sv-3",
        category: "Clothes",
        title: "School Uniform Shirts & Sweaters",
        quantityNeeded: 40,
        fulfilled: 10,
        urgency: "Medium",
        notes: "Washed and gently used sizes for ages 8–14."
      }
    ]
  },
  {
    id: "demo-namma-aasha",
    name: "Namma Aasha Community Foundation",
    shortKey: "namma",
    logoColorClass: "pink-logo",
    focus: "Youth Literacy & Winter Care",
    description:
      "Neighbourhood volunteer network connecting donors with evening tuition centres and youth shelters across Bengaluru.",
    city: "Bengaluru",
    state: "Karnataka",
    distance: "6.4 km away",
    address: "28 4th Block, Jayanagar, Bengaluru 560011",
    timings: "Tue - Sun, 10:00 AM - 5:30 PM",
    contactEmail: "hello@nammaaasha.demo",
    contactPhone: "+91 80 4100 2202",
    impactNote: "Demonstration profile: weekly community pickup drives.",
    verified: true,
    verificationStatus: "Verified",
    isDemo: true,
    canApproveNgos: false,
    verificationNote:
      "Pre-Verified Demonstration Account (Sample demo data — not a government-verified organisation).",
    needsBooks: 85,
    needsClothes: 45,
    requirements: [
      {
        id: "req-na-1",
        category: "Books",
        title: "Competitive Exam & PUC Reference Guides",
        quantityNeeded: 85,
        fulfilled: 25,
        urgency: "High",
        notes: "Recent syllabus editions helpful for senior students."
      },
      {
        id: "req-na-2",
        category: "Clothes",
        title: "Warm Jackets, Sweaters & Cotton T-Shirts",
        quantityNeeded: 45,
        fulfilled: 14,
        urgency: "High",
        notes: "Clean winter and everyday wear for youth."
      }
    ]
  },
  {
    id: "demo-haritha-grama",
    name: "Haritha Grama Seva Collective",
    shortKey: "haritha",
    logoColorClass: "orange-logo",
    focus: "Rural Libraries & Clothing Drives",
    description:
      "Grassroots collective building small village reading rooms and distributing seasonal clothing to rural families.",
    city: "Mysuru",
    state: "Karnataka",
    distance: "9.2 km away",
    address: "19 Kalidasa Road, Vontikoppal, Mysuru 570002",
    timings: "Mon - Sat, 9:00 AM - 5:00 PM",
    contactEmail: "team@harithagrama.demo",
    contactPhone: "+91 821 410 3303",
    impactNote: "Demonstration profile: serves 12 village reading hubs.",
    verified: true,
    verificationStatus: "Verified",
    isDemo: true,
    canApproveNgos: false,
    verificationNote:
      "Pre-Verified Demonstration Account (Sample demo data — not a government-verified organisation).",
    needsBooks: 110,
    needsClothes: 55,
    requirements: [
      {
        id: "req-hg-1",
        category: "Books",
        title: "Primary School Picture & Reading Books",
        quantityNeeded: 110,
        fulfilled: 30,
        urgency: "High",
        notes: "Illustrated readers and workbooks for rural libraries."
      },
      {
        id: "req-hg-2",
        category: "Clothes",
        title: "Everyday Cotton Clothes for Families",
        quantityNeeded: 55,
        fulfilled: 20,
        urgency: "Medium",
        notes: "All sizes welcome, neatly packed."
      }
    ]
  },
  {
    id: "demo-uday-kiran",
    name: "Uday Kiran Child Welfare Society",
    shortKey: "uday",
    logoColorClass: "",
    focus: "Children's Shelters & Study Kits",
    description:
      "Supports residential study homes and after-school mentorship programmes with study kits, dictionaries, and children's clothing.",
    city: "Chennai",
    state: "Tamil Nadu",
    distance: "11.5 km away",
    address: "72 Lattice Bridge Road, Adyar, Chennai 600020",
    timings: "Mon - Sat, 10:00 AM - 6:00 PM",
    contactEmail: "care@udaykiran.demo",
    contactPhone: "+91 44 4100 4404",
    impactNote: "Demonstration profile: equips 150 children with study kits.",
    verified: true,
    verificationStatus: "Verified",
    isDemo: true,
    canApproveNgos: false,
    verificationNote:
      "Pre-Verified Demonstration Account (Sample demo data — not a government-verified organisation).",
    needsBooks: 70,
    needsClothes: 35,
    requirements: [
      {
        id: "req-uk-1",
        category: "Books",
        title: "Dictionaries, Atlases & Unused Notebooks",
        quantityNeeded: 70,
        fulfilled: 22,
        urgency: "Medium",
        notes: "English/Tamil reference books and stationery sets."
      },
      {
        id: "req-uk-2",
        category: "Clothes",
        title: "Children's Casual Dresses & T-Shirts",
        quantityNeeded: 35,
        fulfilled: 9,
        urgency: "Low",
        notes: "For ages 5 to 14."
      }
    ]
  }
];
