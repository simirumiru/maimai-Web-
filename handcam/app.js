/* maimai 手元動画エディタ
   ・文字の加工は固定（白い文字 / すぐ外に明るい光 / 外側に濃い光 / 内側のふちに淡い色）。変えられるのは色だけ。
   ・フォントは源ノ明朝 Heavy と同じ字形の Noto Serif JP（900）。
   ・動画は端末の中だけで処理する（WebCodecs + mp4box.js + mp4-muxer）。 */
(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); };
var FONT = '"Noto Serif JP"';
var KEY = 'handcam_v1';

// ------------------------------------------------------------ 設定
var DEF_LAYOUT = { margin: 64, textTop: 26, textSize: 31, lineGap: 38, jSize: 338, jTop: 227, jX: 0, pSize: 38, pBottom: 26 };
var LAYOUT_UI = [
  ['margin', '端からの距離', 0, 240, 1], ['textTop', '文字の上の位置', 0, 300, 1], ['textSize', '文字の大きさ', 14, 64, 1],
  ['lineGap', '行の間隔', 18, 90, 1], ['jSize', '楽曲画像の大きさ', 80, 560, 2], ['jTop', '楽曲画像の上下', 0, 620, 1],
  ['jX', '楽曲画像の横ずらし', -240, 240, 1], ['pSize', 'Player の大きさ', 14, 80, 1], ['pBottom', 'Player の下からの位置', 0, 400, 1]
];
var GROUPS = [['text', '曲名など'], ['jacket', '楽曲画像'], ['player', 'Player']];
var COLOR_UI = [['fill', '文字', '文字そのものの色'], ['near', '内側の光', '文字のすぐ外の明るい光'], ['edge', 'ふち', '文字の内側のふち'], ['glow', '外側の光', '外に広がる濃い光']];

var S = load() || {};
S.title = S.title || ''; S.artist = S.artist || ''; S.level = S.level || ''; S.player = S.player || '';
S.layout = Object.assign({}, DEF_LAYOUT, S.layout || {});
S.side = S.side || 'auto';
S.colors = S.colors || null;  // null = 楽曲画像から自動
S.preset = S.preset || 'auto';
S.off = S.off || { text: { i: 0, o: 0 }, jacket: { i: 0, o: 0 }, player: { i: 0, o: 0 } };
S.res = S.res || '1080'; S.rate = S.rate || '8'; S.fps = S.fps || '30';
S.gl = S.gl || { near: 100, glow: 100 }; // 光の強さ（%）。100 が今までどおり
S.mz = Array.isArray(S.mz) ? S.mz : [];   // モザイク {x,y,w,h（画面に対する割合・中心）, shape, str, fe, t0, t1}
var mzSel = S.mz.length ? 0 : -1;
// 動画ごとに変わるもの（保存しない）
var T = { cutStart: 0, tIn: 1, tOut: 10, cutEnd: 10, fade: 1.5 };
var A = null;        // 自動検出の結果
var media = null;    // 読み込んだ動画の中身（mp4box）
var videoFile = null, jacketImg = null, autoPal = null;

function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ title: S.title, artist: S.artist, level: S.level, player: S.player, layout: S.layout, side: S.side,
    colors: S.colors, preset: S.preset, off: S.off, res: S.res, rate: S.rate, fps: S.fps, gl: S.gl, mz: S.mz })); } catch (e) {}
}
function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }

// ------------------------------------------------------------ 色
function hsv2rgb(h, s, v) {
  h = ((h % 360) + 360) % 360 / 60; var i = Math.floor(h), f = h - i, p = v * (1 - s), q = v * (1 - s * f), t = v * (1 - s * (1 - f));
  var r = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][i % 6];
  return [Math.round(r[0] * 255), Math.round(r[1] * 255), Math.round(r[2] * 255)];
}
function hex(c) { return '#' + c.map(function (v) { return ('0' + Math.max(0, Math.min(255, v | 0)).toString(16)).slice(-2); }).join(''); }
function rgb(h) { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
function palFromHue(h1) {
  return { fill: [255, 254, 248], near: hsv2rgb(h1 + 13, 0.53, 1), edge: hsv2rgb(h1 + 13, 0.37, 1), glow: hsv2rgb(h1, 0.87, 0.94) };
}
function toColorState(p) {
  var o = {}; ['fill', 'near', 'edge', 'glow'].forEach(function (k) { o[k] = { a: hex(p[k]), g: false, b: hex(p[k]) }; }); return o;
}
var PRESETS = [
  ['auto', '楽曲画像から', null],
  ['redblack', '赤黒い', { fill: [255, 250, 250], near: [205, 30, 42], edge: [230, 120, 125], glow: [95, 0, 12] }],
  ['orange', 'オレンジ', palFromHue(25)],
  ['gold', '金', palFromHue(40)],
  ['green', '緑', palFromHue(130)],
  ['blue', '青', palFromHue(210)],
  ['purple', '紫', palFromHue(275)],
  ['pink', 'ピンク', palFromHue(330)]
];
// 楽曲画像で鮮やかな色が多い色相を取る（Python 版と同じ考え方）
function jacketHue(img) {
  var c = document.createElement('canvas'); c.width = c.height = 160;
  var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 160, 160);
  var d = x.getImageData(0, 0, 160, 160).data, hsv = [], i;
  for (i = 0; i < d.length; i += 4) hsv.push(cvHSV(d[i], d[i + 1], d[i + 2]));
  function hist(minS) {
    var h = new Array(36).fill(0), n = 0;
    hsv.forEach(function (p) { if (p[1] > minS && p[2] > (minS === 110 ? 110 : 0)) { h[Math.floor(p[0] * 2 / 10) % 36]++; n++; } });
    return [h, n];
  }
  var r = hist(110); if (r[1] < 200) r = hist(60);
  var h = r[0], sm = h.map(function (v, k) { return v + 0.5 * h[(k + 35) % 36] + 0.5 * h[(k + 1) % 36]; });
  var b = 0; sm.forEach(function (v, k) { if (v > sm[b]) b = k; });
  return b * 10 + 5;
}
function curPal() {
  var cs = S.colors || (autoPal ? toColorState(autoPal) : toColorState(palFromHue(25)));
  var o = {}; Object.keys(cs).forEach(function (k) { o[k] = { a: rgb(cs[k].a), b: cs[k].g ? rgb(cs[k].b) : rgb(cs[k].a) }; }); return o;
}

// ------------------------------------------------------------ 画素の処理
function cvHSV(r, g, b) { // OpenCV の 8bit HSV と同じ尺度（H 0-180, S/V 0-255）
  var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, h = 0;
  if (d) { if (mx === r) h = 60 * (g - b) / d; else if (mx === g) h = 120 + 60 * (b - r) / d; else h = 240 + 60 * (r - g) / d; if (h < 0) h += 360; }
  return [h / 2, mx ? 255 * d / mx : 0, mx];
}
function boxes(sigma, n) {
  var wI = Math.floor(Math.sqrt(12 * sigma * sigma / n + 1)); if (wI % 2 === 0) wI--; var wu = wI + 2;
  var m = Math.round((12 * sigma * sigma - n * wI * wI - 4 * n * wI - 3 * n) / (-4 * wI - 4)), s = [];
  for (var i = 0; i < n; i++) s.push(i < m ? wI : wu); return s;
}
function boxH(src, dst, w, h, r) {
  var iarr = 1 / (r + r + 1);
  for (var y = 0; y < h; y++) {
    var ti = y * w, li = ti, ri = ti + r, fv = src[ti], lv = src[ti + w - 1], val = (r + 1) * fv, j;
    for (j = 0; j < r; j++) val += src[ti + Math.min(j, w - 1)];
    for (j = 0; j <= r; j++) { val += src[Math.min(ri++, ti + w - 1)] - fv; dst[ti++] = val * iarr; }
    for (j = r + 1; j < w - r; j++) { val += src[ri++] - src[li++]; dst[ti++] = val * iarr; }
    for (j = w - r; j < w; j++) { val += lv - src[li++]; dst[ti++] = val * iarr; }
  }
}
function boxV(src, dst, w, h, r) {
  var iarr = 1 / (r + r + 1);
  for (var x = 0; x < w; x++) {
    var ti = x, li = ti, ri = ti + r * w, fv = src[ti], lv = src[ti + w * (h - 1)], val = (r + 1) * fv, j;
    for (j = 0; j < r; j++) val += src[ti + Math.min(j, h - 1) * w];
    var last = x + w * (h - 1);
    for (j = 0; j <= r; j++) { val += src[Math.min(ri, last)] - fv; ri += w; dst[ti] = val * iarr; ti += w; }
    for (j = r + 1; j < h - r; j++) { val += src[ri] - src[li]; ri += w; li += w; dst[ti] = val * iarr; ti += w; }
    for (j = h - r; j < h; j++) { val += lv - src[li]; li += w; dst[ti] = val * iarr; ti += w; }
  }
}
function blur(a, w, h, sigma) { // ガウスぼかし（箱ぼかし3回）
  if (sigma < 0.3) return a.slice();
  var bx = boxes(sigma, 3), t = new Float32Array(a.length), o = a.slice();
  for (var i = 0; i < 3; i++) { var r = (bx[i] - 1) / 2; boxH(o, t, w, h, r); boxV(t, o, w, h, r); }
  return o;
}
function erode3(a, w, h) {
  var o = new Float32Array(a.length);
  for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
    var m = 255;
    for (var dy = -1; dy <= 1; dy++) { var yy = y + dy; if (yy < 0 || yy >= h) { m = 0; continue; }
      for (var dx = -1; dx <= 1; dx++) { var xx = x + dx; var v = (xx < 0 || xx >= w) ? 0 : a[yy * w + xx]; if (v < m) m = v; } }
    o[y * w + x] = m;
  }
  return o;
}

// ------------------------------------------------------------ 文字の層（Python 版と同じ重ね方）
function fontStr(px) { return '900 ' + px + 'px ' + FONT; }
function measure(txt, px) {
  var c = measure.c || (measure.c = document.createElement('canvas').getContext('2d'));
  c.font = fontStr(px); var m = c.measureText(txt);
  var asc = m.fontBoundingBoxAscent || px * 1.151, desc = m.fontBoundingBoxDescent || px * 0.286;
  return { w: m.width, asc: asc, desc: desc, top: m.actualBoundingBoxAscent, bot: m.actualBoundingBoxDescent };
}
function textLayer(txt, px, s, pal, only) {
  var pad = Math.floor(24 * s), m = measure(txt, px);
  var gt = Math.floor(m.asc - m.top) - 1, gb = Math.ceil(m.asc + m.bot) + 1;
  var w = Math.ceil(m.w) + pad * 2, h = (gb - gt) + pad * 2, ox = pad, oy = pad - gt, n = w * h;
  var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  var cx = cv.getContext('2d', { willReadFrequently: true });
  function mask(sw) {
    cx.clearRect(0, 0, w, h); cx.font = fontStr(px); cx.textBaseline = 'alphabetic'; cx.fillStyle = '#fff'; cx.strokeStyle = '#fff';
    if (sw) { cx.lineWidth = sw * 2; cx.lineJoin = 'round'; cx.strokeText(txt, ox, oy + m.asc); }
    cx.fillText(txt, ox, oy + m.asc);
    var d = cx.getImageData(0, 0, w, h).data, a = new Float32Array(n);
    for (var i = 0; i < n; i++) a[i] = d[i * 4 + 3]; return a;
  }
  var glowA = blur(mask(Math.round(3 * s)), w, h, 5 * s), nearA = blur(mask(Math.max(1, Math.round(s))), w, h, 1.6 * s), fillA = mask(0);
  var er = blur(erode3(fillA, w, h), w, h, 1.2 * s);
  var R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n), AL = new Float32Array(n);
  function over(col, alpha, mul) {
    for (var y = 0; y < h; y++) {
      var t = Math.max(0, Math.min(1, (y - pad) / Math.max(1, h - 2 * pad)));
      var cr = col.a[0] + (col.b[0] - col.a[0]) * t, cg = col.a[1] + (col.b[1] - col.a[1]) * t, cb = col.a[2] + (col.b[2] - col.a[2]) * t;
      for (var x = 0; x < w; x++) {
        var i = y * w + x, sa = Math.min(255, Math.floor(alpha(i) * mul)) / 255; if (sa <= 0) continue;
        var da = AL[i], oa = sa + da * (1 - sa);
        R[i] = (cr * sa + R[i] * da * (1 - sa)) / oa; G[i] = (cg * sa + G[i] * da * (1 - sa)) / oa; B[i] = (cb * sa + B[i] * da * (1 - sa)) / oa; AL[i] = oa;
      }
    }
  }
  var gk = (S.gl && S.gl.glow != null ? S.gl.glow : 100) / 100, nk = (S.gl && S.gl.near != null ? S.gl.near : 100) / 100; // 光の強さ（100% で今までどおり）
  if ((!only || only === 'glow') && gk > 0) over(pal.glow, function (i) { return glowA[i]; }, 1.25 * gk);
  if ((!only || only === 'near') && nk > 0) over(pal.near, function (i) { return nearA[i]; }, 1.3 * nk);
  if (!only || only === 'fill' || only === 'edge') over(only === 'edge' ? { a: [70, 70, 70], b: [70, 70, 70] } : pal.fill, function (i) { return fillA[i]; }, 1);
  if (!only || only === 'edge') over(pal.edge, function (i) { return Math.max(0, fillA[i] - er[i]); }, only === 'edge' ? 1 : 0.45);
  var img = cx.createImageData(w, h), d = img.data;
  for (var i = 0; i < n; i++) { d[i * 4] = R[i]; d[i * 4 + 1] = G[i]; d[i * 4 + 2] = B[i]; d[i * 4 + 3] = Math.round(AL[i] * 255); }
  cx.putImageData(img, 0, 0);
  return { cv: cv, ox: ox, oy: oy, tw: m.w, asc: m.asc };
}
function jacketLayer(img, size, s) {
  var bd = Math.max(2, Math.round(2.5 * s)), pad = Math.floor(22 * s), W = size + bd * 2 + pad * 2;
  var cv = document.createElement('canvas'); cv.width = cv.height = W;
  var cx = cv.getContext('2d', { willReadFrequently: true });
  var x0 = pad, y0 = pad, x1 = pad + size + bd * 2 - 1;
  cx.fillStyle = 'rgba(0,0,0,' + (160 / 255) + ')'; cx.fillRect(x0 + 3 * s, y0 + 4 * s, x1 - x0 + 1, x1 - y0 + 1);
  var d = cx.getImageData(0, 0, W, W), a = new Float32Array(W * W), i;
  for (i = 0; i < W * W; i++) a[i] = d.data[i * 4 + 3];
  a = blur(a, W, W, 7 * s);
  for (i = 0; i < W * W; i++) { d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = 0; d.data[i * 4 + 3] = a[i]; }
  cx.putImageData(d, 0, 0);
  cx.fillStyle = '#fff'; cx.fillRect(x0, y0, x1 - x0 + 1, x1 - y0 + 1);
  cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high';
  drawScaled(cx, img, pad + bd, pad + bd, size);
  return { cv: cv, pad: pad };
}
function drawScaled(cx, img, x, y, size) { // 大きく縮めるときは段階的に縮めてきれいにする
  var src = img, w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  while (w > size * 2) {
    var t = document.createElement('canvas'); t.width = Math.round(w / 2); t.height = Math.round(h / 2);
    var tx = t.getContext('2d'); tx.imageSmoothingQuality = 'high'; tx.drawImage(src, 0, 0, t.width, t.height); src = t; w = t.width; h = t.height;
  }
  cx.drawImage(src, x, y, size, size);
}

