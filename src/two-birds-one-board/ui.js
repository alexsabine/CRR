/* Two Birds, One Board: ui.js (engineer E)
   Controls, the deck, charts, the lesson path, announcements, the frame loop and the break controller's page side.
   Every word shown in the DOM is set here or in page.html. Every number shown is read from match.state or aux in the
   frame it is shown, and BIRDBOARD.numbers() reports the model value beside the text. Defines window.BIRDBOARD. */
(function () {
'use strict';
var C = window.BBCore, K = C.K, SP = window.BBSpeech, F = SP.fmt, LN2 = Math.LN2;
function $(id) { return document.getElementById(id); }
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
var SIDE = ['The Robin', 'The Blue Tit'], side = K.SIDE_NAME, TYPE = [null, 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
var PRESET = { careful: 'Careful', hasty: 'Hasty', wild: 'Wild', custom: 'Its own setting' };
var WANT = { level: 'to win', ahead: 'to win, and a draw will not do', behind: 'to win, but a draw would do' };

/* ------------------------------------------------------------ the query ------------------------------------------------------------ */
var Q = (function () {
  var o = {}, s = location.search.replace(/^\?/, '').split('&');
  s.forEach(function (kv) { if (!kv) return; var i = kv.indexOf('='), k = i < 0 ? kv : kv.slice(0, i), v = i < 0 ? '' : kv.slice(i + 1); try { o[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) { } });
  return o;
})();
function qIn(k, list) { return k in Q && list.indexOf(Q[k]) >= 0 ? Q[k] : null; }
function qInt(k, lo, hi) { if (!(k in Q) || !/^-?\d+$/.test(Q[k])) return null; var n = parseInt(Q[k], 10); return n >= lo && n <= hi ? n : null; }
var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
var still = 'still' in Q || reduce;
var qTier = qInt('q', 0, 2), qMode = qIn('mode', ['watch', 'play', 'step']) || 'watch', qSide = qIn('side', K.SIDE_KEY);
var qPresets = (function () { var p = (Q.birds || '').split(','); return p.length === 2 && K.PRESETS[p[0]] && K.PRESETS[p[1]] ? p : K.DEFAULT_PRESET.slice(); })();
var qSeed = qInt('seed', -2147483648, 2147483647);
var opts = { seed: qSeed === null ? 20261215 : qSeed, fen: Q.fen || null, mode: qMode, human: qMode === 'play' ? (qSide === 'tit' ? 1 : 0) : -1,
  speed: qIn('speed', ['slow', 'calm', 'brisk']) || 'calm', paused: still, presets: qPresets,
  agent: { epi: Q.epi !== '0', habit: Q.habit !== '0', act: Q.dice === '0' ? 'top' : 'sample', stakes: Q.stakes !== '0' }, guess: 'guess' in Q && qMode === 'play' };

/* ------------------------------------------------------------ the parts ------------------------------------------------------------ */
var match = C.create(opts), st = match.state;
var speech = SP.create({ K: K, less: Q.say === 'less', theory: 'theory' in Q, notation: false, seed: opts.seed, slow: reduce });
var sound = window.BBSound.create();
var aux = { brk: speech.breakTick(0), say: null, poster: null, guessSeeds: null };
var glC = $('gl'), ovC = $('ov'), pic = $('pic'), stage = $('stage');
var scene, devNotes = [];
if (C.mock) devNotes.push('the game is a fixed script of twelve moves, not the model');

/* A plain stand-in picture, used only when scene.js is missing or cannot start. It draws a flat board with letters. */
function stubScene(cv) {
  var S = { kind: 'stub', info: '', tier: 0, trialMs: null }, x = cv.getContext('2d'), lay = {}, cur = -1, sel = -1, tg = [], shot = 'above', frames = 0, last = '', w = 0, h = 0, s = 1, ox = 0, oy = 0;
  var L = ' PNBRQK';
  S.resize = function () { var d = Math.min(1.5, window.devicePixelRatio || 1); w = cv.clientWidth; h = cv.clientHeight; cv.width = Math.round(w * d); cv.height = Math.round(h * d); x.setTransform(d, 0, 0, d, 0, 0); s = Math.min(w, h) * 0.86 / 8; ox = (w - 8 * s) / 2; oy = (h - 8 * s) / 2; last = ''; };
  S.project = function (q) { return { x: ox + ((q & 7) + 0.5) * s, y: oy + (7.5 - (q >> 3)) * s, visible: true }; };
  S.projectPoint = function (p) { return { x: ox + (p[0] + 4) * s, y: oy + (p[2] + 4) * s, visible: true }; };
  S.pick = function (cx, cy) { var r = cv.getBoundingClientRect(), f = Math.floor((cx - r.left - ox) / s), k = 7 - Math.floor((cy - r.top - oy) / s); return f >= 0 && f < 8 && k >= 0 && k < 8 ? k * 8 + f : -1; };
  S.draw = function (state) {
    var sig = state.view + '|' + state.board.join(',') + '|' + cur + '|' + tg.length + '|' + sel + '|' + JSON.stringify(lay); if (sig === last) return { animating: false, drew: false, introDone: true }; last = sig; frames++;
    x.fillStyle = '#dfe9ee'; x.fillRect(0, 0, w, h);
    for (var q = 0; q < 64; q++) { var p = S.project(q); x.fillStyle = ((q & 7) + (q >> 3)) % 2 ? '#f3ead2' : '#b9a77c'; x.fillRect(p.x - s / 2, p.y - s / 2, s, s);
      var id = state.board[q]; if (id >= 0) { var pc = state.pieces[id]; x.fillStyle = pc.side ? K.COL.tit : K.COL.robin; x.font = '600 ' + Math.round(s * 0.6) + 'px Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(L[pc.type], p.x, p.y + 1); } }
    tg.forEach(function (t) { var p = S.project(t.to); x.fillStyle = K.COL.viridian; x.beginPath(); x.arc(p.x, p.y, s * 0.14, 0, 7); x.fill(); });
    [[cur, K.COL.viridian], [sel, K.COL.leaf]].forEach(function (a) { if (a[0] >= 0) { var p = S.project(a[0]); x.strokeStyle = a[1]; x.lineWidth = 3; x.strokeRect(p.x - s / 2 + 1.5, p.y - s / 2 + 1.5, s - 3, s - 3); } });
    return { animating: false, drew: true, introDone: true };
  };
  S.setTier = function () { }; S.setShot = function (n) { shot = n; return true; }; S.orbit = S.zoom = S.setPaused = S.lose = S.restore = S.setFocusPiece = function () { };
  S.setLayers = function (o) { for (var k in o) lay[k] = !!o[k]; }; S.setCursor = function (q) { cur = q; }; S.setSelection = function (q, t) { sel = q; tg = t || []; };
  S.pickThing = function () { return null; }; S.birdBox = function () { return { x: 0, y: 0, w: 0, h: 0, visible: false }; }; S.snapshot = function () { return cv; };
  S.dbg = function () { return { kind: 'stub', tier: 0, shot: shot, layers: lay, frames: frames, parts: {}, xray: 0 }; };
  S.resize(); return S;
}
(function makeScene() {
  var want = window.BBScene && typeof window.BBScene.create === 'function';
  if (want) {
    try { scene = window.BBScene.create(glC, ovC, { tier: qTier === null ? -1 : qTier, keep: 'keep' in Q, noGL: 'nogl' in Q, gl1: 'gl1' in Q, reduce: reduce, intro: !still && !('ply' in Q), colours: K.COL }); }
    catch (e) { scene = null; devNotes.push('the picture could not start (' + e.message + ')'); }
  } else devNotes.push('there is no picture module, so a plain board is drawn');
  if (!scene) scene = stubScene(glC);
  if (want && scene.kind !== 'stub') { if (!window.BBBirds) devNotes.push('the birds are missing'); if (!window.BBWorld) devNotes.push('the cage and sky are missing'); }
})();
var autoTier = scene.tier, tierChosen = qTier !== null;
if (scene.kind === 'none') $('fail').style.display = 'grid';
if (scene.kind === '2d') $('flatNote').hidden = false;
if (devNotes.length) { $('dev').hidden = false; $('dev').textContent = 'DEV build, not for release: ' + devNotes.join('; ') + '.'; }

/* ------------------------------------------------------------ numbers and names ------------------------------------------------------------ */
var NUM = {};
function N(id, value, text) { NUM[id] = { text: String(text), value: value }; return '<b class="n" id="' + id + '">' + esc(text) + '</b>'; }
function setN(id, value, text) { var e = $(id); if (!e) return; text = String(text); if (e.textContent !== text) e.textContent = text; NUM[id] = { text: text, value: value }; }
function setH(el, html) { if (typeof el === 'string') el = $(el); if (el && el._h !== html) { el._h = html; el.innerHTML = html; } }
function setT(el, text) { if (typeof el === 'string') el = $(el); if (el && el.textContent !== text) el.textContent = text; }
function bits2(nats) { return F.fix(nats / LN2, 2); }
function b1(x) { return F.fix(x, 1); }
function p0(p) { return String(Math.round(p * 100)); }
function isYou(s) { return st.mode === 'play' && st.human === s; }
function nm(s, cap) { return isYou(s) ? (cap ? 'You' : 'you') : (cap ? SIDE[s] : side[s]); }
function mk(s) { return '<i class="mk mk' + s + '"></i>'; }
function mover() { var b = st.beat; return b.name === 'sense' || b.name === 'settle' || b.name === 'review' || b.name === 'over' ? (st.last ? st.last.side : 0) : st.toMove; }
function hideMind() { return st.beat.name === 'ask'; }   /* the held move must not leak */
function sqn(q) { return F.sqName(q); }

/* ------------------------------------------------------------ toast and announcements ------------------------------------------------------------ */
var toastT = 0;
function toast(msg) { var t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, Math.max(2600, msg.length * 55)); }
var fewer = false;
function announce(msg) { $('say').textContent = msg; }
var REASON = {
  checkmate: function () { return (st.result.winner >= 0 ? nm(st.result.winner, true) : 'One bird') + (isYou(st.result.winner) ? ' have' : ' has') + ' given checkmate.'; },
  stalemate: function () { return nm(st.toMove, true) + (isYou(st.toMove) ? ' have no move and are' : ' has no move and is') + ' not in check. A draw.'; },
  'insufficient material': function () { return 'Neither bird has enough left to win. A draw.'; },
  'fifty-move rule': function () { return 'One hundred moves have passed with no pawn move and no capture. A draw here.'; },
  'threefold repetition': function () { return 'The same position has stood three times. A draw here.'; }
};
function reason() { var f = REASON[st.result.reason]; return f ? f() : ''; }
function moveWords(r) {
  if (r.castle) return 'castles, king ' + sqn(r.from) + ' to ' + sqn(r.to);
  return TYPE[r.promo ? 1 : r.type] + ' ' + sqn(r.from) + ' to ' + sqn(r.to) + (r.takenId >= 0 ? ', takes ' + TYPE[r.takenType] : '') + (r.promo ? ', becomes a ' + TYPE[r.promo] : '') + (r.mate ? ', checkmate' : r.check ? ', check' : '');
}

/* ------------------------------------------------------------ caption, clocks, turn tag ------------------------------------------------------------ */
function caption() {
  if (actMode && actMode !== 'cage') return ACT_CAP[actMode] || '';
  var b = st.beat, m = mover(), w = 1 - m, th = st.think;
  switch (b.name) {
    case 'think':
      if (st.speed === 'slow' && th) return nm(m, true) + ' is thinking, shown slowly. Line ' + th.reveal + ' of ' + th.log.length + '.';
      if (th && th.stakes && th.stakes.extended) return nm(m, true) + ' is looking again. The move it likes cannot be undone.';
      return nm(m, true) + ' is thinking. Nothing has happened on the board yet.';
    case 'ask': return nm(m, true) + ' has chosen. Can you guess its move?';
    case 'commit': return nm(m, true) + ' has chosen.';
    case 'move': return isYou(m) ? 'You move. For you this is an act.' : SIDE[m] + ' moves. For ' + side[m] + ' this is an act.';
    case 'sense': return SIDE[w] + ' sees it. For ' + side[w] + ' this is news.';
    case 'settle': return SIDE[w] + ' thinks again about what kind of player it faces.';
    case 'await': return 'Your move. You play ' + side[st.human] + '.';
    case 'wait': return 'Paused at move ' + st.view + '. Press Next to see one move.';
    case 'review': return 'Looking back at move ' + st.view + ' of ' + st.head + '.';
    case 'break': return 'The clocks are stopped. A short play: the birds’ lines are written, and the counts on the table are real.';
    case 'over': return 'The game is over. ' + reason();
  }
  return '';
}
var night = 0;
function skyWord() { var p = st.slow.phase; return night > 0.3 ? 'night' : p < 0.2 ? 'dawn' : p < 0.6 ? 'day' : 'late light'; }
function chrome() {
  setT('cap', caption());
  var c = st.clocks, brk = st.beat.name === 'break';
  setN('ck0', c.seconds, Math.floor(c.seconds)); setN('ck1', c.moves, c.moves); setN('ck2', c.cuts, c.cuts);
  $('ckStop').hidden = !brk;
  $('clocks3').setAttribute('aria-label', 'Three clocks. ' + Math.floor(c.seconds) + ' seconds of play. ' + c.moves + ' moves. ' + c.cuts + ' moves that cannot be undone.' + (brk ? ' The clocks are stopped.' : ''));
  var t = st.toMove;
  setT('turnTxt', st.over ? 'The game is over' : nm(t, true) + ' to move'); $('turnMk').className = 'mk mk' + t;
  var p = $('bPause'); p.textContent = st.paused ? 'Go' : 'Pause'; p.setAttribute('aria-pressed', st.paused ? 'true' : 'false'); p.setAttribute('aria-label', st.paused ? 'Carry on' : 'Pause the game');
  var slow = st.speed === 'slow' && st.beat.name === 'think';
  $('bNext').hidden = slow; $('bLine').hidden = !slow; $('bFinish').hidden = !slow;
  $('bBack').hidden = st.head < 1; $('scrub').hidden = st.head < 1;
  var r = $('scrubR'); if (+r.max !== st.head) r.max = st.head; if (document.activeElement !== r || +r.value !== st.view) r.value = st.view;
  setT('scrubL', 'Move ' + st.view + ' of ' + st.head); r.setAttribute('aria-valuetext', 'Move ' + st.view + ' of ' + st.head);
  $('bNow').hidden = st.view === st.head; $('bBranch').hidden = st.view === st.head || st.beat.name === 'break';
  var bird = st.mode === 'play' && !st.over && st.beat.name !== 'break';
  $('bGuess').hidden = !bird || st.beat.name !== 'await'; $('bTake').hidden = !(bird && st.beat.name === 'await' && st.takeBacksLeft > 0 && st.head >= 2 && st.view === st.head);
  var bb = $('bBreak'), stg = aux.brk.stage;
  bb.textContent = brkWant && st.beat.name !== 'break' ? 'After this move' : (stg !== 'off' && stg !== 'offer') ? 'Back to the game' : 'Break';
  $('bStars').hidden = !(night > 0.3 || st.over) || scene.kind === '2d' || scene.kind === 'stub';
  var inA = actMode && actMode !== 'cage', brkOn = stg !== 'off' && stg !== 'offer';
  $('bRelease').hidden = !canAct || brkOn; $('bRelease').textContent = releaseWant ? 'After this move' : 'Release the birds'; $('bPark').hidden = !canPark || brkOn; $('parkAgain').disabled = brkOn || inA;
  if (inA) { glC.setAttribute('aria-label', ACT_PIC[actMode] || PIC_LABEL); return; }
  glC.setAttribute('aria-label', PIC_LABEL + ' Move ' + st.view + '. ' + (st.over ? 'The game is over.' : nm(t, true) + ' to move.') + ' It is ' + skyWord() + ' in the picture, and ' + (night > 0 ? st.stars.length : 0) + ' stars are out.');
}
var PIC_LABEL = glC.getAttribute('aria-label');

/* ------------------------------------------------------------ shots, layers, tiers ------------------------------------------------------------ */
var shot = 'arch', layers = { think: false, trails: false, pawns: false, guess: false, land: false, clock: false, arrows: false, lift: false, crr: false };
function setShot(name, o) {
  if (K.SHOTS.indexOf(name) < 0) return false;
  if (scene.setShot(name, o) === false && scene.kind !== '2d') return false;
  shot = name; aux.poster = name === 'posters' && o && o.poster ? o.poster : null;
  all('[data-shot]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.shot === name ? 'true' : 'false'); });
  return true;
}
function setLayers(o) {
  for (var k in o) if (k in layers) layers[k] = !!o[k];
  if (o.lift) layers.pawns = true;
  if (o.crr) layers.clock = true;
  scene.setLayers(layers);
  all('[data-layer]').forEach(function (b) { b.setAttribute('aria-pressed', layers[b.dataset.layer] ? 'true' : 'false'); });
  all('[data-extra]').forEach(function (b) { b.checked = layers[b.dataset.extra]; });
  var x = layers.think && layers.trails && layers.pawns;
  $('bX').setAttribute('aria-pressed', x ? 'true' : 'false'); $('goX').setAttribute('aria-pressed', x ? 'true' : 'false');
  $('crrOn').hidden = !layers.crr; $('rtags').hidden = !layers.crr;
  lastNumT = 0;
}
function xray() { var on = !(layers.think && layers.trails && layers.pawns); setLayers({ think: on, trails: on, pawns: on, lift: on ? layers.lift : false }); return on; }
function setTier(t) {
  tierChosen = t >= 0; scene.setTier(t >= 0 ? t : autoTier);
  all('[data-q]').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.q === (tierChosen ? t : -1) ? 'true' : 'false'); });
  tierSay();
}
function tierSay() {
  var name = scene.kind === '2d' ? 'Flat' : scene.kind === 'stub' || scene.kind === 'none' ? 'None' : ['Lite', 'Standard', 'Full'][scene.tier];
  var s = (tierChosen ? 'Chosen by you: ' : 'Chosen for this device: ') + name + '.';
  if (scene.trialMs !== null && scene.trialMs !== undefined) s += ' A trial drawing took ' + N('nTrial', scene.trialMs, b1(scene.trialMs)) + ' thousandths of a second a frame' + (scene.info ? ' on “' + esc(scene.info) + '”' : '') + '.';
  s += ' The birds’ thinking took ' + N('nSearch', st.perf.searchMsLastMove, Math.round(st.perf.searchMsLastMove)) + ' thousandths of a second on the last move.';
  if (scene.kind === '2d') s += ' This browser cannot draw the cage, so the board is shown flat. The rules and the numbers are the same.';
  setH('devSay', s); setH('qSay', s.replace(/id="n/g, 'id="q'));
}

/* ------------------------------------------------------------ the deck, stepping in ------------------------------------------------------------ */
var deck = $('deck'), full = false, curTab = 'layers', lastFocus = null;
var bar = document.createElement('div'); bar.id = 'bar'; pic.parentNode.insertBefore(bar, pic.nextSibling);
var bar0 = document.createElement('div'); bar0.id = 'bar0'; pic.parentNode.insertBefore(bar0, pic);
function place() {
  var wide = window.innerWidth > 900, intro = $('intro'), epi = $('epi');
  /* stepped in, the browser shows only the stage, so the deck moves inside it and back again */
  if (full && deck.parentNode !== stage) stage.appendChild(deck);
  if (!full && deck.parentNode !== $('right')) $('right').appendChild(deck);
  var wantRight = wide && deck.hidden;
  if (wantRight && intro.parentNode !== $('right')) $('right').insertBefore(intro, $('right').firstChild);
  if (!wantRight && intro.parentNode !== $('left')) $('left').appendChild(intro);
  /* on a phone the verse and its gloss follow the invitation, so the first screen holds the board */
  if (!wide && epi.parentNode !== $('left')) $('left').appendChild(epi), $('left').insertBefore($('sub'), epi);
  var phone = (window.innerWidth <= 700 || scene.kind === '2d') && !full, bl = document.querySelector('.chrome.bl2'), br = document.querySelector('.chrome.br');
  if (phone && bl.parentNode !== bar) { bar.appendChild(bl); bar.appendChild(br); }
  if (!phone && bl.parentNode === bar) { pic.appendChild(bl); pic.appendChild(br); }
  var tl = document.querySelector('.chrome.tl'), tr = document.querySelector('.chrome.tr');
  if (phone && tr.parentNode !== bar0) { bar0.appendChild(tl); bar0.appendChild(tr); }
  if (!phone && tr.parentNode === bar0) { pic.appendChild(tl); pic.appendChild(tr); }
  var inv = $('invite'), sp = $('speech');
  if (!wide && inv.previousElementSibling !== sp) sp.parentNode.insertBefore(inv, sp.nextSibling);
  if (wide && inv.parentNode !== intro) intro.insertBefore(inv, intro.firstChild);
  if (wide && epi.parentNode === $('left')) { var h = document.querySelector('header'); h.appendChild(epi); h.appendChild($('sub')); }
  /* in the sky, on a wide screen, the duet panel stands beside the picture so that both are seen at once */
  var du = $('duet'), duR = wide && !full && !du.hidden;
  if (duR && du.parentNode !== $('right')) $('right').insertBefore(du, $('right').firstChild);
  if (!duR && du.parentNode !== $('under')) $('under').insertBefore(du, $('clocks3'));
}
function tab(name) {
  if (['layers', 'minds', 'clocks', 'dials'].indexOf(name) < 0) return false;
  curTab = name;
  ['layers', 'minds', 'clocks', 'dials'].forEach(function (t) { var on = t === name; $('t-' + t).setAttribute('aria-selected', on ? 'true' : 'false'); $('t-' + t).tabIndex = on ? 0 : -1; $('p-' + t).hidden = !on; });
  lastNumT = 0; lastChartT = 0; return true;
}
function openDeck(on, name) {
  if (name) tab(name);
  if (deck.hidden === !on) return;
  deck.hidden = !on; $('bDeck').hidden = on; $('bDeck').setAttribute('aria-expanded', on ? 'true' : 'false');
  stage.classList.toggle('deckopen', on);
  place(); scene.resize(); lastNumT = 0; lastChartT = 0; kick();
  if (!on && document.activeElement && deck.contains(document.activeElement)) $('bDeck').focus();
}
function setFull(on, quiet) {
  on = !!on; if (on === full) return; full = on;
  stage.classList.toggle('full', on); document.body.classList.toggle('lock', on); document.documentElement.classList.toggle('lock', on);
  var b = $('bFull'); b.textContent = on ? 'Step out' : 'Step in'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.setAttribute('aria-label', on ? 'Step out' : 'Fill the screen with the board');
  $('bX').hidden = !on; place(); viewGroup();
  all('.wrap > *').forEach(function (e) { if (!e.contains(stage) && e.tagName !== 'SCRIPT') { if (on) e.setAttribute('inert', ''); else e.removeAttribute('inert'); } });
  if (on && !quiet && !('nofs' in Q) && stage.requestFullscreen) { try { var p = stage.requestFullscreen(); if (p && p.catch) p.catch(function () { }); } catch (e) { } }
  if (!on && document.fullscreenElement && document.exitFullscreen) { try { document.exitFullscreen(); } catch (e) { } }
  $('fullSay').hidden = !on || !$('fullSay').textContent;
  setTimeout(function () { scene.resize(); }, 60); scene.resize();
}
function viewGroup() {
  var group = full && pic.clientWidth > 700;
  $('bView').hidden = group; if (group) $('viewMenu').hidden = false; else if ($('bView').getAttribute('aria-expanded') !== 'true') $('viewMenu').hidden = true;
}
document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && full && !('nofs' in Q)) setFull(false); });

/* ------------------------------------------------------------ playing a move: tap, then tap ------------------------------------------------------------ */
var sel = -1, targets = [], cursor = -1, promoWait = null, seeds = {}, focusId = -1;
function clearSel() { sel = -1; targets = []; scene.setSelection(-1, []); gridNames(); }
function canPlay() { return st.mode === 'play' && st.beat.name === 'await' && st.view === st.head && !st.over; }
function asking() { return st.mode === 'play' && st.beat.name === 'ask' && st.ask && st.ask.open !== false && !st.ask.rows; }
function pieceAt(q) { var id = st.board[q]; return id >= 0 ? st.pieces[id] : null; }
function play(uci) { clearSel(); var ok = match.play(uci); return ok; }
function seedTotal() { var n = 0; for (var k in seeds) n += seeds[k]; return n; }
function seedsChanged() {
  var list = [], th = st.think;
  for (var k in seeds) if (seeds[k] > 0) { var l = th && th.lines.filter(function (x) { return x.uci === k; })[0]; if (l) list.push({ from: l.from, to: l.to, n: seeds[k] }); }
  aux.guessSeeds = list.length ? list : null;
  var left = K.GUESS.seeds - seedTotal();
  setH('gSeeds', 'Seeds left: ' + N('nSeeds', left, left)); $('gGo').disabled = left !== 0;
}
function seedMoves(from) { var th = st.think; return th ? th.lines.filter(function (l) { return l.from === from; }).map(function (l) { return { to: l.to, uci: l.uci, capture: st.board[l.to] >= 0, promo: false, kinds: [] }; }) : []; }
function onSquare(q, key) {
  if (q < 0) return;
  var pc = pieceAt(q), i;
  if (asking()) {
    var bird = st.think.side;
    if (sel >= 0) {
      var t = targets.filter(function (x) { return x.to === q; })[0];
      if (t) { if (key === 'Backspace') { if (seeds[t.uci] > 0) seeds[t.uci]--; } else if (seedTotal() < K.GUESS.seeds) seeds[t.uci] = (seeds[t.uci] || 0) + 1; seedsChanged(); clearSel(); return; }
      if (q === sel) { clearSel(); return; }
    }
    if (pc && pc.side === bird && seedMoves(q).length) { sel = q; targets = seedMoves(q); scene.setSelection(q, targets); gridNames(); return; }
    /* a tap on a seeded target with nothing held takes one seed back */
    for (var u in seeds) if (seeds[u] > 0) { var ln = st.think.lines.filter(function (x) { return x.uci === u; })[0]; if (ln && ln.to === q) { seeds[u]--; seedsChanged(); return; } }
    clearSel(); return;
  }
  if (st.mode === 'play' && !st.over && st.view === st.head) {
    if (!canPlay()) { if (pc && pc.side === st.human) toast('It is not your turn yet.'); else if (layers.trails && pc) focus(pc.id); return; }
    if (sel >= 0) {
      if (q === sel) { clearSel(); return; }
      var hit = targets.filter(function (x) { return x.to === q; });
      if (hit.length) {
        if (hit[0].promo) { promoWait = hit[0].uci.slice(0, 4); $('promo').hidden = false; all('[data-promo]')[0].focus(); return; }
        play(hit[0].uci); return;
      }
      if (pc && pc.side === st.human) { /* pick up another of your own */ }
      else { match.play(sqn(sel) + sqn(q)); return; }
    }
    if (pc && pc.side === st.human) { sel = q; targets = match.legalFrom(q); scene.setSelection(q, targets); gridNames(); if (layers.trails) focus(pc.id); return; }
    if (pc) { toast('That piece belongs to ' + side[pc.side] + '.'); return; }
    clearSel(); return;
  }
  if (pc) focus(pc.id === focusId ? -1 : pc.id);
}
function focus(id) { focusId = id; scene.setFocusPiece(id); lastNumT = 0; }
all('[data-promo]').forEach(function (b) { b.addEventListener('click', function () { $('promo').hidden = true; if (promoWait) play(promoWait + b.dataset.promo); promoWait = null; }); });

/* pointer on the picture */
(function () {
  var down = null, posterBack = null;
  pic.addEventListener('pointerdown', function (e) { if (e.target !== glC && e.target !== ovC) return; down = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, moved: false }; if (full) { try { glC.setPointerCapture(e.pointerId); } catch (er) { } } });
  pic.addEventListener('pointermove', function (e) { if (!down) return; if (Math.abs(e.clientX - down.x) + Math.abs(e.clientY - down.y) > 8) down.moved = true; if (full && down.moved && actMode === 'cage') { scene.orbit(e.clientX - down.px, e.clientY - down.py); down.px = e.clientX; down.py = e.clientY; } });
  pic.addEventListener('pointerup', function (e) {
    var d = down; down = null; if (!d || d.moved) return;
    if (actMode !== 'cage') { io.step = 1; return; }   /* in the park a tap is "next line" when reading slowly; nothing on the board can be picked */
    if (introSkip()) return;
    var q = scene.pick(e.clientX, e.clientY);
    if (q >= 0) { cursor = q; scene.setCursor(-1); onSquare(q); return; }
    var th = scene.pickThing(e.clientX, e.clientY);
    if (th && th.part === 'world' && /^P\d+$/.test(th.id) && aux.poster !== th.id) { posterBack = shot === 'posters' ? posterBack : shot; setShot('posters', { poster: th.id }); $('postersBox').open = true; posters(); var tw = $('tw' + th.id); announce(tw ? 'Poster. ' + tw.textContent : 'Poster.'); }
    else if (aux.poster) setShot(posterBack || 'arch');   // a second tap, on the poster or off it, goes back
    else if (th && th.id === 'table') breakPress();
    else if (th && (th.id === 'robin' || th.id === 'tit')) setShot(th.id);
  });
  pic.addEventListener('pointercancel', function () { down = null; });
  pic.addEventListener('wheel', function (e) { if (!full) return; e.preventDefault(); scene.zoom(e.deltaY > 0 ? 0.92 : 1.08); }, { passive: false });
})();
function introSkip() { if (introDone || (actMode && actMode !== 'cage')) return false; if (window.BBWorld && window.BBWorld.skipIntro) { try { window.BBWorld.skipIntro(); } catch (e) { } } introDone = true; return false; }

/* the keyboard's board: a hidden 8 by 8 grid with a roving tab stop */
var cells = [];
(function () {
  var g = $('kb');
  for (var r = 7; r >= 0; r--) { var row = document.createElement('div'); row.setAttribute('role', 'row');
    for (var f = 0; f < 8; f++) { var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'gridcell'); b.tabIndex = -1; b.dataset.sq = r * 8 + f; row.appendChild(b); cells[r * 8 + f] = b; }
    g.appendChild(row); }
  cells[12].tabIndex = 0;
  g.addEventListener('focusin', function (e) { var q = +e.target.dataset.sq; if (q >= 0) { cursor = q; scene.setCursor(q); } });
  g.addEventListener('focusout', function () { setTimeout(function () { if (!g.contains(document.activeElement)) scene.setCursor(-1); }, 0); });
  g.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var q = cursor < 0 ? 12 : cursor, f = q & 7, r = q >> 3, k = e.key, go = -1;
    if (k === 'ArrowUp') go = r < 7 ? q + 8 : q; else if (k === 'ArrowDown') go = r > 0 ? q - 8 : q; else if (k === 'ArrowRight') go = f < 7 ? q + 1 : q; else if (k === 'ArrowLeft') go = f > 0 ? q - 1 : q;
    else if (k === 'Home') go = r * 8; else if (k === 'End') go = r * 8 + 7; else if (k === 'PageUp') go = 56 + f; else if (k === 'PageDown') go = f;
    if (go >= 0) { e.preventDefault(); e.stopPropagation(); cells[q].tabIndex = -1; cells[go].tabIndex = 0; cells[go].focus(); return; }
    if (k === 'Enter' || k === ' ' || k === 'Backspace') { e.preventDefault(); e.stopPropagation(); onSquare(q, k); return; }
    if (k === 'Escape' && sel >= 0) { e.preventDefault(); e.stopPropagation(); clearSel(); }
  });
  g.addEventListener('click', function (e) { var q = e.target.dataset ? +e.target.dataset.sq : -1; if (e.detail && q >= 0) onSquare(q); });
})();
function gridNames() {
  for (var q = 0; q < 64; q++) {
    var pc = pieceAt(q), s = sqn(q), t = null;
    if (sel >= 0) t = targets.filter(function (x) { return x.to === q; })[0];
    if (t) s += pc ? ', can take ' + (isYou(pc.side) ? 'your ' : side[pc.side] + '’s ') + TYPE[pc.type] + ' here' : ', can move here';
    else if (pc) { s += ', ' + (isYou(pc.side) ? 'your ' : side[pc.side] + '’s ') + TYPE[pc.type]; if (q === sel) s += ', picked up'; else if (canPlay() && pc.side === st.human && match.legalFrom(q).length) s += ', can move'; }
    else s += ', empty';
    if (cells[q].getAttribute('aria-label') !== s) cells[q].setAttribute('aria-label', s);
  }
}

