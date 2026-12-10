// ===== interactive-extra.js =====
// ==========================================
// EXTRA INTERACTIVE LAYER
// Add AFTER your existing script.js (or paste at the very bottom).
// Pure DOM: it does not touch your data or functions, and does not change the design.
// ==========================================
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // ---------- Small style additions (same look, just feedback) ----------
  const st = document.createElement("style");
  st.textContent = `
  header{transition:padding .25s ease,box-shadow .25s ease}
  header.scrolled{padding-top:10px;padding-bottom:10px}
  header .soft-button.current{box-shadow:var(--soft);color:var(--teal)}
  button:active:not(:disabled),.category-card:active{transform:scale(.97)}
  .product-image{cursor:pointer}
  .product-emoji{transition:transform .35s cubic-bezier(.2,.8,.2,1)}
  .product-card:hover .product-emoji{transform:scale(1.12) rotate(-4deg)}
  .category-card:hover .category-icon{animation:wob .5s ease}
  @keyframes wob{30%{transform:rotate(-8deg) scale(1.1)}70%{transform:rotate(6deg) scale(1.1)}}
  .toast{cursor:pointer}
  .shake{animation:shk .4s ease}
  @keyframes shk{25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
  :focus-visible{outline:2px solid var(--teal);outline-offset:3px}
  @media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
  `;
  document.head.append(st);

  // ---------- Header shrinks a little on scroll ----------
  const header = $("header");
  const onScroll = () => header.classList.toggle("scrolled", scrollY > 40);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // ---------- Keyboard access for clickable cards ----------
  $$(".category-card,.logo").forEach(el => {
    el.setAttribute("role", "button");
    el.tabIndex = 0;
  });
  document.addEventListener("keydown", e => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const el = e.target.closest && e.target.closest('[role="button"]');
    if (el && el === e.target) { e.preventDefault(); el.click(); }
  });

  // ---------- Click a product picture to open its details ----------
  document.addEventListener("click", e => {
    const img = e.target.closest(".product-image");
    if (!img) return;
    const btn = img.closest(".product-card")?.querySelector(".details-button");
    if (btn) btn.click();
  });

  // ---------- Dialogs: click outside to close ----------
  $$("dialog").forEach(d => {
    d.addEventListener("click", e => { if (e.target === d) d.close(); });
  });

  // ---------- Toast: tap to dismiss ----------
  const toast = $("#toast");
  if (toast) toast.addEventListener("click", () => toast.classList.remove("show"));

  // ---------- Catalog search: results update as you type ----------
  const csForm = $("#catalog-search"), csInput = $("#catalog-search-input");
  if (csForm && csInput) {
    let t;
    csInput.addEventListener("input", () => {
      clearTimeout(t);
      t = setTimeout(() => csForm.requestSubmit(), 250);
    });
  }

  // ---------- Escape clears the focused search box ----------
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    const a = document.activeElement;
    if (a && a.type === "search" && a.value) {
      a.value = "";
      a.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });

  // ---------- Rotating hint in the hero search box ----------
  const hero = $("#hero-search-input");
  if (hero) {
    const base = hero.placeholder;
    const hints = ["Try: ZQORIX Vision", "Try: 32GB DDR5", "Try: 750W power supply", "Try: mechanical keyboard", "Try: 1TB NVMe SSD"];
    let hi = 0, ci = 0, dir = 1, wait = 0;
    setInterval(() => {
      if (document.activeElement === hero || hero.value || document.hidden) { hero.placeholder = base; ci = 0; dir = 1; return; }
      if (wait > 0) { wait--; return; }
      const word = hints[hi];
      ci += dir;
      hero.placeholder = word.slice(0, ci) + "▏";
      if (ci >= word.length) { dir = -1; wait = 14; }
      else if (ci <= 0) { dir = 1; hi = (hi + 1) % hints.length; wait = 4; }
    }, 70);
  }

  // ---------- Empty search shakes instead of doing nothing ----------
  $("#hero-search")?.addEventListener("submit", () => {
    if (hero && !hero.value.trim()) {
      const box = $(".search-box");
      box.classList.remove("shake"); void box.offsetWidth; box.classList.add("shake");
      hero.focus();
    }
  });

  // ---------- Highlight current page in the header + scroll to top ----------
  const pageName = () => {
    const p = $(".page.active");
    return p ? p.id.replace("-page", "") : "home";
  };
  let current = pageName();

  function markCurrent() {
    $$("header [data-page-link]").forEach(b =>
      b.classList.toggle("current", b.classList.contains("soft-button") && b.dataset.pageLink === current));
  }
  markCurrent();

  // ---------- Browser Back/Forward buttons work ----------
  history.replaceState({ page: current }, "", "#" + current);
  let fromPop = false;

  new MutationObserver(() => {
    const now = pageName();
    if (now === current) return;
    current = now;
    markCurrent();
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (!fromPop) history.pushState({ page: now }, "", "#" + now);
    fromPop = false;
  }).observe($("main"), { attributes: true, attributeFilter: ["class"], subtree: true });

  addEventListener("popstate", e => {
    const target = (e.state && e.state.page) || "home";
    // The catalog needs a category, so send it home instead
    const go = target === "catalog" ? "home" : target;
    if (go === current) return;
    const link = $(`[data-page-link="${go}"]`);
    if (link) { fromPop = true; link.click(); }
  });
})();

