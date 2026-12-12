// ===== product-art.js =====
// ==========================================
// PRODUCT PICTURES
// Load this right AFTER core.js.
// Every product gets its own picture: a drawing of the part in the brand's colour,
// with the brand and model written under it. If you add real photos to the images
// folder, they show instead (see USE_PHOTO_FILES below).
// ==========================================
(() => {
  // PHOTOS: use this for one product at a time:  "Exact product name": "images/file.jpg"
  const PHOTOS = {
    // "ZQORIX Vision VZ-560": "images/zqorix-vz-560.jpg",
  };


  const PHOTO_FOLDER = "images/";
  const PHOTO_EXT = "jpg";

  const N = "#142b45", T = "#00879b", L = "#c9d3dc", W = "#f3f6f8", M = "#8fa1b3", D = "#2c4560", G = "#d9a441";
  const svg = body => `<svg viewBox="0 0 120 120" width="112" height="112" fill="none" stroke="${N}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const fan = (x, y, r, fill = W) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>` +
    `<path stroke-width="2" d="M${x} ${y - r * .8}Q${x + r * .6} ${y - r * .4} ${x} ${y}M${x + r * .8} ${y}Q${x + r * .4} ${y + r * .6} ${x} ${y}M${x} ${y + r * .8}Q${x - r * .6} ${y + r * .4} ${x} ${y}M${x - r * .8} ${y}Q${x - r * .4} ${y - r * .6} ${x} ${y}"/>` +
    `<circle cx="${x}" cy="${y}" r="${Math.max(2, r * .2)}" fill="${T}"/>`;

  const pins = [36, 48, 60, 72, 84].map(v => `M${v} 16v14M${v} 90v14M16 ${v}h14M90 ${v}h14`).join("");
  const keys = [0, 1, 2].map(r => [0, 1, 2, 3, 4, 5, 6, 7].map(c =>
    `<rect x="${18 + c * 11}" y="${42 + r * 11}" width="8" height="8" rx="2" fill="${W}" stroke-width="1.5"/>`).join("")).join("") +
    `<rect x="32" y="75" width="56" height="8" rx="2" fill="${W}" stroke-width="1.5"/>`;

  const ART = {
    "Processors": svg(`<path d="${pins}" stroke="${M}"/><rect x="30" y="30" width="60" height="60" rx="8" fill="${L}"/><rect x="43" y="43" width="34" height="34" rx="4" fill="${T}"/><path d="M50 60h20M60 50v20" stroke="${W}" stroke-width="2"/>`),
    "Motherboards": svg(`<rect x="14" y="14" width="92" height="92" rx="8" fill="${D}"/><rect x="26" y="26" width="30" height="30" rx="3" fill="${L}"/><path d="M72 24v36M80 24v36M88 24v36M96 24v36" stroke="${T}" stroke-width="5"/><rect x="26" y="70" width="64" height="8" rx="2" fill="${L}"/><rect x="26" y="86" width="40" height="6" rx="2" fill="${M}"/><circle cx="88" cy="88" r="6" fill="${M}"/><circle cx="100" cy="72" r="4" fill="${M}"/>`),
    "Memory": svg(`<rect x="8" y="36" width="104" height="38" rx="4" fill="${T}"/><rect x="16" y="45" width="16" height="20" rx="2" fill="${N}"/><rect x="38" y="45" width="16" height="20" rx="2" fill="${N}"/><rect x="60" y="45" width="16" height="20" rx="2" fill="${N}"/><rect x="82" y="45" width="16" height="20" rx="2" fill="${N}"/><rect x="8" y="74" width="104" height="9" fill="${G}"/><path d="M58 74v9"/>`),
    "Graphics Cards": svg(`<rect x="8" y="28" width="104" height="52" rx="6" fill="${L}"/>${fan(36, 54, 19)}${fan(82, 54, 19)}<rect x="14" y="80" width="42" height="8" rx="1" fill="${G}"/><path d="M108 36v36" stroke="${T}" stroke-width="4"/>`),
    "Storage": svg(`<rect x="22" y="12" width="76" height="96" rx="8" fill="${L}"/><rect x="32" y="26" width="56" height="38" rx="4" fill="${T}"/><path d="M40 38h40M40 49h26" stroke="${W}"/><rect x="38" y="80" width="44" height="14" rx="2" fill="${M}"/><path d="M47 80v14M56 80v14M65 80v14M74 80v14" stroke-width="2"/>`),
    "Power Supplies": svg(`<rect x="12" y="26" width="96" height="68" rx="8" fill="${L}"/>${fan(48, 60, 24)}<path d="M84 42h14M84 52h14M84 62h14M84 72h14M84 82h14"/><path d="M108 60h8" stroke="${T}" stroke-width="5"/>`),
    "Cases": svg(`<rect x="30" y="10" width="60" height="100" rx="8" fill="${L}"/><rect x="38" y="20" width="44" height="56" rx="4" fill="${D}"/>${fan(60, 48, 16)}<circle cx="60" cy="92" r="5" fill="${T}"/><path d="M44 102h32"/>`),
    "CPU Coolers": svg(`<path d="M44 22v-12M60 22v-12M76 22v-12" stroke="${M}" stroke-width="4"/><rect x="26" y="22" width="68" height="80" rx="6" fill="${L}"/><path d="M26 34h68M26 90h68" stroke-width="2"/>${fan(60, 62, 24)}`),
    "Monitors": svg(`<rect x="10" y="16" width="100" height="64" rx="6" fill="${D}"/><rect x="17" y="23" width="86" height="50" rx="2" fill="${T}"/><path d="M28 66l16-24" stroke="${W}" stroke-width="2"/><path d="M60 80v16M40 102h40"/>`),
    "Keyboards": svg(`<rect x="8" y="34" width="104" height="56" rx="8" fill="${L}"/>${keys}`),
    "Mice": svg(`<path d="M60 12c-18 0-28 12-28 30v34c0 18 12 30 28 30s28-12 28-30V42c0-18-10-30-28-30z" fill="${L}"/><path d="M60 12v36M32 50h56"/><rect x="55" y="22" width="10" height="18" rx="5" fill="${T}"/>`),
    "Headsets": svg(`<path d="M24 66V56a36 36 0 0 1 72 0v10" stroke-width="5"/><rect x="12" y="62" width="22" height="36" rx="9" fill="${T}"/><rect x="86" y="62" width="22" height="36" rx="9" fill="${T}"/><path d="M23 98c0 10 10 14 26 14"/><circle cx="53" cy="112" r="4" fill="${N}"/>`),
    "Mouse Pads": svg(`<rect x="8" y="26" width="104" height="68" rx="10" fill="${D}"/><rect x="15" y="33" width="90" height="54" rx="6" stroke="${T}" stroke-dasharray="4 4"/><rect x="51" y="46" width="18" height="28" rx="9" fill="${L}"/>`),
    "Webcams": svg(`<circle cx="60" cy="46" r="34" fill="${L}"/><circle cx="60" cy="46" r="21" fill="${D}"/><circle cx="60" cy="46" r="9" fill="${T}"/><circle cx="54" cy="40" r="3" fill="${W}" stroke="none"/><path d="M60 80v16"/><rect x="38" y="96" width="44" height="12" rx="5" fill="${M}"/>`),
    "Desktop PCs": svg(`<rect x="6" y="24" width="70" height="46" rx="5" fill="${D}"/><rect x="12" y="30" width="58" height="34" rx="2" fill="${T}"/><path d="M41 70v14M26 90h30"/><rect x="84" y="20" width="28" height="72" rx="5" fill="${L}"/><circle cx="98" cy="78" r="4" fill="${T}"/><path d="M90 34h16M90 43h16"/>`),
    "Gaming PCs": svg(`<rect x="30" y="10" width="60" height="100" rx="8" fill="${D}"/><rect x="38" y="20" width="44" height="64" rx="4" fill="${N}"/><circle cx="60" cy="38" r="11" stroke="#e52f4b"/><circle cx="60" cy="66" r="11" stroke="${T}"/><path d="M42 98h36" stroke="${T}" stroke-width="4"/>`),
    "Laptops": svg(`<rect x="22" y="22" width="76" height="52" rx="5" fill="${D}"/><rect x="28" y="28" width="64" height="40" rx="2" fill="${T}"/><path d="M10 82h100l-8 14H18z" fill="${L}"/><path d="M52 88h16"/>`),
    "Bundles": svg(`<rect x="6" y="48" width="78" height="42" rx="6" fill="${L}"/><path d="M15 60h60M15 70h60M15 80h40" stroke="${W}" stroke-width="4"/><rect x="90" y="44" width="24" height="46" rx="12" fill="${T}"/><path d="M90 62h24"/>`),
    "Cables": svg(`<rect x="6" y="24" width="22" height="16" rx="3" fill="${L}"/><rect x="92" y="80" width="22" height="16" rx="3" fill="${L}"/><path d="M28 32h22c24 0 20 56 42 56" stroke="${T}" stroke-width="5"/><path d="M10 30h10M96 86h10" stroke-width="2"/>`),
    "Adapters and Hubs": svg(`<rect x="14" y="46" width="92" height="38" rx="8" fill="${L}"/><rect x="24" y="58" width="12" height="12" rx="2" fill="${D}"/><rect x="44" y="58" width="12" height="12" rx="2" fill="${D}"/><rect x="64" y="58" width="12" height="12" rx="2" fill="${D}"/><rect x="84" y="58" width="12" height="12" rx="2" fill="${D}"/><path d="M60 46V28" stroke-width="5"/><rect x="48" y="12" width="24" height="16" rx="3" fill="${T}"/>`)
  };

  const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const brandHue = b => [...b].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

  // A picture made for this exact product: part drawing in the brand colour + brand and model name
  function productSVG(p) {
    const hue = brandHue(p.subcategory), acc = `hsl(${hue} 62% 36%)`, soft = `hsl(${hue} 45% 91%)`;
    const art = (ART[p.subcategory] || "").split(T).join(acc);
    const model = clip(p.name.startsWith(p.brand) ? p.name.slice(p.brand.length).trim() : p.name, 26);
    return `<svg class="pimg-svg" viewBox="0 0 240 152" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(p.name)}">
      <circle cx="120" cy="76" r="64" fill="${soft}"/>
      <g transform="translate(60 12) scale(1.08)">${art}</g>
    </svg>`;
  }

  // Real photos from Wikimedia Commons (needs internet), one search per category/subcategory.
  // Results whose file name mentions a brand are skipped, so the photos are generic and unbranded.
  const SEARCH = {
    "Processors": "CPU processor chip",
    "Motherboards": "computer motherboard",
    "Memory": "DDR4 RAM module",
    "Graphics Cards": "graphics card GPU",
    "Storage": "SSD solid state drive",
    "Power Supplies": "ATX power supply unit",
    "Cases": "computer case tower",
    "CPU Coolers": "CPU cooler heatsink fan",
    "Monitors": "computer monitor LCD",
    "Keyboards": "computer keyboard",
    "Mice": "computer mouse",
    "Headsets": "headset headphones microphone",
    "Mouse Pads": "mousepad",
    "Webcams": "webcam",
    "Desktop PCs": "desktop computer",
    "Gaming PCs": "gaming computer tower",
    "Laptops": "laptop computer",
    "Bundles": "computer keyboard mouse set",
    "Cables": "USB cable",
    "Adapters and Hubs": "USB hub adapter"
  };
  const BRANDS = /intel|amd|ryzen|nvidia|geforce|radeon|asus|msi|gigabyte|corsair|logitech|razer|samsung|kingston|seagate|western ?digital|wd[_ -]|crucial|dell|hp[_ -]|lenovo|acer|apple|macbook|thinkpad|nzxt|cooler ?master|noctua|steelseries|hyperx|lg[_ -]|benq|aoc|viewsonic|sony|microsoft|anker|ugreen|belkin|g\.?skill|evga|zotac|sapphire|thermaltake|be ?quiet|seasonic|logo|advert|poster/i;
  const cache = {};
  try { Object.assign(cache, JSON.parse(localStorage.getItem("pphotos2") || "{}")); } catch (e) {}
  const pending = {};
  const wiki = f => encodeURIComponent(f.replace(/ /g, "_"));

  function findPhoto(sub) {
    if (cache[sub]) return Promise.resolve(cache[sub]);
    if (pending[sub]) return pending[sub];
    const q = SEARCH[sub] || sub;
    const url = "https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=30" +
      "&gsrsearch=" + encodeURIComponent(q + " filetype:bitmap") + "&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=1200";
    return pending[sub] = fetch(url).then(r => r.json()).then(j => {
      const pages = Object.values((j.query && j.query.pages) || {});
      const ok = pages
        .filter(pg => pg.imageinfo && /jpe?g/.test(pg.imageinfo[0].mime) && pg.imageinfo[0].width >= 800 && pg.imageinfo[0].height >= 600 && !BRANDS.test(pg.title))
        .sort((x, y) => x.index - y.index)[0];
      if (!ok) return null;
      const hit = { src: ok.imageinfo[0].thumburl || ok.imageinfo[0].url, page: ok.imageinfo[0].descriptionurl };
      cache[sub] = hit;
      try { localStorage.setItem("pphotos2", JSON.stringify(cache)); } catch (e) {}
      return hit;
    }).catch(() => null);
  }

  // Fill in any photo that is waiting (cards and pop-up). If nothing is found, the drawing stays.
  function hydrate(root = document) {
    root.querySelectorAll("img.pphoto[data-sub]:not([data-done])").forEach(img => {
      img.dataset.done = "1";
      findPhoto(img.dataset.sub).then(hit => {
        if (!hit) return img.remove();
        img.onerror = () => img.remove();
        img.src = hit.src;
        document.querySelectorAll(`.pcredit[data-sub="${img.dataset.sub}"] a`).forEach(a => a.href = hit.page);
      });
    });
  }
  new MutationObserver(() => hydrate()).observe(document.body, { childList: true, subtree: true });

  const artOf = p => {
    const own = PHOTOS[p.name];
    const img = own
      ? `<img class="pphoto" src="${esc(own)}" alt="${esc(p.name)}" loading="lazy" onerror="this.remove()">`
      : `<img class="pphoto" data-sub="${esc(p.subcategory)}" alt="${esc(p.subcategory)}" loading="lazy">`;
    return productSVG(p) + img;
  };

  // Swap the emoji on every product card
  const _card = cardHTML;
  cardHTML = p => _card(p).replace(/<span class="product-emoji">[^<]*<\/span>/, () => `<span class="product-emoji">${artOf(p)}</span>`);

  // Same picture in the details pop-up
  const _open = openDetails;
  openDetails = id => {
    _open(id);
    const p = findP(id), box = $(".dialog-product-image");
    if (p && box) {
      box.innerHTML = artOf(p);
      if (!PHOTOS[p.name]) box.insertAdjacentHTML("afterend", `<small class="pcredit" data-sub="${esc(p.subcategory)}"><a href="https://commons.wikimedia.org/" target="_blank" rel="noopener">Photo: Wikimedia Commons (author and licence)</a></small>`);
      hydrate();
    }
  };

  // Layout for the pictures
  const st = document.createElement("style");
  st.textContent = `
    .product-emoji { position: absolute; inset: 0; display: block; }
    .product-emoji > svg { width: 100%; height: 100%; display: block; }
    .dialog-product-image > svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
    .pphoto { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; background: #fff; filter: contrast(1.1) saturate(1.15) brightness(1.04) drop-shadow(0 0 0 transparent); image-rendering: -webkit-optimize-contrast; }
    .pcredit { display: block; margin-top: 6px; font-size: 10px; } .pcredit a { color: var(--muted); }
    .dialog-product-image { position: relative; overflow: hidden; height: 280px; }
    .product-card:hover .product-image .product-emoji { transform: scale(1.05); }`;
  document.head.append(st);

  hydrate();
  renderFeatured();
})();