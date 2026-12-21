// ===== core.js =====
// ==========================================
// ZPU COMPUTERS PH - CORE (data, catalog, cart, checkout, account, PC builder)
// Load this BEFORE script.js in index.html.
// ==========================================

// ---------- Helpers ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const peso = n => "₱" + Math.round(n).toLocaleString("en-PH");
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } }
};
// ---------- Supabase: one database shared with the management portal (set it up in shared/config.js) ----------
const SB = (window.ZPU_CONFIG && window.ZPU_CONFIG.url && window.ZPU_CONFIG.anonKey && window.supabase)
  ? window.supabase.createClient(window.ZPU_CONFIG.url, window.ZPU_CONFIG.anonKey, { auth: { storageKey: "zpu-customer-auth" } }) : null;
const hashPw = s => { let h = 5381; for (const c of s) h = ((h << 5) + h + c.charCodeAt(0)) | 0; return String(h); };

function showToast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => t.classList.remove("show"), 2800);
}

// ---------- Product data ----------
const COMP = "Computer Components", PERI = "Peripherals and Accessories", SYS = "Computer Systems";
const CAT_INFO = {
  [COMP]: "Processors, motherboards, memory, graphics cards, storage, power supplies, cases and coolers.",
  [PERI]: "Monitors, keyboards, mice, headsets, mousepads, webcams, cables, adapters and hubs.",
  [SYS]: "Desktop computers, gaming PCs, laptops and bundles."
};
const SUB_ICON = {
  "Processors": "🧠", "Motherboards": "🔌", "Memory": "🧮", "Graphics Cards": "🎮", "Storage": "💽",
  "Power Supplies": "⚡", "Cases": "🗄️", "CPU Coolers": "❄️", "Monitors": "🖥️", "Keyboards": "⌨️",
  "Mice": "🖱️", "Headsets": "🎧", "Mouse Pads": "🟦", "Webcams": "📷",
  "Desktop PCs": "🖥️", "Gaming PCs": "🕹️", "Laptops": "💻", "Bundles": "📦", "Cables": "🔗", "Adapters and Hubs": "🧩"
};
const TWO_WORD_BRANDS = ["Cooler Master", "Lian Li", "Fractal Design", "Royal Kludge"];

const products = [];
// Product names are shown exactly as saved in the database, brand included (for example "ZAVYBOOK Lite 14"), the same as on the manager side.
function noBrand(s) { return String(s || ""); }
const BM = [1, 0.96, 1.05];                                   // each brand's price is a little different
const r5 = n => Math.max(95, Math.round(n / 10) * 10 - 5);   // prices end in 5, like 4,495
function addProducts(category, subcategory, rows) {
  rows.forEach(([name, price, stock, old]) => {
    const n = products.length + 1;
    if (stock === undefined) {
      stock = (n * 37 + 11) % 41;                  // SAMPLE stock levels: replace with your real counts
      if (n % 11 === 0) old = r5(price * 1.12);    // SAMPLE sale: every 11th product shows a sale
    }
    products.push({
      id: "p" + n, name: noBrand(name), price: r5(price), stock, old: old || 0, category, subcategory,
      brand: "",
      icon: SUB_ICON[subcategory]
    });
  });
}

// Two product lines per brand, five models each (used for keyboards, mice, headsets, mousepads, webcams)
function twoLines(category, sub, defs, pa, pb) {
  defs.forEach(([brand, la, xa, lb, xb], b) => {
    const rows = [];
    [1, 2, 3, 4, 5].forEach((n, i) => rows.push([`${brand} ${la} ${xa}${n}00`, pa[i] * BM[b]]));
    [1, 2, 3, 4, 5].forEach((n, i) => rows.push([`${brand} ${lb} ${xb}${n}00`, pb[i] * BM[b]]));
    addProducts(category, sub, rows);
  });
}

// 1. Processors
[["ZAVYRON", "Core", ["X3", "X5", "X7", "X9", "Z12"], [100, 200]],
 ["ZENTOVA", "Prime", ["P3", "P5", "P7", "P9", "P12"], [110, 210]],
 ["ZYKRON", "Titan", ["T3", "T5", "T7", "T9", "T12"], [120, 220]]].forEach(([brand, line, tiers, nums], b) => {
  const rows = [];
  tiers.forEach((t, i) => nums.forEach((n, v) =>
    rows.push([`${brand} ${line} ${t}-${n}`, [4500, 7500, 12500, 19500, 29000][i] * (v ? 1.12 : 1) * BM[b]])));
  addProducts(COMP, "Processors", rows);
});

// 2. Graphics cards
const GPU_P = [6500, 8500, 11500, 15500, 20500, 27500, 36500, 47500, 62500, 80500];
[["ZQORIX", "Vision", "VZ", [160, 180, 260, 360, 460, 560, 660, 760, 860, 960]],
 ["ZENQORA", "Phantom", "QX", [150, 250, 350, 450, 550, 650, 750, 850, 950, 1050]],
 ["ZYVEXA", "Nova", "NX", [140, 240, 340, 440, 540, 640, 740, 840, 940, 1040]]].forEach(([brand, line, pre, nums], b) =>
  addProducts(COMP, "Graphics Cards", nums.map((n, i) => [`${brand} ${line} ${pre}-${n}`, GPU_P[i] * BM[b]])));

// 3. Memory
const RAM = {
  ZELVORA: [[4, 8, 2400], [4, 8, 3200], [4, 16, 2666], [4, 16, 3200], [4, 32, 3200], [5, 8, 4800], [5, 16, 5200], [5, 16, 6000], [5, 32, 6000], [5, 64, 6400]],
  ZYNCORE: [[4, 8, 2666], [4, 8, 3000], [4, 16, 2400], [4, 16, 3600], [4, 32, 3600], [5, 8, 5200], [5, 16, 4800], [5, 16, 5600], [5, 32, 6400], [5, 64, 6800]],
  ZEPTRIX: [[4, 8, 2133], [4, 8, 3600], [4, 16, 3000], [4, 16, 3200], [4, 32, 3000], [5, 8, 5600], [5, 16, 5200], [5, 16, 6400], [5, 32, 5600], [5, 64, 7200]]
};
const RAM_BASE = { "4-8": 1100, "4-16": 2000, "4-32": 3800, "5-8": 2200, "5-16": 3600, "5-32": 6200, "5-64": 11500 };
Object.entries(RAM).forEach(([brand, list], b) =>
  addProducts(COMP, "Memory", list.map(([d, gb, sp]) => [`${brand} DDR${d} ${gb}GB-${sp}`, (RAM_BASE[d + "-" + gb] + Math.max(0, sp - 2000) * 0.25) * BM[b]])));

// 4. Storage drives
const kind = (type, sizes) => sizes.map(s => [type, s]);
const NV = ["256GB", "512GB", "1TB", "2TB", "4TB"];
const STO = {
  ZYNTARA: [...kind("SATA SSD", ["120GB", "240GB", "480GB", "500GB", "1TB"]), ...kind("NVMe SSD", NV)],
  ZUPHORIA: [...kind("SATA SSD", ["128GB", "256GB", "512GB", "1TB", "2TB"]), ...kind("NVMe SSD", NV)],
  ZEVTRON: [...kind("HDD", ["500GB", "1TB", "2TB", "3TB", "4TB"]), ...kind("NVMe SSD", NV)]
};
Object.entries(STO).forEach(([brand, list], b) => addProducts(COMP, "Storage", list.map(([type, size]) => {
  const gb = size.endsWith("TB") ? parseFloat(size) * 1000 : parseFloat(size);
  const base = type === "HDD" ? 1500 + gb * 0.9 : type === "SATA SSD" ? 700 + gb * 2.9 : 900 + gb * 3.6;
  return [`${brand} ${type} ${size}`, base * BM[b]];
})));

// 5. Motherboards
const MB = {
  ZORQEN: ["A320M Basic", "A520M Prime", "B450M Core", "B550M Pro", "B650M Prime", "B650 Gaming", "X570 Pro", "X670 Elite", "Z790 Core", "Z890 Ultra"],
  ZENTRAVA: ["A320M V1", "A520M V2", "B450M V3", "B550M V4", "B650M V5", "B650 Gaming V6", "X570 V7", "X670 V8", "Z790 V9", "Z890 V10"],
  ZYMBORA: ["A320M Start", "A520M Plus", "B450M Plus", "B550M Plus", "B650M Plus", "B650X Gaming", "X570X Pro", "X670X Elite", "Z790X Pro", "Z890X Elite"]
};
const MB_P = [2500, 3300, 3900, 5800, 8000, 10500, 9500, 15500, 12500, 18500];
Object.entries(MB).forEach(([brand, list], b) =>
  addProducts(COMP, "Motherboards", list.map((m, i) => [`${brand} ${m}`, MB_P[i] * BM[b]])));

// 6. Power supplies
[["ZUPTRON", "Power"], ["ZEVCORE", "Volt"], ["ZOLTARA", "Energy"]].forEach(([brand, line], b) =>
  addProducts(COMP, "Power Supplies", [450, 500, 550, 600, 650, 700, 750, 850, 1000, 1200].map(w =>
    [`${brand} ${line} ${w}W`, (1500 + (w - 450) * 9.7) * BM[b]])));

// 7. Cases
[["ZAVENTRA", "Case", "C"], ["ZENTHRA", "Tower", "T"], ["ZYVORA", "Frame", "F"]].forEach(([brand, line, pre], b) =>
  addProducts(COMP, "Cases", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n, i) => [`${brand} ${line} ${pre}${n * 100}`, (1800 + i * 650) * BM[b]])));

// 8. Cooling systems
[["ZYROVEX", "AirCool", "A", "LiquidCool", "L"], ["ZEPHYRIX", "Breeze", "B", "LiquidFlow", "F"], ["ZUVENTIX", "Frost", "V", "Aqua", "A"]].forEach(([brand, air, ap, liq, lp], b) => {
  const rows = [];
  [120, 140, 160, 180, 200].forEach((s, i) => rows.push([`${brand} ${air} ${ap}${s}`, [600, 850, 1200, 1650, 2200][i] * BM[b]]));
  [120, 240, 280, 360, 420].forEach((s, i) => rows.push([`${brand} ${liq} ${lp}${s}`, [3200, 4600, 5400, 7200, 9000][i] * BM[b]]));
  addProducts(COMP, "CPU Coolers", rows);
});

// 9. Keyboards, 10. Gaming mice, 11. Headsets, 12. Mousepads, 13. Webcams
twoLines(PERI, "Keyboards", [["ZEPQORA", "Key", "K", "Mechanical", "M"], ["ZUPULSE", "Type", "T", "Mechanical", "MX"], ["ZYNTRIX", "Board", "B", "Mechanical", "BX"]],
  [395, 595, 795, 995, 1295], [1595, 2095, 2595, 3295, 4295]);
twoLines(PERI, "Mice", [["ZUMETRIX", "Click", "C", "Pro", "P"], ["ZYQORA", "Glide", "G", "Precision", "P"], ["ZEVNIX", "Swift", "S", "Pro", "X"]],
  [395, 595, 795, 995, 1295], [1495, 1995, 2795, 3995, 5995]);
twoLines(PERI, "Headsets", [["ZYNOVAIR", "Sound", "S", "Gaming", "G"], ["ZUPHONIX", "Audio", "A", "Gaming", "GX"], ["ZENTRIXA", "Pulse", "P", "Surround", "X"]],
  [595, 895, 1295, 1795, 2495], [1995, 2995, 4295, 5995, 7995]);
twoLines(PERI, "Mouse Pads", [["ZEPQORA", "Mat", "M", "Extended", "E"], ["ZUMATRA", "Surface", "S", "Extended", "X"], ["ZYGLIDE", "Glide", "G", "Control", "C"]],
  [195, 295, 395, 495, 695], [795, 995, 1295, 1595, 1995]);
twoLines(PERI, "Webcams", [["ZUQENTRA", "View", "V", "Focus", "F"], ["ZENVORA", "Cam", "C", "Stream", "S"], ["ZUPIXEL", "Vision", "V", "Stream", "X"]],
  [695, 995, 1495, 1995, 2795], [2295, 3295, 4495, 5995, 7995]);

// 14. Cables
const CABLES = [["USB-C", 1, 295], ["USB-C", 2, 395], ["USB-A", 1, 195], ["USB-A", 2, 295], ["HDMI", 1, 295], ["HDMI", 2, 445],
                ["DP", 1, 345], ["DP", 2, 495], ["SATA", 1, 145], ["Ethernet", 5, 395]];
[["ZUPHIXA", "Cable"], ["ZULINKA", "Link"], ["ZENTRAC", "Flex"]].forEach(([brand, word], b) =>
  addProducts(PERI, "Cables", CABLES.map(([t, m, p]) =>
    [`${brand} ${t === "DP" ? (b === 0 ? "DisplayPort" : "Display") : t} ${word} ${m}M`, p * BM[b]])));

