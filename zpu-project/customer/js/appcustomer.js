// ===== animations (interactive layer) =====
// ==========================================
// INTERACTIVE LAYER (animations, card tilt, ripples, fly-to-cart, builder lab)
// ==========================================
(() => {
  "use strict";

  // ---------- Styles ----------
  const css = `
  .rv{opacity:0;transform:translateY(24px);transition:opacity .6s ease,transform .6s ease}
  .rv.in{opacity:1;transform:none}
  .tilting{transition:transform .08s linear!important;
    transform:perspective(900px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg)) translateY(-6px)!important}

  .primary-button,.add-button,.buy-button,.bld-btn,.details-button,.soft-button{position:relative;overflow:hidden}
  .rip-wave{position:absolute;border-radius:50%;background:rgba(255,255,255,.45);transform:scale(0);
    animation:ripw .55s ease-out;pointer-events:none}
  .soft-button .rip-wave,.details-button .rip-wave,.bld-btn.ghost .rip-wave{background:rgba(0,135,155,.22)}
  @keyframes ripw{to{transform:scale(1);opacity:0}}

  .fly{position:fixed;z-index:200;font-size:28px;pointer-events:none;
    transition:transform .75s cubic-bezier(.5,-.25,.7,1),opacity .75s ease}
  .bump{animation:bump .45s ease}
  @keyframes bump{40%{transform:scale(1.2)}}

  #to-top{position:fixed;left:25px;bottom:25px;width:46px;height:46px;border-radius:50%;
    background:var(--navy);color:#fff;font-size:20px;box-shadow:var(--shadow);z-index:90;
    opacity:0;transform:translateY(15px);pointer-events:none;transition:.3s}
  #to-top.show{opacity:1;transform:none;pointer-events:auto}

  .suggest{display:none;position:absolute;left:0;right:0;top:calc(100% + 10px);padding:8px;z-index:40;
    border-radius:18px;background:var(--panel);box-shadow:0 18px 40px #53627355}
  .suggest.open{display:block}

  .lab{display:grid;grid-template-columns:1.15fr 1fr;gap:22px;margin-bottom:30px}
  .lab-card{padding:22px}
  .lab h3{font-size:16px;margin-bottom:14px}
  .rig{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:10px}
  .rig-tile{border-radius:16px;background:#d8e1e8;padding:10px 6px;min-height:88px;display:flex;
    flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center;
    color:var(--muted);font-size:10px;font-weight:600;transition:.25s}
  .rig-tile:hover{transform:translateY(-3px)}
  .rig-tile .ic{font-size:26px;filter:grayscale(1);opacity:.45;transition:.25s}
  .rig-tile b{display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:9px}
  .rig-tile.on{background:linear-gradient(135deg,#d3f3f6,#eefcfd);color:var(--navy);
    box-shadow:0 0 0 2px var(--teal),0 8px 22px #00879b44}
  .rig-tile.on .ic{filter:none;opacity:1;animation:pop .4s ease}
  @keyframes pop{50%{transform:scale(1.35)}}

  .presets{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}
  .lab input[type=range]{width:100%;accent-color:var(--teal);margin:8px 0 12px}
  .meter{margin:12px 0}
  .meter-top{display:flex;justify-content:space-between;font-size:12px;font-weight:700;margin-bottom:6px}
  .meter-bar{height:9px;border-radius:9px;background:#cbd4dc;overflow:hidden}
  .meter-bar i{display:block;height:100%;width:0;border-radius:9px;
    transition:width .6s cubic-bezier(.2,.8,.2,1);background:linear-gradient(90deg,#007e95,#00a9b6)}
  .meter-bar i.warn{background:linear-gradient(90deg,#f0a020,#f5c050)}
  .meter-bar i.bad{background:linear-gradient(90deg,#d52e45,#ef6b7d)}
  .alerts{display:grid;gap:8px;margin-top:14px}
  .alert{padding:10px 12px;border-radius:12px;font-size:12px;line-height:1.5}
  .alert.ok{background:#d7f5e9;color:#00835d}
  .alert.warn{background:#fff1d6;color:#9a6200}
  .alert.bad{background:#ffe0e0;color:#d52e45}
  .alert.info{background:#d8e1e8;color:#52667d}
  @media(max-width:900px){.lab{grid-template-columns:1fr}}
  `;
  const style = document.createElement("style");
  style.textContent = css;
  document.head.append(style);

  // ---------- Small helpers ----------
  const cartCount = () => cart.reduce((n, i) => n + i.quantity, 0);
  const lastValue = {};

  function countUp(el, to, key) {
    if (!el) return;
    const from = lastValue[key] || 0;
    lastValue[key] = to;
    if (from === to) { el.textContent = peso(to); return; }
    const start = performance.now(), dur = 550;
    const tick = now => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = peso(Math.round(from + (to - from) * eased));
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // ---------- Scroll reveal ----------
  const REVEAL = ".category-card,.product-card,.section-heading,.filters,.bld-head,.lab-card";
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target;
      el.classList.add("in");
      io.unobserve(el);
      setTimeout(() => {
        el.classList.remove("rv", "in");
        el.style.transitionDelay = "";
      }, 900);
    });
  }, { threshold: 0.08 });

  function reveal() {
    document.querySelectorAll(REVEAL).forEach((el, i) => {
      if (el.dataset.rv) return;
      el.dataset.rv = "1";
      el.classList.add("rv");
      el.style.transitionDelay = (i % 6) * 60 + "ms";
      io.observe(el);
    });
  }

  let revealQueued = false;
  new MutationObserver(() => {
    if (revealQueued) return;
    revealQueued = true;
    requestAnimationFrame(() => { revealQueued = false; reveal(); });
  }).observe($("main"), { childList: true, subtree: true });

  // ---------- 3D card tilt ----------
  let tiltEl = null;
  function resetTilt() {
    if (!tiltEl) return;
    tiltEl.classList.remove("tilting");
    tiltEl.style.removeProperty("--rx");
    tiltEl.style.removeProperty("--ry");
    tiltEl = null;
  }

  document.addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse") return;
    const card = e.target.closest ? e.target.closest(".product-card,.category-card") : null;
    if (tiltEl && tiltEl !== card) resetTilt();
    if (!card) return;
    tiltEl = card;
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    card.style.setProperty("--ry", (x * 10).toFixed(2) + "deg");
    card.style.setProperty("--rx", (-y * 10).toFixed(2) + "deg");
    card.classList.add("tilting");
  });
  document.addEventListener("mouseleave", resetTilt);

  // ---------- Button ripple ----------
  document.addEventListener("click", e => {
    const b = e.target.closest(".primary-button,.add-button,.buy-button,.bld-btn,.details-button,.soft-button");
    if (!b || b.disabled) return;
    const r = b.getBoundingClientRect();
    const s = Math.max(r.width, r.height) * 2;
    const w = document.createElement("span");
    w.className = "rip-wave";
    w.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
    b.append(w);
    setTimeout(() => w.remove(), 600);
  });

  // ---------- Fly to cart ----------
  let lastPoint = { x: innerWidth / 2, y: innerHeight / 2 };
  document.addEventListener("pointerdown", e => { lastPoint = { x: e.clientX, y: e.clientY }; }, true);

  function fly(icon) {
    const target = document.querySelector('header [data-page-link="cart"]');
    if (!target) return;
    const t = target.getBoundingClientRect();
    const el = document.createElement("div");
    el.className = "fly";
    el.textContent = icon;
    el.style.left = lastPoint.x - 14 + "px";
    el.style.top = lastPoint.y - 14 + "px";
    document.body.append(el);

    requestAnimationFrame(() => {
      el.style.transform =
        `translate(${t.left + t.width / 2 - lastPoint.x}px,${t.top + t.height / 2 - lastPoint.y}px) scale(.3)`;
      el.style.opacity = ".4";
    });

    setTimeout(() => {
      el.remove();
      target.classList.remove("bump");
      void target.offsetWidth;
      target.classList.add("bump");
    }, 760);
  }

  const _addToCart = addToCart;
  addToCart = function (id) {
    const before = cartCount();
    _addToCart(id);
    if (cartCount() > before) {
      const p = products.find(x => x.id === id);
      fly(p ? p.icon : "🛒");
    }
  };

  // ---------- Back to top + "/" shortcut ----------
  const top = document.createElement("button");
  top.id = "to-top";
  top.setAttribute("aria-label", "Back to top");
  top.textContent = "↑";
  top.onclick = () => window.scrollTo({ top: 0, behavior: "smooth" });
  document.body.append(top);
  addEventListener("scroll", () => top.classList.toggle("show", scrollY > 700), { passive: true });

  document.addEventListener("keydown", e => {
    if (e.key !== "/" || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    const page = document.querySelector(".page.active");
    const map = { "home-page": "#hero-search-input", "catalog-page": "#catalog-search-input", "builder-page": "#bld-quick-input" };
    const target = page && map[page.id] && $(map[page.id]);
    if (target) { e.preventDefault(); target.focus(); }
  });

  // ---------- Home search suggestions ----------
  (function initSuggest() {
    const form = $("#hero-search"), input = $("#hero-search-input");
    form.style.position = "relative";
    const box = document.createElement("div");
    box.className = "suggest";
    form.append(box);

    const render = () => {
      const terms = input.value.toLowerCase().split(/\s+/).filter(Boolean);
      box.replaceChildren();
      if (!terms.length) { box.classList.remove("open"); return; }

      const all = products.filter(p =>
        terms.every(t => `${p.name} ${p.brand} ${p.subcategory}`.toLowerCase().includes(t)));
      const hits = all.slice(0, 6);

      if (!hits.length) {
        const none = document.createElement("div");
        none.className = "bld-empty";
        none.textContent = "No matching products.";
        box.append(none);
      }

      hits.forEach(p => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "bld-hit";
        b.innerHTML = `<span class="bld-hit-ico">${p.icon}</span><span><strong></strong><small></small></span><b></b>`;
        b.querySelector("strong").textContent = p.name;
        b.querySelector("small").textContent = `${p.subcategory} · ${p.stock ? p.stock + " in stock" : "Out of stock"}`;
        b.querySelector("b").textContent = peso(p.price);
        b.onclick = () => { box.classList.remove("open"); openCategory(p.category, p.name); };
        box.append(b);
      });

      if (all.length > hits.length) {
        const more = document.createElement("button");
        more.type = "button";
        more.className = "bld-more";
        more.textContent = `See all ${all.length} results →`;
        more.onclick = () => { box.classList.remove("open"); openCategory(hits[0].category, input.value.trim()); };
        box.append(more);
      }
      box.classList.add("open");
    };

    input.addEventListener("input", render);
    input.addEventListener("focus", render);
    form.addEventListener("submit", () => box.classList.remove("open"));
    document.addEventListener("click", e => { if (!form.contains(e.target)) box.classList.remove("open"); });
  })();

  // ==========================================
  // BUILDER LAB: rig view, presets, budget, analysis
  // ==========================================
  const inStock = slot =>
    products.filter(p => p.subcategory === slot.sub && p.stock > 0).sort((a, b) => a.price - b.price);
  const pickAt = (list, t) =>
    list.length ? list[Math.round(Math.max(0, Math.min(1, t)) * (list.length - 1))] : null;

  const cpuN = p => { const m = /\b[A-Z]{1,2}(\d{1,2})-\d+/.exec(p.name); return m ? +m[1] : 5; };
  const gpuScore = p => { const g = products.filter(x => x.subcategory === "Graphics Cards").map(x => x.price), lo = Math.min(...g), hi = Math.max(...g); return hi > lo ? (p.price - lo) / (hi - lo) : 0; };
  const watts = p => { const m = /(\d+)W/.exec(p.name); return m ? +m[1] : 0; };
  const gbOf = p => { const m = /(\d+)GB/.exec(p.name); return m ? +m[1] : 0; };
  const ddrOf = name => { const m = /DDR(4|5)/.exec(name); return m ? m[1] : null; };

  // Chipset -> memory type (Z790 accepts either in this catalog)
  function mbDdr(name) {
    const m = / (A320|A520|B450|B550|X570|B650|X670|Z790|Z890)/.exec(name);
    if (!m) return null;
    if (["A320", "A520", "B450", "B550", "X570"].includes(m[1])) return "4";
    if (["B650", "X670", "Z890"].includes(m[1])) return "5";
    return null;
  }

  const estWatts = (cpu, gpu, sticks, drives) =>
    Math.round(60 + (cpu ? 45 + cpuN(cpu) * 8 : 0) + (gpu ? 60 + gpuScore(gpu) * 320 : 0) + drives * 6 + sticks * 4);

  function applyBuild(map) {
    bldBuild = {};
    Object.entries(map).forEach(([key, v]) => {
      if (!v || !v.p) return;
      bldBuild[key] = { id: v.p.id, qty: Math.max(1, Math.min(v.qty || 1, bldSlot(key).max, v.p.stock)) };
    });
    bldSave();
    renderBuilder();
  }

  function planBuild(pct, ramQty = 1, extras = {}) {
    const pools = {};
    BLD_SLOTS.forEach(s => { pools[s.key] = inStock(s); });
    const at = (k, t) => pickAt(pools[k], t);
    const out = {};

    out.cpu = { p: at("cpu", pct.cpu) };
    out.mobo = { p: at("mobo", pct.mobo) };

    const dd = out.mobo.p ? mbDdr(out.mobo.p.name) : null;
    const ramPool = dd ? pools.ram.filter(p => ddrOf(p.name) === dd) : pools.ram;
    out.ram = { p: pickAt(ramPool, pct.ram), qty: ramQty };

    out.gpu = { p: at("gpu", pct.gpu) };
    out.storage = { p: at("storage", pct.storage) };
    out.case = { p: at("case", pct.case) };
    out.cooler = { p: at("cooler", pct.cooler) };

    // Power supply: pick by tier, then upgrade if it can't handle the build
    let psu = at("psu", pct.psu);
    const need = estWatts(out.cpu.p, out.gpu.p, ramQty, 1) * 1.4;
    if (!psu || watts(psu) < need) {
      psu = pools.psu.find(p => watts(p) >= need) || pools.psu[pools.psu.length - 1];
    }
    out.psu = { p: psu };

    Object.entries(extras).forEach(([k, t]) => { out[k] = { p: at(k, t) }; });
    return out;
  }

  const planTotal = plan =>
    Object.values(plan).reduce((s, v) => s + (v.p ? v.p.price * (v.qty || 1) : 0), 0);

  const PRESETS = [
    { label: "💼 Office", ram: 1, focus: ["storage", "ram", "cpu", "monitor"],
      pct: { cpu: .15, mobo: .2, ram: .25, gpu: .03, storage: .3, psu: .2, case: .2, cooler: .1 },
      extras: { monitor: .2, keyboard: .1, mouse: .1 } },
    { label: "🎮 Gaming", ram: 2, focus: ["gpu", "cpu", "ram", "storage", "monitor"],
      pct: { cpu: .55, mobo: .55, ram: .6, gpu: .7, storage: .6, psu: .6, case: .5, cooler: .5 },
      extras: { monitor: .55, keyboard: .5, mouse: .5, headset: .4, pad: .3 } },
    { label: "🎬 Creator", ram: 2, focus: ["cpu", "ram", "storage", "gpu", "monitor"],
      pct: { cpu: .85, mobo: .75, ram: .9, gpu: .6, storage: .85, psu: .7, case: .6, cooler: .7 },
      extras: { monitor: .7, keyboard: .4, mouse: .4, webcam: .4 } }
  ];
  let activePreset = null;

  // A preset keeps its character (Gaming favours the graphics card, Creator the processor and memory),
  // but its quality level is scaled until the whole build fits the chosen budget.
  function planPreset(pr, budget) {
    const keys = Object.keys(pr.pct), exKeys = Object.keys(pr.extras || {});
    const build = (s, bump = {}, withExtras = true) => {
      const pct = {}, extras = {};
      keys.forEach(k => { pct[k] = Math.min(1, pr.pct[k] * s + (bump[k] || 0)); });
      if (withExtras) exKeys.forEach(k => { extras[k] = Math.min(1, pr.extras[k] * s + (bump[k] || 0)); });
      return planBuild(pct, pr.ram, extras);
    };
    const withExtras = planTotal(build(0, {}, true)) <= budget;   // very tight budget: the PC parts only, no screen or accessories
    let lo = 0, hi = 3, bump = {};
    if (planTotal(build(0, {}, withExtras)) <= budget) {
      for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (planTotal(build(mid, {}, withExtras)) <= budget) lo = mid; else hi = mid; }
      // spend what is left on the parts this kind of build cares about most
      pr.focus.forEach(k => {
        for (let n = 0; n < 20; n++) {
          const next = { ...bump, [k]: (bump[k] || 0) + .05 };
          if (planTotal(build(lo, next, withExtras)) > budget) break;
          bump = next;
        }
      });
    }
    return build(lo, bump, withExtras);
  }

  function autoBudget(budget) {
    const uni = t => ({ cpu: t, mobo: t, ram: t, gpu: t, storage: t, psu: t, case: t, cooler: t });
    let lo = 0, hi = 1;
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) / 2;
      if (planTotal(planBuild(uni(mid))) <= budget) lo = mid; else hi = mid;
    }
    const plan = planBuild(uni(lo));
    const total = planTotal(plan);
    applyBuild(plan);
    showToast(total > budget
      ? `Budget is below the cheapest build (${peso(total)}).`
      : `Built for ${peso(total)} with ${peso(budget - total)} to spare.`);
  }

  function labEnsure() {
    if ($("#bld-lab")) return;
    const lab = document.createElement("div");
    lab.className = "lab";
    lab.id = "bld-lab";
    lab.innerHTML = `
      <div class="lab-card soft-panel">
        <h3>🧩 Your rig</h3>
        <div class="rig" id="lab-rig"></div>
      </div>
      <div class="lab-card soft-panel">
        <h3>⚡ Quick start</h3>
        <div class="presets" id="lab-presets"></div>
        <div class="meter-top"><span>Auto-build for my budget</span><span id="lab-budget-val"></span></div>
        <input type="range" id="lab-budget" min="20000" max="250000" step="5000" value="80000">
        <button class="primary-button full-button" id="lab-auto" type="button">Auto-build within budget</button>
        <p class="muted" id="lab-note" style="margin:10px 0 0;font-size:12px"></p>

        <h3 style="margin-top:22px">📊 Live analysis</h3>
        <div class="meter"><div class="meter-top"><span>Power draw</span><span id="m-power-t">—</span></div>
          <div class="meter-bar"><i id="m-power"></i></div></div>
        <div class="meter"><div class="meter-top"><span>Gaming</span><span id="m-game-t">—</span></div>
          <div class="meter-bar"><i id="m-game"></i></div></div>
        <div class="meter"><div class="meter-top"><span>Work and creation</span><span id="m-work-t">—</span></div>
          <div class="meter-bar"><i id="m-work"></i></div></div>
        <div class="alerts" id="lab-alerts"></div>
      </div>`;
    $(".bld-layout").before(lab);

    const presets = $("#lab-presets"), range = $("#lab-budget"), val = $("#lab-budget-val"), note = $("#lab-note"), btns = [];
    const mark = () => btns.forEach(([b, pr]) => b.classList.toggle("on", pr === activePreset));
    const suggest = (pr, quiet) => {
      const budget = +range.value, plan = planPreset(pr, budget), total = planTotal(plan), name = pr.label.slice(3);
      applyBuild(plan);
      note.textContent = total > budget
        ? `Your budget is below the cheapest ${name} build (${peso(total)}).`
        : `${name} build: ${peso(total)} of your ${peso(budget)} budget (${peso(budget - total)} to spare).`;
      if (!quiet) showToast(note.textContent + " Tweak any part you like.");
    };

    PRESETS.forEach(pr => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "bld-cat";
      b.textContent = pr.label;
      b.onclick = () => { activePreset = pr; mark(); suggest(pr); };
      presets.append(b);
      btns.push([b, pr]);
    });

    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "bld-cat";
    clear.textContent = "✕ Clear";
    clear.onclick = () => { activePreset = null; mark(); note.textContent = ""; bldBuild = {}; bldSave(); renderBuilder(); };
    presets.append(clear);

    // Moving the budget slider re-suggests the build for the chosen preset
    let rt;
    const upd = () => { val.textContent = peso(+range.value); };
    range.addEventListener("input", () => {
      upd();
      if (activePreset) { clearTimeout(rt); rt = setTimeout(() => suggest(activePreset, true), 150); }
    });
    upd();
    $("#lab-auto").onclick = () => { activePreset = null; mark(); note.textContent = ""; autoBudget(+range.value); };
  }

  function setMeter(id, ratio, text, cls = "") {
    const bar = $("#" + id);
    bar.style.width = Math.round(Math.max(0, Math.min(1, ratio)) * 100) + "%";
    bar.className = cls;
    $("#" + id + "-t").textContent = text;
  }

  function labUpdate() {
    labEnsure();

    // Rig tiles
    const rig = $("#lab-rig");
    rig.replaceChildren(...BLD_SLOTS.map(slot => {
      const p = bldProduct(slot.key);
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "rig-tile" + (p ? " on" : "");
      tile.title = p ? p.name : "Choose " + slot.label.toLowerCase();
      tile.innerHTML = `<span class="ic">${slot.icon}</span><span>${slot.label}</span><b></b>`;
      tile.querySelector("b").textContent = p ? p.name : "Empty";
      tile.onclick = () => bldOpenPicker(slot.key);
      return tile;
    }));

    // Data
    const entry = k => bldBuild[k] ? { p: bldProduct(k), qty: bldBuild[k].qty } : null;
    const cpu = entry("cpu"), gpu = entry("gpu"), ram = entry("ram"),
          sto = entry("storage"), psu = entry("psu"), mobo = entry("mobo");
    const anyChosen = BLD_SLOTS.some(s => bldProduct(s.key));

    const cpuS = cpu ? cpuN(cpu.p) / 12 : 0;
    const gpuS = gpu ? gpuScore(gpu.p) : 0;
    const gb = ram ? gbOf(ram.p) * ram.qty : 0;
    const ramS = Math.min(1, gb / 48);
    const nvme = sto && /NVMe/.test(sto.p.name);

    const est = estWatts(cpu && cpu.p, gpu && gpu.p, ram ? ram.qty : 0, sto ? sto.qty : 0);
    const rec = Math.ceil(est * 1.4 / 50) * 50;
    const psuW = psu ? watts(psu.p) : 0;

    // Power meter
    if (!anyChosen) setMeter("m-power", 0, "—");
    else if (psuW) {
      const ratio = est / psuW;
      setMeter("m-power", ratio, `~${est}W of ${psuW}W`, ratio > 0.87 ? "bad" : ratio > 0.71 ? "warn" : "");
    } else {
      setMeter("m-power", est / 1000, `~${est}W (needs ${rec}W PSU)`);
    }

    // Score meters
    const game = gpuS * 0.55 + cpuS * 0.25 + ramS * 0.1 + (nvme ? 0.1 : sto ? 0.05 : 0);
    const work = cpuS * 0.45 + ramS * 0.3 + (nvme ? 0.15 : sto ? 0.08 : 0) + gpuS * 0.1;
    setMeter("m-game", game, anyChosen ? Math.round(game * 100) + " / 100" : "—");
    setMeter("m-work", work, anyChosen ? Math.round(work * 100) + " / 100" : "—");

    // Alerts
    const alerts = [];
    const add = (cls, text) => alerts.push([cls, text]);

    if (!anyChosen) add("info", "Pick parts, tap a quick-start preset, or set a budget to see live compatibility tips.");

    if (mobo && ram) {
      const need = mbDdr(mobo.p.name), have = ddrOf(ram.p.name);
      if (need && have && need !== have) {
        add("bad", `${mobo.p.name} uses DDR${need} memory, but your RAM is DDR${have}. Pick matching memory.`);
      } else {
        add("ok", "Memory is compatible with the motherboard.");
      }
    }

    if (psu && (cpu || gpu)) {
      const ratio = psuW / est;
      if (ratio < 1.15) add("bad", `The ${psuW}W power supply is too weak for ~${est}W. Choose ${rec}W or more.`);
      else if (ratio < 1.4) add("warn", `Power supply is a bit tight. ${rec}W or more is recommended for headroom.`);
      else add("ok", "Power supply has comfortable headroom.");
    }

    if (cpu && gpu) {
      if (gpuS - cpuS > 0.45) add("warn", "Your graphics card is much stronger than your processor, so the CPU may hold it back.");
      else if (cpuS - gpuS > 0.5) add("warn", "Strong processor, modest graphics: great for work, limited for gaming.");
    }

    if (sto && !nvme) add("info", "Tip: an NVMe SSD makes boot and load times noticeably faster.");

    $("#lab-alerts").replaceChildren(...alerts.map(([cls, text]) => {
      const el = document.createElement("div");
      el.className = "alert " + cls;
      el.textContent = text;
      return el;
    }));
  }

  // ---------- Hook into existing functions ----------
  const _renderBuilder = renderBuilder;
  renderBuilder = function () {
    _renderBuilder();
    labUpdate();
    const total = BLD_SLOTS.reduce((s, slot) => {
      const p = bldProduct(slot.key);
      return s + (p ? p.price * bldBuild[slot.key].qty : 0);
    }, 0);
    countUp($("#bld-total"), total, "bld");
  };

  const _renderCart = renderCart;
  renderCart = function () {
    _renderCart();
    countUp($(".cart-total"), cartTotal(), "cart");
  };

  const _showPage = showPage;
  showPage = function (name) {
    _showPage(name);
    setTimeout(reveal, 60);
  };

  reveal();
})();