// ------------------------------------------------------------ 配置
function sideNow() { return S.side === 'auto' ? (A ? A.side : 'left') : S.side; }
function buildElements(W, H) {
  var s = H / 720, L = S.layout, pal = curPal(), side = sideNow(), els = [];
  var freeW = A ? (side === 'left' ? A.freeL : A.freeR) * W : W * 0.47;
  var margin = Math.round(L.margin * s), maxw = freeW - margin - Math.round(16 * s);
  var rows = [S.title, S.artist, S.level ? 'Lv.' + S.level : ''].map(function (t, i) { return { t: t, d: i * 0.04 }; }).filter(function (r) { return r.t; });
  var k = 1;
  for (var it = 0; it < 30; it++) {
    var mw = 0; rows.forEach(function (r) { mw = Math.max(mw, measure(r.t, Math.round(L.textSize * s * k)).w); });
    if (mw <= maxw || k < 0.5) break; k *= 0.95;
  }
  var y = Math.round(L.textTop * s);
  [S.title, S.artist, S.level ? 'Lv.' + S.level : ''].forEach(function (t, i) {
    if (t) {
      var ly = textLayer(t, Math.round(L.textSize * s * k), s, pal);
      var x = side === 'left' ? margin : W - margin - ly.tw;
      els.push({ cv: ly.cv, x: Math.round(x - ly.ox), y: Math.round(y - ly.oy), delay: i * 0.04, g: 'text' });
    }
    y += Math.round(L.lineGap * s * k);
  });
  if (jacketImg) {
    var js = Math.max(10, Math.round(L.jSize * s)), jl = jacketLayer(jacketImg, js, s);
    var jx = side === 'left' ? margin + Math.round(L.jX * s) : W - margin - js - Math.round(L.jX * s);
    els.push({ cv: jl.cv, x: jx - jl.pad, y: Math.round(L.jTop * s) - jl.pad, delay: 0.10, g: 'jacket' });
  }
  if (S.player) {
    var pt = 'Player: ' + S.player, pl = textLayer(pt, Math.round(L.pSize * s), s, pal);
    var px = side === 'left' ? margin : W - margin - pl.tw, base = H - Math.round(L.pBottom * s);
    els.push({ cv: pl.cv, x: Math.round(px - pl.ox), y: Math.round(base - pl.asc - pl.oy), delay: 0.15, g: 'player' });
  }
  return { els: els, side: side, W: W, H: H };
}
var IN_D = 0.5, OUT_D = 0.45;
function easeOut(t) { t = Math.min(Math.max(t, 0), 1); return 1 - Math.pow(1 - t, 3); }
function easeIn(t) { t = Math.min(Math.max(t, 0), 1); return t * t * t; }
function drawOverlay(cx, L, t, ox, oy) {
  ox = ox || 0; oy = oy || 0;
  L.els.forEach(function (e) {
    var o = S.off[e.g] || { i: 0, o: 0 };
    var inS = T.tIn + e.delay + (+o.i || 0), outE = T.tOut + (+o.o || 0) - e.delay, outS = outE - OUT_D;
    if (t < inS || t > outE) return;
    var dist = L.side === 'left' ? e.x + e.cv.width + 40 : L.W - e.x + 40, sg = L.side === 'left' ? -1 : 1, dx, al;
    if (t < outS) { var p = easeOut((t - inS) / IN_D); dx = sg * dist * (1 - p); al = Math.min(1, (t - inS) / (IN_D * 0.6)); }
    else { var q = easeIn((t - outS) / OUT_D); dx = sg * dist * q; al = 1 - Math.max(0, q - 0.5) * 2; }
    if (al <= 0.003) return;
    cx.globalAlpha = al; cx.drawImage(e.cv, ox + Math.round(e.x + dx), oy + e.y); cx.globalAlpha = 1;
  });
}
function fadeAmount(t) { var r = t - T.cutStart; if (r >= T.fade) return 1; if (r <= 0) return 0; var k = r / T.fade; return k * k * (3 - 2 * k); }


// ------------------------------------------------------------ モザイク（すりガラス）
var MZ_FADE = 0.15;
var mzNoise = null;
function noisePattern(cx) {
  if (!mzNoise) {
    mzNoise = document.createElement('canvas'); mzNoise.width = mzNoise.height = 128;
    var nx = mzNoise.getContext('2d'), im = nx.createImageData(128, 128);
    for (var i = 0; i < 128 * 128; i++) { var v = 128 + (Math.random() - 0.5) * 120; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
    nx.putImageData(im, 0, 0);
  }
  return cx.createPattern(mzNoise, 'repeat');
}
var maskCache = {};
function mzMask(w, h, f, shape) { // ふちをぼかした形（中は不透明、外へなだらかに消える）
  var key = [w, h, f, shape].join('_');
  if (maskCache[key]) return maskCache[key];
  var W = w + f * 2, H = h + f * 2, c = document.createElement('canvas'); c.width = W; c.height = H;
  var x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff';
  if (shape === 'ellipse') { x.beginPath(); x.ellipse(W / 2, H / 2, w / 2, h / 2, 0, 0, Math.PI * 2); x.fill(); }
  else { var r = Math.min(w, h) * 0.12; x.beginPath(); if (x.roundRect) x.roundRect(f, f, w, h, r); else x.rect(f, f, w, h); x.fill(); }
  if (f > 0) {
    var d = x.getImageData(0, 0, W, H), a = new Float32Array(W * H), i;
    for (i = 0; i < W * H; i++) a[i] = d.data[i * 4 + 3];
    a = blur(a, W, H, f / 2.2);
    for (i = 0; i < W * H; i++) { d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = 255; d.data[i * 4 + 3] = a[i]; }
    x.putImageData(d, 0, 0);
  }
  var ks = Object.keys(maskCache); if (ks.length > 30) ks.forEach(function (k) { delete maskCache[k]; });
  maskCache[key] = c; return c;
}
var mzT = [document.createElement('canvas'), document.createElement('canvas'), document.createElement('canvas')];
function fitCanvas(c, w, h) { if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } } // 大きさが同じなら作り直さない
// src の (sx,sy,sw,sh) をすりガラスにして、dst の (dx,dy,dw,dh) に描く。m はモザイクの設定
function drawFrost(dst, src, srcW, srcH, m, dx, dy, dw, dh, alpha) {
  var f = Math.round(Math.min(dw, dh) * (m.fe / 100) * 0.5);
  var ex = dx - f, ey = dy - f, ew = dw + f * 2, eh = dh + f * 2;           // ふちの分だけ広げた範囲
  var kx = srcW / dst.canvas.width, ky = srcH / dst.canvas.height;           // 描き先→元 の倍率
  var dstH = dst.canvas.height, blurPx = Math.max(1, (0.003 + 0.07 * m.str / 100) * dstH);
  // 元の範囲（画面の外ははみ出さないように切る）
  var sx0 = Math.max(0, ex * kx), sy0 = Math.max(0, ey * ky), sx1 = Math.min(srcW, (ex + ew) * kx), sy1 = Math.min(srcH, (ey + eh) * ky);
  if (sx1 - sx0 < 2 || sy1 - sy0 < 2) return;
  var cx0 = sx0 / kx - ex, cy0 = sy0 / ky - ey, cw = (sx1 - sx0) / kx, ch = (sy1 - sy0) / ky;
  var A = mzT[0], B = mzT[1], C = mzT[2];
  var sw = Math.max(2, Math.round(ew / blurPx)), sh = Math.max(2, Math.round(eh / blurPx));
  fitCanvas(A, sw, sh); var a = A.getContext('2d'); a.imageSmoothingEnabled = true; a.imageSmoothingQuality = 'high';
  // 端の色で埋めてから縮める（画面の端でも黒くならないように）
  a.drawImage(src, sx0, sy0, sx1 - sx0, sy1 - sy0, 0, 0, sw, sh);
  a.drawImage(src, sx0, sy0, sx1 - sx0, sy1 - sy0, cx0 / ew * sw, cy0 / eh * sh, cw / ew * sw, ch / eh * sh);
  var mw = Math.min(Math.round(ew), sw * 4), mh = Math.min(Math.round(eh), sh * 4);
  fitCanvas(B, mw, mh); var b = B.getContext('2d'); b.imageSmoothingEnabled = true; b.imageSmoothingQuality = 'high';
  b.drawImage(A, 0, 0, mw, mh);
  fitCanvas(C, Math.max(1, Math.round(ew)), Math.max(1, Math.round(eh))); var c = C.getContext('2d');
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  c.drawImage(B, 0, 0, C.width, C.height);
  // すりガラスの白いくもりと細かいざらつき
  c.fillStyle = 'rgba(255,255,255,' + (0.05 + 0.10 * m.str / 100) + ')'; c.fillRect(0, 0, C.width, C.height);
  c.globalAlpha = 0.06 + 0.06 * m.str / 100; c.fillStyle = noisePattern(c); c.fillRect(0, 0, C.width, C.height); c.globalAlpha = 1;
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(mzMask(Math.round(dw), Math.round(dh), f, m.shape), 0, 0, C.width, C.height);
  c.globalCompositeOperation = 'source-over';
  dst.globalAlpha = alpha; dst.drawImage(C, Math.round(ex), Math.round(ey)); dst.globalAlpha = 1;
}
function mzAlpha(m, t) {
  if (t < m.t0 || t > m.t1) return 0;
  return Math.min(1, (t - m.t0) / MZ_FADE, (m.t1 - t) / MZ_FADE);
}
// 描き先の画面 (ox,oy,W,H) にモザイクを全部描く。src は元の映像（video か canvas）
function drawMosaics(dst, src, srcW, srcH, t, ox, oy, W, H) {
  S.mz.forEach(function (m) {
    var al = mzAlpha(m, t); if (al <= 0.003) return;
    var c = mzAt(m, t), dw = m.w * W, dh = m.h * H, dx = ox + c.x * W - dw / 2, dy = oy + c.y * H - dh / 2;
    if (ox || oy) { // プレビュー：元の映像の座標に合わせて描き先も同じ倍率で扱う
      var tmp = drawMosaics.pv || (drawMosaics.pv = document.createElement('canvas'));
      if (tmp.width !== W || tmp.height !== H) { tmp.width = W; tmp.height = H; }
      var tx = tmp.getContext('2d'); tx.clearRect(0, 0, W, H);
      drawFrost(tx, src, srcW, srcH, m, dx - ox, dy - oy, dw, dh, al);
      dst.drawImage(tmp, ox, oy);
    } else drawFrost(dst, src, srcW, srcH, m, dx, dy, dw, dh, al);
  });
}

