/* maiplate import (ASCII-only: Japanese text is written as \uXXXX so it shows correctly on any charset) */
/* mai\u30c4\u30fc\u30eb\uff1amaimai \u3067\u3089\u3063\u304f\u3059 NET \u304b\u3089\u8a18\u9332\u3092\u8aad\u307f\u53d6\u3063\u3066 mai\u30c4\u30fc\u30eb\u3078\u9001\u308b\u3002
   \u30d6\u30c3\u30af\u30de\u30fc\u30af\u306b\u306f\u300c\u3053\u306e\u30d5\u30a1\u30a4\u30eb\u3092\u8aad\u307f\u8fbc\u3080\u3060\u3051\u300d\u306e\u77ed\u3044\u30b3\u30fc\u30c9\u304c\u5165\u3063\u3066\u3044\u308b\u3002
   \u53d6\u308a\u8fbc\u307f\u306e\u4e2d\u8eab\u3092\u5909\u3048\u305f\u3044\u3068\u304d\u306f\u3053\u306e\u30d5\u30a1\u30a4\u30eb\u3092\u76f4\u3059\uff08\u307f\u3093\u306a\u306e\u30d6\u30c3\u30af\u30de\u30fc\u30af\u306f\u5909\u3048\u306a\u304f\u3066\u3088\u3044\uff09\u3002
   \u30d6\u30c3\u30af\u30de\u30fc\u30af\u5074\u3067\u5148\u306b maiplate \u306e\u30bf\u30d6\u3092\u958b\u304d\u3001window.__maiplateT\uff08mai\u30c4\u30fc\u30eb\u306eURL\uff09\u3068
   window.__maiplateW\uff08\u958b\u3044\u305f\u30bf\u30d6\uff09\u3092\u6e21\u3057\u3066\u304f\u308b\u3002

   \u30b9\u30de\u30db\uff08\u7279\u306b iPhone \u306e Safari\uff09\u306f\u3001\u898b\u3066\u3044\u306a\u3044\u30bf\u30d6\u306e\u51e6\u7406\u3092\u6b62\u3081\u3066\u3057\u307e\u3046\u3002
   \u30d6\u30c3\u30af\u30de\u30fc\u30af\u304c mai\u30c4\u30fc\u30eb\u306e\u30bf\u30d6\u3092\u958b\u304f\u3068 NET \u306e\u30bf\u30d6\u304c\u88cf\u306b\u56de\u308a\u3001\u8aad\u307f\u53d6\u308a\u304c\u9014\u4e2d\u3067\u6b62\u307e\u308b\u306e\u3067\u3001
   \u30b9\u30de\u30db\u3067\u306f\u958b\u3044\u305f\u30bf\u30d6\u3092\u3044\u3063\u305f\u3093\u9589\u3058\u3066 NET \u306e\u753b\u9762\u306e\u307e\u307e\u8aad\u307f\u53d6\u308a\u3001
   \u8aad\u307f\u7d42\u308f\u3063\u305f\u3089\u300cmai\u30c4\u30fc\u30eb\u306b\u9001\u308b\u300d\u30dc\u30bf\u30f3\u3067 mai\u30c4\u30fc\u30eb\u3092\u958b\u3044\u3066\u9001\u308b\u3002 */