// 15. Adapters and hubs
const ADAPT_P = [695, 395, 595, 495, 795, 895, 595, 1295, 1895, 695];
const ADAPT = {
  ZUPHIXA: ["USB-C to HDMI Adapter", "USB-C to USB-A Adapter", "USB-A to Ethernet Adapter", "HDMI to VGA Adapter", "DisplayPort to HDMI Adapter", "USB-C 4-Port Hub", "USB-A 4-Port Hub", "USB-C 6-Port Hub", "USB-C Multiport Hub", "SATA to USB Adapter"],
  ZUCONNECT: ["USB-C HDMI Adapter", "USB-C USB Adapter", "USB Ethernet Adapter", "HDMI VGA Converter", "DisplayPort HDMI Converter", "4-Port USB Hub", "5-Port USB Hub", "6-Port USB Hub", "8-Port USB Hub", "SATA USB Converter"],
  ZYBRIDGE: ["Type-C HDMI Bridge", "Type-C USB Bridge", "Ethernet Bridge Adapter", "VGA HDMI Bridge", "Display HDMI Bridge", "USB Bridge 4-Port", "USB Bridge 5-Port", "USB Bridge 6-Port", "USB Bridge 8-Port", "SATA Bridge Adapter"]
};
Object.entries(ADAPT).forEach(([brand, list], b) =>
  addProducts(PERI, "Adapters and Hubs", list.map((n, i) => [`${brand} ${n}`, ADAPT_P[i] * BM[b]])));

// 16. Monitors
const MON_P = { "19 HD": 2800, "20 HD": 3100, "21 FHD": 3900, "22 FHD": 4200, "23 FHD": 4500, "24 FHD": 4800, "25 FHD": 5300,
  "27 QHD": 10500, "29 QHD": 12500, "32 QHD": 14500, "24 100Hz": 5500, "24 144Hz": 7500, "27 144Hz": 11500,
  "27 165Hz": 13500, "27 240Hz": 19500, "32 165Hz": 18500, "34 UltraWide": 20500 };
[["ZUQENTRA", "View", true], ["ZEVISION", "Pro", true], ["ZYNOVIEW", "Edge", false]].forEach(([brand, line, ultra], b) =>
  addProducts(PERI, "Monitors", Object.keys(MON_P).filter(s => ultra || s !== "34 UltraWide")
    .map(s => [`${brand} ${line} ${s}`, MON_P[s] * BM[b]])));

// Ready-made systems (placeholders: edit or delete these)
addProducts(SYS, "Desktop PCs", [
  ["ZPU Office Desktop (ZAVYRON Core X3-100, 8GB, 256GB SSD)", 19995, 6], ["ZPU Student Desktop (ZENTOVA Prime P5-110, 16GB, 512GB SSD)", 27995, 4]
]);
addProducts(SYS, "Gaming PCs", [
  ["ZPU Starter Gamer (ZAVYRON Core X5-100, ZQORIX Vision VZ-260, 16GB)", 38995, 3],
  ["ZPU Pro Gamer (ZENTOVA Prime P7-110, ZENQORA Phantom QX-450, 16GB)", 54995, 3, 58995],
  ["ZPU Elite Gamer (ZYKRON Titan T9-220, ZYVEXA Nova NX-840, 32GB)", 94995, 1]
]);
addProducts(SYS, "Laptops", [
  ["ZPU Book 15 (ZAVYRON Core X3-100, 8GB, 256GB)", 24995, 5], ["ZPU Book 15 Plus (ZENTOVA Prime P5-110, 16GB, 512GB)", 33995, 4],
  ["ZPU Book Gamer 15 (ZYKRON Titan T7-120, 16GB)", 58995, 2]
]);
addProducts(SYS, "Bundles", [
  ["ZPU Keyboard and Mouse Combo (ZEPQORA Key K200, ZUMETRIX Click C200)", 995, 20],
  ["ZPU Gaming Bundle (Keyboard, Mouse, Headset, Mousepad)", 4995, 8]
]);

// New catalog? Clear old saved cart, build and stock so they don't point at the wrong products
if (store.get("zpu_catalog", "") !== (SB ? "sb1" : "v2")) {
  ["zpu_stock", "zpu_cart", "zpu_build"].forEach(k => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } });
  store.set("zpu_catalog", SB ? "sb1" : "v2");
}

// Remember stock changes from past orders
(() => {
  const saved = SB ? {} : store.get("zpu_stock", {});
  products.forEach(p => { if (saved[p.id] !== undefined) p.stock = saved[p.id]; });
})();
const saveStock = () => store.set("zpu_stock", Object.fromEntries(products.map(p => [p.id, p.stock])));
const findP = id => products.find(p => p.id === id);

// ---------- PC builder slots ----------
const BLD_SLOTS = [
  { key: "cpu", label: "Processor", icon: "🧠", sub: "Processors", max: 1, group: "core", alias: "cpu processor" },
  { key: "mobo", label: "Motherboard", icon: "🔌", sub: "Motherboards", max: 1, group: "core", alias: "motherboard board mobo" },
  { key: "ram", label: "Memory", icon: "🧮", sub: "Memory", max: 4, group: "core", alias: "ram memory" },
  { key: "gpu", label: "Graphics card", icon: "🎮", sub: "Graphics Cards", max: 1, group: "core", alias: "gpu graphics video card" },
  { key: "storage", label: "Storage", icon: "💽", sub: "Storage", max: 4, group: "core", alias: "storage ssd hdd drive" },
  { key: "psu", label: "Power supply", icon: "⚡", sub: "Power Supplies", max: 1, group: "core", alias: "psu power supply" },
  { key: "case", label: "Case", icon: "🗄️", sub: "Cases", max: 1, group: "core", alias: "case chassis" },
  { key: "cooler", label: "CPU cooler", icon: "❄️", sub: "CPU Coolers", max: 1, group: "core", alias: "cooler cooling fan aio" },
  { key: "monitor", label: "Monitor", icon: "🖥️", sub: "Monitors", max: 1, group: "extra", alias: "monitor display screen" },
  { key: "keyboard", label: "Keyboard", icon: "⌨️", sub: "Keyboards", max: 1, group: "extra", alias: "keyboard" },
  { key: "mouse", label: "Mouse", icon: "🖱️", sub: "Mice", max: 1, group: "extra", alias: "mouse mice" },
  { key: "headset", label: "Headset", icon: "🎧", sub: "Headsets", max: 1, group: "extra", alias: "headset headphones" },
  { key: "pad", label: "Mouse pad", icon: "🟦", sub: "Mouse Pads", max: 1, group: "extra", alias: "mousepad pad" },
  { key: "webcam", label: "Webcam", icon: "📷", sub: "Webcams", max: 1, group: "extra", alias: "webcam camera" }
];
const bldSlot = k => BLD_SLOTS.find(s => s.key === k);
const slotOf = p => BLD_SLOTS.find(s => s.sub === p.subcategory);

let bldBuild = store.get("zpu_build", {});
Object.keys(bldBuild).forEach(k => {
  const e = bldBuild[k];
  if (!bldSlot(k) || !e || !findP(e.id)) delete bldBuild[k];
});
const bldProduct = k => (bldBuild[k] ? findP(bldBuild[k].id) || null : null);
function bldSave() { store.set("zpu_build", bldBuild); }

// ---------- Search matching ----------
function matches(p, q) {
  const terms = String(q || "").toLowerCase().split(/\s+/).filter(Boolean);
  const s = slotOf(p);
  const hay = `${p.name} ${p.brand} ${p.subcategory} ${p.category} ${s ? s.alias : ""}`.toLowerCase();
  return terms.every(t => hay.includes(t));
}

// ---------- Cart ----------
// With accounts on (Supabase), the cart belongs to the signed-in account: it starts empty and is loaded after sign-in
let cart = SB ? [] : store.get("zpu_cart", []).filter(i => i && (i.build || findP(i.id)));
const itemPrice = i => (i.build ? i.price : (findP(i.id) || { price: 0 }).price);
const itemName = i => (i.build ? "Custom PC Build" : (findP(i.id) || { name: "" }).name);
const cartTotal = () => cart.reduce((s, i) => s + itemPrice(i) * i.quantity, 0);

function saveCart() {
  store.set("zpu_cart", cart);
  $("#cart-count").textContent = cart.reduce((n, i) => n + i.quantity, 0);
}

let pendingAdd = null;   // item the visitor tried to add while signed out: added right after they sign in
function needSignIn(pendingId) {
  if (!SB || sbUser) return false;
  pendingAdd = pendingId || null;
  const a = $(".page.active");
  afterLogin = a ? a.id.replace("-page", "") : "home";
  if (afterLogin === "account" || afterLogin === "cancelled") afterLogin = "cart";
  acctMode = "login";
  try { $("#product-dialog").close(); } catch (e) { /* not open */ }
  showToast("Please sign in to add items to your cart.");
  showPage("account");
  return true;
}
function addToCart(id) {
  const p = findP(id);
  if (!p) return;
  if (needSignIn(id)) return;
  if (p.stock <= 0) { showToast("Sorry, that item is out of stock."); return; }
  const line = cart.find(i => i.id === id);
  if (line) {
    if (line.quantity >= p.stock) { showToast(`Only ${p.stock} in stock.`); return; }
    line.quantity++;
  } else {
    cart.push({ id, quantity: 1 });
  }
  saveCart();
  showToast(`${p.name} added to cart.`);
}

function cartRow(i) {
  if (i.build) {
    return `<div class="cart-item soft-panel"><div class="cart-thumb">🖥️</div>
      <div><h3>Custom PC Build</h3><p>${i.parts.length} parts · ${peso(i.price)}</p>
        <details class="build-parts"><summary>View parts</summary>
          ${i.parts.map(pt => `<div class="build-part"><span>${esc(pt.name)}${pt.qty > 1 ? " ×" + pt.qty : ""}</span><b>${peso(pt.price * pt.qty)}</b></div>`).join("")}
        </details></div>
      <span></span><button class="remove-button" data-cart="remove" data-id="${i.id}">Remove</button></div>`;
  }
  const p = findP(i.id);
  return `<div class="cart-item soft-panel"><div class="cart-thumb">${p.icon}</div>
    <div><h3>${esc(p.name)}</h3><p>${peso(p.price)} each</p></div>
    <div class="quantity-control"><button data-cart="dec" data-id="${i.id}" aria-label="Less">−</button><span>${i.quantity}</span><button data-cart="inc" data-id="${i.id}" aria-label="More">+</button></div>
    <button class="remove-button" data-cart="remove" data-id="${i.id}">Remove</button></div>`;
}

function renderCart() {
  const n = cart.reduce((s, i) => s + i.quantity, 0);
  $("#cart-eyebrow").textContent = `${n} ITEM${n === 1 ? "" : "S"}`;
  const box = $("#cart-content");
  if (SB && !sbUser) {
    $("#cart-eyebrow").textContent = "SIGNED OUT";
    box.innerHTML = `<div class="empty-cart soft-panel"><div class="empty-icon">🔒</div><h2>Sign in to see your cart</h2>
      <p>Each account keeps its own cart. Sign in to see the items you saved.</p><button class="primary-button" data-cart="signin">Sign in</button></div>`;
    return;
  }
  if (!cart.length) {
    box.innerHTML = `<div class="empty-cart soft-panel"><div class="empty-icon">🛒</div><h2>Your cart is empty</h2>
      <p>Add some parts or build your own PC.</p><button class="primary-button" data-page-link="home">Start shopping</button></div>`;
    return;
  }
  box.innerHTML = `<div class="cart-list">${cart.map(cartRow).join("")}</div>
    <div class="cart-bottom soft-panel"><div><div class="eyebrow" style="margin:0">TOTAL</div><div class="cart-total">${peso(cartTotal())}</div></div>
    <div><button class="soft-button" data-cart="clear">Clear cart</button> <button class="primary-button" data-page-link="checkout">Checkout</button></div></div>`;
}

$("#cart-content").addEventListener("click", e => {
  const b = e.target.closest("[data-cart]");
  if (!b) return;
  const id = b.dataset.id, line = cart.find(i => i.id === id);
  const act = b.dataset.cart;
  if (act === "signin") { afterLogin = "cart"; acctMode = "login"; showPage("account"); return; }
  if (SB && !sbUser) return;
  if (act === "clear") cart = [];
  else if (act === "remove") cart = cart.filter(i => i.id !== id);
  else if (line && act === "inc") {
    const p = findP(id);
    if (line.quantity >= p.stock) { showToast(`Only ${p.stock} in stock.`); return; }
    line.quantity++;
  } else if (line && act === "dec") {
    line.quantity--;
    if (line.quantity <= 0) cart = cart.filter(i => i.id !== id);
  }
  saveCart();
  renderCart();
});