/* ------------------------------------------------------------ the speech card ------------------------------------------------------------ */
var saidList = [];
function showLine(u, now) {
  var sg = u.song ? '<i class="song">' + esc(u.song) + '</i>' : '';
  var el = $('line'); el.className = 's' + u.who; setH(el, sg + mk(u.who) + esc(u.text));
  var br = $('bracket'), set = speech.settings();
  br.hidden = !(set.theory && u.theory); br.textContent = u.theory ? u.theory : '';
  aux.say = { who: u.who, t0: now };
  saidList.push(u); if (saidList.length > 3) saidList.shift();
  setH('said', saidList.map(function (x) { return '<li class="who' + x.who + '">' + mk(x.who) + esc(SIDE[x.who] + ': ' + x.text) + '</li>'; }).join(''));
  var fs = $('fullSay'); fs.className = 'who' + u.who; fs.innerHTML = sg + mk(u.who) + esc(u.text); fs.hidden = !full;
}
function emptyLine() {
  var el = $('line'); el.className = 'none'; $('bracket').hidden = true;
  el.textContent = st.mode === 'play' && st.human >= 0 ? SIDE[1 - st.human] + ' will tell you what it expected.' : 'The birds speak when something happens.';
  $('fullSay').hidden = true; $('fullSay').textContent = '';
}
$('swTheory').checked = 'theory' in Q; $('swLess').checked = Q.say === 'less';
$('swTheory').addEventListener('change', function () { speech.set({ theory: this.checked }); var u = saidList[saidList.length - 1]; $('bracket').hidden = !(this.checked && u && u.theory); lastNumT = 0; brkPrinted = ''; });
$('swLess').addEventListener('change', function () { speech.set({ less: this.checked }); });

