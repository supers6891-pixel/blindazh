const $=s=>document.querySelector(s), app=$('#app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const THEMES={blindazh:['🪵','Бліндаж'],okop:['⛏️','Окоп'],kuhnia:['🍲','Польова кухня'],
 medpunkt:['🩺','Медпункт'],shtab:['🗺️','Штаб'],laznia:['🧖','Польова лазня']};
const TASKS=buildTasks(typeof MY_TASKS!=='undefined'?MY_TASKS:[]);
const BYID=new Map(TASKS.map(t=>[t.id,t]));
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};

let store, code=null, meta=null, players={}, claims={}, me=null, card=null, tab='card', unsubs=[], busy=false, recent=[];
const K=n=>`okop-${n}-${store.uid}`;
const rankOf=n=>RANKS.reduce((a,r,i)=>n>=r[0]?i:a,0);
const P=()=>`rooms/${code}`;

function toast(t){const d=document.createElement('div');d.className='toast';d.textContent=t;$('#toasts').append(d);setTimeout(()=>d.remove(),4000)}
function theme(t){t=THEMES[t]?t:'blindazh';if(document.body.dataset.scene===t)return;
 document.body.dataset.theme=document.body.dataset.scene=t;$('#scene').innerHTML=SC(t)}
let shown=null, finishing=false;
const BACK=`<svg viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="200" height="300" fill="#47522a"/>${Array.from({length:26},(_,i)=>`<ellipse cx="${i*83%200}" cy="${i*61%300}" rx="${26+i%4*7}" ry="${14+i%3*6}" transform="rotate(${i*37%180} ${i*83%200} ${i*61%300})" fill="${['#6b6b38','#2f3a1c','#7d6a3f'][i%3]}"/>`).join('')}<rect x="10" y="10" width="180" height="280" rx="12" fill="none" stroke="#e8b923" stroke-width="3" stroke-dasharray="8 5"/><circle cx="100" cy="122" r="52" fill="#232a14" stroke="#e8b923" stroke-width="5"/><g fill="none" stroke="#e8b923" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><path d="M72 112l28-20 28 20M72 134l28-20 28 20M72 156l28-20 28 20"/></g></svg>`;

// ---------- старт ----------
function home(){
 theme('blindazh');
 const last=load(K('rooms'),[]), name=load(K('name'),'');
 const invite=new URLSearchParams(location.search).get('room')||'';
 app.innerHTML=`
 <header class="hero"><div class="logo">🃏</div><h1>Бліндажні картки</h1><p>Служба службою, а чайник сам себе не оспіває</p></header>
 ${store.demo?'<p class="note">Пробний режим: кімнати живуть лише на цьому пристрої. Щоб грати з різних телефонів, підключіть Firebase (README).</p>':''}
 <section class="panel"><label for="name">Твій позивний</label><input id="name" maxlength="20" value="${esc(name)}" placeholder="Наприклад, Борщ"></section>
 <section class="panel"><h2>Зайти в кімнату</h2><div class="row"><input id="code" maxlength="6" placeholder="Код кімнати" value="${esc(invite)}" autocapitalize="characters"><button id="join">Зайти</button></div>
 ${last.length?`<div class="chips">${last.map(r=>`<button class="chip" data-room="${esc(r.code)}">${THEMES[r.theme]?.[0]||'🪵'} ${esc(r.code)}</button>`).join('')}</div>`:''}</section>
 <section class="panel"><h2>Нова кімната</h2><div class="themes">${Object.entries(THEMES).map(([k,v],i)=>`<label class="th"><input type="radio" name="th" value="${k}" ${i?'':'checked'}><span>${SC(k)}<b>${v[1]}</b></span></label>`).join('')}</div>
 <label class="check"><input type="checkbox" id="confirm" checked> Виконання підтверджує побратим</label><button id="create" class="wide">Облаштувати кімнату</button></section>
 <p class="rules">Правила: грати лише у вільний час і там, де дозволено телефон. Жодних фото, геолокації, назв підрозділів і справжніх прізвищ. Будь-яку картку можна пропустити.</p>`;
 app.querySelectorAll('input[name=th]').forEach(i=>i.onchange=()=>theme(i.value));
 const getName=()=>{const n=$('#name').value.trim();if(!n){toast('Спершу впиши позивний');$('#name').focus();return null}save(K('name'),n);return n};
 const guard=f=>async()=>{if(busy)return;const n=getName();if(!n)return;busy=true;try{await f(n)}catch(e){console.error(e);toast('Нема зв’язку з кімнатою. Перевір інтернет.')}busy=false};
 $('#join').onclick=guard(n=>join($('#code').value.trim().toUpperCase(),n));
 app.querySelectorAll('[data-room]').forEach(b=>b.onclick=guard(n=>join(b.dataset.room,n)));
 $('#create').onclick=guard(async n=>{
  const abc='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const c=[...crypto.getRandomValues(new Uint8Array(6))].map(x=>abc[x%abc.length]).join('');
  await store.set(`rooms/${c}/meta`,{theme:app.querySelector('input[name=th]:checked').value,confirm:$('#confirm').checked,created:Date.now()});
  await join(c,n);
 });
}