// ------------------------------------------------------------ プレビュー
var vid = $('vid'), ov = $('ov'), octx = ov.getContext('2d'), PV = null, pvDirty = true, pvBusy = false;
function contentRect() {
  var r = $('stage').getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  var vw = vid.videoWidth || 16, vh = vid.videoHeight || 9, sc = Math.min(r.width / vw, r.height / vh);
  var w = vw * sc, h = vh * sc;
  return { cw: Math.round(r.width * dpr), ch: Math.round(r.height * dpr), x: Math.round((r.width - w) / 2 * dpr), y: Math.round((r.height - h) / 2 * dpr), w: Math.round(w * dpr), h: Math.round(h * dpr) };
}
function rebuildPreview() {
  pvDirty = true;
}
function ensurePreview() {
  if (!pvDirty || pvBusy) return;
  pvDirty = false; pvBusy = true;
  var r = contentRect();
  fontsReady().then(function () { PV = { r: r, L: buildElements(r.w, r.h) }; pvBusy = false; }).catch(function () { pvBusy = false; });
}
function tick() {
  ensurePreview();
  var r = contentRect();
  if (ov.width !== r.cw || ov.height !== r.ch) { ov.width = r.cw; ov.height = r.ch; pvDirty = true; }
  octx.clearRect(0, 0, ov.width, ov.height);
  if (videoFile && PV && PV.r.w === r.w) {
    var t = vid.currentTime || 0;
    if (S.mz.length && vid.videoWidth && vid.readyState >= 2) drawMosaics(octx, vid, vid.videoWidth, vid.videoHeight, t, r.x, r.y, r.w, r.h);
    drawOverlay(octx, PV.L, t, r.x, r.y);
    if (mzSel >= 0 && S.mz[mzSel] && mzActive()) {
      var mm = S.mz[mzSel], mc = mzAt(mm, t), bw = mm.w * r.w, bh = mm.h * r.h, bx = r.x + mc.x * r.w - bw / 2, by = r.y + mc.y * r.h - bh / 2;
      octx.save(); octx.setLineDash([8, 6]); octx.lineWidth = 2; octx.strokeStyle = mzAlpha(mm, t) > 0 ? '#7ee787' : 'rgba(255,255,255,.7)';
      if (mm.shape === 'ellipse') { octx.beginPath(); octx.ellipse(bx + bw / 2, by + bh / 2, bw / 2, bh / 2, 0, 0, Math.PI * 2); octx.stroke(); } else octx.strokeRect(bx, by, bw, bh);
      octx.restore();
    }
    var f = fadeAmount(t);
    if (f < 1) { octx.fillStyle = 'rgba(0,0,0,' + (1 - f) + ')'; octx.fillRect(r.x, r.y, r.w, r.h); }
    if (t < T.cutStart - 0.02 || t > T.cutEnd + 0.02) {
      octx.fillStyle = 'rgba(20,30,24,.55)'; octx.fillRect(r.x, r.y, r.w, r.h);
      octx.fillStyle = '#fff'; octx.font = '700 ' + Math.round(13 * (window.devicePixelRatio || 1)) + 'px "Noto Sans JP",sans-serif'; octx.textAlign = 'center';
      octx.fillText('ここは書き出されません', r.x + r.w / 2, r.y + r.h / 2); octx.textAlign = 'left';
    }
    if (!seeking) $('seek').value = vid.duration ? t / vid.duration : 0;
    $('tcode').textContent = fmt(t);
  }
  requestAnimationFrame(tick);
}
var seeking = false;
function fmt(t) { t = Math.max(0, t || 0); var m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); }
var fontP = null, fontText = '';
function fontsReady() {
  var txt = [S.title, S.artist, 'Lv.' + S.level, 'Player: ' + S.player, '0123456789'].join('');
  if (fontP && txt === fontText) return fontP;
  fontText = txt;
  var ld = (document.fonts && document.fonts.load) ? document.fonts.load(fontStr(40), txt).then(function () { return document.fonts.ready; }) : Promise.resolve();
  fontP = Promise.race([ld.catch(function () {}), sleep(4000)]); // ネットが切れていても止まらない
  return fontP;
}

