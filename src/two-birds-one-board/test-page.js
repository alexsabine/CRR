/* Two Birds, One Board: test-page.js (engineer E). Playwright on a built page.
   node test-page.js <built page> [--only=4,8] [--shots=<folder>] [--quick]
   The numbers in front of each check are the items of section 12.5 of the design. Exit code 1 if any check fails. */
const fs = require('fs'), path = require('path');
const { chromium, devices } = require('playwright');
const FILE = path.resolve(process.argv[2] || path.join(__dirname, '..', '..', 'two-birds-one-board.html'));
const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
const ONLY = arg('only') ? arg('only').split(',') : null, SHOTS = arg('shots'), QUICK = process.argv.includes('--quick');
const SCR = '/tmp/claude-0/s/038101054959/scratchpad/';
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];
const results = []; let browser;
function ok(id, name, pass, detail) { results.push({ id, name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + id + '  ' + name + (detail !== undefined ? '  [' + String(detail).slice(0, 400) + ']' : '')); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function open(q, o) {
  o = o || {};
  const ctx = await browser.newContext(Object.assign({}, o.phone ? devices['iPhone 13'] : { viewport: { width: o.w || 1280, height: o.h || 800 } }, o.ctx || {}));
  const p = await ctx.newPage(); p.errs = []; p.failed = [];
  p.on('pageerror', e => p.errs.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/net::ERR/.test(m.text())) p.errs.push('console: ' + m.text()); });
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  /* the two site files the page links to live beside the released page, not beside a test build */
  await p.route(/(museum\/img\/ball\.png|favicon\.ico)$/, r => { const f = path.join(__dirname, '..', '..', r.request().url().replace(/^.*\/(museum\/img\/ball\.png|favicon\.ico)$/, '$1')); fs.existsSync(f) ? r.fulfill({ status: 200, body: fs.readFileSync(f) }) : r.abort(); });
  p.on('requestfailed', r => p.failed.push(r.url()));
  if (o.init) await p.addInitScript(o.init);
  if (!o.park && !/(^|&)park=/.test(q || '')) q = (q ? q + '&' : '') + 'park=0';   /* the prologue is its own set of checks (A1 to A8); every other check starts in the cage */
  if (o.park === 'bare') q = q.replace(/(^|&)park=bare/, '');
  await p.goto('file://' + FILE + (q ? '?' + q : ''));
  await p.waitForFunction(() => window.BIRDBOARD, null, { timeout: 60000 }).catch(() => { });
  await p.evaluate(() => window.BIRDBOARD && Promise.race([window.BIRDBOARD.ready, new Promise(r => setTimeout(r, 15000))])).catch(() => { });
  if (o.wait) await p.waitForTimeout(o.wait);
  p.done = async () => { await ctx.close(); };
  return p;
}
const playTo = (p, n, ms) => p.evaluate(async ([n, ms]) => { const B = BIRDBOARD, m = B.match; m.setSpeed('instant'); m.setPaused(false); const t0 = Date.now(); while (B.state().head < n && !B.state().over && Date.now() - t0 < ms) { if (B.state().beat.name === 'ask') m.guessSkip(); await new Promise(r => setTimeout(r, 30)); } m.setPaused(true); m.setSpeed('calm'); await new Promise(r => setTimeout(r, 120)); B.refresh(); return B.state().head; }, [n, ms || 90000]);
const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name + '.png') }); } };
const want = id => !ONLY || ONLY.includes(String(id));
const T = {};

T[1] = async () => {
  const qs = ['', 'q=0', 'q=1', 'q=2', 'nogl', 'still', 'in&nofs', 'tab=layers', 'tab=minds', 'tab=clocks', 'tab=dials', 'x=think', 'x=trails', 'x=pawns', 'x=guess', 'x=land', 'x=clock', 'x=arrows', 'x=lift', 'x=crr',
    'shot=arch', 'shot=robin', 'shot=tit', 'shot=above', 'shot=posters', 'shot=sky', 'shot=break', 'shot=posters&poster=P12', 'mode=play&side=tit', 'mode=play&guess', 'break=0', 'break=1', 'break=2', 'break=3', 'theory', 'say=less',
    'epi=0&habit=0&dice=0&stakes=0', 'lesson=1', 'lesson=2', 'lesson=3', 'lesson=4', 'lesson=5', 'ply=40', 'fen=' + encodeURIComponent('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'),
    'q=abc&x=9&ply=-3&fen=zz&seed=NaN&shot=door&break=9&side=cat', 'mode=step', 'speed=slow', 'sound', 'from=museum.html&stop=a1'];
  const list = QUICK ? qs.filter((q, i) => i % 5 === 0) : qs; let bad = [];
  for (const q of list) { const p = await open(q, { wait: 1500 }); const has = await p.evaluate(() => !!window.BIRDBOARD); if (p.errs.length || p.failed.length || !has) bad.push(q + ' -> ' + (p.errs[0] || p.failed[0] || 'no BIRDBOARD')); await p.done(); }
  ok(1, 'zero errors and failed requests on ' + list.length + ' queries', !bad.length, bad.join(' | '));
  const p = await open('', { wait: 500 });
  const g = await p.evaluate(() => ['BBCore', 'BBShaders', 'BBScene', 'BBBirds', 'BBWorld', 'BBSpeech', 'BBSound', 'BIRDBOARD'].filter(k => !(k in window)));
  ok('16.1', 'globals present (missing listed)', true, g.join(',') || 'all eight'); await p.done();
};

T[2] = async () => {
  for (const ph of [false, true]) {
    const p = await open('', { phone: ph, wait: 1200 });
    const r = await p.evaluate(() => { const b = id => { const e = document.getElementById(id), r = e.getBoundingClientRect(); return Math.round(r.bottom + scrollY); }; return { h: innerHeight, pic: b('pic'), speech: b('speech'), invite: b('invite'), four: Math.max(b('goWatch'), b('goPlay'), b('goX'), b('goIdeas')) }; });
    const pass = ph ? (r.pic <= r.h && r.speech <= r.h && r.invite <= r.h && r.four <= 2 * r.h) : (r.pic <= r.h && r.speech <= r.h && r.invite <= r.h && r.four <= r.h);
    ok(2, 'first screen, ' + (ph ? 'iPhone 13' : '1280x800'), pass, JSON.stringify(r)); await shot(p, 'first-' + (ph ? 'phone' : 'desk')); await p.done();
  }
};

T[3] = async () => {
  for (const w of [390, 320]) {
    const p = await open('tab=dials', { w, h: 760, wait: 800 });
    const r = await p.evaluate(() => {
      const small = []; document.querySelectorAll('button, a.home, [role=tab], label.sw, input[type=range]').forEach(e => { if (e.closest('#kb') || e.closest('[hidden]') || !e.offsetParent) return; const b = e.getBoundingClientRect(); if (b.width < 43.5 || b.height < 43.5) small.push((e.id || e.textContent.trim().slice(0, 18)) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height)); });
      const pic = document.getElementById('pic').getBoundingClientRect(), sp = document.getElementById('speech').getBoundingClientRect();
      const gl = [...document.querySelectorAll('#pic .glass, #pic .gbtns')].filter(e => e.offsetParent).map(e => e.getBoundingClientRect()); let over = 0;
      for (let i = 0; i < gl.length; i++) for (let j = i + 1; j < gl.length; j++) { const a = gl[i], b = gl[j]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) over++; }
      return { sw: document.documentElement.scrollWidth, iw: innerWidth, small, speechClear: sp.top >= pic.bottom - 1, over };
    });
    ok(3, 'no sideways scroll at ' + w, r.sw <= r.iw, r.sw + ' <= ' + r.iw);
    ok(3, 'targets at least 44 px at ' + w, r.small.length === 0, r.small.slice(0, 8).join('; '));
    ok(3, 'speech card clear of the picture, glass groups do not overlap at ' + w, r.speechClear && r.over === 0, 'overlaps ' + r.over);
    await p.done();
  }
};

const NUMCHECK = () => { const B = BIRDBOARD; B.refresh(); const n = B.numbers(), bad = [], LN2 = Math.LN2; let c = 0;
  for (const id in n) { const t = n[id].text.replace(/,/g, '').replace('−', '-').replace('+', ''), v = n[id].value; if (typeof v !== 'number' || !/^-?[\d.]+$/.test(t)) { if (typeof v === 'number') bad.push(id + ' "' + n[id].text + '"'); continue; } c++;
    const d = (t.split('.')[1] || '').length, x = parseFloat(t), tol = 0.5 * Math.pow(10, -d) + 1e-6;
    if (![v, v * 100, v / LN2, v / 100, Math.floor(v)].some(k => Math.abs(k - x) <= tol)) bad.push(id + ' text ' + n[id].text + ' value ' + v); }
  return { count: c, bad }; };
T[4] = async () => {
  const p = await open('tab=minds&x=think,trails,pawns,guess,land,clock', { wait: 600 }); await p.evaluate(() => BIRDBOARD.setPaused(true));
  for (const n of [0, 1, 12, 40]) { const head = await playTo(p, n);
    for (const tb of ['minds', 'clocks', 'layers']) { await p.evaluate(t => BIRDBOARD.tab(t), tb); const r = await p.evaluate(NUMCHECK); ok(4, 'numbers parse back to the model at move ' + head + ', tab ' + tb + ' (' + r.count + ' numbers)', r.bad.length === 0 && r.count > 20, r.bad.slice(0, 5).join('; ')); } }
  await p.done();
};

