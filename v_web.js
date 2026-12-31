/* MY CAPITAL — Conexión con la página pública mycapital.com.mx.
   - Presentaciones → "Publicar en la página": guarda una copia limpia (solo lo que va en la presentación) en la
     colección mc_web y sube las fotos a la carpeta pública "web". La página solo la muestra a quien tenga liga privada.
   - CRM → "Liga privada": crea una liga con vencimiento para que ese prospecto vea las oportunidades publicadas;
     se puede copiar, mandar por WhatsApp y quitar. Lo que llena el prospecto en la página entra solo al CRM. */
(() => {
  const { esc, fmtPlain, fdate } = U;
  const WEB = () => ((window.MC_CONFIG || {}).webUrl || 'https://mycapital.com.mx/').replace(/\/?$/, '/');

  async function copyPublic(a, ph, presId) {
    const blob = await fetch(await U.SA().signUrl(ph.src)).then((r) => { if (!r.ok) throw new Error('No pude leer una foto'); return r.blob(); });
    return a.webUpload(`${presId}/${ph.id || ph.src.split('/').pop().replace(/\.\w+$/, '')}.jpg`, blob);
  }

  async function publish(p) {
    const H = U.presHelpers; const c = MC.presCalc(p);
    const a = window.claude && (await window.claude.use('assets').catch(() => null)); if (!a || !a.webUpload) throw new Error('Publicar solo funciona en la app conectada.');
    const cov = H.coverOf(p); const gal = H.gallery(p).slice(0, 12); const plans = H.photosOf(p, ['plano']).slice(0, 6); const total = 1 + gal.length + plans.length; let n = 0;
    const up = async (ph) => { U.toast(`Subiendo fotos a la página… ${++n} de ${total}`); return { url: await copyPublic(a, ph, p.id), pos: ph.pos || '50% 50%', caption: ph.caption || '' }; };
    const cover = cov ? await up(cov) : null; const photos = []; for (const x of gal) photos.push(await up(x)); const planos = []; for (const x of plans) planos.push(await up(x));
    const logos = {}; for (const u of (p.units || []).filter((x) => x.logo && !x.vacant)) { try { logos[u.logo] = await a.webUpload(`${p.id}/logo-${u.logo.split('/').pop().replace(/\.\w+$/, '')}.png`, await fetch(await U.SA().signUrl(u.logo)).then((r) => r.blob())); } catch (e) { /* sin logo: se muestra el nombre */ } }
    const txt = (k) => H.tx(p, k);
    const doc = { id: p.id, published: true, publishedAt: new Date().toISOString(), name: p.name || 'Oportunidad', kind: p.kind, kindLabel: H.KLABEL[p.kind] || '', city: p.city || '', zone: p.zone || '',
      address: p.address || '', mapsUrl: p.mapsUrl || (p.lat != null ? `https://www.google.com/maps?q=${p.lat},${p.lng}` : ''), lat: p.lat ?? null, lng: p.lng ?? null,
      texts: { projectTitle: H.single(p) ? '' : txt('projectTitle'), project: H.single(p) ? '' : txt('project'), location: txt('location'), plusvalia: txt('plusvalia'), crecimiento: txt('crecimiento'), entorno: txt('entorno') },
      surfaces: String(p.surfaces || '').split('\n').map((x) => x.trim()).filter(Boolean), parking: p.showParking ? (p.parking || '') : '',
      cover, photos, plans: planos,
      units: (p.units || []).map((u) => ({ label: u.label || '', tenant: u.vacant ? '' : (u.tenant || ''), giro: u.giro || '', m2: +u.m2 || 0, vacant: !!u.vacant, logo: u.logo ? (logos[u.logo] || '') : '',
        rentC: u.vacant ? 0 : Math.round(u.rentC || 0), maintC: u.vacant ? 0 : MC.presUnitMaintC(u), iva: u.iva !== false, start: u.start || '', end: u.end || '' })),
      numbers: { totalM2: c.totalM2, locales: H.locCount(p), tenants: c.tenants, occupancyPct: c.occupancyPct, waltYears: c.waltYears, rentC: c.rentC, maintC: c.maintC, monthC: c.monthC, monthIvaC: c.monthIvaC,
        annualIvaC: c.annualIvaC, expRows: c.expRows, feeC: c.feeC, feePct: c.feePct, feeAmt: c.feeAmt, noiC: c.noiC, totalC: c.totalC, capPct: c.capPct, costRows: c.costRows },
      tickets: c.tickets, payRows: H.payRows(p).filter((x) => x.label || x.pct) };
    await Store.put('web', doc);
    p.web = { published: true, at: doc.publishedAt }; await Store.put('pres', p); await U.log('Publicó en la página', p.name);
  }

  U.act('presWeb', async (el) => {
    U.requireOperate(); const p = Store.get('pres', U.st.param); U.close();
    try {
      if (p.web && p.web.published && !el.dataset.update) {
        if (!confirm(`¿Quitar "${p.name}" de la página? Los prospectos con liga ya no la verán.`)) return;
        const w = Store.get('web', p.id); if (w) { w.published = false; await Store.put('web', w); } p.web = { published: false }; await Store.put('pres', p); await U.log('Quitó de la página', p.name); U.toast('Quitada de la página.'); return;
      }
      const miss = U.presMissing(p).filter((x) => !/opcional/.test(x));
      if (miss.length && !confirm(`Todavía falta: ${miss.join(', ')}.\n\n¿Publicarla así?`)) return;
      await publish(p); U.toast('Listo: la ven los prospectos que tengan liga privada (CRM → Liga).');
    } catch (e) { U.toast('No se pudo publicar: ' + (e.message || e), true); }
  });

  /* ---------------- CRM: liga privada por prospecto ---------------- */
  const token = () => { const b = crypto.getRandomValues(new Uint8Array(24)); return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const accessOf = (crmId) => Store.where('webaccess', (x) => x.crmId === crmId && !x.revoked).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))[0] || null;
  const linkOf = (x) => `${WEB()}oportunidades.html#${x.token}`;
  U.webAccessOf = accessOf;
  const msgOf = (c, x) => `Hola ${String(c.name || '').split(' ')[0]}, como platicamos, aquí puedes ver las oportunidades de inversión de MY CAPITAL:\n${linkOf(x)}\n\nLa liga es personal y está activa hasta el ${fdate(x.expiresAt)}. Cualquier duda, aquí estoy.`;

  U.act('crmAccess', (el) => {
    const c = Store.get('crm', el.dataset.id); const x = accessOf(c.id); const pubs = Store.where('web', (w) => w.published).length; const can = U.canOperate();
    const ph = String(c.phone || '').replace(/\D/g, '');
    U.modal(`<h2>Liga privada · ${esc(c.name)}</h2>
      <p class="small mut">Con esta liga ve las oportunidades publicadas en mycapital.com.mx (${pubs} hoy). Es personal y vence sola.</p>
      ${x ? `<div class="card" style="background:var(--bg2,#F7F3EC)"><div class="small" style="word-break:break-all"><b>${esc(linkOf(x))}</b></div>
          <div class="small mut mt">Vence el ${fdate(x.expiresAt)} · ${x.views ? `La abrió ${x.views} día(s), la última ${esc(String(x.lastSeen || '').replace('T', ' '))}` : 'Todavía no la abre'}</div></div>
        <div class="row mt" style="gap:8px;flex-wrap:wrap"><button class="btn" data-act="crmAccessCopy" data-id="${esc(c.id)}">Copiar mensaje</button>${ph ? `<a class="btn pri" target="_blank" rel="noopener" href="https://wa.me/${ph.length === 10 ? '52' + ph : ph}?text=${encodeURIComponent(msgOf(c, x))}">Mandar por WhatsApp</a>` : ''}
          ${can ? `<button class="btn" data-act="crmAccessNew" data-id="${esc(c.id)}">Renovar 30 días</button><button class="btn ghost" style="color:var(--bad)" data-act="crmAccessOff" data-id="${esc(c.id)}">Quitar acceso</button>` : ''}</div>`
        : `<div class="empty">Todavía no tiene liga.</div>${can ? `<div class="row mt"><button class="btn pri" data-act="crmAccessNew" data-id="${esc(c.id)}">Crear liga (30 días)</button></div>` : ''}`}
      ${(c.webInterest || []).length ? `<h3 class="mt">Le interesó</h3>${c.webInterest.map((w) => `<div class="small" style="padding:4px 0">${esc(w.opp)}${w.amount ? ` · ${esc(w.amount)}` : ''} · ${esc(String(w.at || '').replace('T', ' '))}${w.note ? `<div class="mut">${esc(w.note)}</div>` : ''}</div>`).join('')}` : ''}
      <div class="row mt" style="justify-content:flex-end"><button class="btn ghost" data-act="close">Cerrar</button></div>`);
  });
  U.act('crmAccessNew', async (el) => {
    const c = Store.get('crm', el.dataset.id); const old = accessOf(c.id); if (old) { old.revoked = true; await Store.put('webaccess', old, { silent: true }); }
    const exp = MC.addDays ? MC.addDays(MC.today(), 30) : new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
    await Store.put('webaccess', { token: token(), crmId: c.id, name: String(c.name || '').split(' ')[0], expiresAt: exp, createdAt: new Date().toISOString(), createdBy: U.me().name, views: 0 });
    if (['Prospecto nuevo', 'Contactado'].includes(c.status)) { c.status = 'Información enviada'; await Store.put('crm', c); }
    await U.log('Liga privada a oportunidades', c.name); U.close(); U.acts.crmAccess({ dataset: { id: c.id } });
  });
  U.act('crmAccessOff', async (el) => { const c = Store.get('crm', el.dataset.id); const x = accessOf(c.id); if (!x || !confirm('¿Quitarle el acceso? La liga deja de funcionar de inmediato.')) return; x.revoked = true; await Store.put('webaccess', x); await U.log('Quitó liga privada', c.name); U.close(); U.toast('Acceso quitado'); });
  U.act('crmAccessCopy', async (el) => { const c = Store.get('crm', el.dataset.id); const x = accessOf(c.id); try { await navigator.clipboard.writeText(msgOf(c, x)); U.toast('Mensaje copiado'); } catch (e) { U.toast(linkOf(x)); } });
})();
