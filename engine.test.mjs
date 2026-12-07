import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, quote, act, eligibleNobles } from './dist/engine.mjs';
import { CARDS, NOBLES } from './dist/cards.mjs';

function seeded(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
const fresh = () => newGame(seeded(9));
const sum = v => v.reduce((a, b) => a + b, 0);
const take = { type: 'take', colors: [0, 1, 2] };
const next = state => act(state, take);
const costCard = { id: 'test', tier: 1, color: 2, points: 1, cost: [3, 0, 1, 0, 0] };

test('classic deck inventory, fresh game, seat order and fresh game isolation', () => {
  const game = fresh();
  assert.equal(new Set(CARDS.map(c => c.id)).size, 90);
  assert.equal(new Set(NOBLES.map(n => n.cost.join())).size, 10);
  assert.ok(NOBLES.every(n => n.points === 3));
  for (const [i, count] of [40,30,20].entries()) {
    const tier = CARDS.filter(c => c.tier === i + 1);
    for (let c = 0; c < 5; c++) assert.equal(tier.filter(card => card.color === c).length, count / 5);
    assert.equal(game.market[i].length, 4);
    assert.equal(game.decks[i].length, count - 4);
  }
  assert.deepEqual(game.bank, [4,4,4,4,4,5]);
  assert.equal(game.nobles.length, 3);
  assert.deepEqual(next(next(game)).turn, 0);
  assert.deepEqual(next(next(game)).round, 2);
  game.market[0][0].cost[0] = 100;
  assert.notEqual(fresh().market[0][0].cost[0], 100);
});

test('take only legal bundles and preserve input on success and failure', () => {
  const start = fresh();
  for (const colors of [[], [0], [0, 1], [0, 0, 0], [0, 0, 1], [0,1,5], [-1,0,1],[0,1,1.5]]) {
    assert.throws(() => act(start, { type: 'take', colors }));
  }
  const saved = structuredClone(start);
  const a = act(start,{type:'take', colors:[4,4]});
  assert.deepEqual(start,saved);
  assert.deepEqual(a.bank, [4,4,4,4,2,5]);
  assert.deepEqual(a.players[0].tokens, [0,0,0,0,2,0]);
  assert.throws(() => act(a, {type:'take',colors:[4,4]}));
  start.bank = [0,0,0,2,2,1];
  assert.deepEqual(act(start,{type:'take',colors:[3,4]}).bank, [0,0,0,1,1,1]);
  start.bank[4] = 0;
  assert.deepEqual(act(start,{type:'take',colors:[3]}).bank, [0,0,0,1,0,1]);
});

test('discard preserves the turn and can return new tokens, old tokens or gold', () => {
  const start = fresh();
  start.players[0].tokens = [2,2,2,1,1,2];
  const pending = next(start);
  assert.equal(pending.phase,'discard');
  assert.equal(pending.turn,0);
  for (const action of [take,{type:'discard',tokens:[1,0,0,0,0,0]},{type:'discard',tokens:[0,0,0,0,0,3]}]) {
    assert.throws(() => act(pending, action));
  }
  const end = act(pending,{type:'discard',tokens:[1,0,0,0,0,2]});
  assert.deepEqual(end.players[0].tokens,[2,3,3,1,1,0]);
  assert.equal(end.turn,1);
  assert.equal(end.phase,'action');
});

test('visible and blind reservations, gold, source refill, and reserve cap', () => {
  let g=fresh();
  const target=g.market[1][2], top=g.decks[1].at(-1);
  g=act(g,{type:'reserve',id:target.id});
  assert.equal(g.players[0].reserved[0].id,target.id);
  assert.equal(g.players[0].tokens[5],1);
  assert.equal(g.market[1][2].id,top.id);
  const faceupBefore=structuredClone(g.market);
  const blind=g.decks[2].at(-1);
  g.bank[5]=0;
  g=act(g,{type:'reserve',tier:3});
  assert.equal(g.players[1].reserved[0].id,blind.id);
  assert.equal(g.players[1].tokens[5],0);
  assert.deepEqual(g.market,faceupBefore);
  g.players[0].reserved.push(g.decks[0].pop(),g.decks[0].pop());
  assert.throws(()=>act(g,{type:'reserve',tier:1}));
  assert.throws(()=>act(g,{type:'reserve',id:blind.id}));
  assert.throws(()=>act(g,{type:'buy',id:blind.id}));
});

test('deck exhaustion leaves empty market slots, and an empty deck cannot be reserved', () => {
  const g=fresh();
  g.decks[0]=[];
  assert.throws(()=>act(g,{type:'reserve',tier:1}));
  const end=act(g,{type:'reserve',id:g.market[0][1].id});
  assert.equal(end.market[0][1],null);
  assert.equal(end.market[0].length,4);
});

test('purchase with discounts and voluntary gold, ownership, currency return, and refill', () => {
  const g=fresh(), p=g.players[0];
  g.market[0][1]=costCard;
  p.tokens=[2,0,0,0,0,2]; p.bonuses[0]=1;
  const snapshot=structuredClone(g);
  assert.deepEqual(quote(g,costCard), {cost:[2,0,1,0,0],pay:[2,0,0,0,0,1],canBuy:true});
  for (const pay of [[0,0,0,0,0,3],[3,0,0,0,0,0],[1,0,0,0,0,1],[2,0,0,0,0,2],[0,0,0,0,0,NaN]]) {
    assert.throws(()=>act(g,{type:'buy',id:'test',pay}));
    assert.deepEqual(g,snapshot);
  }
  const end=act(g,{type:'buy',id:'test',pay:[1,0,0,0,0,2]});
  assert.deepEqual(end.players[0].tokens,[1,0,0,0,0,0]);
  assert.deepEqual(end.players[0].bonuses,[1,0,1,0,0]);
  assert.equal(end.players[0].score,1);
  assert.equal(end.players[0].bought[0].id,'test');
  assert.equal(end.market[0][1].id,g.decks[0].at(-1).id);
  assert.deepEqual(end.bank,[5,4,4,4,4,7]);
});

test('free reserved card with surplus discounts never produces a negative cost or refills the market', () => {
  const g=fresh(), player=g.players[0];
  player.bonuses=[7,0,1,0,0];
  player.reserved=[costCard];
  assert.deepEqual(quote(g,costCard).pay, [0,0,0,0,0,0]);
  const end=act(g,{type:'buy',id:'test'});
  assert.equal(end.players[0].reserved.length,0);
  assert.deepEqual(end.market,g.market);
  assert.deepEqual(end.bank,g.bank);
});

test('noble resolution after any action, once per turn, one automatic or many chosen', () => {
  const g=fresh();
  g.players[0].bonuses.fill(5);
  const pending=next(g);
  assert.equal(pending.phase,'noble');
  assert.equal(pending.turn,0);
  assert.equal(eligibleNobles(pending).length,3);
  assert.throws(()=>act(pending,take));
  assert.throws(()=>act(pending,{type:'noble',id:'unavailable'}));
  const chosen=pending.nobles[1];
  const end=act(pending,{type:'noble',id:chosen.id});
  assert.equal(end.players[0].score,3);
  assert.equal(end.players[0].nobles[0].id,chosen.id);
  assert.equal(end.turn,1);
  g.nobles=[chosen];
  g.players[0].tokens=[2,2,2,2,2,0];
  const discarded=act(next(g),{type:'discard',tokens:[1,1,1,0,0,0]});
  assert.equal(discarded.players[0].nobles[0].id,chosen.id);
  assert.equal(discarded.turn,1);
});

test('final opponent turn, immediate second-seat finish, score/card/shared tiebreak', () => {
  const g=fresh();
  g.players[0].score=14;
  g.players[0].bonuses=[5,0,1,0,0];
  g.players[0].reserved=[costCard];
  g.nobles=[];
  const last=act(g,{type:'buy',id:'test'});
  assert.equal(last.phase,'action'); assert.equal(last.finalRound,true);
  assert.equal(last.turn,1); assert.equal(last.round,1);
  const win=next(last);
  assert.equal(win.phase,'over'); assert.equal(win.winner,0);
  assert.throws(()=>act(win,take));
  last.players[1].score=16;
  assert.equal(next(last).winner,1);
  last.players[1].score=15;
  assert.equal(next(last).winner,1);
  last.players[1].bought=[costCard];
  assert.equal(next(last).winner,'tie');
});

function invariant(g) {
  const cards=[...g.market.flat().filter(Boolean),...g.decks.flat(),...g.players.flatMap(p=>[...p.bought,...p.reserved])];
  assert.equal(cards.length,90);
  assert.equal(new Set(cards.map(c=>c.id)).size,90);
  const nobles=[...g.nobles,...g.players.flatMap(p=>p.nobles)];
  assert.equal(nobles.length,3);
  assert.equal(new Set(nobles.map(n=>n.id)).size,3);
  for (let color=0;color<6;color++) {
    assert.equal(g.players.reduce((acc,p)=>acc+p.tokens[color],g.bank[color]),color===5?5:4);
  }
  for (const p of g.players) {
    assert.equal(p.score, sum([...p.bought,...p.nobles].map(c=>c.points)));
    assert.deepEqual(p.bonuses,[0,1,2,3,4].map(i=>p.bought.filter(c=>c.color===i).length));
    assert.ok(p.reserved.length<=3);
    assert.ok(p.tokens.every(t=>t>=0));
  }
}
test('two local seats play independent seeded games through the final turn with conserved resources', () => {
  for (const seed of [11,12,13]) {
    const rng=seeded(seed);
    let g=newGame(rng);
    for (let moves=0; moves<280 && g.phase!=='over'; moves++) {
      const p=g.players[g.turn];
      let action;
      if (g.phase==='noble') action={type:'noble',id:eligibleNobles(g)[0].id};
      else if (g.phase==='discard') {
        const counts=[0,0,0,0,0,0];
        while (sum(counts)<sum(p.tokens)-10) {
          const sorted=[0,1,2,3,4,5].sort((a,b)=>(p.tokens[b]-counts[b])-(p.tokens[a]-counts[a]));
          counts[sorted[0]]++;
        }
        action={type:'discard',tokens:counts};
      } else {
        const options=[...g.market.flat().filter(Boolean),...p.reserved];
        const canBuy=options.filter(c=>quote(g,c).canBuy).sort((a,b)=>b.points-a.points);
        if (canBuy.length) action={type:'buy',id:canBuy[0].id};
        else {
          const colors=[0,1,2,3,4].filter(i=>g.bank[i]>0).map(i=>({i,priority:p.tokens[i]+rng()}));
          colors.sort((a,b)=>a.priority-b.priority);
          if (g.bank[5] && p.reserved.length<3 && rng()<0.12) action={type:'reserve',tier:2};
          else action={type:'take',colors:colors.slice(0,3).map(c=>c.i)};
        }
      }
      g=act(g,action);
      invariant(g);
    }
    assert.equal(g.phase,'over','seed '+seed);
    assert.ok(g.players.some(p=>p.score>=15));
  }
});
