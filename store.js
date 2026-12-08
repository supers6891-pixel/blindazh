// Сховище: Firebase (справжні спільні кімнати) або localStorage (пробний режим).
async function createStore(){
 if(FIREBASE_CONFIG){
  const v='https://www.gstatic.com/firebasejs/10.12.2/';
  const [A,Au,D]=await Promise.all([import(v+'firebase-app.js'),import(v+'firebase-auth.js'),import(v+'firebase-database.js')]);
  const app=A.initializeApp(FIREBASE_CONFIG), auth=Au.getAuth(app), db=D.getDatabase(app);
  await auth.authStateReady();
  if(!auth.currentUser) await Au.signInAnonymously(auth);
  const r=p=>D.ref(db,p);
  return {
   demo:false, uid:auth.currentUser.uid,
   get:async p=>(await D.get(r(p))).val(),
   set:(p,val)=>D.set(r(p),val),
   watch:(p,cb)=>D.onValue(r(p),s=>cb(s.val()),e=>cb(null,e))
  };
 }
 // пробний режим; ?p=2 в адресі = другий «гравець» в іншій вкладці
 const who=new URLSearchParams(location.search).get('p')||'1';
 const KEY='okop-demo-db', subs=[];
 const read=()=>JSON.parse(localStorage.getItem(KEY)||'{}');
 const at=(o,p)=>p.split('/').reduce((a,k)=>a==null?null:a[k]??null,o);
 const fire=()=>subs.forEach(s=>s.cb(at(read(),s.p)));
 addEventListener('storage',e=>{if(e.key===KEY)fire()});
 return {
  demo:true, uid:'demo'+who,
  get:async p=>at(read(),p),
  set:async(p,val)=>{const db=read(),ks=p.split('/'),last=ks.pop();let o=db;
   for(const k of ks)o=o[k]??=(val===null?{}:{});
   if(val===null)delete o[last];else o[last]=val;
   localStorage.setItem(KEY,JSON.stringify(db));fire()},
  watch:(p,cb)=>{const s={p,cb};subs.push(s);cb(at(read(),p));return()=>subs.splice(subs.indexOf(s),1)}
 };
}