// ------------------------------------------------------------ 画面の部品
function el(tag, attrs, kids) {
  var e = document.createElement(tag); attrs = attrs || {};
  Object.keys(attrs).forEach(function (k) { if (k === 'text') e.textContent = attrs[k]; else if (k === 'html') e.innerHTML = attrs[k]; else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), attrs[k]); else e.setAttribute(k, attrs[k]); });
  (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
  return e;
}
// 押しっぱなしにすると、くり返し効くボタン（スマホで細かく合わせやすくする）
function hold(btn, fn) {
  var t1 = null, t2 = null;
  function stop() { clearTimeout(t1); clearInterval(t2); t1 = t2 = null; }
  btn.addEventListener('pointerdown', function (e) {
    if (e.button > 0) return; e.preventDefault(); stop(); fn();
    t1 = setTimeout(function () { t2 = setInterval(fn, 70); }, 420);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { btn.addEventListener(ev, stop); });
  btn.addEventListener('click', function (e) { if (e.detail === 0) fn(); }); // キーボードで押したとき
  btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  return btn;
}
// つまみ（−／＋ ボタン付き）。get/set で値を読み書きする
function slider(o) {
  var r = el('input', { type: 'range', min: o.min, max: o.max, step: o.step, 'aria-label': o.label }), out = el('output');
  var show = function () { out.textContent = o.fmt ? o.fmt(o.get()) : o.get(); };
  var set = function (v) { v = Math.max(+o.min, Math.min(+o.max, v)); v = +(Math.round(v / o.step) * o.step).toFixed(4); o.set(v); r.value = v; show(); };
  r.value = o.get(); show();
  r.addEventListener('input', function () { o.set(+r.value); show(); });
  var bs = o.nudge || o.step;
  var row = el('div', { class: 'sl' }, [el('span', { text: o.label }),
    hold(el('button', { class: 'btn pm m', text: '−', 'aria-label': o.label + 'を減らす' }), function () { set(o.get() - bs); }), r,
    hold(el('button', { class: 'btn pm p', text: '＋', 'aria-label': o.label + 'を増やす' }), function () { set(o.get() + bs); }), out]);
  row._sync = function () { r.value = o.get(); show(); };
  return row;
}
var FR = 1 / 30; // 1コマ（−／＋1コマで動かす量）
// 時刻の行：数字・「−1コマ」「今」「+1コマ」「見る」
function timeRow(label, sub, get, set, seeAt) {
  var inp = el('input', { type: 'number', step: '0.01', inputmode: 'decimal' });
  var show = function () { inp.value = (+get()).toFixed(2); };
  show();
  inp.addEventListener('change', function () { var v = parseFloat(inp.value); if (!isNaN(v)) set(Math.max(0, v)); show(); });
  var nudge = function (d) { vid.pause(); set(Math.max(0, +(get() + d).toFixed(3))); show(); jump(get()); };
  var row = el('div', { class: 'tm' }, [el('label', { html: label + '<small>' + sub + '</small>' }), inp]);
  if (seeAt) row.appendChild(el('div', { class: 'bt' }, [
    hold(el('button', { class: 'btn', text: '−1コマ' }), function () { nudge(-FR); }),
    el('button', { class: 'btn now', text: '今', onclick: function () { vid.pause(); set(+(vid.currentTime || 0).toFixed(3)); show(); } }),
    hold(el('button', { class: 'btn', text: '+1コマ' }), function () { nudge(FR); }),
    el('button', { class: 'btn', text: '▶ 見る', onclick: function () { jump(seeAt()); vid.play(); } })]));
  row._sync = show;
  return row;
}
var TIMING_UI = [['cutStart', '動画の始まり', 'ここから書き出す'], ['tIn', '情報が入り始める', '最初のノーツを処理した瞬間の少し前'],
  ['tOut', '情報が消え終わる', 'APマークが出る1秒前'], ['cutEnd', '動画の終わり', 'ここまで書き出す'], ['fade', '明るくなる長さ', '最初に暗いところから明るくなる秒数']];
var timingRows = {};
function buildTiming() {
  var box = $('timing'); box.innerHTML = '';
  TIMING_UI.forEach(function (d) {
    var k = d[0];
    var row = k === 'fade'
      ? timeRow(d[1], d[2], function () { return T[k]; }, function (v) { T[k] = Math.min(v, 10); }, null)
      : timeRow(d[1], d[2], function () { return T[k]; }, function (v) { T[k] = v; }, function () { return k === 'tOut' ? T[k] - 1.5 : k === 'cutEnd' ? T[k] - 2 : T[k] - 0.3; });
    timingRows[k] = row; box.appendChild(row);
  });
  var ob = $('offsets'); ob.innerHTML = '';
  GROUPS.forEach(function (g) {
    var mk = function (w) {
      var i = el('input', { type: 'number', step: '0.1', inputmode: 'decimal' }); i.value = S.off[g[0]][w];
      i.addEventListener('change', function () { S.off[g[0]][w] = parseFloat(i.value) || 0; save(); }); return i;
    };
    ob.appendChild(el('div', { class: 'of' }, [el('label', { text: g[1] }), el('span', { text: '出る' }), mk('i'), el('span', { text: '消える' }), mk('o')]));
  });
}
function refreshTiming() { Object.keys(timingRows).forEach(function (k) { timingRows[k]._sync(); }); }
var layoutRows = {};
function buildLayout() {
  var box = $('layout'); box.innerHTML = ''; layoutRows = {};
  LAYOUT_UI.forEach(function (d) {
    var k = d[0];
    var row = slider({ label: d[1], min: d[2], max: d[3], step: d[4], get: function () { return S.layout[k]; }, set: function (v) { S.layout[k] = v; rebuildPreview(); save(); } });
    layoutRows[k] = row; box.appendChild(row);
  });
  Array.prototype.forEach.call($('sideSeg').children, function (b) { b.classList.toggle('on', b.dataset.v === S.side); });
}
function syncLayout() { Object.keys(layoutRows).forEach(function (k) { layoutRows[k]._sync(); }); }
// 色の手順：上は「見本から選ぶ」、下は「部分ごとに自分で決める」
var COLOR_PART = [
  ['fill', '文字', '文字そのものの色'],
  ['near', 'まわりの光', '文字のすぐまわりで明るく光る部分'],
  ['edge', '内側のふち', '文字の内側に入る細いふち（立体感）'],
  ['glow', '外に広がる光', '文字の外側にぼんやり広がる光']
];
var SWATCH = ['#ffffff', '#fff3d1', '#ffe14a', '#f5b400', '#ff8a1f', '#e8202e', '#7a0010', '#ff6fb5', '#b05cff', '#5b3cff', '#2f7bff', '#5fd0ff', '#22c55e', '#0b6b3a', '#888888', '#141414'];
var colPart = 'fill', colEnd = 'a';
function sampleText() { return S.title || 'maimai'; }
function sampleCanvas(pal, only, wpx, hpx) { // 実際の加工で描いた見本
  var ly = textLayer(sampleText(), only ? 40 : 26, 1, pal, only);
  var W = wpx || 150, H = hpx || 46, c = el('canvas'); c.width = W * 2; c.height = H * 2;
  var x = c.getContext('2d');
  if (only) { // 部分だけの見本：明るい色も暗い色も見えるよう、左右で背景を変える
    x.fillStyle = '#20302a'; x.fillRect(0, 0, c.width / 2, c.height); x.fillStyle = '#d9e2dc'; x.fillRect(c.width / 2, 0, c.width / 2, c.height);
  } else { x.fillStyle = '#1b2420'; x.fillRect(0, 0, c.width, c.height); }
  var k = Math.min(1, (c.width - 16) / ly.cv.width) * 1.0, k2 = Math.min(k, (c.height) / ly.cv.height * 1.15);
  if (only) k2 = Math.min((c.width - 40) / ly.cv.width, (c.height + 20) / ly.cv.height);
  x.drawImage(ly.cv, (c.width - ly.cv.width * k2) / 2, (c.height - ly.cv.height * k2) / 2, ly.cv.width * k2, ly.cv.height * k2);
  c.style.width = '100%'; c.style.height = 'auto'; c.style.display = 'block'; c.style.borderRadius = '8px';
  return c;
}
function palOf(cs) { var o = {}; Object.keys(cs).forEach(function (k) { o[k] = { a: rgb(cs[k].a), b: cs[k].g ? rgb(cs[k].b) : rgb(cs[k].a) }; }); return o; }
function buildColors() {
  // 見本から選ぶ
  var pb = $('presets'); pb.innerHTML = '';
  PRESETS.forEach(function (p) {
    if (p[0] === 'auto' && !jacketImg) return;
    var cs = toColorState(p[2] || autoPal || palFromHue(25));
    var on = S.preset === p[0];
    var b = el('button', { class: 'pcard' + (on ? ' on' : '') }, [sampleCanvas(palOf(cs)), el('span', { text: p[1] })]);
    b.onclick = function () { S.preset = p[0]; S.colors = p[2] ? toColorState(p[2]) : null; buildColors(); rebuildPreview(); save(); };
    pb.appendChild(b);
  });
  if (S.preset === 'custom') pb.appendChild(el('div', { class: 'pcard on cus' }, [sampleCanvas(curPal()), el('span', { text: '自分で決めた色' })]));
  // 光の強さ
  var gb = $('glowBox');
  if (!gb.childNodes.length) {
    var gt = null, regl = function () { rebuildPreview(); save(); clearTimeout(gt); gt = setTimeout(buildColors, 250); };
    gb.appendChild(slider({ label: '文字のまわりの光', min: 0, max: 200, step: 5, fmt: function (v) { return v + '%'; }, get: function () { return S.gl.near; }, set: function (v) { S.gl.near = v; regl(); } }));
    gb.appendChild(slider({ label: '外に広がる光', min: 0, max: 200, step: 5, fmt: function (v) { return v + '%'; }, get: function () { return S.gl.glow; }, set: function (v) { S.gl.glow = v; regl(); } }));
    gb.appendChild(el('div', { class: 'row', style: 'margin-top:4px' }, [el('button', { class: 'btn sm', text: '光の強さを元に戻す', onclick: function () { S.gl = { near: 100, glow: 100 }; Array.prototype.forEach.call(gb.querySelectorAll('.sl'), function (r) { r._sync(); }); regl(); } })]));
  }
  // 部分ごとに決める
  var cs = S.colors || toColorState(autoPal || palFromHue(25)), box = $('colors'); box.innerHTML = '';
  function setCol(k, v) {
    if (!S.colors) S.colors = JSON.parse(JSON.stringify(cs));
    S.colors[k] = v; S.preset = 'custom'; rebuildPreview(); save(); buildColors();
  }
  // ① どこの色を変えるか
  var tabs = el('div', { class: 'parts' });
  COLOR_PART.forEach(function (d) {
    var c = cs[d[0]], dot = c.g ? 'linear-gradient(' + c.a + ',' + c.b + ')' : c.a;
    tabs.appendChild(el('button', { class: 'part' + (colPart === d[0] ? ' on' : ''), onclick: function () { colPart = d[0]; colEnd = 'a'; buildColors(); } },
      [el('i', { style: 'background:' + dot }), d[1]]));
  });
  box.appendChild(el('div', { class: 'ch' }, [el('b', { text: '① 変えたい部分を選ぶ' })]));
  box.appendChild(tabs);
  var info = COLOR_PART.filter(function (d) { return d[0] === colPart; })[0];
  box.appendChild(el('div', { class: 'pinfo' }, [el('p', { html: '<b>' + info[1] + '</b>：' + info[2] + '。下の見本は、この部分だけを取り出したものです。' }),
    el('div', { class: 'pv' }, [sampleCanvas(curPal(), colPart, 340, 74)])]));
  // ② 色の付け方
  var c = cs[colPart];
  box.appendChild(el('div', { class: 'ch' }, [el('b', { text: '② 色の付け方' })]));
  var seg = el('div', { class: 'seg' });
  [['1', '1色'], ['2', '上と下で2色（グラデーション）']].forEach(function (o) {
    seg.appendChild(el('button', { class: ((o[0] === '2') === !!c.g ? 'on' : ''), text: o[1], onclick: function () {
      var g = o[0] === '2'; colEnd = 'a'; setCol(colPart, { a: c.a, g: g, b: g && !c.g ? c.a : c.b });
    } }));
  });
  box.appendChild(seg);
  // ③ 色を選ぶ
  box.appendChild(el('div', { class: 'ch' }, [el('b', { text: '③ 色を選ぶ' })]));
  if (c.g) {
    var ends = el('div', { class: 'ends' });
    [['a', '上の色'], ['b', '下の色']].forEach(function (e) {
      ends.appendChild(el('button', { class: 'end' + (colEnd === e[0] ? ' on' : ''), onclick: function () { colEnd = e[0]; buildColors(); } },
        [el('i', { style: 'background:' + c[e[0]] }), e[1]]));
    });
    ends.appendChild(el('div', { class: 'gbar', style: 'background:linear-gradient(90deg,' + c.a + ',' + c.b + ')' }));
    box.appendChild(ends);
    box.appendChild(el('p', { class: 'hint', text: '「上の色」「下の色」のどちらかを押してから、下の色を選んでください。' }));
  }
  var curHex = c.g ? c[colEnd] : c.a;
  var sw = el('div', { class: 'swatches' });
  SWATCH.forEach(function (h) {
    sw.appendChild(el('button', { class: 'swc' + (curHex.toLowerCase() === h ? ' on' : ''), style: 'background:' + h, 'aria-label': h, onclick: function () {
      var v = { a: c.a, g: c.g, b: c.b }; if (c.g) v[colEnd] = h; else { v.a = h; v.b = h; } setCol(colPart, v);
    } }));
  });
  var pick = el('input', { type: 'color' }); pick.value = curHex;
  pick.addEventListener('change', function () { var v = { a: c.a, g: c.g, b: c.b }; if (c.g) v[colEnd] = pick.value; else { v.a = pick.value; v.b = pick.value; } setCol(colPart, v); });
  sw.appendChild(el('label', { class: 'swc more' }, [pick, el('span', { text: 'ほかの色' })]));
  box.appendChild(sw);
}
function jump(t) { vid.currentTime = Math.max(0, Math.min(vid.duration || 0, t)); }
// iPhone の Safari は、一度も再生していない動画は止めたまま動かしても絵が出ない（黒いまま）。
// 動画を選んだら、音を消して一瞬だけ再生して止め、絵が出る状態にしておく。
function primeVideo() {
  var wasMuted = vid.muted;
  vid.muted = true; vid.setAttribute('muted', '');
  try { vid.load(); } catch (e) {}
  var done = function () { vid.muted = wasMuted; vid.removeAttribute('muted'); };
  var p = vid.play();
  if (p && p.then) p.then(function () { vid.pause(); jump(vid.currentTime || 0); done(); }).catch(done);
  else { vid.pause(); done(); }
}



// ------------------------------------------------------------ 手順（1つずつ進める）
var steps = Array.prototype.slice.call(document.querySelectorAll('.step')), cur = 0, seen = [true];
function mzActive() { return steps[cur] && steps[cur].id === 'mzCard'; }
function buildStepper() {
  var sp = $('stepper'); sp.innerHTML = '';
  steps.forEach(function (st, i) {
    var b = el('button', { class: (i === cur ? 'on' : seen[i] ? 'done' : ''), html: '<b>' + (i + 1) + '</b>' + st.dataset.name });
    b.onclick = function () { goStep(i); }; sp.appendChild(b);
  });
}
function goStep(i) {
  if (i > 0 && !videoFile) { alert('先に手元動画を選んでください'); return; }
  cur = Math.max(0, Math.min(steps.length - 1, i)); seen[cur] = true;
  steps.forEach(function (st, k) { st.classList.toggle('on', k === cur); });
  $('bBack').disabled = cur === 0;
  buildStepper();
  setDragMode();
  if (steps[cur].dataset.name === '色') buildColors();
  var nx = steps[cur + 1];
  $('bNext').textContent = nx ? '次へ：' + nx.dataset.name : '最初の手順へ';
  if (videoFile && steps[cur].dataset.name === '位置') showTip('文字や楽曲画像を指で動かせます');
  if (videoFile && steps[cur].dataset.name === 'モザイク' && S.mz[mzSel]) showTip('モザイクを指で動かせます');
  // その手順で見たい場面に動画を動かす
  if (videoFile && vid.duration) {
    var name = steps[cur].dataset.name;
    vid.pause();
    if (name === 'タイミング') jump(T.tIn);
    else if (name === '位置' || name === '色') jump(Math.min(T.tOut - 0.5, T.tIn + 2.5));
    else if (name === 'モザイク' && S.mz[mzSel]) { var m = S.mz[mzSel]; if (vid.currentTime < m.t0 || vid.currentTime > m.t1) jump(m.t0 + 0.5); }
  }
  var top = document.querySelector('main').getBoundingClientRect().top + window.scrollY - document.querySelector('.top').offsetHeight - 8;
  if (window.innerWidth < 960 && window.scrollY > top) window.scrollTo(0, Math.max(0, top));
}
$('bBack').onclick = function () { goStep(cur - 1); };
$('bNext').onclick = function () { goStep(cur === steps.length - 1 ? 0 : cur + 1); };

// ------------------------------------------------------------ モザイクの画面
var MZ_UI = [['str', '濃さ', 0, 100, 1, '%'], ['w', '横の大きさ', 0.02, 1, 0.005, 'pct'], ['h', '縦の大きさ', 0.02, 1, 0.005, 'pct'],
  ['x', '横の場所', 0, 1, 0.002, 'pct'], ['y', '縦の場所', 0, 1, 0.002, 'pct'], ['fe', 'ふちのぼかし', 0, 100, 1, '%']];
function newMosaic() {
  var d = vid.duration || 10;
  return { x: 0.25, y: 0.4, w: 0.22, h: 0.3, shape: 'ellipse', str: 60, fe: 45, t0: videoFile ? +T.cutStart.toFixed(2) : 0, t1: videoFile ? +T.cutEnd.toFixed(2) : d };
}
// その時刻のモザイクの中心。顔の動きのデータ（trk）があれば、その位置＋ずらし（ox, oy）
function mzAt(m, t) {
  var k = m.trk && m.trk.k;
  if (!k || !k.length) return { x: m.x, y: m.y };
  var lo = 0, hi = k.length - 1, x, y;
  if (t <= k[0][0]) { x = k[0][1]; y = k[0][2]; }
  else if (t >= k[hi][0]) { x = k[hi][1]; y = k[hi][2]; }
  else {
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (k[mid][0] <= t) lo = mid; else hi = mid; }
    var a = k[lo], b = k[hi], f = (t - a[0]) / Math.max(1e-6, b[0] - a[0]);
    x = a[1] + (b[1] - a[1]) * f; y = a[2] + (b[2] - a[2]) * f;
  }
  return { x: x + (m.ox || 0), y: y + (m.oy || 0) };
}
function trkRange(m) { var k = m.trk.k; return k[0][0].toFixed(1) + '秒〜' + k[k.length - 1][0].toFixed(1) + '秒'; }
function buildMosaic() {
  var tabs = $('mzTabs'); tabs.innerHTML = '';
  S.mz.forEach(function (m, i) {
    tabs.appendChild(el('button', { class: 'mzt' + (i === mzSel ? ' on' : ''), text: 'モザイク' + (i + 1), onclick: function () { mzSel = i; buildMosaic(); } }));
  });
  var box = $('mzEdit'); box.innerHTML = '';
  setDragMode();
  var m = S.mz[mzSel]; if (!m) return;
  var wrap = el('div', { class: 'mzbox' });
  var seg = el('div', { class: 'seg', style: 'margin-bottom:6px' });
  [['ellipse', '丸'], ['rect', '四角']].forEach(function (o) {
    seg.appendChild(el('button', { class: m.shape === o[0] ? 'on' : '', text: o[1], onclick: function () { m.shape = o[0]; save(); buildMosaic(); } }));
  });
  wrap.appendChild(el('div', { class: 'row' }, [el('span', { style: 'font-size:12.5px;font-weight:700;color:var(--dim)', text: '形' }), el('div', { style: 'flex:1' }, [seg])]));
  mzRows = {};
  if (m.trk) {
    wrap.appendChild(el('div', { class: 'trkon' }, [el('b', { text: '顔を自動で追いかけています' }),
      el('span', { text: '（データ：' + trkRange(m) + '）ずれていたら、上の動画を指でなぞると全体を少しずらせます。' })]));
  }
  MZ_UI.forEach(function (d) {
    var k = d[0];
    if (m.trk && (k === 'x' || k === 'y')) return;
    var row = slider({ label: d[1], min: d[2], max: d[3], step: d[4], nudge: d[5] === 'pct' ? 0.01 : 1,
      fmt: function (v) { return d[5] === 'pct' ? Math.round(v * 100) + '%' : Math.round(v); },
      get: function () { return m[k]; }, set: function (v) { m[k] = v; save(); } });
    mzRows[k] = row; wrap.appendChild(row);
  });
  [['t0', '出す', 'この時間から'], ['t1', '消す', 'この時間まで']].forEach(function (d) {
    var k = d[0];
    wrap.appendChild(timeRow(d[1], d[2], function () { return +m[k]; }, function (v) { m[k] = v; save(); }, function () { return k === 't1' ? m[k] - 1.5 : m[k]; }));
  });
  wrap.appendChild(el('div', { class: 'row', style: 'margin-top:6px' }, [
    el('button', { class: 'btn sm', text: '最初から最後まで出す', onclick: function () { m.t0 = +T.cutStart.toFixed(2); m.t1 = +T.cutEnd.toFixed(2); save(); buildMosaic(); } }),
    el('button', { class: 'btn sm', text: '複製', onclick: function () { var c = JSON.parse(JSON.stringify(m)); c.x = Math.min(1, c.x + 0.05); c.y = Math.min(1, c.y + 0.05); S.mz.push(c); mzSel = S.mz.length - 1; save(); buildMosaic(); } }),
    el('button', { class: 'btn sm', style: 'color:var(--danger)', text: '消す', onclick: function () { S.mz.splice(mzSel, 1); mzSel = Math.min(mzSel, S.mz.length - 1); save(); buildMosaic(); } })]));
  if (m.trk) wrap.appendChild(el('div', { class: 'row', style: 'margin-top:6px' }, [
    el('button', { class: 'btn sm', text: 'ずらしを元に戻す', onclick: function () { m.ox = 0; m.oy = 0; save(); } }),
    el('button', { class: 'btn sm', text: '追いかけるのをやめる', onclick: function () { var c = mzAt(m, vid.currentTime || 0); m.x = c.x; m.y = c.y; delete m.trk; delete m.ox; delete m.oy; save(); buildMosaic(); } })]));
  box.appendChild(wrap);
}
var mzRows = {};
function syncMzSliders() { Object.keys(mzRows).forEach(function (k) { mzRows[k]._sync(); }); }
$('bMzAdd').onclick = function () { S.mz.push(newMosaic()); mzSel = S.mz.length - 1; save(); buildMosaic(); var m = S.mz[mzSel]; if (vid.currentTime < m.t0 || vid.currentTime > m.t1) jump(m.t0 + 0.5); };
// プレビューの上の指の操作
//  ・軽くタップ：再生／一時停止
//  ・「位置」の手順：文字・楽曲画像・Player をなぞって動かす、2本の指で大きさ
//  ・「モザイク」の手順：モザイクをなぞって動かす、2本の指で大きさ
function stepName() { return steps[cur] ? steps[cur].dataset.name : ''; }
function showTip(msg) { var t = $('tip'); if (!videoFile) return; t.textContent = msg; t.hidden = false; clearTimeout(showTip.h); showTip.h = setTimeout(function () { t.hidden = true; }, 1600); }
(function () {
  var pts = {}, g = null;
  function pos(e) { var b = ov.getBoundingClientRect(), r = contentRect(), dpr = ov.width / b.width; return { x: ((e.clientX - b.left) * dpr - r.x) / r.w, y: ((e.clientY - b.top) * dpr - r.y) / r.h, sx: e.clientX, sy: e.clientY }; }
  function mzHit(p) { for (var i = S.mz.length - 1; i >= 0; i--) { var m = S.mz[i], c = mzAt(m, vid.currentTime || 0); if (Math.abs(p.x - c.x) <= m.w / 2 + 0.03 && Math.abs(p.y - c.y) <= m.h / 2 + 0.03) return i; } return -1; }
  function mzBase(m) { return m.trk ? { x: m.ox || 0, y: m.oy || 0 } : { x: m.x, y: m.y }; } // 指で動かす元（顔を追いかけるモザイクは「ずらし」の量）
  function elHit(p) { // 位置の手順：押した所にある部品（文字・楽曲画像・Player）
    if (!PV) return null; var r = PV.r, x = p.x * r.w, y = p.y * r.h, best = null;
    PV.L.els.forEach(function (e) { var pad = 10; if (x >= e.x - pad && x <= e.x + e.cv.width + pad && y >= e.y - pad && y <= e.y + e.cv.height + pad) best = e.g; });
    return best;
  }
  function list() { return Object.keys(pts).map(function (k) { return pts[k]; }); }
  function dist(a, b) { return Math.hypot(a.sx - b.sx, a.sy - b.sy); }
  function startPinch() {
    var l = list(); if (l.length < 2) return;
    var d0 = Math.max(20, dist(l[0], l[1]));
    if (g && g.kind === 'mz' && S.mz[mzSel]) g = { kind: 'mzPinch', d0: d0, w: S.mz[mzSel].w, h: S.mz[mzSel].h };
    else if (g && g.kind === 'lay') g = { kind: 'layPinch', d0: d0, grp: g.grp, L: Object.assign({}, S.layout) };
  }
  ov.addEventListener('pointerdown', function (e) {
    if (!videoFile) return;
    var p = pos(e); pts[e.pointerId] = p;
    try { ov.setPointerCapture(e.pointerId); } catch (x) {}
    if (list().length >= 2) { startPinch(); e.preventDefault(); return; }
    var n = stepName();
    if (n === 'モザイク' && S.mz.length) {
      var h = mzHit(p); if (h >= 0 && h !== mzSel) { mzSel = h; buildMosaic(); }
      if (mzSel >= 0 && S.mz[mzSel]) { var b0 = mzBase(S.mz[mzSel]); g = { kind: 'mz', p: p, x: b0.x, y: b0.y, moved: false }; e.preventDefault(); return; }
    }
    if (n === '位置') {
      var grp = elHit(p);
      if (grp) { g = { kind: 'lay', grp: grp, p: p, L: Object.assign({}, S.layout), moved: false }; e.preventDefault(); return; }
    }
    g = { kind: 'tap', p: p, moved: false };
  });
  ov.addEventListener('pointermove', function (e) {
    if (!pts[e.pointerId]) return; var p = pos(e); pts[e.pointerId] = p;
    if (!g) return;
    if (g.p && Math.abs(p.sx - g.p.sx) + Math.abs(p.sy - g.p.sy) > 6) g.moved = true;
    var l = list();
    if (g.kind === 'mzPinch' && l.length >= 2) {
      var k = dist(l[0], l[1]) / g.d0, m = S.mz[mzSel];
      m.w = Math.max(0.02, Math.min(1, g.w * k)); m.h = Math.max(0.02, Math.min(1, g.h * k)); syncMzSliders();
    } else if (g.kind === 'layPinch' && l.length >= 2) {
      var k2 = dist(l[0], l[1]) / g.d0, L = S.layout, cl = function (v, a, b) { return Math.max(a, Math.min(b, Math.round(v))); };
      if (g.grp === 'jacket') L.jSize = cl(g.L.jSize * k2, 80, 560);
      else if (g.grp === 'player') L.pSize = cl(g.L.pSize * k2, 14, 80);
      else { L.textSize = cl(g.L.textSize * k2, 14, 64); L.lineGap = cl(g.L.lineGap * k2, 18, 90); }
      syncLayout(); rebuildPreview();
    } else if (g.kind === 'mz') {
      var mm = S.mz[mzSel]; if (!mm) return;
      if (mm.trk) { mm.ox = Math.max(-0.5, Math.min(0.5, g.x + p.x - g.p.x)); mm.oy = Math.max(-0.5, Math.min(0.5, g.y + p.y - g.p.y)); }
      else { mm.x = Math.max(0, Math.min(1, g.x + p.x - g.p.x)); mm.y = Math.max(0, Math.min(1, g.y + p.y - g.p.y)); syncMzSliders(); }
    } else if (g.kind === 'lay') {
      // 動画の高さ 720 を基準にした大きさに直す
      var dx = (p.x - g.p.x) * PV.r.w * 720 / PV.r.h, dy = (p.y - g.p.y) * 720, sg = sideNow() === 'left' ? 1 : -1, L2 = S.layout, c2 = function (v, a, b) { return Math.max(a, Math.min(b, Math.round(v))); };
      if (g.grp === 'jacket') { L2.jX = c2(g.L.jX + sg * dx, -240, 240); L2.jTop = c2(g.L.jTop + dy, 0, 620); }
      else {
        var nm = c2(g.L.margin + sg * dx, 0, 240);
        L2.margin = nm; L2.jX = c2(g.L.jX - (nm - g.L.margin), -240, 240); // 楽曲画像はその場に残す
        if (g.grp === 'text') L2.textTop = c2(g.L.textTop + dy, 0, 300); else L2.pBottom = c2(g.L.pBottom - dy, 0, 400);
      }
      syncLayout(); rebuildPreview();
    }
  });
  function end(e) {
    var had = !!pts[e.pointerId]; delete pts[e.pointerId];
    if (!had || !g) return;
    if (list().length === 1 && (g.kind === 'mzPinch' || g.kind === 'layPinch')) { // 2本指の片方を離した：残りの指で続けて動かせるように
      var q = list()[0];
      g = g.kind === 'mzPinch' ? { kind: 'mz', p: q, x: mzBase(S.mz[mzSel]).x, y: mzBase(S.mz[mzSel]).y, moved: true } : { kind: 'lay', grp: g.grp, p: q, L: Object.assign({}, S.layout), moved: true };
      save(); return;
    }
    if (list().length) return;
    if (g.kind === 'tap' && !g.moved && e.type === 'pointerup') { if (vid.paused) vid.play(); else vid.pause(); }
    if (g.kind !== 'tap') save();
    g = null;
  }
  ov.addEventListener('pointerup', end); ov.addEventListener('pointercancel', end);
})();
function setDragMode() { // 指で動かせる手順では、画面のスクロールより指の操作を優先する
  var n = stepName(), on = videoFile && (n === '位置' || (n === 'モザイク' && mzSel >= 0 && !!S.mz[mzSel]));
  ov.classList.toggle('drag', !!on);
}

