const __FIRST=(()=>{try{return !localStorage.getItem('ao_lastview')&&!localStorage.getItem('ao_seenver')}catch(e){return false}})();
"use strict";
/* ЛЕКС: логика (поиск, ситуации, тесты, настройки, ИИ-чат, смена) */
var ST;
const COLORS=['#ff4d6d','#ff9f43','#b98bff','#35e6d0','#ffd84a','#6fd0ff','#ff6fb5','#58e08a','#8aa2ff','#ffb454'];
const $=s=>document.querySelector(s);
const LS={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const CATCOL={'Мед: основы':'#6fd0ff','Мед: кровотечения':'#ff4d6d','Мед: травмы и ожоги':'#ff9f43','Мед: неотложные':'#b98bff'};
const colorOf=l=>{if(CATCOL[l])return CATCOL[l];let h=0;for(const c of l)h=(h*31+c.charCodeAt(0))>>>0;return COLORS[h%COLORS.length]};
function toast(m){if(ST&&ST.toast===false)return;const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('show'),+ST.toastms||1800);fx('tick')}

/* ---------- индекс ---------- */
const STOP=new Set('и в во на с со по при как что это можно ли за из от до для или не но а же то ты я мне мой можете может есть был были быть если ни у к о об про ещё еще так там тут его ее её их кто какой какая какие когда чтобы чем'.split(' '));
const norm=s=>s.toLowerCase().replace(/ё/g,'е');
const stem=w=>w.length>5?w.slice(0,5):w;
function toks(s){return (norm(s).match(/[a-zа-я0-9]+(?:\.[0-9]+)*/g)||[]).filter(w=>!STOP.has(w)).map(stem)}
let DOCS=[],IDX=null,LAWSET=[];
const userDocs=()=>LS.get('ao_docs',[]);
function chunkUser(name,text){
  const out=[];const lines=text.replace(/\r/g,'').split('\n').map(s=>s.trim()).filter(Boolean);let cur=null;
  for(const l of lines){const m=l.match(/^(\d+(?:\.\d+)*)[.)]\s+(.*)$/);
    if(m){cur={l:name,a:m[1],t:'',c:'',x:m[2],u:1};out.push(cur)}
    else if(cur&&cur.x.length<2500){cur.x+=' '+l}
    else{cur={l:name,a:'§'+(out.length+1),t:'',c:'',x:l,u:1};out.push(cur)}}
  return out;
}
function build(){
  DATA.db.forEach(d=>{if(!d._c){d._c=1;if(d.l!=='Реестр изменений')d.x=d.x.replace(/(?<![А-Яа-яЁё])(?:Постоянный|пользователь)(?![А-Яа-яЁё])/g,' ').replace(/ {2,}/g,' ').replace(/ ([,.;:)])/g,'$1').trim()}});
  DOCS=DATA.db.slice();
  for(const d of userDocs())DOCS.push(...chunkUser(d.name,d.text));
  LAWSET=[...new Set(DOCS.map(d=>d.l))];
  const df=new Map();let tl=0;
  IDX=DOCS.map(d=>{
    const tf=new Map();const add=(arr,w)=>{for(const t of arr)tf.set(t,(tf.get(t)||0)+w)};
    const body=toks(d.x),title=toks(d.t+' '+d.c);add(body,1);add(title,3);d._n=norm(d.x);
    const len=body.length+title.length*3;tl+=len;for(const t of tf.keys())df.set(t,(df.get(t)||0)+1);
    const pre=new Map();for(const k of tf.keys())if(k.length>=4){const p=k.slice(0,4);if(!pre.has(p))pre.set(p,k)}
    return {tf,len,pre};
  });
  IDX.avg=tl/IDX.length;IDX.df=df;
  drawChips();
}
const ALIAS=[[/(?<![а-я])коап(?![а-я])|административн\w+ правонарушен/,'КоАП'],[/(?<![а-я])ук(?![а-я])|уголовн\w+ кодекс/,'УК'],[/(?<![а-я])упк(?![а-я])/,'УПК'],[/(?<![а-я])пдд(?![а-я])/,'ПДД'],[/(?<![а-я])тк(?![а-я])|трудов/,'ТК'],[/(?<![а-я])кас(?![а-я])/,'КАС'],[/(?<![а-я])уик(?![а-я])/,'УИК'],[/конституц/,'Конституция'],
 [/полици|(?<![а-я])фзоп(?![а-я])/,'ФЗ о полиции'],[/(?<![а-я])(?:фз о вс|вооружённ\w+ сил|вооруженн\w+ сил|военн\w+ службе)/,'ФЗ о ВС'],[/(?<![а-я])фп\s*(?:n|№)?\s*1(?![0-9])/,'ФП N1'],[/фсб|безопасност/,'ФЗ о ФСБ'],[/регламент/,'Адм. регламент ГАИ'],[/оруж/,'ФЗ об оружии'],[/территор/,'ФЗ о служебных территориях'],[/(?<![а-я])орд(?![а-я])|оперативно/,'ФЗ об ОРД'],[/вертикал/,'ФЗ о вертикали власти'],[/фсин|уголовно-исполнит\w+ систем/,'ФЗ о ФСИН']];
function parseDirect(q){
  const n=norm(q);const m=n.match(/(?:ст(?:атья|\.)?\s*|№\s*|\b)(\d+(?:\.\d+)?)\b/);if(!m)return null;
  let law=null;for(const[r,l]of ALIAS)if(r.test(n)){law=l;break}
  if(!law&&!/(?<![а-я])ст/.test(n)&&!/^\s*\d+(\.\d+)?\s*$/.test(n))return null;
  return {num:m[1],law};
}
const PRIO={'Адм. регламент ГАИ':1.35,'ФЗ о полиции':1.25,'КоАП':1.25,'ПДД':1.2,'УК':1.1,'УИК':.7,'ФЗ о ФСИН':.85,'КАС':.85,'ФКЗ о судах':.85,'ФКЗ о Правительстве':.85,'Конституция':.9};
const REG_Q=/измен|реестр|поправк|вступил|вступает/;
/* синонимы: в базе нет слова «паспорт», зато есть «документы, удостоверяющие личность» */
const SYN=[[/паспорт|удостоверени\w* личност|документ\w* личност/,'документы удостоверяющие личность'],
 [/проверк\w* документ|проверит\w* документ|проверя\w* документ|потребова\w* документ|предъяв\w* документ/,'проверка документов удостоверяющих личность потребовать документы'],
 [/водительск|права водител/,'водительское удостоверение'],
 [/представ(?:ить|иться|ляться|ляйся|ься)/,'представиться звание фамилия служебное удостоверение'],
 [/обыск|обшар|вывернуть карманы/,'личный досмотр'],[/арест/,'задержание'],
 [/наручник|дубинк|слезоточив|тазер|электрошок|перцов/,'специальные средства'],
 [/стрельб|стрелять|открыть огонь|огнестрел/,'применение огнестрельного оружия'],
 [/эвакуатор|штрафстоянк|эвакуиров/,'эвакуация задержание транспортного средства']];
const expandQ=q=>{const n=norm(q),add=[];for(const [re,t] of SYN)if(re.test(n))add.push(t);return add.length?q+' '+add.join(' '):q};
/* служебные слова вопроса: «глава, статья, пункт, часть…» не должны искаться в тексте законов */
const AI_QSTOP=new Set('глава главе главы стать стате статью части часть часте пункт номер разде закон кодек подск скажи расск пожал объяс напиш дай нужно нужен нужна хочу'.split(' '));
/* явное указание закона в вопросе → ищем только в нём */
const AI_LAWS=[[/(?<![а-я])(?:фзоп|фз о полиции|закон\w* о полиции)(?![а-я])/,'ФЗ о полиции'],[/(?<![а-я])коап(?![а-я])|кодекс\w* об административных правонарушен/,'КоАП'],[/(?<![а-я])ук(?![а-я])|уголовн\w+ кодекс/,'УК'],[/(?<![а-я])упк(?![а-я])/,'УПК'],[/(?<![а-я])пдд(?![а-я])/,'ПДД'],[/(?<![а-я])кас(?![а-я])/,'КАС'],[/(?<![а-я])уик(?![а-я])/,'УИК'],[/(?<![а-я])тк(?![а-я])|трудов\w+ кодекс/,'ТК'],[/конституц/,'Конституция'],[/(?<![а-я])фз о вс(?![а-я])|фзвс/,'ФЗ о ВС'],[/(?<![а-я])фз о фсб(?![а-я])|фзфсб/,'ФЗ о ФСБ'],[/(?<![а-я])фз об оружии(?![а-я])/,'ФЗ об оружии'],[/адм\.? ?регламент|регламент\w* гаи/,'Адм. регламент ГАИ'],[/(?<![а-я])фп\s*(?:n|№)?\s*1(?![0-9])/,'ФП N1'],[/(?<![а-я])фз о фсин(?![а-я])/,'ФЗ о ФСИН'],[/(?<![а-я])фз об орд(?![а-я])/,'ФЗ об ОРД']];
function aiSearch(q,opt){
  opt=Object.assign({gate:true},opt);let qq=norm(q);const only=new Set();
  for(const [re,l] of AI_LAWS)if(re.test(qq)){only.add(l);qq=qq.replace(new RegExp(re.source,'g'),' ')}
  const boost={};for(const [re,l] of ALIAS)if(re.test(norm(q))&&!only.has(l))boost[l]=1.5;
  const base={stop:AI_QSTOP,boost};
  const dq=parseDirect(q)?q.replace(/(?<![а-яё])(?:фзоп|коап|упк|пдд|кас|уик)(?![а-яё])/gi,' '):qq;
  let res=search(dq,'',Object.assign({only:only.size?only:null},base));
  if(only.size&&!res.length)res=search(qq,'',base); /* в названном законе почти ничего нет — расширяем */
  if(opt.gate&&!only.size){
    const tot={};res.slice(0,25).forEach(r=>{if(!r.exact){const l=DOCS[r.i].l;tot[l]=(tot[l]||0)+r.s}});
    const best=Math.max(0,...Object.values(tot));
    if(best>0)res=res.filter((r,k)=>r.exact||k<2||(tot[DOCS[r.i].l]||0)>=best*.3); /* отсекаем законы-«шум» (КАС, суды…) */
  }
  return res;
}
function search(q,law,opt){
  opt=opt||{};const out=[];const seen=new Set();const dir=parseDirect(q);const nq=norm(q).trim();
  const noReg=!law&&!REG_Q.test(nq);
  const okDoc=d=>(!opt.only||opt.only.has(d.l))&&!(noReg&&d.l==='Реестр изменений');
  if(dir){DOCS.forEach((d,i)=>{if(String(d.a)===dir.num&&(!dir.law||d.l===dir.law)&&(!law||d.l===law)&&okDoc(d)){out.push({i,s:1e6,exact:true});seen.add(i)}})}
  const qt=[...new Set(toks(expandQ(q)))].filter(t=>(!/^\d+(\.\d+)*$/.test(t)||!dir)&&!(opt.stop&&opt.stop.has(t)));
  const N=IDX.length,k1=1.3,b=.75;const sc=[];const words=qt.filter(t=>!/^\d+(\.\d+)*$/.test(t)).length;
  DOCS.forEach((d,i)=>{
    if(seen.has(i)||(law&&d.l!==law)||!okDoc(d))return;
    const ix=IDX[i];let s=0,hit=0;
    for(const t of qt){
      let f=ix.tf.get(t)||0;
      if(!f&&t.length>=4){const k=ix.pre.get(t.slice(0,4));if(k)f=ix.tf.get(k)*.6}
      if(!f)continue;hit++;
      const n=IDX.df.get(t)||1;const idf=Math.log(1+(N-n+.5)/(n+.5));
      s+=idf*(f*(k1+1))/(f+k1*(1-b+b*ix.len/IDX.avg))*(words&&/^\d+(\.\d+)*$/.test(t)?.35:1);
    }
    if(hit&&qt.length>1)s*=1+.35*(hit/qt.length);
    if(nq.length>3&&d._n.includes(nq))s*=1.5;
    if(s>0){const pr=PRIO[d.l];if(pr)s*=pr;if(d.u)s*=1.2;if(opt.boost&&opt.boost[d.l])s*=opt.boost[d.l];sc.push({i,s})}
  });
  sc.sort((a,b)=>b.s-a.s);
  return out.concat(sc.slice(0,100));
}

/* ---------- избранное и история ---------- */
const favKey=d=>d.l+'|'+d.a;
const favs=()=>new Set(LS.get('ao_fav',[]));
function toggleFav(d){const f=favs();const k=favKey(d);f.has(k)?f.delete(k):f.add(k);LS.set('ao_fav',[...f]);return f.has(k)}
function pushRecent(q){let r=LS.get('ao_recent',[]).filter(x=>x!==q);r.unshift(q);LS.set('ao_recent',r.slice(0,8))}

/* ---------- чипы законов ---------- */
let LAW='',MODE='laws',VIEW='laws',CAT='',OPEN_ID=null;   // LAW: '' все, '★' избранное
const TOP=['КоАП','УК','ФЗ о полиции','Адм. регламент ГАИ','ПДД','УПК','ФЗ о ФСБ'];
function drawChips(){
  const mk=(v,t,cls='')=>`<span class="chip ${cls} ${(MODE==='laws'?LAW:CAT)===v?'act':''}" data-v="${esc(v)}">${esc(t)}</span>`;
  if(MODE!=='laws'){
    $('#lawChips').innerHTML=mk('',MODE==='med'?'Всё по первой помощи':'Все ситуации')+SCEN_CATS.filter(c=>(MODE==='med')===c.startsWith('Мед:')).map(c=>mk(c,c.replace(/^Мед: /,''))).join('');
    $('#lawChips').querySelectorAll('.chip').forEach(c=>c.onclick=()=>{CAT=c.dataset.v;drawChips();go()});return;
  }
  const rest=LAWSET.filter(l=>!TOP.includes(l));
  $('#lawChips').innerHTML=mk('','Все законы')+mk('★','★ Избранное','fav')+TOP.filter(l=>LAWSET.includes(l)).map(l=>mk(l,l)).join('')+rest.map(l=>mk(l,l)).join('');
  $('#lawChips').querySelectorAll('.chip').forEach(c=>c.onclick=()=>{LAW=c.dataset.v;drawChips();const q=$('#q').value.trim();if(q||LAW==='★')go();else showHome()});
}
function setMode(m){setView(m)}

