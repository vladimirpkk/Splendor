const COLORS = ['钻石', '蓝宝石', '祖母绿', '红宝石', '缟玛瑙', '黄金'];
const SHORT_COLORS = ['白', '蓝', '绿', '红', '黑', '金'];
const SEATS = ['玩家一', '玩家二'];
const LEVEL_NAMES = ['初阶', '中阶', '高阶'];
const PALETTES = [
  ['#f7fcff', '#cadcdd', '#91aab3', '#697f8b', '#e8f6f7'],
  ['#b5dfff', '#549cea', '#2359ae', '#103e88', '#86c2ff'],
  ['#b1f6cd', '#50bd8c', '#19865e', '#0b5c42', '#88e6b3'],
  ['#ffcdc0', '#ec8474', '#ba4642', '#863231', '#ffae9d'],
  ['#d3d4df', '#77798e', '#444457', '#262a39', '#a8a9ba'],
  ['#fff3c5', '#e2c475', '#b58d42', '#856734', '#f6e1a0']
];
const SILHOUETTES = [
  [[3,10],[9,4],[23,4],[29,10],[16,28]],
  [[8,5],[18,2],[26,7],[29,17],[23,25],[13,29],[5,23],[2,14]],
  [[9,3],[23,3],[27,8],[27,24],[22,29],[9,29],[5,24],[5,8]],
  [[16,2],[24,7],[29,15],[24,23],[16,30],[7,24],[3,16],[7,8]],
  [[10,3],[23,3],[29,10],[29,22],[22,29],[10,29],[3,22],[3,10]],
  [[16,2],[28,9],[28,23],[16,30],[4,23],[4,9]]
];
const ESCAPES = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};
function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ESCAPES[char]);
}

function jewel(i) {
  const p = PALETTES[i], outline = SILHOUETTES[i];
  const inner = outline.map(([x,y]) => [16 + .58*(x-16), 15 + .57*(y-15)]);
  const facets = outline.map((v,k) => {
    const next = (k+1)%outline.length;
    const shade = [4,1,2,3,2,3,1,0][k];
    return '<polygon points="'+[v,outline[next],inner[next],inner[k]].join(' ')+'" fill="'+p[shade]+'"/>';
  }).join('');
  return '<svg class="ga-gem ga-gem-'+i+'" viewBox="0 0 32 32" aria-hidden="true" focusable="false">'+facets+
    '<polygon points="'+inner.join(' ')+'" fill="'+p[1]+'"/><path d="M'+inner[0]+' L'+inner[1]+' L'+inner[2]+'" fill="none" stroke="'+p[0]+'" stroke-width=".9"/>'+
    '<polygon points="'+outline.join(' ')+'" fill="none" stroke="'+p[0]+'" stroke-width=".85"/></svg>';
}
const JEWELS = COLORS.map((_, i) => jewel(i));
export function gem(i) { return JEWELS[i] || ''; }

export function art(card) {
  if (Number.isInteger(card.illustration) && card.illustration >= 1 && card.illustration <= 12) {
    return 'assets/cards-'+card.illustration+'.webp';
  }
  let hash = 13;
  for (const ch of String(card.id)) hash = (Math.imul(hash, 31) + ch.charCodeAt(0)) >>> 0;
  return 'assets/cards-'+((card.tier-1)*4+hash%4+1)+'.webp';
}