/* ------------------------------------------------------------ the move list ------------------------------------------------------------ */
function moveItem(row, rec) {
  var s = row.ply + '. ' + SIDE[row.side] + ': ' + moveWords(rec) + ' (' + row.san + '). ' + (row.canUndo ? 'Can be undone.' : 'Cannot be undone.');
  if (row.bits !== null) s += ' ' + SIDE[1 - row.side] + '’s surprise: ' + b1(row.bits) + ' bits.';
  if (row.gamma !== null) s += ' Trust ' + b1(row.gamma) + '.';
  return s;
}
var listed = 0;
function moveList(reset) {
  var ol = $('moves'), recs = null;
  if (reset || listed > st.head) { ol.innerHTML = ''; listed = 0; }
  while (listed < st.head) {
    recs = recs || match.record(); var row = st.history[listed], li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button'; b.textContent = moveItem(row, recs[listed]); b.dataset.ply = listed + 1; li.appendChild(b); ol.appendChild(li); listed++;
  }
  all('button', ol).forEach(function (b) { var on = +b.dataset.ply === st.view; if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
}
$('moves').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) seek(+b.dataset.ply); });
$('copyMoves').addEventListener('click', function () {
  var t = match.pgn(), done = function (ok) { $('copySay').textContent = ok ? 'Copied.' : t; };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { done(true); }, function () { done(false); }); else done(false);
});

/* ------------------------------------------------------------ posters: the text twins ------------------------------------------------------------ */
function posters() {
  var W = window.BBWorld, list = W && W.POSTERS;
  if (!list) { setH('posters', '<li>The posters are not drawn in this build.</li>'); return; }
  var feed = null; try { feed = W.feed ? W.feed(st, aux) : null; } catch (e) { feed = null; }
  var n = feed && feed.P2 ? feed.P2.n : st.layers.counter, tally = feed && feed.P10 ? feed.P10.tally : st.stars.length;
  var rows = hideMind() ? [] : (feed && feed.P3 ? feed.P3.rows : []);
  setH('posters', list.map(function (p) {
    var lines = p.lines.map(function (l) { return esc(l).replace('[n]', N('nP2', n, n)).replace('[tally]', N('nP10', tally, tally)); });
    if (p.id === 'P3') lines = rows.map(function (r) { return esc(r.join('  ')); });
    var s = '<li id="tw' + p.id + '">' + (p.title ? '<b>' + (p.struck ? '<s>' + esc(p.struck) + '</s> ' : '') + esc(p.title) + '</b>' : '') + lines.join('\n');
    if (p.tabs) s += '\n' + esc(p.tabs.join('  '));
    if (p.credit) s += '\n' + esc(p.credit);
    if (p.small) s += '\n' + esc(p.small);
    if (p.pencil) s += '\n' + esc(p.pencil);
    if (p.id === 'P2') s += '<i>Moves since a pawn moved or a piece was taken: ' + n + '</i>';
    return s + '<i>' + esc(p.alt || '') + '</i></li>';
  }).join(''));
}

/* ------------------------------------------------------------ live numbers ------------------------------------------------------------ */
var lastRes = [null, null];   /* each bird's latest finished guess, kept so its sums stay readable between moves */
function lastResult() { var g = st.guess; if (g && g.result) return g; var a = lastRes[0], b = lastRes[1]; if (st.view !== st.head) return null; return a && b ? (a.ply > b.ply ? a : b) : (a || b); }
function lastBitsRow() { for (var i = Math.min(st.view, st.history.length) - 1; i >= 0; i--) if (st.history[i].bits !== null) return st.history[i]; return null; }
function lastOwnRow() { for (var i = Math.min(st.view, st.history.length) - 1; i >= 0; i--) if (st.history[i].G !== null) return st.history[i]; return null; }
function strip() {
  var th = st.think, g = st.guess, r = lastBitsRow(), o = [], m = mover();
  function row(label, html) { o.push('<dt>' + label + '</dt><dd>' + html + '</dd>'); }
  row('Positions looked at this move', th && !th.human ? N('s1', th.nodes, F.comma(th.nodes)) : 'none');
  if (th && !th.human) { row('Lines scored', N('s2', th.scored, th.scored)); row('Lines dropped', N('s3', th.dropped, th.dropped)); row('Time the thinking took on your device', N('s3b', th.ms, Math.round(th.ms)) + ' thousandths of a second'); }
  row('Surprise to the watching bird (bits)', r ? N('s4', r.bits, b1(r.bits)) + ', about 1 in ' + N('s4b', Math.round(Math.pow(2, r.bits)), Math.round(Math.pow(2, r.bits))) : 'no move yet');
  [0, 1].forEach(function (b) { var t = st.minds[b].trust; if (t) row('Trust in its plan, ' + side[b], N('s5' + b, t.gamma, b1(t.gamma)) + ' (its setting is ' + st.minds[b].gammaBase + ')'); });
  row('How many moves it is really choosing between', th && !th.human && !hideMind() ? N('s6', th.liveMoves, b1(th.liveMoves)) : g ? N('s6', g.liveMoves, b1(g.liveMoves)) : 'none');
  row('Squares closed by pawns', N('s7a', st.fields.closedCount[0], st.fields.closedCount[0]) + ' and ' + N('s7b', st.fields.closedCount[1], st.fields.closedCount[1]));
  row('Piece moves held back by the pawns (%)', N('s8', st.fields.held, p0(st.fields.held)));
  row('Out and back', N('s9', st.totals.surplus, st.totals.surplus) + ' squares');
  row('Moves since the last pawn move or capture', N('s10', st.layers.counter, st.layers.counter) + ' of ' + K.COUNTER_MAX);
  row('Times this position has stood', N('s11', st.layers.repeats, st.layers.repeats));
  row('Pieces left by weight (out of 24)', N('s12', st.layers.left, st.layers.left) + ', ' + K.BANDS[st.layers.band].name);
  row('The last move', st.last ? esc(st.last.san) + ', ' + (st.last.canUndo ? 'can be undone' : 'cannot be undone') : 'none yet');
  setH('strip', o.join(''));
}
function ladder() {
  var th = st.think, n = th && !th.human ? th.nodes : 0;
  setN('ld1', n, F.comma(n)); setN('ld2a', st.totals.pieceTravel, st.totals.pieceTravel); setN('ld2b', st.totals.pieceNet, st.totals.pieceNet);
  setN('ld3', st.counts.cannotUndo, st.counts.cannotUndo); setN('ld4', st.layers.left, st.layers.left); setN('ld5', st.legalNow, st.legalNow);
}
function ladder2() {
  var th = st.think, n = th && !th.human ? th.nodes : 0;
  setH('ladder2', [['Thinking', 'Positions looked at this move: ' + N('k1', n, F.comma(n))],
    ['Piece play that can be undone', 'Moved ' + N('k2a', st.totals.pieceTravel, st.totals.pieceTravel) + ' squares, ' + N('k2b', st.totals.pieceNet, st.totals.pieceNet) + ' from home'],
    ['Pawns and material', 'Moves that cannot be undone: ' + N('k3', st.counts.cannotUndo, st.counts.cannotUndo)],
    ['The phase of the game', 'Pieces left by weight: ' + N('k4', st.layers.left, st.layers.left) + ' of 24'],
    ['The rules', 'Legal moves now: ' + N('k5', st.legalNow, st.legalNow)]].map(function (r) { return '<li><div><h3>' + r[0] + '</h3><p>' + r[1] + '</p></div></li>'; }).join(''));
}
function wdlOf(line) { return line.q.map(function (x) { return Math.round(x * 100); }); }
function maths() {
  var g = lastResult(), th = st.think, m = mover(), w = 1 - m, row = lastOwnRow(), s;
  var res = g ? g.result : null, W = g ? g.side : w;
  if (res) {
    setH('m1', SIDE[W] + ' gave ' + esc(res.san) + ' a chance of ' + N('m1p', res.p, p0(res.p)) + ' per cent' + '. Surprise: ' + N('m1b', res.bits, b1(res.bits)) + ' bits.');
    setH('m2', SIDE[W] + '’s belief moved ' + N('m2s', res.shiftBits, F.fix(res.shiftBits, 2)) + ' bits. Its new belief misses the move by ' + N('m2a', -res.accuracyBits, F.fix(-res.accuracyBits, 2)) + ' bits. Together: ' + N('m2f', res.freeBits, F.fix(res.freeBits, 2)) + ' bits. Surprise: ' + N('m2b', res.bits, F.fix(res.bits, 2)) + ' bits. Here they are equal, because fifteen ideas are few enough to weigh exactly. With a harder problem the two together would be the larger.');
  } else { setH('m1', 'Waiting for a move that a bird is watching.'); setH('m2', 'Waiting for a move that a bird is watching.'); }
  s = res ? SIDE[W] + ' changed its belief by ' + N('m3s', res.shiftBits, F.fix(res.shiftBits, 2)) + ' bits on the last move. ' : '';
  if (row) s += SIDE[row.side] + ' changed the board by one move, chosen at a cost of ' + N('m3g', row.G, bits2(row.G)) + ' bits.';
  setH('m3', s || 'Waiting for the first move.');
  if (row) setH('m4', SIDE[row.side] + '’s move ' + esc(row.san) + ': distance from what it wants ' + N('m4r', row.risk, bits2(row.risk)) + ' bits, less learning ' + (row.epi === null ? 'not worked out' : N('m4e', row.epi, bits2(row.epi)) + ' bits') + ', is cost ' + N('m4g', row.G, bits2(row.G)) + ' bits. Trust ' + N('m4t', row.gamma, b1(row.gamma)) + '. Chance ' + N('m4p', row.pOwn, p0(row.pOwn)) + ' per cent' + '.');
  else setH('m4', 'Waiting for a bird to choose a move.');
  var bird = st.minds[m].trust ? m : st.minds[w].trust ? w : -1;
  if (bird >= 0) { var t = st.minds[bird].trust; setH('m5', N('m5f', t.fixity, p0(t.fixity)) + ' per cent of the pawns are blocked. That sets ' + side[bird] + '’s dial to ' + N('m5g0', t.gamma0, b1(t.gamma0)) + '. After its last forecast it stands at ' + N('m5g', t.gamma, b1(t.gamma)) + '.'); }
  /* the six plain sums */
  var top = th && !th.human && !hideMind() && th.lines.length ? th.lines[0] : null;
  if (top) { var q = wdlOf(top); setH('e1', SIDE[th.side] + '’s likeliest move scores ' + N('e1s', top.score, F.pawns(top.score)) + '. Chances: win ' + N('e1w', top.q[0], q[0]) + ', draw ' + N('e1d', top.q[1], q[1]) + ', lose ' + N('e1l', top.q[2], q[2]) + ' per cent.'); }
  else if (!$('e1')._h) setH('e1', 'Waiting for a bird to think.');
  var wb = st.minds[w].kind === 'agent' ? w : m, ab = st.minds[wb].about;
  setH('e2', SIDE[wb] + '’s top idea: looks ' + N('e2d', ab.top.depth, ab.top.depth) + ' ahead, trust ' + N('e2g', ab.top.gamma, ab.top.gamma) + '. Weight ' + N('e2p', ab.top.p, p0(ab.top.p)) + ' per cent' + '.');
  var T = st.totals;
  setH('e3', 'All pieces: ' + N('e3a', T.pieceTravel, T.pieceTravel) + ' − ' + N('e3b', T.pieceNet, T.pieceNet) + ' = ' + N('e3c', T.pieceTravel - T.pieceNet, T.pieceTravel - T.pieceNet) + '. All pawns: ' + N('e3d', T.pawnTravel, T.pawnTravel) + ' − ' + N('e3e', T.pawnNet, T.pawnNet) + ' = ' + N('e3f', T.pawnTravel - T.pawnNet, T.pawnTravel - T.pawnNet) + '.');
  var f = st.fields;
  setH('e4', '1 − ' + N('e4a', f.withPawns, f.withPawns) + ' ÷ ' + N('e4b', f.withoutPawns, f.withoutPawns) + ' = ' + N('e4c', f.held, F.fix(f.held, 2)) + '.');
  setH('e5', 'Count ' + N('e5a', st.layers.counter, st.layers.counter) + '. Last set to zero at move ' + N('e5b', st.layers.lastCut.ply, st.layers.lastCut.ply) + '.');
  if (bird >= 0) { var t2 = st.minds[bird].trust; setH('e6', SIDE[bird] + ': ' + N('e6a', st.minds[bird].gammaBase, st.minds[bird].gammaBase) + ' × ' + N('e6b', t2.factor, F.fix(t2.factor, 3)) + ' = ' + N('e6c', t2.gamma0, b1(t2.gamma0)) + '.'); }
}

/* the Layers tab: one sentence for each layer that is on */
function laySay() {
  var th = st.think, g = st.guess, m = mover(), w = 1 - m, o = [], f = st.fields, T = st.totals, L = st.layers;
  function say(name, html) { o.push('<p class="say"><b>' + name + '.</b> ' + html + '</p>'); }
  if (layers.think) {
    if (th && th.human) say('Thinking', 'No one can see inside your head. Only your move reaches the board.');
    else if (th && !hideMind()) say('Thinking', nm(th.side, true) + ' has looked at ' + N('l1a', th.nodes, F.comma(th.nodes)) + ' positions this move. It scored ' + N('l1b', th.scored, th.scored) + ' lines and dropped ' + N('l1c', th.dropped, th.dropped) + '. None of this is on the board.' +
      (st.speed === 'slow' ? ' This is a slow replay. The search itself took ' + N('l1d', th.ms, Math.round(th.ms)) + ' thousandths of a second on your device.' : ''));
    else say('Thinking', hideMind() ? caption() : 'No bird is thinking now.');
  }
  if (layers.trails) say('Pieces', 'Ink shows where a piece has been. Gold shows how far it is from home. Pieces: moved ' + N('l2a', T.pieceTravel, T.pieceTravel) + ', from home ' + N('l2b', T.pieceNet, T.pieceNet) + '. Pawns: moved ' + N('l2c', T.pawnTravel, T.pawnTravel) + ', from home ' + N('l2d', T.pawnNet, T.pawnNet) + '.' + focusSay());
  if (layers.pawns) say('Pawns', 'Hatched squares are closed by a pawn. The Robin’s pawns close ' + N('l3a', f.closedCount[0], f.closedCount[0]) + ' squares and the Blue Tit’s ' + N('l3b', f.closedCount[1], f.closedCount[1]) + '. Piece moves held back by the pawns: ' + N('l3c', f.held, p0(f.held)) + ' per cent.');
  if (layers.guess) {
    var r = lastBitsRow(), s = '';
    if (g && g.top.length) { s = SIDE[g.side] + ' expects ' + esc(g.top[0].san) + ' (' + N('l4a', g.top[0].p, p0(g.top[0].p)) + ' per cent)' + (g.top[1] ? ', then ' + esc(g.top[1].san) : '') + (g.top[2] ? ', then ' + esc(g.top[2].san) : '') + '. '; }
    else s = 'No bird is guessing this move. ';
    if (r) s += 'Surprise to the watching bird at the last move: ' + N('l4b', r.bits, b1(r.bits)) + ' bits.';
    say('Guessing', s);
  }
  if (layers.land) say('Where next', th && !th.human && !hideMind() && f.landingOnClosed !== null ? 'Light stands where ' + side[th.side] + '’s next move is likely to land. Moves still live: ' + N('l5a', th.liveMoves, b1(th.liveMoves)) + '. Share of that light on squares closed by the other bird’s pawns: ' + N('l5b', f.landingOnClosed, p0(f.landingOnClosed)) + ' per cent.' : 'Light stands where a bird’s next move is likely to land. No bird is choosing now.');
  if (layers.clock) say('Clock', 'Moves since the last pawn move or capture: ' + N('l6a', L.counter, L.counter) + ' of ' + K.COUNTER_MAX + '. ' + (L.lastCut.kind === 'start' ? 'Nothing has reset it yet.' : 'The last one was a ' + L.lastCut.kind + ' at move ' + N('l6b', L.lastCut.ply, L.lastCut.ply) + '.') + ' This position has stood ' + N('l6c', L.repeats, L.repeats) + (L.repeats === 1 ? ' time.' : ' times.'));
  setH('laySay', o.join(''));
  setH('skySay', 'The sky follows the pieces left. Dawn with all of them, night with kings and pawns. Pieces left by weight: ' + N('lsk', L.left, L.left) + ' of 24 (' + K.BANDS[L.band].name + '). The three names are our three bands; the lines between them are our settings.');
  setH('starSay', 'Each star is a move that could not be undone. There are ' + N('lst', st.clocks.cuts, st.clocks.cuts) + '. By day they are there and cannot be seen. When the game ends they all come out.');
}
function focusSay() { var p = focusId >= 0 ? st.pieces[focusId] : null; return p ? ' The ' + TYPE[p.type] + ' you chose has moved ' + N('lf1', p.travel, p.travel) + ' squares, ended ' + N('lf2', p.net, p.net) + ' from home.' : ''; }

