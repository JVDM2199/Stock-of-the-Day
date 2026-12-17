/* Optional accounts and leaderboard (Firebase). The game works without this file.
   It stays invisible until the database answers, so a missing setup never breaks the page. */
const SDK='https://www.gstatic.com/firebasejs/13.5.1/';
/* These values are public by design; firestore.rules is what protects the data. */
const CFG={apiKey:'AIzaSyDytkBL9bMFauS9D4ulj-etjduHm97cv4c',authDomain:'stock-of-the-day-78dad.firebaseapp.com',projectId:'stock-of-the-day-78dad',storageBucket:'stock-of-the-day-78dad.firebasestorage.app',messagingSenderId:'645916041950',appId:'1:645916041950:web:d39d5a7901a726ee43584f'};
const [A,Au,F]=await Promise.all(['app','auth','firestore-lite'].map(m=>import(SDK+'firebase-'+m+'.js')));
const app=A.initializeApp(CFG),auth=Au.getAuth(app),db=F.getFirestore(app);
/*TEST_HOOK*/

/* ---------- small helpers ---------- */
const KEY='sotd_acct',day=DAILY.id;
let M={};try{M=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}
const saveM=()=>{try{localStorage.setItem(KEY,JSON.stringify(M))}catch(e){}};
const monday=s=>{const d=new Date(s+'T12:00:00');d.setDate(d.getDate()-(d.getDay()+6)%7);return iso(d)};
const week=monday(day);
const stable=v=>JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(q=>[q,x[q]])):x);
const snap=()=>JSON.stringify(store);
const GAME0={streak:0,last:'',answered:{},badges:{},preds:{},reads:{},lingo:{},perfect:{},correct:0,pc:0,pt:0,chartWins:0,chartDay:{},games:{},bulls:0};
const NAME=/^[A-Za-z0-9][A-Za-z0-9 _-]{1,14}[A-Za-z0-9]$/;
const BAD=/(fuck|shit|cunt|nigg|fagg|bitch|whore|slut|rape|nazi|hitler|retard|penis|vagina|dick|cock|porn|kike|spic)/;
const badName=n=>BAD.test(n.toLowerCase().replace(/[013457]/g,c=>({0:'o',1:'i',3:'e',4:'a',5:'s',7:'t'}[c])).replace(/[^a-z]/g,''));
const randName=()=>['Bull','Bear','Ticker','Candle','Dividend','Trader'][Math.floor(Math.random()*6)]+' '+(1000+Math.floor(Math.random()*9000));
const D=(...p)=>F.doc(db,...p);
let U=null,live=false,known=false;

/* ---------- progress: put saved data on the page, and combine two copies ---------- */
function adopt(o){if(stable(o)===stable(store))return;
Object.keys(store).forEach(k=>delete store[k]);Object.assign(store,o);
Object.keys(G).forEach(k=>delete G[k]);Object.assign(G,JSON.parse(JSON.stringify(GAME0)),o.game||{});store.game=G;
try{localStorage.setItem('sotd',snap())}catch(e){}
if(FB&&!gst().r[FB.i])FB=null;
resolveAll();hud();badges();render();pastCard();lingo();gameView();scoreCard();tmView();tileView()}
/* r = saved in the account, l = on this device. guest = first time this device joins the account */
function merge(r,l,guest){const a=r.game||{},b=l.game||{},g={...b,...a};
['answered','badges','reads','lingo','perfect','tm'].forEach(k=>g[k]={...b[k],...a[k]});
const pick=(k,w)=>{const x=a[k]||{},y=b[k]||{},o={...y,...x};Object.keys(y).forEach(i=>{if(x[i]&&w(y[i])>w(x[i]))o[i]=y[i]});g[k]=o};
pick('preds',p=>p.done?1:0);pick('games',s=>(s.done?100:0)+(s.r||[]).length);pick('tl',s=>(s.st?100:0)+(s.f||[]).length);pick('chartDay',n=>n);
['correct','pc','pt','chartWins','bulls'].forEach(k=>g[k]=Math.max(a[k]||0,b[k]||0));
const [n,o]=(a.last||'')>=(b.last||'')?[a,b]:[b,a];g.last=n.last||'';
g.streak=n.last&&n.last===o.last?Math.max(n.streak||0,o.streak||0):n.last&&o.last&&o.last>=pwOf(n.last)?Math.max(n.streak||0,(o.streak||0)+1):(n.streak||0);
const x=a.bank,y=b.bank;if(x&&y)g.bank=guest?x:(y.claim>x.claim||(y.claim===x.claim&&y.log.length>x.log.length))?y:x;
return {...l,...r,game:g}}

