/* Données CLP : lecture des fiches de données de sécurité, textes des mentions,
 * pictogrammes et mise en page de l'étiquette (bitmap noir et blanc, 8 points/mm). */
(function () {
  'use strict';

  // ------------------------------------------------------------------ mentions (règlement CLP, français)
  const H = {
    H225: 'Liquide et vapeurs très inflammables.',
    H226: 'Liquide et vapeurs inflammables.',
    H228: 'Matière solide inflammable.',
    H290: 'Peut être corrosif pour les métaux.',
    H300: 'Mortel en cas d’ingestion.',
    H301: 'Toxique en cas d’ingestion.',
    H302: 'Nocif en cas d’ingestion.',
    H304: 'Peut être mortel en cas d’ingestion et de pénétration dans les voies respiratoires.',
    H311: 'Toxique par contact cutané.',
    H312: 'Nocif par contact cutané.',
    H314: 'Provoque de graves brûlures de la peau et de graves lésions des yeux.',
    H315: 'Provoque une irritation cutanée.',
    H317: 'Peut provoquer une allergie cutanée.',
    H318: 'Provoque de graves lésions des yeux.',
    H319: 'Provoque une sévère irritation des yeux.',
    H331: 'Toxique par inhalation.',
    H332: 'Nocif par inhalation.',
    H334: 'Peut provoquer des symptômes allergiques ou d’asthme ou des difficultés respiratoires par inhalation.',
    H335: 'Peut irriter les voies respiratoires.',
    H336: 'Peut provoquer somnolence ou vertiges.',
    H340: 'Peut induire des anomalies génétiques.',
    H341: 'Susceptible d’induire des anomalies génétiques.',
    H350: 'Peut provoquer le cancer.',
    H351: 'Susceptible de provoquer le cancer.',
    H360: 'Peut nuire à la fertilité ou au fœtus.',
    H361: 'Susceptible de nuire à la fertilité ou au fœtus.',
    H361d: 'Susceptible de nuire au fœtus.',
    H361f: 'Susceptible de nuire à la fertilité.',
    H362: 'Peut être nocif pour les bébés nourris au lait maternel.',
    H370: 'Risque avéré d’effets graves pour les organes.',
    H371: 'Risque présumé d’effets graves pour les organes.',
    H372: 'Risque avéré d’effets graves pour les organes à la suite d’expositions répétées ou d’une exposition prolongée.',
    H373: 'Risque présumé d’effets graves pour les organes à la suite d’expositions répétées ou d’une exposition prolongée.',
    H400: 'Très toxique pour les organismes aquatiques.',
    H410: 'Très toxique pour les organismes aquatiques, entraîne des effets néfastes à long terme.',
    H411: 'Toxique pour les organismes aquatiques, entraîne des effets néfastes à long terme.',
    H412: 'Nocif pour les organismes aquatiques, entraîne des effets néfastes à long terme.',
    H413: 'Peut être nocif à long terme pour les organismes aquatiques.',
    EUH066: 'L’exposition répétée peut provoquer dessèchement ou gerçures de la peau.',
    EUH208: 'Contient {substances}. Peut produire une réaction allergique.',
    EUH210: 'Fiche de données de sécurité disponible sur demande.',
    EUH401: 'Respectez les instructions d’utilisation pour éviter les risques pour la santé humaine et l’environnement.',
  };

  const P = {
    P101: 'En cas de consultation d’un médecin, garder à disposition le récipient ou l’étiquette.',
    P102: 'Tenir hors de portée des enfants.',
    P103: 'Lire attentivement et bien respecter toutes les instructions.',
    P201: 'Se procurer les instructions spéciales avant utilisation.',
    P202: 'Ne pas manipuler avant d’avoir lu et compris toutes les précautions de sécurité.',
    P210: 'Tenir à l’écart de la chaleur, des surfaces chaudes, des étincelles, des flammes nues et de toute autre source d’inflammation. Ne pas fumer.',
    P233: 'Maintenir le récipient fermé de manière étanche.',
    P240: 'Mise à la terre et liaison équipotentielle du récipient et du matériel de réception.',
    P241: 'Utiliser du matériel électrique, de ventilation et d’éclairage antidéflagrant.',
    P242: 'Utiliser des outils ne produisant pas d’étincelles.',
    P243: 'Prendre des mesures contre les décharges électrostatiques.',
    P260: 'Ne pas respirer les vapeurs.',
    P261: 'Éviter de respirer les vapeurs.',
    P262: 'Éviter tout contact avec les yeux, la peau ou les vêtements.',
    P264: 'Se laver les mains soigneusement après manipulation.',
    P270: 'Ne pas manger, boire ou fumer en manipulant ce produit.',
    P271: 'Utiliser seulement en plein air ou dans un endroit bien ventilé.',
    P272: 'Les vêtements de travail contaminés ne devraient pas sortir du lieu de travail.',
    P273: 'Éviter le rejet dans l’environnement.',
    P280: 'Porter des gants de protection.',
    P284: 'Lorsque la ventilation du local est insuffisante, porter un équipement de protection respiratoire.',
    'P301+P310': 'EN CAS D’INGESTION : appeler immédiatement un CENTRE ANTIPOISON/un médecin.',
    'P301+P312': 'EN CAS D’INGESTION : appeler un CENTRE ANTIPOISON/un médecin en cas de malaise.',
    'P302+P352': 'EN CAS DE CONTACT AVEC LA PEAU : laver abondamment à l’eau.',
    'P303+P361+P353': 'EN CAS DE CONTACT AVEC LA PEAU (ou les cheveux) : enlever immédiatement tous les vêtements contaminés. Rincer la peau à l’eau.',
    'P304+P340': 'EN CAS D’INHALATION : transporter la personne à l’extérieur et la maintenir dans une position où elle peut confortablement respirer.',
    'P305+P351+P338': 'EN CAS DE CONTACT AVEC LES YEUX : rincer avec précaution à l’eau pendant plusieurs minutes. Enlever les lentilles de contact si la victime en porte et si elles peuvent être facilement enlevées. Continuer à rincer.',
    'P308+P313': 'EN CAS d’exposition prouvée ou suspectée : consulter un médecin.',
    P310: 'Appeler immédiatement un CENTRE ANTIPOISON/un médecin.',
    P312: 'Appeler un CENTRE ANTIPOISON/un médecin en cas de malaise.',
    P314: 'Consulter un médecin en cas de malaise.',
    P321: 'Traitement spécifique (voir les instructions sur cette étiquette).',
    P330: 'Rincer la bouche.',
    P331: 'NE PAS faire vomir.',
    'P332+P313': 'En cas d’irritation cutanée : consulter un médecin.',
    'P333+P313': 'En cas d’irritation ou d’éruption cutanée : consulter un médecin.',
    'P337+P313': 'Si l’irritation oculaire persiste : consulter un médecin.',
    'P342+P311': 'En cas de symptômes respiratoires : appeler un CENTRE ANTIPOISON/un médecin.',
    'P362+P364': 'Enlever les vêtements contaminés et les laver avant réutilisation.',
    P363: 'Laver les vêtements contaminés avant réutilisation.',
    P391: 'Recueillir le produit répandu.',
    'P370+P378': 'En cas d’incendie : utiliser d’autres agents que l’eau pour l’extinction.',
    'P403+P233': 'Stocker dans un endroit bien ventilé. Maintenir le récipient fermé de manière étanche.',
    'P403+P235': 'Stocker dans un endroit bien ventilé. Tenir au frais.',
    P405: 'Garder sous clef.',
    P501: 'Éliminer le contenu/récipient conformément à la réglementation locale.',
  };

  const PICTO_NAMES = {
    GHS02: 'Flamme', GHS05: 'Corrosion', GHS06: 'Tête de mort', GHS07: 'Point d’exclamation', GHS08: 'Danger pour la santé', GHS09: 'Environnement',
  };

  const DANGER_CODES = new Set(['H225', 'H300', 'H301', 'H304', 'H310', 'H311', 'H314', 'H318', 'H330', 'H331', 'H334', 'H340', 'H350', 'H360', 'H370', 'H372']);
  const ATTENTION_CODES = new Set(['H226', 'H302', 'H312', 'H315', 'H317', 'H319', 'H332', 'H335', 'H336', 'H341', 'H351', 'H361', 'H361d', 'H361f', 'H371', 'H373', 'H400', 'H410', 'H290']);

  function inferSignal(hcodes) {
    if (hcodes.some((c) => DANGER_CODES.has(c))) return 'Danger';
    if (hcodes.some((c) => ATTENTION_CODES.has(c))) return 'Attention';
    return '';
  }

  function inferPictos(hcodes) {
    const has = (...l) => hcodes.some((c) => l.includes(c.replace(/[df]$/, '')));
    const p = new Set();
    if (has('H225', 'H226', 'H228')) p.add('GHS02');
    if (has('H290', 'H314', 'H318')) p.add('GHS05');
    if (has('H300', 'H301', 'H310', 'H311', 'H330', 'H331')) p.add('GHS06');
    if (has('H304', 'H334', 'H340', 'H341', 'H350', 'H351', 'H360', 'H361', 'H370', 'H371', 'H372', 'H373')) p.add('GHS08');
    if (has('H400', 'H410', 'H411')) p.add('GHS09');
    // Point d'exclamation, sauf règles de priorité (art. 26 CLP).
    const irrit = has('H315', 'H319');
    const other7 = has('H302', 'H312', 'H332', 'H335', 'H336');
    const sens = has('H317');
    let ghs07 = irrit || other7 || sens;
    if (p.has('GHS06')) ghs07 = false;
    if (ghs07 && p.has('GHS05') && !other7 && !sens) ghs07 = false;
    if (ghs07 && has('H334') && !other7) ghs07 = false;
    if (ghs07) p.add('GHS07');
    return ['GHS02', 'GHS05', 'GHS06', 'GHS07', 'GHS08', 'GHS09'].filter((x) => p.has(x));
  }

  // ------------------------------------------------------------------ lecture d'une FDS (texte extrait du PDF)
  function joinLines(lines) {
    let s = '';
    for (const l of lines) {
      if (!s) s = l;
      else if (/[-‐]$/.test(s) && /[A-Za-zα-ω0-9(]/.test(l[0])) s += l;
      else s += ' ' + l;
    }
    return s;
  }

  function prettyName(n) {
    n = n.replace(/\s+/g, ' ').trim().replace(/[.;,]$/, '');
    if (n.length > 3 && n === n.toUpperCase() && /[A-Z]/.test(n)) n = n.toLowerCase();
    return n;
  }

  function cleanList(s) {
    return s.split(/\s*;\s*/).map(prettyName).filter(Boolean).join(', ');
  }

  // Adresse ou contact du fournisseur (pied de page) : fin d'une liste de substances.
  const FOOTER_LINE = /@|\b(T|Tél|Tel|Fax)\.?\s?:?\s?\+?\d[\d .]{7,}|^\d{4,5}\s+[A-Z]|^\d+,?\s+(rue|avenue|av\.|bd|boulevard|chemin|route|place|allée|impasse)\b|^(France|Belgique|Belgium)$|\b(SAS|SARL|SA|GmbH|Ltd)$/i;
  const SKIP_LINE = /^(=== PAGE|\/?\d+\s*\/\s*\d+$|\/\d+|se$|cC$|on $|section$|\d\d[./]\d\d[./]\d{4}|Fiche de Donn|conformément au règlement|FDS |Page \d)/i;

  /** text : texte brut du PDF (lignes séparées par \n, pages marquées « === PAGE n === »). */
  // Retire les en-têtes et pieds de page répétés (nom de la fiche, date, « 2/14 »…)
  // pour qu'ils ne se glissent pas au milieu d'une liste coupée par un saut de page.
  function stripPageFurniture(text) {
    const pages = text.split(/^=== PAGE \d+ ===$/m).map((p) => p.split('\n').map((l) => l.trim()).filter(Boolean));
    if (pages.length < 3) return pages.flat();
    const norm = (l) => l.replace(/\d+/g, '#');
    const count = new Map();
    const edges = (p) => new Set([...p.slice(0, 4), ...p.slice(-3)].map(norm));
    for (const p of pages) for (const k of edges(p)) count.set(k, (count.get(k) || 0) + 1);
    const minPages = Math.max(2, Math.ceil((pages.length - 1) * 0.5));
    const rep = new Set([...count].filter(([, n]) => n >= minPages).map(([k]) => k));
    return pages.flatMap((p) => p.filter((l, i) => !((i < 4 || i >= p.length - 3) && rep.has(norm(l)))));
  }

  function parseSds(text, productName) {
    const rawLines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    const lines = stripPageFurniture(text);
    const full = lines.join('\n');
    const res = { pictos: [], signal: '', hazards: [], euh: [], precautions: [], contient: '', euh208: '', ufi: '', title: '', type: 'parfum', notClassified: false, warnings: [] };

    // Titre / type de fiche (sur le texte brut : le nom est souvent répété en en-tête de page)
    const named = rawLines.join('\n').match(/(?:Nom du produit|Nom commercial|Identificateur de produit|Nom)\s*:\s*([^\n]+)/i);
    res.title = (named ? named[1] : rawLines.find((l) => !/^(===|Fiche de donn|Safety data|Édité|Date|Révision|Version|Page\b|\d)/i.test(l)) || '').replace(/\.$/, '').trim();
    const head = rawLines.slice(0, 40).join(' ');
    if (/bougie|candle|\d{1,2}\s?%/i.test(res.title) || /FDS\s+BOUGIE|Bougie [^.\n]{0,60}\d{1,2}\s?%/i.test(head)) res.type = 'bougie';
    const pct = (res.title + ' ' + head).match(/(\d{1,2}(?:[.,]\d)?)\s?%/);
    res.concentration = res.type === 'bougie' && pct ? pct[1].replace(',', '.') + ' %' : '';

    // Zone des éléments d'étiquetage.
    let start, zone;
    const clpMarker = full.search(/(Pictogrammes de danger|Mention d.avertissement|Mentions de danger|Conseils de prudence)\s*\(CLP\)/i);
    if (clpMarker >= 0) {
      // Fiches en deux colonnes (« … (CLP) : valeur ») : les valeurs suivent parfois les en-têtes des rubriques 3 et 4.
      start = clpMarker;
      const rest = full.slice(start);
      const endM = rest.search(/\n\s*(Ne contient pas de substances PBT|Le mélange ne contient pas de subst|Nom\s+Identi\S+ de produit|2\.3\.?\s+Autres dangers)|N°\s?CAS\b/i);
      zone = full.slice(start, start + (endM >= 0 ? endM : Math.min(rest.length, 4000)));
    } else {
      // « 2.2 Éléments d'étiquetage » → début du tableau des composants / rubrique 4
      start = full.search(/2\.2\.?\s*\S{0,2}l\S{0,2}ments d\S{1,3}\S{0,3}(ti|C|L|1)?quetage|Éléments d.étiquetage/i);
      if (start < 0) { start = 0; res.warnings.push('Rubrique 2.2 introuvable : lecture approximative.'); }
      const rest = full.slice(start + 10);
      const endRe = /\n\s*(3\.2\.?\s+M\S*langes|Texte intégral des|(RUBRIQUE|SECTION)\s*:?\s*4\b|4\.?\s+Premiers secours|4\.1\.?\s)|N°\s?CAS\b|N° CE\b/i;
      const endM = rest.search(endRe);
      zone = full.slice(start, start + 10 + (endM >= 0 ? endM : Math.min(rest.length, 6000)));
    }
    const zl = zone.split('\n');

    // Codes
    const codeRe = /\b(EUH\d{3}|H\d{3}[df]?|P\d{3}(?:\s*\+\s*P\d{3})*)\b/g;
    const seen = new Set();
    let m;
    while ((m = codeRe.exec(zone))) {
      const c = m[1].replace(/\s+/g, '');
      if (seen.has(c)) continue;
      seen.add(c);
      if (c.startsWith('EUH')) res.euh.push(c);
      else if (c.startsWith('H')) res.hazards.push(c);
      else res.precautions.push(c);
    }
    // P combinés : retirer les codes simples déjà inclus dans un combiné lu en entier ailleurs ? Non : on garde l'ordre de la fiche.

    // Mention d'avertissement
    if (/\bDanger\b/.test(zone)) res.signal = 'Danger';
    else if (/\bAttention\b|A\S{1,2}en\S{1,2}on\b/.test(zone)) res.signal = 'Attention';
    const inferred = inferSignal(res.hazards);
    if (!res.signal) res.signal = inferred;
    else if (inferred && inferred !== res.signal) res.warnings.push(`Mention « ${res.signal} » lue, « ${inferred} » attendue d’après les mentions H.`);
    if (!res.hazards.length && res.signal && !res.hazards.length) {
      res.warnings.push('Mention d’avertissement trouvée sans mention de danger H : vérifiez.');
    }

    // Pictogrammes
    const ghs = [...new Set((zone.match(/GHS0\d/g) || []))].sort();
    const inf = inferPictos(res.hazards);
    res.pictos = ghs.length ? ghs : inf;
    if (ghs.length && ghs.join() !== inf.join()) res.warnings.push(`Pictogrammes lus (${ghs.join(', ')}) ≠ attendus (${inf.join(', ') || 'aucun'}).`);

    // EUH208 « Contient … »
    const e208 = zone.replace(/\n/g, ' ').match(/EUH208\s*[-:]?\s*Con\S{1,3}ent\s*:?\s*(.+?)\.\s*Peut produire/i);
    if (e208) res.euh208 = prettyName(e208[1].replace(/([A-Za-zα-ω0-9,)\]])[-‐]\s+(?=[a-zα-ω0-9(\[])/g, '$1-'));

    // « Contient » (substances sensibilisantes listées sur l'étiquette)
    for (let i = 0; i < zl.length; i++) {
      const l = zl[i];
      // « Contient : … » ou « Contient methyl … » (sans deux-points, fiches SCP), sur plusieurs lignes.
      const inline = l.match(/^Con\S{1,3}ent(?:\s*:\s*|\s+(?!(?:des|un|une|du|de|pas|aucun|aucune)\b))(.+)$/i);
      if (inline) {
        const parts = [inline[1]];
        for (let j = i + 1; j < zl.length && j < i + 16; j++) {
          if (/^(Mentions? de danger|Conseils|H\d{3}|P\d{3}|EUH|Pictogramme|Mention d|Ne contient|Aucun|Le mélange|2\.3|Autres dangers|RUBRIQUE|SECTION|3\.\d)/i.test(zl[j]) || FOOTER_LINE.test(zl[j])) break;
          if (SKIP_LINE.test(zl[j])) continue;
          parts.push(zl[j]);
        }
        res.contient = cleanList(joinLines(parts));
        break;
      }
      if (/^Con\S{1,3}ent\s*:?$/i.test(l)) {
        const parts = [];
        for (let j = i + 1; j < zl.length && j < i + 12; j++) {
          const n = zl[j];
          if (/^(Conformément|Selon|Le mélange|2\.3|P\d{3}|EUH|H\d{3}|Mises en garde|Informations|Aucune|Ne contient)/i.test(n) || FOOTER_LINE.test(n)) break;
          if (SKIP_LINE.test(n) || n === res.title || n.startsWith(res.title.slice(0, 12))) continue;
          parts.push(prettyName(n));
        }
        res.contient = parts.join(', ');
        break;
      }
    }

    // UFI
    const ufi = full.match(/UFI\s*[:：]?\s*([A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4})/);
    if (ufi) res.ufi = ufi[1];

    res.notClassified = /n.?\s?est pas classé|non classé|not classified/i.test(full.slice(0, Math.max(start, 0) + 4000));

    if (!res.hazards.length && !res.precautions.length && !res.euh.length) {
      res.warnings.push(res.notClassified ? 'Mélange non classé : aucune mention lue dans la fiche, vérifiez-la.' : 'Aucune mention trouvée dans la fiche : à compléter à la main.');
    }
    const unknown = [...res.hazards, ...res.euh].filter((c) => !H[c]).concat(res.precautions.filter((c) => !phrase(c)));
    if (unknown.length) res.warnings.push('Texte inconnu pour : ' + unknown.join(', ') + ' (à ajouter dans Réglages → Textes).');
    if (res.euh.includes('EUH208') && !res.euh208) res.warnings.push('EUH208 sans liste de substances.');
    return res;
  }

  // ------------------------------------------------------------------ données d'étiquette
  function phrase(code, custom) {
    return (custom && custom[code]) || H[code] || P[code] || composeP(code, custom);
  }

  // Conseil combiné absent du tableau (ex. P305+P351+P338+P310) : on assemble les morceaux connus.
  function composeP(code, custom) {
    const parts = code.split('+');
    if (parts.length < 2) return '';
    const out = [];
    for (let i = 0; i < parts.length;) {
      let k = parts.length;
      for (; k > i; k--) {
        const c = parts.slice(i, k).join('+');
        const t = (custom && custom[c]) || P[c];
        if (t) { out.push(t); break; }
      }
      if (k === i) return '';
      i = k;
    }
    return out.join(' ');
  }

  // ------------------------------------------------------------------ choix des mentions à imprimer
  // Conseils de prudence associés à chaque mention de danger (CLP, annexe I, tableaux des parties 2 à 4),
  // pour les dangers rencontrés dans les parfums.
  const FLAM = ['P210', 'P233', 'P240', 'P241', 'P242', 'P243', 'P280', 'P303+P361+P353', 'P370+P378', 'P403+P235', 'P501'];
  const CMR = ['P201', 'P202', 'P280', 'P308+P313', 'P405', 'P501'];
  const STOT3 = ['P261', 'P271', 'P304+P340', 'P312', 'P403+P233', 'P405', 'P501'];
  const AQUA = ['P273', 'P391', 'P501'];
  const P_FOR_H = {
    H225: FLAM, H226: FLAM,
    H228: ['P210', 'P240', 'P241', 'P280', 'P370+P378'],
    H290: ['P234', 'P390', 'P406'],
    H302: ['P264', 'P270', 'P301+P312', 'P330', 'P501'],
    H304: ['P301+P310', 'P331', 'P405', 'P501'],
    H312: ['P280', 'P302+P352', 'P312', 'P321', 'P362+P364', 'P501'],
    H314: ['P260', 'P264', 'P280', 'P301+P330+P331', 'P303+P361+P353', 'P363', 'P304+P340', 'P310', 'P321', 'P305+P351+P338', 'P405', 'P501'],
    H315: ['P264', 'P280', 'P302+P352', 'P321', 'P332+P313', 'P362+P364'],
    H317: ['P261', 'P272', 'P280', 'P302+P352', 'P333+P313', 'P321', 'P362+P364', 'P501'],
    H318: ['P280', 'P305+P351+P338', 'P310'],
    H319: ['P264', 'P280', 'P305+P351+P338', 'P337+P313'],
    H332: ['P261', 'P271', 'P304+P340', 'P312'],
    H334: ['P261', 'P284', 'P304+P340', 'P342+P311', 'P501'],
    H335: STOT3, H336: STOT3,
    H340: CMR, H341: CMR, H350: CMR, H351: CMR, H360: CMR, H361: CMR,
    H371: ['P260', 'P264', 'P270', 'P308+P311', 'P321', 'P405', 'P501'],
    H373: ['P260', 'P314', 'P501'],
    H400: AQUA, H410: AQUA, H411: AQUA,
    H412: ['P273', 'P501'], H413: ['P273', 'P501'],
  };
  // Emballage de 125 ml au plus (annexe I, 1.5.2.1.1) : mentions de danger ET conseils associés peuvent être omis
  // (les pictogrammes restent). Toxicité aiguë 4 et STOT exclues : produits vendus au grand public.
  const SMALL_OMIT_H = new Set(['H225', 'H226', 'H228', 'H315', 'H319', 'H400', 'H410', 'H411']);
  // … et seulement les conseils associés (annexe I, 1.5.2.1.2) : toxicité aquatique chronique 3 et 4.
  const SMALL_OMIT_P_ONLY = new Set(['H412', 'H413']);
  // Ordre de préférence quand il faut s'en tenir à 6 conseils (art. 28.3) : d'abord ce qui protège le consommateur.
  const P_RANK = {
    P102: 100, 'P305+P351+P338': 95, 'P301+P310': 94, P310: 93, P331: 91, 'P302+P352': 90, P210: 86, P280: 85,
    'P308+P313': 82, 'P333+P313': 80, P101: 78, 'P301+P312': 75, 'P304+P340': 72, 'P337+P313': 70, 'P332+P313': 66,
    P201: 62, P501: 55, P261: 50, P273: 45, P405: 44, 'P403+P235': 42, P233: 40, P264: 35, P270: 34, P330: 33,
    P202: 30, P272: 30, 'P362+P364': 25, P391: 20, P321: 15, P103: 12,
  };
  const firstP = (c) => c.split('+')[0];
  function rankP(code) {
    if (P_RANK[code] !== undefined) return P_RANK[code];
    const alt = Object.keys(P_RANK).filter((k) => firstP(k) === firstP(code));
    return alt.length ? Math.max(...alt.map((k) => P_RANK[k])) : 20;
  }
  function linkedH(p, hazards) {
    return hazards.filter((h) => (P_FOR_H[h.replace(/[df]$/, '')] || []).some((q) => q === p || firstP(q) === firstP(p)));
  }

  /**
   * Choisit les mentions à imprimer : dérogation des petits emballages (≤ 125 ml) et limite de conseils de prudence.
   * choice = { code: true/false } force l'affichage d'un conseil (case cochée ou décochée à la main).
   */
  function selectStatements(hazards, precautions, { small = false, maxP = 6, choice = {} } = {}) {
    const omittedH = small ? hazards.filter((h) => SMALL_OMIT_H.has(h)) : [];
    const keptH = hazards.filter((h) => !omittedH.includes(h));
    const pOnly = small ? hazards.filter((h) => SMALL_OMIT_P_ONLY.has(h)) : [];
    const rows = precautions.map((code, i) => {
      const links = linkedH(code, hazards);
      const small125 = links.length > 0 && links.every((h) => omittedH.includes(h) || pOnly.includes(h));
      return { code, i, rank: rankP(code), small125 };
    });
    const candidates = rows.filter((r) => !r.small125 && choice[r.code] !== false).sort((a, b) => b.rank - a.rank || a.i - b.i);
    const forced = candidates.filter((r) => choice[r.code] === true);
    const auto = candidates.filter((r) => choice[r.code] !== true).slice(0, Math.max(0, maxP - forced.length));
    const keep = new Set([...forced, ...auto].map((r) => r.code));
    for (const r of rows) if (r.small125 && choice[r.code] === true) keep.add(r.code);
    for (const r of rows) {
      r.included = keep.has(r.code);
      r.reason = choice[r.code] !== undefined ? 'choix' : r.small125 ? 'flacon' : r.included ? '' : 'limite';
    }
    return { hazards: keptH, omittedH, precautions: precautions.filter((c) => keep.has(c)), rows };
  }

  // Nom usuel d'une substance quand la fiche le donne entre parenthèses après le nom IUPAC :
  // « (1R,4E,9S)-4,11,11-trimethyl-…undec-4-ene (beta-caryophyllene) » → « beta-caryophyllene ».
  function shortChemName(n) {
    const m = n.trim().match(/^(.*?\S)\s*\(([^()]*[A-Za-zα-ω]{3,}[^()]*)\)(?:\s*\((?:Repr|Skin|Eye|Aquatic|Carc|Muta|STOT|Resp|Acute)[^()]*\))?\.?$/);
    if (!m) return n.trim();
    const before = m[1];
    const inner = m[2].trim();
    if (!/\d|\[|\)-/.test(before)) return n.trim(); // déjà un nom courant (ex. « methyl cedryl ketone (vertofix coeur) »)
    if (!/[A-Za-zα-ω]{4}/.test(inner)) return n.trim();
    return inner;
  }
  function shortChemList(list) {
    return (list || '').split(/,\s+|;\s*/).filter(Boolean).map(shortChemName).join(', ');
  }

  /** Construit le contenu texte de l'étiquette à partir des données CLP retenues. */
  function labelContent(d, settings) {
    const custom = settings.customTexts || {};
    const withCode = (c, t) => (settings.showCodes ? c + ' ' : '') + t;
    const hazards = d.hazards.map((c) => withCode(c, phrase(c, custom) || c));
    const euh = d.euh.map((c) => {
      let t = phrase(c, custom) || c;
      if (c === 'EUH208') t = t.replace('{substances}', d.euh208 || '…');
      return withCode(c, t);
    });
    const prec = d.precautions.filter((c) => !(d.skipP || []).includes(c)).map((c) => withCode(c, phrase(c, custom) || c));
    return { hazards, euh, prec };
  }

  // ------------------------------------------------------------------ pictogrammes (dessin vectoriel, repère 100×100)
  function drawPicto(ctx, code, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s / 100, s / 100);
    // losange : cadre (rouge sur l'étiquette réglementaire, noir à l'impression thermique)
    ctx.beginPath();
    ctx.moveTo(50, 1); ctx.lineTo(99, 50); ctx.lineTo(50, 99); ctx.lineTo(1, 50); ctx.closePath();
    ctx.fillStyle = '#000'; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(50, 9); ctx.lineTo(91, 50); ctx.lineTo(50, 91); ctx.lineTo(9, 50); ctx.closePath();
    ctx.fillStyle = '#fff'; ctx.fill();
    ctx.fillStyle = '#000'; ctx.strokeStyle = '#000'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const fill = (d) => ctx.fill(new Path2D(d));
    const stroke = (d, w) => { ctx.lineWidth = w; ctx.stroke(new Path2D(d)); };
    switch (code) {
      case 'GHS07':
        fill('M43.5 24 L56.5 24 L53.5 62 L46.5 62 Z');
        ctx.beginPath(); ctx.arc(50, 71.5, 5.2, 0, Math.PI * 2); ctx.fill();
        break;
      case 'GHS09':
        stroke('M22 71 L80 71', 3);
        stroke('M36 71 L36 37', 3.4);
        stroke('M36 52 L27 43 M36 45 L44 36 M36 60 L28 55 M36 40 L31 31 M30 46 L25 47 M40 40 L45 41', 2.4);
        fill('M51 64 C55 58 66 57 72 62 L80 57 L79 69 L72 66 C66 70 55 70 51 64 Z');
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(57.5, 63.4, 1.9, 0, Math.PI * 2); ctx.fill();
        break;
      case 'GHS08':
        ctx.beginPath(); ctx.arc(50, 29, 8, 0, Math.PI * 2); ctx.fill();
        fill('M31 80 L31 58 Q31 41 50 41 Q69 41 69 58 L69 80 Z');
        ctx.fillStyle = '#fff';
        (() => { ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8; const r = i % 2 ? 4 : 11; ctx.lineTo(50 + r * Math.cos(a), 62 + r * Math.sin(a)); } ctx.closePath(); ctx.fill(); })();
        break;
      case 'GHS02':
        fill('M50 19 C58 31 67 39 65 54 C64 65 57 71 50 71 C42 71 35 64 36 54 C37 45 44 43 44 34 C48 38 47 45 50 48 C53 40 51 29 50 19 Z');
        stroke('M31 77 L69 77', 4);
        break;
      case 'GHS05': {
        // deux tubes qui gouttent : à gauche sur une plaque de métal, à droite sur une main (formes épaisses,
        // lisibles même à 8 points/mm)
        const drop = (cx, cy) => fill(`M${cx} ${cy - 4.5} C${cx + 3.4} ${cy} ${cx + 3.4} ${cy + 3.2} ${cx} ${cy + 3.2} C${cx - 3.4} ${cy + 3.2} ${cx - 3.4} ${cy} ${cx} ${cy - 4.5} Z`);
        stroke('M46 29 L33 36', 7);
        stroke('M54 29 L67 36', 7);
        drop(33, 45); drop(33, 53); drop(67, 45); drop(67, 53);
        fill('M27 59 L46 59 L46 67 L27 67 Z');
        fill('M54 67 L54 62 Q54 58 57 58 L58 58 L58 54 Q58 51 61 51 Q64 51 64 54 L64 58 L69 58 Q72 58 72 62 L72 67 Z');
        ctx.fillStyle = '#fff';
        fill('M32 59 L40 59 L36 64 Z');
        fill('M65 58 L71 58 L68 62 Z');
        ctx.fillStyle = '#000';
        break;
      }
      case 'GHS06':
        ctx.beginPath(); ctx.arc(50, 40, 13, 0, Math.PI * 2); ctx.fill();
        fill('M42 48 L58 48 L57 57 L43 57 Z');
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(45, 40, 3.6, 0, Math.PI * 2); ctx.arc(55, 40, 3.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#000';
        stroke('M30 62 L70 76 M30 76 L70 62', 4.5);
        break;
    }
    ctx.restore();
  }

  // ------------------------------------------------------------------ mise en page
  /** Prend autant de mots que possible pour une ligne de largeur maxW (modifie `words`). */
  function takeLine(ctx, words, maxW) {
    let line = '';
    while (words.length) {
      const w = words[0];
      const cand = line ? line + ' ' + w : w;
      if (ctx.measureText(cand).width <= maxW) { line = cand; words.shift(); continue; }
      if (line) break;
      // mot trop long (nom chimique) : coupe après un tiret ou une virgule, sinon au caractère
      let cut = -1;
      for (let k = w.length - 1; k > 0; k--) {
        if (/[-,/)]/.test(w[k - 1]) && ctx.measureText(w.slice(0, k)).width <= maxW) { cut = k; break; }
      }
      if (cut > 0) { line = w.slice(0, cut); words[0] = w.slice(cut); break; }
      cut = w.length - 1;
      while (cut > 1 && ctx.measureText(w.slice(0, cut) + '-').width > maxW) cut--;
      line = w.slice(0, cut) + '-';
      words[0] = w.slice(cut);
      break;
    }
    return line;
  }

  /**
   * Dessine l'étiquette. Retourne { canvas, bitmap, w, h, bodyMm, overflow }.
   * d : { title, quantity, pictos, signal, hazards, euh, precautions, contient, euh208, ufi, skipP }
   * st : réglages (largeur, longueur, marges, police…)
   */
  function render(d, st, { measureOnly = false } = {}) {
    const dpm = 8;
    // Mise en page compacte (quand la place manque) : marges et interlignes plus serrés, mentions en un seul bloc.
    const compact = !!st.compact;
    const W = Math.round(st.width * dpm);
    const Hh = Math.round(st.length * dpm);
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = Hh;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, Hh);
    ctx.fillStyle = '#000';
    ctx.textBaseline = 'alphabetic';
    const m = (compact ? Math.min(st.margin, 0.6) : st.margin) * dpm;
    const font = st.font || 'Arial Narrow, Helvetica Neue, Arial, sans-serif';

    // Pictogrammes empilés à gauche
    const n = d.pictos.length;
    let ps = st.picto * dpm;
    const availH = Hh - 2 * m;
    if (n * ps > availH) ps = availH / n;
    const gap = (compact ? 0.35 : 0.5) * dpm;
    const colW = n ? ps + gap : 0;
    let colBottom = m + n * ps;
    d.pictos.forEach((c, i) => drawPicto(ctx, c, m, m + i * ps, ps));

    // Mention d'avertissement sous un pictogramme unique, si la place le permet
    let signalInCol = false;
    if (n === 1 && d.signal && availH - ps >= 2.4 * dpm) {
      let fs = Math.min(3 * dpm, (availH - ps) * 0.8);
      ctx.font = `bold ${fs}px ${font}`;
      while (fs > 8 && ctx.measureText(d.signal.toUpperCase()).width > ps) { fs -= 0.5; ctx.font = `bold ${fs}px ${font}`; }
      ctx.textAlign = 'center';
      ctx.fillText(d.signal.toUpperCase(), m + ps / 2, colBottom + fs * 0.95);
      ctx.textAlign = 'left';
      colBottom += fs * 1.15;
      signalInCol = true;
    }

    const c = labelContent(d, st);
    const paras = [];
    const title = [d.title, d.quantity].filter(Boolean).join(' – ');
    if (title) paras.push({ t: title, bold: true, k: compact ? 1.12 : 1.3 });
    if (d.signal && !signalInCol) paras.push({ t: d.signal.toUpperCase(), bold: true, k: compact ? 1 : 1.1 });
    const contient = d.contient ? 'Contient : ' + d.contient + '.' : '';
    if (compact) {
      const block = [c.hazards.join(' '), contient, c.euh.join(' '), c.prec.join(' ')].filter(Boolean).join(' ');
      if (block) paras.push({ t: block, k: 1 });
    } else {
      if (c.hazards.length) paras.push({ t: c.hazards.join(' '), bold: false, k: 1 });
      if (contient) paras.push({ t: contient, k: 1 });
      if (c.euh.length) paras.push({ t: c.euh.join(' '), k: 1 });
      if (c.prec.length) paras.push({ t: c.prec.join(' '), k: 1 });
    }
    if (d.ufi) paras.push({ t: 'UFI : ' + d.ufi, bold: true, k: 1 });
    if (st.supplier) {
      const sup = compact
        ? st.supplier.replace(/\s*\((Belgique|België|Belgium)\)/i, '').replace(/\s*\n\s*/g, ', ')
        : st.supplier.replace(/\s*\n\s*/g, ' · ');
      paras.push({ t: sup, k: compact ? 0.92 : 0.95 });
    }

    const xFull = m;
    const xCol = m + colW;
    const right = W - m;
    const lineGapK = compact ? 1.08 : 1.13;
    const paraGapK = compact ? 0.1 : 0.22;

    function layout(body, draw) {
      let y = m;
      for (const p of paras) {
        const fs = Math.min(p.k * body, p.k > 1 ? 3.4 * dpm : 99);
        ctx.font = `${p.bold ? 'bold ' : ''}${fs}px ${font}`;
        const lh = fs * lineGapK;
        const words = p.t.split(/\s+/).filter(Boolean);
        while (words.length) {
          // largeur disponible selon la hauteur : le texte repasse sous la colonne des pictogrammes
          const x0 = y + lh * 0.25 >= colBottom ? xFull : xCol;
          const line = takeLine(ctx, words, right - x0);
          y += lh;
          if (draw) ctx.fillText(line, x0, y - lh * 0.22);
          if (!line) break;
        }
        y += body * paraGapK;
      }
      return y - body * paraGapK;
    }

    const maxBody = 2.6 * dpm;
    const minBody = st.minFont * dpm;
    let body = maxBody;
    let overflow = false;
    for (; body >= minBody; body -= 0.25) {
      if (layout(body, false) <= Hh - m) break;
    }
    if (body < minBody) { body = minBody; overflow = true; }
    if (measureOnly) return { bodyMm: body / dpm, overflow, pictoMm: ps / dpm, w: W, h: Hh };
    layout(body, true);

    // Noir et blanc
    const img = ctx.getImageData(0, 0, W, Hh);
    const bitmap = new Uint8Array(W * Hh);
    const thr = st.threshold || 170;
    for (let i = 0; i < W * Hh; i++) {
      const r = img.data[i * 4], g = img.data[i * 4 + 1], b = img.data[i * 4 + 2];
      const gray = r * 0.3 + g * 0.59 + b * 0.11;
      const on = gray < thr;
      bitmap[i] = on ? 1 : 0;
      const v = on ? 0 : 255;
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return { canvas, bitmap, w: W, h: Hh, bodyMm: body / dpm, overflow, pictoMm: ps / dpm };
  }

  self.CLP = { H, P, PICTO_NAMES, parseSds, inferPictos, inferSignal, labelContent, render, drawPicto, phrase, selectStatements, shortChemList };
})();