// ---------- Product cards and details ----------
function cardHTML(p) {
  const badge = p.stock ? (p.stock <= 5 ? `Only ${p.stock} left` : "In stock") : "Out of stock";
  return `<article class="product-card"><div class="product-image">
      <span class="stock-badge${p.stock ? "" : " out"}">${badge}</span>${p.old ? '<span class="sale-badge">SALE</span>' : ""}
      <span class="product-emoji">${p.icon}</span></div>
    <div class="product-info"><div class="product-meta">${esc(p.subcategory)}</div>
      <h3>${esc(p.name)}</h3>
      <div class="price-line"><span class="price">${peso(p.price)}</span>${p.old ? `<span class="old-price">${peso(p.old)}</span>` : ""}</div>
      <div class="product-actions">
        <button class="details-button" data-pa="details" data-id="${p.id}">Details</button>
        <button class="add-button" data-pa="add" data-id="${p.id}" ${p.stock ? "" : "disabled"}>Add to cart</button>
        <button class="buy-button" data-pa="buy" data-id="${p.id}" ${p.stock ? "" : "disabled"}>Buy now</button>
      </div></div></article>`;
}

// ---------- Specifications shown in the product pop-up ----------
// Values written in the product name (capacity, speed, watts, size) come from the name.
// The rest are SAMPLE specs by model level: replace them with your real ones.
function specsOf(p) {
  const n = p.name, has = re => re.test(n), get = re => (re.exec(n) || [])[1];
  const model = +get(/(\d+)(?!.*\d)/) || 0;               // last number in the name
  const lvl = Math.max(0, Math.min(4, model / 100 - 1));  // 100..500 -> 0..4
  if (p.category === SYS && has(/\(.*\)/)) {
    return get(/\((.*)\)/).split(/,\s*|\s\+\s/).map(x => [
      / PC$|monitor/.test(x) ? "Includes" : /Core|Prime|Titan/.test(x) ? "Processor" : /Vision V|Phantom|Nova/.test(x) ? "Graphics" : /SSD|NVMe/i.test(x) ? "Storage"
        : /DDR|^\d+GB$/.test(x) && parseInt(x, 10) <= 64 ? "Memory" : /GB|TB/.test(x) ? "Storage" : "Includes", x]);
  }
  switch (p.subcategory) {
    case "Processors": {
      const t = +get(/-?[A-Z](\d+)-\d/) || 5, i = { 3: 0, 5: 1, 7: 2, 9: 3, 12: 4 }[t] ?? 1, plus = /-2\d0/.test(n) ? 0.2 : 0;
      return [["Cores / threads", ["4 / 8", "6 / 12", "8 / 16", "12 / 24", "16 / 32"][i]], ["Base clock", ([3.4, 3.5, 3.6, 3.7, 3.8][i] + plus).toFixed(1) + " GHz"],
        ["Boost clock", ([4.1, 4.4, 4.8, 5.1, 5.4][i] + plus).toFixed(1) + " GHz"], ["Cache", [12, 18, 32, 40, 64][i] + " MB"], ["Power (TDP)", [65, 65, 95, 105, 125][i] + " W"]];
    }
    case "Graphics Cards": {
      const i = Math.max(0, Math.min(9, Math.floor(model / 100) - 1));
      return [["Video memory", [4, 6, 8, 8, 12, 12, 16, 16, 20, 24][i] + " GB GDDR6"], ["Boost clock", 1700 + i * 100 + " MHz"],
        ["Power draw", [75, 100, 130, 160, 200, 220, 250, 285, 320, 360][i] + " W"], ["Ports", "HDMI, 3x DisplayPort"]];
    }
    case "Memory": return [["Type", get(/(DDR\d)/)], ["Capacity", get(/(\d+)GB/) + " GB"], ["Speed", model + " MHz"], ["Form factor", "DIMM (desktop)"]];
    case "Storage": {
      const t = has(/NVMe/) ? "NVMe SSD" : has(/SATA/) ? "SATA SSD" : "HDD";
      return [["Type", t], ["Capacity", get(/(\d+(?:GB|TB))/)], ["Interface", t === "NVMe SSD" ? "M.2 PCIe" : "SATA III 6 Gb/s"],
        [t === "HDD" ? "Spindle speed" : "Read speed", t === "HDD" ? "7200 RPM" : t === "NVMe SSD" ? "Up to 3500 MB/s" : "Up to 550 MB/s"]];
    }
    case "Motherboards": {
      const c = get(/([ABXZ]\d{3})/), old = ["A320", "A520", "B450", "B550", "X570"].includes(c), big = /^[XZ]/.test(c);
      return [["Chipset", c], ["Memory support", old ? "DDR4" : "DDR5"], ["Form factor", big ? "ATX" : "Micro-ATX"], ["RAM slots", big || /^B[56]/.test(c) ? "4" : "2"]];
    }
    case "Power Supplies": return [["Wattage", model + " W"], ["Efficiency", model >= 850 ? "80+ Gold" : "80+ Bronze"], ["Form factor", "ATX"], ["Fan", "120 mm"]];
    case "Cases": return [["Case type", model > 600 ? "Full tower" : "Mid tower"], ["Board support", model > 600 ? "E-ATX, ATX, Micro-ATX" : "ATX, Micro-ATX"],
      ["Included fans", String(Math.min(6, 1 + Math.floor(model / 200)))], ["Side panel", model >= 300 ? "Tempered glass" : "Steel"]];
    case "CPU Coolers": {
      const liquid = has(/Liquid|Aqua/);
      return [["Cooling type", liquid ? "Liquid (AIO)" : "Air"], [liquid ? "Radiator size" : "Fan size class", model + " mm"], ["Lighting", model >= 160 ? "RGB" : "None"]];
    }
    case "Monitors": {
      const s = /(\d+) (HD|FHD|QHD|UltraWide|\d+Hz)$/.exec(n) || [], hz = /Hz/.test(s[2]) ? s[2] : "75Hz";
      return [["Screen size", s[1] + " inches"], ["Resolution", s[2] === "HD" ? "1366 x 768" : s[2] === "UltraWide" ? "3440 x 1440" : s[2] === "QHD" || (+s[1] >= 27) ? "2560 x 1440" : "1920 x 1080"],
        ["Refresh rate", hz.replace("Hz", " Hz")], ["Ports", "HDMI, DisplayPort"]];
    }
    case "Keyboards": { const m = has(/Mechanical/); return [["Switch type", m ? "Mechanical" : "Membrane"], ["Connection", "USB wired"], ["Backlight", m ? "RGB" : lvl >= 2 ? "Single colour" : "None"]]; }
    case "Mice": return [["Sensor", "Optical"], ["Max DPI", String([1600, 3200, 4800, 6400, 8000][lvl] * (has(/ (Pro|Precision) /) ? 2 : 1))], ["Buttons", String(3 + lvl)], ["Connection", "USB wired"]];
    case "Headsets": return [["Sound", has(/Surround/) ? "7.1 virtual surround" : "Stereo"], ["Driver size", (lvl >= 2 ? 50 : 40) + " mm"], ["Microphone", "Yes"], ["Connection", lvl >= 2 || has(/Surround/) ? "USB" : "3.5 mm jack"]];
    case "Mouse Pads": {
      const big = has(/Extended/);
      return [["Size", big ? "800 x 300 mm" : ["250 x 210", "300 x 250", "350 x 280", "400 x 320", "450 x 400"][lvl] + " mm"], ["Thickness", (lvl >= 2 ? 4 : 3) + " mm"], ["Surface", "Cloth, rubber base"]];
    }
    case "Webcams": return [["Resolution", lvl >= 3 ? "1440p" : lvl >= 1 ? "1080p" : "720p"], ["Frame rate", (has(/Stream/) && lvl >= 2 ? 60 : 30) + " fps"], ["Microphone", "Built-in"], ["Connection", "USB"]];
    case "Cables": {
      const t = get(/^\S+ (USB-C|USB-A|HDMI|DisplayPort|Display|SATA|Ethernet)/);
      return [["Connector", t === "Display" ? "DisplayPort" : t], ["Length", get(/(\d+)M$/) + " m"],
        ["Standard", { "USB-C": "Up to 60 W charging", "USB-A": "USB 3.0", HDMI: "HDMI 2.0, 4K", SATA: "SATA III", Ethernet: "Cat6" }[t] || "DisplayPort 1.4"]];
    }
    case "Adapters and Hubs": {
      const ports = get(/(\d)-Port/) || (has(/Multiport/) ? "Multiple" : "");
      return [["Function", n.slice(p.brand.length).trim()], ...(ports ? [["Ports", ports]] : []), ["Setup", "Plug and play"]];
    }
    case "Laptops": return [["Device", "Laptop"], ["Memory", (get(/(\d+)GB/) || "8") + " GB"]];
    default: return [["Type", p.subcategory]];
  }
}
function specsHTML(p) {
  return `<div class="spec-list"><b>Specifications</b>${specsOf(p).map(([k, v]) => `<div><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`).join("")}</div>`;
}
document.head.insertAdjacentHTML("beforeend", "<style>.spec-list{margin:14px 0 18px;font-size:13px}.spec-list div{display:flex;justify-content:space-between;gap:16px;padding:7px 0;border-bottom:1px solid #d5dde4}.spec-list span{color:var(--muted)}.spec-list strong{text-align:right}</style>");

function openDetails(id) {
  const p = findP(id);
  if (!p) return;
  $("#dialog-content").innerHTML = `<div class="eyebrow">${esc(p.subcategory.toUpperCase())}</div>
    <h2>${esc(p.name)}</h2><div class="dialog-product-image">${p.icon}</div>
    <p class="muted">${p.stock ? p.stock + " in stock" : "Out of stock"}</p>
    <div class="dialog-price">${peso(p.price)}${p.old ? `<span class="old-price">${peso(p.old)}</span>` : ""}</div>
    ${specsHTML(p)}
    <button class="primary-button full-button" data-pa="add" data-id="${p.id}" ${p.stock ? "" : "disabled"}>Add to cart</button>`;
  $("#product-dialog").showModal();
}
$("#dialog-close").addEventListener("click", () => $("#product-dialog").close());

document.addEventListener("click", e => {
  const b = e.target.closest("[data-pa]");
  if (!b) return;
  const id = b.dataset.id, act = b.dataset.pa;
  if (act === "details") openDetails(id);
  else if (act === "add") addToCart(id);
  else if (act === "buy") {
    const p = findP(id);
    if (!cart.some(i => i.id === id)) addToCart(id);
    if (cart.some(i => i.id === id)) { $("#product-dialog").close(); showPage("checkout"); }
    else if (p && p.stock <= 0) showToast("Sorry, that item is out of stock.");
  }
});

// ---------- Home ----------
function renderFeatured() {
  const keys = ["ZENTOVA Prime P7-110", "ZQORIX Vision VZ-560", "ZYNTARA NVMe SSD 1TB", "ZUQENTRA View 27 144Hz", "ZYNTRIX Mechanical BX300", "ZPU Pro Gamer"].map(noBrand);
  const list = keys.map(k => products.find(p => p.name.includes(k))).filter(Boolean);
  $("#featured-grid").innerHTML = list.map(cardHTML).join("");
}

// ---------- Catalog ----------
const cat = { category: "", sub: new Set(), stock: false, sort: "recommended", q: "", limit: 24 };
const sorters = {
  recommended: () => 0,
  low: (a, b) => a.price - b.price,
  high: (a, b) => b.price - a.price,
  name: (a, b) => a.name.localeCompare(b.name)
};

function openCategory(category, query) {
  Object.assign(cat, { category: category || "", sub: new Set(), stock: false, sort: "recommended", q: query || "", limit: 24 });
  $("#catalog-search-input").value = cat.q;
  $("#stock-filter").checked = false;
  $("#sort-select").value = "recommended";
  showPage("catalog");
  renderCatalog();
}