let busy2=false,again=false,timer=0,lastSync=0,failed=false;
const later=ms=>{clearTimeout(timer);timer=setTimeout(sync,ms)};
async function sync(){if(!U||!live)return false;if(busy2){again=true;return false}busy2=true;clearTimeout(timer);
const uid=U.uid,before=snap(),mine=M.uid===uid,guest=!M.uid;let ok=false;
try{const out=await F.runTransaction(db,async tx=>{const s=await tx.get(D('users',uid)),rd=s.exists()?s.data():null,here=JSON.parse(before);
const there=rd?JSON.parse(rd.data):null;let o;
if(mine)o=!rd||rd.rev===M.rev?here:M.dirty?merge(there,here,false):there;
else o=guest?(there?merge(there,here,true):here):(there||{});
const name=M.name&&(mine||guest)?M.name:rd?rd.name:randName();
if(rd&&stable(o)===stable(there)&&name===rd.name)return{o,rev:rd.rev,name,fresh:false};
const rev=(rd?rd.rev:0)+1;tx.set(D('users',uid),{data:JSON.stringify(o),name,rev,at:F.serverTimestamp()});return{o,rev,name,fresh:!rd}});
if(U&&U.uid===uid){const now=snap(),moved=now!==before;
adopt(moved&&(mine||guest)?merge(out.o,JSON.parse(now),false):out.o);
M={...(mine?M:{}),uid,rev:out.rev,name:out.name,dirty:moved};saveM();if(moved)again=true;ok=true;failed=false;lastSync=Date.now();
if(out.fresh)openAcct(true)}}
catch(e){failed=true;console.warn('sync',e&&e.code)}
busy2=false;paint();if(again){again=false;later(ok?3000:15000)}
if(ok){await submit();await claimGuest()}return ok}
/* called by save() in index.html after every change */
window.onSotdSave=()=>{if(M.uid){M.dirty=true;saveM()}if(U&&live)later(G.games[gid]&&G.games[gid].done&&M.sub!==day?300:4000);else if(live&&known&&myScore()!==null&&!boardGuest){boardGuest=true;postGuest().then(board)}};
document.addEventListener('visibilitychange',()=>{if(!U)return;if(document.hidden){if(M.dirty)sync()}else if(Date.now()-lastSync>60000)sync()});

/* ---------- leaderboard ---------- */
let tab='day',cache={},boardGuest=false,submitting=false;
const myScore=()=>{const g=G.games[gid];return g&&g.done?Math.max(0,Math.min(500,Math.round(g.tot/g.mx*500))):null};
async function submit(){const score=myScore();if(!U||score===null||M.sub===day||submitting)return;submitting=true;const uid=U.uid;
try{await F.runTransaction(db,async tx=>{const rp=D('players',uid),rw=D('weeks',week,'scores',uid),rd=D('days',day,'scores',uid);
const [p,w,d]=await Promise.all([tx.get(rp),tx.get(rw),tx.get(rd)]);if(d.exists()||(p.exists()&&p.data().last>=day))return;
const add=s=>({name:M.name,score:(s.exists()?s.data().score:0)+score,games:(s.exists()?s.data().games:0)+1,last:day});
tx.set(rd,{name:M.name,score,at:F.serverTimestamp()});tx.set(rw,add(w));tx.set(rp,add(p))});
M.sub=day;saveM();cache={};toast('Score posted to the leaderboard')}
catch(e){console.warn('score',e&&e.code)}submitting=false;board()}
/* Guests count in the day's ranking without a name or account: one anonymous score per browser per day.
   The document id is the hash of a secret kept in this browser, so only this browser can withdraw it. */