async function join(c,name){
 if(!/^[A-Z0-9]{6}$/.test(c))return toast('Код складається з 6 символів');
 const m=await store.get(`rooms/${c}/meta`);
 if(!m)return toast('Такої кімнати немає');
 const all=await store.get(`rooms/${c}/players`)||{};
 let p=all[store.uid];
 if(!p){
  const lead=Math.max(0,...Object.values(all).map(x=>x.count||0));
  p={name,count:0,points:0,hard:0,streak:0,best:0,skips:0,votes:0,target:lead,joined:Date.now()};
 }
 p.name=name;
 await store.set(`rooms/${c}/players/${store.uid}`,p);
 code=c;meta=m;me=p;players={...all,[store.uid]:p};claims={};tab='card';recent=[];
 card=BYID.get(load(K('card-'+c),''))||null;
 save(K('rooms'),[{code:c,theme:m.theme},...load(K('rooms'),[]).filter(r=>r.code!==c)].slice(0,4));
 save(K('last'),c);
 theme(m.theme);
 unsubs=[
  store.watch(P()+'/players',v=>{players=v||{};if(players[store.uid])me=players[store.uid];render()}),
  store.watch(P()+'/claims',v=>{claims=v||{};settle();render()})
 ];
}
function leave(){unsubs.forEach(u=>u());unsubs=[];code=null;save(K('last'),null);home()}

// ---------- картки ----------
function draw(){
 const done=me.done||{};
 let pool=TASKS.filter(t=>!done[t.id]&&!recent.includes(t.base));
 if(!pool.length)pool=TASKS;
 // спочатку обираємо дію, потім умову, щоб картки не повторювались поспіль
 const bases=[...new Set(pool.map(t=>t.base))], b=bases[Math.random()*bases.length|0];
 const vars=pool.filter(t=>t.base===b);
 card=vars[Math.random()*vars.length|0];
 recent=[b,...recent].slice(0,40);
 save(K('card-'+code),card.id);render();
}
async function updateMe(patch){
 const before=me, next={...me,...patch};
 me=next;players[store.uid]=next;
 await store.set(`${P()}/players/${store.uid}`,next);
 if(rankOf(next.count)>rankOf(before.count))toast(`Нове звання: ${RANKS[rankOf(next.count)][1]}!`);
 for(const [i,n,,f,need] of AWARDS)if(f(before)<need&&f(next)>=need)toast(`${i} Нагорода: ${n}`);
}
function credit(t){
 const cats={...me.cats};cats[t.cat]=(cats[t.cat]||0)+1;
 const streak=(me.streak||0)+1;
 return updateMe({count:me.count+1,points:me.points+t.pts,hard:me.hard+(t.diff===4?1:0),cats,streak,best:Math.max(streak,me.best||0),done:{...me.done,[t.id]:1}});
}
const others=()=>Object.keys(players).filter(u=>u!==store.uid);
async function complete(){
 const t=card;card=null;save(K('card-'+code),null);
 if(meta.confirm&&others().length){
  await store.set(`${P()}/claims/${store.uid}`,{task:t.id,at:Date.now()});
  toast('Чекаємо на свідка');
 }else await credit(t);
 render();
}
let settling=false;
async function settle(){
 const c=claims[store.uid];if(!c||settling)return;
 const v=Object.entries(c.vote||{}).find(([u])=>u!==store.uid);if(!v)return;
 settling=true;
 const t=BYID.get(c.task);
 await store.set(`${P()}/claims/${store.uid}`,null);delete claims[store.uid];
 if(v[1]&&t){toast(`Зараховано: +${t.pts}`);await credit(t)}
 else{toast('Свідок не повірив. Спробуй ще раз!');card=t;save(K('card-'+code),t?.id)}
 settling=false;render();
}
async function vote(uid,ok){
 delete claims[uid]?.task;
 try{await store.set(`${P()}/claims/${uid}/vote/${store.uid}`,ok)}catch{return render()} // хтось уже оцінив
 await updateMe({votes:(me.votes||0)+1});render();
}