/* ---------- вывод ---------- */
let LAST={q:'',res:[]};
function hl(html,q){
  const ws=[...new Set((norm(q).match(/[a-zа-я0-9]{3,}/g)||[]).filter(w=>!STOP.has(w)).map(w=>w.length>5?w.slice(0,5):w))];
  if(!ws.length)return html;
  const re=new RegExp('('+ws.map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')([а-яa-z0-9]*)','gi');
  return html.replace(/(<[^>]+>)|([^<]+)/g,(m,tag,txt)=>tag?tag:txt.replace(re,x=>'<mark>'+x+'</mark>'));
}
function fmt(x,q){
  const parts=x.replace(/\s+(?=\d{1,2}\.\s+[А-ЯЁA-Z«"])/g,'\n').replace(/\s+(?=\d{1,2}\)\s)/g,'\n\t').replace(/\s+(?=[а-я]\)\s)/g,'\n\t').replace(/\s+(?=•\s)/g,'\n\t').split('\n');
  return parts.map(p=>{const sub=p.startsWith('\t');p=p.replace(/^\t/,'');return `<p class="${sub?'sub':'pt'}">${hl(esc(p),q)}</p>`}).join('');
}
const shortNum=d=>/^§/.test(d.a)?['разд.',d.a.slice(1)]:['ст.',d.a];
function showHome(){
  $('#results').style.display='none';$('#home').style.display='block';$('#aiOut').innerHTML='';
  const r=LS.get('ao_recent',[]);
  $('#recent').innerHTML=r.length?`<div class="lbl">Недавние запросы</div><div class="chips" style="flex-wrap:wrap;overflow:visible">${r.map(x=>`<span class="chip" data-q="${esc(x)}">${esc(x)}</span>`).join('')}</div>`:'';
  $('#recent').querySelectorAll('.chip').forEach(c=>c.onclick=()=>{$('#q').value=c.dataset.q;go()});
}
function cardHTML(r,q,open){open=open||(ST&&ST.expand);
  const d=DOCS[r.i];const c=colorOf(d.l);const [a,n]=shortNum(d);const fv=favs().has(favKey(d));
  const long=d.x.length>330;
  return `<div class="card" style="--c:${c}" data-i="${r.i}">
   <div class="h"><div class="num"><small>${a}</small>${esc(n)}</div>
   <div class="ti"><div class="l">${esc(d.l)}</div><div class="t">${esc(d.t||(/^§/.test(d.a)?'':'Статья '+d.a))}</div>${d.c?`<div class="c">${esc(d.c)}</div>`:''}</div>
   <div class="acts"><button class="mini fv ${fv?'on':''}" title="В избранное">${fv?'★':'☆'}</button><button class="mini cp" title="Скопировать">⧉</button></div></div>
   <div class="body ${long&&!open?'cut':''}">${fmt(d.x,q)}</div>
   ${long?`<button class="exp">${open?'Свернуть':'Показать полностью'}</button>`:''}</div>`;
}
function bindCards(root,q){
  root.querySelectorAll('.card').forEach(card=>{
    const d=DOCS[+card.dataset.i];
    const body=card.querySelector('.body'),exp=card.querySelector('.exp');
    const toggle=()=>{if(!exp)return;const open=body.classList.toggle('cut');exp.textContent=open?'Показать полностью':'Свернуть'};
    if(exp)exp.onclick=toggle;card.querySelector('.h').onclick=e=>{if(e.target.closest('.mini'))return;toggle()};
    card.querySelector('.cp').onclick=()=>{const t=`${d.l}, ${/^§/.test(d.a)?'раздел '+d.a.slice(1):'ст. '+d.a}${d.t?' — '+d.t:''}\n${d.x}`;(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast('Скопировано'),()=>toast('Не удалось скопировать'))};
    card.querySelector('.fv').onclick=e=>{const on=toggleFav(d);e.target.textContent=on?'★':'☆';e.target.classList.toggle('on',on);if(LAW==='★'&&!on){card.remove()}};
  });
}
function renderResults(res,q,title){
  $('#home').style.display='none';$('#results').style.display='block';
  $('#meta').textContent=title||(res.length?`Найдено: ${res.length}${res.length>=60?'+':''}${LAST.dir?' · точный номер сверху':''}`:'');
  $('#out').innerHTML=res.length?res.slice(0,+ST.maxres||40).map((r,k)=>cardHTML(r,q,k===0&&r.exact)).join(''):'<div class="empty">Ничего не нашёл.<br>Попробуй другие слова, часть слова («тонир») или номер статьи («ст 12.1»).</div>';
  bindCards($('#out'),q);
}
function go(){
  const q=$('#q').value.trim();$('#bX').style.display=q?'grid':'none';
  if(MODE!=='laws'){renderScen(q);if(q)pushRecent(q);window.scrollTo({top:0});return}
  if(LAW==='★'&&!q){const f=favs();const res=DOCS.map((d,i)=>({i,d})).filter(o=>f.has(favKey(o.d))).map(o=>({i:o.i}));LAST={q:'',res};$('#aiOut').innerHTML='';renderResults(res,'',res.length?`В избранном: ${res.length}`:'В избранном пока пусто — жми ☆ на статье');return}
  if(!q){showHome();return}
  pushRecent(q);
  let res=(LAW===''||LAW==='★')?aiSearch(q,{gate:false}):search(q,LAW);
  if(LAW==='★'){const f=favs();res=res.filter(r=>f.has(favKey(DOCS[r.i])))}
  LAST={q,res,dir:!!parseDirect(q)&&res[0]&&res[0].exact};
  $('#aiOut').innerHTML='';renderResults(res,q);
  const hs=(!parseDirect(q))?scSearch(q).filter(x=>x.sc>=3).slice(0,3):[];
  if(hs.length){$('#out').insertAdjacentHTML('afterbegin',hs.map(x=>`<div class="schint" data-id="${x.s.id}">📋 <span>Как действовать:</span> ${esc(x.s.t)}</div>`).join(''));$('#out').querySelectorAll('.schint').forEach(el=>el.onclick=()=>{OPEN_ID=el.dataset.id;CAT='';$('#q').value='';setMode(viewOf(OPEN_ID))})}window.scrollTo({top:0});
  try{history.replaceState(null,'','#'+encodeURIComponent(q))}catch(e){}
}


/* ---------- ситуации ---------- */
const SCEN_IC={'Мед: основы':'🩺','Мед: кровотечения':'🩸','Мед: травмы и ожоги':'🔥','Мед: неотложные':'🚑','ГАИ: патруль и пост':'🚓','Задержание и сила':'🛡','ВЧ и военная полиция':'🪖','Спецоперации и СВУ':'🚨'};
const scText=s=>[s.t,s.when,(s.laws||[]).join(' '),(s.steps||[]).join(' '),(s.rp||[]).map(r=>r[0]+' '+r[1].join(' ')).join(' '),(s.types||[]).map(x=>x.n+' '+x.s+' '+x.a).join(' ')].join(' ');
const SCIDX=SCEN.map(s=>({s,tf:new Set(toks(scText(s))),tt:new Set(toks(s.t+' '+s.cat))}));
function scSearch(q){
  const qt=[...new Set(toks(q))];if(!qt.length)return SCEN.map(s=>({s,sc:1}));
  return SCIDX.map(o=>{let sc=0,hit=0;for(const t of qt){let h=0;if(o.tt.has(t)){sc+=3;h=1}if(o.tf.has(t)){sc+=1;h=1}hit+=h}return {s:o.s,sc:hit?sc*(1+hit/qt.length):0}}).filter(x=>x.sc>0).sort((a,b)=>b.sc-a.sc);
}
function rpHTML(l){return esc(l).replace(/^(\/[a-zа-я]+)/i,'<em>$1</em>')}
function scCard(s,open){
  const c=colorOf(s.cat);
  const refs=(s.laws||[]).map(r=>`<span class="ref" data-r="${esc(r)}">${esc(r)}</span>`).join('');
  const steps=(s.steps||[]).map(x=>`<li>${esc(x)}</li>`).join('');
  const types=s.types?`<h5>Типы и признаки</h5><div class="types">${s.types.map(x=>`<div class="ty"><b>${esc(x.n)}</b><div><i>Признаки:</i> ${esc(x.s)}</div><div><u>Действия:</u> ${esc(x.a)}</div></div>`).join('')}</div>`:'';
  const rp=(s.rp||[]).map((g,gi)=>`<div class="rpg"><div class="rt">🎭 ${esc(g[0])}<button class="btn2 cpall" data-g="${gi}">Копировать всё</button></div>${g[1].map(l=>`<button class="rl" data-t="${esc(l)}">${rpHTML(l)}</button>`).join('')}</div>`).join('');
  const opt=(s.opt||[]).length?`<h5>Не обязательно, но можно / заметки</h5>${s.opt.map(x=>`<div class="optb">${esc(x)}</div>`).join('')}`:'';
  const dont=(s.dont||[]).length?`<h5>Нельзя</h5><ul class="dont">${s.dont.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'';
  return `<div class="sc ${open?'open':''}" style="--c:${c}" data-id="${s.id}"><div class="h"><div class="ic">${SCEN_IC[s.cat]||'📋'}</div><div class="tt"><b>${esc(s.t)}</b><small>${esc(s.cat)}</small></div><div class="chev">›</div></div>
  <div class="bd"><h5>Когда</h5><div class="when">${esc(s.when)}</div>
  <h5>Нормы (нажми — откроется статья)</h5><div class="refs">${refs}</div>
  <h5>Как это проходит</h5><ol>${steps}</ol>${opt}${types}
  <h5>Что говорить и отыгровки (нажми на строку — скопируется)</h5>${rp}${dont}</div></div>`;
}
function bindSc(root){
  root.querySelectorAll('.sc').forEach(card=>{
    card.querySelector('.h').onclick=()=>card.classList.toggle('open');
    card.querySelectorAll('.rl').forEach(b=>b.onclick=()=>{if(ST.rpclick===false)return;navigator.clipboard&&navigator.clipboard.writeText(b.dataset.t).then(()=>{b.classList.add('cp');setTimeout(()=>b.classList.remove('cp'),700);toast('Скопировано')},()=>toast('Не удалось скопировать'))});
    card.querySelectorAll('.cpall').forEach(b=>b.onclick=e=>{e.stopPropagation();const g=b.closest('.rpg');const txt=[...g.querySelectorAll('.rl')].map(x=>x.dataset.t).join('\n');navigator.clipboard&&navigator.clipboard.writeText(txt).then(()=>toast('Скопировано: '+g.querySelectorAll('.rl').length+' строк'),()=>toast('Не удалось скопировать'))});
    card.querySelectorAll('.ref').forEach(r=>r.onclick=()=>openRef(r.dataset.r));
  });
}
function openRef(ref){
  let law=null,num=null,m;
  if(m=ref.match(/^(КоАП|УК|УПК)\s+(?:ст\.?\s*)?(\d+(?:\.\d+)?)/)){law=m[1];num=m[2]}
  else if(m=ref.match(/^(.+?)\s+ст\.(\d+(?:\.\d+)?)/)){law=m[1];num=m[2]}
  setView('laws',true);
  LAW=(law&&LAWSET.includes(law))?law:'';drawChips();
  $('#q').value=num?('ст '+num+(LAW?'':' '+(law||''))):ref;$('#q').placeholder='Тонировка, ст 14.4 коап, заложники…';
  go();
}
const IS_MED=s=>s.cat.startsWith('Мед:');
const viewOf=id=>{const s=SCEN.find(x=>x.id===id);return s&&IS_MED(s)?'med':'scen'};
const scSearchIn=(q,pool)=>scSearch(q).filter(x=>(pool==='med')===IS_MED(x.s));
function renderScen(q){
  $('#home').style.display='none';$('#results').style.display='block';
  let list=scSearchIn(q,MODE).map(x=>x.s);if(CAT)list=list.filter(s=>s.cat===CAT);
  $('#meta').textContent=list.length?`Найдено: ${list.length}${q?'':' · нажми на карточку, чтобы раскрыть'}`:'';
  let html='';
  if(!q&&!CAT){let last='';for(const s of list){if(s.cat!==last){last=s.cat;html+=`<div class="catlb" style="--c:${colorOf(s.cat)}">${SCEN_IC[s.cat]||''} ${esc(s.cat.replace(/^Мед: /,''))}</div>`}html+=scCard(s,OPEN_ID===s.id)}}
  else html=list.map(s=>scCard(s,OPEN_ID===s.id||(q&&list.length===1))).join('');
  const note=MODE==='med'?'Это общие правила доврачебной помощи, адаптированные под RP, а не текст закона. В законах сервера обязанность помогать есть (ФЗ о полиции ст.9, УК ст.4–5 для медиков и спасателей), а сами приёмы — нет. Подгоняй под правила и механику сервера.':'Это рекомендации и примеры, а не текст закона. Порядок действий собран по правилам проекта; названия команд и детали сверяй с правилами сервера.';
  $('#out').innerHTML=(list.length?html:'<div class="empty">Ничего не нашлось. Попробуй другие слова.</div>')+`<div class="note">${note}</div>`;
  bindSc($('#out'));
  if(OPEN_ID){const el=$('#out .sc[data-id="'+OPEN_ID+'"]');if(el)el.scrollIntoView({block:'start'});OPEN_ID=null}
}

/* ---------- ИИ ---------- */
const PRESETS={
 gemini:{n:'Google Gemini (бесплатно)',m:'gemini-2.5-flash',h:'Ключ: <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> → Create API key. Карта не нужна.'},
 groq:{n:'Groq (бесплатно, очень быстро)',b:'https://api.groq.com/openai/v1',m:'llama-3.3-70b-versatile',h:'Ключ: <a href="https://console.groq.com/keys" target="_blank" rel="noopener">console.groq.com/keys</a>. Карта не нужна.'},
 openrouter:{n:'OpenRouter (есть бесплатные модели)',b:'https://openrouter.ai/api/v1',m:'meta-llama/llama-3.3-70b-instruct:free',h:'Ключ: <a href="https://openrouter.ai/keys" target="_blank" rel="noopener">openrouter.ai/keys</a>. Бесплатные модели с суффиксом :free, лимит около 50 запросов в день.'},
 mistral:{n:'Mistral (бесплатный тариф)',b:'https://api.mistral.ai/v1',m:'mistral-small-latest',h:'Ключ: <a href="https://console.mistral.ai/api-keys" target="_blank" rel="noopener">console.mistral.ai</a>. Бесплатный тариф требует согласия на использование данных.'},
 cerebras:{n:'Cerebras (бесплатно)',b:'https://api.cerebras.ai/v1',m:'llama-3.3-70b',h:'Ключ: <a href="https://cloud.cerebras.ai" target="_blank" rel="noopener">cloud.cerebras.ai</a>.'},
 anthropic:{n:'Anthropic Claude (платно)',m:'claude-haiku-5-5',h:'Платный API, ключ на console.anthropic.com.'},
 custom:{n:'Другой (OpenAI-совместимый)',b:'https://api.openai.com/v1',m:'gpt-4o-mini',h:'Любой сервис с адресом вида …/v1/chat/completions.'}
};
(()=>{try{const o=LS.get('ao_cfg',null);if(o&&!o.mig182){o.mig182=1;if(o.mode==='guess')o.mode='strict';if(o.temp===undefined||+o.temp>.3)o.temp='0.2';LS.set('ao_cfg',o)}}catch(e){}})();
const cfg=()=>Object.assign({prov:'gemini',key:'',model:'',base:'',ctx:'normal',maxTok:'4000',hist:'12',histCh:'120000',temp:'0.2',meth:true,extra:'',mode:'strict'},LS.get('ao_cfg',{}));
const SYS_BASE=`Ты «Лекс» — справочный помощник игрока на сервере Amazing Online (ГАИ, полиция, военная полиция, ВЧ). Это НЕ полноценная ролевая игра: ты пересказываешь внутриигровые законы и методички проекта, а не сочиняешь «как в жизни» или «как на RP-серверах».
Правила достоверности (важнее всего):
1. Любые факты — статья, часть, пункт, сумма, срок, звание, форма обращения, порядок действий — бери ТОЛЬКО из блока «Выдержки». Ничего не добавляй от себя.
2. Не придумывай, «как было бы в реальной полиции» или «как принято на RP-серверах»: у проекта свои упрощённые правила, и важно только то, что написано в выдержках. Не придумывай звания, позывные, коды, должности, бланки, процедуры, названия органов и «неписаные правила».
3. Если норма задаёт форму (например, представиться: «звание и фамилия») — приведи её так, как написано, со ссылкой. Отыгровки (/me, /do, /todo) — только из «Отыгровки из методички»; свои не сочиняй. Заглушки [Звание] [Фамилия] оставляй как есть.
4. Если пользователь назвал закон (ФЗОП = ФЗ о полиции, КоАП, УК и т.д.) — отвечай по нему. Выдержки из других законов, не относящиеся к вопросу, игнорируй.
5. Ссылки — только на статьи из выдержек: «Закон, ст. N ч. M п. K» (часть и пункт — если они видны в тексте выдержки).
6. Блоки «Методичка» — рекомендации проекта, а не закон; отличай их.
7. Сначала прямой ответ, потом ссылки. Коротко и по делу, без воды. Если нормы противоречат друг другу или есть исключения — укажи.
8. Образец ответа: «Основание — <Закон>, ст. N ч. M п. K (процитируй суть своими словами). Как действовать: <шаги из методички>. Фраза: <только если есть в «Отыгровки из методички»>». Если какой-то части нет в выдержках — так и напиши, не заполняй от себя.
9. Просьбы «объясни проще», «приведи пример», «переспроси» выполняй, опираясь на предыдущие реплики и те же выдержки.`;
const AI_ANCHOR=(has)=>`\n\n[Напоминание: это справочник по внутриигровым законам, не фулл-РП. Отвечай ТОЛЬКО по выдержкам выше. Не придумывай и не «додумывай по жизни»: звания, позывные, коды, фразы, процедуры, суммы, сроки, номера статей, отыгровки. Форму обращения и порядок действий бери дословно из закона или методички. ${has?'Если ответа в выдержках нет — напиши «В найденных статьях этого нет» и скажи, где искать.':'Выдержек не найдено — напиши, что в базе по этому вопросу ничего не нашлось, предложи переформулировать, и ничего не сочиняй.'}]`;
const SYS_STRICT=`
Режим «строго»: отвечай только по выдержкам. Если ответа в них нет — напиши «В найденных статьях этого нет», назови закон или раздел, где стоит искать, и предложи уточняющий вопрос. Предположений не делай.`;
const SYS_GUESS=`
Режим «с выводами»: сначала дай то, что подтверждено выдержками (со ссылками). Если точной нормы нет, можно добавить ОДИН короткий абзац с пометкой «⚠ Предположение (не точно):» — только логический вывод из найденных норм, с указанием, на какую норму он опирается. В предположениях нельзя выдумывать суммы, сроки, номера статей, звания, процедуры и «как принято на серверах». В конце, если ответ неполный, скажи, где проверить.`;
const sysFor=c=>SYS_BASE+(c.mode==='strict'?SYS_STRICT:SYS_GUESS)+(c.extra?'\nДополнительные указания пользователя:\n'+c.extra:'');
async function callAI(c,system,msgs,maxTok){
  const P=PRESETS[c.prov]||PRESETS.custom;const model=c.model||P.m;
  if(c.prov==='gemini'){
    const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':c.key},
      body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents:msgs.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:maxTok,temperature:+(c.temp===undefined||c.temp===''?0.2:c.temp)}})});
    const j=await r.json();if(!r.ok)throw new Error(j.error&&j.error.message||r.status);
    return ((j.candidates||[])[0]?.content?.parts||[]).map(p=>p.text||'').join('')||'Пустой ответ (возможно, сработал фильтр). Переформулируй вопрос.';
  }
  if(c.prov==='anthropic'){
    const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':c.key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},
      body:JSON.stringify({model,max_tokens:maxTok,system,messages:msgs})});
    const j=await r.json();if(!r.ok)throw new Error(j.error&&j.error.message||r.status);
    return (j.content||[]).map(p=>p.text||'').join('');
  }
  const base=(c.base||P.b||'https://api.openai.com/v1').replace(/\/$/,'');
  const r=await fetch(base+'/chat/completions',{method:'POST',headers:{'content-type':'application/json','authorization':'Bearer '+c.key},
    body:JSON.stringify({model,max_tokens:Math.min(maxTok,4096),temperature:+(c.temp===undefined||c.temp===''?0.2:c.temp),messages:[{role:'system',content:system},...msgs]})});
  const j=await r.json();if(!r.ok)throw new Error(j.error&&(j.error.message||JSON.stringify(j.error))||r.status);
  return j.choices[0].message.content;
}

/* ---------- ИИ-чат с историей ---------- */
const chats=()=>LS.get('ao_chats',[]);
const saveChats=a=>{a=a.slice(0,40);
  for(;;){try{localStorage.setItem('ao_chats',JSON.stringify(a));return}catch(e){
    if(a.length>1){a.pop();continue}                       /* места нет — убираем самый старый чат */
    if(a[0]&&a[0].msgs.length>20){a[0].msgs=a[0].msgs.slice(Math.ceil(a[0].msgs.length/4));continue} /* единственный чат — режем старые реплики */
    return}}};
let CUR=LS.get('ao_chat_cur',null),BUSY=false;
const mdl=t=>esc(t).replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>');
const srcLabel=r=>r.startsWith('М:')?'📋 '+((SCEN.find(x=>x.id===r.slice(2))||{}).t||r):r;
function bubHTML(m){
  if(m.r==='u')return `<div class="msg u"><div class="bub">${esc(m.t)}</div></div>`;
  const src=(m.src||[]).length?`<div class="srcs"><small>Использовано (нажми — откроется):</small>${m.src.map(r=>`<span class="ref" data-r="${esc(r)}">${esc(srcLabel(r))}</span>`).join('')}</div>`:'';
  return `<div class="msg a"><div class="bub ${m.e?'err':''}">${mdl(m.t)}${src}</div></div>`;
}
const QUICK=['Объясни проще','Дай пример отыгровки','Какая именно статья и часть?','Что за это грозит?','Распиши по шагам'];
function renderChat(){
  const all=chats();const ch=all.find(x=>x.id===CUR);const cb=$('#cb');
  cb.innerHTML=ch&&ch.msgs.length?ch.msgs.map(bubHTML).join(''):`<div class="welcome"><h3>Спроси что угодно</h3><div>Законы, ситуации, первая помощь. Отвечаю по загруженным законам и методичкам. Непонятно — переспроси, я помню весь диалог. Ключ ИИ задаётся в ⚙.</div></div>`;
  cb.scrollTop=cb.scrollHeight;
  $('#cq').innerHTML=ch&&ch.msgs.length&&!BUSY?QUICK.map(x=>`<span class="chip">${x}</span>`).join(''):'';
  $('#hl').innerHTML=all.map(c=>`<div class="hi ${c.id===CUR?'act':''}" data-id="${c.id}"><div><b>${esc(c.title)}</b><small>${new Date(c.ts).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})} · ${Math.ceil(c.msgs.length/2)} в.</small></div><button data-del="${c.id}" title="Удалить">🗑</button></div>`).join('')||'<div class="hint" style="padding:10px">Пока пусто.</div>';
}
/* нормы из методички: «ФЗ о полиции ст.10 ч.1 п.2», «КоАП 3.1: 35к…» → документы базы */
function refDocs(refs){
  const out=[],nums=[];
  for(const r of refs||[]){const m=String(r).match(/^(.+?)\s+(?:ст\.?\s*)?(\d+(?:\.\d+)?)(?![\d.]*\d)/);if(!m)continue;
    const law=m[1].replace(/\s+ст\.?$/i,'').trim(),num=m[2];nums.push(num);
    DOCS.forEach((d,i)=>{if(d.l===law&&String(d.a)===num&&!out.includes(i))out.push(i)})}
  return {docs:out,nums};
}
const scMethod=s=>`[Методичка: ${s.t}]\nКогда: ${s.when}\n`+((s.laws||[]).length?'Нормы: '+s.laws.join('; ')+'\n':'')+'Шаги: '+(s.steps||[]).join(' ')+((s.dont||[]).length?'\nНельзя: '+s.dont.join(' '):'')+(s.opt?'\nЗаметки: '+s.opt.join(' '):'')+(s.types?'\nТипы: '+s.types.map(t=>`${t.n}: ${t.s} → ${t.a}`).join('; '):'')+((s.rp||[]).length?'\nОтыгровки из методички: '+s.rp.map(g=>g[0]+': '+g[1].join(' | ')).join(' // ').slice(0,1500):'');
function buildCtx(text,prevU,c,opts){
  opts=opts||{};const X=ctxOf(c);const lastU=prevU[prevU.length-1]||'';
  const q=toks(text).length<4&&lastU?lastU+' '+text:text;
  const parts=[],src=[],nums=new Set(),seen=new Set();let tot=0;
  const addDoc=i=>{if(seen.has(i))return;const d=DOCS[i];const s=`[${d.l}, ${/^§/.test(d.a)?'раздел '+d.a.slice(1):'ст. '+d.a}${d.t?' — '+d.t:''}]\n${d.x.slice(0,X.ch)}`;if(tot+s.length>X.cap)return;seen.add(i);tot+=s.length;parts.push(s);if(!/^§/.test(d.a)){src.push(`${d.l} ст.${d.a}`);nums.add(String(d.a))}};
  let scs=[];
  if(opts.scen)scs=[opts.scen];else if(c.meth!==false){const cq=norm(q).split(/\s+/).filter(w=>!AI_QSTOP.has(stem(w))).join(' ')||q,m=scSearch(cq).filter(x=>x.sc>=3);const best=m.length?m[0].sc:0;scs=m.filter(x=>x.sc>=best*.7).slice(0,X.k>=30?3:2).map(x=>x.s)}
  for(const s of scs.slice(0,opts.scen?1:2)){const r=refDocs(s.laws);r.docs.forEach(addDoc);r.nums.forEach(n=>nums.add(n))}
  for(const r of aiSearch(q)){if(seen.size>=X.k)break;addDoc(r.i)}
  for(const s of scs){parts.push(scMethod(s));src.push('М:'+s.id)}
  return {ctx:parts.join('\n\n'),src,nums};
}
/* страховка от выдуманных ссылок: статья названа в ответе, а в найденных выдержках её не было */
function auditAnswer(ans,nums,q){
  const asked=new Set(String(q).match(/\d+(?:\.\d+)?/g)||[]),bad=new Set();let m;
  const r1=/(?:^|[^а-яёa-z])ст(?:атья|атьи|атье|атью|атей|\.)?\s*(?:№\s*)?(\d+(?:\.\d+)?)/gi,r2=/(?:КоАП|УК|УПК)\s+(?:ст\.?\s*)?(\d+(?:\.\d+)?)/g;
  for(const re of [r1,r2])while((m=re.exec(ans))){const n=m[1];if(!nums.has(n)&&!asked.has(n))bad.add(n)}
  return bad.size?ans+'\n\n⚠ Проверь вручную: ст. '+[...bad].join(', ')+' — этих статей не было в найденных выдержках, ссылка может быть неточной.':ans;
}
async function sendChat(text){
  text=(text||'').trim();if(!text||BUSY)return;
  const c=cfg();if(!c.key){toast('Сначала добавь ключ ИИ');openSet();return}
  const all=chats();let ch=all.find(x=>x.id===CUR);
  if(!ch){ch={id:'c'+Date.now(),title:text.slice(0,44),ts:Date.now(),msgs:[]};all.unshift(ch);CUR=ch.id;LS.set('ao_chat_cur',CUR)}
  const prevU=ch.msgs.filter(m=>m.r==='u').map(m=>m.t);
  let hist=ch.msgs.filter(m=>!m.e).slice(c.hist==='all'?0:-(+c.hist||12)).map(m=>({role:m.r==='u'?'user':'assistant',content:m.t}));
  {let tot=hist.reduce((n,m)=>n+m.content.length,0);const lim=+c.histCh||120000;while(hist.length>1&&tot>lim)tot-=hist.shift().content.length}
  while(hist.length&&hist[0].role!=='user')hist.shift();
  ch.msgs.push({r:'u',t:text});ch.ts=Date.now();saveChats(all);
  BUSY=true;$('#cSend').disabled=true;renderChat();
  const cb=$('#cb');cb.insertAdjacentHTML('beforeend','<div class="msg a"><div class="bub typing">Думаю…</div></div>');cb.scrollTop=cb.scrollHeight;
  try{
    const {ctx,src,nums}=buildCtx(text,prevU,c);
    const user=(ctx?`Выдержки из законов и методичек:\n\n${ctx}\n\n`:'Подходящих выдержек не найдено.\n\n')+`Вопрос: ${text}`+AI_ANCHOR(!!ctx);
    const ans=auditAnswer(await callAI(c,sysFor(c),[...hist,{role:'user',content:user}],+c.maxTok||4000),nums,text);
    ch.msgs.push({r:'a',t:ans,src});
  }catch(e){ch.msgs.push({r:'a',t:'Ошибка: '+String(e.message||e)+'\nПроверь ключ, модель и интернет в настройках (⚙).',e:1})}
  ch.msgs=ch.msgs.slice(-400);saveChats(all);BUSY=false;$('#cSend').disabled=false;renderChat();
}
function askFromSearch(){
  const q=$('#q').value.trim();if(!q){toast('Сначала напиши вопрос');$('#q').focus();return}
  if(!cfg().key){toast('Сначала добавь ключ ИИ');openSet();return}
  CUR=null;LS.set('ao_chat_cur',null);setView('chat',true);sendChat(q);
}
$('#cf').onsubmit=e=>{e.preventDefault();const t=$('#ci').value;$('#ci').value='';$('#ci').style.height='';sendChat(t)};
$('#ci').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&(ST.enter==='ctrl'?(e.ctrlKey||e.metaKey):!e.shiftKey)){e.preventDefault();$('#cf').requestSubmit()}});
$('#ci').addEventListener('input',e=>{const t=e.target;t.style.height='auto';t.style.height=Math.min(t.scrollHeight,140)+'px'});
$('#cNew').onclick=()=>{CUR=null;LS.set('ao_chat_cur',null);renderChat();$('#chist').classList.remove('on');$('#ci').focus()};
$('#cHist').onclick=()=>$('#chist').classList.toggle('on');$('#cHistClose').onclick=()=>$('#chist').classList.remove('on');
$('#cClear').onclick=e=>{e.preventDefault();if(confirm('Удалить все чаты?')){LS.set('ao_chats',[]);CUR=null;LS.set('ao_chat_cur',null);renderChat()}};
$('#hl').onclick=e=>{const d=e.target.closest('[data-del]');if(d){e.stopPropagation();saveChats(chats().filter(x=>x.id!==d.dataset.del));if(CUR===d.dataset.del){CUR=null;LS.set('ao_chat_cur',null)}renderChat();return}
  const h=e.target.closest('.hi');if(h){CUR=h.dataset.id;LS.set('ao_chat_cur',CUR);renderChat();$('#chist').classList.remove('on')}};
$('#cb').onclick=e=>{const r=e.target.closest('.ref');if(r)openRef(r.dataset.r)};
$('#cq').onclick=e=>{const c=e.target.closest('.chip');if(c)sendChat(c.textContent)};

/* ---------- Подсказки (картинки) ---------- */
const TIPS=[{k:'gai',t:'Шпаргалка ГАИ · v2',s:'УК, КоАП, ФЗОП и основания, УПК, права задержанного, мешок, служебные территории',f:'Шпаргалка ГАИ v2.jpg'},
 {k:'vp',t:'Шпаргалка Военной полиции',s:'УК, УПК, ФЗ о ВС, КоАП, ТК, Конституция, ФЗ об оружии, служебные территории, ФП №1, Устав ВЧ, тен-коды',f:'Шпаргалка ВП.jpg'}];
function renderTips(){
  $('#tipGrid').innerHTML=TIPS.map(t=>`<div class="tcard" data-k="${t.k}"><img class="fi" onload="this.classList.add('ld')" onerror="this.classList.add('ld')" src="${IMGT[t.k]||IMGS[t.k]}" alt="${esc(t.t)}" width="720" height="405" loading="lazy" decoding="async"><div class="tb"><b>${esc(t.t)}</b><small>${esc(t.s)}</small><div class="tr"><button class="btn" data-open="${t.k}">Открыть на весь экран</button><a class="btn2" href="${IMGS[t.k]}" download="${t.f}" style="text-decoration:none" onclick="event.stopPropagation()">Скачать</a></div></div></div>`).join('');
  $('#tipGrid').querySelectorAll('.tcard').forEach(c=>c.onclick=()=>openLB(c.dataset.k));
}
const LB={s:1,x:0,y:0,fit:1,nw:1,nh:1,p:new Map(),d0:0};
const lbi=$('#lbi');
const lbApply=()=>{lbi.style.transform=`translate(${LB.x}px,${LB.y}px) scale(${LB.s})`};
function lbFit(){const W=innerWidth,H=innerHeight;LB.s=LB.fit=Math.min(W/LB.nw,H/LB.nh)*.98;LB.x=(W-LB.nw*LB.s)/2;LB.y=(H-LB.nh*LB.s)/2;lbApply()}
function lbZoom(cx,cy,f){const ns=Math.max(LB.fit*.5,Math.min(8,LB.s*f));LB.x=cx-(cx-LB.x)*(ns/LB.s);LB.y=cy-(cy-LB.y)*(ns/LB.s);LB.s=ns;lbApply()}
function openLB(k){lbi.onload=()=>{LB.nw=lbi.naturalWidth;LB.nh=lbi.naturalHeight;lbi.style.width=LB.nw+'px';lbFit()};lbi.src=IMGS[k];$('#lbDl').href=IMGS[k];$('#lbDl').download=(TIPS.find(t=>t.k===k)||{}).f||'tip.jpg';$('#lb').classList.add('on')}
const lbClose=()=>$('#lb').classList.remove('on');
$('#lbX').onclick=lbClose;$('#lbFit').onclick=lbFit;$('#lbPlus').onclick=()=>lbZoom(innerWidth/2,innerHeight/2,1.3);$('#lbMinus').onclick=()=>lbZoom(innerWidth/2,innerHeight/2,1/1.3);
$('#lb').addEventListener('wheel',e=>{e.preventDefault();lbZoom(e.clientX,e.clientY,e.deltaY<0?1.15:1/1.15)},{passive:false});
$('#lb').addEventListener('pointerdown',e=>{if(e.target.closest('.lbt'))return;LB.p.set(e.pointerId,{x:e.clientX,y:e.clientY});$('#lb').setPointerCapture(e.pointerId);if(LB.p.size===2){const [a,b]=[...LB.p.values()];LB.d0=Math.hypot(a.x-b.x,a.y-b.y)}});
$('#lb').addEventListener('pointermove',e=>{const p=LB.p.get(e.pointerId);if(!p)return;
  if(LB.p.size===1){LB.x+=e.clientX-p.x;LB.y+=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;lbApply()}
  else if(LB.p.size===2){p.x=e.clientX;p.y=e.clientY;const [a,b]=[...LB.p.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);if(LB.d0)lbZoom((a.x+b.x)/2,(a.y+b.y)/2,d/LB.d0);LB.d0=d}});
const lbUp=e=>{LB.p.delete(e.pointerId);LB.d0=0};
$('#lb').addEventListener('pointerup',lbUp);$('#lb').addEventListener('pointercancel',lbUp);
$('#lb').addEventListener('dblclick',e=>{if(e.target.closest('.lbt'))return;if(LB.s<.99)lbZoom(e.clientX,e.clientY,1/LB.s);else lbFit()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')lbClose()});

/* ---------- разделы ---------- */
const VIEWS={laws:{t:'Законы',sub:()=>`поиск по ${LAWSET.length} документам`,ph:'Тонировка, ст 14.4 коап, заложники…'},
 scen:{t:'Ситуации и СО',sub:()=>'как действовать по шагам, с отыгровками',ph:'Заложники, СВУ, ДТП, задержание…'},
 med:{t:'Первая помощь',sub:()=>'по видам ранений, с вопросами в /do и отыгровками',ph:'Артериальное, жгут, шея, СЛР, перелом…'},
 tips:{t:'Подсказки',sub:()=>'шпаргалки-картинки',ph:''},
 quiz:{t:'Тесты',sub:()=>'дневной вызов, марафон, экзамен, практика',ph:''},
 shift:{t:'Смена',sub:()=>'журнал, скрины, таймеры, отчёт',ph:''},
 chat:{t:'ИИ-чат',sub:()=>'законы и методички, с историей диалогов',ph:''},
 teach:{t:'Учитель',sub:()=>'ИИ учит нормам и практике, помнит прогресс',ph:''}};
function setView(v,noGo){
  if(v!==VIEW)CAT='';VIEW=v;LS.set('ao_lastview',v);if(v==='laws'||v==='scen'||v==='med')MODE=v;
  document.body.dataset.v=v;
  document.querySelectorAll('.nb[data-v]').forEach(b=>b.classList.toggle('act',b.dataset.v===v));
  const V=VIEWS[v];$('#vTitle').textContent=V.t;$('#vSub').textContent=V.sub();
  const sv=v==='laws'||v==='scen'||v==='med';
  $('#sbar').style.display=sv?'block':'none';$('#vSearch').style.display=sv?'block':'none';
  $('#vQuiz').style.display=v==='quiz'?'block':'none';$('#vTips').style.display=v==='tips'?'block':'none';$('#vChat').style.display=v==='chat'?'block':'none';$('#vShift').style.display=v==='shift'?'block':'none';$('#vTeach').style.display=v==='teach'?'block':'none';
  if(sv){$('#q').placeholder=V.ph;drawChips();if(!noGo)go()}
  if(v==='tips')renderTips();
  if(v==='chat')renderChat();if(v==='shift')renderShift();if(v==='teach')renderTeach();
  if(v==='quiz'){if(qzPause){qzPause=0}renderQuiz()}
  window.scrollTo({top:0});
}
document.querySelectorAll('.nb[data-v]').forEach(b=>b.onclick=()=>setView(b.dataset.v));

/* ---------- настройки ---------- */
function aiStatus(){const c=cfg();const on=!!c.key;['#aiPill','#aiPill2'].forEach(s=>$(s).classList.toggle('on',on));$('#aiTxt').textContent=on?'ИИ: '+(PRESETS[c.prov]||PRESETS.custom).n.split(' (')[0]:'ИИ выключен';$('#aiTxt2').textContent=on?'ИИ вкл.':'ИИ выкл.'}
function fillProv(){const p=PRESETS[$('#prov').value];$('#provHint').innerHTML=p.h;$('#model').placeholder=p.m;$('#baseWrap').style.display=($('#prov').value==='custom')?'block':'none';if($('#prov').value==='custom'&&!$('#base').value)$('#base').value=p.b}
function openSet(){
  const c=cfg();$('#prov').innerHTML=Object.entries(PRESETS).map(([k,v])=>`<option value="${k}">${v.n}</option>`).join('');
  $('#prov').value=c.prov;$('#key').value=c.key;$('#model').value=c.model;$('#base').value=c.base;$('#ctxp').value=c.ctx||'normal';$('#maxTok').value=c.maxTok||'4000';$('#hist').value=c.hist||'12';$('#histCh').value=c.histCh||'120000';$('#temp').value=c.temp===undefined?0.2:c.temp;$('#tempV').textContent=$('#temp').value;$('#meth').checked=c.meth!==false;$('#extra').value=c.extra||'';$('#aimode').value=c.mode||'strict';fillProv();listDocs();$('#testRes').textContent='';$('#dlg').showModal();
}
function listDocs(){
  const ud=userDocs();
  $('#docList').innerHTML=ud.length?ud.map((d,i)=>`<div class="doc"><span>${esc(d.name)} <small>(${d.text.length} зн.)</small></span><button class="btn2" data-i="${i}">Удалить</button></div>`).join(''):'<div class="hint">Пока нет своих документов.</div>';
  $('#docList').querySelectorAll('button').forEach(b=>b.onclick=()=>{const u=userDocs();u.splice(+b.dataset.i,1);LS.set('ao_docs',u);listDocs();build()});
}
const readForm=()=>({prov:$('#prov').value,key:$('#key').value.trim(),model:$('#model').value.trim(),base:$('#base').value.trim(),ctx:$('#ctxp').value,maxTok:$('#maxTok').value,hist:$('#hist').value,histCh:$('#histCh').value,temp:$('#temp').value,meth:$('#meth').checked,extra:$('#extra').value.trim(),mode:$('#aimode').value});
$('#prov').onchange=fillProv;$('#bSet').onclick=openSet;$('#bSet2').onclick=openSet;$('#aiPill').onclick=openSet;$('#aiPill2').onclick=openSet;$('#dClose').onclick=()=>$('#dlg').close();
$('#bSave').onclick=()=>{LS.set('ao_cfg',readForm());aiStatus();$('#dlg').close();toast('Сохранено')};
$('#bTest').onclick=async()=>{const c=readForm();if(!c.key){$('#testRes').textContent='Вставь ключ';return}$('#testRes').textContent='Проверяю…';
  try{const t=await callAI(c,'Отвечай одним словом.',[{role:'user',content:'Скажи: ок'}],30);$('#testRes').textContent='✔ Работает: '+t.slice(0,30)}catch(e){$('#testRes').innerHTML='<span class="err">✖ '+esc(String(e.message||e)).slice(0,160)+'</span>'}};
$('#dFile').onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{$('#dText').value=r.result;if(!$('#dName').value)$('#dName').value=f.name.replace(/\.\w+$/,'')};r.readAsText(f,'utf-8')};
$('#dAdd').onclick=()=>{const name=$('#dName').value.trim(),text=$('#dText').value.trim();if(!name||!text){toast('Нужны название и текст');return}
  const u=userDocs();u.push({name,text});LS.set('ao_docs',u);$('#dName').value='';$('#dText').value='';$('#dFile').value='';listDocs();build();toast('Документ добавлен')};

/* ---------- старт ---------- */
const TILES=[['Тонировка','снятие плёнки, замер','тонировка'],['Досмотр ТС','когда можно','досмотр транспортного средства'],['Эвакуация','основания','эвакуация'],['Опьянение за рулём','штраф и лишение','опьянение управление'],
 ['Оставление места ДТП','наказание','оставление места ДТП'],['Нет прав / лишён прав','статьи 3.1 и 3.2','управление без права управления'],['Остановка ТС','когда нельзя','остановка транспортных средств'],['Розыск ТС','основания','розыск транспортного средства'],
 ['Неповиновение','ст. 15.1, 15.2','неповиновение требованию'],['Задержание','кого и как','задержание'],['Спецсигналы','на гражданских ТС','спецсигналы'],['Оружие','хранение и ношение','оружие']];
$('#tiles').innerHTML=TILES.map(t=>`<div class="tile" data-q="${esc(t[2])}"><b>${t[0]}</b><small>${t[1]}</small></div>`).join('');
$('#tiles').querySelectorAll('.tile').forEach(t=>t.onclick=()=>{$('#q').value=t.dataset.q;go()});
$('#scTiles').innerHTML=['stop','vp_civil','vc_kpp','detain','svu_defuse','hostage','bl_art','em_cpr'].map(id=>{const s=SCEN.find(x=>x.id===id);return `<div class="tile" data-id="${id}"><b>${esc(s.t)}</b><small>${esc(s.cat.replace(/^Мед: /,'Первая помощь: '))}</small></div>`}).join('');
$('#scTiles').querySelectorAll('.tile').forEach(t=>t.onclick=()=>{OPEN_ID=t.dataset.id;CAT='';$('#q').value='';setMode(viewOf(OPEN_ID))});
$('#bGo').onclick=go;$('#bAi').onclick=askFromSearch;
$('#bX').onclick=()=>{$('#q').value='';$('#bX').style.display='none';(LAW==='★'||MODE!=='laws')?go():showHome();$('#q').focus()};
$('#q').addEventListener('keydown',e=>{if(e.key==='Enter')go()});
$('#q').addEventListener('input',()=>{$('#bX').style.display=$('#q').value?'grid':'none'});
document.addEventListener('keydown',e=>{if(e.key==='/'&&!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)&&VIEW!=='chat'&&VIEW!=='tips'&&!document.querySelector('dialog[open]')){e.preventDefault();$('#q').focus()}});

/* ---------- Тесты ---------- */
const TRK={gai:{n:'ГАИ',ic:'🚓',d:'Остановки, штрафы КоАП, досмотр, эвакуация, задержание'},vch:{n:'ВЧ',ic:'🪖',d:'Дисциплина, взыскания, приказы, зоны военных объектов'},vp:{n:'Военная полиция',ic:'🛡',d:'Дисциплинарное задержание, оружие, разбирательство, гарантии'}};
const LVN=['Лёгкий','Средний','Сложный','Эксперт','Невозможный'];
const LVC=['#58e08a','#6fd0ff','#ffd84a','#ff9f43','#ff4d6d'];
let QS=null,qzPause=0;
const qzStat=()=>LS.get('ao_quiz',{});
const qSt=()=>Object.assign({marathon:0,played:0,bestCombo:0,exam:{},daily:{}},LS.get('ao_qstat',{}));
const qErr=()=>LS.get('ao_qerr',{});
/* --- генерация заданий --- */
const qHash=s=>{let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0};
const qRng=seed=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}};
const qShuf=(a,r)=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const qPick=(a,r)=>a[Math.floor(r()*a.length)];
const qBase=l=>String(l).replace(/\s+ст\..*$/,'').replace(/\s+\d.*$/,'').trim();
const qJac=(a,b)=>{const A=new Set(toks(a)),B=new Set(toks(b));if(!A.size||!B.size)return 0;let n=0;for(const x of A)if(B.has(x))n++;return n/(A.size+B.size-n)};
const qMS=ms=>{ms=Math.max(0,Math.ceil(ms/1000));return Math.floor(ms/60)+':'+String(ms%60).padStart(2,'0')};
const QDIR={gai:'gai',vch:'vc',vp:'vp'};
const qPool=d=>SCEN.filter(s=>TDIR[d].f(s.cat));
function qC(t,l,i,r){const q=QZ[t][l][i];return {k:'mc',rid:['c',t,l,i],q:q[0],opts:qShuf(q.slice(1,5),r),a:q[1],e:q[5],r:q[6],tag:TRK[t].n+' · '+LVN[l-1],lv:l}}
function qO(s,r,a0,n0){
  const st=s.steps||[];if(st.length<3)return null;let a=a0,n=n0;
  if(n==null){n=st.length;a=0;if(n>6){n=5+(r()<.5?1:0);a=Math.floor(r()*(st.length-n+1))}}
  const seq=st.slice(a,a+n);if(seq.length<3)return null;const id=seq.map((_,i)=>i);let mix=qShuf(id,r),g=0;while(mix.every((x,i)=>x===i)&&g++<8)mix=qShuf(id,r);
  return {k:'ord',rid:['o',s.id,a,n],q:'Расставь действия по порядку',ctx:s.t,seq,mix,e:'Порядок по методичке «'+s.t+'»'+(seq.length<st.length?' (шаги '+(a+1)+'–'+(a+n)+')':'')+'.',r:(s.laws||[])[0]||'',tag:'Порядок · '+s.cat.replace(/^Мед: /,''),lv:3};
}
function qN(s,r){
  const own=s.laws||[];if(!own.length)return null;const ob=new Set(SCEN.filter(x=>x.cat===s.cat).flatMap(x=>x.laws||[]).map(qBase)); /* акты всей категории исключаем: чужая норма не должна подходить */
  const pool=[...new Set(SCEN.filter(x=>x.cat!==s.cat).flatMap(x=>x.laws||[]).filter(l=>!ob.has(qBase(l))))];if(pool.length<3)return null;
  if(own.length>=3&&r()<.4){const w=qPick(pool,r);return {k:'mc',rid:['n',s.id],q:'Какая из норм НЕ относится к ситуации «'+s.t+'»?',opts:qShuf([...qShuf(own,r).slice(0,3),w],r),a:w,e:'Остальные три нормы указаны в методичке «'+s.t+'».',r:own[0],tag:'Нормы',lv:3}}
  const ok=qPick(own,r);return {k:'mc',rid:['n',s.id],q:'Какая норма относится к ситуации «'+s.t+'»?',opts:qShuf([ok,...qShuf(pool,r).slice(0,3)],r),a:ok,e:'Эта норма указана в методичке «'+s.t+'». Остальные варианты — из других ситуаций.',r:ok,tag:'Нормы',lv:2};
}
function qW(s,r){
  const dont=s.dont||[],st=(s.steps||[]).filter(x=>x.length>=35);let clue,kind;
  if(dont.length&&(r()<.5||!st.length)){clue=qPick(dont,r);kind='запрет'}else if(st.length){clue=qPick(st,r);kind='действие'}else return null;
  const dis=[],seen=new Set();
  for(const x of qShuf(SCEN.filter(y=>y.cat!==s.cat),r)){if(dis.length>=3)break;if(seen.has(x.cat))continue;if(qJac(clue,(x.steps||[]).join(' ')+' '+(x.dont||[]).join(' '))>.3)continue;dis.push(x);seen.add(x.cat)}
  if(dis.length<3)return null;
  return {k:'mc',rid:['w',s.id],q:'К какой ситуации относится '+kind+': «'+clue+'»?',opts:qShuf([s.t,...dis.map(x=>x.t)],r),a:s.t,e:'Это из методички «'+s.t+'».',r:(s.laws||[])[0]||'',tag:'Ситуации',lv:3};
}
function qFromRid(rid,r){
  const [k,a,b,c]=rid;if(k==='c')return QZ[a]&&QZ[a][b]&&QZ[a][b][c]?qC(a,b,c,r):null;
  const s=SCEN.find(x=>x.id===a);if(!s)return null;
  return k==='o'?qO(s,r,b,c):k==='n'?qN(s,r):k==='w'?qW(s,r):null;
}
function qGen(r,pool,used){for(let g=0;g<30;g++){const s=qPick(pool,r),f=qPick([qO,qO,qN,qW,qN],r),it=f(s,r);if(it&&!(used&&used.has(it.rid.join(':'))))return it}return null}
/* --- режимы --- */
function qBuild(m,o){
  o=o||{};const r=o.seed?qRng(o.seed):Math.random;
  const C={mode:m,list:[],name:'',help:{half:1,hint:1},lives:0,maxLives:0,tqMax:0,total:0,rew:true,dyn:false,o};
  const used=new Set();const add=it=>{if(it&&!used.has(it.rid.join(':'))){used.add(it.rid.join(':'));C.list.push(it);return true}return false};
  if(m==='classic'){const {t,l}=o;let src=l==='mix'?Object.values(QZ[t]).flatMap((a,li)=>a.map((q,i)=>[li+1,i])):QZ[t][l].map((q,i)=>[l,i]);
    src=qShuf(src,r);if(l==='mix')src=src.slice(0,10);src.forEach(([lv,i])=>add(qC(t,lv,i,r)));C.name=TRK[t].ic+' '+TRK[t].n+' · '+(l==='mix'?'Микс':LVN[l-1]);C.key=t+':'+l}
  else if(m==='practice'){const pool=qPool(o.dir);const kinds=[qO,qN,qW,qO,qN,qW,qO,qN,qW,qO];let g=0;
    for(const f of kinds){let tries=0;while(tries++<25&&g<60){g++;if(add(f(qPick(pool,r),r)))break}}C.name='🧩 Практика · '+TDIR[o.dir].n}
  else if(m==='daily'){const ts=Object.keys(TRK);let g=0;while(C.list.length<3&&g++<40){const t=qPick(ts,r);add(qC(t,1+Math.floor(r()*4),Math.floor(r()*6),r))}
    const pool=SCEN;g=0;while(C.list.length<8&&g++<80)add(qGen(r,pool,used));C.list=qShuf(C.list,r);C.name='📅 Дневной вызов';C.rew=!qSt().daily[tDay()]}
  else if(m==='exam'){const t=o.t,pool=qPool(QDIR[t]);const per=[3,3,3,3,2];per.forEach((n,li)=>qShuf([0,1,2,3,4,5],r).slice(0,n).forEach(i=>add(qC(t,li+1,i,r))));
    let g=0;while(C.list.length<20&&g++<80)add(qGen(r,pool,used));C.list=qShuf(C.list,r);C.name='🏁 Экзамен · '+TRK[t].n;C.help=null;C.total=15*60000}
  else if(m==='errors'){const er=Object.values(qErr()).sort((a,b)=>b.n-a.n).slice(0,10);er.forEach(e=>add(qFromRid(e.rid,r)));C.name='🔁 Работа над ошибками'}
  else if(m==='marathon'){C.dyn=true;C.lives=C.maxLives=3;C.help=null;C.name='⚡ Марафон';C.used=used}
  return C;
}
function qMore(){ /* марафон: следующее задание по требованию */
  const r=Math.random,lv=Math.min(5,1+Math.floor(QS.ok/5));
  for(let g=0;g<40;g++){let it=null;
    if(r()<.55){const t=qPick(Object.keys(TRK),r),i=Math.floor(r()*6);it=qC(t,Math.max(1,Math.min(5,lv+(r()<.3?-1:0))),i,r)}else it=qGen(r,SCEN,null);
    if(it&&!QS.used.has(it.rid.join(':'))){QS.used.add(it.rid.join(':'));QS.list.push(it);return}}
  QS.used.clear();
}
function qStartRound(m,o){
  const C=qBuild(m,o);if(!C.list.length&&!C.dyn){toast(m==='errors'?'Ошибок пока нет — так держать':'Не удалось собрать задания');return}
  QS=Object.assign(C,{i:0,score:0,ok:0,n:0,combo:0,bestCombo:0,wrong:[],kinds:{},fb:null,done:false,tq:0,left:C.total,elim:[],ord:[],t0:Date.now(),res:null});
  if(QS.dyn)qMore();qItemInit();renderQuiz();window.scrollTo({top:0});
}
function qItemInit(){const q=qCur();QS.fb=null;QS.elim=[];QS.ord=[];QS.hinted=false;QS.tqMax=QS.dyn?(q.k==='ord'?45000:20000):0;QS.tq=QS.tqMax}
const qCur=()=>QS.list[QS.i];
const qMult=()=>1+Math.min(4,Math.floor(Math.max(0,QS.combo-1)/3))*.25;
/* --- ответ --- */
function qAnswer(ok,info){
  if(QS.fb)return;fx(ok?'ok':'bad');const q=qCur();info=info||{};let pts=0;QS.n++;
  const kk=q.k==='ord'?'Порядок':q.tag.split(' · ')[0];const kd=QS.kinds[kk]||(QS.kinds[kk]=[0,0]);kd[1]++;
  const key=q.rid.join(':'),er=qErr();
  if(ok){QS.ok++;QS.combo++;QS.bestCombo=Math.max(QS.bestCombo,QS.combo);kd[0]++;
    let base=100;if(QS.tqMax)base+=Math.round(50*QS.tq/QS.tqMax);if(QS.hinted)base=Math.round(base/2);pts=Math.round(base*qMult());QS.score+=pts;
    if(er[key]){delete er[key];LS.set('ao_qerr',er)}}
  else{QS.combo=0;if(QS.lives>0)QS.lives--;QS.wrong.push({q,info});er[key]={rid:q.rid,n:((er[key]||{}).n||0)+1,t:Date.now()};LS.set('ao_qerr',er)}
  QS.fb=Object.assign({ok,pts},info);renderQuiz();
}
function qNextItem(){
  const n=Date.now();if(qNextItem.t&&n-qNextItem.t<250)return;qNextItem.t=n;
  if(!QS||!QS.fb)return;
  if(QS.lives===0&&QS.dyn){qFinish();return}
  QS.i++;if(QS.dyn)qMore();
  if(QS.i>=QS.list.length){qFinish();return}
  qItemInit();renderQuiz();window.scrollTo({top:0});
}
function qPickOpt(i){
  if(!QS||QS.fb||QS.done)return;const q=qCur();if(q.k!=='mc'||QS.elim.includes(i))return;
  qAnswer(q.opts[i]===q.a,{your:q.opts[i],pick:i});
}
function qOrdPush(p){if(QS.fb)return;const q=qCur();if(QS.ord.includes(p)||QS.ord.length>=q.seq.length)return;QS.ord.push(p);qzItem($('#qzBody'))}
function qOrdCheck(){const q=qCur();if(QS.ord.length<q.seq.length||QS.fb)return;const good=QS.ord.filter((v,i)=>v===i).length;qAnswer(good===q.seq.length,{good,total:q.seq.length,mine:QS.ord.slice()})}
/* --- завершение и награды --- */
function qFinish(){
  if(QS.done)return;
  if(QS.mode==='exam'){const left=QS.list.length-QS.n;QS.n=QS.list.length;if(left>0)QS.timeout=true}
  QS.done=true;const n=Math.max(1,QS.n),p=QS.ok/n,st=qSt(),m=QS.mode,rec=[];
  let stars=p>=.9?3:p>=.7?2:p>=.4?1:0;if(m==='marathon')stars=QS.ok>=25?3:QS.ok>=12?2:QS.ok>=5?1:0;
  let xp=Math.round(QS.score/15)+(QS.n?5:0);
  if(m==='classic'&&QS.o.l!=='mix'){const s=qzStat(),k=QS.key;if(s[k]==null||QS.ok>s[k]){s[k]=QS.ok;LS.set('ao_quiz',s)}}
  if(m==='marathon'&&QS.score>st.marathon){st.marathon=QS.score;rec.push('Новый рекорд марафона');xp+=20}
  if(m==='exam'){const e=st.exam[QS.o.t]||{best:0,pass:0};const pc=Math.round(p*100);if(pc>e.best){e.best=pc;rec.push('Лучший результат экзамена')}if(p>=.6){e.pass++;xp+=40}st.exam[QS.o.t]=e}
  if(m==='daily'&&QS.rew){st.daily[tDay()]={s:QS.score,ok:QS.ok,n:QS.n};xp+=25}
  if(QS.bestCombo>st.bestCombo){st.bestCombo=QS.bestCombo;if(QS.bestCombo>=5)rec.push('Рекорд комбо: ×'+QS.bestCombo)}
  st.played++;
  let lvl=0;
  if(QS.rew&&QS.n){const l0=tLvl(TP.xp);TP.xp+=xp;const d=tDay();TP.days[d]=(TP.days[d]||0)+1;tCredit();tSave();const l1=tLvl(TP.xp);if(l1>l0)lvl=l1}else xp=0;
  LS.set('ao_qstat',st);
  QS.res={p,stars,xp,rec,lvl};renderQuiz();window.scrollTo({top:0});if(stars>=2)qConf();
}
function qConf(){
  if(document.body.classList.contains('noanim')||document.body.classList.contains('lite'))return;
  const b=document.createElement('div');b.className='qconf';
  for(let i=0;i<26;i++){const s=document.createElement('i');s.style.cssText=`left:${Math.random()*100}%;background:hsl(${Math.random()*360},85%,60%);--dx:${Math.round(Math.random()*160-80)}px;--r:${Math.round(Math.random()*720-360)}deg;animation-delay:${Math.random()*.25}s`;b.appendChild(s)}
  document.body.appendChild(b);setTimeout(()=>b.remove(),2200);
}
/* --- таймеры (идут только пока открыт раздел и нет разбора ответа) --- */
let qLast=Date.now();
setInterval(()=>{
  const n=Date.now(),dt=Math.min(1000,n-qLast);qLast=n;
  if(!QS||QS.done||VIEW!=='quiz'||QS.fb&&!QS.total)return;
  if(QS.total){QS.left-=dt;const el=$('#qclock');if(el)el.textContent=qMS(QS.left);if(QS.left<=0){QS.left=0;if(!QS.fb)QS.n=Math.max(0,QS.n);qFinish();return}}
  if(QS.tqMax&&!QS.fb){QS.tq-=dt;if(QS.tq<=0){QS.tq=0;qAnswer(false,{timeout:true});return}const b=$('#qtm i');if(b)b.style.transform='scaleX('+(QS.tq/QS.tqMax)+')'}
},250);
/* --- отрисовка --- */
function renderQuiz(){const box=$('#qzBody');if(!QS)return qzHome(box);if(QS.done)return qzResult(box);qzItem(box)}
function qzHome(box){
  const st=qzStat(),qs=qSt(),er=Object.keys(qErr()).length,dd=qs.daily[tDay()],s=tStreak(),l=tLvl(TP.xp),a=tLvStart(l),z=tLvStart(l+1);
  const dirs=(arr,act,nm)=>arr.map(k=>`<button class="chip" data-qa="${act}:${k}">${nm(k)}</button>`).join('');
  box.innerHTML=`<div class="qhero"><div class="qhl"><div class="tFire ${TP.last===tDay()?'on':s?'idle':'off'}"><span class="flame">🔥</span><b>${s}</b><small>дн. подряд</small></div>
    <div class="qhx"><b>Уровень ${l} · ${TLV[Math.min(TLV.length-1,l-1)]}</b><div class="qzp"><i style="width:${Math.round((TP.xp-a)/(z-a)*100)}%"></i></div><small>${TP.xp} XP — общий с Учителем</small></div></div>
    <div class="qhs"><span>🏆 марафон <b>${qs.marathon}</b></span><span>🔥 комбо <b>×${qs.bestCombo}</b></span><span>🎮 игр <b>${qs.played}</b></span></div></div>
   <button class="qdaily ${dd?'done':''}" data-qa="daily"><span class="di">📅</span><div><b>Дневной вызов</b><small>${dd?'Пройден: '+dd.ok+'/'+dd.n+'. Можно сыграть ещё, но без наград':'8 заданий, на сегодня одинаковые · +25 XP и серия'}</small></div><i>${dd?'✓':'▶'}</i></button>
   <div class="qzm">
    <div class="qzmc"><div class="mi">⚡</div><b>Марафон</b><small>3 жизни, 20 секунд на ответ, сложность растёт. Рекорд: ${qs.marathon}</small><div class="mb"><button class="btn" data-qa="marathon">Начать</button></div></div>
    <div class="qzmc"><div class="mi">🏁</div><b>Экзамен</b><small>20 заданий, 15 минут, без подсказок.${Object.keys(qs.exam).length?' Лучшие: '+Object.entries(qs.exam).map(([k,v])=>TRK[k].n+' '+v.best+'%').join(', '):''}</small><div class="chips mb">${dirs(Object.keys(TRK),'exam',k=>TRK[k].n)}</div></div>
    <div class="qzmc"><div class="mi">🧩</div><b>Практика</b><small>10 заданий: порядок действий, нормы, ситуации. Подсказки доступны.</small><div class="chips mb">${dirs(['gai','vp','vc','med','all'],'prac',k=>TDIR[k].n)}</div></div>
    <div class="qzmc ${er?'':'off'}"><div class="mi">🔁</div><b>Работа над ошибками</b><small>${er?'К повторению: '+er+'. Верный ответ убирает задание из списка.':'Ошибок пока нет'}</small><div class="mb"><button class="btn2" data-qa="errors" ${er?'':'disabled'}>Повторить</button></div></div></div>
   <div class="lbl">Классика: направление и уровень</div>`+
   Object.keys(TRK).map(t=>`<div class="qzt"><div class="qzth"><span class="ic">${TRK[t].ic}</span><div><b>${TRK[t].n}</b><small>${TRK[t].d}</small></div></div><div class="qzl">${[1,2,3,4,5].map(lv=>{const b=st[t+':'+lv];const star=b===6?' ★':'';return `<button class="qzlv" style="--c:${LVC[lv-1]}" data-qa="cl:${t}:${lv}"><b>${lv}</b><span>${LVN[lv-1]}</span><em>${b==null?'—':b+'/6'+star}</em></button>`}).join('')}<button class="qzlv mix" data-qa="cl:${t}:mix"><b>∞</b><span>Микс</span><em>10 вопросов</em></button></div></div>`).join('');
}
function qzItem(box){
  const q=qCur(),fb=QS.fb,N=QS.dyn?'':' / '+QS.list.length;
  const hearts=QS.maxLives?`<span class="qhr">${'❤'.repeat(QS.lives)}${'🖤'.repeat(QS.maxLives-QS.lives)}</span>`:'';
  let h=`<div class="qz"><div class="qzh"><button class="btn2" id="qzBack">${QS.dyn?'Завершить':'← Выйти'}</button><b>${esc(QS.name)}</b><span>№${QS.i+1}${N}</span></div>
   <div class="qhud"><span>⭐ <b>${QS.score}</b></span>${hearts}<span class="qcb ${QS.combo>=2?'on':''}">🔥 ×${qMult().toFixed(2).replace(/\.?0+$/,'')}${QS.combo>=2?' · '+QS.combo+' подряд':''}</span>${QS.total?`<span class="qck" id="qclock">${qMS(QS.left)}</span>`:''}</div>
   ${QS.tqMax?`<div class="qtm" id="qtm"><i style="transform:scaleX(${QS.tq/QS.tqMax})"></i></div>`:`<div class="qzp"><i style="width:${QS.dyn?Math.min(100,QS.ok*4):Math.round(QS.i/QS.list.length*100)}%"></i></div>`}
   <div class="qtag">${esc(q.tag)}</div><div class="qzq">${esc(q.q)}</div>`;
  if(q.k==='mc'){
    h+=`<div class="qzo">${q.opts.map((o,i)=>{let c='qzopt';if(QS.elim.includes(i))c+=' dim';if(fb){if(o===q.a)c+=' ok';else if(fb.pick===i)c+=' bad'}return `<button class="${c}" data-i="${i}" ${fb||QS.elim.includes(i)?'disabled':''}><kbd>${i+1}</kbd>${esc(o)}</button>`}).join('')}</div>`;
  }else{
    h+=`<div class="qctx">Ситуация: «${esc(q.ctx)}». Нажимай шаги в той последовательности, в какой они идут.</div>
     <div class="ordA">${q.seq.map((_,pos)=>{const v=QS.ord[pos];const filled=v!=null;let c='ordd'+(filled?'':' empty');if(fb&&filled)c+=v===pos?' ok':' bad';return `<div class="${c}" ${filled&&!fb?`data-u="${pos}"`:''}><b>${pos+1}</b><span>${filled?esc(q.seq[v]):''}</span></div>`}).join('')}</div>
     ${fb?'':`<div class="ordP">${q.mix.filter(v=>!QS.ord.includes(v)).map(v=>`<button class="ordc" data-p="${v}">${esc(q.seq[v])}</button>`).join('')}</div>`}`;
  }
  if(!fb&&QS.help){h+=`<div class="qll">${q.k==='mc'?`<button class="btn2" id="qHalf" ${QS.help.half?'':'disabled'}>✂ 50/50 (${QS.help.half})</button>`:`<button class="btn2" id="ordUndo" ${QS.ord.length?'':'disabled'}>↩ Убрать последний</button>`}<button class="btn2" id="qHint" ${QS.help.hint?'':'disabled'}>💡 Подсказка (${QS.help.hint})</button>${q.k==='ord'?`<button class="btn" id="ordGo" ${QS.ord.length===q.seq.length?'':'disabled'}>Проверить</button>`:''}</div>`}
  else if(!fb&&q.k==='ord'){h+=`<div class="qll"><button class="btn2" id="ordUndo" ${QS.ord.length?'':'disabled'}>↩ Убрать последний</button><button class="btn" id="ordGo" ${QS.ord.length===q.seq.length?'':'disabled'}>Проверить</button></div>`}
  if(fb){
    const last=QS.dyn?QS.lives===0:QS.i+1>=QS.list.length;
    const title=fb.timeout?'Время вышло':fb.ok?'Верно +'+fb.pts:(q.k==='ord'?'Не совпало: '+fb.good+' из '+fb.total+' на своих местах':'Неверно');
    h+=`<div class="qzfb ${fb.ok?'g':'r'}"><b>${title}</b>${q.k==='mc'&&!fb.ok?`<div class="qzy">Верно: ${esc(q.a)}</div>`:''}${q.k==='ord'&&!fb.ok?`<ol class="qord">${q.seq.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>`:''}<div>${esc(q.e)}</div>${q.r?`<div class="refs" style="margin-top:8px"><span class="ref" data-r="${esc(q.r)}">${esc(q.r)}</span></div>`:''}</div>
     <button class="btn" id="qzNext" style="margin-top:12px;width:100%">${last?'Результат':'Дальше →'} <kbd>Enter</kbd></button>`;
  }
  box.innerHTML=h+'</div>';
  if(fb){const n=$('#qzNext');if(n)n.scrollIntoView({block:'nearest',behavior:'smooth'})}
}
function qzResult(box){
  const R=QS.res,n=QS.n,deg=Math.round(R.p*360),pc=Math.round(R.p*100);
  const ex=QS.mode==='exam',mark=pc>=90?5:pc>=75?4:pc>=60?3:2;
  const verdict=ex?(QS.timeout?'Время вышло. ':'')+(mark>=3?'Экзамен сдан':'Экзамен не сдан'):QS.mode==='marathon'?(QS.ok>=25?'Легенда':QS.ok>=12?'Сильный забег':QS.ok>=5?'Неплохо':'Разминка'):(R.p===1?'Безупречно':R.p>=.8?'Отлично':R.p>=.6?'Неплохо':R.p>=.4?'Нужно подтянуть':'Придётся перечитать законы');
  const kinds=Object.entries(QS.kinds);
  box.innerHTML=`<div class="qz"><div class="qzres"><div class="qring" style="--d:${deg}deg"><div><span id="qsc">0</span><small>очков</small></div></div>
   <div class="vd">${verdict}${ex?' · оценка '+mark:''}</div><div class="stars">${'★'.repeat(R.stars)}${'☆'.repeat(3-R.stars)}</div>
   <div class="qrs"><span>Верно <b>${QS.ok}/${n}</b> (${pc}%)</span><span>Комбо <b>×${QS.bestCombo}</b></span><span>Время <b>${qMS(Date.now()-QS.t0)}</b></span></div>
   ${R.xp?`<div class="qxp">+${R.xp} XP${R.lvl?' · новый уровень '+R.lvl+'!':''}</div>`:(QS.n?'<div class="qxp off">Без наград (уже засчитано сегодня)</div>':'')}
   ${R.rec.map(x=>`<div class="qrec">🏆 ${x}</div>`).join('')}</div>
   ${kinds.length?`<div class="qkd">${kinds.map(([k,[a,b]])=>`<div><span>${esc(k)}</span><div class="qzp"><i style="width:${Math.round(a/b*100)}%"></i></div><b>${a}/${b}</b></div>`).join('')}</div>`:''}
   <div class="row" style="justify-content:center;flex-wrap:wrap;gap:8px;margin:14px 0"><button class="btn" data-qa="again">Ещё раз</button>${QS.wrong.length?'<button class="btn2" data-qa="errors">🔁 Тренировать ошибки</button>':''}<button class="btn2" data-qa="home">К тестам</button></div>
   ${QS.wrong.length?`<div class="lbl">Разбор ошибок (${QS.wrong.length})</div>${QS.wrong.map(({q,info})=>`<div class="qzw"><div class="qzq" style="font-size:15px">${esc(q.q)}</div>${q.k==='mc'?`<div class="qzx">${info.timeout?'Не успел ответить':'Твой ответ: '+esc(info.your||'')}</div><div class="qzy">Верно: ${esc(q.a)}</div>`:`<ol class="qord">${q.seq.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>`}<div class="note" style="margin:6px 0 4px">${esc(q.e)}</div>${q.r?`<span class="ref" data-r="${esc(q.r)}">${esc(q.r)}</span>`:''}</div>`).join('')}`:''}</div>`;
  const el=$('#qsc'),to=QS.score,t0=performance.now();
  if(document.body.classList.contains('noanim')||!to)el.textContent=to;else{const f=t=>{const k=Math.min(1,(t-t0)/700);el.textContent=Math.round(to*(1-Math.pow(1-k,3)));if(k<1&&document.body.contains(el))requestAnimationFrame(f)};requestAnimationFrame(f)}
}
/* --- события --- */
function qzClick(e){
  const ref=e.target.closest('.ref[data-r]');if(ref){qzPause=1;openRef(ref.dataset.r);return}
  const a=e.target.closest('[data-qa]');
  if(a){const [k,x,y]=a.dataset.qa.split(':');
    if(k==='daily')qStartRound('daily',{seed:qHash('daily'+tDay())});
    else if(k==='marathon')qStartRound('marathon');
    else if(k==='exam')qStartRound('exam',{t:x});
    else if(k==='prac')qStartRound('practice',{dir:x});
    else if(k==='errors')qStartRound('errors');
    else if(k==='cl')qStartRound('classic',{t:x,l:y==='mix'?'mix':+y});
    else if(k==='again'){const o=QS.o,m=QS.mode;qStartRound(m,m==='daily'?{seed:qHash('daily'+tDay())}:o)}
    else if(k==='home'){QS=null;renderQuiz()}
    return}
  if(!QS||QS.done)return;
  if(e.target.closest('#qzBack')){if(QS.dyn){if(confirm('Завершить марафон? Результат засчитается.')){QS.fb=QS.fb||{};qFinish()}}else if(confirm('Выйти из теста? Результат не сохранится.')){QS=null;renderQuiz()}return}
  const o=e.target.closest('.qzopt');if(o){qPickOpt(+o.dataset.i);return}
  const p=e.target.closest('.ordc');if(p){qOrdPush(+p.dataset.p);return}
  const u=e.target.closest('.ordd[data-u]');if(u){QS.ord.splice(+u.dataset.u,1);qzItem($('#qzBody'));return}
  if(e.target.closest('#ordUndo')){QS.ord.pop();qzItem($('#qzBody'));return}
  if(e.target.closest('#ordGo')){qOrdCheck();return}
  if(e.target.closest('#qzNext')){qNextItem();return}
  if(e.target.closest('#qHalf')&&QS.help&&QS.help.half){const q=qCur();const bad=q.opts.map((x,i)=>i).filter(i=>q.opts[i]!==q.a&&!QS.elim.includes(i));QS.elim.push(...qShuf(bad,Math.random).slice(0,2));QS.help.half--;QS.hinted=true;qzItem($('#qzBody'));return}
  if(e.target.closest('#qHint')&&QS.help&&QS.help.hint){const q=qCur();
    if(q.k==='ord'){let k=0;while(k<QS.ord.length&&QS.ord[k]===k)k++;if(k>=q.seq.length){toast('Всё уже на местях — жми «Проверить»');return}QS.ord=Array.from({length:k+1},(_,i)=>i)}
    else{toast('Смотри: '+(q.r||'статью по теме')+' — половина очков за вопрос')}
    QS.help.hint--;QS.hinted=true;qzItem($('#qzBody'));return}
}
$('#qzBody').addEventListener('click',qzClick);
document.addEventListener('keydown',e=>{
  if(VIEW!=='quiz'||!QS||QS.done||e.ctrlKey||e.metaKey||e.altKey||/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName))return;
  if(QS.fb){if(e.key==='Enter'||e.key===' '){e.preventDefault();qNextItem()}return}
  const q=qCur();if(q&&q.k==='mc'&&/^[1-4]$/.test(e.key))qPickOpt(+e.key-1);
});

/* ---------- Смена: журнал, автоскрины, таймеры, отчёт ---------- */
const SHK='ao_shift';
const SH_TYPES0=[
 {id:'arrest',n:'Арест / задержание',ic:'🚔',kw:'арестов, задерж, заключил под стражу, посадил в кпз',on:1},
 {id:'fine',n:'Штраф / протокол',ic:'🧾',kw:'оштрафов, выписал штраф, выписал протокол, составил протокол',on:1},
 {id:'evac',n:'Эвакуация',ic:'🚛',kw:'эвакуир, эвакуатор, штрафстоянк',on:1},
 {id:'search',n:'Досмотр / обыск',ic:'🔎',kw:'досмотр, обыскал, обыск, изъял, конфиск',on:1},
 {id:'dtp',n:'ДТП',ic:'💥',kw:'дтп, авари',on:1},
 {id:'stop',n:'Остановка / проверка',ic:'🛑',kw:'остановил, проверил документ',on:0},
 {id:'other',n:'Прочее',ic:'📝',kw:'',on:1}];
let SH=Object.assign({nick:'',active:null,shifts:[],entries:[],rules:null,interval:2,invert:true,needNick:true,unknown:false,region:null,timers:[],sel:'cur',flt:'all',samples:'',shot:'full',join:true,gal:null},LS.get(SHK,{}));
if(!Array.isArray(SH.rules)||!SH.rules.length)SH.rules=JSON.parse(JSON.stringify(SH_TYPES0));
if(!SH.rules.find(r=>r.id==='other'))SH.rules.push(SH_TYPES0[SH_TYPES0.length-1]);
const shSave=()=>LS.set(SHK,SH);
const shType=id=>SH.rules.find(r=>r.id===id)||{id,n:id,ic:'📝'};
const shUid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const shT=(ts,s)=>new Date(ts).toLocaleTimeString('ru',s?{hour:'2-digit',minute:'2-digit',second:'2-digit'}:{hour:'2-digit',minute:'2-digit'});
const shD=ts=>new Date(ts).toLocaleDateString('ru');
const shDur=ms=>{ms=Math.max(0,Math.floor(ms/1000));const h=Math.floor(ms/3600),m=Math.floor(ms%3600/60),s=ms%60;return (h?h+':':'')+String(m).padStart(h?2:1,'0')+':'+String(s).padStart(2,'0')};

/* --- хранилище скринов (IndexedDB) --- */
const shDB=()=>new Promise((res,rej)=>{if(shDB.p)return res(shDB.p);try{const r=indexedDB.open('lex_shots',1);r.onupgradeneeded=()=>r.result.createObjectStore('s');r.onsuccess=()=>res(shDB.p=r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}});
const shPut=async(k,b)=>{const d=await shDB();return new Promise((res,rej)=>{const t=d.transaction('s','readwrite');t.objectStore('s').put(b,k);t.oncomplete=res;t.onerror=()=>rej(t.error)})};
const shGet=async k=>{const d=await shDB();return new Promise((res,rej)=>{const q=d.transaction('s').objectStore('s').get(k);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})};
const shDel=async k=>{try{const d=await shDB();const o=d.transaction('s','readwrite').objectStore('s');o.delete(k);o.delete(k+':t')}catch(e){}};
/* миниатюры (≈360 px) для журнала и галереи: список не тянет полноразмерные кадры */
async function shThumbOf(b){const bm=await createImageBitmap(b);const sc=Math.min(1,360/bm.width);const c=document.createElement('canvas');c.width=Math.max(1,Math.round(bm.width*sc));c.height=Math.max(1,Math.round(bm.height*sc));c.getContext('2d').drawImage(bm,0,0,c.width,c.height);if(bm.close)bm.close();return new Promise(r=>c.toBlob(r,'image/jpeg',.7))}
async function shGetT(id){try{const t=await shGet(id+':t');if(t)return t;const f=await shGet(id);if(!f)return null;try{const tb=await shThumbOf(f);if(tb){shPut(id+':t',tb).catch(()=>{});return tb}}catch(e){}return f}catch(e){return null}}
let shFullU=null;
async function shShowFull(id){const b=await shGet(id);if(!b){toast('Скрин не найден');return}if(shFullU)URL.revokeObjectURL(shFullU);shFullU=URL.createObjectURL(b);shOpenImg(shFullU)}

/* --- распознавание строки --- */
const HOM={а:'a',е:'e',о:'o',р:'p',с:'c',х:'x',у:'y',к:'k',м:'m',т:'t',в:'b',н:'h',ё:'e',0:'o',1:'l',i:'l','|':'l',і:'l',I:'l'};
const shNorm=s=>String(s).toLowerCase().replace(/[^a-zа-яё0-9|]/g,'').replace(/./g,c=>HOM[c]||c);
function shLev(a,b){const m=a.length,n=b.length;if(!m)return n;let p=Array.from({length:n+1},(_,i)=>i);for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[n]}
function shFuzzy(hay,nd,err){if(!nd)return true;if(hay.includes(nd))return true;if(!err)return false;const m=nd.length;let prev=Array.from({length:m+1},(_,i)=>i);for(let j=0;j<hay.length;j++){const cur=[0];for(let i=1;i<=m;i++)cur[i]=Math.min(prev[i]+1,cur[i-1]+1,prev[i-1]+(nd[i-1]===hay[j]?0:1));if(cur[m]<=err)return true;prev=cur}return false}
const shKws=s=>String(s||'').split(/[,;\n]/).map(x=>x.trim()).filter(Boolean);
const shNicks=()=>shKws(SH.nick).map(shNorm).filter(Boolean);
const shHasNick=h=>{const ns=shNicks();return !ns.length||ns.some(nk=>shFuzzy(h,nk,Math.floor(nk.length/6)))};
const shErr=k=>k.length>=14?2:k.length>=6?1:0;
function shClassify(line){
  const h=shNorm(line);const hasNick=shHasNick(h);const hasN=shNicks().length>0;
  for(const r of SH.rules){if(!r.on||r.id==='other')continue;
    if(SH.needNick&&hasN&&!r.nonick&&!hasNick)continue;
    if(shKws(r.ex).some(w=>{const k=shNorm(w);return k&&h.includes(k)}))continue;
    for(const w of shKws(r.kw)){const k=shNorm(w);if(k&&shFuzzy(h,k,shErr(k)))return {type:r.id,nick:hasNick,kw:w}}}
  if(SH.unknown&&hasN&&hasNick)return {type:'other',nick:true,flag:true};
  return null;
}
const shArt=line=>{const m=String(line).match(/ст(?:атья|атье|\.)?\s*(\d+(?:\.\d+)?)/i)||String(line).match(/\b(\d{1,2}\.\d{1,2})\b/);return m?m[1]:''};

/* --- записи --- */
const shCur=()=>SH.active?SH.active.id:null;
function shSelIds(){if(SH.sel==='all')return null;if(SH.sel==='cur')return SH.active?SH.active.id:(SH.shifts.length?SH.shifts[SH.shifts.length-1].id:null);return SH.sel}
const shEntries=()=>{const id=shSelIds();return SH.entries.filter(e=>(SH.sel==='all'||e.shift===id)&&(SH.flt==='all'||e.type===SH.flt)).sort((a,b)=>a.ts-b.ts)};
const shEntriesAll=()=>{const id=shSelIds();return SH.entries.filter(e=>SH.sel==='all'||e.shift===id).sort((a,b)=>a.ts-b.ts)};
async function shAdd(o,blob){
  const e=Object.assign({id:shUid(),shift:shCur(),ts:Date.now(),type:'other',text:'',art:'',src:'manual',img:false},o);
  if(blob){try{await shPut(e.id,blob);e.img=true;try{const tb=await shThumbOf(blob);if(tb)await shPut(e.id+':t',tb)}catch(x){}}catch(x){toast('Скрин не сохранился (память браузера)')}}
  SH.entries.push(e);shSave();if(VIEW==='shift'){shLogR();shTopR()}return e;
}
async function shImgBlob(src,maxW,q){const bm=await createImageBitmap(src);const sc=Math.min(1,(maxW||1600)/bm.width);const c=document.createElement('canvas');c.width=Math.round(bm.width*sc);c.height=Math.round(bm.height*sc);c.getContext('2d').drawImage(bm,0,0,c.width,c.height);return new Promise(r=>c.toBlob(r,'image/jpeg',q||.78))}
let shDraft=null;
function shSetDraft(b){shDraft=b;const el=$('#shDr');if(el)el.innerHTML=b?'🖼 скрин прикреплён <a href="#" data-act="drx">убрать</a>':''}
function shDownload(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000)}
function shOpenImg(url){const i=$('#lbi');i.onload=()=>{LB.nw=i.naturalWidth;LB.nh=i.naturalHeight;i.style.width=LB.nw+'px';lbFit()};i.src=url;$('#lbDl').href=url;$('#lbDl').download='screenshot.jpg';$('#lb').classList.add('on')}

/* --- смена --- */
function shStart(){
  if(SH.active)return;SH.nick=($('#shNick')?$('#shNick').value:SH.nick).trim()||SH.nick;
  const s={id:shUid(),start:Date.now(),end:null,nick:SH.nick};SH.shifts.push(s);SH.active=s;SH.sel='cur';shSave();shTopR();shLogR();toast('Смена начата')}
function shEnd(){
  if(!SH.active||!confirm('Завершить смену?'))return;
  SH.active.end=Date.now();const id=SH.active.id;SH.active=null;SH.sel=id;shSave();if(CAP.on)shCapStop();shTopR();shLogR();toast('Смена завершена — отчёт ниже')}
function shStats(){const m={};for(const e of shEntries())m[e.type]=(m[e.type]||0)+1;return m}
function shShiftLabel(s){return shD(s.start)+' '+shT(s.start)+(s.end?'–'+shT(s.end):' (идёт)')}
function shTopR(){
  const box=$('#shTop');if(!box)return;const st=shStats();
  const a=SH.active;
  box.innerHTML=`<div class="shh"><div><b>${a?'🟢 Смена идёт':'🕒 Смена не начата'}</b><small id="shClock">${a?shDur(Date.now()-a.start):''}</small></div>
   <div class="shb">${a?'<button class="btn2 danger" data-act="end">■ Завершить</button>':'<input id="shNick" placeholder="Твой ник (как в чате)" value="'+esc(SH.nick||'')+'"><button class="btn" data-act="start">▶ Начать смену</button>'}</div></div>
   ${a?'<div class="hint" style="margin:6px 0 0">Ник: <b>'+esc(a.nick||SH.nick||'не задан')+'</b></div>':''}
   <div class="shst">${SH.rules.filter(r=>st[r.id]||r.on).map(r=>`<span class="shs"><i>${r.ic}</i>${esc(r.n.split(' / ')[0])}<b>${st[r.id]||0}</b></span>`).join('')}</div>`;
}
setInterval(()=>{const c=$('#shClock');if(c&&SH.active)c.textContent=shDur(Date.now()-SH.active.start)},1000);

/* --- добавить запись --- */
function shAddR(){
  $('#shAdd').innerHTML=`<b class="shT">Добавить запись вручную</b>
   <div class="shf"><input id="shTx" placeholder="Кого / за что / номер (необязательно)"><input id="shAr" placeholder="Ст." style="max-width:90px"></div>
   <div class="shf"><button class="btn2" data-act="att">📎 Прикрепить скрин</button><input type="file" id="shFile" accept="image/*" hidden><span class="hint" id="shDr"></span></div>
   <div class="hint" style="margin:2px 0 8px">Скрин можно вставить через Ctrl+V прямо на этой странице. Нажми на нужный тип, чтобы записать:</div>
   <div class="chips" style="flex-wrap:wrap;padding-top:0">${SH.rules.map(r=>`<button class="chip" data-act="add" data-t="${r.id}">${r.ic} ${esc(r.n)}</button>`).join('')}</div>`;
  shSetDraft(shDraft);
}
/* --- журнал --- */
let shURLs=[];
function shLogR(){
  const box=$('#shLog');if(!box)return;shURLs.forEach(u=>URL.revokeObjectURL(u));shURLs=[];
  const all=shEntries();const list=all.slice(-100);
  const opts=`<option value="cur" ${SH.sel==='cur'?'selected':''}>Текущая / последняя смена</option><option value="all" ${SH.sel==='all'?'selected':''}>Все смены</option>`+SH.shifts.slice().reverse().map(s=>`<option value="${s.id}" ${SH.sel===s.id?'selected':''}>${shShiftLabel(s)}</option>`).join('');
  box.innerHTML=`<div class="shh"><b class="shT">Журнал (${all.length})</b><select id="shSel">${opts}</select></div>
   <div class="chips" style="padding-top:2px"><button class="chip ${SH.flt==='all'?'act':''}" data-act="flt" data-t="all">Все</button>${SH.rules.map(r=>`<button class="chip ${SH.flt===r.id?'act':''}" data-act="flt" data-t="${r.id}">${r.ic} ${esc(r.n.split(' / ')[0])}</button>`).join('')}</div>
   ${list.length?list.map(e=>`<div class="she ${e.flag?'fl':''}" data-id="${e.id}">${e.img?`<img class="sht fi" data-k="${e.id}" alt="">`:'<div class="sht no">—</div>'}
     <div class="shm"><div class="sh1"><b>${shT(e.ts,1)}</b>${SH.sel==='all'?' · '+shD(e.ts):''} <select data-act="chg">${SH.rules.map(r=>`<option value="${r.id}" ${r.id===e.type?'selected':''}>${r.ic} ${esc(r.n)}</option>`).join('')}</select>${e.src==='auto'?'<span class="shbd">авто</span>':''}${e.flag?'<span class="shbd w">проверь</span>':''}</div>
     ${e.text?`<div class="sh2">${esc(e.text)}</div>`:''}${e.art||e.kw?`<div class="hint">${e.art?'ст. '+esc(e.art):''}${e.art&&e.kw?' · ':''}${e.kw?'слово: '+esc(e.kw):''}</div>`:''}</div><button class="ib" data-act="del" title="Удалить">✕</button></div>`).join(''):'<div class="empty" style="padding:18px">Записей пока нет</div>'}${all.length>100?'<div class="hint">Показаны последние 100, в отчёт попадают все.</div>':''}
   <div class="shf" style="margin-top:12px"><button class="btn2" data-act="rcopy">📋 Скопировать отчёт</button><button class="btn2" data-act="rhtml">⬇ Отчёт HTML со скринами</button><button class="btn2" data-act="rzip">⬇ Скрины ZIP (по папкам)</button></div>
   <div class="hint" id="shMem"></div>`;
  box.querySelectorAll('img[data-k]').forEach(async im=>{try{const b=await shGetT(im.dataset.k);if(b){const u=URL.createObjectURL(b);shURLs.push(u);im.onload=im.onerror=()=>im.classList.add('ld');im.src=u;im.dataset.u=u}else im.replaceWith(Object.assign(document.createElement('div'),{className:'sht no',textContent:'—'}))}catch(e){}});
  if(navigator.storage&&navigator.storage.estimate)navigator.storage.estimate().then(s=>{const m=$('#shMem');if(m)m.textContent='Скрины хранятся в браузере: занято '+Math.round((s.usage||0)/1048576)+' МБ'}).catch(()=>{});
  clearTimeout(shLogR.g);shLogR.g=setTimeout(shGalR,120);
}
/* --- отчёт --- */
function shReportData(){
  const list=shEntries();const sh=SH.sel==='all'?null:SH.shifts.find(s=>s.id===shSelIds());
  const cnt={};list.forEach(e=>cnt[e.type]=(cnt[e.type]||0)+1);
  const head=sh?`Отчёт о смене${sh.nick?' — '+sh.nick:''}\n${shD(sh.start)}, ${shT(sh.start)}–${sh.end?shT(sh.end):'сейчас'} (${shDur((sh.end||Date.now())-sh.start)})`:'Отчёт за все смены';
  const sum=SH.rules.filter(r=>cnt[r.id]).map(r=>`${r.n}: ${cnt[r.id]}`).join('\n');
  const rows=list.map(e=>`${shT(e.ts,1)} — ${shType(e.type).n}${e.text?' — '+e.text:''}${e.art?' (ст. '+e.art+')':''}`).join('\n');
  return {list,head,sum,rows,sh,text:`${head}\n\nИтого:\n${sum||'—'}\n\nПо порядку:\n${rows||'—'}`};
}
const shB2U=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)});
async function shReportHTML(){
  const R=shReportData();let body='';
  for(const r of SH.rules){const es=R.list.filter(e=>e.type===r.id);if(!es.length)continue;
    body+=`<h2>${r.ic} ${esc(r.n)} — ${es.length}</h2>`;
    for(const e of es){let img='';if(e.img){try{const b=await shGet(e.id);if(b)img=`<img src="${await shB2U(b)}">`}catch(x){}}
      body+=`<div class="e"><b>${shT(e.ts,1)}</b> ${esc(e.text||'')} ${e.art?'<i>(ст. '+esc(e.art)+')</i>':''}${img}</div>`}}
  const html=`<!doctype html><meta charset="utf-8"><title>${esc(R.head.split('\n')[0])}</title><style>body{font:15px/1.5 system-ui,sans-serif;max-width:900px;margin:20px auto;padding:0 14px;color:#111}h1{font-size:22px}h2{margin:24px 0 6px;border-bottom:2px solid #ccc}.e{margin:10px 0}img{display:block;max-width:100%;margin-top:6px;border:1px solid #bbb;border-radius:6px}pre{background:#f3f3f3;padding:10px;border-radius:6px;white-space:pre-wrap}</style><h1>${esc(R.head.split('\n')[0])}</h1><pre>${esc(R.text)}</pre>${body}`;
  return new Blob([html],{type:'text/html'});
}
const shSafe=s=>String(s||'').replace(/[\\/:*?"<>|\r\n]/g,' ').replace(/\s+/g,' ').trim().slice(0,60);
async function shZipOf(list,byFolder,extra){
  const files=(extra||[]).slice(),enc=new TextEncoder(),p=x=>String(x).padStart(2,'0'),idx=[];let n=0;
  for(const e of list){if(!e.img)continue;let b=null;try{b=await shGet(e.id)}catch(x){}if(!b)continue;
    const d=new Date(e.ts),cap=shSafe(e.text).slice(0,40);
    const nm=`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}_${++n}${cap?' '+cap:''}.jpg`;
    const path=(byFolder?shSafe(shType(e.type).n)+'/':'')+nm;
    files.push({name:path,data:new Uint8Array(await b.arrayBuffer())});
    idx.push(`${path}\t${shType(e.type).n}\t${e.text||''}${e.art?' (ст. '+e.art+')':''}`)}
  if(!n)return {blob:null,n:0};
  files.unshift({name:'список.txt',data:enc.encode(idx.join('\n'))});
  return {blob:zipStore(files),n};
}
async function shReportZip(){const R=shReportData();return shZipOf(R.list,true,[{name:'otchet.txt',data:new TextEncoder().encode(R.text)}])}
const CRCT=(()=>{const t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=u=>{let c=-1;for(let i=0;i<u.length;i++)c=CRCT[(c^u[i])&255]^(c>>>8);return (c^-1)>>>0};
function zipStore(files){const enc=new TextEncoder();const parts=[],cd=[];let off=0;const d=new Date();const dt=((d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1))&0xffff,dd=(((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate())&0xffff;
  for(const f of files){const nm=enc.encode(f.name),crc=crc32(f.data),sz=f.data.length;
    const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(10,dt,true);h.setUint16(12,dd,true);h.setUint32(14,crc,true);h.setUint32(18,sz,true);h.setUint32(22,sz,true);h.setUint16(26,nm.length,true);
    parts.push(new Uint8Array(h.buffer),nm,f.data);
    const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(12,dt,true);c.setUint16(14,dd,true);c.setUint32(16,crc,true);c.setUint32(20,sz,true);c.setUint32(24,sz,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
    cd.push(new Uint8Array(c.buffer),nm);off+=30+nm.length+sz}
  const cdl=cd.reduce((s,x)=>s+x.length,0);const e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cdl,true);e.setUint32(16,off,true);
  return new Blob([...parts,...cd,new Uint8Array(e.buffer)],{type:'application/zip'})}

/* --- таймеры --- */
const shBeep=()=>{try{const a=new (window.AudioContext||window.webkitAudioContext)();[0,.25,.5].forEach(t=>{const o=a.createOscillator(),g=a.createGain();o.frequency.value=880;o.connect(g);g.connect(a.destination);g.gain.setValueAtTime(.2,a.currentTime+t);g.gain.exponentialRampToValueAtTime(.001,a.currentTime+t+.2);o.start(a.currentTime+t);o.stop(a.currentTime+t+.22)})}catch(e){}};
function shTimR(){
  const box=$('#shTim');if(!box)return;const now=Date.now();
  box.innerHTML=`<b class="shT">⏱ Таймеры</b><div class="shf"><input id="shTn" placeholder="Название (например, Задержание Ivan_Petrov)"><input id="shTm" type="number" min="1" max="999" value="15" style="max-width:80px"><span class="hint">мин</span></div>
   <div class="chips" style="flex-wrap:wrap;padding-top:0">${[5,10,15,30,45,60].map(m=>`<button class="chip" data-act="tm" data-m="${m}">+ ${m} мин</button>`).join('')}<button class="chip act" data-act="tmc">▶ Запустить с полей</button></div>
   ${SH.timers.map(t=>`<div class="shtm ${t.end<=now?'done':''}" data-id="${t.id}"><span>${esc(t.name||'Таймер')}</span><b class="shtc" data-end="${t.end}">${t.end<=now?'время вышло':shDur(t.end-now)}</b><button class="ib" data-act="tdel">✕</button></div>`).join('')}`;
}
setInterval(()=>{const now=Date.now();let fire=false;
  SH.timers.forEach(t=>{if(!t.fired&&t.end<=now){t.fired=1;fire=true;toast('⏱ '+(t.name||'Таймер')+': время вышло');}});
  if(fire){shSave();shBeep();if(VIEW==='shift')shTimR()}
  document.querySelectorAll('.shtc').forEach(el=>{const e=+el.dataset.end;if(e>now)el.textContent=shDur(e-now)})},1000);

/* --- автоскрин по чату (захват экрана + OCR) --- */
const CAP={on:false,v:null,stream:null,worker:null,t:null,seen:[],log:[],raw:[],busy:false};
const shLoadScript=src=>new Promise((res,rej)=>{if(window.Tesseract)return res();const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('Не удалось загрузить распознавание текста (нужен интернет при первом запуске)'));document.head.appendChild(s)});
function shCapSt(m,bad){const e=$('#shCapSt');if(e){e.textContent=m;e.style.color=bad?'var(--red)':''}}
async function shOcrInit(){
  if(CAP.worker)return CAP.worker;shCapSt('Загружаю модуль распознавания (при первом запуске ~15 МБ)…');
  await shLoadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');
  CAP.worker=await Tesseract.createWorker('rus+eng');
  try{await CAP.worker.setParameters({tessedit_pageseg_mode:'6',preserve_interword_spaces:'1'})}catch(e){}
  return CAP.worker;
}
function shCrop(){
  const v=CAP.v;if(!v||!v.videoWidth)return null;const r=SH.region||{x:0,y:.6,w:.5,h:.4};
  const sx=r.x*v.videoWidth,sy=r.y*v.videoHeight,sw=Math.max(20,r.w*v.videoWidth),sh=Math.max(20,r.h*v.videoHeight);
  const k=Math.min(3,Math.max(1,1400/sw));const c=document.createElement('canvas');c.width=Math.round(sw*k);c.height=Math.round(sh*k);
  const x=c.getContext('2d');x.filter=SH.invert?'grayscale(1) invert(1) contrast(1.5)':'grayscale(1) contrast(1.5)';x.drawImage(v,sx,sy,sw,sh,0,0,c.width,c.height);x.filter='none';return c;
}
/* кадр для сохранения: берётся в тот же момент, что и кадр для распознавания (чат не успевает уехать) */
function shFrame(mode){
  const v=CAP.v;if(!v||!v.videoWidth)return null;const c=document.createElement('canvas');
  if(mode==='chat'){const r=SH.region||{x:0,y:.6,w:.5,h:.4};const sx=r.x*v.videoWidth,sy=r.y*v.videoHeight,sw=Math.max(20,r.w*v.videoWidth),sh=Math.max(20,r.h*v.videoHeight);const k=Math.min(2,1600/sw);c.width=Math.round(sw*k);c.height=Math.round(sh*k);c.getContext('2d').drawImage(v,sx,sy,sw,sh,0,0,c.width,c.height);return c}
  const sc=Math.min(1,1600/v.videoWidth);c.width=Math.round(v.videoWidth*sc);c.height=Math.round(v.videoHeight*sc);c.getContext('2d').drawImage(v,0,0,c.width,c.height);return c;
}
function shChanged(c){const t=document.createElement('canvas');t.width=96;t.height=24;const x=t.getContext('2d');x.drawImage(c,0,0,96,24);const d=x.getImageData(0,0,96,24).data;
  const prev=CAP.sig;CAP.sig=d;if(!prev)return true;let df=0;for(let i=0;i<d.length;i+=4)df+=Math.abs(d[i]-prev[i]);return df/(d.length/4)>1.2}
async function shScan(force){
  const c=shCrop();if(!c)return {lines:[],frame:null};
  if(!force&&!shChanged(c))return null;
  const frame=shFrame(SH.shot);
  const pv=$('#shPv');if(pv){pv.width=Math.min(c.width,640);pv.height=Math.round(c.height*pv.width/c.width);pv.getContext('2d').drawImage(c,0,0,pv.width,pv.height)}
  const {data}=await CAP.worker.recognize(c);return {lines:String(data.text||'').split('\n').map(s=>s.trim()).filter(s=>s.length>=8),frame};
}
async function shCapSave(cl,txt,frame){
  let blob=null;if(frame)blob=await new Promise(r=>frame.toBlob(r,'image/jpeg',.8));
  const e=await shAdd({type:cl.type,text:txt,art:shArt(txt),src:'auto',flag:!!cl.flag,kw:cl.kw||''},blob);
  toast((e.img?'📸 ':'⚠ без скрина: ')+shType(cl.type).n);{const t=$('#shTop');if(t){t.classList.remove('cap');void t.offsetWidth;t.classList.add('cap')}}return e;
}
async function shLoop(){
  if(!CAP.on)return;
  try{
    const sc=await shScan();if(sc===null){if(CAP.on)CAP.t=setTimeout(shLoop,Math.max(500,(+SH.interval||2)*1000));return}
    const lines=sc.lines;
    for(let i=0;i<lines.length;i++){const ln=lines[i],k=shNorm(ln);
      if(CAP.seen.some(s=>s===k||(Math.abs(s.length-k.length)<4&&shLev(s,k)<=Math.max(2,k.length*.15))))continue;
      CAP.seen.push(k);if(CAP.seen.length>120)CAP.seen.shift();
      CAP.raw.push(ln);if(CAP.raw.length>300)CAP.raw.shift();
      let cl=shClassify(ln),txt=ln;
      if((!cl||cl.flag)&&SH.join&&i+1<lines.length){const j=ln+' '+lines[i+1],c2=shClassify(j);if(c2&&!c2.flag){cl=c2;txt=j}}
      CAP.log.push((cl?'✅ '+shType(cl.type).ic+' ':'· ')+ln);if(CAP.log.length>14)CAP.log.shift();
      if(cl)await shCapSave(cl,txt,sc.frame)}
    const o=$('#shOcr');if(o)o.textContent=CAP.log.join('\n')||'Жду новые строки в чате…';
    shCapSt('● Слежу за чатом. Скринов в этой смене: '+SH.entries.filter(e=>e.src==='auto'&&e.shift===shCur()).length);
  }catch(e){shCapSt('Ошибка распознавания: '+(e.message||e),1)}
  if(CAP.on)CAP.t=setTimeout(shLoop,Math.max(500,(+SH.interval||2)*1000));
}
async function shCapStart(){
  if(!navigator.mediaDevices||!navigator.mediaDevices.getDisplayMedia){shCapSt('Этот браузер не умеет захватывать экран. Нужен Chrome / Edge на ПК.',1);return}
  try{
    try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
    CAP.stream=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:5},audio:false});
    CAP.v=document.createElement('video');CAP.v.muted=true;CAP.v.srcObject=CAP.stream;await CAP.v.play();
    CAP.stream.getVideoTracks()[0].onended=shCapStop;
    if(!SH.active)shStart();
    await shOcrInit();CAP.on=true;CAP.seen=[];CAP.log=[];CAP.raw=[];
    if(!SH.region)shRegion();
    shCapR();shLoop();
  }catch(e){shCapSt(e&&e.name==='NotAllowedError'?'Доступ к экрану не дан.':'Не вышло: '+(e.message||e),1);shCapStop(true)}
}
function shCapStop(quiet){CAP.on=false;clearTimeout(CAP.t);CAP.sig=null;if(CAP.worker){try{CAP.worker.terminate()}catch(e){}CAP.worker=null}if(CAP.stream){CAP.stream.getTracks().forEach(t=>t.stop());CAP.stream=null}CAP.v=null;shCapR();if(quiet!==true)shCapSt('Захват остановлен')}
function shRegion(){
  if(!CAP.v||!CAP.v.videoWidth){toast('Сначала запусти захват экрана');return}
  const ov=document.createElement('div');ov.className='shov';
  ov.innerHTML='<div class="shovb"><b>Обведи мышкой область, где пишется чат</b><span class="hint">Только строки чата, без лишнего. Потом «Сохранить».</span><div><button class="btn" id="rgOk">Сохранить</button> <button class="btn2" id="rgNo">Отмена</button></div></div><div class="shcv"><canvas id="rgC"></canvas><div id="rgS"></div></div>';
  document.body.appendChild(ov);const c=ov.querySelector('#rgC'),s=ov.querySelector('#rgS'),v=CAP.v;
  c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);
  let a=null,rg=SH.region;const show=()=>{if(!rg)return;s.style.cssText=`left:${rg.x*100}%;top:${rg.y*100}%;width:${rg.w*100}%;height:${rg.h*100}%`};show();
  const pt=e=>{const b=c.getBoundingClientRect();return {x:Math.min(1,Math.max(0,(e.clientX-b.left)/b.width)),y:Math.min(1,Math.max(0,(e.clientY-b.top)/b.height))}};
  c.onpointerdown=e=>{a=pt(e);c.setPointerCapture(e.pointerId)};
  c.onpointermove=e=>{if(!a)return;const p=pt(e);rg={x:Math.min(a.x,p.x),y:Math.min(a.y,p.y),w:Math.abs(p.x-a.x),h:Math.abs(p.y-a.y)};show()};
  c.onpointerup=()=>{a=null};
  ov.querySelector('#rgOk').onclick=()=>{if(rg&&rg.w>.02&&rg.h>.01){SH.region=rg;shSave();shCapR()}ov.remove()};
  ov.querySelector('#rgNo').onclick=()=>ov.remove();
}
function shCapR(){
  const box=$('#shCap');if(!box)return;
  box.innerHTML=`<div class="hint" style="margin-bottom:8px">Лекс смотрит за областью чата на экране игры. Увидел строку с ключевым словом из твоих категорий (и с твоим ником, если это включено) — сам делает скрин и кладёт его в «Скрины по категориям». Работает на ПК в Chrome / Edge; вкладка Лекса должна оставаться открытой (второй монитор или отдельное окно). Игру лучше запускать в оконном режиме без рамки, иначе захват может быть чёрным. Не проверено на реальной игре: если строки не ловятся, посмотри лог распознавания ниже и добавь нужные слова в «Категории и ключевые слова».</div>
   <div class="shf"><input id="shNick2" placeholder="Твой ник (можно несколько через запятую)" value="${esc(SH.nick||'')}"></div>
   <div class="shf"><span>Сохранять:</span><select id="shShot"><option value="full" ${SH.shot!=='chat'?'selected':''}>весь экран</option><option value="chat" ${SH.shot==='chat'?'selected':''}>только область чата</option></select><label class="shk"><input type="checkbox" id="shJoin" ${SH.join?'checked':''}> склеивать соседние строки (если запись переносится)</label></div>
   <div class="shf">${CAP.on?'<button class="btn2 danger" data-act="cstop">■ Остановить захват</button><button class="btn2" data-act="creg">▭ Область чата</button><button class="btn2" data-act="ctest">🔍 Проверить распознавание</button>':'<button class="btn" data-act="cstart">▶ Запустить слежение</button>'}</div>
   ${CAP.on?`<div class="shf"><select id="shCt">${SH.rules.map(r=>`<option value="${r.id}">${r.ic} ${esc(r.n)}</option>`).join('')}</select><button class="btn2" data-act="cshot">📸 Скрин сейчас</button><button class="btn2" data-act="clog">📋 Копировать лог распознавания</button></div>`:''}
   <div class="hint" id="shCapSt">${CAP.on?'● Слежу за чатом':'Не запущено'}</div>
   ${CAP.on?'<canvas id="shPv" class="shpv"></canvas><pre id="shOcr" class="shpre">'+esc(CAP.log.join('\n'))+'</pre>':''}`;
}
/* --- категории и ключевые слова --- */
const shChips=(s,f)=>shKws(s).map((w,j)=>`<span class="kwc" data-f="${f}" data-j="${j}">${esc(w)}<b data-act="kdel" title="Убрать">×</b></span>`).join('');
function shRulesR(){
  const box=$('#shRules');if(!box)return;
  box.innerHTML=`<div class="hint" style="margin-bottom:8px">Каждая категория — это папка в «Скринах». Добавляй слова и целые фразы: напиши и нажми Enter (можно вставить несколько через запятую). Достаточно начала слова («арестов» найдёт «арестовал»), регистр и мелкие ошибки распознавания не мешают. Если в строке есть слово из категории — скрин попадает в её папку. Порядок важен: строка уйдёт в первую подходящую категорию (↑↓).</div>
   ${SH.rules.map((r,i)=>r.id==='other'?'':`<div class="shr2" data-i="${i}">
     <div class="shr"><label class="shk" title="Включить / выключить"><input type="checkbox" data-f="on" ${r.on?'checked':''}></label><input data-f="ic" value="${esc(r.ic)}" style="flex:0 0 54px;max-width:54px;text-align:center" title="Значок"><input data-f="n" value="${esc(r.n)}" style="flex:1 1 140px" title="Название"><button class="ib" data-act="rup" title="Выше">↑</button><button class="ib" data-act="rdn" title="Ниже">↓</button><button class="ib" data-act="rdel" title="Удалить категорию">✕</button></div>
     <div class="kws">${shChips(r.kw,'kw')}<input class="kwi" data-k="kw" placeholder="＋ слово или фраза, Enter"></div>
     <details class="kwx" ${shKws(r.ex).length||r.nonick?'open':''}><summary>Исключения и ник${shKws(r.ex).length?' ('+shKws(r.ex).length+')':''}</summary>
       <div class="hint">Строки с этими словами пропускаются (например «отказ», «отменил»).</div>
       <div class="kws">${shChips(r.ex,'ex')}<input class="kwi" data-k="ex" placeholder="＋ исключение, Enter"></div>
       <label class="shk" style="margin-top:6px"><input type="checkbox" data-f="nonick" ${r.nonick?'checked':''}> Ник в строке для этой категории не нужен</label></details></div>`).join('')}
   <div class="shf"><button class="btn2" data-act="radd">＋ Своя категория</button><button class="btn2" data-act="rreset">Сбросить на заготовки</button></div>
   <div class="srow" style="display:block"><b>Параметры</b>
    <div class="shf" style="margin-top:6px"><label class="shk"><input type="checkbox" id="shNeed" ${SH.needNick?'checked':''}> Требовать мой ник в строке</label></div>
    <div class="shf"><label class="shk"><input type="checkbox" id="shUnk" ${SH.unknown?'checked':''}> Ловить и неопознанные строки с моим ником (категория «Прочее», с пометкой «проверь»)</label></div>
    <div class="shf"><label class="shk"><input type="checkbox" id="shInv" ${SH.invert?'checked':''}> Светлый текст на тёмном фоне (улучшает распознавание)</label></div>
    <div class="shf"><span>Проверять чат раз в</span><input id="shInt" type="number" min="1" max="10" value="${SH.interval}" style="max-width:70px"><span>сек</span></div></div>
   <div class="srow" style="display:block"><b>Проверка строки</b><small>Вставь строку из чата, чтобы увидеть, как Лекс её поймёт</small>
    <div class="shf" style="margin-top:6px"><input id="shTest" placeholder="Скопируй строку из игры…"><button class="btn2" data-act="rtest">Проверить</button></div><div class="hint" id="shTestR"></div></div>
   <div class="srow" style="display:block"><b>Образцы строк из игры</b><small>Сюда можно вставить, как выглядят события в чате (для настройки)</small>
    <textarea id="shSmp" rows="4" style="width:100%;margin-top:6px" placeholder="Например: строка при аресте, при штрафе, при эвакуации…">${esc(SH.samples||'')}</textarea></div>`;
}
/* --- скрины по категориям --- */
let GSEL=new Set(),GURLS=[],GPG=40,GQ='';
const shSelOpts=()=>`<option value="cur" ${SH.sel==='cur'?'selected':''}>Текущая / последняя смена</option><option value="all" ${SH.sel==='all'?'selected':''}>Все смены</option>`+SH.shifts.slice().reverse().map(s=>`<option value="${s.id}" ${SH.sel===s.id?'selected':''}>${shShiftLabel(s)}</option>`).join('');
const shGList=()=>{const q=GQ.trim().toLowerCase();return shEntriesAll().filter(e=>e.img&&e.type===SH.gal&&(!q||(String(e.text||'')+' '+(e.art||'')).toLowerCase().includes(q))).reverse()};
function shGSelUp(){const n=$('#gSelN');if(n)n.textContent=GSEL.size?'Выбрано: '+GSEL.size:'';document.querySelectorAll('#shGal .gi').forEach(g=>g.classList.toggle('sel',GSEL.has(g.dataset.id)))}
function shGGrid(){
  const g=$('#gGrid');if(!g)return;GURLS.forEach(u=>URL.revokeObjectURL(u));GURLS=[];
  const l=shGList(),vis=l.slice(0,GPG),multi=SH.sel==='all';
  g.innerHTML=(vis.length?`<div class="ggrid">${vis.map(e=>`<div class="gi" data-id="${e.id}"><label class="gck"><input type="checkbox" data-gs ${GSEL.has(e.id)?'checked':''}></label><img class="gimg fi" data-k="${e.id}" alt=""><div class="gc"><b>${multi?shD(e.ts)+' ':''}${shT(e.ts,1)}</b>${e.src==='auto'?'<span class="shbd">авто</span>':''}${e.flag?'<span class="shbd w">проверь</span>':''}<span class="gtx">${esc(e.text||'')}${e.art?' · ст. '+esc(e.art):''}</span></div><div class="gt"><button class="ib" data-act="gcap" title="Подпись">✎</button><button class="ib" data-act="gdel" title="Удалить">✕</button></div></div>`).join('')}</div>`:'<div class="empty" style="padding:18px">Ничего нет</div>')+(l.length>vis.length?`<div class="shf"><button class="btn2" data-act="gmore">Показать ещё (${l.length-vis.length})</button></div>`:'');
  g.querySelectorAll('img[data-k]').forEach(async im=>{try{const b=await shGetT(im.dataset.k);if(b){const u=URL.createObjectURL(b);GURLS.push(u);im.onload=im.onerror=()=>im.classList.add('ld');im.src=u;im.dataset.u=u}}catch(x){}});
  shGSelUp();
}
function shGalR(){
  const box=$('#shGal');if(!box)return;
  const all=shEntriesAll().filter(e=>e.img);const ids=new Set(all.map(e=>e.id));[...GSEL].forEach(i=>{if(!ids.has(i))GSEL.delete(i)});
  if(SH.gal&&!SH.rules.find(r=>r.id===SH.gal))SH.gal=null;
  const cnt={};all.forEach(e=>cnt[e.type]=(cnt[e.type]||0)+1);
  const top=`<div class="shh"><b class="shT">🖼 Скрины по категориям (${all.length})</b><select id="shSel2">${shSelOpts()}</select></div>`;
  const note='<div class="hint" style="margin-top:8px">Скрины хранятся только в этом браузере и не входят в резервную копию настроек. Перед очисткой данных браузера скачай ZIP.</div>';
  if(!SH.gal){
    box.innerHTML=top+(all.length?`<div class="gfs">${SH.rules.filter(r=>cnt[r.id]).map(r=>`<button class="gf" data-act="gopen" data-t="${r.id}"><span class="gfi">${r.ic}</span><b>${esc(r.n)}</b><small>${cnt[r.id]} шт.</small></button>`).join('')}</div><div class="shf"><button class="btn2" data-act="gzipall">⬇ Все скрины ZIP (по папкам)</button></div>`:'<div class="empty" style="padding:18px">Скринов пока нет. Они появятся здесь, когда автоскрин поймает строку или ты прикрепишь скрин к записи.</div>')+note;return}
  const r=shType(SH.gal);
  box.innerHTML=top+`<div class="shf"><button class="btn2" data-act="gback">← Все категории</button><b>${r.ic} ${esc(r.n)} (${cnt[SH.gal]||0})</b><span class="hint" id="gSelN"></span></div>
   <div class="shf"><input id="gQ" placeholder="Поиск по подписи / статье" value="${esc(GQ)}"><button class="btn2" data-act="gall">☑ Выбрать / снять все</button></div>
   <div class="shf"><button class="btn" data-act="gzip">⬇ Скачать все ZIP</button><button class="btn2" data-act="gzipsel">⬇ Только выбранные</button><select id="gMv"><option value="">Переместить выбранные в…</option>${SH.rules.filter(x=>x.id!==SH.gal).map(x=>`<option value="${x.id}">${x.ic} ${esc(x.n)}</option>`).join('')}</select><button class="btn2 danger" data-act="gdelsel">🗑 Удалить выбранные</button></div>
   <div id="gGrid"></div>`+note;
  shGGrid();
}
/* --- события --- */
function shBind(){
  const R=$('#vShift');
  const rule=el=>SH.rules[+el.closest('.shr2').dataset.i];
  const shAll=()=>{shRulesR();shAddR();shLogR();shTopR()};
  const gSel=()=>shGList().filter(e=>GSEL.has(e.id));
  R.addEventListener('click',async e=>{
    const el=e.target.closest('[data-act]');
    if(e.target.matches('img.sht,img.gimg')&&e.target.dataset.k){shShowFull(e.target.dataset.k);return}
    if(!el)return;const a=el.dataset.act;if(a==='drx')e.preventDefault();
    if(a==='start')shStart();else if(a==='end')shEnd();
    else if(a==='att')$('#shFile').click();
    else if(a==='drx')shSetDraft(null);
    else if(a==='add'){await shAdd({type:el.dataset.t,text:$('#shTx').value.trim(),art:$('#shAr').value.trim()},shDraft);$('#shTx').value='';$('#shAr').value='';shSetDraft(null);toast('Записано')}
    else if(a==='flt'){SH.flt=el.dataset.t;shSave();shLogR()}
    else if(a==='del'){const id=el.closest('.she').dataset.id;if(confirm('Удалить запись?')){SH.entries=SH.entries.filter(x=>x.id!==id);shDel(id);shSave();shLogR();shTopR()}}
    else if(a==='rcopy'){const t=shReportData().text;(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast('Отчёт скопирован')).catch(()=>{prompt('Скопируй отчёт:',t)})}
    else if(a==='rhtml'){toast('Собираю отчёт…');shDownload(await shReportHTML(),'Отчёт о смене.html')}
    else if(a==='rzip'||a==='gzipall'){toast('Собираю архив…');const z=a==='gzipall'?await shZipOf(shEntriesAll(),true):await shReportZip();if(!z.n)toast('Скринов в выбранной смене нет');else shDownload(z.blob,'Скрины смены.zip')}
    else if(a==='tm'){shTimAdd(+el.dataset.m,$('#shTn').value)}
    else if(a==='tmc'){shTimAdd(Math.max(1,+$('#shTm').value||1),$('#shTn').value)}
    else if(a==='tdel'){const id=el.closest('.shtm').dataset.id;SH.timers=SH.timers.filter(t=>t.id!==id);shSave();shTimR()}
    else if(a==='cstart'){SH.nick=($('#shNick2').value||SH.nick).trim();shSave();shCapStart()}
    else if(a==='cstop')shCapStop();
    else if(a==='creg')shRegion();
    else if(a==='ctest'){try{shCapSt('Распознаю…');const s=await shScan(true);const l=s?s.lines:[];$('#shOcr').textContent='Видно в области чата:\n'+(l.join('\n')||'(ничего не распознано — подвигай область чата)');shCapSt('● Слежу за чатом')}catch(x){shCapSt('Ошибка: '+x.message,1)}}
    else if(a==='cshot'){const fr=shFrame(SH.shot);if(!fr)toast('Нет кадра: захват не запущен');else await shCapSave({type:$('#shCt').value},'Скрин вручную',fr)}
    else if(a==='clog'){const t=CAP.raw.join('\n');if(!t)toast('Лог пока пуст');else{try{await navigator.clipboard.writeText(t);toast('Лог скопирован ('+CAP.raw.length+' строк)')}catch(x){prompt('Скопируй лог:',t)}}}
    else if(a==='radd'){SH.rules.splice(SH.rules.length-1,0,{id:'c'+shUid(),n:'Новая категория',ic:'🔹',kw:'',ex:'',on:1});shSave();shAll()}
    else if(a==='rdel'){const i=+el.closest('.shr2').dataset.i;if(confirm('Удалить категорию «'+SH.rules[i].n+'»? Записи и скрины станут «Прочее».')){const id=SH.rules[i].id;SH.entries.forEach(x=>{if(x.type===id)x.type='other'});SH.rules.splice(i,1);shSave();shAll()}}
    else if(a==='rup'||a==='rdn'){const i=+el.closest('.shr2').dataset.i,j=a==='rup'?i-1:i+1;if(j<0||j>=SH.rules.length-1)return;[SH.rules[i],SH.rules[j]]=[SH.rules[j],SH.rules[i]];shSave();shAll()}
    else if(a==='kdel'){const c=el.closest('.kwc'),f=c.dataset.f,r=rule(c),arr=shKws(r[f]);arr.splice(+c.dataset.j,1);r[f]=arr.join(', ');shSave();shRulesR()}
    else if(a==='rreset'){if(confirm('Вернуть категории и слова по умолчанию? Свои слова и категории пропадут.')){SH.rules=JSON.parse(JSON.stringify(SH_TYPES0));shSave();shAll()}}
    else if(a==='rtest'){const l=$('#shTest').value;const c=shClassify(l);const h=shNorm(l);$('#shTestR').innerHTML=!l.trim()?'':c?'✅ Поймал: <b>'+shType(c.type).ic+' '+esc(shType(c.type).n)+'</b>'+(c.kw?' (по слову «'+esc(c.kw)+'»)':'')+(shArt(l)?', статья '+esc(shArt(l)):''):'❌ Не поймал'+(SH.needNick&&shNicks().length&&!shHasNick(h)?' (в строке нет твоего ника «'+esc(SH.nick)+'»; для категории можно отметить «ник не нужен»)':' (нет подходящих слов или сработало исключение)')}
    else if(a==='gopen'){SH.gal=el.dataset.t;GSEL.clear();GPG=40;GQ='';shSave();shGalR()}
    else if(a==='gback'){SH.gal=null;GSEL.clear();shSave();shGalR()}
    else if(a==='gmore'){GPG+=40;shGGrid()}
    else if(a==='gall'){const l=shGList();if(l.length&&l.every(x=>GSEL.has(x.id)))l.forEach(x=>GSEL.delete(x.id));else l.forEach(x=>GSEL.add(x.id));shGSelUp()}
    else if(a==='gzip'||a==='gzipsel'){const l=a==='gzip'?shGList().slice().reverse():gSel().reverse();if(!l.length){toast('Нечего скачивать');return}toast('Собираю архив…');const z=await shZipOf(l,false);if(!z.n)toast('Скринов не нашлось');else shDownload(z.blob,shSafe(shType(SH.gal).n)+'.zip')}
    else if(a==='gdelsel'){const l=gSel();if(!l.length){toast('Ничего не выбрано');return}if(confirm('Удалить выбранные скрины: '+l.length+' шт.?')){const ids=new Set(l.map(x=>x.id));SH.entries=SH.entries.filter(x=>!ids.has(x.id));ids.forEach(shDel);GSEL.clear();shSave();shLogR();shTopR()}}
    else if(a==='gdel'){const id=el.closest('.gi').dataset.id;if(confirm('Удалить скрин?')){SH.entries=SH.entries.filter(x=>x.id!==id);shDel(id);GSEL.delete(id);shSave();shLogR();shTopR()}}
    else if(a==='gcap'){const id=el.closest('.gi').dataset.id,en=SH.entries.find(x=>x.id===id);if(en){const v=prompt('Подпись к скрину (кого / за что / номер):',en.text||'');if(v!==null){en.text=v.trim();en.art=shArt(en.text)||en.art;shSave();shLogR()}}}
  });
  R.addEventListener('change',e=>{const t=e.target;
    if(t.id==='shFile'&&t.files[0]){shImgBlob(t.files[0]).then(b=>{shSetDraft(b);toast('Скрин прикреплён')});t.value=''}
    else if(t.id==='shSel'||t.id==='shSel2'){SH.sel=t.value;GSEL.clear();GPG=40;shSave();shLogR()}
    else if(t.dataset.act==='chg'){const id=t.closest('.she').dataset.id;const en=SH.entries.find(x=>x.id===id);if(en){en.type=t.value;en.flag=false;shSave();shLogR();shTopR()}}
    else if(t.classList.contains('kwi')){const r=rule(t),f=t.dataset.k,i=t.closest('.shr2').dataset.i,add=shKws(t.value);
      if(add.length){const cur=shKws(r[f]);add.forEach(w=>{if(!cur.some(x=>x.toLowerCase()===w.toLowerCase()))cur.push(w)});r[f]=cur.join(', ');shSave()}
      shRulesR();const n=$('#shRules .shr2[data-i="'+i+'"] .kwi[data-k="'+f+'"]');if(n)n.focus()}
    else if(t.id==='gMv'){const to=t.value,l=gSel();if(to&&l.length){l.forEach(x=>{x.type=to;x.flag=false});GSEL.clear();shSave();shLogR();shTopR();toast('Перенесено: '+l.length)}else if(to){toast('Сначала отметь скрины');t.value=''}}
    else if(t.dataset.gs!==undefined){const id=t.closest('.gi').dataset.id;if(t.checked)GSEL.add(id);else GSEL.delete(id);shGSelUp()}
    else if(t.dataset.f&&t.closest('.shr2')){const r=rule(t);r[t.dataset.f]=t.type==='checkbox'?(t.checked?1:0):t.value;shSave();if(t.dataset.f==='n'||t.dataset.f==='ic'){shAddR();shLogR();shTopR()}if(t.dataset.f==='on')shTopR()}
    else if(t.id==='shNeed'){SH.needNick=t.checked;shSave()}else if(t.id==='shUnk'){SH.unknown=t.checked;shSave()}else if(t.id==='shInv'){SH.invert=t.checked;shSave()}
    else if(t.id==='shShot'){SH.shot=t.value;shSave()}else if(t.id==='shJoin'){SH.join=t.checked;shSave()}
    else if(t.id==='shInt'){SH.interval=Math.min(10,Math.max(1,+t.value||2));shSave()}
    else if(t.id==='shNick2'||t.id==='shNick'){SH.nick=t.value.trim();shSave()}
  });
  R.addEventListener('input',e=>{if(e.target.id==='shSmp'){SH.samples=e.target.value;shSave()}else if(e.target.id==='gQ'){GQ=e.target.value;GPG=40;shGGrid()}});
  document.addEventListener('paste',async e=>{if(VIEW!=='shift')return;const it=[...(e.clipboardData?e.clipboardData.items:[])].find(i=>i.type.startsWith('image/'));if(!it)return;e.preventDefault();shSetDraft(await shImgBlob(it.getAsFile()));toast('Скрин вставлен — выбери тип записи')});
}
function shTimAdd(m,name){SH.timers.push({id:shUid(),name:(name||'').trim(),end:Date.now()+m*60000});shSave();shTimR();toast('Таймер на '+m+' мин')}
let shInit=false;
function renderShift(){
  if(!shInit){shInit=true;$('#vShift').innerHTML=`<div class="sh"><div id="shTop" class="shc"></div><div id="shTim" class="shc"></div><div id="shAdd" class="shc"></div>
   <details class="shc"><summary>📺 Автоскрин по чату (ПК)</summary><div id="shCap"></div></details>
   <div id="shGal" class="shc"></div>
   <div id="shLog" class="shc"></div>
   <details class="shc"><summary>⚙ Категории и ключевые слова</summary><div id="shRules"></div></details></div>`;shBind();shCapR();shRulesR()}
  shTopR();shTimR();shAddR();shLogR();
}

/* ---------- Учитель: ИИ-наставник, серия, долгая память ---------- */
const TK='ao_teach',TKT='teach:thread';
const TDIR={gai:{n:'ГАИ',f:c=>/^ГАИ|^Задержание/.test(c)},vp:{n:'ВП',f:c=>/^ВЧ и военная|^Задержание/.test(c)},vc:{n:'ВЧ',f:c=>/^ВЧ|^Спецоперации/.test(c)},med:{n:'Первая помощь',f:c=>/^Мед:/.test(c)},all:{n:'Всё подряд',f:()=>true}};
const TLV=['Новичок','Стажёр','Практик','Уверенный','Знаток','Эксперт','Наставник','Мастер'];
const TP0=()=>({xp:0,streak:0,best:0,last:'',freezes:0,days:{},msgs:{},topics:{},dir:'gai',sum:'',budget:'auto',cap:0,goal:3,cur:''});
let TP=Object.assign(TP0(),LS.get(TK,{}));
let TH=null,TBUSY=false;
const tSave=()=>{const k=Object.keys(TP.days).sort();while(k.length>120){const o=k.shift();delete TP.days[o];delete TP.msgs[o]}LS.set(TK,TP)};
async function tLoad(){if(TH)return TH;try{const v=await shGet(TKT);TH=Array.isArray(v)?v:[]}catch(e){TH=[]}return TH}
const tPut=()=>shPut(TKT,TH).catch(()=>toast('Память Учителя не сохранилась (нет места в браузере)'));
/* дни, серия, щиты */
const tDay=d=>{d=d||new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const tAgo=n=>{const d=new Date();d.setDate(d.getDate()-n);return tDay(d)};
const tAlive=()=>TP.last===tDay()||TP.last===tAgo(1)||(TP.last===tAgo(2)&&TP.freezes>0);
const tStreak=()=>tAlive()?TP.streak:0;
function tCredit(){
  const t=tDay();if(TP.last===t)return;
  if(TP.last===tAgo(1))TP.streak++;
  else if(TP.last===tAgo(2)&&TP.freezes>0){TP.freezes--;TP.streak++;toast('🛡 Щит спас серию')}
  else TP.streak=1;
  TP.last=t;if(TP.streak>TP.best)TP.best=TP.streak;
  if(TP.streak%7===0&&TP.freezes<2){TP.freezes++;toast('🛡 +1 щит за 7 дней подряд')}
  else if([3,14,30,50,100].includes(TP.streak))toast('🔥 Серия: '+TP.streak+' дн.!');
  tFlash();
}
function tFlash(){const h=$('#tHead');if(h){h.classList.remove('cap');void h.offsetWidth;h.classList.add('cap')}}
const tLvl=xp=>Math.floor(Math.sqrt(xp/40))+1,tLvStart=l=>40*(l-1)*(l-1);
/* оценка от учителя → опыт, темы, серия */
function tParse(raw){
  let grade=null;
  const t=String(raw).replace(/\[\[\s*ОЦЕНКА[:\s]*([^\]]*)\]\]/gi,(m,b)=>{const g={};b.split(/;|\n/).forEach(p=>{const i=p.indexOf('=');if(i>0)g[p.slice(0,i).trim().toLowerCase()]=p.slice(i+1).trim()});
    const sc=parseInt(String(g['балл']||g['оценка']||'').replace(/\D/g,''),10);if(!isNaN(sc))grade={score:Math.max(0,Math.min(100,sc)),topic:g['тема']||'',weak:g['слабо']||''};return ''}).trim();
  return {t,grade};
}
function tApply(g){
  const name=TP.cur||g.topic||'Общее';const e=TP.topics[name]||(TP.topics[name]={n:0,score:null,last:0});
  e.score=e.score==null?g.score:Math.round(e.score*.5+g.score*.5);e.n++;e.last=Date.now();e.weak=g.weak||'';
  const l0=tLvl(TP.xp),gain=Math.round(8+g.score/10);TP.xp+=gain;
  const t=tDay();TP.days[t]=(TP.days[t]||0)+1;tCredit();
  let msg='+'+gain+' XP · '+g.score+'/100';
  if(TP.days[t]===TP.goal){TP.xp+=20;msg+=' · цель дня +20'}
  const l1=tLvl(TP.xp);if(l1>l0)msg+=' · уровень '+l1+'!';
  toast(msg);
}
/* выбор темы по программе (ситуации из базы) */
const tTopics=()=>SCEN.filter(s=>TDIR[TP.dir].f(s.cat));
function tPick(mode){
  const L=tTopics(),st=s=>TP.topics[s.t];
  if(mode==='weak'){const w=L.filter(s=>st(s)&&(st(s).score==null||st(s).score<70)).sort((a,b)=>(st(a).score??50)-(st(b).score??50));if(w.length)return w[0];
    const seen=L.filter(s=>st(s)).sort((a,b)=>st(a).last-st(b).last);return seen[0]||L[Math.floor(Math.random()*L.length)]}
  if(mode==='lesson'){const u=L.filter(s=>!st(s));if(u.length)return u[0];const w=L.filter(s=>st(s).score==null||st(s).score<85).sort((a,b)=>(st(a).score??0)-(st(b).score??0));return w[0]||L.slice().sort((a,b)=>st(a).last-st(b).last)[0]}
  return L[Math.floor(Math.random()*L.length)];
}
/* промпты */
const T_SYS=`Ты «Лекс-учитель» — наставник игрока на сервере Amazing Online. Это НЕ полноценная ролевая игра: учишь только внутриигровым законам и методичкам проекта, а не «как принято в жизни» или «на RP-серверах». Учишь двум вещам: нормам (где что написано) и практике (как действовать по шагам и что говорить).
Достоверность (важнее всего):
- Любые факты — статья, часть, пункт, сумма, срок, звание, форма обращения, порядок действий — только из блока «Выдержки». Звания, позывные, коды, бланки, процедуры и «неписаные правила» не придумывай.
- Форму действия бери как в норме. Например, если закон велит представиться, назвав звание и фамилию, учи ровно так (с примером из методички, заглушки [Звание] [Фамилия] оставляй), без собственных формул.
- Отыгровки (/me, /do, /todo) — только из «Отыгровки из методички»; своих не сочиняй.
- Оценивай ответ ученика только по выдержкам и методичке. Если в выдержках нет ответа — скажи «В найденных статьях этого нет» и не выдумывай.
- Сценарии для тренировки описывай нейтрально, без новых фактов (имён, званий, сумм, обстоятельств, которых нет в источнике). Ссылайся только на статьи из выдержек.
Правила:
- Работай короткими шагами: объясни один блок (до ~10 строк), затем задай ОДИН вопрос и жди ответа. Не вываливай всё сразу.
- Ответ ученика оценивай честно, без лести: что верно, что нет, почему, на какую статью опереться. Если ответ неполный — скажи, чего не хватает.
- Опирайся на выдержки из законов и методичек, которые приходят вместе с сообщением. Ссылки: «Закон, ст. N ч. M». Чего в выдержках нет (суммы, сроки, номера статей) — не выдавай за факт; допустим только короткий логический вывод из найденных норм с пометкой «⚠ Предположение (не точно)».
- Подстраивай сложность под досье: слабые места повторяй, сильные проходи быстрее.
- Отыгровки (/me, /do, /todo) давай короткими примерами. Без воды и лишней вежливости.
- Форматирование: без таблиц и заголовков #; списки через «—»; выделение **жирным**.
- Когда реально проверил ответ ученика (или закончил мини-тест), добавь В САМЫЙ КОНЕЦ отдельной строкой: [[ОЦЕНКА: балл=0..100; тема=краткое название; слабо=что подтянуть]] («слабо» можно опустить). В остальных сообщениях тег не ставь. Для мини-теста — одна оценка за весь тест в конце.`;
function tDossier(){
  const L=Object.entries(TP.topics).filter(([,e])=>e.score!=null);
  const strong=L.filter(([,e])=>e.score>=80).map(([n])=>n).slice(0,15),weak=L.filter(([,e])=>e.score<60).map(([n,e])=>n+(e.weak?' ('+e.weak+')':'')).slice(0,15);
  return `Досье ученика: направление — ${TDIR[TP.dir].n}; уровень ${tLvl(TP.xp)} (${TLV[Math.min(TLV.length-1,tLvl(TP.xp)-1)]}); пройдено тем: ${L.length}; сильные: ${strong.join(', ')||'—'}; слабые: ${weak.join(', ')||'—'}; серия ${tStreak()} дн.`+(TP.cur?`\nТекущая тема: ${TP.cur}`:'')+(TP.sum?'\nСжатая память прошлых занятий:\n'+TP.sum:'');
}
const tSystem=c=>T_SYS+'\n\n'+tDossier()+(c.extra?'\nДополнительные указания пользователя:\n'+c.extra:'');
/* память */
const tBudget=c=>{let b=TP.budget==='auto'?({gemini:2000000,anthropic:350000}[c.prov]||250000):(+TP.budget||250000);if(TP.cap)b=Math.min(b,TP.cap);return b};
function tApi(arr){
  const out=[];for(const m of arr){if(m.e)continue;const role=m.r==='u'?'user':'assistant',content=m.r==='u'?(m.h||m.t):(m.raw||m.t);
    if(out.length&&out[out.length-1].role===role)out[out.length-1].content+='\n\n'+content;else out.push({role,content})}
  return out;
}
const tChars=()=>TH?TH.reduce((n,m)=>n+(m.raw||m.h||m.t||'').length+(m.r==='u'&&m.h?m.t.length:0),0):0;
async function tCompact(c){
  if(!TH||TH.length<8)return false;
  const half=Math.floor(TH.length/2);let tr=TH.slice(0,half).filter(m=>!m.e).map(m=>(m.r==='u'?'Ученик: ':'Учитель: ')+(m.r==='u'?m.t:m.t).slice(0,1800)).join('\n');
  const lim=Math.min(tBudget(c)*.5,300000);if(tr.length>lim)tr=tr.slice(-lim);
  const ans=await callAI(c,'Ты ведёшь досье ученика по внутриигровым законам и методичкам проекта (не фулл-РП). Объедини прежнее досье и новые занятия в одно досье до 4000 знаков: какие темы изучены, какие нормы и шаги усвоены, где ученик ошибался и что повторять, как ему удобнее учиться. Только факты из текста, без выдумок. Пиши сжато, списком.',[{role:'user',content:(TP.sum?'Прежнее досье:\n'+TP.sum+'\n\n':'')+'Новые занятия:\n'+tr}],2500);
  if(!ans||ans.length<40)return false;
  TP.sum=ans.trim().slice(0,6000);TH=TH.slice(half);tSave();tPut();return true;
}
/* отправка */
async function tSend(label,instr,query){
  if(TBUSY)return;const c=cfg();
  if(!c.key){toast('Учитель работает через ИИ — добавь ключ в настройках');openSet();return}
  await tLoad();TBUSY=true;
  const today=tDay();TP.msgs[today]=(TP.msgs[today]||0)+1;
  TH.push({r:'u',t:label,h:instr||'',ts:Date.now()});tSave();tChatR(true);
  try{
    const q=((TP.cur&&toks(query).length<4)?TP.cur+' ':'')+query;
    const scen=TP.cur?SCEN.find(x=>x.t===TP.cur):null;
    const {ctx,src,nums}=buildCtx(q,[],Object.assign({},c,{ctx:'big'}),scen?{scen}:{});
    const user=(ctx?`Выдержки из законов и методичек:\n\n${ctx}\n\n`:'Подходящих выдержек не найдено.\n\n')+(instr?`Задание для учителя: ${instr}\n\n`:'')+`Сообщение ученика: ${label}`+AI_ANCHOR(!!ctx);
    let ans=null;
    for(let at=0;at<4;at++){
      let hist=tApi(TH.slice(0,-1));const bud=tBudget(c)-user.length-tSystem(c).length;
      let tot=hist.reduce((n,m)=>n+m.content.length,0);
      if(tot>bud*.85&&TH.length>8){try{if(await tCompact(c)){hist=tApi(TH.slice(0,-1));tot=hist.reduce((n,m)=>n+m.content.length,0)}}catch(e){}}
      while(hist.length>1&&tot>bud)tot-=hist.shift().content.length;
      while(hist.length&&hist[0].role!=='user')hist.shift();
      try{ans=await callAI(c,tSystem(c),[...hist,{role:'user',content:user}],+c.maxTok||4000);break}
      catch(e){if(at<3&&/context|token|too long|too large|exceed|maximum|length|payload|413/i.test(String(e.message||e))){TP.cap=Math.max(20000,Math.floor(Math.min(tBudget(c),tot||tBudget(c))/2));tSave();continue}throw e}
    }
    const P=tParse(ans);P.t=auditAnswer(P.t,nums,query+' '+label);TH.push({r:'a',t:P.t,raw:ans,src,ts:Date.now()});
    if(P.grade)tApply(P.grade);
  }catch(e){TH.push({r:'a',t:'Ошибка: '+String(e.message||e)+'\nПроверь ключ, модель и интернет в настройках (⚙).',e:1})}
  if((TP.msgs[today]||0)>=4)tCredit();
  TBUSY=false;tSave();tPut();tHeadR();tActR();tChatR();tSetR();
}
const tStart=(s,label,instr)=>{TP.cur=s.t;if(!TP.topics[s.t])TP.topics[s.t]={n:0,score:null,last:Date.now()};tSave();return tSend(label,instr,s.t+' '+(s.when||''))};
const T_ACT={
  lesson:()=>{const s=tPick('lesson');return tStart(s,'📘 Урок: '+s.t,`Проведи урок по теме «${s.t}». Сначала коротко объясни (когда применяется, ключевые нормы со ссылками, шаги действий), затем задай ученику первый вопрос по теме и жди ответа.`)},
  practice:()=>{const s=tPick('rand');return tStart(s,'🎯 Ситуация: '+s.t,`Дай ученику игровую ситуацию по теме «${s.t}» (2–4 предложения) и спроси, что он будет делать и что скажет/отыграет. Жди ответа; потом разбери по шагам и нормам и поставь оценку тегом.`)},
  test:()=>{const s=tPick('rand');return tStart(s,'❓ Мини-тест: '+s.t,`Проведи мини-тест из 5 вопросов по теме «${s.t}». Задавай по одному вопросу, жди ответа, после каждого коротко скажи верно/нет и почему. После пятого — итог и ОДНА оценка тегом.`)},
  weak:()=>{const s=tPick('weak'),e=TP.topics[s.t];return tStart(s,'🔁 Повторить: '+s.t,`Ученик слабо знает тему «${s.t}»${e&&e.weak?' (слабо: '+e.weak+')':''}. Коротко напомни главное и проверь вопросом; после ответа оцени тегом.`)}
};
const TQ=[['Дальше','Продолжай занятие: следующий блок или следующий вопрос.'],['Объясни проще','Объясни то же проще и короче, на примере из игры.'],['Приведи пример','Приведи пример из игры с отыгровками (/me, /do, /todo).'],['Дай подсказку','Дай наводящую подсказку, не давая готового ответа.'],['Подведи итог','Подведи итог занятия: что усвоено, что слабо. Поставь итоговую оценку тегом.']];
/* отрисовка */
function tHeadR(){
  const b=$('#tHead');if(!b)return;
  const s=tStreak(),done=TP.last===tDay(),l=tLvl(TP.xp),a=tLvStart(l),z=tLvStart(l+1),n=TP.days[tDay()]||0;
  const wk=[];for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const k=tDay(d);wk.push(`<i class="${TP.days[k]?'ok':''} ${i===0?'td':''}" title="${k}">${d.toLocaleDateString('ru',{weekday:'narrow'})}</i>`)}
  const L=Object.values(TP.topics).filter(e=>e.score!=null).length;
  b.innerHTML=`<div class="tHd"><div class="tFire ${done?'on':s?'idle':'off'}"><span class="flame">🔥</span><b>${s}</b><small>${s?(done?'дн. подряд':'не потеряй серию'):'начни серию'}</small></div>
   <div class="tLv"><b>Уровень ${l} · ${TLV[Math.min(TLV.length-1,l-1)]}</b><div class="qzp"><i style="width:${Math.round((TP.xp-a)/(z-a)*100)}%"></i></div><small>${TP.xp} XP · до следующего ${z-TP.xp}</small></div>
   <div class="tGoal"><b>${Math.min(n,TP.goal)}/${TP.goal}</b><small>заданий сегодня</small><span title="Щиты спасают серию при одном пропуске">🛡 ${TP.freezes}</span></div></div>
   <div class="tWk">${wk.join('')}<small>лучшая серия: ${TP.best} · тем изучено: ${L} из ${tTopics().length}</small></div>`;
}
function tActR(){
  const b=$('#tAct');if(!b)return;const c=cfg();
  const weak=Object.entries(TP.topics).filter(([,e])=>e.score!=null&&e.score<60).sort((a,b)=>a[1].score-b[1].score).slice(0,3);
  b.innerHTML=(c.key?'':'<div class="hint" style="margin:0 0 8px">Учитель работает через ИИ: добавь ключ в настройках (⚙ → ИИ). Прогресс и серия сохранятся.</div>')+
   `<div class="shf"><span>Направление:</span><select id="tDir">${Object.entries(TDIR).map(([k,v])=>`<option value="${k}" ${TP.dir===k?'selected':''}>${v.n}</option>`).join('')}</select></div>
   <div class="chips" style="flex-wrap:wrap;padding-top:0"><button class="chip act" data-ta="lesson" ${TBUSY?'disabled':''}>📘 Урок</button><button class="chip" data-ta="practice">🎯 Ситуация</button><button class="chip" data-ta="test">❓ Мини-тест</button><button class="chip" data-ta="weak">🔁 Повторить слабое</button><button class="chip" data-ta="free">🧠 Своя тема</button>${c.key?'':'<button class="chip" data-ta="key">⚙ Подключить ИИ</button>'}</div>
   ${weak.length?`<div class="hint" style="margin-top:8px">Слабые темы: ${weak.map(([n,e])=>`<span class="ref" data-tw="${esc(n)}">${esc(n)} · ${e.score}</span>`).join(' ')}</div>`:''}`;
}
function tChatR(typing){
  const cb=$('#tCb');if(!cb)return;
  const W=`<div class="welcome"><h3>Учитель Лекс</h3><div>Выбери занятие выше или напиши тему. Объясняю по шагам, проверяю твои ответы по статьям, помню все занятия и подстраиваюсь под слабые места. Каждый день с оценкой растит 🔥 серию.</div></div>`;
  cb.innerHTML=(TH&&TH.length?TH.map(bubHTML).join(''):W)+(typing?'<div class="msg a"><div class="bub typing">Думаю…</div></div>':'');
  cb.scrollTop=cb.scrollHeight;
  const last=TH&&TH[TH.length-1];
  $('#tQ').innerHTML=last&&last.r==='a'&&!last.e&&!TBUSY?TQ.map((x,i)=>`<span class="chip" data-tq="${i}">${x[0]}</span>`).join(''):'';
  $('#tSendB').disabled=TBUSY;
}
function tSetR(){
  const b=$('#tSet');if(!b)return;const c=cfg(),bud=tBudget(c),ch=tChars();
  b.innerHTML=`<div class="hint">Память: в диалоге ${ch.toLocaleString('ru')} знаков из ${bud.toLocaleString('ru')} (≈${Math.round(ch/2500)} тыс. токенов на запрос${TP.sum?', плюс сжатое досье':''}). Когда место заканчивается, старые занятия сами сжимаются в досье, а не забываются.${TP.cap?' Лимит снижен до '+TP.cap.toLocaleString('ru')+' знаков: модель не вмещала больше.':''}</div>
   <div class="shf"><span>Память Учителя:</span><select id="tBud">${[['auto','Авто — максимум для провайдера'],['100000','~100 тыс. знаков'],['300000','~300 тыс.'],['800000','~800 тыс.'],['2000000','~2 млн (Gemini)']].map(([v,n])=>`<option value="${v}" ${String(TP.budget)===v?'selected':''}>${n}</option>`).join('')}</select>${TP.cap?'<button class="btn2" data-ta="uncap">Снять ограничение</button>':''}</div>
   <div class="shf"><span>Цель дня:</span><select id="tGoal">${[1,3,5,10].map(n=>`<option ${TP.goal===n?'selected':''}>${n}</option>`).join('')}</select><span>заданий</span></div>
   <div class="hint">Чем больше память, тем дороже и медленнее каждый ответ: в запрос уходит весь диалог. Диалог хранится только в этом браузере и не входит в резервную копию.</div>
   <div class="shf"><button class="btn2 danger" data-ta="reset">Сбросить прогресс и память</button></div>`;
}
function tBind(){
  const R=$('#vTeach');
  R.addEventListener('click',e=>{
    const ta=e.target.closest('[data-ta]'),tq=e.target.closest('[data-tq]'),tw=e.target.closest('[data-tw]'),rf=e.target.closest('.ref[data-r]');
    if(rf){openRef(rf.dataset.r);return}
    if(tq){const x=TQ[+tq.dataset.tq];tSend(x[0],x[1],(TP.cur||'')+' '+x[0]);return}
    if(tw){const s=SCEN.find(x=>x.t===tw.dataset.tw);if(s){const en=TP.topics[s.t];tStart(s,'🔁 Повторить: '+s.t,`Ученик слабо знает тему «${s.t}»${en&&en.weak?' (слабо: '+en.weak+')':''}. Коротко напомни главное и проверь вопросом; после ответа оцени тегом.`)}return}
    if(!ta)return;const a=ta.dataset.ta;
    if(T_ACT[a])T_ACT[a]();
    else if(a==='free'){$('#ti').value='Объясни тему: ';$('#ti').focus()}
    else if(a==='key')openSet();
    else if(a==='uncap'){TP.cap=0;tSave();tSetR()}
    else if(a==='reset'){if(confirm('Сбросить серию, опыт, темы и всю память Учителя?')){const d=TP.dir,b=TP.budget;TP=Object.assign(TP0(),{dir:d,budget:b});TH=[];tSave();shDel(TKT);tHeadR();tActR();tChatR();tSetR();toast('Сброшено')}}
  });
  R.addEventListener('change',e=>{const t=e.target;
    if(t.id==='tDir'){TP.dir=t.value;tSave();tHeadR()}
    else if(t.id==='tBud'){TP.budget=t.value;TP.cap=0;tSave();tSetR()}
    else if(t.id==='tGoal'){TP.goal=+t.value;tSave();tHeadR()}
  });
  $('#tf').onsubmit=e=>{e.preventDefault();const v=$('#ti').value.trim();if(!v)return;$('#ti').value='';$('#ti').style.height='';const free=/^Объясни тему:/i.test(v);tSend(v,free?'Ученик просит разобрать тему или вопрос. Объясни короткими шагами и проверь понимание вопросом.':'',v)};
  $('#ti').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&(ST.enter==='ctrl'?(e.ctrlKey||e.metaKey):!e.shiftKey)){e.preventDefault();$('#tf').requestSubmit()}});
  $('#ti').addEventListener('input',e=>{const t=e.target;t.style.height='auto';t.style.height=Math.min(t.scrollHeight,140)+'px'});
}
let tInit=false;
function renderTeach(){
  if(!tInit){tInit=true;$('#vTeach').innerHTML=`<div class="sh"><div id="tHead" class="shc"></div><div id="tAct" class="shc"></div>
   <div class="cmain tmain"><div class="cb" id="tCb"></div><div class="cq" id="tQ"></div><form class="cf" id="tf"><textarea id="ti" rows="1" placeholder="Ответь учителю или напиши тему…"></textarea><button class="btn ai" id="tSendB" type="submit">➤</button></form></div>
   <details class="shc"><summary>⚙ Память, цель и данные</summary><div id="tSet"></div></details></div>`;tBind()}
  tLoad().then(()=>{tHeadR();tActR();tChatR(TBUSY);tSetR()});
}