const GK='sotd_guest',guests=()=>F.collection(db,'days',day,'guests');
const readGuest=()=>{try{const g=JSON.parse(localStorage.getItem(GK)||'null');return g&&g.day===day?g:null}catch(e){return null}};
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
let posting=false;
async function postGuest(){const score=myScore();if(U||!live||!known||score===null||posting||readGuest()||M.sub===day)return;posting=true;
try{const key=hex(crypto.getRandomValues(new Uint8Array(24))),id=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key)));
await F.setDoc(F.doc(guests(),id),{score,at:F.serverTimestamp()});try{localStorage.setItem(GK,JSON.stringify({day,id,key}))}catch(e){}cache={}}
catch(e){console.warn('guest score',e&&e.code)}posting=false}
/* signing in replaces the anonymous score with the named one, so nobody is counted twice */
async function claimGuest(){const g=readGuest();if(!g||!U||M.sub!==day)return;
try{await F.setDoc(F.doc(guests(),g.id),{score:-1,key:g.key,at:F.serverTimestamp()});localStorage.removeItem(GK);cache={};board()}catch(e){console.warn('guest claim',e&&e.code)}}
/* mystery stock: every finished game adds one anonymous score, so the result can show a percentile.
   The "counted" mark (p) lives in the saved progress, so a second device does not add another. */
