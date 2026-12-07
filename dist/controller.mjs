import {newGame, act, quote} from './engine.mjs';
import {renderBoard, gem, art} from './board.mjs';
import {installPurchaseHint} from './purchase-hint.mjs';

const board = document.querySelector('#board');
const overlay = document.querySelector('#overlay');
const storageKey = 'gem-atelier.table.v1';
const names = ['钻石', '蓝宝石', '祖母绿', '红宝石', '缟玛瑙', '黄金'];
const seats = ['玩家一', '玩家二'];
const levels = ['初阶', '中阶', '高阶'];
const places = ['托斯卡纳采石场','山间宝石工坊','河畔水磨坊','穿越山谷的商队','威尼斯商人水巷','红帆商港','金匠行会','丘陵城门','台地花园','佛罗伦萨穹顶','泻湖宫殿','海崖城堡'];
const sum = values => values.reduce((a, b) => a + b, 0);
const zeros = () => Array(6).fill(0);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state;
let facing = false;
let selected = [];
let returns = zeros();
let expanded = null;
let last = '';
let storageError = false;
let modal = null;
let lockedUntil = 0;
let previousFocus = null;
let toastTimer;
const notification = document.createElement('div');
notification.className = 'ga-toast';
notification.setAttribute('role','status');
document.body.append(notification);

