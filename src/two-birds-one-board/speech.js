/* Two Birds, One Board: speech.js (engineer E)
   What a bird says, as data: thirty situations with their lines and theory brackets (specification 9.16),
   the three short plays of the break (9.17), and the functions that turn events and state into lines.
   Every {slot} is filled from match.state; Utterance.numbers records the state value that was used.
   A line whose slot has no value is not said. Defines window.BBSpeech. Also loads in Node with require(). */
(function (root) {
'use strict';

var LN2 = Math.LN2;
var TYPE_NAME = [null, 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
var LETTER = { N: 'knight', B: 'bishop', R: 'rook', Q: 'queen', K: 'king' };

/* ------------------------------------------------------------------ the situations ------------------------------------------------------------------ */
/* [id, key, theory bracket or null, lines]. A line is [variant number, text, condition key?]. */
var RAW = [
[1, 'greeting', 'GENERATIVE MODEL: what I expect from the rules and from you', [
  [1, 'Good. You move, I look, I move, you look. That is the whole arrangement.'],
  [2, 'I should say now: when I tell you I am surprised, I mean a number. I will show you the number.'],
  [3, '{nLegal} moves are open to you. I have a guess for each. Go on.', 'visFirst'],
  [4, 'I can see everything on this board. I cannot see anything in your head. That is the game.'],
  [5, 'I am a small bird with a short look-ahead. I will tell you what I see as I see it.'],
  [6, 'We share one board and one rule book. We do not share one wish.'],
  [7, 'Your move is my news. My move is yours. Shall we?'],
  [8, 'I will think out loud. You may ignore me. Most do, for a while.']]],
[2, 'thinking', 'PLANNING: scoring policies before acting', [
  [1, '{nLegal} moves open. Looking {depth} deep.'],
  [2, 'Nothing I am doing now changes the board. I can take all of it back.'],
  [3, 'Trying things in my head. It costs time and nothing else.'],
  [4, '{nodes} positions looked at, and not one of them real.'],
  [5, 'This is the fast part. Nothing is settled until I let go of a piece.'],
  [6, 'I am going up and down a great many stairs in here.'],
  [7, 'Looking at what you would do if I did that. Then what I would do.']]],
[3, 'dropped', 'POLICIES: the lines I am choosing between', [
  [1, 'Of {nLegal} moves I kept {nKept}. The rest I let go.', 'keptSome'],
  [2, 'I looked at {dropMove} and dropped it. {dropWhy}.'],
  [3, '{dropMove} looked possible. Then I saw the reply, {refuteOwn}. {dropWhy}.'],
  [4, '{nKept} lines still standing. I will choose among those.', 'keptSome'],
  [5, 'I set {dropMove} aside. By my count it is worse by {worseBy}.'],
  [6, 'Most of thinking is throwing away. {nLegal} came in, {nKept} are left.', 'keptSome'],
  [7, 'I did consider {dropMove}. You would have liked that.', 'whyLoses']]],
[4, 'peaked', 'PRECISION: {gamma}. POLICY: {pct} on one move', [
  [1, '{myMove}. I was {sure}: {pct} for this one.'],
  [2, '{myMove}. One move stood well clear of the rest.'],
  [3, 'Not much to weigh. {myMove}, at {pct}.'],
  [4, '{myMove}. The runner-up was {second}, a long way back.', 'secondFar'],
  [5, 'I am {sure} about that. Being sure is not the same as being right.'],
  [6, '{myMove}. My choice was sharp this time: nearly all my weight on one move.'],
  [7, 'Easy for me. That may mean it was easy for you to see coming.']]],
[5, 'flat', 'PRECISION: {gamma}. POLICY: only {pctTop} on the top move, {Hown} bits of spread', [
  [1, '{myMove}. I was torn: {nKept} moves were close.', 'keptClose'],
  [2, '{myMove}, but only just. {second} was {pct2} against {pct}.'],
  [3, 'I could have gone several ways. I went this way.'],
  [4, 'Honestly, {myMove} and {second} looked the same to me.', 'secondClose'],
  [5, 'A flat choice. When I am this unsure, watch what I do next. I am watching too.'],
  [6, '{myMove}. I gave it only {pct}. That is the best I had.', 'rank1'],
  [7, 'I let the dice in a little there.', 'dice']]],
[6, 'expected', 'SURPRISE: {bits} bits. My top guess was right', [
  [1, '{yourMove}. I had that at {pct}. No news.', 'lowBits'],
  [2, 'As expected. That tells me little, which is fine.', 'lowBits'],
  [3, '{yourMove}. My top guess. I am surprised {howSurprised}.'],
  [4, 'I saw that coming. So far I have guessed you {hitPct} of the time.'],
  [5, 'Yes. A move I expected carries almost no news.', 'lowBits'],
  [6, '{yourMove}. My picture of you holds for another move.'],
  [7, 'Right on my guess. Either I know you, or the position left you no choice.', 'forced']]],
[7, 'surprisedLittle', 'SURPRISE: {bits} bits. I update my model of you', [
  [1, '{yourMove}. I had {predTop} first. Yours was my number {rank}.'],
  [2, 'Not my top guess. I gave that {pct}.'],
  [3, 'Hm. I expected {predTop}. I am surprised {howSurprised}.'],
  [4, '{yourMove}. That was on my list, lower down.', 'rank2to5'],
  [5, 'I leaned towards {predTop}. I must change my picture of you slightly.'],
  [6, 'A little news. I had that at {pct}.'],
  [7, 'So you are that kind of player. Noted, lightly.']]],
[8, 'surprisedLot', 'SURPRISE: {bits} bits. A large prediction error', [
  [1, '{yourMove}. I gave that {pct}. That is real news.'],
  [2, 'I did not see that. I expected {predTop}. Give me a moment.'],
  [3, 'Surprised {howSurprised}. I have to think again from the start.'],
  [4, 'That was hardly on my list. Either you see further than I do, or one of us is wrong.'],
  [5, '{yourMove}. My guess for you was poor. I am changing it.'],
  [6, 'You did not do what I predicted. That is the surest sign I am not playing myself.'],
  [7, 'A big surprise. My guess was {predTop}. I have to plan again.'],
  [8, 'I had that at {pct}. My picture of you has to change.']]],
[9, 'myPawn', 'A SLOW STATE HAS CHANGED: it sets the scene for the fast ones', [
  [1, 'A pawn. That one I cannot take back. Stairs you can come down again. A broken window stays broken.'],
  [2, 'Pawn forward. It will never stand on that square again.'],
  [3, 'That was a window. Everything before it this stretch was stairs.', 'stretchStairs'],
  [4, 'I have just done something I cannot undo. I looked at it longer than the others.', 'extended'],
  [5, 'Pawn to {sq}. The count of quiet moves goes back to nought.'],
  [6, 'My pieces can come home. That pawn cannot.'],
  [7, 'A slow move. It will still be shaping this game when my knight has been round the board twice.'],
  [8, 'The shape of the board has changed for good. Small change. For good, though.']]],
[10, 'yourPawn', 'THE CONTEXT HAS CHANGED: a slower state sets the scene for faster ones', [
  [1, 'A pawn. You cannot have that back, you know.'],
  [2, 'That was a window. I will be looking through it for the rest of the game.'],
  [3, 'Your pawn has moved on. The quiet count starts again from nought.'],
  [4, 'You have changed the slow part of the board. The fast part has to live with it.'],
  [6, '{quiet} quiet moves, and then that. The board is a different shape now.', 'quietSome'],
  [7, 'A choice you cannot come back from. Good. Those are the ones that make a game.']]],
[11, 'capture', 'A SLOW STATE HAS CHANGED: material', [
  [1, 'I take your {piece}. It does not come back.', 'iMoved'],
  [2, '{myMove}. One fewer on the board, for good.', 'iMoved'],
  [3, 'Taken. By the usual count I am now {matWord}.', 'iMoved'],
  [4, 'That is off the board. There are {total} pieces left and there will never be more.', 'iMovedNoPromo'],
  [5, 'You take my {piece}. Gone for good. I expected that at {pct}.', 'youMoved'],
  [6, 'Ah. That {piece} is not coming back. By the usual count you are {matWordYou}.', 'youMoved'],
  [7, 'Taken. The game is simpler now and cannot get less simple.', 'youMoved'],
  [8, 'You have my {piece}. I knew it might happen. Knowing did not keep it on the board.', 'youMovedLikely']]],
[12, 'check', 'UNCERTAINTY FALLS: {nLegal} possible replies', [
  [1, 'Check. You have {nLegal} moves now.', 'iMoved'],
  [2, 'Check. I have made your next move much easier to guess.', 'iMovedFew'],
  [3, 'Check. For one move I know nearly all of what you can do.', 'iMovedFew'],
  [4, 'Check. A narrow door. {nLegal} ways through.', 'iMoved'],
  [5, 'Check to me. {nLegal} moves open. You know them as well as I do.', 'youMoved'],
  [6, 'I am in check. My choice is small and you can read it.', 'youMovedFew'],
  [7, 'Check. For this move I am very easy to predict.', 'youMovedFew'],
  [8, 'You have narrowed me to {nLegal}. Well done.', 'youMoved']]],
[13, 'castling', 'THE STATE IS MORE THAN THE BOARD: the record carries the rest', [
  [1, 'Castled. A piece move, yet I cannot undo it. Chess has a few of those.', 'iCastled'],
  [2, 'King tucked in. That was a window dressed as a staircase.', 'iCastled'],
  [3, 'You have castled. One move, two pieces, no way back.', 'youCastled'],
  [4, 'My king has stepped. I can step it back, and the board will look the same, and it will not be the same: I can never castle now.', 'iLostKing'],
  [5, 'You moved your rook. You have given up castling on that side for good. The board does not show it. The game remembers.', 'youLostRook'],
  [6, 'Castled. The king’s house is built. I will not be moving it again cheaply.', 'iCastled']]],
[14, 'repetition', 'NOTHING NEW TO PREDICT: the same position gives the same predictions', [
  [1, 'We have been here before. Up the stairs and down again.'],
  [2, 'Same position, second time. We have moved a lot and gone nowhere.'],
  [3, 'This is the stairs. Either of us can keep climbing them. Neither of us gets anywhere.'],
  [4, 'Twice now. If it comes a third time, the game is drawn here.'],
  [5, 'A piece out, a piece back. The board forgets. The count of moves does not.'],
  [7, 'All travel and no change. Shall one of us break a window?']]],
[15, 'quiet', 'THE SLOW LAYER HOLDS: the fast layer moves inside it', [
  [1, '{quietNow} moves with no pawn moved and nothing taken. All stairs.', 'allStairs'],
  [2, 'Nothing has changed for good in {quietNow} moves. Everything we have done, we could undo.', 'allStairs'],
  [3, 'A quiet stretch. The fast layer is busy. The slow layer has not stirred.', 'allStairs'],
  [4, '{quietNow} moves of pieces only. The pawns are holding the shape and we are moving about inside it.'],
  [5, 'If this count reaches {counterMax}, it is a draw here. Chess does not like stairs for ever.'],
  [6, 'We are both waiting for the other to break something.'],
  [7, 'Quiet. Nothing forces your hand here, so what you do is yours.', 'notCheck']]],
[16, 'phase', 'A SLOWER STATE STILL: it changes what the states below it mean', [
  [1, 'I would call this the {phaseWord} now. Nobody rang a bell.'],
  [2, 'Somewhere in the last few moves the board thinned out. No single move did it.'],
  [3, 'It is an endgame. My king was hiding. Now it should walk out. Same piece, new meaning.', 'endBand'],
  [4, 'The phase has turned. The same moves mean different things from here.'],
  [5, '{phaseWord}. I work this out from what is left on the board. It is my reading, not a rule.'],
  [6, 'Slower than the pawns, even: the kind of game this is has changed.'],
  [7, 'We are in the {phaseWord}. I must weigh my king differently now.']]],
[17, 'slowFact', 'CONTEXT FROM THE SLOW LEVEL: it shapes which fast moves make sense', [
  [2, 'The centre is locked, so I am going round the side. The pawns chose the road. I only chose the horse.', 'lockedKnight'],
  [3, 'That file is open, and my rook goes on it. The pawns that left it opened that road long ago.', 'rookOpen'],
  [5, 'If I stopped counting the pawn shape, my top move would be {altMove}. The slow facts chose for me.', 'slowFact'],
  [6, 'It is the {phaseWord}, so I value my king’s legs more than his walls.', 'endKing'],
  [7, 'You have a passed pawn. My count has to weigh it from now on.', 'yourPassed'],
  [8, 'Notice I am not thinking about the pawns. I am thinking inside them.', 'heldQuarter']]],
[18, 'yourBlunder', 'SURPRISE: {bits} bits. Your policy and my prediction of it parted', [
  [1, 'I think that loses something. I may be wrong. Watch.'],
  [2, 'Ah. By my count that costs you about {swingWord}. Have a look at {refute}.'],
  [3, 'I did not expect that, and I do not think you will like what comes next.', 'notHit'],
  [4, 'That one was a window. In a real game it stays broken. Here you may mend it once.', 'takeBackWindow'],
  [5, 'I gave that {pct} because I thought it too costly. Let us see if I was right.'],
  [6, 'It happens to every bird. The move after a slip matters more than the slip.'],
  [7, 'I needed to look {depth} moves ahead to see that. I only just did.'],
  [8, 'That is the sort of move that teaches. It is teaching me how far you look.']]],
[19, 'myMistake', 'SURPRISE at your reply: {bits} bits. My model was wrong', [
  [1, 'I was wrong. I gave your reply {pct} and built my move on that.'],
  [2, 'My last move was a mistake. I was {sureLast}, too. Sure and wrong.', 'wasSure'],
  [3, 'I did not look far enough. I looked {depth} moves ahead.'],
  [4, 'That was my slip. I cannot have it back either.'],
  [5, 'I predicted you badly and I am paying for it. Fair.'],
  [6, 'My picture of you was wrong. It has changed a little.'],
  [7, 'A bad move, made with confidence. The two can go together.', 'wasSure']]],
[20, 'ask', 'YOUR GUESS ABOUT ME, scored as surprise in bits', [
  [1, 'Before I move: what would you do in my place? Tap it. I will tell you how close you were.'],
  [2, 'Your turn to guess me. I have been guessing you all game.'],
  [3, 'I have {nKept} moves in mind. Can you name one?', 'keptSome'],
  [4, 'I know my move. Do you? Point to it.'],
  [5, 'Try being me for a moment. Small head, short look-ahead.'],
  [6, 'You have a picture of me by now. Let us test it.'],
  [7, 'Guess first, then watch. A lot of science starts that way.']]],
[21, 'guessed', 'YOUR SURPRISE AT MY MOVE: {yourBits} bits. MY POLICY FOR YOUR GUESS: {pctGuess}', [
  [1, 'Yes. {myMove}. I had that at {pct}. You read me.', 'hit'],
  [2, 'That is my move. You were hardly surprised at all, and nor was I.', 'hitLow'],
  [3, 'Right. We agree. That is either two good players or one obvious move.', 'hit'],
  [4, 'Close. I looked at {guess} and gave it {pctGuess}. I played {myMove} at {pct}.', 'gFair'],
  [5, '{guess} was my number {rank}. Had I played it, I would have been a little surprised at myself.', 'gMid'],
  [6, '{guess}? I gave that {pctGuess}. If I had played it, something would be wrong with me.', 'gLow'],
  [7, 'Not that one. {dropWhy}. I played {myMove}.', 'gDropped']]],
[22, 'promotion', 'A SLOW STATE BECOMES A FAST ONE', [
  [1, 'The pawn arrives. The slowest piece on the board becomes the fastest.', 'queen'],
  [2, 'A row of windows, and at the end of them, a queen.', 'queen'],
  [3, 'Your pawn is through. It cannot go back to being a pawn, and it will not want to.', 'youMoved'],
  [4, 'Promoted. Every step it took was one it could not undo. They have added up.'],
  [5, 'That pawn never once went backwards. Look at it now.'],
  [6, 'A new queen. The slow layer has just rewritten the fast one.', 'queen']]],
[23, 'winning', 'RISK: {riskBits} bits from my preferred outcomes', [
  [1, 'By my count I am ahead. Counts have been wrong before.', 'notOver'],
  [2, 'I am {matWord}. That does not move on its own. I still have to play.', 'notOverUp'],
  [3, 'I think this is going my way. I say think.', 'notOver'],
  [4, 'Checkmate. Thank you for the game. You surprised me {nBig} times.', 'mateBig'],
  [5, 'That is mate. It took {moveNo} moves to get here.', 'mate'],
  [7, 'I have the easier game now. You could still find something I have not looked at.', 'notOver']]],
[24, 'losing', 'MEAN SURPRISE AT YOUR MOVES: {meanBits} bits', [
  [1, 'By my count you are ahead. Well played.', 'notOver'],
  [2, 'I am losing, I think. I will keep looking for something you have not seen.', 'notOver'],
  [3, 'You have been hard for me to guess: {meanBits} bits a move, on average.', 'notOver'],
  [4, 'Checkmate. I guessed {hitPct} of your moves and it was not enough.', 'mate'],
  [5, 'Mate. You saw further than I did.', 'mate'],
  [6, 'I am {matWord}. I can still make this hard for you. It is all I have.', 'notOverDown'],
  [7, 'You have won this. The window I broke on move {n} was the wrong window.', 'mateWorstWindow']]],
[25, 'draw', null, [
  [1, 'A draw. {moveNo} moves, {pawnMoves} pawn moves, {captures} captures. None of it can be taken back.'],
  [2, 'Drawn. Neither of us found a way through.'],
  [3, 'Stalemate. I have no move and I am not in check. Chess calls that even.', 'stalemateMe'],
  [4, 'Three times in the same place. The stairs win.', 'threefold'],
  [5, 'One hundred quiet moves. Nothing changed for good, so the game stops here.', 'fiftyAllStairs'],
  [6, 'A draw. Two models, well matched.']]],
[26, 'learning', 'LEARNING: slower than move by move. My estimate of your precision: {gammaYou}', [
  [1, 'I have been rating you too low. I now expect your best move more often.', 'up'],
  [2, 'You keep finding the move I would find. I am sharpening my guess for you.', 'up'],
  [3, 'My picture of you has changed slowly, over the last {n} moves. Not on any one of them.', 'up'],
  [4, 'I cannot guess you. I am spreading my bets wider.', 'down'],
  [5, 'You are less tidy than I thought. I mean that kindly. I am widening my guess.', 'down'],
  [6, 'You choose more loosely than I thought a while ago.', 'down'],
  [7, 'Each move you make changes what I think you will do. Many moves together change what I think you are.']]],
[27, 'offer', null, [
  [1, 'Shall we stop for a minute? There is wine. There is a little cheese.'],
  [2, 'Nothing is hanging. A good moment for a cracker.', 'notCheck'],
  [3, 'The board will keep. That is the nice thing about a board.'],
  [4, '{moveNo} moves. A good moment for a perch and a glass.'],
  [5, 'Let us stop the clocks. The position will remember itself.'],
  [6, 'A break? I have things to say that are not moves.']]],
[28, 'probe', 'EPISTEMIC VALUE: expected information gain {gainBits} bits', [
  [1, 'That move is a question. Your answer will tell me what kind of player you are.'],
  [2, 'Not my strongest move by the count. I played it to find something out.'],
  [3, 'I have several pictures of you. Your reply to this will thin them out.'],
  [4, 'A waiting move. I am giving you the chance to show me something.', 'canUndoChosen'],
  [5, 'I gave up a little to learn a little. Fair trade, this early.', 'early']]],
[29, 'dial', 'PRIOR ON PRECISION, set from the pawns by the author’s rule: {factor}', [
  [1, 'A window just broke. By my rule I hold my plans more loosely now.', 'fellWindow'],
  [2, 'The pawns have come unstuck. I start from less trust in my plans now.', 'fell'],
  [3, 'More pawns are locked. I start from more trust in my plans.', 'rose'],
  [4, 'By my rule, locked pawns mean I lean harder on my plan. The rule was a bet. The notes say how the bet came out.', 'rose']]],
[30, 'forecast', 'PRECISION: {gamma}. Its starting point was {gamma0}', [
  [1, 'My last forecast was wrong. I expected {forecast} and I find {found}. I trust my plans less for now.', 'failed'],
  [2, 'I planned on one thing and met another. I will hold my next plan more loosely.', 'failed'],
  [3, 'That went as I forecast. I trust my plan a little more.', 'held']]]
];
/* said once by the bird that is to move when the break ends; situation number 31, no bracket */
var AFTER = [
  'The board kept our place. Boards are good at that.',
  'Where were we? Exactly where we left it. That is what a record is.',
  'Nothing moved while we talked. Only us.'];
RAW.push([31, 'afterBreak', null, AFTER.map(function (t, i) { return [i + 1, t]; })]);

var SITUATIONS = RAW.map(function (r) {
  return { id: r[0], key: r[1], theory: r[2], lines: r[3].map(function (l) { return { n: l[0], text: l[1], when: l[2] || null }; }) };
});
var SIT = {}; SITUATIONS.forEach(function (s) { SIT[s.id] = s; });

/* ------------------------------------------------------------------ the break: three short plays ------------------------------------------------------------------ */
var R = 0, T = 1;
var BREAK = [
{ id: 1, title: 'You are in my model and I am in yours',
  idea: 'Each bird carries a model of the other, and only the board passes between them.',
  watch: 'The folded card that stands between the birds, and how the listener goes still.',
  theory: 'IN THE SONG, A SHARED GENERATIVE MODEL. HERE, SHARED RULES ONLY. SENSORY ATTENUATION: ONE CANNOT SING AND LISTEN AT ONCE.',
  quote: { text: 'Crucially, when one bird was singing the other was listening.', cite: 'Friston and Frith (2015), A Duet for one' },
  note: null, blake: null,
  lines: [
  { who: T, text: '', cue: { name: 'screenUp', side: T } },
  { who: T, text: 'Before we start. Can you see what I am thinking?' },
  { who: R, text: 'I can see a blue tit and a glass of wine.' },
  { who: T, text: 'And in the game?' },
  { who: R, text: 'In the game I can see your moves. That is all that ever comes across this table. Your moves, my moves, and the board they leave.' },
  { who: T, text: 'So everything you know about me, you worked out from where I put my knight.' },
  { who: R, text: 'I have a small blue tit in my head. I ask it what it would do. Then you move, and I find out how good my small blue tit is.' },
  { who: T, text: 'I have a small robin. It is a little pompous.' },
  { who: R, text: 'Mine of you never sits still. Here is the trouble, though. My small blue tit must have a small robin in its head, or it could not guess me. And that one has a blue tit.' },
  { who: T, text: 'Birds all the way down.' },
  { who: R, text: 'Two people worked on this, with birds like us, only singing. They found a way out. If you and I carry the same song, I need not model you at all. I just carry on with the song, and so do you. They called it a duet for one.' },
  { who: T, text: 'We do carry the same rules. We never argue about how the knight moves.' },
  { who: R, text: 'The same rules. Not the same wish. In the song both birds want the same tune. In the game you would like my queen. So my small blue tit still has work to do.' },
  { who: T, text: 'One more thing from their birds. Neither could sing and listen at once.' },
  { who: R, text: 'No. When one sang, it turned its own hearing down. When it stopped, it turned it up. We do it too. Watch: I am talking, and you have gone still.' },
  { who: T, text: 'And now I am talking, and you have tilted your head.' },
  { who: R, text: '', cue: { name: 'screenDown', side: R } },
  { who: R, text: 'One of us makes the news. The other takes it in. Then we swap. Cheese?', cue: { name: 'bite', side: T }, when: 'cheese',
    else: { text: 'One of us makes the news. The other takes it in. Then we swap.' } }] },
{ id: 2, title: 'What you cannot take back',
  idea: 'Some acts can be undone and some cannot, and the ones that cannot set the scene for the ones that can.',
  watch: 'The two counts on the table.',
  theory: 'A HIERARCHY OF TIMESCALES: THE SLOW LEVEL GIVES THE CONTEXT FOR THE FAST ONE.',
  quote: null, note: 'Undone or not undone is chess law, and the author’s reading. It is not in the papers.', blake: null,
  lines: [
  { who: T, text: '', cue: { name: 'nudge', side: T } },
  { who: R, text: 'You keep pushing that glass out and pulling it back.' },
  { who: T, text: '', cue: { name: 'nudge', side: T } },
  { who: T, text: 'I am thinking. Out, back. It ends where it started. Nothing lost.' },
  { who: R, text: 'Like your knight. Out to the edge, back home. Twenty moves of that and the board would look just as it did.' },
  { who: T, text: 'Stairs. You can go up and down stairs all day.' },
  { who: R, text: 'And that?', cue: { name: 'snap', side: R }, when: 'cracker', else: { text: 'And that cracker, from before?' } },
  { who: T, text: 'That is a cracker in two halves.' },
  { who: R, text: 'Put it back.' },
  { who: T, text: '...No.' },
  { who: R, text: 'That is a pawn move. A pawn goes forward and never back. So does a capture: the piece leaves the board and stays left. A broken window. You do not get to try it and see.' },
  { who: T, text: 'So I should move pawns less?' },
  { who: R, text: 'You should know which kind of move you are making. Look at the board. How many pawn moves so far?' },
  { who: T, text: '{pawnMoves}. And {pieceMoves} moves of pieces.', when: 'moves', else: { text: 'None yet. We have not started.' } },
  { who: R, text: 'The slow ones made the shape. The quick ones run about inside it. The pieces go where the pawns let them.', when: 'moves',
    else: { text: 'Then every window is still whole. Count them when we go back.' } },
  { who: T, text: 'The slow things hold the fast things.' },
  { who: R, text: 'They set the scene. And here is a catch for you. When I castle, no pawn moves and nothing is taken. Can I undo it?' },
  { who: T, text: 'No. So a few of the stairs are windows in disguise.' },
  { who: R, text: 'A few. The rules keep a note of those as well. The wine, by the way, is a window.', cue: { name: 'sip', side: R }, when: 'glass0',
    else: { text: 'A few. The rules keep a note of those as well. The wine, by the way, is a window.' } }] },
{ id: 3, title: 'Why bother being surprised',
  idea: 'A creature that only wanted no surprises would sit still. Good guessers go looking for the kind of surprise that teaches.',
  watch: 'The covered dish, and where the Robin keeps looking.',
  theory: 'EPISTEMIC VALUE: EXPECTED INFORMATION GAIN. THE PART OF EXPECTED FREE ENERGY THAT IS ABOUT FINDING OUT.',
  quote: null, note: null,
  blake: { text: 'You never know what is enough unless you know what is more than enough.', cite: 'William Blake, The Marriage of Heaven and Hell, plate 9' },
  lines: [
  { who: T, text: 'May I ask something rude? You try all game to guess me. You say so. Then when I do what you guessed, you look bored.' },
  { who: R, text: 'I say “no news”. It is not the same as bored. I am a drawing of a bird. I do not get bored.' },
  { who: T, text: 'But you would sooner be right.' },
  { who: R, text: 'I would sooner end up right. To end up right I have to find out where I am wrong. A move of yours that I fully expected teaches me nothing. One I half expected teaches me a good deal.' },
  { who: T, text: 'So you want to be surprised.' },
  { who: R, text: 'A little, and in a way I can use. If I wanted no surprise at all I would shut my eyes and sit in a dark box. Nothing unexpected in there. Nothing else in there either.' },
  { who: T, text: 'What is under that lid?' },
  { who: R, text: 'I do not know. Half and half it is more cheese.', when: 'lidOn', else: null },
  { who: T, text: 'You have cheese. You are looking at the lid.', when: 'lidOn', else: null },
  { who: R, text: 'I know what the cheese is. The lid is the only thing on this table I can still learn from.', when: 'lidOn',
    else: { text: 'I knew what the cheese was. The lid was the only thing on this table I could still learn from. A grape, as it turned out. I have stopped looking at it.' } },
  { who: R, text: 'Ah. A grape. Now I know that too, and I shall stop looking at it.', cue: { name: 'lid', side: R }, when: 'lidOn', else: null },
  { who: T, text: 'That is why you played that odd waiting move.', when: 'probe', else: { text: 'Is that why people open boxes?' } },
  { who: R, text: 'It was a question. Your answer told me what sort of player you are. It cost me a little. Finding out often does.', when: 'probe',
    else: { text: 'And letters. And doors. And why they ask each other things.' } },
  { who: T, text: 'And if you could guess every move I will ever make?' },
  { who: R, text: 'Then we would not need to play. And if I could guess none, it would be noise, and that is no game either. A game lives in between. So does a conversation.' },
  { who: T, text: 'It is an odd thing. Out of all the games that could have been, this one is happening. Once. And we are here to see it.' },
  { who: R, text: 'You were not handed this board to put up with. You were handed it to make something on. To being here, and to the grape.', cue: { name: 'clink', side: R } }] }
];

/* ------------------------------------------------------------------ small helpers ------------------------------------------------------------------ */
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function sqName(s) { return 'abcdefgh'[s & 7] + ((s >> 3) + 1); }
function comma(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function fix(n, d) { var s = n.toFixed(d); return /^-0(\.0+)?$/.test(s) ? s.slice(1) : s; }
function pct(p) { return p < 0.01 ? 'less than 1 per cent' : Math.round(p * 100) + ' per cent'; }
function pawns(cp) { var v = cp / 100, s = fix(Math.abs(v), 1); return (v < -0.049 ? '−' : '+') + s; }
function halves(cp) {
  var h = Math.round(Math.abs(cp) / 50) / 2;
  if (h <= 0.5) return 'about half a pawn';
  var words = { 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine' };
  if (h === 1) return 'about one pawn';
  if (h % 1 === 0 && words[h]) return 'about ' + words[h] + ' pawns';
  if (h % 1 !== 0 && words[Math.floor(h)]) return 'about ' + words[Math.floor(h)] + ' and a half pawns';
  return 'more than nine pawns';
}
/* a move in words from its SAN: "knight to f3", "pawn takes on d5", "castles short" */
function moveWords(san) {
  if (!san) return '';
  var s = san.replace(/[+#]/g, '');
  if (s === 'O-O-O') return 'castles long';
  if (s === 'O-O') return 'castles short';
  var m = /^([NBRQK])?([a-h]?[1-8]?)(x)?([a-h][1-8])(?:=([NBRQ]))?$/.exec(s);
  if (!m) return san;
  var out = (m[1] ? LETTER[m[1]] : 'pawn') + (m[3] ? ' takes on ' : ' to ') + m[4];
  if (m[5]) out += ' and becomes a ' + LETTER[m[5]];
  return out;
}
function howSurprised(b) { return b < 1 ? 'hardly at all' : b < 2 ? 'a little' : b < 3.3 ? 'somewhat' : 'a great deal'; }
function sureWord(p) { return p >= 0.9 ? 'nearly certain' : p >= 0.6 ? 'fairly sure' : p >= 0.35 ? 'in two minds' : 'torn'; }
/* material in words, from the pieces themselves so that the words are true */
function matWord(st, me) {
  var c = [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]], P = [0, 1, 3, 3, 5, 9, 0], i, d = 0;
  for (i = 0; i < st.pieces.length; i++) { var p = st.pieces[i]; if (p.alive) c[p.side][p.type]++; }
  for (i = 1; i < 6; i++) d += P[i] * (c[me][i] - c[1 - me][i]);
  if (d === 0) return { v: 0, s: 'level' };
  var up = d > 0 ? ' up' : ' down', a = d > 0 ? me : 1 - me, b = 1 - a, n = Math.abs(d);
  var dp = c[a][1] - c[b][1], dm = c[a][2] + c[a][3] - c[b][2] - c[b][3], dr = c[a][4] - c[b][4], dq = c[a][5] - c[b][5];
  var s;
  if (dm === 0 && dr === 0 && dq === 0 && dp === 1) s = 'a pawn' + up;
  else if (dm === 0 && dr === 0 && dq === 0 && dp === 2) s = 'two pawns' + up;
  else if (dp === 0 && dm === 1 && dr === 0 && dq === 0) s = 'a piece' + up;
  else if (dp === 0 && dm === -1 && dr === 1 && dq === 0) s = 'the exchange' + up;
  else s = n + (n === 1 ? ' point' : ' points') + up;
  return { v: d, s: s };
}

/* ------------------------------------------------------------------ create ------------------------------------------------------------------ */
function create(opts) {
  opts = opts || {};
  var K = opts.K || (root.BBCore && root.BBCore.K) || { CUES: {}, COUNTER_MAX: 100, BANDS: [{ name: 'full board' }, { name: 'middle' }, { name: 'endgame' }] };
  var set = { less: !!opts.less, theory: !!opts.theory, notation: !!opts.notation, slow: !!opts.slow };
  var rnd = mulberry32((opts.seed === undefined ? 1 : opts.seed) ^ 0x51ed270b);
  var S = { recent: [] };
  var n = 0, lastT = -1e9, lastState = null, used = {}, mem;

  function resetGame() {
    mem = { res: [null, null], chosen: [null, null], rec: null, greeted: false, s2: -1, own17: [-9, -9], myMoves: [0, 0],
      factor: [null, null], g26: [null, null], g26ply: [-99, -99], s30ply: [-99, -99], run23: [0, 0], run24: [0, 0], said23: [false, false], said24: [false, false],
      probe: false, extended: {} };
    brkFresh();
  }

  /* ---------------- the slots ---------------- */
  function mv(san) { return set.notation ? san : moveWords(san); }
  function ctxOf(st, me, x) {
    var c = { st: st, me: me, you: 1 - me, mind: st.minds[me], x: x || {}, sit: 0 };
    c.th = st.think && st.think.side === me && !st.think.human ? st.think : null;
    c.res = (x && x.res) || mem.res[me];
    c.rec = (x && x.rec) || st.last;
    c.trust = (x && x.trust) || (c.mind && c.mind.trust);
    c.ch = (x && x.chosen) || (c.th && c.th.chosen) || null;
    c.lines = c.th ? c.th.lines : [];
    c.rows = x && x.rows;
    if (c.rows) {
      var best = null, played = null;
      c.rows.forEach(function (r) { if (r.played) played = r; if (r.seeds > 0 && (!best || r.seeds > best.seeds)) best = r; });
      c.gRow = best; c.pRow = played; c.gHit = !!(best && played && best.uci === played.uci);
      c.gLine = null; c.gRank = 0;
      if (best) for (var i = 0; i < c.lines.length; i++) if (c.lines[i].uci === best.uci) { c.gLine = c.lines[i]; c.gRank = i + 1; }
    }
    return c;
  }
  function dropLine(c) {
    if (c.sit === 21) return c.gLine && c.gLine.dropped ? c.gLine : null;
    var d = null;
    c.lines.forEach(function (l) { if (l.dropped && (!d || l.worseBy < d.worseBy)) d = l; });
    return d;
  }
  function secondLine(c) { if (!c.ch) return null; for (var i = 0; i < c.lines.length; i++) if (c.lines[i].uci !== c.ch.uci) return c.lines[i]; return null; }
  function lastOwnRow(c) { var h = c.st.history; for (var i = Math.min(h.length, c.st.view) - 1; i >= 0; i--) if (h[i].side === c.me) return h[i]; return null; }
  function V(v, s) { return v === undefined || v === null || (typeof v === 'number' && !isFinite(v)) ? null : { v: v, s: s }; }
  var SL = {
    myMove: function (c) {
      if (c.sit === 21) return c.pRow ? V(c.pRow.san, mv(c.pRow.san)) : null;
      if (c.ch) return V(c.ch.san, mv(c.ch.san));
      return c.rec && c.rec.side === c.me ? V(c.rec.san, mv(c.rec.san)) : null;
    },
    yourMove: function (c) { return c.rec && c.rec.side === c.you ? V(c.rec.san, mv(c.rec.san)) : null; },
    second: function (c) { var l = secondLine(c); return l ? V(l.san, mv(l.san)) : null; },
    pct2: function (c) { var l = secondLine(c); return l ? V(l.p, pct(l.p)) : null; },
    predTop: function (c) { return c.res && c.res.expected ? V(c.res.expected, mv(c.res.expected)) : null; },
    dropMove: function (c) { var d = dropLine(c); return d ? V(d.san, mv(d.san)) : null; },
    refuteOwn: function (c) { var d = dropLine(c); return d && d.refutation ? V(d.refutation.san, mv(d.refutation.san)) : null; },
    dropWhy: function (c) {
      var d = dropLine(c); if (!d || !d.why) return null;
      if (d.why === 'losesPiece') return V(d.why, 'It loses a piece');
      if (d.why === 'losesPawn') return V(d.why, 'It loses a pawn');
      return V(d.worseBy, 'By my count it is worse by ' + halves(d.worseBy));
    },
    worseBy: function (c) { var d = dropLine(c); return d && d.worseBy > 0 ? V(d.worseBy, halves(d.worseBy)) : null; },
    altMove: function (c) { return c.th && c.th.slowFact ? V(c.th.slowFact.altSan, mv(c.th.slowFact.altSan)) : null; },
    refute: function (c) { return c.res && c.res.refute ? V(c.res.refute.san, mv(c.res.refute.san)) : null; },
    guess: function (c) { return c.gRow ? V(c.gRow.san, mv(c.gRow.san)) : null; },
    pct: function (c) {
      if (c.sit === 21) return c.pRow ? V(c.pRow.pBird, pct(c.pRow.pBird)) : null;
      if (c.sit === 4 || c.sit === 5) return c.ch ? V(c.ch.p, pct(c.ch.p)) : null;
      return c.res ? V(c.res.p, pct(c.res.p)) : null;
    },
    pctTop: function (c) { return c.lines.length ? V(c.lines[0].p, pct(c.lines[0].p)) : null; },
    pctGuess: function (c) { return c.gRow ? V(c.gRow.pBird, pct(c.gRow.pBird)) : null; },
    yourBits: function (c) { return c.pRow ? V(c.pRow.bitsYou, fix(c.pRow.bitsYou, 1)) : null; },
    rank: function (c) { if (c.sit === 21) return c.gRank ? V(c.gRank, String(c.gRank)) : null; return c.res ? V(c.res.rank, String(c.res.rank)) : null; },
    bits: function (c) { return c.res ? V(c.res.bits, fix(c.res.bits, 1)) : null; },
    meanBits: function (c) { return c.mind.about && c.mind.about.observed > 0 ? V(c.mind.meanSurprise, fix(c.mind.meanSurprise, 1)) : null; },
    howSurprised: function (c) { return c.res ? V(c.res.bits, howSurprised(c.res.bits) + ' (' + fix(c.res.bits, 1) + ' bits' + (Math.round(Math.pow(2, c.res.bits)) >= 2 ? ', about 1 in ' + Math.round(Math.pow(2, c.res.bits)) : '') + ')') : null; },
    sure: function (c) { return c.ch ? V(c.ch.p, sureWord(c.ch.p)) : null; },
    sureLast: function (c) { var m = mem.chosen[c.me]; return m ? V(m.p, sureWord(m.p)) : null; },
    nLegal: function (c) {
      if (c.sit === 12 || c.sit === 1) return V(c.st.legalNow, String(c.st.legalNow));
      return c.th ? V(c.th.legal, String(c.th.legal)) : null;
    },
    nKept: function (c) { if (!c.lines.length) return null; var k = c.lines.filter(function (l) { return !l.dropped; }).length; return V(k, String(k)); },
    nodes: function (c) { return c.th ? V(c.th.nodes, comma(c.th.nodes)) : null; },
    depth: function (c) { return c.mind.depth > 0 ? V(c.mind.depth, String(c.mind.depth)) : null; },
    Hown: function (c) { return c.th ? V(c.th.entropyBits, fix(c.th.entropyBits, 1)) : null; },
    sq: function (c) { return c.rec ? V(c.rec.to, sqName(c.rec.to)) : null; },
    piece: function (c) { return c.rec && c.rec.takenType > 0 ? V(c.rec.takenType, TYPE_NAME[c.rec.takenType]) : null; },
    quiet: function (c) { var h = c.st.history, k = c.rec ? c.rec.ply - 2 : -1; var q = k >= 0 && h[k] ? h[k].counter : 0; return V(q, String(q)); },
    quietNow: function (c) { return V(c.st.layers.counter, String(c.st.layers.counter)); },
    counterMax: function () { return V(K.COUNTER_MAX, String(K.COUNTER_MAX)); },
    matWord: function (c) { var m = matWord(c.st, c.me); return V(m.v, m.s); },
    matWordYou: function (c) { var m = matWord(c.st, c.you); return V(m.v, m.s); },
    total: function (c) { var k = c.st.pieces.filter(function (p) { return p.alive; }).length; return V(k, String(k)); },
    phaseWord: function (c) { var b = K.BANDS[c.st.layers.band]; return b ? V(b.name, b.name) : null; },
    hitPct: function (c) { return c.mind.about && c.mind.about.observed > 0 ? V(c.mind.hitRate, pct(c.mind.hitRate)) : null; },
    nBig: function (c) { return V(c.mind.big, String(c.mind.big)); },
    swingWord: function (c) { return c.res && c.res.costCp > 0 ? V(c.res.costCp, halves(c.res.costCp)) : null; },
    n: function (c) {
      if (c.sit === 24) return c.mind.worst ? V(c.mind.worst.ply, String(c.mind.worst.ply)) : null;
      var k = c.st.head - mem.g26ply[c.me]; return mem.g26ply[c.me] >= 0 ? V(k, String(k)) : null;
    },
    moveNo: function (c) { return V(c.st.head, String(c.st.head)); },
    pawnMoves: function (c) { return V(c.st.counts.pawnMoves, String(c.st.counts.pawnMoves)); },
    pieceMoves: function (c) { return V(c.st.counts.pieceMoves, String(c.st.counts.pieceMoves)); },
    captures: function (c) { return V(c.st.counts.captures, String(c.st.counts.captures)); },
    gamma: function (c) { var g = c.sit === 30 ? (c.trust && c.trust.gamma) : (c.th ? c.th.gamma : null); return V(g, g === null || g === undefined ? '' : fix(g, 1)); },
    gamma0: function (c) { return c.trust ? V(c.trust.gamma0, fix(c.trust.gamma0, 1)) : null; },
    factor: function (c) { return c.trust ? V(c.trust.factor, '× ' + fix(c.trust.factor, 1)) : null; },
    gammaYou: function (c) { return c.mind.about ? V(c.mind.about.meanGamma, fix(c.mind.about.meanGamma, 1)) : null; },
    forecast: function (c) { return c.trust && c.trust.forecast !== null ? V(c.trust.forecast, pawns(c.trust.forecast)) : null; },
    found: function (c) { return c.trust && c.trust.found !== null ? V(c.trust.found, pawns(c.trust.found)) : null; },
    riskBits: function (c) { var r = lastOwnRow(c); return r && r.risk !== null ? V(r.risk, fix(r.risk / LN2, 2)) : null; },
    gainBits: function (c) { var p = c.x.probe || (c.th && c.th.probe); return p ? V(p.gain, fix(p.gain / LN2, 2)) : null; },
    gaveUpBits: function (c) { var p = c.x.probe || (c.th && c.th.probe); return p ? V(p.gaveUp, fix(p.gaveUp / LN2, 2)) : null; }
  };

  /* ---------------- the conditions a line may carry ---------------- */
  function stretchBefore(c, incl) {   /* rows of the stretch before the last move (or the open stretch when incl) */
    var h = c.st.history, end = Math.min(h.length, c.st.view) - (incl ? 0 : 1), out = [];
    for (var i = end - 1; i >= 0; i--) { if (h[i].resetsCounter) break; out.push(h[i]); }
    return out;
  }
  function has(rec, kind) { return !!rec && rec.kinds.indexOf(kind) >= 0; }
  function mine(c) { return !!c.rec && c.rec.side === c.me; }
  function typeAt(c, sq) { var id = c.st.board[sq]; return id >= 0 ? c.st.pieces[id].type : 0; }
  var W = {
    keptSome: function (c) { var k = SL.nKept(c); return !!k && k.v >= 2; },
    keptClose: function (c) { if (!c.ch) return false; var k = c.lines.filter(function (l) { return !l.dropped && Math.abs(l.p - c.ch.p) < 0.1; }).length; return k >= 2 && k === SL.nKept(c).v; },
    rank1: function (c) { return !!c.ch && c.ch.rank === 1; },
    visFirst: function (c) { return c.st.human === 0 && c.st.head === 0; },
    whyLoses: function (c) { var d = dropLine(c); return !!d && (d.why === 'losesPiece' || d.why === 'losesPawn'); },
    secondFar: function (c) { var l = secondLine(c); return !!l && l.p <= 0.2; },
    secondClose: function (c) { var l = secondLine(c); return !!l && !!c.ch && Math.abs(l.p - c.ch.p) < 0.05; },
    dice: function (c) { return c.st.agent.act === 'sample' && !!c.ch && c.ch.rank > 1; },
    lowBits: function (c) { return !!c.res && c.res.bits < 1.5; },
    forced: function (c) { return !!c.res && (c.res.of <= 3 || c.res.p >= 0.8); },
    rank2to5: function (c) { return !!c.res && c.res.rank >= 2 && c.res.rank <= 5; },
    notHit: function (c) { return !!c.res && !c.res.hit; },
    stretchStairs: function (c) { var r = stretchBefore(c, false); return r.length >= 1 && r.every(function (x) { return x.canUndo; }); },
    extended: function (c) { var h = c.st.history, r = c.rec && h[c.rec.ply - 1]; return !!r && r.extended === true; },
    quietSome: function (c) { var q = SL.quiet(c); return !!q && q.v >= 2; },
    iMoved: mine,
    iMovedNoPromo: function (c) { return mine(c) && !c.rec.promo; },
    youMoved: function (c) { return !!c.rec && c.rec.side === c.you; },
    youMovedLikely: function (c) { return !!c.rec && c.rec.side === c.you && !!c.res && c.res.p >= 0.2; },
    iMovedFew: function (c) { return mine(c) && c.st.legalNow <= 4; },
    youMovedFew: function (c) { return !!c.rec && c.rec.side === c.you && c.st.legalNow <= 4; },
    iCastled: function (c) { return mine(c) && !!c.rec.castle; },
    youCastled: function (c) { return !!c.rec && c.rec.side === c.you && !!c.rec.castle; },
    iLostKing: function (c) { return mine(c) && !c.rec.castle && c.rec.type === 6 && c.rec.kinds.length === 1 && has(c.rec, 'castling right lost'); },
    youLostRook: function (c) { return !!c.rec && c.rec.side === c.you && c.rec.type === 4 && c.rec.kinds.length === 1 && has(c.rec, 'castling right lost'); },
    allStairs: function (c) { var r = stretchBefore(c, true); return r.length >= 1 && r.every(function (x) { return x.canUndo; }); },
    notCheck: function (c) { return c.st.check < 0; },
    endBand: function (c) { return c.st.layers.band === 2; },
    lockedKnight: function (c) { if (!c.ch || !c.th || !c.th.slowFact || !c.st.slow.locked) return false; var f = c.ch.to & 7; return typeAt(c, c.ch.from) === 2 && (f <= 2 || f >= 5); },
    rookOpen: function (c) { return !!c.ch && typeAt(c, c.ch.from) === 4 && c.st.slow.openFiles.indexOf(c.ch.to & 7) >= 0 && (c.ch.from & 7) !== (c.ch.to & 7); },
    slowFact: function (c) { return !!c.th && !!c.th.slowFact; },
    endKing: function (c) { return c.st.layers.band === 2 && !!c.ch && typeAt(c, c.ch.from) === 6; },
    yourPassed: function (c) { return c.st.slow.passed.some(function (sq) { var id = c.st.board[sq]; return id >= 0 && c.st.pieces[id].side === c.you; }); },
    heldQuarter: function (c) { return c.st.fields.held > 0.25; },
    takeBackWindow: function (c) { return c.st.takeBacksLeft > 0 && !!c.rec && !c.rec.canUndo; },
    wasSure: function (c) { var m = mem.chosen[c.me]; return !!m && m.p >= 0.6; },
    hit: function (c) { return !!c.gHit; },
    hitLow: function (c) { return !!c.gHit && c.pRow.bitsYou < 1 && c.pRow.bitsBird < 1; },
    gFair: function (c) { return !c.gHit && !!c.gRow && c.gRow.pBird >= 0.05; },
    gMid: function (c) { return !c.gHit && !!c.gRow && c.gRow.pBird >= 0.25 && c.gRow.pBird < 0.5; },
    gLow: function (c) { return !c.gHit && !!c.gRow && c.gRow.pBird < 0.05; },
    gDropped: function (c) { return !c.gHit && !!c.gLine && c.gLine.dropped && !!c.gLine.why; },
    queen: function (c) { return !!c.rec && c.rec.promo === 5; },
    notOver: function (c) { return !c.st.over; },
    notOverUp: function (c) { return !c.st.over && matWord(c.st, c.me).v > 0; },
    notOverDown: function (c) { return !c.st.over && matWord(c.st, c.me).v < 0; },
    mate: function (c) { return c.st.over && c.st.result.reason === 'checkmate'; },
    mateBig: function (c) { return c.st.over && c.st.result.reason === 'checkmate' && c.mind.big > 0; },
    mateWorstWindow: function (c) { return c.st.over && c.st.result.reason === 'checkmate' && !!c.mind.worst && c.mind.worst.canUndo === false && c.mind.worst.swing < 0; },
    stalemateMe: function (c) { return c.st.result.reason === 'stalemate' && c.st.toMove === c.me; },
    threefold: function (c) { return c.st.result.reason === 'threefold repetition'; },
    fiftyAllStairs: function (c) { return c.st.result.reason === 'fifty-move rule' && W.allStairs(c); },
    up: function (c) { return c.x.dir > 0; }, down: function (c) { return c.x.dir < 0; },
    canUndoChosen: function (c) { return !!c.ch && !c.x.eventMove; },
    early: function (c) { return c.st.head < 30; },
    fell: function (c) { return c.x.dir < 0; }, rose: function (c) { return c.x.dir > 0; },
    fellWindow: function (c) { return c.x.dir < 0 && !!c.st.last && !c.st.last.canUndo; },
    failed: function (c) { return c.x.dir < 0; }, held: function (c) { return c.x.dir > 0; }
  };

  /* fill a template. Returns null when a slot has no value. */
  function fill(tpl, c, numbers) {
    var ok = true;
    var out = tpl.replace(/\{(\w+)\}/g, function (m, name) {
      var f = SL[name], r = f ? f(c) : null;
      if (!r || r.s === '') { ok = false; return ''; }
      numbers[name] = r.v; return r.s;
    });
    if (!ok) return null;
    if (!set.notation) out = out.replace(/(^|[.?:] )([a-z])/g, function (m, a, b) { return a === ': ' ? m : a + b.toUpperCase(); });
    return out;
  }

  function utter(sid, c) {
    var sit = SIT[sid]; c.sit = sid;
    var el = [], i;
    for (i = 0; i < sit.lines.length; i++) {
      var l = sit.lines[i];
      if (l.when && !(W[l.when] && W[l.when](c))) continue;
      var nums = {}, text = fill(l.text, c, nums);
      if (text === null) continue;
      el.push({ l: l, text: text, nums: nums });
    }
    if (!el.length) return null;
    var u = used[sid] || (used[sid] = {});
    var fresh = el.filter(function (e) { return !u[e.l.n]; });
    if (!fresh.length) { used[sid] = u = {}; fresh = el; }
    var pick = fresh[Math.floor(rnd() * fresh.length)];
    u[pick.l.n] = true;
    var theory = null;
    if (sit.theory) { var tn = {}, t = fill(sit.theory, c, tn); if (t !== null) { theory = t; for (var k in tn) pick.nums[k] = tn[k]; } }
    return { n: ++n, who: c.me, situation: sid, variant: pick.l.n, text: pick.text, theory: theory, numbers: pick.nums, ply: c.st.head };
  }

  /* ---------------- feed ---------------- */
  var ALWAYS = { 1: 1, 20: 1, 21: 1, 27: 1, 31: 1 };
  var LESS = { 6: 1, 7: 1, 8: 1, 9: 1, 10: 1, 11: 1, 12: 1, 13: 1, 22: 1, 23: 1, 24: 1, 25: 1, 28: 1 };
  function isEventMove(st, ch) {   /* will the chosen move itself be an event with its own line? */
    if (!ch) return false;
    var id = st.board[ch.from], t = id >= 0 ? st.pieces[id].type : 0;
    return t === 1 || st.board[ch.to] >= 0 || /[+#x=]|O-O/.test(ch.san);
  }
  S.feed = function (events, st, now) {
    lastState = st;
    if (!mem) resetGame();
    if (!events || !events.length) return [];
    var speakers = st.mode === 'play' && st.human >= 0 ? [1 - st.human] : [0, 1];
    var cands = [], i, e;
    function add(pri, sid, me, x, exempt) { if (speakers.indexOf(me) >= 0 && st.minds[me].kind !== 'visitor') cands.push({ pri: pri, sid: sid, me: me, x: x || {}, exempt: !!exempt, r: rnd() }); }
    for (i = 0; i < events.length; i++) {
      e = events[i];
      if (e.type === 'newgame') {
        if (st.head === 0) { resetGame(); used = {}; if (st.mode === 'play' && st.human >= 0) add(50, 1, 1 - st.human, {}, true); }
      } else if (e.type === 'line') {
        var th = st.think;
        if (th && !th.human && th.ms > 1000 && mem.s2 !== e.ply) add(60, 2, th.side, { s2: e.ply });
      } else if (e.type === 'chosen') {
        mem.chosen[e.side] = { p: e.chosen.p, san: e.chosen.san, ply: e.ply };
        mem.myMoves[e.side]++;
        if (e.probe) mem.probe = true;
        var em = isEventMove(st, e.chosen), x = { chosen: e.chosen, probe: e.probe, eventMove: em };
        if (e.probe) add(15, 28, e.side, x);
        else if (!em) {
          var dropped = st.think && st.think.lines.some(function (l) { return l.dropped; });
          if (dropped) add(40, 3, e.side, x);
          if (e.chosen.p >= 0.6) add(40, 4, e.side, x);
          if (e.chosen.p < 0.35) add(40, 5, e.side, x);
          if (mem.myMoves[e.side] - mem.own17[e.side] >= 4) add(40, 17, e.side, x);
        }
      } else if (e.type === 'move') {
        mem.rec = e.rec;
        var r = e.rec, me = r.side;
        if (r.check && !r.mate) add(1, 12, me, { rec: r });
        if (r.promo > 0) add(2, 22, me, { rec: r });
        if (r.takenId >= 0) add(3, 11, me, { rec: r });
        if (r.castle || has(r, 'castling right lost')) add(4, 13, me, { rec: r });
        if (has(r, 'pawn move')) add(5, 9, me, { rec: r });
        [0, 1].forEach(function (w) {
          if (st.layers.repeats === 2 && !st.over) add(22, 14, w, { rec: r });
          if (!st.over && [20, 40, 60, 80].indexOf(r.counter) >= 0) add(24, 15, w, { rec: r });
        });
      } else if (e.type === 'surprise') {
        var w = e.watcher, res = e.result; mem.res[w] = res;
        var rec = mem.rec && mem.rec.ply === e.ply ? mem.rec : st.last, x2 = { rec: rec, res: res };
        if (rec && rec.side !== w) {
          if (rec.check && !rec.mate) add(1, 12, w, x2);
          if (rec.promo > 0) add(2, 22, w, x2);
          if (rec.takenId >= 0) add(3, 11, w, x2);
          if (rec.castle || has(rec, 'castling right lost')) add(4, 13, w, x2);
          if (has(rec, 'pawn move')) add(5, 10, w, x2);
        }
        if (res.bits > 3.3) add(7, 8, w, x2);
        if (st.mode === 'play' && rec && rec.side === st.human && res.costCp >= 200 && res.refute) add(8, 18, w, x2);
        if (res.hit) add(30, 6, w, x2);
        else if (res.bits >= 1.5 && res.bits <= 3.3) add(30, 7, w, x2);
      } else if (e.type === 'trust') {
        var s = e.side, t = e.trust, md = st.minds[s], xt = { trust: t };
        if (mem.factor[s] === null) mem.factor[s] = t.factor;
        else if (Math.abs(t.factor - mem.factor[s]) >= 0.15) add(6, 29, s, { trust: t, dir: t.factor > mem.factor[s] ? 1 : -1, factorNow: t.factor });
        if (st.head - mem.s30ply[s] >= 6 && t.forecast !== null && t.found !== null) {
          if (t.gamma < 0.6 * t.gamma0 && t.found < t.forecast - 50) add(6, 30, s, { trust: t, dir: -1 });
          else if (t.gamma > 1.15 * t.gamma0 && Math.abs(t.found - t.forecast) <= 50) add(6, 30, s, { trust: t, dir: 1 });
        }
        if (md.swing !== null && md.swing <= -200 && mem.res[s] && mem.res[s].p < 0.2) add(8, 19, s, xt);
        mem.run23[s] = md.score !== null && md.score >= 300 ? mem.run23[s] + 1 : 0;
        mem.run24[s] = md.score !== null && md.score <= -300 ? mem.run24[s] + 1 : 0;
        if (mem.run23[s] >= 3 && !mem.said23[s]) add(35, 23, s, xt);
        if (mem.run24[s] >= 3 && !mem.said24[s]) add(35, 24, s, xt);
      } else if (e.type === 'band') {
        speakers.forEach(function (w) { add(9, 16, w, {}); });
      } else if (e.type === 'ask') {
        add(0, 20, e.side, {}, true);
      } else if (e.type === 'guessed') {
        if (st.think) add(0, 21, st.think.side, { rows: e.rows }, true);
      } else if (e.type === 'belief') {
        var wb = e.watcher, g = e.about.meanGamma;
        if (mem.g26[wb] === null) { mem.g26[wb] = g; mem.g26ply[wb] = st.head; }
        else if ((g >= 1.5 * mem.g26[wb] || g <= mem.g26[wb] / 1.5) && st.head - mem.g26ply[wb] >= 8) add(45, 26, wb, { dir: g > mem.g26[wb] ? 1 : -1, gNow: g });
      } else if (e.type === 'interval') {
        var sp = speakers.length === 1 ? speakers[0] : st.toMove;
        if (e.what === 'offer') add(0, 27, sp, {}, true);
        if (e.what === 'end') add(0, 31, sp, {}, true);
      } else if (e.type === 'over') {
        var res2 = e.result;
        [0, 1].forEach(function (w) {
          if (res2.winner === w) add(0, 23, w, {}, true);
          else if (res2.winner === 1 - w) add(0, 24, w, {}, true);
          else add(0, 25, w, {}, true);
        });
      }
    }
    if (!cands.length) return [];
    var quiet = set.less || st.speed === 'brisk' || st.speed === 'instant' || st.mode !== 'play';
    cands = cands.filter(function (c) { return ALWAYS[c.sid] || !quiet || LESS[c.sid]; });
    cands.sort(function (a, b) { return a.pri - b.pri || a.r - b.r; });
    for (i = 0; i < cands.length; i++) {
      var c = cands[i];
      if (!c.exempt && now - lastT < 2500) continue;
      if (c.sid === 28 && !st.agent.epi) continue;
      var u = utter(c.sid, ctxOf(st, c.me, c.x));
      if (!u) continue;
      lastT = now;
      if (c.sid === 1) mem.greeted = true;
      if (c.sid === 2) mem.s2 = c.x.s2;
      if (c.sid === 17) mem.own17[c.me] = mem.myMoves[c.me];
      if (c.sid === 23) mem.said23[c.me] = true;
      if (c.sid === 24) mem.said24[c.me] = true;
      if (c.sid === 26) { mem.g26[c.me] = c.x.gNow; mem.g26ply[c.me] = st.head; }
      if (c.sid === 29) mem.factor[c.me] = c.x.factorNow;
      if (c.sid === 30) mem.s30ply[c.me] = st.head;
      S.recent.push(u); if (S.recent.length > 3) S.recent.shift();
      return [u];
    }
    return [];
  };
  S.set = function (o) { for (var k in o) if (k in set) set[k] = !!o[k]; };
  S.settings = function () { return { less: set.less, theory: set.theory, notation: set.notation, slow: set.slow }; };
  S.slots = function (st, events, who) {
    if (!mem) resetGame();
    var me = who === undefined ? (st.mode === 'play' && st.human >= 0 ? 1 - st.human : st.toMove) : who;
    var c = ctxOf(st, me, {}), out = {};
    for (var k in SL) { var r; try { r = SL[k](c); } catch (err) { r = null; } if (r) out[k] = r.v; }
    return out;
  };
  S.probePlayed = function () { return !!(mem && mem.probe); };

  /* ---------------- the break controller (3.10.3) ---------------- */
  var B, bq = [];
  function brkFresh() {
    B = { stage: 'off', t0: 0, dialogue: 0, idx: -1, line: -1, lineT0: 0, cur: null, cue: null, cueN: 0, cueDone: true,
      counts: { nudged: [0, 0], sips: [0, 0], snapped: 0, bites: 0, clinks: 0 }, wine: [1, 1], cheese: 4, lid: false, screen: false,
      seen: [false, false, false], crackers: 3, numbers: {} };
  }
  var BW = {
    moves: function () { return !!lastState && lastState.counts.moves > 0; },
    probe: function () { return !!mem && mem.probe; },
    cracker: function () { return B.crackers > 0; },
    lidOn: function () { return !B.lid; },
    cheese: function () { return B.cheese > 0; },
    glass0: function () { return B.wine[0] > 0; }, glass1: function () { return B.wine[1] > 0; }
  };
  function canCue(q) {
    if (q.name === 'snap') return B.crackers > 0;
    if (q.name === 'bite') return B.cheese > 0;
    if (q.name === 'sip') return B.wine[q.side] > 0;
    if (q.name === 'lid') return !B.lid;
    return true;
  }
  function cueHappen() {
    if (!B.cue || B.cueDone) return;
    B.cueDone = true;
    var q = B.cue, c = B.counts;
    if (q.name === 'nudge') c.nudged[q.side]++;
    else if (q.name === 'sip') { c.sips[q.side]++; B.wine[q.side] = Math.max(0, B.wine[q.side] - 0.125); }
    else if (q.name === 'snap') { c.snapped++; B.crackers--; }
    else if (q.name === 'bite') { c.bites++; B.cheese--; }
    else if (q.name === 'clink') c.clinks++;
    else if (q.name === 'lid') B.lid = true;
    else if (q.name === 'screenUp') B.screen = true;
    else if (q.name === 'screenDown') B.screen = false;
    bq.push({ name: q.name, side: q.side, n: q.n });
  }
  function cueTime(q) { var k = K.CUES[q.name] || { ms: 800 }; return k.sound || k.ms; }
  function brkFill(text) {
    var nums = {};
    var out = text.replace(/\{(\w+)\}/g, function (m, name) {
      var v = lastState ? lastState.counts[name] : 0; nums[name] = v; return String(v);
    });
    B.numbers = nums; return out;
  }
  function brkAdvance(now) {
    cueHappen();
    var d = BREAK[B.dialogue - 1];
    for (;;) {
      B.idx++;
      if (B.idx >= d.lines.length) { B.stage = 'after'; B.t0 = now; B.seen[B.dialogue - 1] = true; B.cur = null; B.cue = null; return; }
      var en = d.lines[B.idx], use = en;
      if (en.when && !(BW[en.when] && BW[en.when]())) {
        if (en.else === null || en.else === undefined) continue;
        use = { who: en.who, text: en.else.text, cue: en.else.cue };
      }
      var cue = use.cue && canCue(use.cue) ? use.cue : null;
      if (use.text === '' && !cue) continue;
      B.cur = { who: use.who, text: use.text === '' ? '' : brkFill(use.text), raw: use.text };
      if (use.text !== '') B.line++;
      B.lineT0 = now;
      if (cue) { B.cue = { name: cue.name, side: cue.side, t0: now, n: ++B.cueN }; B.cueDone = false; }
      else B.cue = null;
      return;
    }
  }
  S.breakOffer = function () { if (!mem) resetGame(); if (B.stage === 'off') { B.stage = 'offer'; B.t0 = 0; } };
  S.breakStart = function (now) { if (!mem) resetGame(); B.stage = 'enter'; B.t0 = now; B.dialogue = 0; B.cur = null; B.cue = null; };
  S.breakChoose = function (d, now) {
    if (!mem) resetGame();
    if (!(d >= 1 && d <= 3)) return false;
    if (B.stage === 'off' || B.stage === 'offer' || B.stage === 'leave') return false;
    cueHappen();
    B.stage = 'play'; B.t0 = now; B.dialogue = d; B.idx = -1; B.line = -1; brkAdvance(now); return true;
  };
  S.breakNext = function (now) {
    if (B.stage === 'play') brkAdvance(now);
    else if (B.stage === 'after') { B.stage = 'menu'; B.t0 = now; B.dialogue = 0; }
  };
  S.breakMenu = function (now) { if (B.stage === 'play' || B.stage === 'after') { cueHappen(); B.stage = 'menu'; B.t0 = now; B.dialogue = 0; B.cur = null; B.cue = null; } };
  S.breakStop = function (now) {
    if (!mem) resetGame();
    cueHappen();
    if (B.stage === 'offer' || B.stage === 'off') { B.stage = 'off'; return; }
    B.stage = 'leave'; B.t0 = now; B.cur = null; B.cue = null; B.dialogue = 0; B.screen = false;
  };
  S.breakTick = function (now) {
    if (!mem) resetGame();
    if (B.stage === 'enter' && now - B.t0 >= 1400) { B.stage = 'menu'; B.t0 = now; }
    if (B.stage === 'leave' && now - B.t0 >= 1200) { B.stage = 'off'; B.t0 = now; }
    if (B.stage === 'play') {
      if (B.cue && !B.cueDone && now - B.cue.t0 >= cueTime(B.cue)) cueHappen();
      if (B.cur && B.cur.text === '') { if (now - B.lineT0 >= ((K.CUES[B.cue ? B.cue.name : ''] || { ms: 600 }).ms)) brkAdvance(now); }
      else if (B.cur && !set.slow) {
        var wait = Math.max(2500, 55 * B.cur.text.length);
        if (B.cue) wait = Math.max(wait, (K.CUES[B.cue.name] || { ms: 0 }).ms + 300);
        if (now - B.lineT0 >= wait) brkAdvance(now);
      }
    }
    var cueLive = B.cue && now - B.cue.t0 < (K.CUES[B.cue.name] || { ms: 800 }).ms ? B.cue : null;
    return { stage: B.stage, t: B.stage === 'offer' ? 0 : now - B.t0, dialogue: B.stage === 'play' || B.stage === 'after' ? B.dialogue : 0,
      line: B.line, lineT: B.stage === 'play' ? now - B.lineT0 : 0,
      speaker: B.stage === 'play' && B.cur && B.cur.text !== '' ? B.cur.who : -1,
      cue: B.stage === 'play' && cueLive ? { name: cueLive.name, side: cueLive.side, t0: cueLive.t0, n: cueLive.n } : null,
      counts: { nudged: B.counts.nudged.slice(), sips: B.counts.sips.slice(), snapped: B.counts.snapped, bites: B.counts.bites, clinks: B.counts.clinks },
      wine: B.wine.slice(), cheese: B.cheese, lid: B.lid, screen: B.screen, seen: B.seen.slice() };
  };
  /* what E prints: the line now being said, with the numbers it used */
  S.breakText = function () {
    if (B.stage !== 'play' || !B.cur || B.cur.text === '') return null;
    var d = BREAK[B.dialogue - 1], left = 0;
    for (var i = B.idx + 1; i < d.lines.length; i++) if (d.lines[i].text !== '') left++;
    return { who: B.cur.who, text: B.cur.text, numbers: B.numbers, dialogue: B.dialogue, line: B.line, idx: B.idx };
  };
  /* cues that have happened since the last call: E plays their sounds, once for each n */
  S.breakEvents = function () { var q = bq; bq = []; return q; };
  S.breakReset = function () { brkFresh(); };
  resetGame();
  return S;
}

/* The park, before the game (Act 2, section 4.1). The order and the birds match BBFlight.TIMELINE.lines. `say` is the song in letters, as
   BBSong.say(id) gives it; `text` is the translation, which is ours. The Blue Tit's contact chatter (B9) sounds the same six notes each time. */
var PARK = [
  { who: 1, id: 'B9', say: 'tsi-tsi-tsit, tee-tee-tee', text: 'Is he going to move?' },
  { who: 0, id: 'R9a', say: 'tswee-wirrl, tirrr-loo', text: 'He has been going to move since Tuesday.' },
  { who: 1, id: 'B9', say: 'tsi-tsi-tsit, tee-tee-tee', text: 'What is she thinking?' },
  { who: 0, id: 'R1', say: 'tseee, tsee, tloo-tloo, tirrrrl, loo', text: 'He cannot see inside her. She cannot see inside him.' },
  { who: 1, id: 'B1', say: 'tsee-tsee-tsu-hu-hu-hu-hu', text: 'So all they share is the board.' },
  { who: 1, id: 'B7', say: 'tsee-tsee-tserrrrr', text: 'Oh, come on.' },
  { who: 0, id: 'R8', say: 'tsee, loo, tsee, tloo, tsip, tirrl, tsee, looo', text: 'There. A pawn, one step.' },
  { who: 1, id: 'B9', say: 'tsi-tsi-tsit, tee-tee-tee', text: 'Can it go back?' },
  { who: 0, id: 'R6', say: 'tseee, tseee, tyoo, loo', text: 'Never. He has just remembered that.' },
  { who: 1, id: 'B3', say: 'tsee-tsee-tsee-sirrrrr', text: 'We could do this better.' },
  { who: 0, id: 'R7', say: 'tsee-tloo-tsiu, tirrrrrl, loo-loo', text: 'We could do it sooner.' },
  { who: 1, id: 'B1', say: 'tsee-tsee-tsu-hu-hu-hu-hu', text: 'Is there cheese?' },
  { who: 0, id: 'R9b', say: 'wirrl-tsee, tirr-tirr, loo', text: 'Up there. A little cheese. And wine.' },
  { who: 1, id: 'B10', say: 'tsit-sirrrr, tsi-tsi', text: 'Then why are we still here?' }
];

var api = { SITUATIONS: SITUATIONS, BREAK: BREAK, AFTER: AFTER, PARK: PARK, create: create,
  fmt: { moveWords: moveWords, pct: pct, pawns: pawns, halves: halves, fix: fix, comma: comma, sqName: sqName, howSurprised: howSurprised, sureWord: sureWord, matWord: matWord } };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.BBSpeech = api;
})(typeof window !== 'undefined' ? window : this);