// ------------------------------------------------------------ 入力
['title', 'artist', 'level', 'player'].forEach(function (k) {
  var i = $('t' + k[0].toUpperCase() + k.slice(1)); i.value = S[k];
  i.addEventListener('input', function () { S[k] = i.value.trim(); rebuildPreview(); save(); });
});
$('sideSeg').addEventListener('click', function (e) { var v = e.target.dataset && e.target.dataset.v; if (!v) return; S.side = v; buildLayout(); rebuildPreview(); save(); });
$('bResetLayout').onclick = function () { S.layout = Object.assign({}, DEF_LAYOUT); S.side = 'auto'; buildLayout(); rebuildPreview(); save(); };
$('oRes').value = S.res; $('oRate').value = S.rate; $('oFps').value = S.fps;
$('oFps').onchange = function () { S.fps = this.value; save(); };
$('oRes').onchange = function () { S.res = this.value; save(); };
$('oRate').onchange = function () { S.rate = this.value; save(); };
$('inVideo').addEventListener('change', function () {
  var f = this.files && this.files[0]; if (!f) return;
  videoFile = f; media = null; A = null; $('found').className = 'found';
  vid.src = URL.createObjectURL(f); $('ph').hidden = true;
  primeVideo();
  $('fVideo').classList.add('ok'); $('fVideo').querySelector('small').textContent = f.name;
  vid.onloadedmetadata = function () {
    var d = vid.duration || 10;
    T = { cutStart: 0, tIn: Math.min(1, d), tOut: Math.max(0, d - 1), cutEnd: d, fade: 1.5 };
    S.mz = S.mz.filter(function (m) { return !m.trk || Math.abs((m.trk.dur || 0) - d) < 0.6; }); // 別の動画の顔のデータは使えないので消す
    S.mz.forEach(function (m) { if (!m.trk) { m.t0 = 0; m.t1 = d; } });
    mzSel = Math.min(mzSel, S.mz.length - 1);
    refreshTiming(); rebuildPreview(); updateButtons(); buildMosaic();
  };
});
$('inJacket').addEventListener('change', function () {
  var f = this.files && this.files[0]; if (!f) return;
  var img = new Image();
  img.onload = function () {
    jacketImg = img; autoPal = palFromHue(jacketHue(img));
    var ic = $('fJacket').querySelector('.ic'); ic.innerHTML = ''; ic.appendChild(el('img', { src: img.src }));
    $('fJacket').classList.add('ok'); $('fJacket').querySelector('small').textContent = f.name;
    buildColors(); rebuildPreview(); updateButtons();
  };
  img.src = URL.createObjectURL(f);
});
$('bPlay').onclick = function () { if (vid.paused) vid.play(); else vid.pause(); };
vid.addEventListener('play', function () { $('bPlay').textContent = '❚❚'; });
vid.addEventListener('pause', function () { $('bPlay').textContent = '▶'; });
$('seek').addEventListener('input', function () { seeking = true; if (vid.duration) vid.currentTime = this.value * vid.duration; });
$('seek').addEventListener('change', function () { seeking = false; });
Array.prototype.forEach.call(document.querySelectorAll('[data-step]'), function (b) {
  hold(b, function () { vid.pause(); jump((vid.currentTime || 0) + parseFloat(b.dataset.step)); });
});
// 文字を入力している間は、動画を上に固定しない（キーボードで入力欄が隠れないように）
document.addEventListener('focusin', function (e) { if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'file' && e.target.type !== 'checkbox' && e.target.type !== 'color') document.body.classList.add('typing'); });
document.addEventListener('focusout', function () { setTimeout(function () { var a = document.activeElement; if (!a || !/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) document.body.classList.remove('typing'); }, 50); });
window.addEventListener('resize', rebuildPreview);
var canCodec = typeof VideoDecoder !== 'undefined' && typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';
if (!canCodec) $('noCodec').hidden = false;
function updateButtons() { $('bDetect').disabled = !videoFile || !canCodec; $('bExport').disabled = !videoFile || !canCodec; $('bProxy').disabled = !videoFile || !canCodec; }

