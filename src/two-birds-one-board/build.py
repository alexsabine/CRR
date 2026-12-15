#!/usr/bin/env python3
"""Join the parts of Two Birds, One Board into the one self-contained page.

  python3 build.py            join what is there; a missing part becomes an empty stub and a warning
  python3 build.py --mock     use mock-core.js for the model (the page shows a DEV banner)
  python3 build.py --stub     leave the picture parts out as well (ui.js draws a plain board; DEV banner)
  python3 build.py --release  refuse unless every part is real and measured.json is complete and fresh
  python3 build.py --out PATH write somewhere else (tests use this)
"""
import os, sys, json, re
d = os.path.dirname(os.path.abspath(__file__))
P = lambda n: os.path.join(d, n)
rd = lambda n: open(P(n), encoding='utf-8').read()
args = sys.argv[1:]
MOCK, STUB, RELEASE = '--mock' in args, '--stub' in args, '--release' in args
OUT = args[args.index('--out') + 1] if '--out' in args else os.path.join(d, '..', '..', 'two-birds-one-board.html')
def stop(msg): sys.exit('build.py: REFUSED. ' + msg)
if RELEASE and (MOCK or STUB): stop('--release cannot be joined with --mock or --stub.')

PARTS = (('/*CORE*/', 'core.js'), ('/*SHADERS*/', 'shaders.js'), ('/*SCENE*/', 'scene.js'), ('/*BIRDS*/', 'birds.js'),
         ('/*WORLD*/', 'world.js'), ('/*SONG*/', 'song.js'), ('/*PARK*/', 'park.js'), ('/*FLIGHT*/', 'flight.js'),
         ('/*SPEECH*/', 'speech.js'), ('/*SOUND*/', 'sound.js'), ('/*UI*/', 'ui.js'))
PICTURE = ('shaders.js', 'scene.js', 'birds.js', 'world.js', 'park.js', 'flight.js')   # --stub leaves these out: no park, no release
page = rd('page.html'); warnings = []
for tag, name in PARTS:
    assert page.count(tag) == 1, tag
    src = name
    if name == 'core.js' and (MOCK or not os.path.exists(P(name))):
        src = 'mock-core.js'
        if not MOCK: warnings.append('core.js is missing: mock-core.js is joined instead')
    if STUB and name in PICTURE: body = '/* %s left out by --stub */' % name
    elif os.path.exists(P(src)): body = rd(src)
    else:
        body = '/* %s is missing */' % name; warnings.append(name + ' is missing: an empty stub is joined')
        if RELEASE: stop(name + ' is missing.')
    assert '</script' not in body.lower(), name + ' holds a closing script tag'
    page = page.replace(tag, body)

# ---- measured figures (written by selfplay.js from the shipped model; never typed here)
M = {}; extra = {}
if os.path.exists(P('measured.json')):
    j = json.load(open(P('measured.json'), encoding='utf-8')); extra = j.get('extra', {})
    M = {k: str(v) for k, v in j.items() if k.startswith('M_')}
else:
    warnings.append('measured.json is missing: the About figures read "not measured"')
SECOND = ('M_WIN_AT_PLUS1_PCT', 'M_WIN_AT_PLUS1_CURVE_PCT', 'M_TOP_PCT', 'M_EPI_BITS', 'M_PROBE_PCT', 'M_PROBE_COST_PAWNS', 'M_GAMMA_LOW',
          'M_GAMMA_HIGH', 'M_NODES_CAN', 'M_NODES_CANNOT', 'M_MISS_LOCKED', 'M_MISS_OPEN', 'M_TRUST_BET', 'M_MATE_PCT')
if RELEASE:
    if not M: stop('measured.json is missing. Run selfplay.js first.')
    if os.path.getmtime(P('measured.json')) < os.path.getmtime(P('core.js')): stop('measured.json is older than core.js. Run selfplay.js again.')
    for k in SECOND:
        if M.get(k) in (None, '0', 'not run'): stop('measured.json has no value for ' + k + '.')

# ---- sentences chosen by what was measured (wording from section 9.9 of the design)
bet = M.get('M_TRUST_BET', 'not run')
if bet == 'held':
    TRUST = 'I bet that forecasts would miss by less when the pawns are locked. Over {{M_GAMES}} games they did: {{M_MISS_LOCKED}} of a pawn against {{M_MISS_OPEN}}.'
elif bet == 'failed':
    TRUST = 'I bet that forecasts would miss by less when the pawns are locked. Over {{M_GAMES}} games they did not: {{M_MISS_LOCKED}} of a pawn against {{M_MISS_OPEN}}. The rule is still in the birds, and it is not earning its place.'
else:
    TRUST = 'I bet that forecasts would miss by less when the pawns are locked. The bet has not been run yet.'