function renderCatalog() {
  const inCat = products.filter(p => !cat.category || p.category === cat.category);
  const base = inCat.filter(p => matches(p, cat.q));
  const title = cat.category || "All Products";
  $("#catalog-title").textContent = title;
  $("#catalog-description").textContent = CAT_INFO[cat.category] || "Browse everything in the store.";

  const subs = [...new Set(inCat.map(p => p.subcategory))];
  $("#subcategory-filters").innerHTML = subs.map(s => `<label class="filter-option">
    <input type="checkbox" data-sub="${esc(s)}" ${cat.sub.has(s) ? "checked" : ""}><span>${esc(s)}</span>
    <em>${base.filter(p => p.subcategory === s).length}</em></label>`).join("");
  $("#stock-count").textContent = base.filter(p => p.stock > 0).length;

  const list = base
    .filter(p => !cat.sub.size || cat.sub.has(p.subcategory))
    .filter(p => !cat.stock || p.stock > 0)
    .sort(sorters[cat.sort]);

  $("#results-title").textContent = cat.q ? `Results for “${cat.q}”` : title;
  $("#results-count").textContent = `${list.length} product${list.length === 1 ? "" : "s"}`;
  $("#catalog-grid").innerHTML = list.slice(0, cat.limit).map(cardHTML).join("");
  let more = $("#load-more");
  if (!more) {
    more = document.createElement("button");
    more.id = "load-more";
    more.className = "soft-button";
    more.style.cssText = "display:block;margin:26px auto 0";
    more.addEventListener("click", () => { cat.limit += 24; renderCatalog(); });
    $("#catalog-grid").after(more);
  }
  more.hidden = list.length <= cat.limit;
  more.textContent = `Show more (${list.length - cat.limit} left)`;
  $("#no-results").hidden = list.length > 0;
}

$("#subcategory-filters").addEventListener("change", e => {
  const s = e.target.dataset.sub;
  if (!s) return;
  e.target.checked ? cat.sub.add(s) : cat.sub.delete(s);
  cat.limit = 24;
  renderCatalog();
});
$("#stock-filter").addEventListener("change", e => { cat.stock = e.target.checked; cat.limit = 24; renderCatalog(); });
$("#sort-select").addEventListener("change", e => { cat.sort = e.target.value; cat.limit = 24; renderCatalog(); });
$("#catalog-search").addEventListener("submit", e => {
  e.preventDefault();
  cat.q = $("#catalog-search-input").value.trim();
  cat.limit = 24;
  renderCatalog();
});
$("#clear-filters").addEventListener("click", () => {
  cat.sub.clear(); cat.stock = false; cat.q = ""; cat.limit = 24;
  $("#stock-filter").checked = false;
  $("#catalog-search-input").value = "";
  renderCatalog();
});
$("#hero-search").addEventListener("submit", e => {
  e.preventDefault();
  const q = $("#hero-search-input").value.trim();
  if (q) openCategory("", q);
});

// ---------- Navigation ----------
// Sign-in suggestion before checkout
let guestOk = false, afterLogin = null;

function askLogin() {
  let d = $("#login-prompt");
  if (!d) {
    d = document.createElement("dialog");
    d.id = "login-prompt";
    d.innerHTML = `<button class="dialog-close" data-lp="close" aria-label="Close">×</button>
      <div class="eyebrow">BEFORE YOU CHECK OUT</div>
      <h2>${SB ? "Sign in to check out" : "Sign in first?"}</h2>
      <p class="muted">${SB ? "Please sign in or create an account to place your order. Your order will be saved to your account." : "We recommend signing in so your order is saved to your account and you can see it later in your order history."}</p>
      <button class="primary-button full-button" data-lp="login">Sign in or create account</button>
      ${SB ? "" : '<button class="soft-button full-button" data-lp="guest">Continue as guest</button>'}`;
    document.body.append(d);
    d.addEventListener("click", e => {
      if (e.target === d) { d.close(); return; }
      const b = e.target.closest("[data-lp]");
      if (!b) return;
      d.close();
      if (b.dataset.lp === "login") { afterLogin = "checkout"; acctMode = "login"; showPage("account"); }
      else if (b.dataset.lp === "guest") { guestOk = true; showPage("checkout"); }
    });
  }
  d.showModal();
}

function showPage(name) {
  if (name === "checkout" && !cart.length) { showToast("Your cart is empty."); name = "cart"; }
  if (name === "checkout" && !currentUser() && !guestOk) { askLogin(); return; }
  if (name === "cancelled" && !currentUser()) { acctMode = "login"; name = "account"; }
  if (name !== "account") pendingAdd = null;
  $$(".page").forEach(p => p.classList.toggle("active", p.id === name + "-page"));
  if (name === "home") renderFeatured();
  if (name === "cart") renderCart();
  if (name === "builder") renderBuilder();
  if (name === "account") { renderAccount(); if (SB && sbUser) sbLoadOrders().then(() => { const a = $(".page.active"); if (a && a.id === "account-page") renderAccount(); }); }
  if (name === "cancelled") { renderCancelled(); if (SB && sbUser) sbLoadOrders().then(() => { const a = $(".page.active"); if (a && a.id === "cancelled-page") renderCancelled(); }); }
  if (name === "checkout") renderCheckout();
  window.scrollTo(0, 0);
}

document.addEventListener("click", e => {
  const pl = e.target.closest("[data-page-link]");
  if (pl) { showPage(pl.dataset.pageLink); return; }
  const cl = e.target.closest("[data-category-link]");
  if (cl) openCategory(cl.dataset.categoryLink);
});

// ---------- Account ----------
// Delivery estimate: SAME-DAY delivery.
// After checkout the order is prepared for PROCESSING_HOURS, then it goes out for delivery.
// Keep PROCESSING_HOURS equal to v_processing_hours in the database function auto_advance_orders().
const PROCESSING_HOURS = 2;
const STORE_TZ = "Asia/Manila";
const fmtDate = d => d.toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric", timeZone: STORE_TZ });
const fmtTime = d => d.toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit", timeZone: STORE_TZ });
const dayKey = d => d.toLocaleDateString("en-CA", { timeZone: STORE_TZ });
function etaText(placed, status) {
  const t = new Date(placed);
  if (isNaN(t)) return "";
  const out = new Date(t.getTime() + PROCESSING_HOURS * 3600000);   // when the order goes out for delivery
  if (status === "Out for delivery") return `${fmtDate(out)} (on its way)`;
  const today = dayKey(out) === dayKey(new Date()) ? "Today, " : "";
  return `${today}${fmtDate(out)} (out for delivery by ${fmtTime(out)})`;
}

let acctMode = "login";
const getUsers = () => store.get("zpu_users", []);
const currentUser = () => { if (SB) return sbUser; const em = store.get("zpu_session", null); return getUsers().find(u => u.email === em) || null; };
const getOrders = () => (SB ? sbOrders : store.get("zpu_orders", []));

function renderAccount() {
  const user = currentUser();
  const reg = acctMode === "register";
  $("#account-form").hidden = !!user;
  $("#account-switch").hidden = !!user;
  $("#signout-button").hidden = !user;
  $("#name-field").hidden = !reg || !!user;
  const mf = $("#mobile-field"); if (mf) mf.hidden = !SB || !reg || !!user;
  const af = $("#address-field"); if (af) af.hidden = !SB || !reg || !!user;

  const wrap = $(".account-wrap"); if (wrap) wrap.classList.toggle("wide", !!(SB && user));
  let oh = $("#order-history");
  if (!oh) { oh = document.createElement("div"); oh.id = "order-history"; $("#signout-button").after(oh); }

  if (user) {
    $("#account-title").textContent = "Hi, " + user.name.split(" ")[0];
    $("#account-description").textContent = user.email;
    const mine = getOrders().filter(o => o.email === user.email);
    if (SB) oh.innerHTML = accountTablesHTML(mine);
    else oh.innerHTML = walletHTML() + `<h3 style="margin:22px 0 8px;font-size:14px">Order history</h3>` + (mine.length
      ? mine.map(o => {
        const eta = o.placed ? etaText(o.placed, o.status) : "";
        return `<div style="margin-top:14px">
          <div class="summary-row"><span>${esc(o.ref)}<br><small style="color:var(--muted)">Ordered ${esc(o.date)}${o.status ? " · " + esc(o.status) : ""}</small></span><b>${peso(o.total)}</b></div>
          ${eta ? `<p class="notice" style="margin:8px 0 0">📦 Estimated delivery: <b>${eta}</b></p>` : ""}
          <details class="build-parts"><summary>View items and details</summary>
            ${o.updates && o.updates.length ? `<div class="build-part" style="display:block"><b>Order updates</b>${o.updates.map(u => `<div style="display:flex;justify-content:space-between;gap:12px;margin-top:6px;font-weight:400"><span>${esc(u.status)}${u.note ? " · " + esc(u.note) : ""}</span><span style="color:var(--muted);white-space:nowrap">${esc(u.when)}</span></div>`).join("")}</div>` : ""}
            ${o.items.map(it => `<div class="build-part"><span>${esc(it.name)}${it.qty > 1 ? " ×" + it.qty : ""}</span><b>${peso(it.price * it.qty)}</b></div>`).join("")}
            <div class="build-part"><span>Payment</span><b>${esc(o.payment)}</b></div>
            <div class="build-part"><span>Deliver to</span><b style="white-space:normal;text-align:right">${esc(o.address)}</b></div>
          </details></div>`;
      }).join("")
      : `<p class="notice">No orders yet.</p>`);
  } else {
    oh.innerHTML = "";
    $("#account-title").textContent = reg ? "Create account" : "Sign in";
    $("#account-description").textContent = reg ? "Save your details and order history." : "Access your profile and order history.";
    $("#account-submit").textContent = reg ? "Create account" : "Sign in";
    $("#account-switch").textContent = reg ? "Already have an account? Sign in" : "New customer? Create an account";
  }
}

$("#account-switch").addEventListener("click", () => { acctMode = acctMode === "login" ? "register" : "login"; renderAccount(); });
$("#signout-button").addEventListener("click", () => {
  if (SB) { sbSignOut(); return; }
  store.set("zpu_session", null);
  acctMode = "login";
  renderAccount();
  showToast("Signed out.");
});
$("#account-form").addEventListener("submit", e => {
  e.preventDefault();
  if (SB) { sbAccountSubmit(e.target); return; }
  const f = new FormData(e.target);
  const email = String(f.get("email")).trim().toLowerCase();
  const pw = hashPw(String(f.get("password")));
  const name = String(f.get("name") || "").trim();
  const users = getUsers();

  if (acctMode === "register") {
    if (!name) { showToast("Please enter your full name."); return; }
    if (users.some(u => u.email === email)) { showToast("That email already has an account."); return; }
    users.push({ name, email, pw });
    store.set("zpu_users", users);
    showToast("Account created. Welcome!");
  } else {
    const u = users.find(x => x.email === email);
    if (!u || u.pw !== pw) { showToast("Wrong email or password."); return; }
    showToast("Welcome back, " + u.name.split(" ")[0] + "!");
  }
  store.set("zpu_session", email);
  e.target.reset();
  renderAccount();
  if (afterLogin) { const next = afterLogin; afterLogin = null; showPage(next); }
});

// ---------- Checkout ----------
function renderCheckout() {
  $("#checkout-summary").innerHTML = cart.map(i =>
    `<div class="summary-row"><span>${esc(itemName(i))}${i.quantity > 1 ? " ×" + i.quantity : ""}</span><span>${peso(itemPrice(i) * i.quantity)}</span></div>`).join("")
    + `<div class="summary-row summary-total"><span>Total</span><span>${peso(cartTotal())}</span></div>`
    + `<p class="notice">📦 Same-day delivery: your order is prepared for about ${PROCESSING_HOURS} hours, then goes out for delivery.<br>Estimated delivery: <b>${etaText(new Date())}</b></p>`;
  const u = currentUser(), f = $("#checkout-form");
  if (u) {
    if (!f.name.value) f.name.value = u.name;
    if (!f.email.value) f.email.value = u.email;
  }
}

$("#checkout-form").addEventListener("submit", e => {
  e.preventDefault();
  const f = e.target, d = Object.fromEntries(new FormData(f));
  if (d.payment === "Digital Wallet") d.payment = d.wallet;       // GCash or PayMaya
  else if (d.payment === "Bank Transfer") d.payment = d.bank;     // BDO, BPI, China Bank or RCBC
  else if (d.payment === "Credit Card") d.cardBank = d.ccbank;    // the card's bank: BDO, BPI, RCBC or China Bank
  else if (d.payment === "Debit Card") d.cardBank = d.dcbank;
  if (!cart.length) { showPage("cart"); return; }
  if (!/^(09|\+639)\d{9}$/.test(String(d.phone).replace(/[\s-]/g, ""))) {
    showToast("Enter a valid mobile number, like 09XXXXXXXXX.");
    f.phone.focus();
    return;
  }
  if (SB) { sbCheckout(f, d); return; }

  // Make sure everything is still in stock
  const need = {};
  cart.forEach(i => {
    if (i.build) i.parts.forEach(pt => { need[pt.id] = (need[pt.id] || 0) + pt.qty * i.quantity; });
    else need[i.id] = (need[i.id] || 0) + i.quantity;
  });
  const short = Object.keys(need).find(id => findP(id).stock < need[id]);
  if (short) {
    showToast(`Not enough stock for ${findP(short).name}.`);
    showPage("cart");
    return;
  }
  Object.keys(need).forEach(id => { findP(id).stock -= need[id]; });
  saveStock();

  const ref = "ZPU-" + Date.now().toString(36).toUpperCase();
  const orders = getOrders();
  orders.unshift({
    ref, placed: new Date().toISOString(),
    date: new Date().toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" }),
    name: d.name, email: String(d.email).trim().toLowerCase(), phone: d.phone, address: d.address, payment: d.cardBank ? d.payment + " - " + d.cardBank : d.payment,
    items: cart.map(i => ({ name: itemName(i), qty: i.quantity, price: itemPrice(i) })), total: cartTotal()
  });
  store.set("zpu_orders", orders);

  cart = [];
  guestOk = false;
  saveCart();
  f.reset();
  $("#order-reference").innerHTML = `Order reference: <b>${esc(ref)}</b> · Payment: ${esc(d.cardBank ? d.payment + " - " + d.cardBank : d.payment)}<br>Estimated delivery: <b>${etaText(new Date())}</b>`;
  showPage("success");
});