// ------------------------------------------------------------ 動画の読み込み（mp4box）
// 動画ファイルの中の大きな箱（ftyp / moov / mdat …）の位置を調べる。映像の中身（mdat）は読まない
async function topBoxes(file) {
  var pos = 0, out = [];
  while (pos + 8 <= file.size) {
    var dv = new DataView(await file.slice(pos, pos + 16).arrayBuffer());
    var size = dv.getUint32(0), type = String.fromCharCode(dv.getUint8(4), dv.getUint8(5), dv.getUint8(6), dv.getUint8(7)), hdr = 8;
    if (size === 1) { size = dv.getUint32(8) * 4294967296 + dv.getUint32(12); hdr = 16; }
    else if (size === 0) size = file.size - pos;
    if (size < 8) break;
    out.push({ type: type, pos: pos, size: size, hdr: hdr }); pos += size;
  }
  return out;
}
function demux(file) {
  if (media && media.file === file) return Promise.resolve(media);
  return topBoxes(file).then(async function (bx) {
    if (!bx.some(function (b) { return b.type === 'moov'; })) throw new Error('動画を読めませんでした（mp4 / mov を使ってください）');
    var mp4 = MP4Box.createFile(), out = { file: file, v: null, a: null, vs: [], as: [] }, err = null, moovBuf = null;
    mp4.onError = function () { err = new Error('動画を読めませんでした（mp4 / mov を使ってください）'); };
    mp4.onReady = function (info) {
      var vt = info.videoTracks[0], at = info.audioTracks[0];
      if (!vt) { err = new Error('映像が見つかりませんでした'); return; }
      out.v = { id: vt.id, codec: vt.codec, w: vt.video.width, h: vt.video.height, ts: vt.timescale, n: vt.nb_samples, dur: vt.duration / vt.timescale, desc: trackDesc(mp4, vt.id), off: editOff(mp4, vt.id) };
      out.v.fps = vt.nb_samples / out.v.dur;
      out.vs = mp4.getTrackSamplesInfo(vt.id).slice();
      if (at) {
        out.a = { id: at.id, codec: at.codec, rate: at.audio.sample_rate, ch: at.audio.channel_count, ts: at.timescale, desc: audioDesc(mp4, at.id, moovBuf, at.audio.sample_rate, at.audio.channel_count), off: editOff(mp4, at.id) };
        out.as = mp4.getTrackSamplesInfo(at.id).slice();
      }
    };
    for (var i = 0; i < bx.length; i++) {
      var b = bx[i], len = b.type === 'mdat' ? b.hdr : b.size; // mdat は頭の部分だけ渡す
      var ab = await file.slice(b.pos, b.pos + len).arrayBuffer(); ab.fileStart = b.pos;
      if (b.type === 'moov') moovBuf = ab.slice(0);
      mp4.appendBuffer(ab);
      if (out.v || err) break;
    }
    mp4.flush();
    if (err) throw err;
    if (!out.v) throw new Error('動画を読めませんでした');
    media = out; return out;
  });
}
// samples[i0..i1) の中身をファイルから読む（となり合う所はまとめて読む）
async function fetchData(file, arr, i0, i1) {
  var i = i0;
  while (i < i1) {
    if (arr[i].data) { i++; continue; }
    var st = arr[i].offset, en = st + arr[i].size, j = i + 1;
    while (j < i1 && !arr[j].data && arr[j].offset >= en && arr[j].offset - en < 262144 && arr[j].offset + arr[j].size - st < 8388608) { en = arr[j].offset + arr[j].size; j++; }
    var buf = new Uint8Array(await file.slice(st, en).arrayBuffer());
    for (var k = i; k < j; k++) arr[k].data = buf.subarray(arr[k].offset - st, arr[k].offset - st + arr[k].size);
    i = j;
  }
}
function dropData(arr) { for (var i = 0; i < arr.length; i++) arr[i].data = null; }
function editOff(mp4, id) { // 編集リストで飛ばす最初の部分（プレイヤーの時刻に合わせる）
  try { var tk = mp4.getTrackById(id), e = tk.edts.elst.entries; for (var i = 0; i < e.length; i++) if (e[i].media_time >= 0) return e[i].media_time / tk.mdia.mdhd.timescale; } catch (x) {}
  return 0;
}
function trackDesc(mp4, id) {
  var trak = mp4.getTrackById(id), es = trak.mdia.minf.stbl.stsd.entries;
  for (var i = 0; i < es.length; i++) {
    var box = es[i].avcC || es[i].hvcC || es[i].vpcC || es[i].av1C;
    if (box) { var st = new DataStream(undefined, 0, DataStream.BIG_ENDIAN); box.write(st); return new Uint8Array(st.buffer, 8); }
  }
  return undefined;
}
function audioDesc(mp4, id, moov, rate, ch) {
  try { var e = mp4.getTrackById(id).mdia.minf.stbl.stsd.entries[0]; return new Uint8Array(e.esds.esd.descs[0].descs[0].data); } catch (er) {}
  // iPhone の .mov は音の設定の書き方が違い、mp4box が読めないことがある → 自分で esds を探して読む
  try { var d = esdsFromMoov(new Uint8Array(moov)); if (d && d.length) return d; } catch (er) {}
  // それでも無ければ、AAC-LC として作る
  var fi = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350].indexOf(rate);
  if (fi < 0) return undefined;
  var v = (2 << 11) | (fi << 7) | ((ch || 2) << 3); return new Uint8Array([v >> 8, v & 255]);
}
function esdsFromMoov(b) {
  for (var i = 4; i + 4 < b.length; i++) {
    if (b[i] !== 0x65 || b[i + 1] !== 0x73 || b[i + 2] !== 0x64 || b[i + 3] !== 0x73) continue; // 'esds'
    var p = i + 8, end = Math.min(b.length, i - 4 + ((b[i - 4] << 24) >>> 0) + (b[i - 3] << 16) + (b[i - 2] << 8) + b[i - 1]);
    var r = readDesc(b, p, end); if (r) return r;
  }
  return null;
  function len(q) { var n = 0, k = 0; while (k < 4) { var c = b[q.p++]; n = (n << 7) | (c & 127); k++; if (!(c & 128)) break; } return n; }
  function readDesc(b2, p0, e0) {
    var q = { p: p0 };
    while (q.p < e0) {
      var tag = b2[q.p++], n = len(q), st = q.p;
      if (tag === 3) { var fl = b2[st + 2], o = st + 3; if (fl & 128) o += 2; if (fl & 64) o += 1 + b2[o]; if (fl & 32) o += 2; var r = readDesc(b2, o, st + n); if (r) return r; }
      else if (tag === 4) { var r2 = readDesc(b2, st + 13, st + n); if (r2) return r2; }
      else if (tag === 5) return b2.slice(st, st + n);
      q.p = st + n;
    }
    return null;
  }
}
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
// 何かが起きたら起こしてもらう（setTimeout で少しずつ待つと、iPhone では1回に4ミリ秒以上かかり、何千コマ分も積み重なって遅くなる）
function Waker() { this.r = null; }
Waker.prototype.wait = function () { var me = this; return new Promise(function (r) { me.r = r; }); };
Waker.prototype.wake = function () { var r = this.r; if (r) { this.r = null; r(); } };
// tFrom〜tTo の映像を1コマずつ handle(frame, 秒) に渡す
function decodeRange(m, tFrom, tTo, handle, prog) {
  return new Promise(function (resolve, reject) {
    var q = [], err = null, flushed = false, flushing = false, wk = new Waker(), lastP = 0;
    var dec = new VideoDecoder({ output: function (f) { q.push(f); wk.wake(); }, error: function (e) { err = e; wk.wake(); } });
    dec.configure({ codec: m.v.codec, codedWidth: m.v.w, codedHeight: m.v.h, description: m.v.desc });
    var vs = m.vs, i0 = 0, end = vs.length, i;
    var off = m.v.off || 0;
    for (i = 0; i < vs.length; i++) { if (vs[i].is_sync && vs[i].cts / vs[i].timescale - off <= tFrom) i0 = i; }
    for (i = i0; i < vs.length; i++) { if (vs[i].dts / vs[i].timescale - off > tTo + 1.5) { end = i; break; } }
    var k = i0, loaded = i0, pf = null, pfS = -1, pfE = -1;
    async function load() { // 次の分を読む（さらにその次の分も先に読み始めておく）
      if (pf && pfS === k) { await pf; loaded = pfE; } else { loaded = Math.min(end, k + 90); await fetchData(m.file, vs, k, loaded); }
      pfS = loaded; pfE = Math.min(end, loaded + 90); pf = pfE > pfS ? fetchData(m.file, vs, pfS, pfE) : null;
    }
    (async function loop() {
      try {
        while (true) {
          if (err) throw err;
          while (k < end && dec.decodeQueueSize < 8 && q.length < 4) {
            if (k >= loaded) await load();
            var s = vs[k++];
            dec.decode(new EncodedVideoChunk({ type: s.is_sync ? 'key' : 'delta', timestamp: Math.round(1e6 * (s.cts / s.timescale - off)), duration: Math.round(1e6 * s.duration / s.timescale), data: s.data }));
            s.data = null; // 使い終わった中身はすぐ手放す
          }
          if (k >= end && !flushing) { flushing = true; dec.flush().then(function () { flushed = true; wk.wake(); }, function (e) { err = e; wk.wake(); }); }
          if (q.length) {
            var f = q.shift(), t = f.timestamp / 1e6;
            try { if (t >= tFrom - 0.001 && t <= tTo + 0.001) await handle(f, t); } finally { f.close(); }
            var now = performance.now();
            if (prog && now - lastP > 250) { lastP = now; prog(Math.min(1, (t - tFrom) / Math.max(0.001, tTo - tFrom))); }
            continue;
          }
          if (flushed) break;
          if (err) throw err;
          await wk.wait();
        }
        try { dec.close(); } catch (e) {}
        dropData(vs);
        resolve();
      } catch (e) { q.forEach(function (f) { try { f.close(); } catch (x) {} }); try { dec.close(); } catch (x) {} dropData(vs); reject(e); }
    })();
  });
}