try {
  const raw = JSON.parse(localStorage.getItem(storageKey) || 'null');
  if (raw?.version === 1 && raw.state?.players?.length === 2 && Array.isArray(raw.state.decks)) {
    state = raw.state;
    facing = raw.facing === true;
    selected = Array.isArray(raw.selected) ? raw.selected : [];
    returns = Array.isArray(raw.returns) ? raw.returns : zeros();
    last = raw.last || '';
  }
} catch { storageError = true; }
function dealTable() {
  const table = newGame();
  table.nobles.forEach((noble, index) => { noble.portrait = index; });
  table.market.forEach((row, tier) => {
    const offset = Math.floor(Math.random() * 4);
    [...row, ...table.decks[tier]].forEach((card, position) => {
      card.illustration = tier * 4 + (position + offset) % 4 + 1;
    });
  });
  return table;
}
state ??= dealTable();

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({version:1, state, facing, selected, returns, last}));
    storageError = false;
  } catch { storageError = true; }
}
function isFull() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement || navigator.standalone ||
    matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: standalone)').matches);
}
function draw() {
  hidePurchaseHint();
  renderBoard(board,state,{facing, selectedTokens:selected, last, full:isFull(), canExitFull:!!(document.fullscreenElement || document.webkitFullscreenElement), expanded, storageError});
}
function toast(message) {
  notification.textContent = message;
  notification.classList.add('shown');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => notification.classList.remove('shown'),2500);
}
function open(view) {
  hidePurchaseHint();
  if (!modal) previousFocus = document.activeElement;
  modal = view;
  paintDialog();
}
function close(focus=true) {
  hidePurchaseHint();
  modal = null;
  overlay.replaceChildren();
  board.inert = false;
  if (focus && previousFocus?.isConnected) previousFocus.focus({preventScroll:true});
}
function settle() {
  if (state.phase === 'discard' || state.phase === 'noble' || state.phase === 'over') open({kind:state.phase});
}
function actionPieces(action) {
  const actionNode = (selector) => board.querySelector(selector)?.getBoundingClientRect();
  if (action.type === 'take') {
    return action.colors.map(c => ({
      from:actionNode('[data-action="take"][data-color="'+c+'"]'),
      html:'<img alt="" src="assets/gem-'+c+'.webp">'
    }));
  }
  if (!['reserve','buy'].includes(action.type)) return [];
  const card = action.id && (marketCard(action.id) || handCard(action.id));
  const from = action.tier ? actionNode('[data-action="deck"][data-tier="'+action.tier+'"]') :
    (actionNode('[data-action="card"][data-id="'+action.id+'"]') || overlay.querySelector('.gd-art')?.getBoundingClientRect());
  const html = action.type === 'buy' && card ? gem(card.color) : '<i class="gd-flying-back"></i>';
  return [{from,html}];
}
function flyToSeat(pieces, seat) {
  if (!pieces.length || !Element.prototype.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const target = board.querySelector('.ga-player-'+seat)?.getBoundingClientRect();
  if (!target) return;
  pieces.forEach(({from,html},i) => {
    if (!from) return;
    const piece=document.createElement('span');
    piece.className='gd-moving-piece';
    piece.setAttribute('aria-hidden','true');
    piece.innerHTML=html;
    const x=from.x+from.width/2-15, y=from.y+from.height/2-15;
    const dx=target.x+target.width/2-15-x, dy=target.y+target.height/2-15-y;
    piece.style.left=x+'px';piece.style.top=y+'px';document.body.append(piece);
    const animation=piece.animate([
      {transform:'translate(0,0) scale(.85)',opacity:0},
      {transform:'translate('+dx*.18+'px,'+(dy*.2-12)+'px) scale(1.12)',opacity:.96,offset:.25},
      {transform:'translate('+dx+'px,'+dy+'px) scale(.6)',opacity:0}
    ],{duration:340,delay:i*32,easing:'cubic-bezier(.24,.6,.45,1)',fill:'both'});
    animation.onfinish=animation.oncancel=()=>piece.remove();
  });
}
function commit(action, caption) {
  if (performance.now() < lockedUntil) return;
  try {
    const before = state.turn;
    const oldNobles = state.players[before].nobles.length;
    const pieces = actionPieces(action);
    state = act(state, action);
    last = seats[before] + ' · ' + caption;
    if (action.type !== 'noble' && state.players[before].nobles.length > oldNobles) last += ' · 贵族来访 +3 分';
    selected = [];
    returns = zeros();
    lockedUntil = performance.now() + 300;
    persist();
    close(false);
    draw();
    settle();
    flyToSeat(pieces,before);
  } catch (error) { toast(error.message || '请重新选择'); }
}

const btn = (id, label, cls='', attrs='') =>
  `<button type="button" data-cmd="${id}" class="gd-btn ${cls}" ${attrs}>${label}</button>`;
const chip = (c,n) => `<span class="gd-chip" aria-label="${names[c]}${n}枚">${gem(c)}<b>${n}</b></span>`;
const chips = values => values.map((v,c)=>v ? chip(c,v) : '').join('') || '<span class="gd-zero">无需支付</span>';
const marketCard = id => state.market.flat().find(c=>c && String(c.id)===String(id));
const handCard = id => state.players[state.turn].reserved.find(c=>String(c.id)===String(id));
const nobleById = id => state.nobles.find(n=>String(n.id)===String(id));
const owned = () => state.players[state.turn];

function missingAfterGold(q) {
  return Math.max(0, q.pay[5] - owned().tokens[5]);
}
function tokenList(counts) {
  return counts.flatMap((n,c) => n ? [names[c]+' ×'+n] : []).join('、');
}
const hidePurchaseHint = installPurchaseHint(node => {
  if (state.phase !== 'action') return;
  const inHand = node.dataset.cmd === 'hand-card';
  if (inHand ? modal?.kind !== 'hand' : modal) return;
  const card = inHand ? handCard(node.dataset.id) : marketCard(node.dataset.id);
  if (!card) return;
  const q = quote(state,card);
  let detail;
  if (q.canBuy) {
    detail = sum(q.pay) ? '支付 '+tokenList(q.pay) : '折扣已覆盖全部费用，无需筹码';
  } else {
    const gaps = q.cost.map((n,c) => n - q.pay[c]);
    const gold = owned().tokens[5];
    detail = gold ? '缺 '+tokenList(gaps)+'，黄金可抵 '+gold+' 枚' : tokenList(gaps);
  }
  return {
    canBuy:q.canBuy, rotated:facing && state.turn === 1,
    title:seats[state.turn]+' · '+(q.canBuy ? '可以购买' : '还差 '+missingAfterGold(q)+' 枚'),
    detail
  };
});

function cardView(card, fromHand=false) {
  if (!card) return;
  const q = quote(state,card);
  open({kind:'card', id:card.id, fromHand, pay:q.pay.slice()});
}
function panel(title, content, footer='', options={}) {
  const playerPanel = ['card','deck','hand','privacy','discard','noble'].includes(modal.kind);
  const rotated = facing && state.turn === 1 && playerPanel;
  const eyebrow = options.eyebrow || (playerPanel ? seats[state.turn] + ' 的回合' : 'GEM ATELIER');
  overlay.innerHTML = `<div class="gd-backdrop" data-backdrop><section role="dialog" aria-modal="true" aria-labelledby="gd-title" tabindex="-1" class="gd-panel ${rotated?'gd-rotated':''} ${options.wide?'gd-wide':''}">
    <header><div><div class="gd-eyebrow">${eyebrow}</div><h2 id="gd-title">${title}</h2></div>${options.fixed?'':'<button class="gd-close" data-cmd="close" aria-label="关闭">×</button>'}</header>
    <div class="gd-content">${content}</div>${footer?`<footer>${footer}</footer>`:''}</section></div>`;
  board.inert = true;
}
function infoRow(label, html) { return `<div class="gd-info"><span>${label}</span><div>${html}</div></div>`; }
function artBanner(card) {
  return `<div class="gd-art" style="background-image:linear-gradient(0deg,#122133b0,transparent 70%),url('${esc(art(card))}')"><span>${gem(card.color)} ${names[card.color]}折扣</span><b>${card.points} <small>分</small></b></div>`;
}
function stepControl(cmd, c, glyph, disabled, label) {
  return btn(cmd,glyph,'gd-step',`data-color="${c}" aria-label="${label}" ${disabled?'disabled':''}`);
}
function paintDialog() {
  if (!modal) return;
  const active = document.activeElement;
  const keep = overlay.contains(active) && active.dataset.cmd ? [active.dataset.cmd,active.dataset.color] : null;
  const p = owned();
  switch(modal.kind) {
    case 'card': {
      const card = modal.fromHand ? handCard(modal.id) : marketCard(modal.id);
      if (!card) {close();return;}
      const q=quote(state,card), pay=modal.pay;
      let content=artBanner(card)+infoRow('牌面价格',chips(card.cost));
      if (card.cost.some((n,c)=>n!==q.cost[c])) content+=infoRow('折扣后费用',chips(q.cost));
      if (q.canBuy) {
        content+=infoRow('本次支付',chips(pay));
        if (p.tokens[5] && q.cost.some(v=>v)) {
          content+='<details class="gd-payment" '+(modal.edit?'open':'')+'><summary>调整黄金替付</summary><p>减少一种宝石的支付数量，就会用黄金补足。</p>'+q.cost.map((v,c)=>v?`<div class="gd-adjust"><label>${gem(c)} ${names[c]}</label>${stepControl('pay-minus',c,'−',pay[c]===0||pay[5]>=p.tokens[5],'少付一枚'+names[c])}<b>${pay[c]}</b>${stepControl('pay-plus',c,'+',pay[5]===0||pay[c]>=v||pay[c]>=p.tokens[c],'多付一枚'+names[c])}</div>`:'').join('')+'</details>';
        }
      } else {
        content+=infoRow('尚缺',`<span class="gd-note">${missingAfterGold(q)} 枚（已计入黄金）</span>`);
      }
      let footer = modal.fromHand ? btn('hand-back','返回手牌','secondary') : btn('reserve','预留此牌',q.canBuy?'secondary':'primary',p.reserved.length>=3?'disabled title="手牌已满"':'');
      footer+=btn('buy','确认购买','primary',q.canBuy?'':'disabled');
      const scene=Number(art(card).match(/cards-(\d+)/)?.[1]);
      panel(places[scene-1] || levels[card.tier-1]+'发展牌',content,footer,{eyebrow:seats[state.turn]+' · '+levels[card.tier-1]+'发展牌'});
      break;
    }
    case 'deck': {
      const tier=modal.tier;
      const available=state.decks[tier-1]?.length;
      panel('预留一张暗牌',`<p>从${levels[tier-1]}牌堆顶拿一张牌，只放入你的预留牌。</p>`+infoRow('牌堆剩余',available+' 张')+infoRow('本次获得',state.bank[5]?chip(5,1):'金库已空，仍可预留'),btn('close','返回','secondary')+btn('blind','确认盲留','primary',available&&p.reserved.length<3?'':'disabled'));
      break;
    }
    case 'privacy':
      panel('查看自己的预留牌',`<p class="gd-lead">请${seats[1-state.turn]}暂时移开视线。</p><p>显示后可以查看或购买。关闭手牌、切换窗口或转动平板，牌面会自动盖回。</p>`,btn('close','取消','secondary')+btn('reveal','显示我的 '+p.reserved.length+' 张牌','primary'));
      break;
    case 'hand':
      panel('我的预留牌','<div class="gd-hand">'+p.reserved.map(c=>`<button class="gd-handcard" data-cmd="hand-card" data-id="${esc(c.id)}">${artBanner(c)}<span>${chips(c.cost)}</span></button>`).join('')+'</div>',btn('close','盖回手牌','primary'));
      break;
    case 'noble-view': {
      const n=nobleById(modal.id);
      if (!n) {close();return;}
      panel('贵族来访',infoRow('所需永久折扣',chips(n.cost))+infoRow('来访得分',n.points+' 分')+'<p>回合结束时达到这些折扣，便会获得这位贵族。每回合最多一位。</p>',btn('close','回到牌桌','primary'));
      break;
    }
    case 'discard': {
      const excess=sum(p.tokens)-10, count=sum(returns);
      const rows=p.tokens.map((n,c)=>n?`<div class="gd-adjust"><label>${gem(c)} ${names[c]} <small>持有 ${n}</small></label>${stepControl('return-minus',c,'−',!returns[c],'少退一枚'+names[c])}<b>${returns[c]}</b>${stepControl('return-plus',c,'+',returns[c]>=n||count>=excess,'多退一枚'+names[c])}</div>`:'').join('');
      panel('选择退还的筹码',`<p>回合结束最多保留 10 枚，请退还 ${excess} 枚。</p>${rows}`,btn('discard','确认退还 '+count+' / '+excess,'primary',count===excess?'':'disabled'),{fixed:true});
      break;
    }
    case 'noble':
      panel('选择来访的贵族','<p>你的折扣同时满足多位贵族，每回合可接待一位。</p>'+state.nobles.filter(n=>n.cost.every((x,i)=>p.bonuses[i]>=x)).map(n=>`<button class="gd-option" data-cmd="claim" data-id="${esc(n.id)}"><span>${chips(n.cost)}</span><b>+${n.points} 分</b></button>`).join(''),'',{fixed:true});
      break;
    case 'over': {
      const winner=state.winner;
      panel(winner==='tie'?'两位玩家平局':seats[winner]+' 获胜',state.players.map((pl,i)=>infoRow(seats[i],`<strong>${pl.score} 分</strong> · ${pl.bought.length} 张发展牌`)).join('')+'<p>先比较总分，同分时购买发展牌较少的一方获胜。</p>',btn('close','查看终局','secondary')+btn('again','再来一局','primary'),{eyebrow:'本局结算'});
      break;
    }
    case 'settings':
      panel('牌桌设置',`<div class="gd-choice"><button data-cmd="side" aria-pressed="${!facing}"><b>并排</b><span>同方向看牌</span></button><button data-cmd="across" aria-pressed="${facing}"><b>对坐</b><span>两端各自操作</span></button></div>`+infoRow('对局进度',storageError?'浏览器存储不可用':'已存于此浏览器')+'<p>重新开局会替换这台设备上的当前牌局。</p>',btn('reset','重新开局','secondary')+btn('close','完成','primary'));
      break;
    case 'reset':
      panel('重新开局？','<p>当前牌局将结束。两位玩家的筹码和积分会清零，并重新洗牌。</p>',btn('settings','保留本局','secondary')+btn('again','确认新局','primary'));
      break;
    case 'rules':
      panel('玩法速览',`<div class="gd-rules"><h3>每回合选一项行动</h3><p><b>拿筹码</b>　拿三种不同颜色各一枚。可用颜色不足三种时，每种拿一枚。某色库存至少四枚时，也可连点该色拿两枚。</p><p><b>买发展牌</b>　从市场或自己的预留牌购买。永久折扣先抵价，再付筹码，黄金可代替任意颜色。</p><p><b>预留</b>　拿一张明牌或任一牌堆顶的暗牌。有黄金时同时获得一枚。最多预留三张。</p><h3>回合结束</h3><p>超过十枚筹码须退回多余部分。永久折扣符合贵族条件时，可获得一位贵族和三分。</p><h3>谁能获胜</h3><p>一方达到十五分后，完成当前轮，使双方回合数相同。总分高者获胜。同分时，发展牌较少者胜，再同则平局。</p></div>`,btn('close','回到牌桌','primary'));
      break;
    case 'fullscreen-help':
      panel('让牌桌铺满屏幕','<p>请在系统浏览器里打开牌桌，再点一次「全屏」。</p><p>iPad 也可以从 Safari 点「共享」→「添加到主屏幕」，启用「作为网页 App 打开」（如有），然后从主屏幕打开。</p><p>从主屏幕启动可能使用独立存档，建议在开局前切换。</p>',btn('close','回到牌桌','primary'));
      break;
  }
  if (keep) {
    const match=[...overlay.querySelectorAll('[data-cmd]')].find(el=>el.dataset.cmd===keep[0]&&el.dataset.color===keep[1]&&!el.disabled);
    (match||overlay.querySelector('.gd-panel'))?.focus({preventScroll:true});
  } else overlay.querySelector('.gd-panel')?.focus({preventScroll:true});
}


function pickColor(c) {
  if (state.phase!=='action' || !Number.isInteger(c) || c<0 || c>=5 || state.bank[c]===0) return;
  const count=selected.filter(x=>x===c).length;
  if (count) {
    if (count===1 && selected.length===1 && state.bank[c]>=4) selected.push(c);
    else selected=selected.filter(x=>x!==c);
  } else if (selected.length<3 && new Set(selected).size===selected.length) selected.push(c);
  else { toast('可先点已选宝石取消，或清空重选'); return; }
  persist();draw();
}
async function toggleFull() {
  if (document.fullscreenElement || document.webkitFullscreenElement) {
    const leave=document.exitFullscreen || document.webkitExitFullscreen;
    if (leave) { try { await leave.call(document); } catch { toast('请使用浏览器的退出全屏按钮'); } }
    draw();return;
  }
  if (isFull()) {toast('牌桌已全屏，使用系统手势可返回');return;}
  const el=document.documentElement, request=el.requestFullscreen || el.webkitRequestFullscreen;
  if (request) {
    try {await request.call(el);draw();return;} catch {}
  }
  open({kind:'fullscreen-help'});
}
function boardAction(node) {
  const a=node.dataset.action;
  if (a==='fullscreen') {void toggleFull();return;}
  if (a==='rules' || a==='settings') {open({kind:a});return;}
  if (a==='expand-player') {
    expanded=expanded===Number(node.dataset.player)?null:Number(node.dataset.player);draw();return;
  }
  if (a==='resume-phase') {settle();return;}
  if (a==='noble-view') {open({kind:a,id:node.dataset.id});return;}
  if (state.phase!=='action' || performance.now()<lockedUntil) return;
  switch(a) {
    case 'card': cardView(marketCard(node.dataset.id));break;
    case 'deck': open({kind:'deck',tier:Number(node.dataset.tier)});break;
    case 'take': pickColor(Number(node.dataset.color));break;
    case 'clear-take': selected=[];persist();draw();break;
    case 'confirm-take': commit({type:'take',colors:selected.slice()},'拿取 '+selected.map(c=>names[c]).join('、'));break;
    case 'reserve-view':
      if (Number(node.dataset.player)===state.turn && owned().reserved.length) open({kind:'privacy'});
      break;
  }
}
board.addEventListener('click',event=>{
  if (modal) return;
  const node=event.target.closest('button[data-action]');
  if (node && !node.disabled) boardAction(node);
});
overlay.addEventListener('click',event=>{
  if (!modal) return;
  const node=event.target.closest('button[data-cmd]');
  if (!node) {
    if (event.target.hasAttribute('data-backdrop') && !['discard','noble'].includes(modal.kind)) close();
    return;
  }
  if (node.disabled) return;
  const cmd=node.dataset.cmd, c=Number(node.dataset.color);
  switch(cmd) {
    case 'close': close();break;
    case 'again':
      state=dealTable();last='';selected=[];returns=zeros();expanded=null;lockedUntil=performance.now()+300;
      close(false);persist();draw();break;
    case 'reset':case 'settings':open({kind:cmd});break;
    case 'side':case 'across':facing=cmd==='across';persist();draw();paintDialog();break;
    case 'reveal':case 'hand-back':open({kind:'hand'});break;
    case 'hand-card':cardView(handCard(node.dataset.id),true);break;
    case 'pay-minus':case 'pay-plus': {
      const delta=cmd==='pay-minus'?-1:1;
      modal.pay[c]+=delta;modal.pay[5]-=delta;modal.edit=true;paintDialog();break;
    }
    case 'buy': {
      const card=modal.fromHand?handCard(modal.id):marketCard(modal.id);
      if (card) commit({type:'buy',id:card.id,pay:modal.pay.slice()},'购得'+names[card.color]+'发展牌');
      break;
    }
    case 'reserve':commit({type:'reserve',id:modal.id},'预留一张市场牌');break;
    case 'blind':commit({type:'reserve',tier:modal.tier},'从'+levels[modal.tier-1]+'牌堆盲留');break;
    case 'claim':commit({type:'noble',id:node.dataset.id},'接待一位贵族');break;
    case 'return-minus':case 'return-plus':returns[c]+=cmd==='return-minus'?-1:1;persist();paintDialog();break;
    case 'discard':commit({type:'discard',tokens:returns.slice()},'完成筹码退还');break;
  }
});
function hideHand() {
  if (modal?.kind==='hand' || modal?.kind==='privacy' || modal?.fromHand) close(false);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden) hideHand();});
window.addEventListener('blur',hideHand);
window.addEventListener('pagehide',hideHand);
const orientationQuery = matchMedia('(orientation: portrait)');
if (orientationQuery.addEventListener) orientationQuery.addEventListener('change',hideHand);
else orientationQuery.addListener(hideHand);
document.addEventListener('fullscreenchange',draw);
document.addEventListener('webkitfullscreenchange',draw);
document.addEventListener('keydown',e=>{
  if (!modal) return;
  if (e.key==='Escape' && !['discard','noble'].includes(modal.kind)) {e.preventDefault();close();}
  if (e.key==='Tab') {
    const buttons=[...overlay.querySelectorAll('button:not(:disabled),summary')].filter(el=>el.getClientRects().length);
    if (!buttons.length) return;
    const lastButton=buttons[buttons.length-1];
    if (e.shiftKey && (document.activeElement===buttons[0] || document.activeElement.matches('.gd-panel'))) {e.preventDefault();lastButton.focus();}
    else if (!e.shiftKey && document.activeElement===lastButton) {e.preventDefault();buttons[0].focus();}
  }
});
persist();
draw();
settle();
