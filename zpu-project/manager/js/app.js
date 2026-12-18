'use strict';
const $ = s => document.querySelector(s);
const peso = n => '₱' + Number(n).toLocaleString('en-PH');
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DAY = 864e5, MIN = 6e4;
const PAYMENTS = ['Cash', 'GCash', 'PayMaya', 'BDO', 'BPI', 'China Bank', 'RCBC', 'Credit Card - BDO', 'Credit Card - BPI', 'Credit Card - RCBC', 'Credit Card - China Bank', 'Debit Card - BDO', 'Debit Card - BPI', 'Debit Card - RCBC', 'Debit Card - China Bank'];
 
/* ---------- data ---------- */
const KEY = 'zpu_db';
function seed() {
  const n = Date.now();
  return {
    users: [
      { name: 'Carl Symon Jimena', email: 'jimenaadmin@zpu.ph', pw: 'admin123', role: 'admin', active: true },
      { name: 'Sofia Smith', email: 'sofiasmith@zpu.ph', pw: 'staff123', role: 'staff', active: true }
    ],
    products: [],
    orders: [],
    logs: [], adj: [],
    settings: { threshold: 5, emailAlerts: true, orderAlerts: true }
  };
}
const SBON = !!(window.ZSB && window.ZSB.on); // true when Supabase is set up in shared/config.js: data then lives in the database, not in this browser
let db = SBON ? { users: [], products: [], orders: [], logs: [], adj: [], settings: { threshold: 5, emailAlerts: true, orderAlerts: true }, jobs: [], pos: [], sup: {} } : (JSON.parse(localStorage.getItem(KEY) || 'null') || seed());
const save = () => SBON ? ZSB.save(db) : localStorage.setItem(KEY, JSON.stringify(db));
if (!SBON) { // browser-only mode: local setup and one-time catalog loading
db.jobs = db.jobs || [];
db.pos = db.pos || []; db.sup = db.sup || {};
if (!db.sampleOrdersRemoved) { // one-time: remove the three sample orders from the first version
  const sample = { 1046: 'Justin Barber', 1047: 'Dibine Adili', 1048: 'Keshi Domingo' };
  db.orders = db.orders.filter(o => sample[o.no] !== o.customer); db.sampleOrdersRemoved = true; save();
}
if (!db.supBlank) { db.pos = db.pos.filter(o => o.note !== 'Sample purchase order'); db.sup = {}; db.supBlank = true; save(); } // one-time: remove the sample supplier details and sample orders
if (typeof CATALOG !== 'undefined') { // add catalog models once; newly appended models are added to existing browsers too
  const from = db.catalogCount ?? (db.catalogLoaded ? 500 : 0);
  if (from < CATALOG.length) {
    const pal = [['#dbeafe', '#1d4ed8'], ['#ede4fd', '#6d28d9'], ['#dcf5e6', '#0a7d4f'], ['#fdf0c8', '#b45f06'], ['#fde0e0', '#c62828'], ['#e6f6f8', '#0899b0']];
    CATALOG.slice(from).forEach((x, k) => { const i = from + k; db.products.push({ id: 1001 + i, sku: `ZPU-${CATALOG_CATS[x[0]][0]}-${String(i + 1).padStart(4, '0')}`, name: x[2], brand: x[1], cat: CATALOG_CATS[x[0]][1], price: x[3] || 0, stock: x[4] || 0, upd: Date.now(), c: pal[x[0] % pal.length] }); });
    db.catalogLoaded = true; db.catalogCount = CATALOG.length; save();
  }
}
if (!db.catalogPriced && typeof CATALOG !== 'undefined') { // browsers that loaded the unpriced catalog: fill missing prices; fill units only where nothing was entered
  CATALOG.forEach((x, i) => { const p = db.products.find(q => q.id === 1001 + i); if (!p) return; const fresh = !p.price && !p.stock; if (!p.price) p.price = x[3] || 0; if (fresh) p.stock = x[4] || 0; });
  db.catalogPriced = true; save();
}
if (!db.starterRemoved) { // the five starter products from the first version are replaced by the catalog
  const starter = ['ZPU-CPU-001', 'ZPU-GPU-002', 'ZPU-RAM-003', 'ZPU-SSD-004', 'ZPU-MOBO-005'];
  db.orders.forEach(o => o.items.forEach(i => { const p = db.products.find(x => x.id === i.pid); if (p && !i.name) i.name = p.name; }));
  db.products = db.products.filter(p => !(p.id <= 5 && starter.includes(p.sku)));
  db.starterRemoved = true; save();
}
} // end browser-only setup
let me = null, local = false; // local = no Java server reachable; accounts are kept in this browser
const ui = { jobTab: 'all', page: 0, prodCat: '', prodStat: '', sort: {}, users: [], view: 'dashboard', q: '', invTab: 'all', repTab: 'sales', repPeriod: 'week', ordStatus: '', ordDate: '', logAction: '', logDate: '', dashPeriod: 'today', supTab: 'brands', supBrand: '', supStat: 'need', poStat: '', returns: [], expenses: [], retStatus: '', ordTab: 'orders', expCat: '', expMonth: '' };
 
const NAV = [
  ['dashboard', 'Dashboard', '▦', ['admin', 'staff']],
  ['products', 'Products', '◈', ['admin', 'staff']],
  ['inventory', 'Inventory', '▤', ['admin', 'staff']],
  ['suppliers', 'Suppliers', '◫', ['admin']],
  ['orders', 'Sales & orders', '▭', ['admin', 'staff']],
  ['reports', 'Reports', '▥', ['admin', 'staff']],
  ['expenses', 'Expenses', '₱', ['admin']],
  ['users', 'Users', '☺', ['admin']],
  ['audit', 'Audit logs', '☑', ['admin']],
  ['settings', 'Settings', '⚙', ['admin']]
];
const allowed = v => NAV.some(n => n[0] === v && n[3].includes(me.role));
 
const stat = p => p.stock <= 0 ? 'out' : p.stock <= db.settings.threshold ? 'low' : 'in';
const statLabel = { in: 'In stock', low: 'Low stock', out: 'Out of stock' };
const pill = (cls, txt) => `<span class="pill p-${String(cls).replace(/ /g, '-')}">${esc(txt)}</span>`;
document.head.insertAdjacentHTML('beforeend', '<style>.p-Out-for-delivery{background:var(--bluebg);color:var(--blue)}</style>');
const ORDER_STATUSES = ['Pending', 'Processing', 'Out for delivery', 'Completed', 'Cancelled'];
// Orders are handled by staff: Process, then Out for delivery. After 2 hours without moving on, an order is flagged Overdue (nothing changes by itself).
const OVERDUE_MS = 2 * 3600000;
const isOverdue = o => (o.status === 'Pending' || o.status === 'Processing') && Date.now() - o.ts > OVERDUE_MS;
const orderFlag = o => isOverdue(o) ? '<small style="color:#b42318;font-weight:700">Overdue: over 2 hours</small>' : (o.status === 'Pending' || o.status === 'Processing') ? '<small>Waiting for staff</small>' : '';
// Product names of an order, e.g. "ZQORIX Vision VZ-560 ×2"
const orderLines = o => (o.items || []).map(i => { const p = db.products.find(x => x.id === i.pid); return (p ? p.name : i.name || 'Product') + (i.q > 1 ? ' ×' + i.q : ''); });
const orderProductText = o => orderLines(o).join(', ');
const ago = ts => { const m = Math.round((Date.now() - ts) / MIN); return m < 1 ? 'Just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' hr ago' : m < 2880 ? 'Yesterday' : Math.round(m / 1440) + ' days ago'; };
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
const when = ts => { const d = new Date(ts), t = d.toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' }); return sameDay(ts, Date.now()) ? 'Today, ' + t : sameDay(ts, Date.now() - DAY) ? 'Yesterday, ' + t : d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }) + ', ' + t; };
const initials = s => s.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
const lowCount = () => db.products.filter(p => stat(p) !== 'in').length;
const log = (action, record) => { db.logs.unshift({ user: me.name, action, record, ts: Date.now() }); save(); };
const toast = m => { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2400); };
if (SBON) { // messages and live updates coming from the database
  ZSB.onError = m => toast(m); ZSB.onInfo = m => toast(m);
  ZSB.onRemote = (name, info) => {
    if (!me) return;
    if (name === 'orders' && info && info.fresh && info.fresh.length) { toast(info.fresh.length === 1 ? 'New order received' : info.fresh.length + ' new orders received'); autoAdvanceOrders(); }
    const a = document.activeElement, busy = !$('#modal').hidden || (a && ['INPUT', 'SELECT', 'TEXTAREA'].includes(a.tagName) && $('#main').contains(a));
    if (busy) renderBell(); else render();
  };
}
const head = (title, sub, act = '') => `<div class="ph"><div><p class="eyebrow">Management portal</p><h1>${title}</h1><p class="muted">${sub}</p></div><div class="acts">${act}</div></div>`;
const thumb = p => `<span class="th" style="background:${p.c[0]};color:${p.c[1]}">${p.brand.slice(0, 3)}</span>`;
 
/* ---------- login ---------- */
let role = 'admin';
document.querySelectorAll('.portal').forEach(b => b.onclick = () => {
  role = b.dataset.role;
  document.querySelectorAll('.portal').forEach(x => x.classList.toggle('active', x === b));
  $('#loginBtn').textContent = 'Sign in to ' + (role === 'admin' ? 'Admin' : 'Staff') + ' portal';
  $('#loginErr').textContent = '';
});
$('#showPw').onclick = e => { const i = $('#pw'); i.type = i.type === 'password' ? 'text' : 'password'; e.target.textContent = i.type === 'password' ? 'Show' : 'Hide'; };
$('#loginForm').onsubmit = async e => {
  e.preventDefault();
  const email = $('#email').value.trim(), pw = $('#pw').value;
  if (!email || !pw) return $('#loginErr').textContent = 'Enter your email address and password.';
  if (SBON) {
    $('#loginBtn').disabled = true;
    const r = await ZSB.signIn(email, pw, role); $('#loginBtn').disabled = false;
    if (r.error) return $('#loginErr').textContent = r.error;
    local = false; await ZSB.load(db); ZSB.subscribe(); start(r.user); autoAdvanceOrders(); return;
  }
  let u = null, reached = true;
  try {
    const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: pw, role }) });
    if (r.ok) u = await r.json(); else if (r.status !== 401) reached = false;
  } catch (err) { reached = false; }
  local = !reached;
  if (local) { // no Java server: check the accounts stored in this browser instead
    const f = db.users.find(x => x.email.toLowerCase() === email.toLowerCase() && x.pw === pw && x.role === role && x.active !== false);
    if (f) u = { name: f.name, email: f.email, role: f.role, token: 'local' };
  }
  if (!u) return $('#loginErr').textContent = 'Incorrect email or password for the ' + (role === 'admin' ? 'Admin' : 'Staff') + ' portal.';
  sessionStorage.setItem('zpu_token', u.token); sessionStorage.setItem('zpu_email', u.email);
  start({ name: u.name, email: u.email, role: u.role });
};
function start(u) {
  me = u; ui.view = 'dashboard'; ui.q = '';
  $('#login').hidden = true; $('#app').hidden = false;
  $('#avatar').textContent = initials(u.name); $('#uname').textContent = u.name;
  $('#urole').textContent = u.role === 'admin' ? 'Admin' : 'Staff';
  $('#loginForm').reset(); $('#loginErr').textContent = '';
  render(); loadUsers(); loadReturns(); loadExpenses(); if (!SBON) autoAdvanceOrders();
}
$('#logout').onclick = async () => {
  if (SBON) { await ZSB.signOut(); db.products = []; db.orders = []; db.logs = []; db.adj = []; db.jobs = []; db.pos = []; db.sup = {}; ui.users = []; ui.returns = []; ui.expenses = []; me = null; $('#app').hidden = true; $('#login').hidden = false; return; }
  if (!local) fetch('/api/logout', { headers: { Authorization: 'Bearer ' + sessionStorage.getItem('zpu_token') } }).catch(() => {}); sessionStorage.removeItem('zpu_token'); me = null; $('#app').hidden = true; $('#login').hidden = false; };
$('#userBtn').onclick = () => $('#menu').classList.toggle('open');
document.addEventListener('click', e => { if (!e.target.closest('#userBtn')) $('#menu').classList.remove('open'); });
$('#collapse').onclick = () => $('#app').classList.toggle('mini');
$('#gsearch').onkeydown = e => { if (e.key === 'Enter') { ui.q = e.target.value; go('products', true); } };
 
/* ---------- navigation / render ---------- */
function go(v, keep) {
  if (v === 'returns' || v === 'returned') { ui.ordTab = v; v = 'orders'; } // old links open the matching tab
  if (!allowed(v)) v = 'dashboard';
  if (!keep && v !== ui.view) ui.q = ''; // a search belongs to the page it was typed on
  if (v === 'suppliers') { autoAdvancePOs(true); ensureSupplierDefaults(); }
  ui.view = v; ui.page = 0; render(); window.scrollTo(0, 0);
  const m = $('#main'); m.classList.remove('enter'); void m.offsetWidth; m.classList.add('enter'); // replay the short page fade
  if (v === 'users' || v === 'audit') loadUsers();
  if (v === 'orders' || v === 'reports') loadReturns();
  if (v === 'expenses') loadExpenses();
}
function render() {
  const low = lowCount();
  $('#nav').innerHTML = NAV.filter(n => n[3].includes(me.role)).map(n =>
    `<button class="${ui.view === n[0] ? 'on' : ''}" onclick="go('${n[0]}')"><span class="ic">${n[2]}</span><span>${n[1]}</span>${n[0] === 'inventory' && low ? `<span class="badge">${low}</span>` : ''}${n[0] === 'orders' && openReturns() ? `<span class="badge">${openReturns()}</span>` : ''}</button>`).join('');
  $('#crumb').textContent = NAV.find(n => n[0] === ui.view)[1];
  if (!allowed(ui.view)) ui.view = 'dashboard';
  $('#main').innerHTML = VIEWS[ui.view]();
  renderBell();
}
function upd(k, v, id) { if (/^(inv|prod)[A-Z]/.test(k) || ['q', 'prodCat', 'prodStat', 'jobTab', 'supBrand', 'supStat', 'poStat', 'retStatus', 'expCat', 'expMonth'].includes(k)) ui.page = 0; ui[k] = v; render(); if (id) { const e = $(id); e.focus(); if (e.setSelectionRange && e.type === 'text') e.setSelectionRange(v.length, v.length); } }
 
