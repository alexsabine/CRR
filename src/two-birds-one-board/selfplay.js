/* Two Birds, One Board: selfplay.js (engineer A).
   Seeded self-play at the SHIPPED settings, and the figures the About text quotes (specification 3.12).
   Usage:  node selfplay.js <firstGame> <count> <shard.json>     play games g = first .. first + count - 1 (seed 20261215 + g) and keep the raw tallies
           node selfplay.js --pool <shard.json> ...              pool the shards, check the bets of BETS.md section 7, write measured.json
   Settings: both birds careful, every agent switch at its default, K.MAX_NODES, K.FORGET. A game is stopped at 600 moves.
   The invariants of BETS.md sections 3, 4 and 6 are checked after every move of every game (the checker of test-core.js).

   Definitions fixed before the run (they are not bets):
   - "one pawn up": a choice at which the bird's best line stood between +75 and +125 centipawns by its own count.
     M_WIN_AT_PLUS1_PCT is the share of those choices after which that bird went on to win. M_WIN_AT_PLUS1_CURVE_PCT is the mean of the curve's win chance at those same values.
   - "lowest-risk move" (M_TOP_PCT): the move played has the least risk of all the lines.
   - M_EPI_BITS: the mean over every epistemic value that was worked out (four a move at most), in bits.
   - M_PROBE_COST_PAWNS: on probes, the best line's value less the played line's value, in pawns.
   - M_NODES_PER_MOVE: positions looked at by the mover in all its searches of one move (main search, second look, the four epistemic searches, the capped look).
   - The trust bet (39d): a forecast is counted under the share of blocked pawns that stood when the forecast was MADE (the bird's previous choice).
     "Locked": more than half blocked. "Open": fewer than a quarter. With fewer than 100 locked forecasts the bet counts as failed: it was not shown to hold.
   - SP5 and SP6 use the mover's landing field (fields.landing) and the Jensen-Shannon divergence, as the prototype did. */
'use strict';
const fs = require('fs'), path = require('path');
const B = require(path.join(__dirname, 'core.js')), T = require(path.join(__dirname, 'test-core.js'));
const K = B.K, U = B.util, O = B._.O, SEED = 20261215, MAXPLY = 600;
const sum = a => a.reduce((x, y) => x + y, 0), mean = a => a.length ? sum(a) / a.length : 0;
const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
const centile = (a, q) => { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.max(0, Math.round(q * (s.length - 1))))]; };
const commas = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

