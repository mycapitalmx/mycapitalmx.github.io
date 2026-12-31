/* MY CAPITAL · mycapital.com.mx
   - Formulario: manda los datos a la función mc_web_lead (entra al CRM de la app como "Prospecto nuevo").
   - Oportunidades: con la liga privada (#token) pide a mc_web_opps solo lo que se publicó desde la app. */
(() => {
  const SB = 'https://yxljliabyvhivzvxnmlk.supabase.co';
  const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl4bGpsaWFieXZoaXZ6dnhubWxrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc4NzE0NjEsImV4cCI6MjExMzQ0NzQ2MX0.Puhuy7mSUyT07hjcmY81_OqRbehJUerb6AYANDShOtQ';
  const APP = /mycapital\.com\.mx$/.test(location.hostname) ? 'https://app.mycapital.com.mx/' : 'https://mycapitalmx.github.io/';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rpc = async (fn, body) => {
    const r = await fetch(`${SB}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = t; }
    if (!r.ok) throw new Error((j && (j.message || j.hint)) || 'No se pudo enviar. Intenta de nuevo.');
    return j;
  };
  document.querySelectorAll('[data-app]').forEach((a) => { a.href = APP; });
  const yr = $('#yr'); if (yr) yr.textContent = String(new Date().getFullYear());

  /* ---------- formulario ---------- */
  const f = $('#lead');
  if (f) f.addEventListener('submit', async (e) => {
    e.preventDefault(); const m = $('#leadMsg'); const b = f.querySelector('button[type=submit]');
    const v = Object.fromEntries(new FormData(f).entries()); v.consent = f.consent.checked ? 'true' : '';
    const digits = String(v.phone || '').replace(/\D/g, '');
    const bad = !v.name || v.name.trim().length < 3 ? 'Escribe tu nombre completo.' : digits.length < 10 && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email || '') ? 'Escribe tu celular a 10 dígitos o un correo.' : !v.consent ? 'Falta aceptar el aviso de privacidad.' : '';
    if (bad) { m.className = 'msg err'; m.textContent = bad; return; }
    b.disabled = true; b.textContent = 'Enviando…';
    try { await rpc('mc_web_lead', { p: v }); f.reset(); m.className = 'msg ok'; m.textContent = '¡Gracias! Recibimos tus datos. Un asesor de MY CAPITAL te va a contactar pronto.'; }
    catch (err) { m.className = 'msg err'; m.textContent = err.message; }
    finally { b.disabled = false; b.textContent = 'Quiero que me contacten'; }
  });

  /* ---------- oportunidades (liga privada) ---------- */
  const root = $('#ops'); if (!root) return;
  const token = decodeURIComponent((location.hash || '').slice(1)); let data = null;
  const MES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const fmes = (ym) => (/^\d{4}-\d{2}/.test(ym || '') ? `${MES[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}` : '—');
  const money = (c, dec = true) => (c == null ? '—' : '$' + (Math.round(c) / 100).toLocaleString('es-MX', { minimumFractionDigits: dec ? 2 : 0, maximumFractionDigits: dec ? 2 : 0 }));
  const pct = (x) => (x == null || !isFinite(x) ? '—' : (Math.round(x * 10) / 10).toLocaleString('es-MX') + '%');
  const m2 = (n) => (+n || 0).toLocaleString('es-MX', { maximumFractionDigits: 2 });
  const bg = (ph) => (ph && ph.url ? `background-image:url('${esc(ph.url)}');background-position:${esc(ph.pos || '50% 50%')}` : '');

  function list() {
    const ops = data.opps || [];
    root.innerHTML = `<section class="ophead"><div class="wrap"><div class="k">Oportunidades MY CAPITAL</div><h1>Hola${data.name ? ' ' + esc(data.name) : ''}, estas son las plazas que tenemos hoy.</h1><p style="color:#C9CED8;margin:0">Tu liga es personal${data.expiresAt ? ` y está activa hasta el ${esc(new Date(data.expiresAt + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }))}` : ''}.</p></div></section>
      <section style="padding-top:44px"><div class="wrap">${ops.length ? `<div class="grid g3">${ops.map((o, i) => { const n = o.numbers || {};
        return `<button class="opcard" data-i="${i}"><div class="ph" style="${bg(o.cover)}"></div><div class="bd"><div class="k" style="font-size:11px">${esc(o.kindLabel)}${o.city ? ' · ' + esc(o.city) : ''}</div><h3>${esc(o.name)}</h3>
          <div class="pills">${n.totalM2 ? `<span class="pill">${m2(n.totalM2)} m²</span>` : ''}${n.tenants ? `<span class="pill">${n.tenants} ${n.tenants === 1 ? 'inquilino' : 'inquilinos'}</span>` : ''}${n.capPct != null ? `<span class="pill" style="background:#F3E6D3">CAP ${pct(n.capPct)}</span>` : ''}</div></div></button>`; }).join('')}</div>`
        : '<div class="card center">Por ahora no hay oportunidades abiertas. Te avisamos en cuanto tengamos una nueva.</div>'}</div></section>`;
    root.querySelectorAll('.opcard').forEach((b) => b.addEventListener('click', () => { detail(+b.dataset.i); window.scrollTo(0, 0); }));
  }

  function detail(i) {
    const o = data.opps[i]; const n = o.numbers || {}; const t = o.texts || {}; const units = (o.units || []).slice().sort((a, b) => (a.vacant - b.vacant) || (b.rentC - a.rentC));
    const tk = o.tickets || []; const plan = o.payRows || []; const planPct = plan.reduce((s, x) => s + (+x.pct || 0), 0); const single = units.length <= 1;
    const pics = [o.cover, ...(o.photos || [])].filter(Boolean);
    root.innerHTML = `<section class="ophead" style="${o.cover ? `background:linear-gradient(90deg,rgba(20,27,41,.95),rgba(20,27,41,.55)),url('${esc(o.cover.url)}') center/cover` : ''}"><div class="wrap">
        <button class="back" id="back">‹ Todas las oportunidades</button><div class="k" style="margin-top:22px">${esc(o.kindLabel)}${o.city ? ' · ' + esc(o.city) : ''}</div><h1>${esc(o.name)}</h1>
        <p style="color:#C9CED8;margin:0">${esc([o.address, o.zone, o.city].filter(Boolean).join(' · '))}${o.mapsUrl ? ` · <a href="${esc(o.mapsUrl)}" target="_blank" rel="noopener" style="color:#D9B27A">Ver en Google Maps</a>` : ''}</p></div></section>
      <section style="padding-top:40px"><div class="wrap" style="display:flex;flex-direction:column;gap:34px">
        <div class="kpis"><div class="kpi n"><span>Inversión total</span><b>${money(n.totalC, false)}</b></div><div class="kpi"><span>Utilidad neta anual*</span><b>${money(n.noiC, false)}</b></div><div class="kpi"><span>Utilidad mensual*</span><b>${money(Math.round((n.noiC || 0) / 12), false)}</b></div><div class="kpi g"><span>Cap rate*</span><b>${pct(n.capPct)}</b></div></div>
        ${t.project || t.projectTitle ? `<div class="sec-h" style="margin:0"><h2 style="font-size:28px">${esc(t.projectTitle || 'El proyecto')}</h2>${t.project ? `<p>${esc(t.project)}</p>` : ''}</div>` : ''}
        <div class="stats4">${[[`${m2(n.totalM2)} m²`, single ? 'Superficie' : 'Área rentable'], [n.locales || units.length, 'Locales'], [n.tenants, 'Inquilinos'], [pct(n.occupancyPct), 'Ocupación']].map(([a, b]) => `<div class="card" style="padding:18px"><b class="mont" style="font-size:24px">${esc(a)}</b><div class="note">${b}</div></div>`).join('')}</div>
        ${(o.surfaces || []).length ? `<div class="card"><h3 style="margin-top:0">Superficies</h3>${o.surfaces.map((x) => `<div style="padding:6px 0;border-bottom:1px solid #EFE8DC">${esc(x)}</div>`).join('')}</div>` : ''}
        ${pics.length > 1 ? `<div class="gal">${pics.slice(0, 9).map((p) => `<img src="${esc(p.url)}" alt="Foto de ${esc(o.name)}" loading="lazy" style="object-position:${esc(p.pos || '50% 50%')}">`).join('')}</div>` : ''}
        ${t.location || t.plusvalia || t.crecimiento || t.entorno ? `<div class="grid g2"><div class="card"><div class="k">Ubicación</div>${t.location ? `<p style="margin-top:10px">${esc(t.location)}</p>` : ''}${o.mapsUrl ? `<p style="margin-top:12px"><a class="btn line" href="${esc(o.mapsUrl)}" target="_blank" rel="noopener">Abrir en Google Maps</a></p>` : ''}</div>
          <div class="card">${[['Plusvalía', t.plusvalia], ['Crecimiento', t.crecimiento], ['Entorno', t.entorno]].filter((x) => x[1]).map(([a, b]) => `<h3 style="margin-top:0">${a}</h3><p style="margin-bottom:14px">${esc(b)}</p>`).join('')}</div></div>` : ''}
        ${units.length ? `<div><h2 class="mont" style="font-size:26px;margin:0 0 14px">${single ? 'El inquilino' : 'Inquilinos'}</h2><div class="tblwrap"><table class="tbl"><thead><tr><th>Inquilino</th><th>Giro</th><th class="n">m²</th><th class="n">Renta mensual</th><th class="n">Mantenimiento</th><th>Contrato</th></tr></thead><tbody>
          ${units.map((u) => `<tr><td><b>${u.vacant ? 'Disponible' : esc(u.tenant || '—')}</b>${u.label ? `<div class="note">Local ${esc(u.label)}</div>` : ''}</td><td class="mu">${esc(u.giro || '')}</td><td class="n">${m2(u.m2)}</td><td class="n">${u.vacant ? '—' : money(u.rentC) + (u.iva ? ' + IVA' : '')}</td><td class="n">${u.vacant ? '—' : money(u.maintC)}</td><td class="mu">${u.vacant ? '—' : `${fmes(u.start)} – ${fmes(u.end)}`}</td></tr>`).join('')}
          ${units.length > 1 ? `<tr class="t"><td>Total mensual</td><td></td><td class="n">${m2(n.totalM2)}</td><td class="n">${money(n.rentC)}</td><td class="n">${money(n.maintC)}</td><td></td></tr>` : ''}</tbody></table></div></div>` : ''}
        <div class="grid g2" style="align-items:start"><div><h2 class="mont" style="font-size:26px;margin:0 0 14px">Costo de adquisición</h2><div class="tblwrap"><table class="tbl"><tbody>${(n.costRows || []).map(([l, v]) => `<tr><td>${esc(l)}</td><td class="n">${money(v)}</td></tr>`).join('')}<tr class="t"><td>Total del proyecto</td><td class="n">${money(n.totalC)}</td></tr></tbody></table></div></div>
          <div><h2 class="mont" style="font-size:26px;margin:0 0 14px">Ingresos al año</h2><div class="tblwrap"><table class="tbl"><tbody><tr><td>Renta + mantenimiento mensual</td><td class="n">${money(n.monthC)}</td></tr><tr><td>Renta anual con IVA</td><td class="n">${money(n.annualIvaC)}</td></tr>
            ${(n.expRows || []).map(([l, v]) => `<tr><td>${esc(l)}</td><td class="n" style="color:var(--bad)">−${money(v)}</td></tr>`).join('')}${n.feeC ? `<tr><td>Administración${n.feeAmt ? '' : ` (${pct(n.feePct)})`}</td><td class="n" style="color:var(--bad)">−${money(n.feeC)}</td></tr>` : ''}<tr class="t"><td>Utilidad neta (NOI)*</td><td class="n">${money(n.noiC)}</td></tr></tbody></table></div></div></div>
        ${tk.length ? `<div><h2 class="mont" style="font-size:26px;margin:0 0 14px">Participaciones</h2><div class="tblwrap"><table class="tbl"><thead><tr><th>Participación</th><th class="n">Inversión</th><th class="n">Utilidad mensual*</th><th class="n">Utilidad anual*</th></tr></thead><tbody>${tk.map((x) => `<tr><td><b>${pct(x.pct)}</b></td><td class="n"><b>${money(x.amountC)}</b></td><td class="n">${money(x.monthlyC)}</td><td class="n">${money(Math.round((n.noiC || 0) * x.pct / 100))}</td></tr>`).join('')}</tbody></table></div></div>` : ''}
        ${plan.length ? `<div><h2 class="mont" style="font-size:26px;margin:0 0 14px">Calendario de aportaciones</h2><div class="tblwrap"><table class="tbl"><thead><tr><th>Concepto</th><th class="n">Porcentaje</th><th class="n">Monto</th></tr></thead><tbody>${plan.map((x) => `<tr><td>${esc(x.label || '—')}</td><td class="n">${pct(+x.pct || 0)}</td><td class="n">${money(Math.round((n.totalC || 0) * (+x.pct || 0) / 100))}</td></tr>`).join('')}<tr class="t"><td>Total</td><td class="n">${pct(planPct)}</td><td class="n">${money(Math.round((n.totalC || 0) * planPct / 100))}</td></tr></tbody></table></div></div>` : ''}
        <form id="int" class="card" style="background:var(--navy);color:#fff"><div class="k">¿Te interesa?</div><h2 class="mont" style="font-size:26px;margin:8px 0 6px">Aparta una plática sobre ${esc(o.name)}</h2><p style="color:#C9CED8;margin:0 0 16px">Tu asesor te contacta para resolver dudas y revisar los siguientes pasos. Esto no te compromete a invertir.</p>
          <div class="row2"><label class="f" style="color:#fff">¿Cuánto te gustaría invertir? <span style="font-weight:400;color:#C9CED8">(aproximado)</span><input class="inp" name="amount" inputmode="decimal" placeholder="$"></label><label class="f" style="color:#fff">Comentario <span style="font-weight:400;color:#C9CED8">(opcional)</span><input class="inp" name="note"></label></div>
          <button class="btn pri" type="submit">Me interesa</button><div id="intMsg" role="status" aria-live="polite"></div></form>
        <p class="note">* Estimaciones antes de ISR con base en la utilidad neta proyectada de los contratos vigentes. No son una garantía de rendimiento. Toda inversión inmobiliaria implica riesgos: salida de inquilinos, locales vacíos, cambios en la zona o en la economía. Esta información es confidencial y personal; no la compartas.</p>
      </div></section>`;
    $('#back').addEventListener('click', () => { list(); window.scrollTo(0, 0); });
    $('#int').addEventListener('submit', async (e) => { e.preventDefault(); const fm = e.target; const msg = $('#intMsg'); const b = fm.querySelector('button');
      b.disabled = true; try { await rpc('mc_web_interest', { t: token, opp: o.id, amount: fm.amount.value, note: fm.note.value }); msg.className = 'msg ok'; msg.textContent = '¡Listo! Tu asesor te contacta pronto.'; fm.reset(); }
      catch (err) { msg.className = 'msg err'; msg.textContent = err.message; } finally { b.disabled = false; } });
  }

  (async () => {
    if (!token) { root.innerHTML = `<section class="ophead"><div class="wrap"><div class="k">Oportunidades MY CAPITAL</div><h1>Esta sección es privada.</h1><p style="color:#C9CED8">Para ver las oportunidades necesitas la liga personal que te manda tu asesor.</p><p><a class="btn pri" href="index.html#contacto">Quiero que me contacten</a></p></div></section>`; return; }
    root.innerHTML = '<section class="ophead"><div class="wrap"><h1>Cargando…</h1></div></section>';
    try { data = await rpc('mc_web_opps', { t: token }); list(); }
    catch (err) { root.innerHTML = `<section class="ophead"><div class="wrap"><div class="k">Oportunidades MY CAPITAL</div><h1>No pudimos abrir tu liga.</h1><p style="color:#C9CED8">${esc(err.message)}</p><p><a class="btn pri" href="index.html#contacto">Pedir una nueva</a></p></div></section>`; }
  })();
})();