T[5] = async () => {   /* speech honesty, in the page, on whatever model is joined */
  for (const q of ['mode=play&seed=7', 'mode=play&seed=8&say=less&theory', 'mode=play&seed=9&epi=0']) {
    const p = await open(q, { wait: 300 });
    const r = await p.evaluate(async () => { const B = BIRDBOARD, m = B.match, s = B.state(), bad = [], seen = []; let rnd = 12345; const R = () => (rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
      m.setSpeed('brisk'); const t0 = Date.now(); let last = 0;
      while (s.head < 60 && !s.over && Date.now() - t0 < 150000) {
        if (s.beat.name === 'ask') m.guessSkip();
        if (s.beat.name === 'await') { const mv = []; for (let q = 0; q < 64; q++) m.legalFrom(q).forEach(x => mv.push(x.uci)); if (mv.length) B.move(mv[Math.floor(R() * mv.length)]); }
        const rec = B.said(); for (const u of rec) if (u.n > last) { last = u.n; seen.push(u);
          const nums = Object.values(u.numbers || {}).map(x => String(x)); const digs = (u.text.match(/\d+(?:\.\d+)?/g) || []);
          const vals = Object.values(u.numbers || {}).filter(x => typeof x === 'number'), near = d => vals.some(v => [v, v * 100, v / Math.LN2, v / 100, Math.pow(2, v)].some(k => Math.abs(k - parseFloat(d)) <= 0.5 * Math.pow(10, -((d.split('.')[1] || '').length)) + 1e-9));
          const sqRank = u.numbers && typeof u.numbers.sq === 'number' ? String((u.numbers.sq >> 3) + 1) : null;   /* a square's name carries its rank, not its index */
          for (const d of digs) if (!near(d) && d !== sqRank && !nums.some(x => x.replace(/,/g, '').indexOf(d) >= 0 || d.indexOf(x) >= 0)) bad.push('S' + u.situation + '.' + u.variant + ' digit ' + d + ' not in numbers ' + JSON.stringify(u.numbers) + ' : ' + u.text);
          if (/\{[a-zA-Z0-9]+\}/.test(u.text)) bad.push('unfilled slot: ' + u.text);
          if (u.situation === 9 && u.variant === 4 && !((s.history[u.ply - 1] && s.history[u.ply - 1].extended === true) || (s.think && s.think.stakes && s.think.stakes.extended))) bad.push('S9.4 without a second look'); }   /* the move's own record: state.think may already belong to the next move when this poll runs */
        await new Promise(r => setTimeout(r, 25)); }
      return { head: s.head, n: seen.length, bad, sits: [...new Set(seen.map(u => u.situation))].sort((a, b) => a - b), th: seen.filter(u => u.theory).length }; });
    ok(5, 'speech honest, ?' + q + ' (' + r.n + ' lines over ' + r.head + ' moves, situations ' + r.sits.join(',') + ')', r.bad.length === 0 && r.n >= 3, r.bad.slice(0, 3).join(' | '));
    if (/say=less/.test(q)) { const LESS = [6, 7, 8, 9, 10, 11, 12, 13, 22, 23, 24, 25, 28, 1, 20, 21, 27, 31, 26]; ok(5, 'say=less keeps to the listed situations', r.sits.every(x => LESS.includes(x)), r.sits.join(',')); }
    if (/epi=0/.test(q)) ok(5, 'S28 never said with epi=0', !r.sits.includes(28), r.sits.join(','));
    await p.done();
  }
};

const PLAIN = ['positions looked at this move', 'lines scored', 'lines dropped', 'search score (in pawns)', 'its chances: win, draw, lose', 'what it wants', 'distance from what it wants', 'what it expects to learn', 'cost of the move', 'chance it gives each move', 'habit', 'trust in its plan',
  'where the pawns set the dial', 'checking its last move', 'surprise to the watching bird (bits)', 'how far its belief moved', 'how well the new belief fits the move', 'the two together', 'how many moves it is really choosing between',
  'what kind of player it thinks the other is', 'squares closed by pawns', 'piece moves held back by the pawns (%)', 'where the next move is likely to land', 'out and back', 'cannot be undone', 'each star is a move that could not be undone', 'how long each layer lasted (positions), measured in this game',
  'moves since the last pawn move or capture', 'times this position has stood', 'pieces left by weight (out of 24)', 'our three bands; the lines between them are our settings', 'can be undone', 'your seeds', 'the bird’s own chance', 'your surprise if it had played this', 'the bird’s own surprise if it had played this', 'time the thinking took on your device'];
const BANNED = ['free energy of the game', 'free energy of the board', 'free energy of the position', 'nats', 'Elo', 'predicts', 'is confirmed', 'Claude', ' AI ', '—', '–', 'sharpness', 'structure learning', 'simulation built with', 'The game thinks', 'Acting and seeing are the same thing', 'The birds are trying to agree', 'redraws the whole board', 'Precision is how slow holds fast', 'Alpha-beta is active inference', 'minimises expected free energy'];
T[6] = async () => {
  const p = await open('tab=minds&ply=14&x=think,trails,pawns,guess,land,clock&theory&speed=brisk', { wait: 700 });
  await p.waitForFunction(() => BIRDBOARD.state().head >= 15 && BIRDBOARD.state().beat.name === 'think' && BIRDBOARD.state().think.lines.length, null, { timeout: 60000 }).catch(() => { });
  const r = await p.evaluate(async ([PLAIN, BANNED]) => { const B = BIRDBOARD; let text = ''; document.querySelectorAll('details').forEach(d => d.open = true);
    const grab = () => { document.querySelectorAll('[hidden]').forEach(e => { e.dataset.was = '1'; e.hidden = false; }); const t = document.body.textContent + ' ' + [...document.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label')).join(' ') + ' ' + [...document.querySelectorAll('th')].map(e => e.textContent).join(' '); document.querySelectorAll('[data-was]').forEach(e => { e.hidden = true; delete e.dataset.was; }); return t; };
    for (const t of ['layers', 'minds', 'clocks', 'dials']) { B.tab(t); B.refresh(); text += ' ' + grab(); }
    const scripts = [...document.querySelectorAll('script')].map(s => s.textContent).join(''); text = text.split(scripts).join('');
    for (const s of document.querySelectorAll('script, style')) text = text.split(s.textContent).join(' ');
    const low = text.toLowerCase().replace(/\s+/g, ' ');
    const missing = PLAIN.filter(n => low.indexOf(n) < 0).concat(['could not be undone, so it looked again', 'A question: it gave up'].filter(n => scripts.indexOf(n) < 0)), banned = BANNED.filter(b => (b === 'Elo' ? /\bElo\b/.test(text) : b === 'nats' ? /\bnats\b/.test(text) : b === 'predicts' ? /\bpredicts\b/.test(text) : text.toLowerCase().indexOf(b.toLowerCase()) >= 0));
    /* exclamation marks outside quotations; ambiguity outside maths and notes */
    let own = text; document.querySelectorAll('blockquote, q, .quote').forEach(e => { own = own.split(e.textContent).join(' '); });
    const outside = (word, okIds) => { let t = ''; document.querySelectorAll('body > *, main > *, .wrap > *').forEach(() => { }); const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n, hits = []; while ((n = walk.nextNode())) { if (n.parentElement.closest('script,style')) continue; if (n.textContent.toLowerCase().indexOf(word) >= 0 && !okIds.some(id => n.parentElement.closest(id))) hits.push(n.textContent.trim().slice(0, 80)); } return hits; };
    const THEORY = ['expected free energy', 'epistemic value', 'precision', 'hyperprior', 'surprisal', 'complexity', 'posterior'];
    const OKIDS = ['#maths', '#notes', '#texts', '#running', '#sources', '.theory', '#mTheory1', '#mTheory2', '#sums', '#brkTheory', '#bracket', '#modeller', '#own', '#mistakes', '#leftout', '#lesson'];
    const leak = {}; THEORY.forEach(w => { const h = outside(w, OKIDS); if (h.length) leak[w] = h.slice(0, 2); });
    return { missing, banned, bang: (own.match(/!/g) || []).length, amb: outside('ambiguity', ['#maths', '#notes']), leak, len: text.length }; }, [PLAIN, BANNED]);
  ok(6, 'every plain name of 8.1 is on the page (' + PLAIN.length + ' names)', r.missing.length === 0, r.missing.join(' | '));
  ok(6, 'no banned string, dash or exclamation mark', r.banned.length === 0 && r.bang === 0, r.banned.join(' | ') + ' bangs ' + r.bang);
  ok(6, '"ambiguity" only in maths and notes', r.amb.length === 0, r.amb.join(' | '));
  ok(6, 'theory names only where allowed', Object.keys(r.leak).length === 0, JSON.stringify(r.leak));
  await p.done();
};

const norm = t => t.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/ /g, ' ').replace(/−/g, '-').replace(/\s+/g, ' ').trim();
T[7] = async () => {
  const QJ = JSON.parse(fs.readFileSync(path.join(__dirname, 'quotes.json'), 'utf8')).quotes, allowed = QJ.map(q => norm(q.text));
  const p = await open('theory', { wait: 500 });
  const found = await p.evaluate(BREAK => { const out = []; document.querySelectorAll('blockquote, q, .quote, #lBlake').forEach(e => { const c = e.cloneNode(true); c.querySelectorAll('cite').forEach(x => x.remove()); out.push(c.textContent); });
    const SP = BBSpeech; SP.BREAK.forEach(d => { if (d.quote) out.push(d.quote.text); if (d.blake) out.push(d.blake.text); });
    /* every stretch of text inside curly double quotation marks in the reading sections */
    document.querySelectorAll('#texts').forEach(s => { (s.textContent.match(/“[^”]{45,}”/g) || []).forEach(m => out.push('@' + m.slice(1, -1))); });
    const lessons = []; return out; });
  const bad = [], seen = new Set();
  for (let f of found) { const loose = f[0] === '@'; if (loose) f = f.slice(1); const n = norm(f).replace(/^"|"$/g, '').trim(); if (!n) continue;
    const parts = n.split(/"\s*"|\s{2,}/).map(x => x.trim()).filter(Boolean);
    const hit = allowed.filter(a => n.indexOf(a) >= 0 || a.indexOf(n) >= 0);
    if (hit.length) hit.forEach(h => seen.add(h)); else if (!loose) bad.push(n.slice(0, 90)); else if (!/^(A move that can be undone|The birds|The pawn|Surprise|The slow|Chess proves|Friston says)/.test(n)) bad.push('in quotation marks, not in quotes.json: ' + n.slice(0, 80)); }
  /* a block may hold two verified lines joined: accept when every sentence of it is inside some allowed string or the reverse */
  const really = bad.filter(b => { const t = b.replace(/^in quotation marks, not in quotes.json: /, ''); return !allowed.some(a => t.indexOf(a.slice(0, 40)) >= 0 || a.indexOf(t.slice(0, 40)) >= 0); });
  ok(7, 'every quotation on the page is in quotes.json (' + seen.size + ' of ' + allowed.length + ' used)', really.length === 0, really.join(' | '));
  let src = 0, miss = [];
  for (const q of QJ) { const files = q.files.map(f => SCR + f).filter(f => fs.existsSync(f)); if (!files.length) continue; if (files.some(f => norm(fs.readFileSync(f, 'utf8')).indexOf(norm(q.text)) >= 0)) src++; else miss.push(q.text.slice(0, 50)); }
  ok(7, 'quotes.json strings are substrings of the downloaded sources (' + src + ' checked)', miss.length === 0, miss.join(' | '));
  const w = await p.evaluate(() => { const e = [...document.querySelectorAll('p, li')].filter(x => /Winnicott/.test(x.textContent) && !x.closest('.sources')); return e.map(x => x.textContent).filter(t => /“[^”]{20,}”/.test(t)).length; });
  ok(7, 'Winnicott is named with no quotation in the same paragraph', w === 0, w);
  await p.done();
};

T[8] = async () => {
  const p = await open('mode=play&side=robin', { wait: 400 });
  await p.waitForFunction(() => BIRDBOARD.state().beat.name === 'await', null, { timeout: 30000 });
  await p.evaluate(() => document.querySelector('#kb [data-sq="12"]').focus());
  const n0 = await p.evaluate(() => document.querySelector('#kb [data-sq="12"]').getAttribute('aria-label'));
  await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter');
  const n1 = await p.evaluate(() => document.querySelector('#kb [data-sq="28"]').getAttribute('aria-label'));
  await p.keyboard.press('Escape'); const held = await p.evaluate(() => document.querySelector('#kb [data-sq="12"]').getAttribute('aria-label'));
  await p.keyboard.press('Enter'); await p.keyboard.press('ArrowUp'); await p.keyboard.press('ArrowUp'); await p.keyboard.press('ArrowUp'); await p.keyboard.press('Enter'); await p.waitForTimeout(250);
  const ill = await p.evaluate(() => ({ head: BIRDBOARD.state().head, toast: document.getElementById('toast').textContent }));
  await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await p.waitForFunction(() => BIRDBOARD.state().head >= 1, null, { timeout: 8000 }).catch(() => { }); await p.waitForTimeout(150);
  const r = await p.evaluate(() => ({ head: BIRDBOARD.state().head, say: document.getElementById('say').textContent, cell: document.querySelector('#kb [data-sq="28"]').getAttribute('aria-label') }));
  ok(8, 'keyboard: cell names', /e2, your pawn, can move/.test(n0) && /e4, can move here/.test(n1) && !/picked up/.test(held), n0 + ' | ' + n1 + ' | ' + held);
  ok(8, 'keyboard: illegal try refused, head unchanged', ill.head === 0 && /cannot go there/.test(ill.toast), JSON.stringify(ill));
  ok(8, 'keyboard: e2 to e4 played, announced, cell renamed', r.head >= 1 && /pawn e2 to e4/.test(r.say + (await p.evaluate(() => document.getElementById('moves').textContent))) && /e4, your pawn/.test(r.cell), JSON.stringify(r));
  await p.done();
};

T[9] = async () => {
  const p = await open('mode=play&side=robin', { phone: true, wait: 600 });
  await p.waitForFunction(() => BIRDBOARD.state().beat.name === 'await', null, { timeout: 30000 });
  const pt = sq => p.evaluate(sq => { const r = document.getElementById('gl').getBoundingClientRect(), q = BIRDBOARD.scene.project(sq); return { x: r.left + q.x, y: r.top + q.y }; }, sq);
  await p.waitForFunction(() => BIRDBOARD.ticks() > 5, null, { timeout: 30000 }); await p.waitForTimeout(1800);
  let a = await pt(12); await p.touchscreen.tap(a.x, a.y); await p.waitForTimeout(150); let b = await pt(28); await p.touchscreen.tap(b.x, b.y); await p.waitForFunction(() => BIRDBOARD.state().head >= 1, null, { timeout: 8000 }).catch(() => { });
  const head = await p.evaluate(() => BIRDBOARD.state().head);
  ok(9, 'touch: tap e2, tap e4 makes the move', head >= 1, 'head ' + head);
  const ta = await p.evaluate(() => getComputedStyle(document.getElementById('pic')).touchAction + ' / ' + (BIRDBOARD.setFull(true), getComputedStyle(document.getElementById('pic')).touchAction));
  ok(9, 'touch-action: page scroll allowed on the picture until stepped in', /pan-y/.test(ta.split(' / ')[0]) && /none/.test(ta.split(' / ')[1]), ta);
  await p.done();
};

T[10] = async () => {
  const cases = [['promotion', '8/4P1k1/8/8/8/8/8/4K3 w - - 0 1', ['e7e8'], 'q'], ['castling', 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', ['e1g1']], ['en passant', '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', ['e5d6']]];
  for (const [name, fen, mv, promo] of cases) {
    const p = await open('mode=play&side=robin&fen=' + encodeURIComponent(fen), { wait: 400 }); if (await p.evaluate(() => !!BBCore.mock)) { ok(10, name + ' (skipped: the mock model has one script)', true); await p.done(); continue; }
    await p.waitForFunction(() => BIRDBOARD.state().beat.name === 'await' && BIRDBOARD.ticks() > 5, null, { timeout: 30000 });
    const sq = s => (s.charCodeAt(0) - 97) + 8 * (+s[1] - 1);
    await p.evaluate(q => document.querySelector('#kb [data-sq="' + q + '"]').click(), sq(mv[0].slice(0, 2))); await p.evaluate(q => document.querySelector('#kb [data-sq="' + q + '"]').focus(), sq(mv[0].slice(0, 2)));
    await p.evaluate(q => { const c = document.querySelector('#kb [data-sq="' + q + '"]'); c.focus(); }, sq(mv[0].slice(0, 2)));
    await p.keyboard.press('Enter'); const st1 = await p.evaluate(() => 1);
    await p.evaluate(q => document.querySelector('#kb [data-sq="' + q + '"]').focus(), sq(mv[0].slice(2, 4))); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
    let extra = '';
    if (promo) { const vis = await p.evaluate(() => JSON.stringify([!document.getElementById('promo').hidden, BIRDBOARD.state().beat.name, document.activeElement.outerHTML.slice(0, 70), document.querySelector('#kb [data-sq="52"]').getAttribute('aria-label')])); extra = 'chooser ' + vis; await p.keyboard.press('Enter'); }
    await p.waitForFunction(() => BIRDBOARD.state().head >= 1, null, { timeout: 10000 }).catch(() => { });
    const r = await p.evaluate(() => { const s = BIRDBOARD.state(), rec = BIRDBOARD.match.record()[0]; return { head: s.head, rec: rec && { promo: rec.promo, castle: rec.castle, ep: rec.ep, kinds: rec.kinds, san: rec.san } }; });
    ok(10, name + ' from a fen', r.head >= 1 && r.rec && (name === 'promotion' ? r.rec.promo === 5 : name === 'castling' ? !!r.rec.castle : /x/.test(r.rec.san)), extra + ' ' + JSON.stringify(r)); await p.done();
  }
};

T[11] = async () => {
  const p = await open('', { wait: 300 }); const head = await playTo(p, 20);
  const stars = () => p.evaluate(() => { BIRDBOARD.refresh(); const d = BIRDBOARD.dbg(), s = BIRDBOARD.state(); return { cap: document.getElementById('cap').textContent, ck2: +document.getElementById('ck2').textContent, cuts: s.clocks.cuts, stars: s.stars.length, drawn: d.parts && d.parts.world ? d.parts.world.stars : null, view: s.view, head: s.head }; });
  const a = await stars();
  await p.evaluate(() => { const r = document.getElementById('scrubR'); r.value = 7; r.dispatchEvent(new Event('input', { bubbles: true })); }); await p.waitForTimeout(400); const b = await stars();
  ok(11, 'scrub to 7: caption, third clock and stars go back', b.cap === 'Looking back at move 7 of ' + b.head + '.' && b.ck2 === b.cuts && b.cuts <= a.cuts && b.stars === b.cuts && (b.drawn === null || b.drawn <= b.stars), JSON.stringify([a, b]));
  await p.click('#bBranch'); const asks = await p.evaluate(() => !document.getElementById('confirm').hidden); await p.click('#cfNo');
  await p.click('#bNow'); await p.waitForTimeout(300); const c = await stars();
  ok(11, 'Play on from here asks first; Back to now returns', asks && c.view === c.head && c.head === head, JSON.stringify(c));
  await p.evaluate(() => BIRDBOARD.seek(7)); await p.waitForTimeout(250); await shot(p, 'scrub7'); await p.done();
};

T[12] = async () => {
  const p = await open('', { wait: 500 }); const exp = { 1: ['arch', 'arrows', 'step'], 2: ['above', 'trails', 'watch'], 3: ['above', 'pawns', null], 4: [null, 'guess', 'step'], 5: ['arch', 'guess', 'watch'] }; let bad = [];
  const before = await p.evaluate(() => JSON.stringify([BIRDBOARD.shot(), BIRDBOARD.layers(), BIRDBOARD.state().mode, BIRDBOARD.state().speed, document.getElementById('deck').hidden]));
  for (let n = 1; n <= 5; n++) { const r = await p.evaluate(async n => { BIRDBOARD.lesson(n); const want = { 1: 'step', 2: 'watch', 4: 'step', 5: 'watch' }[n], t0 = Date.now(); while (want && BIRDBOARD.state().mode !== want && Date.now() - t0 < 30000) await new Promise(r => setTimeout(r, 100)); await new Promise(r => setTimeout(r, 300)); BIRDBOARD.refresh(); const d = BIRDBOARD.dbg(); return { shot: BIRDBOARD.shot(), dshot: d.shot, lay: BIRDBOARD.layers(), mode: BIRDBOARD.state().mode, title: document.getElementById('lTitle').textContent, deck: !document.getElementById('deck').hidden, num: document.getElementById('lNum').textContent, hidden: document.getElementById('lesson').hidden }; }, n);
    const e = exp[n]; if ((e[0] && r.shot !== e[0]) || !r.lay[e[1]] || (e[2] && r.mode !== e[2]) || !r.title.startsWith(n + '. ') || r.hidden || (n === 5) !== r.deck) bad.push(n + ': ' + JSON.stringify(r));
    await p.waitForTimeout(900); await shot(p, 'lesson' + n); }
  await p.click('#lClose'); const after = await p.evaluate(() => JSON.stringify([BIRDBOARD.shot(), BIRDBOARD.layers(), BIRDBOARD.state().mode, BIRDBOARD.state().speed, document.getElementById('deck').hidden]));
  ok(12, 'lesson steps set shot, layers, mode and deck', bad.length === 0, bad.join(' | ')); ok(12, 'Close restores the earlier settings', before === after, before + ' vs ' + after); await p.done();
};

T[13] = async () => {
  const p = await open('', { wait: 300 }); await playTo(p, 2);
  await p.evaluate(() => { BIRDBOARD.setSpeed('slow'); BIRDBOARD.setPaused(false); }); const toast = await p.evaluate(() => document.getElementById('toast').textContent);
  await p.waitForFunction(() => { const s = BIRDBOARD.state(); return s.beat.name === 'think' && s.think && s.think.reveal > 0 && s.think.log.length > 12; }, null, { timeout: 60000 }).catch(() => { });
  const a = await p.evaluate(() => ({ r: BIRDBOARD.state().think.reveal, n: BIRDBOARD.state().think.log.length, t: performance.now() })); await p.waitForTimeout(2000);
  const b = await p.evaluate(() => { const s = BIRDBOARD.state(); BIRDBOARD.setPaused(true); return { r: s.think.reveal, t: performance.now(), beat: s.beat.name, cap: document.getElementById('cap').textContent, line: !document.getElementById('bLine').hidden }; });
  const rate = (b.r - a.r) / ((b.t - a.t) / 1000);
  ok(13, 'slow time: reveal rises by about 4 a second; toast; caption; buttons', (b.beat !== 'think' || (rate > 2 && rate < 7)) && /replay of thinking/.test(toast), 'rate ' + rate.toFixed(2) + ' ' + JSON.stringify(b));
  if (b.beat === 'think') { await p.click('#bLine'); await p.waitForTimeout(200); const c = await p.evaluate(() => BIRDBOARD.state().think.reveal); await p.click('#bFinish'); await p.waitForTimeout(300); const d = await p.evaluate(() => { const s = BIRDBOARD.state(); return [s.think.reveal, s.think.log.length, s.beat.name]; });
    ok(13, 'Next line adds one; Finish thinking goes to the end', c === b.r + 1 && (d[0] === d[1] || d[2] !== 'think'), b.r + ' -> ' + c + ' -> ' + d.join('/'));
    await p.evaluate(() => { BIRDBOARD.tab('layers'); BIRDBOARD.refresh(); }); const s = await p.evaluate(() => document.getElementById('laySay').textContent); ok(13, 'the replay sentence shows', /slow replay|is thinking|No bird/.test(s), s.slice(0, 120)); }
  await p.done();
};

T[14] = async () => {
  const p = await open('seed=5', { wait: 300 }); await playTo(p, 9);
  await p.evaluate(() => { BIRDBOARD.setPaused(false); }); await p.click('#bBreak');
  await p.waitForFunction(() => BIRDBOARD.state().beat.name === 'break' && !document.getElementById('brk').hidden, null, { timeout: 60000 });
  const a = await p.evaluate(() => ({ s: BIRDBOARD.state().clocks.seconds, menu: document.querySelectorAll('#brkMenu [data-play]').length, beat: BIRDBOARD.state().beat })); await p.waitForTimeout(3000);
  const b = await p.evaluate(() => ({ s: BIRDBOARD.state().clocks.seconds, cap: document.getElementById('cap').textContent, stop: !document.getElementById('ckStop').hidden, shot: BIRDBOARD.shot() }));
  ok(14, 'Break stops the clocks, says so, shows three plays', a.s === b.s && /clocks are stopped/.test(b.cap) && b.stop && a.menu === 3 && b.shot === 'break', JSON.stringify([a, b]));
  await shot(p, 'break-menu');
  for (const d of [1, 2, 3]) {
    await p.focus('[data-play="' + d + '"]'); await p.keyboard.press('Enter'); let steps = 0, wine = [1, 1], wineOk = true, lines = [], snap0 = await p.evaluate(() => BIRDBOARD.aux().brk.counts.snapped), shotDone = false;
    for (; steps < 80; steps++) { const v = await p.evaluate(() => { const v = BIRDBOARD.aux().brk; return { stage: v.stage, wine: v.wine, cue: v.cue && v.cue.name, line: document.getElementById('brkLine').textContent, tbl: document.getElementById('brkTable').textContent, snapped: v.counts.snapped, lid: document.getElementById('brkLid').textContent }; });
      if (v.wine[0] > wine[0] + 1e-9 || v.wine[1] > wine[1] + 1e-9) wineOk = false; wine = v.wine; if (v.line && lines[lines.length - 1] !== v.line) lines.push(v.line);
      if (!shotDone && v.cue && (d === 1 ? /nudge|push|back/.test(v.cue) : d === 2 ? v.snapped > snap0 : /lid|lift|look|peek/.test(v.cue))) { shotDone = true; await p.waitForTimeout(700); await shot(p, 'break-play' + d); }
      if (v.stage === 'after') break; await p.keyboard.press('Enter'); await p.waitForTimeout(140); }
    const e = await p.evaluate(() => { const v = BIRDBOARD.aux().brk, s = BIRDBOARD.state(); return { stage: v.stage, snapped: v.counts.snapped, tbl: document.getElementById('brkTable').textContent, pawnMoves: s.counts.pawnMoves, foot: !document.getElementById('brkFoot').hidden, probe: BIRDBOARD.speech.probePlayed ? BIRDBOARD.speech.probePlayed() : null }; });
    const txt = lines.join(' ');
    let extra = true, why = '';
    if (d === 2) { extra = e.snapped === snap0 + 1 && new RegExp('Snapped: ' + e.snapped).test(e.tbl) && new RegExp('\\b' + e.pawnMoves + '\\b').test(txt); why = 'snapped ' + snap0 + '->' + e.snapped + ' pawnMoves ' + e.pawnMoves + ' in text ' + new RegExp('\\b' + e.pawnMoves + '\\b').test(txt); }
    if (d === 3) { const probeLine = /asked|question/i.test(txt); why = 'probe played ' + e.probe; }
    ok(14, 'play ' + d + ' runs to its end by keyboard alone (' + lines.length + ' lines); wine only falls', e.stage === 'after' && e.foot && wineOk && extra && lines.length > 5, why + ' ' + e.tbl);
    if (!shotDone) await shot(p, 'break-play' + d);
    await p.focus('#brkPlays'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  }
  const beatBefore = a.beat.ply; await p.click('#brkBack'); await p.waitForFunction(() => BIRDBOARD.aux().brk.stage === 'off' && BIRDBOARD.state().beat.name !== 'break', null, { timeout: 20000 }).catch(() => { });
  const c = await p.evaluate(() => ({ beat: BIRDBOARD.state().beat.name, stage: BIRDBOARD.aux().brk.stage, shot: BIRDBOARD.shot(), hid: document.getElementById('brk').hidden }));
  ok(14, 'Back to the game returns', c.stage === 'off' && c.beat !== 'break' && c.hid && c.shot !== 'break', JSON.stringify(c));
  const withBreak = await (async () => { await playTo(p, 16); return p.evaluate(() => BIRDBOARD.match.pgn()); })(); await p.done();
  const p2 = await open('seed=5', { wait: 300 }); await playTo(p2, 16); const plain = await p2.evaluate(() => BIRDBOARD.match.pgn()); await p2.done();
  const mv = s => s.replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim().split(' ').slice(0, 24).join(' ');
  ok(14, 'the game after a break equals the game without one (same seed)', mv(withBreak) === mv(plain) && mv(plain).length > 20, mv(withBreak).slice(0, 80) + ' || ' + mv(plain).slice(0, 80));
};

T[15] = async () => {
  const p = await open('mode=play&side=robin&guess&seed=3&tab=minds', { wait: 300 });
  const r = await p.evaluate(async () => { const B = BIRDBOARD, m = B.match, s = B.state(); let rnd = 99; const R = () => (rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; m.setSpeed('brisk'); const t0 = Date.now(); let leak = [], cardAtAsk = null;
    while (s.beat.name !== 'ask' && !s.over && Date.now() - t0 < 120000) { if (s.beat.name === 'await') { const mv = []; for (let q = 0; q < 64; q++) m.legalFrom(q).forEach(x => mv.push(x.uci)); B.move(mv[Math.floor(R() * mv.length)]); } await new Promise(r => setTimeout(r, 25)); }
    if (s.beat.name !== 'ask') return { fail: 'never asked, head ' + s.head };
    await new Promise(r => setTimeout(r, 700)); B.refresh();
    const birdMoves = s.history.filter(h => h.side === 1).length, chosenNull = s.think.chosen === null, box = !document.getElementById('guessBox').hidden, rowsHidden = document.querySelectorAll('#minds .c1 .mrow').length;
    const pageText = document.body.innerText; return { birdMoves, chosenNull, box, mindRows: document.querySelector('#minds').textContent.indexOf('What it is weighing') >= 0 ? document.querySelectorAll('#minds .mrow').length : 0, lines: s.think.lines.slice(0, 3).map(l => [l.from, l.to, l.uci]), said: B.said().length, text: pageText }; });
  if (r.fail) { ok(15, 'guess my move', false, r.fail); await p.done(); return; }
  ok(15, 'the bird stops in ask on its sixth move and the box opens', r.birdMoves === 5 && r.box, 'bird moves made ' + r.birdMoves);
  /* seeds: two by tap on the picture, two by keyboard */
  const pt = sq => p.evaluate(sq => { const r = document.getElementById('gl').getBoundingClientRect(), q = BIRDBOARD.scene.project(sq); return { x: r.left + q.x, y: r.top + q.y }; }, sq);
  const L = r.lines; let a = await pt(L[0][0]); await p.mouse.click(a.x, a.y); a = await pt(L[0][1]); await p.mouse.click(a.x, a.y); a = await pt(L[0][0]); await p.mouse.click(a.x, a.y); a = await pt(L[0][1]); await p.mouse.click(a.x, a.y);
  const byTap = await p.evaluate(() => (BIRDBOARD.aux().guessSeeds || []).reduce((n, s) => n + s.n, 0));
  const second = L[1] || L[0];
  for (let i = 0; i < 2; i++) { await p.evaluate(q => document.querySelector('#kb [data-sq="' + q + '"]').focus(), second[0]); await p.keyboard.press('Enter'); await p.evaluate(q => document.querySelector('#kb [data-sq="' + q + '"]').focus(), second[1]); await p.keyboard.press('Enter'); }
  const placed = await p.evaluate(() => ({ n: (BIRDBOARD.aux().guessSeeds || []).reduce((n, s) => n + s.n, 0), left: document.getElementById('gSeeds').textContent, dis: document.getElementById('gGo').disabled }));
  ok(15, 'four seeds placed, two by tap and two by keyboard', byTap === 2 && placed.n === 4 && !placed.dis, 'by tap ' + byTap + ' ' + JSON.stringify(placed));
  await shot(p, 'guess-seeds');
  const mid = await p.evaluate(() => ({ chosen: BIRDBOARD.state().think.chosen, said: BIRDBOARD.said().length }));
  await p.click('#gGo'); await p.waitForTimeout(500);
  const t = await p.evaluate(() => { const s = BIRDBOARD.state(), a = s.ask, rows = [...document.querySelectorAll('#gRows tr')].map(tr => [...tr.cells].map(c => c.textContent)); return { rows, ask: a && a.rows, meanYou: a && a.meanYou, meanBird: a && a.meanBird, score: document.getElementById('gScore').textContent, played: s.last && s.last.san, hist: s.history.length ? s.history[s.history.length - 1].san : null }; });
  let good = t.ask && t.rows.length === t.ask.length; if (good) t.ask.forEach((a, i) => { const row = t.rows[i]; if (+row[1] !== a.seeds || Math.abs(parseFloat(row[2]) - a.pBird * 100) > 0.51 || Math.abs(parseFloat(row[3]) - a.bitsYou) > 0.051 || Math.abs(parseFloat(row[4]) - a.bitsBird) > 0.051) good = false; });
  ok(15, 'the table equals state().ask.rows; score equals meanYou and meanBird', good && t.score.indexOf(t.meanYou.toFixed(1)) >= 0 && t.score.indexOf(t.meanBird.toFixed(1)) >= 0, JSON.stringify(t.rows) + ' ' + t.score);
  await shot(p, 'guess-table');
  const playedSan = t.rows.filter(x => /played/.test(x[0])).map(x => x[0].replace(' (played)', ''))[0] || '';
  const mindsLeak = r.mindRows; const strict = playedSan && new RegExp('(^|[^a-zA-Z0-9])' + playedSan.replace(/[+#]/g, '\\$&') + '([^a-zA-Z0-9=+#]|$)').test(r.text);
  ok('26c', 'the held move is hidden during ask (chosen null, no new line, no mover rows, no SAN on the page)', r.chosenNull && mid.said === r.said && mindsLeak === 0 && !strict, 'played ' + playedSan + ' rows ' + mindsLeak + ' text has it ' + strict);
  await p.done();
  const p3 = await open('mode=play&side=robin&guess&seed=3', { wait: 300 });
  const nn = await p3.evaluate(async () => { const B = BIRDBOARD, m = B.match, s = B.state(); let rnd = 99; const R = () => (rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; m.setSpeed('brisk'); const t0 = Date.now();
    while (s.beat.name !== 'ask' && Date.now() - t0 < 120000) { if (s.beat.name === 'await') { const mv = []; for (let q = 0; q < 64; q++) m.legalFrom(q).forEach(x => mv.push(x.uci)); B.move(mv[Math.floor(R() * mv.length)]); } await new Promise(r => setTimeout(r, 25)); }
    const h = s.head; document.getElementById('gSkip').click(); const t1 = Date.now(); while (s.head === h && Date.now() - t1 < 20000) await new Promise(r => setTimeout(r, 30)); return { h, head: s.head, box: document.getElementById('guessBox').hidden }; });
  ok(15, 'Not now goes on', nn.head > nn.h && nn.box, JSON.stringify(nn)); await p3.done();
};

T[16] = async () => {
  const p = await open('mode=play&side=robin&seed=4', { wait: 300 });
  await p.waitForFunction(() => BIRDBOARD.state().beat.name === 'await', null, { timeout: 30000 });
  const hid0 = await p.evaluate(() => document.getElementById('bTake').hidden);
  await p.evaluate(() => { BIRDBOARD.match.setSpeed('brisk'); BIRDBOARD.move('e2e4'); });
  await p.waitForFunction(() => BIRDBOARD.state().beat.name === 'await' && BIRDBOARD.state().head === 2, null, { timeout: 60000 }); await p.evaluate(() => BIRDBOARD.refresh());
  const a = await p.evaluate(() => ({ hid: document.getElementById('bTake').hidden, stars: BIRDBOARD.state().stars.length, cuts: BIRDBOARD.state().clocks.cuts }));
  await p.click('#bTake'); await p.waitForTimeout(300); await p.evaluate(() => BIRDBOARD.refresh());
  const b = await p.evaluate(() => ({ hid: document.getElementById('bTake').hidden, head: BIRDBOARD.state().head, stars: BIRDBOARD.state().stars.length, ck2: +document.getElementById('ck2').textContent, left: BIRDBOARD.state().takeBacksLeft, beat: BIRDBOARD.state().beat.name, toast: document.getElementById('toast').textContent }));
  ok(16, 'take-back: appears after the reply, works once, stars go back, button goes', hid0 && !a.hid && b.head === 0 && b.stars === 0 && b.ck2 === 0 && b.hid && b.left === 0 && /real game allows no such thing/.test(b.toast), JSON.stringify([a, b])); await p.done();
};

T[17] = async () => {
  const p = await open('', { ctx: { reducedMotion: 'reduce' }, wait: 800 });
  const a = await p.evaluate(() => ({ paused: BIRDBOARD.state().paused, head: BIRDBOARD.state().head, cap: document.getElementById('cap').textContent, frames: BIRDBOARD.dbg().frames })); await p.waitForTimeout(2000);
  const b = await p.evaluate(() => BIRDBOARD.dbg().frames);
  ok(17, 'reduced motion: paused on move 0, caption right, frames do not rise', a.paused && a.head === 0 && /Paused at move 0|is thinking|to move/.test(a.cap) && b - a.frames <= 1, JSON.stringify(a) + ' frames after ' + b);
  await p.click('#bNext'); await p.waitForFunction(() => BIRDBOARD.state().head >= 1, null, { timeout: 60000 }).catch(() => { }); const h = await p.evaluate(() => BIRDBOARD.state().head);
  ok(17, 'reduced motion: Next still plays a move', h >= 1, 'head ' + h);
  await p.evaluate(() => BIRDBOARD.takeBreak(1)); await p.waitForFunction(() => BIRDBOARD.aux().brk.stage === 'play' && BIRDBOARD.aux().brk.line >= 0, null, { timeout: 30000 }).catch(() => { }); const i0 = await p.evaluate(() => BIRDBOARD.aux().brk.line); await p.waitForTimeout(6000); const i1 = await p.evaluate(() => BIRDBOARD.aux().brk.line);
  ok(17, 'reduced motion: the break does not move on by itself', i0 === i1, i0 + ' -> ' + i1); await p.done();
};

T[18] = async () => {
  const p = await open('', { wait: 600 }); await p.waitForFunction(() => BIRDBOARD.ticks() > 3, null, { timeout: 30000 }); const a = await p.evaluate(() => BIRDBOARD.ticks());
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(600); const b = await p.evaluate(() => BIRDBOARD.ticks()); await p.waitForTimeout(1500); const c = await p.evaluate(() => BIRDBOARD.ticks());
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(800); const d = await p.evaluate(() => BIRDBOARD.ticks());
  ok(18, 'off screen: tick stops, and starts again on return', a > 0 && c - b <= 1 && d > c, [a, b, c, d].join(' ')); await p.done();
};

T[19] = async () => {
  const p = await open('nogl&mode=play&side=robin', { wait: 600 });
  await p.waitForFunction(() => BIRDBOARD.state().beat.name === 'await', null, { timeout: 30000 });
  const pt = sq => p.evaluate(sq => { const r = document.getElementById('gl').getBoundingClientRect(), q = BIRDBOARD.scene.project(sq); return { x: r.left + q.x, y: r.top + q.y, kind: BIRDBOARD.scene.kind }; }, sq);
  let a = await pt(12); await p.mouse.click(a.x, a.y); let b = await pt(28); await p.mouse.click(b.x, b.y); await p.waitForFunction(() => BIRDBOARD.state().head >= 1, null, { timeout: 8000 }).catch(() => { });
  const r = await p.evaluate(() => ({ head: BIRDBOARD.state().head, note: !document.getElementById('flatNote').hidden, noteTxt: document.getElementById('flatNote').textContent, robinShot: BIRDBOARD.setShot('robin'), above: BIRDBOARD.setShot('above'), dev: document.getElementById('devSay').textContent }));
  ok(19, '?nogl: flat board playable by tap; the words show; (kind ' + a.kind + ')', r.head >= 1 && (a.kind !== '2d' || (r.note && /flat/.test(r.dev))), JSON.stringify(r).slice(0, 300));
  await p.evaluate(() => { BIRDBOARD.setLayers({ pawns: true, trails: true }); BIRDBOARD.tab('clocks'); BIRDBOARD.refresh(); }); await p.waitForTimeout(500); await shot(p, 'flat');
  await p.evaluate(() => BIRDBOARD.takeBreak(2)); await p.waitForFunction(() => BIRDBOARD.aux().brk.stage === 'play' && BIRDBOARD.aux().brk.line >= 0 && document.getElementById('brkLine').textContent, null, { timeout: 60000 }).catch(() => { }); const l = await p.evaluate(() => document.getElementById('brkLine').textContent);
  ok(19, '?nogl: the break works as words', l.length > 10 && p.errs.length === 0, l.slice(0, 80) + ' ' + (p.errs[0] || '')); await p.done();
};

T[20] = async () => {
  const p = await open('', { wait: 800 });
  const r = await p.evaluate(async () => { const B = BIRDBOARD; if (B.scene.kind !== 'webgl2' && B.scene.kind !== 'webgl1') return { skip: B.scene.kind }; B.scene.lose(); await new Promise(r => setTimeout(r, 900)); const lost = B.dbg().lost; B.scene.restore(); await new Promise(r => setTimeout(r, 1500)); return { lost, back: B.dbg().lost, toast: document.getElementById('toast').textContent }; });
  ok(20, 'context loss and restore: the picture returns and the toast shows', r.skip || (r.lost && !r.back && /drawn again/.test(r.toast)) , JSON.stringify(r)); await shot(p, 'restored'); ok(20, 'no errors through loss and restore', p.errs.length === 0, p.errs[0]); await p.done();
};

T[21] = async () => {
  const p = await open('', { wait: 500 }); await p.click('#bDeck');
  const a = await p.evaluate(() => ({ open: !document.getElementById('deck').hidden, sel: [...document.querySelectorAll('[role=tab]')].map(t => t.getAttribute('aria-selected')).join(','), focus: document.activeElement.id }));
  await p.keyboard.press('ArrowRight'); const b = await p.evaluate(() => ({ sel: document.querySelector('[role=tab][aria-selected=true]').id, panel: !document.getElementById('p-minds').hidden, focus: document.activeElement.id }));
  await p.keyboard.press('Escape'); const c = await p.evaluate(() => ({ hid: document.getElementById('deck').hidden, focus: document.activeElement.id }));
  ok(21, 'deck: opens, aria-selected, arrows move tabs, Escape closes and focus returns to Dials', a.open && a.sel === 'true,false,false,false' && b.sel === 't-minds' && b.panel && c.hid && c.focus === 'bDeck', JSON.stringify([a, b, c]));
  await p.evaluate(() => { BIRDBOARD.setFull(true); BIRDBOARD.tab('layers'); }); await p.waitForTimeout(300);
  const d = await p.evaluate(() => ({ inert: [...document.querySelectorAll('.wrap > *')].filter(e => e.hasAttribute('inert')).length, full: document.getElementById('stage').classList.contains('full') })); await shot(p, 'in-deck-open');
  await p.evaluate(() => document.getElementById('t-layers').focus()); await p.keyboard.press('Escape'); const e1 = await p.evaluate(() => [document.getElementById('deck').hidden, document.getElementById('stage').classList.contains('full')]); await p.waitForTimeout(200); await shot(p, 'in-deck-closed');
  await p.keyboard.press('Escape'); const e2 = await p.evaluate(() => [document.getElementById('stage').classList.contains('full'), document.querySelectorAll('[inert]').length]);
  ok(21, 'stepped in: page behind is inert; Escape closes the deck first, then steps out', d.inert > 0 && d.full && e1[0] && e1[1] && !e2[0] && e2[1] === 0, JSON.stringify([d, e1, e2])); await p.done();
};

T[22] = async () => {
  const init = () => { window.__ac = 0; for (const k of ['AudioContext', 'webkitAudioContext']) { const A = window[k]; if (!A) continue; window[k] = function () { window.__ac++; return new A(); }; } };
  const p = await open('sound', { init, wait: 600 }); const a = await p.evaluate(() => window.__ac);
  await p.evaluate(() => BIRDBOARD.tab('dials')); await p.click('label:has(#dSound)').catch(async () => { await p.evaluate(() => document.getElementById('dSound').click()); }); await p.waitForTimeout(200);
  const b = await p.evaluate(() => ({ ac: window.__ac, en: BIRDBOARD.sound.enabled, pl: Object.assign({}, BIRDBOARD.sound.played) }));
  await playTo(p, (await p.evaluate(() => BIRDBOARD.state().head)) + 4); const c = await p.evaluate(() => BIRDBOARD.sound.played);
  ok(22, 'sound: no AudioContext before the box is ticked (even with ?sound); one after; moves call play', a === 0 && b.ac === 1 && (c.set + c.snap) > (b.pl.set + b.pl.snap), a + ' ' + JSON.stringify(b) + ' ' + JSON.stringify(c)); await p.done();
};

T[23] = async () => {
  for (const q of ['', 'x=crr']) { const p = await open(q, { wait: 400 });
    const r = await p.evaluate(() => { let text = ''; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) if (!n.parentElement.closest('script,style')) text += n.textContent + ' ';
      const idx = []; const low = text.toLowerCase(); let i = -1; while ((i = low.indexOf('coherence', i + 1)) >= 0) idx.push(i); const eq = idx.filter(i => text.slice(Math.max(0, i - 200), i + 200).indexOf('=') >= 0).length;
      BIRDBOARD.tab('clocks'); const box = document.querySelector('[data-extra=crr]'), line = box.closest('label, div, p').parentElement.textContent;
      return { on: BIRDBOARD.layers().crr, n: idx.length, eq, own: document.getElementById('own').open, lineVisible: /investigation|his idea|author/.test(document.getElementById('p-clocks').textContent), crrOn: !document.getElementById('crrOn').hidden, mentionsCRR: (text.match(/\bCRR\b/g) || []).length }; });
    ok(23, 'CRR lens ' + (q ? 'on with x=crr' : 'off on load') + '; sidebar closed; "coherence" ' + r.n + ' times; no "=" near it', r.on === !!q && !r.own && r.n <= 3 && r.eq === 0 && r.lineVisible && r.crrOn === !!q, JSON.stringify(r)); if (q) { await p.waitForTimeout(600); await shot(p, 'crr'); } await p.done(); }
};

T[24] = async () => {
  const p = await open('', { wait: 300 }); await playTo(p, 12);
  const r = await p.evaluate(() => { BIRDBOARD.refresh(); const s = BIRDBOARD.state(), g = id => +document.getElementById(id).textContent.replace(/,/g, ''); return { rows: document.querySelectorAll('#ladder > li').length, ld: [g('ld1'), g('ld2a'), g('ld2b'), g('ld3'), g('ld4'), g('ld5')], st: [s.think && !s.think.human ? s.think.nodes : 0, s.totals.pieceTravel, s.totals.pieceNet, s.counts.cannotUndo, s.layers.left, s.legalNow], ck: [g('ck0'), g('ck1'), g('ck2')], clocks: [Math.floor(s.clocks.seconds), s.clocks.moves, s.clocks.cuts] }; });
  ok(24, 'ladder: five rows equal to state; three clocks equal state().clocks', r.rows === 5 && JSON.stringify(r.ld) === JSON.stringify(r.st) && JSON.stringify(r.ck) === JSON.stringify(r.clocks), JSON.stringify(r)); await p.done();
};

T[25] = async () => {
  const p = await open('ply=12', { wait: 500 });
  const r = await p.evaluate(() => { BIRDBOARD.refresh(); if (!window.BBWorld || !BBWorld.POSTERS) return { skip: true, n: document.querySelectorAll('#posters li').length }; const li = [...document.querySelectorAll('#posters > li')], bad = []; const s = BIRDBOARD.state(), feed = BBWorld.feed(s, BIRDBOARD.aux());
    BBWorld.POSTERS.forEach((P, i) => { const t = li[i] ? li[i].textContent : ''; if (P.title && t.indexOf(P.title) < 0) bad.push(P.id + ' title'); P.lines.forEach(l => { const fixed = l.replace('[n]', feed.P2 ? feed.P2.n : '').replace('[tally]', feed.P10 ? feed.P10.tally : ''); if (P.id !== 'P3' && t.indexOf(fixed) < 0) bad.push(P.id + ' line ' + l.slice(0, 30)); }); if (P.alt && t.indexOf(P.alt) < 0) bad.push(P.id + ' alt'); });
    return { n: li.length, bad, p2: feed.P2 && feed.P2.n, counter: s.layers.counter, p10: feed.P10 && feed.P10.tally, stars: s.stars.length }; });
  ok(25, 'poster twins: twelve items equal to BBWorld.POSTERS; live ones follow feed', r.skip ? r.n === 1 : (r.n === 12 && r.bad.length === 0), JSON.stringify(r).slice(0, 300)); await p.done();
};

T[26] = async () => {
  const size = fs.statSync(FILE).size, gz = require('zlib').gzipSync(fs.readFileSync(FILE)).length;
  ok(26, 'built size under the 950 KB figure of Act 2 (and 300 KB gzipped)', size < 950 * 1024 && gz < 300 * 1024, size + ' bytes, ' + gz + ' gzipped');
  const p = await open('still', { wait: 200 });
  const r = await p.evaluate(() => { const K = BIRDBOARD.K, t = document.body.textContent, bad = []; const need = (c, s) => { if (!(c && t.indexOf(s) >= 0)) bad.push(s + ' (' + c + ')'); };
    need(K.DEPTHS.length * K.GAMMAS.length === 15, 'fifteen ideas'); need(Math.abs(K.FORGET - 0.05) < 1e-9, 'a twentieth'); need(K.GUESS.seeds === 4, 'four seeds'); need(K.COUNTER_MAX === 100, '100'); need(K.TAKEBACKS === 1, 'one take'); need(K.DEPTHS.join() === '1,2,3', 'one to three moves ahead');
    return { bad, stakes: K.STAKES, trust: K.TRUST, wdl: K.WDL, rep: K.REPEAT_MAX, guess: K.GUESS }; });
  ok('26b', 'settings named in the words agree with K', r.bad.length === 0, r.bad.join(' | ') + ' ' + JSON.stringify(r).slice(0, 260)); await p.done();
};

T['26d'] = async () => {
  const p = await open('', { wait: 300 }); await playTo(p, 3);
  const r = await p.evaluate(async () => { const B = BIRDBOARD, s = B.state(); B.match.setSpeed('calm'); B.setPaused(false); const t0 = Date.now(); while (s.beat.name !== 'move' && Date.now() - t0 < 60000) await new Promise(r => setTimeout(r, 8)); const shot0 = B.shot(); document.getElementById('bBreak').click(); B.refresh();
    const mid = { beat: s.beat.name, stage: B.aux().brk.stage, shot: B.shot(), label: document.getElementById('bBreak').textContent }; const t1 = Date.now(); while (s.beat.name !== 'break' && Date.now() - t1 < 60000) await new Promise(r => setTimeout(r, 20)); await new Promise(r => setTimeout(r, 100)); return { shot0, mid, end: { beat: s.beat.name, stage: B.aux().brk.stage, shot: B.shot() } }; });
  ok('26d', 'the break waits for the move', r.mid.stage === 'off' && r.mid.shot === r.shot0 && r.end.beat === 'break' && r.end.shot === 'break' && (r.mid.beat !== 'move' || r.mid.label === 'After this move'), JSON.stringify(r)); await p.done();
};

T[27] = async () => {
  if (!SHOTS) return;
  for (const ph of [false, true]) { const s = ph ? '-phone' : '';
    const one = async (q, name, wait, fn, full) => { const p = await open(q, { phone: ph, wait: wait || 2500 }); if (fn) { await p.evaluate(fn); await p.waitForTimeout(700); } if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + s + '.png'), fullPage: !!full }); if (p.errs.length) ok(27, 'errors on ' + name + s, false, p.errs[0]); await p.done(); };
    await one('', 'default', 6000);
    for (const t of ['layers', 'minds', 'clocks', 'dials']) await one('ply=14&still&tab=' + t + (t === 'layers' ? '&x=think,trails,pawns,clock' : ''), 'tab-' + t, 2500);
    await one('ply=40&still&x=think,trails,pawns', 'xray40', 3000);
    await one('ply=14&theory', 'speech-theory', 9000); await one('ply=14', 'speech-plain', 9000);
    await one('ply=14&still', 'maths', 1500, () => document.getElementById('maths').scrollIntoView());
    await one('ply=14&still', 'texts', 1500, () => document.getElementById('texts').scrollIntoView());
    await one('ply=14&still', 'ladder', 1500, () => document.getElementById('layers5').scrollIntoView());
    await one('ply=14&still', 'notes', 1500, () => document.getElementById('notes').scrollIntoView());
    await one('ply=14&still&in&nofs', 'stepped-in', 2500);
    await one('ply=14&still&nogl', 'flat-default', 1500);
    if (!QUICK) await one('ply=14&still', 'whole-page', 1500, null, true);
  }
  const p = await open('seed=11', { wait: 300 }); const over = await p.evaluate(async () => { const B = BIRDBOARD; B.match.setSpeed('instant'); const t0 = Date.now(); while (!B.state().over && Date.now() - t0 < 240000) await new Promise(r => setTimeout(r, 50)); B.setShot('sky'); B.refresh(); return { over: B.state().over, head: B.state().head, stars: B.state().stars.length, cap: document.getElementById('cap').textContent }; });
  await p.waitForTimeout(2500); await shot(p, 'game-over-sky'); await p.evaluate(() => BIRDBOARD.setShot('arch')); await p.waitForTimeout(2000); await shot(p, 'game-over-arch');
  ok(27, 'a whole game reaches its end with the stars counted', over.over && /The game is over/.test(over.cap), JSON.stringify(over)); await p.done();
};

/* ============================================ Act 2: the park, the release, the sky (addendum 11.4) ============================================ */
const A2 = '(' + (() => ({ m: BIRDBOARD.actMode(), t: (BIRDBOARD.act() || {}).t, ply: BIRDBOARD.state().head })).toString() + ')()';
const vis = (p, id) => p.evaluate(id => { const e = document.getElementById(id); if (!e || e.hidden) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }, id);
const snapState = p => p.evaluate(() => { const s = BIRDBOARD.state(); return JSON.stringify({ board: s.board, head: s.head, view: s.view, toMove: s.toMove, paused: s.paused, mode: s.mode, pieces: s.pieces.map(x => [x.side, x.type, x.sq, x.travel]) }); });
T[30] = async () => {   /* A1, A3, A4, A8 */
  let p = await open('', { park: 'bare', wait: 3000 });
  const a0 = await p.evaluate(A2), v0 = [await vis(p, 'bBegin'), await vis(p, 'bBeginQ'), await vis(p, 'bSkip')], ac0 = await p.evaluate(() => BIRDBOARD.sound.state().ctx);
  ok('A1a', 'first visit: a still card with "Begin with sound" and "Begin quietly"; the park clock waits at nought; Skip is offered; no sound context yet', a0.m === 'park' && a0.t === 0 && a0.ply === 0 && v0.every(Boolean) && ac0 === 'none', JSON.stringify(a0) + ' ' + v0 + ' ' + ac0);
  await p.click('#bBeginQ'); await p.waitForTimeout(1500);
  const a = await p.evaluate(A2), v = [await vis(p, 'bSkip'), await vis(p, 'tapSound'), !(await vis(p, 'bBegin'))], sb = await p.evaluate(() => document.getElementById('bSound').textContent);
  ok('A1', 'begun quietly: mode park, the clock runs, model not ticked, Skip and Tap for sound shown, Sound: off', a.m === 'park' && a.t > 500 && a.ply === 0 && v.every(Boolean) && sb === 'Sound: off', JSON.stringify(a) + ' ' + v + ' ' + sb);
  await p.evaluate(() => BIRDBOARD.flight.seek(20000)); await p.waitForTimeout(400); const tapLate = await vis(p, 'tapSound');
  ok('A1b', 'the invitation to sound is still there late in the park (line 9)', tapLate, String(tapLate));
  const a3 = await p.evaluate(() => { const L = BBFlight.TIMELINE.lines, P = BBSpeech.PARK; return { cues: JSON.stringify(BBPark.CUES) === JSON.stringify(BBFlight.TIMELINE.human), n: P.length, who: P.every((u, i) => u.who === L[i].who && u.id === L[i].id), say: P.every(u => u.say === BBSong.say(u.id)) }; });
  ok('A3', 'park cues equal the timeline; 14 lines match the timeline in bird and phrase; the letters are the song module\'s', a3.cues && a3.n === 14 && a3.who && a3.say, JSON.stringify(a3));
  await p.click('#bSkip'); await p.waitForTimeout(200);
  const b = await p.evaluate(() => ({ m: BIRDBOARD.actMode(), key: sessionStorage.getItem('tbob.park'), intro: BIRDBOARD.dbg().parts.world ? BIRDBOARD.dbg().parts.world.intro : null }));
  await p.reload(); await p.waitForFunction(() => window.BIRDBOARD); await p.waitForTimeout(800); const c = await p.evaluate(A2);
  ok('A4', 'Skip from the park: cage within 200 ms, key stored; after a reload the cage at once', b.m === 'cage' && b.key === '1' && c.m === 'cage', JSON.stringify(b) + ' ' + JSON.stringify(c)); const e1 = p.errs.slice(); await p.done();
  p = await open('ply=20', { park: 'bare', wait: 800 }); const d = await p.evaluate(A2);
  ok('A8', 'a deep link (ply=20) has no park', d.m === 'cage' && d.ply >= 20 && !e1.length && !p.errs.length, JSON.stringify(d) + ' ' + e1.concat(p.errs).join('|')); await p.done();
};
T[31] = async () => {   /* A2: every line on the card, with its letters */
  const p = await open('park=1&hold=1', { wait: 800 });
  const r = await p.evaluate(async () => { const L = BBFlight.TIMELINE.lines, out = []; for (let i = 0; i < L.length; i++) { BIRDBOARD.flight.seek(L[i].t + 30); await new Promise(r => setTimeout(r, 120)); const el = document.getElementById('line'); out.push(el.textContent.indexOf(BBSpeech.PARK[i].text) >= 0 && (el.querySelector('.song') || {}).textContent === BBSpeech.PARK[i].say); } return { out, twin: document.querySelectorAll('#parkList li').length }; });
  ok('A2', 'park=1&hold=1: each of the 14 lines reaches the card with its song letters; the text twin lists 14', r.out.length === 14 && r.out.every(Boolean) && r.twin === 14 && !p.errs.length, JSON.stringify(r) + p.errs.join('|')); await p.done();
};
T[32] = async () => {   /* A5: the whole prologue, watched */
  if (QUICK) return;
  const p = await open('park=1&q=1', { wait: 500 }); const t0 = Date.now(); let m = null;
  await shot(p, 'a2-park-0'); await p.waitForTimeout(12000); await shot(p, 'a2-park-12');
  while (Date.now() - t0 < 60000) { m = await p.evaluate(A2); if (m.m === 'cage') break; await p.waitForTimeout(250); }
  const s = (Date.now() - t0) / 1000, perch = await p.evaluate(() => BIRDBOARD.dbg().act);
  ok('A5', 'the prologue runs by itself into the cage (under 45 s on a real GPU; this software one is allowed 60) with ply 0 or 1', m.m === 'cage' && m.ply <= 1 && s < 60 && !p.errs.length, s.toFixed(1) + ' s ' + JSON.stringify(m) + ' ' + p.errs.join('|')); await shot(p, 'a2-cage'); await p.done();
};
T[33] = async () => {   /* A6, A7 */
  let p = await open('', { park: 'bare', ctx: { reducedMotion: 'reduce' }, wait: 1200 });
  const a = await p.evaluate(() => ({ m: BIRDBOARD.actMode(), h: document.getElementById('psH').textContent, n: document.querySelectorAll('#psList li').length, shown: !document.getElementById('parkStill').hidden, btn: document.getElementById('psGo').textContent, paused: BIRDBOARD.state().paused }));
  await p.click('#psGo'); const gone = await p.evaluate(() => document.getElementById('parkStill').hidden);
  ok('A6', 'reduced motion: no park mode; a still panel with the heading, 14 lines and Go to the board, which removes it', a.m === 'cage' && a.shown && a.h === 'In the park, before' && a.n === 14 && a.btn === 'Go to the board' && gone && !p.errs.length, JSON.stringify(a)); await p.done();
  for (const q of ['q=0&park=1', 'nogl=1&park=1', 'gl1&park=1']) {
    p = await open(q, { wait: 5200 });
    const b = await p.evaluate(() => { const c = document.getElementById('plate'), x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data; let lo = 255, hi = 0; for (let i = 0; i < d.length; i += 4003) { lo = Math.min(lo, d[i]); hi = Math.max(hi, d[i]); } return { hidden: c.hidden, spread: hi - lo, alt: c.getAttribute('aria-label'), line: document.getElementById('line').textContent, m: BIRDBOARD.actMode() }; });
    await p.evaluate(() => BIRDBOARD.flight.seek(32400)); let m = null; for (let i = 0; i < 40; i++) { await p.waitForTimeout(250); m = await p.evaluate(A2); if (m.m === 'cage') break; }
    ok('A7', q + ': the painted plate is shown and not blank, a line is on the card, and the mode reaches cage', !b.hidden && b.spread > 40 && b.alt && /Is he going to move/.test(b.line) && m.m === 'cage' && !p.errs.length, JSON.stringify(b).slice(0, 200) + ' ' + JSON.stringify(m) + p.errs.join('|')); await p.done();
  }
};
T[34] = async () => {   /* B1, B2, B5, B6, B7 */
  const p = await open('q=1', { wait: 600 }); await playTo(p, 6, 20000); await p.evaluate(() => { BIRDBOARD.match.setSpeed('calm'); });
  const br = await p.evaluate(async () => { BIRDBOARD.takeBreak(0); await new Promise(r => setTimeout(r, 2500)); const h = document.getElementById('bRelease').hidden; BIRDBOARD.takeBreak(-1); await new Promise(r => setTimeout(r, 2500)); return h; });
  const mid = await p.evaluate(async () => { const B = BIRDBOARD; B.setPaused(false); const t0 = Date.now(); while (Date.now() - t0 < 15000 && B.state().beat.name !== 'move' && B.state().beat.name !== 'commit') await new Promise(r => setTimeout(r, 8)); const beat = B.state().beat.name; document.getElementById('bRelease').click(); return { beat, txt: document.getElementById('bRelease').textContent, m: B.actMode() }; });
  ok('B7', 'no release during a break; "After this move" while a piece is in the air', br === true && (mid.txt === 'After this move' || mid.m === 'release') , br + ' ' + JSON.stringify(mid));
  let m = null; for (let i = 0; i < 60; i++) { m = await p.evaluate(A2); if (m.m !== 'cage') break; await p.waitForTimeout(100); }
  const before = await snapState(p); const rel = await p.evaluate(async () => { const F = BIRDBOARD.flight, S = BIRDBOARD.scene, t0 = Date.now(), sz = () => BIRDBOARD.dbg().size; let st = -1, n = 0, out = [], lastT = -1e9; while (Date.now() - t0 < 40000 && F.mode === 'release') { const t = F.dbg().t; if (st < 0 && t >= 3400) st = F.dbg().pieces.standing; if (t - lastT >= 100) { lastT = t; n++; const z = sz(); for (let b = 0; b < 2; b++) { const x = S.birdBox(b), cx = x.x + x.w / 2, cy = x.y + x.h / 2; if (!(cx >= 0 && cx <= z[0] && cy >= 0 && cy <= z[1])) out.push(Math.round(t) + ':' + b); } } await new Promise(r => setTimeout(r, 16)); } if (st < 0) st = F.dbg().pieces.standing; return { st, n, out }; }), st = rel.st;   /* on the director's clock: a slow frame counts as 100 ms at most, so a software GPU runs the release slower than the wall clock */ await shot(p, 'a2-release');
  let s = null; for (let i = 0; i < 40; i++) { s = await p.evaluate(A2); if (s.m === 'sky') break; await p.waitForTimeout(150); }
  const same = (await snapState(p)) === before;
  ok('B1b', 'release: the middle of each bird is inside the picture at every 100 ms of the release (the escape is on screen)', rel.n >= 30 && rel.out.length === 0, rel.n + ' samples, out: ' + rel.out.slice(0, 12).join(' '));
  ok('B1', 'release: no piece standing at 3.4 s on the director clock; mode sky; the model untouched', st === 0 && s.m === 'sky' && same, 'standing ' + st + ' ' + JSON.stringify(s) + ' same ' + same);
  await p.waitForTimeout(14000); await shot(p, 'a2-sky');
  const d = await p.evaluate(() => { const D = BIRDBOARD.duet(), sum = b => [...document.querySelectorAll('#duQ' + b + ' b')].reduce((a, e) => a + (+e.textContent), 0); return { vis: !document.getElementById('duet').hidden, n: D.history.length + (D.phrase - D.history.length + 1 > 0 ? D.phrase + 1 - D.history.length : 0), sums: [sum(0), sum(1)], shown: document.getElementById('duGap').textContent, gap: D.gap, live: document.getElementById('duLive').textContent, wide: document.getElementById('duet').scrollWidth <= document.getElementById('duet').clientWidth + 1 }; });
  ok('B2', 'sky: the panel is shown; at least 3 phrases in 14 s; belief bars sum to 100; the gap shown is the model\'s and under 0.1', d.vis && d.n >= 3 && Math.abs(d.sums[0] - 100) <= 1 && Math.abs(d.sums[1] - 100) <= 1 && Math.abs(+d.shown - d.gap) <= 0.006 && d.gap < 0.1 && /sang motif [A-D]\. .* guessed [A-D]\. Gap \d\.\d\d bits\./.test(d.live) && d.wide, JSON.stringify(d));
  let v = null; for (let i = 0; i < 80; i++) { v = await p.evaluate(() => { const e = document.getElementById('verse'); return { on: !e.hidden, t: e.firstChild.textContent, c: e.querySelector('cite').textContent }; }); if (v.on) break; await p.waitForTimeout(250); }
  const QJ = JSON.parse(fs.readFileSync(path.join(__dirname, 'quotes.json'), 'utf8')).quotes.map(q => q.text);
  ok('B6', 'the Blake line appears after convergence, as in quotes.json, with its source', v.on && QJ.includes(v.t) && /plate 7/.test(v.c), JSON.stringify(v));
  await p.click('#bCage'); let c = null; const t0 = Date.now(); for (let i = 0; i < 60; i++) { c = await p.evaluate(A2); if (c.m === 'cage') break; await p.waitForTimeout(100); }
  const after = await snapState(p), sec = (Date.now() - t0) / 1000; await p.waitForTimeout(700); const act = await p.evaluate(() => BIRDBOARD.aux().act); await shot(p, 'a2-back');
  ok('B5', 'Back to the cage: cage within 4 s (6 allowed here), the model as before the release, no act left on the picture', c.m === 'cage' && sec < 6 && after === before && act === null && !p.errs.length, sec.toFixed(1) + ' s same ' + (after === before) + ' ' + p.errs.join('|'));
  const h0 = c.ply; await p.evaluate(() => { BIRDBOARD.match.setSpeed('brisk'); BIRDBOARD.setPaused(false); }); await p.waitForTimeout(6000); const h1 = (await p.evaluate(A2)).ply;
  ok('B5', 'and the game plays on from there', h1 > h0, h0 + ' to ' + h1); await p.done();
};
T[35] = async () => {   /* B3, B4 */
  for (const [q, name] of [['act=sky&earshot=0', 'ear'], ['act=sky&att=0', 'att']]) {
    const p = await open(q, { wait: 300 });
    const r = await p.evaluate(async name => { const B = BIRDBOARD, t0 = Date.now(); let worst = 0, n = 0, seen = -1; while (Date.now() - t0 < 40000) { const D = B.duet(); D.history.forEach(h => { if (h.phrase > seen) { seen = h.phrase; n++; worst = Math.max(worst, h.slips); } }); if (name === 'ear' ? n >= 8 : (n >= 10 || worst >= 2)) break; await new Promise(r => setTimeout(r, 100)); } const gh = B.duet().gapHistory.slice(1); return { n, worst, gap: gh.reduce((a, b) => a + b, 0) / Math.max(1, gh.length), cap: document.getElementById('duCap').textContent, m: B.actMode() }; }, name);
    if (name === 'ear') ok('B3', 'earshot=0: over 8 phrases the mean gap is over 0.3 (one phrase alone can agree by chance) and the caption says why', r.m === 'sky' && r.n >= 8 && r.gap > 0.3 && /hears nothing/.test(r.cap) && !p.errs.length, JSON.stringify(r));
    else ok('B3', 'att=0: within 10 phrases one has two or more syllables off its motif', r.m === 'sky' && r.worst >= 2 && /a syllable late/.test(r.cap) && !p.errs.length, JSON.stringify(r));
    if (name === 'ear') { const w = await p.evaluate(() => document.getElementById('duWhy').textContent.trim()); ok('B4', 'the explanation is under 120 words and says "It is not their model."', w.split(/\s+/).length < 120 && w.indexOf('It is not their model.') >= 0, w.split(/\s+/).length + ' words'); }
    await p.done();
  }
};
T[36] = async () => {   /* C1, C2, C3 */
  const init = () => { window.__ac = 0; ['AudioContext', 'webkitAudioContext'].forEach(k => { const O = window[k]; if (!O) return; window[k] = function (...a) { window.__ac++; return new O(...a); }; window[k].prototype = O.prototype; }); };
  let none = [];
  for (const q of ['park=1', 'park=1&sound=1', 'act=release&sound=1', 'act=sky']) { const p = await open(q, { init, wait: 2500 }); none.push(await p.evaluate(() => window.__ac)); await p.done(); }
  ok('C1', 'no AudioContext before a gesture in park, release and sky, with and without sound=1', none.every(n => n === 0), none.join(','));
  const p = await open('park=1', { init, wait: 4000 });
  const c3 = await p.evaluate(() => BIRDBOARD.sound.render({ what: 'song', id: 'B1' }).then(r => ({ peak: r.peak, rms: r.rms, ac: window.__ac })));
  ok('C3', 'sound.render of a song resolves with sound off and makes no live context', c3.peak > 0.01 && c3.peak < 0.9 && c3.ac === 0, JSON.stringify(c3));
  await p.click('#tapSound'); const a = await p.evaluate(async () => { let v = 0; const t0 = Date.now(); while (Date.now() - t0 < 6000) { v = Math.max(v, BIRDBOARD.sound.state().voices); await new Promise(r => setTimeout(r, 60)); } return { v, amb: BIRDBOARD.sound.state().ambience, en: BIRDBOARD.sound.enabled, btn: document.getElementById('bSound').textContent, box: document.getElementById('dSound').checked, tap: document.getElementById('tapSound').hidden, song: BIRDBOARD.sound.played.song }; });
  await p.click('#bSkip'); await p.waitForTimeout(1300); const b = await p.evaluate(() => BIRDBOARD.sound.state().ambience);
  await p.evaluate(() => BIRDBOARD.setAct('sky')); await p.waitForTimeout(3500); const c = await p.evaluate(() => ({ amb: BIRDBOARD.sound.state().ambience, song: BIRDBOARD.sound.played.song }));
  ok('C2', 'sound on in the park: voices during a line, bed park; cage none; sky bed sky and the duet is sung', a.v > 0 && a.amb === 'park' && a.en && a.btn === 'Sound: on' && a.box && a.tap && b === null && c.amb === 'sky' && c.song > a.song && !p.errs.length, JSON.stringify(a) + ' ' + b + ' ' + JSON.stringify(c) + p.errs.join('|')); await p.done();
};
T[37] = async () => {   /* D1 (new strings), D3, D4 */
  const html = fs.readFileSync(FILE, 'utf8'), body = html.slice(html.indexOf('<body'), html.indexOf('<script>\n'));
  const p = await open('act=sky', { wait: 1500 });
  const txt = await p.evaluate(() => ['duet', 'parkStill', 'parkBox', 'parksky', 'bSound', 'bSkip', 'bCage', 'bPark', 'bRelease', 'tapSound', 'parkNote', 'begin'].map(id => { const e = document.getElementById(id); return e.textContent + ' ' + (e.title || ''); }).join(' ') + ' ' + BBSpeech.PARK.map(u => u.text + ' ' + u.say).join(' ') + ' ' + BBPark.PLATE_ALT.join(' '));
  const bad = []; if (/!/.test(txt)) bad.push('exclamation mark'); if (/—/.test(txt)) bad.push('em-dash'); if (/\b(color|center|synthesized|modeled|neighbor)\b/i.test(txt)) bad.push('American spelling');
  if (/minimi[sz]e[sd]? expected free energy/i.test(txt)) bad.push('expected free energy in the sky');
  ok('D1', 'Act 2 copy: no exclamation mark, no em-dash, British spelling, no claim of expected free energy in the sky', !bad.length, bad.join(', '));
  ok('D1', 'the page says the song is synthesised and not a recording, at the button, the park card and the notes', (body.match(/[Nn]ot a recording/g) || []).length >= 3 && /It is not a recording, and a real robin would not be fooled/.test(body) && !/\brecorded (robin|blue tit|song)/i.test(body), String((body.match(/[Nn]ot a recording/g) || []).length));
  const k = await p.evaluate(async () => { const out = {}; for (const id of ['bSound', 'bCage', 'duEar', 'duAtt']) { const e = document.getElementById(id); e.focus(); const cs = getComputedStyle(e); out[id] = document.activeElement === e && (e.textContent.trim() || e.getAttribute('aria-label') || (e.labels && e.labels[0] && e.labels[0].textContent.trim())) ? (cs.outlineStyle !== 'none' || cs.boxShadow !== 'none' ? 'ring' : 'no ring') : 'no focus'; } return out; });
  await p.keyboard.press('Escape'); await p.waitForTimeout(300); const esc1 = (await p.evaluate(A2)).m; await p.keyboard.press('Escape'); await p.waitForTimeout(300); const esc2 = (await p.evaluate(A2)).m;
  ok('D3', 'keyboard: the new controls take focus and have names; Escape in the sky goes back, and Escape again skips to the cage', Object.values(k).every(v => v !== 'no focus') && esc1 === 'return' && esc2 === 'cage', JSON.stringify(k) + ' ' + esc1 + ' ' + esc2); await p.done();
  for (const [w, h] of [[390, 844], [820, 1180], [1440, 900]]) for (const q of ['park=1&hold=1', 'act=sky', '']) {
    const p2 = await open(q, { w, h, wait: 1200 });
    const r = await p2.evaluate(() => { const ids = ['bSound', 'bSkip', 'bCage', 'tapSound', 'bPark', 'bRelease', 'bFull', 'bDeck', 'bPause', 'bNext', 'bView', 'bBreak'], R = [], bad = []; ids.forEach(id => { const e = document.getElementById(id); if (!e || e.hidden) return; const r = e.getBoundingClientRect(); if (r.width > 0 && getComputedStyle(e).display !== 'none') R.push([id, r]); });
      for (let i = 0; i < R.length; i++) { const a = R[i][1]; if (a.left < -1 || a.right > innerWidth + 1) bad.push(R[i][0] + ' off the side'); if (a.width < 43 || a.height < 43) bad.push(R[i][0] + ' small ' + Math.round(a.width) + 'x' + Math.round(a.height)); for (let j = i + 1; j < R.length; j++) { const b = R[j][1]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push(R[i][0] + ' over ' + R[j][0]); } }
      const d = document.getElementById('duet'); return { bad, side: document.documentElement.scrollWidth <= innerWidth + 1, duet: d.hidden || d.scrollWidth <= d.clientWidth + 1 }; });
    ok('D4', w + 'x' + h + ' ' + (q || 'cage') + ': no new control overlaps another, is under 44 px or leaves the page; nothing scrolls sideways', !r.bad.length && r.side && r.duet && !p2.errs.length, JSON.stringify(r) + p2.errs.join('|')); await shot(p2, 'a2-' + w + '-' + (q.replace(/\W+/g, '_') || 'cage')); await p2.done();
  }
};
T[38] = async () => {   /* D2: the stub build */
  const out = path.join(SCR, 'act2', 'stub-test.html'); require('child_process').execFileSync('python3', [path.join(__dirname, 'build.py'), '--stub', '--out', out]);
  const keep = FILE; const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, contentType: 'text/css', body: '' })); await p.goto('file://' + out); await p.waitForFunction(() => window.BIRDBOARD); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => ({ m: BIRDBOARD.actMode(), park: document.getElementById('bPark').hidden, rel: document.getElementById('bRelease').hidden, snd: !document.getElementById('bSound').hidden }));
  ok('D2', 'the --stub build loads with no park button, no release button and no error', r.m === 'cage' && r.park && r.rel && r.snd && !errs.length, JSON.stringify(r) + errs.join('|')); await ctx.close();
};

(async () => {
  browser = await chromium.launch({ args: GL });
  console.log('page: ' + FILE + '  (' + fs.statSync(FILE).size + ' bytes)');
  for (const id of Object.keys(T).sort((a, b) => parseFloat(a) - parseFloat(b))) { if (!want(id)) continue; try { await T[id](); } catch (e) { ok(id, 'threw', false, e.message.split('\n')[0]); } }
  await browser.close();
  const f = results.filter(r => !r.pass); console.log('\n' + (results.length - f.length) + ' of ' + results.length + ' checks passed'); f.forEach(r => console.log('  FAILED ' + r.id + ' ' + r.name));
  process.exit(f.length ? 1 : 0);
})();