// ------------------------------------------------------------ 自動検出（Python 版と同じ手がかり）
// 紫のリング＝プレイ画面 / 外周ボタンの黄色＝押した光（最初のノーツ）/ 外周ボタンの赤＝AP演出
// 書き出し・自動検出の間は画面が消えないようにする（画面が消えたり別のアプリに切り替えると、iPhone では処理が止まる）
var wakeLock = null, busy = 0;
function requestLock() {
  try { if (busy && !wakeLock && navigator.wakeLock) navigator.wakeLock.request('screen').then(function (w) { if (!busy) { w.release(); return; } wakeLock = w; w.addEventListener('release', function () { wakeLock = null; }); }).catch(function () {}); } catch (e) {}
}
function keepAwake(on) {
  busy = Math.max(0, busy + (on ? 1 : -1));
  if (busy) requestLock(); else if (wakeLock) { try { wakeLock.release(); } catch (e) {} wakeLock = null; }
}
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') requestLock(); });
$('bDetect').onclick = function () {
  var btn = this; btn.disabled = true; $('dProg').hidden = false; setP('d', 0, '動画を読み込み中…'); keepAwake(true);
  demux(videoFile).then(function (m) { return detect(m); }).then(function (r) {
    A = r;
    if (r.first != null) { T.tIn = Math.max(0, r.first - 0.3); T.cutStart = Math.max(0, r.first - 12); }
    if (r.ap != null) T.tOut = Math.max(T.tIn + 1, r.ap - 1.0);
    T.cutEnd = m0().v.dur;
    refreshTiming(); rebuildPreview();
    var f = $('found'); f.className = 'found on';
    f.innerHTML = '最初のノーツ <b>' + (r.first != null ? fmt(r.first) : '見つからず') + '</b>　APマーク <b>' + (r.ap != null ? fmt(r.ap) : '見つからず') +
      '</b><br>空いている側：<b>' + (r.side === 'left' ? '左' : '右') + '</b>' + (r.first == null || r.ap == null ? '<br><span class="err">見つからなかったところは、プレビューで探して「今」で入れてください。</span>' : '');
    setP('d', 1, '見つけました。プレビューで確かめて、ずれていたら直してください。');
    if (r.first != null) jump(T.tIn);
  }).catch(function (e) { setP('d', 0, ''); $('dMsg').innerHTML = '<span class="err">' + (e.message || e) + '</span>'; })
    .then(function () { btn.disabled = false; keepAwake(false); });
};
function m0() { return media; }
function setP(w, p, msg) { $(w + 'Prog').querySelector('i').style.width = Math.round(p * 100) + '%'; if (msg != null) $(w + 'Msg').textContent = msg; }
async function detect(m) {
  var W = 320, H = 180, c = document.createElement('canvas'); c.width = W; c.height = H;
  var cx = c.getContext('2d', { willReadFrequently: true });
  var N = m.vs.length, times = new Float32Array(N), purple = new Float32Array(N), ybits = new Uint8Array(N * 1800), rbits = new Uint8Array(N * 1800);
  var buckets = {}, n = 0, dur = m.v.dur;
  var lastT = -1;
  await decodeRange(m, 0, dur, function (f, t) {
    if (n >= N) return;
    if (t - lastT < 1 / 31) return; // 60コマの動画は1コマおきに調べる（1/30秒の細かさで十分）
    lastT = t;
    cx.drawImage(f, 0, 0, W, H);
    var d = cx.getImageData(0, 0, W, H).data, pc = 0, sec = Math.floor(t), bk = buckets[sec];
    if (!bk) bk = buckets[sec] = { a: new Uint16Array(W * H), n: 0 };
    bk.n++;
    var base = n * 1800;
    for (var y = 0, i = 0; y < H; y++) for (var x = 0; x < W; x++, i += 4) {
      var R0 = d[i], G0 = d[i + 1], B0 = d[i + 2], vv = R0 > G0 ? (R0 > B0 ? R0 : B0) : (G0 > B0 ? G0 : B0);
      if (vv <= 90) continue;
      var mn = R0 < G0 ? (R0 < B0 ? R0 : B0) : (G0 < B0 ? G0 : B0), df = vv - mn, ss = 255 * df / vv, hh = 0;
      if (ss <= 80) continue;
      if (vv === R0) hh = 60 * (G0 - B0) / df; else if (vv === G0) hh = 120 + 60 * (B0 - R0) / df; else hh = 240 + 60 * (R0 - G0) / df;
      if (hh < 0) hh += 360; hh /= 2;
      if (hh > 125 && hh < 160 && ss > 80 && vv > 90) { pc++; bk.a[y * W + x]++; }
      var b = (y >> 1) * 160 + (x >> 1);
      if (hh > 20 && hh < 38 && ss > 120 && vv > 170) ybits[base + (b >> 3)] |= 1 << (b & 7);
      if ((hh < 14 || hh > 170) && ss > 150 && vv > 150) rbits[base + (b >> 3)] |= 1 << (b & 7);
    }
    times[n] = t; purple[n] = pc / (W * H) * 100; n++;
  }, function (p) { setP('d', p * 0.95, '映像を調べています… ' + Math.round(p * 100) + '%'); });
  // プレイ画面の区間（紫のリングが続いているいちばん長いところ）
  var fps = Math.max(1, n / Math.max(1, dur)), win = Math.max(1, Math.round(fps * 2)), sm = new Float32Array(n), acc = 0, i, j;
  for (i = 0; i < n; i++) { acc += purple[i]; if (i >= win) acc -= purple[i - win]; sm[Math.max(0, i - (win >> 1))] = acc / Math.min(i + 1, win); }
  var best = [0, 0], st = -1;
  for (i = 0; i <= n; i++) { var on = i < n && sm[i] > 0.6; if (on && st < 0) st = i; if (!on && st >= 0) { if (i - st > best[1] - best[0]) best = [st, i]; st = -1; } }
  if (best[1] - best[0] < fps * 5) throw new Error('プレイ画面が見つかりませんでした。タイミングは手で入れてください。');
  var ps = times[best[0]], pe = times[Math.min(n - 1, best[1])];
  // リングの位置
  var sum = new Float32Array(W * H), cnt = 0;
  Object.keys(buckets).forEach(function (k) { var s = +k; if (s >= ps + 2 && s <= pe - 2) { var b = buckets[k]; for (var q = 0; q < W * H; q++) sum[q] += b.a[q] / b.n; cnt++; } });
  var mk = new Uint8Array(W * H); for (i = 0; i < W * H; i++) mk[i] = cnt && sum[i] / cnt > 0.3 ? 1 : 0;
  mk = morph(morph(mk, W, H, 2, true), W, H, 2, false);
  var bb = largestBox(mk, W, H);
  if (!bb) throw new Error('画面の位置が分かりませんでした。');
  var ccx = (bb[0] + bb[2]) / 2, ccy = (bb[1] + bb[3]) / 2, ax = (bb[2] - bb[0] + 1), ay = (bb[3] - bb[1] + 1);
  var hw = ax / 2 * 1.75, leftEdge = (ccx - hw) / W, rightEdge = (ccx + hw) / W;
  // 外周ボタンの帯（160×90）
  var ann = new Uint8Array(160 * 90);
  for (var yy = 0; yy < 90; yy++) for (var xx = 0; xx < 160; xx++) {
    var dx = (xx * 2 + 1 - ccx), dy = (yy * 2 + 1 - ccy);
    var ro = (dx * dx) / Math.pow(ax * 0.875, 2) + (dy * dy) / Math.pow(ay * 0.8, 2), ri = (dx * dx) / Math.pow(ax * 0.55, 2) + (dy * dy) / Math.pow(ay * 0.525, 2);
    ann[yy * 160 + xx] = ro <= 1 && ri > 1 ? 1 : 0;
  }
  function count(bits, f) { var c2 = 0, base = f * 1800; for (var q = 0; q < 14400; q++) if (ann[q] && (bits[base + (q >> 3)] >> (q & 7) & 1)) c2++; return c2; }
  var first = null, ap = null;
  for (i = 0; i < n; i++) { if (times[i] >= ps && times[i] <= ps + 30 && count(ybits, i) >= 4) { first = times[i]; break; } }
  for (i = 0; i < n; i++) { if (times[i] >= pe - 4 && times[i] <= pe + 5 && count(rbits, i) >= 10) { ap = times[i]; break; } }
  var freeL = Math.max(0.05, leftEdge), freeR = Math.max(0.05, 1 - rightEdge);
  return { ps: ps, pe: pe, first: first, ap: ap, side: freeL >= freeR ? 'left' : 'right', freeL: freeL, freeR: freeR };
}
function morph(a, w, h, r, dil) {
  var o = new Uint8Array(a.length);
  for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
    var v = dil ? 0 : 1;
    for (var dy = -r; dy <= r && (dil ? !v : v); dy++) for (var dx = -r; dx <= r; dx++) {
      var yy = y + dy, xx = x + dx, p = (yy < 0 || yy >= h || xx < 0 || xx >= w) ? 0 : a[yy * w + xx];
      if (dil && p) { v = 1; break; } if (!dil && !p) { v = 0; break; }
    }
    o[y * w + x] = v;
  }
  return o;
}
function largestBox(m, w, h) {
  var lab = new Int32Array(w * h), best = null, bestA = 0, st = [];
  for (var i = 0; i < w * h; i++) {
    if (!m[i] || lab[i]) continue;
    var x0 = w, y0 = h, x1 = 0, y1 = 0; st.push(i); lab[i] = 1;
    while (st.length) {
      var p = st.pop(), x = p % w, y = (p / w) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      [p - 1, p + 1, p - w, p + w, p - w - 1, p - w + 1, p + w - 1, p + w + 1].forEach(function (q) { if (q >= 0 && q < w * h && m[q] && !lab[q] && Math.abs((q % w) - x) <= 1) { lab[q] = 1; st.push(q); } });
    }
    var ar = (x1 - x0 + 1) * (y1 - y0 + 1); if (ar > bestA) { bestA = ar; best = [x0, y0, x1, y1]; }
  }
  return best;
}