const tiles=()=>F.collection(db,'days',TILES.id,'tiles');
let tReady=false,tBusy=false,tRes=null;
const ord=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th');
async function tilePct(){const st=tOn()&&tSt();if(!live||!tReady||!st||!st.st)return;const k=tKey()+st.s;
if(tRes&&tRes.k===k&&Date.now()-tRes.t<60000){drawPct();return}if(tBusy)return;tBusy=true;
try{if(!st.p){const id=hex(crypto.getRandomValues(new Uint8Array(16)));await F.setDoc(F.doc(tiles(),id),{score:st.s,at:F.serverTimestamp()});const now=tSt();if(now.st){now.p=1;save()}}
const c=async(...q)=>(await F.getCount(F.query(tiles(),...q))).data().count,[n,hi,lo]=await Promise.all([c(),c(F.where('score','>',st.s)),c(F.where('score','<',st.s))]);tRes={k,t:Date.now(),n,hi,lo,won:st.st==='won'};drawPct()}
catch(e){console.warn('tile score',e&&e.code)}tBusy=false}
/* percentile rank: everyone you beat, plus half of those you tied */
function drawPct(){const el=$('#tpct'),r=tRes;if(!el||!r)return;tShareP(r);const others=r.n-1,ppl=r.n.toLocaleString('en-US')+' players';
if(!r.won){el.innerHTML=others>0?`<b>${r.hi} of ${ppl}</b> solved it today`:'You are the first player to finish today.';return}
if(others<1){el.innerHTML='<b>First player to finish today!</b><div class="note">Check back later to see how your score holds up.</div>';return}
const p=Math.max(1,Math.min(99,Math.round(100*(r.lo+(others-r.hi-r.lo)/2)/others)));
el.innerHTML=r.hi===0?`<b>${others-r.lo>0?'Tied for the top score today':'Top score today!'}</b> <span class="note">out of ${ppl}</span><div class="trk"><span style="width:100%"></span></div>`:`<b>${ord(p)} percentile</b> today <span class="note">out of ${ppl}</span><div class="trk"><span style="width:${p}%"></span></div>`}
function tShareP(r){const others=r.n-1;let t='';if(r.won&&others>0){const p=Math.max(1,Math.min(99,Math.round(100*(r.lo+(others-r.hi-r.lo)/2)/others)));t=r.hi===0?'Top score today!':`${ord(p)} percentile today`}
window.sotdTilePct=t;const sh=$('#tsharetxt'),st=tSt();if(sh&&window.tShare)sh.textContent=tShare(st)}
window.onTileDone=()=>{tilePct()};
const TABS={day:['Today',()=>F.collection(db,'days',day,'scores')],week:['This week',()=>F.collection(db,'weeks',week,'scores')],all:['All time',()=>F.collection(db,'players')]};
async function load(t){const c=cache[t];if(c&&Date.now()-c.t<60000)return c;const col=TABS[t][1](),cnt=async(...q)=>(await F.getCount(F.query(col,...q))).data().count;
const gq=t==='day',gcnt=async(...q)=>gq?(await F.getCount(F.query(guests(),...q))).data().count:0;let gn=0;try{gn=await gcnt(F.where('score','>=',0))}catch(e){gn=null}
const [top,n,me]=await Promise.all([F.getDocs(F.query(col,F.orderBy('score','desc'),F.limit(10))),cnt(),U?F.getDoc(F.doc(col,U.uid)):null]);
const r={t:Date.now(),n:n+(gn||0),named:n,top:top.docs.map(d=>({id:d.id,...d.data()})),me:me&&me.exists()?me.data():null};
const s=r.me?r.me.score:t==='day'&&!U?myScore():null;
const inG=!r.me&&gn&&!!readGuest();if(s!==null&&(r.me||r.n)){const z=Promise.resolve(0),[hi,lo,gh,gl]=await Promise.all([cnt(F.where('score','>',s)),cnt(F.where('score','<',s)),gn?gcnt(F.where('score','>',s)):z,gn?gcnt(F.where('score','>=',0),F.where('score','<',s)):z]);
const others=r.n-(r.me||inG?1:0);r.mine={s,in:!!(r.me||inG),rank:hi+gh+1,row:hi+1,beat:Math.round(100*(lo+gl)/Math.max(1,others)),solo:others===0}}
return cache[t]=r}
const medal=i=>['\u{1F947}','\u{1F948}','\u{1F949}'][i-1]||i+'.';
async function board(){const el=$('#board');if(!el||!live)return;const t=tab;
const head=`<h2>Leaderboard</h2><div class="lbt" role="tablist">${Object.entries(TABS).map(([k,v])=>`<button class="rng" role="tab" data-lb="${k}" aria-selected="${k===t}" aria-pressed="${k===t}">${v[0]}</button>`).join('')}</div>`;
const draw=h=>{el.innerHTML=`<div class="card">${head}${h}</div>`;el.querySelectorAll('[data-lb]').forEach(b=>b.onclick=()=>{tab=b.dataset.lb;board()});const s=el.querySelector('[data-in]');if(s)s.onclick=()=>openAcct()};
if(!cache[t])draw('<div class="note" style="margin-top:12px">Loading scores...</div>');
let r;try{r=await load(t)}catch(e){if(t===tab)draw('<div class="note" style="margin-top:12px">Could not load scores right now. Tap a tab to try again.</div>');return}
if(t==='day'&&r.mine&&r.mine.in&&!r.mine.solo&&window.sotdTrivPct!==r.mine.beat){window.sotdTrivPct=r.mine.beat;const sh=document.getElementById('sharetxt');if(sh&&window.gameView)gameView()}
if(t==='day'&&r.n){window.sotdTickX=[`PLAYERS TODAY <b>${r.n}</b>`];if(window.tick)tick()}
if(t!==tab)return;const m=r.mine,when={day:'today',week:'this week',all:'overall'}[t],ppl=r.n===1?'1 player':r.n+' players';let rk=0,prev=null;
const row=(p,k,you)=>`<li class="${you?'me':''}"><span class="md">${medal(k)}</span><span class="nm">${esc(p.name)}${you?' <span class="chip">You</span>':''}</span><strong>${p.score.toLocaleString('en-US')}</strong>${t==='day'?'':`<span class="note gm">${p.games} game${p.games===1?'':'s'}</span>`}</li>`;
const rows=r.top.map((p,i)=>{if(p.score!==prev){rk=i+1;prev=p.score}return row(p,rk,U&&p.id===U.uid)}).join('');
const inTop=U&&r.top.some(p=>p.id===U.uid);
let h='';
if(m&&m.in)h+=`<div class="lbme">${m.solo?`You're the first ${t==='day'?'player':'one on the board'} ${when}!`:m.rank===1?`<b>You're #1</b> ${when}<br><span class="note">Out of ${ppl}</span>`:m.beat?`<b>You beat ${m.beat}%</b> of players ${when}<br><span class="note">#${m.rank} of ${ppl}</span>`:`<b>You're #${m.rank}</b> of ${ppl} ${when}`}</div>`;
else if(m)h+=`<div class="lbme"><b>Your ${m.s} would rank #${m.rank}</b> today<br><span class="note">${m.beat?`Better than ${m.beat}% of ${ppl}`:`Out of ${ppl} so far`}</span></div>`;
h+=rows?`<ul class="lb">${rows}${m&&r.me&&!inTop?'<li class="gap">...</li>'+row(r.me,m.row,true):''}</ul>`:`<div class="note" style="margin:12px 0">${r.n?'No signed-in players '+when+' yet. Be the first name up here!':`No scores ${t==='all'?'yet':when+' yet'}. Be the first!`}</div>`;
if(t==='day'&&r.n>r.named)h+=`<div class="note">${ppl} today, ${r.named} signed in. Rankings count everyone; the list shows signed-in players.</div>`;
if(!U)h+=`<div style="margin-top:12px"><button class="go" data-in>${myScore()!==null?'Sign in to put your name up':'Sign in to join'}</button></div>`;
else if(t==='day'&&!r.me&&myScore()===null)h+='<div class="note">Finish today\'s five questions and your score posts here.</div>';
draw(h)}