/* the Minds tab */
function dialSvg(t, base, b) {
  function ang(g) { var x = Math.max(-2, Math.min(2, Math.log(g / base) / LN2)); return x * 32; }
  function hand(a, r0, r1, col, wd) { var q = (a - 90) * Math.PI / 180; return '<line x1="' + (46 + r0 * Math.cos(q)).toFixed(1) + '" y1="' + (50 + r0 * Math.sin(q)).toFixed(1) + '" x2="' + (46 + r1 * Math.cos(q)).toFixed(1) + '" y2="' + (50 + r1 * Math.sin(q)).toFixed(1) + '" stroke="' + col + '" stroke-width="' + wd + '"/>'; }
  return '<svg class="dial" viewBox="0 0 92 56" role="img" aria-label="A dial. The needle shows trust ' + b1(t.gamma) + '. The gold notch shows where the pawns set it, ' + b1(t.gamma0) + '."><path d="M6 50 A40 40 0 0 1 86 50" fill="none" stroke="' + K.COL.soft + '" stroke-width="1.2"/>' +
    hand(ang(base), 36, 41, K.COL.soft, 1) + hand(ang(t.gamma0), 33, 44, K.COL.leaf, 3) + hand(ang(t.gamma), 0, 38, b ? K.COL.tit : K.COL.robin, 2) + '<circle cx="46" cy="50" r="2.6" fill="' + K.COL.ink + '"/></svg>';
}
function bars(obj, keys, b, id) {
  return '<div class="bars c' + b + '">' + keys.map(function (k, i) { var p = obj[k]; return '<span>' + N(id + i, p, p0(p)) + '<i style="height:' + Math.round(p * 34) + 'px"></i>' + k + '</span>'; }).join('') + '</div>';
}
function mindCol(b) {
  var md = st.minds[b], th = st.think, g = st.guess, o = [], t = md.trust, i;
  o.push('<div class="c' + b + '"><h3>' + mk(b) + SIDE[b] + (isYou(b) ? ' (you)' : '') + '</h3>');
  if (th && th.side === b && !th.human) {
    o.push('<p class="label">What it is weighing</p>');
    if (hideMind()) o.push('<p class="small">' + esc(caption()) + '</p>');
    else {
      o.push('<p class="small">Each row: the move, the chance it gives each move, the search score (in pawns), distance from what it wants, what it expects to learn, and the cost of the move.</p>');
      th.lines.slice(0, 5).forEach(function (l, j) {
        var id = 'w' + b + j, probe = th.probe && th.probe.uci === l.uci;
        o.push('<div class="mrow"><span>' + esc(l.san) + '</span><span class="bar"><i style="width:' + Math.round(l.p * 100) + '%"></i></span><small>' +
          (l.dropped ? 'dropped' + (l.refutation ? ' by ' + esc(l.refutation.san) : '') + ' · ' : '') + N(id + 'p', l.p, p0(l.p)) + ' per cent · ' + N(id + 's', l.score, F.pawns(l.score)) + ' · ' + N(id + 'r', l.risk, bits2(l.risk)) + ' bits · ' +
          (l.epi === null ? 'not worked out' : N(id + 'e', l.epi, bits2(l.epi)) + ' bits') + ' · ' + N(id + 'g', l.G, bits2(l.G)) + ' bits' + (probe ? ' · a question' : '') + '</small></div>');
      });
      if (th.lines.length) { var q = wdlOf(th.lines[0]); o.push('<p class="small">Its chances: win, draw, lose, after ' + esc(th.lines[0].san) + ': ' + N('wq' + b + '0', th.lines[0].q[0], q[0]) + ', ' + N('wq' + b + '1', th.lines[0].q[1], q[1]) + ', ' + N('wq' + b + '2', th.lines[0].q[2], q[2]) + ' per cent. What it wants: ' + WANT[th.prefs] + '.</p>'); }
      if (th.stakes && th.stakes.extended) o.push('<p class="small">The move it liked best could not be undone, so it looked again: ' + N('wst' + b, th.nodes, F.comma(th.nodes)) + ' positions, ' + N('wsf' + b, th.stakes.nodesFirst, F.comma(th.stakes.nodesFirst)) + ' at first.</p>');
      if (th.probe) o.push('<p class="small">A question: it gave up ' + N('wpg' + b, th.probe.gaveUp, bits2(th.probe.gaveUp)) + ' bits to learn ' + N('wpl' + b, th.probe.gain, bits2(th.probe.gain)) + ' bits.</p>');
    }
  }
  o.push('<p class="label">How far it trusts its plan</p>');
  if (!t) o.push('<p class="small">You have no dial here. Only you know how far you trust your plan.</p>');
  else {
    o.push(dialSvg(t, md.gammaBase, b) + '<p class="small">Trust in its plan: ' + N('tg' + b, t.gamma, b1(t.gamma)) + '. Its setting is ' + N('tb' + b, md.gammaBase, md.gammaBase) + '. The pawns set the dial to ' + N('t0' + b, t.gamma0, b1(t.gamma0)) + ' (' + N('tf' + b, t.fixity, p0(t.fixity)) + ' per cent of the pawns are blocked). Where the pawns set the dial: × ' + N('tx' + b, t.factor, F.fix(t.factor, 3)) + '.</p>');
    if (t.forecast !== null && t.found !== null && t.gamma !== t.gamma0) o.push('<p class="small">Checking its last move: its trust went ' + (t.gamma > t.gamma0 ? 'up' : 'down') + '. It expected ' + N('te' + b, t.forecast, F.pawns(t.forecast)) + ' and found ' + N('tn' + b, t.found, F.pawns(t.found)) + ', in pawns.</p>');
  }
  if (g && g.side === b) {
    o.push('<p class="label">What it expected</p>');
    if (!g.top.length) o.push('<p class="small">It has not made its guess yet.</p>');
    else g.top.forEach(function (x, j) { o.push('<div class="mrow"><span>' + esc(x.san) + '</span><span class="bar"><i style="width:' + Math.round(x.p * 100) + '%"></i></span><small>' + N('x' + b + j, x.p, p0(x.p)) + ' per cent' + (g.result && g.result.uci === x.uci ? ' · played' : '') + '</small></div>'); });
    if (g.top.length) o.push('<p class="small">Every other move ' + N('xr' + b, g.rest, p0(g.rest)) + ' per cent.</p>');
    var gr = g.result ? g : null;
    if (gr) { var r = gr.result; o.push('<p class="small">The move was ' + esc(r.san) + '. Surprise to the watching bird: ' + N('xb' + b, r.bits, b1(r.bits)) + ' bits. How far its belief moved: ' + N('xs' + b, r.shiftBits, F.fix(r.shiftBits, 2)) + ' bits. How well the new belief fits the move: it misses by ' + N('xa' + b, -r.accuracyBits, F.fix(-r.accuracyBits, 2)) + ' bits. The two together: ' + N('xf' + b, r.freeBits, F.fix(r.freeBits, 2)) + ' bits, equal to the surprise here.</p>'); }
  }
  var lr = lastRes[b];
  if (lr && st.view === st.head && !(g && g.side === b && g.result)) { var r2 = lr.result;
    o.push('<p class="label">The last move it watched</p><p class="small">Move ' + N('yq' + b, lr.ply, lr.ply) + ' was ' + esc(r2.san) + '. It had given that ' + N('yp' + b, r2.p, p0(r2.p)) + ' per cent. Surprise to the watching bird: ' + N('yb' + b, r2.bits, b1(r2.bits)) + ' bits. How far its belief moved: ' + N('ys' + b, r2.shiftBits, F.fix(r2.shiftBits, 2)) + ' bits. How well the new belief fits the move: it misses by ' + N('ya' + b, -r2.accuracyBits, F.fix(-r2.accuracyBits, 2)) + ' bits. The two together: ' + N('yf' + b, r2.freeBits, F.fix(r2.freeBits, 2)) + ' bits, equal to the surprise here.</p>'); }
  if (md.kind === 'agent') {
    var h = md.habit;
    o.push('<p class="label">Its own setting</p><p class="small">' + PRESET[md.preset] + '. Looks ' + N('od' + b, md.depth, md.depth) + (md.depth === 1 ? ' move' : ' moves') + ' ahead. Base trust ' + N('og' + b, md.gammaBase, md.gammaBase) + '. Habit so far: quiet ' + N('oh0' + b, h.quiet, h.quiet) + ', pawn ' + N('oh1' + b, h.pawn, h.pawn) + ', capture ' + N('oh2' + b, h.capture, h.capture) + ', castle ' + N('oh3' + b, h.castle, h.castle) + '.</p>');
    o.push('<p class="label">What kind of player it thinks the other is</p><p class="small">Looks ahead 1, 2 or 3 moves (per cent):</p>' + bars(md.about.depth, K.DEPTHS, b, 'ad' + b) + '<p class="small">How far the other seems to trust its plans (per cent):</p>' + bars(md.about.gamma, K.GAMMAS, b, 'ag' + b));
  }
  o.push('</div>'); return o.join('');
}
function minds() {
  setH('minds', mindCol(0) + mindCol(1));
  var th = speech.settings().theory; $('mTheory1').hidden = !th; $('mTheory2').hidden = !th;
  all('[data-preset]').forEach(function (b) { var p = b.dataset.preset.split(','); b.setAttribute('aria-pressed', st.minds[+p[0]].preset === p[1] ? 'true' : 'false'); b.disabled = st.minds[+p[0]].kind !== 'agent'; });
}
function clocksTab() {
  ladder2();
  var P = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
  st.pieces.forEach(function (p) { var r = P[p.side * 2 + (p.born === 1 ? 0 : 1)]; r[0] += p.travel; r[1] += p.net; r[2] += p.surplus; });
  var names = ['The Robin’s pawns', 'The Robin’s pieces', 'The Blue Tit’s pawns', 'The Blue Tit’s pieces'];
  setH($('tHome').tBodies[0], P.map(function (r, i) { return '<tr><td>' + names[i] + '</td><td>' + N('h' + i + 'a', r[0], r[0]) + '</td><td>' + N('h' + i + 'b', r[1], r[1]) + '</td><td>' + N('h' + i + 'c', r[2], r[2]) + '</td></tr>'; }).join(''));
  var L = st.layers, c = [], nm4 = ['the Robin on the king’s side', 'the Robin on the queen’s side', 'the Blue Tit on the king’s side', 'the Blue Tit on the queen’s side'];
  for (var i = 0; i < 4; i++) if (L.castle & (1 << i)) c.push(nm4[i]);
  setH('remember', 'Castling still allowed: ' + (c.length ? c.join(', ') : 'none') + '. A pawn that can be taken in passing: ' + (L.ep >= 0 ? sqn(L.ep) : 'none') + '. Times this position has stood: ' + N('r1', L.repeats, L.repeats) + '. Moves since the last pawn move or capture: ' + N('r2', L.counter, L.counter) + '.');
  setH('leftSay', N('r3', L.left, L.left) + ' of 24. ' + K.BANDS[L.band].name + '. These are our three bands; the lines between them are our settings.');
  var a = [0, 0], n = [0, 0];
  st.history.slice(0, st.view).forEach(function (h) { if (h.nodes > 0) { var k = h.canUndo ? 0 : 1; a[k] += h.nodes; n[k]++; } });
  setH('nodesSay', 'Before moves that can be undone: ' + (n[0] ? N('r4', a[0] / n[0], F.comma(a[0] / n[0])) + ' positions' : 'none yet') + '. Before moves that cannot: ' + (n[1] ? N('r5', a[1] / n[1], F.comma(a[1] / n[1])) + ' positions' : 'none yet') + '. Early in a game these two can come out either way. Over many games the second is larger.');
  if (layers.crr) { var oc = st.occasions.slice(), s = oc.slice().sort(function (x, y) { return x - y; }), med = s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0;
    setH('g5c', 'Stretches between cuts, this game (a cut is a pawn move or a capture): ' + esc(oc.join(', ')) + '. Middle length ' + N('r6', med, med) + '.'); }
}
function dialsTab() {
  all('[data-speed]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.speed === st.speed ? 'true' : 'false'); });
  all('[data-who]').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.who === (st.mode === 'play' ? st.human : -1) ? 'true' : 'false'); });
  setT('seedTxt', String(st.seed));
  all('[data-agent]').forEach(function (b) { var k = b.dataset.agent; b.checked = k === 'act' ? st.agent.act === 'sample' : !!st.agent[k]; });
  $('dGuess').disabled = st.mode !== 'play';
}

/* ------------------------------------------------------------ charts ------------------------------------------------------------ */
function cv(id, h) {
  var c = $(id), w = c.clientWidth; if (!w) return null;
  var d = Math.min(2, window.devicePixelRatio || 1), H = h || c.clientHeight || 150;
  if (c.width !== Math.round(w * d) || c.height !== Math.round(H * d)) { c.width = Math.round(w * d); c.height = Math.round(H * d); }
  var x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, H); x.font = '12px Georgia,serif'; x.fillStyle = K.COL.soft; x.strokeStyle = K.COL.hair; x.lineWidth = 1;
  return { x: x, w: w, h: H, l: 30, r: w - 8, t: 10, b: H - 20 };
}
function axes(g, ymax, ylab, xmax, fmt) {
  var x = g.x; x.strokeStyle = K.COL.hair; x.fillStyle = K.COL.soft; x.setLineDash([]);
  x.beginPath(); x.moveTo(g.l, g.t); x.lineTo(g.l, g.b); x.lineTo(g.r, g.b); x.stroke();
  x.textAlign = 'right'; x.textBaseline = 'middle'; ylab.forEach(function (v) { var y = g.b - (g.b - g.t) * v / ymax; x.fillText(fmt ? fmt(v) : String(v), g.l - 4, y); x.beginPath(); x.moveTo(g.l, y); x.lineTo(g.l + 3, y); x.stroke(); });
  x.textAlign = 'center'; x.textBaseline = 'top'; x.fillText('move ' + xmax, g.r - 22, g.b + 4); x.fillText('1', g.l + 4, g.b + 4);
}
function series(g, pts, xmax, ymax, col, dash, mark) {
  if (!pts.length) return; var x = g.x, X = function (p) { return g.l + (g.r - g.l) * (xmax > 1 ? (p - 1) / (xmax - 1) : 0.5); }, Y = function (v) { return g.b - (g.b - g.t) * Math.min(1, Math.max(0, v / ymax)); };
  x.strokeStyle = col; x.fillStyle = col; x.lineWidth = 1.6; x.setLineDash(dash || []); x.beginPath();
  pts.forEach(function (p, i) { if (i) x.lineTo(X(p[0]), Y(p[1])); else x.moveTo(X(p[0]), Y(p[1])); }); x.stroke(); x.setLineDash([]);
  if (mark && pts.length <= 60) pts.forEach(function (p) { var px = X(p[0]), py = Y(p[1]); x.beginPath(); if (mark === 't') { x.moveTo(px, py - 3.5); x.lineTo(px + 3.2, py + 2.5); x.lineTo(px - 3.2, py + 2.5); x.closePath(); x.fill(); } else { x.arc(px, py, 2.6, 0, 7); x.fillStyle = K.COL.paper; x.fill(); x.stroke(); x.fillStyle = col; } });
}
function charts() {
  var H = st.history.slice(0, st.view), n = Math.max(2, H.length), g, i;
  if (curTab === 'minds') {
    g = cv('g1');
    if (g) { var ymax = 8, sr = [[], []], mean = [[], []], sum = [0, 0], cnt = [0, 0];
      H.forEach(function (h) { if (h.bits === null) return; var w = 1 - h.side; sr[w].push([h.ply, h.bits]); sum[w] += h.bits; cnt[w]++; mean[w].push([h.ply, sum[w] / cnt[w]]); });
      axes(g, ymax, [0, 2, 4, 6, 8], n);
      series(g, mean[0], n, ymax, K.COL.robin, [5, 4]); series(g, mean[1], n, ymax, K.COL.tit, [5, 4]);
      series(g, sr[0], n, ymax, K.COL.robin, [], 't'); series(g, sr[1], n, ymax, K.COL.tit, [1.5, 2.5], 'o');
      var la = sr.map(function (s) { return s.length ? b1(s[s.length - 1][1]) + ' bits' : 'not yet known'; });
      $('g1').setAttribute('aria-label', 'A line chart of each bird’s surprise at the other’s moves. The Robin’s latest is ' + la[0] + ' and the Blue Tit’s is ' + la[1] + '.'); }
    g = cv('g2');
    if (g) { var lo = Math.log(1), hi = Math.log(128), tr = [[], []], t0 = [[], []], Y = function (v) { return (Math.log(Math.max(1, v)) - lo) / (hi - lo); };
      H.forEach(function (h) { if (h.gamma === null) return; tr[h.side].push([h.ply, Y(h.gamma)]); t0[h.side].push([h.ply, Y(h.gamma0)]); });
      axes(g, 1, [Y(2), Y(8), Y(32), Y(128)], n, function (v) { return String(Math.round(Math.exp(lo + v * (hi - lo)))); });
      g.x.globalAlpha = 0.35; series(g, t0[0], n, 1, K.COL.robin, []); series(g, t0[1], n, 1, K.COL.tit, []); g.x.globalAlpha = 1;
      series(g, tr[0], n, 1, K.COL.robin, [], 't'); series(g, tr[1], n, 1, K.COL.tit, [1.5, 2.5], 'o');
      var lb = [0, 1].map(function (b) { var r = null; H.forEach(function (h) { if (h.side === b && h.gamma !== null) r = h; }); return r ? b1(r.gamma) : 'not yet known'; });
      $('g2').setAttribute('aria-label', 'A line chart of each bird’s trust in its plan. The Robin’s latest is ' + lb[0] + ' and the Blue Tit’s is ' + lb[1] + '.'); }
  }
  if (curTab === 'clocks') {
    g = cv('g3');
    if (g) { var mx = K.COUNTER_MAX, top = Math.max(20, Math.min(mx, 10 * Math.ceil((Math.max.apply(null, H.map(function (h) { return h.counter; }).concat([0])) + 1) / 10)));
      axes(g, top, [0, top / 2, top], n); series(g, H.map(function (h) { return [h.ply, h.counter]; }), n, top, K.COL.ink, []);
      g.x.fillStyle = K.COL.leaf; H.forEach(function (h) { if (h.resetsCounter) { var px = g.l + (g.r - g.l) * (n > 1 ? (h.ply - 1) / (n - 1) : 0.5); g.x.fillRect(px - 1, g.b - 7, 2.5, 7); } });
      if (top === mx) { g.x.strokeStyle = K.COL.rust; g.x.setLineDash([4, 3]); g.x.beginPath(); g.x.moveTo(g.l, g.t); g.x.lineTo(g.r, g.t); g.x.stroke(); g.x.setLineDash([]); g.x.fillStyle = K.COL.rust; g.x.textAlign = 'left'; g.x.fillText('drawn here', g.l + 6, g.t + 2); }
      $('g3').setAttribute('aria-label', 'A saw-tooth chart of the moves since the last pawn move or capture. It stands at ' + st.layers.counter + ' now. It has been set back to zero ' + H.filter(function (h) { return h.resetsCounter; }).length + ' times.'); }
    g = cv('g4');
    if (g) { var names = ['every position', 'the pawn layout', 'the pieces on the board', 'the pieces left', 'our band'], keys = ['position', 'pawns', 'material', 'pieces', 'band'], LT = st.lifetimes, m2 = 1, x = g.x, lab = [];
      keys.forEach(function (k) { m2 = Math.max(m2, LT[k].mean, LT[k].median); });
      keys.forEach(function (k, j) { var y = 8 + j * ((g.h - 12) / 5), w0 = 150, W = g.w - w0 - 44, r = LT[k];
        x.fillStyle = K.COL.soft; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(names[j], 4, y + 8);
        x.fillStyle = K.COL.viridian; x.fillRect(w0, y + 2, Math.max(1, W * r.mean / m2), 12); x.fillStyle = K.COL.ink; x.fillRect(w0 + W * r.median / m2 - 1, y - 1, 2, 18);
        x.fillStyle = K.COL.ink; x.fillText(b1(r.mean), w0 + W * r.mean / m2 + 6, y + 8); lab.push(names[j] + ' ' + b1(r.mean)); });
      $('g4').setAttribute('aria-label', 'Five bars: how long each layer lasted (positions), measured in this game. Averages: ' + lab.join(', ') + '.'); }
    if (layers.crr) { g = cv('g5'); if (g) { var oc = st.occasions, mo = Math.max.apply(null, oc.concat([1])), bw = Math.max(2, Math.min(18, (g.r - g.l) / Math.max(1, oc.length) - 2));
      axes(g, mo, [0, mo], oc.length); g.x.fillStyle = K.COL.ink; oc.forEach(function (v, j) { var hh = (g.b - g.t) * v / mo; g.x.fillRect(g.l + 3 + j * (bw + 2), g.b - hh, bw, hh); });
      $('g5').setAttribute('aria-label', 'Bars: the ' + oc.length + ' stretches between cuts in this game. The longest is ' + mo + ' moves.'); } }
  }
}