// ---------- PC Builder ----------
function bldRow(slot) {
  const p = bldProduct(slot.key), q = p ? bldBuild[slot.key].qty : 0, k = slot.key;
  const actions = p
    ? `${slot.max > 1 ? `<div class="bld-qty"><button data-b="dec" data-k="${k}" aria-label="Less">−</button><span>${q}</span><button data-b="inc" data-k="${k}" aria-label="More">+</button></div>` : ""}
       <button class="bld-btn ghost" data-b="pick" data-k="${k}">Change</button>
       <button class="bld-remove" data-b="rm" data-k="${k}" aria-label="Remove">×</button>`
    : `<button class="bld-btn" data-b="pick" data-k="${k}">Choose</button>`;
  return `<div class="bld-row${p ? " filled" : ""}"><div class="bld-ico">${slot.icon}</div>
    <div><div class="bld-label">${slot.label}</div>
      <div class="bld-name${p ? "" : " empty"}">${p ? esc(p.name) : "No " + slot.label.toLowerCase() + " selected"}</div></div>
    <div class="bld-price">${p ? peso(p.price * q) : ""}</div><div class="bld-actions">${actions}</div></div>`;
}

function bldTotal() {
  return BLD_SLOTS.reduce((s, slot) => { const p = bldProduct(slot.key); return s + (p ? p.price * bldBuild[slot.key].qty : 0); }, 0);
}

function renderBuilder() {
  $("#bld-core").innerHTML = BLD_SLOTS.filter(s => s.group === "core").map(bldRow).join("");
  $("#bld-extra").innerHTML = BLD_SLOTS.filter(s => s.group === "extra").map(bldRow).join("");

  const core = BLD_SLOTS.filter(s => s.group === "core");
  const done = core.filter(s => bldProduct(s.key)).length;
  $("#bld-progress-text").textContent = `${done} of ${core.length} chosen`;
  $("#bld-bar").style.width = Math.round(done / core.length * 100) + "%";
  $("#bld-note").textContent = done === core.length
    ? "All core parts chosen. Your build is ready to order."
    : `${core.length - done} core part${core.length - done === 1 ? "" : "s"} still needed before you can add this build to your cart.`;

  $("#bld-list").innerHTML = BLD_SLOTS.filter(s => bldProduct(s.key)).map(s => {
    const p = bldProduct(s.key), q = bldBuild[s.key].qty;
    return `<div class="summary-row"><div class="bld-s-left"><span>${esc(p.name)}${q > 1 ? " ×" + q : ""}</span><small>${s.label}</small></div><b>${peso(p.price * q)}</b></div>`;
  }).join("");
  $("#bld-total").textContent = peso(bldTotal());
  $("#bld-quick-cats").innerHTML = BLD_SLOTS.map(s => `<button class="bld-cat" data-b="pick" data-k="${s.key}">${s.icon} ${s.label}</button>`).join("");
}

function bldSet(key, p) {
  const slot = bldSlot(key), old = bldBuild[key];
  bldBuild[key] = { id: p.id, qty: old ? Math.max(1, Math.min(old.qty, slot.max, p.stock)) : 1 };
  bldSave();
  renderBuilder();
}

$("#builder-page").addEventListener("click", e => {
  const b = e.target.closest("[data-b]");
  if (!b) return;
  const k = b.dataset.k, slot = bldSlot(k), act = b.dataset.b;
  if (act === "pick") bldOpenPicker(k);
  else if (act === "rm") { delete bldBuild[k]; bldSave(); renderBuilder(); }
  else if (act === "inc" || act === "dec") {
    const entry = bldBuild[k], p = bldProduct(k);
    if (!entry) return;
    if (act === "inc") {
      if (entry.qty >= slot.max) { showToast(`You can add up to ${slot.max}.`); return; }
      if (entry.qty >= p.stock) { showToast(`Only ${p.stock} in stock.`); return; }
      entry.qty++;
    } else if (entry.qty > 1) entry.qty--;
    bldSave();
    renderBuilder();
  }
});

$("#bld-clear").addEventListener("click", () => { bldBuild = {}; bldSave(); renderBuilder(); });
$("#bld-add").addEventListener("click", () => {
  if (needSignIn()) return;
  const missing = BLD_SLOTS.filter(s => s.group === "core" && !bldProduct(s.key));
  if (missing.length) { showToast(`Choose all core parts first (${missing.length} left).`); return; }
  const parts = BLD_SLOTS.filter(s => bldProduct(s.key)).map(s => {
    const p = bldProduct(s.key);
    return { id: p.id, name: p.name, price: p.price, qty: bldBuild[s.key].qty };
  });
  cart.push({ id: "b" + Date.now(), build: true, price: bldTotal(), parts, quantity: 1 });
  saveCart();
  showToast("Your build was added to the cart.");
});

// Part picker dialog
const pk = { key: null, q: "", sort: "recommended", brand: "" };

function bldOpenPicker(key) {
  Object.assign(pk, { key, q: "", sort: "recommended", brand: "" });
  $("#bld-picker-search").value = "";
  $("#bld-picker-sort").value = "recommended";
  renderPicker();
  const d = $("#bld-picker");
  if (!d.open) d.showModal();
}

function renderPicker() {
  const slot = bldSlot(pk.key);
  const all = products.filter(p => p.subcategory === slot.sub);
  const brands = [...new Set(all.map(p => p.brand).filter(Boolean))].sort();
  const list = all.filter(p => !pk.brand || p.brand === pk.brand).filter(p => matches(p, pk.q)).sort(sorters[pk.sort]);
  const cur = bldBuild[pk.key] && bldBuild[pk.key].id;

  $("#bld-picker-title").textContent = "Choose " + slot.label.toLowerCase();
  $("#bld-picker-count").textContent = `${list.length} option${list.length === 1 ? "" : "s"}`;
  $("#bld-picker-brands").innerHTML = `<button class="bld-chip${pk.brand ? "" : " on"}" data-brand="">All</button>` +
    brands.map(b => `<button class="bld-chip${pk.brand === b ? " on" : ""}" data-brand="${esc(b)}">${esc(b)}</button>`).join("");
  $("#bld-picker-list").innerHTML = list.length ? list.map(p => `<div class="bld-item${p.id === cur ? " current" : ""}">
      <div><strong>${esc(p.name)}</strong><small>${p.stock ? p.stock + " in stock" : "Out of stock"}</small></div>
      <b>${peso(p.price)}</b>
      <button class="bld-btn${p.id === cur ? " ghost" : ""}" data-pick="${p.id}" ${p.stock ? "" : "disabled"}>${p.id === cur ? "Selected" : "Select"}</button></div>`).join("")
    : `<div class="bld-empty">No matching parts.</div>`;
}

$("#bld-picker-close").addEventListener("click", () => $("#bld-picker").close());
$("#bld-picker-search").addEventListener("input", e => { pk.q = e.target.value; renderPicker(); });
$("#bld-picker-sort").addEventListener("change", e => { pk.sort = e.target.value; renderPicker(); });
$("#bld-picker-brands").addEventListener("click", e => {
  const c = e.target.closest("[data-brand]");
  if (c) { pk.brand = c.dataset.brand; renderPicker(); }
});
$("#bld-picker-list").addEventListener("click", e => {
  const b = e.target.closest("[data-pick]");
  if (!b) return;
  const p = findP(b.dataset.pick);
  bldSet(pk.key, p);
  $("#bld-picker").close();
  showToast(`${p.name} selected.`);
});

// Quick part search
const quickBox = $("#bld-quick-results"), quickInput = $("#bld-quick-input");
function renderQuick() {
  const q = quickInput.value.trim();
  quickBox.replaceChildren();
  if (!q) { quickBox.classList.remove("open"); return; }
  const hits = products.filter(p => slotOf(p) && matches(p, q)).slice(0, 8);
  quickBox.innerHTML = hits.length ? hits.map(p => `<button type="button" class="bld-hit" data-quick="${p.id}" ${p.stock ? "" : "disabled"}>
      <span class="bld-hit-ico">${p.icon}</span><span><strong>${esc(p.name)}</strong><small>${esc(slotOf(p).label)} · ${p.stock ? p.stock + " in stock" : "Out of stock"}</small></span><b>${peso(p.price)}</b></button>`).join("")
    : `<div class="bld-empty">No matching parts.</div>`;
  quickBox.classList.add("open");
}
quickInput.addEventListener("input", renderQuick);
quickInput.addEventListener("focus", renderQuick);
quickBox.addEventListener("click", e => {
  const b = e.target.closest("[data-quick]");
  if (!b) return;
  const p = findP(b.dataset.quick);
  bldSet(slotOf(p).key, p);
  quickInput.value = "";
  quickBox.classList.remove("open");
  showToast(`${p.name} added to your build.`);
});
document.addEventListener("click", e => { if (!e.target.closest(".bld-quick")) quickBox.classList.remove("open"); });

// ---------- Start ----------
saveCart();
renderFeatured();

// ==========================================
// SUPABASE: live catalog, customer accounts and orders (shared with the management portal)
// Nothing below runs unless shared/config.js has your Supabase URL and key.
// ==========================================
let sbUser = null, sbOrders = [], sbReturns = [], sbSig = "", sbWallet = null, sbProfile = null;
const SB_ID = id => Number(String(id).replace(/^p/, ""));
const STATIC_PRODUCTS = SB ? products.slice() : [];

// Products, prices and stock come from the database, so the portal's changes show here
async function sbLoadProducts() {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await SB.from("products").select("id,name,brand,category,subcategory,price,old_price,stock,image").gt("price", 0).order("id").range(from, from + 999);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 1000) break;
  }
  const next = rows.map(r => ({
    id: "p" + r.id, name: noBrand(r.name), brand: "", category: r.category, subcategory: r.subcategory,
    price: Number(r.price), stock: Number(r.stock), old: Number(r.old_price) || 0, icon: SUB_ICON[r.subcategory] || "📦",
    image: r.image || ""   // photo added by the manager (shown instead of the default picture)
  }));
  const sig = JSON.stringify(next.map(p => [p.id, p.name, p.price, p.stock, p.image]));
  if (sig === sbSig) return false;               // nothing changed: do not redraw the page
  sbSig = sig;
  products.splice(0, products.length, ...next);
  cart = cart.filter(i => i && (i.build || findP(i.id)));
  Object.keys(bldBuild).forEach(k => { if (!bldBuild[k] || !findP(bldBuild[k].id)) delete bldBuild[k]; });
  bldSave(); saveCart(); renderFeatured();
  const a = $(".page.active");
  if (a) {
    if (a.id === "catalog-page") renderCatalog();
    else if (a.id === "cart-page") renderCart();
    else if (a.id === "builder-page") renderBuilder();
    else if (a.id === "checkout-page") renderCheckout();
  }
  return true;
}

