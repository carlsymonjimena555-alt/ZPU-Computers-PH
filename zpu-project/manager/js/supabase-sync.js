/* =====================================================================
   ZPU management portal <-> Supabase
   Load AFTER the Supabase library and ../shared/config.js, BEFORE app.js.

   The portal keeps working on its in-memory `db` object exactly as before.
   This file (1) signs people in with Supabase Auth, (2) fills `db` from the
   database, (3) saves every change you make back to the database, and
   (4) refreshes the portal when a customer places an order.

   If config.js is left blank, window.ZSB.on is false and the portal keeps
   its old browser-only behaviour.
   ===================================================================== */
(() => {
  'use strict';
  const cfg = (typeof window !== 'undefined' && window.ZPU_CONFIG) || {};
  const lib = typeof window !== 'undefined' && window.supabase;
  const ZSB = { on: !!(cfg.url && cfg.anonKey && lib && lib.createClient) };
  window.ZSB = ZSB;
  if (!ZSB.on) return;

  const sb = lib.createClient(cfg.url, cfg.anonKey, { auth: { storageKey: 'zpu-manager-auth', persistSession: true, autoRefreshToken: true } });
  ZSB.client = sb;
  // Product photos: upload one picture to the public "product-images" folder and return its web address
  ZSB.uploadProductImage = async (blob, id) => {
    const path = id + '-' + Date.now() + '.jpg';
    const { error } = await sb.storage.from('product-images').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
    if (error) throw error;
    return sb.storage.from('product-images').getPublicUrl(path).data.publicUrl;
  };
  ZSB.onError = () => {};   // app.js replaces these
  ZSB.onInfo = () => {};
  ZSB.onRemote = () => {};

  let role = null, dbRef = null, flushing = false, again = false, timer = null, retry = null, lastToast = 0;
  const N = v => (v == null || v === '' ? 0 : Number(v));

  // ---- delivery date + "customer received it" columns on the customer side's orders table ----
  // The portal looks for the first of these column names that has a value. If your storefront uses
  // other names, add them here (nothing else needs to change).
  const DELIVERY_COLS = ['delivery_date', 'delivery_ts', 'delivery_eta', 'estimated_delivery', 'est_delivery', 'expected_delivery', 'deliver_by', 'delivery_day', 'eta'];
  const RECEIVED_COLS = ['received_ts', 'received_at', 'date_received', 'received', 'is_received', 'customer_received'];
  const toMs = v => {
    if (v == null || v === '' || v === false || v === 'false') return 0;
    if (v === true || v === 'true') return 1;                       // a plain yes/no flag
    if (typeof v === 'number') return v < 1e11 ? v * 1000 : v;      // seconds or milliseconds
    if (typeof v !== 'string') return 0;
    if (/^\d+$/.test(v)) return toMs(Number(v));
    const m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);                // 2026-12-08 = that day in local time
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]).getTime();
    const t = Date.parse(v.split(/\s*[–—]\s*|\s+-\s+|\s+to\s+/)[0]);   // a range like "Dec 10, 2026 – Dec 14, 2026" uses its first day
    return isNaN(t) ? 0 : t;
  };
  const sane = t => t > 1577836800000 && t < 4102444800000;       // between 2020 and 2100
  const SKIP = /fee|address|status|method|name|phone|email|total|price|amount|ref|note/i;
  // tries the listed column names first, then any column whose name looks right (delivery..., eta, received...)
  const pick = (r, cols, nameRe, fn) => {
    for (const c of cols) { const x = fn(r[c]); if (x) return x; }
    for (const c of Object.keys(r)) {
      if (!nameRe.test(c) || SKIP.test(c)) continue;
      let v = r[c]; if (v && typeof v === 'object') v = v.date || v.eta || v.estimated || v.at;
      const x = fn(v); if (x) return x;
    }
    return 0;
  };
  const dayOf = v => { const t = toMs(v); if (!sane(t)) return 0; const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const recvOf = v => { const t = toMs(v); return t === 1 || sane(t) ? t : 0; };
  const DELIVERY_RE = /deliver(?!ed)|(^|_)eta($|_)|arriv|estimat/i, RECEIVED_RE = /receiv(?!er)/i;

  // How a portal "cat" label maps to the storefront's group and type
  const CATMAP = {
    'Processors (CPU)': ['Computer Components', 'Processors'], 'Graphics Cards (GPU)': ['Computer Components', 'Graphics Cards'],
    'Memory (RAM)': ['Computer Components', 'Memory'], 'Storage Drives (SSD/HDD)': ['Computer Components', 'Storage'],
    'Motherboards': ['Computer Components', 'Motherboards'], 'Power Supplies (PSU)': ['Computer Components', 'Power Supplies'],
    'Computer Cases': ['Computer Components', 'Cases'], 'Cooling Systems': ['Computer Components', 'CPU Coolers'],
    'Keyboards': ['Peripherals and Accessories', 'Keyboards'], 'Gaming Mice': ['Peripherals and Accessories', 'Mice'],
    'Headsets': ['Peripherals and Accessories', 'Headsets'], 'Mousepads': ['Peripherals and Accessories', 'Mouse Pads'],
    'Webcams': ['Peripherals and Accessories', 'Webcams'], 'Cables': ['Peripherals and Accessories', 'Cables'],
    'Adapters and Hubs': ['Peripherals and Accessories', 'Adapters and Hubs'], 'Monitors': ['Peripherals and Accessories', 'Monitors'],
    'Pre-built PCs (Gaming)': ['Computer Systems', 'Gaming PCs'], 'Pre-built PCs (Office)': ['Computer Systems', 'Desktop PCs'],
    'Laptops': ['Computer Systems', 'Laptops'], 'Bundles': ['Computer Systems', 'Bundles']
  };
  const mapCat = cat => CATMAP[cat] || ['Peripherals and Accessories', cat || 'Other'];

  // ---------- what each portal collection looks like in the database ----------
  // kind: list = array of records with a key | map = object keyed by text | append = log-style array | single = one object
  const COLS = {
    products: {
      kind: 'list', table: 'products', key: 'id', who: ['admin', 'staff'], order: 'id',
      from: r => ({ id: N(r.id), sku: r.sku, name: r.name, brand: r.brand, cat: r.cat, price: N(r.price), stock: N(r.stock), upd: N(r.upd), image: r.image || '', ...(r.c ? { c: r.c } : {}) }),
      to: p => { const [category, subcategory] = mapCat(p.cat); return { id: p.id, sku: p.sku, name: p.name, brand: p.brand, cat: p.cat, category, subcategory, price: p.price, stock: p.stock, upd: p.upd, image: p.image || null, c: p.c || null }; }
    },
    orders: {
      kind: 'list', table: 'orders', key: 'no', who: ['admin', 'staff'], order: 'no',
      from: r => ({ no: N(r.no), customer: r.customer, pay: r.pay, total: N(r.total), status: r.status, ts: N(r.ts), items: r.items || [], email: r.email || '', phone: r.phone || '', address: r.address || '', ref: r.ref || '', eta: pick(r, DELIVERY_COLS, DELIVERY_RE, dayOf) || undefined, receivedTs: pick(r, RECEIVED_COLS, RECEIVED_RE, recvOf) || undefined }),
      watch: o => [o.no, o.eta || 0, o.receivedTs || 0],   // read-only fields: not saved back, but a change in them refreshes the portal
      to: o => ({ no: o.no, ref: 'ZPU-' + o.no, customer: o.customer, email: o.email || null, phone: o.phone || null, address: o.address || null, pay: o.pay, total: o.total, status: o.status, ts: o.ts, items: o.items || [] })
    },
    pos: {
      kind: 'list', table: 'purchase_orders', key: 'no', who: ['admin'], order: 'no',
      from: r => ({ no: N(r.no), brand: r.brand, items: r.items || [], total: N(r.total), status: r.status, ts: N(r.ts), eta: N(r.eta), ...(r.received_ts == null ? {} : { receivedTs: N(r.received_ts) }), note: r.note || '', extra: r.extra || {} }),
      to: o => ({ no: o.no, brand: o.brand, items: o.items || [], total: o.total, status: o.status, ts: o.ts, eta: o.eta == null ? null : o.eta, received_ts: o.receivedTs == null ? null : o.receivedTs, note: o.note || '', extra: o.extra || {} })
    },
    jobs: {
      kind: 'list', table: 'jobs', key: 'no', who: ['admin', 'staff'], order: 'no',
      from: r => ({ ...(r.data || {}), no: N(r.no) }),
      to: j => ({ no: j.no, data: j })
    },
    sup: {
      kind: 'map', table: 'suppliers', key: 'brand', who: ['admin'], order: 'brand',
      from: r => ({ contact: r.contact || '', phone: r.phone || '', email: r.email || '', address: r.address || '', leadDays: r.lead_days == null ? '' : N(r.lead_days), terms: r.terms || '', notes: r.notes || '' }),
      to: (brand, i) => ({ brand, contact: i.contact || '', phone: i.phone || '', email: i.email || '', address: i.address || '', lead_days: i.leadDays === '' || i.leadDays == null ? null : Number(i.leadDays), terms: i.terms || '', notes: i.notes || '' })
    },
    adj: {
      kind: 'append', table: 'stock_adjustments', who: ['admin', 'staff'],
      from: r => ({ _id: r.id, name: r.name, delta: N(r.delta), reason: r.reason, by: r.by_name, ts: N(r.ts) }),
      to: a => ({ name: a.name, delta: a.delta, reason: a.reason, by_name: a.by, ts: a.ts })
    },
    logs: {
      kind: 'append', table: 'audit_logs', who: ['admin', 'staff'], staffOnly: true,   // Audit logs show system, staff and admin activity only, not customers
      from: r => ({ _id: r.id, user: r.user_name, action: r.action, record: r.record, ts: N(r.ts) }),
      to: l => ({ user_name: l.user, action: l.action, record: l.record, ts: l.ts })
    },
    settings: {
      kind: 'single', table: 'app_settings', who: ['admin'],
      from: r => ({ threshold: 5, emailAlerts: true, orderAlerts: true, ...(r.value || {}) }),
      to: s => ({ id: 1, value: s })
    }
  };
  const DEFAULT_SETTINGS = { threshold: 5, emailAlerts: true, orderAlerts: true };

  const stable = v => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, key) => (o[key] = x[key], o), {}) : x));
  const clone = v => JSON.parse(JSON.stringify(v));
  const snap = {};   // snap[collection] = Map(key -> row as last saved), or a string for 'single'
  const watchSnap = {};

  // ---------- reading ----------
  async function fetchAll(c) {
    const out = [];
    if (c.kind === 'append') {
      let q = sb.from(c.table).select('*');
      if (c.staffOnly) {   // keep rows made by the system (no user) or by an admin or staff account; leave out customer rows
        const { data: st } = await sb.from('profiles').select('id').in('role', ['admin', 'staff']);
        const ids = (st || []).map(r => r.id);
        q = q.or('user_id.is.null' + (ids.length ? ',user_id.in.(' + ids.join(',') + ')' : ''));
      }
      const { data, error } = await q.order('ts', { ascending: false }).range(0, 999);
      if (error) throw error; return data || [];
    }
    for (let from = 0; ; from += 1000) {
      let q = sb.from(c.table).select('*'); if (c.order) q = q.order(c.order, { ascending: true });
      const { data, error } = await q.range(from, from + 999);
      if (error) throw error;
      out.push(...(data || [])); if (!data || data.length < 1000) break;
    }
    return out;
  }
  function build(name, rows) {    // database rows -> portal structure
    const c = COLS[name];
    if (c.kind === 'list') return rows.map(c.from);
    if (c.kind === 'map') { const o = {}; rows.forEach(r => { o[r[c.key]] = c.from(r); }); return o; }
    if (c.kind === 'append') return rows.map(c.from).sort((a, b) => b.ts - a.ts);
    return c.from(rows[0] || {});
  }
  function rowsOf(name, val) {    // portal structure -> Map(key -> database row)
    const c = COLS[name], m = new Map();
    if (c.kind === 'list') (val || []).forEach(x => m.set(String(x[c.key]), clone(c.to(x))));
    else if (c.kind === 'map') Object.keys(val || {}).forEach(b => m.set(b, clone(c.to(b, val[b]))));
    return m;
  }
  function baseline(name, val) {
    const c = COLS[name];
    if (c.kind === 'single') snap[name] = stable(c.to(val));
    else if (c.kind === 'append') return;
    else { snap[name] = rowsOf(name, val); if (COLS[name].watch) watchSnap[name] = stable((val || []).map(COLS[name].watch)); }
  }

  ZSB.load = async db => {
    dbRef = db;
    const names = Object.keys(COLS);
    const results = await Promise.all(names.map(n => fetchAll(COLS[n]).then(rows => [n, rows], e => { ZSB.onError('Could not load ' + n + ': ' + (e.message || e)); return [n, null]; })));
    results.forEach(([n, rows]) => {
      if (rows === null) { db[n] = db[n] ?? (COLS[n].kind === 'map' ? {} : COLS[n].kind === 'single' ? { ...DEFAULT_SETTINGS } : []); baseline(n, db[n]); return; }
      db[n] = build(n, rows); baseline(n, db[n]);
    });
  };

  // ---------- writing ----------
  const writable = () => Object.keys(COLS).filter(n => COLS[n].who.includes(role));

  function diff(name, val) {
    const c = COLS[name];
    if (c.kind === 'single') { const s = stable(c.to(val)); return s === snap[name] ? null : { upsert: c.to(val), s }; }
    const cur = rowsOf(name, val), old = snap[name] || new Map(), ins = [], upd = [], del = [];
    cur.forEach((row, k) => {
      const prev = old.get(k);
      if (!prev) { ins.push([k, row]); return; }
      const patch = {}; let any = false;
      // product stock is changed only by the database (from stock_adjustments), so it is never sent on update
      Object.keys(row).forEach(f => { if (f !== c.key && !(name === 'products' && f === 'stock') && stable(row[f]) !== stable(prev[f])) { patch[f] = row[f]; any = true; } });
      if (any) upd.push([k, patch, row]);
    });
    old.forEach((_, k) => { if (!cur.has(k)) del.push(k); });
    return ins.length || upd.length || del.length ? { ins, upd, del } : null;
  }
  const keyVal = (c, k) => (c.key === 'brand' ? k : Number(k));

  async function flushOnce() {
    const db = dbRef; if (!db || !role) return;
    for (const name of writable()) {
      const c = COLS[name];
      if (c.kind === 'append') {
        const fresh = (db[name] || []).filter(x => !x._id).sort((a, b) => a.ts - b.ts);
        if (!fresh.length) continue;
        const { data, error } = await sb.from(c.table).insert(fresh.map(c.to)).select('id');
        if (error) throw error;
        fresh.forEach((x, i) => { if (data && data[i]) Object.defineProperty(x, '_id', { value: data[i].id, enumerable: true, writable: true, configurable: true }); });
        continue;
      }
      const d = diff(name, db[name]); if (!d) continue;
      if (c.kind === 'single') {
        const { error } = await sb.from(c.table).upsert(d.upsert); if (error) throw error;
        snap[name] = d.s; continue;
      }
      for (let i = 0; i < d.ins.length; i += 200) {
        const part = d.ins.slice(i, i + 200);
        const { error } = await sb.from(c.table).upsert(part.map(p => p[1]), { onConflict: c.key }); if (error) throw error;
        part.forEach(([k, row]) => snap[name].set(k, row));
      }
      for (const [k, patch, row] of d.upd) {
        const { error } = await sb.from(c.table).update(patch).eq(c.key, keyVal(c, k)); if (error) throw error;
        snap[name].set(k, row);
      }
      for (let i = 0; i < d.del.length; i += 200) {
        const part = d.del.slice(i, i + 200);
        const { error } = await sb.from(c.table).delete().in(c.key, part.map(k => keyVal(c, k))); if (error) throw error;
        part.forEach(k => snap[name].delete(k));
      }
    }
  }
  async function flush() {
    if (flushing) { again = true; return; }
    flushing = true;
    try {
      do { again = false; await flushOnce(); } while (again);
      clearTimeout(retry); retry = null;
    } catch (e) {
      if (Date.now() - lastToast > 30000) { lastToast = Date.now(); ZSB.onError('Could not save to Supabase: ' + (e.message || e)); }
      clearTimeout(retry); retry = setTimeout(flush, 15000);
    } finally { flushing = false; }
  }
  ZSB.save = db => { dbRef = db; clearTimeout(timer); timer = setTimeout(() => { timer = null; flush(); }, 250); };
  ZSB.flush = flush;
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden && timer) { clearTimeout(timer); timer = null; flush(); } });

  // ---------- live changes from other people (e.g. a customer placing an order) ----------
  const dirty = name => { const c = COLS[name]; if (c.kind === 'append') return (dbRef[name] || []).some(x => !x._id); return !!diff(name, dbRef[name]); };

  async function refresh(name) {
    const c = COLS[name], db = dbRef; if (!db || flushing || timer) return 'busy';
    if (dirty(name)) return 'busy';
    const rows = await fetchAll(c);
    if (c.kind === 'append') {
      const known = new Set((db[name] || []).map(x => x._id)), add = rows.filter(r => !known.has(r.id)).map(c.from);
      if (!add.length) return false;
      db[name] = [...add, ...db[name]].sort((a, b) => b.ts - a.ts).slice(0, 1000); return { added: add.length };
    }
    const next = build(name, rows);
    let info = false;
    if (c.kind === 'single') { if (stable(c.to(next)) === snap[name]) return false; db[name] = next; baseline(name, next); return { changed: true }; }
    const nextRows = rowsOf(name, next), old = snap[name] || new Map();
    let same = nextRows.size === old.size; if (same) nextRows.forEach((r, k) => { if (same && stable(r) !== stable(old.get(k))) same = false; });
    if (same && c.watch && stable(next.map(c.watch)) !== watchSnap[name]) same = false;
    if (same) return false;
    const fresh = []; nextRows.forEach((_, k) => { if (!old.has(k)) fresh.push(Number(k)); });
    db[name] = next; baseline(name, next); info = { changed: true, fresh };
    return info;
  }
  ZSB.refresh = refresh;

  // Changes an order's status only if it is still in one of the `fromList` statuses in the database.
  // Returns false when another portal already changed it (so the same automatic step never runs twice).
  ZSB.claimStatus = async (no, fromList, to) => {
    const { data, error } = await sb.from('orders').update({ status: to }).eq('no', no).in('status', fromList).select('no');
    if (error) throw error;
    if (!data || !data.length) return false;
    const o = ((dbRef && dbRef.orders) || []).find(x => x.no === no); if (o) o.status = to;
    const row = snap.orders && snap.orders.get(String(no)); if (row) row.status = to;
    return true;
  };

  const pending = {};
  function queueRefresh(name, wait = 600) {
    clearTimeout(pending[name]);
    pending[name] = setTimeout(async () => {
      try {
        const r = await refresh(name);
        if (r === 'busy') return queueRefresh(name, 2000);
        if (r) ZSB.onRemote(name, r);
      } catch (e) { /* offline: the next poll tries again */ }
    }, wait);
  }
  ZSB.subscribe = () => {
    const names = Object.keys(COLS).filter(n => writable().includes(n) || ['products', 'orders'].includes(n));
    const ch = sb.channel('zpu-portal');
    names.forEach(n => ch.on('postgres_changes', { event: '*', schema: 'public', table: COLS[n].table }, () => queueRefresh(n)));
    ch.subscribe();
    ZSB._poll = setInterval(() => { if (typeof document !== 'undefined' && document.hidden) return; ['orders', 'products'].forEach(n => queueRefresh(n, 50)); }, 30000);
    ZSB._channel = ch;
  };

  // ---------- accounts ----------
  const person = p => ({ name: p.full_name || p.email, email: p.email, role: p.role });
  async function profile() {
    const { data: { session } } = await sb.auth.getSession(); if (!session) return null;
    const { data } = await sb.from('profiles').select('id,email,full_name,role,active').eq('id', session.user.id).maybeSingle();
    return data || null;
  }
  ZSB.signIn = async (email, password, wantRole) => {
    const bad = 'Incorrect email or password for the ' + (wantRole === 'admin' ? 'Admin' : 'Staff') + ' portal.';
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) return { error: /confirm/i.test(error.message) ? 'Please confirm your email first, then sign in.' : bad };
    const p = await profile();
    if (!p || !p.active || p.role !== wantRole) { await sb.auth.signOut(); return { error: bad }; }
    role = p.role; return { user: person(p) };
  };
  ZSB.restore = async () => {
    try { const p = await profile(); if (!p || !p.active || !['staff', 'admin'].includes(p.role)) return null; role = p.role; return person(p); } catch (e) { return null; }
  };
  ZSB.signOut = async () => { clearTimeout(timer); timer = null; try { await flush(); } catch (e) { /* ignore */ } clearInterval(ZSB._poll); if (ZSB._channel) sb.removeChannel(ZSB._channel); role = null; dbRef = null; await sb.auth.signOut(); };

  // ---------- Users page ----------
  const fail = m => ({ ok: false, data: { error: m } }), good = { ok: true, data: { ok: true } };
  ZSB.api = async (path, b = {}) => {
    try {
      if (path === 'users') {
        const { data, error } = await sb.from('profiles').select('full_name,email,role,active').in('role', ['admin', 'staff']).order('full_name');
        if (error) return fail(error.message);
        return { ok: true, data: data.map(u => ({ name: u.full_name || u.email, email: u.email, role: u.role, active: u.active })) };
      }
      const email = (b.email || '').trim().toLowerCase();
      if (path === 'users/create') {
        const name = (b.name || '').trim();
        if (!name || !/^[^\s'"<>\\]+@[^\s'"<>\\]+\.[^\s'"<>\\]+$/.test(email)) return fail('Enter a name and a valid email address.');
        if ((b.password || '').length < 6) return fail('Password must be at least 6 characters.');
        const tmp = lib.createClient(cfg.url, cfg.anonKey, { auth: { persistSession: false, autoRefreshToken: false, storageKey: 'zpu-temp-signup' } });
        const { data, error } = await tmp.auth.signUp({ email, password: b.password, options: { data: { full_name: name } } });
        if (error) return fail(error.message);
        if (!data.user || (data.user.identities && !data.user.identities.length)) return fail('That email is already in use.');
        const r = await sb.rpc('admin_set_role', { p_email: email, p_role: 'staff', p_name: name });
        if (r.error) return fail(r.error.message);
        return good;
      }
      if (path === 'users/toggle') {
        const { data } = await sb.from('profiles').select('active').ilike('email', email).maybeSingle();
        if (!data) return fail('Account not found.');
        const r = await sb.rpc('admin_set_active', { p_email: email, p_active: !data.active });
        return r.error ? fail(r.error.message) : good;
      }
      if (path === 'users/update') {
        const name = (b.name || '').trim();
        if (!name) return fail('Enter a name.');
        const { data } = await sb.from('profiles').select('role,active').ilike('email', email).maybeSingle();
        if (!data) return fail('Account not found.');
        const r = await sb.rpc('admin_set_role', { p_email: email, p_role: data.role, p_name: name });
        if (r.error) return fail(r.error.message);
        if (!data.active) { const r2 = await sb.rpc('admin_set_active', { p_email: email, p_active: false }); if (r2.error) return fail(r2.error.message); }  // keep a disabled account disabled
        return good;
      }
      if (path === 'users/password') {
        const r = await sb.auth.resetPasswordForEmail(email);
        if (r.error) return fail(r.error.message);
        ZSB.onInfo('A password reset link was emailed to ' + email + '.'); return good;
      }
      if (path === 'users/delete') {
        const r = await sb.rpc('admin_set_role', { p_email: email, p_role: 'customer' });
        return r.error ? fail(r.error.message) : good;
      }
      return fail('Unknown action.');
    } catch (e) { return fail(e.message || 'Something went wrong.'); }
  };
})();