/* ------------------------------------------------------------ the lesson path ------------------------------------------------------------ */
var lessonN = 0, before = null;
var LESSON = [null,
  { title: 'One move, two meanings', say: 'For the bird that makes it, a move is an act. For the bird that watches, the same move is news. The board is all they share.',
    tryIt: 'Press Next and watch one move. Then press Blue Tit and watch the next one from the other side.', guard: 'The board only holds the pieces. All the guessing is in the birds.',
    shot: 'arch', lay: { arrows: true }, mode: 'step', speed: 'calm', btns: [['Next', function () { next(); }], ['Blue Tit', function () { setShot('tit'); }]] },
  { title: 'Stairs and windows', say: 'A knight can go out and come home. A pawn can never step back, and a taken piece never returns. You can go up and down stairs all day. You can smash a window once.',
    tryIt: 'Tap any piece to see how far it has moved and how far it is from home. Then tap a pawn.',
    guard: 'Stairs and windows are the author’s picture. The line between them is in the Laws of Chess. Going out and coming back is not waste. It is how a bird looks for a chance.',
    blake: '“The cut worm forgives the plow.”<cite>William Blake, The Marriage of Heaven and Hell, plate 7</cite>', shot: 'above', lay: { trails: true }, mode: 'watch', speed: 'brisk', btns: [] },
  { title: 'What cannot be undone sets the scene', say: 'What cannot be undone sets the scene for what can. Pawns close squares, and the pieces have to live in the room that is left.',
    tryIt: 'Press Lift the pawns and see how much further the pieces could go.', guard: 'It runs both ways. A piece can take a pawn, so the fast layer rebuilds the slow one too.',
    shot: 'above', lay: { pawns: true }, pause: true, more: true,
    btns: [['Lift the pawns', function () { setLayers({ lift: !layers.lift }); }], ['See the poster', function () { setShot('posters', { poster: 'P11' }); }]] },
  { title: 'Guessing, and surprise as a number', say: 'The watching bird keeps guessing the next move. Surprise is the size of the gap between its guess and the move that comes.',
    tryIt: '', guard: 'Surprise here is a number, not a feeling, and it does not mean a mistake. One bit is as unexpected as a coin landing heads. Even a bird that guesses well is seldom at nought, because the other bird has several good moves to choose from.',
    blake: '“A fool sees not the same tree that a wise man sees.”<cite>William Blake, The Marriage of Heaven and Hell, plate 7</cite>', shot: null, lay: { guess: true, arrows: true }, mode: 'step', speed: 'calm', btns: [['Next', function () { next(); }]] },
  { title: 'Learning at two speeds', say: 'Each bird holds a quick guess about the next move and a slow opinion about what kind of player it faces. The opinion shifts a little with every move.',
    tryIt: 'Press Change the Blue Tit and choose Wild. Then watch the Robin’s opinion drift over the next twenty moves.', guard: 'It is an opinion built only from moves. The Robin cannot read the Blue Tit’s mind, and it is never quite certain.',
    blake: '“The man who never alters his opinion is like standing water, &amp; breeds reptiles of the mind.”<cite>William Blake, The Marriage of Heaven and Hell, plate 19</cite>', shot: 'arch', lay: { guess: true }, mode: 'watch', speed: 'brisk', deck: 'minds',
    btns: [['Change the Blue Tit: Wild', function () { preset(1, 'wild'); }]] }];
function lesson(n) {
  n = n | 0; if (n < 0 || n > 5) return false;
  var sec = $('lesson');
  if (n === 0) {
    if (lessonN && before) { setLayers(before.layers); setShot(before.shot); if (before.mode !== st.mode || before.human !== st.human) match.setMode(before.mode, before.human < 0 ? 0 : before.human); match.setSpeed(before.speed); match.setPaused(before.paused); openDeck(before.deck, before.tab); }
    lessonN = 0; before = null; sec.hidden = true; all('[data-step]').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); }); focus(-1); return true;
  }
  if (!lessonN) before = { layers: Object.assign({}, layers), shot: shot, mode: st.mode, human: st.human, speed: st.speed, paused: st.paused, deck: !deck.hidden, tab: curTab };
  lessonN = n; sec.hidden = false; var L = LESSON[n], off = {};
  for (var k in layers) off[k] = !!(L.lay && L.lay[k]);
  setLayers(off);
  setShot(L.shot || (st.toMove === 0 ? 'tit' : 'robin'));
  if (L.mode && (st.mode !== L.mode)) match.setMode(L.mode);
  if (L.speed) match.setSpeed(L.speed);
  match.setPaused(!!L.pause);
  if (L.deck) openDeck(true, L.deck); else openDeck(false);
  all('[data-step]').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.step === n ? 'true' : 'false'); });
  setT('lTitle', n + '. ' + L.title); setT('lSay', L.say); setT('lGuard', L.guard);
  var box = $('lBtns'); box.innerHTML = '';
  L.btns.forEach(function (b) { var e = document.createElement('button'); e.type = 'button'; e.className = 'btn'; e.textContent = b[0]; e.addEventListener('click', b[1]); box.appendChild(e); });
  $('lMore').hidden = !L.more; $('lMore').open = false;
  $('lBlake').hidden = !L.blake; if (L.blake) $('lBlake').innerHTML = L.blake;
  $('lBack').disabled = n === 1; $('lNext').textContent = n === 5 ? 'The five layers' : 'Next idea';
  lessonLive(); kick(); return true;
}
function lessonLive() {
  if (!lessonN) return;
  var n = lessonN, L = LESSON[n], th = st.think, T = st.totals, m = mover(), s = '', tryIt = L.tryIt;
  if (n === 1) s = 'Moves on the board: ' + N('L1a', st.head, st.head) + '. ' + (th && !th.human ? 'Positions ' + side[th.side] + ' looked at in its head this move: ' + N('L1b', th.nodes, F.comma(th.nodes)) + '.' : '');
  if (n === 2) {
    if (st.head < 16) tryIt = 'Let them play a little first.';
    var p = focusId >= 0 ? st.pieces[focusId] : null;
    s = (p ? 'This ' + TYPE[p.type] + ' has moved ' + N('L2a', p.travel, p.travel) + ' squares and is ' + N('L2b', p.net, p.net) + ' from home. ' : '') + 'All pawns: moved ' + N('L2c', T.pawnTravel, T.pawnTravel) + ', from home ' + N('L2d', T.pawnNet, T.pawnNet) + '. All other pieces: moved ' + N('L2e', T.pieceTravel, T.pieceTravel) + ', from home ' + N('L2f', T.pieceNet, T.pieceNet) + '.';
    setH('lGuard', esc(L.guard) + ' And “cannot be undone” does not mean rare: ' + N('L2g', st.counts.cannotUndo, st.counts.cannotUndo) + ' of the ' + N('L2h', st.view, st.view) + ' moves so far cannot be undone.');
  }
  if (n === 3) {
    var f = st.fields; s = 'Piece moves held back by the pawns: ' + N('L3a', f.held, p0(f.held)) + ' per cent (' + N('L3b', f.withPawns, f.withPawns) + ' now, ' + N('L3c', f.withoutPawns, f.withoutPawns) + ' with the pawns lifted).';
    var b = st.minds[m].trust ? m : 1 - m, t = st.minds[b].trust;
    setH('lMoreTxt', 'On this page the pawns do a second job. They set a dial for how far each bird trusts its plan. ' + (t ? N('L3d', t.fixity, p0(t.fixity)) + ' per cent of the pawns are blocked, which sets ' + side[b] + '’s dial to ' + N('L3e', t.gamma0, b1(t.gamma0)) + '. ' : '') + 'Look for the brass dial on each perch. Closing squares is chess. The rule for the dial is the author’s.{{TRUST_BET_HIS}}');
  }
  if (n === 4) {
    var g = st.guess, r = g && g.result;
    tryIt = g ? 'Read ' + side[g.side] + '’s three guesses and their chances. Press Next. Was the move on the list?' : 'Press Next and watch a move a bird is guessing.';
    s = r ? 'Surprise to the watching bird: ' + N('L4a', r.bits, b1(r.bits)) + ' bits. That is about as unexpected as a 1 in ' + N('L4b', Math.round(Math.pow(2, r.bits)), Math.round(Math.pow(2, r.bits))) + ' chance.' : 'Waiting for the move.';
  }
  if (n === 5) { var a = st.minds[0].about; s = st.minds[0].kind === 'agent' ? 'The Robin thinks the Blue Tit looks ' + N('L5a', a.top.depth, a.top.depth) + (a.top.depth === 1 ? ' move' : ' moves') + ' ahead: ' + N('L5b', a.depth[a.top.depth], p0(a.depth[a.top.depth])) + ' per cent sure. How far the Blue Tit seems to trust its plans: ' + N('L5c', a.meanGamma, b1(a.meanGamma)) + '.' : 'You are playing the Robin, so this opinion is yours to form.'; }
  setT('lTry', tryIt ? 'Try: ' + tryIt : ''); setH('lNum', s);
}
all('[data-step]').forEach(function (b) { b.addEventListener('click', function () { lesson(+b.dataset.step); }); });
$('lBack').addEventListener('click', function () { if (lessonN > 1) lesson(lessonN - 1); });
$('lClose').addEventListener('click', function () { lesson(0); $('goIdeas').focus(); });
$('lNext').addEventListener('click', function () { if (lessonN < 5) lesson(lessonN + 1); else { lesson(0); $('layers5').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); } });

/* ------------------------------------------------------------ the break ------------------------------------------------------------ */
var brkWant = false, brkShot = null, brkDlg = 0, brkPrinted = '', brkLeaving = false, pawnsGlow = 0, pawnsWas = false, brkAutoFull = false;
function breakPress() {
  var stg = aux.brk.stage;
  if (stg !== 'off' && stg !== 'offer') { breakLeave(); return; }
  if (st.beat.name === 'review') { toast('Go back to now first.'); return; }
  $('offer').hidden = true; brkWant = true; match.setBreak(true);
}
function breakLeave() { if (brkLeaving) return; brkLeaving = true; if (brkAutoFull) { brkAutoFull = false; setFull(false); } speech.breakStop(performance.now()); $('brk').hidden = true; sound.play('wing'); $('bBreak').focus(); }
function breakOpen(now) {
  brkWant = false; brkLeaving = false; speech.breakStart(now); brkShot = shot;
  if (!full && scene.kind !== '2d' && scene.kind !== 'none') { brkAutoFull = true; setFull(true, true); }   // the play is watched in the picture, so the picture must stay on the screen
  setShot('break'); sound.play('wing');
  setH('brkMenu', SP.BREAK.map(function (d) { return '<li><button class="btn" type="button" data-play="' + d.id + '">' + d.id + '. ' + esc(d.title) + '</button><p>' + esc(d.idea) + ' Watch: ' + esc(d.watch.charAt(0).toLowerCase() + d.watch.slice(1)) + '</p></li>'; }).join(''));
  $('brk').hidden = false; $('brkMenu').hidden = false; $('brkPlay').hidden = true; brkPrinted = '';
  var b = document.querySelector('[data-play]'); if (b) b.focus();
  if (brkDlg) { var d = brkDlg; brkDlg = 0; breakChoose(d); }
}
function breakChoose(d) {
  if (!speech.breakChoose(d, performance.now())) return;
  $('brkMenu').hidden = true; $('brkPlay').hidden = false; $('brkFoot').hidden = true; $('brkNext').hidden = false; brkPrinted = '';
  setT('brkTitle', SP.BREAK[d - 1].title); $('brkNext').focus();
}
function breakUi(now) {
  var v = aux.brk, tx = speech.breakText(), c = v.counts;
  var inB = v.stage !== 'off' && v.stage !== 'offer'; if (stage.classList.contains('inbreak') !== inB) stage.classList.toggle('inbreak', inB);   // the view and game buttons stand down while the play is on
  if (v.stage === 'play' && tx) { var key = tx.dialogue + ':' + tx.idx; if (key !== brkPrinted) { brkPrinted = key; setH('brkLine', '<span class="who' + tx.who + '">' + mk(tx.who) + esc(SIDE[tx.who] + ': ' + tx.text) + '</span>'); aux.say = { who: tx.who, t0: now }; } }
  if (v.stage === 'after' && brkPrinted !== 'after') {
    brkPrinted = 'after'; var d = SP.BREAK[v.dialogue - 1], th = speech.settings().theory;
    $('brkFoot').hidden = false; $('brkNext').hidden = true;
    $('brkTheory').hidden = !th; setT('brkTheory', d.theory);
    $('brkNote').hidden = !d.note; setT('brkNote', d.note || '');
    var q = d.quote && th ? d.quote : d.blake; $('brkQuote').hidden = !q; if (q) setH('brkQuote', '“' + esc(q.text) + '”<cite>' + esc(q.cite) + '</cite>');
    $('brkPlays').focus();
  }
  if (v.stage === 'menu' && $('brkMenu').hidden && !$('brk').hidden) { $('brkMenu').hidden = false; $('brkPlay').hidden = true; brkPrinted = ''; var b = document.querySelector('[data-play]'); if (b) b.focus(); }
  var trips = Math.floor(c.nudged[1] / 2);
  setH('brkTable', 'Out and back: ' + N('bk1', trips, trips) + (trips === 1 ? ' time' : ' times') + '. In the same place. Snapped: ' + N('bk2', c.snapped, c.snapped) + '.');
  var lidShow = v.dialogue === 3 || v.lid; $('brkLid').hidden = !lidShow;
  if (lidShow) setH('brkLid', v.lid ? 'Under the lid: a grape. ' + N('bk3', 0, 0) + ' bits to find out.' : 'Under the lid: cheese or not cheese. Half and half. ' + N('bk3', 1, 1) + ' bit to find out. Half and half is a setting.');
  speech.breakEvents().forEach(function (e) {
    if (e.name === 'snap') { sound.play('snap'); if (!pawnsGlow) pawnsWas = layers.pawns; pawnsGlow = now + 2000; setLayers({ pawns: true }); }
    if (e.name === 'clink') sound.play('glass', { fill: (v.wine[0] + v.wine[1]) / 2 });
  });
  if (pawnsGlow && now > pawnsGlow) { pawnsGlow = 0; if (!pawnsWas) setLayers({ pawns: false }); }
  if (brkLeaving && v.stage === 'off') { brkLeaving = false; match.setBreak(false); if (brkShot) setShot(brkShot); brkShot = null; }
}
$('brkMenu').addEventListener('click', function (e) { var b = e.target.closest('[data-play]'); if (b) breakChoose(+b.dataset.play); });
$('brkNext').addEventListener('click', function () { speech.breakNext(performance.now()); });
$('brkPlays').addEventListener('click', function () { speech.breakMenu(performance.now()); });
$('brkBack').addEventListener('click', breakLeave);
$('brk').addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); breakLeave(); } });
$('bBreak').addEventListener('click', breakPress);
$('offerYes').addEventListener('click', breakPress);
$('offerNo').addEventListener('click', function () { $('offer').hidden = true; speech.breakStop(performance.now()); });