/* ---------- modal ---------- */
const closeModal = () => { $('#modal').hidden = true; };
$('#modal').onclick = e => { if (e.target.id === 'modal') closeModal(); };
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeModal();
  if (e.key === '/' && me && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); $('#gsearch').focus(); }
});
document.head.appendChild(Object.assign(document.createElement('style'), { textContent: '.plist{border:1px solid var(--line);border-radius:8px;margin-top:6px;max-height:280px;overflow:auto;background:#fff}.plist button{display:block;width:100%;text-align:left;padding:9px 12px;border-radius:0}.plist button:hover{background:var(--tealbg)}.plist b{font-size:13px;display:block}' }));
function modal(title, fields, label, fn, note = '') {
  const m = $('#modal');
  m.innerHTML = `<form class="mbox f" autocomplete="off"><h3>${title}</h3>${note ? `<p class="muted">${note}</p>` : ''}
    ${fields.map(f => `<label for="${f.search ? 'ps_' : 'f_'}${f.n}">${f.l}</label>` + (f.search
      ? `<input type="hidden" id="f_${f.n}" name="${f.n}" value="${esc(f.v ?? '')}"><input class="psearch" id="ps_${f.n}" type="text" autocomplete="off" placeholder="${esc(f.p || '')}"><div class="plist" id="pl_${f.n}" hidden></div>`
      : f.file
      ? `<div class="photo-field"><img id="prev_${f.n}" class="pphoto-prev" alt="" ${f.v ? `src="${esc(f.v)}"` : 'hidden'}><input id="f_${f.n}" name="${f.n}" type="file" accept="image/jpeg,image/png,image/webp"><small class="muted">JPG, PNG or WebP. It is resized automatically and shown on the customer store.</small>${f.v ? '<label class="rmimg"><input type="checkbox" name="rmimg"> Remove this photo (the store shows the default picture)</label>' : ''}</div>`
      : f.opts
      ? `<select id="f_${f.n}" name="${f.n}">${f.opts.map(o => `<option value="${esc(o[0])}" ${String(o[0]) === String(f.v) ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`
      : `<input id="f_${f.n}" name="${f.n}" type="${f.t || 'text'}" value="${esc(f.v ?? '')}" ${f.min !== undefined ? `min="${f.min}"` : ''} ${f.step ? `step="${f.step}"` : ''} placeholder="${f.p || ''}">`)).join('')}
    <p class="err" id="merr"></p><div class="mact"><button type="button" class="btn ghost" id="mcancel">Cancel</button><button class="btn">${label}</button></div></form>`;
  m.hidden = false;
  $('#mcancel').onclick = closeModal;
  if (!$('#photo-style')) { const st = document.createElement('style'); st.id = 'photo-style'; st.textContent = '.pphoto-prev{display:block;width:100%;max-height:170px;object-fit:contain;border:1px solid #e3e8ee;border-radius:10px;background:#f1f5f9;margin-bottom:8px}.pphoto-prev[hidden]{display:none}.photo-field small{display:block;margin-top:6px}.rmimg{display:flex;gap:8px;align-items:center;margin-top:8px;font-size:13px;font-weight:400}'; document.head.append(st); }
  fields.filter(f => f.file).forEach(f => {   // show the chosen picture straight away
    const inp = $('#f_' + f.n), prev = $('#prev_' + f.n);
    inp.onchange = () => { const file = inp.files[0]; if (file) { prev.src = URL.createObjectURL(file); prev.hidden = false; } };
  });
  fields.filter(f => f.search).forEach(f => {
    const hid = $('#f_' + f.n), box = $('#ps_' + f.n), list = $('#pl_' + f.n);
    const start = f.pool.find(p => p.id == f.v); if (start) box.value = start.name;
    const pick = p => { hid.value = p.id; box.value = p.name; list.hidden = true; };
    const show = (q, all) => { // matches name, SKU, brand, or category; Enter (all) lists every match
      const hits = f.pool.filter(p => !q.trim() || pmatch(p, q.trim())), found = all ? hits : hits.slice(0, 8);
      list._found = found; list._total = hits.length;
      list.innerHTML = found.map(p => `<button type="button" data-id="${p.id}"><b>${esc(p.name)}</b><small>${esc(p.brand)} · ${esc(p.cat)} · ${p.stock} in stock</small></button>`).join('') || '<p class="muted" style="padding:10px 12px">No matching products.</p>';
      if (hits.length > found.length) list.innerHTML += `<small style="padding:8px 12px">Showing ${found.length} of ${hits.length}. Press Enter to see all.</small>`;
      else if (all && hits.length > 1) list.innerHTML = `<small style="padding:8px 12px">${hits.length} matches</small>` + list.innerHTML;
      list.hidden = false;
    };
    box.oninput = () => { hid.value = ''; show(box.value); };
    box.onfocus = () => { box.select(); show(hid.value ? '' : box.value); };
    box.onblur = () => { list.hidden = true; };
    box.onkeydown = e => {
      if (e.key !== 'Enter' || (list.hidden && hid.value)) return; // a product is already chosen: Enter submits the form
      e.preventDefault(); show(box.value, true);
      if (list._total === 1) pick(list._found[0]); // only one match: select it
    };
    list.onmousedown = e => { e.preventDefault(); const b = e.target.closest('button'); if (b) pick(f.pool.find(p => p.id == b.dataset.id)); };
  });
  (fields.some(f => f.search && f.v) && m.querySelector('input[type=number]') || m.querySelector('input:not([type=hidden]),select')).focus();
  m.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    const err = await fn(d);
    if (err) $('#merr').textContent = err; else { closeModal(); render(); }
  };
}
function panel(title, body, buttons, cls = '') {
  const m = $('#modal');
  m.innerHTML = `<div class="mbox ${cls}"><h3>${title}</h3>${body}<div class="mact">${buttons.map((b, i) => `<button class="btn ${b.c === undefined ? 'ghost' : b.c}" data-i="${i}"${b.d ? ' disabled' : ''}${b.t ? ` title="${b.t}"` : ''}>${b.l}</button>`).join('')}</div></div>`;
  m.hidden = false;
  m.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const x = buttons[b.dataset.i]; closeModal(); if (x.fn) x.fn(); });
}
const confirmBox = (msg, label, fn) => panel('Please confirm', `<p class="muted">${msg}</p>`, [{ l: 'Cancel' }, { l: label, c: 'danger', fn }]);
function localApi(path, b) {
  const bad = m => ({ ok: false, data: { error: m } }), ok = { ok: true, data: { ok: true } };
  if (path === 'users') return { ok: true, data: db.users.map(u => ({ name: u.name, email: u.email, role: u.role, active: u.active !== false })) };
  const email = (b.email || '').trim(), pw = b.password || '';
  const u = db.users.find(x => x.email.toLowerCase() === email.toLowerCase()), self = email.toLowerCase() === me.email.toLowerCase();
  if (path === 'users/create') {
    const name = (b.name || '').trim();
    if (!name || !/^[^\s'"<>\\]+@[^\s'"<>\\]+\.[^\s'"<>\\]+$/.test(email)) return bad('Enter a name and a valid email address.');
    if (pw.length < 6) return bad('Password must be at least 6 characters.');
    if (u) return bad('That email is already in use.');
    db.users.push({ name, email, pw, role: 'staff', active: true }); save(); return ok;
  }
  if (!u) return bad('Account not found.');
  if (path === 'users/edit') { if (!me || me.role !== 'admin') return bad('Only an admin can do this.'); if (u.role !== 'staff') return bad('Only Staff accounts can be edited.'); const nm = (b.name || '').trim(); if (!nm) return bad('Enter the full name.'); u.name = nm; save(); return ok; }
  if (path === 'users/toggle') { if (self) return bad('You cannot disable your own account.'); u.active = u.active === false; save(); return ok; }
  if (path === 'users/password') { if (pw.length < 6) return bad('Password must be at least 6 characters.'); u.pw = pw; save(); return ok; }
  if (path === 'users/delete') { if (self) return bad('You cannot delete your own account.'); db.users = db.users.filter(x => x !== u); save(); return ok; }
  return bad('Unknown action.');
}
const api = (path, body) => SBON ? ZSB.api(path, body || {}) : local ? Promise.resolve(localApi(path, body)) : fetch('/api/' + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + sessionStorage.getItem('zpu_token') }, body: body ? JSON.stringify(body) : undefined })
  .then(async r => ({ ok: r.ok, data: await r.json().catch(() => ({})) }));
const US = () => ui.users || [];
const sorter = (view, arr) => { const k = ui.sort[view]; if (!k) return arr; const g = o => { const v = o[k.k]; return typeof v === 'string' ? v.toLowerCase() : v; }; return [...arr].sort((a, b) => (g(a) > g(b) ? 1 : g(a) < g(b) ? -1 : 0) * k.d); };
const sth = (view, k, l) => `<th class="sort" onclick="sortCol('${view}','${k}')">${l}${ui.sort[view] && ui.sort[view].k === k ? (ui.sort[view].d > 0 ? ' ▲' : ' ▼') : ''}</th>`;
function sortCol(view, k) { ui.page = 0; const s = ui.sort[view]; ui.sort[view] = s && s.k === k ? { k, d: -s.d } : { k, d: 1 }; render(); }
const ALIAS = { mouse: 'mice', cooler: 'cooling', screen: 'monitor', headphone: 'headset', headphones: 'headset', video: 'graphics', laptop: 'laptops', notebook: 'laptops', prebuilt: 'pre-built', desktop: 'pre-built' };
const pmatch = (p, q) => {
  const hay = `${p.name} ${p.sku} ${p.brand} ${p.cat}`.toLowerCase();
  return q.toLowerCase().split(/\s+/).filter(Boolean).every(t => [t, ALIAS[t]].filter(Boolean).some(x => new RegExp('(^|[^a-z0-9])' + x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(hay)));
};
const PAGE = 25;
const pageOf = list => { ui.page = Math.min(ui.page, Math.max(0, Math.ceil(list.length / PAGE) - 1)); return list.slice(ui.page * PAGE, ui.page * PAGE + PAGE); };

/* one heading per brand: keep each brand's products together and show a header row where a new brand starts */
const brandSort = (view, list) => { const s = ui.sort[view], d = s && s.k === 'brand' ? s.d : 1; return [...list].sort((a, b) => { const x = a.brand.toLowerCase(), y = b.brand.toLowerCase(); return x > y ? d : x < y ? -d : 0; }); };
const grouped = (list, fn, cols = 6) => { const n = {}; list.forEach(p => n[p.brand] = (n[p.brand] || 0) + 1); let last = null; return pageOf(list).flatMap(p => { const h = p.brand !== last ? [`<tr class="bh"><td colspan="${cols}"><b>${esc(p.brand)}</b><span>${n[p.brand]} product${n[p.brand] > 1 ? 's' : ''}</span></td></tr>`] : []; last = p.brand; return [...h, fn(p)]; }); };
/* shared filters for Inventory and Products: category, brand, price, last updated (+ sort on Inventory) */
const PRICE_BANDS = [['', 'Any price'], ['u2', 'Under ₱2,000'], ['2-5', '₱2,000 – ₱5,000'], ['5-10', '₱5,000 – ₱10,000'], ['10p', '₱10,000 and up'], ['none', 'No price set']];
const UPD_BANDS = [['', 'Updated any time'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['old', 'Older than 30 days']];
const INV_SORTS = [['', 'Sort: Brand A–Z'], ['stockAsc', 'Stock: low to high'], ['stockDesc', 'Stock: high to low'], ['priceAsc', 'Price: low to high'], ['priceDesc', 'Price: high to low'], ['updDesc', 'Recently updated']];
function pfilter(pre, o = {}) {
  const g = s => ui[pre + s] || '', DAY = 864e5, now = Date.now();
  const inCat = p => !g('Cat') || p.cat === g('Cat');
  const cats = [...new Set(db.products.map(p => p.cat))].sort((a, b) => a.localeCompare(b));
  const brands = [...new Set(db.products.filter(inCat).map(p => p.brand))].sort((a, b) => a.localeCompare(b));
  const brand = brands.includes(g('Brand')) ? g('Brand') : ''; // a brand from another category is ignored
  const price = g('Price'), upd = g('Upd');
  const priceOk = p => !price || (price === 'none' ? !p.price : price === 'u2' ? p.price > 0 && p.price < 2000 : price === '2-5' ? p.price >= 2000 && p.price < 5000 : price === '5-10' ? p.price >= 5000 && p.price < 10000 : p.price >= 10000);
  const updOk = p => !upd || (upd === 'old' ? now - (p.upd || 0) > 30 * DAY : now - (p.upd || 0) <= Number(upd) * DAY);
  const test = p => inCat(p) && (!brand || p.brand === brand) && priceOk(p) && updOk(p);
  const sel = (k, cur, opts, label) => `<select aria-label="${label}" onchange="upd('${pre}${k}',this.value)">${opts.map(a => `<option value="${esc(a[0])}" ${cur === a[0] ? 'selected' : ''}>${esc(a[1])}</option>`).join('')}</select>`;
  const active = [!o.noCat && g('Cat'), brand, price, upd, o.sort && g('Sort'), o.stat && ui.prodStat].filter(Boolean).length;
  const bar = `<div class="tools fbar">
    ${o.noCat ? '' : sel('Cat', g('Cat'), [['', 'All categories'], ...cats.map(c => [c, c])], 'Category')}
    ${sel('Brand', brand, [['', 'All brands'], ...brands.map(b => [b, b])], 'Brand')}
    ${sel('Price', price, PRICE_BANDS, 'Price range')}
    ${sel('Upd', upd, UPD_BANDS, 'Last updated')}
    ${o.sort ? sel('Sort', g('Sort'), INV_SORTS, 'Sort') : ''}
    ${active ? `<button type="button" class="btn ghost" style="height:40px;padding:0 14px" onclick="clearFilters('${pre}')">Clear filters (${active})</button>` : ''}</div>`;
  return { test, bar, active };
}
function clearFilters(pre) { ['Cat', 'Brand', 'Price', 'Upd', 'Sort'].forEach(k => ui[pre + k] = ''); if (pre === 'prod') ui.prodStat = ''; ui.page = 0; render(); }
const invOrder = list => {
  const by = { stockAsc: (a, b) => a.stock - b.stock, stockDesc: (a, b) => b.stock - a.stock, priceAsc: (a, b) => (a.price || 1e12) - (b.price || 1e12), priceDesc: (a, b) => (b.price || 0) - (a.price || 0), updDesc: (a, b) => (b.upd || 0) - (a.upd || 0) }[ui.invSort];
  return by ? [...list].sort(by) : brandSort('inv', list);
};
const pager = n => { if (n <= PAGE) return ''; const a = ui.page * PAGE, last = Math.ceil(n / PAGE) - 1;
  return `<div class="row"><small>Showing ${a + 1}–${Math.min(a + PAGE, n)} of ${n}</small><div class="acts"><button class="btn ghost" ${ui.page ? '' : 'disabled'} onclick="setPage(${ui.page - 1})">Previous</button><button class="btn ghost" ${ui.page < last ? '' : 'disabled'} onclick="setPage(${ui.page + 1})">Next</button></div></div>`; };
function setPage(p) { ui.page = p; render(); }
function renderBell() {
  const need = db.products.filter(p => stat(p) !== 'in'), pend = db.settings.orderAlerts ? db.orders.filter(o => o.status === 'Pending') : [];
  const items = [
    ...need.slice(0, 6).map(p => ({ t: `${p.name} is ${statLabel[stat(p)].toLowerCase()}`, s: `${p.stock} units left`, f: `adjustStock(${p.id})` })),
    ...(need.length > 6 ? [{ t: `${need.length - 6} more products need stock`, s: 'Open inventory', f: `go('inventory')` }] : []),
    ...pend.map(o => ({ t: `Order #ZPU-${o.no} is pending`, s: o.customer, f: `orderDetail(${o.no})` }))];
  const due = me.role === 'admin' ? openPOs().filter(o => o.eta < Date.now() + DAY) : [];
  items.push(...due.map(o => ({ t: `PO-${o.no} from ${o.brand} ${o.eta < Date.now() ? 'is overdue' : 'arrives soon'}`, s: etaText(o.eta).t, f: `poDetail(${o.no})` })));
  const n = need.length + pend.length + due.length;
  $('#bellN').hidden = !n; $('#bellN').textContent = n > 99 ? '99+' : n;
  $('#bmenu').innerHTML = items.length ? items.map(i => `<button onclick="${i.f};$('#bmenu').classList.remove('open')"><b>${esc(i.t)}</b><small>${esc(i.s)}</small></button>`).join('') : '<p class="empty" style="padding:20px">No notifications.</p>';
}
$('#bell').onclick = e => { e.stopPropagation(); $('#bmenu').classList.toggle('open'); };
document.addEventListener('click', e => { if (!e.target.closest('.bellwrap')) $('#bmenu').classList.remove('open'); });
 