// ------------------------------------------------------------ 書き出し
var outBlob = null, outName = 'maimai.mp4';
// Claude に送る用の小さい動画（顔の動きを調べるため）：動画全体を 360p・15コマ・音なし・文字なしで
async function exportProxy() {
  var m = await demux(videoFile);
  var sw = m.v.w, sh = m.v.h, OH = 360, OW = Math.round(sw * OH / sh / 2) * 2, fps = Math.min(15, m.v.fps), step = 1 / fps, nextT = 0;
  var canvas = document.createElement('canvas'); canvas.width = OW; canvas.height = OH;
  var cx = canvas.getContext('2d', { alpha: false }); cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high';
  var vcfg = await pickVideoCodec(OW, OH, 700000, fps);
  var sink = new BlobSink();
  var mux = new Mp4Muxer.Muxer({ target: new Mp4Muxer.StreamTarget({ onData: function (d, p) { sink.write(d, p); }, chunked: true, chunkSize: 4 * 1048576 }),
    video: { codec: 'avc', width: OW, height: OH }, fastStart: false, firstTimestampBehavior: 'offset' });
  var encErr = null, ewk = new Waker();
  var enc = new VideoEncoder({ output: function (ch, meta) { mux.addVideoChunk(ch, meta); ewk.wake(); }, error: function (e) { encErr = e; ewk.wake(); } });
  enc.configure(vcfg);
  var nf = 0, gop = Math.round(fps * 2);
  await decodeRange(m, 0, m.v.dur, async function (f, t) {
    if (encErr) throw encErr;
    if (t < nextT - step * 0.5) return;
    var ts = nextT; nextT += step; if (nextT < t - step * 0.5) nextT = t + step;
    cx.drawImage(f, 0, 0, OW, OH);
    var vf = new VideoFrame(canvas, { timestamp: Math.round(ts * 1e6), duration: Math.round(1e6 / fps) });
    enc.encode(vf, { keyFrame: nf % gop === 0 }); vf.close(); nf++;
    while (enc.encodeQueueSize > 6 && !encErr) await ewk.wait();
  }, function (p) { setP('px', p * 0.97, '書き出し中… ' + Math.round(p * 100) + '%'); });
  await enc.flush(); enc.close();
  if (encErr) throw encErr;
  mux.finalize();
  return sink.blob('video/mp4');
}
var pxBlob = null, pxName = '';
$('bProxy').onclick = function () {
  if (!videoFile) return;
  var btn = this; btn.disabled = true; $('pxProg').hidden = false; $('pxRes').hidden = true; setP('px', 0, '準備中…'); keepAwake(true); vid.pause();
  exportProxy().then(function (blob) {
    pxBlob = blob; pxName = ((S.title || 'maimai') + '_トラッキング用').replace(/[\\/:*?"<>|#&'%]/g, '_') + '.mp4';
    setP('px', 1, 'できました（' + (blob.size / 1048576).toFixed(1) + 'MB）。保存して、Claude に送ってください。');
    $('pxRes').hidden = false;
    $('bPxShare').hidden = !(navigator.canShare && navigator.canShare({ files: [new File([blob], pxName, { type: 'video/mp4' })] }));
  }).catch(function (e) { console.error(e); $('pxMsg').innerHTML = '<span class="err">書き出せませんでした：' + (e.message || e) + '</span>'; })
    .then(function () { btn.disabled = false; keepAwake(false); });
};
$('bPxSave').onclick = function () { if (!pxBlob) return; var a = el('a', { href: URL.createObjectURL(pxBlob), download: pxName }); document.body.appendChild(a); a.click(); a.remove(); };
$('bPxShare').onclick = function () { if (!pxBlob) return; navigator.share({ files: [new File([pxBlob], pxName, { type: 'video/mp4' })] }).catch(function () {}); };
// Claude から受け取った「顔の動きのデータ」（.json）を読み込む → 顔を追いかけるモザイクを足す
$('inTrack').addEventListener('change', function () {
  var f = this.files && this.files[0]; this.value = ''; if (!f) return;
  f.text().then(function (txt) {
    var d = JSON.parse(txt);
    if (!d || d.type !== 'handcam-face-track' || !Array.isArray(d.keys) || d.keys.length < 2) throw new Error('顔の動きのデータではないようです');
    var k = d.keys.filter(function (r) { return Array.isArray(r) && r.length >= 3 && isFinite(r[0]) && isFinite(r[1]) && isFinite(r[2]); })
      .map(function (r) { return [+(+r[0]).toFixed(3), +(+r[1]).toFixed(4), +(+r[2]).toFixed(4), +(+(r[3] || 0)).toFixed(4), +(+(r[4] || 0)).toFixed(4)]; })
      .sort(function (a, b) { return a[0] - b[0]; });
    if (k.length < 2) throw new Error('データの中身が足りません');
    var dur = +(d.dur || 0), vd = vid.duration || 0;
    if (videoFile && dur && vd && Math.abs(dur - vd) > 0.6) {
      if (!confirm('このデータは長さ ' + dur.toFixed(1) + ' 秒の動画のものです。今の動画（' + vd.toFixed(1) + ' 秒）とちがいます。このまま使いますか？')) return;
    }
    var mw = 0, mh = 0; k.forEach(function (r) { mw = Math.max(mw, r[3]); mh = Math.max(mh, r[4]); });
    var m = newMosaic();
    m.trk = { dur: dur || vd, k: k }; m.ox = 0; m.oy = 0;
    m.w = Math.min(1, Math.max(0.05, mw * 1.15 || 0.2)); m.h = Math.min(1, Math.max(0.05, mh * 1.15 || 0.3));
    m.t0 = +Math.max(0, k[0][0] - 0.1).toFixed(2); m.t1 = +(k[k.length - 1][0] + 0.1).toFixed(2);
    m.x = k[0][1]; m.y = k[0][2]; m.str = Math.max(m.str, 80);
    S.mz.push(m); mzSel = S.mz.length - 1; save(); buildMosaic();
    var t = vid.currentTime || 0; if (t < m.t0 || t > m.t1) jump(m.t0 + 0.5);
    showTip('顔を追いかけるモザイクを足しました');
  }).catch(function (e) { alert('読み込めませんでした：' + (e.message || e)); });
});
$('bExport').onclick = function () {
  var btn = this; btn.disabled = true; $('res').className = 'res'; $('eProg').hidden = false; setP('e', 0, '準備中…'); keepAwake(true);
  vid.pause();
  exportVideo().then(function (blob) {
    outBlob = blob;
    outName = ((S.title || 'maimai') + (S.player ? '_' + S.player : '')).replace(/[\\/:*?"<>|#&'%]/g, '_') + '.mp4';
    $('outVid').src = URL.createObjectURL(blob);
    $('res').className = 'res on';
    var f = new File([blob], outName, { type: 'video/mp4' });
    $('bShare').hidden = !(navigator.canShare && navigator.canShare({ files: [f] }));
    setP('e', 1, 'できました（' + (blob.size / 1048576).toFixed(0) + 'MB）。「保存する」で端末に保存できます。');
  }).catch(function (e) { console.error(e); $('eMsg').innerHTML = '<span class="err">書き出せませんでした：' + (e.message || e) + '</span>'; })
    .then(function () { btn.disabled = false; keepAwake(false); });
};
$('bSave').onclick = function () {
  if (!outBlob) return;
  var a = el('a', { href: URL.createObjectURL(outBlob), download: outName }); document.body.appendChild(a); a.click(); a.remove();
};
$('bShare').onclick = function () {
  if (!outBlob) return;
  navigator.share({ files: [new File([outBlob], outName, { type: 'video/mp4' })] }).catch(function () {});
};
// 書き込まれた位置どおりに Blob をつなげて持つ（あとから前の方を書き直されても直せる）
function BlobSink() { this.parts = []; this.size = 0; }
BlobSink.prototype.write = function (data, pos) {
  var b = new Blob([data]), end = pos + data.byteLength;
  if (pos === this.size) { this.parts.push({ pos: pos, b: b }); this.size = end; return; }
  if (pos > this.size) { this.parts.push({ pos: this.size, b: new Blob([new Uint8Array(pos - this.size)]) }); this.parts.push({ pos: pos, b: b }); this.size = end; return; }
  var np = [];
  this.parts.forEach(function (p) {
    var pe = p.pos + p.b.size;
    if (pe <= pos || p.pos >= end) { np.push(p); return; }
    if (p.pos < pos) np.push({ pos: p.pos, b: p.b.slice(0, pos - p.pos) });
    if (pe > end) np.push({ pos: end, b: p.b.slice(end - p.pos) });
  });
  np.push({ pos: pos, b: b });
  np.sort(function (x, y) { return x.pos - y.pos; });
  this.parts = np; this.size = Math.max(this.size, end);
};
BlobSink.prototype.blob = function (type) { return new Blob(this.parts.map(function (p) { return p.b; }), { type: type }); };
async function pickVideoCodec(w, h, br, fps) {
  // 1080p で 30コマ/秒 を超える（60コマなど）ときは、それに合う段階（4.2 以上）を先に試す
  var list = fps > 31 || w * h > 2100000
    ? ['avc1.64002a', 'avc1.4d002a', 'avc1.42e02a', 'avc1.640033', 'avc1.640028', 'avc1.4d0028', 'avc1.42e028']
    : ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.640033', 'avc1.42001f'];
  for (var i = 0; i < list.length; i++) {
    var cfg = { codec: list[i], width: w, height: h, bitrate: br, framerate: fps, avc: { format: 'avc' } };
    try { var r = await VideoEncoder.isConfigSupported(cfg); if (r.supported) return cfg; } catch (e) {}
  }
  throw new Error('この端末では動画を作れませんでした（H.264 に対応していません）');
}
async function exportVideo() {
  await fontsReady();
  var m = await demux(videoFile);
  var sw = m.v.w, sh = m.v.h;
  var OH = S.res === '1080' ? 1080 : sh - (sh % 2), OW = Math.round(sw * OH / sh / 2) * 2;
  var srcFps = Math.round(m.v.fps * 100) / 100, cutS = Math.max(0, T.cutStart), cutE = Math.min(m.v.dur, T.cutEnd);
  // 「速い」なら 30コマ/秒 に間引く（60コマの動画なら、描く・作る量が半分になる）
  var thin = S.fps === '30' && srcFps > 31, fps = thin ? 30 : srcFps, step = thin ? 1 / 30 : 0, nextT = cutS;
  if (cutE - cutS < 1) throw new Error('動画の始まりと終わりを確かめてください');
  var L = buildElements(OW, OH);
  // 文字・楽曲画像は ImageBitmap にしておく（毎コマ描くときに、作り直しや転送をしなくて済むので速い）
  if (typeof createImageBitmap === 'function') {
    try { await Promise.all(L.els.map(function (e) { return createImageBitmap(e.cv).then(function (b) { e.cv = b; }); })); } catch (e) {}
  }
  var canvas = document.createElement('canvas'); canvas.width = OW; canvas.height = OH;
  var cx = canvas.getContext('2d', { alpha: false }); cx.imageSmoothingEnabled = true;
  if (OW !== sw || OH !== sh) cx.imageSmoothingQuality = 'high'; // 大きさを変えるときだけ、きれいに拡大・縮小する
  var vcfg = await pickVideoCodec(OW, OH, (+S.rate) * 1e6, fps);
  // 音
  var aMode = null, acfg = null;
  if (m.a) {
    acfg = { codec: 'mp4a.40.2', sampleRate: m.a.rate, numberOfChannels: m.a.ch, bitrate: 192000 };
    try {
      if (typeof AudioEncoder !== 'undefined' && typeof AudioDecoder !== 'undefined' &&
        (await AudioEncoder.isConfigSupported(acfg)).supported &&
        (await AudioDecoder.isConfigSupported({ codec: m.a.codec, sampleRate: m.a.rate, numberOfChannels: m.a.ch, description: m.a.desc })).supported) aMode = 'reencode';
    } catch (e) {}
    if (!aMode) aMode = 'copy';
  }
  // できた動画は少しずつ Blob に移して持つ（全部を1つの大きなメモリに置くと、長い動画で最後に失敗する）
  var sink = new BlobSink();
  var target = new Mp4Muxer.StreamTarget({ onData: function (data, pos) { sink.write(data, pos); }, chunked: true, chunkSize: 8 * 1048576 });
  var mux = new Mp4Muxer.Muxer({ target: target, video: { codec: 'avc', width: OW, height: OH }, // frameRate は整数しか受け付けない（59.94 などで止まる）ので渡さない
    audio: m.a ? { codec: 'aac', numberOfChannels: m.a.ch, sampleRate: m.a.rate } : undefined, fastStart: false, firstTimestampBehavior: 'offset' });
  var encErr = null;
  var ewk = new Waker();
  var enc = new VideoEncoder({ output: function (ch, meta) { mux.addVideoChunk(ch, meta); ewk.wake(); }, error: function (e) { encErr = e; ewk.wake(); } });
  enc.configure(vcfg);
  var nf = 0, gop = Math.max(1, Math.round(fps * 2)), fdur = Math.round(1e6 / fps);
  await decodeRange(m, cutS, cutE, async function (f, t) {
    if (encErr) throw encErr;
    if (t < nextT - step * 0.5) return; // 間引くコマ
    var ts = thin ? nextT : t; // 間引くときは、時刻を 1/30 秒ずつの等間隔にそろえる
    nextT += step; if (nextT < t - step * 0.5) nextT = t + step;
    cx.drawImage(f, 0, 0, OW, OH);
    if (S.mz.length) drawMosaics(cx, f, f.displayWidth, f.displayHeight, t, 0, 0, OW, OH); // 元のコマから直接作る（1枚まるごと写す手間を省く）
    drawOverlay(cx, L, t);
    var a = fadeAmount(t); if (a < 1) { cx.fillStyle = 'rgba(0,0,0,' + (1 - a) + ')'; cx.fillRect(0, 0, OW, OH); }
    var vf = new VideoFrame(canvas, { timestamp: Math.round((ts - cutS) * 1e6), duration: fdur });
    enc.encode(vf, { keyFrame: nf % gop === 0 }); vf.close(); nf++;
    while (enc.encodeQueueSize > 6 && !encErr) await ewk.wait();
  }, function (p) { setP('e', p * 0.9, '書き出し中… ' + Math.round(p * 100) + '%'); });
  await enc.flush(); enc.close();
  if (encErr) throw encErr;
  if (m.a) {
    setP('e', 0.93, '音を入れています…');
    var done = false;
    var aoff0 = m.a.off || 0, ai0 = 0, ai1 = 0;
    for (var ai = 0; ai < m.as.length; ai++) { var at0 = m.as[ai].cts / m.a.ts - aoff0; if (at0 < cutS - 0.3) ai0 = ai + 1; if (at0 <= cutE + 0.2) ai1 = ai + 1; }
    await fetchData(m.file, m.as, ai0, ai1);
    if (aMode === 'reencode') { try { var chunks = await audioReencode(m, cutS, cutE, acfg); chunks.forEach(function (c) { mux.addAudioChunk(c[0], c[1]); }); done = true; } catch (e) { console.warn('音の作り直しに失敗したのでそのまま入れます', e); } }
    if (!done) audioCopy(m, mux, cutS, cutE);
  }
  if (m.a) dropData(m.as);
  setP('e', 0.98, '仕上げ中…');
  mux.finalize();
  return sink.blob('video/mp4');
}
function audioCopy(m, mux, cutS, cutE) { // そのまま入れる（この場合は音のフェードは無し）
  var as = m.as, ts = m.a.ts, aoff = m.a.off || 0, first = true;
  for (var i = 0; i < as.length; i++) {
    var t = as[i].cts / ts - aoff; if (t < cutS || t > cutE) continue;
    mux.addAudioChunkRaw(new Uint8Array(as[i].data), 'key', Math.round((t - cutS) * 1e6), Math.round(as[i].duration / ts * 1e6),
      first ? { decoderConfig: { codec: m.a.codec, sampleRate: m.a.rate, numberOfChannels: m.a.ch, description: m.a.desc } } : undefined);
    first = false;
  }
}
async function audioReencode(m, cutS, cutE, acfg) { // 最初の暗転に合わせて音も小さい所から大きくする
  var as = m.as, ts = m.a.ts, aoff = m.a.off || 0, err = null, q = [], out = [];
  var aenc = new AudioEncoder({ output: function (c, meta) { out.push([c, meta]); }, error: function (e) { err = e; } });
  aenc.configure(acfg);
  var adec = new AudioDecoder({ output: function (d) { q.push(d); }, error: function (e) { err = e; } });
  adec.configure({ codec: m.a.codec, sampleRate: m.a.rate, numberOfChannels: m.a.ch, description: m.a.desc });
  function drain() {
    while (q.length) {
      var d = q.shift(), t0 = d.timestamp / 1e6, sr = d.sampleRate, nfr = d.numberOfFrames, ch = d.numberOfChannels;
      var a0 = Math.max(0, Math.ceil((cutS - t0) * sr)), a1 = Math.min(nfr, Math.floor((cutE - t0) * sr));
      if (a1 > a0) {
        var len = a1 - a0, buf = new Float32Array(len * ch), pl = new Float32Array(nfr);
        for (var c = 0; c < ch; c++) {
          d.copyTo(pl, { planeIndex: c, format: 'f32-planar' });
          for (var k = 0; k < len; k++) buf[c * len + k] = pl[a0 + k] * fadeAmount(t0 + (a0 + k) / sr);
        }
        var nd = new AudioData({ format: 'f32-planar', sampleRate: sr, numberOfFrames: len, numberOfChannels: ch, timestamp: Math.round((t0 + a0 / sr - cutS) * 1e6), data: buf });
        aenc.encode(nd); nd.close();
      }
      d.close();
    }
  }
  try {
    for (var i = 0; i < as.length; i++) {
      var t1 = as[i].cts / ts - aoff; if (t1 < cutS - 0.2 || t1 > cutE + 0.1) continue;
      adec.decode(new EncodedAudioChunk({ type: 'key', timestamp: Math.round(t1 * 1e6), duration: Math.round(as[i].duration / ts * 1e6), data: as[i].data }));
      if (adec.decodeQueueSize > 20) await sleep(1);
      drain(); if (err) throw err;
    }
    await adec.flush(); drain(); await aenc.flush();
    if (err) throw err;
    if (!out.length) throw new Error('音がありません');
    return out;
  } finally { try { adec.close(); } catch (e) {} try { aenc.close(); } catch (e) {} }
}

// ------------------------------------------------------------ はじめ
buildTiming(); buildLayout(); buildColors(); buildMosaic(); updateButtons(); goStep(0);
requestAnimationFrame(tick);
window.__handcam = { goStep: goStep, buildMosaic: buildMosaic, S: S, get T() { return T; }, get A() { return A; }, setT: function (o) { Object.assign(T, o); refreshTiming(); }, buildElements: buildElements, fontsReady: fontsReady };
})();