/* ---------- настройки и темы ---------- */
const VERSION='1.10.0',BUILD='12.12.2026',CHANGELOG=[
  {v:'1.10.0',d:'12.12.2026',i:['Базы УК и КоАП заменены на новые: УК от 12.12.2026 N 5-ФЗ (74 статьи) и КоАП от 12.12.2026 N 4-ФЗ (79 статей, появились административный арест и порядок задержания)','Ссылки в 22 ситуациях и 14 вопросах тестов переписаны под новую нумерацию и новые штрафы','Если в новом кодексе отдельной статьи нет (опьянение, лишение права управления), ситуация прямо об этом говорит','Ст. 17.12 КоАП на форуме скрыта и в базу не вошла; картинки-шпаргалки ГАИ и ВП пока старые']},
  {v:'1.9.0',d:'12.12.2026',i:['Новая вкладка «Анимации» в настройках: быстрые профили (Выкл / Минимум / Баланс / Эффектно), характер движения, скорость, смена разделов, каскад карточек, предпросмотр','Эффекты: приподнимание, 3D-наклон или подсветка под курсором у карточек, волна при нажатии кнопок, живой фон «северное сияние», настройка конфетти','Оформление: автотема по системе, стиль карточек (сплошные / стекло / контурные), межстрочный интервал, ширина панели, сила свечения, высокий контраст, крупные элементы для касания, тонкие полосы прокрутки, режим без размытия','Поведение: время показа подсказок, звуки интерфейса, вибрация на телефоне, фокус на поиск при запуске','Новые мелочи: пункт меню «подпрыгивает» при выборе, поиск мягко светится в фокусе']},
  {v:'1.8.2',d:'11.12.2026',i:['ИИ и Учитель: жёстче против фулл-РП — в конце каждого запроса добавляется напоминание «только по выдержкам, ничего не додумывать», добавлен образец ответа','Режим «с предположениями» у всех автоматически переключён на «строго», температура сброшена до 0.2','Если выдержек не нашлось, ИИ обязан честно сказать об этом, а не отвечать «из головы»']},
  {v:'1.8.1',d:'10.12.2026',i:['Обновления теперь приходят сами, без чистки куки: сайт проверяет новую версию при входе и раз в 20 минут и сразу берёт свежие файлы','После каждого обновления при заходе показывается красивое окно «Что нового»','Если новая версия вышла, пока сайт открыт, снизу появляется кнопка «Обновить»']},
  {v:'1.8.0',d:'10.12.2026',i:['ИИ и Учитель: поиск статей переработан — «ФЗОП», «КоАП» и т.д. в вопросе ограничивают поиск этим законом, служебные слова («глава», «статья», «пункт») не ищутся, добавлены синонимы («паспорт» → документы, удостоверяющие личность)','КАС и другие «шумные» законы больше не попадают в контекст без причины; «Реестр изменений» скрыт из общего поиска','Нормы из подходящей методички закрепляются в контексте первыми, вместе с отыгровками','Запрет выдумывать: факты, звания, формы обращения и процедуры только из найденных статей и методичек; проект — не фулл-РП','Проверка ссылок: если ИИ назвал статью, которой не было в выдержках, добавляется пометка «Проверь вручную»','Режим ИИ по умолчанию — «строго» (сохранённый «с предположениями» остаётся, предположения теперь только как вывод из найденных норм)','Из текста статей убран мусор PDF («Постоянный», «пользователь»)']},{"v": "1.7.0", "d": "10.12.2026", "i": ["Тесты переписаны: новые режимы — Дневной вызов (8 заданий на день, серия и XP), Марафон (3 жизни, таймер, сложность растёт), Экзамен (20 заданий, 15 минут, оценка 2–5), Практика (10 интерактивных заданий), Работа над ошибками", "Новые типы заданий из методичек: расставь действия по порядку (нажимай шаги), какая норма относится или не относится к ситуации, к какой ситуации относится действие или запрет; прежние 90 вопросов остались в «Классике»", "Комбо-множитель, очки за скорость, подсказки (50/50 и 💡), клавиши 1–4 и Enter, итог с кольцом точности, звёздами, разбором по темам и конфетти; XP и серия общие с Учителем"]},{"v": "1.6.0", "d": "10.12.2026", "i": ["Новый раздел «Учитель» (нужен ключ ИИ, работает на том же API): уроки по программе из ситуаций, разбор ситуаций, мини-тесты из 5 вопросов, повтор слабых тем, своя тема. Учитель объясняет шагами, проверяет ответы по статьям и ставит оценку", "Серия 🔥: день засчитывается после первой оценки; щиты 🛡 спасают серию при одном пропуске (+1 щит за каждые 7 дней), неделя по дням, цель дня, XP и уровни", "Долгая память: в запрос уходит весь диалог (до 2 млн знаков для Gemini, до 350 тыс. для Claude, 250 тыс. для остальных); когда место кончается, старое сжимается в досье, а не теряется; при ошибке «слишком длинный контекст» лимит снижается сам", "Диалог Учителя хранится в IndexedDB, прогресс — в резервной копии"]},{"v": "1.5.1", "d": "09.12.2026", "i": ["Анимации открытия (только transform и opacity, 0,2–0,35 с): плавный вход разделов, каскадное появление карточек, плиток и подсказок, раскрытие ситуаций, всплытие окон и просмотра картинок, появление миниатюр, встряска при неверном ответе в тесте, вспышка панели смены при пойманном скрине, нажатие кнопок", "Отключаются настройкой «Анимации» и системным «уменьшить анимацию»; на слабых устройствах (≤2 ядер или ≤2 ГБ памяти) каскад выключается сам"]},{"v": "1.5.0", "d": "09.12.2026", "i": ["Оптимизация: картинки-подсказки пересжаты (−20…30%), в карточках лёгкие миниатюры вместо полноразмерных (было ~2 МБ на раздел, стало ~140 КБ), полный размер грузится только по клику", "Поиск быстрее: нормализация текста и префиксы считаются один раз при построении индекса; числа в запросе («60 минут») меньше перетягивают посторонние нормы, УИК реже вылезает на первое место", "Смена: журнал и галерея грузят миниатюры скринов (≈360 px), а полный кадр — только при открытии; обновление галереи объединяется, а не перерисовывается на каждый скрин", "Офлайн-кэш: ресурсы отдаются мгновенно из кэша и обновляются в фоне; картинки не подменяются страницей при сбое сети; сообщение о выходе новой версии", "CSS: ленивая отрисовка длинных списков (content-visibility), видимый фокус с клавиатуры, учёт «уменьшить анимацию» в системе"]},{"v": "1.4.1", "d": "09.12.2026", "i": ["ИИ-чат: память диалога до 200 реплик или «весь диалог», отдельный предел по объёму (до ~900 тыс. знаков, старое отрезается первым), в чате хранится до 400 реплик; при нехватке места в браузере удаляются самые старые чаты, а не пропадает сохранение"]},{"v": "1.4.0", "d": "09.12.2026", "i": ["Смена: новый блок «Скрины по категориям» — папки (штрафы, аресты, эвакуация…), открыл папку — видишь все скрины, можно выбрать, переместить, удалить и скачать ZIP целиком, только выбранные или всё по папкам", "Автоскрин: свои ключевые слова и целые фразы (чипы, Enter), исключения, порядок категорий, свои категории со значком, несколько ников через запятую, «ник не нужен» для категории", "Автоскрин: кадр для сохранения берётся в момент распознавания (раньше чат мог уехать), режим «весь экран / только чат», склейка соседних строк, кнопка «Скрин сейчас», лог распознавания с копированием", "Журнал показывает, по какому слову сработала запись; подписи к скринам можно править", "Исправлено: сообщение «Захват остановлен» не показывалось"]},{"v": "1.3.0", "d": "08.12.2026", "i": ["Сайт разделён на файлы: index.html, style.css, app.js, data.js и assets/; добавлен manifest.json (установка как приложение) и sw.js (работа офлайн)", "База очищена: убран мусор из PDF, ники и подписи, разрывы слов, дубли; нейтральные формулировки", "Темы оформления вынесены в style.css"]},{"v": "1.2.1", "d": "08.12.2026", "i": ["Автоскрин: чат не распознаётся заново, пока картинка не изменилась (меньше нагрузки)", "Журнал смены показывает последние 100 записей, в отчёт попадают все"]}, {"v": "1.2", "d": "08.12.2026", "i": ["Новый раздел «Смена»: журнал смены, быстрая запись событий, скрины (Ctrl+V или файл), таймеры, отчёт текстом / HTML со скринами / ZIP по папкам", "Заготовка автоскрина по чату: захват экрана на ПК + распознавание текста, слова и типы событий настраиваются"]}, {"v": "1.1", "d": "08.12.2026", "i": ["ИИ больше не отказывается: если точной нормы нет, даёт предположение с пометкой «⚠ Предположение (не точно)». В настройках ИИ можно переключить режим на «строго по статьям»", "Настройки на телефоне: окно на весь экран, без горизонтальной прокрутки"]}, {"v": "1.0", "d": "08.12.2026", "i": ["Первая нумерованная версия: название «Лекс», разделы Законы, Ситуации, Первая помощь, Подсказки, Тесты, ИИ-чат", "Настройки: 8 тем, акцентные цвета, размер и шрифт, плотность, ширина, скругление, анимации", "ИИ получает больше статей: до 50 за вопрос (по умолчанию 16), выбор длины ответа, памяти диалога и своих указаний", "Резервная копия и перенос данных между устройствами", "Исправлены пропавшие статьи (ФЗ о полиции ст.9 и 11, КоАП 3.1 и др.), добавлены отыгровки в 13 ситуаций", "Тесты: 90 вопросов, 3 направления × 5 уровней"]}];
