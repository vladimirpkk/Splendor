import { CARDS, NOBLES } from './cards.mjs';

const total = values => values.reduce((sum, value) => sum + value, 0);
const isColor = value => Number.isInteger(value) && value >= 0 && value < 5;
const clone = typeof structuredClone === 'function' ? structuredClone : value => JSON.parse(JSON.stringify(value));

function requireRule(condition, message) {
  if (!condition) throw new Error(message);
}

function validateBundle(bundle, holdings) {
  requireRule(Array.isArray(bundle) && bundle.length === 6, '请选择六种筹码的数量。');
  for (let i = 0; i < 6; i++) {
    requireRule(Number.isInteger(bundle[i]) && bundle[i] >= 0 && bundle[i] <= holdings[i],
      '所选筹码数量超出持有数量。');
  }
}

function transfer(counts, from, to) {
  for (let i = 0; i < counts.length; i++) {
    from[i] -= counts[i];
    to[i] += counts[i];
  }
}

function shuffled(items, random) {
  const deck = clone(items);
  for (let end = deck.length - 1; end > 0; end--) {
    const pick = Math.floor(random() * (end + 1));
    [deck[pick], deck[end]] = [deck[end], deck[pick]];
  }
  return deck;
}

function newPlayer() {
  return { tokens: Array(6).fill(0), bonuses: Array(5).fill(0), reserved: [], bought: [], nobles: [], score: 0 };
}

export function newGame(random = Math.random) {
  const decks = [1, 2, 3].map(tier => shuffled(CARDS.filter(card => card.tier === tier), random));
  return {
    players: [newPlayer(), newPlayer()],
    bank: [4, 4, 4, 4, 4, 5],
    market: decks.map(deck => deck.splice(-4)),
    decks,
    nobles: shuffled(NOBLES, random).slice(0, 3),
    turn: 0, round: 1, phase: 'action', finalRound: false, winner: null,
  };
}

export function quote(state, card) {
  const player = state.players[state.turn];
  const cost = card.cost.map((amount, i) => Math.max(0, amount - player.bonuses[i]));
  const pay = cost.map((amount, i) => Math.min(amount, player.tokens[i]));
  const goldNeeded = total(cost) - total(pay);
  return { cost, pay: [...pay, goldNeeded], canBuy: goldNeeded <= player.tokens[5] };
}

export function eligibleNobles(state) {
  const bonuses = state.players[state.turn].bonuses;
  return state.nobles.filter(noble => noble.cost.every((amount, i) => bonuses[i] >= amount));
}

function finishTurn(state) {
  const [first, second] = state.players;
  state.finalRound = first.score >= 15 || second.score >= 15;
  if (state.turn === 1 && state.finalRound) {
    const lead = first.score - second.score || second.bought.length - first.bought.length;
    state.winner = lead === 0 ? 'tie' : lead > 0 ? 0 : 1;
    state.phase = 'over';
    return;
  }
  if (state.turn === 1) state.round++;
  state.turn = 1 - state.turn;
  state.phase = 'action';
}

function awardNoble(state, noble) {
  const player = state.players[state.turn];
  state.nobles.splice(state.nobles.findIndex(tile => tile.id === noble.id), 1);
  player.nobles.push(noble);
  player.score += noble.points;
  finishTurn(state);
}

function settle(state) {
  if (total(state.players[state.turn].tokens) > 10) {
    state.phase = 'discard';
    return;
  }
  const eligible = eligibleNobles(state);
  if (eligible.length === 1) awardNoble(state, eligible[0]);
  else if (eligible.length > 1) state.phase = 'noble';
  else finishTurn(state);
}

function take(state, colors) {
  requireRule(Array.isArray(colors) && colors.length > 0 && colors.length <= 3, '请选择要拿取的宝石。');
  for (const color of colors) requireRule(isColor(color) && state.bank[color] > 0, '请选择宝石库中现有的普通宝石。');
  const distinct = new Set(colors).size;
  if (colors.length === 2 && distinct === 1) {
    requireRule(state.bank[colors[0]] >= 4, '拿两枚同色宝石前，该颜色须至少剩四枚。');
  } else {
    const available = state.bank.slice(0, 5).filter(amount => amount > 0).length;
    requireRule(distinct === colors.length && distinct === Math.min(3, available), '请选择三种不同颜色，库存不足时每种现有颜色各拿一枚。');
  }
  const player = state.players[state.turn];
  for (const color of colors) {
    state.bank[color]--;
    player.tokens[color]++;
  }
}

function removeMarketCard(state, id) {
  for (let row = 0; row < state.market.length; row++) {
    const slot = state.market[row].findIndex(card => card && card.id === id);
    if (slot < 0) continue;
    const card = state.market[row][slot];
    state.market[row][slot] = state.decks[row].pop() ?? null;
    return card;
  }
  throw new Error('这张牌不在当前牌市中。');
}

function reserve(state, action) {
  const player = state.players[state.turn];
  requireRule(player.reserved.length < 3, '最多可保留三张牌。');
  requireRule((action.id !== undefined) !== (action.tier !== undefined), '请选择一张公开牌或一个牌堆。');
  let card;
  if (action.tier !== undefined) {
    requireRule([1, 2, 3].includes(action.tier), '请选择有效牌堆。');
    card = state.decks[action.tier - 1].pop();
    requireRule(card, '该牌堆已经抽完。');
  } else {
    card = removeMarketCard(state, action.id);
  }
  player.reserved.push(card);
  if (state.bank[5] > 0) {
    state.bank[5]--;
    player.tokens[5]++;
  }
}

function buy(state, action) {
  const player = state.players[state.turn];
  const slot = player.reserved.findIndex(card => card.id === action.id);
  const card = slot >= 0 ? player.reserved.splice(slot, 1)[0] : removeMarketCard(state, action.id);
  const { cost, pay: proposed } = quote(state, card);
  const pay = action.pay === undefined ? proposed : action.pay;
  validateBundle(pay, player.tokens);
  requireRule(cost.every((required, i) => pay[i] <= required) && total(pay) === total(cost),
    '支付的宝石与折扣后的价格不符。');
  transfer(pay, player.tokens, state.bank);
  player.bonuses[card.color]++;
  player.bought.push(card);
  player.score += card.points;
}

export function act(current, action) {
  requireRule(current.phase !== 'over', '本局已经结束。');
  const state = clone(current);
  const player = state.players[state.turn];
  if (state.phase === 'discard') {
    requireRule(action?.type === 'discard', '请先退回超出十枚的筹码。');
    validateBundle(action.tokens, player.tokens);
    requireRule(total(action.tokens) === total(player.tokens) - 10, '请恰好退回超出的筹码。');
    transfer(action.tokens, player.tokens, state.bank);
    settle(state);
    return state;
  }
  if (state.phase === 'noble') {
    requireRule(action?.type === 'noble', '请先选择一位符合条件的贵族。');
    const noble = eligibleNobles(state).find(tile => tile.id === action.id);
    requireRule(noble, '请选择一位符合条件的贵族。');
    awardNoble(state, noble);
    return state;
  }
  requireRule(state.phase === 'action', '回合状态无效。');
  switch (action?.type) {
    case 'take': take(state, action.colors); break;
    case 'reserve': reserve(state, action); break;
    case 'buy': buy(state, action); break;
    default: throw new Error('请选择一项有效的回合行动。');
  }
  settle(state);
  return state;
}