const ICON_PATHS = {
  crown:'<path d="m3 7 4 4 5-7 5 7 4-4-2 11H5L3 7Z"/><path d="M7 21h10"/>',
  book:'<path d="M3 5c3-1 6-.6 9 1.5C15 4.4 18 4 21 5v14c-3-1-6-.6-9 1.5C9 18.4 6 18 3 19V5Z"/><path d="M12 6.5v14"/>',
  expand:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
  shrink:'<path d="M3 8h5V3m8 0v5h5M3 16h5v5m8 0v-5h5"/>',
  settings:'<path d="M4 7h8m4 0h4M4 17h3m4 0h9"/><circle cx="14" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  cards:'<rect x="10" y="4" width="10" height="15" rx="1.2"/><path d="m7 6-3 1 3 14 6-1"/><path d="m15 9 2 2.5-2 2.5-2-2.5L15 9Z"/>',
  chevron:'<path d="m6 10 6 5 6-5"/>',
  star:'<path d="m12 2 2.1 6.5 6.8 1-5.5 4 1.9 7-5.3-4.1-5.4 4.1 1.8-7-5.4-4 6.8-1L12 2Z"/>',
  cube:'<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  moon:'<path d="M18 16a8.5 8.5 0 0 1-9.7-11A8.7 8.7 0 1 0 19 16.1"/><path d="m17 3 .7 2.3L20 6l-2.3.7L17 9l-.7-2.3L14 6l2.3-.7L17 3Z"/>',
  bank:'<ellipse cx="10" cy="8" rx="7" ry="3"/><path d="M3 8v4c0 1.8 3.3 3 7 3 1.4 0 2.5-.1 3.4-.4M3 12v4c0 1.8 3.3 3 7 3"/><ellipse cx="17" cy="13" rx="4" ry="2"/><path d="M13 13v5c0 1.3 1.9 2.3 4 2.3 2.2 0 4-1 4-2.3v-5"/>'
};
function icon(name) {
  return '<svg class="ga-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+ICON_PATHS[name]+'</svg>';
}
const BRAND = '<svg class="ga-logo" viewBox="0 0 52 52" aria-hidden="true"><path fill="#1241c9" d="m3 18 10-12h26l10 12-23 29Z"/><path fill="#719afd" d="M3 18 13 6l4 12Z"/><path fill="#a9c3ff" d="m13 6 13 2-9 10Z"/><path fill="#3f72ec" d="m13 6 13 2 13-2Z"/><path fill="#6492ff" d="m26 8 13-2-4 12Z"/><path fill="#305ed6" d="m39 6 10 12H35Z"/><path fill="#4678f0" d="m3 18 23 29-9-29Z"/><path fill="#1747c8" d="m17 18 9 29 9-29Z"/><path fill="#0b2e8f" d="m35 18-9 29 23-29Z"/><path fill="#bfd1fd" d="m17 18 9-10 9 10Z"/></svg>';
function tool(action, title, glyph) {
  return '<button class="ga-tool" data-action="'+action+'" title="'+title+'" aria-label="'+title+'">'+icon(glyph)+'<span>'+title+'</span></button>';
}
function header(ui) {
  return '<header class="ga-mast"><div class="ga-brand">'+BRAND+'<div><h1>璀璨宝石</h1><p>GEM ATELIER</p></div></div><nav class="ga-tools" aria-label="牌桌工具">'+tool('fullscreen',ui.full ? (ui.canExitFull ? '退出全屏' : '已全屏') : '全屏',ui.full?'shrink':'expand')+tool('rules','规则','book')+tool('settings','设置','settings')+'</nav></header>';
}
function costRow(cost) {
  return cost.map((n,i)=>n ? '<span class="ga-cost-pair" title="'+COLORS[i]+' '+n+'"><i class="ga-dot ga-col-'+i+'"></i><b>'+n+'</b></span>' : '').join('');
}
function costsText(cost) { return cost.map((n,i)=> n ? COLORS[i]+n : '').filter(Boolean).join('、'); }
function portrait(n) {
  if (Number.isInteger(n.portrait) && n.portrait>=0 && n.portrait<3) return n.portrait;
  let hash=0;
  for (const ch of String(n.id)) hash=(hash*31+ch.charCodeAt(0))>>>0;
  return hash%3;
}
function nobleTray(state) {
  const tiles = state.nobles.map(n => '<button class="ga-noble" data-action="noble-view" data-id="'+escapeHTML(n.id)+'" aria-label="贵族，'+n.points+' 分，需要 '+costsText(n.cost)+' 张发展牌"><img class="ga-portrait" alt="" src="assets/noble-'+portrait(n)+'.webp"><span class="ga-noble-info"><span class="ga-noble-score">'+icon('star')+n.points+' <span>声望</span></span><span class="ga-noble-cost">'+costRow(n.cost)+'</span></span></button>').join('');
  return '<section class="ga-nobles" aria-label="贵族席"><h2>贵族席</h2><div class="ga-noble-list">'+(tiles || '<span class="ga-no-nobles">贵族均已来访</span>')+'</div></section>';
}
const TIERS = [
  '<path d="m4 16 12-9 12 9-12 9Z"/>',
  '<path d="m4 12 12-8 12 8-12 8Z"/><path d="m4 19 12 8 12-8"/>',
  '<path d="m4 9 12-7 12 7-12 8Z"/><path d="m4 15 12 8 12-8m-24 6 12 8 12-8"/>'
];
function deck(state, t) {
  const n = state.decks[t].length;
  return '<button class="ga-deck ga-tier-'+(t+1)+'" data-action="deck" data-tier="'+(t+1)+'" title="查看'+LEVEL_NAMES[t]+'牌堆" aria-label="'+LEVEL_NAMES[t]+'牌堆，剩余 '+n+' 张" '+(!n?'disabled':'')+'><span class="ga-deck-name">'+LEVEL_NAMES[t]+'</span><svg class="ga-deck-sigil" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+TIERS[t]+'</svg><span class="ga-deck-count">'+icon('cards')+n+'</span></button>';
}
function marketCard(card) {
  if (!card) return '<div class="ga-empty-slot" aria-label="空牌位"></div>';
  const id = escapeHTML(card.id), col = card.color;
  const score = card.points ? '<span class="ga-card-score" title="声望 '+card.points+'">'+icon('star')+card.points+'</span>' : '';
  return '<button class="ga-card" data-action="card" data-id="'+id+'" aria-label="'+LEVEL_NAMES[card.tier-1]+'发展牌，'+COLORS[col]+'折扣，声望 '+card.points+'，费用 '+costsText(card.cost)+'"><span class="ga-card-scene" style="background-image:url(&quot;'+art(card)+'&quot;)">'+score+'</span><span class="ga-card-foot"><span class="ga-card-cost">'+costRow(card.cost)+'</span><span class="ga-card-bonus ga-col-'+col+'" title="'+COLORS[col]+'永久折扣"><img alt="" src="assets/gem-'+col+'.webp"></span></span></button>';
}
function market(state) {
  return '<section class="ga-market" aria-label="三级发展牌市场">'+[2,1,0].map(t=>'<div class="ga-market-row">'+deck(state,t)+state.market[t].map(marketCard).join('')+'</div>').join('')+'</section>';
}
const SEAT_MARKS = [
  '<path fill="#3271eb" d="m12 2 9 6-9 14L3 8Z"/><path fill="#a3ceff" d="m12 2 2 6H7Z"/><path fill="#4a95fa" d="m3 8 4-3v3l5 14Z"/><path fill="#1c4eaf" d="m14 8 7 0-9 14Z"/>',
  '<path fill="#e4684d" d="m12 2 7 7c6 9-2 12-7 14C7 21-1 17 5 9Z"/><path fill="#ffb58f" d="m12 2 2 11-8-4Z"/><path fill="#ef8055" d="m5 9 9 4-2 10c-5-2-11-6-7-14Z"/><path fill="#bb503f" d="m14 13 6-4c4 8-3 12-8 14Z"/>'
];
function seatIcon(i) {return '<svg viewBox="0 0 24 24" class="ga-seat-icon" aria-hidden="true">'+SEAT_MARKS[i]+'</svg>';}
function holdingGroup(label, counts, totalText) {
  return '<div class="ga-holdings"><div class="ga-hold-label">'+label+(totalText?'<span>'+totalText+'</span>':'')+'</div><div class="ga-hold-chips">'+counts.map((n,c)=>'<span class="ga-hold-chip" title="'+label+' · '+COLORS[c]+' '+n+'"><i class="ga-dot ga-col-'+c+'"></i><b>'+n+'</b></span>').join('')+'</div></div>';
}
function player(state, ui, i) {
  const p = state.players[i], current = state.turn===i && state.phase!=='over', total=p.tokens.reduce((a,b)=>a+b,0);
  const compact='<button data-action="expand-player" data-player="'+i+'" class="ga-player-toggle" aria-label="展开或收起'+SEATS[i]+'资产" aria-expanded="'+(ui.expanded===i)+'">'+icon('chevron')+'</button>';
  const badge=state.phase==='over' ? (state.winner===i?'获胜':'已结束') : (current?'行动中':'等待中');
  const saved='<button class="ga-reserved" data-action="reserve-view" data-player="'+i+'" '+(!p.reserved.length || !current?'disabled':'')+' aria-label="'+SEATS[i]+'的预留牌，共 '+p.reserved.length+' 张">'+icon('cards')+'<span>预留牌</span><b>'+p.reserved.length+'<small> / 3</small></b></button>';
  return '<section class="ga-player ga-player-'+i+(current?' is-current':'')+(ui.expanded===i?' is-expanded':'')+'" aria-label="'+SEATS[i]+'资产"><div class="ga-seatinfo"><div class="ga-player-top"><span class="ga-seat-mark">'+seatIcon(i)+'</span><div><h2>'+SEATS[i]+'</h2><span class="ga-seat-status">'+badge+'</span></div>'+compact+'</div><div class="ga-score"><div><strong>'+p.score+'</strong><small> / 15</small></div><span>声望</span></div><div class="ga-track" aria-hidden="true"><span style="width:'+Math.max(0,Math.min(100,p.score/15*100))+'%"></span></div></div><div class="ga-player-assets">'+holdingGroup('筹码',p.tokens,total+' / 10')+holdingGroup('永久折扣',p.bonuses,'')+saved+'</div></section>';
}
function tokens(state,ui) {
  const selected=ui.selectedTokens || [];
  return '<div class="ga-token-rack">'+COLORS.map((name,i)=>{
    const n=state.bank[i], chosen=selected.filter(c=>c===i).length;
    const disabled=i===5 || n===0 || state.phase!=='action';
    return '<button class="ga-token ga-col-'+i+(chosen?' is-picked':'')+'" data-action="take" data-color="'+i+'" '+(disabled?'disabled':'')+' aria-pressed="'+Boolean(chosen)+'" aria-label="'+name+'，库存 '+n+(chosen?'，已选 '+chosen:'')+(i===5?'。预留牌时获得':'')+'"><span class="ga-token-art"><img src="assets/gem-'+i+'.webp" alt=""></span><span class="ga-token-info"><span>'+name+'</span><b>×'+n+'</b></span>'+(chosen?'<i class="ga-picked-count">'+chosen+'</i>':'')+'</button>';
  }).join('')+'</div>';
}
function actionArea(state,ui) {
  const selected=ui.selectedTokens||[], phase=state.phase;
  if (phase!=='action') {
    const title={discard:'归还超额筹码',noble:'选择来访贵族',over:'查看终局'}[phase]||'继续';
    return '<div class="ga-action-row"><div class="ga-turn-line"><b>'+(phase==='over'?'本局结束':SEATS[state.turn]+'行动')+'</b></div><button class="ga-primary" data-action="resume-phase">'+title+'</button></div>';
  }
  const help=selected.length?'已选 '+selected.map(i=>SHORT_COLORS[i]).join(' · '):
    (matchMedia('(hover: none)').matches?'选筹码或点牌，长按牌看差额':'选筹码或点牌，悬停看差额');
  const kinds=new Set(selected).size, needed=Math.min(3,state.bank.slice(0,5).filter(n=>n>0).length);
  const legal=selected.length>0 && (kinds===selected.length && kinds===needed || selected.length===2 && kinds===1 && state.bank[selected[0]]>=4);
  return '<div class="ga-action-row"><div class="ga-turn-line"><span class="ga-turn-mark">'+seatIcon(state.turn)+'</span><div><b>'+SEATS[state.turn]+'行动</b><span>'+help+'</span></div></div><div class="ga-confirm-group">'+(selected.length?'<button class="ga-clear" data-action="clear-take">清除</button>':'')+'<button class="ga-primary" data-action="confirm-take" '+(!legal?'disabled':'')+'>'+icon('check')+'确认拿取</button></div></div>';
}
function bank(state,ui) {
  return '<section class="ga-bank" aria-label="公共宝石池"><div class="ga-bank-heading"><h2>宝石池</h2><span class="ga-round">第 '+state.round+' 轮'+(state.finalRound?' · 最终轮':'')+'</span></div>'+tokens(state,ui)+actionArea(state,ui)+'</section>';
}
export function renderBoard(root, state, ui) {
  const active=root.contains(document.activeElement) && document.activeElement.dataset.action ? {...document.activeElement.dataset} : null;
  root.innerHTML='<div class="ga-shell'+(ui.facing?' is-facing':'')+(state.turn===1?' ga-second-turn':'')+'">'+header(ui)+'<div class="ga-table">'+player(state,ui,0)+'<div class="ga-field">'+nobleTray(state)+market(state)+bank(state,ui)+'</div>'+player(state,ui,1)+'</div>'+(ui.storageError?'<p class="ga-save-error" role="status">浏览器未能保存本局，关闭页面后可能丢失进度。</p>':'')+(ui.last?'<div class="ga-last" role="status">'+escapeHTML(ui.last)+'</div>':'')+'</div>';
  if (active) {
    const next=Array.from(root.querySelectorAll('[data-action]')).find(el=>Object.keys(active).every(k=>el.dataset[k]===active[k]));
    if (next && !next.disabled) next.focus({preventScroll:true});
  }
}