// ---------- екран кімнати ----------
function cardView(){
 const mine=claims[store.uid];
 if(mine){const t=BYID.get(mine.task);return `<div class="panel center"><div class="big">⏳</div><h2>Чекаємо на свідка</h2><p class="pre">${esc(t?.text)}</p><button id="solo" class="ghost">Скасувати заявку</button></div>`}
 if(!card){shown=null;return `<div class="table"><button class="deck" id="draw" aria-label="Тягнути картку"><i></i><i></i><i></i><span class="face back">${BACK}<b>Тягнути картку</b></span></button></div>`}
 const c=CATS[card.cat], fresh=shown!==card.id;shown=card.id;
 return `<div class="stage3d"><div class="tilt"><article class="card s-${c.s} d${card.diff} ${fresh?'enter':''}">
  <div class="face front">
   <div class="ctop"><span>${c.i} ${c.n}</span><span class="pts">+${card.pts}</span></div>
   <div class="art">${ART(card.cat)}</div>
   <p class="task ${card.text.length>110?'long':''}">${esc(card.text)}</p>
   <div class="cbot"><span class="stars">${'★'.repeat(card.diff)}${'☆'.repeat(4-card.diff)}</span> ${['Легко','Середньо','Складно','Легендарно'][card.diff-1]}</div>
   <div class="shine"></div>
  </div>
  <div class="face back">${BACK}</div>
 </article></div></div>
  <div class="row"><button id="done" class="grow">Виконано</button><button id="skip" class="ghost">Пропустити</button></div>`;
}
// нахил картки за пальцем або мишею
function tiltable(){
 const st=$('.stage3d');if(!st)return;const t=st.querySelector('.tilt');
 const move=e=>{const r=st.getBoundingClientRect(),x=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y=Math.max(0,Math.min(1,(e.clientY-r.top)/r.height));
  t.classList.add('held');t.style.setProperty('--rx',((.5-y)*22).toFixed(1)+'deg');t.style.setProperty('--ry',((x-.5)*28).toFixed(1)+'deg');t.style.setProperty('--mx',(x*100).toFixed(0)+'%')};
 const stop=()=>{t.classList.remove('held');['--rx','--ry','--mx'].forEach(p=>t.style.removeProperty(p))};
 st.onpointerdown=st.onpointermove=move;st.onpointerup=st.onpointerleave=st.onpointercancel=stop;
}
function stamp(){const d=document.createElement('div');d.className='stamp';d.textContent='ВИКОНАНО!';document.body.append(d);setTimeout(()=>d.remove(),1100)}
function render(){
 if(!code||!me)return;
 const r=rankOf(me.count), nx=RANKS[r+1];
 const wait=Object.entries(claims).filter(([u,c])=>u!==store.uid&&c.task&&!(c.vote||{})[store.uid]&&!Object.keys(c.vote||{}).some(v=>v!==u));
 const list=Object.entries(players).sort((a,b)=>b[1].count-a[1].count||b[1].points-a[1].points);
 const body=tab==='card'?cardView()
 :tab==='team'?`<ol class="team">${list.map(([u,p])=>{const k=rankOf(p.count);return `<li class="${u===store.uid?'me':''}"><span class="ic">${RANKS[k][2]}</span><div><b>${esc(p.name)}</b><small>${RANKS[k][1]}</small><small>${AWARDS.filter(a=>a[3](p)>=a[4]).map(a=>a[0]).join(' ')}</small></div><span class="num">${p.count} ✔<small>${p.points} бал.</small></span></li>`}).join('')}</ol>`
 :tab==='awards'?`<h2>Нагороди Республіки Бліндаж</h2><ul class="awards">${AWARDS.map(([i,n,d,f,need])=>{const v=Math.min(f(me),need);return `<li class="${v>=need?'got':''}"><span class="ic">${i}</span><div><b>${n}</b><small>${d}: ${v}/${need}</small></div></li>`}).join('')}</ul>`
 :`<h2>Драбина звань</h2><ul class="awards">${RANKS.map(([n,t,i],k)=>`<li class="${k<=r?'got':''}"><span class="ic">${i}</span><div><b>${t}</b><small>від ${n} завдань</small></div></li>`).join('')}</ul>`;
 const y=scrollY;
 app.innerHTML=`
 <header class="bar"><button id="back" class="ghost" aria-label="Вийти">←</button><div><b>${THEMES[meta.theme]?.[0]||''} ${THEMES[meta.theme]?.[1]||''}</b><small>Код ${code}</small></div><button id="peek" class="ghost" aria-label="Оглянути кімнату">👁</button><button id="share" class="ghost">Запросити</button></header>
 <section class="panel me-box"><span class="ic big">${RANKS[r][2]}</span><div><b>${esc(me.name)}</b><small>${RANKS[r][1]}</small>
  <progress max="${nx?nx[0]-RANKS[r][0]:1}" value="${nx?me.count-RANKS[r][0]:1}"></progress>
  <small>${nx?`Ще ${nx[0]-me.count} до звання «${nx[1]}»`:'Вище вже тільки дах бліндажа'}</small></div><span class="num">${me.points}<small>балів</small></span></section>
 ${wait.map(([u,c])=>`<section class="panel claim"><b>${esc(players[u]?.name)}</b> каже, що виконав:<p class="pre">${esc(BYID.get(c.task)?.text)}</p><div class="row"><button class="grow" data-ok="${esc(u)}">Бачив, зараховую</button><button class="ghost" data-no="${esc(u)}">Не вірю</button></div></section>`).join('')}
 <main>${body}</main>
 <nav>${[['card','🃏','Картки'],['team','🪖','Особовий склад'],['awards','🎖️','Нагороди'],['ranks','⭐','Звання']].map(([k,i,n])=>`<button data-tab="${k}" class="${tab===k?'on':''}"><span>${i}</span>${n}</button>`).join('')}</nav>`;
 scrollTo(0,y);
 $('#back').onclick=leave;
 $('#share').onclick=async()=>{const url=`${location.origin}${location.pathname}?room=${code}`;
  try{if(navigator.share)await navigator.share({title:'Бліндажні картки',text:`Заходь у кімнату ${code}`,url});else{await navigator.clipboard.writeText(url);toast('Посилання скопійовано')}}catch{}};
 app.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;render();scrollTo(0,0)});
 app.querySelectorAll('[data-ok]').forEach(b=>b.onclick=()=>{b.disabled=true;vote(b.dataset.ok,true)});
 app.querySelectorAll('[data-no]').forEach(b=>b.onclick=()=>{b.disabled=true;vote(b.dataset.no,false)});
 $('#draw')&&($('#draw').onclick=draw);
 $('#done')&&($('#done').onclick=()=>{if(finishing)return;finishing=true;stamp();$('.card').classList.add('leave');
  const room=code;setTimeout(async()=>{try{if(code===room&&card)await complete()}finally{finishing=false}},650)});
 tiltable();
 $('#peek').onclick=()=>{document.body.classList.add('peek');setTimeout(()=>addEventListener('click',()=>document.body.classList.remove('peek'),{once:true}),0)};
 $('#skip')&&($('#skip').onclick=async()=>{if(finishing)return;await updateMe({skips:(me.skips||0)+1,streak:0});draw()});
 $('#solo')&&($('#solo').onclick=async()=>{card=BYID.get(claims[store.uid].task);delete claims[store.uid];await store.set(`${P()}/claims/${store.uid}`,null);render()});
}

(async()=>{
 try{store=await createStore()}
 catch(e){console.error(e);app.innerHTML='<p class="note">Не вдалося підключитися. Перевір інтернет і налаштування Firebase, потім онови сторінку.</p>';return}
 home();
 const last=load(K('last'),null), name=load(K('name'),''), inv=new URLSearchParams(location.search).get('room');
 if(last&&name&&(!inv||inv===last))join(last,name).catch(()=>{});
 if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
