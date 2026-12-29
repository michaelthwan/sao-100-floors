// 直接開檔也能讀取。進度模式只讀同源資料，或使用者選取的 JSON，不呼叫遊戲。
(() => {
const B = globalThis.floor1QuestBook, { CAST, ITEMS, PLACES, quests, list, choices, allPeople, stops, area, rewardText } = B;
const $ = id => document.getElementById(id), graph = $('graph'), detail = $('detail'), form = $('filters');
const make = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const button = (label, run, cls = 'btn') => { const e = make('button', label, cls); e.onclick = run; return e; };
const text = (tag, t, cls) => detail.append(make(tag, t, cls));
const lines = arr => arr?.forEach(line => text('p', line));
const person = s => s.who ? CAST[s.who].name : PLACES[s.place].name;
const kind = { gather:'採集', find:'調查', hunt:'狩獵', talk:'交談', choose:'選擇', reach:'抵達', deliver:'交付' };
const time = { morning:'清晨', day:'白天', dusk:'黃昏', night:'夜晚' };
const nSteps = q => q.steps.flatMap(B.variants);
const branch = q => choices(q).filter(c => !c.retry);
const cols = ['area','who','line','level'], fields = [q => stops(q).map(area), allPeople, q => [q.line], q => [String(q.level)]];
let selected = quests[location.hash.slice(1)] ?? list[0], tab = 0, mode = false, records = {}, own = {}, caps = {}, bag = {}, problem = '', visible = list;
$('count').textContent = B.main.length+' 段主線　'+B.side.length+' 條支線';
cols.forEach((col, i) => {
  const select = form.elements[col], ids = [...new Set(list.flatMap(fields[i]))];
  select.add(new Option('全部',''));
  if (i === 3) ids.sort((a,b) => a-b);
  for (const id of ids) select.add(new Option(i === 1 ? CAST[id].name : i === 3 ? 'Lv. '+id : id,id));
});
function load(data, label) {
  try {
    const game = data.play, log = data.log;
    if (!game && !log && label) throw Error('請選擇包含 play 或 log 的存檔');
    if ((game && (game.v !== 1 || !game.data)) || (log && (log.version !== 1 || !log.quests))) throw Error('存檔版本或格式不符');
    records = log?.quests ?? {}; own = game?.data?.quests ?? {}; caps = game?.data?.questFeatures ?? {}; bag = game?.bag ?? {}; problem = '';
    $('source').textContent = (label || (game || log ? '同來源的遊戲存檔' : location.protocol === 'file:' ? '離線開檔，預覽初始狀態。可讀取含 play、log 的 JSON' : '尚無存檔，顯示初始狀態'))+'　／　唯讀';
  } catch (e) { problem = $('source').textContent = e.message+'，未寫入任何資料。'; }
  render();
}
function refresh() {
  try { load({ play:JSON.parse(localStorage.getItem('floor1_1-play')), log:JSON.parse(localStorage.getItem('floor1_1-quests')) }); }
  catch { problem = $('source').textContent = '無法讀取同來源存檔，未寫入任何資料。'; render(); }
}
const entry = id => records['f001:'+id];
const done = id => own.paid?.[id] || entry(id)?.claimed;
function status(q) {
  if (problem) return ['無法讀取', problem];
  const id = q.id, r = entry(id), step = B.resolve(q.steps[r?.done],own.pick?.[id]);
  if (done(id)) return ['已完成',own.paid?.[id] ? (choices(q).find(c => c.id === own.pick?.[id])?.label ?? '已領取獎勵') : '日誌已完成，待遊戲核對背包'];
  if (r) {
    const left = Object.entries(q.need ?? {}).filter(([item,n]) => (bag[item] ?? 0) < n).map(([item,n]) => ITEMS[item].name+' ×'+(n-(bag[item] ?? 0)));
    return ['進行中',(step?.text ?? '待領獎')+(left.length ? '，還缺'+left.join('、') : '')];
  }
  const why = B.blocked(q,done,k => caps[k]);
  return why ? [why === q.wait ? '未開放':'等待中', why] : ['可接取', B.offer(q)];
}
function filter() {
  const term = form.elements.term.value.trim().toLowerCase();
  visible = list.filter(q => cols.every((c,i) => !form.elements[c].value || fields[i](q).includes(form.elements[c].value)) && (!term || JSON.stringify(q).toLowerCase().includes(term)));
  if (!visible.includes(selected)) selected = visible[0] ?? null;
  render();
}
form.oninput = filter; form.onreset = () => requestAnimationFrame(filter); form.onsubmit = e => e.preventDefault();
function select(q) {
  selected = q;
  for (const e of graph.querySelectorAll('button')) e.setAttribute('aria-current', e.dataset.id === q.id);
  if (!visible.includes(q)) { form.reset(); return; }
  location.hash = q.id; show();
}
function drawTree() {
  const w = graph.clientWidth, mid = Math.floor(w*.49), narrow = w < 450, nodes = new Map(), paths = [];
  graph.replaceChildren(); $('matches').textContent = visible.length+' / '+list.length;
  if (!visible.length) { graph.style.height = 'auto'; graph.append(make('p','沒有符合的任務。')); return; }
  const show = new Set(visible);
  for (const q of visible) for (let p = quests[q.after]; p && !show.has(p); p = quests[p.after]) show.add(p);
  function put(q,x,y,width) {
    const node = button('', () => select(q), 'node'+(q.line === '主線' ? ' main':'')+(!visible.includes(q) ? ' dimmed':''));
    const [state, reason] = mode ? status(q) : ['', ''], fork = branch(q);
    node.dataset.id = q.id; node.dataset.status = state; node.setAttribute('aria-current',q === selected);
    node.append(make('strong',q.title),make('em','Lv. '+q.level),make('small',mode ? state+'　'+reason : CAST[q.from].area+'　'+CAST[q.from].name));
    if (fork.length > 1) node.append(make('span','⑂ '+fork.map(c => c.short ?? c.label).join(' ／ '),'fork'));
    node.title = mode ? state+'　'+reason : q.about;
    Object.assign(node.style,{left:x+'px',top:y+'px',width:width+'px'}); graph.append(node);
    const h = node.offsetHeight, cy = y+Math.round(h/2);
    nodes.set(q.id,{ x:x+13,y:cy,end:x+width });
    return y+h+6;
  }
  let y = 4;
  for (const m of list.filter(q => q.line === '主線' && show.has(q))) {
    const end = put(m,0,y,mid-8), children = list.filter(q => q.line !== '主線' && q.after === m.id && show.has(q));
    let last = y;
    function side(a, depth) {
      const x = mid + (narrow ? 12:30) + depth*(narrow ? 14:25);
      last = put(a,x,last,w-x);
      for (const q of list.filter(q => q.after === a.id && show.has(q))) side(q,depth+1);
    }
    for (const q of children) side(q,0);
    y = Math.max(last,end);
  }
  // 沒有畫出來的任務：前置不存在，或前置互相循環
  for (const q of [...show].filter(q => !nodes.has(q.id))) {
    const chain = [q]; let p = q; while (quests[p.after] && !chain.includes(quests[p.after])) chain.push(p = quests[p.after]);
    const why = p.after && !quests[p.after] ? '斷鏈：「'+p.title+'」的前置「'+p.after+'」不存在' : quests[p.after] ? '循環：'+chain.map(c => c.id).join(' → ')+' → '+p.after : '沒有前置，接不上主線';
    const note = make('small',why,'broken'); note.setAttribute('role','alert'); note.style.cssText = 'position:absolute;left:0;top:'+y+'px;color:#b3261e;font-weight:700';
    graph.append(note); y += note.offsetHeight+4; y = put(q,0,y,mid-8);
  }
  graph.style.height = y+'px';
  for (const q of show) {
    const a = nodes.get(q.after), b = nodes.get(q.id); if (!a || !b) continue;
    const main = q.line === '主線', colour = main ? '#377e72':'#7995af';
    let d;
    if (main) d = 'M'+a.x+' '+(a.y+9)+'V'+(b.y-12);
    else {
      const root = quests[q.after].line === '主線', x = root ? mid : a.x, r = Math.min(9, Math.abs(b.y-a.y)/2, b.x-x-12);
      const s = Math.sign(b.y-a.y);
      d = (root ? 'M'+(a.end-1)+' '+a.y+'H'+(x-r)+'Q'+x+' '+a.y+' '+x+' '+(a.y+r*s) : 'M'+x+' '+(a.y+9))+'V'+(b.y-r*s)+'Q'+x+' '+b.y+' '+(x+r)+' '+b.y+'H'+(b.x-11);
    }
    paths.push('<path d="'+d+'" stroke="'+colour+'" stroke-width="1.8" marker-end="url(#'+(main?'down':'side')+')"/>');
  }
  graph.insertAdjacentHTML('afterbegin','<svg width="100%" height="100%" fill="none" aria-hidden="true"><defs>'+['down','side'].map((id,i) => '<marker id="'+id+'" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto" markerUnits="userSpaceOnUse"><path d="M1 1L9 5L1 9" stroke="'+(i?'#7995af':'#377e72')+'" stroke-width="1.8"/></marker>').join('')+'</defs>'+paths.join('')+'</svg>');
}
function steps(q) {
  const row = (i, head, sub, step) => {
    const e = make('div',null,'step'), body = make('div'); e.append(make('span',String(i).padStart(2,'0')),body);
    body.append(make('strong',head),make('div',sub,'type'));
    if (step?.place && PLACES[step.place].notes) for (const n of PLACES[step.place].notes) body.append(make('div',n,'meta'));
    for (const c of step?.choices ?? []) body.append(make('div',c.label+'　'+(c.retry ? '可重試' : c.reward ? rewardText(q,c.id) : c.effect ?? '繼續'),'choice'));
    detail.append(e);
  };
  row(0, B.offer(q),'接取　'+q.label+(q.give ? '　取得'+ITEMS[q.give].name : ''));
  q.steps.forEach((s,i) => B.variants(s).forEach(v => row(i+1,v.text+(v.n > 1 ? ' ×'+v.n : ''),[kind[v.type],area(v),person(v),v.route].filter(Boolean).join('　'),v)));
  if (q.need) text('p','交出　'+Object.entries(q.need).map(([id,n])=>ITEMS[id].name+' ×'+n).join('、'),'meta');
  text('p','獲得　'+rewardText(q,mode && own.pick?.[q.id]),'info');
  text('p','旗標　quest_'+q.id+'　'+branch(q).map(c=>c.id).join(' / '),'meta');
  for (const next of list.filter(v => v.after === q.id)) detail.append(button('接續　'+next.title,()=>select(next)));
}
function script(q) {
  const group = (name, line) => { text('h3',name); lines(line); };
  group(CAST[q.from].name+'　／　'+q.label,q.intro);
  if (q.hint) group('追問',[q.hint]);
  for (const s of nSteps(q)) {
    if (s.lines) group(person(s)+'　／　'+(s.label ?? s.text),s.lines);
    if (s.place && PLACES[s.place].notes) group(person(s),PLACES[s.place].notes);
    if (s.place === 'door') group('查看入口',Object.values(B.door));
    for (const c of s.choices ?? []) group(person(s)+'　／　'+c.label,c.lines);
  }
  for (const r of q.echoes ?? []) group([CAST[r.who].name,'事後',r.pick && choices(q).find(c=>c.id === r.pick)?.label,time[r.time],r.ifPick?.join(' / ')].filter(Boolean).join('　'),r.lines);
  text('h3','人物日常');
  for (const id of allPeople(q)) {
    const d = globalThis.floor1Dialogue[id], wrap = make('details'); wrap.append(make('summary',CAST[id].name));
    const add = (name,arr) => { wrap.append(make('div',name,'type'),make('p',arr.join(' '))); };
    add('初見',d.first); for (const [h,arr] of Object.entries(d.hello)) add(time[h],arr);
    add('重逢',d.again); for (const row of d.small) add('閒聊',row.map(v=>typeof v === 'string' ? time[v] ?? v : JSON.stringify(v)));
    add('道別',[d.bye,d.byeDone]); detail.append(wrap);
  }
}
function preview(q) {
  let pick, i = -1;
  function show(who, words, next, j = 0) {
    detail.replaceChildren(); text('h3',who); text('blockquote',words[j]);
    if (j+1 < words.length) detail.append(button('繼續　'+(j+1)+' / '+words.length,()=>show(who,words,next,j+1)));
    else next();
    detail.append(button('重新試讀',()=>preview(q),'link'));
  }
  function step() {
    const s = B.resolve(q.steps[i],pick);
    if (!s) {
      text('p',rewardText(q,pick),'info');
      for (const r of q.echoes ?? []) if (!r.pick || r.pick === pick) detail.append(button('重訪'+CAST[r.who].name+(time[r.time] ?? ''),()=>show(CAST[r.who].name,r.lines,()=>{})));
      return;
    }
    const more = () => { i++; step(); };
    for (const c of s.choices ?? [s]) detail.append(button(c.label ?? s.text,()=>{
      if (c.id && s.choices && !c.retry) pick = c.id;
      show(person(s),c.lines ?? PLACES[s.place]?.notes ?? [s.text], c.retry ? step : more);
    }));
  }
  detail.append(button(q.label,()=>show(CAST[q.from].name,q.intro,()=>{ i=0; step(); })));
}
function map(q) {
  const plan = make('div',null,'plan'), img = make('img'), points = new Map(); img.src = '../floor-plan.svg'; img.alt = '第一層樓層圖'; plan.append(img);
  stops(q).forEach((s,i) => {
    const p = B.locate(s), coords = s.who ? [p.at] : p.at;
    for (const [x,z] of coords) {
      const key = x+','+z, dot = points.get(key) ?? make('b');
      if (!points.has(key)) { points.set(key,dot); dot.style.left=(x+1800)/36+'%'; dot.style.top=(z+1960)/38.7+'%'; plan.append(dot); }
      dot.textContent += (dot.textContent ? '·':'')+i; dot.title=person(s)+'　'+key;
    }
    text('div',i+'　'+area(s)+'　'+person(s)+'　'+coords.map(p=>'('+p.join(', ')+')').join(' '),'meta');
  });
  detail.prepend(plan);
}
function show() {
  const q = selected, summary = $('summary'); summary.replaceChildren(); detail.replaceChildren(); $('tabs').hidden = !q;
  if (!q) return;
  const h = make('h2',q.title), meta = make('div',q.line+'　Lv. '+q.level+'　'+q.xp+' 經驗　','meta');
  h.append(make('code',q.id)); if (q.after) meta.append('前置 ',button(quests[q.after].title,()=>select(quests[q.after]),'link'));
  summary.append(h,meta,make('p',q.about));
  if (mode) summary.append(make('div',status(q).join('　'),'info'));
  if (q.wait && !mode) summary.append(make('div',q.wait,'choice'));
  [...$('tabs').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===tab));
  [steps,script,preview,map][tab](q); document.querySelector('article').scrollTop = 0;
}
function render() { drawTree(); show(); }
[...$('tabs').children].forEach((b,i)=>b.onclick=()=>{ tab=i; show(); });
for (const id of ['design','state']) $(id).onclick=()=>{
  mode=id==='state'; $('save').hidden=!mode; $('design').setAttribute('aria-pressed',!mode); $('state').setAttribute('aria-pressed',mode); if (mode) refresh(); else render();
};
$('refresh').onclick=refresh;
$('file').onchange=async e=>{ const f=e.target.files[0]; if (!f) return; try { load(JSON.parse(await f.text()),f.name); } catch { problem=$('source').textContent='無法解析 JSON。'; render(); } };
$('export').onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify({ quests:list, places:PLACES, people:CAST, items:ITEMS, door:B.door, dialogue:globalThis.floor1Dialogue },null,2)],{type:'application/json'}));
  const a=make('a'); a.href=url; a.download='floor1-quests.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
};
let width = 0;
const resize = new ResizeObserver(()=>{ document.documentElement.style.setProperty('--head',document.querySelector('main').getBoundingClientRect().top+'px'); if (width !== graph.clientWidth) { width=graph.clientWidth; drawTree(); } });
for (const e of [graph,form,$('save'),document.querySelector('header')]) resize.observe(e);
render();
})();
