/* MY CAPITAL — Creador de presentaciones para inversionistas.
   Se capturan los datos de la plaza (o del local) y sus locales; la presentación se arma sola con el estilo de MY CAPITAL.
   Los números salen del motor (MC.presCalc, centavos exactos). Las fotos se arreglan solas en el navegador al subirlas
   (luz, color, bordes negros, nitidez y peso) y siempre se guarda también la original. Solo uso interno: los inversionistas
   no leen esta colección (la base no se las entrega). */
(() => {
  const { esc, fmtPlain, st } = U;
  const ps = { tab: 'datos', mode: 'edit' };
  const KINDS = [['plaza', 'Plaza comercial'], ['local', 'Local comercial'], ['oficinas', 'Oficinas'], ['bts', 'Por construir (BTS)']];
  const KLABEL = Object.fromEntries(KINDS);
  const ROLES = [['cover', 'Portada'], ['fachada', 'Fachada'], ['locales', 'Locales'], ['interiores', 'Interiores'], ['general', 'General'], ['plano', 'Plano']];
  const MES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const APP = 'https://mycapitalmx.github.io/';
  const fmes = (ym) => (/^\d{4}-\d{2}/.test(ym || '') ? `${MES[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}` : '—');
  const m0 = (c) => fmtPlain(Math.round(c || 0), false);
  const m2d = (n) => (+n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const m2i = (n) => Math.round(+n || 0).toLocaleString('es-MX');
  const p1 = (x) => (x == null || !isFinite(x) ? '—' : (Math.round(x * 10) / 10).toLocaleString('es-MX') + '%');
  // "$41,300.00", "41300", "41,300.5" → centavos exactos (sin pasar por decimales flotantes).
  const toCents = (s) => { s = String(s == null ? '' : s).replace(/[^\d.,-]/g, '').replace(/,/g, ''); if (!s || s === '-' || s === '.') return 0; const neg = s.startsWith('-'); s = s.replace('-', '');
    const [a, b = ''] = s.split('.'); return (neg ? -1 : 1) * ((+a || 0) * 100 + +(b + '00').slice(0, 2)); };
  const pesos = (c) => (c ? (Math.round(c) / 100).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '');
  const DEF = {
    about: 'My Capital es un grupo de inversión inmobiliaria que reúne a personas interesadas en participar en oportunidades atractivas del sector. A través de la inversión conjunta, sus participantes pueden sumar esfuerzos para adquirir propiedades con potencial y formar parte de proyectos inmobiliarios de manera organizada.\n\nCada oportunidad se presenta con información clara, números comprensibles y total transparencia, para que los inversionistas conozcan los aspectos relevantes antes de tomar una decisión.',
    projectTitle: 'Una oportunidad con arrendatarios establecidos',
    project: 'Espacio comercial con arrendatarios establecidos y contratos vigentes que dan visibilidad sobre la ocupación del inmueble.',
    location: '', plusvalia: '', crecimiento: '', entorno: '', contact: 'mycapitalmx.github.io',
  };
  const tx = (p, k) => ((p.texts || {})[k] || '').trim() || DEF[k] || '';
  const blank = () => ({ name: '', kind: 'plaza', city: '', zone: '', address: '', mapsUrl: '', lat: null, lng: null, parking: '', showParking: false, surfaces: '',
    units: [], costs: {}, feeOn: true, feePct: 3, tickets: [5, 10, 20], payRows: [], exp: {}, photos: [], texts: {}, status: 'Borrador' });
  const cur = () => Store.get('pres', st.param);
  const single = (p) => p.kind === 'local' || p.kind === 'bts';
  const photosOf = (p, roles) => (p.photos || []).filter((x) => roles.includes(x.role));
  const coverOf = (p) => photosOf(p, ['cover'])[0] || photosOf(p, ['fachada', 'general', 'locales', 'interiores'])[0] || null;
  const gallery = (p) => { const c = coverOf(p); return (p.photos || []).filter((x) => x.role !== 'plano' && x !== c); };
  const img = (ph, style = '', alt = 'Foto de la plaza') => (ph ? `<img data-blob="${esc(ph.src)}" crossorigin="anonymous" alt="${esc(alt)}" style="object-fit:cover;object-position:${esc(ph.pos || '50% 50%')};${style}">` : '');
  const save = async (p, what) => { await Store.put('pres', p); if (what) U.log('Editó presentación', `${p.name || 'Sin nombre'} · ${what}`); };
  // Calendario de aportaciones: renglones {label, pct}. Antes era texto libre (payPlan); se convierte al vuelo.
  const parsePlan = (str) => String(str || '').split(/\n|;|,(?!\d{3})/).map((x) => x.trim()).filter(Boolean).map((x) => { const m = x.match(/^(.*?)\s*(\d+(?:[.,]\d+)?)\s*%/); return m ? { label: m[1].replace(/[-–:]\s*$/, '').trim(), pct: +m[2].replace(',', '.') } : { label: x.replace(/[-–:]?\s*\$?[\d,]+(\.\d+)?\s*$/, '').trim(), pct: 0 }; }).filter((r) => r.label || r.pct);
  const payRows = (p) => (Array.isArray(p.payRows) ? p.payRows : parsePlan(p.payPlan));
  // Gastos al año: si la presentación es de antes (un solo monto), se muestra como "Otros gastos".
  const expOf = (p) => p.exp || (p.annualExpC ? { otros: { on: true, label: 'Gastos y predial', c: p.annualExpC } } : {});

  /* ---------------- recursos: mapa (OpenStreetMap) y códigos QR ---------------- */
  const cache = new Map();
  const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = src; });
  async function mapImage(lat, lng) {
    const key = `map:${lat.toFixed(5)},${lng.toFixed(5)}`; if (cache.has(key)) return cache.get(key);
    const z = 16, n = 2 ** z; const fx = ((lng + 180) / 360) * n; const lr = (lat * Math.PI) / 180; const fy = ((1 - Math.log(Math.tan(lr) + 1 / Math.cos(lr)) / Math.PI) / 2) * n;
    const W = 1000, H = 760; const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.fillStyle = '#E6DFD3'; g.fillRect(0, 0, W, H);
    const x0 = fx * 256 - W / 2, y0 = fy * 256 - H / 2; const jobs = [];
    for (let tx = Math.floor(x0 / 256); tx <= Math.floor((x0 + W) / 256); tx++) for (let ty = Math.floor(y0 / 256); ty <= Math.floor((y0 + H) / 256); ty++)
      jobs.push(loadImg(`https://tile.openstreetmap.org/${z}/${tx}/${ty}.png`).then((im) => g.drawImage(im, tx * 256 - x0, ty * 256 - y0)).catch(() => {}));
    await Promise.all(jobs);
    g.fillStyle = 'rgba(247,243,236,.18)'; g.fillRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2; g.fillStyle = 'rgba(28,37,55,.25)'; g.beginPath(); g.ellipse(cx, cy + 4, 14, 6, 0, 0, 7); g.fill();
    g.fillStyle = '#B5813F'; g.beginPath(); g.arc(cx, cy - 34, 22, Math.PI, 0); g.lineTo(cx, cy); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy - 34, 8, 0, 7); g.fill();
    g.font = '600 15px sans-serif'; g.fillStyle = 'rgba(255,255,255,.85)'; const lab = '© OpenStreetMap'; const tw = g.measureText(lab).width; g.fillRect(W - tw - 16, H - 26, tw + 16, 26); g.fillStyle = '#333'; g.fillText(lab, W - tw - 8, H - 8);
    let url = null; try { url = cv.toDataURL('image/jpeg', 0.86); } catch (e) { url = null; }
    cache.set(key, url); return url;
  }
  async function qr(text) {
    const key = 'qr:' + text; if (cache.has(key)) return cache.get(key);
    let url = null; try { await U.loadScript('https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js'); const q = window.qrcode(0, 'M'); q.addData(text); q.make(); url = q.createDataURL(6, 2); } catch (e) { url = null; }
    cache.set(key, url); return url;
  }
  const mapsLink = (p) => p.mapsUrl || (p.lat != null ? `https://www.google.com/maps?q=${p.lat},${p.lng}` : '');
  async function prep(p) {
    const r = {}; const jobs = [];
    if (p.lat != null && p.lng != null) jobs.push(mapImage(+p.lat, +p.lng).then((u) => (r.map = u)));
    if (mapsLink(p)) jobs.push(qr(mapsLink(p)).then((u) => (r.qrMap = u)));
    jobs.push(qr(APP + '#oportunidades').then((u) => (r.qrApp = u)));
    await Promise.all(jobs); return r;
  }
  const res = new Map(); // id → recursos listos
  const ensure = (p) => { const k = `${p.id}|${p.lat}|${p.lng}|${mapsLink(p)}`; if (res.get(p.id) && res.get(p.id).k === k) return res.get(p.id).r;
    res.set(p.id, { k, r: {} }); prep(p).then((r) => { if (res.get(p.id) && res.get(p.id).k === k) { res.get(p.id).r = r; U.render(true); } }); return {}; };

  /* ---------------- diapositivas ---------------- */
  const LOGO_D = 'logo-light.png', LOGO_L = 'logo.png';
  const mark = `<img src="${LOGO_L}" alt="MY CAPITAL" style="position:absolute;left:24px;top:18px;width:58px">`;
  const kick = (t) => `<div class="k">${esc(t)}</div>`;
  const stat = (v, l, cls = '') => `<div class="st ${cls}"><b>${v}</b><span>${esc(l)}</span></div>`;
  const chunk = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o.length ? o : [[]]; };
  // "13–21" cuenta como 9 locales, "1, 2" como 2; sin número, 1.
  const nLoc = (u) => { const t = String(u.label || '').trim(); if (!t) return 1; return t.split(/[,;y]+/).map((x) => x.trim()).filter(Boolean).reduce((s, x) => { const m = x.match(/^(\d+)\s*[–—-]\s*(\d+)$/); return s + (m && +m[2] >= +m[1] ? +m[2] - +m[1] + 1 : 1); }, 0); };
  const locCount = (p) => (p.units || []).reduce((s, u) => s + nLoc(u), 0);
  const unitsSorted = (p) => [...(p.units || [])].sort((a, b) => (a.vacant - b.vacant) || ((b.rentC || 0) - (a.rentC || 0)));

  function slides(p, r) {
    const c = MC.presCalc(p); const out = []; const nm = esc(p.name || 'Sin nombre'); const city = esc(p.city || '');
    const cov = coverOf(p); const gal = gallery(p);
    const big = (p.name || '').length > 16 ? 52 : 66;
    // 1 · Portada
    const stats = single(p)
      ? [stat(`${m2i(c.totalM2)} m²`, p.kind === 'bts' ? 'Construcción' : 'Superficie'), stat(esc(((p.units || [])[0] || {}).vacant ? 'Disponible' : (((p.units || [])[0] || {}).tenant || '—')), 'Inquilino'), c.capPct != null ? stat(`CAP ${p1(c.capPct)}`, 'Proyectado', 'g') : '']
      : [stat(`${m2i(c.totalM2)} m²`, 'Área rentable'), stat(c.tenants, 'Arrendatarios'), stat(p1(c.occupancyPct), 'Ocupada'), c.capPct != null ? stat(`CAP ${p1(c.capPct)}`, 'Proyectado', 'g') : ''];
    out.push(`<div class="sl dark">${cov ? img(cov, 'position:absolute;inset:0;width:100%;height:100%', 'Foto de portada') : ''}<div class="ov1"></div><div class="ov2"></div>
      <div class="band"><img src="${LOGO_D}" alt="MY CAPITAL" style="width:150px"></div>
      <div style="position:absolute;left:300px;right:40px;top:130px;display:flex;flex-direction:column;gap:14px">${kick('Oportunidad de inversión')}
        <h1 style="margin:0;font-size:${big}px;line-height:1.02;font-weight:800;color:#fff;text-transform:uppercase">${nm}</h1>
        <div style="font-size:14px;font-weight:700;color:#D9B27A;letter-spacing:.34em;text-transform:uppercase">${city}</div><div style="width:60px;height:3px;background:#B5813F"></div></div>
      <div class="stats" style="position:absolute;left:300px;bottom:44px">${stats.join('')}</div></div>`);
    // 2 · Quiénes somos
    const ph2 = gal[0] || cov;
    out.push(`<div class="sl" style="padding:56px 64px;display:flex;gap:44px;align-items:center">${mark}<div style="flex:1;display:flex;flex-direction:column;gap:16px">${kick('¿Quiénes somos?')}
      <h2 style="font-size:32px">Cada mes, ${({ local: 'el local', oficinas: 'el edificio', bts: 'el inmueble' })[p.kind] || 'la plaza'} te recuerda por qué invertiste.</h2><p class="pp" style="white-space:pre-line">${esc(tx(p, 'about'))}</p></div>
      ${ph2 ? img(ph2, 'width:330px;height:400px;border-radius:16px;flex:none') : ''}</div>`);
    // 3 · Proyecto / resumen
    if (single(p)) {
      const u = (p.units || [])[0] || {}; const ph = gal[0] || cov; const sur = String(p.surfaces || '').split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 7);
      out.push(`<div class="sl" style="display:flex"><div style="width:380px;flex:none;position:relative;background:#2A3550">${ph ? img(ph, 'position:absolute;inset:0;width:100%;height:100%') : ''}
        <div style="position:absolute;left:24px;bottom:24px;background:#1C2537;border-radius:14px;padding:14px 18px;display:flex;flex-direction:column;gap:2px"><span style="font-size:34px;font-weight:800;color:#D9B27A;line-height:1">${m2i(c.totalM2)} m²</span><span style="font-size:11px;font-weight:600;color:#C9CED8;letter-spacing:.08em">${esc(KLABEL[p.kind]).toUpperCase()}</span></div></div>
        <div style="flex:1;padding:44px 44px 36px;display:flex;flex-direction:column;gap:14px"><div style="display:flex;align-items:center;gap:12px"><img src="${LOGO_L}" alt="" style="width:50px">${kick(KLABEL[p.kind] + (p.city ? ' · ' + p.city : ''))}</div>
          <h2 style="font-size:30px;line-height:1.1">${nm}</h2><span style="font-size:13px;color:#5E6470">${esc([p.address, p.zone, p.city].filter(Boolean).join(' · '))}</span>
          <div class="g2c">${[['Inquilino', u.vacant ? 'Disponible' : esc(u.tenant || '—')], ['Renta mensual', u.vacant ? '—' : `${m0(u.rentC)}${u.iva !== false ? ' + IVA' : ''}`], ['Contrato', u.vacant ? '—' : `${fmes(u.start)} → ${fmes(u.end)}`], ['Mantenimiento', MC.presUnitMaintC(u) ? m0(MC.presUnitMaintC(u)) : '—']].map(([l, v]) => `<div class="cardw"><span>${l}</span><b>${v}</b></div>`).join('')}</div>
          ${sur.length ? `<div class="sur">${sur.map((x) => { const [a, ...b] = x.split(/[:=]/); return `<div><span>${esc(a.trim())}</span><b>${esc(b.join(':').trim())}</b></div>`; }).join('')}</div>` : ''}
          ${p.showParking && p.parking ? `<div class="small" style="font-size:12px;color:#5E6470">Cajones de estacionamiento: <b>${esc(p.parking)}</b></div>` : ''}</div></div>`);
    } else {
      const g3 = gal.slice(0, 3);
      out.push(`<div class="sl" style="padding:44px 56px;display:flex;gap:36px">${mark}<div style="width:330px;flex:none;display:flex;flex-direction:column;gap:16px;padding-top:28px">${kick('El proyecto')}
        <h2 style="font-size:30px;line-height:1.12">${esc(tx(p, 'projectTitle'))}</h2><p class="pp">${esc(tx(p, 'project'))}</p>
        <div class="g2c" style="margin-top:4px"><div class="cn"><b>${m2i(c.totalM2)} m²</b><span>área rentable</span></div><div class="cg"><b>${locCount(p)}</b><span>locales</span></div><div class="cw"><b>${c.tenants}</b><span>arrendatarios</span></div><div class="cw"><b>${p1(c.occupancyPct)}</b><span>ocupada hoy</span></div></div>
        ${p.showParking && p.parking ? `<div style="font-size:12px;color:#5E6470">Cajones de estacionamiento: <b>${esc(p.parking)}</b></div>` : ''}</div>
        <div style="flex:1;min-width:0;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:12px">${g3.map((ph, i) => img(ph, `width:100%;height:100%;border-radius:14px;${i === 0 ? 'grid-row:span 2' : ''}`)).join('') || '<div class="slot" style="grid-row:span 2;grid-column:span 2">Sube fotos en "Fotos y planos"</div>'}</div></div>`);
    }
    // 4 · Ubicación
    const bullets = [['Plusvalía', tx(p, 'plusvalia')], ['Crecimiento', tx(p, 'crecimiento')], ['Entorno', tx(p, 'entorno')]].filter((b) => b[1]);
    out.push(`<div class="sl" style="display:flex"><div style="width:420px;flex:none;background:#1C2537;padding:48px 44px;display:flex;flex-direction:column;gap:16px;color:#fff">${kick('Ubicación estratégica')}
      <h2 style="font-size:28px;line-height:1.15;color:#fff">${esc([p.zone, p.city].filter(Boolean).join(', ') || p.name || '')}</h2>${tx(p, 'location') ? `<p class="pp" style="color:#C9CED8">${esc(tx(p, 'location'))}</p>` : ''}
      ${bullets.map(([t, v]) => `<div style="display:flex;gap:12px"><div class="dot"></div><div style="display:flex;flex-direction:column;gap:3px"><b style="font-size:13px">${t}</b><span style="font-size:12px;line-height:1.5;color:#C9CED8">${esc(v)}</span></div></div>`).join('')}</div>
      <div style="flex:1;position:relative;padding:36px">${r.map ? `<img src="${r.map}" alt="Mapa" style="width:100%;height:100%;object-fit:cover;border-radius:16px">` : `<div class="slot" style="height:100%">${p.lat == null ? 'Pega la liga de Google Maps para ver el mapa' : 'Cargando mapa…'}</div>`}
        <div style="position:absolute;left:56px;right:56px;bottom:56px;background:#fff;border-radius:14px;padding:14px 16px;display:flex;align-items:center;gap:14px;box-shadow:0 8px 24px rgba(28,37,55,.15)">
          ${r.qrMap ? `<img src="${r.qrMap}" alt="QR a Google Maps" style="width:64px;height:64px;flex:none">` : ''}<div style="display:flex;flex-direction:column;gap:3px;min-width:0"><b style="font-size:14px">${nm}</b><span style="font-size:12px;color:#5E6470">${esc([p.address, p.zone, p.city].filter(Boolean).join(' · '))}</span>${r.qrMap ? '<span style="font-size:11px;font-weight:700;color:#B5813F">Escanea para abrir en Google Maps</span>' : ''}</div></div></div></div>`);
    // 5 · Locatarios y rent roll (solo plazas y oficinas)
    if (!single(p) && (p.units || []).length) {
      const us = unitsSorted(p); const pages = chunk(us, 15);
      pages.forEach((pg, i) => out.push(`<div class="sl" style="padding:40px 48px;display:flex;flex-direction:column;gap:18px">${mark}<div style="display:flex;align-items:flex-end;gap:20px;padding-left:52px"><div style="flex:1;display:flex;flex-direction:column;gap:6px">${kick('Locatarios' + (pages.length > 1 ? ` · ${i + 1}/${pages.length}` : ''))}
        <h2 style="font-size:28px">${c.tenants} marcas · ${locCount(p)} locales · ${c.vacantUnits ? c.vacantUnits + ' disponibles' : '0 vacíos'}</h2></div></div>
        <div style="flex:1;display:grid;grid-template-columns:repeat(5,1fr);grid-template-rows:repeat(3,1fr);gap:10px">${pg.map((u) => u.vacant
          ? `<div class="tc vac"><div class="tn" style="color:#6B7180">Disponible</div><div class="tg">Local ${esc(u.label || '')}</div><div class="tf"><span>${m2i(u.m2)} m²</span></div></div>`
          : `<div class="tc">${u.logo ? `<img data-blob="${esc(u.logo)}" crossorigin="anonymous" alt="${esc(u.tenant)}" style="height:40px;max-width:100%;object-fit:contain;object-position:left center">` : `<div class="tn">${esc(u.tenant || '—')}</div>`}<div class="tg">${esc(u.giro || '')}</div><div class="tf"><span>${m2i(u.m2)} m²</span><span style="color:#8A7458">${u.end ? 'hasta ' + esc(u.end.slice(0, 4)) : ''}</span></div></div>`).join('')}</div></div>`));
      const rpages = chunk(us, 15);
      rpages.forEach((pg, i) => out.push(`<div class="sl" style="padding:30px 44px 22px;display:flex;flex-direction:column;gap:12px">${mark}<div style="display:flex;align-items:flex-end;padding-left:52px;gap:20px"><div style="flex:1;display:flex;flex-direction:column;gap:4px">${kick('Rent roll' + (rpages.length > 1 ? ` · ${i + 1}/${rpages.length}` : ''))}<h2 style="font-size:24px">Quién paga, cuánto y hasta cuándo</h2></div>
        <div style="display:flex;flex-direction:column;align-items:flex-end"><span style="font-size:22px;font-weight:800;color:#B5813F">${fmtPlain(c.rentC)}</span><span style="font-size:10px;font-weight:600;color:#5E6470;letter-spacing:.06em">RENTA BASE MENSUAL</span></div></div>
        <table class="rr"><thead><tr><th>Arrendatario</th><th>Local</th><th class="n">m²</th><th class="n">Renta</th><th class="n">$ / m²</th><th class="n">Mantenimiento</th><th class="n">Total con IVA</th><th>Contrato</th></tr></thead><tbody>
        ${pg.map((u) => { const mt = MC.presUnitMaintC(u); const tot = (u.rentC || 0) + mt; const ti = u.iva === false ? tot : tot + Math.round(tot * 0.16);
          return u.vacant ? `<tr class="v"><td>Disponible</td><td>${esc(u.label || '')}</td><td class="n">${m2d(u.m2)}</td><td class="n">—</td><td class="n">—</td><td class="n">—</td><td class="n">—</td><td>—</td></tr>`
            : `<tr><td><b>${esc(u.tenant || '—')}</b></td><td>${esc(u.label || '')}</td><td class="n">${m2d(u.m2)}</td><td class="n">${fmtPlain(u.rentC || 0)}</td><td class="n mu">${u.m2 ? m0((u.rentC || 0) / u.m2) : '—'}</td><td class="n">${fmtPlain(mt)}</td><td class="n"><b>${fmtPlain(ti)}</b></td><td class="mu">${fmes(u.start)} – ${fmes(u.end)}</td></tr>`; }).join('')}
        ${i === rpages.length - 1 ? `<tr class="t"><td>Total mensual</td><td>${locCount(p)}</td><td class="n">${m2d(c.totalM2)}</td><td class="n">${fmtPlain(c.rentC)}</td><td></td><td class="n">${fmtPlain(c.maintC)}</td><td class="n">${fmtPlain(c.monthIvaC)}</td><td></td></tr>` : ''}</tbody></table></div>`));
    }
    // 6 · Galería
    chunk(gal.slice(single(p) ? 1 : 3), 5).forEach((pg, i) => { if (!pg.length) return; const [a, ...rest] = pg;
      out.push(`<div class="sl dark" style="padding:28px;display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:1fr 1fr;gap:12px"><div style="grid-column:span ${rest.length ? 2 : 4};grid-row:span 2;position:relative;border-radius:14px;overflow:hidden">${img(a, 'position:absolute;inset:0;width:100%;height:100%')}
        <div class="gcap">${kick('Galería')}<span>${nm}</span></div></div>${rest.map((x, j) => img(x, `width:100%;height:100%;border-radius:14px;${rest.length === 1 ? 'grid-column:span 2;grid-row:span 2' : rest.length === 2 ? 'grid-column:span 2' : rest.length === 3 && j === 2 ? 'grid-column:span 2' : ''}`)).join('')}</div>`); });
    // 7 · Planos
    chunk(photosOf(p, ['plano']), 3).forEach((pg, i) => { if (!pg.length) return;
      out.push(`<div class="sl" style="padding:44px 48px;display:flex;flex-direction:column;gap:18px">${mark}<div style="padding-left:52px">${kick('Plano arquitectónico')}</div><div style="flex:1;display:grid;grid-template-columns:repeat(${pg.length},1fr);gap:16px">${pg.map((x) => `<div style="background:#fff;border:1px solid #E2D9CB;border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:8px"><img data-blob="${esc(x.src)}" crossorigin="anonymous" alt="Plano" style="flex:1;min-height:0;width:100%;object-fit:contain">${x.caption ? `<span style="font-size:11px;font-weight:600;color:#6B7180;text-align:center">${esc(x.caption)}</span>` : ''}</div>`).join('')}</div></div>`); });
    // 8 · Corrida financiera
    if (c.totalC || c.rentC) out.push(`<div class="sl" style="padding:40px 48px;display:flex;gap:24px">${mark}<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:14px;padding-top:24px"><div style="padding-left:8px">${kick('Corrida financiera')}<h2 style="font-size:28px;margin-top:4px">Los números, claros</h2></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;align-items:start"><div class="fin"><b class="h">Costo de adquisición</b>${c.costRows.map(([l, v]) => `<div><span>${esc(l)}</span><span>${fmtPlain(v)}</span></div>`).join('') || '<div><span>Sin capturar</span><span>—</span></div>'}<div class="tot n">Total proyecto<span>${fmtPlain(c.totalC)}</span></div></div>
      <div class="fin"><b class="h">Ingresos al año</b><div><span>Renta + mant. mensual</span><span>${fmtPlain(c.monthC)}</span></div><div><span>Renta anual c/IVA</span><span>${fmtPlain(c.annualIvaC)}</span></div>${c.expRows.map(([l, v]) => `<div><span>${esc(l)}</span><span class="neg">−${fmtPlain(v)}</span></div>`).join('')}${c.feeC ? `<div><span>Fee de administración${c.feeAmt ? '' : ` (${p1(c.feePct)})`}</span><span class="neg">−${fmtPlain(c.feeC)}</span></div>` : ''}<div class="tot g">Utilidad neta (NOI)<span>${fmtPlain(c.noiC)}</span></div></div></div>
      <p style="margin:0;font-size:10.5px;color:#6B7180;padding-left:8px">Cifras proyectadas con base en los contratos vigentes, antes de ISR. No son una garantía de rendimiento.</p></div>
      ${c.capPct != null ? `<div style="width:230px;flex:none;background:#1C2537;border-radius:18px;padding:26px 22px;display:flex;flex-direction:column;justify-content:center;gap:10px;color:#fff">${kick('Cap rate')}<span style="font-size:${c.capPct >= 10 ? 62 : 68}px;font-weight:800;line-height:1">${p1(c.capPct)}</span><span style="font-size:12px;line-height:1.55;color:#C9CED8">Por cada $100 invertidos, la plaza genera alrededor de ${fmtPlain(Math.round(c.capPct * 100))} al año de utilidad neta.</span></div>` : ''}</div>`);
    // 9 · Cómo participar: formato formal en tablas (resumen, participaciones y calendario de aportaciones)
    const plan = payRows(p).filter((x) => x.label || x.pct).slice(0, 8); const planPct = plan.reduce((t, x) => t + (+x.pct || 0), 0);
    if (c.tickets.length || plan.length) {
      const tk = c.tickets.slice(0, 5); const one = tk.length <= 1; const per = tk.length === 1 && tk[0].pct !== 100 ? tk[0] : null;
      const rows = (one ? 0 : tk.length) + plan.length; const roomy = rows <= 6; const big = rows <= 3;
      const tst = `font-size:${big ? 14 : roomy ? 12.5 : 11.5}px`; const pad = big ? '11px 14px' : roomy ? '8px 12px' : '6px 10px';
      const tile = (l, v, cls) => `<div class="kt ${cls}"><span>${l}</span><b>${v}</b></div>`;
      const top = one
        ? `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px">${tile(per ? `Inversión (${p1(per.pct)})` : 'Inversión total', m0(per ? per.amountC : c.totalC), 'n')}${tile('Utilidad neta anual*', m0(per ? Math.round(c.noiC * per.pct / 100) : c.noiC), 'w')}${tile('Utilidad mensual*', m0(per ? per.monthlyC : Math.round(c.noiC / 12)), 'w')}${tile('Cap rate', p1(c.capPct), 'g')}</div>`
        : `<div style="display:flex;gap:16px;align-items:stretch"><div class="fin" style="width:290px;flex:none;justify-content:center"><b class="h">Resumen del proyecto</b><div><span>Total del proyecto</span><span>${fmtPlain(c.totalC)}</span></div><div><span>Utilidad neta anual (NOI)</span><span>${fmtPlain(c.noiC)}</span></div><div><span>Cap rate</span><span>${p1(c.capPct)}</span></div><div><span>Utilidad mensual estimada</span><span>${fmtPlain(Math.round(c.noiC / 12))}</span></div></div>
          <table class="rr ptab" style="flex:1;${tst}"><thead><tr><th style="padding:${pad}">Participación</th><th class="n" style="padding:${pad}">Inversión</th><th class="n" style="padding:${pad}">Utilidad mensual*</th><th class="n" style="padding:${pad}">Utilidad anual*</th></tr></thead><tbody>${tk.map((t) => `<tr><td style="padding:${pad}"><b>${p1(t.pct)}</b></td><td class="n" style="padding:${pad}"><b>${fmtPlain(t.amountC)}</b></td><td class="n" style="padding:${pad}">${fmtPlain(t.monthlyC)}</td><td class="n" style="padding:${pad}">${fmtPlain(Math.round(c.noiC * t.pct / 100))}</td></tr>`).join('')}</tbody></table></div>`;
      const cal = plan.length ? `<table class="rr ptab" style="${tst}"><thead><tr><th style="padding:${pad}">Calendario de aportaciones</th><th class="n" style="padding:${pad}">Porcentaje</th><th class="n" style="padding:${pad}">${per ? 'Monto sobre el 100%' : 'Monto'}</th>${per ? `<th class="n" style="padding:${pad}">Monto para ${p1(per.pct)}</th>` : ''}</tr></thead><tbody>
          ${plan.map((x) => `<tr><td style="padding:${pad}">${esc(x.label || '—')}</td><td class="n" style="padding:${pad}">${p1(+x.pct || 0)}</td><td class="n" style="padding:${pad}">${fmtPlain(Math.round(c.totalC * (+x.pct || 0) / 100))}</td>${per ? `<td class="n" style="padding:${pad}">${fmtPlain(Math.round(per.amountC * (+x.pct || 0) / 100))}</td>` : ''}</tr>`).join('')}
          <tr class="t"><td style="padding:${pad}">Total</td><td class="n" style="padding:${pad}">${p1(planPct)}</td><td class="n" style="padding:${pad}">${fmtPlain(Math.round(c.totalC * planPct / 100))}</td>${per ? `<td class="n" style="padding:${pad}">${fmtPlain(Math.round(per.amountC * planPct / 100))}</td>` : ''}</tr></tbody></table>` : '';
      out.push(`<div class="sl" style="padding:30px 44px 22px;display:flex;flex-direction:column;gap:12px">${mark}
        <div style="display:flex;align-items:flex-end;gap:16px;padding-left:52px"><div style="flex:1;display:flex;flex-direction:column;gap:4px">${kick('Cómo participar')}<h2 style="font-size:26px">Estructura de la inversión</h2></div>
          ${r.qrApp ? `<div style="display:flex;align-items:center;gap:10px"><div style="text-align:right;display:flex;flex-direction:column;gap:2px"><b style="font-size:11px">¿Te interesa?</b><span style="font-size:10px;color:#5E6470">Escanea y aparta tu lugar</span></div><img src="${r.qrApp}" alt="QR a la app" style="width:58px;height:58px"></div>` : ''}</div>
        <div style="flex:1;min-height:0;display:flex;flex-direction:column;justify-content:center;gap:${big ? 26 : 16}px">${top}${cal}</div>
        <p style="margin:0;font-size:9.5px;color:#6B7180;line-height:1.5">* Estimación antes de ISR con base en la utilidad neta proyectada de los contratos vigentes. No es un rendimiento garantizado.${tk.length > 1 ? ' Cada participación aporta en la misma proporción del calendario.' : ''}</p></div>`);
    }
    // 10 · Gracias
    out.push(`<div class="sl dark" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;background:#1C2537">${cov ? img(cov, 'position:absolute;inset:0;width:100%;height:100%;opacity:.16') : ''}<img src="${LOGO_D}" alt="MY CAPITAL" style="width:200px;position:relative"><div style="position:relative;font-size:22px;font-weight:700;letter-spacing:.6em;color:#fff;padding-left:.6em">GRACIAS</div>${tx(p, 'contact') ? `<div style="position:relative;font-size:13px;color:#C9CED8">${esc(tx(p, 'contact'))}</div>` : ''}</div>`);
    return out;
  }

  /* ---------------- faltantes y avisos internos ---------------- */
  function missing(p) {
    const m = []; const c = MC.presCalc(p);
    if (!p.name) m.push('Nombre');
    if (!p.city) m.push('Ciudad');
    if (p.lat == null) m.push('Liga de Google Maps (o dirección para ubicarla)');
    if (!coverOf(p)) m.push('Foto de portada');
    if (gallery(p).length < 3) m.push(`Fotos de la galería (${gallery(p).length} de 3 mínimo)`);
    if (!single(p) && !photosOf(p, ['plano']).length) m.push('Plano arquitectónico');
    if (!(p.units || []).length) m.push(single(p) ? 'Datos del local' : 'Locales');
    const inc = (p.units || []).filter((u) => !u.vacant && (!u.tenant || !u.m2 || !u.rentC || !u.end)).length; if (inc) m.push(`${inc} local(es) con datos incompletos`);
    if (!single(p)) { const nl = (p.units || []).filter((u) => !u.vacant && !u.logo).length; if (nl) m.push(`Logos de ${nl} arrendatario(s) (opcional)`); }
    if (!tx(p, 'location') && !tx(p, 'plusvalia')) m.push('Texto de ubicación (pestaña Textos)');
    if (!c.totalC) m.push('Costo de adquisición');
    if (!c.tickets.length && !payRows(p).length) m.push('Participaciones y calendario de aportaciones');
    if (payRows(p).length && Math.abs(payRows(p).reduce((t, x) => t + (+x.pct || 0), 0) - 100) > 0.001) m.push('El calendario de aportaciones no suma 100%');
    return m;
  }

  /* ---------------- pantalla ---------------- */
  const fit = () => document.querySelectorAll('.slwrap').forEach((w) => { const s = w.firstElementChild; if (s) s.style.transform = `scale(${w.clientWidth / 960})`; });
  window.addEventListener('resize', fit);
  const wrap = (h) => `<div class="slwrap">${h}</div>`;

  U.view('presentaciones', { title: 'Presentaciones', render() {
    setTimeout(fit, 0);
    if (ps.last !== st.param) { ps.last = st.param; ps.mode = 'edit'; ps.tab = 'datos'; }
    const p = st.param && cur();
    if (!p) {
      const all = Store.all('pres').sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      return `<div class="row mb" style="gap:8px"><p class="mut" style="margin:0;flex:1">Captura los datos de la plaza y la presentación para inversionistas se arma sola, con el estilo de MY CAPITAL.</p>${U.canOperate() ? '<button class="btn pri" data-act="presNew">Nueva presentación</button>' : ''}</div>
        ${all.length ? `<div class="grid g3">${all.map((x) => { const c = MC.presCalc(x); const cv = coverOf(x);
          return `<button class="card prescard" data-go="presentaciones" data-p="${esc(x.id)}" style="text-align:left;padding:0;overflow:hidden">${cv ? img(cv, 'width:100%;height:150px;display:block') : '<div style="height:150px;background:#1C2537"></div>'}
            <div style="padding:14px 16px"><div class="small mut">${esc(KLABEL[x.kind] || '')}${x.city ? ' · ' + esc(x.city) : ''}</div><b style="font-size:17px">${esc(x.name || 'Sin nombre')}</b>
            <div class="small mut" style="margin-top:4px">${c.units} local(es) · ${c.capPct != null ? 'CAP ' + p1(c.capPct) : 'sin corrida'} · ${U.tag(x.status || 'Borrador')}</div></div></button>`; }).join('')}</div>`
          : '<div class="card empty">Todavía no hay presentaciones. Crea la primera con el botón de arriba.</div>'}`;
    }
    const r = ensure(p); const c = MC.presCalc(p); const can = U.canOperate(); const dis = can ? '' : 'disabled';
    const inp = (k, v, ph = '', type = 'text', extra = '') => `<input class="inp" data-chg="pf" data-k="${k}" value="${esc(v == null ? '' : v)}" placeholder="${esc(ph)}" type="${type}" ${dis} ${extra}>`;
    const money = (k, v, ph = '$0.00') => `<input class="inp" data-chg="pf" data-k="${k}" data-money="1" inputmode="decimal" value="${esc(pesos(v))}" placeholder="${esc(ph)}" ${dis}>`;
    const fl = (l, ctl, full) => `<label class="fl" ${full ? 'style="grid-column:1/-1"' : ''}><span>${l}</span>${ctl}</label>`;
    if (ps.mode === 'ver') {
      const sl = slides(p, r);
      return `<div class="row mb" style="gap:8px;flex-wrap:wrap"><button class="btn" data-act="presMode" data-m="edit">‹ Volver a editar</button><span class="sp"></span><button class="btn" data-act="presWa" ${dis}>Mandar por WhatsApp</button><button class="btn pri" data-act="presPdf">Descargar PDF</button></div>
        <div class="slist">${sl.map((h, i) => `<div class="small mut" style="margin:14px 0 6px">${i + 1} de ${sl.length}</div>${wrap(h)}`).join('')}</div>`;
    }
    const tabs = [['datos', '1 · Datos'], ['locales', `2 · ${single(p) ? 'El local' : `Locales (${(p.units || []).length})`}`], ['numeros', '3 · Números'], ['fotos', `4 · Fotos y planos (${(p.photos || []).length})`], ['textos', '5 · Textos']];
    let body = '';
    if (ps.tab === 'datos') {
      body = `<div class="card"><h3>¿Qué estamos comprando?</h3><div class="grid g4 mb kindsel">${KINDS.map(([k, l]) => `<button class="btn ${p.kind === k ? 'pri' : ''}" data-act="presKind" data-k="${k}" ${dis}>${l}</button>`).join('')}</div>
        <div class="grid g2">${fl('Nombre', inp('name', p.name, 'Nombre de la plaza'))}${fl('Ciudad', inp('city', p.city, 'Ciudad'))}${fl('Zona o colonia', inp('zone', p.zone, 'Colonia'))}${fl('Dirección', inp('address', p.address, 'Calle y número'))}
        ${fl(`Liga de Google Maps ${p.lat != null ? '<span style="color:var(--ok)">· ubicada</span>' : ''}`, inp('mapsUrl', p.mapsUrl, 'Pega aquí la liga'), true)}
        ${p.lat == null && (p.address || p.zone || p.city) && can ? `<div style="grid-column:1/-1"><button class="btn sm" data-act="presGeo">Ubicar con la dirección</button> <span class="small mut">Busco el punto con la dirección que escribiste.</span></div>` : ''}
        ${single(p) ? fl(p.kind === 'bts' ? 'Superficies (una por línea, ej. "Terreno: 2,000 m²")' : 'Superficies extra (opcional, una por línea)', `<textarea class="inp" data-chg="pf" data-k="surfaces" rows="4" ${dis}>${esc(p.surfaces || '')}</textarea>`, true) : ''}</div>
        <div class="row mt" style="gap:12px;background:var(--bg2,#F7F3EC);border-radius:12px;padding:12px;flex-wrap:wrap">${fl('Cajones de estacionamiento', inp('parking', p.parking, 'Número'))}<label class="row small" style="gap:8px"><input type="checkbox" data-chg="pf" data-k="showParking" ${p.showParking ? 'checked' : ''} ${dis} style="width:20px;height:20px">Que lo vea el inversionista</label></div></div>`;
    } else if (ps.tab === 'locales') {
      const us = p.units || [];
      body = `<div class="card"><h3 style="margin:0 0 10px">${single(p) ? 'El local' : 'Locales · uno por recuadro'}</h3><div class="row mb" style="gap:8px;flex-wrap:wrap">${can ? `${!single(p) || !us.length ? '<button class="btn sm gold" data-act="presUnit">+ Agregar local</button>' : ''}${!single(p) ? '<button class="btn sm" data-act="presPaste">Pegar desde Excel</button>' : ''}` : ''}</div>
        ${us.length ? `<div class="grid g3">${us.map((u, i) => { const mt = MC.presUnitMaintC(u); const left = c.monthsLeft(u);
          const stt = u.vacant ? '<span class="mut">VACÍO</span>' : left != null && left <= 1 ? '<span style="color:var(--bad)">VENCE YA</span>' : left != null && left <= 12 ? '<span style="color:#B07A1C">VENCE EN ' + left + ' MESES</span>' : '<span style="color:var(--ok)">RENTADO</span>';
          return `<button class="card unitc ${u.vacant ? 'vac' : ''}" data-act="presUnit" data-i="${i}" ${dis}><div class="row small" style="justify-content:space-between;font-weight:700;letter-spacing:.04em"><span>LOCAL ${esc(u.label || '—')}</span>${stt}</div>
            <b style="font-size:17px">${esc(u.vacant ? 'Disponible' : (u.tenant || 'Sin arrendatario'))}</b><div class="small mut">${esc(u.giro || '')}${u.m2 ? ` · ${m2d(u.m2)} m²` : ''}</div>
            ${u.vacant ? '' : `<div class="row small" style="justify-content:space-between"><span>Renta</span><b>${fmtPlain(u.rentC || 0)}</b></div><div class="row small" style="justify-content:space-between"><span>Mant.</span><b>${fmtPlain(mt)}</b></div><div class="small mut">${u.iva === false ? 'Sin IVA' : '+ IVA'} · ${fmes(u.start)} → ${fmes(u.end)}</div>`}</button>`; }).join('')}</div>`
          : `<div class="empty">${single(p) ? 'Agrega los datos del local.' : 'Agrega los locales uno por uno o pega el rent roll desde Excel.'}</div>`}</div>`;
    } else if (ps.tab === 'numeros') {
      const cs = p.costs || {};
      body = `<div class="card mb"><h3>Costo de adquisición</h3><div class="grid g2">${fl('Costo de la propiedad', money('costs.priceC', cs.priceC))}${fl('ISAI, notario, abogados y fideicomiso', money('costs.closingC', cs.closingC))}${fl('IVA estimado', money('costs.ivaC', cs.ivaC))}${fl('Corredor', money('costs.brokerC', cs.brokerC))}</div>
        <div class="row mt" style="justify-content:space-between"><span class="mut">Total proyecto</span><b style="font-size:18px">${fmtPlain(c.totalC)}</b></div></div>
        <div class="card mb"><h3>Gastos al año</h3><p class="small mut" style="margin-top:-4px">Prende solo los que aplican. Montos anuales con IVA.</p>
          ${(() => { const ex = expOf(p); const row = (k, label, extra = '') => { const e = ex[k] || {}; const on = e.on !== false && (e.c || k !== 'otros' || e.on);
            return `<div class="exprow"><label class="row small" style="gap:8px;min-width:150px"><input type="checkbox" data-chg="pf" data-k="exp.${k}.on" ${on ? 'checked' : ''} ${dis} style="width:20px;height:20px"><b>${label}</b></label>${extra}<input class="inp" data-chg="pf" data-k="exp.${k}.c" data-money="1" inputmode="decimal" value="${esc(pesos(e.c))}" placeholder="$0.00 al año" ${dis} style="max-width:200px"></div>`; };
            return row('maint', 'Mantenimiento') + row('predial', 'Predial') + row('otros', 'Otro gasto', `<input class="inp" data-chg="pf" data-k="exp.otros.label" value="${esc((ex.otros || {}).label || '')}" placeholder="Ej. seguro" ${dis} style="max-width:180px">`); })()}
          <div class="exprow"><label class="row small" style="gap:8px;min-width:150px"><input type="checkbox" data-chg="pf" data-k="feeOn" ${p.feeOn !== false ? 'checked' : ''} ${dis} style="width:20px;height:20px"><b>Administración</b></label>
            ${p.feeOn !== false ? `<select class="sel" data-chg="pf" data-k="feeMode" ${dis} style="max-width:200px"><option value="pct" ${p.feeMode !== 'amt' ? 'selected' : ''}>% de la renta anual</option><option value="amt" ${p.feeMode === 'amt' ? 'selected' : ''}>Monto fijo al año</option></select>
              ${p.feeMode === 'amt' ? `<input class="inp" data-chg="pf" data-k="feeAmtC" data-money="1" inputmode="decimal" value="${esc(pesos(p.feeAmtC))}" placeholder="$0.00 al año" ${dis} style="max-width:200px">` : `<input class="inp" style="width:90px;text-align:center" data-chg="pf" data-k="feePct" data-num="1" inputmode="decimal" value="${esc(p.feePct == null ? 3 : p.feePct)}" ${dis} aria-label="Porcentaje"><span class="small mut">%</span>`}` : '<span class="small mut">No aplica</span>'}</div>
          <div class="fin2 mt">${[['Renta + mantenimiento al mes', fmtPlain(c.monthC)], ['Renta anual con IVA', fmtPlain(c.annualIvaC)], ...c.expRows.map(([l, v]) => [esc(l), '−' + fmtPlain(v)]), ...(c.feeC ? [[`Administración${c.feeAmt ? '' : ` (${p1(c.feePct)})`}`, '−' + fmtPlain(c.feeC)]] : []), ['<b>Utilidad neta (NOI)</b>', `<b>${fmtPlain(c.noiC)}</b>`], ['<b>CAP</b>', `<b>${p1(c.capPct)}</b>`]].map(([a, b]) => `<div class="row" style="justify-content:space-between"><span>${a}</span><span>${b}</span></div>`).join('')}</div></div>
        <div class="card"><h3>Cómo participar</h3>${fl('Participaciones que ofreces (porcentajes separados por coma)', inp('tickets', (p.tickets || []).join(', '), '5, 10, 20'))}
          ${c.tickets.length ? `<div class="small mut mt">${c.tickets.map((t) => `${p1(t.pct)} = <b>${m0(t.amountC)}</b> (≈ ${m0(t.monthlyC)} al mes antes de ISR)`).join(' · ')}</div>` : ''}
          <div class="row mt" style="justify-content:space-between;align-items:center"><b>Calendario de aportaciones</b>${can ? '<button class="btn sm gold" data-act="presPayAdd">+ Agregar pago</button>' : ''}</div>
          ${(() => { const rows = payRows(p); const tot = rows.reduce((t, x) => t + (+x.pct || 0), 0);
            return rows.length ? `<div class="list mt">${rows.map((x, i) => `<div class="exprow"><input class="inp" data-chg="presPay" data-i="${i}" data-f="label" value="${esc(x.label || '')}" placeholder="Ej. Enero 2027 o A la firma" ${dis} style="flex:1;min-width:150px"><input class="inp" data-chg="presPay" data-i="${i}" data-f="pct" inputmode="decimal" value="${esc(x.pct || '')}" placeholder="%" ${dis} style="width:80px;text-align:center"><span class="small" style="min-width:120px;text-align:right">${fmtPlain(Math.round(c.totalC * (+x.pct || 0) / 100))}</span>${can ? `<button class="btn sm ghost" data-act="presPayDel" data-i="${i}" aria-label="Quitar pago">✕</button>` : ''}</div>`).join('')}</div>
              <div class="row mt" style="justify-content:space-between"><span class="small ${Math.abs(tot - 100) > 0.001 ? '' : 'mut'}" style="${Math.abs(tot - 100) > 0.001 ? 'color:var(--bad)' : ''}">Suma: ${p1(tot)}${Math.abs(tot - 100) > 0.001 ? ' · debe sumar 100%' : ''}</span><span class="small mut">Montos sobre el 100% del proyecto</span></div>` : '<div class="small mut mt">Sin pagos. Agrega cada fecha o concepto con su porcentaje.</div>'; })()}</div>`;
    } else if (ps.tab === 'fotos') {
      const phs = p.photos || [];
      body = `<div class="card mb"><div class="row" style="gap:12px;flex-wrap:wrap"><div style="flex:1;min-width:220px"><b>Sube fotos y planos</b><div class="small mut">Del iPhone, de WhatsApp o del vendedor. Se arreglan solas al subirlas: luz y color, bordes negros, nitidez y peso ligero. La original siempre se guarda.</div></div>
        ${can ? `<label class="btn pri" style="cursor:pointer">Subir fotos<input type="file" accept="image/*" multiple data-chg="presPhotos" style="display:none"></label><label class="btn" style="cursor:pointer">Subir plano (PDF o imagen)<input type="file" accept="image/*,application/pdf" multiple data-chg="presPlans" style="display:none"></label>` : ''}</div></div>
        ${phs.length ? `<div class="grid g4">${phs.map((x, i) => `<div class="card" style="padding:8px;display:flex;flex-direction:column;gap:6px">${x.role === 'plano' ? `<img data-blob="${esc(x.src)}" alt="Plano" style="width:100%;height:130px;object-fit:contain;background:#fff;border-radius:10px">` : img(x, 'width:100%;height:130px;border-radius:10px')}
          <select class="sel" data-chg="presRole" data-i="${i}" ${dis} aria-label="Dónde va la foto">${ROLES.map(([k, l]) => `<option value="${k}" ${x.role === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
          ${can ? `<div class="row" style="gap:6px"><button class="btn sm" style="flex:1" data-act="presAdj" data-i="${i}">Ajustar</button><button class="btn sm ghost" data-act="presDelPh" data-i="${i}" aria-label="Quitar foto">Quitar</button></div>` : ''}</div>`).join('')}</div>`
          : '<div class="card empty">Sin fotos todavía.</div>'}`;
    } else {
      const ta = (k, l, rows = 3) => fl(l, `<textarea class="inp" rows="${rows}" data-chg="pf" data-k="texts.${k}" placeholder="${esc(DEF[k] || '')}" ${dis}>${esc((p.texts || {})[k] || '')}</textarea>`, true);
      body = `<div class="card"><p class="small mut" style="margin-top:0">Si dejas un texto vacío se usa el de siempre (en gris). Escribe como se lo explicarías a un inversionista.</p><div class="grid g2">
        ${!single(p) ? ta('projectTitle', 'Título del proyecto', 1) + ta('project', 'Descripción del proyecto') : ''}${ta('location', 'Ubicación')}${ta('plusvalia', 'Plusvalía', 2)}${ta('crecimiento', 'Crecimiento', 2)}${ta('entorno', 'Entorno (qué hay cerca)', 2)}${ta('about', '¿Quiénes somos?', 6)}${ta('contact', 'Contacto en la última hoja', 1)}</div></div>`;
    }
    const m = missing(p); const sl0 = slides(p, r)[0];
    const aside = `<div class="card" style="background:#1C2537;color:#fff"><div class="small" style="color:#D9B27A;font-weight:700;letter-spacing:.08em">VISTA PREVIA</div><div class="mt">${wrap(sl0)}</div><div class="small mt" style="color:#C9CED8">${slides(p, r).length} diapositivas · se actualiza con cada dato</div></div>
      <div class="card"><h3>La app lo calcula sola</h3><div class="fin2">${[['Renta mensual', fmtPlain(c.rentC)], ['Mantenimiento', fmtPlain(c.maintC)], ['Pago total con IVA', fmtPlain(c.monthIvaC)], ['Ocupación', p1(c.occupancyPct)], ['Plazo promedio restante', c.waltYears == null ? '—' : (Math.round(c.waltYears * 10) / 10).toLocaleString('es-MX') + ' años'], ['Inquilino más grande', c.topTenant ? `${esc(c.topTenant.name)} · ${Math.round(c.topTenant.pct)}%` : '—'], ['Administración', c.feeC ? `${c.feeAmt ? '' : p1(c.feePct) + ' · '}${fmtPlain(c.feeC)}` : 'Sin fee'], ['NOI', fmtPlain(c.noiC)], ['CAP', p1(c.capPct)]].map(([a, b]) => `<div class="row" style="justify-content:space-between"><span class="mut">${a}</span><b>${b}</b></div>`).join('')}</div></div>
      ${m.length ? `<div class="card" style="background:#FFF7EA;border:1px solid #EBD3AC"><h3 style="color:#7A4E14">Falta para terminarla</h3>${m.map((x) => `<div class="small" style="color:#5C3E12;padding:3px 0">□ ${esc(x)}</div>`).join('')}</div>` : '<div class="card" style="background:#EAF4EE"><b style="color:#2F7D4F">Lista para mandar</b></div>'}
      ${!single(p) && c.rentedUnits ? `<div class="card"><h3>Solo para ustedes</h3><div class="small mut" style="line-height:1.5">${c.expiring12.count ? `${c.expiring12.count} contrato(s) vencen en los próximos 12 meses (${Math.round(c.expiring12.pct)}% de la renta).` : 'Ningún contrato vence en los próximos 12 meses.'}${c.topTenant && c.topTenant.pct >= 25 ? ` ${esc(c.topTenant.name)} paga el ${Math.round(c.topTenant.pct)}% de la renta.` : ''} Esto no sale en la presentación.</div></div>` : ''}`;
    return `<div class="row mb" style="gap:8px;flex-wrap:wrap;align-items:flex-end"><div style="flex:1;min-width:200px"><a href="#presentaciones" data-go="presentaciones" class="small">‹ Presentaciones</a><h2 style="margin:2px 0 0;display:flex;align-items:center;gap:8px;flex-wrap:wrap">${esc(p.name || 'Sin nombre')} ${U.tag(p.status || 'Borrador')}${p.web && p.web.published ? '<span class="tag" style="background:#EAF4EE;color:#2F7D4F">En la página</span>' : ''}${can ? '<button class="btn sm ghost" data-act="presMore" aria-label="Más opciones" style="margin-left:auto">⋯</button>' : ''}</h2></div>
        <button class="btn" data-act="presMode" data-m="ver">Ver presentación</button><button class="btn" data-act="presWa" ${dis}>Mandar por WhatsApp</button><button class="btn pri" data-act="presPdf">Descargar PDF</button></div>
      <div class="tabs mb" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${ps.tab === k}" class="${ps.tab === k ? 'on' : ''}" data-act="presTab" data-k="${k}">${l}</button>`).join('')}</div>
      <div class="presgrid"><section style="min-width:0">${body}</section><aside style="display:flex;flex-direction:column;gap:14px">${aside}</aside></div>`;
  } });

  /* ---------------- acciones ---------------- */
  U.act('presTab', (el) => { ps.tab = el.dataset.k; U.render(true); });
  U.act('presMode', (el) => { ps.mode = el.dataset.m; U.render(true); window.scrollTo(0, 0); });
  U.act('presNew', async () => { U.requireOperate(); const p = await Store.put('pres', blank()); await U.log('Creó presentación', 'Nueva'); ps.tab = 'datos'; ps.mode = 'edit'; U.go('presentaciones', p.id); });
  U.act('presKind', async (el) => { U.requireOperate(); const p = cur(); p.kind = el.dataset.k; await save(p); });
  U.act('chg_pf', async (el) => {
    U.requireOperate(); const p = cur(); const k = el.dataset.k; let v;
    if (el.type === 'checkbox') v = el.checked; else if (el.dataset.money) v = toCents(el.value); else if (el.dataset.num) v = el.value === '' ? 0 : +String(el.value).replace(',', '.'); else v = el.value.trim();
    if (k === 'tickets') v = String(v).split(/[,\s;]+/).map((x) => +x.replace('%', '')).filter((x) => x > 0 && x <= 100);
    if (k.startsWith('exp.') && !p.exp) { p.exp = expOf(p); p.annualExpC = 0; }
    const path = k.split('.'); let o = p; for (const s of path.slice(0, -1)) o = o[s] = o[s] || {}; o[path[path.length - 1]] = v;
    if (k === 'mapsUrl') { if (!v) { p.lat = p.lng = null; } else { const link = (v.match(/https?:\/\/\S+/) || [])[0]; p.mapsUrl = link || v;
      const g = await U.locate(v, [p.address, p.zone, p.city].filter(Boolean).join(', ')); if (g) { p.lat = g.lat; p.lng = g.lng; if (g.approx) U.toast('Ubiqué la plaza por su dirección (aproximado). Revisa el mapa en la diapositiva de ubicación.'); }
      else U.toast('Guardé la liga (el QR sí funciona). Para el mapa escribe la dirección y toca "Ubicar con la dirección".'); } }
    await save(p);
  });
  U.act('presGeo', async () => {
    U.requireOperate(); const p = cur(); const q = [p.address, p.zone, p.city, 'México'].filter(Boolean).join(', ');
    try { const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=mx&q=${encodeURIComponent(q)}`).then((x) => x.json());
      if (!r.length) return U.toast('No encontré esa dirección. Escríbela más completa (calle, número, colonia) o pega las coordenadas.', true);
      p.lat = +r[0].lat; p.lng = +r[0].lon; await save(p, 'ubicación'); U.toast('Ubicada. Revisa el mapa en la diapositiva de ubicación.'); } catch (e) { U.toast('No se pudo buscar la dirección ahora.', true); }
  });
  U.act('presMore', () => { const p = cur(); U.modal(`<h2>${esc(p.name || 'Presentación')}</h2><div class="list">
    <button class="btn" data-act="presStatus">${p.status === 'Enviada' ? 'Marcar como borrador' : 'Marcar como enviada'}</button><button class="btn" data-act="presWeb">${p.web && p.web.published ? 'Quitar de la página mycapital.com.mx' : 'Publicar en la página mycapital.com.mx'}</button>${p.web && p.web.published ? '<button class="btn" data-act="presWeb" data-update="1">Actualizar en la página</button>' : ''}<button class="btn" data-act="presDup">Duplicar (para otra plaza parecida)</button><button class="btn" style="color:var(--bad)" data-act="presDel">Eliminar presentación</button></div>
    <div class="row mt" style="justify-content:flex-end"><button class="btn ghost" data-act="close">Cerrar</button></div>`); });
  U.act('presStatus', async () => { const p = cur(); p.status = p.status === 'Enviada' ? 'Borrador' : 'Enviada'; await save(p, 'estado ' + p.status); U.close(); });
  U.act('presDup', async () => { const p = cur(); const q = JSON.parse(JSON.stringify(p)); delete q.id; delete q.createdAt; q.name = (p.name || '') + ' (copia)'; q.status = 'Borrador'; const n = await Store.put('pres', q); await U.log('Duplicó presentación', p.name); U.close(); U.go('presentaciones', n.id); });
  U.act('presDel', async () => { const p = cur(); if (!confirm(`¿Eliminar la presentación "${p.name || 'Sin nombre'}"? Se puede recuperar desde Historial de cambios.`)) return; await Store.del('pres', p.id); await U.log('Eliminó presentación', p.name); U.close(); U.go('presentaciones'); });

  const ensureRows = (p) => { if (!Array.isArray(p.payRows)) { p.payRows = parsePlan(p.payPlan); delete p.payPlan; } return p.payRows; };
  U.act('presPayAdd', async () => { U.requireOperate(); const p = cur(); ensureRows(p).push({ label: '', pct: 0 }); await save(p); });
  U.act('presPayDel', async (el) => { U.requireOperate(); const p = cur(); ensureRows(p).splice(+el.dataset.i, 1); await save(p, 'calendario de aportaciones'); });
  U.act('chg_presPay', async (el) => { U.requireOperate(); const p = cur(); const r = ensureRows(p)[+el.dataset.i]; if (!r) return;
    if (el.dataset.f === 'pct') r.pct = +String(el.value).replace(/[^\d.,]/g, '').replace(',', '.') || 0; else r.label = el.value.trim(); await save(p, 'calendario de aportaciones'); });

  // Un local (alta o edición)
  U.act('presUnit', (el) => {
    U.requireOperate(); const p = cur(); const i = el.dataset.i == null ? -1 : +el.dataset.i; const u = i >= 0 ? p.units[i] : { iva: true, maintMode: 'amt' };
    U.form({ title: i >= 0 ? `Local ${u.label || ''}` : 'Nuevo local', fields: [
      { id: 'estado', label: 'Estado', type: 'select', options: ['Rentado', 'Vacío'], value: u.vacant ? 'Vacío' : 'Rentado' }, { id: 'label', label: 'Número de local', value: u.label || '', placeholder: '13–21' },
      { id: 'tenant', label: '¿Quién renta?', value: u.tenant || '', placeholder: 'OXXO' }, { id: 'giro', label: 'Giro', value: u.giro || '', placeholder: 'Tienda de conveniencia' },
      { id: 'm2', label: 'Metros²', value: u.m2 || '', placeholder: '45', type: 'number', step: '0.01' }, { id: 'rent', label: 'Renta mensual (sin IVA)', value: pesos(u.rentC), placeholder: '$0.00' },
      { id: 'maintMode', label: 'Mantenimiento en', type: 'select', options: [['amt', 'Pesos al mes'], ['pct', '% de la renta']], value: u.maintMode || 'amt' },
      { id: 'maint', label: 'Mantenimiento', value: u.maintMode === 'pct' ? (u.maintPct || '') : pesos(u.maintC), placeholder: '$0.00 o %' },
      { id: 'iva', label: '¿Lleva IVA?', type: 'select', options: [['si', 'Sí, más IVA'], ['no', 'No']], value: u.iva === false ? 'no' : 'si' },
      { id: 'start', label: 'Inicio del contrato', type: 'month', value: u.start || '' }, { id: 'end', label: 'Vence', type: 'month', value: u.end || '' },
      { id: 'logo', label: u.logo ? 'Cambiar logo (opcional)' : 'Logo del arrendatario (opcional)', type: 'file', full: true },
    ], intro: i >= 0 ? `<div class="row mb"><span class="sp"></span><button type="button" class="btn sm ghost" style="color:var(--bad)" data-act="presUnitDel" data-i="${i}">Quitar este local</button></div>` : '',
    onSubmit: async (v) => {
      const vac = v.estado === 'Vacío'; if (!vac && !v.tenant) throw new Error('Falta quién renta (o márcalo como vacío)');
      const n = { ...u, vacant: vac, label: v.label, tenant: vac ? '' : v.tenant, giro: v.giro, m2: v.m2 == null ? 0 : +v.m2, rentC: vac ? 0 : toCents(v.rent), maintMode: v.maintMode, iva: v.iva !== 'no', start: v.start, end: v.end };
      if (v.maintMode === 'pct') { n.maintPct = +String(v.maint).replace(/[^\d.]/g, '') || 0; n.maintC = 0; } else { n.maintC = toCents(v.maint); n.maintPct = 0; }
      if (n.start && n.end && n.end < n.start) throw new Error('El vencimiento es antes del inicio');
      const f = document.getElementById('f_logo').files[0];
      if (f) { const a = window.claude && (await window.claude.use('assets').catch(() => null)); if (!a) throw new Error('La carga de archivos solo funciona en la app publicada'); n.logo = (await a.upload(await toJpegOrPng(f, 600))).id; }
      p.units = p.units || []; if (i >= 0) p.units[i] = n; else p.units.push(n); await save(p, `local ${n.label || n.tenant}`);
    } });
  });
  U.act('presUnitDel', async (el) => { const p = cur(); const u = p.units[+el.dataset.i]; if (!confirm(`¿Quitar el local ${u.label || u.tenant || ''}?`)) return; p.units.splice(+el.dataset.i, 1); await save(p, 'quitó local ' + (u.label || u.tenant || '')); U.close(); });

  /* Pegar el rent roll desde Excel: se reconocen las columnas por su encabezado. */
  const parseYM = (s) => { s = String(s || '').trim().toLowerCase(); if (!s) return ''; let m;
    if ((m = s.match(/(\d{4})-(\d{1,2})/))) return `${m[1]}-${m[2].padStart(2, '0')}`;
    if ((m = s.match(/(\d{1,2})\/(?:\d{1,2}\/)?(\d{4})/))) return `${m[2]}-${m[1].padStart(2, '0')}`;
    const mi = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'].findIndex((x) => s.startsWith(x) || s.includes(x === 'mar' ? 'mzo' : x)); const y = (s.match(/(\d{4})/) || [])[1];
    if (s.startsWith('mzo')) return y ? `${y}-03` : ''; return mi >= 0 && y ? `${y}-${String(mi + 1).padStart(2, '0')}` : ''; };
  U.presParseRoll = (text) => {
    const rows = String(text || '').split(/\r?\n/).map((l) => l.split('\t').map((x) => x.trim())).filter((r) => r.some(Boolean)); if (!rows.length) return [];
    const H = rows[0].map((h) => h.toLowerCase()); const col = (...ks) => H.findIndex((h) => ks.some((k) => h.includes(k)));
    const hasHead = H.some((h) => /arrendatario|inquilino|renta|local/.test(h));
    const ix = hasHead ? { t: col('arrendatario', 'inquilino', 'marca'), g: col('giro'), l: col('local'), m: col('gla', 'm2', 'm²', 'metros', 'superficie'), r: col('renta base', 'renta'), k: col('manten'), c: col('contrato'), s: -1, e: -1 }
      : { t: 0, g: 1, l: 2, m: 3, r: 4, k: 6, c: 9, s: -1, e: -1 };
    if (hasHead) { const cc = ix.c; const S = H.findIndex((h, i) => i !== cc && /inicio/.test(h)); const E = H.findIndex((h, i) => i !== cc && /fin|venc/.test(h)); ix.s = S; ix.e = E; }
    return (hasHead ? rows.slice(1) : rows).filter((r) => !/^total/i.test(r[ix.t] || r[0] || '')).map((r) => { const g = (i) => (i >= 0 ? r[i] || '' : '');
      let s = parseYM(g(ix.s)), e = parseYM(g(ix.e)); if (ix.c >= 0 && g(ix.c)) { const [a, b] = g(ix.c).split(/\s*[–—-]\s*(?=[a-záéíóú]{3}|\d)/i); s = s || parseYM(a); e = e || parseYM(b); }
      const ten = g(ix.t); const vac = !ten || /vac[ií]o|disponible/i.test(ten);
      return { label: g(ix.l), tenant: vac ? '' : ten, giro: g(ix.g), m2: +String(g(ix.m)).replace(/[^\d.]/g, '') || 0, rentC: vac ? 0 : toCents(g(ix.r)), maintMode: 'amt', maintC: toCents(g(ix.k)), maintPct: 0, iva: true, start: s, end: e, vacant: vac }; })
      .filter((u) => u.tenant || u.label || u.m2);
  };
  U.act('presPaste', () => { U.requireOperate();
    U.form({ title: 'Pegar rent roll desde Excel', intro: '<p class="small mut">En Excel selecciona la tabla con encabezados (Arrendatario, Giro, Local, GLA m², Renta, Mantenimiento, Contrato o Inicio/Fin), cópiala y pégala aquí. Los locales que ya tienes no se borran.</p>',
      fields: [{ id: 'txt', label: 'Tabla', type: 'textarea', full: true }], submit: 'Agregar locales',
      onSubmit: async (v) => { const us = U.presParseRoll(document.getElementById('f_txt').value); if (!us.length) throw new Error('No reconocí renglones. Copia la tabla con sus encabezados.');
        const p = cur(); p.units = [...(p.units || []), ...us]; await save(p, `pegó ${us.length} locales`); U.toast(`${us.length} locales agregados. Revisa cada recuadro.`); } });
    setTimeout(() => { const t = document.getElementById('f_txt'); if (t) t.rows = 10; }, 0);
  });

  /* ---------------- fotos: arreglo automático en el navegador ---------------- */
  async function bitmapOf(blob) { try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch (e) { return await createImageBitmap(blob); } }
  async function toJpegOrPng(file, max) { const b = await bitmapOf(file); const k = Math.min(1, max / Math.max(b.width, b.height)); const cv = document.createElement('canvas'); cv.width = Math.round(b.width * k); cv.height = Math.round(b.height * k); cv.getContext('2d').drawImage(b, 0, 0, cv.width, cv.height);
    const png = /png|svg/.test(file.type); const bl = await new Promise((r) => cv.toBlob(r, png ? 'image/png' : 'image/jpeg', 0.9)); return new File([bl], png ? 'logo.png' : 'logo.jpg', { type: bl.type }); }
  // Quita franjas casi negras o casi blancas en las orillas (marcos de capturas y PDF).
  function trimBox(g, w, h) {
    const d = g.getImageData(0, 0, w, h).data; const lum = (x, y) => { const i = (y * w + x) * 4; return 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; };
    const flatRow = (y) => { let s = 0, s2 = 0, n = 0; for (let x = 0; x < w; x += 4) { const v = lum(x, y); s += v; s2 += v * v; n++; } const m = s / n; return (m < 28 || m > 242) && s2 / n - m * m < 90; };
    const flatCol = (x, y0, y1) => { let s = 0, s2 = 0, n = 0; for (let y = y0; y < y1; y += 4) { const v = lum(x, y); s += v; s2 += v * v; n++; } const m = s / n; return (m < 28 || m > 242) && s2 / n - m * m < 90; };
    let t = 0, b = h - 1; while (t < h * 0.3 && flatRow(t)) t++; while (b > h * 0.7 && flatRow(b)) b--;
    let l = 0, r = w - 1; while (l < w * 0.3 && flatCol(l, t, b)) l++; while (r > w * 0.7 && flatCol(r, t, b)) r--;
    return { x: l, y: t, w: r - l + 1, h: b - t + 1 };
  }
  U.presEnhance = async (blob, { rot = 0, tilt = 0, max = 2000 } = {}) => {
    const bmp = await bitmapOf(blob);
    // 1) girar / enderezar y quitar orillas planas
    const R = ((rot % 360) + 360) % 360; const sw = R % 180 ? bmp.height : bmp.width, sh = R % 180 ? bmp.width : bmp.height;
    let cv = document.createElement('canvas'); cv.width = sw; cv.height = sh; let g = cv.getContext('2d');
    g.translate(sw / 2, sh / 2); g.rotate((R * Math.PI) / 180); g.drawImage(bmp, -bmp.width / 2, -bmp.height / 2); g.setTransform(1, 0, 0, 1, 0, 0);
    let box = trimBox(g, sw, sh);
    if (tilt) { const a = (tilt * Math.PI) / 180; const z = Math.abs(Math.cos(a)) + Math.abs(Math.sin(a)) * Math.max(box.w / box.h, box.h / box.w); const c2 = document.createElement('canvas'); c2.width = box.w; c2.height = box.h; const g2 = c2.getContext('2d');
      g2.translate(box.w / 2, box.h / 2); g2.rotate(a); g2.scale(z, z); g2.drawImage(cv, box.x, box.y, box.w, box.h, -box.w / 2, -box.h / 2, box.w, box.h); cv = c2; g = g2; box = { x: 0, y: 0, w: box.w, h: box.h }; }
    // 2) tamaño final
    const k = Math.min(1, max / Math.max(box.w, box.h)); const W = Math.round(box.w * k), H = Math.round(box.h * k);
    const out = document.createElement('canvas'); out.width = W; out.height = H; const o = out.getContext('2d'); o.imageSmoothingQuality = 'high'; o.drawImage(cv, box.x, box.y, box.w, box.h, 0, 0, W, H);
    // 3) luz y color: niveles automáticos (0.5%–99.5%), balance de blancos suave y un poco más de viveza
    const im = o.getImageData(0, 0, W, H); const d = im.data; const N = W * H; const hist = new Uint32Array(256); let sr = 0, sg = 0, sb = 0;
    for (let i = 0; i < d.length; i += 4) { hist[(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) | 0]++; sr += d[i]; sg += d[i + 1]; sb += d[i + 2]; }
    let lo = 0, hi = 255, acc = 0; for (; lo < 255; lo++) { acc += hist[lo]; if (acc > N * 0.005) break; } acc = 0; for (; hi > 0; hi--) { acc += hist[hi]; if (acc > N * 0.005) break; }
    if (hi - lo < 40) { lo = 0; hi = 255; } const gain = Math.min(1.7, 255 / Math.max(1, hi - lo));
    const avg = (sr + sg + sb) / 3 / N; const wb = [sr, sg, sb].map((s) => 1 + ((avg / (s / N || 1)) - 1) * 0.5);
    let mean = 0; for (let v = 0; v < 256; v++) mean += v * hist[v]; mean /= N; const gamma = mean < 100 ? 0.82 : mean < 115 ? 0.9 : 1;
    const lut = new Uint8ClampedArray(256); for (let v = 0; v < 256; v++) lut[v] = 255 * Math.pow(Math.min(1, Math.max(0, ((v - lo) * gain) / 255)), gamma);
    for (let i = 0; i < d.length; i += 4) { let r = lut[Math.min(255, d[i] * wb[0]) | 0], gg = lut[Math.min(255, d[i + 1] * wb[1]) | 0], b = lut[Math.min(255, d[i + 2] * wb[2]) | 0]; const l = 0.299 * r + 0.587 * gg + 0.114 * b;
      d[i] = l + (r - l) * 1.08; d[i + 1] = l + (gg - l) * 1.08; d[i + 2] = l + (b - l) * 1.08; }
    // 4) nitidez ligera (máscara de enfoque 3×3)
    const src = new Uint8ClampedArray(d); const A = 0.32;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = (y * W + x) * 4; for (let ch = 0; ch < 3; ch++) { const c0 = src[i + ch]; const bl = (src[i + ch - 4] + src[i + ch + 4] + src[i + ch - W * 4] + src[i + ch + W * 4]) / 4; d[i + ch] = c0 + (c0 - bl) * A; } }
    o.putImageData(im, 0, 0);
    const bl = await new Promise((r) => out.toBlob(r, 'image/jpeg', 0.86)); return new File([bl], 'foto.jpg', { type: 'image/jpeg' });
  };
  const keepOriginal = async (f) => { const b = await bitmapOf(f); const k = Math.min(1, 2600 / Math.max(b.width, b.height)); const cv = document.createElement('canvas'); cv.width = Math.round(b.width * k); cv.height = Math.round(b.height * k); cv.getContext('2d').drawImage(b, 0, 0, cv.width, cv.height); const bl = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.9)); return new File([bl], 'original.jpg', { type: 'image/jpeg' }); };
  const assetsOrFail = async () => { const a = window.claude && (await window.claude.use('assets').catch(() => null)); if (!a) throw new Error('La carga de fotos solo funciona en la app publicada.'); return a; };
  U.act('chg_presPhotos', async (el) => {
    try { U.requireOperate(); const files = [...el.files].filter((f) => /^image\//.test(f.type)); el.value = ''; if (!files.length) return; const a = await assetsOrFail(); const p = cur(); p.photos = p.photos || [];
      let n = 0; for (const f of files) { U.toast(`Arreglando foto ${++n} de ${files.length}…`);
        const [orig, fixed] = await Promise.all([keepOriginal(f).then((x) => a.upload(x)), U.presEnhance(f).then((x) => a.upload(x))]);
        const hasCover = p.photos.some((x) => x.role === 'cover'); p.photos.push({ id: 'ph' + Date.now().toString(36) + n, src: fixed.id, fixed: fixed.id, orig: orig.id, enh: true, rot: 0, tilt: 0, role: hasCover ? 'fachada' : 'cover', pos: '50% 50%' }); }
      await save(p, `subió ${files.length} foto(s)`); U.toast(`${files.length} foto(s) listas. Revisa dónde va cada una.`);
    } catch (e) { U.toast(e.message || String(e), true); }
  });
  U.act('chg_presPlans', async (el) => {
    try { U.requireOperate(); const files = [...el.files]; el.value = ''; if (!files.length) return; const a = await assetsOrFail(); const p = cur(); p.photos = p.photos || []; let k = 0;
      for (const f of files) {
        if (f.type === 'application/pdf') { await U.loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'); window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
          const doc = await window.pdfjsLib.getDocument({ data: await f.arrayBuffer() }).promise;
          for (let i = 1; i <= Math.min(doc.numPages, 6); i++) { U.toast(`Leyendo plano, página ${i}…`); const pg = await doc.getPage(i); const vp0 = pg.getViewport({ scale: 1 }); const vp = pg.getViewport({ scale: Math.min(3, 2200 / Math.max(vp0.width, vp0.height)) });
            const cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); await pg.render({ canvasContext: g, viewport: vp }).promise;
            const bl = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.88)); const up = await a.upload(new File([bl], 'plano.jpg', { type: 'image/jpeg' })); p.photos.push({ id: 'pl' + Date.now().toString(36) + i, src: up.id, role: 'plano', caption: doc.numPages > 1 ? `Página ${i}` : '' }); k++; } }
        else if (/^image\//.test(f.type)) { const up = await a.upload(await toJpegOrPng(f, 2400)); p.photos.push({ id: 'pl' + Date.now().toString(36), src: up.id, role: 'plano', caption: '' }); k++; } }
      await save(p, `subió ${k} plano(s)`); U.toast(`${k} plano(s) agregados`);
    } catch (e) { U.toast(e.message || String(e), true); }
  });
  U.act('chg_presRole', async (el) => { U.requireOperate(); const p = cur(); const x = p.photos[+el.dataset.i]; if (el.value === 'cover') p.photos.forEach((y) => { if (y.role === 'cover') y.role = 'fachada'; }); x.role = el.value; await save(p); });
  U.act('presDelPh', async (el) => { U.requireOperate(); const p = cur(); if (!confirm('¿Quitar esta foto de la presentación?')) return; p.photos.splice(+el.dataset.i, 1); await save(p, 'quitó una foto'); });
  // Ajustar: punto de enfoque (toca la parte que debe verse), girar, enderezar y volver a la original.
  U.act('presAdj', (el) => { const p = cur(); const i = +el.dataset.i; const x = p.photos[i];
    U.modal(`<h2>Ajustar foto</h2><p class="small mut">Toca la parte de la foto que siempre debe verse en las diapositivas.</p>
      <div id="adjBox" style="position:relative;cursor:crosshair"><img data-blob="${esc(x.src)}" alt="Foto" style="width:100%;max-height:52vh;object-fit:contain;border-radius:10px;display:block"><i id="adjDot" style="position:absolute;left:${esc((x.pos || '50% 50%').split(' ')[0])};top:${esc((x.pos || '50% 50%').split(' ')[1])};width:22px;height:22px;margin:-11px;border-radius:11px;border:3px solid #fff;background:#B5813F;box-shadow:0 1px 6px rgba(0,0,0,.4)"></i></div>
      <div class="row mt" style="gap:8px;flex-wrap:wrap">${x.role !== 'plano' ? `<button class="btn sm" data-act="presRe" data-i="${i}" data-r="90">Girar 90°</button><button class="btn sm" data-act="presRe" data-i="${i}" data-t="-1">Enderezar ↺</button><button class="btn sm" data-act="presRe" data-i="${i}" data-t="1">Enderezar ↻</button>
        <button class="btn sm" data-act="presOrig" data-i="${i}">${x.src === x.orig ? 'Usar la arreglada' : 'Usar la original'}</button>` : ''}<span class="sp"></span><button class="btn pri" data-act="close">Listo</button></div>`);
    setTimeout(() => { const b = document.getElementById('adjBox'); if (!b) return; b.addEventListener('click', async (e) => { const im = b.querySelector('img').getBoundingClientRect(); const px = Math.round(((e.clientX - im.left) / im.width) * 100), py = Math.round(((e.clientY - im.top) / im.height) * 100);
      if (px < 0 || px > 100 || py < 0 || py > 100) return; x.pos = `${px}% ${py}%`; const dot = document.getElementById('adjDot'); dot.style.left = px + '%'; dot.style.top = py + '%'; await Store.put('pres', p, { silent: true }); }); }, 0); });
  U.act('presRe', async (el) => {
    try { const p = cur(); const x = p.photos[+el.dataset.i]; if (!x.orig) throw new Error('Esta foto no tiene original guardada'); const a = await assetsOrFail(); U.toast('Arreglando…');
      x.rot = ((x.rot || 0) + (+el.dataset.r || 0)) % 360; x.tilt = (x.tilt || 0) + (+el.dataset.t || 0);
      const blob = await fetch(await U.SA().signUrl(x.orig)).then((r) => r.blob()); const up = await a.upload(await U.presEnhance(blob, { rot: x.rot, tilt: x.tilt }));
      x.fixed = up.id; x.src = up.id; await save(p, 'ajustó una foto'); U.close(); U.acts.presAdj({ dataset: { i: el.dataset.i } }); } catch (e) { U.toast(e.message || String(e), true); }
  });
  U.act('presOrig', async (el) => { const p = cur(); const x = p.photos[+el.dataset.i]; x.src = x.src === x.orig ? (x.fixed || x.src) : x.orig; await save(p); U.close(); U.acts.presAdj({ dataset: { i: el.dataset.i } }); });

  /* ---------------- PDF y WhatsApp ---------------- */
  async function buildPdf(p) {
    U.toast('Armando la presentación…');
    await Promise.all([U.loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'), U.loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js')]);
    const r = await prep(p); try { await document.fonts.load('800 40px Montserrat'); await document.fonts.load('400 14px Montserrat'); await document.fonts.load('700 20px "Cormorant Garamond"'); } catch (e) { }
    const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:-12000px;top:0;width:960px;pointer-events:none'; host.setAttribute('aria-hidden', 'true');
    host.innerHTML = slides(p, r).join(''); document.body.appendChild(host);
    try {
      const t0 = Date.now(); while (Date.now() - t0 < 20000) { const ims = [...host.querySelectorAll('img')]; if (ims.every((i) => (i.complete && i.naturalWidth > 1) || i.classList.contains('broken'))) break; await new Promise((s) => setTimeout(s, 250)); }
      const doc = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'pt', format: [960, 540], compress: true }); const els = [...host.children];
      for (let i = 0; i < els.length; i++) { U.toast(`Armando la presentación… ${i + 1} de ${els.length}`);
        const cv = await window.html2canvas(els[i], { scale: 2, useCORS: true, backgroundColor: '#F7F3EC', logging: false, width: 960, height: 540, windowWidth: 960 });
        if (i) doc.addPage([960, 540], 'landscape'); doc.addImage(cv.toDataURL('image/jpeg', 0.88), 'JPEG', 0, 0, 960, 540, undefined, 'FAST'); }
      return doc.output('blob');
    } finally { host.remove(); }
  }
  const fileName = (p) => `MY CAPITAL - ${(p.name || 'Presentacion').replace(/[^\p{L}\p{N} ._-]/gu, '').trim()}.pdf`;
  U.act('presPdf', async () => { const p = cur(); try { const b = await buildPdf(p); await U.download(fileName(p), b, 'application/pdf'); U.log('Descargó presentación', p.name); } catch (e) { U.toast('No se pudo armar el PDF: ' + (e.message || e), true); } });
  U.act('presWa', async () => { const p = cur(); try { const b = await buildPdf(p); const f = new File([b], fileName(p), { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: p.name, text: `${p.name} · MY CAPITAL` }); }
    else { await U.download(fileName(p), b, 'application/pdf'); U.toast('Se descargó el PDF: adjúntalo en WhatsApp.'); }
    if (p.status !== 'Enviada') { p.status = 'Enviada'; await save(p, 'mandada por WhatsApp'); } } catch (e) { if (e && e.name === 'AbortError') return; U.toast('No se pudo compartir: ' + (e.message || e), true); } });

  U.presSlides = slides; U.presMissing = missing;
  U.presHelpers = { payRows, coverOf, gallery, photosOf, locCount, single, KLABEL, tx };
})();