/* ---------- views ---------- */
const VIEWS = {
  dashboard() {
    const o = db.orders.filter(x => inPeriod(x.ts, ui.dashPeriod === 'today' ? 'today' : ui.dashPeriod));
    const sales = o.filter(x => x.status !== 'Cancelled').reduce((s, x) => s + x.total, 0);
    const lowN = db.products.filter(p => stat(p) === 'low').length, outN = db.products.filter(p => stat(p) === 'out').length;
    const staffN = US().filter(u => u.role === 'staff').length;
    const cards = [
      ['Total products', db.products.length, '', 'products', '#e6f6f8', '#0899b0'],
      ['Stock units', db.products.reduce((s, p) => s + p.stock, 0), 'Across catalog', 'inventory', '#e2f6ec', '#0a7d4f'],
      ['Low stock', lowN, 'Needs attention', 'inventory', '#fdf0dc', '#b45f06'],
      ['Out of stock', outN, 'Restock required', 'inventory', '#fde6e6', '#c62828'],
      ['Total sales', peso(sales), 'Selected period', 'reports', '#ede4fd', '#6d28d9'],
      ['Orders', o.length, o.filter(x => x.status === 'Pending').length + ' awaiting action', 'orders', '#e6f6f8', '#0899b0'],
      ['Incoming supply', openPOs().length, openPOs().filter(o => o.eta < Date.now() + 7 * DAY).length + ' arriving this week', 'suppliers', '#e2f6ec', '#0a7d4f']
    ];
    if (me.role !== 'admin') cards.splice(cards.findIndex(c => c[3] === 'suppliers'), 1);
    if (me.role === 'admin') cards.push(['Staff accounts', staffN, US().filter(u => u.role === 'staff' && u.active !== false).length + ' active accounts', 'users', '#e6f6f8', '#0899b0']);
    // Sales trend: last 7 days, the whole current month (day by day) or the whole current year (month by month)
    const range = ui.trendRange || 'week', nowD = new Date(), Y = nowD.getFullYear(), Mo = nowD.getMonth();
    const sold = db.orders.filter(x => x.status !== 'Cancelled');
    let days, lastIdx, trendNote;
    if (range === 'month') {
      const dim = new Date(Y, Mo + 1, 0).getDate(), mname = nowD.toLocaleDateString('en-US', { month: 'long' });
      days = [...Array(dim)].map((_, i) => ({ l: String(i + 1), t: mname + ' ' + (i + 1), v: 0 }));
      sold.forEach(x => { const d = new Date(x.ts); if (d.getFullYear() === Y && d.getMonth() === Mo) days[d.getDate() - 1].v += x.total; });
      lastIdx = nowD.getDate() - 1; trendNote = 'Whole month · ' + mname + ' ' + Y;
    } else if (range === 'year') {
      days = [...Array(12)].map((_, i) => { const n = new Date(Y, i, 1).toLocaleDateString('en-US', { month: 'short' }); return { l: n, t: n + ' ' + Y, v: 0 }; });
      sold.forEach(x => { const d = new Date(x.ts); if (d.getFullYear() === Y) days[d.getMonth()].v += x.total; });
      lastIdx = Mo; trendNote = 'Whole year · ' + Y;
    } else {
      days = [...Array(7)].map((_, i) => { const t = Date.now() - (6 - i) * DAY; return { l: new Date(t).toLocaleDateString('en-US', { weekday: 'short' }), v: sold.filter(x => sameDay(x.ts, t)).reduce((s, x) => s + x.total, 0) }; });
      lastIdx = 6; trendNote = 'Last 7 days';
    }
    const total7 = days.reduce((s, d) => s + d.v, 0), max = Math.max(...days.map(d => d.v), 1);
    const pts = days.slice(0, lastIdx + 1).map((d, i) => [i * 100 / (days.length - 1), 90 - d.v / max * 80]);   // days that have not happened yet are left out of the line
    const line = pts.map(p => p.join(',')).join(' ');
    const lineEnd = pts.length ? pts[pts.length - 1][0] : 0;
    const alerts = db.products.filter(p => stat(p) !== 'in');
    const hr = new Date().getHours(), greet = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
    return head(`${greet}, ${esc(me.name.split(' ')[0])}`, `Here's what's happening across ZPU Computers PH.`,
      `<select class="btn ghost" onchange="upd('dashPeriod',this.value)" style="padding:0 12px">${[['today', 'Today'], ['week', 'This week'], ['month', 'This month']].map(a => `<option value="${a[0]}" ${ui.dashPeriod === a[0] ? 'selected' : ''}>${a[1]}</option>`).join('')}</select><button class="btn" onclick="go('reports')">View reports</button>`) + `
    <div class="stats">${cards.map((c, i) => `<div class="card stat" onclick="go('${c[3]}')"><span class="n" style="background:${c[4]};color:${c[5]}">${i + 1}</span><div><small>${c[0]}</small><b>${c[1]}</b><small>${c[2]}</small></div></div>`).join('')}</div>
    <div class="grid2"><div class="card"><div class="ch"><div><h3>Sales trend</h3><small>Recorded transactions · ${trendNote}</small></div><div style="display:flex;align-items:center;gap:14px"><select class="btn ghost" onchange="upd('trendRange',this.value)" style="padding:0 10px;height:32px;font-size:12px">${[['week', 'Last 7 days'], ['month', 'Whole month'], ['year', 'Whole year']].map(a => `<option value="${a[0]}" ${range === a[0] ? 'selected' : ''}>${a[1]}</option>`).join('')}</select><a class="link" href="#" onclick="go('reports');return false">Full report →</a></div></div>
      <div class="pad trend"><p class="big">${peso(total7)}</p>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="0,100 ${line} ${lineEnd},100" fill="rgba(8,153,176,.12)"/><polyline points="${line}" fill="none" stroke="#0899b0" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>
      <div class="days">${days.map(d => `<span title="${d.t || d.l}: ${peso(d.v)}">${d.l}</span>`).join('')}</div></div></div>
      <div class="card"><div class="ch"><div><h3>Inventory alerts</h3><small>Products needing attention</small></div>${alerts.length ? pill('out', alerts.length) : ''}</div>
      <div class="pad">${alerts.length ? alerts.slice(0, 5).map(p => `<div class="row click" style="padding:14px 0" onclick="adjustStock(${p.id})"><div class="pr">${thumb(p)}<div><b style="font-size:12px">${esc(p.name)}</b><small>${p.sku}</small></div></div>${pill(stat(p), statLabel[stat(p)])}</div>`).join('') : '<div class="empty">All products are stocked.</div>'}${alerts.length > 5 ? `<small style="padding:10px 0">+${alerts.length - 5} more need attention</small>` : ''}
      <button class="btn ghost block" style="margin-top:12px;color:var(--teal)" onclick="go('inventory')">View all inventory →</button></div></div></div>
    <div class="card" style="margin-bottom:22px"><div class="ch"><div><h3>Product visibility</h3><small>Catalog shown on every role dashboard</small></div><a class="link" href="#" onclick="go('products');return false">Manage products →</a></div>
      <table class="tbl"><tr><th>Product</th><th>Brand / Category</th><th>Stock</th><th>Status</th></tr>${db.products.slice(0, 6).map(p => `<tr class="click" onclick="productDetail(${p.id})"><td><div class="pr">${thumb(p)}<div><b>${esc(p.name)}</b><small>${p.sku}</small></div></div></td><td>${esc(p.brand)}<small>${esc(p.cat)}</small></td><td>${p.stock} units</td><td>${pill(stat(p), statLabel[stat(p)])}</td></tr>`).join('')}</table></div>
    <div class="grid2" style="grid-template-columns:1.7fr 1fr"><div class="card"><div class="ch"><div><h3>Recent orders</h3><small>Latest transactions</small></div><a class="link" href="#" onclick="go('orders');return false">View all →</a></div>
      <div class="pad">${[...db.orders].sort((a, b) => b.ts - a.ts).slice(0, 3).map(x => `<div class="row click" onclick="orderDetail(${x.no})"><div><b>#ZPU-${x.no}</b><small>${esc(x.customer)} · ${when(x.ts)}</small><small>${esc(orderProductText(x))}</small></div><div>${peso(x.total)} &nbsp; ${pill(x.status, x.status)}</div></div>`).join('') || '<div class="empty">No orders yet.</div>'}</div></div>
      <div class="card"><div class="ch"><div><h3>Quick actions</h3><small>Common management tasks</small></div></div><div class="qa">
        <button onclick="addProduct()">Add product</button><button onclick="adjustStock()">Adjust stock</button><button onclick="go('orders')">Review orders</button><button onclick="go('reports')">Open reports</button></div></div></div>`;
  },
 
  products() {
    const q = ui.q.toLowerCase(), cats = [...new Set(db.products.map(p => p.cat))], F = pfilter('prod', { noCat: true, stat: true });
    const list = brandSort('products', sorter('products', db.products.filter(p => (!q || pmatch(p, q)) && F.test(p) && (!ui.prodCat || p.cat === ui.prodCat) && (!ui.prodStat || (ui.prodStat === 'unpriced' ? !p.price : stat(p) === ui.prodStat)))));
    return head('Products', 'Manage the store catalog, pricing, and availability. Select a product for details.',
      '<button class="btn" onclick="addProduct()">+ Add product</button>') + `
    <div class="card"><div class="tools"><input class="grow" id="pq" type="text" placeholder="Search name, SKU, brand, or category" value="${esc(ui.q)}" oninput="upd('q',this.value,'#pq')">
      <select onchange="upd('prodCat',this.value)"><option value="">All categories</option>${cats.map(c => `<option ${ui.prodCat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
      <select onchange="upd('prodStat',this.value)">${[['', 'All statuses'], ['in', 'In stock'], ['low', 'Low stock'], ['out', 'Out of stock'], ['unpriced', 'No price set']].map(a => `<option value="${a[0]}" ${ui.prodStat === a[0] ? 'selected' : ''}>${a[1]}</option>`).join('')}</select></div>${F.bar}
    <table class="tbl"><tr>${sth('products', 'name', 'Product')}${sth('products', 'brand', 'Brand / Category')}${sth('products', 'price', 'Price')}${sth('products', 'stock', 'Stock')}<th>Status</th>${sth('products', 'upd', 'Updated')}</tr>
    ${grouped(list, p => `<tr class="click" onclick="productDetail(${p.id})"><td><div class="pr">${thumb(p)}<div><b>${esc(p.name)}</b><small>${p.sku}</small></div></div></td><td>${esc(p.brand)}<small>${esc(p.cat)}</small></td><td>${p.price ? `<b>${peso(p.price)}</b>` : '<span class="muted">Set price</span>'}</td><td>${p.stock} units</td><td>${pill(stat(p), statLabel[stat(p)])}</td><td class="muted">${ago(p.upd)}</td></tr>`).join('') || '<tr><td colspan="6"><div class="empty"><b>No products found</b>Try a different search or filter.</div></td></tr>'}</table>${pager(list.length)}</div>`;
  },
 
  inventory() {
    const q = ui.q.toLowerCase(), t = ui.invTab, F = pfilter('inv', { sort: true });
    const tabs = [['all', 'All inventory'], ['in', 'In stock'], ['low', 'Low stock'], ['out', 'Out of stock']];
    const list = invOrder(db.products.filter(p => (t === 'all' || stat(p) === t) && (!q || pmatch(p, q)) && F.test(p)));
    const row = p => `<tr class="click" onclick="adjustStock(${p.id})"><td><div class="pr">${thumb(p)}<div><b>${esc(p.name)}</b><small>${p.sku}</small></div></div></td><td>${esc(p.brand)}<small>${esc(p.cat)}</small></td><td>${p.price ? `<b>${peso(p.price)}</b>` : '<span class="muted">Not set</span>'}</td><td>${p.stock} units</td><td>${pill(stat(p), statLabel[stat(p)])}</td><td class="muted">${ago(p.upd)}</td></tr>`;
    const rows = ui.invSort ? pageOf(list).map(row) : grouped(list, row); // a custom sort is one flat list; the default groups by brand
    const body = `<div class="tools"><input class="grow" id="iq" type="text" placeholder="Search product, SKU, brand, or category" value="${esc(ui.q)}" oninput="upd('q',this.value,'#iq')"><span class="muted">Showing ${list.length} products</span></div>${F.bar}
      <table class="tbl"><tr><th>Product</th><th>Brand / Category</th><th>Price</th><th>Stock</th><th>Status</th><th>Updated</th></tr>${rows.join('') || '<tr><td colspan="6"><div class="empty"><b>No products in this view</b>Try a different search or clear the filters.</div></td></tr>'}</table>${pager(list.length)}`;
    return head('Inventory', 'Monitor stock levels and trace inventory changes.', '<button class="btn" onclick="adjustStock()">+ Adjust stock</button>') +
      `<div class="tabs">${tabs.map(a => `<button class="${t === a[0] ? 'on' : ''}" onclick="upd('invTab','${a[0]}')">${a[1]}</button>`).join('')}</div><div class="card">${body}</div>`;
  },
 
 
  reports() {
    const p = ui.repPeriod, o = db.orders.filter(x => inPeriod(x.ts, p) && x.status !== 'Cancelled');
    const rev = o.reduce((s, x) => s + x.total, 0);
    const per = {}; o.forEach(x => x.items.forEach(i => { per[i.pid] = per[i.pid] || { q: 0, v: 0, name: i.name }; per[i.pid].q += i.q; per[i.pid].v += i.q * i.price; }));
    const rank = Object.entries(per).map(([id, d]) => ({ p: db.products.find(x => x.id == id) || { name: d.name || 'Removed product' }, ...d })).sort((a, b) => b.v - a.v);
    const bars = (rows, fmt) => { const m = Math.max(...rows.map(r => r.n), 1); return rows.map(r => `<div class="bar ${r.id ? 'click' : ''}" ${r.id ? `onclick="productDetail(${r.id})"` : ''}><div><b style="font-size:12px">${esc(r.l)}</b><small>${esc(r.s || '')}</small></div><div class="t"><i style="width:${r.n / m * 100}%"></i></div><div class="v">${fmt(r.n)}</div></div>`).join('') || '<div class="empty">No records for this period.</div>'; };
    const rr = ui.returns.filter(x => inPeriod(Number(x.requested_ts), p));
    const refunded = rr.filter(x => retStatus(x) === 'Returned').reduce((t, x) => t + Number(x.refund_amount), 0);
    const byProd = {}; rr.filter(x => x.status !== 'Rejected').forEach(x => { const k = x.product_id || retItem(x); (byProd[k] = byProd[k] || { id: x.product_id, name: retItem(x), q: 0 }).q += x.qty; });
    const retRows = Object.values(byProd).sort((a, b) => b.q - a.q).map(d => ({ id: d.id, l: d.name, s: 'returned', n: d.q }));
    const sub = t => `<p class="eyebrow" style="margin:22px 0 8px">${t}</p>`;
    const R = {
      sales: ['Sales performance', 'Revenue and transaction value', peso(rev), bars(rank.map(r => ({ id: r.p.id, l: r.p.name, s: r.q + ' units', n: r.v })), peso)],
      product: ['Product performance', 'Units and product ranking', o.length + ' orders', bars(rank.map(r => ({ id: r.p.id, l: r.p.name, s: peso(r.v), n: r.q })), n => n + ' units')],
      inv: ['Inventory health', 'Stock availability by category', db.products.length + ' products', bars(Object.entries(db.products.reduce((m, x) => { (m[x.cat] = m[x.cat] || { n: 0, u: 0 }).n++; m[x.cat].u += x.stock; return m; }, {})).map(([c, v]) => ({ l: c, s: v.n + ' products', n: v.u })), n => n + ' units')],
      vol: ['Order volume', 'Volume by order status', o.length + ' orders', bars(ORDER_STATUSES.map(s => ({ l: s, n: db.orders.filter(x => inPeriod(x.ts, p) && x.status === s).length })), n => n + ' orders')],
      ret: ['Returns & refunds', 'Requests, refunds and returned items', rr.length + ' returns',
        `<div class="row"><div><b>Refunded</b><small>Money returned to customers</small></div><div><b>${peso(refunded)}</b></div></div>
         <div class="row"><div><b>Waiting for review</b><small>New requests not handled yet</small></div><div><b>${rr.filter(x => x.status === 'Requested').length}</b></div></div>
         ${sub('By status')}${bars(RETURN_STATUSES.map(st => ({ l: st, n: rr.filter(x => retStatus(x) === st).length })), n => n + ' returns')}
         ${sub('Most returned products')}${bars(retRows, n => n + ' units')}`]
    };
    const ic = { sales: '▥', product: '▥', inv: '▤', vol: '▭', ret: '↩' }, cur = R[ui.repTab];
    return head('Reports & analytics', 'Explore sales, product, order, return, and inventory performance.', '<button class="btn" onclick="exportReport()">+ Export current report</button>') + `
    <div class="tabs">${[['today', 'Today'], ['week', 'This week'], ['month', 'This month']].map(a => `<button class="${p === a[0] ? 'on' : ''}" onclick="upd('repPeriod','${a[0]}')">${a[1]}</button>`).join('')}</div>
    <div class="reps">${Object.entries(R).map(([k, r]) => `<button class="rep ${ui.repTab === k ? 'on' : ''}" onclick="upd('repTab','${k}')"><span class="th" style="background:var(--tealbg);color:var(--teal)">${ic[k]}</span><b>${r[0]}</b><small>${r[1]}</small><span class="link">${ui.repTab === k ? 'Viewing report' : 'Open report →'}</span></button>`).join('')}</div>
    <div class="card"><div class="ch"><div><p class="eyebrow">${{ today: 'Today', week: 'This week', month: 'This month' }[p]}</p><h3 style="font-size:20px;margin-top:6px">${cur[0]}</h3></div><div class="big">${cur[2]}</div></div><div class="pad">${cur[3]}</div></div>`;
  },
 
  users() {
    return head('User & role management', 'Create Staff accounts, reset passwords, and control access.', '<button class="btn" onclick="addUser()">+ Add user</button>') + `
    <div class="card"><div class="ch"><div><h3>Users and assigned roles</h3><small>Portal access profiles</small></div></div>
    <table class="tbl"><tr><th>User</th><th>Email</th><th>Assigned role</th><th>Status</th><th>Actions</th></tr>${US().map(u => `<tr><td><div class="pr"><span class="avatar">${initials(u.name)}</span><b>${esc(u.name)}</b></div></td><td>${esc(u.email)}</td><td><b style="color:var(--teal)">${u.role === 'admin' ? 'Admin' : 'Staff'}</b></td><td>${pill(u.active ? 'Active' : 'Cancelled', u.active ? 'Active' : 'Disabled')}</td>
      <td>${u.email.toLowerCase() === me.email.toLowerCase() ? '<small>Your account</small>' : `${me.role === 'admin' && u.role === 'staff' ? `<a class="link" href="#" onclick="editUser('${esc(u.email)}');return false">Edit</a> &nbsp; ` : ''}<a class="link" href="#" onclick="toggleUser('${esc(u.email)}');return false">${u.active ? 'Disable' : 'Enable'}</a> &nbsp; <a class="link" href="#" onclick="resetPw('${esc(u.email)}');return false">Reset password</a> &nbsp; <a class="link" style="color:var(--red)" href="#" onclick="deleteUser('${esc(u.email)}');return false">Delete</a>`}</td></tr>`).join('') || '<tr><td colspan="5"><div class="empty">Loading accounts…</div></td></tr>'}</table></div>`;
  },
 
  expenses() {
    const q = ui.q.toLowerCase();
    const list = sorter('expenses', ui.expenses.filter(e => (!ui.expCat || e.category === ui.expCat) && (!ui.expMonth || String(e.expense_date).startsWith(ui.expMonth)) &&
      (!q || [e.category, e.description, e.supplier_brand, e.reference].some(v => String(v || '').toLowerCase().includes(q)))));
    const total = list.reduce((s, e) => s + Number(e.amount), 0), vat = list.reduce((s, e) => s + Number(e.vat_amount), 0);
    const cats = [...new Set([...EXPENSE_CATEGORIES, ...ui.expenses.map(e => e.category)])];
    const rows = pageOf(list);
    return head('Expenses', 'Record business costs. Stock you receive from suppliers is added here automatically.', '<button class="btn ghost" onclick="exportExpenses()">Export CSV</button><button class="btn" onclick="addExpense()">+ Add expense</button>') + `
    <div class="card"><div class="pad"><div class="row"><div><b>Total expenses</b><small>${list.length} record${list.length === 1 ? '' : 's'} shown</small></div><div><b>${peso(total)}</b></div></div>
      <div class="row"><div><b>VAT included</b><small>Input VAT on the records shown</small></div><div><b>${peso(vat)}</b></div></div></div></div>
    <div class="card" style="margin-top:16px"><div class="tools"><input class="grow" id="eq" type="text" placeholder="Search category, description, supplier or reference" value="${esc(ui.q)}" oninput="upd('q',this.value,'#eq')">
      <select onchange="upd('expCat',this.value)"><option value="">All categories</option>${cats.map(c => `<option ${ui.expCat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
      <input type="month" value="${ui.expMonth}" onchange="upd('expMonth',this.value)"></div>
    <table class="tbl"><tr>${sth('expenses', 'expense_date', 'Date')}${sth('expenses', 'category', 'Category')}<th>Description</th><th>Reference</th>${sth('expenses', 'amount', 'Amount')}<th>VAT</th></tr>
    ${rows.map(e => `<tr class="click" onclick="expenseDetail(${e.id})"><td>${expDate(e.expense_date)}</td><td><b>${esc(e.category)}</b>${e.supplier_brand ? `<small>${esc(e.supplier_brand)}</small>` : ''}</td><td>${esc(e.description || '')}</td><td>${esc(e.reference || '')}</td><td><b>${peso(e.amount)}</b></td><td>${Number(e.vat_amount) ? peso(e.vat_amount) : '—'}</td></tr>`).join('') || `<tr><td colspan="6"><div class="empty"><b>${ui.expensesErr ? 'Could not load expenses' : 'No expenses found'}</b>${esc(ui.expensesErr || 'Add an expense or adjust the filters.')}</div></td></tr>`}</table>${pager(list.length)}</div>`;
  },
  audit() {
    const acts = [...new Set(db.logs.map(l => l.action))];
    const nm = x => String(x || '').trim().toLowerCase();
    const roleOf = n => { const u = US().find(x => nm(x.name) === nm(n)); return u ? u.role : (me && nm(me.name) === nm(n) ? me.role : ''); };
    const roleTxt = r => r === 'admin' ? 'Admin' : r === 'staff' ? 'Staff' : '';
    // everyone who can sign in to the portal, plus any name that only appears in the logs (for example "System")
    const people = [...US().map(u => ({ name: u.name, role: u.role })), ...db.logs.map(l => ({ name: l.user, role: roleOf(l.user) }))]
      .filter((x, i, arr) => x.name && arr.findIndex(y => nm(y.name) === nm(x.name)) === i);
    const group = r => people.filter(x => x.role === r).sort((a, b) => a.name.localeCompare(b.name));
    const other = people.filter(x => x.role !== 'admin' && x.role !== 'staff').sort((a, b) => a.name.localeCompare(b.name));
    const uf = ui.logUser || '';
    const opt = (v, l) => `<option value="${esc(v)}" ${uf === v ? 'selected' : ''}>${esc(l)}</option>`;
    const userSel = `<select aria-label="Filter by user" onchange="upd('logUser',this.value)"><option value="">All users</option>${opt('role:admin', 'All admins')}${opt('role:staff', 'All staff')}
      ${group('admin').length ? `<optgroup label="Admin">${group('admin').map(x => opt('user:' + x.name, x.name)).join('')}</optgroup>` : ''}
      ${group('staff').length ? `<optgroup label="Staff">${group('staff').map(x => opt('user:' + x.name, x.name)).join('')}</optgroup>` : ''}
      ${other.length ? `<optgroup label="System and other">${other.map(x => opt('user:' + x.name, x.name)).join('')}</optgroup>` : ''}</select>`;
    const byUser = l => !uf || (uf.startsWith('role:') ? roleOf(l.user) === uf.slice(5) : nm(l.user) === nm(uf.slice(5)));
    const list = db.logs.filter(l => byUser(l) && (!ui.logAction || l.action === ui.logAction) && (!ui.logDate || sameDay(l.ts, ui.logDate + 'T00:00:00')));
    return head('Audit logs', 'Trace administrative actions, product changes, inventory adjustments, and account activity.', '<button class="btn ghost" onclick="exportLogs()">Export CSV</button>') + `
    <div class="card"><div class="tools"><h3 class="grow" style="font-weight:500">Administrative activity</h3>
      ${userSel}
      <select onchange="upd('logAction',this.value)"><option value="">All actions</option>${acts.map(a => `<option ${ui.logAction === a ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select>
      <input type="date" value="${ui.logDate}" onchange="upd('logDate',this.value)"></div>
    <table class="tbl"><tr><th>User</th><th>Action</th><th>Affected record</th><th>Date and time</th></tr>${list.map(l => `<tr><td><div class="pr"><span class="avatar">${initials(l.user)}</span><div><b>${esc(l.user)}</b>${roleTxt(roleOf(l.user)) ? `<small>${roleTxt(roleOf(l.user))}</small>` : ''}</div></div></td><td>${pill('Processing', l.action)}</td><td>${esc(auditRecord(l.record))}</td><td class="muted">${when(l.ts)}</td></tr>`).join('') || '<tr><td colspan="4"><div class="empty"><b>No activity recorded</b>Nothing matches these filters, or no actions have been taken yet.</div></td></tr>'}</table></div>`;
  },
 
  settings() {
    const s = db.settings;
    return head('System settings', 'Configure permissions, thresholds, and notifications.') + `
    <div class="set"><div class="card"><div class="ch"><div><h3>Inventory alerts</h3><small>Configure thresholds and notifications</small></div></div><div class="pad">
      <div class="row"><div><b>Default low-stock threshold</b><small>Flag products at or below this quantity</small></div><input id="s_th" type="number" min="0" value="${s.threshold}" style="width:90px;height:40px;border:1px solid var(--line);border-radius:8px;padding:0 10px"></div>
      <div class="row"><div><b>Email stock alerts</b><small>Send an email when stock runs low</small></div><input id="s_em" type="checkbox" ${s.emailAlerts ? 'checked' : ''}></div>
      <div class="row"><div><b>Order status alerts</b><small>Notify administrators about order activity</small></div><input id="s_or" type="checkbox" ${s.orderAlerts ? 'checked' : ''}></div></div></div>
    <div class="card"><div class="ch"><div><h3>Access and roles</h3><small>Role enforcement by portal</small></div></div><div class="pad">
      <div class="row"><div><b>Admin</b><small>Dashboard through Settings</small></div>${pill('Active', 'Full access')}</div>
      <div class="row"><div><b>Staff</b><small>Dashboard through Reports</small></div>${pill('Processing', 'Limited access')}</div></div></div></div>
    <div class="card"><div class="ch" style="align-items:center"><div><h3>Save settings</h3><small>Apply the changes above to the system.</small></div><button class="btn" onclick="saveSettings()">Save changes</button></div></div>`;
  }
};
 
/* ---------- actions ---------- */
function inPeriod(ts, p) { const d = Date.now(); return p === 'today' ? sameDay(ts, d) : p === 'week' ? d - ts < 7 * DAY : d - ts < 30 * DAY; }
const prodOpts = sell => db.products.filter(p => !sell || (p.price > 0 && p.stock > 0)).map(p => [p.id, `${p.name} (${p.stock} in stock)`]);
 
// ---------- Product photos ----------
function shrinkPhoto(file, max = 900) {   // JPG/PNG/WebP -> a JPEG of at most 900 px, so uploads stay small and fast
  return new Promise((resolve, reject) => {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return reject(new Error('Choose a JPG, PNG or WebP picture.'));
    if (file.size > 15 * 1024 * 1024) return reject(new Error('That picture is too big (limit 15 MB).'));
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob(b => b ? resolve(b) : reject(new Error('Could not read that picture.')), 'image/jpeg', 0.86);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that picture.')); };
    img.src = url;
  });
}
async function productPhotoUrl(file, id) {
  const blob = await shrinkPhoto(file);
  if (SBON) return ZSB.uploadProductImage(blob, id);   // saved online; the customer store reads it from there
  return new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });
}
function addProduct() {
  modal('Add product', [
    { n: 'name', l: 'Product name' }, { n: 'brand', l: 'Brand' }, { n: 'cat', l: 'Category' }, { n: 'sku', l: 'SKU' },
    { n: 'price', l: 'Price (₱)', t: 'number', min: 0 }, { n: 'stock', l: 'Opening stock', t: 'number', min: 0 },
    { n: 'image', l: 'Product photo', file: true }
  ], 'Add product', async d => {
    if (!d.name.trim() || !d.brand.trim() || !d.cat.trim() || !d.sku.trim()) return 'Fill in all product details.';
    if (!(+d.price > 0) || d.stock === '' || +d.stock < 0) return 'Enter a valid price and stock quantity.';
    if (db.products.some(p => p.sku.toLowerCase() === d.sku.trim().toLowerCase())) return 'That SKU already exists.';
    if (!(d.image && d.image.size)) return 'Add a product photo.';
    const pal = [['#dbeafe', '#1d4ed8'], ['#ede4fd', '#6d28d9'], ['#dcf5e6', '#0a7d4f'], ['#fdf0c8', '#b45f06']];
    const id = Date.now(); let image = '';
    if (d.image && d.image.size) { try { image = await productPhotoUrl(d.image, id); } catch (e) { return 'Could not add the photo: ' + (e.message || e); } }
    db.products.push({ id, sku: d.sku.trim().toUpperCase(), name: d.name.trim(), brand: d.brand.trim(), cat: d.cat.trim(), price: +d.price, stock: Math.floor(+d.stock), upd: Date.now(), image, c: pal[db.products.length % 4] });
    log('Product added', d.name.trim()); toast('Product added');
  });
}
function productDetail(id) {
  const p = db.products.find(x => x.id === id); if (!p) return;
  const kv = (k, v) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
  panel(esc(p.name), `${p.image ? `<img src="${esc(p.image)}" alt="" style="display:block;width:100%;max-height:200px;object-fit:contain;border-radius:10px;background:#f1f5f9;margin-bottom:10px">` : ''}<p class="muted">${esc(p.sku)}</p>${kv('Brand', esc(p.brand))}${kv('Category', esc(p.cat))}${kv('Price', p.price ? peso(p.price) : 'Not set')}${kv('Stock', p.stock + ' units')}${incoming(id) ? kv('On order', incoming(id) + ' units · ' + etaText(incomingEta(id)).t) : ''}<div class="kv"><span>Status</span>${pill(stat(p), statLabel[stat(p)])}</div>${kv('Updated', ago(p.upd))}`, [
    { l: 'Close' }, { l: 'Adjust stock', fn: () => adjustStock(id) }, ...(me.role === 'admin' ? [{ l: 'Resupply', fn: () => newPO(p.brand, id) }] : []), { l: 'Edit', c: '', fn: () => editProduct(id) },
    { l: 'Delete', c: 'danger', fn: () => confirmBox(`Delete ${esc(p.name)}? This cannot be undone.`, 'Delete product', () => { db.products = db.products.filter(x => x.id !== id); log('Product deleted', p.name); toast('Product deleted'); render(); }) }]);
}
function editProduct(id) {
  const p = db.products.find(x => x.id === id);
  modal('Edit product', [{ n: 'name', l: 'Product name', v: p.name }, { n: 'brand', l: 'Brand', v: p.brand }, { n: 'cat', l: 'Category', v: p.cat }, { n: 'price', l: 'Price (₱)', t: 'number', min: 0, v: p.price }, { n: 'image', l: 'Product photo', file: true, v: p.image || '' }], 'Save changes', async d => {
    if (!d.name.trim() || !d.brand.trim() || !d.cat.trim()) return 'Fill in all product details.';
    if (!(+d.price > 0)) return 'Enter a valid price.';
    let image = d.rmimg ? '' : (p.image || '');
    if (d.image && d.image.size) { try { image = await productPhotoUrl(d.image, p.id); } catch (e) { return 'Could not save the photo: ' + (e.message || e); } }
    Object.assign(p, { name: d.name.trim(), brand: d.brand.trim(), cat: d.cat.trim(), price: +d.price, image, upd: Date.now() });
    log('Product update', p.name); toast('Product updated');
  });
}
function adjustStock(pid) {
  modal('Adjust stock', [{ n: 'pid', l: 'Product', search: true, pool: db.products, v: pid, p: 'Search name, brand, category, or SKU' }, { n: 'delta', l: 'Change in units (use a minus sign to remove)', t: 'number' }, { n: 'reason', l: 'Reason', opts: ['Restock', 'Damaged', 'Count correction'].map(x => [x, x]) }], 'Apply adjustment', d => {
    const p = db.products.find(x => x.id == d.pid), n = parseInt(d.delta, 10);
    if (!p) return 'Search for a product and select it from the list.';
    if (!n) return 'Enter a number other than zero.';
    if (p.stock + n < 0) return 'Stock cannot go below zero.';
    p.stock += n; p.upd = Date.now();
    db.adj.unshift({ name: p.name, delta: n, reason: d.reason, by: me.name, ts: Date.now() });
    log('Inventory adjustment', p.name); toast('Stock updated');
  });
}
// ---------- Receipt (shown when an order is opened, and printed) ----------
const RCPT_CSS = `.rcpt{font-family:"Courier New",ui-monospace,monospace;color:#142b45;font-size:13px;line-height:1.45}
.rcpt .rc-head{text-align:center;padding:2px 0 4px}.rcpt .rc-head b{display:block;font-size:17px;letter-spacing:.06em}.rcpt .rc-head span{display:block;font-size:11px;color:#5b6b7d}
.rcpt .rc-title{text-align:center;font-weight:700;letter-spacing:.2em;font-size:12px;margin:2px 0}
.rcpt .rc-dash{border-top:1px dashed #8a99a8;margin:10px 0}
.rcpt .rc-row{display:flex;justify-content:space-between;gap:14px;padding:2px 0}.rcpt .rc-row span{color:#5b6b7d;white-space:nowrap}.rcpt .rc-row b{text-align:right;font-weight:700;word-break:break-word}
.rcpt .rc-item{padding:4px 0}.rcpt .rc-n{font-weight:700}.rcpt .rc-l{display:flex;justify-content:space-between;color:#5b6b7d}.rcpt .rc-l b{color:#142b45}
.rcpt .rc-total{display:flex;justify-content:space-between;font-size:17px;font-weight:700;padding:4px 0}
.rcpt .rc-foot{text-align:center;font-size:11px;color:#5b6b7d;margin-top:4px}`;
document.head.insertAdjacentHTML('beforeend', `<style>${RCPT_CSS}.mbox.receipt{max-width:400px}.mbox.receipt>h3{display:none}</style>`);
const money = n => '₱' + Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function receiptHTML(o, forPrint) {
  const items = (o.items || []).map(i => { const p = db.products.find(x => x.id === i.pid); return `<div class="rc-item"><div class="rc-n">${esc(p ? p.name : i.name || 'Product')}</div><div class="rc-l"><span>${i.q} × ${money(i.price)}</span><b>${money(i.q * i.price)}</b></div></div>`; }).join('') || '<div class="rc-item"><div class="rc-n">Items not listed</div></div>';
  const net = Math.round(o.total / 1.12 * 100) / 100, vat = Math.round((o.total - net) * 100) / 100;
  const row = (k, v) => `<div class="rc-row"><span>${k}</span><b>${v}</b></div>`;
  return `<div class="rcpt">
    <div class="rc-head"><b>ZPU COMPUTERS PH</b><span>Computer Parts &amp; Accessories</span></div>
    <div class="rc-dash"></div><div class="rc-title">SALES RECEIPT</div><div class="rc-dash"></div>
    ${row('Order no.', '#ZPU-' + o.no)}${row('Date', esc(new Date(o.ts).toLocaleString('en-PH', { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })))}
    <div class="rc-dash"></div>
    ${row('Customer', esc(o.customer))}${o.phone ? row('Mobile', esc(o.phone)) : ''}${o.email ? row('Email', esc(o.email)) : ''}${o.address ? row('Deliver to', esc(o.address)) : ''}
    <div class="rc-dash"></div>${items}<div class="rc-dash"></div>
    ${row('Subtotal (net of VAT)', money(net))}${row('VAT (12% included)', money(vat))}
    <div class="rc-total"><span>TOTAL</span><span>${money(o.total)}</span></div>
    <div class="rc-dash"></div>
    ${row('Payment method', esc(o.pay))}${row('Status', forPrint ? esc(o.status) : pill(o.status, o.status))}
    <div class="rc-dash"></div><div class="rc-foot">Thank you for shopping with ZPU Computers PH!</div></div>`;
}
function orderDetail(no) {
  const o = db.orders.find(x => x.no === no); if (!o) return;
  const btns = [{ l: 'Close' }];
  if (o.status === 'Pending' || o.status === 'Processing') {
    const pend = o.status === 'Pending';
    btns.push({ l: pend ? 'Process' : 'Processed', c: pend ? '' : 'ghost', d: !pend, t: pend ? 'Start preparing this order' : 'Already processed', fn: () => advanceOrder(no, 'Processing') });
    btns.push({ l: 'Out for delivery', c: '', d: pend, t: pend ? 'Process the order first' : 'The order is leaving now', fn: () => advanceOrder(no, 'Out for delivery') });
  }
  btns.push({ l: 'Print receipt', fn: () => printReceipt(no) });
  panel('Receipt', receiptHTML(o), btns, 'receipt');
}
function printReceipt(no) {
  const o = db.orders.find(x => x.no === no), w = window.open('', '_blank', 'width=420,height=700'); if (!w) return toast('Allow pop-ups to print the receipt');
  w.document.write(`<title>Receipt #ZPU-${o.no}</title><style>body{margin:0;padding:24px;max-width:380px;margin:auto;background:#fff}${RCPT_CSS}</style>${receiptHTML(o, true)}`);
  w.document.close(); w.print();
}
// Staff buttons on the receipt: Pending -> Processing -> Out for delivery (in that order only)
async function advanceOrder(no, to) {
  const o = db.orders.find(x => x.no === no); if (!o) return;
  const from = to === 'Processing' ? 'Pending' : 'Processing';
  if (o.status !== from) return toast(to === 'Out for delivery' ? 'Process the order first.' : 'This order is not Pending anymore.');
  if (SBON) {
    try {
      const ok = await ZSB.claimStatus(no, [from], to);   // only changes it if it is still in the expected status
      if (!ok) { toast('Someone else already changed this order.'); const r = await ZSB.refresh('orders'); if (r && r !== 'busy') ZSB.onRemote('orders', r); return; }
    } catch (e) { return toast('Could not update the order: ' + (e.message || e)); }
  }
  o.status = to;
  log(to === 'Processing' ? 'Order processing' : 'Order out for delivery', '#ZPU-' + no);
  toast(to === 'Processing' ? 'Order is now Processing' : 'Order is now Out for delivery');
  render();
  if (to === 'Out for delivery') { orderDetail(no); sendDeliveryEmail(o); }   // the receipt stays open with the new status
  else orderDetail(no);
}
function setStatus(no, s) {
  const o = db.orders.find(x => x.no === no);
  if (s === 'Cancelled' && o.status !== 'Cancelled') o.items.forEach(i => { const p = db.products.find(x => x.id === i.pid); if (p) p.stock += i.q; });
  o.status = s; log('Order ' + s.toLowerCase(), '#ZPU-' + no); toast('Order updated'); render();
  if (s === 'Out for delivery') sendDeliveryEmail(o);
}
// Emails the customer that the order is on its way (runs the send-order-email function in Supabase)
async function sendDeliveryEmail(o) {
  if (!SBON) return toast('Delivery emails need Supabase to be connected.');
  if (!o.email) return toast('Order updated. This order has no customer email, so no message was sent.');
  try {
    const { data, error } = await ZSB.client.functions.invoke('send-order-email', { body: { no: o.no } });
    let msg = data && data.error;
    if (error && !msg) { try { const j = await error.context.json(); msg = j && j.error; } catch (e) { /* no details */ } msg = msg || error.message; }
    if (msg) throw new Error(msg);
    log('Delivery email sent', '#ZPU-' + o.no); toast('Delivery email sent to ' + o.email);
  } catch (e) { toast('Order updated, but the email was not sent: ' + (e.message || e)); }
}
function addUser() {
  modal('Add staff user', [{ n: 'name', l: 'Full name' }, { n: 'email', l: 'Email address', t: 'email' }, { n: 'password', l: 'Password (at least 6 characters)', t: 'password' }], 'Create account', async d => {
    const r = await api('users/create', d);
    if (!r.ok) return r.data.error || 'Could not create the account.';
    log('User created', d.name.trim()); toast('Staff account created'); await loadUsers();
  }, 'New accounts receive Staff access.');
}
async function loadUsers() { if (!me || me.role !== 'admin') return; const r = await api('users'); if (r.ok) { ui.users = r.data; render(); } }
function editUser(email) {
  const u = US().find(x => x.email.toLowerCase() === String(email).toLowerCase());
  if (!me || me.role !== 'admin') return toast('Only an admin can edit staff accounts.');
  if (!u || u.role !== 'staff') return toast('Only Staff accounts can be edited here.');
  modal('Edit staff user', [{ n: 'name', l: 'Full name', v: u.name }], 'Save changes', async d => {
    const name = (d.name || '').trim();
    if (!name) return 'Enter the full name.';
    if (name === u.name) return 'Nothing was changed.';
    const r = await api('users/edit', { email: u.email, name });
    if (!r.ok) return r.data.error || 'Could not update the account.';
    log('User updated', u.email + ' · name changed'); toast('Staff account updated'); await loadUsers();
  }, `Email: <b>${esc(u.email)}</b>. The email address cannot be changed here. Use Reset password if they need new sign-in access.`);
}
async function toggleUser(email) { const r = await api('users/toggle', { email }); if (!r.ok) return toast(r.data.error || 'Could not update the account'); log('User access changed', email); await loadUsers(); }
function resetPw(email) {
  modal('Reset password', [{ n: 'password', l: `New password for ${esc(email)}`, t: 'password' }], 'Save password', async d => {
    const r = await api('users/password', { email, password: d.password });
    if (!r.ok) return r.data.error || 'Could not reset the password.';
    log('Password reset', email); toast('Password updated');
  });
}
function deleteUser(email) {
  confirmBox(`Delete the account ${esc(email)}? They will no longer be able to sign in.`, 'Delete account', async () => {
    const r = await api('users/delete', { email }); if (!r.ok) return toast(r.data.error || 'Could not delete the account');
    log('User deleted', email); toast('Account deleted'); await loadUsers();
  });
}
function saveSettings() {
  const t = parseInt($('#s_th').value, 10);
  if (isNaN(t) || t < 0) return toast('Enter a valid threshold');
  db.settings = { threshold: t, emailAlerts: $('#s_em').checked, orderAlerts: $('#s_or').checked };
  log('Settings update', 'Low-stock threshold'); toast('Settings saved'); render();
}
function csvParse(t) {
  const rows = []; let r = [], c = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { r.push(c); c = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; r.push(c); rows.push(r); r = []; c = ''; }
    else c += ch;
  }
  if (c || r.length) { r.push(c); rows.push(r); }
  return rows.filter(x => x.some(v => v.trim()));
}
function exportProducts() { downloadCSV('zpu-products.csv', [['SKU', 'Name', 'Brand', 'Category', 'Price', 'Stock'], ...db.products.map(p => [p.sku, p.name, p.brand, p.cat, p.price, p.stock])]); }
function importCSV(input) {
  const f = input.files[0]; if (!f) return;
  const rd = new FileReader();
  rd.onload = () => {
    const rows = csvParse(String(rd.result).replace(/^\uFEFF/, '')), h = (rows.shift() || []).map(x => x.trim().toLowerCase());
    const iS = h.indexOf('sku'), iP = h.indexOf('price'), iK = h.indexOf('stock');
    input.value = '';
    if (iS < 0 || (iP < 0 && iK < 0)) return panel('Import failed', '<p class="muted">The file needs a SKU column plus a Price and/or Stock column. Use Export CSV to get the right format.</p>', [{ l: 'Close' }]);
    const cell = (r, i) => i >= 0 && r[i] !== undefined && r[i].trim() !== '' ? Number(r[i].replace(/[₱,\s]/g, '')) : null;
    let ok = 0, bad = 0;
    rows.forEach(r => {
      const p = db.products.find(x => x.sku.toLowerCase() === (r[iS] || '').trim().toLowerCase()), price = cell(r, iP), stock = cell(r, iK);
      if (!p || (price !== null && !(price >= 0)) || (stock !== null && !(Number.isInteger(stock) && stock >= 0))) { bad++; return; }
      if (price !== null) p.price = price;
      if (stock !== null && stock !== p.stock) { db.adj.unshift({ name: p.name, delta: stock - p.stock, reason: 'Count correction (import)', by: me.name, ts: Date.now() }); p.stock = stock; }
      p.upd = Date.now(); ok++;
    });
    log('Products imported', ok + ' products updated'); render();
    panel('Import finished', `<p class="muted">${ok} products updated${bad ? `, ${bad} rows skipped (unknown SKU or invalid number)` : ''}.</p>`, [{ l: 'Done', c: '' }]);
  };
  rd.readAsText(f);
}
function downloadCSV(name, rows) {
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = name; a.click();
}
const orderRows = list => [['Order', 'Customer', 'Products', 'Payment method', 'Total', 'Status', 'Date'], ...list.map(x => ['ZPU-' + x.no, x.customer, orderProductText(x), x.pay, x.total, x.status, new Date(x.ts).toLocaleString('en-PH')])];
function exportReport() { if (ui.repTab === 'ret') return downloadCSV('zpu-returns-' + ui.repPeriod + '.csv', returnRows(ui.returns.filter(r => inPeriod(Number(r.requested_ts), ui.repPeriod)))); downloadCSV('zpu-report-' + ui.repPeriod + '.csv', orderRows(db.orders.filter(x => inPeriod(x.ts, ui.repPeriod)))); }
function exportOrders() { downloadCSV('zpu-orders.csv', orderRows(db.orders)); }
// Audit logs are for system, staff and admin activity: show a short summary of the record, never customer names, emails, phones or addresses
function auditRecord(rec) {
  let o = rec;
  if (o === null || o === undefined) return '';
  if (typeof o === 'string' && /^\s*[{\[]/.test(o)) { try { o = JSON.parse(o); } catch (e) { return 'Record updated'; } }
  if (typeof o === 'string') return o.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '(email hidden)').replace(/(\+?63|0)9\d{9}/g, '(phone hidden)');
  if (typeof o !== 'object') return String(o);
  const peso = v => '\u20B1' + Number(v).toLocaleString('en-PH', { minimumFractionDigits: 2 });
  const join = a => a.filter(x => x !== undefined && x !== null && x !== '').join(' \u00B7 ');
  if (o.ref && o.items !== undefined) return join(['Order ' + o.ref, o.status, o.total !== undefined ? peso(o.total) : '']);       // customer order
  if (o.brand && o.items !== undefined && o.no !== undefined) return join(['PO-' + o.no, o.brand, o.status]);                     // purchase order
  if (o.reason !== undefined && o.qty !== undefined && o.status !== undefined) return join(['Return R-' + o.id, o.status]);       // return (the customer's reason is not shown)
  if (o.sku) return join(['Product ' + (o.name || o.id), o.sku]);                                                                 // product
  if (o.delta !== undefined && o.reason !== undefined) return join([o.name, (o.delta > 0 ? '+' : '') + o.delta, o.reason]);        // stock adjustment
  if (o.unit_cost !== undefined) return join(['Cost record', o.po_no ? 'PO-' + o.po_no : '', o.qty !== undefined ? 'qty ' + o.qty : '']);
  if (o.amount !== undefined && o.category) return join(['Expense', o.category, peso(o.amount)]);
  if (o.brand) return 'Supplier ' + o.brand;                                                                                      // supplier
  return 'Record updated';
}
function exportLogs() { downloadCSV('zpu-audit-logs.csv', [['User', 'Role', 'Action', 'Affected record', 'Date and time'], ...db.logs.map(l => { const u = US().find(x => String(x.name).trim().toLowerCase() === String(l.user).trim().toLowerCase()); return [l.user, u ? (u.role === 'admin' ? 'Admin' : 'Staff') : '', l.action, auditRecord(l.record), new Date(l.ts).toLocaleString('en-PH')]; })]); }
 
/* ---------- suppliers (brands), purchase orders, arrivals ---------- */
// Purchase order status is automatic: Ordered -> Out for delivery (when the arrival time is reached) -> Completed (when the stock is received).
const poS = o => o.status === 'In transit' ? 'Out for delivery' : o.status === 'Received' ? 'Completed' : o.status; // older rows keep working
const poOpen = o => ['Ordered', 'Out for delivery'].includes(poS(o));
// An order can be cancelled only while it is still "Ordered" and its arrival date and time has not been reached.
const canCancelPO = o => poS(o) === 'Ordered' && !(o.eta && o.eta <= Date.now());
const poCls = { Ordered: 'Pending', 'Out for delivery': 'Out for delivery', Completed: 'Completed', Cancelled: 'Cancelled' };
const TERMS = ['Net 13', 'Net 30', '50% upfront', 'Cash on delivery'];
const SUP_LOCS = ['Bacolod City', 'Talisay City', 'Silay City'];
const locOf = b => SUP_LOCS[[...b].reduce((s, c) => s + c.charCodeAt(0), 0) % SUP_LOCS.length];
const poDmg = o => o.items.reduce((s, i) => s + (i.damaged || 0), 0);
const poNote = o => { const d = poDmg(o), e = o.extra || {}; return d ? d + ' damaged · ' + (!e.retTs ? 'return pending' : !e.refundTs ? 'refund pending' : 'refund received') : ''; };
const dayStr = ts => new Date(ts).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
function payInfo(o) {
  const t = (o.extra && o.extra.terms) || (db.sup[o.brand] || {}).terms || '', done = poS(o) === 'Completed', base = done ? o.receivedTs : o.eta, m = /^net\s*(\d+)/i.exec(t);
  if (m) return `Pay ${peso(o.total)} within ${m[1]} days after delivery${base ? (done ? ', by ' : ', by about ') + dayStr(base + m[1] * DAY) : ''}`;
  if (/50%/.test(t)) return `${peso(o.total / 2)} paid upfront when ordering, ${peso(o.total / 2)} on delivery`;
  if (/cash/i.test(t)) return `Pay ${peso(o.total)} in cash on delivery`;
  return 'Not set';
}
// Every supplier is in Bacolod, Talisay or Silay City, and the old "Net 15" term is now "Net 13".
function ensureSupplierDefaults() {
  if (!me || me.role !== 'admin' || !db.products.length) return;
  let ch = false;
  brandList().forEach(b => { const i = supInfo(b); if (!SUP_LOCS.includes(i.address)) { i.address = locOf(b); ch = true; } if (i.terms === 'Net 15') { i.terms = 'Net 13'; ch = true; } });
  if (ch) save();
}
// The portal moves an order to "Out for delivery" by itself once its arrival time is reached.
function autoAdvancePOs(quiet) {
  if (!me || me.role !== 'admin') return;
  const now = Date.now(); let n = 0;
  db.pos.forEach(o => {
    if (o.status === 'In transit') { o.status = 'Out for delivery'; n++; }
    else if (o.status === 'Ordered' && o.eta && o.eta <= now) { o.status = 'Out for delivery'; n++; log('Purchase order out for delivery', 'PO-' + o.no + ' (automatic)'); }
  });
  if (n) { save(); if (!quiet && (ui.view === 'suppliers' || ui.view === 'dashboard') && $('#modal').hidden) render(); }
}
const openPOs = () => db.pos.filter(o => poOpen(o));
const brandList = () => [...new Set(db.products.map(p => p.brand))].sort();
const bj = b => `decodeURIComponent('${encodeURIComponent(b).replace(/'/g, '%27')}')`;
const incoming = pid => openPOs().reduce((n, o) => n + o.items.filter(i => i.pid === pid).reduce((s, i) => s + i.q, 0), 0);
const incomingEta = pid => { const e = openPOs().filter(o => o.items.some(i => i.pid === pid)).map(o => o.eta); return e.length ? Math.min(...e) : 0; };
const dt = ts => new Date(ts).toLocaleString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const toLocalInput = ts => new Date(ts - new Date(ts).getTimezoneOffset() * MIN).toISOString().slice(0, 16);
function etaText(ts) {
  const a = new Date(), b = new Date(ts); a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0);
  const n = Math.round((b - a) / DAY);
  return n < 0 ? { t: `Overdue ${-n} day${n < -1 ? 's' : ''}`, c: 'out' } : n === 0 ? { t: 'Arrives today', c: 'low' } : n === 1 ? { t: 'Arrives tomorrow', c: 'low' } : { t: `In ${n} days`, c: 'Processing' };
}
function supInfo(b) { // brand details start blank; the admin fills in each brand's manager and information
  if (!db.sup[b]) db.sup[b] = { contact: '', phone: '', email: '', address: '', leadDays: '', terms: '', notes: '' };
  return db.sup[b];
}
const BRAND_MANAGERS = {"ZAVENTRA":"Alaric Venslow","ZAVYBOOK":"Kaelith Morvane","ZAVYRON":"Darius Ellowen","ZELVORA":"Zayden Corveth","ZENQORA":"Elric Vantrell","ZENTHRA":"Theron Ashvale","ZENTOBOOK":"Cassian Wrenford","ZENTOVA":"Lucien Valcrest","ZENTRAC":"Evander Solmere","ZENTRAVA":"Riven Halvorn","ZENTRIXA":"Cedric Norvale","ZENVORA":"Aeron Whitlock","ZEPHYRIX":"Tavian Roswell","ZEPQORA":"Kieran Vossler","ZEPTRIX":"Leoric Davenhall","ZEVCORE":"Silas Evermont","ZEVISION":"Darien Westvale","ZEVNIX":"Kaelen Thornwick","ZEVTRON":"Orlan Viremont","ZOLTARA":"Zevian Crosswell","ZORQEN":"Marcellus Veynor","ZPU Builds":"Alden Ravencroft","ZQORIX":"Jareth Solvane","ZUCONNECT":"Elian Stormwell","ZULINKA":"Corvin Ashford","ZUMATRA":"Vaelor Kingswell","ZUMETRIX":"Renwick Halcrest","ZUPHIXA":"Azriel Fenmore","ZUPHONIX":"Torian Blackmere","ZUPHORIA":"Valen Crestwood","ZUPIXEL":"Maelis Thornvale","ZUPTRON":"Seraphine Vellmont","ZUPULSE":"Elowen Marcrest","ZUQENTRA":"Lysandra Corvane","ZUVENTIX":"Aveline Westmore","ZYBRIDGE":"Calista Venshire","ZYGLIDE":"Isolde Ravelle","ZYKBOOK":"Evelisse Norwyn","ZYKRON":"Arielle Stormvale","ZYMBORA":"Virella Ashbourne","ZYNCORE":"Celestine Morvale","ZYNOVAIR":"Althea Vossmere","ZYNOVIEW":"Mirelle Davencrest","ZYNTARA":"Evelina Crossmere","ZYNTRIX":"Thalia Wrenvale","ZYQORA":"Zariah Bellmont","ZYROVEX":"Elara Whitmere","ZYVEXA":"Novelle Crestfall","ZYVORA":"Amaris Solveth"};
if (!db.mgrSeeded && db.products.length) { brandList().forEach(b => { const i = supInfo(b); if (!i.contact && BRAND_MANAGERS[b]) i.contact = BRAND_MANAGERS[b]; }); db.mgrSeeded = true; save(); } // one-time: fill in the brand managers (existing edits are kept)
const BRAND_INFO = {"ZAVENTRA":{"phone":"+63 939 555 7697","email":"alaric.venslow@zaventra.ph","address":"11 Mindanao Ave, Pasig City, Philippines","leadDays":11,"terms":"Cash on delivery","notes":"Ask for the latest price list with each order"},"ZAVYBOOK":{"phone":"+63 979 555 3202","email":"kaelith.morvane@zavybook.ph","address":"120 Shaw Blvd, Davao City, Philippines","leadDays":4,"terms":"Net 15","notes":"Ask for the latest price list with each order"},"ZAVYRON":{"phone":"+63 935 555 3376","email":"darius.ellowen@zavyron.ph","address":"98 Gil Puyat Ave, Makati City, Philippines","leadDays":11,"terms":"Net 30","notes":"Orders placed before 2 PM ship the same day"},"ZELVORA":{"phone":"+63 943 555 3029","email":"zayden.corveth@zelvora.ph","address":"139 Jose Abad Santos St, Pasig City, Philippines","leadDays":7,"terms":"Cash on delivery","notes":"Orders placed before 2 PM ship the same day"},"ZENQORA":{"phone":"+63 910 555 8290","email":"elric.vantrell@zenqora.ph","address":"105 Ayala Ave, Davao City, Philippines","leadDays":8,"terms":"50% upfront","notes":"Orders placed before 2 PM ship the same day"},"ZENTHRA":{"phone":"+63 936 555 9620","email":"theron.ashvale@zenthra.ph","address":"181 Gil Puyat Ave, Makati City, Philippines","leadDays":3,"terms":"Cash on delivery","notes":"Send resupply requests by email and confirm stock first"},"ZENTOBOOK":{"phone":"+63 949 555 9284","email":"cassian.wrenford@zentobook.ph","address":"170 Gil Puyat Ave, Makati City, Philippines","leadDays":5,"terms":"Net 15","notes":"Orders placed before 2 PM ship the same day"},"ZENTOVA":{"phone":"+63 947 555 1477","email":"lucien.valcrest@zentova.ph","address":"44 Jose Abad Santos St, Pasig City, Philippines","leadDays":11,"terms":"Net 30","notes":"Call the manager before sending large orders"},"ZENTRAC":{"phone":"+63 931 555 1756","email":"evander.solmere@zentrac.ph","address":"62 Shaw Blvd, Quezon City, Philippines","leadDays":11,"terms":"Net 15","notes":"Orders placed before 2 PM ship the same day"},"ZENTRAVA":{"phone":"+63 983 555 9705","email":"riven.halvorn@zentrava.ph","address":"11 Mindanao Ave, Pasig City, Philippines","leadDays":5,"terms":"50% upfront","notes":"Call the manager before sending large orders"},"ZENTRIXA":{"phone":"+63 993 555 1674","email":"cedric.norvale@zentrixa.ph","address":"72 Ayala Ave, Davao City, Philippines","leadDays":10,"terms":"Net 15","notes":"Send resupply requests by email and confirm stock first"},"ZENVORA":{"phone":"+63 915 555 8909","email":"aeron.whitlock@zenvora.ph","address":"129 Mindanao Ave, Pasig City, Philippines","leadDays":7,"terms":"Cash on delivery","notes":"Call the manager before sending large orders"},"ZEPHYRIX":{"phone":"+63 947 555 4773","email":"tavian.roswell@zephyrix.ph","address":"185 Mindanao Ave, Pasig City, Philippines","leadDays":9,"terms":"50% upfront","notes":"Ask for the latest price list with each order"},"ZEPQORA":{"phone":"+63 972 555 5170","email":"kieran.vossler@zepqora.ph","address":"95 Shaw Blvd, Davao City, Philippines","leadDays":8,"terms":"50% upfront","notes":"Orders placed before 2 PM ship the same day"},"ZEPTRIX":{"phone":"+63 992 555 7670","email":"leoric.davenhall@zeptrix.ph","address":"54 Shaw Blvd, Davao City, Philippines","leadDays":8,"terms":"Net 15","notes":"Orders placed before 2 PM ship the same day"},"ZEVCORE":{"phone":"+63 968 555 6677","email":"silas.evermont@zevcore.ph","address":"37 Mindanao Ave, Pasig City, Philippines","leadDays":11,"terms":"Cash on delivery","notes":"Orders placed before 2 PM ship the same day"},"ZEVISION":{"phone":"+63 965 555 4674","email":"darien.westvale@zevision.ph","address":"69 Shaw Blvd, Davao City, Philippines","leadDays":10,"terms":"50% upfront","notes":"Ask for the latest price list with each order"},"ZEVNIX":{"phone":"+63 974 555 2234","email":"kaelen.thornwick@zevnix.ph","address":"87 Shaw Blvd, Davao City, Philippines","leadDays":10,"terms":"Cash on delivery","notes":"Call the manager before sending large orders"},"ZEVTRON":{"phone":"+63 994 555 7333","email":"orlan.viremont@zevtron.ph","address":"25 Jose Abad Santos St, Pasig City, Philippines","leadDays":9,"terms":"50% upfront","notes":"Send resupply requests by email and confirm stock first"},"ZOLTARA":{"phone":"+63 967 555 5338","email":"zevian.crosswell@zoltara.ph","address":"111 Shaw Blvd, Davao City, Philippines","leadDays":12,"terms":"Cash on delivery","notes":"Orders placed before 2 PM ship the same day"},"ZORQEN":{"phone":"+63 969 555 8083","email":"marcellus.veynor@zorqen.ph","address":"77 Osmena Blvd, Mandaluyong City, Philippines","leadDays":4,"terms":"50% upfront","notes":"Ask for the latest price list with each order"},"ZPU Builds":{"phone":"+63 930 555 9608","email":"alden.ravencroft@zpubuilds.ph","address":"10 Gil Puyat Ave, Makati City, Philippines","leadDays":7,"terms":"Net 30","notes":"Ask for the latest price list with each order"},"ZQORIX":{"phone":"+63 953 555 2929","email":"jareth.solvane@zqorix.ph","address":"138 Jose Abad Santos St, Pasig City, Philippines","leadDays":7,"terms":"Net 15","notes":"Ask for the latest price list with each order"},"ZUCONNECT":{"phone":"+63 921 555 5613","email":"elian.stormwell@zuconnect.ph","address":"78 Commerce Ave, Cebu City, Philippines","leadDays":9,"terms":"Net 15","notes":"Send resupply requests by email and confirm stock first"},"ZULINKA":{"phone":"+63 998 555 8773","email":"corvin.ashford@zulinka.ph","address":"138 Osmena Blvd, Cebu City, Philippines","leadDays":9,"terms":"Net 15","notes":"Send resupply requests by email and confirm stock first"},"ZUMATRA":{"phone":"+63 974 555 5170","email":"vaelor.kingswell@zumatra.ph","address":"28 Ortigas Ave, Iloilo City, Philippines","leadDays":8,"terms":"Net 15","notes":"Orders placed before 2 PM ship the same day"},"ZUMETRIX":{"phone":"+63 994 555 1528","email":"renwick.halcrest@zumetrix.ph","address":"105 Ayala Ave, Quezon City, Philippines","leadDays":7,"terms":"50% upfront","notes":"Orders placed before 2 PM ship the same day"},"ZUPHIXA":{"phone":"+63 949 555 7259","email":"azriel.fenmore@zuphixa.ph","address":"41 Commerce Ave, Mandaluyong City, Philippines","leadDays":12,"terms":"Cash on delivery","notes":"Send resupply requests by email and confirm stock first"},"ZUPHONIX":{"phone":"+63 931 555 3680","email":"torian.blackmere@zuphonix.ph","address":"142 Ayala Ave, Quezon City, Philippines","leadDays":3,"terms":"Net 30","notes":"Send resupply requests by email and confirm stock first"},"ZUPHORIA":{"phone":"+63 972 555 4157","email":"valen.crestwood@zuphoria.ph","address":"172 Commerce Ave, Cebu City, Philippines","leadDays":11,"terms":"Net 15","notes":"Ask for the latest price list with each order"},"ZUPIXEL":{"phone":"+63 927 555 3713","email":"maelis.thornvale@zupixel.ph","address":"192 Mindanao Ave, Pasig City, Philippines","leadDays":9,"terms":"Net 15","notes":"Orders placed before 2 PM ship the same day"},"ZUPTRON":{"phone":"+63 974 555 7994","email":"seraphine.vellmont@zuptron.ph","address":"49 Shaw Blvd, Davao City, Philippines","leadDays":10,"terms":"50% upfront","notes":"Ask for the latest price list with each order"},"ZUPULSE":{"phone":"+63 994 555 2011","email":"elowen.marcrest@zupulse.ph","address":"48 Commerce Ave, Mandaluyong City, Philippines","leadDays":8,"terms":"Net 15","notes":"Orders placed before 2 PM ship the same day"},"ZUQENTRA":{"phone":"+63 980 555 2032","email":"lysandra.corvane@zuqentra.ph","address":"197 Ortigas Ave, Makati City, Philippines","leadDays":9,"terms":"Cash on delivery","notes":"Orders placed before 2 PM ship the same day"},"ZUVENTIX":{"phone":"+63 939 555 3219","email":"aveline.westmore@zuventix.ph","address":"181 Commerce Ave, Mandaluyong City, Philippines","leadDays":12,"terms":"Cash on delivery","notes":"Ask for the latest price list with each order"},"ZYBRIDGE":{"phone":"+63 968 555 6441","email":"calista.venshire@zybridge.ph","address":"165 Jose Abad Santos St, Pasig City, Philippines","leadDays":3,"terms":"Cash on delivery","notes":"Ask for the latest price list with each order"},"ZYGLIDE":{"phone":"+63 932 555 4692","email":"isolde.ravelle@zyglide.ph","address":"13 Gil Puyat Ave, Makati City, Philippines","leadDays":9,"terms":"Cash on delivery","notes":"Ask for the latest price list with each order"},"ZYKBOOK":{"phone":"+63 949 555 6978","email":"evelisse.norwyn@zykbook.ph","address":"183 Ortigas Ave, Iloilo City, Philippines","leadDays":12,"terms":"50% upfront","notes":"Send resupply requests by email and confirm stock first"},"ZYKRON":{"phone":"+63 923 555 2576","email":"arielle.stormvale@zykron.ph","address":"118 Ortigas Ave, Makati City, Philippines","leadDays":11,"terms":"Net 30","notes":"Send resupply requests by email and confirm stock first"},"ZYMBORA":{"phone":"+63 914 555 3869","email":"virella.ashbourne@zymbora.ph","address":"174 Mindanao Ave, Pasig City, Philippines","leadDays":7,"terms":"Net 15","notes":"Send resupply requests by email and confirm stock first"},"ZYNCORE":{"phone":"+63 950 555 6033","email":"celestine.morvale@zyncore.ph","address":"22 Commerce Ave, Cebu City, Philippines","leadDays":9,"terms":"Net 15","notes":"Orders placed before 2 PM ship the same day"},"ZYNOVAIR":{"phone":"+63 972 555 9906","email":"althea.vossmere@zynovair.ph","address":"186 Ortigas Ave, Iloilo City, Philippines","leadDays":6,"terms":"Net 30","notes":"Ask for the latest price list with each order"},"ZYNOVIEW":{"phone":"+63 981 555 1852","email":"mirelle.davencrest@zynoview.ph","address":"55 Ortigas Ave, Makati City, Philippines","leadDays":9,"terms":"50% upfront","notes":"Call the manager before sending large orders"},"ZYNTARA":{"phone":"+63 919 555 4657","email":"evelina.crossmere@zyntara.ph","address":"73 Mindanao Ave, Pasig City, Philippines","leadDays":11,"terms":"50% upfront","notes":"Call the manager before sending large orders"},"ZYNTRIX":{"phone":"+63 980 555 6667","email":"thalia.wrenvale@zyntrix.ph","address":"199 Osmena Blvd, Mandaluyong City, Philippines","leadDays":6,"terms":"Cash on delivery","notes":"Send resupply requests by email and confirm stock first"},"ZYQORA":{"phone":"+63 916 555 6569","email":"zariah.bellmont@zyqora.ph","address":"163 Osmena Blvd, Cebu City, Philippines","leadDays":7,"terms":"Cash on delivery","notes":"Send resupply requests by email and confirm stock first"},"ZYROVEX":{"phone":"+63 949 555 9273","email":"elara.whitmere@zyrovex.ph","address":"184 Osmena Blvd, Cebu City, Philippines","leadDays":9,"terms":"Net 30","notes":"Send resupply requests by email and confirm stock first"},"ZYVEXA":{"phone":"+63 947 555 6010","email":"novelle.crestfall@zyvexa.ph","address":"113 Gil Puyat Ave, Iloilo City, Philippines","leadDays":8,"terms":"Cash on delivery","notes":"Send resupply requests by email and confirm stock first"},"ZYVORA":{"phone":"+63 921 555 7188","email":"amaris.solveth@zyvora.ph","address":"186 Gil Puyat Ave, Makati City, Philippines","leadDays":7,"terms":"Net 30","notes":"Ask for the latest price list with each order"}};
if (!db.infoSeeded && db.products.length) { brandList().forEach(b => { const i = supInfo(b), d = BRAND_INFO[b]; if (d) Object.keys(d).forEach(k => { if (i[k] === "" || i[k] == null) i[k] = d[k]; }); }); db.infoSeeded = true; save(); } // one-time: fill in placeholder brand details (existing entries are kept)
const nset = x => x ? esc(x) : '<span class="muted">Not set</span>';
const adminOnly = () => me.role === 'admin' || (toast('Only the admin can do this'), false);
function brandStats(b) {
  const ps = db.products.filter(p => p.brand === b), os = db.pos.filter(o => o.brand === b), rec = os.filter(o => poS(o) === 'Completed' && o.receivedTs);
  return { ps, need: ps.filter(p => stat(p) !== 'in'), out: ps.filter(p => stat(p) === 'out').length, low: ps.filter(p => stat(p) === 'low').length, open: os.filter(o => poOpen(o)), cats: [...new Set(ps.map(p => p.cat))], avg: rec.length ? rec.reduce((s, o) => s + (o.receivedTs - o.ts) / DAY, 0) / rec.length : 0 };
}
const suggest = p => Math.max(0, Math.max(db.settings.threshold * 4, 10) - p.stock - incoming(p.id));
const unitCost = p => Math.round(p.price * 0.7);
const supTabSet = t => { ui.supTab = t; ui.q = ''; ui.page = 0; render(); };
const poSum = o => o.items.slice(0, 2).map(i => esc(i.name)).join(', ') + (o.items.length > 2 ? ` +${o.items.length - 2} more` : '');

VIEWS.suppliers = function () {
  ensureSupplierDefaults();
  if (ui.supTab === 'orders') ui.supTab = 'arrivals'; // the Transactions tab no longer exists
  const t = ui.supTab, q = ui.q.trim().toLowerCase(), tabs = [['brands', 'Supplier brands'], ['resupply', 'Needs resupply'], ['arrivals', 'Arrivals'], ['damaged', 'Damaged items']];
  let body = '', act = '<button class="btn" onclick="newPO()">+ Request resupply</button>';
  if (t === 'brands') {
    const list = brandList().filter(b => !q || b.toLowerCase().includes(q) || supInfo(b).contact.toLowerCase().includes(q));
    body = `<div class="tools"><input class="grow" id="sq" type="text" placeholder="Search supplier brand or manager" value="${esc(ui.q)}" oninput="upd('q',this.value,'#sq')"><span class="muted">${list.length} brands</span></div>
    <table class="tbl"><tr><th>Brand</th><th>Brand manager</th><th>Lead time</th><th>Products</th><th>Resupply</th><th>On order</th></tr>${pageOf(list).map(b => { const s = brandStats(b), i = supInfo(b); return `<tr class="click" onclick="brandDetail(${bj(b)})"><td><div class="pr"><span class="th" style="background:#e6f6f8;color:#0899b0">${esc(b.slice(0, 3))}</span><div><b>${esc(b)}</b><small>${s.cats.length} categor${s.cats.length === 1 ? 'y' : 'ies'} · ${esc(i.address)}</small></div></div></td><td>${i.contact ? esc(i.contact) : '<span class="muted">No manager set</span>'}<small>${esc(i.phone || i.email || '')}</small></td><td>${i.leadDays ? i.leadDays + ' days' : '<span class="muted">Not set</span>'}<small>${esc(i.terms)}</small></td><td>${s.ps.length}</td><td>${s.need.length ? pill(s.out ? 'out' : 'low', s.need.length + (s.need.length === 1 ? ' item' : ' items')) : pill('in', 'Stocked')}</td><td>${s.open.length ? `${s.open.length} order${s.open.length > 1 ? 's' : ''}<small>${etaText(Math.min(...s.open.map(o => o.eta))).t}</small>` : '<span class="muted">None</span>'}</td></tr>`; }).join('') || '<tr><td colspan="6"><div class="empty"><b>No brands found</b>Try a different search.</div></td></tr>'}</table>${pager(list.length)}`;
  } else if (t === 'resupply') {
    const list = db.products.filter(p => (ui.supStat === 'all' || (ui.supStat === 'out' ? stat(p) === 'out' : stat(p) !== 'in')) && (!q || pmatch(p, q))).sort((a, b) => a.stock - b.stock);
    body = `    <div class="tools"><input class="grow" id="rq" type="text" placeholder="Search products to resupply (name, SKU, brand, category)" value="${esc(ui.q)}" oninput="upd('q',this.value,'#rq')">
      <select onchange="upd('supStat',this.value)">${[['need', 'Low and out of stock'], ['out', 'Out of stock only'], ['all', 'All products']].map(a => `<option value="${a[0]}" ${ui.supStat === a[0] ? 'selected' : ''}>${a[1]}</option>`).join('')}</select></div>
    <table class="tbl"><tr><th>Product</th><th>Brand</th><th>Stock</th><th>Status</th><th>On order / arrival</th><th></th></tr>${pageOf(list).map(p => { const inc = incoming(p.id); return `<tr class="click" onclick="newPO(null,${p.id})"><td><div class="pr">${thumb(p)}<div><b>${esc(p.name)}</b><small>${p.sku}</small></div></div></td><td>${esc(p.brand)}<small>${esc(p.cat)}</small></td><td>${p.stock} units</td><td>${pill(stat(p), statLabel[stat(p)])}</td><td>${inc ? `<b>${inc} units</b><small>${dt(incomingEta(p.id))}</small>` : '<span class="muted">Nothing ordered</span>'}</td><td><button class="btn ghost" style="height:34px;padding:0 14px" onclick="event.stopPropagation();newPO(null,${p.id})">Order</button></td></tr>`; }).join('') || '<tr><td colspan="6"><div class="empty"><b>No products found</b>Nothing matches this search or filter.</div></td></tr>'}</table>${pager(list.length)}`;
  } else if (t === 'damaged') {
    // Damaged units from supplier deliveries. They were never added to stock, so they are not part of the inventory.
    const all = db.pos.flatMap(o => o.items.filter(i => i.damaged > 0).map(i => ({ o, i, amt: i.damaged * (i.cost || 0) }))).sort((x, y) => (y.o.receivedTs || 0) - (x.o.receivedTs || 0));
    const dst = l => { const e = l.o.extra || {}; return !e.retTs ? 'To return' : !e.refundTs ? 'Refund pending' : 'Refunded'; };
    const list = all.filter(l => !q || l.o.brand.toLowerCase().includes(q) || l.i.name.toLowerCase().includes(q) || ('po-' + l.o.no).includes(q));
    const units = all.reduce((s, l) => s + l.i.damaged, 0), owed = all.filter(l => dst(l) !== 'Refunded').reduce((s, l) => s + l.amt, 0), got = all.filter(l => dst(l) === 'Refunded').reduce((s, l) => s + l.amt, 0);
    act = '<button class="btn ghost" onclick="exportDamaged()">Export CSV</button>' + act;
    body = `<div class="ch"><div><h3>Damaged items</h3><small>Damaged on delivery. These are not in your inventory or stock counts.</small></div></div>
    <div class="row"><div><b>Damaged units</b><small>Across all supplier deliveries</small></div><div><b>${units}</b></div></div>
    <div class="row"><div><b>Money still to receive</b><small>From suppliers, for units not yet refunded</small></div><div><b>${peso(owed)}</b></div></div>
    <div class="row"><div><b>Money received</b><small>Refunds already recorded</small></div><div><b>${peso(got)}</b></div></div>
    <div class="tools" style="border-top:1px solid var(--line)"><input class="grow" id="dq" type="text" placeholder="Search product, brand or PO number" value="${esc(ui.q)}" oninput="upd('q',this.value,'#dq')"></div>
    <table class="tbl"><tr><th>Product</th><th>Brand</th><th>Purchase order</th><th>Damaged</th><th>Refund</th><th>Status</th></tr>${pageOf(list).map(l => `<tr class="click" onclick="poDetail(${l.o.no})"><td><b>${esc(l.i.name)}</b><small>Not in inventory</small></td><td>${esc(l.o.brand)}</td><td>PO-${l.o.no}<small>${l.o.receivedTs ? when(l.o.receivedTs) : ''}</small></td><td>${l.i.damaged} unit${l.i.damaged > 1 ? 's' : ''}</td><td><b>${peso(l.amt)}</b></td><td>${pill({ 'To return': 'Pending', 'Refund pending': 'Processing', Refunded: 'Completed' }[dst(l)], dst(l))}</td></tr>`).join('') || '<tr><td colspan="6"><div class="empty"><b>No damaged items</b>Units you mark as damaged when receiving stock appear here.</div></td></tr>'}</table>${pager(list.length)}`;
  } else {
    const list = openPOs().sort((a, b) => a.eta - b.eta).filter(o => !q || o.brand.toLowerCase().includes(q) || ('po-' + o.no).includes(q) || o.items.some(i => i.name.toLowerCase().includes(q)));
    const done = db.pos.filter(o => poS(o) === 'Completed').sort((a, b) => b.receivedTs - a.receivedTs);
    const cancelled = db.pos.filter(o => poS(o) === 'Cancelled').sort((a, b) => ((b.extra || {}).cancelledTs || b.ts) - ((a.extra || {}).cancelledTs || a.ts));
    act = '<button class="btn ghost" onclick="exportPOs()">Export CSV</button>' + act;
    body = `<div class="tools"><input class="grow" id="aq" type="text" placeholder="Search incoming brand, PO, or product" value="${esc(ui.q)}" oninput="upd('q',this.value,'#aq')"><span class="muted">${list.length} incoming</span></div>
    ${list.map(o => { const e = etaText(o.eta); return `<div class="row click" onclick="poDetail(${o.no})"><div><b>PO-${o.no} · ${esc(o.brand)}</b><small>${poSum(o)} · ${o.items.reduce((s, i) => s + i.q, 0)} units</small></div><div style="text-align:right">${pill(e.c, e.t)}<small style="margin-top:4px">${dt(o.eta)}</small></div></div>`; }).join('') || '<div class="empty"><b>No incoming orders</b>Orders you place will show their arrival time here.</div>'}
    ${done.length ? `<div class="ch" style="border-top:1px solid var(--line)"><div><h3>Completed</h3><small>Delivered orders that were added to stock</small></div></div>${done.map(o => `<div class="row click" onclick="poDetail(${o.no})"><div><b>PO-${o.no} · ${esc(o.brand)}</b><small>${poSum(o)}${poNote(o) ? ' · ' + esc(poNote(o)) : ''}</small></div><div style="text-align:right">${pill('Completed', 'Completed')}<small style="margin-top:4px">${when(o.receivedTs)}</small></div></div>`).join('')}` : ''}
    ${cancelled.length ? `<div class="ch" style="border-top:1px solid var(--line)"><div><h3>Cancelled</h3><small>Orders cancelled before they went out for delivery</small></div></div>${cancelled.map(o => `<div class="row click" onclick="poDetail(${o.no})"><div><b>PO-${o.no} · ${esc(o.brand)}</b><small>${poSum(o)}</small></div><div style="text-align:right">${pill('Cancelled', 'Cancelled')}<small style="margin-top:4px">${when((o.extra || {}).cancelledTs || o.ts)}</small></div></div>`).join('')}` : ''}`;
  }
  return head('Suppliers', 'Manage supplier brands, resupply low stock, and track when orders arrive.', act) +
    `<div class="tabs">${tabs.map(a => `<button class="${t === a[0] ? 'on' : ''}" onclick="supTabSet('${a[0]}')">${a[1]}</button>`).join('')}</div><div class="card">${body}</div>`;
};

function brandDetail(b) {
  const i = supInfo(b), s = brandStats(b), kv = (k, v) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
  const pos = db.pos.filter(o => o.brand === b).sort((x, y) => y.ts - x.ts).slice(0, 4);
  panel(esc(b), `<p class="muted">Supplier brand · ${s.ps.length} products in ${s.cats.length} categor${s.cats.length === 1 ? 'y' : 'ies'}</p>
    ${kv('Brand manager', nset(i.contact))}${kv('Phone', nset(i.phone))}${kv('Email', nset(i.email))}${kv('Location', nset(i.address))}${kv('Payment terms', nset(i.terms))}${kv('Standard lead time', i.leadDays ? i.leadDays + ' days' : nset(''))}${kv('Average actual delivery', s.avg ? s.avg.toFixed(1) + ' days' : 'No deliveries yet')}${i.notes ? kv('Notes', esc(i.notes)) : ''}
    <p class="sec">Stock health</p>${kv('Out of stock', s.out + ' products')}${kv('Low stock', s.low + ' products')}
    <p class="sec">Categories</p><p class="muted">${s.cats.map(esc).join(' · ')}</p>
    <p class="sec">Recent transactions</p>${pos.map(o => `<div class="kv"><span>PO-${o.no} · ${when(o.ts)}</span>${pill(poCls[poS(o)], poS(o))}</div>`).join('') || '<p class="muted">No transactions yet.</p>'}`,
    [{ l: 'Close' }, { l: 'Edit info', fn: () => editBrand(b) }, { l: 'Request resupply', c: '', fn: () => newPO(b) }], 'wide');
}
function editBrand(b) {
  if (!adminOnly()) return;
  const i = supInfo(b);
  modal(`${esc(b)} manager & info`, [{ n: 'contact', l: 'Brand manager (full name)', v: i.contact }, { n: 'phone', l: 'Phone', v: i.phone }, { n: 'email', l: 'Email', t: 'email', v: i.email }, { n: 'address', l: 'Location', opts: SUP_LOCS.map(x => [x, x]), v: i.address }, { n: 'leadDays', l: 'Standard lead time (days)', t: 'number', min: 1, v: i.leadDays }, { n: 'terms', l: 'Payment terms', opts: [['', 'Not set'], ...TERMS.map(x => [x, x])], v: i.terms }, { n: 'notes', l: 'Notes', v: i.notes }], 'Save', d => {
    if (d.leadDays !== '' && !(+d.leadDays >= 1)) return 'Lead time must be at least 1 day.';
    Object.assign(i, { contact: d.contact.trim(), phone: d.phone.trim(), email: d.email.trim(), address: d.address, leadDays: d.leadDays === '' ? '' : Math.floor(+d.leadDays), terms: d.terms, notes: d.notes.trim() });
    log('Supplier updated', b); toast('Brand info saved');
  });
}
function newPO(brand, pid) {
  if (!adminOnly()) return;
  const brands = brandList(); if (!brands.length) return toast('Add products first');
  const sel = pid && db.products.find(x => x.id === pid); if (sel) brand = sel.brand;
  brand = brand || ui.supBrand || brands[0];
  const m = $('#modal'), i = supInfo(brand), ps = db.products.filter(p => p.brand === brand).sort((a, b) => a.stock - b.stock);
  const need = ps.filter(p => stat(p) !== 'in').length;
  m.innerHTML = `<form class="mbox f xl" autocomplete="off"><h3>Request resupply</h3><p class="muted">Enter quantities for what you want to order. Unit costs are filled in below the shop price and can be changed.</p>
    <div class="po-top">
      <div><label>Supplier brand</label><select id="po_b">${brands.map(b => `<option value="${esc(b)}" ${b === brand ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></div>
      <div><label>Expected arrival (date and time)</label><input id="po_eta" type="datetime-local"></div>
      <div><label>Brand manager</label><input id="po_mgr" type="text" placeholder="Full name" value="${esc(i.contact)}"></div>
      <div><label>Payment terms</label><select id="po_terms">${TERMS.map(x => `<option ${x === (TERMS.includes(i.terms) ? i.terms : TERMS[0]) ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
      <div><label>Manager phone or email</label><input id="po_ct" type="text" placeholder="Phone or email" value="${esc(i.phone || i.email || '')}"></div>
    </div>
    <div class="po-bar"><input id="po_q" type="text" placeholder="Search this brand's products"><label class="chk"><input type="checkbox" id="po_need"> Low / out of stock only (${need})</label>
      <button type="button" class="btn ghost" id="po_sug">Fill suggested</button><button type="button" class="btn ghost" id="po_clr">Clear all</button></div>
    <div class="po-lines"><table class="tbl"><tr><th>Product</th><th>Stock</th><th>Qty</th><th>Unit cost (₱)</th><th class="r">Line total</th></tr>
    ${ps.map(p => `<tr data-s="${esc((p.name + ' ' + p.sku + ' ' + p.cat).toLowerCase())}" data-n="${stat(p) !== 'in' ? 1 : 0}" data-sg="${suggest(p)}" data-pr="${p.price}"><td><b>${esc(p.name)}</b><small>${esc(p.cat)}${incoming(p.id) ? ' · ' + incoming(p.id) + ' already on order' : ''}</small></td><td>${p.stock}<small>${statLabel[stat(p)]}</small></td><td><div class="stp"><button type="button" data-st="-1" aria-label="Less">−</button><input type="number" min="0" data-pid="${p.id}" data-k="q" placeholder="0"><button type="button" data-st="1" aria-label="More">+</button></div></td><td><input class="cost" type="number" min="0" data-pid="${p.id}" data-k="c" placeholder="0" value="${p.price ? unitCost(p) : ''}" data-def="${p.price ? unitCost(p) : ''}"><small class="sp">${p.price ? 'Shop price ' + peso(p.price) : 'No shop price set'}</small></td><td class="r lt">—</td></tr>`).join('') || '<tr><td colspan="5"><div class="empty">No products for this brand.</div></td></tr>'}</table></div>
    <label>Note (optional)</label><input id="po_n" type="text" placeholder="Reference number or delivery instructions">
    <div class="po-sum"><span id="po_cnt">No products selected</span><b id="po_t">₱0</b></div><p class="err" id="merr"></p>
    <div class="mact"><button type="button" class="btn ghost" id="mcancel">Cancel</button><button class="btn">Send resupply request</button></div></form>`;
  m.hidden = false; $('#mcancel').onclick = closeModal; $('#po_b').onchange = e => newPO(e.target.value);
  const f = m.querySelector('form'), rows = () => [...f.querySelectorAll('tr[data-s]')];
  const val = (r, k) => r.querySelector(`input[data-k="${k}"]`);
  const lines = () => rows().map(r => ({ pid: +val(r, 'q').dataset.pid, q: Math.floor(+val(r, 'q').value) || 0, cost: +val(r, 'c').value || 0 })).filter(l => l.q > 0);
  const tot = () => {
    rows().forEach(r => { const q = Math.floor(+val(r, 'q').value) || 0, c = +val(r, 'c').value || 0; r.classList.toggle('on', q > 0); r.classList.toggle('warn', +r.dataset.pr > 0 && c >= +r.dataset.pr); r.querySelector('.lt').textContent = q > 0 ? peso(q * c) : '—'; });
    const ls = lines(), u = ls.reduce((s, l) => s + l.q, 0);
    $('#po_cnt').textContent = ls.length ? `${ls.length} product${ls.length > 1 ? 's' : ''} · ${u} unit${u > 1 ? 's' : ''}` : 'No products selected';
    $('#po_t').textContent = peso(ls.reduce((s, l) => s + l.q * l.cost, 0));
  };
  const filt = () => { const v = $('#po_q').value.toLowerCase().trim().split(/\s+/).filter(Boolean), nd = $('#po_need').checked; rows().forEach(r => r.hidden = !(v.every(w => r.dataset.s.includes(w)) && (!nd || r.dataset.n === '1'))); };
  f.oninput = e => { if (e.target.id === 'po_q') filt(); else tot(); };
  f.onchange = e => { if (e.target.id === 'po_need') filt(); };
  f.onclick = e => {
    const b = e.target.closest('button[data-st]'); if (!b) return;
    const inp = b.parentElement.querySelector('input'); inp.value = Math.max(0, (Math.floor(+inp.value) || 0) + +b.dataset.st) || ''; tot();
  };
  $('#po_sug').onclick = () => { rows().forEach(r => { if (r.dataset.n === '1' && +r.dataset.sg > 0) val(r, 'q').value = r.dataset.sg; }); tot(); };
  $('#po_clr').onclick = () => { rows().forEach(r => { val(r, 'q').value = ''; val(r, 'c').value = val(r, 'c').dataset.def; }); tot(); };
  f.onsubmit = e => {
    e.preventDefault();
    const ls = lines(), etaTs = new Date($('#po_eta').value).getTime(), err = x => $('#merr').textContent = x;
    if (!ls.length) return err('Enter a quantity for at least one product.');
    if (!etaTs) return err('Choose the expected arrival date and time.');
    if (etaTs < Date.now() - DAY) return err('The arrival time cannot be in the past.');
    const b = $('#po_b').value, no = Math.max(5000, ...db.pos.map(o => o.no)) + 1;
    const items = ls.map(l => { const p = db.products.find(x => x.id === l.pid); return { pid: p.id, name: p.name, q: l.q, cost: l.cost }; });
    const mg = $('#po_mgr').value.trim(), ct = $('#po_ct').value.trim(), si = supInfo(b);
    if (mg) si.contact = mg; if (ct) { if (ct.includes('@')) si.email = ct; else si.phone = ct; } // keep the brand's manager details up to date
    db.pos.unshift({ no, brand: b, items, total: items.reduce((s, x) => s + x.q * x.cost, 0), status: 'Ordered', ts: Date.now(), eta: etaTs, note: $('#po_n').value.trim(), extra: { terms: $('#po_terms').value } });
    log('Resupply requested', `PO-${no} · ${b}`); toast(`Resupply request PO-${no} sent`); closeModal(); ui.supTab = 'arrivals'; ui.q = ''; ui.page = 0; if (ui.view !== 'suppliers') go('suppliers'); else render();
  };
  tot(); (pid ? f.querySelector(`input[data-pid="${pid}"][data-k="q"]`) : $('#po_mgr')).focus();
}
function poDetail(no) {
  const o = db.pos.find(x => x.no === no); if (!o) return;
  const open = poOpen(o), st = poS(o), ex = o.extra || {}, dmg = poDmg(o), e = etaText(o.eta), kv = (k, v) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
  const btns = [{ l: 'Close' }];
  // Status follows the schedule by itself. Cancel is only offered until the order goes out for delivery.
  if (canCancelPO(o)) btns.push({ l: 'Cancel order', c: 'danger', fn: () => confirmBox(`Cancel PO-${no} to ${esc(o.brand)}? Nothing will be added to stock or expenses.${/50%/.test(ex.terms || (db.sup[o.brand] || {}).terms || '') ? ' You already paid ' + peso(o.total / 2) + ' upfront, so ask the supplier for that refund.' : ''} You cannot cancel it once it is out for delivery.`, 'Yes, cancel order', () => cancelPO(no)) });
  if (open) btns.push({ l: 'Receive stock', c: '', fn: () => receivePO(no) });
  if (st === 'Completed' && dmg && !ex.retTs) btns.push({ l: 'Return damaged items', c: '', fn: () => returnDamaged(no) });
  if (st === 'Completed' && dmg && ex.retTs && !ex.refundTs) btns.push({ l: 'Receive refund', c: '', fn: () => receiveRefund(no) });
  panel(`Purchase order PO-${o.no}`, `<p class="muted">Placed ${when(o.ts)}</p>${kv('Supplier brand', esc(o.brand))}<div class="kv"><span>Status</span>${pill(poCls[st], st)}</div>
    ${open ? `<div class="kv"><span>Expected arrival</span><div style="text-align:right"><b>${dt(o.eta)}</b>${pill(e.c, e.t)}</div></div>` : st === 'Completed' ? kv('Received', dt(o.receivedTs)) : ''}${st === 'Cancelled' ? kv('Cancelled', dt(ex.cancelledTs || o.ts)) : ''}${open && !canCancelPO(o) ? '<p class="muted" style="margin:4px 0 8px">This order is out for delivery, so it can no longer be cancelled.</p>' : ''}${o.note ? kv('Note', esc(o.note)) : ''}
    ${kv('Payment terms', esc(ex.terms || (db.sup[o.brand] || {}).terms || 'Not set'))}<p class="muted" style="margin:-4px 0 8px">${esc(payInfo(o))}</p>
    <p class="sec">Items</p>${o.items.map(i => `<div class="kv"><span>${esc(i.name)} × ${i.q}<small>${peso(i.cost)} each${i.damaged ? ' · ' + i.damaged + ' damaged' : ''}</small></span><b>${peso(i.q * i.cost)}</b></div>`).join('')}${kv('Total', peso(o.total))}
    ${dmg ? `<p class="sec">Damaged items</p>${kv('Damaged units', dmg)}${kv('Money to receive from supplier', peso(ex.refund || 0))}${kv('Returned to supplier', ex.retTs ? dt(ex.retTs) : 'Not yet')}${kv('Refund received', ex.refundTs ? dt(ex.refundTs) : 'Not yet')}` : ''}`, btns, 'wide');
}
function cancelPO(no) {
  const o = db.pos.find(x => x.no === no); if (!o) return;
  autoAdvancePOs(true); // if the arrival time has just passed, the order is already out for delivery
  if (!canCancelPO(o)) { toast(`PO-${no} is already out for delivery and can no longer be cancelled.`); return render(); }
  o.status = 'Cancelled'; o.extra = { ...(o.extra || {}), cancelledTs: Date.now() };
  log('Purchase order cancelled', 'PO-' + no); toast(`PO-${no} cancelled`); render();
}
function receivePO(no) {
  const o = db.pos.find(x => x.no === no); if (!o) return;
  modal(`Receive PO-${no}`, o.items.map((it, i) => ({ n: 'd' + i, l: `${esc(it.name)}: ${it.q} ordered. How many arrived damaged?`, t: 'number', min: 0, v: 0 })), 'Receive stock', d => {
    const dm = o.items.map((it, i) => Math.floor(+d['d' + i]) || 0);
    if (dm.some((x, i) => x < 0 || x > o.items[i].q)) return 'Damaged units cannot be more than the units ordered.';
    setPO(no, 'Completed', dm);
  }, 'Good units are added to your stock. Damaged units are not added to stock; you can return them to the supplier and receive money back for them.');
}
function setPO(no, s, dm) {
  const o = db.pos.find(x => x.no === no); if (!o) return;
  o.status = s;
  if (s === 'Completed') {
    o.receivedTs = Date.now(); let refund = 0;
    o.items.forEach((it, i) => {
      const bad = (dm && dm[i]) || 0, ok = it.q - bad; it.damaged = bad; refund += bad * (it.cost || 0);
      const p = db.products.find(x => x.id === it.pid); if (!p || ok <= 0) return;
      p.stock += ok; p.upd = Date.now(); db.adj.unshift({ name: p.name, delta: ok, reason: 'Supplier delivery PO-' + no, by: me.name, ts: Date.now() });
    });
    o.extra = { ...(o.extra || {}), refund };
    log('Purchase order completed', 'PO-' + no + (poDmg(o) ? ' · ' + poDmg(o) + ' damaged' : ''));
    toast(`PO-${no} completed` + (poDmg(o) ? `. ${poDmg(o)} damaged: return them to the supplier` : ''));
    closeModal(); ui.q = ''; ui.expCat = ''; ui.expMonth = ''; go('expenses'); showPOExpense(no); return;
  }
  log('Purchase order ' + s.toLowerCase(), 'PO-' + no); toast(`PO-${no} ${s.toLowerCase()}`); render();
}
// The database adds the expense for a received order a moment after the save, so reload Expenses until it appears.
function showPOExpense(no) {
  let tries = 0;
  const look = async () => { await loadExpenses(); if (ui.view !== 'expenses' || (ui.expenses || []).some(e => e.po_no === no) || ++tries > 6) return; setTimeout(look, 1500); };
  setTimeout(look, 1000);
}
function returnDamaged(no) {
  const o = db.pos.find(x => x.no === no); if (!o) return;
  panel('Return damaged items', `<p class="muted">Return <b>${poDmg(o)}</b> damaged unit${poDmg(o) > 1 ? 's' : ''} from PO-${no} to ${esc(o.brand)}? The supplier then owes you <b>${peso((o.extra || {}).refund || 0)}</b>.</p>`,
    [{ l: 'Back' }, { l: 'Return to supplier', c: '', fn: () => { o.extra = { ...(o.extra || {}), retTs: Date.now() }; log('Damaged items returned to supplier', 'PO-' + no); toast('Damaged items marked as returned'); render(); } }]);
}
function receiveRefund(no) {
  const o = db.pos.find(x => x.no === no); if (!o) return;
  const amt = (o.extra || {}).refund || 0;
  panel('Receive refund', `<p class="muted">${poDmg(o)} damaged unit${poDmg(o) > 1 ? 's' : ''} were returned to ${esc(o.brand)}. Record the <b>${peso(amt)}</b> you received back from the supplier?</p>`,
    [{ l: 'Back' }, { l: 'Record refund', c: '', fn: () => { o.extra = { ...(o.extra || {}), refundTs: Date.now() }; log('Supplier refund received', 'PO-' + no + ' · ' + peso(amt)); toast(peso(amt) + ' refund recorded'); render(); } }]);
}
function exportDamaged() { downloadCSV('zpu-damaged-items.csv', [['PO', 'Brand', 'Product', 'Damaged units', 'Refund due', 'Returned to supplier', 'Refund received'], ...db.pos.flatMap(o => o.items.filter(i => i.damaged > 0).map(i => { const e = o.extra || {}; return ['PO-' + o.no, o.brand, i.name, i.damaged, i.damaged * (i.cost || 0), e.retTs ? dt(e.retTs) : '', e.refundTs ? dt(e.refundTs) : '']; }))]); }
function exportPOs() { downloadCSV('zpu-purchase-orders.csv', [['PO', 'Brand', 'Units', 'Total', 'Status', 'Payment terms', 'Ordered', 'Expected arrival', 'Received', 'Damaged units', 'Refund due', 'Returned to supplier', 'Refund received'], ...db.pos.map(o => { const x = o.extra || {}; return ['PO-' + o.no, o.brand, o.items.reduce((s, i) => s + i.q, 0), o.total, poS(o), x.terms || '', dt(o.ts), dt(o.eta), o.receivedTs ? dt(o.receivedTs) : '', poDmg(o), x.refund || 0, x.retTs ? dt(x.retTs) : '', x.refundTs ? dt(x.refundTs) : '']; })]); }

/* ---------- restore session ---------- */
const tok = SBON ? null : sessionStorage.getItem('zpu_token');
if (SBON) ZSB.restore().then(async u => { if (!u) return; await ZSB.load(db); ZSB.subscribe(); start(u); autoAdvanceOrders(); });
if (tok === 'local') {
  local = true;
  const u = db.users.find(x => x.email === sessionStorage.getItem('zpu_email') && x.active !== false);
  if (u) start({ name: u.name, email: u.email, role: u.role });
} else if (tok) fetch('/api/me', { headers: { Authorization: 'Bearer ' + tok } }).then(r => r.ok ? r.json() : null).then(u => { if (u) start(u); }).catch(() => {});

// ---------- Order status ----------
// Orders no longer move by themselves. Staff press Process, then Out for delivery, on the order receipt.
// Out for delivery can only be pressed after Process. After 2 hours an order still waiting is flagged Overdue.
// The customer taps "Order received" on the store, which sets the order to Completed.
const DELIVERY_FIRST_DAY = 3;   // keep equal to the first number of DELIVERY_DAYS on the store site (and in 06_order_automation.sql)
const deliveryDay = ts => { const d = new Date(ts); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + DELIVERY_FIRST_DAY); return d.getTime(); };
// Moves this portal's orders along by itself (used when the database function is not installed yet, and in browser-only mode)
function autoAdvanceLocal() { return []; }   // kept so older calls still work; it no longer changes any order
async function autoAdvanceOrders() {
  if (!me) return;
  autoAdvancePOs();   // purchase orders (suppliers) keep their own schedule; customer orders are handled by staff
}
setInterval(() => { if (!document.hidden) { autoAdvanceOrders(); loadReturns(); } }, 60000);

// ---------- Returns & refunds ----------
const RETURN_STATUSES = ['Requested', 'Approved', 'Returned', 'Rejected'];
const RETURN_CLS = { Requested: 'Pending', Approved: 'Processing', Received: 'Out for delivery', Returned: 'Completed', Rejected: 'Cancelled' };
// Older rows may still say "Refunded"; the manager side always shows that as "Returned".
const retStatus = r => r.status === 'Refunded' ? 'Returned' : r.status;
// Fixed message for the customer. Managers cannot edit it.
const RETURN_THANKS = 'Thank you for shopping with us, and we apologize for any inconvenience!';
const retItem = r => (r.order_items && r.order_items.name) || (db.products.find(p => p.id === r.product_id) || {}).name || 'Item';
const retCustomer = r => (db.orders.find(o => o.no === r.order_no) || {}).customer || '';
const openReturns = () => ui.returns.filter(r => r.status === 'Requested').length;
const softRender = () => { const a = document.activeElement; if (!(a && ['INPUT', 'SELECT', 'TEXTAREA'].includes(a.tagName) && $('#main').contains(a))) render(); };
async function loadReturns() {
  if (!SBON || !me) return;
  try {
    const { data, error } = await ZSB.client.from('order_returns').select('*, order_items(name, unit_price)').order('id', { ascending: false }).limit(500);
    if (error) throw error;
    ui.returns = data || []; ui.returnsErr = '';
  } catch (e) { ui.returnsErr = e.message || String(e); }
  if ($('#modal').hidden) softRender();
}
async function returnAction(r, action, amount = null, note = null, quiet = false) {
  const { error } = await ZSB.client.rpc('process_return', { p_id: r.id, p_action: action, p_amount: amount, p_note: note });
  if (error) { toast(error.message); return error.message; }
  if (!quiet) {
    log('Return ' + { approve: 'approved', reject: 'rejected', received: 'received', refund: 'returned and refunded' }[action], '#ZPU-' + r.order_no + ' · R-' + r.id);
    toast('Return updated');
    await loadReturns();
  }
  return '';
}
// One step: item received -> money goes back to the customer. The item is NOT added back to stock.
async function completeReturn(r) {
  const amount = Number(r.refund_amount) || 0;
  if (r.status === 'Approved') { const e = await returnAction(r, 'received', null, null, true); if (e) return e; }
  const e2 = await returnAction(r, 'refund', amount, RETURN_THANKS, true);
  if (e2) { await loadReturns(); return e2; }
  log('Return received and refunded', '#ZPU-' + r.order_no + ' · R-' + r.id + ' · ' + peso(amount) + ' · not restocked');
  toast('Item received and ' + peso(amount) + ' refunded');
  await loadReturns();
  return '';
}
function confirmReturn(r) {
  const o = db.orders.find(x => x.no === r.order_no) || {}, online = /\(Paid\)/.test(o.pay || '');
  panel('Receive item and refund', `<p class="muted">Confirm that the returned item <b>${esc(retItem(r))} × ${r.qty}</b> has been received. <b>${peso(r.refund_amount)}</b> is refunded to the customer right away${online ? ' (credited to their wallet)' : ' (cash on delivery: hand the money to the customer yourself)'}.</p>
    <p class="muted"><b>The item will not go back into stock or inventory.</b></p>
    <div class="kv"><span>Message to customer</span><b style="text-align:right;max-width:260px">${RETURN_THANKS}</b></div>`,
    [{ l: 'Cancel' }, { l: 'Receive & refund', c: '', fn: () => completeReturn(r) }]);
}
function returnDetail(id) {
  const r = ui.returns.find(x => x.id === id); if (!r) return;
  const o = db.orders.find(x => x.no === r.order_no) || {};
  const st = retStatus(r), btns = [{ l: 'Close' }];
  if (st === 'Requested') btns.push({ l: 'Approve', c: '', fn: () => returnAction(r, 'approve') }, { l: 'Reject', c: 'danger', fn: () => rejectReturn(r) });
  if (st === 'Approved') btns.push({ l: 'Receive item & refund', c: '', fn: () => confirmReturn(r) }, { l: 'Reject', c: 'danger', fn: () => rejectReturn(r) });
  if (st === 'Received') btns.push({ l: 'Refund', c: '', fn: () => confirmReturn(r) });
  // Returned and Rejected are locked: no more actions.
  const online = /\(Paid\)/.test(o.pay || '');
  panel(`Return R-${r.id}`, `<p class="muted">Requested ${when(Number(r.requested_ts))}</p>
    <div class="kv"><span>Order</span><b>#ZPU-${r.order_no}</b></div><div class="kv"><span>Customer</span><b>${esc(retCustomer(r))}</b></div>
    <div class="kv"><span>Product</span><b>${esc(retItem(r))} × ${r.qty}</b></div><div class="kv"><span>Reason</span><b style="text-align:right">${esc(r.reason || '')}</b></div>
    <div class="kv"><span>Payment method</span><b>${esc(o.pay || '')}</b></div><div class="kv"><span>Status</span>${pill(RETURN_CLS[st], st)}</div>
    <div class="kv"><span>Refund amount</span><b>${peso(r.refund_amount)}</b></div>${r.processed_by ? `<div class="kv"><span>Handled by</span><b>${esc(r.processed_by)}</b></div>` : ''}${r.note ? `<div class="kv"><span>Message to customer</span><b style="text-align:right">${esc(r.note)}</b></div>` : ''}
    ${st === 'Returned' ? '<p class="muted" style="margin-top:10px">This item was returned and refunded. It is not added back to stock.</p>' : ''}
    ${st === 'Approved' || st === 'Received' ? `<p class="muted" style="margin-top:10px">When the item is received, the refund is sent right away (${online ? 'credited to the customer\'s wallet' : 'cash on delivery: give the customer their money yourself'}). The item does not go back into stock.</p>` : ''}`, btns);
}
function rejectReturn(r) {
  modal(`Reject return R-${r.id}`, [{ n: 'note', l: 'Reason for rejecting (optional)' }], 'Reject return', d => returnAction(r, 'reject', null, d.note));
}
const returnRows = list => [['Return', 'Order', 'Customer', 'Product', 'Qty', 'Reason', 'Status', 'Refund', 'Requested'], ...list.map(r => ['R-' + r.id, 'ZPU-' + r.order_no, retCustomer(r), retItem(r), r.qty, r.reason || '', retStatus(r), r.refund_amount, new Date(Number(r.requested_ts)).toLocaleString('en-PH')])];
function exportReturns() { downloadCSV('zpu-returns.csv', returnRows(ui.returns)); }
function exportReturned() { downloadCSV('zpu-returned-items.csv', returnRows(ui.returns.filter(r => retStatus(r) === 'Returned'))); }

// ---------- Sales & orders: one page, three tabs ----------
// Orders = every sale. Returns = return requests still being handled (Requested, Approved, Rejected).
// Returned items = returns that were received and refunded. Each record shows in exactly one tab.
const ordTabSet = t => { ui.ordTab = t; ui.q = ''; ui.page = 0; render(); };
const retMatch = (r, q) => !q || ('#zpu-' + r.order_no).includes(q) || retItem(r).toLowerCase().includes(q) || retCustomer(r).toLowerCase().includes(q) || String(r.reason || '').toLowerCase().includes(q);
const retEmpty = (title, hint, offline) => `<tr><td colspan="7"><div class="empty"><b>${SBON ? (ui.returnsErr ? 'Could not load returns' : title) : offline}</b>${SBON ? esc(ui.returnsErr || hint) : 'Connect Supabase in shared/config.js to use returns.'}</div></td></tr>`;
VIEWS.orders = function () {
  const q = ui.q.toLowerCase();
  if (!['orders', 'returns', 'returned'].includes(ui.ordTab)) ui.ordTab = 'orders';
  const t = ui.ordTab, open = ui.returns.filter(r => retStatus(r) !== 'Returned'), done = ui.returns.filter(r => retStatus(r) === 'Returned');
  const tabs = [['orders', 'Orders', db.orders.length], ['returns', 'Returns', open.length], ['returned', 'Returned items', done.length]];
  let sub, act, body;
  if (t === 'orders') {
    const list = sorter('orders', [...db.orders].sort((a, b) => b.ts - a.ts).filter(o =>
      (!q || ('#zpu-' + o.no).includes(q) || o.customer.toLowerCase().includes(q) || orderProductText(o).toLowerCase().includes(q)) &&
      (!ui.ordStatus || o.status === ui.ordStatus) && (!ui.ordDate || sameDay(o.ts, ui.ordDate + 'T00:00:00'))));
    sub = 'Review transactions and process authorized order actions. Select an order for details.';
    act = '<button class="btn ghost" onclick="exportOrders()">Export CSV</button>';
    body = `<div class="tools"><input class="grow" id="oq" type="text" placeholder="Search order number, customer or product" value="${esc(ui.q)}" oninput="upd('q',this.value,'#oq')">
      <select onchange="upd('ordStatus',this.value)"><option value="">All statuses</option>${ORDER_STATUSES.map(s => `<option ${ui.ordStatus === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <input type="date" value="${ui.ordDate}" onchange="upd('ordDate',this.value)"></div>
    <table class="tbl"><tr>${sth('orders', 'no', 'Order')}${sth('orders', 'customer', 'Customer')}<th>Products</th>${sth('orders', 'pay', 'Payment method')}${sth('orders', 'total', 'Price')}${sth('orders', 'status', 'Status')}</tr>
    ${list.map(o => `<tr class="click" onclick="orderDetail(${o.no})"><td><b>#ZPU-${o.no}</b><small>${when(o.ts)}</small></td><td><b>${esc(o.customer)}</b></td><td>${orderLines(o).map(l => `<div>${esc(l)}</div>`).join('') || '<small>Not itemized</small>'}</td><td>${esc(o.pay)}</td><td><b>${peso(o.total)}</b></td>
      <td>${pill(o.status, o.status)}${orderFlag(o)}</td></tr>`).join('') || '<tr><td colspan="6"><div class="empty"><b>No orders found</b>Adjust the filters or check back when customers place orders.</div></td></tr>'}</table>`;
  } else if (t === 'returns') {
    const stats = RETURN_STATUSES.filter(s => s !== 'Returned');
    const list = sorter('returns', open.filter(r => (!ui.retStatus || retStatus(r) === ui.retStatus) && retMatch(r, q)));
    sub = 'Return requests being handled. Approve, receive the item and refund the customer; once refunded, a return moves to Returned items.';
    act = '<button class="btn ghost" onclick="exportReturns()">Export CSV</button>';
    body = `<div class="tools"><input class="grow" id="rq2" type="text" placeholder="Search order, customer, product or reason" value="${esc(ui.q)}" oninput="upd('q',this.value,'#rq2')">
      <select onchange="upd('retStatus',this.value)"><option value="">All open statuses</option>${stats.map(s => `<option ${ui.retStatus === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
    <table class="tbl"><tr>${sth('returns', 'id', 'Return')}${sth('returns', 'order_no', 'Order')}<th>Customer</th><th>Product</th>${sth('returns', 'qty', 'Qty')}<th>Reason</th>${sth('returns', 'refund_amount', 'Refund')}${sth('returns', 'status', 'Status')}</tr>
    ${pageOf(list).map(r => `<tr class="click" onclick="returnDetail(${r.id})"><td><b>R-${r.id}</b><small>${when(Number(r.requested_ts))}</small></td><td>#ZPU-${r.order_no}</td><td>${esc(retCustomer(r))}</td><td>${esc(retItem(r))}</td><td>${r.qty}</td><td>${esc(r.reason || '')}</td><td><b>${peso(r.refund_amount)}</b></td><td>${pill(RETURN_CLS[retStatus(r)], retStatus(r))}</td></tr>`).join('') || retEmpty('No open return requests', done.length ? 'Refunded items are listed under Returned items.' : 'Return requests from customers appear here.', 'Returns need Supabase')}</table>${pager(list.length)}`;
  } else {
    const list = sorter('returned', done.filter(r => retMatch(r, q)));
    const units = done.reduce((s, r) => s + Number(r.qty || 0), 0), money$ = done.reduce((s, r) => s + Number(r.refund_amount || 0), 0);
    sub = 'Products that were received back and refunded. They are never added back to stock or inventory.';
    act = '<button class="btn ghost" onclick="exportReturned()">Export CSV</button>';
    body = `<div class="row"><div><b>Returned units</b><small>Removed from sellable stock for good</small></div><div><b>${units}</b></div></div>
    <div class="row"><div><b>Total refunded</b><small>Money sent back to customers</small></div><div><b>${peso(money$)}</b></div></div>
    <div class="tools"><input class="grow" id="rq3" type="text" placeholder="Search order, customer, product or reason" value="${esc(ui.q)}" oninput="upd('q',this.value,'#rq3')"></div>
    <table class="tbl"><tr>${sth('returned', 'id', 'Return')}${sth('returned', 'order_no', 'Order')}<th>Customer</th><th>Product</th>${sth('returned', 'qty', 'Qty')}<th>Reason</th>${sth('returned', 'refund_amount', 'Refunded')}</tr>
    ${pageOf(list).map(r => `<tr class="click" onclick="returnDetail(${r.id})"><td><b>R-${r.id}</b><small>${when(Number(r.requested_ts))}</small></td><td>#ZPU-${r.order_no}</td><td>${esc(retCustomer(r))}</td><td>${esc(retItem(r))}</td><td>${r.qty}</td><td>${esc(r.reason || '')}</td><td><b>${peso(r.refund_amount)}</b></td></tr>`).join('') || retEmpty('No returned items yet', 'Items that were received back and refunded appear here.', 'Returned items need Supabase')}</table>${pager(list.length)}`;
  }
  return head('Sales & orders', sub, act) +
    `<div class="tabs">${tabs.map(a => `<button class="${t === a[0] ? 'on' : ''}" onclick="ordTabSet('${a[0]}')">${a[1]}<span class="cnt${a[0] === 'returns' && a[2] ? ' hot' : ''}">${a[2]}</span></button>`).join('')}</div><div class="card">${body}</div>`;
};

// ---------- Expenses (admin only) ----------
const EXPENSE_CATEGORIES = ['Inventory purchase', 'Delivery', 'Rent', 'Utilities', 'Salaries', 'Marketing', 'Maintenance', 'Other'];
const expDate = d => new Date(String(d) + 'T00:00:00').toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
async function loadExpenses() {
  if (!SBON || !me || me.role !== 'admin') return;
  try {
    const { data, error } = await ZSB.client.from('expenses').select('*').order('expense_date', { ascending: false }).order('id', { ascending: false }).limit(1000);
    if (error) throw error;
    ui.expenses = data || []; ui.expensesErr = '';
  } catch (e) { ui.expensesErr = e.message || String(e); }
  if ($('#modal').hidden) softRender();
}
function addExpense() {
  if (!SBON) return toast('Expenses need Supabase to be connected.');
  const today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  modal('Add expense', [
    { n: 'date', l: 'Date', t: 'date', v: today.toISOString().slice(0, 10) },
    { n: 'category', l: 'Category', opts: EXPENSE_CATEGORIES.map(c => [c, c]) },
    { n: 'description', l: 'Description (optional)' },
    { n: 'amount', l: 'Amount (₱)', t: 'number', min: 0, step: '0.01' },
    { n: 'vat', l: 'VAT', opts: [['0', 'No VAT'], ['1', 'Amount includes 12% VAT']] },
    { n: 'reference', l: 'Reference or receipt number (optional)' }
  ], 'Save expense', async d => {
    const amount = Number(d.amount);
    if (!d.date) return 'Choose a date.';
    if (!(amount > 0)) return 'Enter an amount greater than zero.';
    const vat = d.vat === '1' ? Math.round((amount - amount / 1.12) * 100) / 100 : 0;
    const { error } = await ZSB.client.from('expenses').insert({ expense_date: d.date, category: d.category, description: d.description.trim() || null, amount, vat_amount: vat, reference: d.reference.trim() || null });
    if (error) return error.message;
    log('Expense added', d.category + ' · ' + peso(amount)); toast('Expense saved');
    await loadExpenses();
  });
}
function expenseDetail(id) {
  const e = ui.expenses.find(x => x.id === id); if (!e) return;
  const btns = [{ l: 'Close' }];
  if (!e.po_no) btns.push({ l: 'Delete', c: 'danger', fn: () => confirmBox(`Delete this ${peso(e.amount)} expense?`, 'Delete', async () => {
    const { error } = await ZSB.client.from('expenses').delete().eq('id', e.id);
    if (error) return toast(error.message);
    log('Expense deleted', e.category + ' · ' + peso(e.amount)); toast('Expense deleted'); loadExpenses();
  }) });
  panel('Expense', `<p class="muted">${expDate(e.expense_date)}</p><div class="kv"><span>Category</span><b>${esc(e.category)}</b></div>${e.description ? `<div class="kv"><span>Description</span><b style="text-align:right">${esc(e.description)}</b></div>` : ''}${e.supplier_brand ? `<div class="kv"><span>Supplier</span><b>${esc(e.supplier_brand)}</b></div>` : ''}${e.reference ? `<div class="kv"><span>Reference</span><b>${esc(e.reference)}</b></div>` : ''}<div class="kv"><span>Amount</span><b>${peso(e.amount)}</b></div><div class="kv"><span>VAT included</span><b>${Number(e.vat_amount) ? peso(e.vat_amount) : 'None'}</b></div>${e.po_no ? '<p class="muted" style="margin-top:10px">Added automatically when this supplier order was received, so it cannot be deleted here.</p>' : ''}`, btns);
}
function exportExpenses() { downloadCSV('zpu-expenses.csv', [['Date', 'Category', 'Description', 'Supplier', 'Reference', 'Amount', 'VAT'], ...ui.expenses.map(e => [e.expense_date, e.category, e.description || '', e.supplier_brand || '', e.reference || '', e.amount, e.vat_amount])]); }
document.head.insertAdjacentHTML('beforeend', '<style>@media(min-width:981px){.reps{grid-template-columns:repeat(5,1fr)}}</style>');