/* ------------------------------------------------------------ guess my move ------------------------------------------------------------ */
function guessOpen() { seeds = {}; aux.guessSeeds = null; $('guessBox').hidden = false; $('gAsk').hidden = false; $('gOut').hidden = true; seedsChanged(); if (st.human >= 0) setShot(K.SIDE_KEY[st.human]); }
function guessDone(rows) {
  aux.guessSeeds = null; clearSel(); $('gAsk').hidden = true; $('gOut').hidden = false; $('guessBox').hidden = false;
  setH('gRows', rows.map(function (r, i) { return '<tr><td>' + esc(r.san) + (r.played ? ' (played)' : '') + '</td><td>' + N('gs' + i, r.seeds, r.seeds) + '</td><td>' + N('gp' + i, r.pBird, p0(r.pBird)) + ' per cent</td><td>' + N('gy' + i, r.bitsYou, b1(r.bitsYou)) + ' bits</td><td>' + N('gb' + i, r.bitsBird, b1(r.bitsBird)) + ' bits</td></tr>'; }).join(''));
  var a = st.ask; setH('gScore', 'Your average surprise at the bird’s moves: ' + (a.meanYou === null ? 'none yet' : N('gmy', a.meanYou, b1(a.meanYou)) + ' bits') + '. The bird’s average surprise at yours: ' + N('gmb', a.meanBird, b1(a.meanBird)) + ' bits. Lower is better.');
}
function guessSubmit(s) { var ok = match.guess(s || seeds); if (!ok) toast('Put all four seeds down first.'); return ok; }
$('gGo').addEventListener('click', function () { guessSubmit(); });
$('gSkip').addEventListener('click', function () { match.guessSkip(); $('guessBox').hidden = true; aux.guessSeeds = null; clearSel(); });
$('gClose').addEventListener('click', function () { $('guessBox').hidden = true; });
$('bGuess').addEventListener('click', function () { match.askNow(); toast(SIDE[1 - st.human] + ' will hold its next move back.'); });
$('dGuess').checked = opts.guess;
$('dGuess').addEventListener('change', function () { match.armGuess(this.checked); });

/* ------------------------------------------------------------ commands ------------------------------------------------------------ */
function setPaused(b) { match.setPaused(!!b); scene.setPaused(!!b); chrome(); }
function next() { if (st.view < st.head) { seek(st.view + 1); return; } if (!st.paused && st.mode !== 'step') match.setPaused(true); match.next(); }
function seek(p) { clearSel(); if (p >= st.head) match.resume(); else match.seek(p); }
function setSpeed(s) {
  if (!K.SPEED[s] || s === st.speed) return false; var was = st.speed; match.setSpeed(s);
  if (s === 'slow') { toast('Slow time. You are watching a replay of thinking the bird has already done.'); setLayers({ think: true }); }
  else if (was === 'slow') toast('Back to ' + (s === 'calm' ? 'Calm' : 'Brisk') + '.');
  dialsTab(); return true;
}
/* on a phone, playing, the picture is taller, so a square is wide enough for a finger (5.7) */
function markMode() { var was = stage.classList.contains('playing'), now = st.mode === 'play' || scene.kind === '2d'; if (was !== now) { stage.classList.toggle('playing', now); scene.resize(); } }
function setMode(mode, human) {
  if (['watch', 'play', 'step'].indexOf(mode) < 0) return false;
  human = human === 1 ? 1 : 0; clearSel();
  match.setMode(mode, human); markMode();
  if (mode === 'play') { setShot(K.SIDE_KEY[human]); if (st.paused) setPaused(false); }
  if (mode === 'watch' && st.paused && !still) setPaused(false);
  emptyLine(); $('which').hidden = true; lastNumT = 0; return true;
}
function preset(s, p) { if (!match.setPreset(s, p)) return; toast(SIDE[s] + ' is now ' + PRESET[p] + '. ' + SIDE[1 - s] + ' has not been told.'); lastNumT = 0; }
function newGame(same) { clearSel(); $('guessBox').hidden = true; $('offer').hidden = true; saidList = []; setH('said', ''); match.newGame({ seed: same ? st.seed : (Math.floor(Math.random() * 2147483646) + 1) }); if (st.paused && !still) setPaused(false); }

$('bPause').addEventListener('click', function () { setPaused(!st.paused); });
$('bNext').addEventListener('click', next);
$('bLine').addEventListener('click', function () { match.next(); });
$('bFinish').addEventListener('click', function () { match.finishThinking(); });
$('bBack').addEventListener('click', function () { if (st.view > 0) seek(st.view - 1); });
$('scrubR').addEventListener('input', function () { seek(+this.value); });
$('bNow').addEventListener('click', function () { match.resume(); });
$('bBranch').addEventListener('click', function () { $('confirm').hidden = false; $('cfYes').focus(); });
$('cfYes').addEventListener('click', function () { $('confirm').hidden = true; clearSel(); match.branch(); if (st.paused && !still) setPaused(false); });
$('cfNo').addEventListener('click', function () { $('confirm').hidden = true; $('bBranch').focus(); });
$('bTake').addEventListener('click', function () { if (match.takeBack()) { clearSel(); var c0 = cells[cursor >= 0 ? cursor : 12]; if (c0) c0.focus(); } else toast('You have used your one take-back.'); });
$('bDeck').addEventListener('click', function () { openDeck(true); $('t-' + curTab).focus(); });
$('deckClose').addEventListener('click', function () { openDeck(false); $('bDeck').focus(); });
$('bFull').addEventListener('click', function () { setFull(!full); });
$('bX').addEventListener('click', xray);
$('bStars').addEventListener('click', function () { setShot(shot === 'sky' ? 'arch' : 'sky'); });
$('bView').addEventListener('click', function () { var open = this.getAttribute('aria-expanded') !== 'true'; this.setAttribute('aria-expanded', open ? 'true' : 'false'); $('viewMenu').hidden = !open; if (open) all('[data-shot]')[0].focus(); });
all('[data-shot]').forEach(function (b) { b.addEventListener('click', function () {
  setShot(b.dataset.shot); if (b.dataset.shot === 'posters' && !e_pointer) { $('postersBox').open = true; }
  if (!$('bView').hidden) { $('bView').setAttribute('aria-expanded', 'false'); $('viewMenu').hidden = true; $('bView').focus(); } }); });
var e_pointer = false;
document.addEventListener('pointerdown', function () { e_pointer = true; }, true);
document.addEventListener('keydown', function () { e_pointer = false; }, true);
all('.tab[role=tab]').forEach(function (t) {
  t.addEventListener('click', function () { tab(t.id.slice(2)); });
  t.addEventListener('keydown', function (e) { var order = ['layers', 'minds', 'clocks', 'dials'], i = order.indexOf(t.id.slice(2)), j = e.key === 'ArrowRight' ? (i + 1) % 4 : e.key === 'ArrowLeft' ? (i + 3) % 4 : -1; if (j >= 0) { e.preventDefault(); tab(order[j]); $('t-' + order[j]).focus(); } });
});
all('[data-layer]').forEach(function (b) { b.addEventListener('click', function () { var o = {}; o[b.dataset.layer] = !layers[b.dataset.layer]; if (b.dataset.layer === 'pawns' && layers.pawns) o.lift = false; if (b.dataset.layer === 'clock' && layers.clock) o.crr = false; setLayers(o); }); });
all('[data-extra]').forEach(function (b) { b.addEventListener('change', function () { var o = {}; o[b.dataset.extra] = b.checked; setLayers(o); }); });
all('[data-preset]').forEach(function (b) { b.addEventListener('click', function () { var p = b.dataset.preset.split(','); preset(+p[0], p[1]); }); });
all('[data-speed]').forEach(function (b) { b.addEventListener('click', function () { setSpeed(b.dataset.speed); }); });
all('[data-who]').forEach(function (b) { b.addEventListener('click', function () { var w = +b.dataset.who; if (w < 0) setMode('watch'); else setMode('play', w); dialsTab(); }); });
all('[data-q]').forEach(function (b) { b.addEventListener('click', function () { setTier(+b.dataset.q); }); });
var AG = { epi: 'Curiosity', habit: 'Habit', act: 'The dice', stakes: 'Thinking longer' };
all('[data-agent]').forEach(function (b) { b.addEventListener('change', function () { var k = b.dataset.agent, o = {}; o[k] = k === 'act' ? (b.checked ? 'sample' : 'top') : b.checked; match.setAgent(o); toast(AG[k] + ' is now ' + (b.checked ? 'on' : 'off') + '. It takes effect at the next move.'); }); });
$('dNew').addEventListener('click', function () { newGame(false); });
$('dSame').addEventListener('click', function () { newGame(true); });
$('dSound').addEventListener('change', function () { setSound(this.checked); });
$('dSlowRead').checked = reduce; $('dSlowRead').disabled = reduce;
$('dSlowRead').addEventListener('change', function () { speech.set({ slow: this.checked }); });
$('dFewer').addEventListener('change', function () { fewer = this.checked; $('line').setAttribute('aria-live', fewer ? 'off' : 'polite'); });
$('goWatch').addEventListener('click', function () { setMode('watch'); setPaused(false); setShot('arch'); stage.scrollIntoView({ block: 'nearest' }); });
$('goPlay').addEventListener('click', function () { $('which').hidden = false; $('pickR').focus(); });
$('pickR').addEventListener('click', function () { setMode('play', 0); cells[12].focus(); });
$('pickT').addEventListener('click', function () { setMode('play', 1); cells[52].tabIndex = 0; cells[12].tabIndex = -1; cells[52].focus(); });
$('goX').addEventListener('click', function () { var on = xray(); if (on && window.innerWidth > 900) openDeck(true, 'layers'); });
$('goIdeas').addEventListener('click', function () { lesson(lessonN || 1); $('lesson').scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); $('lTitle').tabIndex = -1; $('lTitle').focus({ preventScroll: true }); });

document.addEventListener('keydown', function (e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  var t = e.target, tag = t && t.tagName, typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  if (e.key === 'Escape' && actMode !== 'cage') { e.preventDefault(); actSkip(performance.now()); return; }   /* Escape is Skip, and in the sky it is Back to the cage */
  if (e.key === 'Escape') {
    if (!$('promo').hidden) { $('promo').hidden = true; promoWait = null; return; }
    if (!$('confirm').hidden) { $('confirm').hidden = true; return; }
    if (sel >= 0) { clearSel(); return; }
    if (!$('viewMenu').hidden && !$('bView').hidden) { $('viewMenu').hidden = true; $('bView').setAttribute('aria-expanded', 'false'); $('bView').focus(); return; }
    if (!deck.hidden && (full || deck.contains(t))) { openDeck(false); $('bDeck').focus(); return; }
    if (full) { setFull(false); $('bFull').focus(); }
    return;
  }
  if (typing || aux.brk.stage === 'play' || aux.brk.stage === 'menu') return;
  if (actMode !== 'cage') { if (e.key === 'Enter' && actMode === 'park' && !(t && /^(BUTTON|A|SUMMARY)$/.test(tag))) io.step = 1; return; }   /* the keys that drive the game rest */
  var onPic = t === document.body || stage.contains(t);
  if (!onPic) return;
  var k = e.key.toLowerCase();
  if (e.key === ' ' && (t === document.body || t === stage || t === glC)) { e.preventDefault(); setPaused(!st.paused); }
  else if (k === 'n' ) next();
  else if (k === '[') { if (st.view > 0) seek(st.view - 1); }
  else if (k === ']') { if (st.view < st.head) seek(st.view + 1); }
  else if (k === 'x') xray();
  else if (k >= '1' && k <= '5') setShot(K.SHOTS[+k - 1]);
});

/* ------------------------------------------------------------ events from the model ------------------------------------------------------------ */
var lastAnn = '', saidNight = false, introDone = still || 'ply' in Q, introT0 = 0;
function onEvents(events, lines, now, quiet) {
  for (var i = 0; i < events.length; i++) {
    var e = events[i];
    if (e.type === 'move') {
      var r = e.rec, row = st.history[r.ply - 1], w = 1 - r.side, res = row && row.bits !== null;
      if (!quiet) {
        var short = nm(r.side, true) + ': ' + moveWords(r) + '.', g = st.guess && st.guess.side === w ? st.guess : null;
        if (fewer || st.speed === 'brisk') announce(lastAnn = (st.mode === 'play' ? 'Move ' + r.ply + '. ' : '') + short);
        else announce(lastAnn = 'Move ' + r.ply + '. ' + short + (r.canUndo ? ' Can be undone.' : ' Cannot be undone.') + (res && g && g.top.length ? ' ' + SIDE[w] + ' expected ' + g.top[0].san + '. Surprise ' + b1(row.bits) + ' bits.' : ''));
        if (r.kinds.indexOf('pawn move') >= 0) sound.play('snap'); else { sound.play('set'); if (r.takenId >= 0) setTimeout(function () { sound.play('set'); }, 70); }
        if (r.check && !r.mate) toast('Check.');
      }
      clearSel();
    } else if (e.type === 'illegal') {
      toast({ 'not your turn': 'It is not your turn yet.', 'no such move': 'That piece cannot go there.', 'king would be in check': 'That would leave your king in check.', 'game over': 'The game is over. ' + reason() }[e.why] || 'That piece cannot go there.');
      announce($('toast').textContent);
    } else if (e.type === 'over') { $('offer').hidden = true; if (!quiet) { toast('The game is over. ' + reason()); announce('The game is over. ' + reason()); } }
    else if (e.type === 'band') { if (!quiet) toast('Fewer pieces now: ' + K.BANDS[e.to].name + '. The sky moves on.'); }
    else if (e.type === 'interval') {
      if (e.what === 'offer' && !quiet && !st.over && aux.brk.stage === 'off') { speech.breakOffer(); var u = lines.filter(function (x) { return x.situation === 27; })[0]; setT('offerLine', u ? u.text : 'Shall we stop for a minute? There is wine. There is a little cheese.'); $('offer').hidden = false; }
      if (e.what === 'start') breakOpen(now);
      if (e.what === 'end') { if (brkAutoFull) { brkAutoFull = false; setFull(false); } toast('Back to the game. The clocks are running.'); $('brk').hidden = true; }
    }
    else if (e.type === 'surprise') { var gg = st.guess; if (gg && gg.result) lastRes[gg.side] = { side: gg.side, ply: st.head, top: gg.top, rest: gg.rest, result: gg.result }; }
    else if (e.type === 'seek') { lastRes = [null, null]; }
    else if (e.type === 'ask') guessOpen();
    else if (e.type === 'guessed') guessDone(e.rows);
    else if (e.type === 'takeback') { toast('Taken back. A real game allows no such thing.'); }
    else if (e.type === 'newgame') { moveList(true); if (st.head === 0) { saidNight = false; if (!saidList.length) emptyLine(); } lastRes = [null, null]; }
    else if (e.type === 'beat') { if (e.name === 'await' && !quiet) { announce((lastAnn && st.head > 0 ? lastAnn + ' ' : '') + 'Your move.'); lastAnn = ''; } if (e.name === 'commit' || e.name === 'move') { if (!$('gAsk').hidden) $('guessBox').hidden = true; } }
  }
  if (events.length) { moveList(false); gridNames(); lastNumT = 0; }
  if (!quiet) for (var j = 0; j < lines.length; j++) showLine(lines[j], now);
}