/* ---------- sign-in button and account window ---------- */
document.head.insertAdjacentHTML('beforeend',`<style>
#acct{margin-left:auto;flex:none}#acct .rng{max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lbt{display:flex;gap:8px;flex-wrap:wrap}
.lbme{margin:12px 0;padding:10px 12px;border:2px solid var(--good);background:color-mix(in srgb,var(--good) 12%,var(--card))}.lbme b{font-size:1.1rem}
.lb{list-style:none;padding:0;margin:12px 0 0}.lb li{display:flex;align-items:center;gap:10px;padding:8px 10px;border:2px solid var(--line);margin:6px 0}
.lb .md{flex:none;min-width:34px;font:700 1rem "IBM Plex Mono",monospace;color:var(--warn)}.lb .nm{flex:1;min-width:0;overflow-wrap:anywhere}.lb strong{font-family:"IBM Plex Mono",monospace}
.lb .me{border-color:var(--good);background:color-mix(in srgb,var(--good) 18%,var(--card));box-shadow:0 0 12px color-mix(in srgb,var(--good) 35%,transparent)}
.lb .gm{flex:none;min-width:62px;text-align:right}.lb .gap{border:0;padding:0;justify-content:center;color:var(--mute)}
#acctd{border:3px solid var(--acc);background:var(--card);color:var(--ink);max-width:420px;width:calc(100vw - 28px);padding:18px;box-shadow:6px 6px 0 var(--sh)}#acctd::backdrop{background:rgba(4,6,15,.78)}
#acctd .err{color:var(--bad);font-size:.85rem;min-height:1.3em;margin:6px 0}#acctd .go{width:100%}
#acctd .x{float:right}#acctd .danger{border-color:var(--bad);color:var(--bad)}
</style>`);
document.body.insertAdjacentHTML('beforeend','<dialog id="acctd" aria-label="Account"></dialog>');
const dlg=$('#acctd');
function paint(){const el=$('#acct');if(!el||!live)return;el.innerHTML=`<button class="rng" id="acb">${U?esc(M.name||'Account'):'Sign in'}</button>`;$('#acb').onclick=()=>openAcct();const s=$('#acsave');if(s)s.textContent=status()}
const status=()=>failed?'Could not save just now. It will try again, and your progress is still on this device.':M.dirty?'Saving...':'Progress saved to your account.';
const X='<button class="rng x" data-x aria-label="Close">\u2715</button>';
function openAcct(first){
if(!U)dlg.innerHTML=`${X}<h2>Save your progress</h2><p>Sign in to keep your streak, badges and scores on any device, and to join the leaderboard. What you've done here so far comes with you.</p><button class="go" id="gin">Continue with Google</button><div class="err" id="aerr" role="alert"></div><div class="note">Other players only ever see your nickname and scores, never your name or email. You can delete your account at any time.</div>`;
else dlg.innerHTML=`${X}<h2>${first===true?'Pick a nickname':'Your account'}</h2><label for="nick">Nickname shown on the leaderboard</label><input id="nick" type="text" maxlength="16" autocomplete="off" value="${esc(M.name||'')}"><div class="err" id="aerr" role="alert"></div><button class="go" id="nsave">Save nickname</button>${first===true?'':`<p class="note" id="acsave">${status()}</p><p class="note">Signed in as ${esc(U.email||'your Google account')}. Only you can see this.</p><div class="row"><button class="rng" id="aout">Sign out</button><button class="rng danger" id="adel">Delete my account</button></div>`}`;
if(!dlg.open)dlg.showModal();dlg.querySelector('[data-x]').onclick=()=>dlg.close();
const err=m=>{const e=$('#aerr');if(e)e.textContent=m};
const on=(s,f)=>{const b=dlg.querySelector(s);if(b)b.onclick=async()=>{b.disabled=true;err('');try{await f(b)}catch(e){err(why(e))}b.disabled=false}};
on('#gin',async()=>{await Au.signInWithPopup(auth,google());if(dlg.open&&!dlg.querySelector('#nick'))dlg.close()});
on('#nsave',async()=>{const n=$('#nick').value.trim().replace(/\s+/g,' ');if(!NAME.test(n)){err('Use 3 to 16 letters, numbers, spaces, - or _.');return}if(badName(n)){err('Please pick a different nickname.');return}
await rename(n);dlg.close();toast('Nickname saved')});
on('#aout',async()=>{if(!await flush()&&!confirm('Your latest progress could not be saved. Sign out anyway and lose it?'))return;await leave();dlg.close();toast('Signed out. Your progress is saved.')});
on('#adel',async b=>{if(b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='Tap again to delete forever';return}await wipe();dlg.close();toast('Account deleted')})}
const google=()=>{const p=new Au.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});return p};
function why(e){const c=e&&e.code||'';return /popup-closed|cancelled-popup|user-cancelled/.test(c)?'Sign-in was cancelled.':/popup-blocked/.test(c)?'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.':/operation-not-supported|web-storage/.test(c)?'This browser cannot sign in. Open the site in Safari or Chrome.':/network|unavailable/.test(c)?'No connection. Try again in a moment.':'That did not work. Please try again.'+(c?' ('+c+')':'')}
async function flush(){for(let i=0;i<20&&busy2;i++)await new Promise(r=>setTimeout(r,250));return M.dirty?sync():true}
async function rename(n){const uid=U.uid;await F.runTransaction(db,async tx=>{const u=D('users',uid),refs=[D('players',uid),D('days',day,'scores',uid),D('weeks',week,'scores',uid)];
const [me,...s]=await Promise.all([u,...refs].map(r=>tx.get(r)));if(me.exists())tx.update(u,{name:n,rev:me.data().rev,at:F.serverTimestamp()});s.forEach((d,i)=>{if(d.exists()&&d.data().name!==n)tx.update(refs[i],{name:n})})});M.name=n;saveM();cache={};paint();board()}
/* the device is cleared on sign-out so the next person on it starts fresh */
async function leave(){clearTimeout(timer);const keep=U;U=null;try{await Au.signOut(auth)}catch(e){U=keep;throw e}M={};try{localStorage.removeItem(KEY)}catch(e){}adopt({});cache={};boardGuest=false;paint();board()}
async function wipe(){const uid=U.uid;await Au.reauthenticateWithPopup(U,google());clearTimeout(timer);for(let i=0;i<20&&(busy2||submitting);i++)await new Promise(r=>setTimeout(r,250));clearTimeout(timer);
const days=[...new Set([day,...Object.keys(G.games).map(k=>k.slice(0,10))])],refs=[D('users',uid),D('players',uid)].concat(days.map(x=>D('days',x,'scores',uid)),[...new Set(days.map(monday))].map(x=>D('weeks',x,'scores',uid)));
live=false;try{for(let i=0;i<refs.length;i+=15){const b=F.writeBatch(db);refs.slice(i,i+15).forEach(r=>b.delete(r));await b.commit()}await Au.deleteUser(auth.currentUser)}finally{live=true}
await leave()}

/* ---------- start: show nothing unless the leaderboard can be read ---------- */
try{await F.getDocs(F.query(TABS.day[1](),F.limit(1)));live=true}catch(e){console.info('Accounts are not switched on yet.',e&&e.code)}
if(live){boardGuest=myScore()!==null;paint();
Au.onAuthStateChanged(auth,async u=>{if(u&&U&&u.uid===U.uid)return;U=u;known=true;cache={};paint();if(u)await sync();else await postGuest();board();tReady=true;tilePct()})}
