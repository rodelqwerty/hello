/* Alondra strip renderer.
   Every template is drawn on a canvas in a 200 x 600 design space (a 2 x 6 in strip),
   copied from "15 Photo Booth Strip Templates.html". Scale it up for export. */
(function (root) {
  'use strict';
  var W = 200, H = 600;

  var SERIF = 'Georgia,"Times New Roman","Liberation Serif",serif';
  var SANS = 'system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo","Noto Sans CJK KR",Arial,sans-serif';
  var MONO = '"Courier New",Courier,"Liberation Mono",monospace';
  var HAND = '"Comic Sans MS","Comic Neue","Segoe Print","Chalkboard SE","Bradley Hand",cursive';
  var ROUND = '"Arial Rounded MT Bold","Comic Sans MS","Segoe Print","Chalkboard SE",cursive';
  var FONT_PICK = { serif: SERIF, hand: HAND, mono: MONO };

  /* ---------- small helpers ---------- */
  function rr(c, x, y, w, h, r) {
    r = Math.max(0, Math.min(r || 0, w / 2, h / 2));
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function setLS(ctx, px) { if ('letterSpacing' in ctx) ctx.letterSpacing = px + 'px'; }
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function mix(a, b, t) {
    var pa = [1, 3, 5].map(function (i) { return parseInt(a.substr(i, 2), 16); });
    var pb = [1, 3, 5].map(function (i) { return parseInt(b.substr(i, 2), 16); });
    return 'rgb(' + pa.map(function (v, i) { return Math.round(v + (pb[i] - v) * t); }).join(',') + ')';
  }

  /* ---------- text: wrap, shrink to fit, record hit boxes ---------- */
  function breakWord(ctx, word, maxW) {
    var out = [], chunk = '';
    Array.from(word).forEach(function (ch) {
      if (chunk && ctx.measureText(chunk + ch).width > maxW) { out.push(chunk); chunk = ch; } else chunk += ch;
    });
    out.push(chunk);
    return out;
  }
  function wrapLines(ctx, str, maxW) {
    var out = [];
    String(str).split('\n').forEach(function (para) {
      var words = para.split(/\s+/).filter(Boolean);
      if (!words.length) { out.push(''); return; }
      var line = '';
      words.forEach(function (word) {
        var test = line ? line + ' ' + word : word;
        if (ctx.measureText(test).width <= maxW) { line = test; return; }
        if (line) out.push(line);
        if (ctx.measureText(word).width > maxW) {
          var parts = breakWord(ctx, word, maxW);
          line = parts.pop();
          parts.forEach(function (p) { out.push(p); });
        } else line = word;
      });
      out.push(line);
    });
    return out;
  }
  /* o: x,y,w,h box; size,min,lh,ls(em),weight,style,fam,color,align,valign,alpha,stroke,wordStyle */
  function text(c, id, o) {
    var ctx = c.ctx, str = c.val(id);
    if (str == null) str = '';
    if (c.hits && !c.thumb) { var hb = o.hit || o; c.hits.push({ id: id, x: hb.x, y: hb.y, w: hb.w, h: hb.h }); }
    if (!String(str).trim()) return;
    var fam = (c.font !== 'default' && !o.keep) ? FONT_PICK[c.font] : (o.fam || SANS);
    var size = o.size, min = o.min || 5, lh = o.lh || 1.2, ls = (o.ls || 0), lines;
    ctx.save();
    for (;;) {
      ctx.font = (o.style || 'normal') + ' ' + (o.weight || 400) + ' ' + size + 'px ' + fam;
      setLS(ctx, ls * size);
      lines = wrapLines(ctx, str, o.w);
      if (lines.length * size * lh <= o.h + 0.01 || size <= min) break;
      size -= 0.5;
    }
    ctx.fillStyle = o.color || '#000';
    ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
    ctx.textBaseline = 'middle';
    var total = lines.length * size * lh;
    var top = o.valign === 'top' ? o.y : o.y + (o.h - total) / 2;
    var align = o.align || 'center';
    lines.forEach(function (line, i) {
      var y = top + (i + 0.5) * size * lh;
      if (o.wordStyle) {
        var words = line.split(' '), widths = [], sum = 0;
        words.forEach(function (w) {
          var st = o.wordStyle(w) || {};
          ctx.font = (st.style || o.style || 'normal') + ' ' + (st.weight || o.weight || 400) + ' ' + size + 'px ' + fam;
          var wd = ctx.measureText(w).width; widths.push(wd); sum += wd;
        });
        ctx.font = (o.style || 'normal') + ' ' + (o.weight || 400) + ' ' + size + 'px ' + fam;
        var sp = ctx.measureText(' ').width; sum += sp * (words.length - 1);
        var x = align === 'left' ? o.x : align === 'right' ? o.x + o.w - sum : o.x + (o.w - sum) / 2;
        ctx.textAlign = 'left';
        words.forEach(function (w, k) {
          var st = o.wordStyle(w) || {};
          ctx.font = (st.style || o.style || 'normal') + ' ' + (st.weight || o.weight || 400) + ' ' + size + 'px ' + fam;
          ctx.globalAlpha = st.alpha == null ? (o.alpha == null ? 1 : o.alpha) : st.alpha;
          ctx.fillText(w, x, y);
          x += widths[k] + sp;
        });
      } else {
        ctx.textAlign = align;
        var tx = align === 'left' ? o.x : align === 'right' ? o.x + o.w : o.x + o.w / 2 + (ls * size) / 2;
        if (o.stroke) {
          ctx.lineJoin = 'round'; ctx.strokeStyle = o.stroke.color; ctx.lineWidth = o.stroke.width;
          ctx.strokeText(line, tx, y);
        }
        ctx.fillText(line, tx, y);
      }
    });
    ctx.restore();
  }

  /* ---------- vector decorations ---------- */
  function fillP(ctx, d, color) { ctx.fillStyle = color; ctx.fill(new Path2D(d)); }
  function drawStrawberry(ctx, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 46, s / 46);
    fillP(ctx, 'M23 42C10 34 4 24 6 15c2-7 12-8 17-3 5-5 15-4 17 3 2 9-4 19-17 27z', '#e0262e');
    fillP(ctx, 'M13 11c5-7 13-7 20 0-5 1-6 4-10 1-4 3-7 1-10-1z', '#4caf3d');
    ctx.fillStyle = '#ffd9a0';
    [[16, 22], [24, 26], [31, 20], [20, 32], [29, 31]].forEach(function (p) { ctx.beginPath(); ctx.ellipse(p[0], p[1], 1.4, 2, 0, 0, 6.3); ctx.fill(); });
    ctx.restore();
  }
  function drawBow(ctx, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 54, s / 54);
    fillP(ctx, 'M26 20C14 2 1 7 4 20c2 12 14 10 22 0z', '#cc4a52');
    fillP(ctx, 'M28 20C40 2 53 7 50 20c-2 12-14 10-22 0z', '#cc4a52');
    fillP(ctx, 'M25 23L12 40l11-5 4-11z', '#b83c44');
    fillP(ctx, 'M29 23l13 17-11-5-4-11z', '#b83c44');
    ctx.fillStyle = '#a8323a'; ctx.beginPath(); ctx.arc(27, 20, 5, 0, 6.3); ctx.fill();
    ctx.restore();
  }
  function drawCherries(ctx, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 42, s / 42);
    ctx.strokeStyle = '#4b6b2a'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    ctx.stroke(new Path2D('M12 28C14 16 20 8 27 4M26 30C28 18 27 10 27 4'));
    fillP(ctx, 'M27 4c6-4 12-2 14 2-6 2-11 2-14-2z', '#4a7a2e');
    ctx.fillStyle = '#d9283f';
    ctx.beginPath(); ctx.arc(12, 35, 8, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.arc(27, 37, 8, 0, 6.3); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.arc(9, 32, 1.8, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.arc(24, 34, 1.8, 0, 6.3); ctx.fill();
    ctx.restore();
  }
  function dotRing(ctx, x, y, w, h, inset, dr, spacing, color) {
    var x0 = x + inset, y0 = y + inset, x1 = x + w - inset, y1 = y + h - inset;
    ctx.fillStyle = color;
    function side(ax, ay, bx, by) {
      var len = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(len / spacing));
      for (var i = 0; i < n; i++) {
        var t = i / n; ctx.beginPath(); ctx.arc(ax + (bx - ax) * t, ay + (by - ay) * t, dr, 0, 6.2832); ctx.fill();
      }
    }
    side(x0, y0, x1, y0); side(x1, y0, x1, y1); side(x1, y1, x0, y1); side(x0, y1, x0, y0);
  }
  function qr(ctx, x, y, s, seed, color) {
    var N = 9, m = s / N, r = rng(hash(seed));
    ctx.fillStyle = color;
    for (var i = 0; i < N; i++) for (var j = 0; j < N; j++) {
      var finder = (i < 3 && j < 3) || (i > 5 && j < 3) || (i < 3 && j > 5);
      if (finder) {
        var ci = i > 5 ? i - 6 : i, cj = j > 5 ? j - 6 : j;
        if (ci === 1 && cj === 1) continue;
        ctx.fillRect(x + i * m, y + j * m, m + .2, m + .2);
      } else if (r() > 0.5) ctx.fillRect(x + i * m, y + j * m, m + .2, m + .2);
    }
  }
  function barcode(ctx, x, y, w, h, seed, color) {
    var r = rng(hash(seed)), px = x;
    ctx.fillStyle = color;
    while (px < x + w - 1) {
      var bw = 1 + Math.floor(r() * 3) * 0.9, gap = 0.8 + Math.floor(r() * 3) * 0.9;
      if (px + bw > x + w) break;
      ctx.fillRect(px, y, bw, h); px += bw + gap;
    }
  }
  function playerIcon(ctx, kind, cx, cy) {
    ctx.save(); ctx.translate(cx, cy); ctx.strokeStyle = '#fff'; ctx.fillStyle = '#fff';
    ctx.lineWidth = 1.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (kind === 'pause') { ctx.fillRect(-4, -5.5, 3, 11); ctx.fillRect(1, -5.5, 3, 11); }
    if (kind === 'prev') { ctx.fillRect(-6, -5.5, 1.8, 11); ctx.beginPath(); ctx.moveTo(6, -5.5); ctx.lineTo(-3, 0); ctx.lineTo(6, 5.5); ctx.closePath(); ctx.fill(); }
    if (kind === 'next') { ctx.fillRect(4.2, -5.5, 1.8, 11); ctx.beginPath(); ctx.moveTo(-6, -5.5); ctx.lineTo(3, 0); ctx.lineTo(-6, 5.5); ctx.closePath(); ctx.fill(); }
    if (kind === 'shuffle') {
      ctx.beginPath(); ctx.moveTo(-7, -4); ctx.lineTo(-3, -4); ctx.lineTo(3, 4); ctx.lineTo(6, 4);
      ctx.moveTo(-7, 4); ctx.lineTo(-3, 4); ctx.lineTo(3, -4); ctx.lineTo(6, -4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(4, -6.5); ctx.lineTo(7, -4); ctx.lineTo(4, -1.5); ctx.moveTo(4, 1.5); ctx.lineTo(7, 4); ctx.lineTo(4, 6.5); ctx.stroke();
    }
    if (kind === 'repeat') {
      ctx.beginPath(); ctx.arc(0, 0, 5.5, -0.5, 4.2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(3.5, -7); ctx.lineTo(6, -4.4); ctx.lineTo(2.5, -3.2); ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------- backgrounds ---------- */
  function bgSolid(color) { return function (ctx) { ctx.fillStyle = color; ctx.fillRect(0, 0, W, H); }; }
  function sprockets(color) {
    return function (ctx) {
      ctx.fillStyle = color; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff';
      for (var y = 6; y + 11 <= H - 6 + 0.1; y += 22) { ctx.fillRect(9, y, 11, 11); ctx.fillRect(W - 20, y, 11, 11); }
    };
  }
  function bgPlaid(ctx) {
    ctx.fillStyle = '#8f1d27'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,.094)';
    for (var y = 0; y < H; y += 16) ctx.fillRect(0, y, W, 8);
    ctx.fillStyle = 'rgba(0,0,0,.2)';
    for (var x = 0; x < W; x += 16) ctx.fillRect(x, 0, 8, H);
  }
  function bgStripes(ctx) {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#cfe7f5';
    for (var x = 0; x < W; x += 24) ctx.fillRect(x, 0, 12, H);
  }
  var G = W / 12; /* one gingham check: 16.67 units, 12 x 36 checks, same size both ways */
  function bgGingham(ctx) {
    var base = '#fdf3e2', red = '#e0303a', mid = mix(base, red, 0.5), cross = mix(base, red, 0.78);
    for (var j = 0; j < 36; j++) for (var i = 0; i < 12; i++) {
      var v = i % 2 === 0, h = j % 2 === 0;
      ctx.fillStyle = v && h ? cross : (v || h) ? mid : base;
      ctx.fillRect(i * G, j * G, G + 0.4, G + 0.4);
    }
  }

  /* ---------- templates ---------- */
  function f(id, label, def, multi) { return { id: id, label: label, def: def, multi: !!multi }; }
  function ink(color) { return { color: color }; }

  var TEMPLATES = [
    { id: 'filmWedding', name: 'Film wedding', n: 3, bw: true, pad: [14, 30, 14, 30], gap: 8, headH: 0, footH: 190,
      fields: [f('a', 'Top line', 'THE WEDDING OF'), f('b', 'Names', 'SAM & RICHARD'), f('c', 'Message', 'THANK YOU FOR CELEBRATING WITH US', true), f('d', 'Date', '02.14.2027')],
      bg: sprockets('#0b0b0b'),
      frame: function (c, r) { return { inner: r, radius: 2 }; },
      foot: function (c) {
        var o = c.L.foot, base = { x: o.x, w: o.w, color: '#fff', fam: SANS };
        text(c, 'a', Object.assign({ y: o.y + 8, h: 14, size: 11, min: 6, ls: .2 }, base));
        text(c, 'b', Object.assign({ y: o.y + 26, h: 52, size: 20, min: 9, ls: .14, weight: 600, lh: 1.3 }, base));
        text(c, 'c', Object.assign({ y: o.y + 82, h: 38, size: 11, min: 6, ls: .2, lh: 1.7 }, base));
        text(c, 'd', Object.assign({ y: o.y + 124, h: 16, size: 11, min: 6, ls: .2 }, base));
      } },
    { id: 'filmNames', name: 'Film names and date', n: 3, bw: true, pad: [14, 30, 14, 30], gap: 8, headH: 0, footH: 62,
      fields: [f('a', 'Names', 'KATIE & AARON'), f('b', 'Date', '09.04.2025')],
      bg: sprockets('#141414'),
      frame: function (c, r) { return { inner: r, radius: 2 }; },
      foot: function (c) {
        var o = c.L.foot, base = { x: o.x, w: o.w, color: '#fff', fam: MONO, size: 13, min: 6, ls: .16 };
        text(c, 'a', Object.assign({ y: o.y + 6, h: 22 }, base));
        text(c, 'b', Object.assign({ y: o.y + 30, h: 22 }, base));
      } },
    doodle('doodleWhite', 'Doodle memory, white', '#fff', '#111', '#111'),
    doodle('doodleBlack', 'Doodle memory, black', '#101010', '#fff', '#fff'),
    { id: 'redPlaid', name: 'Red plaid stamps', n: 3, pad: [14, 14, 14, 14], gap: 8, headH: 44, footH: 19,
      fields: [f('a', 'Header line 1', 'Capturing'), f('b', 'Header line 2', 'GOOD MOMENTS'), f('c', 'Footer', '♥ ♥')],
      bg: bgPlaid,
      frame: function (c, r) {
        return { inner: r, radius: 3, post: function () { dotRing(c.ctx, r.x, r.y, r.w, r.h, 3.5, 2.8, 10, '#f7ecd9'); } };
      },
      head: function (c) {
        var o = c.L.head, base = { x: o.x, w: o.w, color: '#f7ecd9', fam: SERIF, style: 'italic', size: 20, min: 9, lh: 1.1 };
        text(c, 'a', Object.assign({ y: o.y, h: 22 }, base));
        text(c, 'b', Object.assign({ y: o.y + 22, h: 22 }, base));
      },
      foot: function (c) {
        var o = c.L.foot;
        text(c, 'c', { x: o.x, y: o.y, w: o.w, h: o.h, size: 16, min: 8, ls: .3, color: '#f7ecd9', fam: SERIF, keep: false });
      } },
    { id: 'lovelyMoments', name: 'Lovely moments', n: 3, pad: [14, 14, 14, 14], gap: 8, headH: 37, footH: 20,
      fields: [f('a', 'Small title', 'Lovely'), f('b', 'Big title', 'MOMENTS'), f('c', 'Footer', '♥♥♥♥')],
      bg: bgSolid('#ece4d9'),
      frame: function (c, r) {
        return { inner: r, radius: 14, post: function () { c.ctx.strokeStyle = '#a3202c'; c.ctx.lineWidth = 2; rr(c.ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 13); c.ctx.stroke(); } };
      },
      head: function (c) {
        var o = c.L.head;
        text(c, 'a', { x: o.x, w: o.w, y: o.y, h: 16, size: 14, min: 7, style: 'italic', color: '#a3202c', fam: SERIF });
        text(c, 'b', { x: o.x, w: o.w, y: o.y + 16, h: 21, size: 20, min: 9, weight: 700, ls: .04, color: '#a3202c', fam: SERIF });
      },
      foot: function (c) {
        var o = c.L.foot;
        text(c, 'c', { x: o.x, y: o.y, w: o.w, h: o.h, size: 14, min: 7, ls: .4, color: '#a3202c', fam: SERIF });
      } },
    { id: 'littleFrames', name: 'Little frames', n: 4, pad: [14, 14, 14, 14], gap: 8, headH: 0, footH: 39,
      fields: [f('a', 'Footer', 'memories in little frames', true)],
      bg: bgSolid('#8e1f26'),
      frame: function (c, r) {
        return { inner: { x: r.x + 5, y: r.y + 5, w: r.w - 10, h: r.h - 10 }, radius: 1, pre: function () { c.ctx.fillStyle = '#f4e6d4'; rr(c.ctx, r.x, r.y, r.w, r.h, 3); c.ctx.fill(); } };
      },
      foot: function (c) {
        var o = c.L.foot;
        text(c, 'a', { x: o.x, y: o.y, w: o.w, h: o.h, size: 15, min: 7, style: 'italic', lh: 1.15, color: '#f4e6d4', fam: SERIF });
      } },
    { id: 'stampDuo', name: 'Stamp duo', n: 2, pad: [14, 14, 14, 14], gap: 8, headH: 0, footH: 44,
      fields: [f('a', 'Footer', 'a moment worth remembering', true)],
      bg: bgSolid('#efe7dc'),
      frame: function (c, r) {
        return { inner: { x: r.x + 12, y: r.y + 12, w: r.w - 24, h: r.h - 24 }, radius: 1, pre: function () { dotRing(c.ctx, r.x, r.y, r.w, r.h, 6, 5.2, 16.5, '#a3202c'); } };
      },
      foot: function (c) {
        var o = c.L.foot;
        text(c, 'a', { x: o.x, y: o.y, w: o.w, h: o.h, size: 18, min: 8, style: 'italic', lh: 1.1, color: '#a3202c', fam: SERIF });
      } },
    { id: 'forever', name: 'You and me forever', n: 2, bw: true, pad: [16, 16, 16, 16], gap: 4, headH: 0, footH: 91,
      fields: [f('a', 'Big text', 'YOU and ME FOREVER', true), f('b', 'Small text', '2027')],
      bg: bgSolid('#850d12'),
      frame: function (c, r) { return { inner: r, radius: 0 }; },
      foot: function (c) {
        var o = c.L.foot;
        text(c, 'a', { x: o.x, w: o.w, y: o.y + 10, h: 58, size: 24, min: 9, lh: 1.05, style: 'italic', weight: 600, color: '#f6e7dc', fam: SERIF,
          wordStyle: function (w) { return w.toLowerCase() === 'and' ? { weight: 300, alpha: .72 } : null; } });
        text(c, 'b', { x: o.x, w: o.w, y: o.y + 72, h: 14, size: 10, min: 6, ls: .2, color: '#f6e7dc', fam: SERIF });
      } },
    { id: 'musicPlayer', name: 'Music player', n: 3, bw: true, pad: [10, 10, 10, 10], gap: 4, headH: 0, footH: 88,
      fields: [f('a', 'Song', 'About You'), f('b', 'Artist', 'The 1975')],
      bg: bgSolid('#2a2a2a'),
      frame: function (c, r) { return { inner: r, radius: 0 }; },
      foot: function (c) {
        var o = c.L.foot, x = o.x + 4, w = o.w - 8, ctx = c.ctx;
        text(c, 'a', { x: x, w: w, y: o.y + 6, h: 15, size: 12, min: 6, weight: 700, align: 'left', color: '#fff', fam: SANS });
        text(c, 'b', { x: x, w: w, y: o.y + 22, h: 15, size: 12, min: 6, align: 'left', color: '#fff', fam: SANS });
        ctx.fillStyle = '#777'; ctx.fillRect(x, o.y + 46, w, 3);
        ctx.fillStyle = '#fff'; ctx.fillRect(x, o.y + 46, w * 0.38, 3);
        ['shuffle', 'prev', 'pause', 'next', 'repeat'].forEach(function (k, i) { playerIcon(ctx, k, x + w * (i + .5) / 5, o.y + 69); });
      } },
    { id: 'gingham', name: 'Strawberry gingham', n: 3, headH: 0, footH: 100,
      layout: function () {
        var sx = 2 * G, sw = 8 * G, sh = 9 * G, slots = [];
        for (var i = 0; i < 3; i++) slots.push({ x: sx, y: G + i * (sh + G), w: sw, h: sh });
        return { slots: slots, head: null, foot: { x: sx, y: 500, w: sw, h: 100 } };
      },
      fields: [f('a', 'Script text', 'Sweet')],
      bg: bgGingham,
      frame: function (c, r) {
        return { inner: r, radius: 0, pre: function () { c.ctx.fillStyle = '#fff'; c.ctx.fillRect(r.x, r.y, r.w, r.h); } };
      },
      foot: function (c) {
        var o = c.L.foot, ctx = c.ctx;
        ctx.save(); ctx.translate(o.x + o.w / 2 + 6, o.y + 52); ctx.rotate(-6 * Math.PI / 180);
        text(c, 'a', { x: -o.w / 2 - 14, y: -28, w: o.w + 28, h: 56, size: 36, min: 10, weight: 900, style: 'italic', color: '#d62a36', fam: ROUND,
          stroke: { color: '#f6b0b4', width: 6 }, hit: { x: o.x + 10, y: o.y + 30, w: o.w - 20, h: 44 } });
        ctx.restore();
      },
      over: function (c) {
        var s = c.L.slots, ctx = c.ctx;
        drawStrawberry(ctx, 4, 0, 48);
        drawBow(ctx, 2, (s[1].y + s[1].h + s[2].y) / 2 - 20, 54);
        drawCherries(ctx, s[2].x + s[2].w - 32, s[2].y + s[2].h - 30, 44);
      } },
    { id: 'blueStripes', name: 'Blue stripes', n: 3, pad: [14, 14, 14, 14], gap: 8, headH: 0, footH: 46,
      fields: [f('a', 'Footer', '사랑해요')],
      bg: bgStripes,
      frame: function (c, r) {
        return { inner: { x: r.x + 5, y: r.y + 5, w: r.w - 10, h: r.h - 10 }, radius: 4, pre: function () { c.ctx.fillStyle = '#fff'; rr(c.ctx, r.x, r.y, r.w, r.h, 8); c.ctx.fill(); } };
      },
      foot: function (c) {
        var o = c.L.foot, ctx = c.ctx;
        text(c, 'a', { x: o.x, w: o.w, y: o.y, h: 28, size: 20, min: 8, weight: 700, color: '#6c58b8', fam: SANS });
        ctx.save(); ctx.strokeStyle = '#6c58b8'; ctx.lineWidth = 1.6;
        var n = Math.floor(o.w / 12), x0 = o.x + (o.w - n * 12) / 2;
        for (var i = 0; i < n; i++) { ctx.beginPath(); ctx.arc(x0 + 6 + i * 12, o.y + 34, 5.2, 0, Math.PI); ctx.stroke(); }
        ctx.restore();
      } },
    { id: 'memoryReceipt', name: 'Memory receipt', n: 2, bw: true, pad: [12, 12, 12, 12], gap: 6, headH: 88, footH: 56,
      fields: [f('a', 'Title', 'THE MEMORY DEPT.'), f('b', 'Receipt number', 'Receipt No. MEM-00246'), f('c', 'Date', 'Date: 11.04.2026'), f('d', 'Item', 'Unforgettable smile $0.67'), f('e', 'Total', 'Total $0.77'), f('f', 'Thank you', 'THANK YOU!'), f('g', 'Note', 'No refunds on smiles. Keep this receipt.', true)],
      bg: bgSolid('#fff'),
      frame: function (c, r) { return { inner: r, radius: 2 }; },
      head: function (c) {
        var o = c.L.head, ctx = c.ctx, base = { x: o.x, w: o.w, align: 'left', color: '#111', fam: MONO, size: 10, min: 6 };
        text(c, 'a', { x: o.x, w: o.w, y: o.y, h: 22, size: 17, min: 8, weight: 700, align: 'left', color: '#111', fam: SANS });
        text(c, 'b', Object.assign({ y: o.y + 25, h: 12 }, base));
        text(c, 'c', Object.assign({ y: o.y + 37, h: 12 }, base));
        text(c, 'd', Object.assign({ y: o.y + 49, h: 12 }, base));
        text(c, 'e', Object.assign({ y: o.y + 61, h: 12 }, base));
        ctx.save(); ctx.setLineDash([2.5, 2]); ctx.strokeStyle = '#111'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(o.x, o.y + 80); ctx.lineTo(o.x + o.w, o.y + 80); ctx.stroke(); ctx.restore();
      },
      foot: function (c) {
        var o = c.L.foot, qrW = 42;
        text(c, 'f', { x: o.x, w: o.w - qrW - 8, y: o.y + 2, h: 18, size: 15, min: 7, weight: 700, align: 'left', color: '#111', fam: SANS });
        text(c, 'g', { x: o.x, w: o.w - qrW - 8, y: o.y + 20, h: 34, size: 10, min: 6, lh: 1.35, align: 'left', valign: 'top', color: '#111', fam: MONO });
        qr(c.ctx, o.x + o.w - qrW, o.y + (o.h - qrW) / 2, qrW, c.val('b') + c.val('c'), '#111');
      } },
    { id: 'classicReceipt', name: 'Classic receipt', n: 3, bw: true, pad: [12, 12, 12, 12], gap: 8, headH: 67, footH: 76,
      fields: [f('a', 'Title', 'RECEIPT'), f('b', 'Subtitle', 'The Movie Night Project'), f('c', 'Date', '10/01/2027'), f('d', 'Line 1', '1 x phototrip ........ $35.00'), f('e', 'Line 2', 'Xtra Cute ............ $0.00'), f('f', 'Total line', 'Total ................ $35.00')],
      bg: bgSolid('#fff'),
      frame: function (c, r) { return { inner: r, radius: 28 }; },
      head: function (c) {
        var o = c.L.head, ctx = c.ctx;
        text(c, 'a', { x: o.x, w: o.w, y: o.y, h: 28, size: 22, min: 9, weight: 700, color: '#111', fam: SANS, ls: .02 });
        text(c, 'b', { x: o.x, w: o.w, y: o.y + 30, h: 13, size: 10, min: 6, color: '#111', fam: MONO });
        text(c, 'c', { x: o.x, w: o.w, y: o.y + 43, h: 13, size: 10, min: 6, color: '#111', fam: MONO });
        ctx.save(); ctx.setLineDash([2.5, 2]); ctx.strokeStyle = '#111'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(o.x, o.y + 63); ctx.lineTo(o.x + o.w, o.y + 63); ctx.stroke(); ctx.restore();
      },
      foot: function (c) {
        var o = c.L.foot, ctx = c.ctx, base = { x: o.x, w: o.w, h: 12, size: 10, min: 5, align: 'left', color: '#111', fam: MONO, keep: false };
        ctx.save(); ctx.setLineDash([2.5, 2]); ctx.strokeStyle = '#111'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(o.x, o.y + 1); ctx.lineTo(o.x + o.w, o.y + 1); ctx.stroke(); ctx.restore();
        text(c, 'd', Object.assign({ y: o.y + 5 }, base));
        text(c, 'e', Object.assign({ y: o.y + 18 }, base));
        text(c, 'f', Object.assign({ y: o.y + 31 }, base));
        barcode(ctx, o.x, o.y + 48, o.w, 24, c.val('f') + c.val('a'), '#111');
      } },
    { id: 'bridesmaid', name: 'Bridesmaid proposal', n: 3, sepia: true, pad: [16, 16, 16, 16], gap: 8, headH: 0, footH: 57,
      fields: [f('a', 'Name', 'CLAIRE'), f('b', 'Question', 'WILL YOU BE MY BRIDESMAID?')],
      bg: bgSolid('#4b1521'),
      frame: function (c, r) { return { inner: r, radius: 2 }; },
      foot: function (c) {
        var o = c.L.foot;
        text(c, 'a', { x: o.x, w: o.w, y: o.y + 4, h: 32, size: 28, min: 10, weight: 300, ls: .06, color: '#f1e3d5', fam: SERIF });
        text(c, 'b', { x: o.x, w: o.w, y: o.y + 40, h: 12, size: 8, min: 5, ls: .14, color: '#f1e3d5', fam: SANS });
      } }
  ];

  function doodle(id, name, bg, line, ink) {
    return { id: id, name: name, n: 4, bw: true, pad: [14, 14, 14, 14], gap: 8, headH: 0, footH: 38,
      fields: [f('a', 'Footer', '✦ memory ✦')],
      bg: bgSolid(bg),
      frame: function (c, r) {
        return { inner: { x: r.x + 5, y: r.y + 5, w: r.w - 10, h: r.h - 10 }, radius: 3, pre: function () {
          var ctx = c.ctx; ctx.save(); ctx.strokeStyle = line; ctx.lineWidth = 2; ctx.setLineDash([5, 3]); ctx.lineCap = 'round';
          rr(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 6); ctx.stroke(); ctx.restore();
        } };
      },
      foot: function (c) {
        var o = c.L.foot;
        text(c, 'a', { x: o.x, y: o.y, w: o.w, h: o.h, size: 22, min: 9, style: 'italic', weight: 400, ls: .1, color: ink, fam: HAND });
      } };
  }

  function byId(id) { return TEMPLATES.filter(function (t) { return t.id === id; })[0] || TEMPLATES[0]; }

  function layoutOf(T) {
    if (T.layout) return T.layout();
    var pt = T.pad[0], pr = T.pad[1], pb = T.pad[2], pl = T.pad[3], w = W - pl - pr;
    var top = pt + T.headH + (T.headH ? 8 : 0);
    var footTop = H - pb - T.footH;
    var bottom = footTop - (T.footH ? 8 : 0);
    var sh = (bottom - top - T.gap * (T.n - 1)) / T.n, slots = [];
    for (var i = 0; i < T.n; i++) slots.push({ x: pl, y: top + i * (sh + T.gap), w: w, h: sh });
    return { slots: slots, head: T.headH ? { x: pl, y: pt, w: w, h: T.headH } : null, foot: { x: pl, y: footTop, w: w, h: T.footH } };
  }

  /* ---------- photos ---------- */
  function focusOf(src) { return src.focus || { x: .5, y: .45 }; }
  function coverRect(src, w, h) {
    var iw = src.width, ih = src.height, s = Math.max(w / iw, h / ih), sw = w / s, sh = h / s, f = focusOf(src);
    return { s: s, sw: sw, sh: sh, sx: Math.min(iw - sw, Math.max(0, f.x * iw - sw / 2)), sy: Math.min(ih - sh, Math.max(0, f.y * ih - sh / 2)) };
  }
  function drawCover(ctx, src, x, y, w, h) {
    if (!src || !src.width || !src.height) return;
    var r = coverRect(src, w, h);
    ctx.drawImage(src, r.sx, r.sy, r.sw, r.sh, x, y, w, h);
  }
  function effects(ctx, x, y, w, h, env, seed, thumb) {
    var a = env.adj, look = env.look;
    function wash(amount, pos, neg) {
      if (!amount) return;
      ctx.globalAlpha = Math.min(.25, Math.abs(amount) / 180); ctx.fillStyle = amount > 0 ? pos : neg;
      ctx.fillRect(x, y, w, h); ctx.globalAlpha = 1;
    }
    wash(a.temperature + look.temperature, '#ff9b50', '#72bde8');
    wash(a.tint + look.tint, '#ec66a7', '#68bd91');
    var fade = Math.min(75, a.fade + look.fade);
    if (fade) { ctx.globalAlpha = fade / 250; ctx.fillStyle = '#fff'; ctx.fillRect(x, y, w, h); ctx.globalAlpha = 1; }
    var vig = Math.min(85, a.vignette + look.vignette);
    if (vig) {
      var g = ctx.createRadialGradient(x + w / 2, y + h / 2, Math.min(w, h) * .2, x + w / 2, y + h / 2, Math.max(w, h) * .72);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(20,8,18,' + vig / 100 + ')');
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    }
    var grain = Math.min(70, a.grain + look.grain);
    if (grain && !thumb) {
      var r = rng(seed); ctx.save(); ctx.globalAlpha = grain / 130; ctx.globalCompositeOperation = 'soft-light';
      for (var gy = y; gy < y + h; gy += 1.4) for (var gx = x; gx < x + w; gx += 1.4) {
        ctx.fillStyle = r() > .5 ? '#fff' : '#503848'; ctx.fillRect(gx, gy, .7, .7);
      }
      ctx.restore();
    }
  }
  function photo(c, srcs, inner, radius, seed) {
    var ctx = c.ctx;
    ctx.save(); rr(ctx, inner.x, inner.y, inner.w, inner.h, radius); ctx.clip();
    ctx.fillStyle = '#bdb6ae'; ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
    if (srcs && srcs.length) {
      ctx.filter = c.css;
      var pw = inner.w / srcs.length;
      srcs.forEach(function (s, i) { drawCover(ctx, s, inner.x + i * pw, inner.y, pw, inner.h); });
      ctx.filter = 'none';
      if (srcs.length > 1) { ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillRect(inner.x + inner.w / 2 - .3, inner.y, .6, inner.h); }
      effects(ctx, inner.x, inner.y, inner.w, inner.h, c.env, seed, c.thumb);
      if (c.T.sepia) { ctx.fillStyle = 'rgba(111,36,35,.18)'; ctx.fillRect(inner.x, inner.y, inner.w, inner.h); }
    }
    ctx.restore();
  }

  /* ---------- stickers ---------- */
  var STICKERS = {
    heart: 'M50 88C12 62 4 34 24 20c11-7 22-1 26 10 4-11 15-17 26-10 20 14 12 42-26 68z',
    star: (function () { var d = ''; for (var i = 0; i < 10; i++) { var r = i % 2 ? 20 : 46, a = -Math.PI / 2 + i * Math.PI / 5; d += (i ? 'L' : 'M') + (50 + r * Math.cos(a)).toFixed(1) + ' ' + (52 + r * Math.sin(a)).toFixed(1); } return d + 'Z'; })(),
    sparkle: 'M50 4C54 34 66 46 96 50C66 54 54 66 50 96C46 66 34 54 4 50C34 46 46 34 50 4Z',
    bow: 'M50 50C32 20 6 22 8 50C10 78 34 80 50 50ZM50 50C68 20 94 22 92 50C90 78 66 80 50 50ZM46 56L28 94L46 84L54 58ZM54 56L72 94L54 84L46 58Z'
  };
  function drawSticker(ctx, st, selected) {
    var size = st.size, cx = st.x * W, cy = st.y * H;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(st.rot * Math.PI / 180);
    if (st.img) { if (st.img.complete) ctx.drawImage(st.img, -size / 2, -size / 2, size, size); }
    else {
      ctx.scale(size / 100, size / 100); ctx.translate(-50, -50);
      var p = new Path2D(STICKERS[st.kind] || STICKERS.heart);
      ctx.fillStyle = st.color; ctx.fill(p, 'nonzero');
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineJoin = 'round'; ctx.stroke(p);
      if (st.kind === 'bow') { ctx.beginPath(); ctx.arc(50, 52, 8, 0, 6.3); ctx.fill(); ctx.stroke(); }
    }
    ctx.restore();
    if (selected) {
      ctx.save(); ctx.translate(cx, cy); ctx.strokeStyle = '#ff4f9a'; ctx.lineWidth = 1; ctx.setLineDash([3, 2]);
      ctx.strokeRect(-size * .58, -size * .58, size * 1.16, size * 1.16); ctx.restore();
    }
  }

  /* ---------- render ---------- */
  /* o: tid, scale, copies, sourcesFor(i), val(tid,id), font, css(scale), env{adj,look}, stickers, selected, thumb, hits */
  function render(ctx, o) {
    var T = byId(o.tid), L = layoutOf(T), copies = o.copies || 1;
    for (var k = 0; k < copies; k++) {
      ctx.save();
      ctx.translate(k * W * o.scale, 0); ctx.scale(o.scale, o.scale);
      ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
      var css = (T.bw ? 'grayscale(1) ' : '') + (T.sepia ? 'sepia(.6) grayscale(.5) contrast(1.05) ' : '') + o.css(o.scale);
      var c = { ctx: ctx, T: T, L: L, thumb: !!o.thumb, hits: k === 0 ? o.hits : null, font: o.font || 'default', css: css, env: o.env,
        val: function (id) { return o.val(T.id, id); } };
      T.bg(ctx, c);
      L.slots.forEach(function (r, i) {
        var fr = T.frame(c, r);
        if (fr.pre) fr.pre();
        photo(c, o.sourcesFor(i), fr.inner, fr.radius, hash(T.id) + i * 97);
        if (fr.post) fr.post();
      });
      if (T.head && L.head) T.head(c);
      if (T.foot) T.foot(c);
      if (T.over) T.over(c);
      if (!o.thumb) (o.stickers || []).forEach(function (st, i) { drawSticker(ctx, st, o.selected === i && !o.noHandles); });
      ctx.restore();
    }
  }

  /* ---------- illustrated sample people (used before a camera is on) ---------- */
  function samplePerson(i) {
    var cv = document.createElement('canvas'); cv.width = 720; cv.height = 720;
    var x = cv.getContext('2d'), skins = ['#f1c7a5', '#c68b63', '#e8b48f', '#8d5a3b'], hairs = ['#2b1d17', '#5a3523', '#1c1a22', '#a2582e'];
    var shirts = ['#ff7aa8', '#6fb7e8', '#f4c95d', '#8fd1a5'], bgs = [['#f6d4c9', '#a97f9a'], ['#cfe0ea', '#6f7fa6'], ['#f5e0b8', '#c2858b'], ['#d9e8d4', '#6e9a98']];
    var n = i % 4, g = x.createLinearGradient(0, 0, 0, 720); g.addColorStop(0, bgs[n][0]); g.addColorStop(1, bgs[n][1]);
    x.fillStyle = g; x.fillRect(0, 0, 720, 720);
    x.fillStyle = hairs[n];
    if (n % 2 === 0) { x.beginPath(); x.ellipse(360, 400, 134, 190, 0, 0, 6.3); x.fill(); }
    x.fillStyle = shirts[n]; x.beginPath(); x.ellipse(360, 790, 250, 200, 0, 0, 6.3); x.fill();
    x.fillStyle = skins[n]; x.fillRect(318, 440, 84, 110);
    x.fillStyle = hairs[n]; x.beginPath(); x.ellipse(360, 330, 118, 138, 0, 0, 6.3); x.fill();
    x.fillStyle = skins[n]; x.beginPath(); x.ellipse(360, 360, 96, 118, 0, 0, 6.3); x.fill();
    x.fillStyle = hairs[n]; x.beginPath(); x.ellipse(360, 262, 104, 62, 0, Math.PI, 0); x.fill();
    x.fillStyle = '#2a1a1a'; x.beginPath(); x.ellipse(325, 356, 8, 10, 0, 0, 6.3); x.ellipse(395, 356, 8, 10, 0, 0, 6.3); x.fill();
    x.strokeStyle = '#a4504f'; x.lineWidth = 7; x.lineCap = 'round'; x.beginPath(); x.arc(360, 396, 30, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke();
    x.fillStyle = 'rgba(255,120,150,.28)'; x.beginPath(); x.ellipse(305, 392, 20, 12, 0, 0, 6.3); x.ellipse(415, 392, 20, 12, 0, 0, 6.3); x.fill();
    cv.focus = { x: .5, y: .5 };
    return cv;
  }

  function slotAspect(tid) { var s = layoutOf(byId(tid)).slots[0]; return s.w / s.h; }

  function drawKind(ctx, kind, color, size, cx, cy) {
    drawSticker(ctx, { kind: kind, color: color, size: size, x: cx / W, y: cy / H, rot: 0 }, false);
  }
  root.Strips = { drawKind: drawKind, W: W, H: H, TEMPLATES: TEMPLATES, byId: byId, layoutOf: layoutOf, render: render, samplePerson: samplePerson,
    coverRect: coverRect, slotAspect: slotAspect, STICKER_KINDS: Object.keys(STICKERS) };
})(window);