/* ------------------------------------------------------------ Act 2: the park, the release, the sky ------------------------------------------------------------ */
/* One director (flight.js) owns the mode and the clock. This section gives it the page: chrome by mode, the speech card for the park lines, sound, the
   painted plates where the 3D park is not built, and the duet panel, whose every number is read from the director's snapshot in the frame it is shown.
   The chess model is never ticked outside mode cage, so the game is where it was left. */
var FL = window.BBFlight, PK = window.BBPark, SG = window.BBSong;
var canAct = !!(FL && FL.create) && scene.kind !== 'stub' && scene.kind !== 'none', canPark = canAct && !!(PK && PK.plate) && !!SP.PARK;
var director = canAct ? FL.create({ seed: opts.seed, reduce: reduce, K: K }) : null;
var io = { state: st, hold: Q.hold === '1', earshot: Q.earshot !== '0', attenuate: Q.att !== '0', step: 0, slow: false, aspect: 820 / 465 };
var beginWait = false, actMode = 'cage', actNow = null, actKeep = null, plates = false, plateSig = '', plateT0 = 0, releaseWant = false, tapGone = false, parkLine = null, soundWant = Q.sound === '1', duetSig = '', duCapOnce = false, duCapUntil = -1;
var ACT_CAP = { park: 'The park, before the game. Two people at a board, and two birds on a twig above them.', ascent: 'Up, then. The cage is where they left it.',
  release: 'The pieces fall by a simple rule: each tips about its base and may knock its neighbour. Gravity is at half strength so you can follow it.',
  sky: 'The two birds are out above the open cage, singing in turn. Every number in the panel is worked out as they sing.', 'return': 'Every piece goes back to its square. The game was never touched.' };
var ACT_PIC = { park: 'The park, before the game.', ascent: 'The two birds flying up to their cage.', release: 'The birds knocking the pieces over.', sky: 'The two birds flying above the open cage, singing in turn.', 'return': 'The two birds flying back down to their perches.' };
var SONG_GAIN = 1.7;   /* the song is played about 4.6 dB over its buffer: it peaks near -10 dBFS, under the limiter's -6 */
var DU = FL && FL.duet, MOTIF = DU ? DU.MOTIF_NAMES : ['A', 'B', 'C', 'D'], CLS = DU ? DU.NAMES : [], LET = DU ? DU.CLASSES : [];
function parkSeen() { try { return window.sessionStorage.getItem('tbob.park') === '1'; } catch (e) { return false; } }
function parkMark() { try { window.sessionStorage.setItem('tbob.park', '1'); } catch (e) { } }
function parkHtml(u) { return '<i class="song">' + esc(u.say) + '</i>' + mk(u.who) + esc(SIDE[u.who] + ': ' + u.text); }
function parkLists() {
  if (!canPark) return; var h = SP.PARK.map(function (u) { return '<li class="who' + u.who + '">' + parkHtml(u) + '</li>'; }).join('');
  setH('parkList', h); setH('psList', h); $('parkBox').hidden = false;
}
/* ---- sound ---- */
function bedFor(m) { return m === 'park' ? 'park' : m === 'cage' ? null : 'sky'; }
function setSound(on) {
  var ok = on ? !!sound.enable(true) : (sound.enable(false), false);
  if (on && !ok) toast('This browser would not start the sound.');
  var b = $('bSound'); b.textContent = ok ? 'Sound: on' : 'Sound: off'; b.setAttribute('aria-pressed', ok ? 'true' : 'false'); $('dSound').checked = ok; soundWant = false;
  if (ok) { sound.ambience(bedFor(actMode), { ms: 600, wings: actMode === 'sky' ? [11, 13] : null });
    if (actMode === 'park' && parkLine && director && actNow && actNow.line === parkLine.i) { director.seek(FL.TIMELINE.lines[parkLine.i].t); sound.song(parkLine.who, parkLine.plan, { pan: parkLine.who ? -0.25 : 0.25, gain: SONG_GAIN }); } }   /* the line on the card starts again, bill and all */
  tapShow(); return ok;
}
function tapShow() { var t = $('tapSound'), on = (actMode === 'park' || actMode === 'ascent') && !sound.enabled && !beginWait; if (t.hidden === on) t.hidden = !on; }   /* the invitation stays for the whole of the park and the flight up */
/* The first visit opens on a still: the park's clock waits for one tap, and that tap is also the gesture a browser needs before it will make a sound. */
function beginShow(on) { beginWait = !!on; $('begin').hidden = !on; io.hold = Q.hold === '1' || beginWait; tapShow(); if (on) { try { $('bBegin').focus({ preventScroll: true }); } catch (e) { } } }
function beginGo(withSound) { if (!beginWait) return false; beginShow(false); if (withSound) setSound(true); try { stage.focus({ preventScroll: true }); } catch (e) { } kick(); return true; }
function shortLand() { try { return window.matchMedia('(orientation: landscape) and (max-height: 520px)').matches; } catch (e) { return false; } }
/* ---- the painted plates: Lite, WebGL1, the flat board ---- */
function wantPlates() { if (!PK || !PK.plate) return false; if (scene.kind !== 'webgl2' || scene.tier === 0) return true; try { return !PK.part.dbg().built; } catch (e) { return true; } }
function plateDraw(c, i, o) {
  var w = c.clientWidth, h = c.clientHeight; if (!w || !h) return false;
  var d = Math.min(2, window.devicePixelRatio || 1); if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
  var x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0);
  try { PK.plate(x, w, h, i, o || {}); } catch (e) { return false; }
  c.setAttribute('aria-label', PK.PLATE_ALT ? PK.PLATE_ALT[i] : ''); return true;
}
function plateFrame(a, now) {
  var c = $('plate'), on = plates && (a.mode === 'park' || a.mode === 'ascent');
  if (c.hidden === on) { c.hidden = !on; plateSig = ''; }
  if (!on) return;
  var i = a.mode === 'ascent' ? 3 : a.t < 3400 ? 0 : a.t < 15300 ? 1 : 2, who = a.sing ? a.sing.side : -1, pawn = a.t >= 17500 ? 1 : a.t <= 17000 ? 0 : (a.t - 17000) / 500;
  var sig = i + '|' + who + '|' + Math.round(pawn * 8) + '|' + (i === 1 ? Math.round(a.t / 120) : 0) + '|' + c.clientWidth + 'x' + c.clientHeight;
  if (sig !== plateSig && plateDraw(c, i, { pawn: pawn, who: who, t: a.t })) plateSig = sig;
  if (a.mode === 'ascent' && a.t >= 2500) { director.skip(now); if (scene.kind !== '2d' && window.BBWorld && window.BBWorld.restartIntro) { try { window.BBWorld.restartIntro(); introDone = false; introT0 = 0; } catch (e) { } } }   /* then the cage's own opening */
}
/* ---- entering and leaving ---- */
function actChrome() {
  var m = actMode, inA = m !== 'cage';
  ['park', 'ascent', 'release', 'sky', 'return'].forEach(function (k) { stage.classList.toggle('act-' + k, m === k); }); stage.classList.toggle('inact', inA); document.body.classList.toggle('insky', m === 'sky');
  var skip = $('bSkip'), cage = $('bCage'), had = document.activeElement === skip || document.activeElement === cage;
  skip.hidden = !(m === 'park' || m === 'ascent' || m === 'release' || m === 'return'); cage.hidden = m !== 'sky';
  $('parkNote').hidden = m !== 'park'; if (m !== 'park') $('parkWait').hidden = true; $('duet').hidden = !(m === 'sky' || m === 'return' && !$('duet').hidden);
  if (m === 'cage') $('duet').hidden = true;
  $('duStepRow').hidden = !reduce;
  if (had) { var f = !skip.hidden ? skip : !cage.hidden ? cage : !$('bRelease').hidden && m === 'cage' ? $('bRelease') : stage; try { f.focus({ preventScroll: true }); } catch (e) { } }
  if (m !== 'park' && beginWait) beginShow(false);
  if (m !== 'park' && !full) $('fullSay').hidden = true;
  tapShow(); place(); scene.resize(); chrome(); lastNumT = 0;
}
function actEnter(mode) {   /* what both roads out of the cage share */
  if (actKeep) return;
  clearSel(); if (lessonN) lesson(0); $('offer').hidden = true; $('guessBox').hidden = true; if (!deck.hidden && !full) openDeck(false);
  actKeep = { layers: Object.assign({}, layers), shot: shot === 'posters' || shot === 'break' ? 'arch' : shot, mode: mode };
  var off = {}; for (var k in layers) off[k] = false; setLayers(off); focus(-1);
}
function startPark(now) {
  if (!canPark || actMode !== 'cage') return false;
  if (reduce) { stillShow(); return true; }
  if (aux.brk.stage !== 'off' && aux.brk.stage !== 'offer') { toast('Finish the break first.'); return false; }
  actEnter('park'); setShot('arch', { instant: true }); plates = drawn ? wantPlates() : null;   /* the park part is built at the first drawing, so before that it is not yet known */ tapGone = false; parkLine = null; saidList = []; setH('said', '');
  var el = $('line'); el.className = 'none'; el.textContent = 'Two birds on a twig. Listen.'; $('bracket').hidden = true; $('fullSay').hidden = true;
  director.start('park', now, { state: st, wasShot: actKeep.shot }); actEvents(director.events(), now); kick(); return true;
}
function startRelease(now, force) {
  if (!canAct || actMode !== 'cage') return false;
  var stg = aux.brk.stage;
  if (stg !== 'off' && stg !== 'offer' || brkWant) { toast('Finish the break first.'); return false; }
  if (st.view !== st.head) { toast('Go back to now first.'); return false; }
  if (!force && (st.beat.name === 'commit' || st.beat.name === 'move')) { releaseWant = true; chrome(); return true; }
  releaseWant = false; actEnter('release'); setShot('arch');
  $('verse').hidden = true; $('verse').classList.remove('on'); duCapOnce = false; duCapUntil = -1; duetSig = ''; setH('duLive', '');
  director.start('release', now, { state: st, wasShot: actKeep.shot }); actEvents(director.events(), now); kick(); return true;
}
function startSky(now) {
  if (!canAct || actMode !== 'cage') return false;
  actEnter('release'); setShot('arch', { instant: true }); $('verse').hidden = true; $('verse').classList.remove('on');
  director.start('sky', now, { state: st, instant: true, wasShot: actKeep.shot }); actEvents(director.events(), now); kick(); return true;
}
function backToCage(now) { if (!director || actMode !== 'sky') return false; sound.stopAll(60); director.start('return', now); actEvents(director.events(), now); return true; }
function actSkip(now) {
  if (!director || actMode === 'cage') return false;
  if (actMode === 'sky') return backToCage(now);
  sound.stopAll(30); director.skip(now); actEvents(director.events(), now); return true;
}
function actLeft() {   /* back in the cage: everything the visitor had is put back */
  var k = actKeep; actKeep = null; $('plate').hidden = true; plateSig = '';
  if (k) { setLayers(k.layers); if (shot !== k.shot) setShot(k.shot); }
  if (k && k.mode === 'park') { emptyLine(); saidList = []; setH('said', ''); }
  introDone = true;
}
function actEvents(E, now) {
  for (var i = 0; i < E.length; i++) {
    var e = E[i];
    if (e.type === 'mode') {
      actMode = e.to;
      if (e.from === 'park') parkMark();
      sound.ambience(bedFor(e.to), { ms: e.to === 'cage' ? 900 : 600, wings: e.to === 'sky' ? [11, 13] : null });
      if (e.to === 'cage') { actLeft(); if (e.from === 'ascent') sound.play('wing'); announce(e.from === 'return' ? 'Back in the cage. The game is where it was left.' : 'In the cage. The game begins.'); }
      else announce(ACT_PIC[e.to] + (e.to === 'sky' ? ' The panel under the picture shows what each bird believes.' : ''));
      actChrome();
      if (e.to === 'sky') { duetSig = ''; duetDraw(director.duet()); }
    } else if (e.type === 'line') {
      var u = SP.PARK[e.i]; parkLine = { i: e.i, who: e.who, plan: e.plan };
      if (u) showLine({ who: u.who, text: u.text, song: u.say }, now);
      sound.song(e.who, e.plan, { pan: e.who ? -0.25 : 0.25, gain: SONG_GAIN });
      if (!full && shortLand()) $('fullSay').hidden = false;   /* a phone on its side: the card is under the fold, so the line is also laid in the picture */
    } else if (e.type === 'call') sound.song(e.who, e.plan, { pan: e.who ? -0.25 : 0.25, gain: 0.8 * SONG_GAIN });
    else if (e.type === 'sing') { if (!reduce) sound.song(e.side, e.plan, { pan: e.side ? -0.3 : 0.3, gain: SONG_GAIN }); }
    else if (e.type === 'syllable') { duetSig = ''; if (reduce && SG && SG.fromClasses) { try { sound.song(e.side, SG.fromClasses(e.side, [e.c], opts.seed + e.k), {}); } catch (er) { } } }
    else if (e.type === 'sound') sound.play(e.name, e.opts || {});
    else if (e.type === 'phrase') duetPhrase(e, now);
    else if (e.type === 'verse') { var v = $('verse'); v.hidden = false; requestAnimationFrame(function () { v.classList.add('on'); }); }
  }
}
/* ---- reduced motion: one still, the whole script, nothing plays by itself ---- */
function stillShow() { var p = $('parkStill'); p.hidden = false; parkLists(); plateDraw($('psPlate'), 2, { pawn: 1, who: -1 }); $('psH').tabIndex = -1; try { $('psH').focus({ preventScroll: true }); } catch (e) { } }
function stillGo() { $('parkStill').hidden = true; parkMark(); try { stage.focus({ preventScroll: true }); } catch (e) { } stage.scrollIntoView({ block: 'nearest' }); }
/* ---- the duet panel ---- */
function pct(x) { var v = x * 100; return v >= 0.95 ? String(Math.round(v)) : v < 0.05 ? '0' : v.toFixed(1); }   /* under one in a hundred a decimal is kept, so that equal small chances read as equal */
function heat(b) { var u = Math.max(0, Math.min(1, b / 4)), A = [255, 253, 248], B = [168, 72, 31]; return 'rgb(' + A.map(function (a, i) { return Math.round(a + (B[i] - a) * u); }).join(',') + ')'; }
function stripRow(h, open) {
  var s = '<div class="durow' + (h.ear === false ? ' deaf' : '') + '"' + (h.ear === false ? ' title="Out of earshot: what the listener would have felt, had it heard"' : '') + '><em>' + mk(h.singer) + (h.motif >= 0 ? MOTIF[h.motif] : '') + '</em>';
  for (var k = 0; k < 6; k++) { var b = h.bits[k];
    s += b === undefined ? '<span></span>' : '<span class="' + (b >= 2.2 ? 'hot' : '') + (DU && h.motif >= 0 && h.classes[k] !== DU.MOTIFS[h.motif][k] ? ' slip' : '') + '" style="background:' + heat(b) + '" title="' + CLS[h.classes[k]] + ', ' + F.fix(b, 1) + ' bits">' + F.fix(b, 1) + '</span>'; }
  return s + '</div>';
}
function duetDraw(d) {
  if (!d) return; var sig = d.phrase + '|' + d.k + '|' + d.open + '|' + d.earshot + '|' + d.attenuate; if (sig === duetSig) return; duetSig = sig;
  var started = d.phrase >= 0, s = d.singer, l = d.listener, b, m, barH = window.innerWidth <= 700 ? 24 : 38;
  setT('duWho', !started ? 'Neither has sung yet. The Robin expects A to have just been sung, the Blue Tit C, so each expects a different next motif.' : d.open ? SIDE[s] + ' sings. ' + SIDE[l] + ' listens.' : SIDE[s] + ' has sung. ' + SIDE[l] + ' takes the next turn.');
  for (b = 0; b < 2; b++) {
    var p = d.q[b].map(pct), top = 0; for (m = 1; m < 4; m++) if (d.q[b][m] > d.q[b][top]) top = m;
    setH('duQ' + b, p.map(function (v, j) { return '<span' + (j === top ? ' class="top"' : '') + '>' + N('dq' + b + j, d.q[b][j], v) + '<i style="height:' + Math.round(d.q[b][j] * barH) + 'px"></i>' + MOTIF[j] + '</span>'; }).join(''));
    setT('duS' + b, !started ? 'listening' : b === s && d.open ? (d.attenuate ? 'singing, hearing turned down' : 'singing, hearing left on') : b === l && !d.earshot ? 'out of earshot' : 'listening');
    document.querySelector('.ducol.c' + b).classList.toggle('on', started && d.open && b === s);
  }
  var pr = d.predWas && d.k > 0 ? d.predWas : d.pred, came = d.predWas && d.k > 0 ? d.came : -1;
  setH('duPred', pr.map(function (v, j) { return '<span' + (j === came ? ' class="came"' : '') + '>' + N('dp' + j, v, p0(v)) + '<i style="height:' + Math.round(v * (barH - 6)) + 'px"></i>' + CLS[j] + '</span>'; }).join(''));
  setT('duPredLab', came >= 0 ? 'Guess for the syllable that just came' : 'Guess for the next syllable');
  setT('duPredWho', !started ? '' : '(' + side[l] + '’s, made before it came' + (came >= 0 ? '; the gold square is what came' : '') + ')');
  var rows = d.history.slice(); if (d.open) rows.push({ singer: s, motif: d.motif, classes: d.classes, bits: d.bits, ear: d.earshot }); rows = rows.slice(-(window.innerWidth <= 700 ? 3 : 4));
  var deaf = rows.some(function (h) { return h.ear === false; });
  setT('duStripLab', deaf ? 'Surprise at each syllable, in bits. Greyed: what it would have felt, had it heard' : 'Surprise at each syllable, in bits');
  if (DU) setH($('duBook').tBodies[0], '<tr><th></th>' + [1, 2, 3, 4, 5, 6].map(function (n) { return '<th>' + n + '</th>'; }).join('') + '</tr>' + DU.MOTIFS.map(function (M, mi) { return '<tr' + (started && d.open && mi === d.motif ? ' class="sung"' : '') + '><th>' + MOTIF[mi] + '</th>' + M.map(function (c, k) { return '<td' + (started && d.open && k === d.k - 1 ? ' class="now"' : '') + '>' + CLS[c] + '</td>'; }).join('') + '</tr>'; }).join(''));
  setH('duStrip', rows.length ? rows.map(stripRow).join('') : '<div class="durow"><em></em><span></span><span></span><span></span><span></span><span></span><span></span></div>');
  setN('duGap', d.gap, F.fix(d.gap, 2));
  var g = d.gapHistory, n = g.length, pts = g.map(function (v, j) { return (n > 1 ? 200 * j / (n - 1) : 0).toFixed(1) + ',' + (34 - 32 * Math.min(1, v)).toFixed(1); }).join(' ');
  setH('duLine', '<polyline points="' + pts + '" fill="none" stroke="' + K.COL.viridian + '" stroke-width="1.6" vector-effect="non-scaling-stroke"/>');
  $('duLine').setAttribute('aria-label', 'A small line of the gap over ' + n + ' phrases. It began at ' + F.fix(g[0], 2) + ' bits and stands at ' + F.fix(d.gap, 2) + '.');
  setH($('duTable').tBodies[0], d.history.map(function (h) { return '<tr><td>' + (h.phrase + 1) + '</td><td>' + SIDE[h.singer] + '</td><td>' + MOTIF[h.motif] + '</td><td>' + h.classes.map(function (c) { return CLS[c]; }).join(', ') + '</td><td>' + h.bits.map(function (x) { return F.fix(x, 1); }).join(', ') + '</td><td>' + MOTIF[h.guess] + '</td><td>' + F.fix(h.gap, 2) + '</td></tr>'; }).join(''));
  var cap = !d.earshot ? 'The listener hears nothing. Its belief drifts and the gap opens.' : !d.attenuate ? 'The singer now attends to its own voice, which reaches it a syllable late. It talks itself out of its motif.' : duCapUntil >= d.phrase ? 'Now and then one syllable is not enough, and the listener holds its old belief a moment longer.' : '';
  setT('duCap', cap); $('duCap').hidden = !cap;
}
function duetPhrase(e, now) {
  setT('duLive', SIDE[e.singer] + ' sang motif ' + MOTIF[e.motif] + '. ' + SIDE[1 - e.singer] + (e.ear === false ? ' could not hear. Its best guess was ' + MOTIF[e.guess] : ' guessed ' + MOTIF[e.guess]) + '. Gap ' + F.fix(e.gap, 2) + ' bits.');
  var tell = 0; for (var k = 1; k < e.bits.length; k++) if (e.bits[k] > e.bits[tell]) tell = k;
  if (!duCapOnce && tell >= 2 && e.bits[tell] > 1 && !e.slips) { duCapOnce = true; duCapUntil = director.duet().phrase + 1; }
  duetSig = '';
}
/* ---- one frame of a mode that is not the cage ---- */
function actFrame(a, now) {
  if (plates || !$('plate').hidden) plateFrame(a, now);
  if (a.mode === 'sky' || a.mode === 'return') duetDraw(a.duet || director.duet());
  var w = $('parkWait'), hw = !(a.mode === 'park' && a.hold); if (w.hidden !== hw) w.hidden = hw; if (!hw && full && !actFrame.told) { actFrame.told = true; toast('Tap the picture, or press Enter, for the next line.'); }
}
/* ---- wiring ---- */
$('bSound').addEventListener('click', function () { setSound(!sound.enabled); });
$('tapSound').addEventListener('click', function () { setSound(true); });
$('bSkip').addEventListener('click', function () { actSkip(performance.now()); });
$('bCage').addEventListener('click', function () { backToCage(performance.now()); });
$('parkAgain').addEventListener('click', function () { $('bPark').click(); if (!reduce) stage.scrollIntoView({ block: 'nearest' }); });
$('bPark').addEventListener('click', function () { if (reduce) { stillShow(); $('parkStill').scrollIntoView({ block: 'nearest' }); } else startPark(performance.now()); });
$('bRelease').addEventListener('click', function () { if (releaseWant) { releaseWant = false; chrome(); } else startRelease(performance.now()); });
$('psGo').addEventListener('click', stillGo);
$('bBegin').addEventListener('click', function () { beginGo(true); });
$('bBeginQ').addEventListener('click', function () { beginGo(false); });
$('duEar').checked = !io.earshot; $('duAtt').checked = !io.attenuate;
$('duEar').addEventListener('change', function () { io.earshot = !this.checked; duetSig = ''; });
$('duAtt').addEventListener('change', function () { io.attenuate = !this.checked; duetSig = ''; });
$('duStep').addEventListener('click', function () { io.step = 1; kick(); });
$('speech').addEventListener('click', function (e) { if (actMode === 'park' && !e.target.closest('summary,details,label,input')) io.step = 1; });
if (soundWant) { $('dSound').checked = true; var wakeSound = function (e) { document.removeEventListener('click', wakeSound, true); document.removeEventListener('keydown', wakeSound, true); var t = e.target; if (soundWant && !(t && t.closest && t.closest('#bSound,#dSound,#tapSound'))) setSound(true); }; document.addEventListener('click', wakeSound, true); document.addEventListener('keydown', wakeSound, true); }
parkLists();