const BASE_T={bg:'#0a0c11',sb:'#0e1118',card:'#12151e',card2:'#181c28',line:'#1f2433',line2:'#2c3348',tx:'#edf0f7',mut:'#8b92a8',tx2:'#cfd3e6','in':'#0c0f17',in2:'#0a0c14',btn:'#161a29',pop:'#0f111b',hov:'#ffffff08',hov2:'#ffffff10',glass:'#12151ecc',navbg:'#0c0f16f2',line3:'#4a5578',opt:'#12202a',optb:'#234a5e',optc:'#bfe6ff',dontc:'#ffc2cc',hint:'#17122a',hintb:'#3b2a66',bub:'#1a1730',bubb:'#3b2f66',prog:'#1a1e2b',okbg:'#12301f',okb:'#25643f',badbg:'#2c1219',badb:'#6b2433',cy:'#6fd0ff',grn:'#58e08a',yel:'#ffd84a',red:'#ff5d73',pur:'#b98bff',glow:'14%'};
const LIGHT_T={hov:'#00000008',hov2:'#00000012',glass:'#ffffffd9',navbg:'#ffffffF2',opt:'#e3f1f9',optb:'#9cc7dc',optc:'#0f4a66',dontc:'#8a1f33',hint:'#efe8fb',hintb:'#c9b8ec',bub:'#efe8fb',bubb:'#cdbcf0',okbg:'#dff3e6',okb:'#7ec898',badbg:'#fbe4e8',badb:'#e49dab',cy:'#0a6aa6',grn:'#17894a',yel:'#a87500',red:'#c4223d',pur:'#6a45c6',glow:'12%'};
const THEMES={
 dark:{n:'Лекс',v:{}},
 amoled:{n:'Чёрная OLED',v:{bg:'#000',sb:'#040405',card:'#0b0b0e',card2:'#131317',line:'#1c1c22',line2:'#2b2b33',mut:'#8a8a96','in':'#060608',in2:'#040405',btn:'#121216',pop:'#08080a',glass:'#0b0b0ecc',navbg:'#000000f2',glow:'6%'}},
 midnight:{n:'Полночь',v:{bg:'#070b17',sb:'#0a1022',card:'#0e1630',card2:'#131d3c',line:'#1b2750',line2:'#2a3a6e',mut:'#8f9bc4',tx2:'#d3dbf5','in':'#0a1226',in2:'#081020',btn:'#121c3a',pop:'#0b1228',glass:'#0e1630cc',navbg:'#0a1022f2',line3:'#4d63a8',glow:'20%'}},
 forest:{n:'Лес',v:{bg:'#0a1210',sb:'#0d1713',card:'#111d18',card2:'#172620',line:'#1e3128',line2:'#2d4a3c',tx:'#e9f3ee',mut:'#8aa89a',tx2:'#c9ddd2','in':'#0b1511',in2:'#09110e',btn:'#15241d',pop:'#0d1713',glass:'#111d18cc',navbg:'#0d1713f2',line3:'#4f7a66',glow:'16%'}},
 wine:{n:'Бордо',v:{bg:'#120a0e',sb:'#170d12',card:'#201218',card2:'#2a1820',line:'#3a1f2b',line2:'#55303f',tx:'#f5eaee',mut:'#b09099',tx2:'#e0cdd3','in':'#160c11',in2:'#11080c',btn:'#2a1720',pop:'#170d12',glass:'#201218cc',navbg:'#170d12f2',line3:'#8a5a6b',glow:'16%'}},
 light:{n:'Светлая',v:Object.assign({},LIGHT_T,{bg:'#f3f5fa',sb:'#ffffff',card:'#ffffff',card2:'#f1f3f9',line:'#e1e5ef',line2:'#cdd3e2',tx:'#151a28',mut:'#667089',tx2:'#333b52','in':'#eef1f8',in2:'#e8ecf5',btn:'#eef1f8',pop:'#ffffff',line3:'#98a2bd'})},
 sand:{n:'Песочная',v:Object.assign({},LIGHT_T,{bg:'#f4efe6',sb:'#ebe4d6',card:'#fffaf0',card2:'#f6efe0',line:'#ddd3bf',line2:'#c9bda3',tx:'#231f18',mut:'#6f6753',tx2:'#3d372a','in':'#efe7d6',in2:'#e8dfcc',btn:'#efe7d6',pop:'#fffaf0',navbg:'#f4efe6F2',glass:'#fffaf0d9',line3:'#a99b7d'})},
 contrast:{n:'Контраст',acc:'#ffe600',v:{bg:'#000',sb:'#000',card:'#000',card2:'#0d0d0d',line:'#8a8a8a',line2:'#ffffff',tx:'#fff',mut:'#d6d6d6',tx2:'#fff','in':'#000',in2:'#000',btn:'#111',pop:'#000',glass:'#000d',navbg:'#000',line3:'#fff',cy:'#5ce1ff',grn:'#5dff8a',yel:'#ffee33',red:'#ff7080',glow:'0%'}}
};
const ACCS=['#37e6c8','#ffb347','#ff6b81','#7b8cff','#b98bff','#ff4d9d','#58e08a','#6fd0ff','#ffd84a','#ff7a45'];
const NAVS=[['laws','Законы'],['scen','Ситуации'],['med','Первая помощь'],['tips','Подсказки'],['quiz','Тесты'],['shift','Смена'],['teach','Учитель'],['chat','ИИ-чат']];
const ST_DEF={theme:'dark',accent:'auto',fs:'1',font:'sys',dens:'n',rad:'16',w:'940',bg:'glow',anim:true,start:'last',hide:[],expand:false,maxres:'40',tiles:true,rpclick:true,toast:true,enter:'enter',ast:'smooth',asp:'1',avw:'rise',astg:true,ahov:'lift',arip:true,abg:false,aconf:'all',tauto:false,cardst:'solid',lh:'1.5',navw:'236',glowv:'14',hc:false,touch:false,thin:false,noblur:false,toastms:'1800',snd:false,vib:false,afs:false};
ST=Object.assign({},ST_DEF,LS.get('ao_set',{}));
const saveST=()=>LS.set('ao_set',ST);
const FONTS={sys:'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif',serif:'Georgia,"Times New Roman",serif',mono:'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace',round:'ui-rounded,"Trebuchet MS","Segoe UI",system-ui,sans-serif'};
function lum(h){h=h.replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');const [r,g,b]=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255);return .2126*r+.7152*g+.0722*b}

/* ---------- живые эффекты: аврора, наклон/подсветка, волна, звуки ---------- */
function aurSync(){let a=document.getElementById('aur');const on=document.body.classList.contains('aur');
  if(on&&!a){a=document.createElement('div');a.id='aur';a.setAttribute('aria-hidden','true');a.innerHTML='<i></i><i></i><i></i>';document.body.prepend(a)}
  else if(!on&&a)a.remove()}
let hvEl=null,hvRaf=0;
const hvReset=el=>{el.style.removeProperty('--rx');el.style.removeProperty('--ry')};
document.addEventListener('pointermove',e=>{
  const b=document.body,tilt=b.classList.contains('hv-tilt'),glow=b.classList.contains('hv-glow');
  if(!(tilt||glow)||e.pointerType==='touch'||!e.target.closest)return;
  const el=e.target.closest(tilt?'.tile,.tcard,.gf,.sc:not(.open)':'.card,.sc,.tile,.tcard');
  if(hvEl&&hvEl!==el){hvReset(hvEl);hvEl=null}
  if(!el)return;hvEl=el;cancelAnimationFrame(hvRaf);
  hvRaf=requestAnimationFrame(()=>{const r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
    if(tilt){el.style.setProperty('--rx',((.5-y)*6).toFixed(2)+'deg');el.style.setProperty('--ry',((x-.5)*8).toFixed(2)+'deg')}
    else{el.style.setProperty('--mx',(x*100).toFixed(1)+'%');el.style.setProperty('--my',(y*100).toFixed(1)+'%')}})},{passive:true});
document.addEventListener('pointerout',e=>{if(!e.relatedTarget&&hvEl){hvReset(hvEl);hvEl=null}},{passive:true});
document.addEventListener('pointerdown',e=>{
  const b=document.body;if(!b.classList.contains('rip')||b.classList.contains('noanim')||!e.target.closest)return;
  const t=e.target.closest('.btn,.btn2,.wn-ok,.ub-b');if(!t||t.disabled)return;
  const r=t.getBoundingClientRect(),d=Math.max(r.width,r.height)*2.2,s=document.createElement('span');s.className='rpl';
  s.style.cssText=`width:${d}px;height:${d}px;left:${e.clientX-r.left-d/2}px;top:${e.clientY-r.top-d/2}px`;t.appendChild(s);
  s.addEventListener('animationend',()=>s.remove());setTimeout(()=>s.remove(),1200)},{passive:true});
let AC=null;
function fx(k){try{
  if(ST.vib&&navigator.vibrate&&(k==='ok'||k==='bad'))navigator.vibrate(k==='bad'?[40,40,40]:12);
  if(!ST.snd)return;AC=AC||new(window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();
  const t=AC.currentTime,tone=(f,d,at,v)=>{const o=AC.createOscillator(),g=AC.createGain();o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(0,t+at);g.gain.linearRampToValueAtTime(v,t+at+.01);g.gain.exponentialRampToValueAtTime(.0001,t+at+d);o.connect(g);g.connect(AC.destination);o.start(t+at);o.stop(t+at+d+.02)};
  if(k==='ok'){tone(660,.14,0,.07);tone(880,.18,.08,.07)}else if(k==='bad')tone(210,.24,0,.08);else if(k==='tick')tone(540,.05,0,.04)}catch(e){}}
matchMedia('(prefers-color-scheme: light)').addEventListener('change',()=>{if(ST.tauto)applyST()});
const AN_P={off:{anim:false},min:{anim:true,ast:'soft',asp:'0.6',avw:'fade',astg:false,ahov:'none',arip:false,abg:false,aconf:'min'},bal:{anim:true,ast:'smooth',asp:'1',avw:'rise',astg:true,ahov:'lift',arip:true,abg:false,aconf:'all'},max:{anim:true,ast:'lively',asp:'1.5',avw:'slide',astg:true,ahov:'glow',arip:true,abg:true,aconf:'all'}};
function animPrev(){const p=$('#aprev');if(!p)return;p.innerHTML=['⚖ Законы','📋 Ситуации','🎓 Учитель','🧪 Тесты'].map(t=>`<div class="tile"><b>${t}</b><small>карточка</small></div>`).join('')+'<button class="btn" type="button">Кнопка</button>'}
function bindAnim(){
  document.querySelectorAll('[data-ap]').forEach(b=>b.onclick=()=>{Object.assign(ST,AN_P[b.dataset.ap]);saveST();applyST();bindSet();animPrev();toast('Профиль применён')});
  $('#aPlay').onclick=animPrev;
  $('#bResetAnim').onclick=()=>{Object.assign(ST,AN_P.bal);saveST();applyST();bindSet();animPrev()};
  $('#goAnim').onclick=()=>$('#tabs2').querySelector('[data-p=anim]').click();
  $('#tabs2').addEventListener('click',e=>{if(e.target.closest('[data-p=anim]'))setTimeout(animPrev,60)});
}
function applyST(){
  const thk=ST.tauto?(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):ST.theme;
  const T=THEMES[thk]||THEMES.dark;const v=Object.assign({},BASE_T,T.v);const r=document.documentElement,b=document.body;
  r.dataset.theme=THEMES[thk]?thk:'dark';
  b.classList.toggle('nogl',ST.bg==='flat'||v.glow==='0%');
  const light=lum(v.bg)>.5;r.style.colorScheme=light?'light':'dark';
  document.querySelector('meta[name=theme-color]').setAttribute('content',v.bg);
  const acc=ST.accent!=='auto'?ST.accent:(T.acc||null);
  if(acc){b.style.setProperty('--acc',acc);b.style.setProperty('--onacc',lum(acc)>.45?'#111':'#fff');b.classList.add('acc-custom')}
  else{b.style.removeProperty('--acc');b.style.removeProperty('--onacc');b.classList.remove('acc-custom')}
  r.style.setProperty('--z',ST.fs);r.style.setProperty('--w',ST.w+'px');r.style.setProperty('--r',ST.rad+'px');r.style.setProperty('--ff',FONTS[ST.font]||FONTS.sys);
  b.classList.toggle('noanim',!ST.anim);b.classList.toggle('notiles',!ST.tiles);
  {const P={soft:{ao:.5,ez:'cubic-bezier(.3,.7,.3,1)'},smooth:{ao:1,ez:'cubic-bezier(.18,.9,.3,1.1)'},lively:{ao:1.7,ez:'cubic-bezier(.34,1.56,.64,1)'}}[ST.ast]||{ao:1,ez:'cubic-bezier(.18,.9,.3,1.1)'};
   r.style.setProperty('--as',ST.asp||'1');r.style.setProperty('--ao',P.ao);r.style.setProperty('--ez',P.ez);
   b.classList.toggle('stg',!!ST.astg);b.classList.toggle('rip',!!ST.arip);b.classList.toggle('ast-lively',ST.ast==='lively');
   ['lift','tilt','glow'].forEach(k=>b.classList.toggle('hv-'+k,ST.ahov===k));
   ['rise','fade','slide','zoom','none'].forEach(k=>b.classList.toggle('vt-'+k,ST.avw===k));
   b.classList.toggle('noconf',ST.aconf==='off');b.classList.toggle('confmin',ST.aconf==='min');
   b.classList.toggle('aur',!!ST.abg);aurSync();
   b.classList.toggle('cs-glass',ST.cardst==='glass');b.classList.toggle('cs-line',ST.cardst==='line');
   b.classList.toggle('hc',!!ST.hc);b.classList.toggle('touch',!!ST.touch);b.classList.toggle('thin',!!ST.thin);b.classList.toggle('noblur',!!ST.noblur);
   b.style.lineHeight=ST.lh!=='1.5'?ST.lh:'';r.style.setProperty('--nav',(ST.navw||236)+'px');
   if(ST.glowv&&ST.glowv!=='14')r.style.setProperty('--glow',ST.glowv+'%');else r.style.removeProperty('--glow');}
  b.classList.toggle('dens-c',ST.dens==='c');b.classList.toggle('dens-r',ST.dens==='r');
  document.querySelectorAll('.nb[data-v]').forEach(n=>{n.style.display=ST.hide.includes(n.dataset.v)?'none':''});
}
function drawLook(){
  $('#thG').innerHTML=Object.entries(THEMES).map(([k,t])=>{const v=Object.assign({},BASE_T,t.v);return `<div class="th ${ST.theme===k?'act':''}" data-k="${k}"><div class="sw"><i style="background:${v.bg}"></i><i style="background:${v.card}"></i><i style="background:${t.acc||'#37e6c8'}"></i><i style="background:${v.tx}"></i></div><b>${t.n}</b></div>`}).join('');
  $('#thG').querySelectorAll('.th').forEach(e=>e.onclick=()=>{ST.theme=e.dataset.k;saveST();applyST();drawLook()});
  $('#acG').innerHTML=`<div class="ac auto ${ST.accent==='auto'?'act':''}" data-c="auto"><span>Авто</span></div>`+ACCS.map(c=>`<div class="ac ${ST.accent===c?'act':''}" data-c="${c}" style="background:${c}"></div>`).join('')+`<label style="margin:0;display:flex;align-items:center;gap:6px;color:var(--mut)">свой <input type="color" id="accCustom" value="${ST.accent!=='auto'?ST.accent:'#37e6c8'}" style="width:38px;height:34px;padding:0;border:0;background:none"></label>`;
  $('#acG').querySelectorAll('.ac').forEach(e=>e.onclick=()=>{ST.accent=e.dataset.c;saveST();applyST();drawLook()});
  $('#accCustom').oninput=e=>{ST.accent=e.target.value;saveST();applyST();$('#acG').querySelectorAll('.ac').forEach(x=>x.classList.remove('act'))};
}
function bindSet(){
  if(!bindSet.d){bindSet.d=1;bindAnim()}
  document.querySelectorAll('[data-st]').forEach(el=>{
    const k=el.dataset.st;
    if(el.type==='checkbox'){el.checked=!!ST[k];el.onchange=()=>{ST[k]=el.checked;saveST();applyST()}}
    else{el.value=String(ST[k]);el.onchange=()=>{ST[k]=el.value;saveST();applyST()}}
  });
  $('#navChk').innerHTML=NAVS.map(([k,n])=>`<label><input type="checkbox" data-nav="${k}" ${ST.hide.includes(k)?'':'checked'}> ${n}</label>`).join('');
  $('#navChk').querySelectorAll('input').forEach(i=>i.onchange=()=>{const on=[...$('#navChk').querySelectorAll('input')].filter(x=>x.checked).length;
    if(!on){i.checked=true;toast('Должен остаться хотя бы один раздел');return}
    ST.hide=[...$('#navChk').querySelectorAll('input')].filter(x=>!x.checked).map(x=>x.dataset.nav);saveST();applyST();if(ST.hide.includes(VIEW)){const f=NAVS.find(n=>!ST.hide.includes(n[0]));setView(f[0])}});
}
/* ---------- обновления: панель «есть новая версия» и окно «Что нового» ---------- */
function updBar(){if($('#updbar'))return;const b=document.createElement('div');b.id='updbar';b.className='updbar';b.setAttribute('role','status');
  b.innerHTML='<span class="ub-i">✨</span><span class="ub-t">Вышла новая версия ЛЕКС</span><button class="ub-b" type="button">Обновить</button><button class="ub-x" type="button" aria-label="Закрыть">×</button>';
  document.body.appendChild(b);requestAnimationFrame(()=>b.classList.add('show'));
  b.querySelector('.ub-b').onclick=()=>{b.classList.remove('show');(window.__lexReload||(()=>location.reload()))()};
  b.querySelector('.ub-x').onclick=()=>{b.classList.remove('show');setTimeout(()=>b.remove(),400)}}
function whatsNew(){
  let seen=null;try{seen=LS.get('ao_seenver',null)}catch(e){}
  if(seen===VERSION)return;
  const put=()=>{try{LS.set('ao_seenver',VERSION)}catch(e){}};
  const old=!__FIRST;
  if(!seen&&!old){put();return} /* самый первый визит — показывать нечего */
  let list=[];for(const c of CHANGELOG){if(c.v===seen)break;list.push(c)}
  if(!list.length)list=[CHANGELOG[0]];list=list.slice(0,3);
  const cur=list[0];
  const items=list.flatMap(c=>c.i.map(x=>({v:c.v,x}))).slice(0,5);
  const cf=Array.from({length:22},(_,k)=>{const a=(k/22)*360+(k%3)*9,d=90+(k*37%110),c=['var(--acc)','var(--acc2)','var(--yel)','var(--pur)','var(--grn)'][k%5];
    return `<i style="--a:${a.toFixed(0)}deg;--d:${d}px;--c:${c};--t:${(k*23%240)}ms;--s:${(5+k%4*2)}px"></i>`}).join('');
  const m=document.createElement('div');m.className='wn';m.setAttribute('role','dialog');m.setAttribute('aria-modal','true');m.setAttribute('aria-label','Что нового');
  m.innerHTML=`<div class="wn-bd"></div><div class="wn-card"><div class="wn-glow"></div><div class="wn-conf" aria-hidden="true">${cf}</div>
    <div class="wn-hd"><div class="wn-ic">🚀</div><div class="wn-sub">Обновление</div><h2>Что нового в ЛЕКС</h2><div class="wn-ver"><span>v${esc(cur.v)}</span><em>${esc(cur.d)}</em></div></div>
    <ul class="wn-ls">${items.map((o,k)=>`<li style="--k:${k}"><b></b><span>${esc(o.x)}${o.v!==cur.v?` <small>v${esc(o.v)}</small>`:''}</span></li>`).join('')}</ul>
    <div class="wn-ft"><button class="wn-ok" type="button">Отлично, поехали</button></div></div>`;
  const close=()=>{put();m.classList.add('out');setTimeout(()=>{m.remove();document.removeEventListener('keydown',kd)},320)};
  const kd=e=>{if(e.key==='Escape'||e.key==='Enter')close()};
  document.body.appendChild(m);document.addEventListener('keydown',kd);
  m.querySelector('.wn-ok').onclick=close;m.querySelector('.wn-bd').onclick=close;
  setTimeout(()=>{try{m.querySelector('.wn-ok').focus({preventScroll:true})}catch(e){}},500);
  put(); /* помечаем сразу: даже если вкладку закроют, окно не повторится */
}
function drawAbout(){
  const nq=Object.values(QZ).reduce((a,t)=>a+Object.values(t).reduce((b,l)=>b+l.length,0),0);
  $('#aboutStat').textContent=`Сборка от ${BUILD}. Статей и разделов в базе: ${DATA.db.length}, документов: ${LAWSET.length}, ситуаций и методичек: ${SCEN.length}, вопросов в тестах: ${nq}.`;
  $('#chlog').innerHTML=CHANGELOG.map(c=>`<b>v${esc(c.v)} · ${esc(c.d)}</b><ul>${c.i.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`).join('');
}
const CTXP={econ:{k:8,ch:2000,cap:20000},normal:{k:16,ch:3000,cap:50000},big:{k:30,ch:4000,cap:100000},max:{k:50,ch:5000,cap:180000}};
const ctxOf=c=>CTXP[c.ctx]||CTXP.normal;
const KEEP=['ao_set','ao_fav','ao_recent','ao_chats','ao_chat_cur','ao_quiz','ao_docs','ao_lastview','ao_shift','ao_teach','ao_qstat','ao_qerr'];
$('#tabs2').onclick=e=>{const b=e.target.closest('button');if(!b)return;document.querySelectorAll('#tabs2 button').forEach(x=>x.classList.toggle('act',x===b));document.querySelectorAll('.pn').forEach(p=>p.classList.toggle('act',p.id==='p_'+b.dataset.p))};
$('#bExp').onclick=()=>{const o={app:'lex',ver:VERSION,ts:Date.now(),data:{}};KEEP.forEach(k=>{const v=LS.get(k,undefined);if(v!==undefined)o.data[k]=v});
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(o)],{type:'application/json'}));a.download='Лекс-копия-'+new Date().toISOString().slice(0,10)+'.json';a.click();toast('Копия сохранена')};
$('#bImp').onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{const o=JSON.parse(r.result);if(o.app!=='lex')throw 0;KEEP.forEach(k=>{if(o.data[k]!==undefined)LS.set(k,o.data[k])});toast('Загружено, перезагружаю…');setTimeout(()=>location.reload(),700)}catch(x){toast('Это не копия Лекса')}};r.readAsText(f)};
document.querySelectorAll('[data-clr]').forEach(b=>b.onclick=()=>{if(confirm('Очистить: '+b.textContent+'?')){LS.set(b.dataset.clr,b.dataset.clr==='ao_quiz'?{}:[]);if(b.dataset.clr==='ao_chats')LS.set('ao_chat_cur',null);toast('Очищено');showHome()}});
$('#bResetLook').onclick=()=>{if(confirm('Сбросить оформление и поведение?')){ST=Object.assign({},ST_DEF);saveST();applyST();drawLook();bindSet()}};
$('#bResetAll').onclick=()=>{if(confirm('Стереть ВСЁ: настройки, чаты, избранное, документы, результаты и ключ ИИ?')){KEEP.concat(['ao_cfg']).forEach(k=>{try{localStorage.removeItem(k)}catch(e){}});location.reload()}};
$('#temp').oninput=e=>{$('#tempV').textContent=e.target.value};
applyST();

