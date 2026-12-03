/* Étiquettes CLP — interface. */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const DEFAULTS = {
    width: 40, length: 30, gap: 6, density: 4, margin: 0.8, picto: 14.2, minFont: 0.8, threshold: 170,
    customLabel: true, rotate180: false,
    font: 'Arial Narrow, Helvetica Neue, Arial, sans-serif',
    usage: 'flacon', titlePrefix: 'Fragrance', quantity: '15 ml', supplier: '', showCodes: false, customTexts: {},
    small125: true, maxP: 6, autoFit: true, targetFont: 1.6, minP: 4,
  };
  const PICTOS = ['GHS02', 'GHS05', 'GHS06', 'GHS07', 'GHS08', 'GHS09'];

  const state = {
    store: { settings: {}, products: {}, history: [] },
    settings: { ...DEFAULTS },
    selectedId: null,
    printer: null,
    queue: [],
    mode: 'clp', // 'clp' : fragrances (fiches de sécurité) ; 'libre' : étiquettes libres
    customId: null,
  };

  // ------------------------------------------------------------------ utilitaires
  function log(msg) {
    const t = new Date().toLocaleTimeString('fr-BE');
    const pre = $('#log');
    pre.textContent = `[${t}] ${msg}\n` + pre.textContent.slice(0, 20000);
    console.log('[Etiquettes]', msg);
  }

  // Stockage dans le navigateur (IndexedDB) : « kv » pour les données, « pdfs » pour les fiches.
  // Rien ne part sur Internet : tout reste dans Chrome, sur cet ordinateur.
  const DB = (() => {
    let dbp = null;
    function open() {
      if (!dbp) {
        dbp = new Promise((res, rej) => {
          const r = indexedDB.open('etiquettes-clp', 1);
          r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('pdfs'); };
          r.onsuccess = () => res(r.result);
          r.onerror = () => rej(r.error);
        });
      }
      return dbp;
    }
    async function run(store, mode, fn) {
      const db = await open();
      return new Promise((res, rej) => {
        const t = db.transaction(store, mode);
        const req = fn(t.objectStore(store));
        t.oncomplete = () => res(req ? req.result : undefined);
        t.onerror = () => rej(t.error);
        t.onabort = () => rej(t.error || new Error('stockage refusé'));
      });
    }
    return {
      get: (k) => run('kv', 'readonly', (st) => st.get(k)),
      set: (k, v) => run('kv', 'readwrite', (st) => st.put(v, k)),
      getPdf: (id) => run('pdfs', 'readonly', (st) => st.get(id)),
      putPdf: (id, buf) => run('pdfs', 'readwrite', (st) => st.put(buf, id)),
      delPdf: (id) => run('pdfs', 'readwrite', (st) => st.delete(id)),
      pdfIds: () => run('pdfs', 'readonly', (st) => st.getAllKeys()),
    };
  })();

  // Clé des données dans le navigateur. Les fenêtres de l'app ouvertes en même temps se tiennent
  // à jour entre elles (BroadcastChannel), pour qu'aucune n'écrase ce qu'une autre vient d'enregistrer.
  const STORE_KEY = 'bibliotheque';
  const channel = 'BroadcastChannel' in self ? new BroadcastChannel('etiquettes-clp') : null;
  let saveTimer = null;
  function saveNow() {
    clearTimeout(saveTimer);
    return DB.set(STORE_KEY, state.store)
      .then(() => { if (channel) channel.postMessage('store'); })
      .catch((e) => { log('Sauvegarde impossible : ' + e.message); alert('Sauvegarde impossible dans Chrome : ' + e.message); });
  }
  function saveStore() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 150);
  }

  function shortName(p) { return p.name.replace(/^Fragrance\s*[-–]\s*/i, '').trim(); }
  // Bibliothèque : une entrée par fiche de sécurité, identifiant « L » + empreinte du PDF.
  function library() {
    return Object.entries(state.store.products || {})
      .filter(([, e]) => e && e.local)
      .map(([id, e]) => ({ id, name: e.local.name, file: e.local.file, local: true }))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  }
  function product(id) { return library().find((p) => p.id === id); }
  function entry(id) { return (state.store.products[id] = state.store.products[id] || {}); }
  function updateLibPill() {
    const n = library().length;
    setPill($('#libStatus'), n ? `Bibliothèque · ${n} fiche${n > 1 ? 's' : ''}` : 'Bibliothèque vide', n ? 'ok' : 'warn');
  }

  function setPill(el, text, cls) { el.textContent = text; el.className = 'pill ' + (cls || ''); }

  // ------------------------------------------------------------------ PDF → texte
  if (self.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

  async function pdfToText(buf) {
    const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf).slice() }).promise;
    const out = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const pg = await doc.getPage(i);
      const tc = await pg.getTextContent();
      const lines = [];
      let line = '';
      let lastY = null;
      for (const it of tc.items) {
        const y = Math.round(it.transform[5]);
        if (lastY !== null && Math.abs(y - lastY) > 2) { lines.push(line); line = ''; }
        line += it.str;
        lastY = y;
      }
      lines.push(line);
      out.push(`=== PAGE ${i} ===\n` + lines.join('\n'));
    }
    return out.join('\n');
  }

  function parseText(text, name) {
    const parsed = CLP.parseSds(text, name);
    if (text.replace(/=== PAGE \d+ ===|\s/g, '').length < 300) parsed.warnings.unshift('Ce PDF ne contient presque pas de texte (document scanné ?) : complétez les données à la main.');
    return parsed;
  }

  async function parseProduct(id, { force = false } = {}) {
    const p = product(id);
    const e = entry(id);
    if (!force && e.parsed) return e.parsed;
    const buf = await DB.getPdf(id);
    if (!buf) throw new Error('le PDF de cette fiche n’est plus dans la bibliothèque : importez-le à nouveau');
    e.parsed = parseText(await pdfToText(buf), p.name);
    saveStore();
    return e.parsed;
  }

  // ------------------------------------------------------------------ données retenues pour une fragrance
  function effective(id) {
    const p = product(id);
    const e = entry(id);
    const base = e.parsed || { pictos: [], signal: '', hazards: [], euh: [], precautions: [], contient: '', euh208: '', ufi: '', warnings: [] };
    const ed = e.edits || {};
    const pick = (k, def) => (ed[k] !== undefined ? ed[k] : def);
    const s = state.settings;
    return {
      title: pick('title', [s.titlePrefix, shortName(p)].filter(Boolean).join(' ')),
      quantity: pick('quantity', s.quantity),
      pictos: pick('pictos', base.pictos),
      signal: pick('signal', base.signal),
      hazards: pick('hazards', base.hazards),
      euh: pick('euh', base.euh),
      precautions: pick('precautions', base.precautions),
      pChoice: ed.pChoice || Object.fromEntries((ed.skipP || []).map((c) => [c, false])),
      contient: pick('contient', base.contient),
      euh208: pick('euh208', base.euh208),
      ufi: pick('ufi', base.ufi),
    };
  }

  // Mentions réellement imprimées : dérogation ≤ 125 ml, limite de conseils de prudence, choix manuels.
  // Quand la place manque : on réduit au strict nécessaire, étape par étape, jusqu'à la taille de texte visée.
  // 1. mise en page serrée ; 2. « Contient » limité à 4 noms (CLP art. 18.3) ; 3. moins de conseils de prudence.
  function fitLabel(id) {
    const s = state.settings;
    const d = effective(id);
    const target = +s.targetFont || 1.6;
    const maxP = +s.maxP || 6;
    const minP = Math.min(maxP, Math.max(1, +s.minP || 4));
    const choice = d.pChoice || {};
    let st = renderSettings();
    let pl = CLP.selectStatements(d.hazards, d.precautions, { small: !!s.small125, maxP, choice });
    let content = { ...d, hazards: pl.hazards, precautions: pl.precautions, skipP: [] };
    const steps = [];
    const size = () => CLP.render(content, st, { measureOnly: true }).bodyMm;
    if (s.autoFit && size() < target) {
      st = { ...st, compact: true };
      steps.push('mise en page serrée');
      if (size() < target) {
        const sc = CLP.shortChemList(content.contient);
        const se = CLP.shortChemList(content.euh208);
        if (sc !== content.contient || se !== content.euh208) {
          content = { ...content, contient: sc, euh208: se };
          steps.push('noms usuels des substances (indiqués entre parenthèses dans la fiche)');
        }
      }
      const names = (content.contient || '').split(/,\s+|;\s*/).filter(Boolean);
      if (names.length > 4 && size() < target) {
        content = { ...content, contient: names.slice(0, 4).join(', ') };
        steps.push(`« Contient » limité aux 4 premières substances de la liste (sur ${names.length})`);
      }
      const before = pl.precautions.length;
      for (let n = Math.min(maxP, before) - 1; n >= minP && size() < target; n--) {
        pl = CLP.selectStatements(d.hazards, d.precautions, { small: !!s.small125, maxP: n, choice });
        content = { ...content, precautions: pl.precautions };
      }
      if (pl.precautions.length < before) steps.push(`${pl.precautions.length} conseils de prudence au lieu de ${before}`);
    }
    return { content, st, pl, steps, target };
  }

  function renderSettings() {
    const s = state.settings;
    return {
      width: +s.width, length: +s.length, margin: +s.margin, picto: +s.picto, minFont: +s.minFont,
      threshold: +s.threshold, font: s.font, showCodes: !!s.showCodes, supplier: s.supplier, customTexts: s.customTexts,
    };
  }

  function statusOf(p) {
    const e = state.store.products[p.id] || {};
    if (!e.parsed) return { cls: '', text: 'à lire' };
    if (e.validated) return { cls: 'ok', text: '✓ validée' };
    if ((e.parsed.warnings || []).length) return { cls: 'warn', text: 'à vérifier' };
    return { cls: 'warn', text: 'à valider' };
  }

  // ------------------------------------------------------------------ liste
  function renderList() {
    if (state.mode === 'libre') return renderLibreList();
    const q = $('#search').value.trim().toLowerCase();
    const all = library();
    const items = all.filter((p) => !q || p.name.toLowerCase().includes(q));
    let html = '';
    if (items.length) html = `<div class="list-head">Bibliothèque · ${all.length} fiche${all.length > 1 ? 's' : ''}</div>` + items.map(row).join('');
    else if (all.length) html = '<p class="muted pad">Aucune fiche ne correspond.</p>';
    else html = '<p class="muted pad">La bibliothèque est vide. Cliquez sur « Importer un dossier de fiches » et choisissez le dossier de vos fiches de sécurité.</p>';
    $('#products').innerHTML = html;
    updateLibPill();
  }

  function row(p) {
    const st = statusOf(p);
    const e = state.store.products[p.id] || {};
    const tags = [`<span class="tag ${st.cls}">${st.text}</span>`];
    if (e.parsed && e.parsed.type === 'bougie') tags.push(`<span class="tag ${state.settings.usage === 'flacon' ? 'warn' : ''}">FDS bougie ${esc(e.parsed.concentration || '')}</span>`);
    if (e.parsed) {
      const ef = effective(p.id);
      if (ef.pictos.length) tags.push(`<span class="tag">${ef.pictos.join(' ')}</span>`);
    }
    const quick = e.validated ? `<button class="qp ghost" data-print="${p.id}" title="Imprimer 1 étiquette">Imprimer</button>` : '';
    return `<div class="prod ${p.id === state.selectedId ? 'sel' : ''}" data-id="${p.id}">
      <div class="nm"><b>${esc(shortName(p))}</b><div class="badges">${tags.join('')}</div></div>${quick}</div>`;
  }

  $('#products').addEventListener('click', (ev) => {
    if (ev.target.closest('.copies')) return;
    const lib = ev.target.closest('[data-cid]');
    if (lib) { selectCustom(lib.dataset.cid); return; }
    const qp = ev.target.closest('[data-print]');
    if (qp) { ev.stopPropagation(); const id = qp.dataset.print; select(id).then(() => doPrint([{ id, qty: 1 }])); return; }
    const el = ev.target.closest('.prod');
    if (el) select(el.dataset.id);
  });
  $('#search').addEventListener('input', renderList);

  // ------------------------------------------------------------------ sélection & aperçu
  async function select(id) {
    state.selectedId = id;
    renderList();
    const p = product(id);
    showViews();
    $('#pName').textContent = shortName(p);
    showSdsLink(id, p);
    if (!entry(id).parsed) {
      $('#alerts').innerHTML = '<div class="alert info">Lecture de la fiche de sécurité…</div>';
      try { await parseProduct(id); } catch (e) { $('#alerts').innerHTML = `<div class="alert bad">Lecture impossible : ${esc(e.message)}</div>`; log(e.stack || e.message); return; }
      renderList();
    }
    fillEditor();
    refresh();
  }

  let sdsUrl = null;
  async function showSdsLink(id, p) {
    const a = $('#sdsLink');
    if (sdsUrl) URL.revokeObjectURL(sdsUrl);
    sdsUrl = null;
    a.textContent = p.file;
    a.removeAttribute('href');
    const buf = await DB.getPdf(id).catch(() => null);
    if (state.selectedId !== id) return;
    if (buf) { sdsUrl = URL.createObjectURL(new Blob([buf], { type: 'application/pdf' })); a.href = sdsUrl; }
    else a.textContent = p.file + ' (PDF absent : importez-le à nouveau)';
  }

  function refresh() {
    const id = state.selectedId;
    if (!id) return;
    const p = product(id);
    const e = entry(id);
    const d = effective(id);
    const fitted = fitLabel(id);
    const pl = fitted.pl;
    const r = CLP.render(fitted.content, fitted.st);
    const cv = $('#preview');
    cv.width = r.w; cv.height = r.h;
    cv.getContext('2d').drawImage(r.canvas, 0, 0);
    state.lastRender = r;

    const fit = `Texte ${r.bodyMm.toFixed(2).replace('.', ',')} mm · pictogramme ${r.pictoMm.toFixed(1).replace('.', ',')} mm · ${state.settings.width}×${state.settings.length} mm`;
    $('#fitInfo').textContent = fit;

    const alerts = [];
    if (e.parsed && e.parsed.type === 'bougie' && state.settings.usage === 'flacon') {
      alerts.push(['warn', `Cette fiche décrit une <b>bougie à ${esc(e.parsed.concentration || '10 %')}</b> de parfum, pas le parfum pur. Pour l’étiquette d’un flacon de fragrance, il faut la fiche du parfum pur (importez-la : elle remplacera celle-ci si elle porte le même nom).`]);
    }
    for (const w of (e.parsed && e.parsed.warnings) || []) alerts.push(['warn', esc(w)]);
    if (r.overflow) alerts.push(['bad', 'Le texte ne tient pas sur l’étiquette, même en tout petit. Retirez des conseils de prudence superflus ou utilisez une étiquette plus grande.']);
    else if (r.bodyMm < fitted.target - 0.01) alerts.push(['warn', `Texte à ${r.bodyMm.toFixed(2).replace('.', ',')} mm, plus petit que la taille visée (${String(fitted.target).replace('.', ',')} mm)${fitted.steps.length ? ', même réduit au strict nécessaire' : ''}.`]);
    if (fitted.steps.length) alerts.push(['info', `Place limitée, étiquette réduite au strict nécessaire : ${fitted.steps.join(' ; ')}.${fitted.steps.some((x) => x.startsWith('« Contient »')) ? ' Pour choisir les substances imprimées, mettez les plus importantes en tête de la liste « Contient », à droite.' : ''}`]);
    if (r.pictoMm < 14.1 && d.pictos.length) alerts.push(['warn', 'Pictogrammes plus petits que 1 cm² (minimum CLP).']);
    if (d.pictos.length) alerts.push(['info', 'Le cadre des pictogrammes doit être rouge sur une étiquette CLP : l’imprimante ne l’imprime qu’en noir.']);
    if (d.hazards.some((c) => /^H3/.test(c)) && !d.ufi) alerts.push(['warn', 'Mélange classé pour un danger pour la santé : un UFI est normalement requis.']);
    const maxP = +state.settings.maxP || 6;
    if (pl.precautions.length > maxP) alerts.push(['warn', `${pl.precautions.length} conseils de prudence cochés : le CLP demande en principe de s’en tenir à 6 au maximum.`]);
    const omitted125 = [...pl.omittedH, ...pl.rows.filter((x) => x.reason === 'flacon').map((x) => x.code)];
    if (omitted125.length) alerts.push(['info', `Flacon de 125 ml ou moins : ${omitted125.join(', ')} omis (dérogation CLP, annexe I, 1.5.2). Les pictogrammes restent. Réglable dans Réglages → Contenu.`]);
    const hidden = pl.rows.filter((x) => x.reason === 'limite').map((x) => x.code);
    if (hidden.length) alerts.push(['info', `Conseils de prudence non imprimés : ${hidden.join(', ')}. Vous pouvez changer le choix dans le panneau de droite.`]);
    if (!d.contient.trim() && d.hazards.some((c) => /^H(30[0-4]|31[0-24]|31[78]|33[0-6]|34[01]|35[01]|36[0-2]|37[0-3])/.test(c))) alerts.push(['warn', 'La ligne « Contient : … » (substances responsables du classement) est vide : complétez-la d’après la rubrique 2.2 ou 3 de la fiche.']);
    if (!state.settings.supplier) alerts.push(['warn', 'Coordonnées du fournisseur vides (Réglages → Contenu).']);
    if (!e.validated) alerts.push(['info', 'Données pas encore validées : vérifiez l’aperçu et le panneau de droite.']);
    $('#alerts').innerHTML = alerts.map(([c, t]) => `<div class="alert ${c}">${t}</div>`).join('');
    $('#btnPrint').textContent = e.validated ? 'Imprimer' : 'Valider et imprimer';
    $('#validInfo').textContent = e.validated ? `Validé le ${new Date(e.validatedAt).toLocaleString('fr-BE')}` : 'Non validé';
    $('#sdsType').textContent = e.parsed ? (e.parsed.type === 'bougie' ? `Fiche « bougie ${e.parsed.concentration || ''} »` : 'Fiche « parfum »') + (e.parsed.title ? ' : ' + e.parsed.title : '') : '';
    $('#sdsType').className = 'tag ' + (e.parsed && e.parsed.type === 'bougie' && state.settings.usage === 'flacon' ? 'warn' : '');
    renderCodeLists(d, pl);
  }

  // ------------------------------------------------------------------ éditeur
  function fillEditor() {
    const d = effective(state.selectedId);
    $('#fTitle').value = d.title;
    $('#fQty').value = d.quantity;
    $('#fSignal').value = d.signal;
    $('#fHaz').value = [...d.hazards, ...d.euh].join(' ');
    $('#fPrec').value = d.precautions.join(' ');
    $('#fContient').value = d.contient;
    $('#fEuh208').value = d.euh208;
    $('#fUfi').value = d.ufi;
    $('#fPictos').innerHTML = PICTOS.map((c) => `<label title="${CLP.PICTO_NAMES[c]}"><input type="checkbox" value="${c}" ${d.pictos.includes(c) ? 'checked' : ''}><canvas width="52" height="52" data-picto="${c}"></canvas>${c.slice(3)}</label>`).join('');
    $$('#fPictos canvas').forEach((cv) => { const x = cv.getContext('2d'); CLP.drawPicto(x, cv.dataset.picto, 0, 0, 52); });
  }

  function renderCodeLists(d, pl) {
    const custom = state.settings.customTexts || {};
    $('#fHazText').innerHTML = [...d.hazards, ...d.euh].map((c) => {
      const t = CLP.phrase(c, custom);
      const off = pl.omittedH.includes(c);
      return `<div class="${off ? 'off' : ''}"><b>${c}</b><span class="${t ? '' : 'unk'}">${esc(t ? t.replace('{substances}', d.euh208 || '…') : 'texte inconnu')}${off ? ' <i>— omise (flacon ≤ 125 ml)</i>' : ''}</span></div>`;
    }).join('');
    const why = { flacon: 'omis : flacon ≤ 125 ml', limite: 'non imprimé : limite de conseils', choix: 'choix manuel' };
    $('#fPrecList').innerHTML = pl.rows.map((x) => {
      const t = CLP.phrase(x.code, custom);
      const note = x.reason ? ` <i>— ${why[x.reason]}</i>` : '';
      return `<div class="${x.included ? '' : 'off'}"><input type="checkbox" data-p="${x.code}" ${x.included ? 'checked' : ''} title="Imprimer ce conseil"><b>${x.code}</b><span class="${t ? '' : 'unk'}">${esc(t || 'texte inconnu')}${note}</span></div>`;
    }).join('');
  }

  const codesOf = (s, re) => (s.toUpperCase().match(re) || []).map((c) => c.replace(/\s+/g, '').replace(/D$/, 'd').replace(/F$/, 'f'));

  function editorChanged() {
    const id = state.selectedId;
    if (!id) return;
    const e = entry(id);
    const all = codesOf($('#fHaz').value, /EUH\d{3}|H\d{3}[DF]?/g);
    e.edits = {
      ...(e.edits || {}),
      title: $('#fTitle').value,
      quantity: $('#fQty').value,
      signal: $('#fSignal').value,
      hazards: all.filter((c) => c.startsWith('H')),
      euh: all.filter((c) => c.startsWith('EUH')),
      precautions: codesOf($('#fPrec').value, /P\d{3}(?:\s*\+\s*P\d{3})*/g),
      contient: $('#fContient').value.trim(),
      euh208: $('#fEuh208').value.trim(),
      ufi: $('#fUfi').value.trim().toUpperCase(),
      pictos: $$('#fPictos input:checked').map((i) => i.value),
    };
    if (e.validated) { e.validated = false; }
    saveStore();
    refresh();
    renderList();
  }
  ['#fTitle', '#fQty', '#fHaz', '#fPrec', '#fContient', '#fEuh208', '#fUfi'].forEach((s) => $(s).addEventListener('input', editorChanged));
  $('#fSignal').addEventListener('change', editorChanged);
  $('#fPictos').addEventListener('change', editorChanged);
  $('#fPrecList').addEventListener('change', (ev) => {
    const cb = ev.target.closest('[data-p]');
    if (!cb) return;
    const e = entry(state.selectedId);
    const d = effective(state.selectedId);
    const choice = { ...d.pChoice, [cb.dataset.p]: cb.checked };
    const { skipP, ...rest } = e.edits || {};
    e.edits = { ...rest, pChoice: choice };
    e.validated = false;
    saveStore();
    refresh();
    renderList();
  });

  $('#btnReparse').addEventListener('click', async () => {
    const id = state.selectedId;
    try {
      await parseProduct(id, { force: true });
      const e = entry(id);
      e.edits = {};
      e.validated = false;
      saveStore();
      fillEditor();
      refresh();
      renderList();
    } catch (err) { log('Relecture impossible : ' + err.message); }
  });

  function validate(id) {
    const e = entry(id);
    e.validated = true;
    e.validatedAt = new Date().toISOString();
    saveStore();
  }
  $('#btnValidate').addEventListener('click', () => { validate(state.selectedId); refresh(); renderList(); });

  $('#btnRemoveLocal').addEventListener('click', async () => {
    const id = state.selectedId;
    const p = product(id);
    if (!p || !p.local) return;
    if (!confirm(`Retirer « ${p.name} » de la bibliothèque, avec les données de son étiquette ?`)) return;
    try { await DB.delPdf(id); } catch (e) { log('Suppression du PDF : ' + e.message); }
    delete state.store.products[id];
    state.queue = state.queue.filter((q) => q.id !== id);
    state.selectedId = null;
    saveStore();
    renderQueue();
    renderList();
    showViews();
  });

  // ------------------------------------------------------------------ import de fiches PDF dans la bibliothèque
  async function sha256hex(buf) {
    const h = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(h), (b) => b.toString(16).padStart(2, '0')).join('');
  }

  function nameFromSds(parsed, fileName) {
    const base = fileName.replace(/\.pdf$/i, '');
    const fromFile = base.match(/s[ée]curit[ée]\s*[-–]\s*(.+)$/i);
    const t = (parsed.title || '').trim();
    let n = fromFile ? fromFile[1] : t && t.length <= 60 && !/^(fiche|safety|\d)/i.test(t) ? t : base;
    n = n.replace(/_+/g, ' ')
      .replace(/^(fiche de (données de )?sécurité|fds|sds)\b\s*[-–:]?\s*/i, '')
      .replace(/\b(SCP|FR|SDS|FDS|CLP)\b/g, '')
      .replace(/^(parfum|fragrance)\s+/i, '')
      .replace(/\s*[-–]\s*$/, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (n && n === n.toUpperCase()) n = n.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (x, a, b) => a + b.toUpperCase());
    return n || base;
  }

  const isPdf = (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
  const inArchives = (f) => /(^|\/)archives?\//i.test(f.webkitRelativePath || f.relPath || '');
  const normName = (n) => n.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

  function importMsg(text) { const el = $('#importMsg'); el.hidden = !text; el.textContent = text || ''; }

  async function importPdfs(files) {
    const pdfs = Array.from(files).filter((f) => isPdf(f) && !inArchives(f));
    if (!pdfs.length) { alert('Aucune fiche PDF trouvée (les sous-dossiers « Archives » sont ignorés).'); return; }
    const res = { added: [], replaced: [], same: 0, failed: [] };
    let lastId = null;
    let i = 0;
    for (const f of pdfs) {
      i++;
      importMsg(`Lecture des fiches ${i}/${pdfs.length} : ${f.name}`);
      try {
        const buf = await f.arrayBuffer();
        const id = 'L' + (await sha256hex(buf)).slice(0, 16);
        if (state.store.products[id] && state.store.products[id].local) { res.same++; lastId = id; continue; }
        const parsed = parseText(await pdfToText(buf), f.name);
        const name = nameFromSds(parsed, f.name);
        // Même nom qu'une fiche de la bibliothèque : c'est une nouvelle version, elle la remplace.
        const old = library().find((p) => normName(p.name) === normName(name));
        if (old) {
          const wasValidated = !!entry(old.id).validated;
          delete state.store.products[old.id];
          state.queue = state.queue.filter((q) => q.id !== old.id);
          await DB.delPdf(old.id).catch(() => {});
          if (state.selectedId === old.id) state.selectedId = null;
          res.replaced.push(name + (wasValidated ? ' (à revalider)' : ''));
        } else res.added.push(name);
        await DB.putPdf(id, buf);
        const e = entry(id);
        e.local = { name, file: f.name, importedAt: new Date().toISOString() };
        e.parsed = parsed;
        e.edits = {};
        e.validated = false;
        lastId = id;
      } catch (err) {
        log(`${f.name} : ${err.message}`);
        res.failed.push(f.name);
      }
    }
    await saveNow();
    renderList();
    renderQueue();
    const parts = [];
    if (res.added.length) parts.push(`${res.added.length} fiche${res.added.length > 1 ? 's' : ''} ajoutée${res.added.length > 1 ? 's' : ''}`);
    if (res.replaced.length) parts.push(`${res.replaced.length} remplacée${res.replaced.length > 1 ? 's' : ''} par une nouvelle version : ${res.replaced.join(', ')}`);
    if (res.same) parts.push(`${res.same} déjà dans la bibliothèque`);
    if (res.failed.length) parts.push(`${res.failed.length} illisible${res.failed.length > 1 ? 's' : ''} : ${res.failed.join(', ')}`);
    importMsg(parts.join(' · ') + '.');
    log('Import : ' + parts.join(' · '));
    if (pdfs.length === 1 && lastId) await select(lastId);
  }

  // Dossier glissé dans la fenêtre : on parcourt ses sous-dossiers (sauf « Archives »).
  async function filesFromDrop(dt) {
    const entries = Array.from(dt.items || []).map((it) => (it.webkitGetAsEntry ? it.webkitGetAsEntry() : null)).filter(Boolean);
    if (!entries.length) return Array.from(dt.files || []);
    const out = [];
    const walk = async (en, path) => {
      if (en.isFile) {
        const f = await new Promise((res, rej) => en.file(res, rej));
        f.relPath = path + en.name;
        out.push(f);
        return;
      }
      if (path && /^archives?$/i.test(en.name)) return;
      const reader = en.createReader();
      for (;;) {
        const batch = await new Promise((res, rej) => reader.readEntries(res, rej));
        if (!batch.length) break;
        for (const c of batch) await walk(c, path + en.name + '/');
      }
    };
    for (const en of entries) await walk(en, '');
    return out;
  }

  $('#btnImport').addEventListener('click', () => $('#fileInput').click());
  $('#btnImportFolder').addEventListener('click', () => $('#folderInput').click());
  $('#fileInput').addEventListener('change', (ev) => { const fl = Array.from(ev.target.files); ev.target.value = ''; importPdfs(fl); });
  $('#folderInput').addEventListener('change', (ev) => { const fl = Array.from(ev.target.files); ev.target.value = ''; importPdfs(fl); });
  let dragDepth = 0;
  const hasFiles = (ev) => Array.from((ev.dataTransfer && ev.dataTransfer.types) || []).includes('Files');
  window.addEventListener('dragenter', (ev) => { if (!hasFiles(ev)) return; ev.preventDefault(); dragDepth++; $('#dropZone').hidden = false; });
  window.addEventListener('dragover', (ev) => { if (hasFiles(ev)) ev.preventDefault(); });
  window.addEventListener('dragleave', (ev) => { if (!hasFiles(ev)) return; if (--dragDepth <= 0) { dragDepth = 0; $('#dropZone').hidden = true; } });
  window.addEventListener('drop', async (ev) => {
    if (!hasFiles(ev)) return;
    ev.preventDefault();
    dragDepth = 0;
    $('#dropZone').hidden = true;
    importPdfs(await filesFromDrop(ev.dataTransfer));
  });

  // ------------------------------------------------------------------ impression
  function setPrintMsg(text, cls) { const el = $('#printMsg'); el.textContent = text; el.className = 'print-msg ' + (cls || ''); }

  async function ensurePrinter(ask) {
    if (state.printer && state.printer.connected) return state.printer;
    const pr = await Katasymbol.connectUsb({ ask, log });
    if (pr) setPrinter(pr);
    return pr;
  }

  function setPrinter(pr) {
    state.printer = pr;
    if (pr) {
      setPill($('#printerStatus'), pr.name + (pr.kind === 'usb' ? ' · USB' : ''), 'ok');
      log('Imprimante connectée : ' + pr.name);
    } else {
      setPill($('#printerStatus'), 'Imprimante non connectée', '');
    }
  }

  function buildPages(items) {
    const s = state.settings;
    const pages = [];
    const total = items.reduce((a, b) => a + b.qty, 0);
    let n = 0;
    for (const it of items) {
      const r = renderItem(it.id);
      const L = Katasymbol.bitmapToLines(r.bitmap, r.w, r.h, !!s.rotate180);
      let normal = null;
      for (let k = 0; k < it.qty; k++) {
        n++;
        const last = n === total;
        if (last) pages.push(Katasymbol.encodePage(L.lines, L.bpl, L.count, { density: +s.density, lastPage: true }));
        else pages.push(normal || (normal = Katasymbol.encodePage(L.lines, L.bpl, L.count, { density: +s.density, lastPage: false })));
      }
    }
    return pages;
  }

  async function doPrint(items) {
    items = items.filter((i) => i.qty > 0 && (isCustom(i.id) ? customLabel(i.id) : product(i.id)));
    if (!items.length) return;
    for (const it of items) {
      if (isCustom(it.id)) continue;
      if (!entry(it.id).validated) {
        if (it.id === state.selectedId) validate(it.id);
        else { setPrintMsg(`${shortName(product(it.id))} : données pas encore validées.`, 'bad'); return; }
      }
    }
    refresh();
    renderList();
    const btns = ['#btnPrint', '#btnPrintQueue', '#btnCPrint', '#btnPrintAll'].map((s) => $(s));
    btns.forEach((b) => (b.disabled = true));
    try {
      setPrintMsg('Connexion à l’imprimante…');
      const pr = await ensurePrinter(true);
      if (!pr) { setPrintMsg('Aucune imprimante choisie.', 'bad'); return; }
      const pages = buildPages(items);
      const total = pages.length;
      log(`Impression de ${total} étiquette(s) : ${items.map((i) => itemName(i.id) + ' ×' + i.qty).join(', ')} — ${pages.map((p) => p.reduce((a, c) => a + c.length, 0)).slice(0, 3).join('/')} octets`);
      setPrintMsg(`Envoi 0/${total}…`);
      const s = state.settings;
      await pr.print(pages, {
        label: { custom: !!s.customLabel, width: +s.width, length: +s.length, gap: +s.gap },
        onProgress: ({ sent, total: t, printed }) => setPrintMsg(printed !== undefined ? `Impression… ${Math.min(printed, t)}/${t}` : `Envoi ${sent}/${t}…`),
      });
      setPrintMsg(`✓ ${total} étiquette${total > 1 ? 's' : ''} imprimée${total > 1 ? 's' : ''}.`, 'ok');
      state.store.history = [{ date: new Date().toISOString(), items: items.map((i) => ({ id: i.id, name: itemName(i.id), qty: i.qty })) }, ...(state.store.history || [])].slice(0, 300);
      saveStore();
    } catch (e) {
      log('Erreur d’impression : ' + (e.stack || e.message));
      setPrintMsg(e.name === 'NotFoundError' ? 'Aucune imprimante choisie.' : e.message, 'bad');
      if (state.printer && !state.printer.connected) setPrinter(null);
    } finally {
      btns.forEach((b) => (b.disabled = false));
      updatePrintAll();
    }
  }

  $('#btnPrint').addEventListener('click', () => {
    const qty = Math.max(1, Math.min(500, parseInt($('#qty').value, 10) || 1));
    doPrint([{ id: state.selectedId, qty }]);
  });

  // Série
  function renderQueue() {
    state.queue = state.queue.filter((q) => (isCustom(q.id) ? customLabel(q.id) : product(q.id)));
    $('#queueBox').hidden = !state.queue.length;
    $('#queue').innerHTML = state.queue.map((q, i) => `<li>${esc(itemName(q.id))} × ${q.qty} <button class="ghost small" data-rm="${i}">retirer</button></li>`).join('');
  }
  function addToQueue(id, qty) {
    const ex = state.queue.find((q) => q.id === id);
    if (ex) ex.qty += qty; else state.queue.push({ id, qty });
    renderQueue();
  }
  $('#btnAddQueue').addEventListener('click', () => {
    const qty = Math.max(1, parseInt($('#qty').value, 10) || 1);
    const id = state.selectedId;
    if (!entry(id).validated) validate(id);
    addToQueue(id, qty);
    refresh(); renderList();
  });
  $('#queue').addEventListener('click', (ev) => { const b = ev.target.closest('[data-rm]'); if (b) { state.queue.splice(+b.dataset.rm, 1); renderQueue(); } });
  $('#btnClearQueue').addEventListener('click', () => { state.queue = []; renderQueue(); });
  $('#btnPrintQueue').addEventListener('click', async () => { await doPrint(state.queue); });

  // ------------------------------------------------------------------ connexion imprimante
  $('#btnUsb').addEventListener('click', async () => {
    try {
      const pr = await ensurePrinter(true);
      if (!pr) return;
      const st = await pr.status();
      log('État : ' + JSON.stringify({ ...st, raw: undefined }));
    } catch (e) { log('USB : ' + e.message); if (e.name !== 'NotFoundError') alert(e.message); }
  });

  $('#btnBle').addEventListener('click', async () => {
    try {
      log('Bluetooth : recherche…');
      const pr = await Katasymbol.connectBluetooth({ log });
      setPrinter(pr);
      try {
        const st = await pr.status();
        log('Bluetooth : l’imprimante répond. ' + JSON.stringify({ ...st, raw: undefined }));
      } catch (e) {
        log('Bluetooth : pas de réponse avec les commandes USB (' + e.message + '). Essai avec des paquets de 64 octets…');
        pr.t.pad64 = true;
        const st = await pr.status();
        log('Bluetooth (64 o) : l’imprimante répond. ' + JSON.stringify({ ...st, raw: undefined }));
      }
    } catch (e) { log('Bluetooth : ' + e.message); $('#logBox').open = true; }
  });

  if (navigator.hid) {
    navigator.hid.addEventListener('disconnect', (ev) => {
      if (state.printer && state.printer.t.device === ev.device) { setPrinter(null); log('Imprimante USB débranchée.'); }
    });
    navigator.hid.addEventListener('connect', () => { ensurePrinter(false).catch(() => {}); });
  }

  // ------------------------------------------------------------------ étiquettes libres (prix des marchés…)
  // Créées une fois depuis un modèle vierge, gardées avec la bibliothèque (state.store.labels),
  // imprimées une par une, ou toutes en même temps avec leur nombre d'exemplaires.
  const MODE_KEY = 'etiquettes-clp-mode';
  const isCustom = (id) => typeof id === 'string' && id.startsWith('C-');
  function labels() { return (state.store.labels = state.store.labels || []); }
  function customLabel(id) { return labels().find((l) => l.id === id); }
  function labelName(l) {
    return (l.name || '').trim() || l.lines.map((x) => (x.text || '').trim()).filter(Boolean).join(' · ') || 'Étiquette vierge';
  }
  function itemName(id) {
    if (isCustom(id)) { const l = customLabel(id); return l ? labelName(l) : 'Étiquette supprimée'; }
    const p = product(id);
    return p ? shortName(p) : id;
  }
  function renderItem(id) {
    if (isCustom(id)) return Libre.render(customLabel(id), renderSettings());
    const f = fitLabel(id);
    return CLP.render(f.content, f.st);
  }
  const newId = () => 'C-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  function newLine(over) { return { text: '', size: 4, font: 'avenir', bold: false, italic: false, align: 'center', ...over }; }
  function blankLabel() {
    const now = new Date().toISOString();
    return {
      id: newId(), name: '', copies: 1, frame: 'none', valign: 'middle', createdAt: now, updatedAt: now,
      lines: [
        newLine({ ph: 'Nom de l’article, ex. Bougie Vanille 180 g' }),
        newLine({ size: 7.5, bold: true, ph: 'Prix, ex. 12,00 €' }),
      ],
    };
  }

  function setMode(m, { remember = true } = {}) {
    state.mode = m === 'libre' ? 'libre' : 'clp';
    if (remember) { try { localStorage.setItem(MODE_KEY, state.mode); } catch (e) { /* pas grave */ } }
    const clp = state.mode === 'clp';
    $$('.mode-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.mode === state.mode));
    $('#clpTools').hidden = !clp;
    $('#libreTools').hidden = clp;
    $('#libreFoot').hidden = clp;
    $('#search').placeholder = clp ? 'Rechercher une fragrance…' : 'Rechercher une étiquette…';
    renderList();
    showViews();
    if (!clp && state.customId) { fillCustomEditor(); refreshCustom(); }
  }
  $$('.mode-tabs button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));

  // Panneaux du centre et de droite selon le mode et la sélection.
  function showViews() {
    const clp = state.mode === 'clp';
    const hasClp = clp && !!state.selectedId && !!product(state.selectedId);
    const hasLib = !clp && !!state.customId && !!customLabel(state.customId);
    $('#emptyState').hidden = !clp || hasClp;
    $('#labelView').hidden = !hasClp;
    $('#editor').hidden = !hasClp;
    $('#libreEmpty').hidden = clp || hasLib;
    $('#customView').hidden = !hasLib;
    $('#customEditor').hidden = !hasLib;
  }

  // Vignettes de la liste, gardées tant que l'étiquette ne change pas.
  const thumbs = new Map();
  function thumbKey(l) {
    const s = state.settings;
    return JSON.stringify([l.lines, l.frame, l.valign, s.width, s.length, s.threshold]);
  }
  function thumb(l, r) {
    const key = thumbKey(l);
    const c = thumbs.get(l.id);
    if (!r && c && c.key === key) return c.url;
    const url = (r || renderItem(l.id)).canvas.toDataURL();
    thumbs.set(l.id, { key, url });
    return url;
  }

  function renderLibreList() {
    const q = $('#search').value.trim().toLowerCase();
    const all = labels();
    const items = all.filter((l) => !q || [labelName(l), ...l.lines.map((x) => x.text)].join(' ').toLowerCase().includes(q));
    let html = '';
    if (items.length) html = `<div class="list-head">Étiquettes libres · ${all.length}</div>` + items.map(libreRow).join('');
    else if (all.length) html = '<p class="muted pad">Aucune étiquette ne correspond.</p>';
    else html = '<p class="muted pad">Aucune étiquette pour l’instant. Cliquez sur « + Nouvelle étiquette vierge ».</p>';
    $('#products').innerHTML = html;
    updateLibPill();
    updatePrintAll();
  }
  function libreRow(l) {
    return `<div class="prod lib ${l.id === state.customId ? 'sel' : ''}" data-cid="${l.id}">
      <img class="thumb" alt="" src="${thumb(l)}">
      <div class="nm"><b>${esc(labelName(l))}</b></div>
      <label class="copies" title="Nombre d’exemplaires imprimés par « Imprimer toutes » (0 : pas imprimée)">×<input type="number" min="0" max="500" value="${+l.copies || 0}" data-copies="${l.id}"></label>
    </div>`;
  }
  const printable = (l) => l.lines.some((x) => (x.text || '').trim()) || (l.frame && l.frame !== 'none');
  function printAllItems() {
    return labels().filter((l) => (+l.copies || 0) > 0 && printable(l)).map((l) => ({ id: l.id, qty: Math.min(500, +l.copies) }));
  }
  function updatePrintAll() {
    const n = printAllItems().reduce((a, i) => a + i.qty, 0);
    const b = $('#btnPrintAll');
    b.textContent = n ? `Imprimer toutes · ${n} étiquette${n > 1 ? 's' : ''}` : 'Imprimer toutes';
    b.disabled = !n;
  }
  $('#products').addEventListener('input', (ev) => {
    const inp = ev.target.closest('[data-copies]');
    const l = inp && customLabel(inp.dataset.copies);
    if (!l) return;
    l.copies = Math.max(0, Math.min(500, parseInt(inp.value, 10) || 0));
    saveStore();
    updatePrintAll();
  });

  function selectCustom(id) {
    state.customId = id;
    renderList();
    showViews();
    fillCustomEditor();
    refreshCustom();
  }

  function refreshCustom() {
    const l = customLabel(state.customId);
    if (!l) return;
    const r = renderItem(l.id);
    const cv = $('#cPreview');
    cv.width = r.w; cv.height = r.h;
    cv.getContext('2d').drawImage(r.canvas, 0, 0);
    $('#cName').textContent = labelName(l);
    const info = [`${state.settings.width}×${state.settings.length} mm`];
    if (r.empty) info.push('étiquette vide : écrivez vos lignes de texte dans le panneau de droite');
    else if (r.reduced) info.push('texte réduit pour tenir sur l’étiquette');
    $('#cInfo').textContent = info.join(' · ');
    const row = document.querySelector(`[data-cid="${l.id}"]`);
    if (row) { row.querySelector('img').src = thumb(l, r); row.querySelector('b').textContent = labelName(l); }
    updatePrintAll();
  }

  const options = (map, cur) => Object.entries(map).map(([v, t]) => `<option value="${v}"${v === String(cur) ? ' selected' : ''}>${esc(t)}</option>`).join('');
  function sizeOptions(cur) {
    const list = Libre.SIZES.some(([v]) => v === +cur) ? Libre.SIZES : [...Libre.SIZES, [+cur, `${String(cur).replace('.', ',')} mm`]].sort((a, b) => a[0] - b[0]);
    return list.map(([v, t]) => `<option value="${v}"${v === +cur ? ' selected' : ''}>${esc(t)}</option>`).join('');
  }
  const FONT_NAMES = Object.fromEntries(Object.entries(Libre.FONTS).map(([k, [t]]) => [k, t]));
  $('#cFrame').innerHTML = options(Libre.FRAMES, 'none');
  $('#cValign').innerHTML = options(Libre.VALIGNS, 'middle');

  function fillCustomEditor() {
    const l = customLabel(state.customId);
    if (!l) return;
    $('#cTitle').value = l.name || '';
    $('#cFrame').value = l.frame || 'none';
    $('#cValign').value = l.valign || 'middle';
    renderLines(l);
  }
  function renderLines(l) {
    $('#cLines').innerHTML = l.lines.map((x, i) => `
      <div class="cline" data-i="${i}">
        <div class="cline-top">
          <input data-k="text" value="${esc(x.text)}" placeholder="${esc(x.ph || 'Texte de la ligne')}" autocomplete="off">
          <button type="button" class="ghost small" data-act="del" title="Supprimer cette ligne">✕</button>
        </div>
        <div class="cline-opts">
          <select data-k="size" title="Taille du texte">${sizeOptions(x.size)}</select>
          <select data-k="font" title="Police">${options(FONT_NAMES, x.font)}</select>
        </div>
        <div class="cline-opts">
          <select data-k="align" title="Alignement">${options(Libre.ALIGNS, x.align)}</select>
          <label class="tog"><input type="checkbox" data-k="bold"${x.bold ? ' checked' : ''}><b>Gras</b></label>
          <label class="tog"><input type="checkbox" data-k="italic"${x.italic ? ' checked' : ''}><i>Italique</i></label>
          <button type="button" class="ghost small" data-act="up" title="Monter cette ligne"${i === 0 ? ' disabled' : ''}>↑</button>
          <button type="button" class="ghost small" data-act="down" title="Descendre cette ligne"${i === l.lines.length - 1 ? ' disabled' : ''}>↓</button>
        </div>
      </div>`).join('') || '<p class="muted small">Aucune ligne : ajoutez-en une.</p>';
  }

  function changed(l) {
    l.updatedAt = new Date().toISOString();
    saveStore();
    refreshCustom();
  }
  $('#cLines').addEventListener('input', (ev) => {
    const el = ev.target.closest('[data-k]');
    const card = ev.target.closest('.cline');
    const l = customLabel(state.customId);
    if (!el || !card || !l) return;
    const x = l.lines[+card.dataset.i];
    const k = el.dataset.k;
    x[k] = el.type === 'checkbox' ? el.checked : k === 'size' ? +el.value : el.value;
    changed(l);
  });
  $('#cLines').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-act]');
    const card = ev.target.closest('.cline');
    const l = customLabel(state.customId);
    if (!b || !card || !l) return;
    const i = +card.dataset.i;
    const move = (to) => l.lines.splice(to, 0, l.lines.splice(i, 1)[0]);
    if (b.dataset.act === 'del') l.lines.splice(i, 1);
    else if (b.dataset.act === 'up' && i > 0) move(i - 1);
    else if (b.dataset.act === 'down' && i < l.lines.length - 1) move(i + 1);
    renderLines(l);
    changed(l);
  });
  $('#btnAddLine').addEventListener('click', () => {
    const l = customLabel(state.customId);
    if (!l) return;
    const last = l.lines[l.lines.length - 1];
    l.lines.push(newLine(last ? { font: last.font, align: last.align } : {}));
    renderLines(l);
    changed(l);
    const inputs = $$('#cLines [data-k="text"]');
    inputs[inputs.length - 1].focus();
  });
  $('#cTitle').addEventListener('input', () => { const l = customLabel(state.customId); if (l) { l.name = $('#cTitle').value; changed(l); } });
  $('#cFrame').addEventListener('input', () => { const l = customLabel(state.customId); if (l) { l.frame = $('#cFrame').value; changed(l); } });
  $('#cValign').addEventListener('input', () => { const l = customLabel(state.customId); if (l) { l.valign = $('#cValign').value; changed(l); } });

  function libreMsg(html) { const el = $('#libreMsg'); el.hidden = !html; el.innerHTML = html || ''; }
  $('#btnNewLabel').addEventListener('click', () => {
    const l = blankLabel();
    labels().push(l);
    libreMsg('');
    $('#search').value = '';
    saveStore();
    selectCustom(l.id);
    $('#cLines [data-k="text"]').focus();
  });
  $('#btnCDuplicate').addEventListener('click', () => {
    const l = customLabel(state.customId);
    if (!l) return;
    const now = new Date().toISOString();
    const c = { ...JSON.parse(JSON.stringify(l)), id: newId(), name: l.name ? l.name + ' (copie)' : '', createdAt: now, updatedAt: now };
    labels().splice(labels().indexOf(l) + 1, 0, c);
    saveStore();
    selectCustom(c.id);
    $('#cLines [data-k="text"]').focus();
  });
  let lastDeleted = null;
  $('#btnCDelete').addEventListener('click', () => {
    const l = customLabel(state.customId);
    if (!l) return;
    const i = labels().indexOf(l);
    labels().splice(i, 1);
    lastDeleted = { l, i };
    state.customId = null;
    saveStore();
    renderQueue();
    renderList();
    showViews();
    libreMsg(`« ${esc(labelName(l))} » supprimée. <button type="button" class="ghost small" id="btnUndoDelete">Annuler</button>`);
  });
  $('#libreMsg').addEventListener('click', (ev) => {
    if (!ev.target.closest('#btnUndoDelete') || !lastDeleted) return;
    labels().splice(Math.min(lastDeleted.i, labels().length), 0, lastDeleted.l);
    const id = lastDeleted.l.id;
    lastDeleted = null;
    libreMsg('');
    saveStore();
    selectCustom(id);
  });

  const qtyOf = (sel) => Math.max(1, Math.min(500, parseInt($(sel).value, 10) || 1));
  $('#btnCPrint').addEventListener('click', () => doPrint([{ id: state.customId, qty: qtyOf('#cQty') }]));
  $('#btnCAddQueue').addEventListener('click', () => addToQueue(state.customId, qtyOf('#cQty')));
  $('#btnPrintAll').addEventListener('click', () => doPrint(printAllItems()));

  // ------------------------------------------------------------------ réglages
  const dlg = $('#settings');
  const form = $('#settingsForm');
  $('#btnSettings').addEventListener('click', () => openSettings());
  $$('.tabs button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
  function showTab(name) {
    $$('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
    $$('[data-pane]').forEach((p) => (p.hidden = p.dataset.pane !== name));
  }

  function openSettings(tab) {
    const s = state.settings;
    for (const el of form.elements) {
      if (!el.name) continue;
      if (el.name === 'customTexts') el.value = Object.entries(s.customTexts || {}).map(([k, v]) => `${k} = ${v}`).join('\n');
      else if (el.type === 'checkbox') el.checked = !!s[el.name];
      else el.value = s[el.name] ?? '';
    }
    $('#backupInfo').textContent = '';
    showTab(tab || 'content');
    dlg.showModal();
  }

  function readSettingsForm() {
    const s = { ...state.settings };
    for (const el of form.elements) {
      if (!el.name) continue;
      if (el.name === 'customTexts') {
        const map = {};
        el.value.split('\n').forEach((l) => { const m = l.match(/^\s*((?:EUH|H|P)\d{3}[df]?(?:\+P\d{3})*)\s*[=:]\s*(.+)$/i); if (m) map[m[1].toUpperCase().replace(/D$/, 'd').replace(/F$/, 'f')] = m[2].trim(); });
        s.customTexts = map;
      } else if (el.type === 'checkbox') s[el.name] = el.checked;
      else if (el.type === 'number') s[el.name] = el.value === '' ? DEFAULTS[el.name] : +el.value;
      else s[el.name] = el.value;
    }
    return s;
  }

  $('#btnSaveSettings').addEventListener('click', () => {
    state.settings = readSettingsForm();
    state.store.settings = state.settings;
    saveStore();
    dlg.close();
    renderList();
    if (state.selectedId) { fillEditor(); refresh(); }
    if (state.customId) refreshCustom();
  });

  $('#btnPrinterInfo').addEventListener('click', async () => {
    try {
      const pr = await ensurePrinter(true);
      if (!pr) return;
      const st = await pr.status();
      const mat = await pr.materialInfo();
      log('État : ' + JSON.stringify({ ...st, raw: undefined }));
      log('Rouleau : ' + JSON.stringify({ ...mat, status: undefined }));
      alert(`Imprimante : ${pr.name}\nCapot ${st.coverOpen ? 'ouvert' : 'fermé'} · ${st.printing ? 'en impression' : 'prête'}\nRouleau : code ${mat.labelCode}, type ${mat.paperType}, espace ${mat.gap} mm\nSérie : ${mat.serial || '—'}`);
    } catch (e) { alert(e.message); }
  });

  // ------------------------------------------------------------------ sauvegarde (un fichier avec tout)
  function toB64(buf) {
    const u = new Uint8Array(buf);
    let str = '';
    for (let i = 0; i < u.length; i += 0x8000) str += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(str);
  }
  function fromB64(b) {
    const bin = atob(b);
    const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u.buffer;
  }

  $('#btnExport').addEventListener('click', async () => {
    const info = $('#backupInfo');
    try {
      info.textContent = 'Préparation…';
      await saveNow();
      const pdfs = {};
      for (const id of await DB.pdfIds()) pdfs[id] = toB64(await DB.getPdf(id));
      const blob = new Blob([JSON.stringify({ app: 'etiquettes-clp', format: 1, date: new Date().toISOString(), store: state.store, pdfs })], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `Etiquettes CLP - sauvegarde ${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      info.textContent = `Sauvegarde téléchargée : ${Object.keys(pdfs).length} fiches, ${labels().length} étiquette${labels().length > 1 ? 's' : ''} libre${labels().length > 1 ? 's' : ''}, réglages et étiquettes validées.`;
    } catch (e) { info.textContent = 'Sauvegarde impossible : ' + e.message; }
  });

  $('#btnRestore').addEventListener('click', () => $('#restoreInput').click());
  $('#restoreInput').addEventListener('change', async (ev) => {
    const f = ev.target.files[0];
    ev.target.value = '';
    if (!f) return;
    const info = $('#backupInfo');
    try {
      const data = JSON.parse(await f.text());
      if (data.app !== 'etiquettes-clp' || !data.store) throw new Error('ce fichier n’est pas une sauvegarde d’Étiquettes CLP');
      if (!confirm('Remplacer la bibliothèque, les réglages, les étiquettes validées et les étiquettes libres de cet ordinateur par cette sauvegarde ?')) return;
      info.textContent = 'Restauration…';
      for (const [id, b] of Object.entries(data.pdfs || {})) await DB.putPdf(id, fromB64(b));
      useStore(data.store);
      for (const id of await DB.pdfIds()) if (!state.store.products[id]) await DB.delPdf(id);
      await saveNow();
      state.selectedId = null;
      state.customId = null;
      state.queue = [];
      renderQueue();
      renderList();
      showViews();
      info.textContent = `Sauvegarde du ${new Date(data.date).toLocaleDateString('fr-BE')} restaurée : ${library().length} fiches, ${labels().length} étiquette${labels().length > 1 ? 's' : ''} libre${labels().length > 1 ? 's' : ''}.`;
    } catch (e) { info.textContent = 'Restauration impossible : ' + e.message; }
  });

  // ------------------------------------------------------------------ démarrage
  function useStore(st) {
    state.store = { settings: {}, products: {}, history: [], labels: [], ...(st || {}) };
    state.settings = { ...DEFAULTS, ...state.store.settings };
    if (!state.settings.quantity) state.settings.quantity = DEFAULTS.quantity;
  }

  // Ancienne version (app du Mac avec serveur local) : on reprend ses fiches importées et ses réglages une seule fois.
  async function migrateFromLocalServer() {
    try {
      const r = await fetch('/api/store');
      if (!r.ok || !(r.headers.get('Content-Type') || '').includes('json')) return null;
      const st = await r.json();
      const ids = Object.keys(st.products || {}).filter((id) => st.products[id] && st.products[id].local);
      st.products = Object.fromEntries(ids.map((id) => [id, st.products[id]]));
      for (const id of ids) {
        const p = await fetch('/api/local/sds/' + id);
        if (p.ok) await DB.putPdf(id, await p.arrayBuffer());
      }
      log(`Reprise de l’ancienne version : ${ids.length} fiche(s) et les réglages.`);
      return st;
    } catch (e) { return null; }
  }

  // Une autre fenêtre de l'app a enregistré : on recharge ses données.
  async function reloadFromOtherWindow() {
    const st = await DB.get(STORE_KEY).catch(() => null);
    if (!st) return;
    useStore(st);
    if (state.selectedId && !product(state.selectedId)) state.selectedId = null;
    if (state.customId && !customLabel(state.customId)) state.customId = null;
    renderList();
    renderQueue();
    showViews();
    if (state.selectedId) { fillEditor(); refresh(); }
    if (state.customId) { fillCustomEditor(); refreshCustom(); }
  }
  if (channel) channel.onmessage = (ev) => { if (ev.data === 'store') reloadFromOtherWindow(); };

  // App du Mac : quand une nouvelle version est installée, la page se recharge d'elle-même.
  async function watchLocalVersion() {
    const version = async () => { const r = await fetch('/api/ping', { cache: 'no-store' }); return r.ok && (r.headers.get('Content-Type') || '').includes('json') ? (await r.json()).version : null; };
    try {
      const v = await version();
      if (!v) return;
      setInterval(async () => { try { const n = await version(); if (n && n !== v) { await saveNow(); location.reload(); } } catch (e) { /* serveur arrêté */ } }, 30000);
    } catch (e) { /* hébergée en ligne : rien à surveiller */ }
  }

  async function init() {
    let st;
    try {
      st = await DB.get(STORE_KEY);
      if (!st) {
        // Première ouverture : données d'une version précédente (clé « store », ou serveur local du Mac).
        st = (await DB.get('store')) || (await migrateFromLocalServer());
        useStore(st);
        await saveNow();
      } else useStore(st);
    } catch (e) {
      log('Stockage indisponible : ' + e.message);
      $('#products').innerHTML = `<p class="muted pad">Chrome refuse de garder les données (${esc(e.message)}). Vérifiez que vous n’êtes pas en navigation privée.</p>`;
      return;
    }
    // Demande à Chrome de ne pas effacer la bibliothèque quand le disque se remplit.
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    if (!('hid' in navigator)) {
      setPill($('#printerStatus'), 'USB indisponible : ouvrez l’app dans Chrome', 'bad');
      $('#btnUsb').disabled = true;
    } else {
      ensurePrinter(false).catch((e) => log('USB : ' + e.message));
    }
    let mode = 'clp';
    try { mode = localStorage.getItem(MODE_KEY) || 'clp'; } catch (e) { /* stockage refusé : fragrances */ }
    setMode(mode, { remember: false });
    watchLocalVersion();
    setupInstall();
  }

  // ------------------------------------------------------------------ installation (app avec sa propre icône)
  // En ligne (https), Chrome peut installer l'app comme une vraie application : icône dans le Dock,
  // fenêtre à elle, ouverture sans connexion. Le bouton n'apparaît que si Chrome le propose.
  function setupInstall() {
    if (location.protocol !== 'https:' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('sw.js').catch((e) => log('Installation hors connexion impossible : ' + e.message));
    let deferred = null;
    const btn = $('#btnInstall');
    window.addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); deferred = ev; btn.hidden = false; });
    window.addEventListener('appinstalled', () => { deferred = null; btn.hidden = true; log('App installée sur cet ordinateur.'); });
    btn.addEventListener('click', async () => {
      if (!deferred) return;
      deferred.prompt();
      const choice = await deferred.userChoice.catch(() => null);
      log('Installation : ' + (choice ? choice.outcome : 'annulée'));
      deferred = null;
      btn.hidden = true;
    });
  }

  init();
})();