/* ------------------------------------------------------------ the frame loop ------------------------------------------------------------ */
var lastNumT = 0, lastChartT = 0, raf = 0, visible = true, onScreen = true, ticks = 0, drawn = false, readyRes, lastRev = -1;
var ready = new Promise(function (res) { readyRes = res; });
function crrTags() {
  if (!layers.crr || !scene.projectPoint) return;
  var z = function (c) { return 4 - 8 * c / K.COUNTER_MAX; }, c = st.layers.counter, pts = [[K.RULER_X, 0.1, z(c / 2)], [K.RULER_X, 0.1, z(c)], [K.RULER_X, 0.1, z(0)]];
  var mid = scene.projectPoint([0, 0.1, 0]);
  pts.forEach(function (p, i) { var q = scene.projectPoint(p), e = $('rt' + i); e.style.display = q.visible ? '' : 'none'; e.style.left = q.x + 'px'; e.style.transform = q.x < mid.x ? 'translate(calc(-100% - 6px),-50%)' : 'translate(6px,-50%)';   /* the tag stands on the outer side of the ruler, off the pieces */ e.style.top = (q.y + (i === 2 ? 14 : i === 0 ? -14 : 0)) + 'px'; });
}
function periodic(now) {
  if (actMode !== 'cage') { if (now - lastNumT >= 450) { lastNumT = now; chrome(); } return; }   /* the numbers of the game are not refreshed while the birds are away */
  if (now - lastNumT >= 450) {
    lastNumT = now; chrome(); strip(); ladder(); maths(); lessonLive(); posters();
    if (!deck.hidden) { if (curTab === 'layers') laySay(); else if (curTab === 'minds') minds(); else if (curTab === 'clocks') clocksTab(); else dialsTab(); }
    else if (layers.think || layers.trails || layers.pawns) laySay();
    tierSay();
    var d = null; try { d = scene.dbg(); } catch (e) { d = null; }
    var nt = d && d.parts && d.parts.world ? d.parts.world.night : (st.slow.phase >= 1 ? 1 : 0); night = nt || 0;
    if (night > 0.3 && !saidNight && st.stars.length) { saidNight = true; toast('The stars are out. Each one is a move that could not be undone.'); }
    if (d && d.lost !== undefined) { if (d.lost && !wasLost) wasLost = true; if (!d.lost && wasLost) { wasLost = false; toast('The picture was lost for a moment and has been drawn again.'); } }
  }
  if (now - lastChartT >= 240 && !deck.hidden) { lastChartT = now; charts(); }
}
var wasLost = false, scnPaused = null;
function frame(now) {
  raf = 0;
  if (!visible || !(onScreen || lessonN > 0 || !deck.hidden)) return;
  var events = [], lines = [], away = false;
  if (director) {
    io.state = st; io.slow = !!speech.settings().slow; io.aspect = glC.clientWidth / Math.max(1, glC.clientHeight);
    var a = director.tick(now, io); io.step = 0; actEvents(director.events(), now);
    actNow = a; aux.act = a.mode === 'cage' && !a.moving ? null : a; away = director.mode !== 'cage';
    if (away) actFrame(a, now);
    else if (releaseWant && st.beat.name !== 'commit' && st.beat.name !== 'move') startRelease(now);
  }
  if (!away) {
    if (!introDone && !introT0) introT0 = now;
    if (introDone || now - introT0 > 6500) { if (!introDone) introSkip(); introDone = true; events = match.tick(now); ticks++; }
    lines = speech.feed(events, st, now);
  }
  aux.brk = speech.breakTick(now);
  if (aux.say && now - aux.say.t0 > 1200) aux.say = null;
  onEvents(events, lines, now, false);
  breakUi(now);
  if (scnPaused !== !!st.paused) { scnPaused = !!st.paused; scene.setPaused(scnPaused); }   // the model is paused from several places; the picture follows the model
  var r = (onScreen || !introDone) && $('plate').hidden ? scene.draw(st, now, aux) || {} : {};   // under a painted plate there is nothing to draw   // off the screen the model still ticks for a lesson or the deck; the picture is not drawn
  if (plates === null) plates = wantPlates();
  if (!away && !introDone && r.introDone) { introDone = true; sound.play('wing'); }
  crrTags();
  if (events.length || st.beat.name === 'think' || st.beat.name === 'move') { if (now - lastNumT > 150) chrome(); }
  periodic(now);
  if (!drawn) { drawn = true; readyRes(); }
  raf = requestAnimationFrame(frame);
}
function kick() { if (!raf && visible && (onScreen || lessonN > 0 || !deck.hidden)) raf = requestAnimationFrame(frame); }
document.addEventListener('visibilitychange', function () { visible = !document.hidden; kick(); });
if (window.IntersectionObserver) new IntersectionObserver(function (en) { onScreen = full || en[en.length - 1].isIntersecting; kick(); }, { threshold: 0 }).observe(stage);   // the whole plate, not the picture alone: a play or a guess read under the picture must not stop the clock that runs it
window.addEventListener('resize', function () { place(); viewGroup(); scene.resize(); lastChartT = 0; });

/* ------------------------------------------------------------ start ------------------------------------------------------------ */
place(); markMode(); scene.resize();
(function prePlay() {
  var n = qInt('ply', 0, 400); if (!n) return;
  var sp = st.speed, pz = st.paused, t = 1, guard = 0, t0 = Date.now();
  match.setSpeed('instant'); match.setPaused(false);
  var wasMode = st.mode, wasHuman = st.human; if (wasMode === 'play') match.setMode('watch');
  while (st.head < n && !st.over && guard++ < 400000 && Date.now() - t0 < 60000) {
    if (st.beat.name === 'await') break;
    var ev = match.tick(t += 20); speech.feed(ev, st, -1e7); if (st.beat.name === 'ask') match.guessSkip();
  }
  if (wasMode === 'play') { match.setMode('play', wasHuman); guard = 0; while (st.mode !== 'play' && guard++ < 4000) { ev = match.tick(t += 20); speech.feed(ev, st, -1e7); } }
  match.setSpeed(sp); match.setPaused(pz); speech.recent.length = 0;
})();
moveList(true); gridNames();
(function fromQuery() {
  var x = (Q.x || '').split(','), o = {}, any = false;
  x.forEach(function (k) { if (K.LAYERS.indexOf(k) >= 0 || K.EXTRAS.indexOf(k) >= 0) { o[k] = true; any = true; } });
  if (any) setLayers(o); else setLayers({});
  var sh = qIn('shot', K.SHOTS);
  if (sh) setShot(sh, { instant: true, poster: /^P\d+$/.test(Q.poster || '') ? Q.poster : undefined }); else if (qMode === 'play') setShot(K.SIDE_KEY[opts.human], { instant: true }); else setShot('arch', { instant: true });
  var tb = qIn('tab', ['layers', 'minds', 'clocks', 'dials']); if (tb) openDeck(true, tb);
  if ('in' in Q) { setFull(true); requestAnimationFrame(function () { scene.resize(); scene.setCursor(-1); }); }
  var ls = qInt('lesson', 1, 5); if (ls) lesson(ls);
  var bk = qInt('break', 0, 3); if (bk !== null) { brkDlg = bk; breakPress(); }
  if (qTier !== null) all('[data-q]').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.q === qTier ? 'true' : 'false'); });
})();
emptyLine(); tab(curTab); chrome(); tierSay(); dialsTab(); posters(); strip(); ladder(); maths();
/* the first mode (Act 2, 2.1): the park plays by itself once a session, and never over a deep link */
(function firstMode() {
  if (!director) return;
  var deep = ['ply', 'fen', 'mode', 'lesson', 'break', 'tab', 'x', 'shot', 'in', 'still', 'guess', 'poster', 'act'].some(function (k) { return k in Q; }), now = performance.now();
  if (Q.act === 'release' || Q.act === 'sky') { introSkip(); introDone = true; if (Q.act === 'sky') startSky(now); else startRelease(now, true); return; }
  if (canPark && Q.park !== '0' && (Q.park === '1' || (!deep && !parkSeen()))) { if (reduce) stillShow(); else if (startPark(now) && Q.park !== '1' && !sound.enabled) beginShow(true); }
})();
if (still) scene.setPaused(true);
/* the Museum return link (house pattern) */
(function () { var f = Q.from, s = Q.stop; if (!f || !/^[\w\-./]+\.html$/.test(f)) return; var a = document.querySelector('a.home'); if (a) { a.href = f + (s && /^[\w-]+$/.test(s) ? '#' + s : ''); a.textContent = '← Back'; } })();

window.BIRDBOARD = {
  K: K, core: C, match: match, scene: scene, speech: speech, sound: sound,
  state: function () { return match.state; }, aux: function () { return aux; }, dbg: function () { return scene.dbg(); },
  setTier: setTier, setShot: setShot, setLayers: setLayers, setFull: setFull, tab: function (n) { openDeck(true, n); return true; }, setPaused: setPaused, setSpeed: setSpeed, setMode: setMode,
  move: function (uci) { return play(uci); },
  next: next, seek: seek, lesson: lesson,
  takeBreak: function (d) { if (d === -1) { breakLeave(); return; } if (aux.brk.stage === 'off' || aux.brk.stage === 'offer') { brkDlg = d >= 1 && d <= 3 ? d : 0; breakPress(); } else if (d >= 1 && d <= 3) breakChoose(d); },
  breakNext: function () { speech.breakNext(performance.now()); },
  guess: function (s) { return guessSubmit(s); },
  said: function () { return speech.recent; },
  numbers: function () { var o = {}; for (var id in NUM) { var e = $(id); if (e && e.textContent === NUM[id].text) o[id] = NUM[id]; } return o; },
  act: function () { return actNow && actMode !== 'cage' ? actNow : null; }, actMode: function () { return actMode; }, flight: director, duet: function () { return director ? director.duet() : null; },
  setAct: function (mode, o) { o = o || {}; var now = performance.now(), r = false;
    if (mode === 'park') r = startPark(now); else if (mode === 'release') r = startRelease(now, true); else if (mode === 'sky') r = startSky(now); else if (mode === 'return') r = backToCage(now); else if (mode === 'cage') { var g = 0; while (actMode !== 'cage' && g++ < 4) actSkip(now); r = true; }
    if (director && o.t !== undefined) director.seek(o.t); kick(); return r; },
  actSkip: function () { return actSkip(performance.now()); }, setSound: setSound, io: io, begin: beginGo, beginWaiting: function () { return beginWait; },
  ticks: function () { return ticks; }, shot: function () { return shot; }, layers: function () { return Object.assign({}, layers); }, refresh: function () { lastNumT = 0; lastChartT = 0; periodic(performance.now()); },
  ready: ready
};
if (introDone && window.BBWorld && window.BBWorld.skipIntro) { try { window.BBWorld.skipIntro(); } catch (e) { } }   // a page opened part-way through a game has no opening wash
kick();
})();