// Customer accounts (Supabase Auth)
async function sbSetUser(u) {
  if (!u || (sbUser && sbUser.id !== u.id)) { sbResetCart(); saveCart(); }   // another account (or nobody): never keep the previous cart
  sbUser = u ? { id: u.id, email: String(u.email || "").toLowerCase(), name: (u.user_metadata && u.user_metadata.full_name) || String(u.email || "").split("@")[0] } : null;
  if (sbUser) { await sbLoadProfile(); await sbLoadCart(); await sbLoadOrders(); await sbLoadWallet(); } else {
    sbOrders = []; sbReturns = []; sbWallet = null; sbProfile = null; sbShowBalances();
    saveCart();                                                      // signed out: no cart is shown
    const c = $(".page.active"); if (c && c.id === "cart-page") renderCart();
  }
  const a = $(".page.active");
  if (a && a.id === "account-page") renderAccount();
}
async function sbLoadOrders() {
  if (!sbUser) return;
  try { await SB.rpc("auto_advance_orders"); } catch (e) { /* the database moves orders to Processing / Out for delivery by date */ }
  const { data, error } = await SB.from("orders").select("*").eq("user_id", sbUser.id).order("ts", { ascending: false });
  if (error) return;
  // the history of each order's status changes (kept in its own table)
  const ups = {};
  if (data.length) {
    const u = await SB.from("order_updates").select("order_no,status,note,ts").in("order_no", data.map(o => o.no)).order("ts", { ascending: true });
    (u.data || []).forEach(x => { (ups[x.order_no] = ups[x.order_no] || []).push({ ts: Number(x.ts), status: x.status, note: x.note || "", when: new Date(Number(x.ts)).toLocaleString("en-PH", { month: "short", day: "numeric" }) }); });
  }
  sbOrders = data.map(o => {
    const d = new Date(Number(o.ts));
    return {
      updates: ups[o.no] || [],
      no: o.no, ref: o.ref, placed: d.toISOString(), date: d.toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" }),
      name: o.customer, email: sbUser.email, phone: o.phone, address: o.address, payment: o.pay, status: o.status, total: Number(o.total),
      items: (o.items || []).map(i => ({ name: noBrand(i.name), qty: i.q, price: Number(i.price), pid: i.pid, parts: i.parts }))
    };
  });
  try {   // this account's return requests (the database only lets a customer see their own)
    const r = await SB.from("order_returns").select("*, order_items(name)").order("id", { ascending: false });
    sbReturns = r.error ? [] : (r.data || []);
  } catch (e) { sbReturns = []; }
}
async function sbAccountSubmit(form) {
  const f = new FormData(form), email = String(f.get("email")).trim().toLowerCase(), password = String(f.get("password")), name = String(f.get("name") || "").trim();
  if (acctMode === "register") {
    if (!name) return showToast("Please enter your full name.");
    const mobile = String(f.get("mobile") || "").replace(/[\s-]/g, "");
    if (!/^09\d{9}$/.test(mobile)) return showToast("Enter your 11-digit mobile number that starts with 09.");
    const address = String(f.get("address") || "").replace(/\s+/g, " ").trim();
    if (address.length < 10) return showToast("Enter your complete location: house number, street, barangay and city.");
    if (password.length < 6) return showToast("Password must be at least 6 characters.");
    const free = await SB.rpc("mobile_available", { p_mobile: mobile });      // one mobile number per account
    if (free.error) return showToast(free.error.message);
    if (free.data === false) return showToast("That mobile number is already used by another account.");
    const { data, error } = await SB.auth.signUp({ email, password, options: { data: { full_name: name, mobile, address } } });
    if (error) return showToast(error.message);
    if (data.user && data.user.identities && !data.user.identities.length) return showToast("That email already has an account.");
    if (!data.session) { showToast("Check your email to confirm your account, then sign in."); acctMode = "login"; renderAccount(); return; }
    showToast("Account created. Welcome!");
  } else {
    const { data, error } = await SB.auth.signInWithPassword({ email, password });
    if (error) return showToast(/confirm/i.test(error.message) ? "Your email is not confirmed yet. Please open the confirmation email we sent you." : /invalid/i.test(error.message) ? "Wrong email or password." : error.message);
    showToast("Welcome back, " + (((data.user.user_metadata && data.user.user_metadata.full_name) || email.split("@")[0]).split(" ")[0]) + "!");
  }
  form.reset();
  const { data: { session } } = await SB.auth.getSession();
  await sbSetUser(session && session.user);
  if (pendingAdd) { const pid = pendingAdd; pendingAdd = null; addToCart(pid); }
  if (afterLogin) { const next = afterLogin; afterLogin = null; showPage(next); } else renderAccount();
}
async function sbSignOut() {
  await sbSaveCartNow();                                   // the account keeps its cart for next time
  await SB.auth.signOut();
  sbUser = null; sbOrders = []; sbReturns = []; sbWallet = null; sbProfile = null; acctMode = "login";
  sbResetCart();
  guestOk = false; afterLogin = null; bldBuild = {}; bldSave(); saveCart();   // a signed-out browser keeps no cart or build
  renderAccount(); showToast("Signed out.");
}

// Checkout: the database checks stock, takes it off and creates the order in one step (the portal sees it right away)
async function sbCheckout(f, d) {
  if (!sbUser) { showToast("Please sign in or create an account to check out."); askLogin(); return; }
  let bank = null, account = null, pin = null;
  if (PAY_WALLETS.includes(d.payment) || PAY_BANKS.includes(d.payment) || PAY_CARDS.includes(d.payment)) {     // pay from the account's balance, after a confirmation
    await sbLoadWallet();
    const c = await sbConfirmPayment(d);
    if (!c) return;
    bank = c.bank; account = c.account; pin = c.pin;
  }
  const btn = f.querySelector('[type="submit"]'); if (btn) btn.disabled = true;
  const items = cart.map(i => i.build
    ? { name: "Custom PC Build", qty: i.quantity, parts: i.parts.map(pt => ({ pid: SB_ID(pt.id), qty: pt.qty })) }
    : { pid: SB_ID(i.id), qty: i.quantity });
  const { data, error } = await SB.rpc("place_order", {
    p_name: d.name, p_email: String(d.email || (sbUser && sbUser.email) || "").trim().toLowerCase(), p_phone: d.phone, p_address: d.address, p_payment: d.payment, p_items: items, p_bank: bank, p_account: account, p_pin: pin
  });
  if (btn) btn.disabled = false;
  if (error) {
    const m = error.message || "Could not place your order. Please try again.";
    showToast(m);
    if (/stock/i.test(m)) { try { await sbLoadProducts(); } catch (e) { /* ignore */ } showPage("cart"); }
    return;
  }
  cart = []; guestOk = false; saveCart(); f.reset();
  const paid = /\(Paid\)/.test(data.pay || "");
  $("#order-reference").innerHTML = `Order reference: <b>${esc(data.ref)}</b> · Payment: ${esc(data.pay || d.payment)}${paid ? `<br>Paid: <b>${peso(data.total)}</b>` : ""}<br>Estimated delivery: <b>${etaText(new Date())}</b>`;
  showPage("success");
  sbLoadProducts().catch(() => {});
  if (sbUser) {
    sbLoadProfile().then(() => sbLoadWallet());
    sbLoadOrders();
  }
}