if (process.argv[2] !== '--pool') {
  const first = +process.argv[2] || 0, count = +process.argv[3] || 1, outfile = process.argv[4] || path.join(__dirname, 'test-output', 'sp_' + first + '.json'), games = [], t0 = Date.now();
  const checker = T.makeChecker();
  for (let g = first; g < first + count; g++) {
    const m = B.create({ seed: SEED + g, speed: 'brisk', fixedNodes: 1e9 }); checker.reset();
    const A = { low: 0, choices: 0, epiSum: 0, epiN: 0, probes: 0, probeCost: 0, gammas: [], clampLo: 0, clampHi: 0, trustN: 0, ext: 0, changed: 0, capFirst: 0, live: 0, nodes: 0,
      closedLegal: 0, closedMass: 0, pieceLegalN: 0, pieceMassN: 0, piecePlayed: 0, closedPlayed: 0, held: 0, heldN: 0, plus1: [[], []],
      missLocked: [0, 0], missOpen: [0, 0], missMid: [0, 0], missLockedNow: [0, 0], missOpenNow: [0, 0], jsd: { quiet: [0, 0], pawn: [0, 0], capture: [0, 0] }, drift: { same: [0, 0], changed: [0, 0] }, bits: 0, bitsN: 0, guessH: 0 };
    const fields = [null], pawnKeys = [m.state.layers.pawnKey], prevFix = [null, null]; let closedPrev = null, typeAt = null;
    T.play(m, { dt: 50, maxPly: MAXPLY, onTick: (mm, ev) => {
      checker.onTick(mm, ev); const st = mm.state;
      for (const e of ev) {
        if (e.type === 'trust') { const tr = e.trust, s = e.side; A.trustN++; if (tr.beta >= tr.beta0 * K.TRUST.clamp * (1 - 1e-9)) A.clampHi++; if (tr.beta <= tr.beta0 / K.TRUST.clamp * (1 + 1e-9)) A.clampLo++;
          if (tr.forecast !== null) { const miss = Math.abs(tr.found - tr.forecast), f = prevFix[s]; if (f !== null) { const b = f > 0.5 ? A.missLocked : f < 0.25 ? A.missOpen : A.missMid; b[0] += miss; b[1]++; } const c = tr.fixity > 0.5 ? A.missLockedNow : tr.fixity < 0.25 ? A.missOpenNow : null; if (c) { c[0] += miss; c[1]++; } }
          prevFix[s] = tr.fixity; }
        if (e.type === 'chosen') {
          const th = st.think, ch = th.chosen, other = e.side ^ 1; A.choices++; A.gammas.push(+th.gamma.toFixed(3)); A.live += th.liveMoves; A.nodes += th.nodes;
          let minRisk = Infinity, best = -Infinity; for (const l of th.lines) { if (l.risk < minRisk) minRisk = l.risk; if (l.score > best) best = l.score; if (l.epi !== null) { A.epiSum += l.epi; A.epiN++; } }
          if (ch.risk === minRisk) A.low++; if (th.probe) { A.probes++; A.probeCost += (U.clip(best) - U.clip(ch.score)) / 100; }
          if (th.stakes.extended) { A.ext++; if (th.stakes.changedMind) A.changed++; if (th.stakes.nodesFirst >= K.MAX_NODES) A.capFirst++; }
          if (best >= 75 && best <= 125) A.plus1[e.side].push(U.wdl(best)[0]);
          const closed = st.fields.closed[other]; let pl = 0, dl = 0, pm = 0, dm = 0; typeAt = st.pieces.map(p => p.type); closedPrev = closed;
          for (const l of th.lines) { const t = st.pieces[st.board[l.from]].type; if (t >= 2 && t <= 5) { pl++; pm += l.p; if (closed[l.to]) { dl++; dm += l.p; } } }
          if (pl) { A.closedLegal += dl / pl; A.pieceLegalN++; if (pm > 1e-9) { A.closedMass += dm / pm; A.pieceMassN++; } }
          if (st.fields.withoutPawns) { A.held += st.fields.held; A.heldN++; }
          const k = st.head + 1, f = Array.from(st.fields.landing); fields[k] = f;
          if (k >= 3 && fields[k - 2]) { const a = st.history[k - 3], b = st.history[k - 2], ra = mm.record()[k - 3], rb = mm.record()[k - 2], cat = (ra.takenId >= 0 || rb.takenId >= 0) ? 'capture' : (ra.type === 1 || rb.type === 1) ? 'pawn' : (a.canUndo && b.canUndo) ? 'quiet' : null; if (cat) { A.jsd[cat][0] += O.jsd(f, fields[k - 2]); A.jsd[cat][1]++; } }
          if (k >= 9 && fields[k - 8]) { const R = mm.record(); let cap = false; for (let i = k - 9; i < k - 1; i++) if (R[i].takenId >= 0) cap = true; if (!cap) { const d = pawnKeys[k - 1] !== pawnKeys[k - 9] ? A.drift.changed : A.drift.same; d[0] += O.jsd(f, fields[k - 8]); d[1]++; } }
        }
        if (e.type === 'move') { const r = e.rec; pawnKeys[r.ply] = st.layers.pawnKey; if (r.type >= 2 && r.type <= 5 && closedPrev) { A.piecePlayed++; if (closedPrev[r.to]) A.closedPlayed++; } }
        if (e.type === 'surprise') { A.bits += e.result.bits; A.bitsN++; if (st.guess) A.guessH += st.guess.entropyBits; }
      }
    } });
    const st = m.state, G = m._rec.game, runs = {}; for (const f of ['key', 'pawnKey', 'material', 'phase', 'band']) runs[f] = G.runs(f);
    const occ = st.occasions.slice(); if (occ[occ.length - 1] === 0) occ.pop();
    let nCan = [0, 0], nCannot = [0, 0]; for (const r of st.history) { const b = r.canUndo ? nCan : nCannot; b[0] += r.nodes; b[1]++; }
    const w = st.result.winner, plus1 = { n: A.plus1[0].length + A.plus1[1].length, won: (w === 0 ? A.plus1[0].length : 0) + (w === 1 ? A.plus1[1].length : 0), curve: sum(A.plus1[0]) + sum(A.plus1[1]) }; delete A.plus1;
    games.push({ g, seed: SEED + g, plies: st.head, result: st.result.code, reason: st.over ? st.result.reason : 'stopped at ' + MAXPLY + ' moves', canUndo: st.counts.canUndo, counts: st.counts, totals: st.totals, runs, occasions: occ, nCan, nCannot, plus1, A });
    console.log('game', g, st.head, st.result.code, games[games.length - 1].reason, ((Date.now() - t0) / 1000).toFixed(0) + ' s');
  }
  fs.writeFileSync(outfile, JSON.stringify({ SEED, first, count, K_VERSION: K.VERSION, viol: checker.viol, notes: checker.notes, checked: { moves: checker.moves, thinks: checker.thinks, watched: checker.watched }, games }));
  console.log('wrote', outfile, games.length, 'games', sum(games.map(x => x.plies)), 'moves', 'violations', JSON.stringify(checker.viol));
} else {
  const files = process.argv.slice(3); let games = [], viol = {}, checked = { moves: 0, thinks: 0, watched: 0 }, notes = [];
  for (const f of files) { const d = JSON.parse(fs.readFileSync(f)); games = games.concat(d.games); for (const k of Object.keys(d.viol)) viol[k] = (viol[k] || 0) + d.viol[k]; for (const k of Object.keys(checked)) checked[k] += d.checked[k]; notes = notes.concat(d.notes); }
  games.sort((a, b) => a.g - b.g); const N = games.length, plies = sum(games.map(g => g.plies)); let fail = 0; const lines = [];
  const say = s => { console.log(s); lines.push(s); }, bet = (name, pass, detail) => { say((pass ? 'PASS ' : 'FAIL ') + name + ' | ' + detail); if (!pass) fail++; return pass; };
  const A = k => sum(games.map(g => g.A[k])), A2 = (k, i) => sum(games.map(g => g.A[k][i])), pct = (x, d) => (100 * x).toFixed(d || 0);
  say('self-play at the shipped settings: ' + N + ' games, ' + plies + ' moves, seeds ' + SEED + ' + g; invariants checked on ' + checked.moves + ' moves, ' + checked.thinks + ' choices, ' + checked.watched + ' surprises');
  const endings = {}, results = {}; for (const g of games) { endings[g.reason] = (endings[g.reason] || 0) + 1; results[g.result] = (results[g.result] || 0) + 1; }
  say('endings ' + JSON.stringify(endings) + ' results ' + JSON.stringify(results) + ' moves a game: mean ' + (plies / N).toFixed(1) + ', median ' + med(games.map(g => g.plies)) + ', longest ' + Math.max(...games.map(g => g.plies)));
  bet('invariants (BETS.md 1 to 12, 23, 29 to 34, 38) with 0 exceptions', Object.keys(viol).length === 0, 'violations ' + JSON.stringify(viol) + (notes.length ? ' ' + notes.slice(0, 4).join(' | ') : ''));
  const mates = (endings.checkmate || 0) / N, long = games.filter(g => g.plies >= 300).length / N;
  bet('39a at least 70 per cent end in checkmate and fewer than 10 per cent reach move 300', mates >= 0.7 && long < 0.1, pct(mates, 1) + ' per cent checkmate, ' + pct(long, 1) + ' per cent reached move 300');
  const top = A('low') / A('choices'); bet('39b the lowest-risk move is played on 40 to 80 per cent of moves', top >= 0.4 && top <= 0.8, pct(top, 1) + ' per cent');
  const probe = A('probes') / A('choices'); bet('39c probes are 2 to 25 per cent of moves', probe >= 0.02 && probe <= 0.25, pct(probe, 1) + ' per cent; mean given up ' + (A('probes') ? (A('probeCost') / A('probes')).toFixed(2) : '0') + ' pawns');
  const mL = A2('missLocked', 1) ? A2('missLocked', 0) / A2('missLocked', 1) : NaN, mO = A2('missOpen', 0) / A2('missOpen', 1), nL = A2('missLocked', 1), trustHeld = nL >= 100 && mL <= 0.85 * mO;
  bet('39d the trust bet: the forecast miss is at least 15 per cent smaller with more than half the pawns blocked', trustHeld, 'locked: ' + (mL / 100).toFixed(2) + ' pawns (n = ' + nL + '); open: ' + (mO / 100).toFixed(2) + ' pawns (n = ' + A2('missOpen', 1) + '); between: ' + (A2('missMid', 0) / Math.max(1, A2('missMid', 1)) / 100).toFixed(2) + ' (n = ' + A2('missMid', 1) + '). By the pawns as they stood when the forecast was CHECKED: locked ' + (A2('missLockedNow', 0) / Math.max(1, A2('missLockedNow', 1)) / 100).toFixed(2) + ' (n = ' + A2('missLockedNow', 1) + '), open ' + (A2('missOpenNow', 0) / Math.max(1, A2('missOpenNow', 1)) / 100).toFixed(2) + ' (n = ' + A2('missOpenNow', 1) + ')');
  const nCan = sum(games.map(g => g.nCan[0])) / sum(games.map(g => g.nCan[1])), nCannot = sum(games.map(g => g.nCannot[0])) / sum(games.map(g => g.nCannot[1]));
  bet('39e positions before a move that cannot be undone are at least 1.3 times those before one that can', nCannot >= 1.3 * nCan, Math.round(nCannot) + ' against ' + Math.round(nCan) + ' (ratio ' + (nCannot / nCan).toFixed(2) + '); second looks: ' + A('ext') + ', of which ' + A('changed') + ' changed the best move and ' + A('capFirst') + ' had a first look stopped by the cap');
  const Tt = k => sum(games.map(g => g.totals[k])), surplus = 1 - Tt('pieceNet') / Tt('pieceTravel'), pawnViol = (viol['1'] || 0), pawnSurplus = Tt('pawnTravel') - Tt('pawnNet');
  bet('SP1 piece travel that was out and back is above 30 per cent', surplus > 0.3, pct(surplus, 1) + ' per cent');
  bet('SP2 pawn exceptions: 0', pawnViol === 0 && pawnSurplus === 0, pawnViol + ' moves on which a pawn\'s travel differed from its distance from home; pawn surplus ' + pawnSurplus);
  const held = A('held') / A('heldN'); bet('SP3 piece moves held back by the pawns above 20 per cent', held > 0.2, pct(held, 1) + ' per cent');
  const cLegal = A('closedLegal') / A('pieceLegalN'), cMass = A('closedMass') / A('pieceMassN'), cPlayed = A('closedPlayed') / A('piecePlayed');
  bet('SP4 played piece moves land on closed squares under half as often as legal ones do', cPlayed < 0.5 * cLegal, 'legal ' + pct(cLegal, 1) + ' per cent, policy ' + pct(cMass, 1) + ' per cent, played ' + pct(cPlayed, 1) + ' per cent');
  const J = k => A2j(k), A2j = k => { const s = sum(games.map(g => g.A.jsd[k][0])), n = sum(games.map(g => g.A.jsd[k][1])); return { mean: s / n, n }; }, jq = J('quiet'), jp = J('pawn'), jc = J('capture');
  const sp5 = bet('SP5 (failed in the prototype) a quiet pawn move changes the landing field more than piece moves do', jp.mean > jq.mean, 'after a quiet pawn move ' + jp.mean.toFixed(3) + ' (n = ' + jp.n + '), after piece moves only ' + jq.mean.toFixed(3) + ' (n = ' + jq.n + '), with a capture between ' + jc.mean.toFixed(3) + ' (n = ' + jc.n + ')');
  const D = k => { const s = sum(games.map(g => g.A.drift[k][0])), n = sum(games.map(g => g.A.drift[k][1])); return { mean: s / n, n }; }, dS = D('same'), dC = D('changed');
  const sp6 = bet('SP6 (failed in the prototype) over 8 moves with no capture the field drifts further when the pawn layout changed', dC.mean > dS.mean, 'layout changed ' + dC.mean.toFixed(3) + ' (n = ' + dC.n + '), unchanged ' + dS.mean.toFixed(3) + ' (n = ' + dS.n + ')');
  const L = {}; for (const f of ['key', 'pawnKey', 'material', 'phase', 'band']) { const all = [].concat(...games.map(g => g.runs[f])); L[f] = { mean: sum(all) / all.length, median: med(all) }; }
  bet('SP7 the order of mean lifetimes', L.key.mean < L.pawnKey.mean && L.pawnKey.mean < L.material.mean && L.material.mean < L.phase.mean && L.phase.mean < L.band.mean, 'position ' + L.key.mean.toFixed(2) + ' < pawn layout ' + L.pawnKey.mean.toFixed(2) + ' < material ' + L.material.mean.toFixed(2) + ' < pieces left ' + L.phase.mean.toFixed(2) + ' < band ' + L.band.mean.toFixed(2));
  const occ = [].concat(...games.map(g => g.occasions)), canUndo = sum(games.map(g => g.canUndo)) / plies, quiet = ((endings['fifty-move rule'] || 0) + (endings['threefold repetition'] || 0)) / N;
  const gam = [].concat(...games.map(g => g.A.gammas)), p1 = { n: sum(games.map(g => g.plus1.n)), won: sum(games.map(g => g.plus1.won)), curve: sum(games.map(g => g.plus1.curve)) };
  say('measured, not bet on: mean epistemic value ' + (A('epiSum') / A('epiN') / Math.LN2).toFixed(3) + ' bits over ' + A('epiN') + ' values; precision in force: 5th centile ' + centile(gam, 0.05).toFixed(1) + ', median ' + centile(gam, 0.5).toFixed(1) + ', 95th ' + centile(gam, 0.95).toFixed(1) + ', least ' + Math.min(...gam).toFixed(1) + ', most ' + Math.max(...gam).toFixed(1) +
    '; the trust dial on its lower clamp at ' + pct(A('clampHi') / A('trustN'), 2) + ' per cent of choices and on its upper at ' + pct(A('clampLo') / A('trustN'), 2) + ' per cent');
  say('one pawn up (+75 to +125): ' + p1.n + ' choices, the bird went on to win after ' + pct(p1.won / p1.n, 1) + ' per cent; the curve gives ' + pct(p1.curve / p1.n, 1) + ' per cent');
  say('mean surprise ' + (A('bits') / A('bitsN')).toFixed(3) + ' bits; mean entropy of the guess ' + (A('guessH') / A('bitsN')).toFixed(3) + ' bits; mean live moves ' + (A('live') / A('choices')).toFixed(1) + '; mean positions a move ' + Math.round(A('nodes') / A('choices')));
  let belief = null; try { belief = JSON.parse(fs.readFileSync(path.join(__dirname, 'test-output', 'beliefs.json'))); } catch (e) { say('test-output/beliefs.json is missing: run "node test-core.js beliefs" first; M_BELIEF_HITS is left as "not yet measured"'); }
  let perft = 0; for (const [fen, d] of [[undefined, 4], ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 4], ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 5], ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 4], ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 4], ['r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10', 3]]) { const p = new B.Position(fen); for (let i = 1; i <= d; i++) perft += p.perft(i); }
  const P = K.PRESETS.careful, out = {
    games: N, plies: plies, settings: 'both birds careful: ' + P.depth + ' half-moves ahead, precision ' + P.gamma + '; ' + commas(K.MAX_NODES) + ' positions at most',
    M_GAMES: String(N), M_PIECE_SURPLUS_PCT: pct(surplus), M_PAWN_VIOLATIONS: String(pawnViol), M_CANUNDO_PCT: pct(canUndo), M_CANNOTUNDO_PCT: String(100 - +pct(canUndo)),
    M_PAWN_LIFE_MEDIAN: String(L.pawnKey.median), M_PAWN_LIFE_MEAN: L.pawnKey.mean.toFixed(1), M_HELD_PCT: pct(held), M_CLOSED_LEGAL_PCT: pct(cLegal), M_CLOSED_PLAYED_PCT: pct(cPlayed, 1),
    M_SURPRISE_BITS: (A('bits') / A('bitsN')).toFixed(1), M_LIVE_MOVES: (A('live') / A('choices')).toFixed(0), M_NODES_PER_MOVE: commas(A('nodes') / A('choices')), M_DRAWN_QUIET_PCT: pct(quiet),
    M_STRETCH_MEDIAN: String(med(occ)), M_STRETCH_ONE_PCT: pct(occ.filter(x => x === 1).length / occ.length), M_BELIEF_HITS: belief ? Math.min(...belief.hits) + ' of ' + belief.of : 'not yet measured', M_PERFT_LEAVES: commas(perft),
    M_WDL_M: String(K.WDL.m), M_WDL_S: String(K.WDL.s), M_WDL_HOW: 'chosen', M_WIN_AT_PLUS1_PCT: pct(p1.won / p1.n), M_WIN_AT_PLUS1_CURVE_PCT: pct(p1.curve / p1.n),
    M_TOP_PCT: pct(top), M_EPI_BITS: (A('epiSum') / A('epiN') / Math.LN2).toFixed(2), M_PROBE_PCT: pct(probe, probe < 0.1 ? 1 : 0), M_PROBE_COST_PAWNS: A('probes') ? (A('probeCost') / A('probes')).toFixed(2) : 'none',
    M_GAMMA_LOW: centile(gam, 0.05).toFixed(1), M_GAMMA_HIGH: centile(gam, 0.95).toFixed(1), M_NODES_CAN: commas(nCan), M_NODES_CANNOT: commas(nCannot),
    M_MISS_LOCKED: nL ? (mL / 100).toFixed(2) : 'none', M_MISS_OPEN: (mO / 100).toFixed(2), M_TRUST_BET: trustHeld ? 'held' : 'failed', M_MATE_PCT: pct(mates),
    extra: { made: 'selfplay.js --pool', seeds: SEED + ' + g, g = ' + games[0].g + '..' + games[N - 1].g, stoppedAt: MAXPLY, endings, results, meanMoves: +(plies / N).toFixed(1), reached300Pct: +pct(long, 1), lifetimes: L, missLockedN: nL, missOpenN: A2('missOpen', 1),
      secondLooks: A('ext'), secondLooksChangedMind: A('changed'), secondLooksFirstStoppedByCap: A('capFirst'), closedPolicyPct: +pct(cMass, 2), meanGuessEntropyBits: +(A('guessH') / A('bitsN')).toFixed(3), meanSurpriseBits: +(A('bits') / A('bitsN')).toFixed(3),
      gammaMedian: +centile(gam, 0.5).toFixed(2), gammaMin: Math.min(...gam), gammaMax: Math.max(...gam), clampLowPct: +pct(A('clampHi') / A('trustN'), 2), clampHighPct: +pct(A('clampLo') / A('trustN'), 2),
      jsd: { quietPawn: jp, pieceOnly: jq, capture: jc }, drift: { changed: dC, same: dS }, SP5: sp5 ? 'passed' : 'failed', SP6: sp6 ? 'passed' : 'failed', onePawnUpChoices: p1.n, violations: viol, betsFailed: fail, beliefHits: belief }
  };
  fs.writeFileSync(path.join(__dirname, 'measured.json'), JSON.stringify(out, null, 1) + '\n');
  fs.writeFileSync(path.join(__dirname, 'test-output', 'selfplay-pool.txt'), lines.join('\n') + '\n' + (fail ? 'FAILED BETS: ' + fail : 'ALL SELF-PLAY BETS PASS') + '\n');
  console.log(fail ? 'FAILED BETS: ' + fail : 'ALL SELF-PLAY BETS PASS'); console.log('wrote measured.json');
}
