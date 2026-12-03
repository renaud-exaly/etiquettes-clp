/* Étiquettes CLP — étiquettes libres (prix pour les marchés, ou tout autre texte).
 * Une étiquette = des lignes de texte (taille, police, gras, italique, alignement), un cadre facultatif.
 * Dessin en noir et blanc, 8 points/mm, même format que les étiquettes CLP. */
(function () {
  'use strict';
  const DPM = 8;

  // Tailles de texte (mm, hauteur de la police). Une ligne trop large est réduite pour tenir.
  const SIZES = [
    [2, 'Très petit'], [3, 'Petit'], [4, 'Moyen'], [5.5, 'Grand'], [7.5, 'Très grand'], [10, 'Énorme'], [14, 'Géant'],
  ];
  // Polices du Mac (Chrome les trouve toutes) ; la suivante dans la liste sert si l'une manque.
  const FONTS = {
    avenir: ['Moderne (Avenir)', '"Avenir Next", Avenir, "Helvetica Neue", Arial, sans-serif'],
    helvetica: ['Classique (Helvetica)', '"Helvetica Neue", Helvetica, Arial, sans-serif'],
    narrow: ['Étroite (Arial Narrow)', '"Arial Narrow", "Helvetica Neue", Arial, sans-serif'],
    futura: ['Géométrique (Futura)', 'Futura, "Avenir Next", Arial, sans-serif'],
    georgia: ['Élégante (Georgia)', 'Georgia, "Times New Roman", serif'],
    didot: ['Chic (Didot)', 'Didot, "Bodoni 72", Georgia, serif'],
    script: ['Manuscrite (Snell Roundhand)', '"Snell Roundhand", "Apple Chancery", cursive'],
    chalk: ['Ardoise (Chalkboard)', '"Chalkboard SE", Noteworthy, "Comic Sans MS", cursive'],
  };
  const ALIGNS = { center: 'Centré', left: 'À gauche', right: 'À droite' };
  const FRAMES = { none: 'Aucun', line: 'Trait fin', thick: 'Trait épais', double: 'Double trait', round: 'Arrondi' };
  const VALIGNS = { middle: 'Au milieu', top: 'En haut', spread: 'Répartie sur toute la hauteur' };

  const FRAME_INSET = 1.2 * DPM; // distance entre le bord de l'étiquette et le cadre
  const FRAME_DEPTH = { none: 0, line: 2, thick: 5, double: 8, round: 3 }; // épaisseur du cadre (points)

  function fontOf(l, px) {
    const f = (FONTS[l.font] || FONTS.avenir)[1];
    return `${l.italic ? 'italic ' : ''}${l.bold ? 'bold ' : ''}${px.toFixed(2)}px ${f}`;
  }

  // Un nombre reste collé à son unité (« 180 g », « 12,00 € ») : espace insécable.
  const NBSP = ' ';
  function words(text) {
    return text.replace(/[^\S ]+/g, ' ').trim()
      .replace(/(\d) (g|kg|ml|cl|l|cm|mm|€|%|pcs?|x)(?=$| )/gi, `$1${NBSP}$2`)
      .replace(/(€|x) (\d)/gi, `$1${NBSP}$2`)
      .split(' ').filter(Boolean);
  }
  // Largeur réellement encrée (les polices manuscrites débordent de leur largeur nominale).
  function wid(ctx, t) {
    const m = ctx.measureText(t);
    return Math.max(m.width, m.actualBoundingBoxLeft + m.actualBoundingBoxRight);
  }
  function greedy(ctx, ws, maxW) {
    const out = [];
    let line = '';
    for (const w of ws) {
      const cand = line ? line + ' ' + w : w;
      if (!line || wid(ctx, cand) <= maxW) line = cand;
      else { out.push(line); line = w; }
    }
    if (line) out.push(line);
    return out;
  }
  // Même nombre de lignes, mais de longueurs aussi égales que possible.
  function balanced(ctx, ws, maxW, L) {
    const n = ws.length;
    const memo = new Map();
    const W = (a, b) => { const key = a * 1000 + b; if (!memo.has(key)) memo.set(key, wid(ctx, ws.slice(a, b).join(' '))); return memo.get(key); };
    const dp = Array.from({ length: L + 1 }, () => Array(n + 1).fill(Infinity));
    const from = Array.from({ length: L + 1 }, () => Array(n + 1).fill(-1));
    dp[0][0] = 0;
    for (let j = 1; j <= L; j++) {
      for (let i = j; i <= n; i++) {
        for (let a = j - 1; a < i; a++) {
          if (dp[j - 1][a] === Infinity) continue;
          const w = W(a, i);
          if (w > maxW) continue;
          const c = dp[j - 1][a] + w * w;
          if (c < dp[j][i]) { dp[j][i] = c; from[j][i] = a; }
        }
      }
    }
    if (dp[L][n] === Infinity) return null;
    const out = [];
    for (let j = L, i = n; j > 0; j--) { const a = from[j][i]; out.unshift(ws.slice(a, i).join(' ')); i = a; }
    return out;
  }

  // Lignes à dessiner, à l'échelle k.
  // Une ligne un peu trop longue est légèrement réduite pour rester sur une seule ligne ;
  // sinon elle passe sur plusieurs lignes de longueurs égales. Un mot trop large réduit sa ligne.
  function rowsAt(ctx, lines, k, maxW) {
    const rows = [];
    let shrunk = false;
    lines.forEach((l, g) => {
      let px = (+l.size || 4) * DPM * k;
      ctx.font = fontOf(l, px);
      const ws = words(l.text);
      const widest = Math.max(...ws.map((w) => wid(ctx, w)));
      const whole = wid(ctx, ws.join(' '));
      let fit = Math.min(1, maxW / widest);
      if (whole > maxW && whole * 0.85 <= maxW) fit = maxW / whole;
      if (fit < 1) { px *= fit * 0.99; ctx.font = fontOf(l, px); shrunk = true; }
      let parts = greedy(ctx, ws, maxW);
      if (parts.length > 1) parts = balanced(ctx, ws, maxW, parts.length) || parts;
      for (const t of parts) {
        const m = ctx.measureText(t);
        rows.push({
          t, l, g, px, font: ctx.font,
          asc: m.actualBoundingBoxAscent, desc: m.actualBoundingBoxDescent,
          left: m.actualBoundingBoxLeft, right: m.actualBoundingBoxRight,
        });
      }
    });
    return { rows, shrunk };
  }

  // Lignes de base, en partant de 0. Dans une même ligne de texte : interligne normal.
  // Entre deux lignes de texte : un espace fixe, plus `extra` (texte réparti sur la hauteur).
  function baselines(rows, gap, extra) {
    let b = 0;
    return rows.map((r, i) => {
      if (i > 0) {
        const p = rows[i - 1];
        b += r.g === p.g ? r.px * 1.15 : p.px * 0.26 + gap + r.px * 0.76 + extra;
      }
      return b;
    });
  }

  function inkBox(rows, bs) {
    let top = Infinity, bottom = -Infinity;
    rows.forEach((r, i) => { top = Math.min(top, bs[i] - r.asc); bottom = Math.max(bottom, bs[i] + r.desc); });
    return { top, bottom, h: bottom - top };
  }

  function drawFrame(ctx, kind, W, H) {
    const rect = (inset, lw, r) => {
      const o = inset + lw / 2;
      ctx.lineWidth = lw;
      ctx.beginPath();
      if (r && ctx.roundRect) ctx.roundRect(o, o, W - 2 * o, H - 2 * o, r);
      else ctx.rect(o, o, W - 2 * o, H - 2 * o);
      ctx.stroke();
    };
    ctx.strokeStyle = '#000';
    if (kind === 'line') rect(FRAME_INSET, 2, 0);
    else if (kind === 'thick') rect(FRAME_INSET, 5, 0);
    else if (kind === 'double') { rect(FRAME_INSET, 3, 0); rect(FRAME_INSET + 6, 2, 0); }
    else if (kind === 'round') rect(FRAME_INSET, 3, 3 * DPM);
  }

  /**
   * Dessine une étiquette libre.
   * label : { lines: [{ text, size, font, bold, italic, align }], frame, valign }
   * st : { width, length, threshold }
   * Retourne { canvas, bitmap, w, h, scale, reduced, empty }.
   */
  function render(label, st) {
    const W = Math.round(st.width * DPM);
    const H = Math.round(st.length * DPM);
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#000';
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';

    const frame = FRAMES[label.frame] ? label.frame : 'none';
    drawFrame(ctx, frame, W, H);
    const m = frame === 'none' ? 1.2 * DPM : FRAME_INSET + FRAME_DEPTH[frame] + (frame === 'round' ? 1.4 : 1) * DPM;
    const maxW = W - 2 * m;
    const availH = H - 2 * m;
    const lines = (label.lines || []).filter((l) => (l.text || '').trim());

    let scale = 1, reduced = false;
    if (lines.length) {
      let fit;
      for (let k = 1; ; k -= 0.02) {
        fit = rowsAt(ctx, lines, k, maxW);
        fit.bs = baselines(fit.rows, 0.9 * DPM * k, 0);
        fit.box = inkBox(fit.rows, fit.bs);
        scale = k;
        if (fit.box.h <= availH || k <= 0.2) break;
      }
      reduced = scale < 0.999 || fit.shrunk;
      const groups = lines.length;
      let bs = fit.bs;
      let box = fit.box;
      let off;
      if (label.valign === 'spread' && groups > 1 && box.h < availH) {
        bs = baselines(fit.rows, 0.9 * DPM * scale, (availH - box.h) / (groups - 1));
        box = inkBox(fit.rows, bs);
        off = m - box.top;
      } else if (label.valign === 'top') off = m - box.top;
      else off = m + (availH - box.h) / 2 - box.top;
      // Alignement sur l'encre réelle (lettres manuscrites comprises), le texte étant dessiné depuis la gauche.
      fit.rows.forEach((r, i) => {
        ctx.font = r.font;
        const al = ALIGNS[r.l.align] ? r.l.align : 'center';
        const x = al === 'left' ? m + r.left : al === 'right' ? W - m - r.right : W / 2 - (r.right - r.left) / 2;
        ctx.fillText(r.t, x, bs[i] + off);
      });
    }

    // Noir et blanc
    const img = ctx.getImageData(0, 0, W, H);
    const bitmap = new Uint8Array(W * H);
    const thr = st.threshold || 170;
    for (let i = 0; i < W * H; i++) {
      const gray = img.data[i * 4] * 0.3 + img.data[i * 4 + 1] * 0.59 + img.data[i * 4 + 2] * 0.11;
      const on = gray < thr;
      bitmap[i] = on ? 1 : 0;
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = on ? 0 : 255;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return { canvas, bitmap, w: W, h: H, scale, reduced, empty: !lines.length };
  }

  self.Libre = { render, SIZES, FONTS, ALIGNS, FRAMES, VALIGNS };
})();