have_curve = M.get('M_WIN_AT_PLUS1_PCT', '0') != '0' and M.get('M_WIN_AT_PLUS1_CURVE_PCT', '0') != '0'
CURVE = 'It says a bird one pawn up wins {{M_WIN_AT_PLUS1_CURVE_PCT}} times in a hundred. In these birds’ own games it was {{M_WIN_AT_PLUS1_PCT}}. ' if have_curve else ''
sp5, sp6 = extra.get('SP5', 'failed'), extra.get('SP6', 'failed')
if sp5 == 'failed' and sp6 == 'failed':     # the design's own words
    BETS = 'I made two bets that a quiet pawn move would redraw where the pieces go next. Both failed, and the page does not claim it.'
    RUNNING = 'Two of my bets about pawn moves failed and are kept with the rest in the source folder.'
elif sp5 == 'passed' and sp6 == 'passed':   # NEW WORDING, not in the design: see README
    BETS = 'I made two bets that a pawn move would redraw where the pieces go next. Both held this time, after failing in an earlier version, and the page still does not lean on them.'
    RUNNING = 'My bets about pawn moves are kept with the rest in the source folder.'
else:                                       # NEW WORDING, not in the design: see README
    BETS = 'I made two bets that a pawn move would redraw where the pieces go next. One failed. The other held by a small margin, after failing in an earlier version, and the page does not lean on it.'
    RUNNING = 'One of my two bets about pawn moves failed, and both are kept with the rest in the source folder.'
word = {'held': 'held', 'failed': 'failed'}.get(bet)   # said at the three places where the dial rule is taught, not only in the notes
STEP5 = ' His test of that rule %s. See the notes.' % word if word else ''
MINE = ' My test of it %s.' % word if word else ''
HIS = ' His test of it %s.' % word if word else ''
for k, v in (('TRUST_BET_STEP5', STEP5), ('TRUST_BET_MINE', MINE), ('TRUST_BET_HIS', HIS), ('TRUST_BET_SENTENCE', TRUST), ('CURVE_SENTENCE', CURVE), ('PAWN_BETS_SENTENCE', BETS), ('PAWN_BETS_RUNNING', RUNNING)):
    assert '{{' + k + '}}' in page, k; page = page.replace('{{' + k + '}}', v)

# ---- house tokens: one variant, temporalgrammar.ai
CANON = 'https://www.temporalgrammar.ai/two-birds-one-board.html'
BALL = '<img src="%s" alt="©" title="Copyright" width="14" height="14" style="display:inline-block;width:1.05em;height:1.05em;vertical-align:-.2em;margin-right:.35em">'
SOCIAL = '\n'.join((
    '<meta property="og:type" content="website">',
    '<meta property="og:title" content="Two Birds, One Board">',
    '<meta property="og:description" content="Two birds play chess in a cage in the clouds. Watch what moves fast, what moves slowly, and what can never be taken back.">',
    '<meta property="og:url" content="%s">' % CANON,
    '<meta property="og:locale" content="en_GB">',
    '<meta name="twitter:card" content="summary">'))   # the 1200 by 630 card is not made by this build (design, 12.6 item 25)
HOUSE = {
    'SOCIAL': SOCIAL,
    'ICONS': '<link rel="icon" type="image/x-icon" href="favicon.ico">',
    'GOLD': '#8a6410',
    'HOME_HREF': 'workshop.html', 'HOME_TEXT': 'The workshop',
    'FOOT_LINKS': '<a class="back" href="workshop.html">Back to the Workshop</a>',
    'SITE_MARK': '<p><span data-mark="vadavapama431">' + BALL % 'museum/img/ball.png' + '2026 Alexander Sabine</span> · The cost of making this site is set out in <a href="half-a-square-metre.html#cost">Half a Square Metre</a>.</p>'}
assert page.count(CANON) == 1
for k, v in HOUSE.items():
    assert '{{' + k + '}}' in page, k; page = page.replace('{{' + k + '}}', v)
for k in sorted(set(re.findall(r'\{\{(M_[A-Z0-9_]+)\}\}', page))):
    v = M.get(k)
    if v is None:
        if RELEASE: stop('the page asks for ' + k + ' and measured.json does not hold it.')
        v = 'not measured'; warnings.append(k + ' is not in measured.json')
    page = page.replace('{{' + k + '}}', v)
left = re.search(r'\{\{[A-Z_0-9]+\}\}', page)
assert not left, 'token left unfilled: ' + left.group(0)
if RELEASE and warnings: stop('; '.join(warnings))

os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
open(OUT, 'w', encoding='utf-8').write(page)
size = len(page.encode('utf-8'))
kind = 'RELEASE' if RELEASE else 'DEV (mock model)' if MOCK else 'DEV (no picture parts)' if STUB else 'build'
BUDGET = 950   # KB. Act 2 (park, flight, song) raised this from the first version's 520, which that version already missed
print('%s  %s  %d bytes (%.0f KB; the warning figure is %d KB)' % (kind, os.path.normpath(OUT), size, size / 1024, BUDGET))
if size > BUDGET * 1024: print('WARNING: over the %d KB figure' % BUDGET)
for w in warnings: print('WARNING:', w)