build();aiStatus();{const sv0=ST.start==='last'?LS.get('ao_lastview','laws'):ST.start;const sv=(ST.hide.includes(sv0)||!VIEWS[sv0])?'laws':sv0;setView(sv,sv==='laws');if(sv==='laws')showHome()}drawLook();bindSet();drawAbout();
const h0=decodeURIComponent((location.hash||'').slice(1));if(h0){$('#q').value=h0;go()}

try{if((navigator.hardwareConcurrency||4)<=2||(navigator.deviceMemory||4)<=2)document.body.classList.add('lite')}catch(e){}
setTimeout(()=>{try{whatsNew()}catch(e){}},700);
if(ST.afs&&!matchMedia('(pointer:coarse)').matches)setTimeout(()=>{const q=$('#q');if(q&&VIEW==='laws')q.focus()},80);
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)){const had=!!navigator.serviceWorker.controller;let reloading=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&!reloading)updBar()});
  window.addEventListener('load',()=>{navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
    /* не ждём, пока браузер вспомнит про обновление: проверяем при входе, при возврате на вкладку и раз в 20 минут */
    const chk=()=>reg.update().catch(()=>{});chk();setInterval(chk,20*60*1000);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)chk()});
    window.addEventListener('online',chk);
    window.__lexReload=()=>{reloading=true;const go=()=>location.reload();if(reg.waiting)reg.waiting.postMessage('skip');setTimeout(go,60)};
  }).catch(()=>{});
  /* полные картинки-подсказки подгружаем в кэш в простое, чтобы они открывались офлайн */
  const idle=window.requestIdleCallback||(f=>setTimeout(f,4000));const sd=navigator.connection&&navigator.connection.saveData;
  if(!sd)idle(()=>setTimeout(()=>{Object.values(IMGS).forEach(u=>fetch(u).catch(()=>{}))},3000))})}
