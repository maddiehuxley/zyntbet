// ============ Blackjack — Last One Standing ============
// No real money. Each round everyone antes a bet. Standard blackjack rules
// against a shared dealer. When you run out of credits, you're out.
// Last player with credits wins the game.

// ---------- State ----------
const state = {
  mode: 'solo',            // 'solo' or 'local'
  playerCount: 3,
  startCredits: 100,
  players: [],             // { id, name, isBot, credits, hand, bet, status, stood, out }
  deck: [],
  dealer: { hand: [], holeHidden: true },
  round: 1,
  turnIndex: 0,            // whose turn it is among active players
  phase: 'betting',        // 'betting' | 'playing' | 'dealer' | 'result'
  baseBet: 10,
};

// ---------- Setup screen wiring ----------
const setupScreen = document.getElementById('setup');
const gameScreen = document.getElementById('game');

document.getElementById('mode-seg').addEventListener('click', (e) => {
  const btn = e.target.closest('.seg-btn'); if (!btn) return;
  document.querySelectorAll('#mode-seg .seg-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  state.mode = btn.dataset.mode;
  renderNameInputs();
});

document.getElementById('count-seg').addEventListener('click', (e) => {
  const btn = e.target.closest('.seg-btn'); if (!btn) return;
  document.querySelectorAll('#count-seg .seg-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  state.playerCount = parseInt(btn.dataset.count, 10);
  renderNameInputs();
});

document.getElementById('credits-seg').addEventListener('click', (e) => {
  const btn = e.target.closest('.seg-btn'); if (!btn) return;
  document.querySelectorAll('#credits-seg .seg-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  state.startCredits = parseInt(btn.dataset.credits, 10);
});

function renderNameInputs() {
  const wrap = document.getElementById('names-wrap');
  wrap.innerHTML = '';
  if (state.mode === 'local') {
    wrap.classList.remove('hidden');
    for (let i = 0; i < state.playerCount; i++) {
      const input = document.createElement('input');
      input.type = 'text';
      input.placeholder = `Player ${i + 1} name`;
      input.dataset.idx = i;
      input.maxLength = 18;
      wrap.appendChild(input);
    }
  } else {
    wrap.classList.add('hidden');
  }
}
renderNameInputs();

document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('quit-btn').addEventListener('click', () => location.reload());
document.getElementById('play-again-btn').addEventListener('click', () => location.reload());

// ---------- Start game ----------
function startGame() {
  state.players = [];
  if (state.mode === 'solo') {
    state.players.push(makePlayer('You', false));
    const botNames = ['Nova', 'Atlas', 'Vex', 'Juno', 'Kai'];
    for (let i = 1; i < state.playerCount; i++) {
      state.players.push(makePlayer(botNames[i - 1], true));
    }
  } else {
    const inputs = document.querySelectorAll('#names-wrap input');
    inputs.forEach((inp, i) => {
      const name = inp.value.trim() || `Player ${i + 1}`;
      state.players.push(makePlayer(name, false));
    });
  }
  state.round = 1;
  setupScreen.classList.remove('active');
  gameScreen.classList.add('active');
  startRound();
}

function makePlayer(name, isBot) {
  return {
    id: Math.random().toString(36).slice(2, 8),
    name,
    isBot,
    credits: state.startCredits,
    hand: [],
    bet: 0,
    status: '',
    stood: false,
    out: false,
  };
}

// ---------- Deck ----------
const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];

function buildDeck() {
  const deck = [];
  // Use 4 decks shuffled together (common for blackjack)
  for (let d = 0; d < 4; d++) {
    for (const s of SUITS) for (const r of RANKS) deck.push({ rank: r, suit: s });
  }
  // Fisher-Yates
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function cardValue(rank) {
  if (rank === 'A') return 11;
  if (['J','Q','K'].includes(rank)) return 10;
  return parseInt(rank, 10);
}

function handScore(hand) {
  let total = 0, aces = 0;
  for (const c of hand) {
    total += cardValue(c.rank);
    if (c.rank === 'A') aces++;
  }
  while (total > 21 && aces > 0) { total -= 10; aces--; }
  return total;
}

function isBlackjack(hand) {
  return hand.length === 2 && handScore(hand) === 21;
}

// ---------- Round flow ----------
function startRound() {
  state.deck = buildDeck();
  state.dealer = { hand: [], holeHidden: true };
  state.phase = 'betting';
  state.turnIndex = 0;

  // Reset per-round state, skip busted-out players
  for (const p of state.players) {
    p.hand = [];
    p.bet = 0;
    p.stood = false;
    p.status = '';
    if (p.credits <= 0) p.out = true;
  }

  const active = state.players.filter(p => !p.out);
  if (active.length <= 1) {
    showGameOver();
    return;
  }

  // Ante — everyone bets the base bet (min of base or their credits)
  state.baseBet = Math.min(10, Math.max(5, ...active.map(p => 5)));
  for (const p of active) {
    p.bet = Math.min(state.baseBet, p.credits);
  }

  // Deal two cards to each player, two to dealer (one hidden)
  for (let i = 0; i < 2; i++) {
    for (const p of active) p.hand.push(state.deck.pop());
    state.dealer.hand.push(state.deck.pop());
  }

  // Mark blackjacks before turns begin
  for (const p of active) {
    if (isBlackjack(p.hand)) p.stood = true;
  }

  state.phase = 'playing';
  render();
  advanceTurn();
}

function advanceTurn() {
  const active = state.players.filter(p => !p.out);
  // find next player who hasn't stood or busted
  let found = -1;
  for (let i = 0; i < active.length; i++) {
    const idx = (state.turnIndex + i) % active.length;
    const p = active[idx];
    const s = handScore(p.hand);
    if (!p.stood && s < 21) { found = idx; break; }
  }

  if (found === -1) {
    // all done — dealer plays
    dealerTurn();
    return;
  }

  state.turnIndex = found;
  render();

  const current = active[state.turnIndex];
  if (current.isBot) {
    // small delay so the play feels paced
    setTimeout(() => botPlay(current), 700);
  }
}

function botPlay(bot) {
  // Simple strategy: hit if under 17, stand otherwise.
  // Slightly smarter: against dealer's upcard 7+, hit on soft 17.
  const score = handScore(bot.hand);
  if (score < 17) {
    bot.hand.push(state.deck.pop());
    render();
    const newScore = handScore(bot.hand);
    if (newScore >= 21) {
      bot.stood = true;
      setTimeout(nextActive, 500);
    } else {
      setTimeout(() => botPlay(bot), 650);
    }
  } else {
    bot.stood = true;
    setTimeout(nextActive, 400);
  }
}

function nextActive() {
  const active = state.players.filter(p => !p.out);
  state.turnIndex = (state.turnIndex + 1) % active.length;
  advanceTurn();
}

// Human actions
document.getElementById('hit-btn').addEventListener('click', () => {
  const active = state.players.filter(p => !p.out);
  const p = active[state.turnIndex];
  if (!p || p.isBot || p.stood) return;
  p.hand.push(state.deck.pop());
  const score = handScore(p.hand);
  render();
  if (score >= 21) {
    p.stood = true;
    setTimeout(nextActive, 500);
  }
});

document.getElementById('stand-btn').addEventListener('click', () => {
  const active = state.players.filter(p => !p.out);
  const p = active[state.turnIndex];
  if (!p || p.isBot || p.stood) return;
  p.stood = true;
  setTimeout(nextActive, 300);
});

// ---------- Dealer turn ----------
function dealerTurn() {
  state.phase = 'dealer';
  state.dealer.holeHidden = false;
  render();

  // Check if any players are still in (not all busted)
  const stillIn = state.players.some(p => !p.out && handScore(p.hand) <= 21);
  if (!stillIn) {
    setTimeout(resolveRound, 800);
    return;
  }

  const drawLoop = () => {
    const s = handScore(state.dealer.hand);
    if (s < 17) {
      state.dealer.hand.push(state.deck.pop());
      render();
      setTimeout(drawLoop, 600);
    } else {
      setTimeout(resolveRound, 700);
    }
  };
  setTimeout(drawLoop, 600);
}

// ---------- Resolve ----------
function resolveRound() {
  state.phase = 'result';
  const dealerScore = handScore(state.dealer.hand);
  const dealerBJ = isBlackjack(state.dealer.hand);
  const dealerBust = dealerScore > 21;

  const results = [];
  for (const p of state.players) {
    if (p.out) continue;
    const pScore = handScore(p.hand);
    const pBJ = isBlackjack(p.hand);

    let outcome;
    if (pScore > 21) outcome = 'bust';
    else if (pBJ && !dealerBJ) outcome = 'blackjack';
    else if (pBJ && dealerBJ) outcome = 'push';
    else if (dealerBust) outcome = 'win';
    else if (pScore > dealerScore) outcome = 'win';
    else if (pScore === dealerScore) outcome = 'push';
    else outcome = 'loss';

    // Apply payouts
    if (outcome === 'blackjack') {
      p.credits += Math.floor(p.bet * 1.5);
      p.status = 'bj';
    } else if (outcome === 'win') {
      p.credits += p.bet;
      p.status = 'win';
    } else if (outcome === 'push') {
      p.status = 'push';
    } else if (outcome === 'bust') {
      p.credits -= p.bet;
      p.status = 'bust';
    } else {
      p.credits -= p.bet;
      p.status = 'loss';
    }
    results.push({ name: p.name, outcome, score: pScore, delta: p.credits });
  }

  render();
  showRoundOverlay(results, dealerScore);
}

function showRoundOverlay(results, dealerScore) {
  const overlay = document.getElementById('round-overlay');
  const title = document.getElementById('overlay-title');
  const body = document.getElementById('overlay-body');

  title.textContent = `Round ${state.round} — Dealer: ${dealerScore}${dealerScore > 21 ? ' (bust)' : ''}`;

  body.innerHTML = results.map(r => {
    const label = ({
      win: 'Won',
      loss: 'Lost',
      push: 'Push',
      bust: 'Busted',
      blackjack: 'Blackjack!',
    })[r.outcome];
    return `<div class="result-line"><span>${escapeHtml(r.name)}</span><span>${label} • ${r.score}</span></div>`;
  }).join('');

  overlay.classList.remove('hidden');

  // Check if game should end now
  const stillAlive = state.players.filter(p => p.credits > 0);
  if (stillAlive.length <= 1) {
    document.getElementById('next-round-btn').textContent = 'See winner';
  } else {
    document.getElementById('next-round-btn').textContent = 'Next round';
  }
}

document.getElementById('next-round-btn').addEventListener('click', () => {
  document.getElementById('round-overlay').classList.add('hidden');
  // Mark anyone with 0 credits as out
  for (const p of state.players) if (p.credits <= 0) p.out = true;
  const alive = state.players.filter(p => !p.out);
  if (alive.length <= 1) {
    showGameOver();
    return;
  }
  state.round++;
  startRound();
});

function showGameOver() {
  state.phase = 'gameover';
  const overlay = document.getElementById('gameover-overlay');
  const title = document.getElementById('gameover-title');
  const body = document.getElementById('gameover-body');

  const alive = state.players.filter(p => !p.out);
  const winner = alive[0] || state.players.reduce((a, b) => (a.credits > b.credits ? a : b));
  title.textContent = `${winner.name} wins!`;

  const standings = [...state.players]
    .sort((a, b) => b.credits - a.credits)
    .map((p, i) => `<div class="result-line"><span>${i + 1}. ${escapeHtml(p.name)}</span><span>${p.credits} credits</span></div>`)
    .join('');
  body.innerHTML = standings;

  overlay.classList.remove('hidden');
}

// ---------- Render ----------
function render() {
  // Pot
  const pot = state.players.reduce((s, p) => s + (p.out ? 0 : p.bet), 0);
  document.getElementById('pot-value').textContent = pot;
  document.getElementById('round-label').textContent = `Round ${state.round}`;

  // Players
  const playersEl = document.getElementById('players');
  const active = state.players.filter(p => !p.out);
  const currentId = active[state.turnIndex]?.id;

  playersEl.innerHTML = state.players.map(p => {
    const isCurrent = p.id === currentId && state.phase === 'playing';
    const score = handScore(p.hand);
    const scoreTxt = p.hand.length ? `${score}${score > 21 ? ' (bust)' : ''}` : '';
    const badge = ({
      bj: '<span class="result-badge bj">Blackjack</span>',
      win: '<span class="result-badge win">Won</span>',
      loss: '<span class="result-badge loss">Lost</span>',
      push: '<span class="result-badge push">Push</span>',
      bust: '<span class="result-badge bust">Bust</span>',
    })[p.status] || '';

    const classes = ['player'];
    if (p.isBot) classes.push('bot');
    if (p.out) classes.push('out');
    if (isCurrent) classes.push('active');
    if (p.status === 'win' || p.status === 'bj') classes.push('winner');
    if (p.status === 'loss' || p.status === 'bust') classes.push('loser');

    return `
      <div class="${classes.join(' ')}">
        <div class="player-avatar">${escapeHtml(p.name.slice(0,1).toUpperCase())}</div>
        <div class="player-info">
          <div class="player-name">${escapeHtml(p.name)} ${badge}</div>
          <div class="player-meta">
            ${p.bet > 0 ? `<span class="bet">bet ${p.bet}</span>` : '—'}
            ${scoreTxt ? ` • ${scoreTxt}` : ''}
          </div>
        </div>
        <div class="player-credits">${p.credits}</div>
        <div class="player-hand">${p.hand.map(cardHTML).join('')}</div>
      </div>
    `;
  }).join('');

  // Dealer
  const dealerHand = document.getElementById('dealer-hand');
  dealerHand.innerHTML = state.dealer.hand.map((c, i) => {
    if (i === 1 && state.dealer.holeHidden) return cardBackHTML();
    return cardHTML(c);
  }).join('');

  const dealerTotalEl = document.getElementById('dealer-total');
  if (state.dealer.hand.length === 0) {
    dealerTotalEl.innerHTML = '';
  } else if (state.dealer.holeHidden) {
    const shown = state.dealer.hand[0];
    dealerTotalEl.innerHTML = `Showing <span class="val">${cardValue(shown.rank)}</span>`;
  } else {
    const s = handScore(state.dealer.hand);
    dealerTotalEl.innerHTML = `Total <span class="val">${s}${s > 21 ? ' (bust)' : ''}</span>`;
  }

  // Action bar
  const turnLabel = document.getElementById('turn-label');
  const actions = document.querySelector('#action-bar .actions');
  const betRow = document.getElementById('bet-row');
  betRow.classList.add('hidden'); // not used in v1 — auto-bet

  if (state.phase === 'playing') {
    actions.classList.remove('hidden');
    const cur = active[state.turnIndex];
    if (cur && !cur.isBot) {
      turnLabel.innerHTML = `<strong>${escapeHtml(cur.name)}</strong> — your move`;
      document.getElementById('hit-btn').disabled = false;
      document.getElementById('stand-btn').disabled = false;
    } else if (cur) {
      turnLabel.innerHTML = `${escapeHtml(cur.name)} is thinking…`;
      document.getElementById('hit-btn').disabled = true;
      document.getElementById('stand-btn').disabled = true;
    }
  } else if (state.phase === 'dealer') {
    actions.classList.add('hidden');
    turnLabel.textContent = 'Dealer plays…';
  } else {
    actions.classList.add('hidden');
    turnLabel.textContent = '';
  }
}

function cardHTML(c) {
  const red = c.suit === '♥' || c.suit === '♦';
  return `<div class="card ${red ? 'red' : ''}"><div class="rank">${c.rank}</div><div class="suit">${c.suit}</div></div>`;
}
function cardBackHTML() {
  return `<div class="card back"></div>`;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
}