(function(){
var T = window.__maiplateT;
if (!T){ var cs = document.currentScript; T = cs ? cs.src.replace(/[?#].*$/, '').replace(/[^\/]*$/, '') : 'https://maiplate.vercel.app/'; }
var O = new URL(T).origin;
if (location.hostname !== 'maimaidx.jp'){ alert('maimai\u3067\u3089\u3063\u304f\u3059NET\u306b\u30ed\u30b0\u30a4\u30f3\u3057\u305f\u753b\u9762\u3067\u958b\u3044\u3066\u304f\u3060\u3055\u3044\u3002'); return; }
/* \u3082\u3046\u4e00\u5ea6\u62bc\u3055\u308c\u305f\u3068\u304d\u306f\u3001\u524d\u306e\u6848\u5185\u3092\u6d88\u3057\u3066\u6700\u521d\u304b\u3089\u3084\u308a\u76f4\u3059\uff08\u524d\u306e\u5206\u306f\u6b62\u3081\u308b\uff09 */
var run = (window.__maiplateRun = (window.__maiplateRun || 0) + 1);
function stale(){ return window.__maiplateRun !== run; }
var old = document.getElementById('maiplate-box'); if (old) old.remove();

var mobile = /iPhone|iPad|iPod|Android|Mobi/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
var w = window.__maiplateW;
if (mobile && w && !w.closed){ try{ w.close(); }catch(e){} }
if (!mobile && (!w || w.closed)) w = window.open(T + '#/import', 'maiplate');

/* ---- NET \u306e\u753b\u9762\u306e\u4e0a\u306b\u51fa\u3059\u6848\u5185\uff08\u6587\u5b57\uff0b\u5fc5\u8981\u306a\u3089\u30dc\u30bf\u30f3\uff09 ---- */
var box = document.createElement('div'); box.id = 'maiplate-box';
box.style.cssText = 'position:fixed;left:12px;right:12px;top:14px;z-index:99999;display:flex;flex-direction:column;align-items:center;gap:8px;' +
  'background:#1d2a35;color:#fff;font:bold 14px/1.5 sans-serif;padding:12px 16px;border-radius:14px;box-shadow:0 6px 18px rgba(0,0,0,.35);text-align:center';
var msg = document.createElement('div'); box.appendChild(msg);
var btn = document.createElement('button');
btn.style.cssText = 'display:none;appearance:none;-webkit-appearance:none;border:0;border-radius:999px;background:#2f9be0;color:#fff;font:bold 16px sans-serif;padding:10px 22px;cursor:pointer';
box.appendChild(btn);
document.body.appendChild(box);
function say(t, label, onTap){
  msg.textContent = t;
  if (label){ btn.textContent = label; btn.onclick = onTap; btn.style.display = ''; }
  else { btn.onclick = null; btn.style.display = 'none'; }
}
function fail(t){
  fin = true;
  if (stale()) return;
  box.style.background = '#7a1f1f';
  say(t);
  try{ if (w && !w.closed) w.postMessage({ type: 'maiplate-progress', error: 1, msg: t }, O); }catch(e){}
}

/* \u53e4\u3044\u53d6\u308a\u8fbc\u307f\u30b3\u30fc\u30c9\uff08Ver2.2\u4ee5\u524d\uff09\u306e\u30d6\u30c3\u30af\u30de\u30fc\u30af\u304b\u3089\u958b\u304b\u308c\u305f\u3068\u304d\u306f\u3001\u8aad\u307f\u53d6\u308a\u3092\u59cb\u3081\u305a\u306b\u6848\u5185\u3059\u308b\u3002
   \u65b0\u3057\u3044\u53d6\u308a\u8fbc\u307f\u30b3\u30fc\u30c9\u306f window.__maiplateLV\uff08\u53d6\u308a\u8fbc\u307f\u30b3\u30fc\u30c9\u306e\u7248\uff09\u3092\u6e21\u3057\u3066\u304f\u308b */
var CODE_LV = 3;
if (!(window.__maiplateLV >= CODE_LV)){
  msg.style.whiteSpace = 'pre-line';
  fail('\u53d6\u308a\u8fbc\u307f\u30b3\u30fc\u30c9\u3092\u6700\u65b0\u306e\u3082\u306e\u306b\u7de8\u96c6\u3057\u305f\u3046\u3048\u3067\u518d\u5ea6\u304a\u8a66\u3057\u4e0b\u3055\u3044\u3002\nmai\u30c4\u30fc\u30eb\u306e\u300cmaimai NET \u304b\u3089\u53d6\u308a\u8fbc\u3080\u300d\u3067\u3001\u6700\u65b0\u306e\u53d6\u308a\u8fbc\u307f\u30b3\u30fc\u30c9\u3092\u30b3\u30d4\u30fc\u3067\u304d\u307e\u3059\u3002');
  return;
}

/* ---- 1\u30da\u30fc\u30b8\u5206\u3092\u8aad\u3080\uff08\u6642\u9593\u304c\u304b\u304b\u308a\u3059\u304e\u305f\u30891\u56de\u3060\u3051\u3084\u308a\u76f4\u3059\uff09 ---- */
function ic(r, re){ var m = r.querySelectorAll('img'); for (var i = 0; i < m.length; i++){ var x = re.exec(String(m[i].src).replace(/[?#].*$/, '')); if (x) return x[1]; } return ''; }
/* 1\u30da\u30fc\u30b8\u3092\u8aad\u3080\u3002\u6642\u9593\u5207\u308c\uff0860\u79d2\uff09\u3084 NET \u306e\u30a8\u30e9\u30fc\u753b\u9762\u306e\u3068\u304d\u306f\u3001\u5c11\u3057\u5f85\u3063\u30662\u56de\u307e\u3067\u3084\u308a\u76f4\u3059 */
function wait(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
function load(d, tries){
  var ctl = ('AbortController' in window) ? new AbortController() : null;
  var timer = ctl ? setTimeout(function(){ ctl.abort(); }, 60000) : null;
  return fetch('/maimai-mobile/record/musicGenre/search/?genre=99&diff=' + d, { credentials: 'include', signal: ctl ? ctl.signal : undefined })
    .then(function(r){ if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
    .then(function(t){
      clearTimeout(timer);
      /* \u66f2\u306e\u4e00\u89a7\u304c1\u3064\u3082\u7121\u3044\uff1d\u30ed\u30b0\u30a4\u30f3\u5207\u308c\u3084\u30a8\u30e9\u30fc\u753b\u9762 */
      if (t.indexOf('music_name_block') < 0){
        var e = new Error(/login|\u30ed\u30b0\u30a4\u30f3/i.test(t) ? '\u30ed\u30b0\u30a4\u30f3\u753b\u9762' : '\u30a8\u30e9\u30fc\u753b\u9762'); e.netPage = true; throw e;
      }
      return t;
    })
    .catch(function(e){
      clearTimeout(timer);
      lastErr = (e && e.name === 'AbortError') ? '\u6642\u9593\u5207\u308c' : (e && e.message || String(e));
      if (tries > 0){ retry++; return wait(2000).then(function(){ return load(d, tries - 1); }); }
      throw e;
    });
}
function parse(t, d){
  var doc = new DOMParser().parseFromString(t, 'text/html'); var out = [], g = '';
  doc.querySelectorAll('.main_wrapper.t_c .m_15').forEach(function(r){
    if (r.classList.contains('screw_block')){ g = r.textContent.trim(); return; }
    var sb = r.querySelectorAll('.music_score_block'), nm = r.querySelector('.music_name_block');
    if (!sb.length || !nm) return;
    var n = nm.textContent.replace(/\s+/g, ' ').trim();
    if (n === 'Link' && /niconico/i.test(g)) n = 'Link (Circle of friends)';
    var k = r.querySelector('.music_kind_icon');
    var ty = r.id ? (r.id.indexOf('sta_') >= 0 ? 'ST' : 'DX') : (k && /_standard/.test(k.src) ? 'ST' : 'DX');
    /* DX\u30b9\u30b3\u30a2\uff08\u300c1,234 / 1,500\u300d\u306e\u5f62\u306e\u6b04\uff09\u3002\u7406\u8ad6\u5024\u306f\u7dcf\u30ce\u30fc\u30c4\u6570\u00d73 \u306a\u306e\u30673\u3067\u5272\u308a\u5207\u308c\u308b\u3082\u306e\u3060\u3051\u4f7f\u3046\u3002\u7121\u3051\u308c\u3070 0 */
    var dx = 0, dxm = 0;
    for (var j = 0; j < sb.length; j++){
      var mm = /([\d,]+)\s*\/\s*([\d,]+)/.exec(sb[j].textContent);
      if (!mm) continue;
      var a1 = parseInt(mm[1].replace(/,/g, ''), 10) || 0, a2 = parseInt(mm[2].replace(/,/g, ''), 10) || 0;
      if (a2 > 0 && a2 % 3 === 0 && a1 <= a2){ dx = a1; dxm = a2; }
      break;
    }
    out.push([n, ty, d, Math.round((parseFloat(sb[0].textContent) || 0) * 10000),
      ic(r, /music_icon_(fcp?|app?)\.png$/), ic(r, /music_icon_(fsd?p?|fdxp?|fsp?|sync)\.png$/), dx, dxm]);
  });
  return out;
}

/* ---- \u9032\u307f\u5177\u5408\uff08\u4f55\u30da\u30fc\u30b8\u8aad\u3081\u305f\u304b\uff0b\u5c11\u3057\u305a\u3064\u9032\u3081\u308b\u8868\u793a\uff09 ---- */
var dn = 0, tot = 5, fin = false, sh = 0, pageStart = Date.now(), retry = 0, lastErr = '', started = false, mode = 'all';
var pt = setInterval(function(){
  if (fin || stale()){ clearInterval(pt); return; }
  if (!started) return;
  try{ if (w && !w.closed) w.postMessage({ type: 'maiplate-progress', done: dn, total: tot }, O); }catch(e){}
}, 400);
var st = setInterval(function(){
  if (fin || stale()){ clearInterval(st); return; }
  if (!started) return;
  var cap = Math.min(95, dn / tot * 100 + 19);
  if (sh < cap) sh = Math.min(cap, sh + Math.max(0.12, (cap - sh) * 0.035));
  var sec = Math.floor((Date.now() - pageStart) / 1000);
  say('mai\u30c4\u30fc\u30eb\uff1a\u8a18\u9332\u3092\u8aad\u307f\u53d6\u308a\u4e2d\u2026 ' + Math.floor(sh) + '%\uff08' + dn + '/' + tot + '\uff09' +
    '\n' + (mode === 'quick' ? '\u30b9\u30d4\u30fc\u30c9' : '\u3059\u3079\u3066') + ' \u30fb ' + sec + '\u79d2' + (retry ? '\u30fb\u3084\u308a\u76f4\u3057' + retry + '\u56de\uff08' + lastErr + '\uff09' : '') +
    (mobile ? '\n\u3053\u306e\u753b\u9762\u306e\u307e\u307e\u5c11\u3057\u304a\u5f85\u3061\u304f\u3060\u3055\u3044' : ''));
}, 60);
msg.style.whiteSpace = 'pre-line';

/* 2\u30da\u30fc\u30b8\u305a\u3064\u540c\u6642\u306b\u8aad\u3080\u3002NET \u304c\u6b62\u307e\u3063\u305f\u308a\u6642\u9593\u5207\u308c\u306b\u306a\u3063\u305f\u3089\u3001\u305d\u3053\u304b\u3089\u5148\u306f1\u30da\u30fc\u30b8\u305a\u3064\u9806\u756a\u306b\u8aad\u3080\uff08\u8aad\u3081\u306a\u304b\u3063\u305f\u30da\u30fc\u30b8\u3082\u8aad\u307f\u76f4\u3059\uff09 */
function readAll(diffs){
  var res = {}, queue = diffs.slice(), seq = false;
  function worker(id){
    if (stale()) return Promise.reject(new Error('stale'));
    if (!queue.length || (seq && id !== 0)) return Promise.resolve();
    var d = queue.shift(), wasSeq = seq;
    return load(d, wasSeq ? 2 : 1).then(function(t){
      res[d] = parse(t, d); dn++; retry = 0; lastErr = '';
      return worker(id);
    }, function(e){
      if (e && e.netPage) throw e;                 /* \u30ed\u30b0\u30a4\u30f3\u5207\u308c\u306a\u3069\u306f\u3084\u308a\u76f4\u3055\u306a\u3044 */
      if (wasSeq) throw e;                           /* 1\u30da\u30fc\u30b8\u305a\u3064\u3067\u3082\u8aad\u3081\u306a\u304b\u3063\u305f */
      seq = true; queue.unshift(d); retry++;      /* \u3053\u3053\u304b\u3089\u5148\u306f1\u30da\u30fc\u30b8\u305a\u3064 */
      return wait(2000).then(function(){ return id === 0 ? worker(0) : null; });
    });
  }
  return Promise.all([worker(0), worker(1)]).then(function(){
    /* \u6700\u5f8c\u306b\u6b8b\u3063\u305f\u30da\u30fc\u30b8\uff08\u3082\u30461\u3064\u306e\u8aad\u307f\u624b\u304c\u6b62\u3081\u305f\u5206\uff09\u3092\u8aad\u3080 */
    return queue.length ? worker(0) : null;
  }).then(function(){ return diffs.map(function(d){ return res[d] || []; }); });
}
/* \u53d6\u308a\u8fbc\u307f\u65b9\u3092\u9078\u3093\u3067\u304b\u3089\u8aad\u307f\u59cb\u3081\u308b\u3002\u30b9\u30d4\u30fc\u30c9\uff1dMASTER\u30fbRe:MASTER \u3060\u3051\uff08\u901f\u3044\uff09\uff0f\u3059\u3079\u3066\uff1dBASIC\u301cRe:MASTER\uff08\u4e0b\u57cb\u3081\u9032\u6357\u3082\u4f7f\u3048\u308b\uff09 */
function choose(){
  return new Promise(function(resolve){
    say('mai\u30c4\u30fc\u30eb\uff1a\u53d6\u308a\u8fbc\u307f\u65b9\u3092\u9078\u3093\u3067\u304f\u3060\u3055\u3044');
    var row = document.createElement('div');
    row.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;justify-content:center';
    function b(label, sub, bg, m){
      var x = document.createElement('button');
      x.style.cssText = 'appearance:none;-webkit-appearance:none;border:0;border-radius:14px;background:' + bg + ';color:#fff;font:bold 15px/1.35 sans-serif;padding:9px 16px;cursor:pointer;min-width:140px';
      x.innerHTML = label + '<br><span style="font-size:11.5px;font-weight:normal;opacity:.9">' + sub + '</span>';
      x.onclick = function(){ wrap.remove(); resolve(m); };
      row.appendChild(x);
    }
    b('\u30b9\u30d4\u30fc\u30c9', 'MASTER\u30fbRe:MASTER\uff08\u901f\u3044\uff09', '#2f9be0', 'quick');
    b('\u3059\u3079\u3066', 'BASIC\u301cRe:MASTER\uff08\u4e0b\u57cb\u3081\u9032\u6357\u3082\uff09', '#5b6b7a', 'all');
    var wrap = document.createElement('div');
    wrap.appendChild(row);
    /* \u53d6\u308a\u8fbc\u307f\u304c\u9045\u3044\u3068\u304d\u306e\u6848\u5185\uff08\u8d64\u3067\u76ee\u7acb\u305f\u305b\u308b\uff09 */
    var tip = document.createElement('div');
    tip.style.cssText = 'margin-top:10px;padding:7px 10px;border-radius:10px;border:1.5px solid #ff5c5c;background:rgba(255,92,92,.14);color:#ff6b6b;font:bold 12.5px/1.5 sans-serif;text-align:center';
    tip.textContent = '\u53d6\u308a\u8fbc\u307f\u304c\u9045\u3044\u3068\u304d\u306f\u3001\u901a\u4fe1\u72b6\u6cc1\u3092\u78ba\u8a8d\u3059\u308b\u304b Wi-Fi \u306b\u3064\u306a\u3044\u3067\u304b\u3089\u3001\u3082\u3046\u4e00\u5ea6\u304a\u8a66\u3057\u304f\u3060\u3055\u3044\u3002';
    wrap.appendChild(tip);
    box.appendChild(wrap);
  });
}
/* \u7d71\u8a08\uff08\u533f\u540d\uff09\u7528\u306e ID\uff1a\u30d5\u30ec\u30f3\u30c9\u30b3\u30fc\u30c9\u3092\u8aad\u307f\u3001\u5143\u306b\u623b\u305b\u306a\u3044\u5f62\uff08SHA-256\uff09\u306b\u3057\u3066\u304b\u3089 mai\u30c4\u30fc\u30eb\u3078\u6e21\u3059\u3002
   \u30d5\u30ec\u30f3\u30c9\u30b3\u30fc\u30c9\u305d\u306e\u3082\u306e\u306f mai\u30c4\u30fc\u30eb\u3078\u9001\u3089\u306a\u3044\u3002\u8aad\u3081\u306a\u304f\u3066\u3082\u53d6\u308a\u8fbc\u307f\u306f\u7d9a\u3051\u308b */
function statsId(){
  return new Promise(function(resolve){
    var done = false, tm = setTimeout(function(){ if (!done){ done = true; resolve(''); } }, 8000);
    function end(v){ if (done) return; done = true; clearTimeout(tm); resolve(v || ''); }
    try{
      fetch('/maimai-mobile/friend/userFriendCode/', { credentials: 'include' }).then(function(r){ return r.ok ? r.text() : ''; }).then(function(t){
        if (!t) return end('');
        var doc = new DOMParser().parseFromString(t, 'text/html'), code = '';
        var all = doc.body ? doc.body.querySelectorAll('*') : [];
        for (var i = 0; i < all.length && !code; i++){
          if (all[i].children.length) continue;
          var x = (all[i].textContent || '').replace(/\s+/g, '');
          if (/^\d{13,16}$/.test(x)) code = x;
        }
        if (!code || !window.crypto || !crypto.subtle || !window.TextEncoder) return end('');
        return crypto.subtle.digest('SHA-256', new TextEncoder().encode('maitool-stats-v1:' + code)).then(function(buf){
          end(Array.prototype.map.call(new Uint8Array(buf), function(b){ return ('0' + b.toString(16)).slice(-2); }).join(''));
        });
      }).catch(function(){ end(''); });
    }catch(e){ end(''); }
  });
}
var sid = '';
choose().then(function(m){
  if (stale()) throw new Error('stale');
  mode = m; tot = m === 'quick' ? 2 : 5; started = true; pageStart = Date.now();
  return readAll(m === 'quick' ? [3, 4] : [0, 1, 2, 3, 4]);
}).then(function(a){
  return statsId().then(function(v){ sid = v; return a; });
}).then(function(a){
  fin = true;
  if (stale()) return;
  var rec = [].concat.apply([], a);
  if (!rec.length){ fail('\u8a18\u9332\u3092\u8aad\u307f\u53d6\u308c\u307e\u305b\u3093\u3067\u3057\u305f\u3002maimai\u3067\u3089\u3063\u304f\u3059NET\u306b\u30ed\u30b0\u30a4\u30f3\u3057\u3066\u3044\u308b\u304b\u78ba\u8a8d\u3057\u3066\u304f\u3060\u3055\u3044\u3002'); return; }
  var p = { type: 'maiplate-import', v: 2, lv: CODE_LV, mode: mode, at: Date.now(), records: rec };
  if (sid) p.uid = sid;
  var ok = false, sending = null;
  window.addEventListener('message', function(e){ if (e.origin === O && e.data === 'maiplate-ack') ok = true; });
  function done(){
    clearInterval(sending);
    say('mai\u30c4\u30fc\u30eb\u3078\u9001\u308a\u307e\u3057\u305f\uff08' + rec.length + '\u8b5c\u9762\uff09\u3002mai\u30c4\u30fc\u30eb\u306e\u30bf\u30d6\u3067\u78ba\u8a8d\u3057\u3066\u304f\u3060\u3055\u3044\u3002');
    setTimeout(function(){ box.remove(); }, 8000);
  }
  /* \u5c4a\u3044\u305f\u3068\u8fd4\u4e8b\u304c\u6765\u308b\u307e\u3067\u9001\u308a\u7d9a\u3051\u308b\uff08mai\u30c4\u30fc\u30eb\u306e\u8aad\u307f\u8fbc\u307f\u306b\u6642\u9593\u304c\u304b\u304b\u3063\u3066\u3082\u5c4a\u304f\u3088\u3046\u306b\u6700\u592710\u5206\uff09 */
  function send(){
    clearInterval(sending);
    var n = 0;
    sending = setInterval(function(){
      if (stale()){ clearInterval(sending); return; }
      if (ok){ done(); return; }
      if (n++ > 1200){ clearInterval(sending); say('\u9001\u308c\u307e\u305b\u3093\u3067\u3057\u305f\u3002\u3082\u3046\u4e00\u5ea6\u30d6\u30c3\u30af\u30de\u30fc\u30af\u3092\u958b\u3044\u3066\u304f\u3060\u3055\u3044\u3002'); return; }
      try{ if (w && !w.closed) w.postMessage(p, O); }catch(e){}
    }, 500);
  }
  /* Android\uff1a\u30db\u30fc\u30e0\u753b\u9762\u306b\u8ffd\u52a0\u3057\u305f mai\u30c4\u30fc\u30eb\uff08\u30a2\u30d7\u30ea\uff09\u304c\u958b\u304f\u3068\u3001\u3053\u306e\u30da\u30fc\u30b8\u304b\u3089\u306f\u9001\u308c\u306a\u3044\u3002
     \u306a\u306e\u3067\u3001\u8a18\u9332\u3092\u5727\u7e2e\u3057\u3066 mai\u30c4\u30fc\u30eb\u3092\u958b\u304f\u30a2\u30c9\u30ec\u30b9\uff08# \u306e\u5f8c\u308d\uff09\u306b\u5165\u308c\u3066\u6e21\u3059 */
  var packed = '';
  function openAndSend(){
    w = window.open(T + '#/import' + (packed ? '?z=' + packed : ''), 'maiplate');
    if (packed){
      /* \u30a2\u30d7\u30ea\u3067\u958b\u3044\u305f\u3068\u304d\u306f w \u304c\u4f7f\u3048\u306a\u3044\u3053\u3068\u304c\u3042\u308b\u3002\u30a2\u30c9\u30ec\u30b9\u3067\u6e21\u3057\u3066\u3044\u308b\u306e\u3067\u3001\u305d\u306e\u307e\u307e\u6848\u5185\u3059\u308b */
      say('mai\u30c4\u30fc\u30eb\u3092\u958b\u304d\u307e\u3057\u305f\uff08' + rec.length + '\u8b5c\u9762\uff09\u3002mai\u30c4\u30fc\u30eb\u3067\u300c\u53d6\u308a\u8fbc\u307f\u307e\u3057\u305f\u300d\u3068\u51fa\u305f\u3089\u5b8c\u4e86\u3067\u3059\u3002', '\u3082\u3046\u4e00\u5ea6\u958b\u304f', openAndSend);
      send();
      return;
    }
    if (!w){ say('mai\u30c4\u30fc\u30eb\u3092\u958b\u3051\u307e\u305b\u3093\u3067\u3057\u305f\u3002\u30dd\u30c3\u30d7\u30a2\u30c3\u30d7\u3092\u8a31\u53ef\u3057\u3066\u3001\u3082\u3046\u4e00\u5ea6\u62bc\u3057\u3066\u304f\u3060\u3055\u3044\u3002', 'mai\u30c4\u30fc\u30eb\u306b\u9001\u308b', openAndSend); return; }
    say('mai\u30c4\u30fc\u30eb\u3078\u9001\u3063\u3066\u3044\u307e\u3059\u2026\uff08' + rec.length + '\u8b5c\u9762\uff09', 'mai\u30c4\u30fc\u30eb\u3092\u958b\u304f', openAndSend);
    send();
  }
  function packForUrl(){
    if (!/Android/i.test(navigator.userAgent) || typeof CompressionStream === 'undefined') return Promise.resolve('');
    try {
      var bytes = new TextEncoder().encode(JSON.stringify(p));
      var cs = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
      return new Response(cs).arrayBuffer().then(function(buf){
        var u = new Uint8Array(buf), bin = '';
        for (var i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
        return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      }).catch(function(){ return ''; });
    } catch(e){ return Promise.resolve(''); }
  }
  if (w && !w.closed){
    /* PC\uff1a\u958b\u3044\u3066\u3042\u308b\u30bf\u30d6\u3078\u305d\u306e\u307e\u307e\u9001\u308b */
    say('mai\u30c4\u30fc\u30eb\u3078\u9001\u3063\u3066\u3044\u307e\u3059\u2026\uff08' + rec.length + '\u8b5c\u9762\uff09', 'mai\u30c4\u30fc\u30eb\u3092\u958b\u304f', openAndSend);
    send();
  } else {
    /* \u30b9\u30de\u30db\uff1a\u30dc\u30bf\u30f3\u3092\u62bc\u3057\u305f\u3089 mai\u30c4\u30fc\u30eb\u3092\u958b\u3044\u3066\u9001\u308b\uff08Android \u306f\u5148\u306b\u8a18\u9332\u3092\u5727\u7e2e\u3057\u3066\u304a\u304f\u3002\u30dc\u30bf\u30f3\u3092\u62bc\u3057\u305f\u77ac\u9593\u306b\u958b\u304b\u306a\u3044\u3068\u6b62\u3081\u3089\u308c\u308b\u305f\u3081\uff09 */
    packForUrl().then(function(z){
      if (stale()) return;
      packed = z;
      say('\u8aad\u307f\u53d6\u308a\u304c\u7d42\u308f\u308a\u307e\u3057\u305f\uff08' + rec.length + '\u8b5c\u9762\uff09', 'mai\u30c4\u30fc\u30eb\u306b\u9001\u308b', openAndSend);
    });
  }
}).catch(function(e){
  if (e && e.message === 'stale') return;
  if (e && e.netPage){ fail('maimai NET \u304c' + e.message + '\u3092\u8fd4\u3057\u307e\u3057\u305f\uff08' + (dn + 1) + '\u30da\u30fc\u30b8\u76ee\uff09\u3002NET \u306b\u30ed\u30b0\u30a4\u30f3\u3057\u76f4\u3059\u304b\u3001\u5c11\u3057\u6642\u9593\u3092\u304a\u3044\u3066\u3082\u3046\u4e00\u5ea6\u30d6\u30c3\u30af\u30de\u30fc\u30af\u3092\u958b\u3044\u3066\u304f\u3060\u3055\u3044\u3002'); return; }
  fail('\u8aad\u307f\u53d6\u308a\u306b\u5931\u6557\u3057\u307e\u3057\u305f\uff08' + (dn + 1) + '\u30da\u30fc\u30b8\u76ee\u30fb' + (e && e.name === 'AbortError' ? '\u6642\u9593\u5207\u308c' : (e && e.message || e)) + '\uff09\u3002\u901a\u4fe1\u72b6\u6cc1\u3092\u78ba\u8a8d\u3057\u3066\u3001\u3082\u3046\u4e00\u5ea6\u30d6\u30c3\u30af\u30de\u30fc\u30af\u3092\u958b\u3044\u3066\u304f\u3060\u3055\u3044\u3002');
});
})();
