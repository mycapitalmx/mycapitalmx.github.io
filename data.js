/* MY CAPITAL — Capa de datos.
   Persistencia en la base de datos del artifact (claude db). Si no está disponible (vista previa local),
   usa almacenamiento local del navegador para poder probar. Una colección por entidad, un documento por registro. */
(function () {
  'use strict';
  const COLLS = ['rentcharges', 'users', 'investors', 'projects', 'holdings', 'installments', 'payments', 'allocations', 'leases', 'expenses',
    'banktx', 'imports', 'closings', 'distlines', 'crm', 'opps', 'oppEvents', 'tickets', 'docs', 'agreements', 'corp', 'audit', 'settings', 'inventory', 'prospects', 'tasks', 'updates', 'notifs', 'pres', 'web', 'webaccess'];
  const P = (c) => 'mc_' + c;
  const S = {}; COLLS.forEach((c) => (S[c] = new Map()));
  const listeners = new Set();
  let db = null, mode = 'cargando', loaded = 0, ready = false, readyFns = [];
  const LS = 'mycapital.local.v1';

  const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const emit = () => listeners.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
  const markReady = () => { if (!ready) { ready = true; readyFns.forEach((f) => f()); } emit(); };

  function loadLocal() {
    try { const raw = localStorage.getItem(LS); if (raw) { const o = JSON.parse(raw); COLLS.forEach((c) => (o[c] || []).forEach((r) => S[c].set(r.id, r))); } } catch (e) { }
  }
  let saveT = null;
  function saveLocal() {
    clearTimeout(saveT);
    saveT = setTimeout(() => { try { const o = {}; COLLS.forEach((c) => (o[c] = [...S[c].values()])); localStorage.setItem(LS, JSON.stringify(o)); } catch (e) { } }, 200);
  }

  async function init() {
    let api = null;
    try { api = window.claude && window.claude.use ? await window.claude.use('db') : null; } catch (e) { api = null; }
    if (!api) { mode = 'local'; loadLocal(); markReady(); return; }
    const timer = setTimeout(() => { if (!ready) { mode = 'sin conexión'; markReady(); } }, 15000);
    db = api; mode = 'nube';
    COLLS.forEach((c) => {
      let first = true;
      db.collection(P(c)).onSnapshot((snap) => {
        // Reconstruye la colección completa desde el snapshot (funciona igual en la nube de Claude y en Supabase)
        const m = new Map(); snap.docs.forEach((d) => m.set(d.id, { ...d.data(), id: d.id })); S[c] = m;
        if (first && !snap.metadata.fromCache) { first = false; loaded++; if (loaded === COLLS.length) { clearTimeout(timer); markReady(); } }
        if (ready) emit();
      }, (err) => { console.warn('db', c, err && err.code); if (first) { first = false; loaded++; if (loaded === COLLS.length) { clearTimeout(timer); markReady(); } } });
    });
  }

  const queue = new Map(); // una escritura a la vez por documento
  async function write(c, rec) {
    if (!db) { saveLocal(); return; }
    const key = c + '/' + rec.id;
    const prev = queue.get(key) || Promise.resolve();
    const next = prev.catch(() => { }).then(() => db.collection(P(c)).doc(rec.id).set(JSON.parse(JSON.stringify(rec))));
    queue.set(key, next);
    try { await next; } catch (e) { console.error('Error al guardar', c, e); Store.onError && Store.onError(e); throw e; }
  }

  const Store = {
    COLLS, uid,
    get mode() { return mode; },
    get ready() { return ready; },
    onReady(f) { ready ? f() : readyFns.push(f); },
    subscribe(f) { listeners.add(f); return () => listeners.delete(f); },
    all(c) { return [...S[c].values()]; },
    get(c, id) { return S[c].get(id); },
    where(c, f) { return Store.all(c).filter(f); },
    isEmpty() { return S.projects.size === 0 && S.investors.size === 0; },
    async put(c, rec, { silent } = {}) {
      if (!rec.id) rec.id = uid(c.slice(0, 2));
      rec.updatedAt = new Date().toISOString();
      if (!rec.createdAt) rec.createdAt = rec.updatedAt;
      S[c].set(rec.id, rec);
      if (!silent) emit();
      await write(c, rec);
      return rec;
    },
    /* Carga en bloque (más rápida y sin quedar a medias por registro) */
    async putMany(c, recs) {
      const now = new Date().toISOString();
      recs.forEach((r) => { if (!r.id) r.id = uid(c.slice(0, 2)); r.updatedAt = now; if (!r.createdAt) r.createdAt = now; S[c].set(r.id, r); });
      if (db && db.bulk) await db.bulk(P(c), recs.map((r) => JSON.parse(JSON.stringify(r))));
      else if (db) { for (const r of recs) await write(c, r); } else saveLocal();
      emit();
    },
    /* Borra todos los datos de la app (no toca usuarios reales). Solo para el entorno de demostración. */
    async clearAll() {
      for (const c of COLLS) { if (c === 'users') { for (const u of Store.all('users').filter((u) => !u.real)) await Store.del('users', u.id); continue; }
        if (db && db.bulkDelete) await db.bulkDelete(P(c)); else if (db) { for (const r of Store.all(c)) await db.collection(P(c)).doc(r.id).delete(); } S[c].clear(); }
      saveLocal(); emit();
    },
    async del(c, id) { S[c].delete(id); emit(); if (db) await db.collection(P(c)).doc(id).delete(); else saveLocal(); },
    /* Candado por proyecto para proteger el inventario de participaciones ante reservas simultáneas.
       Toma el candado, relee el estado más reciente y solo entonces ejecuta. */
    async withLock(name, holder, fn) {
      if (!db) return fn();
      const ref = db.doc('mc_locks/' + name);
      for (let i = 0; i < 6; i++) {
        const r = await ref.acquire({ holder, ttlMs: 8000 });
        if (r.acquired) {
          const fresh = await db.collection(P('holdings')).where('projectId', '==', name).get();
          fresh.docs.forEach((d) => S.holdings.set(d.id, { ...d.data(), id: d.id }));
          return fn();
        }
        await new Promise((res) => setTimeout(res, 600 + Math.random() * 600));
      }
      throw new Error('Otro usuario está reservando en este proyecto. Intenta de nuevo en unos segundos.');
    },
    /* Reserva de participaciones. En la app propia se hace en el servidor en una sola transacción
       (bloqueo del proyecto + revisión de disponibilidad), así dos personas nunca apartan lo mismo. */
    async reserve(project, investorId, units, status, priceC, note, plan, check) {
      if (window.MC_STANDALONE) { const rec = await window.MC_STANDALONE.reserve(project.id, investorId, units, status, priceC, note, plan); S.holdings.set(rec.id, rec); emit(); return rec; }
      return Store.withLock(project.id, 'local', async () => { const chk = check(); if (!chk.ok) throw new Error(chk.reason);
        return Store.put('holdings', { investorId, projectId: project.id, units: +units, pricePerUnitC: priceC, status, date: MC.today(), note, plan }); });
    },
    async log(userId, action, detail) {
      return Store.put('audit', { at: new Date().toISOString(), userId, action, detail }, { silent: true });
    },
    exportAll() { const o = {}; COLLS.forEach((c) => (o[c] = Store.all(c))); return o; },
    async wipeLocal() { try { localStorage.removeItem(LS); } catch (e) { } COLLS.forEach((c) => S[c].clear()); emit(); },
  };
  window.Store = Store;
  init();
})();