// ---------- Practice balances and payment confirmation (Digital Wallet, Bank Transfer, Credit Card and Debit Card) ----------
const PAY_WALLETS = ["GCash", "PayMaya"];
const PAY_BANKS = ["BDO", "BPI", "China Bank", "RCBC"];
const PAY_CARDS = ["Credit Card", "Debit Card"];
const PAY_CARD_BANKS = ["BDO", "BPI", "RCBC", "China Bank"];   // the bank of a credit or debit card
async function sbLoadWallet() {
  if (!sbUser) { sbWallet = null; sbShowBalances(); return; }
  const { data } = await SB.from("wallets").select("gcash_balance,bank_balance,credit_balance,debit_balance").eq("user_id", sbUser.id).maybeSingle();
  sbWallet = data ? { gcash: Number(data.gcash_balance), bank: Number(data.bank_balance), credit: Number(data.credit_balance), debit: Number(data.debit_balance) } : null;
  sbShowBalances();
  const a = $(".page.active");
  if (a && a.id === "account-page") renderAccount();
}
function sbShowBalances() { /* balances and account numbers are never shown to customers */ }
function walletHTML() { return ""; }
async function sbLoadProfile() {
  if (!sbUser) { sbProfile = null; return; }
  const { data } = await SB.from("payment_accounts").select("mobile,bank_name,bank_account,address").eq("user_id", sbUser.id).maybeSingle();
  sbProfile = data ? { mobile: data.mobile || "", bankName: data.bank_name || "", bankAccount: data.bank_account || "", address: data.address || "" } : null;
}
// One mobile number per account: once the account has one, the checkout field is filled in and locked
function sbLockMobile() {
  const f = $("#checkout-form"); if (!f || !f.phone) return;
  const m = sbProfile && sbProfile.mobile;
  if (m) { f.phone.value = m; f.phone.readOnly = true; } else f.phone.readOnly = false;
}
// The location given at registration is the delivery address: filled in and locked at checkout (the database also enforces it)
function sbLockAddress() {
  const f = $("#checkout-form"); if (!f || !f.address) return;
  if (!$("#locked-field-style")) {
    const st = document.createElement("style"); st.id = "locked-field-style";
    st.textContent = "#checkout-form input[readonly],#checkout-form textarea[readonly]{background:#e3e9ef;cursor:not-allowed}";
    document.head.append(st);
  }
  let note = $("#address-lock-note");
  if (!note) {
    note = document.createElement("small"); note.id = "address-lock-note"; note.style.color = "var(--muted)";
    note.textContent = "🔒 This is the location you registered with. Orders are delivered here.";
    f.address.after(note);
  }
  const a = sbProfile && sbProfile.address;
  if (a) { f.address.value = a; f.address.readOnly = true; f.address.dataset.locked = "1"; note.hidden = false; }
  else {
    if (f.address.dataset.locked) { f.address.value = ""; delete f.address.dataset.locked; }   // another account signed in or out: clear the old address
    f.address.readOnly = false; note.hidden = true;
  }
}
// ---------- Saved cart: each account keeps its own cart in Supabase ----------
let sbCartTimer = null;
const mergeCarts = (a, b) => {
  const out = a.map(i => ({ ...i }));
  b.forEach(i => {
    const same = !i.build && out.find(x => !x.build && x.id === i.id);
    if (same) same.quantity = (same.quantity || 0) + (i.quantity || 0); else out.push({ ...i });
  });
  return out;
};
let sbCartReady = false, sbCartUserId = null, sbCartLoading = null;   // the cart is only saved after this account's saved cart has been loaded
function sbQueueCartSave() {
  if (!SB || !sbUser || !sbCartReady) return;
  store.set("zpu_cart_owner", sbUser.id);
  clearTimeout(sbCartTimer);
  sbCartTimer = setTimeout(sbSaveCartNow, 500);
}
async function sbSaveCartNow() {
  clearTimeout(sbCartTimer);
  if (!SB || !sbUser || !sbCartReady) return;
  try { await SB.from("carts").upsert({ user_id: sbUser.id, items: cart, updated_at: new Date().toISOString() }); } catch (e) { /* the cart still works on this device */ }
}
async function sbLoadCart() {
  if (!sbUser) return;
  const id = sbUser.id;
  if (sbCartUserId === id || sbCartLoading === id) return;            // already loaded (or loading) for this account
  sbCartLoading = id;
  try {
    const { data, error } = await SB.from("carts").select("items").eq("user_id", id).maybeSingle();
    if (error) throw error;
    if (!sbUser || sbUser.id !== id) return;                          // signed out or switched while loading
    const saved = Array.isArray(data && data.items) ? data.items : [];
    cart = mergeCarts(saved, cart);                                   // anything added while loading joins the saved cart
    if (products.length) cart = cart.filter(i => i && (i.build || findP(i.id)));
    sbCartUserId = id; sbCartReady = true;
    store.set("zpu_cart_owner", id);
    saveCart();
  } catch (e) { /* tries again at the next sign-in event */ }
  finally { if (sbCartLoading === id) sbCartLoading = null; }
  const a = $(".page.active");
  if (a && a.id === "cart-page") renderCart();
}
function sbResetCart() { clearTimeout(sbCartTimer); sbCartReady = false; sbCartUserId = null; sbCartLoading = null; cart = []; store.set("zpu_cart_owner", null); }
// The signed-in Account page: payment accounts, order history and order updates, each in its own table
const statusClass = s => (s === "Completed" || s === "Refunded" ? "done" : s === "Cancelled" || s === "Rejected" ? "cancel" : s === "Out for delivery" || s === "Approved" || s === "Received" ? "way" : "");
const pill = s => `<span class="acct-pill ${statusClass(s)}">${esc(s || "")}</span>`;
// What kind of part an item is (its subcategory, e.g. "Power Supplies"), so customers are never confused about what they bought
const subOf = pid => { const p = pid != null ? findP("p" + pid) : null; return p ? p.subcategory : ""; };
const itemSub = it => it.parts && it.parts.length ? it.parts.length + (it.parts.length === 1 ? " part" : " parts") : subOf(it.pid);
const subTag = s => s ? `<span class="sub-tag">${esc(s)}</span>` : "";
document.head.insertAdjacentHTML("beforeend", `<style>.sub-tag{display:inline-block;margin:2px 0 0 6px;padding:1px 9px;border-radius:999px;background:#d3e6ea;color:var(--teal);font-size:11px;font-weight:700;white-space:nowrap;vertical-align:middle}</style>`);
// Once every item of an order has a return (not rejected), the order stops offering "Return item": the return continues under Returns & refunds
const returnedNote = o => { if (!SB || !o.no) return ""; const rs = sbReturns.filter(r => r.order_no === o.no && r.status !== "Rejected"); if (!rs.length || rs.reduce((n, r) => n + r.qty, 0) < o.items.reduce((n, it) => n + it.qty, 0)) return ""; return rs.some(r => r.status === "Requested") ? "Return requested" : rs.some(r => r.status === "Approved" || r.status === "Received") ? "Return approved" : "Returned"; };
// One table of orders. Open orders get an Action column with the Cancel button (only while the order is still Pending).
function ordersTable(list, withAction) {
  const head = `<tr><th>Order</th><th>Date</th><th>Items</th><th>Payment</th><th class="r">Total</th><th>Status</th>${withAction ? "<th>Action</th>" : ""}</tr>`;
  const rows = list.map(o => {
    const open = o.status !== "Completed" && o.status !== "Cancelled", eta = o.placed && open ? etaText(o.placed, o.status) : "";
    const canCancel = o.status === "Pending" || o.status === "Processing";
    const act = withAction ? `<td>${SB && o.no && canCancel ? `<button type="button" class="cancel-order" data-cancel="${o.no}" data-ref="${esc(o.ref)}">Cancel order</button>`
      : SB && o.no && o.status === "Out for delivery" ? `<button type="button" class="received-order" data-received="${o.no}" data-ref="${esc(o.ref)}">Order received</button><span class="acct-small">Tap when your package arrives</span>`
      : SB && o.no && o.status === "Completed" ? (returnedNote(o) ? `<span class="acct-small" style="margin:0"><b>${returnedNote(o)}</b></span><span class="acct-small">See Returns &amp; refunds below</span>` : `<button type="button" class="return-order" data-return="${o.no}" data-ref="${esc(o.ref)}">Return item</button><span class="acct-small">Delivered</span>`)
      : `<span class="acct-small" style="margin:0">${o.status === "Completed" ? "Delivered" : ""}</span>`}</td>` : "";
    return `<tr><td><b>${esc(o.ref)}</b></td><td>${esc(o.date)}${eta ? `<span class="acct-small">Est. delivery ${esc(eta)}</span>` : ""}</td>
      <td>${o.items.map(it => `${esc(it.name)}${it.qty > 1 ? " ×" + it.qty : ""}${subTag(itemSub(it))}`).join("<br>")}<span class="acct-small">Deliver to: ${esc(o.address)}</span></td>
      <td>${esc(o.payment)}</td><td class="r"><b>${peso(o.total)}</b></td><td>${pill(o.status)}</td>${act}</tr>`;
  }).join("");
  return `<div class="acct-table-wrap"><table class="acct-table">${head}${rows}</table></div>`;
}
// Action column of Returns & refunds: the customer confirms the refund money arrived
function refundAction(r) {
  if (r.money_received_ts) return `<span class="acct-small" style="margin:0">✓ Money received</span>`;
  if (r.status === "Refunded") return `<button type="button" class="money-received" data-money="${r.id}">Money received</button><span class="acct-small">Tap once the refund arrives</span>`;
  if (r.status === "Approved" || r.status === "Received") return `<span class="acct-small" style="margin:0">Waiting for refund</span>`;
  return "—";
}
function accountTablesHTML(mine) {
  // a cancelled order leaves Order history and is kept on its own Cancelled orders page
  const active = mine.filter(o => o.status !== "Cancelled"), cancelled = mine.filter(o => o.status === "Cancelled");
  const orders = `<div class="acct-section"><h3>Order history</h3>` + (active.length ? ordersTable(active, true) : `<p class="notice">${mine.length ? "No active orders." : "No orders yet."}</p>`) + `</div>`
    + `<div class="acct-link"><button type="button" class="soft-button" data-page-link="cancelled">Cancelled orders (${cancelled.length}) →</button></div>`;
  const refOf = no => (sbOrders.find(o => o.no === no) || {}).ref || "ZPU-" + no;
  const returns = !SB ? "" : `<div class="acct-section"><h3>Returns &amp; refunds</h3>` + (sbReturns.length
    ? `<div class="acct-table-wrap"><table class="acct-table"><tr><th>Order</th><th>Item</th><th>Reason</th><th>Date</th><th>Status</th><th class="r">Refund</th><th>Action</th></tr>${sbReturns.map(r =>
        `<tr><td><b>${esc(refOf(r.order_no))}</b></td><td>${esc(noBrand(r.order_items && r.order_items.name) || "Item")} ×${r.qty}${subTag(subOf(r.product_id))}</td><td>${esc(r.reason || "")}${r.note ? `<span class="acct-small">Shop note: ${esc(r.note)}</span>` : ""}</td>
        <td style="white-space:nowrap">${esc(new Date(Number(r.requested_ts)).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" }))}</td><td>${pill(r.status)}</td>
        <td class="r">${r.status === "Refunded" ? `<b>${peso(r.refund_amount)}</b>` : "—"}</td><td>${refundAction(r)}</td></tr>`).join("")}</table></div>`
    : `<p class="notice">No return requests yet. Delivered orders have a "Return item" button.</p>`) + `</div>`;
  const ups = [];
  mine.forEach(o => (o.updates || []).forEach(u => ups.push({ ref: o.ref, ...u })));
  ups.sort((a, b) => b.ts - a.ts);
  const updates = `<div class="acct-section"><h3>Order updates</h3>` + (ups.length
    ? `<div class="acct-table-wrap"><table class="acct-table"><tr><th>Order</th><th>Update</th><th>Details</th><th>Date</th></tr>${ups.map(u =>
        `<tr><td><b>${esc(u.ref)}</b></td><td>${pill(u.status)}</td><td>${esc(u.note || "")}</td><td style="white-space:nowrap">${esc(u.when)}</td></tr>`).join("")}</table></div>`
    : `<p class="notice">No updates yet.</p>`) + `</div>`;
  return orders + returns + updates;
}
// The Cancelled orders page: every order this account cancelled
function renderCancelled() {
  const user = currentUser(), box = $("#cancelled-content");
  if (!box) return;
  const mine = user ? getOrders().filter(o => o.email === user.email && o.status === "Cancelled") : [];
  $("#cancelled-eyebrow").textContent = `${mine.length} ORDER${mine.length === 1 ? "" : "S"}`;
  box.innerHTML = mine.length
    ? `<p class="notice" style="margin:0 0 14px">Orders you cancel are kept here. Payments made online are returned to your account.</p>` + ordersTable(mine, false)
    : `<div class="empty-cart soft-panel"><div class="empty-icon">📦</div><h2>No cancelled orders</h2><p>Orders you cancel will be kept here.</p><button class="primary-button" data-page-link="account">Back to account</button></div>`;
}
// Does this account already have a payment PIN? (If not, the first payment creates it.)
async function sbHasPin() {
  try { const { data, error } = await SB.rpc("has_payment_pin"); return error ? true : !!data; } catch (e) { return true; }
}
// Shows the payment form and waits for the customer to confirm. Resolves to { bank, account, pin } or null if cancelled.
//   GCash / PayMaya:      the number is locked to the account's mobile number, the customer only types a PIN
//   Bank Transfer:        any account number (4 to 10 digits) and any PIN (4 to 6 digits)
//   Credit / Debit Card:  the customer chooses the card's bank, then types any card number (4 to 10 digits) and any PIN (4 to 6 digits)
function sbConfirmPayment(d) {
  return new Promise(resolve => {
    const name = d.payment, isW = PAY_WALLETS.includes(name), isC = PAY_CARDS.includes(name), total = cartTotal(), known = !!sbWallet;
    let cbank = PAY_CARD_BANKS.includes(d.cardBank) ? d.cardBank : PAY_CARD_BANKS[0];
    const enough = !known || (isW ? sbWallet.gcash : isC ? (name === "Credit Card" ? sbWallet.credit : sbWallet.debit) : sbWallet.bank) >= total;
    const phoneDigits = String(d.phone || "").replace(/\D/g, "");
    let pin = "";
    let acct = isW ? ((sbProfile && sbProfile.mobile) || phoneDigits) : "";
    const old = $("#pay-dialog"); if (old) old.remove();
    const dlg = document.createElement("dialog");
    dlg.id = "pay-dialog";
    document.body.append(dlg);
    let done = false;
    const mask = n => (n.length > 4 ? "•••• " + n.slice(-4) : n);
    const selStyle = "width:100%;padding:14px;border:1px solid #c6d1da;border-radius:11px;background:#eef2f5;outline:none";

    // Step 1: the payment form
    const stepForm = () => {
      dlg.innerHTML = `<h2 style="font-size:20px;margin-bottom:6px">Pay with ${esc(name)}</h2>
        ${isC ? `<div class="form-field" style="margin:12px 0"><label>Choose your bank</label>
          <select id="pay-bank" style="${selStyle}">${PAY_CARD_BANKS.map(b => `<option value="${esc(b)}" ${b === cbank ? "selected" : ""}>${esc(b)}</option>`).join("")}</select></div>` : ""}
        <div class="form-field" style="margin:12px 0"><label>${isW ? esc(name) + " number" : isC ? "Card number" : "Bank account number"}</label>
          <input id="pay-acct" inputmode="numeric" autocomplete="off" ${isW ? "" : 'maxlength="10"'} ${isW ? "readonly" : ""} placeholder="${isW ? "09XX XXX XXXX" : isC ? "Card number" : "Account number"}" value="${esc(acct)}">
          ${isW ? `<small style="color:var(--muted)">This is the mobile number registered to your account.</small>` : ""}</div>
        <div class="form-field" style="margin:12px 0"><label>PIN</label>
          <input id="pay-pin" type="password" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="Enter your PIN"></div>
        <p class="notice" id="pay-err" style="color:#c62828;margin:6px 0 0"></p>
        <div style="display:flex;gap:10px;margin-top:20px">
          <button type="button" class="soft-button" id="pay-cancel" style="flex:1">Cancel</button>
          <button type="button" class="primary-button" id="pay-next" style="flex:1">Continue</button>
        </div>`;
      dlg.querySelector("#pay-cancel").onclick = () => dlg.close();
      dlg.querySelector("#pay-next").onclick = () => {
        const err = dlg.querySelector("#pay-err");
        const n = isW ? acct : String(dlg.querySelector("#pay-acct").value || "").replace(/[\s-]/g, "");
        const ok = isW ? /^09\d{9}$/.test(n) : /^\d{4,10}$/.test(n);
        if (!ok) { err.textContent = isW ? "Enter an 11-digit mobile number that starts with 09." : (isC ? "Enter your card number (4 to 10 digits)." : "Enter your account number (4 to 10 digits)."); return; }
        const p = String(dlg.querySelector("#pay-pin").value || "");
        if (!/^\d{4,6}$/.test(p)) { err.textContent = "Enter your PIN (4 to 6 digits)."; return; }
        if (isC) cbank = dlg.querySelector("#pay-bank").value;
        acct = n; pin = p;
        stepConfirm();
      };
    };

    // Step 2: review and confirm
    const stepConfirm = () => {
      dlg.innerHTML = `<h2 style="font-size:20px;margin-bottom:6px">Confirm ${esc(name)} payment</h2>
        <p class="notice" style="margin:0 0 14px">Please review before you pay.</p>
        <div class="summary-row"><span>Pay to</span><b>ZPU Computers PH</b></div>
        <div class="summary-row"><span>${isW ? "Digital wallet" : isC ? "Card" : "Bank"}</span><b>${esc(isC ? name + " - " + cbank : name)}</b></div>
        <div class="summary-row"><span>${isW ? "Wallet number" : isC ? "Card number" : "Account number"}</span><b>${esc(isW ? acct : mask(acct))}</b></div>
        <div class="summary-row summary-total"><span>Amount to pay</span><span>${peso(total)}</span></div>
        ${enough ? "" : `<p class="notice" style="color:#c62828">This account does not have enough funds for this order. Go back and choose another payment method.</p>`}
        <div style="display:flex;gap:10px;margin-top:20px">
          <button type="button" class="soft-button" id="pay-back" style="flex:1">Back</button>
          <button type="button" class="primary-button" id="pay-ok" style="flex:1" ${enough ? "" : "disabled"}>Confirm payment</button>
        </div>`;
      dlg.querySelector("#pay-back").onclick = stepForm;
      dlg.querySelector("#pay-ok").onclick = () => { done = true; resolve({ bank: isW ? null : (isC ? cbank : name), account: acct, pin }); dlg.close(); };
    };

    dlg.addEventListener("close", () => { if (!done) resolve(null); dlg.remove(); });
    stepForm();
    dlg.showModal();
  });
}
document.head.insertAdjacentHTML("beforeend", "<style>.pay-hint{margin-left:auto;color:var(--muted);font-size:12px}.account-wrap.wide{max-width:980px}.acct-section{margin-top:28px}.acct-section h3{font-size:16px;margin-bottom:10px}.acct-table-wrap{overflow-x:auto;border-radius:16px;background:var(--bg);box-shadow:var(--soft);padding:4px 16px}.acct-table{width:100%;border-collapse:collapse;font-size:13px}.acct-table th{text-align:left;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);padding:13px 10px;border-bottom:1px solid #cbd4dc}.acct-table td{padding:14px 10px;border-bottom:1px solid #cbd4dc;vertical-align:top}.acct-table tr:last-child td{border-bottom:0}.acct-table .r{text-align:right}.acct-small{display:block;color:var(--muted);font-size:11px;margin-top:3px;font-weight:400}.acct-pill{display:inline-block;padding:4px 11px;border-radius:99px;font-size:11px;font-weight:700;background:#d3e6ea;color:var(--teal);white-space:nowrap}.acct-pill.done{background:#d3ecdd;color:#0a7d4f}.acct-pill.cancel{background:#f4d9d9;color:#c62828}.acct-pill.way{background:#dbe3f7;color:#1d4ed8}</style>");
function syncPaySub() {   // Digital Wallet, Bank Transfer, Credit Card and Debit Card reveal their own options
  const f = $("#checkout-form"), m = f.payment && f.payment.value;
  $("#sub-wallet").hidden = m !== "Digital Wallet";
  $("#sub-bank").hidden = m !== "Bank Transfer";
  $("#sub-credit").hidden = m !== "Credit Card";
  $("#sub-debit").hidden = m !== "Debit Card";
}
$("#checkout-form").addEventListener("change", syncPaySub);
$("#checkout-form").addEventListener("reset", () => setTimeout(syncPaySub));
renderCheckout = (orig => () => { orig(); sbShowBalances(); sbLockMobile(); sbLockAddress(); syncPaySub(); })(renderCheckout);
saveCart = (orig => () => { orig(); sbQueueCartSave(); })(saveCart);

if (SB) {
  products.length = 0;                           // the live catalog replaces the built-in sample catalog
  sbLoadProducts().catch(() => { products.splice(0, 0, ...STATIC_PRODUCTS); renderFeatured(); showToast("Could not reach the store server. Showing the sample catalog."); });
  setInterval(() => { if (!document.hidden) sbLoadProducts().catch(() => {}); }, 45000);
  SB.auth.getSession().then(({ data }) => sbSetUser(data.session && data.session.user));
  SB.auth.onAuthStateChange((ev, session) => { if (ev === "SIGNED_IN" || ev === "SIGNED_OUT") setTimeout(() => sbSetUser(session && session.user), 0); });
}
// ---------- Customer cancels their own order (only while it is still Pending) ----------
document.head.insertAdjacentHTML("beforeend", "<style>.cancel-order{display:block;margin:8px 0 0;padding:6px 12px;border-radius:10px;border:1px solid #e7b4b4;background:transparent;color:#c62828;font-weight:700;font-size:12px;cursor:pointer}.cancel-order:hover{background:#fde6e6}.cancel-order:disabled{opacity:.6;cursor:default}</style>");
document.addEventListener("click", e => {
  const b = e.target.closest(".cancel-order");
  if (b) sbCancelOrder(Number(b.dataset.cancel), b.dataset.ref);
});
document.head.insertAdjacentHTML("beforeend", "<style>.received-order,.money-received{display:block;padding:7px 14px;border-radius:10px;border:0;background:var(--teal);color:#fff;font-weight:700;font-size:12px;cursor:pointer}.received-order:disabled,.money-received:disabled{opacity:.6;cursor:default}</style>");
document.addEventListener("click", e => {
  const b = e.target.closest(".received-order");
  if (b) sbReceiveOrder(Number(b.dataset.received), b.dataset.ref);
});
// The customer confirms the package arrived: the order becomes Completed
async function sbReceiveOrder(no, ref) {
  const old = $("#received-dialog"); if (old) old.remove();
  const dlg = document.createElement("dialog");
  dlg.id = "received-dialog";
  document.body.append(dlg);
  dlg.innerHTML = `<h2 style="font-size:20px;margin-bottom:6px">Did you receive order ${esc(ref)}?</h2>
    <p class="notice" style="margin:0 0 14px">Only confirm once the package is in your hands.</p>
    <div style="display:flex;gap:10px;margin-top:20px">
      <button type="button" class="soft-button" id="rc-no" style="flex:1">Not yet</button>
      <button type="button" class="primary-button" id="rc-yes" style="flex:1">Yes, received</button>
    </div>`;
  dlg.addEventListener("close", () => dlg.remove());
  dlg.querySelector("#rc-no").onclick = () => dlg.close();
  dlg.querySelector("#rc-yes").onclick = async () => {
    const yes = dlg.querySelector("#rc-yes"); yes.disabled = true; yes.textContent = "Saving...";
    const { error } = await SB.rpc("confirm_order_received", { p_no: no });
    dlg.close();
    if (error) return showToast(error.message);
    showToast("Thank you! Your order is now completed.");
    await sbLoadOrders(); renderAccount();
  };
  dlg.showModal();
}
document.head.insertAdjacentHTML("beforeend", "<style>.return-order{display:block;padding:7px 14px;border-radius:10px;border:1px solid var(--teal);background:transparent;color:var(--teal);font-weight:700;font-size:12px;cursor:pointer}.return-order:hover{background:#d3e6ea}.rt-field{margin-top:12px}.rt-field label{display:block;font-size:12px;font-weight:700;margin-bottom:6px}.rt-field select,.rt-field input,.rt-field textarea{width:100%;padding:12px;border:1px solid #c6d1da;border-radius:11px;background:#eef2f5;outline:none;font:inherit;color:inherit}.rt-field select:focus,.rt-field input:focus,.rt-field textarea:focus{border-color:var(--teal)}.rt-err{color:#c62828;font-size:12px;min-height:16px;margin-top:8px}.rt-field input:disabled{background:#dde3e8;color:#4d5b69;-webkit-text-fill-color:#4d5b69;opacity:1;cursor:not-allowed;font-weight:600}.rt-hint{margin:6px 0 0;font-size:11.5px;color:var(--muted)}</style>");
document.addEventListener("click", e => {
  const b = e.target.closest(".return-order");
  if (b) sbRequestReturn(Number(b.dataset.return), b.dataset.ref);
});
// Ask to return an item from a delivered order
async function sbRequestReturn(no, ref) {
  const { data, error } = await SB.from("order_items").select("id,name,qty,unit_price,product_id").eq("order_no", no).order("line_no", { ascending: true });
  if (error || !data || !data.length) return showToast(error ? error.message : "We could not load the items of this order.");
  const taken = id => sbReturns.filter(r => r.order_item_id === id && r.status !== "Rejected").reduce((n, r) => n + r.qty, 0);
  const items = data.map(i => ({ ...i, left: i.qty - taken(i.id) })).filter(i => i.left > 0);
  if (!items.length) return showToast("Every item in this order already has a return request.");
  // The payment method chosen at checkout (shown locked in the dialog)
  let payUsed = (sbOrders.find(x => x.no === no) || {}).payment;
  if (!payUsed) { const po = await SB.from("orders").select("pay").eq("no", no).maybeSingle(); payUsed = po.data && po.data.pay; }
  payUsed = payUsed || "Not available";
  const payPaid = /\(Paid\)/.test(payUsed);
  const old = $("#return-dialog"); if (old) old.remove();
  const dlg = document.createElement("dialog");
  dlg.id = "return-dialog";
  document.body.append(dlg);
  dlg.innerHTML = `<h2 style="font-size:20px;margin-bottom:6px">Return an item from ${esc(ref)}</h2>
    <p class="notice" style="margin:0">The shop reviews every request. If it is approved, you send the item back and your refund is processed.</p>
    <div class="rt-field"><label for="rt-item">Item</label><select id="rt-item">${items.map(i => `<option value="${i.id}">${esc(noBrand(i.name))}${subOf(i.product_id) ? " — " + esc(subOf(i.product_id)) : ""}${i.left > 1 ? ` (up to ${i.left})` : ""}</option>`).join("")}</select></div>
    <div class="rt-field"><label for="rt-qty">Quantity to return</label><input id="rt-qty" type="number" min="1" value="1"></div>
    <div class="rt-field"><label for="rt-pay">Payment method used</label><input id="rt-pay" type="text" value="${esc(payUsed)}" disabled aria-readonly="true"><p class="rt-hint">🔒 Taken from your checkout. ${payPaid ? "If approved, your refund is returned to this payment method." : "The shop will arrange your refund if the return is approved."}</p></div>
    <div class="rt-field"><label for="rt-reason">Why are you returning it?</label><textarea id="rt-reason" rows="3" placeholder="For example: it arrived damaged or does not work"></textarea></div>
    <p class="rt-err" id="rt-err"></p>
    <div style="display:flex;gap:10px;margin-top:14px">
      <button type="button" class="soft-button" id="rt-no" style="flex:1">Close</button>
      <button type="button" class="primary-button" id="rt-yes" style="flex:1">Send request</button>
    </div>`;
  const sel = dlg.querySelector("#rt-item"), qty = dlg.querySelector("#rt-qty");
  const sync = () => { const it = items.find(i => String(i.id) === sel.value); qty.max = it.left; if (Number(qty.value) > it.left) qty.value = it.left; };
  sel.onchange = sync; sync();
  dlg.addEventListener("close", () => dlg.remove());
  dlg.querySelector("#rt-no").onclick = () => dlg.close();
  dlg.querySelector("#rt-yes").onclick = async () => {
    const err = dlg.querySelector("#rt-err"), reason = dlg.querySelector("#rt-reason").value.trim(), n = Number(qty.value);
    err.textContent = "";
    if (!(n >= 1)) return err.textContent = "Enter how many to return.";
    if (!reason) return err.textContent = "Please tell us why you are returning this item.";
    const yes = dlg.querySelector("#rt-yes"); yes.disabled = true; yes.textContent = "Sending...";
    const res = await SB.rpc("request_return", { p_item_id: Number(sel.value), p_qty: n, p_reason: reason });
    if (res.error) { yes.disabled = false; yes.textContent = "Send request"; return err.textContent = res.error.message; }
    dlg.close();
    showToast("Return request sent. We will review it soon.");
    await sbLoadOrders(); renderAccount();
  };
  dlg.showModal();
}
document.addEventListener("click", async e => {
  const b = e.target.closest(".money-received");
  if (!b) return;
  b.disabled = true; b.textContent = "Saving...";
  const { error } = await SB.rpc("confirm_refund_received", { p_id: Number(b.dataset.money) });
  if (error) { b.disabled = false; b.textContent = "Money received"; return showToast(error.message); }
  showToast("Thank you! Your refund is confirmed.");
  await sbLoadOrders(); renderAccount();
});

async function sbCancelOrder(no, ref) {
  const o = sbOrders.find(x => x.no === no);
  if (!o) return;
  const paid = /\(Paid\)/.test(o.payment || "");
  const old = $("#cancel-dialog"); if (old) old.remove();
  const dlg = document.createElement("dialog");
  dlg.id = "cancel-dialog";
  document.body.append(dlg);
  dlg.innerHTML = `<h2 style="font-size:20px;margin-bottom:6px">Cancel order ${esc(ref)}?</h2>
    <p class="notice" style="margin:0 0 14px">${paid ? "Your payment will be returned to your account. " : ""}This cannot be undone.</p>
    <div style="display:flex;gap:10px;margin-top:20px">
      <button type="button" class="soft-button" id="cx-keep" style="flex:1">Keep order</button>
      <button type="button" class="primary-button" id="cx-yes" style="flex:1;background:#c62828">Yes, cancel</button>
    </div>`;
  dlg.addEventListener("close", () => dlg.remove());
  dlg.querySelector("#cx-keep").onclick = () => dlg.close();
  dlg.querySelector("#cx-yes").onclick = async () => {
    const yes = dlg.querySelector("#cx-yes"); yes.disabled = true; yes.textContent = "Cancelling...";
    const { data, error } = await SB.rpc("cancel_my_order", { p_no: no });
    dlg.close();
    if (error) return showToast(error.message);
    showToast(data && data.refunded ? "Order cancelled and moved to Cancelled orders. Your payment was returned." : "Order cancelled and moved to Cancelled orders.");
    await sbLoadOrders(); await sbLoadWallet(); renderAccount(); renderCancelled();
  };
  dlg.showModal();
}

// Keep order status fresh: every minute, re-check open orders so "Processing" turns into
// "Out for delivery" on its own once the processing time has passed.
setInterval(async () => {
  if (!SB || !sbUser || document.hidden) return;
  if (!sbOrders.some(o => o.status === "Pending" || o.status === "Processing")) return;
  await sbLoadOrders();
  const a = $(".page.active");
  if (a && a.id === "account-page") renderAccount();
}, 60000);