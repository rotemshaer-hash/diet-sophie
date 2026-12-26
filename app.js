const VER='26.12-1';
// הצילום מופיע רק כשהשרת מוכן (או כשיש מפתח אישי בטלפון)
let CAM=false;try{CAM=localStorage.getItem('diet-aip')==='1'||!!(localStorage.getItem('sc2-ai')||localStorage.getItem('diet-gem'))}catch(e){}
'use strict';
// ===== עזרים =====
const $=id=>document.getElementById(id);
const jq=s=>esc(JSON.stringify(String(s??'')));// מחרוזת בטוחה בתוך onclick
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const r=(x,n=0)=>{const m=10**n;return Math.round((+x||0)*m)/m};
const r5=x=>Math.round(x/5)*5,r10=x=>Math.round(x/10)*10;
const iso=d=>{const z=new Date(d);z.setMinutes(z.getMinutes()-z.getTimezoneOffset());return z.toISOString().slice(0,10)};
const TODAY=()=>iso(new Date());
const addDays=(s,n)=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()+n);return iso(d)};
const wd=s=>new Date(s+'T12:00').getDay();
// ===== שבת: חוסכים קצת בראשון עד חמישי, וארוחת שישי בערב גדולה יותר =====
const shabFri=d=>{const w=wd(d);return w===6?addDays(d,-1):addDays(d,5-w)},shabMode=d=>(ME.shabW||{})[shabFri(d)]||'home';
const shabOn=()=>{try{return P().shab!==false}catch(e){return false}},shabBank=()=>+(P().shabK||400),shabTime=()=>P().shabT||'19:30';
const weekStart=s=>addDays(s,-wd(s));
const DN=['א׳','ב׳','ג׳','ד׳','ה׳','ו׳','ש׳'],DFULL=['ראשון','שני','שלישי','רביעי','חמישי','שישי','שבת'];
const fmtD=s=>{const d=new Date(s+'T12:00');return `${d.getDate()}.${d.getMonth()+1}`};
const nis=x=>'₪'+(+x).toFixed(2).replace(/\.00$/,'');
const MD='<span class="md">⚕️ לבדוק מול רופא / דיאטנית</span>';
const G=(m,f)=>{try{return P().sex==='f'?f:m}catch(e){return m}};
function errH(e){return e&&e.lim?`📸 <b>${esc(e.message)}</b> אפשר להוסיף ידנית ✍️, ומחר מתחילים מחדש.<button class="btn pri full" style="margin-top:8px" onclick="manualSheet()">✍️ הוספה ידנית</button>`:'⚠️ '+esc(e&&e.message||'')}
function toast(t){const e=document.createElement('div');e.className='toast';e.textContent=t;document.body.append(e);setTimeout(()=>e.remove(),2600)}
let seed=1;const rnd=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646};
const hash=s=>[...s].reduce((a,c)=>(a*31+c.charCodeAt(0))%2147483647,7)||1;

// ===== שמירה: כמה אנשים באותו טלפון =====
const blank=()=>({profile:{name:'',sex:'',age:'',h:'',w:'',fat:'',act:1.25,work:'desk',steps:'',wake:'06:30',bed:'22:30',simple:true,lunch:'buy',left:true,out:'08:00',back:'16:00',bfast:'quick',sleep:7,goal:'lose',goalW:'',rate:.4,likes:[],dislikes:[],allergy:[],diet:'all',diag:[],meds:[],sched:[]},
 labs:[],workouts:[],weights:[],log:[],plan:null,adj:0,checkins:[],cgm:[]});
// ===== ניקוי מידע שמגיע מבחוץ (קובץ גיבוי, שחזור מהענן, אחסון הטלפון): מבנה תקין, מזהים ותאריכים בטוחים, בלי תגיות HTML =====
const IDK=new Set(['id','pk','mid','date','from','to','type','src','slot','wk','sv','mv','cur']),BADK=new Set(['__proto__','constructor','prototype']);
function cleanVal(v,key,dep){if(dep>12)return null;if(typeof v==='string'){v=v.replace(/[<>]/g,'');return IDK.has(key)?v.replace(/[^\w\-#:.א-ת]/g,''):key==='e'?v.replace(/[&"'`\\]/g,''):v}
 if(Array.isArray(v))return v.map(x=>cleanVal(x,key,dep+1));
 if(v&&typeof v==='object'){const o={};for(const k of Object.keys(v)){if(BADK.has(k))continue;const ck=k.replace(/[<>"'`\\]/g,'');o[ck]=cleanVal(v[k],ck,dep+1)}return o}
 return typeof v==='number'&&!isFinite(v)?0:v}
function cleanPerson(per){const b=blank(),c=cleanVal(per&&typeof per==='object'?per:{},'',0),x=Object.assign(b,c);
 x.profile=Object.assign(blank().profile,c.profile&&typeof c.profile==='object'&&!Array.isArray(c.profile)?c.profile:{});
 const B=blank();for(const k of Object.keys(B)){if(Array.isArray(B[k])&&!Array.isArray(x[k]))x[k]=[];else if(B[k]&&typeof B[k]==='object'&&!Array.isArray(B[k])&&(!x[k]||typeof x[k]!=='object'||Array.isArray(x[k])))x[k]=B[k]}
 for(const k of Object.keys(B.profile))if(Array.isArray(B.profile[k])&&!Array.isArray(x.profile[k]))x.profile[k]=[];
 for(const k of ['log','weights','workouts','labs','checkins'])x[k]=x[k].filter(e=>e&&typeof e==='object');x.labs.forEach(l=>{if(!Array.isArray(l.tests))l.tests=[]});
 if(x.plan&&!Array.isArray(x.plan.days))x.plan=null;x.cgm=Array.isArray(x.cgm)?x.cgm:[];return x}
function cleanDB(D){if(!D||typeof D!=='object'||!D.people||typeof D.people!=='object')return null;const o={cur:'',people:{}};
 for(const k of Object.keys(D.people)){if(BADK.has(k))continue;const id=String(k).replace(/[^\w\-]/g,'')||('p'+Object.keys(o.people).length);o.people[id]=cleanPerson(D.people[k])}
 if(!Object.keys(o.people).length)return null;const c=String(D.cur||'').replace(/[^\w\-]/g,'');o.cur=o.people[c]?c:Object.keys(o.people)[0];return o}
let DB,DBBAD=0;{const raw=localStorage.getItem('diet1');try{DB=cleanDB(JSON.parse(raw||'null'))}catch(e){}
 // אחסון שלא נקרא: שומרים עותק לפני שמתחילים מחדש, כדי שלא יידרס בשקט
 if(raw&&!DB){try{localStorage.setItem('diet1-corrupt',raw)}catch(e){}DBBAD=1}}
if(!DB||!DB.people){DB={cur:'me',people:{me:blank()}};DB.people.me.profile.versDef='reg'}
let ME=DB.people[DB.cur]||Object.values(DB.people)[0];
Object.values(DB.people).forEach(x=>{x.cgm=x.cgm||[]});
let savedT=0;function savedMark(){let e=document.getElementById('saved');if(!e){e=document.createElement('div');e.id='saved';e.textContent='נשמר ✓';e.setAttribute('role','status');document.body.append(e)}e.classList.add('on');clearTimeout(savedT);savedT=setTimeout(()=>e.classList.remove('on'),1600)}
const T0=Date.now();// בטעינה לא מראים "נשמר", רק אחרי פעולה של המשתמש
const save=()=>{try{localStorage.setItem('diet1',JSON.stringify(DB));if(document.body&&Date.now()-T0>3000){savedMark();syncSoon()}}catch(e){toast('לא הצלחתי לשמור: הזיכרון בטלפון מלא')}};
const P=()=>ME.profile;

// ===== חישובים =====
const PACE=ENG.PACE,wMin=ENG.wMin,bmr=ENG.bmr;
let CALC=null,CALN=-1;// כיול אישי מהשעון, מחושב מחדש כשנוסף אימון
function burn(w,kg){if(CALN!==ME.workouts.length||CALC?.me!==ME){CALC=ENG.calib(ME.workouts);CALC.me=ME;CALN=ME.workouts.length}return ENG.burn(w,kg,CALC)}
// חופשה / חו"ל: תקופה בלי תפריט קבוע. היעד הוא לשמור על המשקל, ומה שאוכלים נרשם בצילום
const inTrip=d=>!!(ME.trip&&d>=ME.trip.from&&d<=ME.trip.to);
function dayWorkouts(d){const L=ME.workouts.filter(x=>x.date===d);if(L.length)return L.map(x=>({...x,done:1}));if(inTrip(d))return[];
 return(P().sched||[]).filter(s=>(s.days||[]).includes(wd(d))).map(s=>({...s,planned:1}))}
// ===== שעון חכם: צעדים וקלוריות פעילות מ-Apple Health (דרך קיצור דרך), נשמר לפי תאריך =====
const isIOS=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const WSC='דיאטה סנכרון';
const numP=v=>{const x=parseFloat(String(v||'').replace(/[^\d.]/g,''));return isFinite(x)?x:0};
function watchApply(txt){const m={};String(txt||'').replace(/(?:^|[^a-z])(steps|active|min|d)\s*[=:]\s*(\d{4}-\d\d-\d\d|-?[\d.,\u00a0 ]+)/gi,(_,k,v)=>{m[k.toLowerCase()]=v.trim()});
 if(/-/.test((m.steps||'')+(m.active||'')))return'bad';
 // "523,4" עם פסיק עשרוני, "12,345" או "12 345" עם מפריד אלפים
 const nm=v=>{v=String(v||'').replace(/[\u00a0 ]/g,'');if(/^\d+,\d{1,2}$/.test(v))v=v.replace(',','.');return numP(v.replace(/,/g,''))};
 const steps=Math.round(nm(m.steps)),active=Math.round(nm(m.active)),mins=Math.round(nm(m.min));if(!steps&&!active)return false;
 if(steps>60000||active>2500)return'bad';
 const d=/^\d{4}-\d\d-\d\d$/.test(m.d||'')?m.d:TODAY();if(d>TODAY()||d<addDays(TODAY(),-7))return false;
 ME.watch=ME.watch||{};ME.watch[d]={steps,active,min:mins,t:Date.now()};Object.keys(ME.watch).forEach(x=>{if(x<addDays(TODAY(),-60))delete ME.watch[x]});refit();save();return{d,steps,active}}
const watchDay=d=>(ME.watch||{})[d];
function watchRun(){try{localStorage.setItem('diet-wrun',String(Date.now()))}catch(e){}location.href='shortcuts://run-shortcut?name='+encodeURIComponent(WSC)}
async function watchPaste(){let t='';try{t=await navigator.clipboard.readText()}catch(e){}
 if(!t){openSheet(`<h2>📋 הדבקת נתונים מהשעון</h2><p class="small">לא הצלחתי לקרוא מהלוח. אפשר להדביק כאן ידנית (לחיצה ארוכה ← הדבק):</p><textarea class="in" id="wTx" rows="3"></textarea><button class="btn pri full" style="margin-top:8px" onclick="watchDone(watchApply($('wTx').value))">שמירה</button>`);return}
 watchDone(watchApply(t))}
function watchDone(r){if(r==='bad'){toast('המספרים מהשעון לא נראים הגיוניים, לא שמרתי. כדאי לבדוק את קיצור הדרך.');return}if(!r){toast('לא מצאתי נתוני שעון. הפעילו קודם את קיצור הדרך "'+WSC+'".');return}closeSheet();render();toast(`⌚ נשמר${r.d<TODAY()?' ליום '+fmtD(r.d):''}: ${num(r.steps)} צעדים · ${num(r.active)} קל׳ פעילות`)}
// חוזרים מקיצור הדרך: מציעים להדביק
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')return;let t=0;try{t=+localStorage.getItem('diet-wrun')||0;localStorage.removeItem('diet-wrun')}catch(e){}if(t&&Date.now()-t<5*60e3)setTimeout(()=>openSheet(`<h2>⌚ חזרת מהשעון</h2><p class="small">הנתונים הועתקו. לחיצה אחת כדי להכניס אותם:</p><button class="btn pri full" onclick="watchPaste()">📋 הדבקת נתונים מהשעון</button>`),300)});
// גם קישור עם הנתונים (למי שפותח בספארי)
try{const q=location.search;if(/[?&](steps|active)=/.test(q)){history.replaceState(null,'',location.pathname);setTimeout(()=>{try{const t=decodeURIComponent(q.slice(1)).replace(/&/g,';');openSheet(`<h2>⌚ נתונים מהשעון</h2><p class="small">להכניס את הנתונים האלה לאפליקציה?</p><p class="small" dir="ltr" style="text-align:left">${esc(t)}</p><button class="btn pri full" id="wUrlOk">כן, להכניס</button><button class="btn full" style="margin-top:6px" onclick="closeSheet()">לא</button>`);$('wUrlOk').onclick=()=>watchDone(watchApply(t))}catch(e){}},1500)}}catch(e){}
function watchHelp(){openSheet(`<h2>⌚ חיבור Apple Watch (פעם אחת, 3 דקות)</h2>
 <p class="small">ה-Apple Watch שומר הכל באפליקציית "בריאות". קיצור דרך קטן לוקח משם את הצעדים והקלוריות של היום ומעביר אותם לכאן. הנתונים נשארים בטלפון.</p>
 <ol class="small" style="padding-inline-start:18px;line-height:1.7">
 <li>פותחים את אפליקציית <b>קיצורים</b> (Shortcuts) ← <b>+</b> קיצור חדש. קוראים לו בדיוק: <b>${WSC}</b></li>
 <li>מוסיפים פעולה <b>חיפוש דגימות בריאות</b> (Find Health Samples): סוג <b>צעדים</b> (Steps), תאריך התחלה <b>היום</b>, ומקור (Source) <b>Apple Watch</b>, כדי שלא ייספר פעמיים גם מהטלפון.</li>
 <li>מוסיפים <b>חישוב סטטיסטיקה</b> (Calculate Statistics): <b>סכום</b> (Sum).</li>
 <li>חוזרים על 2 ו-3 עם הסוג <b>אנרגיה פעילה</b> (Active Energy).</li>
 <li>מוסיפים <b>טקסט</b> (Text) וכותבים בדיוק כך, כשבמקום המילים בסוגריים בוחרים את המשתנים של הסכומים:<div dir="ltr" style="text-align:left;font-family:monospace;background:var(--card2);border-radius:8px;padding:6px 8px;margin:4px 0">steps=[סכום 1];active=[סכום 2];d=[תאריך נוכחי]</div><div class="tiny">את התאריך מוסיפים מהמשתנה "תאריך נוכחי" (Current Date), בפורמט מותאם <span dir="ltr">yyyy-MM-dd</span>.</div></li>
 <li>מוסיפים <b>העתקה ללוח</b> (Copy to Clipboard).</li>
 <li>בפעם הראשונה הטלפון ישאל אם לאפשר גישה ל"בריאות". מאשרים.</li></ol>
 <p class="small">מעכשיו: כאן לוחצים "⌚ סנכרון מ-Apple Watch", הקיצור רץ, חוזרים לכאן ולוחצים "📋 הדבקת נתונים מהשעון".</p>
 <p class="tiny">רוצים אוטומטי? בקיצורים ← אוטומציה ← שעה ביום (למשל 21:00) ← להריץ את "${WSC}". אחר כך נכנסים לאפליקציה ולוחצים "📋 הדבקת נתונים מהשעון".</p>`)}
const hypoMed=()=>medHits().some(m=>m.hypo);
const protect=()=>underW()||noLose();// מצבים שבהם אסור גירעון קלורי מכל סוג
const noLose=()=>{const p=P();return!!(p.sex==='f'&&p.preg)||(+p.age>0&&+p.age<18)};
const underW=()=>{const p=P();return+p.h&&+p.w&&p.w/((p.h/100)**2)<18.5};
function targets(d=TODAY()){const p=P(),B=bmr(p);if(!B)return null;const kg=+p.w;
 let base=ENG.baseBurn(p),W=dayWorkouts(d).filter(w=>!(w.planned&&d<TODAY())),ex=W.reduce((a,w)=>a+burn(w,kg).net,0);
 // יש נתוני שעון ליום: שריפה = מנוחה + 10% עיכול + 85% מהאנרגיה הפעילה שהשעון מדד (כולל האימונים, אז לא סופרים אותם שוב)
 // השעון לא מוריד את היעד: מוסיפים רק את מה שמעבר לפעילות שכבר מחושבת ביעד. האימונים כבר בתוך המדידה של השעון, אז לוקחים את הגבוה מבין השניים
 const WD=watchDay(d),wOn=!!(WD&&WD.active>0);if(wOn){const wx=Math.max(0,(B*1.1+WD.active*.85-base)/.85);ex=Math.max(ex,wx)}
 let def=0;const rate=+p.rate||.4;
 if(p.goal==='lose'&&!underW()&&!noLose()){def=Math.min(rate*1100,base*(hypoMed()?.15:+p.sleep&&+p.sleep<6.5?.2:.25))}
 else if(p.goal==='recomp'&&!protect())def=base*.1;else if(p.goal==='gain')def=-Math.min(rate*1100,350);
 if(inTrip(d))def=ME.trip.goal==='lose'?def*.5:0;
 const floor=Math.max(B,p.sex==='m'?1500:1200);
 // הכיוונון השבועי: לא מוריד קלוריות במצב מוגן, והגירעון הכולל (מתוכנן + כיוונון) לא עובר 25% (15% עם תרופה שמורידה סוכר)
 let adj=inTrip(d)?0:(ME.adj||0);if(protect())adj=Math.max(0,adj);const net=Math.min(def-adj,base*(hypoMed()?.15:.25));
 const core=Math.max(floor,base-net);let kcal=core+ex*.85;
 // שבת: עד 1/5 מהפינוק נחסך בכל יום א׳-ה׳ (לא מתחת לרצפה), וכל החיסכון חוזר בשישי
 const shabRed=shabOn()&&!inTrip(d)&&shabMode(d)!=='none'?Math.min(shabBank()/5,Math.max(0,core-floor)):0,w5=wd(d);if(shabRed){if(w5<=4)kcal-=shabRed;else if(w5===5)kcal+=shabRed*5}// מחזירים 85% מהשריפה באימון, כי מחשבוני שריפה נוטים להגזים
 kcal=r10(kcal);
 let pk;const lbm=+p.fat>0?kg*(1-p.fat/100):0,hiFat=+p.fat>(p.sex==='m'?25:32);
 if(p.goal==='lose'||p.goal==='recomp'){const ref=+p.goalW?Math.max(+p.goalW,kg*.9):kg;pk=1.8*ref}else pk=(p.goal==='gain'?1.8:1.6)*kg;
 if(lbm&&hiFat)pk=Math.min(pk,2.3*lbm);
 pk=Math.min(pk,kcal*.35/4);// חלבון עד 35% מהקלוריות
 const ckd=(p.diag||[]).includes('ckd')||labStatus('egfr')==='lo';if(ckd)pk=Math.min(pk,.8*kg);
 const protein=r5(pk),fat=r(kcal*(sugarIssue()?.32:.28)/9),carbs=Math.max(0,r((kcal-protein*4-fat*9)/4));
 return{kcal,protein,fat,carbs,bmr:r(B),base:r(base),ex,W,def:r(def),floor:r(floor),ckd,kg,shab:r10(shabRed),watch:wOn?WD:null}}

// ===== בדיקות דם =====
function labDef(k){return LABS.find(l=>l.k===k)}
function rangeOf(e){const d=labDef(e.k)||{},f=P().sex==='f'&&d.f||{};
 return{lo:e.lo??f.lo??d.lo,hi:e.hi??f.hi??d.hi,bh:d.bh,bl:d.bl}}
function stOf(e){const R=rangeOf(e),v=+e.v;if(R.hi!=null&&v>R.hi)return R.bh!=null&&v<=R.bh?'bd':'hi';if(R.lo!=null&&v<R.lo)return R.bl!=null&&v>=R.bl?'bd':'lo';return'ok'}
function latest(){const m={};[...ME.labs].sort((a,b)=>a.date<b.date?-1:1).forEach(t=>t.tests.forEach(e=>{m[e.k||e.n]={...e,date:t.date}}));return m}
function labStatus(k){const e=latest()[k];if(!e)return'';const s=stOf(e);if(s==='bd'){const R=rangeOf(e);return +e.v>R.hi?'hi':'lo'}return s}
const lastLabDate=()=>ME.labs.reduce((a,t)=>t.date>a?t.date:a,'');

// ===== התאמה אישית: מה אסור, מה חשוב =====
function weights(){const p=P(),dg=p.diag||[],L=latest(),hi=k=>L[k]&&+L[k].v>rangeOf(L[k]).hi,lo=k=>L[k]&&+L[k].v<rangeOf(L[k]).lo;
 const w={sugar:1,sod:1,sat:1,purine:0,kHigh:0,unsat:0,gi:0};
 dg.forEach(k=>{const d=DIAG[k];if(!d)return;if(d.sugar)w.sugar+=d.sugar;if(d.sodium)w.sod+=d.sodium;if(d.sat)w.sat+=d.sat;if(d.purine)w.purine+=d.purine;if(d.kHigh)w.kHigh+=d.kHigh});
 if(hi('a1c')||hi('glu')||hi('ins')){w.sugar+=1;w.gi+=1}
 if(hi('ldl')||hi('chol'))w.sat+=1;if(hi('tg'))w.sugar+=.5;if(lo('hdl'))w.unsat+=1;if(hi('uric'))w.purine+=1.5;if(hi('k'))w.kHigh+=1.5;
 medHits().forEach(m=>{if(m.kHigh)w.kHigh+=1});return w}
const levo=()=>medHits().some(m=>/תירוקס/.test(m.n));
function sugarIssue(){const L=latest(),hi=k=>L[k]&&+L[k].v>rangeOf(L[k]).hi;return(P().diag||[]).some(k=>k==='pre'||k==='t2d')||hi('a1c')||hi('glu')}
function medHits(){const t=(P().meds||[]).join(' ').toLowerCase();return MEDS.filter(m=>m.m.some(x=>t.includes(x.toLowerCase())))}
function excl(){const p=P(),s=new Set(p.allergy||[]);if(p.fit===false)s.add('fit');
 if(p.diet==='veg'){s.add('meat');s.add('fish')}if(p.diet==='vegan'){['meat','fish','dairy','egg','animal'].forEach(x=>s.add(x))}if(p.diet==='pesc')s.add('meat');if(p.sex==='f'&&p.preg==='preg')s.add('preg');
 (p.diag||[]).forEach(k=>(DIAG[k]?.excl||[]).forEach(x=>s.add(x)));medHits().forEach(m=>(m.excl||[]).forEach(x=>s.add(x)));
 if(s.has('gluten'))s.add('oats');return s}
const disliked=name=>[...(P().dislikes||[]),...(P().allergyX||[])].some(w=>w&&name.includes(w));
// המוצרים הקבועים בבית: כמה מהקלוריות של הארוחה מגיעות מהם (עד 30 נקודות)
function stapleBonus(m){const S=P().staples||[];if(!S.length)return 0;let a=0,t=0;m.i.forEach(([k,g])=>{const e=FOODS[k].v[0]*g/100;t+=e;if(S.includes(k))a+=e});return t?a/t*30:0}
function togStaple(k){const p=P(),a=p.staples=p.staples||[];const i=a.indexOf(k);i<0?a.push(k):a.splice(i,1);save();const b=document.querySelector(`[data-st="${k}"]`);if(b)b.setAttribute('aria-pressed',i<0);const n=$('stN');if(n)n.textContent=a.length;STD=1}
let STD=0;function stapleApply(){STD=0;rebuildFrom();save();render();toast('התפריט נבנה מחדש לפי המוצרים שלך')}
const liked=name=>(P().likes||[]).some(w=>w&&w!=='הכל'&&name.includes(w));
function foodOK(k){const f=FOODS[k];if(!f)return false;const E=excl();return!f.t.some(t=>E.has(t))&&!disliked(f.n)}

// ציון אישי 0-100 למוצר: צפיפות חלבון, סיבים, סוכר, נתרן, שומן רווי, ומה שחשוב לך לפי הבדיקות והאבחנות
function score(v,tags=[],name=''){const[kc,pr,,fat,fib,sug,na,sat]=v,W=weights(),why=[];
 const E=excl();const bad=tags.find(t=>E.has(t));if(bad)return{s:0,why:['לא מתאים לך: '+(ALLERGY[bad]||{meat:'בשר',fish:'דגים',grapefruit:'אשכולית עם התרופה',tyramine:'טירמין עם התרופה',oats:'שיבולת שועל (צליאק)'}[bad]||bad)]};
 if(name&&disliked(name))return{s:0,why:['ברשימת "לא אוכל"']};
 const per=Math.max(kc,20)/100;let s=48;
 const pd=pr*4/Math.max(kc,1);s+=Math.min(pd,.85)*55;if(pd>.35)why.push('הרבה חלבון לכל קלוריה');
 const fb=Math.min(fib/per,6);s+=fb*2.6;if(fib>=4)why.push('עשיר בסיבים');
 const sg=sug*W.sugar*.55;s-=sg;if(sug>12)why.push(W.sugar>1.5?'הרבה סוכר: פחות מתאים לערכי הסוכר שלך':'הרבה סוכר');
 s-=na/100*1.1*W.sod;if(na>600)why.push(W.sod>1?'הרבה נתרן: חשוב לך לצמצם':'הרבה נתרן');
 s-=sat*1.1*W.sat;if(sat>5)why.push(W.sat>1?'שומן רווי: כדאי לשים לב לכולסטרול':'שומן רווי גבוה');
 const un=Math.max(0,fat-sat);s+=Math.min(un*.15,8)*(1+W.unsat);if(un>20&&W.unsat)why.push('שומן בריא שעוזר להעלות HDL');
 if(tags.includes('gi')&&W.gi){s-=8;why.push('מעלה סוכר מהר')}
 if(tags.includes('purine')&&W.purine){s-=8*W.purine;why.push('עשיר בפורינים')}
 if(tags.includes('kHigh')&&W.kHigh){s-=6*W.kHigh;why.push('עשיר באשלגן · ⚕️ לבדוק מול רופא / דיאטנית')}
 if(name&&liked(name)){s+=5;why.push('אהוב עליך')}
 return{s:Math.max(1,Math.min(100,r(s))),why}}
const foodScore=k=>{const f=FOODS[k];return score(f.v,f.t,f.n)};
const scColor=s=>s>=75?'var(--ok)':s>=55?'var(--acc)':s>=35?'var(--warn)':'var(--bad)';
const scoreEl=s=>`<span class="score" style="--v:${s};--c:${scColor(s)}">${s}</span>`;

// ===== הערות רפואיות ואישיות =====
function notes(){const p=P(),out=[],L=latest();
 Object.values(L).forEach(e=>{const s=stOf(e),d=labDef(e.k);if(s==='ok'||!d)return;const up=+e.v>rangeOf(e).hi;const t=up?d.hiT:d.loT;
  if(t)out.push({h:`🩸 ${d.n}: ${e.v} ${e.u||d.u}`,t,md:1})});
 if(L.tsh&&+L.tsh.v>rangeOf(L.tsh).hi&&medHits().some(m=>/תירוקס|thyrox/i.test(m.n)))out.unshift({h:'🦋 TSH גבוה למרות הטיפול',t:'TSH מעל הטווח בזמן שלוקחים לבותירוקסין: ייתכן שהמינון צריך התאמה. לא לשנות מינון לבד.',md:1});
 medHits().forEach(m=>out.push({h:'💊 '+m.n,t:m.t,md:1}));
 (p.diag||[]).forEach(k=>{const d=DIAG[k];if(d)d.notes.forEach(t=>out.push({h:d.n,t,md:1}))});
 const ld=lastLabDate();if(ld&&(Date.now()-new Date(ld))/864e5>270)out.push({h:'🗓️ הבדיקות ישנות',t:`הבדיקות האחרונות מ-${fmtD(ld)}.${ld.slice(0,4)}. כדאי לבקש בדיקות חדשות, כדי שהתפריט יתאים למצב של היום.`,md:1});
 if(+p.sleep&&+p.sleep<6.5)out.push({h:'😴 שינה',t:'פחות מ-6.5 שעות שינה מעלה רעב ומקשה על ירידה במשקל. האפליקציה הקטינה את הגירעון הקלורי.'});
 const T=targets();if(T&&p.goal==='lose'&&T.kcal-T.ex*.85<=T.floor+5)out.push({h:'⚖️ רצפת קלוריות',t:`היעד נעצר ב-${T.floor} קלוריות כדי לא לרדת מתחת לשריפה הבסיסית. הירידה תהיה איטית ובטוחה יותר.`});
 return out}

// ===== תפריט שבועי =====
const mealById=id=>MEALS.find(m=>m.id===id);
// תמונה למנה: לפי סוג המנה. אם אין רשת או שהתמונה לא נטענת, נשאר האימוג׳י
const phOf=m=>{if(!m)return null;const c=MEAL_PH[m.id.replace(/_gf$/,'')]||(m.user||/^c\d|^frtmp/.test(m.id)?'plate_generic':null),p=c&&PHOTO[c];return p?p.id:null};
const phImg=(m,w,h)=>{const id=phOf(m);return id?`<img src="https://images.unsplash.com/${id}?w=${w}&h=${h||w}&fit=crop&q=70&auto=format" alt="" loading="lazy" decoding="async" onerror="phFail(this)">`:''};
function phFail(el){const c=el.closest('.hasph');if(c)c.classList.remove('hasph');const b=el.closest('.mph,.nph');(b||el).remove()}
const phT=(m,z=52)=>`<span class="pt" style="width:${z}px;height:${z}px;font-size:${Math.round(z*.5)}px">${phImg(m,z*2)}${m.e}</span>`;
// ===== כשרות: בלי בשר וחלב באותה ארוחה, ואחרי ארוחה בשרית מחכים לפני מוצרי חלב =====
const KW=()=>P().kosher===false?0:(+P().kwait||3);// שעות המתנה, 0 = לא שומרים
const hasT=(m,t)=>!!m&&m.i.some(([k])=>FOODS[k]&&FOODS[k].t.includes(t));const isMeat=m=>hasT(m,'meat'),isDairy=m=>hasT(m,'dairy');
// האם מותר לאכול את m בשעה t, כשביום יש גם את הארוחות ctx=[{m,t}]
function kOK(m,t,ctx){const W=KW()*60;if(!W||!m||t==null)return true;if(isMeat(m)&&isDairy(m))return false;
 if(isDairy(m)&&ctx.some(o=>o.t!=null&&isMeat(o.m)&&t-o.t>=0&&t-o.t<W))return false;
 if(isMeat(m)&&ctx.some(o=>o.t!=null&&isDairy(o.m)&&o.t-t>=0&&o.t-t<W))return false;return true}
// הארוחות הקבועות של היום עם השעות שלהן (בלי תוספות שהמנוע מוסיף לבד)
const kCtx=(day,skip)=>day.meals.filter((x,j)=>j!==skip&&x.slot!=='x'&&!x.auto).map(x=>({m:mealById(x.id),t:mealTime(day,x).t}));
const kTag=m=>!KW()?'':isMeat(m)?' · 🥩 בשרי':isDairy(m)?' · 🥛 חלבי':'';
const baseId=id=>String(id).replace(/_gf$/,'');const mLove=m=>(P().mealLike||[]).includes(baseId(m.id)),mBan=m=>(P().mealBan||[]).includes(baseId(m.id));
function mealOK0(m){return!m.del&&!(MEALX[baseId(m.id)]||[]).some(t=>excl().has(t))&&!(P().fit===false&&FIT.has(baseId(m.id)))&&m.i.every(([k])=>foodOK(k))&&(!m.gf||excl().has('gluten'))&&!(KW()&&isMeat(m)&&isDairy(m))}
const mealOK=m=>mealOK0(m)&&!mBan(m);
// האם הארוחה מתאימה למשבצת: כשיש בעיית סוכר, בלי מזון שמעלה סוכר מהר ובלי ארוחה שגם במנה קטנה עוברת את התקרה
function slotOK(m,slot){if(!sugarIssue())return true;if(slot==='t'||TREAT.has(m.id)){const mn=m.i.map(([k,g])=>[k,FOODS[k].u?ENG.stepOf(k):g*.5]);return ENG.nut(mn).gl<=ENG.glCap('t',true)}if(ENG.fastSugar(m.id))return false;return ENG.nut(m.i).gl*.45<=ENG.glCap(slot==='x'?'s':slot,true)}
let SFW=400,NAW=.015,FBW=10;
function mealScore(m){const n=ENG.nut(m.i);let s=0,t=0;m.i.forEach(([k,g])=>{const e=FOODS[k].v[0]*g/100;s+=foodScore(k).s*e;t+=e});
 const rs=mealRise(m.id),gl=sugarIssue()?Math.max(0,n.gl/n.k*400-14)*.9:0;// עומס גליקמי למנה של 400 קק"ל
 // משרד הבריאות: שומן רווי מתחת ל-10% מהקלוריות, סיבים 14 ג׳ ל-1,000 קל׳, פחות מלח
 const V=m.i.reduce((x,[k,g])=>{const f=FOODS[k].v;x.sf+=f[7]*g/100;x.fb+=f[4]*g/100;x.na+=f[6]*g/100;return x},{sf:0,fb:0,na:0}),K=Math.max(n.k,1);
 const bal=-Math.max(0,V.sf*9/K-.09)*SFW-Math.max(0,V.na/K*1000-1000)*NAW+Math.max(-FBW,Math.min(FBW,(V.fb/K*1000-14)*.8));
 return bal+(t?s/t:50)-gl-(rs!=null?Math.max(0,rs-30)*.6:0)+(liked(m.n)||m.i.some(([k])=>liked(FOODS[k].n))?6:0)+(m.user?12:0)+(mLove(m)?25:0)+Math.min(n.p/Math.max(n.k,1)*40,12)}
const WORK={desk:['משרד / ישיבה רוב היום',1.25],mix:['ישיבה וגם הליכה',1.35],stand:['עמידה ותנועה רוב היום',1.5],phys:['עבודה פיזית',1.7]};
let DPC={};// סדר יום לכל תאריך, מתנקה בכל ציור מסך
function dplan(d){if(DPC[d])return DPC[d];const p=P(),kg=+p.w||70;const W=dayWorkouts(d).map(w=>{const b=burn(w,kg);let s=null;if(w.t)s=ENG.T2M(w.t);else if(w.at){const x=new Date(w.at);s=x.getHours()*60+x.getMinutes()}return{s,dur:Math.round(b.min),net:b.net,type:w.type,name:w.name}});
 const R=ENG.dayPlan({wake:ENG.T2M(p.wake)??390,bed:ENG.T2M(p.bed)??1350,levo:levo(),sugar:sugarIssue()&&!hypoMed(),W,back:workDay(d)&&p.back?ENG.T2M(p.back):null,din:shabOn()&&wd(d)===5&&!inTrip(d)?ENG.T2M(shabTime()):null});
 // חטיף לפני אימון צמוד לארוחת הביניים: מוותרים על הביניים
 const pre=R.slots.find(x=>x.slot==='pre');if(pre)R.slots=R.slots.filter(x=>x.slot!=='s'||Math.abs(x.t-pre.t)>120);R.W=W;return DPC[d]=R}
const baseSlots=day=>day.meals.filter(m=>m.slot!=='x'&&m.slot!=='t'&&!m.auto).map(m=>m.slot).sort().join();
// כששעות או אימונים משתנים: בונים מחדש רק ימים (מהיום והלאה) שמבנה הארוחות שלהם השתנה
function resync(){DPC={};if(!ME.plan)return;let prev=[];ME.plan.days.forEach((day,i)=>{if(day.date>=TODAY()&&!locked(day.date)&&baseSlots(day)!==slotsFor(day.date).slice().sort().join()&&!ME.log.some(x=>x.date===day.date&&x.src==='plan')){seed=hash(day.date+'r');ME.plan.days[i]=buildDay(day.date,prev,ME.plan.days[i-1])}prev=[...prev.slice(-8),...ME.plan.days[i].meals.map(m=>m.id)]});refit()}
function mealTime(day,m){const R=dplan(day.date);if(m.slot==='t'&&shabDay(day.date)===5){const dn=R.slots.find(y=>y.slot==='d');if(dn)return{t:dn.t+45,treat:1}}if(m.slot==='t'){const l=R.slots.find(y=>y.slot==='l'),dn=R.slots.find(y=>y.slot==='d'),lt=l?l.t:780,dt=dn?dn.t:lt+300;return{t:Math.round(Math.min(Math.max(lt+60,lt+KW()*60),Math.max(lt+60,dt-60))/15)*15,treat:1}}if(m.slot==='x'||m.auto)return{t:R.mid};const x=R.slots.find(y=>y.slot===m.slot);return x?x:(m.slot==='s'||m.slot==='post')?{t:Math.round((R.slots.find(y=>y.slot==='l').t+R.slots.find(y=>y.slot==='d').t)/30)*15}:{t:null}}
const ordered=day=>day.meals.map((m,i)=>[m,i,mealTime(day,m).t??9999]).sort((a,b)=>a[2]-b[2]||a[1]-b[1]);
// צהריים בימי עבודה: buy = קונה סלט בעבודה, box = מביאה קופסה מהבית, home = אוכלת בבית
const workDay=d=>(P().workDays||[0,1,2,3,4]).includes(wd(d));const lunchMode=d=>workDay(d)?(P().lunch||'buy'):'home';
// בוקר לחוץ בימי עבודה: רק ארוחות בוקר של עד 5 דקות, ומנה קטנה יותר
const quickB=d=>workDay(d)&&P().bfast!=='normal';const boxDay=d=>lunchMode(d)==='box';
const vegDiet=()=>['veg','vegan'].includes(P().diet);
const simpleOK=m=>P().simple===false||vegDiet()||!SPECIAL.has(m.id)||mLove(m);
function slotsFor(d){return dplan(d).slots.map(x=>x.slot)}
function slotsForOld(d){const W=dayWorkouts(d);if(!W.length)return['b','l','s','d'];
 // אימון קצר עם סוכר גבוה: לא צריך פחמימה לפני, רק חלבון אחרי
 const net=W.reduce((a,w)=>a+burn(w,+P().w||70).net,0);return sugarIssue()&&net<250?['b','l','post','d']:['b','l','pre','post','d']}
const SLOT={t:'פינוק',b:'ארוחת בוקר',l:'ארוחת צהריים',d:'ארוחת ערב',s:'ביניים',pre:'לפני אימון',post:'אחרי אימון',x:'תוספת חלבון'};
// כל המנות שמתאימות לארוחה הזו ביום הזה. strict: אחרי קניית החבילה, רק מנות מהמוצרים שנקנו
// מנות זמניות ומנות מהמקרר לא נכנסות לבחירה האוטומטית
const isCustom=m=>/^(frtmp|c\d)/.test(m.id);
// raw: לבחירת התפריט האישי. כולל מנות שסומנו 🚫 ומנות "מיוחדות", בלי הגבלת ה-❤️ ובלי נעילת החבילה
function poolFor(slot,d,strict,raw){let all=MEALS.filter(m=>!isCustom(m)&&m.s.includes(slot)&&(raw?mealOK0(m):mealOK(m))&&slotOK(m,slot));
 if(!raw){const e=all.filter(simpleOK);if(e.length)all=e}
 // שבת: בשישי בערב ובשבת המנות של שבת, ובשאר הימים בלי
 let S0=0;{const sd=d?shabDay(d):0,aw=sd&&shabMode(d)==='away',S=aw?(sd===5&&slot==='d'?SHABA:null):shabSet(slot,sd),e=S?all.filter(m=>S.has(m.id)):[];if(e.length){all=e;S0=1}else all=all.filter(m=>!isShab(m.id))}
 if(slot==='l'&&d&&lunchMode(d)==='buy'){const e=all.filter(m=>BUY.has(m.id));if(e.length)all=e}else{all=all.filter(m=>!BUY.has(m.id));if(slot==='l'&&d&&boxDay(d)){const e=all.filter(m=>BOX.has(m.id));if(e.length)all=e}}
 if(slot==='b'&&d&&quickB(d)){const lv=levo(),e=all.filter(m=>(PREP[m.id]||99)<=5&&!(lv&&m.i.some(([k])=>(k==='tahini'||k==='wtahini'||FOODS[k].t.some(t=>t==='dairy'||t==='soy')))));if(e.length)all=e}
 if(d&&!raw&&locked(d)){const H=new Set([...ME.pkg.keys,...(P().pantry||[])]);const e=all.filter(m=>BUY.has(m.id)||m.i.every(([k])=>H.has(k)));if(e.length||strict)all=e}
 if(slot==='b'&&levo()){const free=all.filter(m=>!m.i.some(([k])=>(k==='tahini'||k==='wtahini'||FOODS[k].t.some(t=>t==='dairy'||t==='soy'))));if(free.length||strict)all=free}
 // הבחירה האישית: אם סימנת לפחות 3 מנות שאהובות עליך לארוחה הזו, התפריט נבנה רק מהן
 if(!raw&&!S0){const L=all.filter(mLove);if(L.length>=3)all=L}
 return all}
const isShab=id=>SHABA.has(id)||SHABD.has(id)||SHABB.has(id)||SHABL.has(id)||SHABT.has(id);
const shabDay=d=>shabOn()&&!inTrip(d)&&shabMode(d)!=='none'?(w=>w===5||w===6?w:0)(wd(d)):0;
const shabSet=(slot,w)=>w===5?(slot==='d'?SHABD:slot==='t'?SHABT:null):w===6?(slot==='b'?SHABB:slot==='l'?SHABL:null):null;
// אוכל "בריאות" (קינואה, טופו, אדממה, כוסמת, פריכיות): רק לצמחונים וטבעונים, או למי שסימן ❤️
const HEALTHF=['quinoa','tofu','edamame','buckwheat','ricecake'],HEALTHX=new Set(['lentbowl','lentsal']);
const isHealth=m=>HEALTHX.has(m.id)||m.i.some(([k])=>HEALTHF.includes(k));
// ארוחת ערב ישראלית: בדרך כלל קלה, חלבית או ביצים, בלי בשר ודג
const lightD=m=>!m.i.some(([k])=>FOODS[k].t.includes('meat')||FOODS[k].t.includes('fish'))&&m.i.some(([k])=>FOODS[k].t.includes('dairy')||k==='egg');
const REDF=['beef','steak','rbeef','chamin'],isRed=m=>!!m&&m.i.some(([k])=>REDF.includes(k));
const isLeg=m=>!!m&&m.i.some(([k])=>/עדש|חומוס|שעועית|גרגיר|פלאפל|אפונה|טופו|אדממה/.test(FOODS[k].n));
const isFishM=m=>!!m&&m.i.some(([k])=>FOODS[k].t.includes('fish'));
const S0p=(slot,d)=>{const sd=shabDay(d);return!!(sd&&shabSet(slot,sd))};
function pickMeal(slot,avoid,d,flt){let all=poolFor(slot,d);if(flt){const e=all.filter(flt);if(e.length||KW())all=e}
 let pool=all.filter(m=>!avoid.has(m.id));
 // לבותירוקסין: ארוחת הבוקר בלי מוצרי חלב וסויה, כי סידן וסויה מפריעים לספיגת התרופה
 if(slot==='b'&&levo()){const free=m=>!m.i.some(([k])=>(k==='tahini'||k==='wtahini'||FOODS[k].t.some(t=>t==='dairy'||t==='soy')));const nb=pool.filter(free);pool=nb.length?nb:all.filter(free)}
 if(!pool.length)pool=all;if(!pool.length)pool=MEALS.filter(m=>!isCustom(m)&&m.s.includes(slot)&&mealOK(m)&&(!flt||flt(m)));if(!pool.length)return null;
 // בוקר: סנדוויץ׳ הוא האפשרות הראשית (מה שישראלים אוכלים בבוקר), השאר בהחלפה
 if(slot==='b'){const sw=pool.filter(m=>SAND.has(m.id));if(sw.length)pool=sw}
 if(['b','l','d'].includes(slot)&&!vegDiet()){const e=pool.filter(m=>!isHealth(m)||mLove(m));if(e.length)pool=e}
 // מנות כבדות (פיצה, המבורגר, לאפה, סביח, בורקס): לא יומיים ברצף
 // הקשת התזונתית: בשר אדום עד כ-300 ג׳ בשבוע. יום בשר אדום אחד בשבוע (עם השאריות למחרת), ועוד שבת
 if(d&&!S0p(slot,d)){const rd=hash(weekStart(d)+'red')%5;if(wd(d)!==rd||[...avoid].some(id=>isRed(mealById(id)))){const e=pool.filter(m=>!isRed(m));if(e.length)pool=e}}
 if([...avoid].some(id=>HEAVY.has(id))){const e=pool.filter(m=>!HEAVY.has(m.id));if(e.length)pool=e}
 const cook=slot==='d'&&d&&P().left!==false&&boxDay(addDays(d,1));
 // ארוחת ערב: ברוב הימים (7 מתוך 10) קלה וחלבית כמו בבית ישראלי, אלא אם מבשלים היום לקופסה של מחר
 if(slot==='d'&&d&&!cook&&!shabDay(d)&&hash(d+'L')%10<7){const e=pool.filter(lightD);if(e.length)pool=e}
 // קטניות כמעט כל יום ודגים כפעמיים בשבוע: מה שחסר בימים האחרונים מקבל עדיפות
 const AV=[...avoid].map(mealById),TD=BDAY&&BDAY.date===d?BDAY.meals.map(m=>mealById(m.id)):AV,RB={leg:['l','d','s'].includes(slot)&&!TD.some(isLeg),fish:['l','d'].includes(slot)&&!AV.some(isFishM),red:!!d&&wd(d)===hash(weekStart(d)+'red')%5&&!AV.some(isRed)};
 const w=pool.map(m=>Math.exp((mealScore(m)+stapleBonus(m))/(slot==='t'?60:12))*(cook&&COOKED.has(m.id)?4:1)*(slot==='d'&&!cook&&lightD(m)?8:1)*(HEAVY.has(m.id)?.5:1)*(RB.leg&&isLeg(m)?(slot==='l'?1.8:4):1)*(RB.fish&&isFishM(m)?1.5:1)*(RB.red&&isRed(m)?40:1));let x=rnd()*w.reduce((a,b)=>a+b,0);for(let i=0;i<pool.length;i++){x-=w[i];if(x<=0)return pool[i]}return pool[0]}
// כמויות מדויקות ליום: המנוע פוגע ביעד הקלוריות והחלבון עם כמויות שאפשר למדוד, ושומר על תקרת עומס הסוכר
// תוספת חלבון מתחלפת: כל יום אחרת (לפי התאריך), לא כמו אתמול, ומה שסימנת כאהוב קודם
function pickX(day,L){if(!L.length)return null;const ds=ME.plan?ME.plan.days:[],i=ds.findIndex(x=>x.date===day.date),prev=i>0?(ds[i-1].meals.find(m=>m.slot==='x')||{}).id:null;
 const lv=L.filter(id=>(P().mealLike||[]).includes(baseId(id))),B=lv.length?lv:L,c=B.filter(id=>id!==prev);const pool=c.length?c:B;return pool[hash(day.date+'x')%pool.length]}
function fitDay(day){const T=targets(day.date);if(!T)return;const sg=sugarIssue(),tm=dplan(day.date).mid,kc=kCtx(day);
 const F=ENG.fit(day.meals,T.kcal,T.protein,sg,id=>{const m=mealById(id);return mealOK(m)&&simpleOK(m)&&slotOK(m,'s')&&kOK(m,tm,kc)},cur=>{
  const ex=[...kc,...cur.filter(x=>x.slot==='x'||x.auto).map(x=>({m:mealById(x.id),t:tm}))];
  const p=MEALS.filter(m=>!isCustom(m)&&m.s.includes('s')&&mealOK(m)&&simpleOK(m)&&slotOK(m,'s')&&!cur.some(x=>x.id===m.id)&&kOK(m,tm,ex));if(!p.length)return null;
  return p.sort((a,b)=>{const x=ENG.nut(a.i),y=ENG.nut(b.i);return sg?x.gl/x.k-y.gl/y.k:mealScore(b)-mealScore(a)})[0].id},quickB(day.date)?ENG.SHARE_Q:shabDay(day.date)===5?(sg?SHARE_FS:SHARE_F):null,L=>pickX(day,L));
 day.meals=F.ms.map((m,i)=>({id:m.id,slot:m.slot,auto:m.auto,left:m.left,a:F.meals[i]}));const t=F.tot;
 day.k=r(t.k);day.p=r(t.p);day.n={c:r(t.c),f:r(t.f),fib:r(t.fib),sat:r(t.sat),na:r(t.na),gl:r(t.gl)}}
const SHARE_F={b:.2,l:.24,s:.08,d:.48,pre:.08,post:.14,x:.09},SHARE_FS={b:.23,l:.27,s:.08,d:.42,pre:.08,post:.14,x:.09};// שישי: בוקר וצהריים קלים יותר, כדי שארוחת השבת תהיה ארוחה אמיתית גם בלי חיסכון מהשבוע
// כשהגדרות השבת משתנות: בונים מחדש רק את שישי ושבת שעוד לפניך
const shabSig=()=>shabOn()+'|'+shabTime()+'|'+shabBank()+'|'+ME.plan.wk+'|'+ME.plan.days.filter(x=>wd(x.date)===5).map(x=>shabMode(x.date)).join()+'|3';
function shabSync(){if(!ME.plan)return;const sig=shabSig();if(ME.plan.sv===sig)return;DPC={};let prev=[];
 ME.plan.days.forEach((day,i)=>{const w=wd(day.date);if((w===5||w===6)&&day.date>=TODAY()&&!locked(day.date)&&!ME.log.some(x=>x.date===day.date&&x.src==='plan')){seed=hash(day.date+'sh');ME.plan.days[i]=buildDay(day.date,prev,ME.plan.days[i-1])}prev=[...prev.slice(-8),...ME.plan.days[i].meals.map(m=>m.id)]});
 ME.plan.sv=sig;refit();ALTC={};save()}
// פעם אחת אחרי עדכון גדול של המנות: בונים מחדש את הימים שעוד לא נאכלו ולא ננעלו
function menuMig(){if(!ME.plan||ME.plan.mv==='il2')return;let prev=[];ME.plan.days.forEach((day,i)=>{if(day.date>=TODAY()&&!locked(day.date)&&!ME.log.some(x=>x.date===day.date&&x.src==='plan')){seed=hash(day.date+'mv');ME.plan.days[i]=buildDay(day.date,prev,ME.plan.days[i-1])}prev=[...prev.slice(-8),...ME.plan.days[i].meals.map(m=>m.id)]});ME.plan.mv='il2';ME.plan.tv='';ALTC={};save()}
function refit(){if(ME.plan)ME.plan.days.forEach(fitDay)}
// מתקן תפריט קיים: ארוחה שלא עומדת בכללי הכשרות מתחלפת (קודם החלבית, כי אותה קל יותר להזיז), רק בימים שעוד לא עברו
function treatSync(){if(!ME.plan)return;const sig=nTreat()+'|'+ME.plan.wk+'|2';if(ME.plan.tv===sig)return;const used=[];
 ME.plan.days.forEach(day=>{day.meals.filter(m=>m.slot==='t').forEach(m=>used.push(m.id));if(day.date<TODAY()||inTrip(day.date)||locked(day.date))return;const ate=ME.log.some(x=>x.date===day.date&&x.src==='plan'),has=day.meals.some(m=>m.slot==='t');
  if(has&&!treatDay(day.date)&&!ate){day.meals=day.meals.filter(m=>m.slot!=='t');fitDay(day)}else if(!has&&treatDay(day.date)&&!ate){if(addTreat(day,new Set([...day.meals.map(m=>m.id),...used.slice(-5)]))){used.push(day.meals.at(-1).id);fitDay(day)}}});
 ME.plan.tv=sig;ALTC={};save()}
function kosherBad(day){const L=[];day.meals.forEach((x,i)=>{if(x.slot==='x'||x.auto)return;const M=mealById(x.id);if(M&&!kOK(M,mealTime(day,x).t,kCtx(day,i)))L.push(i)});return L}
function kosherFix(){if(!KW()||!ME.plan)return;let ch=0;ME.plan.days.forEach(day=>{if(day.date<TODAY()||inTrip(day.date))return;
 const eaten=i=>ME.log.some(x=>x.pk===day.date+'#'+i);let n=0,fixed=0;
 for(let bad=kosherBad(day);bad.length&&n<6;bad=kosherBad(day),n++){const c=bad.filter(i=>!eaten(i)).sort((a,b)=>isDairy(mealById(day.meals[b].id))-isDairy(mealById(day.meals[a].id)));let ok=0;
  for(const i of c){const m=day.meals[i];seed=hash(day.date+i+'k'+n);const kt=mealTime(day,m).t,kc=kCtx(day,i),nm=pickMeal(m.slot,new Set(day.meals.map(x=>x.id)),day.date,x=>kOK(x,kt,kc));if(nm){m.id=nm.id;m.left=0;ok=1;fixed=1;break}}if(!ok)break}
 // גם תוספות שהמנוע הוסיף צריכות להתאים לשעה
 const tm=dplan(day.date).mid,kc=kCtx(day);if(fixed||day.meals.some(x=>(x.slot==='x'||x.auto)&&!kOK(mealById(x.id),tm,kc)))fitDay(day),ch=1});if(ch){ALTC={};save()}}
// פינוק מתוכנן: מתוק אמיתי כמה פעמים בשבוע, בכמות שנכנסת ליעד. הימים מפוזרים על פני השבוע
const TDAYS=[5,2,6,3,0,4,1];const nTreat=()=>P().treats==null?3:+P().treats;const treatDay=d=>TDAYS.slice(0,nTreat()).includes(wd(d))||shabDay(d)===5;
let TREC=[];// הפינוקים האחרונים שנבחרו, כדי שלא יחזרו על עצמם
function addTreat(day,avoid){const t=mealTime(day,{slot:'t'}).t,kc=kCtx(day);seed=hash(day.date+'t');const A=new Set([...(avoid||[]),...TREC.slice(-6)]);const m=pickMeal('t',A,day.date,x=>kOK(x,t,kc));if(m){day.meals.push({id:m.id,slot:'t'});TREC.push(m.id)}return!!m}
let BDAY=null;
function buildDay(d,prevIds,pd){const day={date:d,meals:[]};BDAY=day;const avoid=new Set(prevIds);
 slotsFor(d).forEach(sl=>{
  // צהריים בעבודה: מה שנשאר מארוחת הערב המבושלת של אתמול, בלי לבשל פעמיים
  if(sl==='l'&&boxDay(d)&&P().left!==false&&pd){const dn=pd.meals.find(m=>m.slot==='d'),M=dn&&mealById(dn.id);if(M&&COOKED.has(M.id)&&mealOK(M)&&slotOK(M,'l')&&kOK(M,mealTime(day,{slot:'l'}).t,kCtx(day))){day.meals.push({id:M.id,slot:'l',left:1});return}}
  const t=mealTime(day,{slot:sl}).t,kc=kCtx(day),m=pickMeal(sl,avoid,d,x=>kOK(x,t,kc));if(m){day.meals.push({id:m.id,slot:sl});avoid.add(m.id)}});if(treatDay(d))addTreat(day,avoid);fitDay(day);return day}
function buildWeek(force){const ws=weekStart(TODAY());const good=ME.plan&&ME.plan.v===3&&ME.plan.days.every(d=>d.meals.every(m=>m.a&&mealById(m.id)));
 if(!force&&good&&ME.plan.wk===ws&&ME.plan.days.length===21)return;seed=hash(ws+(P().name||'')+(force?Date.now():''));
 const keep=good?ME.plan.days.filter(d=>d.date>=ws&&(!force||locked(d.date))):[];const days=[];let prev=[];
 for(let i=0;i<21;i++){const d=addDays(ws,i);let day=keep.find(x=>x.date===d);if(!day)day=buildDay(d,prev,days[i-1]);days.push(day);prev=[...prev.slice(-8),...day.meals.map(m=>m.id)]}
 ME.plan={v:3,wk:ws,days,mv:'il2'};ME.plan.sv=shabSig();save()}
function amountTxt(k,g){const f=FOODS[k];if(f.u){const n=r(g/f.u,1);return `${n} ${f.uName}`}return g>=1000?`${r(g/1000,1)} ק"ג`:`${r(g)} ג׳`}
// המשקל בתפריט הוא לפני בישול. כאן ההמרה למשקל אחרי בישול, למי ששוקל אוכל מוכן
const cookedTxt=(k,g)=>COOK[k]&&!FOODS[k].u?` (≈${r5(g*COOK[k])} ג׳ מבושל)`:'';
const glTxt=(gl,main)=>gl<=(main?10:6)?'נמוך':gl<(main?20:12)?'בינוני':'גבוה';

// ===== Claude (אותו מפתח של סל הקניות החכם) =====
// מנקים רווחים, מרכאות ותווים נסתרים שנדבקים בהעתקה
const cleanKey=v=>(v||'').replace(/[\s"'`\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,'');
// מפתח Claude משותף עם הסל החכם (sc2-ai). מפתח Gemini נשמר בנפרד, כדי לא לשבש את הסל
// כל מפתח שאינו של Claude נשלח ל-Gemini של Google (מפתחות Google מגיעים בכמה צורות: AIza…, AQ.… ועוד)
const isGem=k=>!!k&&!k.startsWith('sk-ant-');
try{const o=cleanKey(localStorage.getItem('sc2-ai'));if(isGem(o)){localStorage.setItem('diet-gem',o);localStorage.removeItem('sc2-ai')}}catch(e){}
const KEY=()=>{try{return cleanKey(localStorage.getItem('sc2-ai'))||cleanKey(localStorage.getItem('diet-gem'))}catch(e){return''}};
function setKey(v){if(admLocked()){admNo();return}const k=cleanKey(v);if(isGem(k)){localStorage.setItem('diet-gem',k);if(isGem(cleanKey(localStorage.getItem('sc2-ai'))))localStorage.removeItem('sc2-ai')}else{localStorage.removeItem('diet-gem');if(k)localStorage.setItem('sc2-ai',k);else localStorage.removeItem('sc2-ai')}GEMM=null;const el=$('kIn');if(el)el.value=k;const m=$('kMsg');if(m)m.innerHTML=keyMsg(k);savedMark();toast(k?'המפתח נשמר':'המפתח נמחק')}
const keyMsg=k=>!k?'':isGem(k)?(k.length<30?`⚠️ המפתח קצר מדי (${k.length} תווים). כנראה הועתק רק חלק ממנו.`:`✓ נשמר כמפתח Gemini של Google (${k.length} תווים, מתחיל ב-${k.slice(0,4)}… ומסתיים ב-…${k.slice(-4)}). הצילומים ינותחו על ידי Gemini.`):!k.startsWith('sk-ant-')?'⚠️ לא זיהיתי את המפתח. מפתח Claude מתחיל ב-sk-ant-, ומפתח Gemini מתחיל ב-AIza.':k.length<80?`⚠️ המפתח קצר מדי (${k.length} תווים במקום כ-100). כנראה הועתק רק חלק ממנו.`:`✓ המפתח נראה תקין (${k.length} תווים, מסתיים ב-…${k.slice(-4)}).`;
let SDK=null;
// Gemini: למי שיש מפתח של Google. בוחרים את דגם ה-flash העדכני מתוך הרשימה שהמפתח רואה
let GEMM=null;const GEMU='https://generativelanguage.googleapis.com/v1beta/';
async function gemModel(k){if(GEMM)return GEMM;let L=[];try{const r=await fetch(GEMU+'models?pageSize=200',{headers:{'x-goog-api-key':k}});if(r.status===400||r.status===401||r.status===403)throw new Error('KEY');const j=await r.json();L=(j.models||[]).filter(m=>(m.supportedGenerationMethods||[]).includes('generateContent')).map(m=>m.name.replace('models/',''))}catch(e){if(e.message==='KEY')throw new Error('Google דחתה את מפתח ה-Gemini: הוא לא תקין, בוטל, או שה-Gemini API לא מופעל בו.')}
 const ok=L.filter(n=>/^gemini-/.test(n)&&!/image|tts|audio|live|embed|vision|thinking|exp|lite/.test(n));const ver=n=>parseFloat((n.match(/gemini-(\d+(\.\d+)?)/)||[])[1]||0);
 const fl=ok.filter(n=>/flash/.test(n)).sort((a,b)=>ver(b)-ver(a)||(/preview/.test(a)-/preview/.test(b))||a.length-b.length);
 return GEMM=L.includes('gemini-flash-latest')?'gemini-flash-latest':fl[0]||ok.sort((a,b)=>ver(b)-ver(a))[0]||'gemini-flash-latest'}
async function gemini(k,content,schema,system){const model=await gemModel(k);
 const parts=content.map(c=>c.type==='image'?{inline_data:{mime_type:c.source.media_type,data:c.source.data}}:{text:c.text});
 parts.push({text:'החזר רק JSON תקין, בלי טקסט נוסף ובלי סימוני קוד, בדיוק לפי הסכמה הזו (JSON Schema):\n'+JSON.stringify(schema)});
 let r;try{r=await fetch(GEMU+'models/'+model+':generateContent',{method:'POST',headers:{'x-goog-api-key':k,'content-type':'application/json'},body:JSON.stringify({system_instruction:{parts:[{text:system}]},contents:[{role:'user',parts}],generationConfig:{responseMimeType:'application/json',temperature:.2,maxOutputTokens:8000}})})}catch(e){throw new Error('אין חיבור לאינטרנט.')}
 if(!r.ok){let m='';try{m=(await r.json()).error.message||''}catch(e){}
  if(r.status===429)throw new Error('הגעת למגבלת השימוש של Gemini. אפשר לנסות שוב בעוד דקה.');
  if(r.status===400&&/API key/i.test(m)||r.status===401||r.status===403)throw new Error('Google דחתה את מפתח ה-Gemini: הוא לא תקין, בוטל, או שה-Gemini API לא מופעל בו.');
  if(r.status===404)GEMM=null;throw new Error('שגיאה מ-Gemini: '+m.slice(0,140))}
 const j=await r.json(),cd=(j.candidates||[])[0];if(!cd||!cd.content)throw new Error('Gemini לא החזיר תשובה לתמונה הזו. אפשר לנסות תמונה אחרת.');
 return aiJSON((cd.content.parts||[]).map(p=>p.text||'').join(''))}
function aiJSON(t){t=String(t||'').trim().replace(/^```(?:json)?/,'').replace(/```$/,'').trim();
 try{return JSON.parse(t)}catch(e){const a=t.indexOf('{'),b=t.lastIndexOf('}');try{return JSON.parse(t.slice(a,b+1))}catch(e2){throw new Error('לא הצלחתי להבין את התשובה. אפשר לנסות שוב.')}}}
const gemParts=(content,schema)=>content.map(c=>c.type==='image'?{inline_data:{mime_type:c.source.media_type,data:c.source.data}}:{text:c.text}).concat([{text:'החזר רק JSON תקין, בלי טקסט נוסף ובלי סימוני קוד, בדיוק לפי הסכמה הזו (JSON Schema):\n'+JSON.stringify(schema)}]);
// שרת מתווך: המפתח יושב בשרת, והטלפון צריך רק קוד גישה קצר. ריק = כבוי
const AIP0='https://tourmaline-cactus-232373.netlify.app/ai';
let AIP='';try{if(localStorage.getItem('diet-aip')==='1')AIP=AIP0}catch(e){}
// בודקים פעם בטעינה אם השרת כבר באוויר. עד אז האפליקציה עובדת כרגיל עם מפתח אישי
const DEV=()=>{try{let d=localStorage.getItem('diet-dev');if(!d){d=Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('');localStorage.setItem('diet-dev',d)}return d}catch(e){return'nodev'}};
let AIKIND='photo';
fetch(AIP0,{method:'POST',headers:{'content-type':'application/json','x-diet-dev':DEV()},body:'{"ping":1}'}).then(r=>{if(r.status!==200&&r.status!==503)return;const on=r.status===200;try{localStorage.setItem('diet-aip',on?'1':'0')}catch(e){}AIP=on?AIP0:'';const c=on||!!KEY();if(c!==CAM){CAM=c;if(typeof render==='function')try{render()}catch(e){}}}).catch(()=>{});
const PASS=()=>{try{return(localStorage.getItem('diet-pass')||'').trim()}catch(e){return''}};
const aiReady=()=>!!KEY()||!!AIP;
async function proxyCall(body){let r;try{r=await fetch(AIP,{method:'POST',headers:{'content-type':'application/json','x-diet-dev':DEV()},body:JSON.stringify(body)})}catch(e){throw new Error('אין חיבור לאינטרנט.')}
 let j={};try{j=await r.json()}catch(e){}
 if(r.status===429&&(j.error==='dev_limit'||j.error==='cap')){const e=new Error(j.error==='cap'?'הגענו לתקרת הצילומים של היום.':'השתמשת ב-2 הצילומים של היום.');e.lim=1;throw e}
 if(!r.ok)throw new Error(j.message||(r.status===401?'קוד הגישה שגוי.':r.status===429?'יותר מדי בקשות. אפשר לנסות שוב בעוד דקה.':r.status===413?'התמונה גדולה מדי. אפשר לצלם שוב.':'שגיאה בשרת ה-AI ('+r.status+').'));return j}
async function viaProxy(content,schema,system){const kind=AIKIND;AIKIND='photo';const j=await proxyCall({system,kind,parts:gemParts(content,schema)});if(kind!=='labs'&&kind!=='watch'&&j.left!=null)toast(j.left>1?`📸 נשארו לך עוד ${j.left} צילומים היום`:j.left===1?'📸 נשאר לך עוד צילום 1 היום':'📸 זה היה הצילום האחרון להיום');if(!j.text)throw new Error('ה-AI לא החזיר תשובה לתמונה הזו. אפשר לנסות תמונה אחרת.');return aiJSON(j.text)}
async function setPass(v){if(admLocked()){admNo();return}v=(v||'').trim();try{v?localStorage.setItem('diet-pass',v):localStorage.removeItem('diet-pass')}catch(e){}savedMark();const m=$('pMsg');if(!m)return;if(!v){m.textContent='';return}m.textContent='בודק…';
 try{await proxyCall({ping:1});m.textContent='✓ הקוד נכון. צילום צלחת, בדיקות ותוויות עובדים בלי מפתח.'}catch(e){m.textContent='⚠️ '+e.message}}
async function claude(content,schema,system){const k=KEY();if(!k&&AIP)return viaProxy(content,schema,system);AIKIND='photo';if(!k)throw new Error('הצילום עוד לא זמין. אפשר להוסיף ידנית.');
 if(isGem(k))return gemini(k,content,schema,system);
 SDK=SDK||(await import('https://esm.sh/@anthropic-ai/sdk@1.25.0')).default;
 const client=new SDK({apiKey:k,dangerouslyAllowBrowser:true});
 const req={model:'claude-opus-5-5',max_tokens:8000,betas:['server-side-fallback-2026-07-01'],fallbacks:'default',
  output_config:{effort:'low',format:{type:'json_schema',schema}},system,messages:[{role:'user',content}]};
 let res;try{res=await client.beta.messages.create(req)}catch(e){
  if(e instanceof SDK.AuthenticationError)throw new Error(!k.startsWith('sk-ant-')?'המפתח שהודבק אינו מפתח Claude. מפתח תקין מתחיל ב-sk-ant-. אפשר לתקן במסך "אני".':k.length<80?'המפתח הועתק רק בחלקו. צריך להעתיק אותו שוב במלואו ולהדביק במסך "אני".':'Anthropic דחתה את המפתח: הוא נמחק, בוטל, או שייך לחשבון אחר. צריך ליצור מפתח חדש ב-console.anthropic.com ולהדביק במסך "אני".');
  if(e instanceof SDK.RateLimitError)throw new Error('יותר מדי בקשות. אפשר לנסות שוב בעוד דקה.');
  if(e instanceof SDK.APIConnectionError)throw new Error('אין חיבור לאינטרנט.');
  if(e instanceof SDK.APIError)throw new Error('שגיאה מ-Claude: '+(e.message||'').slice(0,120));throw e}
 if(res.stop_reason==='refusal')throw new Error('ה-AI לא יכול לעזור עם הבקשה הזו.');
 const t=res.content.filter(c=>c.type==='text').map(c=>c.text).join('');try{return JSON.parse(t)}catch(e){throw new Error('לא הצלחתי להבין את התשובה. אפשר לנסות שוב.')}}
function shrink(file,m=1400){return new Promise((ok,no)=>{const im=new Image();im.onload=()=>{const sc=Math.min(1,m/Math.max(im.width,im.height));const c=document.createElement('canvas');c.width=im.width*sc;c.height=im.height*sc;c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(im.src);ok(c.toDataURL('image/jpeg',.82).split(',')[1])};im.onerror=()=>no(new Error('לא הצלחתי לקרוא את התמונה'));im.src=URL.createObjectURL(file)})}
const img=d=>({type:'image',source:{type:'base64',media_type:'image/jpeg',data:d}});
let camCb=null;function pickPhoto(cb,gallery){camCb=cb;(gallery?$('gal'):$('cam')).click()}
['cam','gal'].forEach(id=>$(id).onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f&&camCb){const cb=camCb;camCb=null;cb(f)}});

// ===== סל הקניות החכם: מחירים ושליחה =====
let CART=null,cartLoading=null;
const cartBase=()=>location.origin+'/smart-cart/';
const region=()=>{try{return localStorage.getItem('sc2-region')||'center'}catch(e){return'center'}};
function loadCart(){if(CART)return Promise.resolve(CART);if(cartLoading)return cartLoading;
 cartLoading=fetch(cartBase()+`data-${region()}.json`).then(r=>{if(!r.ok)throw 0;return r.json()}).then(d=>CART=d).catch(()=>{cartLoading=null;throw new Error('לא הצלחתי לטעון את המחירים מסל הקניות החכם.')});return cartLoading}
const stem=w=>w.length>3?w.replace(/(יות|ות|ים|ה|י)$/,''):w;
function cartMatch(q){const D=CART;const ws=q.split(/\s+/).filter(Boolean);if(!ws.length)return null;
 const hit=p=>ws.every(w=>p[1].includes(w)||p[1].includes(stem(w)));
 const rx=ws.map(w=>new RegExp('(^|[\\s"\'(])'+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'($|[\\s,.)])'));
 const whole=p=>rx.every(x=>x.test(p[1])),lead=p=>p[1].startsWith(ws[0]+' ')||p[1]===ws[0],sc=p=>(lead(p)?2:0)+(whole(p)?1:0);
 const gs=D.p.filter(p=>p[0].startsWith('g:')&&hit(p)).sort((a,b)=>sc(b)-sc(a));
 const c=D.p.filter(p=>!p[0].startsWith('g:')&&hit(p));if(!gs.length&&!c.length)return null;
 const cov=p=>p[4].filter(Boolean).length;c.sort((a,b)=>sc(b)-sc(a)||cov(b)-cov(a)||a[1].length-b[1].length);
 if(gs.length&&(sc(gs[0])>=(c.length?sc(c[0]):0)||sc(gs[0])>=1))return gs[0];return c[0]}
// כל המוצרים שמתאימים לשם, בציון ההתאמה הגבוה ביותר: מהם בוחרים את הזול בכל רשת
const CANDC={};
function cartCands(k){if(CANDC[k])return CANDC[k];const f=FOODS[k],ws=f.q.split(/\s+/).filter(Boolean);
 const hit=p=>ws.every(w=>p[1].includes(w)||p[1].includes(stem(w)));const rx=ws.map(w=>new RegExp('(^|[\\s"\'(])'+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'($|[\\s,.)])'));
 const sc=p=>(p[1].startsWith(ws[0]+' ')||p[1]===ws[0]?2:0)+(rx.every(x=>x.test(p[1]))?1:0);
 let c=CART.p.filter(hit);if(!c.length)return CANDC[k]=[];const b=Math.max(...c.map(sc));c=c.filter(p=>sc(p)===b);
 if(f.pack){const e=c.filter(p=>p[1].includes(String(f.pack)));if(e.length)c=e}
 return CANDC[k]=c.slice(0,80)}
function cheapest(p){let b=null;p[4].forEach((v,i)=>{if(v&&CART.chains[i]?.ok&&(!b||v<b.v))b={v,n:CART.chains[i].n}});return b}
function cartQty(k,g,p){const f=FOODS[k];if(p[3])return Math.max(.5,Math.ceil(g/1000*2)/2);
 if(f.pack)return Math.max(1,Math.ceil(g/f.u/f.pack));const sz=p[7]&&p[7][0];return Math.max(1,Math.ceil(g/((sz||.5)*1000)))}
async function sendToCart(list){await loadCart();let items=[];try{items=JSON.parse(localStorage.getItem('sc2-items')||'[]')}catch(e){}
 let n=0,miss=[];list.forEach(({k,g})=>{const p=cartMatch(FOODS[k].q);if(!p){miss.push(FOODS[k].n);return}const q=cartQty(k,g,p);
  const ex=items.find(x=>x.id===p[0]);if(ex)ex.qty=r(ex.qty+q,1);else items.push({id:p[0],name:p[1],qty:q,t:Date.now()});n++});
 localStorage.setItem('sc2-items',JSON.stringify(items));return{n,miss}}

// ===== ניווט =====
let TAB='today',selDay=null,mtab='labs';
const TITLES={today:'היום',menu:'תפריט שבועי',shop:'סל מוצרים',metrics:'המדדים שלי',profile:'הפרופיל שלי'};
function go(t){if(t!=='profile'&&TAB==='profile')UNL=0;TAB=t;document.querySelectorAll('#tabs button').forEach(b=>b.setAttribute('aria-current',b.dataset.t===t?'page':'false'));$('hTitle').textContent=TITLES[t];render();scrollTo({top:0,behavior:'instant'})}
$('tabs').onclick=e=>{const b=e.target.closest('button');if(b)go(b.dataset.t)};
$('hAv').onclick=()=>peopleSheet();
$('fab').onclick=()=>CAM?plateSheet():manualSheet();
// רגיל או מלא: מחליף את המוצר בכל המנות (חוץ מהמנות שהמשתמש בנה בעצמו), כולל השם
const verOf=v=>{const p=P(),x=(p.vers||{})[v.b];return x&&FOODS[x]&&!(p.fit===false&&FOODS[x].t.includes('fit'))?x:p.versDef==='reg'?v.reg:v.b};
let VSIG='';function applyVers(){const M={};VERS.forEach(v=>{const k=verOf(v);if(k!==v.b)M[v.b]=k});const sig=JSON.stringify(M);if(sig===VSIG)return false;VSIG=sig;
 MEALS.forEach(m=>{if(m.user)return;if(!m.i0){m.i0=m.i;m.n0=m.n}m.i=m.i0.map(([k,g])=>[M[k]||k,g]);let n=m.n0;Object.values(M).forEach(k=>{const r=VNAME[k];if(r&&m.i.some(([x])=>x===k))n=n.replace(r[0],r[1])});m.n=n});ALTC={};return true}
function setFit(on){P().fit=on;VSIG='';applyVers();ALTC={};if(ME.plan){rebuildFrom();refit()}save();render()}
function setVer(b,k){const p=P();if(b==='*'){p.versDef=k;p.vers={}}else(p.vers=p.vers||{})[b]=k;if(applyVers()&&ME.plan){rebuildFrom();refit()}save();render()}
// ===== שערים חוסמים (לפי הנחיות משרד הבריאות): במצבים האלה לא בונים תפריט ולא נותנים יעד קלוריות, אלא מפנים לליווי מקצועי =====
const gate=()=>{const p=P();return p.ed?'ed':(p.diag||[]).includes('ckd')?'ckd':null};
function gateView(g){return g==='ed'?`<div class="card"><h2>💛 כאן עוצרים, מתוך אכפתיות</h2><p>כשיש או הייתה הפרעת אכילה, ספירת קלוריות ויעדי משקל עלולים להזיק. לכן האפליקציה לא מציגה תפריט ולא יעדים.</p><p>זה נפוץ ואפשר לטפל בזה. הכתובות הנכונות:</p><ul class="small" style="line-height:1.8;padding-inline-start:18px"><li><b>רופא המשפחה בקופת החולים</b>, שמפנה למרפאה להפרעות אכילה</li><li><b>ער"ן, עזרה ראשונה נפשית: 1201</b> (חינם, אנונימי, גם בצ׳אט)</li><li>במצב חירום: <b>101</b> או חדר מיון</li></ul><p class="tiny muted">זה סומן בפרופיל, ואפשר לשנות שם.</p><button class="btn full" onclick="go('profile')">לפרופיל</button></div>`
 :`<div class="card"><h2>⚕️ מחלת כליות: צריך תפריט מדיאטנית כליות</h2><p>בתזונה למחלת כליות מגבילים חלבון, אשלגן, זרחן ונתרן בשילוב שרק דיאטנית כליות יכולה לקבוע. מאכלים שנחשבים בריאים לרוב האנשים (קטניות, טחינה, עלים ירוקים) עלולים להזיק כאן.</p><p>לכן האפליקציה לא בונה תפריט במצב הזה. הכתובת: <b>הנפרולוג ודיאטנית הכליות בקופת החולים</b>.</p><p class="small">מה שכן אפשר כאן: מעקב משקל ומדדים בלשונית "מדדים".</p><button class="btn full" onclick="go('metrics')">למדדים</button></div>`}
function render(){DPC={};syncCustom();const p=P();if(applyVers()&&ME.plan)refit();$('hAv').textContent=(p.name||'?').trim()[0]||'?';
 const d=new Date();$('hSub').textContent=`${p.name?p.name+' · ':''}יום ${DFULL[d.getDay()]}, ${d.getDate()}.${d.getMonth()+1}`;
 $('fab').classList.toggle('hide',TAB==='profile'||!CAM);
 document.querySelector('#tabs [data-t=profile]')?.classList.toggle('need',!bmr(p));
 if(!bmr(p)&&TAB!=='profile'){$('view').innerHTML=welcome();return}
 const gt=gate();if(gt&&TAB!=='profile'&&TAB!=='metrics'){$('fab').classList.add('hide');$('view').innerHTML=gateView(gt);return}
 buildWeek();menuMig();shabSync();treatSync();kosherFix();({today:vToday,menu:vMenu,shop:vShop,metrics:vMetrics,profile:vProfile})[TAB]()}
const phU=(c,w,h)=>PHOTO[c]?`https://images.unsplash.com/${PHOTO[c].id}?w=${w}&h=${h}&fit=crop&q=72&auto=format`:'';
function welcome(){const f=(c,ic,h,t)=>`<div class="wrow"><img src="${phU(c,160,160)}" alt="" loading="lazy"><div><b>${ic} ${h}</b><div class="small muted">${t}</div></div></div>`;
 return `<section class="wel"><img class="welbg" src="${phU('welcome',900,1100)}" alt="" onerror="this.remove()"><div class="welx">
 <div class="weltag">${hello()}</div><h1>דיאטה שנבנית<br>רק בשבילך</h1>
 <p class="welsub">לפי הגוף שלך, בדיקות הדם שלך והאוכל שאהוב עליך</p>
 <button class="btn welgo full" onclick="go('profile')">✨ בונים את הפרופיל האישי שלי <span aria-hidden="true">←</span></button>
 <button class="btn full" style="margin-top:8px;background:rgba(255,255,255,.85)" onclick="codeRestoreSheet()">🔐 יש לי קוד אישי</button>
 <button class="btn sm" style="margin-top:6px;background:none;border:0;text-decoration:underline" onclick="termsSheet()">תנאי שימוש ופרטיות</button>
 <div class="welmd">⚕️ לא מחליף רופא או דיאטנית</div></div></section>
 <div class="card">${f('labneh','🩺','לפי המדדים הרפואיים שלך','סוכר, כולסטרול, בלוטת התריס, תרופות ואלרגיות')}
 ${f('hummus_plate','❤️','מהאוכל שאהוב עליך','המנות לבחירתך, ואנחנו מחשבים כמה לאכול מכל אחת')}
 ${f('fruit','🎯','מותאם לכל אחד','גיל, משקל, אימונים, שעות עבודה, כשרות, צמחוני וללא גלוטן')}
 <div class="welall">הכל במקום אחד: פרופיל אישי, מדדים רפואיים ותפריט מהאוכל שאהוב עליך</div></div>`}

// ===== גיליון תחתון =====
const sheet=$('sheet');
function openSheet(html){$('sheetBody').innerHTML=html;if(!sheet.open)sheet.showModal()}
const closeSheet=()=>sheet.close();
// ===== נעילת מנהל: מפתח ה-AI, קוד הגישה, טעינת קבצים ומחיקת אדם. נפתח רק עם קוד שהבעלים קבע. בכל טלפון בנפרד =====
let UNL=0,UNLT=0;const ADMH=()=>{try{return localStorage.getItem('diet-admin')||''}catch(e){return''}};
const admLocked=()=>!!ADMH()&&!(UNL&&Date.now()-UNLT<10*60e3);
async function pinHash(v){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('diet-admin:'+v));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
const mask=k=>k?'••••••'+String(k).slice(-4):'';
function admSheet(mode){openSheet(`<h2>🔒 ${mode==='set'?'קביעת קוד מנהל':'פתיחה עם קוד מנהל'}</h2><p class="small">${mode==='set'?'קוד של 4 עד 6 ספרות שרק '+G('אתה יודע','את יודעת')+'. בלעדיו אי אפשר '+(CAM?'לשנות את מפתח ה-AI, ':'')+'לטעון קובץ או למחוק אדם בטלפון הזה.':'ההגדרות האלה נעולות. רק מי שיודע את הקוד יכול לשנות אותן.'}</p>
 <input class="in" id="adP" type="password" inputmode="numeric" maxlength="6" placeholder="קוד" autocomplete="off">${mode==='set'?'<input class="in" id="adP2" type="password" inputmode="numeric" maxlength="6" placeholder="שוב, לאישור" style="margin-top:8px" autocomplete="off">':''}
 <p class="tiny" id="adM"></p><button class="btn pri full" onclick="admGo('${mode}')">${mode==='set'?'🔒 לקבוע ולנעול':'🔓 לפתוח'}</button>`);setTimeout(()=>$('adP')&&$('adP').focus(),50)}
async function admGo(mode){const v=$('adP').value.trim(),m=$('adM');if(!/^\d{4,6}$/.test(v)){m.textContent='4 עד 6 ספרות';return}
 if(mode==='set'){if(v!==$('adP2').value.trim()){m.textContent='הקודים לא זהים';return}localStorage.setItem('diet-admin',await pinHash(v));UNL=0;closeSheet();render();toast('🔒 נעול. רק עם הקוד אפשר לשנות');return}
 if(await pinHash(v)!==ADMH()){m.textContent='❌ קוד שגוי';$('adP').value='';return}UNL=1;UNLT=Date.now();closeSheet();render();toast('🔓 פתוח ל-10 דקות, או עד שיוצאים מהמסך')}
function admLock(){UNL=0;render();toast('🔒 נעול')}
function admOff(){if(admLocked())return;if(!confirm('להסיר את קוד המנהל? ההגדרות לא יהיו נעולות.'))return;localStorage.removeItem('diet-admin');UNL=0;render()}
const admNo=()=>{toast('🔒 נעול. פותחים עם קוד המנהל במסך "אני" › הגדרות');return true};
// ===== בחירת התפריט שלי: כל המנות האפשריות, בתמונות. ❤️ = אוהב/ת ומכין/ה, 🚫 = לא בשבילי =====
let MPS='b',MPD=0,MPQ='';
const MPSL=[['b','בוקר'],['l','צהריים'],['s','ביניים'],['d','ערב'],['t','פינוק'],['x','חלבון']];
function mpList(sl){let L;if(sl==='x')L=PROTX.map(mealById).filter(m=>m&&mealOK0(m)&&slotOK(m,'s'));else{const U=new Set();for(let i=0;i<7;i++)poolFor(sl,addDays(TODAY(),i),false,true).forEach(m=>U.add(m));L=[...U]}
 return L.sort((a,b)=>(mLove(b)-mLove(a))||(mBan(a)-mBan(b))||(!!b.user-!!a.user)||(sl==='b'?SAND.has(b.id)-SAND.has(a.id):0))}
function menuPick(sl){if(sl)MPS=sl;MPQ='';openSheet(`<h2>❤️ בחירת התפריט שלי</h2><p class="muted small" style="margin-top:-4px">לחיצה אחת: ❤️ אהוב עליי. עוד לחיצה: 🚫 לא בשבילי. שלישית: מבטל. כשיש לפחות 3 מנות ❤️ בארוחה, התפריט נבנה רק מהן. מה שמסומן 🚫 לא יופיע.</p>
 <div class="seg mpseg" role="tablist">${MPSL.map(([k,n])=>`<button id="mpt_${k}" aria-pressed="${k===MPS}" onclick="MPS='${k}';drawMP()">${n}<small id="mpc_${k}"></small></button>`).join('')}</div>
 <input class="in" id="mpq" placeholder="🔎 חיפוש מנה" oninput="MPQ=this.value.trim();drawMP()" style="margin:10px 0 4px">
 <div id="mpTip" class="tiny"></div><div class="mpg" id="mpG"></div>
 <button class="btn full sm" style="margin-top:10px" onclick="closeSheet();dishSheet()">✍️ אחר: מנה ש${G('אני מכין','אני מכינה')} ולא מופיעה כאן</button>
 <button class="btn pri full" style="margin-top:8px" onclick="closeSheet()">✓ סיימתי, לבנות לי תפריט</button>`);drawMP()}
function drawMP(){MPSL.forEach(([k])=>{const b=$('mpt_'+k);if(b)b.setAttribute('aria-pressed',k===MPS);const n=mpList(k).filter(mLove).length,c=$('mpc_'+k);if(c)c.textContent=n?' '+n+'❤️':''});
 const L=mpList(MPS).filter(m=>!MPQ||m.n.includes(MPQ)),nl=L.filter(mLove).length;
 const w=MPS==='x'?'בתוספת החלבון':'ב'+MPSL.find(x=>x[0]===MPS)[1];$('mpTip').innerHTML=nl>=3?`<span style="color:var(--ok)">✓ ${nl} מנות ❤️: ${w} יופיעו רק הן</span>`:nl?`עוד ${3-nl} ❤️, ו${w} יופיעו רק המנות שבחרת. עד אז הן יופיעו הכי הרבה.`:'סמנו ❤️ על מנות שאתם באמת אוכלים ויודעים להכין';
 $('mpG').innerHTML=L.map(m=>{const st=mLove(m)?'love':mBan(m)?'ban':'';return `<button class="mp ${st}" onclick="mpTap('${m.id}')" aria-pressed="${!!st}"><span class="mpi">${phImg(m,240,170)||`<span class="mpe">${m.e}</span>`}</span><span class="mpb">${st==='love'?'❤️':st==='ban'?'🚫':'＋'}</span><span class="mpn">${esc(m.n)}</span>${BUY.has(m.id)?'<span class="tiny">🛍️ קונים בחוץ</span>':m.user?'<span class="tiny">⭐ המנה שלי</span>':''}</button>`}).join('')||'<p class="muted">לא נמצאו מנות</p>'}
function mpTap(id){const p=P(),b=baseId(id),L=new Set(p.mealLike||[]),B=new Set(p.mealBan||[]);
 if(L.has(b)){L.delete(b);B.add(b)}else if(B.has(b))B.delete(b);else L.add(b);
 p.mealLike=[...L];p.mealBan=[...B];MPD=1;save();drawMP()}
sheet.addEventListener('close',()=>{if(!MPD)return;MPD=0;ALTC={};if(ME.plan){rebuildFrom();refit()}save();render();toast('התפריט נבנה מחדש לפי הבחירה שלך')});
sheet.addEventListener('click',e=>{if(e.target===sheet)closeSheet()});

// ===== מסך: היום =====
function eatenOn(d){return ME.log.filter(x=>x.date===d).reduce((a,x)=>({k:a.k+(+x.k||0),p:a.p+(+x.p||0)}),{k:0,p:0})}
function ring(v,max,col,size=148,sw=14){const rr=(size-sw)/2,c=2*Math.PI*rr,pc=Math.min(1,v/Math.max(max,1));
 return `<svg viewBox="0 0 ${size} ${size}"><circle cx="${size/2}" cy="${size/2}" r="${rr}" stroke="var(--card2)" stroke-width="${sw}"/><circle cx="${size/2}" cy="${size/2}" r="${rr}" stroke="${col}" stroke-width="${sw}" stroke-dasharray="${c}" stroke-dashoffset="${c*(1-pc)}"/></svg>`}
const nowM=()=>{const d=new Date();return d.getHours()*60+d.getMinutes()};
const num=x=>Math.round(x).toLocaleString('en-US');
const hello=()=>{const h=new Date().getHours();return h<5?'לילה טוב':h<12?'בוקר טוב':h<17?'צהריים טובים':h<21?'ערב טוב':'לילה טוב'};
// כל מה שקורה היום, לפי שעה. k: סוג האירוע, i: מספר הארוחה בתפריט, done: סומן כבוצע
function dayEvents(d,day){const R=dplan(d),sg=sugarIssue(),lv=levo(),p=P(),ev=[];
 ev.push({t:R.wake,e:lv?'💊':'⏰',k:lv?'pill':'info',h:lv?esc((p.meds||[]).find(x=>/תירוק|thyrox|eltrox/i.test(x))||'הכדור לבלוטת התריס'):'קימה',s:lv?'עם הקימה, על בטן ריקה, עם כוס מים. אוכל וקפה אחרי 30-60 דקות · ⚕️ לבדוק מול רופא / דיאטנית':''});
 if(day)ordered(day).forEach(([m,i,t])=>{const M=mealById(m.id);if(!M||t>9000)return;const main=ENG.MAIN.has(m.slot),N=ENG.nut(m.a);
  ev.push({t,e:M.e,M,k:'meal',sl:m.slot,i,done:ME.log.some(x=>x.pk===d+'#'+i),h:esc(M.n),lab:SLOT[m.slot],kc:r(N.k),pr:r(N.p),s:[mealTime(day,m).post?'זו גם ארוחת ההתאוששות מהאימון':'',sg&&main?'ירקות וחלבון קודם, פחמימה בסוף. אחר כך 10 דקות הליכה':''].filter(Boolean).join(' · ')})});
 R.W.forEach(w=>{if(w.s!=null)ev.push({t:w.s,e:WORKOUTS[w.type][1],k:'work',wt:w.type,done:ME.workouts.some(x=>x.date===d&&x.type===w.type),h:`${wName(w)} · ${w.dur} דק׳`,lab:'אימון',s:''})});
 if(workDay(d)){const o=ENG.T2M(p.out),bk=ENG.T2M(p.back),bt=R.slots.find(x=>x.slot==='b').t;if(o!=null)ev.push({t:o,e:'🚗',k:'info',h:'יציאה לעבודה',s:bt>=o?'את ארוחת הבוקר לוקחים לדרך או לעבודה':''});if(bk!=null)ev.push({t:bk,e:'🏠',k:'info',h:'חזרה הביתה',s:'משהו קטן עכשיו מונע נשנוש לפני ארוחת הערב'})}
 if(day&&KW()){const ms=day.meals.filter(x=>x.slot!=='x'&&!x.auto).map(x=>({M:mealById(x.id),t:mealTime(day,x).t})).filter(o=>o.t!=null),lm=ms.filter(o=>isMeat(o.M)).sort((a,b)=>b.t-a.t)[0];
  if(lm&&lm.t+KW()*60<R.lastEat)ev.push({t:lm.t+KW()*60,e:'🥛',k:'info',h:'מעכשיו אפשר שוב מוצרי חלב',s:`${KW()} ${KW()===1?'שעה':'שעות'} אחרי הארוחה הבשרית`})}
 if(R.dairy)ev.push({t:R.dairy,e:'🥛',k:'info',h:'מעכשיו אפשר מוצרי חלב, סידן וברזל',s:'4 שעות אחרי הכדור'});
 ev.push({t:R.lastEat,e:'🌙',k:'info',h:'מכאן רק מים או תה בלי סוכר',s:'3 שעות בלי אוכל לפני השינה'+(sg?' עוזרות לסוכר של הבוקר':'')});
 ev.push({t:R.bed,e:'😴',k:'info',h:'שינה',s:+p.sleep&&+p.sleep<7?'פחות מ-7 שעות שינה מעלה רעב ומקשה על איזון הסוכר':''});
 return ev.sort((a,b)=>a.t-b.t)}
const inTxt=m=>m<=0?'עכשיו':m<60?`בעוד ${m} דק׳`:`בעוד ${Math.floor(m/60)}:${String(m%60).padStart(2,'0')} שע׳`;
// הדבר הבא: פעולה אחת ברורה
function nextCard(d,ev){const n=nowM(),act1=e=>(e.k==='meal'||e.k==='work')&&!e.done,x=ev.find(e=>act1(e)&&e.t>=n-150)||ev.find(e=>e.t>=n),late=ev.filter(e=>e.k==='meal'&&!e.done&&e.t<n-150);
 if(!x)return `<div class="card next"><div class="eyebrow">היום הסתיים</div><div class="nt">לילה טוב 🌙</div><div class="small muted">מחר בבוקר מחכה כאן סדר יום חדש.</div></div>`;
 let act='';if(x.k==='meal')act=`<button class="btn pri full" style="margin-top:12px" onclick="toggleEat('${d}',${x.i})">✓ אכלתי</button><button class="swapx" onclick="altSheet('${d}',${x.i})">🔄 החלפת ארוחה</button><button class="btn full sm" style="margin-top:8px" onclick="${CAM?'plateSheet()':'manualSheet()'}">${CAM?'📸':'✍️'} אכלתי משהו אחר</button>`;
 else if(x.k==='work')act=`<button class="btn pri full" style="margin-top:12px" onclick="planDone('${d}','${x.wt}')">✓ סיימתי, לרשום את האימון</button>`;
 return `<div class="card next${phOf(x.M)?' hasph':''}"${x.sl?` data-s="${x.sl}"`:''}>${phOf(x.M)?`<div class="nph">${phImg(x.M,760,380)}</div>`:''}<div class="row"><span class="eyebrow grow">הדבר הבא${x.lab?' · '+x.lab:''}</span><span class="pill">${ENG.M2T(x.t)} · ${x.t<n-20?'מחכה לסימון':inTxt(x.t-n)}</span></div>
 <div class="row" style="margin-top:8px;align-items:flex-start"><span class="nem">${x.e}</span><div class="grow"><div class="nt">${x.h}</div>${x.kc?`<div class="small muted tnum">${x.kc} קל׳ · ${x.pr} ג׳ חלבון</div>`:''}${x.s?`<div class="small muted">${x.s}</div>`:''}</div></div>${act}
 ${late.length?`<div class="tiny" style="margin-top:10px">⏳ ${late.length===1?'ארוחה אחת מוקדמת יותר עוד לא סומנה':late.length+' ארוחות מוקדמות יותר עוד לא סומנו'}. אפשר לסמן למטה בסדר היום.</div>`:''}</div>`}
function dayCard(d,day,ev){const R=dplan(d),sg=sugarIssue(),lv=levo(),p=P(),n=d===TODAY()?nowM():-1;ev=ev||dayEvents(d,day);let h=`<div class="card"><h2>סדר היום</h2><div class="tl">`,put=n<0;
 const nowEl=()=>`<div class="nowl"><span>עכשיו ${ENG.M2T(n)}</span></div>`;
 ev.forEach(e=>{if(!put&&e.t>n){h+=nowEl();put=true}
  h+=`<div class="ev${n>=0&&e.t<=n&&!(e.k==='meal'&&!e.done)?' past':''}${e.done?' ok':''}"${e.sl?` data-s="${e.sl}"`:''}><time>${ENG.M2T(e.t)}</time><i>${e.M?phImg(e.M,96):''}${e.e}</i><div class="grow"><b>${e.h}</b>${e.s?`<span>${e.s}</span>`:''}${e.k==='meal'&&!e.done?`<button class="swapx" onclick="altSheet('${d}',${e.i})">🔄 החלפת ארוחה</button>`:''}</div>${e.k==='meal'?`<button class="done" aria-pressed="${!!e.done}" onclick="toggleEat('${d}',${e.i})" aria-label="אכלתי">✓</button>`:''}</div>`});
 if(!put)h+=nowEl();h+='</div>';
 if((p.work||'desk')==='desk'||p.work==='mix')h+=`<div class="note small"><b>🪑 בעבודה: לקום כל חצי שעה ל-2-3 דקות הליכה</b>${sg?'הפסקות הליכה קצרות מורידות את הסוכר אחרי האוכל יותר מעמידה במקום.':'ישיבה רצופה מורידה את השריפה היומית.'}</div>`;
 if(R.W.some(w=>w.s==null))h+=`<p class="tiny">לאימון של היום אין שעה. אפשר להוסיף שעה באימונים הקבועים (מסך "אני"), ואז הארוחות יסתדרו סביבו.</p>`;
 if(lv||sg)h+=`<p class="tiny" style="margin-top:8px">${lv?'ארוחת הבוקר נבנית בלי מוצרי חלב וסויה בגלל הכדור. ':''}${sg?'בלי משקאות ממותקים ומיצים. ':''}${MD}</p>`;
 return h+'</div>'}
// תובנות השבוע: 7 הימים האחרונים עד אתמול
// רצף: ימים רצופים שבהם נרשם אוכל בטווח סביר סביב היעד (85%-110%). היום נספר רק אם כבר הושלם
function streak(){const t=TODAY(),ok=d=>{const T=targets(d),E=eatenOn(d);return!!T&&E.k>=T.kcal*.85&&E.k<=T.kcal*1.1};let n=ok(t)?1:0;for(let i=1;i<=90;i++){if(ok(addDays(t,-i)))n++;else break}return n}
// "אכלתי שוב": מה שנרשם ידנית, בצילום או בחוץ ב-14 הימים האחרונים, בלחיצה אחת
function againList(){const t=TODAY(),from=addDays(t,-14),seen=new Set(),L=[];[...ME.log].reverse().forEach(x=>{if(x.src==='plan'||x.date<from||x.date>=t||!x.name||seen.has(x.name))return;seen.add(x.name);L.push(x)});return L.slice(0,12)}
function againSheet(){const L=againList(),y=addDays(TODAY(),-1);openSheet(`<h2>🔁 אכלתי שוב</h2><p class="muted small">מה שנרשם בשבועיים האחרונים. לחיצה מוסיפה להיום.</p>${L.map((x,i)=>`<div class="meal"><div class="em">${({photo:'📸',out:'🍽️',sweet:'🍫'})[x.src]||'✍️'}</div><div class="grow"><div class="t">${esc(x.name)}</div><div class="k">${r(x.k)} קל׳ · ${r(x.p)} ג׳ חלבון · ${x.date===y?'אתמול':fmtD(x.date)}</div></div><button class="btn sm pri" onclick="againAdd(${i})">+ הוספה</button></div>`).join('')}`)}
function againAdd(i){const x=againList()[i];if(!x)return;ME.log.push({id:'l'+Date.now(),date:TODAY(),at:Date.now(),name:x.name,k:x.k,p:x.p,src:x.src==='photo'?'manual':x.src});save();closeSheet();render();toast('נרשם להיום')}
function weekIns(){const t=TODAY(),D=[];for(let i=1;i<=7;i++){const d=addDays(t,-i),T=targets(d),E=eatenOn(d);if(T)D.push({d,T,E,full:E.k>=.6*T.kcal})}
 const F=D.filter(x=>x.full),out=[],sm=ENG.smooth(ME.weights),p=P();
 {const st=streak();if(st>=2)out.push({c:'#ff9500',n:`🔥 ${st}`,l:'ימים ברצף ביעד',s:st>=7?'שבוע שלם ויותר. זה כבר הרגל':'כל יום ביעד מאריך את הרצף'})}
 if(F.length>=2){const hit=F.filter(x=>Math.abs(x.E.k-x.T.kcal)<=x.T.kcal*.1).length,ap=F.reduce((a,x)=>a+x.E.p,0)/F.length,tp=F.reduce((a,x)=>a+x.T.protein,0)/F.length,ak=F.reduce((a,x)=>a+x.E.k-x.T.kcal,0)/F.length;
  out.push({c:'var(--acc)',n:`${hit}/${F.length}`,l:'ימים ביעד הקלוריות',s:Math.abs(ak)<=60?'ממוצע כמעט בדיוק על היעד':ak>0?`בממוצע ${num(ak)} קל׳ מעל היעד`:`בממוצע ${num(-ak)} קל׳ מתחת ליעד`});
  out.push({c:'var(--pro)',n:`${r(ap)} ג׳`,l:'חלבון ממוצע ליום',s:ap>=tp*.9?'מצוין, זה מה ששומר על השריר':`חסרים כ-${r(tp-ap)} ג׳ ליום. יוגורט יווני או 2 ביצים סוגרים את זה`})}
 else out.push({c:'var(--acc)',n:`${F.length}/7`,l:'ימים עם יומן מלא',s:'כשמסמנים ✓ על הארוחות יומיים ומעלה, כאן יופיעו תובנות אמיתיות'});
 const done=ME.workouts.filter(x=>x.date>=addDays(t,-7)&&x.date<t).length,plan=(p.sched||[]).reduce((a,s)=>a+(s.days||[]).length,0);
 if(plan||done)out.push({c:'var(--acc2)',n:plan?`${done}/${plan}`:String(done),l:'אימונים שנרשמו',s:plan&&done<plan?'אימון שלא נרשם לא נספר בשריפה':'כל הכבוד על ההתמדה'});
 if(sm&&sm.perWeek!=null){const w=sm.perWeek,good=p.goal==='lose'?w<-.05:p.goal==='gain'?w>.05:Math.abs(w)<.2;
  out.push({c:good?'var(--ok)':'var(--warn)',n:`<bdi dir="ltr">${w>0?'+':'−'}${Math.abs(r(w,2))}</bdi>`,l:'ק"ג בשבוע (מגמה)',s:p.goal==='lose'?(w<-.9?'מהר מדי, כדאי מעקב שבועי':good?'בכיוון הנכון':'עוד לא זז. נותנים לזה שבועיים'):good?'בכיוון הנכון':'לא בכיוון המטרה'})}
 {const ws=D.map(x=>wCups(x.d)).filter(Boolean);if(ws.length>=2){const a=ws.reduce((x,y)=>x+y,0)/ws.length,g=waterGoal(t);out.push({c:'#0a84ff',n:`${r(a,1)}`,l:'כוסות מים ביום',s:a>=g-.5?'שותה מספיק':`היעד ${g}. בקבוק ליד המחשב עוזר`})}}
 if(ME.pkg&&ME.pkg.total)out.push({c:'var(--md)',n:nis(Math.round(ME.pkg.total)),l:'סל השבוע',s:ME.pkg.chain?'ב'+esc(ME.pkg.chain):''});
 return `<div class="sec">השבוע שלך</div><div class="hs">${out.map(o=>`<div class="ins" style="--c:${o.c}"><b class="tnum">${o.n}</b><em>${o.l}</em><span>${o.s}</span></div>`).join('')}</div>`}
// ===== מים: כ-30 מ"ל לכל ק"ג משקל, ועוד כוס לכל חצי שעה של אימון. כוס = 250 מ"ל =====
const wCups=d=>(ME.water||{})[d]||0;
function waterGoal(d){const kg=+P().w||70,dur=dplan(d).W.reduce((a,w)=>a+(w.dur||0),0);return Math.max(6,Math.min(14,Math.round(kg*30/250)+Math.round(dur/30)))}
function waterTap(i){const d=TODAY(),n=wCups(d);ME.water=ME.water||{};ME.water[d]=i===n-1?n-1:i+1;save();const el=$('wCard');if(el)el.outerHTML=waterCard(d);else render()}
function waterCard(d){const n=wCups(d),g=waterGoal(d),cnt=Math.max(g,n+1),kd=(P().diag||[]).includes('ckd'),R=dplan(d);
 const hint=n>=g?'סגרת את היעד של היום 💪':R.W.length&&!n?'יש היום אימון: כוס לפני, וכוס-שתיים אחרי':nowM()>R.lastEat&&n<g?'ערב: עוד כוס, אבל לא הרבה לפני השינה':'כוס מים לפני כל ארוחה עוזרת גם לשובע';
 return `<div class="card" id="wCard"><div class="row"><h2 class="grow" style="margin:0">💧 מים</h2><span class="pill tnum">${n}/${g} כוסות · ${(n*.25).toFixed(2).replace(/\.?0+$/,'')} ל׳</span></div>
 <div class="glasses">${Array.from({length:cnt},(_,i)=>`<button class="${i<n?'on':''}${i>=g?' ex':''}" onclick="waterTap(${i})" aria-label="כוס ${i+1}"></button>`).join('')}</div>
 <div class="tiny" style="margin-top:8px">${hint}. גם תה וקפה בלי סוכר נחשבים.${kd?` ${MD} במחלת כליות כמות השתייה נקבעת מול הרופא.`:''}</div></div>`}
// איפה השבת הזו: בבית, אצל משפחה, או בלי ארוחת שבת. נשמר לפי תאריך השישי
const SHM=[['home','🏠','אצלנו בבית','ארוחת שבת מהתפריט, והמוצרים ברשימת הקניות'],['away','👨‍👩‍👧','אצל משפחה או חברים','אותה ארוחה גדולה, בלי לקנות מוצרי שבת'],['none','➖','השבוע בלי ארוחת שבת','שישי ושבת כמו ימי חול, בלי חיסכון']];
const shabLbl=d=>{const x=SHM.find(m=>m[0]===shabMode(d));return x[1]+' '+x[2]};
function shabPick(f){return `<div class="grid3" style="gap:6px">${SHM.map(([k,e,n])=>`<button class="chip" style="min-width:0;padding:8px 4px;margin:0;line-height:1.3" aria-pressed="${shabMode(f)===k}" onclick="setShabW('${f}','${k}')">${e}<br>${n}</button>`).join('')}</div>`}
function shabSheet(d){const f=shabFri(d);openSheet(`<h2>🕯️ איפה השבת הזו?</h2><p class="muted small">שישי ${fmtD(f)}. הבחירה רק לשבת הזו, ובשבוע הבא חוזרים ל"אצלנו בבית".</p>${SHM.map(([k,e,n,t])=>`<button class="btn full" style="text-align:start;margin-bottom:8px;${shabMode(f)===k?'border-color:var(--acc2)':''}" onclick="setShabW('${f}','${k}');closeSheet()">${e} <b>${n}</b>${shabMode(f)===k?' ✓':''}<div class="tiny">${t}</div></button>`).join('')}`)}
function setShabW(f,k){ME.shabW=ME.shabW||{};if(k==='home')delete ME.shabW[f];else ME.shabW[f]=k;Object.keys(ME.shabW).forEach(x=>{if(x<addDays(TODAY(),-14))delete ME.shabW[x]});save();render()}
// כרטיס שבת: בא׳-ה׳ כמה נחסך, בשישי טיפים לשולחן
function shabCard(d,T){if(!shabOn()||inTrip(d)||!T)return'';const w=wd(d),p=P(),f=shabFri(d),md=shabMode(d);
 const ask=w===4||w===5?`<div class="card"><h2>🕯️ איפה השבת הזו?</h2>${shabPick(f)}</div>`:'';if(md==='none')return ask;
 if(w<=4&&T.shab>0)return ask+`<div class="card" onclick="shabSheet('${d}')" style="cursor:pointer"><div class="row"><span style="font-size:26px">🕯️</span><div class="grow"><b>היום נחסכות ${T.shab} קל׳ לשבת</b><div class="tiny">עד סוף היום נחסכו השבוע ${T.shab*(w+1)} קל׳. כל החיסכון חוזר בארוחת שישי בערב, ב-${shabTime()}. השבת: ${shabLbl(d)} ›</div></div></div></div>`;
 if(w<=4)return ask;
 if(w===5)return ask+`<div class="card"><h2>🕯️ פינוק שבת${md==='away'?' אצל משפחה או חברים':''}</h2><p class="small" style="margin:0 0 8px">${T.shab>0?`השבוע חסכת <b>${T.shab*5} קל׳</b>, והן מחכות לך בארוחת הערב (${shabTime()}).`:`ארוחת הערב ב-${shabTime()} היא הארוחה הגדולה של היום.`}</p>
 ${md==='away'?'<div class="small">🍽️ צלחת אחת: חצי סלטים, חלבון בגודל כף יד ותוספת אחת</div><div class="small">🙂 לא חייבים לטעום מכל מנה. אפשר לומר "היה מעולה, אני '+G('מלא','מלאה')+'"</div>':''}<div class="small">🥗 קודם הסלטים, אחר כך העוף או הדג, ובסוף החלה</div><div class="small">🍞 פרוסת חלה אחת, ולא מהסל כל הערב</div><div class="small">🍰 העוגה בתפריט: פרוסה אחת, אחרי הארוחה ולא במקומה</div><div class="small">🚶 הליכה קצרה אחרי הארוחה עוזרת לגוף</div>
 ${sugarIssue()?`<div class="note small" style="margin-top:8px">בגלל הסוכר בדם: חלה ועוגה רק אחרי האוכל, ולא על בטן ריקה. ${MD}</div>`:''}</div>`;
 return''}
function vToday(){const d=TODAY(),T=targets(d),E=eatenOn(d),day=ME.plan.days.find(x=>x.date===d),N=notes(),p=P(),trip=inTrip(d);
 const left=T.kcal-E.k,W=dayWorkouts(d),sm=ENG.smooth(ME.weights),pc=Math.min(100,Math.round(E.k/T.kcal*100));
 let h=`<section class="hero" data-s="${(m=>m<660?'b':m<960?'l':m<1140?'s':'d')(nowM())}"><div class="grow"><div class="eyebrow">${hello()}${p.name?', '+esc(p.name):''}</div>
 ${Math.abs(left)<=30&&E.k>0?`<div class="hnum">✓</div><div class="hsub">יום ביעד!</div>`:`<div class="hnum tnum">${num(Math.abs(left))}</div><div class="hsub">${left>=0?'קלוריות נשארו היום':'קלוריות מעל היעד'}</div>`}
 <div class="tiny tnum" style="margin-top:6px">${num(E.k)} מתוך ${num(T.kcal)}${T.ex?` · כולל ${r(T.ex*.85)} על אימון`:''}${T.watch?' · ⌚ לפי השעון':''}${(st=>st>=2?` · 🔥 ${st} ימים ברצף`:'')(streak())}</div></div>
 <div class="ring sm">${ring(E.k,T.kcal,'url(#g1)',120,12)}<svg width="0" height="0" style="position:absolute"><defs><linearGradient id="g1"><stop offset="0" stop-color="var(--acc)"/><stop offset="1" stop-color="var(--acc2)"/></linearGradient></defs></svg><div class="c"><div><div class="big tnum">${pc}%</div><div class="tiny">מהיעד</div></div></div></div></section>
 <div class="bento"><div class="tile"><span>חלבון</span><b class="tnum">${r(E.p)}<small>/${T.protein} ג׳</small></b><div class="bar p"><i style="width:${Math.min(100,E.p/T.protein*100)}%"></i></div></div>
 <div class="tile" onclick="workoutSheet()"><span>אימון היום</span>${W.length?`<b class="tnum">${W.reduce((a,w)=>a+burn(w,T.kg).gross,0)}<small> קל׳</small></b><em>${W.map(w=>WORKOUTS[w.type][1]+' '+wName(w)).join(', ')}</em>`:`<b>מנוחה</b><em>+ הוספת אימון</em>`}${T.watch?`<em>⌚ ${num(T.watch.steps)} צעדים · ${num(T.watch.active)} קל׳ פעילות</em>`:''}</div>
 <div class="tile" onclick="mtab='w';go('metrics')"><span>משקל</span><b class="tnum">${sm?r(sm.now,1):(+p.w||'—')}<small> ק"ג</small></b><em>${sm&&sm.perWeek!=null?`${sm.perWeek>0?'↑':'↓'} ${Math.abs(r(sm.perWeek,2))} בשבוע`:+p.goalW?`יעד ${p.goalW}`:'+ שקילה'}</em></div></div>`;
 const ev=trip?null:dayEvents(d,day);if(ev)h+=nextCard(d,ev);h+=waterCard(d);
 const lg=ME.cgm[ME.cgm.length-1];if(lg&&Date.now()-lg[0]<3*36e5)h+=`<div class="card" onclick="mtab='g';go('metrics')"><div class="row"><span style="font-size:26px">📈</span><div class="grow"><b>סוכר עכשיו: ${lg[1]} mg/dL</b><div class="tiny">נמדד ב-${hm(lg[0])} · ${gluTxt(lg[1])}</div></div></div></div>`;
 if(wd(d)===shopDay()&&!(ME.pkg&&ME.pkg.to>=addDays(d,1))&&!trip)h+=`<div class="card" onclick="go('shop')" style="cursor:pointer"><div class="row"><span style="font-size:28px">📦</span><div class="grow"><b>היום יום קניות</b><div class="tiny">החבילה לשבוע מוכנה: ${weekList().filter(x=>FOODS[x.k].q&&!pantry().includes(x.k)).length} מוצרים. לחיצה לפרטים ולהזמנה.</div></div></div></div>`;
 h+=shabCard(d,T);h+=trip?tripCard(d):dayCard(d,day,ev);
 h+=weekIns();
 // אימונים
 h+=`<div class="card"><h2>אימונים היום <button class="btn sm act" onclick="workoutSheet()">+ הוספה</button></h2>`;
 h+=W.length?W.map(w=>{const b=burn(w,T.kg),X=WORKOUTS[w.type];return `<div class="kv"><span>${X[1]} ${wName(w)} · ${w.km?w.km+' ק"מ':''}${w.km&&w.min?' · ':''}${w.min||!w.km?b.min+' דק׳':''} · ${INTENS[w.int]}${w.planned?' <span class="tiny">(מתוכנן)</span>':''}${b.src==='watch'?' <span class="tiny">⌚ מהשעון</span>':b.src==='calib'?' <span class="tiny">⌚ לפי האימונים שלך</span>':''}</span><b>${b.gross} קל׳</b></div>`}).join(''):'<p class="muted small">אין אימון מתוכנן היום.</p>';
 if(W.length){const pre=day&&day.meals.find(m=>m.slot==='pre'),post=day&&day.meals.find(m=>m.slot==='post');
  h+=pre?`<div class="note"><b>⚡ לפני: ${esc(mealById(pre.id).n)}</b><span class="small muted">60-90 דקות לפני: פחמימה קלה לעיכול ומעט חלבון, בלי הרבה שומן וסיבים.</span></div>`:`<div class="note"><b>⚡ לפני: לא צריך לאכול</b><span class="small muted">אימון קצר לא דורש פחמימה לפני${sugarIssue()?', וזה גם עדיף לאיזון הסוכר':''}. אם רעבים: חצי פרי או כמה שקדים.</span></div>`;
  h+=`<div class="note"><b>💪 אחרי: ${post?esc(mealById(post.id).n):'חלבון ופחמימה'}</b><span class="small muted">עד שעתיים אחרי: 25-40 ג׳ חלבון ופחמימה כדי לבנות שריר ולמלא אנרגיה.</span></div>`}
 h+='</div>';
 // ארוחות
 if(!trip&&!(p.mealLike||[]).length)h+=`<button class="mpcta" onclick="menuPick()"><img src="${phU('welcome',700,300)}" alt="" loading="lazy" onerror="this.remove()"><span><b>❤️ המנות שלך</b><small>התפריט ייבנה רק ממה שאתם אוהבים ומכינים</small></span></button>`;
 h+=`<div class="card"><h2>${trip?'מה אכלתי היום':'הארוחות של היום'}</h2>${day&&!trip?ordered(day).map(([m,i])=>mealRow(day,m,i,true)).join(''):''}
 ${ME.log.filter(x=>x.date===d&&x.src!=='plan').map(x=>`<div class="meal"><div class="em">${({photo:'📸',out:'🍽️',sweet:'🍫'})[x.src]||'✍️'}</div><div class="grow"><div class="t">${esc(x.name)}</div><div class="k">${r(x.k)} קל׳ · ${r(x.p)} ג׳ חלבון</div></div><button class="done" aria-pressed="true" onclick="delLog('${x.id}')" aria-label="מחק">✕</button></div>`).join('')}
 ${CAM?`<div class="grid2" style="margin-top:10px"><button class="btn" onclick="plateSheet()">📸 צילום צלחת</button><button class="btn" onclick="manualSheet()">✍️ הוספה ידנית</button></div>`:`<button class="btn full" style="margin-top:10px" onclick="manualSheet()">✍️ אכלתי משהו אחר: הוספה ידנית</button>`}
 ${againList().length?`<button class="btn full" style="margin-top:8px" onclick="againSheet()">🔁 אכלתי שוב: מהשבועיים האחרונים</button>`:''}
 <div class="grid3 quick" style="margin-top:8px">${trip?'':`<button class="btn qph" onclick="fridgeSheet()"><img src="${phU('fridge',300,200)}" alt="" loading="lazy" onerror="this.remove()"><span>מה יש במקרר</span></button>`}<button class="btn qph" onclick="sweetSheet()"><img src="${phU('croissant',300,200)}" alt="" loading="lazy" onerror="this.remove()"><span>בא לי מתוק</span></button><button class="btn qph" onclick="outSheet()"><img src="${phU('restaurant',300,200)}" alt="" loading="lazy" onerror="this.remove()"><span>אוכל בחוץ</span></button></div></div>`;
 // מעקב שבועי
 const lc=ME.checkins[ME.checkins.length-1];if(!lc||(Date.now()-new Date(lc.date))/864e5>=6.5)h+=`<div class="card"><h2>הגיע הזמן למעקב שבועי</h2><p class="muted small">שקילה קצרה ושתי שאלות, והאפליקציה תכוונן את היעד לשבוע הבא.</p><button class="btn pri full" onclick="checkinSheet()">להתחיל</button></div>`;
 if(N.length)h+=`<div class="card"><h2>חשוב לדעת</h2>${N.slice(0,3).map(noteEl).join('')}${N.length>3?`<button class="btn sm" onclick="mtab='n';go('metrics')">עוד ${N.length-3} הערות</button>`:''}</div>`;
 $('view').innerHTML=h}
const noteEl=n=>`<div class="note${n.md?' medn':''}"><b>${esc(n.h)}</b>${esc(n.t)}${n.md?'<div style="margin-top:6px">'+MD+'</div>':''}</div>`;
function mealRow(day,m,i,check){const M=mealById(m.id);if(!M)return'';const N=ENG.nut(m.a),n={k:r(N.k),p:r(N.p)},key=day.date+'#'+i,done=ME.log.some(x=>x.pk===key),sg=sugarIssue();
 return `<div class="meal${phOf(M)?' hasph':''}" data-s="${m.slot}">${phOf(M)?`<div class="mph">${phImg(M,720,300)}</div>`:''}<div class="em">${M.e}</div><div class="grow"><div class="slot">${(t=>t.t!=null?ENG.M2T(t.t)+' · ':'')(mealTime(day,m))}${SLOT[m.slot]}${kTag(M)}${mealTime(day,m).post?' · אחרי האימון':''}${m.left?' · ♻️ מהסיר של אתמול':BUY.has(M.id)?' · 🛍️ קונים בעבודה':PREP[M.id]?` · ⏱ ${PREP[M.id]} דק׳`:''}</div><div class="t">${esc(M.n)}</div>
 <div class="k">${n.k} קל׳ · ${n.p} ג׳ חלבון · ${r(N.c)} ג׳ פחמימה${sg?` · <span style="color:${N.gl<(ENG.MAIN.has(m.slot)?20:12)?'var(--ok)':'var(--warn)'}">עומס סוכר ${glTxt(N.gl,ENG.MAIN.has(m.slot))}</span>`:''}</div>${BUY.has(M.id)&&M.h?`<div class="ing">🛍️ איך להזמין: ${esc(M.h)}</div><div class="tiny">${(q=>q<.85?`💡 היום לאכול בערך ${q<.6?'חצי':q<.72?'שני שלישים':'שלושה רבעים'} מהמנה, כדי להישאר ביעד. `:'')(m.a.reduce((x,y)=>x+y[1],0)/M.i.reduce((x,y)=>x+y[1],0))}הקלוריות הן הערכה למנה כזו.</div>`:`<div class="ing">${m.a.map(([k,g])=>`${amountTxt(k,g)} ${esc(FOODS[k].n.replace(/ \(.*\)/,''))}${cookedTxt(k,g)}`).join(' · ')}</div>`}
 ${BUY.has(M.id)&&!M.h?`<div class="tiny" style="margin-top:4px">${BUYTIP} הכמויות כאן הן הערכה.</div>`:SHABA.has(M.id)?`<div class="tiny" style="margin-top:4px">${AWAYTIP}</div>`:''}${done||inTrip(day.date)?'':(A=>A.length?`<div class="alts"><span class="tiny">או ${A.length===1?'אפשרות נוספת':`עוד ${A.length} אפשרויות`} (כבר מחושבות ליעד של היום):</span>${A.map(o=>{const X=mealById(o.id);return `<button onclick="pickAlt('${day.date}',${i},'${o.id}')">${phT(X,46)}<b>${esc(X.n)}</b><em class="tnum">${r(o.N.k)} קל׳ · ${r(o.N.p)} ג׳ חלבון</em></button>`}).join('')}<button class="more swapx" onclick="altSheet('${day.date}',${i})">🔄 החלפת ארוחה: כל האפשרויות</button></div>`:'')(altsFor(day.date,i,3))}</div>
 ${check?`<button class="done" aria-pressed="${done}" onclick="toggleEat('${day.date}',${i})" aria-label="אכלתי">✓</button>`:''}</div>`}
function toggleEat(d,i){const key=d+'#'+i,ex=ME.log.find(x=>x.pk===key);if(ex)ME.log=ME.log.filter(x=>x!==ex);else{const day=ME.plan.days.find(x=>x.date===d),m=day.meals[i],M=mealById(m.id),N=ENG.nut(m.a),n={k:r(N.k),p:r(N.p)};
 ME.log.push({id:'l'+Date.now(),pk:key,mid:M.id,date:d,at:Date.now(),name:M.n,k:n.k,p:n.p,src:'plan'})}save();render()}
function delLog(id){ME.log=ME.log.filter(x=>x.id!==id);save();render()}

// גיליון אימון
let WS={type:'run',int:1,min:30,km:'',days:[]};
const wName=w=>(w.name?esc(w.name):'')||WORKOUTS[w.type]?.[0]||w.type;
function workoutSheet(mode,pre){WS={type:'run',int:1,min:30,km:'',days:[],t:'',name:'',mode:mode||'log',...(pre?{type:pre.type,int:pre.int??1,min:+pre.min||30,km:pre.km||'',name:pre.name||''}:{})};drawWS()}
// האימון שתוכנן להיום: הטופס נפתח כבר עם הסוג והזמן שלו
function planDone(d,t){workoutSheet('log',dayWorkouts(d).find(w=>w.planned&&w.type===t))}
function drawWS(){const kg=+P().w||70,b=burn(WS,kg);
 openSheet(`<h2>${WS.mode==='sched'?'אימון קבוע בשבוע':'הוספת אימון'}</h2>
 ${WS.mode==='sched'||!(isIOS()||CAM)?'':`<div class="note small" style="margin-bottom:10px"><b>⌚ מהשעון</b>${isIOS()?`<button class="btn pri full sm" style="margin-top:6px" onclick="watchRun()">⌚ סנכרון מ-Apple Watch</button><button class="btn full sm" style="margin-top:6px" onclick="watchPaste()">📋 הדבקת נתונים מהשעון</button><button class="btn sm full" style="margin-top:6px" onclick="watchHelp()">איך מחברים? (פעם אחת)</button>`:''}${CAM?`<button class="btn ${isIOS()?'':'pri '}full sm" style="margin-top:6px" onclick="pickPhoto(watchGo,1)">📸 צילום מסך מאפליקציית השעון</button><div class="tiny">${isIOS()?'אפשר גם כך: ':''}מצלמים מסך של סיכום האימון (Samsung Health, Garmin, Apple כושר ועוד). לא נספר ב-2 הצילומים של היום.</div><div id="watchOut"></div>`:''}</div>`}
 <div class="wgrid">${Object.entries(WORKOUTS).map(([k,w])=>`<button aria-pressed="${WS.type===k}" onclick="WS.type='${k}';drawWS()"><span class="i">${w[1]}</span>${k==='other'?'✍️ אחר':w[0]}</button>`).join('')}</div>
 ${WS.type==='other'?`<label class="f"><span>איזה אימון?</span><input class="in" value="${esc(WS.name)}" placeholder="למשל: טיפוס, סקי, זומבה" oninput="WS.name=this.value"></label><p class="tiny" style="margin-top:-4px">את הקלוריות מחשבים לפי העוצמה שבוחרים כאן למטה.</p>`:''}
 <h3>עוצמה</h3><div class="seg">${INTENS.map((t,i)=>`<button aria-pressed="${WS.int===i}" onclick="WS.int=${i};drawWS()">${t}</button>`).join('')}</div>
 ${PACE[WS.type]?`<label class="f"><span>מרחק בק"מ (אם ממלאים, הדקות מחושבות לבד)</span><input class="in" type="number" inputmode="decimal" step="0.1" value="${WS.km}" oninput="WS.km=+this.value||'';WS.min=WS.km?0:30;upWS()"></label>`:''}
 <label class="f ${WS.km?'hide':''}" id="minL"><span>משך: <b id="minV">${WS.min}</b> דקות</span><input type="range" min="5" max="180" step="5" value="${WS.min||30}" oninput="WS.min=+this.value;upWS()"></label>
 ${WS.mode==='sched'?`<h3>באילו ימים?</h3><div>${DN.map((d,i)=>`<button class="chip" aria-pressed="${WS.days.includes(i)}" onclick="WS.days=WS.days.includes(${i})?WS.days.filter(x=>x!==${i}):[...WS.days,${i}];drawWS()">${d}</button>`).join('')}</div><label class="f"><span>באיזו שעה בדרך כלל? (כדי לתזמן את הארוחות סביב האימון)</span><input class="in" type="time" value="${WS.t||''}" onchange="WS.t=this.value"></label>`:''}
 <div class="card" style="text-align:center"><div class="bignum" id="wsK">${b.gross}</div><div class="muted small" id="wsN">קלוריות באימון (${b.net} מעבר למנוחה${WS.km?`, כ-${b.min} דקות`:''})</div></div>
 <button class="btn pri full" onclick="saveWS()">שמירה</button>`)}
function upWS(){const b=burn(WS,+P().w||70);$('wsK').textContent=b.gross;$('wsN').textContent=`קלוריות באימון (${b.net} מעבר למנוחה${WS.km?`, כ-${b.min} דקות`:''})`;const mv=$('minV');if(mv)mv.textContent=WS.min;$('minL').classList.toggle('hide',!!WS.km)}
const WSCH={type:'object',additionalProperties:false,required:['type','date','start','minutes','km','active_kcal','total_kcal','pace'],properties:{type:{type:'string',enum:Object.keys(WORKOUTS)},date:{type:'string'},start:{type:'string'},minutes:{type:'number'},km:{type:'number'},active_kcal:{type:'number'},total_kcal:{type:'number'},pace:{type:'string'}}};
async function watchGo(file){const o=$('watchOut');o.innerHTML='<p><span class="spin"></span> קורא את האימון…</p>';
 try{const d=await shrink(file,1600);AIKIND='watch';const x=await claude([img(d),{type:'text',text:`זה צילום מסך של אימון מאפליקציית כושר או שעון. type: סוג האימון מהרשימה (${Object.entries(WORKOUTS).map(([k,w])=>k+'='+w[0]).join(', ')}). date: YYYY-MM-DD (אם אין, ${TODAY()}). start: שעת התחלה HH:MM. minutes: זמן האימון בדקות (0:26:12 = 26.2). km: מרחק (0 אם אין). active_kcal: קלוריות פעילות (Active). total_kcal: סה"כ קלוריות (0 אם אין). pace: קצב ממוצע כמו שכתוב (ריק אם אין).`}],WSCH,'אתה קורא נתוני אימון ממסך במדויק, בלי להמציא.');
  const pace=(x.pace.match(/(\d+)['׳:](\d+)/)||[]);const pm=pace[1]?+pace[1]+pace[2]/60:(x.km?x.minutes/x.km:0);
  const int=PACE[x.type]&&pm?(pm>=PACE[x.type][0]-.3?0:pm>=PACE[x.type][1]-.3?1:2):1;
  const w={type:x.type,int,min:r(x.minutes,1),km:x.km||0,kcal:x.active_kcal||0,total:x.total_kcal||0,date:/^\d{4}-\d\d-\d\d$/.test(x.date)&&x.date<=TODAY()&&x.date>=addDays(TODAY(),-7)?x.date:TODAY(),id:'w'+Date.now()};
  {const m=/^(\d{1,2}):(\d\d)/.exec(x.start||''),t=m?new Date(w.date+'T'+m[1].padStart(2,'0')+':'+m[2]).getTime():NaN;w.at=isFinite(t)?t:Date.now()}
  if(ME.workouts.some(y=>y.date===w.date&&y.type===w.type&&Math.abs((+y.min||0)-w.min)<1)){closeSheet();toast('האימון הזה כבר רשום');return}
  ME.workouts.push(w);refit();save();closeSheet();render();toast(`נשמר: ${wName(w)} ${w.km?w.km+' ק"מ, ':''}${w.kcal} קל׳ פעילות`)}catch(e){o.innerHTML=`<div class="note">${errH(e)}</div>`}}
function saveWS(){const w={type:WS.type,int:WS.int,min:WS.km?0:WS.min,km:WS.km||0,...(WS.type==='other'&&WS.name.trim()?{name:WS.name.trim()}:{})};
 if(WS.mode==='sched'){if(!WS.days.length){toast('צריך לבחור לפחות יום אחד');return}P().sched.push({...w,days:WS.days,t:WS.t||''})}
 else{const d=TODAY();ME.workouts.push({...w,date:d,at:Date.now()-ENG.wMin(w)*6e4,id:'w'+Date.now()})}
 resync();save();closeSheet();render();toast('האימון נשמר, היעד עודכן')}

// גיליון ידני

// ===== צילום צלחת =====
const PLATE={type:'object',additionalProperties:false,required:['items','note'],properties:{note:{type:'string'},items:{type:'array',items:{type:'object',additionalProperties:false,required:['name','grams','kcal','protein'],properties:{name:{type:'string'},grams:{type:'number'},kcal:{type:'number'},protein:{type:'number'}}}}}};
let plateRes=null;
function plateSheet(){openSheet(`<h2>📸 צילום צלחת</h2><p class="muted">מצלמים את הצלחת מלמעלה, באור טוב. ה-AI יזהה מה יש בה ויעריך כמויות, קלוריות וחלבון. אחר כך אפשר לתקן.</p>
 <div class="grid2"><button class="btn pri" onclick="pickPhoto(plateGo)">📷 מצלמה</button><button class="btn" onclick="pickPhoto(plateGo,1)">🖼️ מהגלריה</button></div><div id="plateOut"></div>`)}
async function plateGo(file){const o=$('plateOut');o.innerHTML='<p><span class="spin"></span> ה-AI מסתכל על הצלחת…</p>';
 try{const d=await shrink(file);const res=await claude([img(d),{type:'text',text:'זו צלחת אוכל. זהה כל רכיב, הערך את המשקל בגרם לפי גודל הצלחת והכלים, וחשב קלוריות וחלבון לכל רכיב. כולל שמן ורטבים שנראים. שמות בעברית, קצרים. note: משפט אחד על ההערכה (למשל מה קשה לראות).'}],PLATE,'אתה דיאטן קליני שמעריך ארוחות מתמונה. מדויק ושמרני, לא מנחש רכיבים שלא רואים.');
  plateRes=res;drawPlate()}catch(e){o.innerHTML=`<div class="note">${errH(e)}</div>`}}
function drawPlate(){const R=plateRes,o=$('plateOut');const K=R.items.reduce((a,x)=>a+x.kcal,0),Pr=R.items.reduce((a,x)=>a+x.protein,0);
 o.innerHTML=`<div class="card" style="text-align:center"><div class="bignum">${r(K)}</div><div class="muted">קלוריות · ${r(Pr)} ג׳ חלבון</div></div>
 ${R.items.map((x,i)=>`<div class="kv"><span>${esc(x.name)} <span class="tiny">~${r(x.grams)} ג׳</span></span><span><input class="in" style="width:80px;min-height:36px;padding:4px 8px" type="number" value="${r(x.kcal)}" onchange="plateRes.items[${i}].kcal=+this.value;drawPlate()"> קל׳</span></div>`).join('')}
 <p class="tiny">${esc(R.note)} · זו הערכה מתמונה, הטעות יכולה להגיע ל-20%-30%.</p><button class="btn pri full" onclick="plateSave()">הוספה ליומן של היום</button>`}
function plateSave(){const R=plateRes;ME.log.push({id:'l'+Date.now(),date:TODAY(),at:Date.now(),name:R.items.map(x=>x.name).join(', ').slice(0,80),k:r(R.items.reduce((a,x)=>a+x.kcal,0)),p:r(R.items.reduce((a,x)=>a+x.protein,0)),src:'photo'});save();closeSheet();go('today');toast('נוסף ליומן')}

// ===== מסך: תפריט =====
function vMenu(){const days=ME.plan.days;selDay=selDay&&days.some(x=>x.date===selDay)?selDay:(days.find(x=>x.date===TODAY())||days[0]).date;
 const day=days.find(x=>x.date===selDay),T=targets(selDay);
  let h=`<div class="days">${days.map((x,i)=>`${i===7||i===14?`<span class="tiny" style="align-self:center;writing-mode:vertical-rl">${i===7?'שבוע הבא':'בעוד שבועיים'}</span>`:''}<button class="day" aria-pressed="${x.date===selDay}" onclick="selDay='${x.date}';render()">${DN[wd(x.date)]}<b>${fmtD(x.date).split('.')[0]}</b><span class="fl">${dayWorkouts(x.date).length?'🏃':''}${shabOn()&&wd(x.date)===5&&!inTrip(x.date)?{home:'🕯️',away:'👨‍👩‍👧',none:''}[shabMode(x.date)]:''}</span></button>`).join('')}</div>
 <div class="card"><h2>יום ${DFULL[wd(selDay)]}</h2>${shabOn()&&(wd(selDay)===5||wd(selDay)===6)&&!inTrip(selDay)?`<button class="btn sm full" style="margin:-4px 0 10px" onclick="shabSheet('${selDay}')">השבת: ${shabLbl(selDay)} · שינוי</button>`:''}
 <div class="grid3" style="text-align:center;margin-bottom:6px"><div><b>${day.k}</b><div class="tiny">מתוך ${T.kcal} קל׳</div></div><div><b>${day.p} ג׳</b><div class="tiny">חלבון (יעד ${T.protein})</div></div><div><b>${day.n.c} ג׳</b><div class="tiny">פחמימה</div></div>
 <div><b>${day.n.fib} ג׳</b><div class="tiny">סיבים</div></div><div><b>${day.n.f} ג׳</b><div class="tiny">שומן (${r(day.n.sat*9/day.k*100)}% רווי)</div></div><div><b style="color:${day.n.gl<=80?'var(--ok)':day.n.gl<=110?'var(--warn)':'var(--bad)'}">${day.n.gl}</b><div class="tiny">עומס סוכר יומי</div></div></div>
 <p class="tiny" style="margin:0 0 6px">כל המשקלים הם לפני בישול. עומס סוכר יומי עד 80 נחשב נמוך.</p>
  ${inTrip(selDay)?`<div class="note"><b>🏖️ יום חופשה</b>אין תפריט קבוע ביום הזה. במסך "היום" יש כללים קצרים והוספה ידנית של מה שאכלת.</div>`:ordered(day).map(([m,i])=>mealRow(day,m,i,false)).join('')}</div>`;
 h+=`<button class="btn full" onclick="if(confirm('לבנות תפריט חדש לשבועיים הקרובים?')){buildWeek(1);render()}">✨ תפריט חדש</button>`;
 $('view').innerHTML=h}
// מקור החלבון העיקרי במנה, כדי שהאפשרויות יהיו שונות זו מזו באמת
const mainP=m=>{let b='',bp=-1;m.i.forEach(([k,g])=>{const p=FOODS[k].v[1]*g;if(p>bp){bp=p;b=k}});return b};
let ALTC={};
function altsFor(d,i,n=3){const day=ME.plan.days.find(x=>x.date===d),m=day&&day.meals[i];if(!m)return[];const T=targets(d);
 const ck=[d,i,day.meals.map(x=>x.id).join(),T.kcal,T.protein,n,ME.pkg?ME.pkg.to:'',KW()].join('|');if(ALTC[ck])return ALTC[ck];
 const slot=m.slot==='x'?'s':m.slot,inDay=new Set(day.meals.map(x=>x.id)),di=ME.plan.days.indexOf(day);
 const recent=new Set(ME.plan.days.slice(Math.max(0,di-2),di).flatMap(x=>x.meals.map(y=>y.id)));
 const cur=mealById(m.id),used=new Set([cur&&mainP(cur)]);
 const kt=mealTime(day,m).t,kc=kCtx(day,i),pool=poolFor(slot,d,true).filter(x=>!inDay.has(x.id)&&(m.slot==='x'||m.auto||kOK(x,kt,kc))).map(x=>({x,s:mealScore(x)+stapleBonus(x)-(recent.has(x.id)?15:0)+(slot==='b'&&SAND.has(x.id)?40:0)-(!vegDiet()&&isHealth(x)&&!mLove(x)?40:0)})).sort((a,b)=>b.s-a.s);
 const pick=[];for(const pass of[0,1])for(const c of pool){if(pick.length>=n)break;if(pick.includes(c.x))continue;const mp=mainP(c.x);if(!pass&&used.has(mp))continue;used.add(mp);pick.push(c.x)}
 const out=pick.map(x=>{const c={date:d,meals:day.meals.map(y=>({id:y.id,slot:y.slot,auto:y.auto,left:y.left}))};c.meals[i].id=x.id;c.meals[i].left=0;fitDay(c);
  const f=c.meals.find(y=>y.id===x.id)||{a:x.i};return{id:x.id,a:f.a,N:ENG.nut(f.a)}});
 return ALTC[ck]=out}
function pickAlt(d,i,id){const day=ME.plan.days.find(x=>x.date===d),m=day.meals[i];m.id=id;m.left=0;fitDay(day);save();closeSheet();render();toast('הוחלף. הכמויות של היום עודכנו כדי להישאר ביעד')}
function altSheet(d,i){const day=ME.plan.days.find(x=>x.date===d),m=day.meals[i],M=mealById(m.id),A=altsFor(d,i,6),N=ENG.nut(m.a);
 const row=(x,a,Nn,now)=>`<div class="note"${now?' style="border-color:var(--acc2)"':''}><div class="row" style="align-items:flex-start">${phT(x,64)}<div class="grow"><b>${esc(x.n)}</b><div class="small muted tnum">${r(Nn.k)} קל׳ · ${r(Nn.p)} ג׳ חלבון${PREP[x.id]?` · ⏱ ${PREP[x.id]} דק׳`:BUY.has(x.id)?' · 🛍️ קונים':''}</div>
  <div class="tiny" style="margin-top:3px">${a.map(([k,g])=>`${amountTxt(k,g)} ${esc(FOODS[k].n.replace(/ \(.*\)/,''))}`).join(' · ')}</div></div></div>
  ${now?'<div class="tiny" style="margin-top:6px">✓ זה מה שבתפריט עכשיו</div>':`<button class="btn pri full sm" style="margin-top:8px" onclick="pickAlt('${d}',${i},'${x.id}')">לבחור את זה</button>`}</div>`;
 openSheet(`<h2>אפשרויות ל${SLOT[m.slot]}</h2><p class="muted small">כל האפשרויות כבר מחושבות בכמויות שמשאירות את היום ביעד הקלוריות והחלבון.${locked(d)?' בגלל שהחבילה כבר נקנתה, מוצגות רק מנות מהמוצרים שיש בבית.':''}</p>
 ${row(M,m.a,N,1)}${A.map(o=>row(mealById(o.id),o.a,o.N,0)).join('')||'<p class="muted">אין כרגע אפשרויות נוספות שמתאימות לארוחה הזו.</p>'}
 <h3>✍️ אחר</h3><input class="in" id="afQ" placeholder="🔎 חיפוש בכל המנות, למשל: פסטה, שניצל, סלט" oninput="altFind('${d}',${i})" autocomplete="off"><div id="afR"></div>
 <div class="grid2" style="margin-top:8px"><button class="btn sm" onclick="closeSheet();dishSheet()">➕ מנה שלי</button><button class="btn sm" onclick="closeSheet();menuPick('${m.slot==='x'?'x':m.slot==='pre'||m.slot==='post'?'s':m.slot}')">❤️ לבחור מנות קבועות</button></div>`)}
function altFind(d,i){const q=$('afQ').value.trim(),o=$('afR');if(q.length<2){o.innerHTML='';return}const day=ME.plan.days.find(x=>x.date===d),m=day.meals[i],kt=mealTime(day,m).t,kc=kCtx(day,i),inDay=new Set(day.meals.map(x=>x.id));
 const L=MEALS.filter(x=>!isCustom(x)&&!inDay.has(x.id)&&mealOK(x)&&x.n.includes(q)&&(m.slot==='x'||m.auto||kOK(x,kt,kc))).slice(0,8);
 o.innerHTML=L.map(x=>{const F=fitInto(d,i,x.id);return `<div class="note"><div class="row">${phT(x,48)}<div class="grow"><b class="small">${esc(x.n)}</b><div class="tiny tnum">${r(F.N.k)} קל׳ · ${r(F.N.p)} ג׳ חלבון${x.s.includes(m.slot)?'':' · בדרך כלל ל'+x.s.map(y=>SLOT[y]).join('/')}</div></div><button class="btn pri sm" onclick="pickAlt('${d}',${i},'${x.id}')">לבחור</button></div></div>`}).join('')||`<p class="tiny">לא מצאתי מנה כזו. אפשר להוסיף אותה כ"מנה שלי", והיא תיכנס לתפריט.</p>`}
function reroll(d,i){const day=ME.plan.days.find(x=>x.date===d),m=day.meals[i];seed=hash(d+i+Date.now());
 const kt=mealTime(day,m).t,kc=kCtx(day,i),nm=pickMeal(m.slot==='x'?'s':m.slot,new Set(day.meals.map(x=>x.id)),d,x=>kOK(x,kt,kc));if(nm){m.id=nm.id;m.left=0;fitDay(day);save();render()}}

// ===== מסך: קניות =====
const CATS=['🥦 ירקות','🍎 פירות','🥩 חלבון','🥛 חלב וגבינות','🌾 דגנים, לחם וקטניות','🥫 שימורים','🍪 מתוקים ופינוקים','🕯️ לשבת','🫒 שונות','🧻 אחר'];
const GROUP=k=>{const t=FOODS[k].t;if(['challah','kugel','chamin','gefilte','matbucha','eggsal','shabcake','yeastp'].includes(k))return'🕯️ לשבת';if(['tuna','sardine','crushed','corn','chickpea'].includes(k))return'🥫 שימורים';if(['croissant','choccookie','biscuit','yeastcake','cheesecake','brownie','icecream','rugelach','cerbar','milkchoc','halva','waffle','darkchoc'].includes(k))return'🍪 מתוקים ופינוקים';if(t.includes('meat')||t.includes('fish')||t.includes('egg')||k==='tofu'||k==='falafel')return'🥩 חלבון';if(t.includes('dairy'))return'🥛 חלב וגבינות';
 if(['oats','rice','quinoa','bulgur','buckwheat','pasta','bread','pita','tortilla','lbread','fcereal','corncake','speltcake','wbread','rpita','rpasta','wrice','brice','rtort','ricecake','lentil','chickpea','edamame','couscous','ptitim','cracker','gfbread','gfwrap','gfpasta','gfoats','spelt','rye','sour','roll'].includes(k))return'🌾 דגנים, לחם וקטניות';
 if(['banana','apple','orange','clementine','kiwi','grapefruit','berries','dates','lemon','avocado','pear','grapes','watermelon'].includes(k))return'🍎 פירות';
 if(['tomato','cucumber','pepper','onion','carrot','broccoli','zucchini','mushroom','lettuce','spinach','cabbage','gbeans','crushed','sweetp','potato','corn','peas','eggplant','cauli'].includes(k))return'🥦 ירקות';return'🫒 שונות'};
function weekList(w=pkgWin()){const t=w.from,e=w.to,m={};
 ME.plan.days.filter(d=>d.date>=t&&d.date<=e&&!inTrip(d.date)).forEach(d=>d.meals.filter(x=>!BUY.has(x.id)&&!SHABA.has(x.id)&&!(x.slot==='t'&&wd(d.date)===5&&shabMode(d.date)==='away')).forEach(x=>x.a.forEach(([k,g])=>{m[k]=(m[k]||0)+g/(YIELD[k]||1)})));// YIELD: כמה צריך לקנות כדי לקבל את המשקל הנאכל
 return Object.entries(m).map(([k,g])=>({k,g}))}
// ===== החבילה השבועית לסופר: קונים פעם אחת לשבוע, לפי התפריט =====
const shopDay=()=>P().shopDay??4;// ברירת מחדל: חמישי
const locked=d=>!!(ME.pkg&&d>=ME.pkg.from&&d<=ME.pkg.to);
// השבוע שהחבילה מכסה: מיום הקניות הבא (או אחרי החבילה שכבר נקנתה), 7 ימים
function pkgWin(){const t=TODAY();let d=ME.pkg&&ME.pkg.to>=t?addDays(ME.pkg.to,1):t;for(let i=0;i<7&&wd(d)!==shopDay();i++)d=addDays(d,1);return{from:d,to:addDays(d,6)}}
const pantry=()=>P().pantry||[];
function togPantry(k){const p=P(),a=p.pantry=p.pantry||[];const i=a.indexOf(k);i<0?a.push(k):a.splice(i,1);save();render()}
// שורות החבילה: מה קונים, כמה יחידות, ומחיר בכל רשת (מחירי מדף מהסל החכם)
// כמות לקנייה: מוצר במשקל נקנה לפי מה שצריך (בעיגול ל-100 גרם), מוצר ארוז לפי מספר אריזות
const pkgQty=(k,g,p)=>p[3]?Math.max(.1,Math.ceil(g/100)/10):cartQty(k,g,p);
function pkgLines(L){return L.map(x=>{const f=FOODS[x.k],p=CART?cartMatch(f.q):null,q=p?cartQty(x.k,x.g,p):null,by=[];
 if(CART)CART.chains.forEach((c,i)=>{if(!c.ok)return;let b=null;cartCands(x.k).forEach(pr=>{const v=pr[4][i];if(!v)return;const qq=pkgQty(x.k,x.g,pr),t=v*qq;if(!b||t<b.t)b={p:pr,q:qq,v,t}});if(b)by[i]=b});
 return{...x,p,q,by}})}
function pkgPrices(R){if(!CART)return[];const out=[];CART.chains.forEach((c,i)=>{if(!c.ok)return;let t=0,miss=[];R.forEach(r=>{const b=r.by[i];if(b)t+=b.t;else miss.push(FOODS[r.k].n)});out.push({i,n:c.n,u:c.u&&!/google\./.test(c.u)?c.u:'',t,miss})});
 const srt=(a,b)=>a.miss.length-b.miss.length||a.t-b.t,full=out.filter(x=>x.miss.length<=Math.max(1,Math.round(R.length*.06))).sort(srt);
 // אף רשת לא מכסה הכל: מציגים בכל זאת את הרשתות שמכסות הכי הרבה, עם מה שחסר בכל אחת
 if(full.length)return full;const part=out.filter(x=>x.miss.length<=R.length*.4).sort(srt);part.partial=1;return part}
const unitTxt=r=>r.p?(r.p[3]?(r.q<1?`${Math.round(r.q*1000)} ג׳`:`${+r.q.toFixed(1)} ק"ג`):`${r.q} יח׳`):amountTxt(r.k,r.g);
function vShop(){const w=pkgWin(),all=weekList(w).filter(x=>FOODS[x.k].q),L=all.filter(x=>!pantry().includes(x.k)),H=all.filter(x=>pantry().includes(x.k)),R=pkgLines(L),C=pkgPrices(R);
 const sel=C.find(x=>x.i===P().chain)||C[0];const wdN=DFULL[shopDay()];
 let h='';
 if(ME.pkg&&ME.pkg.to>=TODAY())h+=`<div class="card"><h2>✅ החבילה של השבוע נקנתה</h2><p class="small">${fmtD(ME.pkg.from)} עד ${fmtD(ME.pkg.to)}${ME.pkg.chain?' · '+esc(ME.pkg.chain):''}${ME.pkg.total?' · '+nis(ME.pkg.total):''}</p><p class="tiny">התפריט בימים האלה נעול למוצרים שקנית. גם "החלף" בתפריט בוחר רק ממה שיש בבית.</p><button class="btn sm" onclick="if(confirm('לבטל את סימון הקנייה?')){ME.pkg=null;save();render()}">ביטול סימון</button></div>`;
 h+=`<div class="card"><h2>📦 החבילה השבועית לסופר</h2><p class="small"><b>${DFULL[wd(w.from)]} ${fmtD(w.from)} עד ${DFULL[wd(w.to)]} ${fmtD(w.to)}</b> · ${L.length} מוצרים · כל מה שצריך לתפריט של השבוע, בקנייה אחת.</p>
 <div class="row" style="flex-wrap:wrap;gap:4px;margin:6px 0"><span class="tiny">יום קניות:</span>${DN.map((d,i)=>`<button class="chip" style="min-width:36px;min-height:36px;justify-content:center;padding:4px 7px;margin:1px" aria-pressed="${shopDay()===i}" onclick="setP('shopDay',${i},1)">${d}</button>`).join('')}</div>`;
 if(!CART)h+=`<button class="btn pri full" id="prBtn" onclick="showPrices()">₪ כמה תעלה החבילה בכל רשת?</button><p class="tiny" id="cartMsg">המחירים מגיעים מסל הקניות החכם (הורדה של כ-10MB בפעם הראשונה).</p>`;
 else if(!C.length)h+=`<p class="tiny" id="cartMsg">לא מצאתי רשת אחת שיש בה כמעט את כל החבילה. הסל החכם יודע לחלק את הקנייה בין כמה רשתות.</p><div class="grid2" style="margin-top:8px"><button class="btn pri" onclick="toCart()">📤 לסל החכם</button><button class="btn" onclick="copyPkg()">📋 העתק את החבילה</button></div>`;
 else{const top=C.slice(0,4),max=Math.max(...C.filter(x=>!x.miss.length).map(x=>x.t),0);
  h+=`<div style="margin-top:6px">${top.map(x=>`<button class="kv" style="width:100%;background:${x===sel?'var(--card2)':'none'};border:0;border-radius:12px;padding:8px;color:inherit;font:inherit;text-align:start" onclick="P().chain=${x.i};save();render()"><span>${x===sel?'◉':'○'} <b>${esc(x.n)}</b>${x===C[0]?` <span class="tiny" style="color:var(--ok)">${C.partial?'הכי הרבה מוצרים':'הכי זול'}</span>`:''}${x.miss.length?`<br><span class="tiny">חסר (קונים במקום אחר): ${esc(x.miss.slice(0,4).join(', '))}${x.miss.length>4?` ועוד ${x.miss.length-4}`:''}</span>`:''}</span><b>${nis(Math.round(x.t))}</b></button>`).join('')}</div>
  ${max&&C[0].t<max?`<p class="small" style="margin:6px 0">חיסכון של עד <b>${nis(Math.round(max-C[0].t))}</b> בשבוע לעומת הרשת היקרה. בערך ${nis(Math.round(C[0].t/7))} ליום.</p>`:''}
  ${C.partial?'<p class="tiny" style="margin:4px 0">אין רשת אחת שיש בה הכל, וזה רגיל. המחיר הוא רק על מה שיש בכל רשת. את החסרים קונים במקום אחר, או שהסל החכם מחלק בשבילך בין הרשתות.</p>':''}<p class="tiny" id="cartMsg">מחירי מדף מ-${esc(CART.today)} · אזור ${esc(CART.region)}. בלי מבצעים וכרטיס מועדון: אותם הסל החכם מחשב.</p>
  <div class="grid2" style="margin-top:8px">${sel.u?`<a class="btn pri" href="${sel.u}" target="_blank" rel="noopener" onclick="copyPkg()">🛍️ להזמנה ב${esc(sel.n)}</a>`:`<button class="btn pri" onclick="copyPkg()">📋 העתק את החבילה</button>`}<button class="btn" onclick="toCart()">📤 לסל החכם</button></div>
  ${sel.u?'<p class="tiny">הכפתור מעתיק את הרשימה ופותח את אתר הרשת. שם מחפשים כל מוצר ומוסיפים לסל.</p>':''}`}
 h+=`<button class="btn full" style="margin-top:8px" onclick="pkgBought()">✅ קניתי את החבילה</button></div>`;
 const groups={};R.forEach(x=>{(groups[GROUP(x.k)]=groups[GROUP(x.k)]||[]).push(x)});const XS=shopXList();XS.forEach(x=>{groups[x.g]=groups[x.g]||[]});
 Object.entries(groups).sort((a,b)=>CATS.indexOf(a[0])-CATS.indexOf(b[0])).forEach(([g,xs])=>{h+=`<div class="card"><h2>${g}</h2>${xs.sort((a,b)=>foodScore(b.k).s-foodScore(a.k).s).map(x0=>{const B=sel&&x0.by[sel.i],x=B?{...x0,p:B.p,q:B.q}:x0,f=FOODS[x.k],S=foodScore(x.k),v=B&&B.v;
  return `<div class="prod">${scoreEl(S.s)}<div class="grow" onclick="whySheet('${x.k}')"><div class="t">${esc(x.p?x.p[1]:f.n)}</div><div class="tiny">${x.p?`${unitTxt(x)} · לתפריט: ${amountTxt(x.k,x.g)}`:`לשבוע: ${amountTxt(x.k,x.g)}`}</div></div>${v?`<div class="price">${nis(v*x.q)}</div>`:''}<button class="btn sm" title="יש בבית" aria-label="יש לי בבית" onclick="togPantry('${x.k}')">🏠 יש</button></div>`}).join('')}${XS.filter(x=>x.g===g).map(xRow).join('')}<button class="btn sm xadd" onclick="shopAdd('${g}')">➕ אחר</button></div>`});
 h+=`<div class="card"><h2>➕ להוסיף משהו לרשימה</h2><p class="tiny" style="margin:0 0 6px">גם דברים שלא בתפריט: שימורים, פינוקים, ניקיון, כל דבר.</p><div>${CATS.map(g=>`<button class="chip" onclick="shopAdd('${g}')">${g}</button>`).join('')}</div></div>`;
 if(H.length)h+=`<div class="card"><h2>🏠 יש בבית (לא בחבילה)</h2><p class="tiny">מוצרים שתמיד יש לכם. לחיצה מחזירה לחבילה.</p><div>${H.map(x=>`<button class="chip" onclick="togPantry('${x.k}')">${esc(FOODS[x.k].n)} ↩</button>`).join('')}</div></div>`;
 else h+=`<p class="tiny" style="text-align:center">🏠 ליד מוצר = "יש לי בבית", והוא יוצא מהחבילה בכל שבוע.</p>`;
 if(CAM)h+=`<div class="card"><h2>🏷️ ציון למוצר מהמדף</h2><p class="muted small">מצלמים את טבלת הערכים התזונתיים של מוצר כלשהו, ותקבל ציון אישי.</p><button class="btn full" onclick="labelSheet()">📷 צילום תווית</button></div>`;
 $('view').innerHTML=h;
 if(!CART&&localStorage.getItem('diet-prices'))showPrices()}
// פריטים שהוספתי ידנית: חד-פעמיים (ME.shopX) וקבועים מהפרופיל (staplesX), שמופיעים כל שבוע
function shopXList(){const wk=pkgWin().from,D=(ME.shopXD||{})[wk]||[];return[...(P().staplesX||[]).map((x,i)=>({...x,id:'s'+i+x.n,fix:1,done:D.includes('s'+i+x.n)})),...(ME.shopX||[])]}
const xRow=x=>`<div class="prod xrow${x.done?' done':''}"><button class="xchk" onclick="shopTog(${jq(x.id)},${x.fix?1:0})" aria-label="קניתי">${x.done?'✓':''}</button><div class="grow"><div class="t">${esc(x.n)}</div><div class="tiny">${x.fix?'⭐ קבוע מהפרופיל':'✍️ הוספתי'}</div></div>${x.fix?'':`<button class="x" onclick="shopDel('${x.id}')" aria-label="מחיקה">✕</button>`}</div>`;
function shopAdd(g,fix){openSheet(`<h2>➕ ${fix?'מוצר קבוע':'להוסיף לרשימה'}</h2><div>${CATS.map(c=>`<button class="chip" aria-pressed="${c===g}" onclick="this.parentNode.querySelectorAll('.chip').forEach(b=>b.setAttribute('aria-pressed',b===this));SXG='${c}'">${c}</button>`).join('')}</div>
 <input class="in" id="sxN" placeholder="למשל: במבה, שימורי תירס, נייר טואלט" style="margin-top:10px" onkeydown="if(event.key==='Enter')shopAddGo(${fix?1:0})"><button class="btn pri full" style="margin-top:8px" onclick="shopAddGo(${fix?1:0})">הוספה</button>`);SXG=g;setTimeout(()=>$('sxN').focus(),50)}
let SXG='';function shopAddGo(fix){const n=$('sxN').value.trim();if(!n)return;if(fix){(P().staplesX=P().staplesX||[]).push({g:SXG,n})}else(ME.shopX=ME.shopX||[]).push({id:'x'+Date.now(),g:SXG,n,done:false});save();closeSheet();render();toast('נוסף ל'+SXG)}
function shopTog(id,fix){if(fix){const wk=pkgWin().from,M=ME.shopXD=ME.shopXD||{},D=M[wk]=M[wk]||[];const i=D.indexOf(id);i<0?D.push(id):D.splice(i,1)}else{const x=(ME.shopX||[]).find(y=>y.id===id);if(x)x.done=!x.done}save();render()}
function shopDel(id){ME.shopX=(ME.shopX||[]).filter(x=>x.id!==id);save();render()}
function pkgText(){const w=pkgWin(),R=pkgLines(weekList(w).filter(x=>FOODS[x.k].q&&!pantry().includes(x.k))),C=pkgPrices(R),sel=C.find(x=>x.i===P().chain)||C[0];return `החבילה השבועית ${fmtD(w.from)}-${fmtD(w.to)}${sel?' · '+sel.n:''}:\n`+R.map(r0=>{const B=sel&&r0.by[sel.i],r=B?{...r0,p:B.p,q:B.q}:r0;return `• ${unitTxt(r)} ${r.p?r.p[1]:FOODS[r.k].n}`}).join('\n')+shopXList().filter(x=>!x.done).map(x=>`\n• ${x.n}`).join('')}
function copyPkg(){cartTxt=pkgText();const ok=()=>toast('הרשימה הועתקה');if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(cartTxt).then(ok,()=>{});}
function pkgBought(){const w=pkgWin(),all=weekList(w).filter(x=>FOODS[x.k].q),R=pkgLines(all.filter(x=>!pantry().includes(x.k))),C=pkgPrices(R),sel=C.find(x=>x.i===P().chain)||C[0];
 if(!confirm(`לסמן שקנית את החבילה ל-${fmtD(w.from)} עד ${fmtD(w.to)}? התפריט בימים האלה יינעל למוצרים שבחבילה.`))return;
 ME.pkg={from:w.from,to:w.to,keys:all.map(x=>x.k),chain:sel?sel.n:'',total:sel?Math.round(sel.t):0,date:TODAY()};save();render();toast('נשמר. התפריט לשבוע נעול למה שקנית')}
async function showPrices(){const m=$('cartMsg');if(m)m.innerHTML='<span class="spin"></span> טוען מחירים…';try{await loadCart();localStorage.setItem('diet-prices','1');render()}catch(e){const m=$('cartMsg');if(m)m.textContent='⚠️ '+e.message}}
// הרשימה כטקסט, בפורמט ש"הדבק רשימה" בסל הקניות החכם מבין: כמות ואז שם
function cartLines(L){return L.map(({k,g})=>{const f=FOODS[k];let q=1;if(CART){const p=cartMatch(f.q);if(p)q=cartQty(k,g,p)}else if(!f.pack&&!f.u&&g>=700)q=Math.ceil(g/1000*2)/2;return `${q} ${f.q}`})}
let cartTxt='';
async function toCart(){const L=weekList().filter(x=>FOODS[x.k].q);{const m=$('cartMsg');if(m)m.innerHTML='<span class="spin"></span> מתאים מוצרים…'}let res=null,err='';
 try{res=await sendToCart(L)}catch(e){err=e.message}
 cartTxt=cartLines(L).join('\n');if($('cartMsg'))$('cartMsg').textContent=res?`נוספו ${res.n} מוצרים לסל.${res.miss.length?' לא נמצאו: '+res.miss.join(', '):''}`:'⚠️ '+err;
 openSheet(`<h2>🛒 שליחה לסל החכם</h2>
 ${res?`<div class="note"><b>✅ ${res.n} מוצרים נוספו לרשימה בסל</b>${res.miss.length?'לא נמצאו במחירון: '+esc(res.miss.join(', '))+'.':'כל המוצרים נמצאו במחירון.'}</div>`:`<div class="note">⚠️ ${esc(err)} אפשר עדיין להעתיק את הרשימה.</div>`}
 <a class="btn pri full" href="${cartBase()}">לפתוח את סל הקניות החכם</a>
 <div class="note small" style="margin-top:12px"><b>הרשימה לא מופיעה בסל?</b>באייפון, כששתי האפליקציות שמורות במסך הבית, כל אחת שומרת מידע בנפרד. במקרה כזה: לוחצים "העתק רשימה", פותחים את הסל ולוחצים שם "הדבק רשימה", הדבק, ואז "זהה מוצרים".</div>
 <button class="btn full" onclick="copyCart()">📋 העתק רשימה (${L.length} מוצרים)</button>`)}
function copyCart(){const ok=()=>toast('הרשימה הועתקה. עכשיו: הסל, "הדבק רשימה"');
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(cartTxt).then(ok,()=>fallbackCopy(ok));else fallbackCopy(ok)}
function fallbackCopy(ok){const t=document.createElement('textarea');t.value=cartTxt;$('sheetBody').append(t);t.select();try{document.execCommand('copy');ok()}catch(e){toast('לא הצלחתי להעתיק')}t.remove()}
function whySheet(k){const f=FOODS[k],S=foodScore(k),v=f.v;openSheet(`<h2>${esc(f.n)}</h2><div class="row" style="margin:10px 0">${scoreEl(S.s)}<div class="grow muted small">${S.why.length?S.why.map(esc).join(' · '):'מאוזן'}</div></div>
 ${[['קלוריות',v[0]],['חלבון',v[1]+' ג׳'],['פחמימות',v[2]+' ג׳'],['שומן',v[3]+' ג׳'],['סיבים',v[4]+' ג׳'],['סוכר',v[5]+' ג׳'],['נתרן',v[6]+' מ"ג']].map(([a,b])=>`<div class="kv"><span>${a}</span><b>${b}</b></div>`).join('')}<p class="tiny">ל-100 גרם. ערכים משוערים.</p>`)}
const LABEL={type:'object',additionalProperties:false,required:['name','kcal','protein','carbs','fat','fiber','sugar','sodium','satfat'],properties:{name:{type:'string'},kcal:{type:'number'},protein:{type:'number'},carbs:{type:'number'},fat:{type:'number'},fiber:{type:'number'},sugar:{type:'number'},sodium:{type:'number'},satfat:{type:'number'}}};
function labelSheet(){openSheet(`<h2>🏷️ ציון למוצר</h2><p class="muted">מצלמים את טבלת הערכים התזונתיים (ל-100 גרם).</p><div class="grid2"><button class="btn pri" onclick="pickPhoto(labelGo)">📷 מצלמה</button><button class="btn" onclick="pickPhoto(labelGo,1)">🖼️ מהגלריה</button></div><div id="lblOut"></div>`)}
async function labelGo(file){const o=$('lblOut');o.innerHTML='<p><span class="spin"></span> קורא את התווית…</p>';
 try{const d=await shrink(file,1600);const x=await claude([img(d),{type:'text',text:'קרא את טבלת הערכים התזונתיים ל-100 גרם (או 100 מ"ל). name: שם המוצר אם רואים, אחרת סוג המוצר. sodium במיליגרם. ערך שלא מופיע = 0.'}],LABEL,'אתה קורא תוויות מזון במדויק.');
  const S=score([x.kcal,x.protein,x.carbs,x.fat,x.fiber,x.sugar,x.sodium,x.satfat],x.sugar>20?['gi']:[],x.name);
  o.innerHTML=`<div class="card"><div class="row">${scoreEl(S.s)}<div class="grow"><b>${esc(x.name)}</b><div class="small muted">${S.why.map(esc).join(' · ')||'מאוזן'}</div></div></div>
  <div class="kv"><span>קלוריות</span><b>${esc(x.kcal)}</b></div><div class="kv"><span>חלבון</span><b>${esc(x.protein)} ג׳</b></div><div class="kv"><span>סוכר</span><b>${esc(x.sugar)} ג׳</b></div><div class="kv"><span>נתרן</span><b>${esc(x.sodium)} מ"ג</b></div></div>`}catch(e){o.innerHTML=`<div class="note">${errH(e)}</div>`}}

// ===== מסך: מדדים =====
function vMetrics(){let h=`<div class="seg" style="margin-top:10px"><button aria-pressed="${mtab==='labs'}" onclick="mtab='labs';render()">🩸 בדיקות</button><button aria-pressed="${mtab==='g'}" onclick="mtab='g';render()">📈 סוכר</button><button aria-pressed="${mtab==='w'}" onclick="mtab='w';render()">⚖️ משקל</button><button aria-pressed="${mtab==='n'}" onclick="mtab='n';render()">🩺 הערות</button></div>`;
 if(mtab==='labs'){const L=latest(),all=Object.values(L);const ld=lastLabDate();
  h+=`<div class="card"><h2>🩸 הבדיקות שלי</h2>${ld?`<p class="muted small">עדכון אחרון: ${fmtD(ld)}.${ld.slice(0,4)} · ${all.filter(e=>stOf(e)!=='ok').length} ערכים מחוץ לטווח</p>`:'<p class="muted">עוד אין בדיקות.</p>'}
  ${CAM?`<div class="grid2"><button class="btn pri" onclick="labPhotoSheet()">📷 צילום בדיקה</button><button class="btn" onclick="labManualSheet()">✍️ הזנה ידנית</button></div>`:`<button class="btn pri full" onclick="labManualSheet()">✍️ הזנת בדיקות</button>`}<di</div><button class="btn" style="grid-column:1/-1" onclick="reportSheet()">📄 דוח לרופא / לדיאטנית</button></div>`;
  const order=['סוכר','שומנים','הורמונים','ויטמינים','דם','כבד','כליות','מלחים','חלבון','דלקת','ספירת דם','אחר'],G={};
  all.forEach(e=>{const g=labDef(e.k)?.g||e.g||'אחר';(G[g]=G[g]||[]).push(e)});
  order.filter(g=>G[g]).forEach(g=>{const rk={hi:0,lo:0,bd:1,ok:2},xs=G[g].sort((a,b)=>rk[stOf(a)]-rk[stOf(b)]);
   const bad=xs.filter(e=>stOf(e)!=='ok').length;
   h+=bad?`<div class="card"><h2>${g} <span class="act st hi">${bad} לבדיקה</span></h2>${xs.map(labEl).join('')}</div>`
    :`<div class="card"><details class="more"><summary><h2 style="margin:0">${g} <span class="act st ok">הכל תקין · ${xs.length}</span></h2></summary>${xs.map(labEl).join('')}</details></div>`})}
 else if(mtab==='w')h+=vWeight();
 else if(mtab==='g')h+=(sugarIssue()?sugarCard():'')+vGlu();
 else{const N=notes();h+=`<div class="card"><h2>🩺 הערות אישיות</h2>${N.length?N.map(noteEl).join(''):'<p class="muted">אין הערות מיוחדות.</p>'}</div>`;
  const T=targets();h+=`<div class="card"><h2>🧮 איך חושב היעד</h2>
  <div class="kv"><span>שריפה במנוחה (${+P().fat>0?'Katch-McArdle':'Mifflin-St Jeor'})</span><b>${T.bmr}</b></div>
  <div class="kv"><span>עם היום-יום בלי אימונים (${+P().steps>0?`לפי ${(+P().steps).toLocaleString()} צעדים ביום`:`${WORK[P().work||'desk'][0]}, ×${P().act}`})</span><b>${T.base}</b></div>
  <div class="kv"><span>${T.def>=0?'גירעון':'עודף'} לפי המטרה</span><b>${Math.abs(T.def)}</b></div>
  <div class="kv"><span>כיוונון מהמעקב השבועי</span><b>${ME.adj||0}</b></div>
  <div class="kv"><span>אימון היום (85%)</span><b>${r(T.ex*.85)}</b></div>
  <div class="kv"><span>רצפה בטוחה (לא יורדים מתחתיה)</span><b>${T.floor}</b></div>
  <div class="kv"><span>יעד היום${inTrip(TODAY())?' (חופשה: שמירה על המשקל)':''}</span><b>${T.kcal}</b></div>
  <div class="kv"><span>חלבון</span><b>${T.protein} ג׳</b></div><div class="kv"><span>שומן / פחמימות</span><b>${T.fat} / ${T.carbs} ג׳</b></div>${T.ckd?'<div class="note medn">יעד החלבון הוגבל בגלל תפקוד הכליות. '+MD+'</div>':''}</div>`}
 $('view').innerHTML=h}
function labEl(e){const R=rangeOf(e),s=stOf(e),d=labDef(e.k);let pos=50;
 if(R.lo!=null&&R.hi!=null&&R.hi>R.lo&&R.hi<1e4)pos=18+(e.v-R.lo)/(R.hi-R.lo)*64;else if(R.hi!=null)pos=e.v>R.hi?90:40;if(R.hi!=null&&e.v>R.hi)pos=R.bh!=null&&e.v<=R.bh?83+(e.v-R.hi)/((R.bh-R.hi)||1)*8:95;if(R.lo!=null&&e.v<R.lo)pos=R.bl!=null&&e.v>=R.bl?17-(R.lo-e.v)/((R.lo-R.bl)||1)*8:5;pos=Math.max(3,Math.min(97,pos));
 const hist=ME.labs.map(t=>({d:t.date,e:t.tests.find(x=>(x.k||x.n)===(e.k||e.n))})).filter(x=>x.e).sort((a,b)=>a.d<b.d?-1:1);
 const lbl={ok:'תקין',hi:'גבוה',lo:'נמוך',bd:'גבולי'}[s];
 return `<div class="lab"><div class="row"><div class="grow"><b>${esc(d?.n||e.n)}</b><div class="tiny"><bdi dir="ltr">${R.lo!=null?R.lo:''}${R.lo!=null&&R.hi!=null&&R.hi<1e4?' – ':''}${R.hi!=null&&R.hi<1e4?R.hi:''}</bdi> ${esc(e.u||d?.u||'')}</div></div>
 <span class="val">${e.v}</span> <span class="st ${s}">${lbl}</span></div>${R.lo!=null||R.hi!=null?`<div class="rng"><i style="right:${pos}%"></i></div>`:''}
 ${hist.length>1?`<div class="tiny">מגמה: ${hist.map(x=>`${fmtD(x.d)}: <b>${x.e.v}</b>`).join(' ← ')}</div>`:''}
 ${s!=='ok'&&d?`<div class="small muted" style="margin-top:4px">${esc(+e.v>R.hi?d.hiT||'':d.loT||'')} ${(d.hiT||d.loT)?MD:''}</div>`:''}</div>`}
const LABSCH={type:'object',additionalProperties:false,required:['date','tests'],properties:{date:{type:'string'},tests:{type:'array',items:{type:'object',additionalProperties:false,required:['key','name','value','unit','lo','hi'],properties:{key:{type:'string'},name:{type:'string'},value:{type:'number'},unit:{type:'string'},lo:{type:['number','null']},hi:{type:['number','null']}}}}}};
function labPhotoSheet(){openSheet(`<h2>📷 צילום בדיקות דם</h2><p class="muted">מצלמים כל עמוד בנפרד, ישר ובאור טוב. Claude יקרא את הערכים ואת טווחי הייחוס. לפני השמירה אפשר לבדוק אותם.</p><div class="grid2"><button class="btn pri" onclick="pickPhoto(labGo)">📷 מצלמה</button><button class="btn" onclick="pickPhoto(labGo,1)">🖼️ מהגלריה</button></div><div id="labOut"></div>`)}
let labRes=null;
async function labGo(file){const o=$('labOut');o.innerHTML='<p><span class="spin"></span> קורא את הבדיקות…</p>';
 try{const d=await shrink(file,2000);AIKIND='labs';labRes=await claude([img(d),{type:'text',text:`קרא את כל תוצאות הבדיקות בעמוד. date: תאריך הבדיקה YYYY-MM-DD. לכל בדיקה: key אחד מהרשימה אם מתאים (${LABS.map(l=>l.k+'='+l.a[0]).join(', ')}), אחרת "other". name: שם הבדיקה כמו שכתוב. value: מספר. unit: היחידה. lo/hi: טווח הייחוס שמודפס (null אם אין). אם היחידה שונה מהיחידה הרגילה (${LABS.map(l=>l.k+':'+l.u).join(', ')}), המר את הערך ואת הטווח ליחידה הרגילה.`}],LABSCH,'אתה קורא דוחות מעבדה במדויק. לא ממציא ערכים.');
  o.innerHTML=`<div class="card">${labRes.tests.map(t=>`<div class="kv"><span>${esc(t.name)}</span><b>${esc(t.value)} <span class="tiny">${esc(t.unit)}</span></b></div>`).join('')}</div><button class="btn pri full" onclick="labSave()">שמירת ${labRes.tests.length} בדיקות</button>`}catch(e){o.innerHTML=`<div class="note">${errH(e)}</div>`}}
function addLabs(date,tests){let t=ME.labs.find(x=>x.date===date);if(!t){t={date,tests:[]};ME.labs.push(t)}
 tests.forEach(n=>{const id=n.k||n.n;t.tests=t.tests.filter(x=>(x.k||x.n)!==id);t.tests.push(n)});save()}
function labSave(){const R=labRes;addLabs(/^\d{4}-\d\d-\d\d$/.test(R.date)?R.date:TODAY(),R.tests.map(t=>({k:t.key!=='other'&&labDef(t.key)?t.key:undefined,n:t.name,v:isFinite(+t.value)?+t.value:String(t.value??'').replace(/[<>]/g,''),u:t.unit,lo:t.lo??undefined,hi:t.hi??undefined})));
 closeSheet();refit();render();toast('הבדיקות נשמרו')}
function labManualSheet(){openSheet(`<h2>✍️ הזנת בדיקה</h2><label class="f"><span>בדיקה</span><select class="in" id="lK">${LABS.map(l=>`<option value="${l.k}">${esc(l.n)} (${l.u})</option>`).join('')}</select></label>
 <div class="grid2"><label class="f"><span>ערך</span><input class="in" id="lV" type="number" step="any" inputmode="decimal"></label><label class="f"><span>תאריך</span><input class="in" id="lD" type="date" value="${TODAY()}"></label></div>
 <button class="btn pri full" onclick="if(+$('lV').value||$('lV').value==='0'){addLabs($('lD').value,[{k:$('lK').value,v:+$('lV').value}]);closeSheet();render()}">שמירה</button>`)}

// משקל ומעקב שבועי
function vWeight(){const S=ENG.smooth(ME.weights),p=P(),g=+p.goalW;let h=`<div class="card"><h2>משקל <button class="btn sm act" onclick="weighSheet()">+ שקילה</button></h2>`;
 if(S){const last=S.pts[S.pts.length-1],first=S.pts[0],ch=r(S.now-first.kg,1),w=S.perWeek,toGo=g?S.now-g:0;
  let eta='';if(g&&w!=null&&Math.abs(w)>=.05&&Math.sign(w)===-Math.sign(toGo)&&Math.abs(toGo)>.2){const wk=Math.abs(toGo/w),dt=new Date();dt.setDate(dt.getDate()+Math.round(wk*7));eta=wk>104?'':`${dt.getMonth()+1}/${String(dt.getFullYear()).slice(2)}`}
  h+=`<div class="row"><div class="grow"><div class="bignum tnum">${r(S.now,1)}</div><div class="muted small">ק"ג · מגמה מוחלקת${S.pts.length>1?` · ${ch<=0?'ירידה':'עלייה'} של ${Math.abs(ch)} מאז ${fmtD(first.date)}`:''}</div></div>${g?`<div class="price">${g} ק"ג<small>יעד · עוד ${r(Math.abs(toGo),1)}</small></div>`:''}</div>${chart(S,g)}
  <div class="bento" style="margin-top:12px"><div class="tile"><span>אחרונה</span><b class="tnum">${last.kg}</b><em>${fmtD(last.date)}</em></div>
  <div class="tile"><span>קצב</span><b class="tnum">${w==null?'—':`<bdi dir="ltr">${w>0?'+':'−'}${Math.abs(r(w,2))}</bdi>`}</b><em>${w==null?'צריך 3 שקילות בשבוע ומעלה':'ק"ג בשבוע'}</em></div>
  <div class="tile"><span>צפי ליעד</span><b class="tnum">${eta||'—'}</b><em>${eta?'בקצב הנוכחי':g?'יופיע כשתהיה מגמה':'לא הוגדר יעד'}</em></div></div>
  <p class="tiny" style="margin-top:10px">המספר הגדול הוא <b>מגמה</b>: ממוצע חכם שמנקה תנודות של מים, מלח ומחזור. שקילה אחת גבוהה כמעט לא מזיזה אותו. הרצועה הבהירה בגרף היא טווח התנודות הרגיל שלך (±${r(S.band,1)} ק"ג), והנקודות הן השקילות עצמן.</p>`}
 else h+='<p class="muted">עוד אין שקילות. הכי מדויק: 3 פעמים בשבוע ומעלה, בבוקר, באותם תנאים.</p>';
 h+=`</div><div class="card"><h2>מעקב שבועי</h2><p class="muted small">פעם בשבוע: שקילה, אנרגיה ורעב. האפליקציה בודקת את קצב השינוי ומכווננת את היעד היומי.</p><button class="btn pri full" onclick="checkinSheet()">מעקב עכשיו</button>
 ${ME.checkins.slice(-6).reverse().map(c=>`<div class="note small"><b>${fmtD(c.date)} · ${c.kg} ק"ג</b>${esc(c.msg)}</div>`).join('')}</div>`;return h}
function chart(S,goal){const P_=S.pts,w=320,hh=160,pad=16,b=S.band,xs=P_.map(x=>x.t),ys0=P_.flatMap(x=>[x.kg,x.tr+b,x.tr-b]),far=goal&&(goal<Math.min(...ys0)-2.5||goal>Math.max(...ys0)+2.5),ys=ys0.concat(goal&&!far?[goal]:[]);
 const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys)-.3,y1=Math.max(...ys)+.3;
 const X=t=>x1===x0?w/2:w-pad-(t-x0)/(x1-x0)*(w-2*pad),Y=v=>pad+(y1-v)/(y1-y0)*(hh-2*pad);
 const line=P_.map(x=>`${X(x.t).toFixed(1)},${Y(x.tr).toFixed(1)}`).join(' '),band=P_.map(x=>`${X(x.t).toFixed(1)},${Y(x.tr+b).toFixed(1)}`).concat([...P_].reverse().map(x=>`${X(x.t).toFixed(1)},${Y(x.tr-b).toFixed(1)}`)).join(' '),L=P_[P_.length-1];
 return `<svg class="spark" viewBox="0 0 ${w} ${hh}" style="height:160px" role="img" aria-label="גרף משקל: מגמה ${r(S.now,1)} קילו"><defs><linearGradient id="g2"><stop offset="0" stop-color="var(--acc)"/><stop offset="1" stop-color="var(--acc2)"/></linearGradient></defs>
 ${far?`<text x="${w-pad}" y="${hh-4}" fill="var(--acc2)" font-size="11">יעד ${goal} ${goal<S.now?'↓':'↑'}</text>`:''}${goal&&!far?`<line x1="${pad}" x2="${w-pad}" y1="${Y(goal)}" y2="${Y(goal)}" stroke="var(--acc2)" stroke-dasharray="5 5" opacity=".7"/><text x="${w-pad}" y="${Y(goal)-5}" fill="var(--acc2)" font-size="11">יעד ${goal}</text>`:''}
 ${P_.length>1?`<polygon points="${band}" fill="var(--acc2)" opacity=".13"/><polyline points="${line}" fill="none" stroke="url(#g2)" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>`:''}
 ${P_.map(x=>`<circle cx="${X(x.t).toFixed(1)}" cy="${Y(x.kg).toFixed(1)}" r="3" fill="var(--tx2)" opacity=".55"/>`).join('')}
 <circle cx="${X(L.t)}" cy="${Y(L.tr)}" r="6" fill="var(--bg2)" stroke="var(--acc2)" stroke-width="3"/></svg>`}
function weighSheet(){openSheet(`<h2>⚖️ שקילה</h2><p class="muted small">הכי מדויק: בבוקר, אחרי שירותים, לפני אוכל.</p><div class="grid2"><label class="f"><span>משקל (ק"ג)</span><input class="in" id="wK" type="number" step="0.1" inputmode="decimal" value="${P().w||''}"></label><label class="f"><span>אחוז שומן (אם יש)</span><input class="in" id="wF" type="number" step="0.1" inputmode="decimal"></label></div><label class="f"><span>היקף מותניים בס"מ (פעם בשבועיים, בגובה הטבור, אחרי נשיפה)</span><input class="in" id="wW" type="number" step="0.5" inputmode="decimal"></label><button class="btn pri full" onclick="addWeight(+$('wK').value,+$('wF').value,+$('wW').value);closeSheet();render()">שמירה</button>`)}
function addWeight(kg,fat,waist){if(!kg)return;const d=TODAY(),old=ME.weights.find(x=>x.date===d)||{};ME.weights=ME.weights.filter(x=>x.date!==d);ME.weights.push({date:d,kg,fat:fat||old.fat,waist:waist||old.waist});P().w=kg;if(fat)P().fat=fat;refit();save()}
function checkinSheet(){openSheet(`<h2>📅 מעקב שבועי</h2><label class="f"><span>משקל היום (ק"ג)</span><input class="in" id="cK" type="number" step="0.1" inputmode="decimal" value="${P().w||''}"></label>
 <label class="f"><span>אנרגיה השבוע: <b id="cEv">3</b>/5</span><input type="range" id="cE" min="1" max="5" value="3" oninput="$('cEv').textContent=this.value"></label>
 <label class="f"><span>רעב השבוע: <b id="cHv">3</b>/5</span><input type="range" id="cH" min="1" max="5" value="3" oninput="$('cHv').textContent=this.value"></label>
 <label class="f"><span>כמה מהתפריט הצלחת לעשות?</span><select class="in" id="cA"><option value="1">כמעט הכל</option><option value=".7" selected>רוב הזמן</option><option value=".4">חלק</option><option value=".1">כמעט כלום</option></select></label>
 <button class="btn pri full" onclick="doCheckin()">חישוב כיוונון</button>`)}
function doCheckin(){const kg=+$('cK').value,en=+$('cE').value,hu=+$('cH').value,ad=+$('cA').value,p=P();if(!kg){toast('צריך משקל');return}
 const prev=[...ME.weights].filter(x=>x.date<addDays(TODAY(),-5)).sort((a,b)=>a.date<b.date?1:-1)[0];addWeight(kg);
 let d=0,msg='';const exp=+p.rate||.4,tr=ENG.trend(ME.weights,TODAY());
 // 1. הכי מדויק: שריפה אמיתית, מתוך מגמת המשקל ויומן האכילה
 let ms=null;if(tr){const n=Math.min(28,Math.round(tr.span)),days=[];for(let i=1;i<=n;i++){const dd=addDays(TODAY(),-i),T=targets(dd);days.push({kcal:eatenOn(dd).k,target:T.kcal,f:T.base+T.ex})}
  ms=ENG.measured(tr,days);if(ms){const formula=days.reduce((a,x)=>a+x.f,0)/days.length,na=r10(Math.max(-250,Math.min(250,(ms.tdee-formula)*ms.conf)));d=na-(ME.adj||0);
   msg=`לפי ${Math.round(tr.span)} ימים של שקילות ויומן אכילה, הגוף שלך שורף בערך ${r10(ms.tdee)} קלוריות ביום (הנוסחה חזתה ${r10(formula)}). המגמה: ${tr.perWeek<0?'ירידה':'עלייה'} של ${Math.abs(r(tr.perWeek,2))} ק"ג בשבוע. ${d?`היעד היומי ${d>0?'עולה':'יורד'} ב-${Math.abs(d)} קלוריות.`:'היעד נשאר.'}`}}
 // 2. בלי יומן מלא: לפי קצב השינוי במשקל (קו מגמה אם יש 3 שקילות ומעלה, אחרת שתי השקילות האחרונות)
 if(!ms){if(!prev&&!tr)msg='זו השקילה הראשונה. כדי לדייק: להישקל לפחות 3 פעמים בשבוע, בבוקר, באותם תנאים.';
 else{const wk=tr?-tr.perWeek:(prev.kg-kg)/Math.max(1,(new Date(TODAY())-new Date(prev.date))/864e5)*7,how=tr?`לפי קו המגמה של ${tr.n} שקילות`:'לפי שתי השקילות האחרונות';
  if(ad<.5)msg=`${how}: שינוי של ${r(-wk,2)} ק"ג בשבוע. לא משנים יעד כשרוב התפריט לא בוצע: קודם ננסה לעמוד בו.`;
  else if(p.goal==='lose'){if(wk<exp*.35&&(tr?tr.span:(new Date(TODAY())-new Date(prev.date))/864e5)>=14){d=-100;msg=`${how}: ירידה של ${r(wk,2)} ק"ג בשבוע, פחות מהמתוכנן (${exp}). מורידים 100 קלוריות ביום.`}
   else if(wk>Math.max(kg*.01,exp*1.3)||(wk>exp*1.6&&(en<=2||hu>=4))){d=+120;msg=`${how}: ירידה של ${r(wk,2)} ק"ג בשבוע, מהר מדי${en<=2?' ועם מעט אנרגיה':''}. מוסיפים 120 קלוריות כדי לשמור על השריר.`}
   else msg=`${how}: ירידה של ${r(wk,2)} ק"ג בשבוע. ${wk>=exp*.35?'בקצב טוב, ממשיכים 👏':'עוד מוקדם לשנות: מחכים לשבועיים של נתונים.'}`}
  else if(p.goal==='gain'){const g=-wk;if(g<.1){d=120;msg='העלייה איטית: מוסיפים 120 קלוריות.'}else if(g>.5){d=-100;msg='העלייה מהירה מדי: מורידים 100 קלוריות.'}else msg='עלייה בקצב טוב.'}
  else{if(Math.abs(wk)>.3){d=wk>0?100:-100;msg='המשקל זז: מכווננים ב-100 קלוריות כדי לשמור עליו יציב.'}else msg='המשקל יציב 👍'}
  if(hu>=4&&!d)msg+=' רעב גבוה: כדאי להוסיף ירקות, חלבון ושתייה לכל ארוחה.'}}
 if(d<0&&protect()){d=0;msg+=' במצב שסומן בפרופיל לא מורידים קלוריות.'}
 if(d<0){const T=targets(nextRest());if(T.kcal-T.ex*.85<=T.floor+5){d=0;msg+=' היעד כבר ברצפה הבטוחה, אז לא מורידים עוד קלוריות: עדיף להוסיף תנועה (הליכה יומית).'}}
 ME.adj=Math.max(-500,Math.min(500,(ME.adj||0)+d));ME.checkins.push({date:TODAY(),kg,en,hu,ad,d,msg});refit();save();
 openSheet(`<h2>תוצאה</h2><div class="note">${esc(msg)}</div><div class="kv"><span>יעד יומי חדש (יום מנוחה)</span><b>${targets(addDays(TODAY(),1)).kcal}</b></div><button class="btn pri full" onclick="closeSheet();render()">סגור</button>`)}

// ===== חופשה / חו"ל =====
function tripCard(d){const T=targets(d),sg=sugarIssue(),lv=levo(),left=Math.round((new Date(ME.trip.to)-new Date(d))/864e5);
 return `<div class="card"><h2>🏖️ חופשה${ME.trip.where?' · '+esc(ME.trip.where):''}</h2><p class="muted small">עוד ${left} ימים. בחופשה לא יורדים במשקל ולא עולים: היעד הוא ${T.kcal} קלוריות ו-${T.protein} גרם חלבון, בלי תפריט קבוע.</p>
 ${CAM?`<div class="grid2"><button class="btn pri" onclick="plateSheet()">📸 צילום צלחת</button><button class="btn" onclick="menuSheet()">📖 צילום תפריט מסעדה</button></div>`:`<button class="btn pri full" onclick="manualSheet()">✍️ מה אכלתי</button>`}<button class="btn full" style="margin-top:8px" onclick="outSheet()">🍽️ מה להזמין: שווארמה, סושי, פיצה ועוד</button>
 <div class="note small"><b>5 כללים לחופשה</b>1. בכל ארוחה: חצי צלחת ירקות, רבע חלבון, רבע פחמימה.<br>2. ${sg?'פינוק מתוק אחד ביום, אחרי ארוחה ולא על בטן ריקה. בלי שתייה ממותקת ומיצים.':'פינוק אחד ביום, ונהנים ממנו.'}<br>3. בארוחת בוקר במלון: ביצים, גבינות וירקות קודם. מאפה אחד קטן בסוף, אם רוצים.<br>4. הרבה הליכה: 10 דקות אחרי כל ארוחה, וכל טיול ברגל נחשב.<br>5. אלכוהול: עד כוס אחת, עם אוכל.</div>
 ${lv?`<div class="note small medn"><b>💊 הכדור לבלוטת התריס</b>ממשיכים כל בוקר עם הקימה לפי השעון המקומי, על בטן ריקה, שעה לפני קפה ואוכל. לקחת את הכדורים בתיק היד.<div style="margin-top:6px">${MD}</div></div>`:''}
 <button class="btn sm" onclick="if(confirm('לסיים את החופשה ולחזור לתפריט הרגיל?')){ME.trip=null;rebuildFrom();save();render()}">סיום חופשה</button></div>`}
function tripSheet(){const t=ME.trip||{from:TODAY(),to:addDays(TODAY(),6),where:'',goal:'keep'};
 openSheet(`<h2>🏖️ חופשה / חו"ל</h2><p class="muted small">בימים האלה אין תפריט קבוע ואין רשימת קניות. היעד עובר לשמירה על המשקל, ואת האוכל רושמים ידנית. בסוף החופשה התפריט הרגיל חוזר לבד.</p>
 <div class="grid2"><label class="f"><span>מתאריך</span><input class="in" type="date" id="tF" value="${t.from}"></label><label class="f"><span>עד תאריך</span><input class="in" type="date" id="tT" value="${t.to}"></label></div>
 <label class="f"><span>לאן? (לא חובה)</span><input class="in" id="tW" value="${esc(t.where||'')}" placeholder="למשל: יוון"></label>
 <label class="f"><span>המטרה בחופשה</span><select class="in" id="tG"><option value="keep" ${t.goal!=='lose'?'selected':''}>לשמור על המשקל (מומלץ)</option><option value="lose" ${t.goal==='lose'?'selected':''}>להמשיך לרדת, בחצי קצב</option></select></label>
 <button class="btn pri full" onclick="tripSave()">שמירה</button>${ME.trip?`<button class="btn full" style="margin-top:8px" onclick="ME.trip=null;rebuildFrom();save();closeSheet();render()">בטל חופשה</button>`:''}`)}
function tripSave(){const f=$('tF').value,t=$('tT').value;if(!f||!t||t<f){toast('כדאי לבדוק את התאריכים');return}ME.trip={from:f,to:t,where:$('tW').value.trim(),goal:$('tG').value};DPC={};refit();save();closeSheet();render();toast('החופשה נשמרה')}
// צילום תפריט של מסעדה: Claude בוחר את המנות שמתאימות ליעד
const MENUS={type:'object',additionalProperties:false,required:['picks','avoid','tip'],properties:{picks:{type:'array',items:{type:'object',additionalProperties:false,required:['name','why','kcal','protein','ask'],properties:{name:{type:'string'},why:{type:'string'},kcal:{type:'number'},protein:{type:'number'},ask:{type:'string'}}}},avoid:{type:'array',items:{type:'string'}},tip:{type:'string'}}};
function menuSheet(){openSheet(`<h2>📖 תפריט מסעדה</h2><p class="muted">מצלמים את התפריט (בכל שפה). ה-AI יבחר 3 מנות שמתאימות ליעד שלך, ויגיד מה לבקש מהמלצר.</p>
 <div class="grid2"><button class="btn pri" onclick="pickPhoto(menuGo)">📷 מצלמה</button><button class="btn" onclick="pickPhoto(menuGo,1)">🖼️ מהגלריה</button></div><div id="menuOut"></div>`)}
async function menuGo(file){const o=$('menuOut');o.innerHTML='<p><span class="spin"></span> ה-AI קורא את התפריט…</p>';
 try{const d=await shrink(file,1800),T=targets(),E=eatenOn(TODAY()),p=P();
  const R=await claude([img(d),{type:'text',text:`זה תפריט של מסעדה. בחר 3 מנות שהכי מתאימות לאדם הזה, מהטובה ביותר. נשארו לו היום בערך ${Math.max(300,r(T.kcal-E.k))} קלוריות ו-${Math.max(20,r(T.protein-E.p))} גרם חלבון.${sugarIssue()?' יש לו בעיית סוכר: להעדיף חלבון וירקות, מעט פחמימה, בלי מנות מתוקות ובלי רטבים מתוקים.':''}${(p.allergy||[]).length?' אלרגיות: '+p.allergy.map(a=>ALLERGY[a]||a).join(', ')+'.':''}${(p.dislikes||[]).length?' לא אוכל: '+p.dislikes.join(', ')+'.':''} לכל מנה: name כמו בתפריט ובסוגריים תרגום לעברית, why משפט קצר בעברית, kcal ו-protein הערכה למנה, ask מה לבקש מהמלצר (למשל רוטב בצד), או ריק. avoid: עד 3 מנות מהתפריט שכדאי לוותר עליהן. tip: משפט אחד.`}],MENUS,'אתה דיאטן קליני שעוזר לבחור מנה במסעדה. בוחר רק מנות שכתובות בתפריט, ולא ממציא.');
  o.innerHTML=R.picks.map((x,i)=>`<div class="note"><b>${i+1}. ${esc(x.name)}</b>${esc(x.why)}<div class="tiny">כ-${r(x.kcal)} קל׳ · ${r(x.protein)} ג׳ חלבון${x.ask?' · לבקש: '+esc(x.ask):''}</div><button class="btn sm" style="margin-top:6px" onclick="ME.log.push({id:'l'+Date.now(),date:TODAY(),at:Date.now(),name:this.dataset.n,k:${r(x.kcal)},p:${r(x.protein)},src:'photo'});save();closeSheet();go('today');toast('נוסף ליומן')" data-n="${esc(x.name)}">אכלתי את זה</button></div>`).join('')+(R.avoid.length?`<p class="small muted">עדיף לוותר: ${R.avoid.map(esc).join(', ')}</p>`:'')+`<p class="tiny">${esc(R.tip)} · הערכה בלבד, מנות במסעדה משתנות.</p>`}catch(e){o.innerHTML=`<div class="note">${errH(e)}</div>`}}
// ===== סדר היום: מתי כל דבר =====
// ===== תוכנית הסוכר: מה באמת עובד, לפי מחקרים =====
function sugarCard(){const p=P(),L=latest(),W=[...ME.weights].sort((a,b)=>a.date<b.date?-1:1),w0=W.length?W[0].kg:+p.w,w1=W.length?W[W.length-1].kg:+p.w;
 const row=(ok,t,sub)=>`<div class="kv" style="align-items:flex-start"><span>${ok===null?'▫️':ok?'✅':'🎯'} <b>${t}</b><br><span class="tiny">${sub}</span></span></div>`;let h=`<div class="card"><h2>🎯 תוכנית הסוכר ${MD}</h2><p class="muted small">הדברים שהוכחו במחקרים גדולים כמורידים סוכר, לפי סדר חשיבות, ואיפה את עומדת בכל אחד.</p>`;
 if(w0){const tg=r(w0*.93,1),lost=r(w0-w1,1);h+=row(w1<=tg,`ירידה של 7% במשקל: להגיע ל-${tg} ק"ג`,`ירדו עד עכשיו ${Math.max(0,lost)} מתוך ${r(w0*.07,1)} ק"ג. במחקר DPP ירידה כזו עם 150 דקות פעילות בשבוע הורידה ב-58% את המעבר לסוכרת. כל קילו שיורד שווה בערך 16% פחות סיכון.`)}
 const S=p.sched||[],kg=+p.w||70,min=S.reduce((a,x)=>a+Math.round(burn(x,kg).min)*(x.days||[]).length,0),str=S.filter(x=>x.type==='gym').reduce((a,x)=>a+(x.days||[]).length,0);
 h+=row(min>=150,`150 דקות פעילות בשבוע`,`בתוכנית הקבועה שלך: ${min} דקות.${min<150?` חסרות ${150-min} דקות: אפשר להשלים בהליכות של 10-15 דקות אחרי ארוחות.`:''}`);
 h+=row(str>=2,`אימון כוח פעמיים בשבוע`,`כרגע: ${str} בשבוע. שריר הוא המקום שאליו הסוכר נכנס, ולכן אימון כוח מוריד HbA1c כמעט כמו אירובי, והשילוב הכי טוב.`);
 h+=row(true,`אפס משקאות ממותקים ומיצים`,`זה מקור הסוכר שהכי ברור שמזיק. סוכר מוסף: עד 25 גרם ביום (6 כפיות). התפריט בנוי בלי סוכר מוסף. פרי שלם כן, מיץ לא.`);
 if(ME.plan){const D=ME.plan.days.filter(x=>x.date>=TODAY()).slice(0,7),fib=r(D.reduce((a,x)=>a+x.n.fib,0)/Math.max(D.length,1)),gl=r(D.reduce((a,x)=>a+x.n.gl,0)/Math.max(D.length,1));
  h+=row(fib>=25,`סיבים: 25-30 גרם ביום`,`בתפריט שלך: ${fib} גרם ביום בממוצע. ירקות בכל ארוחה, לחם ופסטה מלאים.`);
  h+=row(gl<=80,`עומס סוכר נמוך בכל ארוחה`,`ממוצע יומי בתפריט: ${gl} (עד 80 נחשב נמוך). פחמימה אף פעם לא לבד: תמיד עם חלבון וירקות, ובסוף הארוחה.`)}
 h+=row(null,`10 דקות הליכה אחרי ארוחה, ולקום כל חצי שעה`,`תנועה אחרי האוכל מורידה את הסוכר יותר מתנועה לפניו. לזה אין צורך בציוד או בזמן מיוחד.`);
 h+=row(null,`ארוחת ערב מוקדמת, ולא לאכול מאוחר`,`התפריט שם את ארוחת הערב זמן קצר אחרי החזרה הביתה, לפחות 3 שעות לפני השינה. אכילה מאוחרת מעלה את הסוכר יותר מאותה ארוחה בשעה מוקדמת.`);
 h+=row(+p.sleep>=7,`7-8 שעות שינה`,`פחות מ-6 שעות מעלה את הסיכון בכ-30% ומגביר חשק למתוק.`);
 const x=[];if(L.tg&&L.hdl){const q=r(L.tg.v/L.hdl.v,1);x.push(`יחס טריגליצרידים ל-HDL: <b>${q}</b> (מעל 3 מרמז על תנגודת לאינסולין)`)}
 if(L.ins&&L.glu)x.push(`HOMA-IR: <b>${r(L.ins.v*L.glu.v/405,1)}</b> (מעל 2.5 מרמז על תנגודת לאינסולין)`);
 const ws=W.filter(z=>+z.waist).pop();if(ws&&+p.h)x.push(`היקף מותן חלקי גובה: <b>${r(ws.waist/p.h,2)}</b> (היעד: מתחת ל-0.5)`);
 if(x.length)h+=`<div class="note small"><b>📐 מדדים של תנגודת לאינסולין</b>${x.join('<br>')}</div>`;
 h+=`<div class="note small"><b>🔁 בדיקות חוזרות</b>עם HbA1c בקצה העליון של טרום סוכרת מקובל לבדוק שוב HbA1c וסוכר בצום כל 3-6 חודשים, יחד עם TSH. כדאי לבקש גם אינסולין בצום. תת-פעילות של בלוטת התריס שלא מאוזנת מקשה על איזון הסוכר.<div style="margin-top:6px">${MD}</div></div>
 <div class="note small"><b>🚫 מה לא מוכח</b>קינמון, חומץ, כרום, ברברין ותוספי ויטמין D (בלי חוסר): ההשפעה במחקרים קטנה או לא עקבית. לא בונים עליהם.</div></div>`;return h}
// ===== מסך: פרופיל =====
function vProfile(){const p=P(),T=targets();const chips=(arr,opts,field)=>Object.entries(opts).map(([k,n])=>`<button class="chip" aria-pressed="${arr.includes(k)}" onclick="tog('${field}','${k}')">${esc(n)}</button>`).join('');
 const tagList=(field,ph)=>`<div>${(p[field]||[]).map((w,i)=>`<span class="chip">${esc(w)} <button class="x" onclick="tagDel('${field}',${i})" aria-label="הסר">✕</button></span>`).join('')}</div><div class="row" style="margin-top:6px"><input class="in grow" id="add_${field}" placeholder="${ph}" onkeydown="if(event.key==='Enter')addTag('${field}')"><button class="btn sm" onclick="addTag('${field}')">הוספה</button></div>`;
 const inp=(f,l,t='number',x='')=>`<label class="f"><span>${l}</span><input class="in" type="${t}" ${t==='number'?'inputmode="decimal" step="any"':''} value="${esc(p[f]??'')}" onchange="setP('${f}',this.value${t==='number'?',1':''})" ${x}></label>`;
 let h=T?`<div class="card"><h2>🎯 היעד היומי</h2><div class="grid3" style="text-align:center"><div><div class="bignum" style="font-size:30px">${targets(nextRest()).kcal}</div><div class="tiny">קל׳ ביום מנוחה</div></div><div><div class="bignum" style="font-size:30px">${T.protein}</div><div class="tiny">ג׳ חלבון</div></div><div><div class="bignum" style="font-size:30px">${T.bmr}</div><div class="tiny">שריפה במנוחה</div></div></div>${p.goalW&&p.w?`<p class="small muted" style="text-align:center;margin:10px 0 0">${p.w} ← ${p.goalW} ק"ג · ${(()=>{const R=targets(nextRest()),gap=Math.abs(R.base-(R.kcal-R.ex*.85));if(p.goal!=='lose'&&p.goal!=='gain'||gap<50)return'';const wk=gap*7/7700;return `קצב צפוי: כ-${r(wk,2)} ק"ג בשבוע, בערך ${Math.ceil(Math.abs(p.w-p.goalW)/wk)} שבועות`})()}</p>`:''}</div>`:'';
 h+=`<div class="card"><h2>👤 פרטים</h2>${inp('name','שם','text')}
 ${(m=>m.length?`<div class="note small" style="margin-bottom:8px">כדי לבנות תפריט חסר: <b>${m.join(', ')}</b></div>`:'')([[!p.sex,'אישה או גבר'],[!+p.age,'גיל'],[!+p.h,'גובה'],[!+p.w,'משקל']].filter(x=>x[0]).map(x=>x[1]))}
 <div class="seg">${[['f','אישה'],['m','גבר']].map(([k,n])=>`<button aria-pressed="${p.sex===k}" onclick="setP('sex','${k}')">${n}</button>`).join('')}</div>
 <div class="grid3">${inp('age','גיל')}${inp('h','גובה (ס"מ)')}${inp('w','משקל (ק"ג)')}</div>
 <div class="grid2">${inp('fat','אחוז שומן (אם ידוע)')}${inp('sleep','שעות שינה בלילה')}</div>
 ${+p.w&&+p.h?(()=>{const b=p.w/((p.h/100)**2),gb=+p.goalW?p.goalW/((p.h/100)**2):0;return `<div class="note small"><b>BMI ${r(b,1)} · ${b<18.5?'תת-משקל':b<25?'תקין':b<30?'עודף משקל':'השמנה'}</b>${b<18.5&&p.goal==='lose'?'<b style="color:var(--warn,#b45309)">במשקל הזה האפליקציה לא בונה תפריט לירידה, רק לשמירה. ⚕️ לבדוק מול רופא / דיאטנית</b>':''}טווח תקין: 18.5-24.9 (${r(18.5*(p.h/100)**2)}-${r(24.9*(p.h/100)**2)} ק"ג בגובה שלך)${gb?` · ביעד: BMI ${r(gb,1)}`:''}</div>`})():''}
 ${!+p.fat&&+p.w&&+p.h&&+p.age?`<p class="tiny">הערכה גסה לפי BMI: כ-${r(1.2*p.w/((p.h/100)**2)+.23*p.age-(p.sex==='m'?16.2:5.4))}% שומן. למדידה מדויקת: משקל עם מד שומן או DEXA.</p>`:''}
 </div><div class="card"><h2>💼 עבודה ושעות היום</h2>
 <label class="f"><span>סוג העבודה (קובע כמה שורפים ביום רגיל, בלי האימונים)</span><select class="in" onchange="setP('work',this.value)">${Object.entries(WORK).map(([k,v])=>`<option value="${k}" ${(p.work||'desk')===k?'selected':''}>${v[0]}</option>`).join('')}</select></label>
 ${inp('steps','צעדים ביום רגיל בלי אימון (מהטלפון או השעון). אם ממלאים, החישוב מדויק יותר')}
 <div class="grid2">${inp('wake','שעת קימה','time')}${inp('bed','שעת שינה','time')}${inp('out','יציאה לעבודה','time')}${inp('back','חזרה הביתה','time')}</div>
 <h3>ימי עבודה</h3><div>${DN.map((d,i)=>`<button class="chip" aria-pressed="${(p.workDays||[0,1,2,3,4]).includes(i)}" onclick="togWD(${i})">${d}</button>`).join('')}</div>
 <label class="f"><span>בוקר בימי עבודה</span><select class="in" onchange="setP('bfast',this.value)">${[['quick',G('לחוץ','לחוצה')+': משהו קטן ומהיר (עד 5 דקות)'],['normal','יש זמן לארוחת בוקר רגילה']].map(([k,n])=>`<option value="${k}" ${(p.bfast||'quick')===k?'selected':''}>${n}</option>`).join('')}</select></label>
 <label class="f"><span>ארוחת צהריים בימי עבודה</span><select class="in" onchange="setP('lunch',this.value)">${[['buy','קונה סלט / אוכל מוכן בעבודה'],['box',G('מביא','מביאה')+' קופסה מהבית'],['home',G('אוכל','אוכלת')+' בבית']].map(([k,n])=>`<option value="${k}" ${(p.lunch||'buy')===k?'selected':''}>${n}</option>`).join('')}</select></label>
 <label class="f"><span>סגנון הבישול</span><select class="in" onchange="setP('simple',this.value==='1')">${[['1','אוכל פשוט ורגיל של בית, מעט הכנה'],['0','גם מנות מושקעות ומצרכים מיוחדים']].map(([k,n])=>`<option value="${k}" ${(p.simple!==false)===(k==='1')?'selected':''}>${n}</option>`).join('')}</select></label>
 <label class="f"><span>כשרות</span><select class="in" onchange="setP('kosher',this.value==='1')">${[['1',G('שומר','שומרת')+' כשרות: בלי בשר וחלב יחד'],['0','לא צריך']].map(([k,n])=>`<option value="${k}" ${(p.kosher!==false)===(k==='1')?'selected':''}>${n}</option>`).join('')}</select></label>
 ${p.kosher!==false?`<label class="f"><span>כמה שעות מחכים אחרי בשרי עד חלבי</span><select class="in" onchange="setP('kwait',this.value,1)">${[1,3,6].map(h=>`<option value="${h}" ${(+p.kwait||3)===h?'selected':''}>${h} ${h===1?'שעה':'שעות'}</option>`).join('')}</select></label>`:''}
 <label class="f"><span>גלוטן</span><select class="in" onchange="setGF(this.value==='1')">${[['0',G('אוכל','אוכלת')+' הכל'],['1','תפריט בלי גלוטן']].map(([k,n])=>`<option value="${k}" ${excl().has('gluten')===(k==='1')?'selected':''}>${n}</option>`).join('')}</select></label>
 ${excl().has('gluten')?`<div class="note small">🌾 לחם, פסטה ושיבולת שועל מתחלפים בגרסה <b>ללא גלוטן</b>, ובמקום קוסקוס, בורגול ופתיתים יש קינואה ואורז.${(p.diag||[]).includes('celiac')?`<div style="margin-top:6px">${MD} בצליאק גם פירור קטן מזיק: קרש חיתוך וטוסטר נפרדים, רק מוצרים עם סימון "ללא גלוטן" (גם שיבולת שועל), ובדיקת דם תקופתית.</div>`:''}</div>`:''}
 <p class="tiny">שינוי כאן בונה מחדש את התפריט מהיום והלאה.</p></div>`;
 h+=`<div class="card"><h2>🏖️ חופשה / חו"ל</h2>${ME.trip?`<p class="small">${fmtD(ME.trip.from)} עד ${fmtD(ME.trip.to)}${ME.trip.where?' · '+esc(ME.trip.where):''}</p>`:'<p class="muted small">נוסעים לשבוע? מסמנים את התאריכים, והאפליקציה עוברת למצב חופשה ואחר כך חוזרת לבד.</p>'}<button class="btn full" onclick="tripSheet()">${ME.trip?'עריכה':'הוספת חופשה'}</button></div>`;
 h+=`<div class="card"><h2>🎯 מטרה</h2><div class="goals">${[['lose','⬇️','לרדת','פחות קלוריות והרבה חלבון. המשקל יורד בקצב שבוחרים'],['recomp','💪','לחטב','קצת פחות קלוריות והרבה חלבון. פחות שומן, יותר שריר. המשקל כמעט לא זז'],['maintain','⚖️','לשמור','בדיוק מה שהגוף שורף. נשארים במשקל שהגעתם אליו'],['gain','⬆️','לעלות','קצת יותר קלוריות והרבה חלבון. בונים שריר או עולים במשקל']].map(([k,i,n,t])=>`<button aria-pressed="${p.goal===k}" onclick="setP('goal','${k}')"><b>${i} ${n}</b><small>${t}</small></button>`).join('')}</div>
 ${p.goal==='maintain'?'':`<div class="grid2">${inp('goalW','משקל יעד (ק"ג)')}${p.goal==='lose'||p.goal==='gain'?`<label class="f"><span>קצב בשבוע</span><select class="in" onchange="setP('rate',this.value,1)">${[.25,.4,.5,.75].map(v=>`<option value="${v}" ${+p.rate===v?'selected':''}>${v} ק"ג${v===.4?' (מומלץ)':''}</option>`).join('')}</select></label>`:''}</div>`}</div>`;
 h+=`<div class="card"><h2>🏋️ אימונים קבועים <button class="btn sm act" onclick="workoutSheet('sched')">+ הוספה</button></h2>${(p.sched||[]).map((s,i)=>{const X=WORKOUTS[s.type],b=burn(s,+p.w||70);return `<div class="kv"><span>${X[1]} ${wName(s)} · ${s.km?s.km+' ק"מ':s.min+' דק׳'} · ${INTENS[s.int]}<br><span class="tiny">${s.days.map(d=>DN[d]).join(' ')}${s.t?' · בשעה '+s.t:' · <u onclick="schedTime('+i+')">הוספת שעה</u>'} · ${b.gross} קל׳</span></span><button class="btn sm" onclick="P().sched.splice(${i},1);resync();save();render()">✕</button></div>`}).join('')||'<p class="muted small">עוד אין.</p>'}</div>`;
 {const G={};Object.keys(FOODS).filter(k=>FOODS[k].q&&foodOK(k)).forEach(k=>{(G[GROUP(k)]=G[GROUP(k)]||[]).push(k)});const S=p.staples||[];
 h+=`<div class="card"><h2>🧺 המוצרים הקבועים שלי</h2><p class="muted small">מסמנים את מה שתמיד יש בבית ושאוכלים באמת. התפריט ייבנה בעיקר מהמוצרים האלה. מסומנים: <b id="stN">${S.length}</b></p>
 ${CATS.filter(g=>G[g]||(p.staplesX||[]).some(x=>x.g===g)||g==='🧻 אחר').map(g=>[g,G[g]||[]]).map(([g,ks])=>`<h3>${g}</h3><div>${ks.map(k=>`<button class="chip" data-st="${k}" aria-pressed="${S.includes(k)}" onclick="togStaple('${k}')">${esc(FOODS[k].n.replace(/ \(.*\)/,''))}</button>`).join('')}${(p.staplesX||[]).map((x,i)=>x.g===g?`<span class="chip" aria-pressed="true">⭐ ${esc(x.n)} <button class="x" onclick="P().staplesX.splice(${i},1);save();render()" aria-label="הסר">✕</button></span>`:'').join('')}<button class="chip" onclick="shopAdd('${g}',1)">➕ אחר</button></div>`).join('')}
 <p class="tiny">⭐ מוצר קבוע שהוספתם נכנס לרשימת הקניות כל שבוע. הוא לא משנה את התפריט.</p>
 <button class="btn pri full" style="margin-top:12px" onclick="stapleApply()">בניית תפריט מהמוצרים שלי</button></div>`}
 h+=`<div class="card mpcard"><h2>❤️ בחירת התפריט שלי</h2><p class="small" style="margin:0 0 10px">הכי חשוב: לבחור מנות ש${G('אתה באמת אוכל ויודע','את באמת אוכלת ויודעת')} להכין. התפריט נבנה מהן, בכמויות שמתאימות ליעד.</p>
 <div class="mpsum">${MPSL.map(([k,n])=>{const c=mpList(k).filter(mLove).length;return `<button class="chip" onclick="menuPick('${k}')">${n} <b class="tnum" style="color:${c>=3?'var(--ok)':'var(--tx2)'}">${c?c+' ❤️':'לבחור'}</b></button>`}).join('')}</div>
 ${(p.mealBan||[]).length?`<p class="tiny" style="margin:6px 0 0">🚫 ${(p.mealBan||[]).length} מנות מסומנות "לא בשבילי"</p>`:''}
 <button class="btn pri full" style="margin-top:10px" onclick="menuPick()">❤️ לבחור מנות מהתפריט</button></div>`;
 h+=`<div class="card"><h2>🍴 אוכל</h2><h3>${G('אוהב','אוהבת')}</h3>${likeList()}
 <h3>⭐ המנות שלי</h3><p class="tiny" style="margin:0 0 6px">מנה ש${G('אתה יודע','את יודעת')} להכין ולא מופיעה כאן? מוסיפים אותה פעם אחת, והיא נכנסת לתפריט עם כמויות מחושבות.</p>${myDishes()}
 <h3>🕯️ שבת</h3><label class="f"><span>ארוחת שישי בערב גדולה, ושבת עם אוכל של שבת</span><select class="in" onchange="setShab('shab',this.value==='1')">${[['1','כן, יש אצלנו ארוחת שבת'],['0','לא, שבת כמו כל יום']].map(([k,n])=>`<option value="${k}" ${(shabOn()?'1':'0')===k?'selected':''}>${n}</option>`).join('')}</select></label>
 ${shabOn()?`<div class="grid2"><label class="f"><span>שעת ארוחת שישי</span><input class="in" type="time" value="${shabTime()}" onchange="setShab('shabT',this.value)"></label><label class="f"><span>כמה לחסוך לשבת</span><select class="in" onchange="setShab('shabK',+this.value)">${[[250,'מעט (250 קל׳)'],[400,'בינוני (400 קל׳)'],[600,'הרבה (600 קל׳)']].map(([k,n])=>`<option value="${k}" ${shabBank()===k?'selected':''}>${n}</option>`).join('')}</select></label></div><p class="tiny" style="margin:-4px 0 10px">בראשון עד חמישי התפריט קטן קצת, ובשישי בערב מקבלים את כל מה שנחסך. בשבת בבוקר ובצהריים יש אוכל של שבת. היעד השבועי נשאר אותו דבר.</p>`:''}
 <h3>🍰 פינוק מתוכנן</h3><label class="f"><span>כמה פעמים בשבוע מתוק אמיתי בתפריט (עוגה, עוגיות, מאפה, גלידה)?</span><select class="in" onchange="setP('treats',this.value,1)">${[0,1,2,3,4,5,7].map(n=>`<option value="${n}" ${nTreat()===n?'selected':''}>${n===0?'בלי':n===7?'כל יום':n+' פעמים'}</option>`).join('')}</select></label>
 <p class="tiny" style="margin-top:-4px">הפינוק מגיע כקינוח אחרי ארוחת הצהריים, ושאר היום מתאים את עצמו כדי להישאר ביעד. ${sugarIssue()?'בגלל הסוכר המנה קטנה יותר (למשל חצי קרואסון), ודווקא אחרי ארוחה היא מעלה את הסוכר פחות.':''}</p>
 <h3>${G('לא אוכל','לא אוכלת')}</h3>${tagList('dislikes','למשל: פטריות, טונה')}
 <h3>אלרגיות / רגישויות</h3><div>${chips(p.allergy||[],ALLERGY,'allergy')}</div>
 <p class="tiny" style="margin:8px 0 0">✍️ אחר: אלרגיה או רגישות שלא ברשימה. כל מוצר ומנה שיש בשם שלהם את המילה הזו לא ייכנסו לתפריט.</p>${tagList('allergyX','למשל: תות, קיווי, חרדל')}
 <label class="f"><span>סגנון תזונה</span><select class="in" onchange="setP('diet',this.value)">${[['all','הכל'],['pesc','בלי בשר (דגים כן)'],['veg','צמחוני'],['vegan','טבעוני']].map(([k,n])=>`<option value="${k}" ${p.diet===k?'selected':''}>${n}</option>`).join('')}</select></label>
 ${p.diet==='vegan'?`<div class="note small">🌱 החלבון מגיע מקטניות, טופו, אדממה, טחינה ואגוזים.<div style="margin-top:6px">${MD} בתפריט טבעוני צריך תוסף ויטמין B12, ולבדוק ברזל, ויטמין D ואומגה 3 בבדיקות הדם.</div></div>`:p.diet==='veg'?`<div class="note small">🥚 החלבון מגיע מביצים, גבינות, יוגורט, קטניות וטופו.</div>`:''}</div>`;
 h+=`<div class="card"><h2>🔁 רגיל או מלא?</h2><p class="small" style="margin:0 0 8px">בוחרים מה אתם באמת קונים. היעד היומי לא משתנה: אם בחרתם משהו עשיר יותר, התפריט מקטין קצת את המנה או מוריד משהו אחר באותו יום.</p>
 <div class="grid2" style="margin-bottom:8px"><button class="btn sm" onclick="setVer('*','reg')">הכל רגיל</button><button class="btn sm" onclick="setVer('*','whole')">הכל מלא ורזה</button></div>
 <div class="vrow"><b>🏃 מוצרי פיטנס ודיאט</b><div class="seg"><button aria-pressed="${p.fit!==false}" onclick="setFit(true)">כן</button><button aria-pressed="${p.fit===false}" onclick="setFit(false)">רק אוכל רגיל</button></div><div class="tiny">דגני בוקר וחטיפים בסגנון פיטנס, חטיף ומשקה חלבון, לחם קל, פריכיות, יוגורט 0%, משקה שקדים או סויה${sugarIssue()?'. ⚕️ עם סוכר גבוה מוצעים רק המוצרים שלא מקפיצים סוכר, לבדוק מול רופא / דיאטנית':''}</div></div>
 ${VERS.map(v=>{const c=verOf(v),A=FOODS[v.o[0][0]],B=FOODS[c],dk=Math.round(B.v[0]-A.v[0]),df=B.v[4]-A.v[4];return `<div class="vrow"><b>${v.n}</b><div class="seg">${v.o.map(([k,l])=>`<button aria-pressed="${c===k}" onclick="setVer('${v.b}','${k}')">${l}</button>`).join('')}</div>${c!==v.o[0][0]?`<div class="tiny">${dk?`${dk>0?'+':'−'}${Math.abs(dk)} קל׳ ל-100 ג׳`:'כמעט אותן קלוריות'}${Math.abs(df)>=1?` · סיבים: ${r(B.v[4],1)} ג׳ במקום ${r(A.v[4],1)}`:''}${df<-1?', פחות שובע':''}${sugarIssue()&&GI[c]>(GI[v.b]||0)+5?' · ⚕️ עם סוכר גבוה עדיף מלא, לבדוק מול רופא / דיאטנית':''}</div>`:''}</div>`}).join('')}</div>`;
 h+=`<div class="card"><h2>🩺 בריאות ${MD}</h2>${p.sex==='f'?`<label class="f"><span>הריון או הנקה</span><select class="in" onchange="setP('preg',this.value)">${[['','לא'],['preg','בהריון'],['nurse','מניקה']].map(([k,n])=>`<option value="${k}" ${(p.preg||'')===k?'selected':''}>${n}</option>`).join('')}</select></label>${p.preg?`<div class="note small">${p.preg==='preg'?'בהריון אין תפריט לירידה במשקל, ויוצאים מהתפריט גבינות מלוחות (פטה, בולגרית) וסושי.':'בהנקה אין תפריט לירידה במשקל.'} הצורך בקלוריות בהריון ובהנקה גבוה מהרגיל, והאפליקציה לא מחשבת את התוספת: קובעים אותה מול רופא או דיאטנית. ⚕️ לבדוק מול רופא / דיאטנית</div>`:''}`:''}
 <label class="f"><span>הפרעת אכילה, עכשיו או בעבר</span><select class="in" onchange="setP('ed',this.value==='1')">${[['0','לא'],['1','כן']].map(([k,n])=>`<option value="${k}" ${(p.ed?'1':'0')===k?'selected':''}>${n}</option>`).join('')}</select></label><h3>אבחנות</h3><div>${chips(p.diag||[],Object.fromEntries(Object.entries(DIAG).map(([k,d])=>[k,d.n])),'diag')}</div>
 <p class="tiny" style="margin:8px 0 0">✍️ אחר: אבחנה שלא ברשימה. היא תופיע בדוח לרופא, אבל התפריט לא משתנה לפיה. ${MD}</p>${tagList('diagX','למשל: אנמיה, מיגרנה')}
 <h3>תרופות ותוספים</h3>${tagList('meds','שם התרופה + מינון')}
 ${medHits().length?`<p class="tiny">זוהו: ${medHits().map(m=>esc(m.n)).join(', ')}</p>`:''}</div>`;
 h+=`<div class="card"><h2>⚙️ הגדרות</h2>`;
 if(1){}else if(admLocked())h+=`<div class="note"><b>🔒 נעול</b>${AIP?`<div class="small">קוד גישה ל-AI: ${PASS()?mask(PASS()):'לא הוזן'}</div>`:''}<div class="small">מפתח AI: ${KEY()?mask(KEY()):'לא הוזן'}</div><div class="tiny" style="margin-top:4px">המפתח, טעינת קבצים ומחיקת אנשים נעולים בטלפון הזה.</div><button class="btn sm" style="margin-top:8px" onclick="admSheet('open')">🔓 פתיחה עם קוד מנהל</button></div>`;
 else if(CAM)h+=`${AIP?`<label class="f"><span>קוד גישה ל-AI (לצילום צלחת, בדיקות ותוויות). מקבלים אותו ממי שנתן לך את האפליקציה.</span><input class="in" id="pIn" value="${esc(PASS())}" onchange="setPass(this.value)" onpaste="setTimeout(()=>setPass(this.value),50)" autocomplete="off" autocapitalize="off"></label><p class="tiny" id="pMsg"></p><details class="more"><summary class="small muted">יש לי מפתח AI משלי</summary>`:''}<label class="f"><span>מפתח AI לצילום צלחת, בדיקות ותוויות: מפתח Claude (מתחיל ב-sk-ant-) או מפתח Gemini (מתחיל ב-AIza). נשמר רק בטלפון.</span><input class="in" type="password" id="kIn" value="${esc(KEY())}" placeholder="sk-ant-…" onchange="setKey(this.value)" onpaste="setTimeout(()=>setKey(this.value),50)" autocomplete="off"></label><p class="tiny" id="kMsg">${keyMsg(KEY())}</p>${AIP?'</details>':''}`;
 h+=`<button class="btn full" style="margin-bottom:8px" onclick="termsSheet()">📄 תנאי שימוש ופרטיות</button><button class="btn full" style="margin-bottom:8px" onclick="codeSheet()">🔐 ${codeGet()?'הקוד האישי שלי · מגובה בענן':'גיבוי בענן עם קוד אישי'}</button><div class="grid2"><button class="btn" onclick="exportData()">💾 גיבוי לקובץ</button><button class="btn" onclick="admLocked()?admNo():$('impFile').click()">${admLocked()?'🔒':'📂'} טעינת קובץ</button></div>
 <div class="note small" style="margin-top:10px"><b>🔒 נעילת מנהל</b>${!ADMH()?`קוד שרק ${G('אתה יודע','את יודעת')} נועל ${CAM?'את מפתח ה-AI, ':''}טעינת קבצים ומחיקת אנשים.<button class="btn sm full" style="margin-top:8px" onclick="admSheet('set')">לקבוע קוד מנהל</button>`:admLocked()?'פעילה. ההגדרות הרגישות נעולות.':`<span>פתוח עכשיו. ננעל לבד כשיוצאים מהמסך.</span><div class="grid2" style="margin-top:8px"><button class="btn sm" onclick="admLock()">🔒 לנעול עכשיו</button><button class="btn sm" onclick="admOff()">להסיר את הנעילה</button></div>`}</div>
 <button class="btn full" style="margin-top:10px" onclick="peopleSheet()">👥 החלפת אדם / הוספה</button><p class="tiny" style="text-align:center;margin:10px 0 0">גרסה ${VER} · <u onclick="location.reload()">רענון</u></p></div>`;
 $('view').innerHTML=h}
function togWD(i){const p=P(),a=p.workDays||[0,1,2,3,4];p.workDays=a.includes(i)?a.filter(x=>x!==i):[...a,i];rebuildFrom();save();render()}
function schedTime(i){const t=prompt('באיזו שעה האימון? למשל 18:30',P().sched[i].t||'');if(t==null)return;if(t&&ENG.T2M(t.trim())==null){toast('צריך לכתוב שעה כמו 18:30');return}P().sched[i].t=t.trim();resync();save();render()}
function nextRest(){for(let i=0;i<7;i++){const d=addDays(TODAY(),i);if(!dayWorkouts(d).length)return d}return TODAY()}
function setShab(f,v){if(f==='shabT'&&!/^\d\d:\d\d$/.test(v||''))return;P()[f]=v;save();render()}
// טווחים הגיוניים: לא בונים תפריט על גיל 3 או משקל 500
const RANGE={age:[16,100,'גיל'],h:[120,230,'גובה'],w:[30,300,'משקל'],fat:[3,60,'אחוז שומן'],sleep:[3,14,'שעות שינה'],goalW:[30,300,'משקל יעד']};
function setP(f,v,num){if(num&&v!==''){v=+String(v).replace(',','.');if(f==='h'&&v>1&&v<2.5){v=Math.round(v*100);toast(`הגובה נשמר בסנטימטרים: ${v}`)}
  const g=RANGE[f];if(g&&!(v>=g[0]&&v<=g[1])){toast(`${g[2]}: צריך מספר בין ${g[0]} ל-${g[1]}`);render();return}}
 P()[f]=num?(v===''?'':+v):v;if(f==='w'&&+v){ME.weights=ME.weights.filter(x=>x.date!==TODAY());ME.weights.push({date:TODAY(),kg:+v})}
 if(f==='work')P().act=WORK[v][1];
 if(ME.plan){if(f==='lunch'||f==='simple'||f==='bfast'||f==='diet'||f==='preg'){ALTC={};rebuildFrom();refit()}else if(f==='shab'||f==='shabT'||f==='shabK'){}else if(f==='wake'||f==='bed'||f==='out'||f==='back'||f==='work'||f==='steps'||f==='w')resync();else refit()}save();render()}
// בונה מחדש את התפריט מהיום והלאה (ימים שכבר סומנו בהם ארוחות נשארים)
function setGF(on){const p=P(),a=p.allergy=(p.allergy||[]).filter(x=>x!=='gluten');if(on)a.push('gluten');ALTC={};if(ME.plan){rebuildFrom();refit()}save();render();toast(on?'התפריט נבנה מחדש בלי גלוטן':'התפריט נבנה מחדש')}
function rebuildFrom(){DPC={};let prev=[];ME.plan.days.forEach((day,i)=>{if(day.date>=TODAY()&&!locked(day.date)&&!ME.log.some(x=>x.date===day.date&&x.src==='plan')){seed=hash(day.date+Date.now());ME.plan.days[i]=buildDay(day.date,prev,ME.plan.days[i-1])}prev=[...prev.slice(-8),...ME.plan.days[i].meals.map(m=>m.id)]})}
function tog(f,k){const a=P()[f]=P()[f]||[];const i=a.indexOf(k);i<0?a.push(k):a.splice(i,1);ME.plan=null;save();render()}
function tagDel(f,i){P()[f].splice(i,1);if(f==='dislikes'||f==='allergyX')ME.plan=null;save();render()}
function addTag(f){const el=$('add_'+f),v=el.value.trim();if(!v)return;(P()[f]=P()[f]||[]).push(v);if(f==='likes'){if(ME.plan){ALTC={};rebuildFrom();refit()}}else if(f!=='meds'&&f!=='diagX')ME.plan=null;save();render()}

// ===== אנשים, גיבוי וטעינה =====
function peopleSheet(){openSheet(`<h2>👥 מי משתמש עכשיו?</h2>${Object.entries(DB.people).map(([id,x])=>`<div class="kv"><button class="btn ${id===DB.cur?'pri':''} grow" style="justify-content:flex-start" onclick="switchTo('${id}')">${id===DB.cur?'✓ ':''}${esc(x.profile.name||'בלי שם')}</button>${Object.keys(DB.people).length>1?`<button class="btn sm" onclick="delPerson('${id}')">🗑️</button>`:''}</div>`).join('')}
 <button class="btn full" style="margin-top:10px" onclick="newPerson()">+ אדם חדש</button><button class="btn full" style="margin-top:10px" onclick="admLocked()?admNo():$('impFile').click()">📂 טעינת תיק מקובץ</button>`)}
function switchTo(id){DB.cur=id;ME=DB.people[id];save();closeSheet();go('today')}
function newPerson(){const id='p'+Date.now();DB.people[id]=blank();DB.people[id].profile.versDef='reg';switchTo(id);go('profile')}
function delPerson(id){if(admLocked()&&admNo())return;if(!confirm('למחוק את כל הנתונים של '+(DB.people[id].profile.name||'האדם הזה')+'?'))return;delete DB.people[id];if(DB.cur===id)DB.cur=Object.keys(DB.people)[0];ME=DB.people[DB.cur];save();closeSheet();render()}
// ===== קוד אישי: גיבוי בענן מוצפן. הקוד נשאר רק אצל המשתמש; השרת מקבל מידע נעול ולא יכול לקרוא אותו =====
const SYNC=AIP0.replace(/\/ai$/,'/sync'),CA='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const codeGet=()=>{try{return localStorage.getItem('diet-code')||''}catch(e){return''}};
const codeFmt=c=>c.replace(/(.{4})(?=.)/g,'$1-');
const codeClean=v=>String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const codeOK=c=>c.length===12&&[...c].every(x=>CA.includes(x));
const b64=u=>{let s='';u=new Uint8Array(u);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};
const ub64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function codeKeys(c){const E=new TextEncoder(),h=await crypto.subtle.digest('SHA-256',E.encode('diet.sof/id/'+c)),id=[...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('');
 const base=await crypto.subtle.importKey('raw',E.encode(c),'PBKDF2',false,['deriveKey']);
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:E.encode('diet.sof/key/v1'),iterations:150000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);return{id,key}}
async function syncCall(o){const r=await fetch(SYNC,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(o)});let j={};try{j=await r.json()}catch(e){}if(!r.ok){const e=new Error(j.error||('http '+r.status));e.status=r.status;throw e}return j}
let SYT=0,SYB=0;
async function syncUp(quiet){const c=codeGet();if(!c||SYB)return;SYB=1;try{const{id,key}=await codeKeys(c),iv=crypto.getRandomValues(new Uint8Array(12));
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(DB)));const j=await syncCall({op:'put',id,iv:b64(iv),data:b64(data)});
 localStorage.setItem('diet-sync',String(j.t||Date.now()));localStorage.removeItem('diet-dirty');if(!quiet)toast('🔐 גובה בענן')}
 catch(e){if(!quiet)toast(e.status===413?'הגיבוי גדול מדי':'הגיבוי לא הצליח. ננסה שוב אוטומטית.')}finally{SYB=0}}
// אחרי כל שמירה: גיבוי בענן אחרי חצי דקה של שקט
function syncSoon(){if(!codeGet())return;try{localStorage.setItem('diet-dirty','1')}catch(e){}clearTimeout(SYT);SYT=setTimeout(()=>syncUp(1),30000)}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&codeGet()&&localStorage.getItem('diet-dirty')){clearTimeout(SYT);syncUp(1)}});
window.addEventListener('online',()=>{if(codeGet()&&localStorage.getItem('diet-dirty'))syncUp(1)});
async function codeNew(){const r=crypto.getRandomValues(new Uint8Array(12)),c=[...r].map(x=>CA[x%CA.length]).join('');localStorage.setItem('diet-code',c);localStorage.removeItem('diet-sync');await syncUp(1);codeSheet(1);if(!+localStorage.getItem('diet-sync'))toast('הקוד נוצר, אבל הגיבוי הראשון עוד לא עלה. הוא יעלה כשיהיה חיבור.')}
function codeSheet(fresh){const c=codeGet(),t=+localStorage.getItem('diet-sync')||0;
 openSheet(c?`<h2>🔐 הקוד האישי שלך</h2>${fresh?'<div class="note small"><b>חשוב לשמור את הקוד עכשיו</b>בצילום מסך, בפתק או בהודעה לעצמך. בלי הקוד אי אפשר לשחזר את המידע, וגם אנחנו לא יכולים: אין לנו אותו.</div>':''}
  <div dir="ltr" style="font:700 28px/1.3 monospace;text-align:center;letter-spacing:2px;margin:14px 0;user-select:all">${codeFmt(c)}</div>
  <button class="btn pri full" onclick="codeCopy()">📋 העתקת הקוד</button>
  <p class="small muted" style="margin-top:10px">${t?'גיבוי אחרון: '+new Date(t).toLocaleString('he-IL',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'}):'עוד לא גובה'} · המידע מגובה לבד אחרי כל שינוי.</p>
  <button class="btn full" onclick="syncUp()">⬆️ גיבוי עכשיו</button>
  <details class="more" style="margin-top:10px"><summary class="small muted">הפסקת הגיבוי ומחיקה מהשרת</summary><p class="small">המידע יימחק מהשרת ויישאר רק בטלפון הזה.</p><button class="btn full" onclick="codeDel()">🗑️ למחוק מהשרת</button></details>`
 :`<h2>🔐 גיבוי בענן עם קוד אישי</h2><p class="small">מקבלים קוד של 12 תווים. כל המידע מגובה לבד, <b>נעול בקוד הזה עוד בטלפון</b>, כך שגם אנחנו לא יכולים לקרוא אותו. טלפון חדש או טלפון שאבד: מקלידים את הקוד וכל המידע חוזר.</p>
  <button class="btn pri full" onclick="codeNew()">✨ יצירת קוד אישי</button><button class="btn full" style="margin-top:8px" onclick="codeRestoreSheet()">יש לי כבר קוד</button>`)}
async function codeCopy(){try{await navigator.clipboard.writeText(codeFmt(codeGet()));toast('הקוד הועתק')}catch(e){toast('אפשר לסמן את הקוד ולהעתיק')}}
async function codeDel(){if(admLocked()){admNo();return}if(!confirm('למחוק את הגיבוי מהשרת?'))return;try{const{id}=await codeKeys(codeGet());await syncCall({op:'del',id});localStorage.removeItem('diet-code');localStorage.removeItem('diet-sync');closeSheet();render();toast('הגיבוי נמחק מהשרת')}catch(e){toast('לא הצלחתי למחוק. אפשר לנסות שוב.')}}
function codeRestoreSheet(){openSheet(`<h2>🔐 שחזור עם קוד אישי</h2><label class="f"><span>הקוד (12 תווים)</span><input class="in" id="cIn" dir="ltr" autocomplete="off" autocapitalize="characters" placeholder="XXXX-XXXX-XXXX" style="font-family:monospace;font-size:20px;text-align:center"></label><button class="btn pri full" onclick="codeRestore($('cIn').value)">שחזור</button><p class="small" id="cMsg"></p>`)}
async function codeRestore(v){if(typeof admLocked==='function'&&admLocked()){admNo();return}const c=codeClean(v),m=$('cMsg');if(!codeOK(c)){m.textContent='הקוד צריך להיות 12 תווים, כמו ABCD-EFGH-JK23';return}m.innerHTML='<span class="spin"></span> מחפש…';
 try{const{id,key}=await codeKeys(c),j=await syncCall({op:'get',id}),raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:ub64(j.iv)},key,ub64(j.data)),D=cleanDB(JSON.parse(new TextDecoder().decode(raw)));
  if(!D)throw new Error('bad');const n=Object.keys(D.people).length;
  if(DB&&Object.keys(DB.people||{}).some(k=>DB.people[k].profile?.w)&&!confirm(`נמצא גיבוי (${n} ${n===1?'אדם':'אנשים'}). להחליף את מה שיש בטלפון הזה?`)){m.textContent='';return}
  localStorage.setItem('diet1',JSON.stringify(D));localStorage.setItem('diet-code',c);localStorage.setItem('diet-sync',String(j.t||Date.now()));location.reload()}
 catch(e){m.textContent=e.status===404?'לא נמצא גיבוי עם הקוד הזה. כדאי לבדוק שהקוד הוקלד נכון.':e.name==='OperationError'?'הקוד לא מתאים לגיבוי.':'לא הצלחתי להתחבר. אפשר לנסות שוב.'}}
// ===== תנאי שימוש ופרטיות: מוצגים פעם אחת בכל טלפון, וזמינים תמיד מהפרופיל =====
const TERMS_V='1';
const TERMS_HTML=`<h2>📄 תנאי שימוש ופרטיות</h2><div class="small" style="line-height:1.7">
<p><b>מה זה דיאטה.סוף.</b> אפליקציה שבונה תפריט, רשימת קניות וסדר יום לפי הנתונים שמזינים בה. זה כלי עזר לאורח חיים, <b>לא ייעוץ רפואי ולא טיפול</b>, ולא מחליף רופא או דיאטנית.</p>
<p><b>⚕️ מתי לבדוק קודם עם רופא או דיאטנית.</b> בהריון או בהנקה, בסוכרת או במחלה כרונית אחרת, כשלוקחים תרופות, בהפרעת אכילה עכשיו או בעבר, ומתחת לגיל 18. הערות שמסומנות "⚕️ לבדוק מול רופא / דיאטנית" הן מידע כללי, ולא הוראה לשנות טיפול.</p>
<p><b>הכמויות והקלוריות הן הערכה.</b> הערכים מבוססים על טבלאות מזון ממוצעות, ובמנות קנויות על מנה רגילה. ה-AI יכול לטעות בצילום: תמיד אפשר לתקן ידנית.</p>
<p><b>איפה המידע נשמר.</b> כל מה שמזינים (משקל, בדיקות דם, תרופות, ארוחות) נשמר <b>בטלפון הזה בלבד</b>. אנחנו לא אוספים, לא מוכרים ולא מעבירים אותו לאף אחד, ואין פרסומות.</p>
<p><b>📸 צילומים.</b> צילום צלחת, בדיקת דם, תווית או מסך של שעון נשלח דרך השרת שלנו לשירות ה-AI של Google (Gemini) לצורך הקריאה בלבד, וחוזרת רק התשובה. אנחנו לא שומרים את התמונה. כדי לשמור על השירות יש מכסת צילומים יומית לכל טלפון, ולשם כך נשמר בשרת מונה יומי עם מזהה אקראי של הטלפון, בלי שם ובלי תוכן.</p>
<p><b>🔐 גיבוי בענן (רק אם בוחרים).</b> עם קוד אישי, המידע ננעל (מוצפן) בטלפון לפני שהוא נשלח, ובשרת נשמרת רק הגרסה הנעולה. אין לנו את הקוד ולכן אנחנו לא יכולים לקרוא את המידע או לשחזר קוד שאבד. אפשר למחוק את הגיבוי מהשרת בכל רגע מהפרופיל.</p>
<p><b>⌚ שעון ו"בריאות".</b> נתוני צעדים וקלוריות נכנסים רק כשמדביקים אותם, ונשמרים בטלפון.</p>
<p><b>מחיקה.</b> מחיקת האפליקציה או ניקוי נתוני האתר בדפדפן מוחקים את כל המידע מהטלפון. גיבוי בענן נמחק מהפרופיל.</p>
<p><b>אחריות.</b> השימוש באחריות המשתמש. התפריטים נבנים אוטומטית ואין בהם התחייבות לתוצאה. אם מרגישים לא טוב, מפסיקים ופונים לרופא.</p>
<p class="tiny muted">גרסה ${TERMS_V} · דיאטה.סוף</p></div>`;
const termsOK=()=>{try{return localStorage.getItem('diet-terms')===TERMS_V}catch(e){return true}};
function termsSheet(){openSheet(TERMS_HTML)}
function termsGate(){if(termsOK()||navigator.webdriver||document.getElementById('termsGate'))return;const d=document.createElement('div');d.id='termsGate';
 d.style.cssText='position:fixed;inset:0;z-index:90;background:var(--bg);overflow:auto;padding:24px 20px calc(24px + env(safe-area-inset-bottom))';
 d.innerHTML=`<div style="max-width:560px;margin:0 auto">${TERMS_HTML}<button class="btn pri full" style="margin-top:14px" onclick="termsAccept()">✓ קראתי, אפשר להתחיל</button></div>`;document.body.append(d)}
function termsAccept(){try{localStorage.setItem('diet-terms',TERMS_V)}catch(e){}document.getElementById('termsGate')?.remove()}
function exportData(){const b=new Blob([JSON.stringify({diet1:1,person:ME},null,1)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=`diet-backup-${TODAY()}.json`;a.click()}
$('impFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(admLocked()){admNo();return}try{const j=JSON.parse(await f.text());const per=j.person||j;if(!per||typeof per!=='object'||!per.profile||typeof per.profile!=='object')throw 0;
 const x=cleanPerson(per);const id='p'+Date.now();
 const same=Object.entries(DB.people).find(([,v])=>v.profile.name&&v.profile.name===x.profile.name);
 if(same&&confirm(`כבר יש תיק של ${x.profile.name}. להחליף אותו בקובץ?`)){DB.people[same[0]]=x;DB.cur=same[0]}else{DB.people[id]=x;DB.cur=id}
 const only=DB.people.me;if(only&&!bmr(only.profile)&&DB.cur!=='me')delete DB.people.me;
 ME=DB.people[DB.cur];save();closeSheet();go('today');toast('התיק של '+(x.profile.name||'')+' נטען')}catch(err){toast('הקובץ לא תקין')}};
// ===== חיישן סוכר (CGM) =====
// קריאות נשמרות כ-[זמן במילישניות, ערך ב-mg/dL]. מקורות: קובץ ייצוא מאפליקציית החיישן, צילום מסך, או הזנה ידנית. בלי חיבור לשירות חיצוני.
const hm=t=>{const d=new Date(t);return `${d.getHours()}:${String(d.getMinutes()).padStart(2,'0')}`};
const gluTxt=v=>v<70?'נמוך':v<=140?'בטווח':v<=180?'מעט גבוה':'גבוה';
const gluCol=v=>v<70?'var(--bad)':v<=140?'var(--ok)':v<=180?'var(--warn)':'var(--bad)';
function addCgm(list){const m=new Map(ME.cgm.map(x=>[Math.round(x[0]/6e4),x]));list.forEach(x=>{if(x[1]>20&&x[1]<600)m.set(Math.round(x[0]/6e4),[x[0],r(x[1])])});
 const cut=Date.now()-90*864e5;ME.cgm=[...m.values()].filter(x=>x[0]>cut).sort((a,b)=>a[0]-b[0]);save()}
// עלייה בסוכר אחרי ארוחה: השיא בשעתיים וחצי שאחריה פחות הערך שלפניה
function riseAfter(at){if(!at)return null;const C=ME.cgm;const before=C.filter(x=>x[0]<=at&&x[0]>at-40*6e4).pop();const win=C.filter(x=>x[0]>at&&x[0]<=at+150*6e4);
 if(!before||win.length<3)return null;const pk=win.reduce((a,x)=>x[1]>a[1]?x:a);return{base:before[1],peak:pk[1],rise:pk[1]-before[1],min:r((pk[0]-at)/6e4)}}
function mealRise(id){if(!ME.cgm||!ME.cgm.length)return null;const xs=ME.log.filter(x=>x.mid===id).map(x=>riseAfter(x.at)).filter(Boolean);return xs.length?xs.reduce((a,x)=>a+x.rise,0)/xs.length:null}
function parseCsvTime(s){s=s.trim().replace(/^"|"$/g,'');let m=s.match(/^(\d{4})-(\d\d)-(\d\d)[T ](\d\d?):(\d\d)/);if(m)return new Date(+m[1],m[2]-1,+m[3],+m[4],+m[5]).getTime();
 m=s.match(/^(\d\d?)[-/.](\d\d?)[-/.](\d{4})[ T,]+(\d\d?):(\d\d)/);if(m)return new Date(+m[3],m[2]-1,+m[1],+m[4],+m[5]).getTime();return NaN}
function parseCgmCsv(txt){const L=txt.split(/\r?\n/).filter(x=>x.trim());const hi=L.findIndex(l=>/glucose|גלוקוז|סוכר/i.test(l)&&/time|זמן|תאריך/i.test(l));if(hi<0)throw new Error('לא מצאתי בקובץ עמודה של סוכר.');
 const dl=[',',';','\t'].sort((a,b)=>L[hi].split(b).length-L[hi].split(a).length)[0],H=L[hi].split(dl).map(x=>x.toLowerCase());
 const tc=H.findIndex(h=>/timestamp|time|זמן|תאריך/.test(h)),vc=H.map((h,i)=>/(glucose|גלוקוז|סוכר)/.test(h)&&!/trend|rate|type|event/.test(h)?i:-1).filter(i=>i>=0);
 if(tc<0||!vc.length)throw new Error('לא הצלחתי לזהות את עמודות הזמן והסוכר.');const out=[];
 L.slice(hi+1).forEach(l=>{const c=l.split(dl),t=parseCsvTime(c[tc]||'');if(isNaN(t))return;for(const i of vc){const v=parseFloat((c[i]||'').replace(/"/g,''));if(v>0){out.push([t,/mmol/.test(H[i])||v<30?v*18:v]);break}}});
 if(!out.length)throw new Error('לא נמצאו קריאות בקובץ.');return out}
let gDay=null;
function vGlu(){const C=ME.cgm,now=Date.now();let h=`<div class="card"><h2>📈 חיישן סוכר</h2><p class="muted small">אפשר להכניס קריאות מקובץ שמייצאים מאפליקציית החיישן (LibreView או Dexcom Clarity), או ידנית. האפליקציה מחברת בין הקריאות לארוחות, ולומדת מה מעלה לך את הסוכר.</p>
 <div class="${CAM?'grid3':'grid2'}"><button class="btn sm" onclick="$('cgmFile').click()">📄 קובץ</button>${CAM?`<button class="btn sm" onclick="cgmPhotoSheet()">📷 צילום</button>`:''}<button class="btn sm" onclick="cgmManualSheet()">✍️ ידני</button></div>
 <input type="file" id="cgmFile" class="hide" accept=".csv,.txt,text/csv" onchange="cgmFileGo(this)"></div>`;
 if(!C.length)return h+`<div class="card"><div class="empty"><div class="e">📈</div>עוד אין קריאות.</div></div>`;
 const D=C.filter(x=>x[0]>now-14*864e5),avg=D.reduce((a,x)=>a+x[1],0)/(D.length||1),gmi=3.31+.02392*avg;
 const tir=a=>r(D.filter(x=>x[1]>=70&&x[1]<=a).length/(D.length||1)*100),low=r(D.filter(x=>x[1]<70).length/(D.length||1)*100);
 h+=`<div class="card"><h2>14 הימים האחרונים</h2><div class="grid3" style="text-align:center"><div><div class="bignum" style="font-size:28px">${r(avg)}</div><div class="tiny">ממוצע mg/dL</div></div><div><div class="bignum" style="font-size:28px">${tir(140)}%</div><div class="tiny">בטווח 70-140</div></div><div><div class="bignum" style="font-size:28px">${r(gmi,1)}%</div><div class="tiny">הערכת HbA1c (GMI)</div></div></div>
 <div class="kv"><span>בטווח 70-180</span><b>${tir(180)}%</b></div><div class="kv"><span>מתחת ל-70</span><b>${low}%</b></div><div class="kv"><span>קריאות</span><b>${D.length}</b></div>
 <p class="tiny">GMI הוא הערכה של HbA1c לפי הממוצע בחיישן, והוא לא תמיד זהה לבדיקת הדם.</p>${low>=4?`<div class="note medn">יותר מ-4% מהזמן מתחת ל-70. ${MD}</div>`:''}</div>`;
 const days=[...new Set(C.map(x=>iso(x[0])))].slice(-14);gDay=days.includes(gDay)?gDay:days[days.length-1];
 h+=`<div class="card"><h2>יום ${DFULL[wd(gDay)]} ${fmtD(gDay)}</h2><div class="days">${days.map(d=>`<button class="day" style="width:50px" aria-pressed="${d===gDay}" onclick="gDay='${d}';render()">${DN[wd(d)]}<b>${fmtD(d).split('.')[0]}</b></button>`).join('')}</div>${gChart(gDay)}<p class="tiny">הפס הירוק הוא הטווח 70-140. הנקודות הן ארוחות שסימנת.</p></div>`;
 const M=ME.log.filter(x=>x.at).map(x=>({x,R:riseAfter(x.at)})).filter(o=>o.R).sort((a,b)=>b.x.at-a.x.at).slice(0,15);
 if(M.length)h+=`<div class="card"><h2>🍽️ הסוכר אחרי ארוחות</h2>${M.map(({x,R})=>`<div class="kv"><span>${esc(x.name.slice(0,40))}<br><span class="tiny">${fmtD(x.date)} ${hm(x.at)} · ${R.base} ← שיא ${R.peak} אחרי ${R.min} דק׳</span></span><b style="color:${R.rise<30?'var(--ok)':R.rise<50?'var(--warn)':'var(--bad)'}">+${R.rise}</b></div>`).join('')}
 <p class="tiny">עלייה של פחות מ-30 טובה, 30-50 בינונית, ומעל 50 גבוהה. ארוחות שמעלות לך את הסוכר מקבלות ציון נמוך יותר, והתפריט בוחר אותן פחות.</p></div>`;
 const hiAvg=avg>117||tir(140)<85;if(hiAvg)h+=`<div class="card"><div class="note medn"><b>📈 הסוכר נוטה להיות גבוה</b>הממוצע או הזמן בטווח מראים שהסוכר עולה יותר מהרצוי. כדאי להראות את הנתונים לרופא, במיוחד יחד עם HbA1c. ${MD}</div></div>`;
 return h}
function gChart(d){const t0=new Date(d+'T00:00').getTime(),t1=t0+864e5,P=ME.cgm.filter(x=>x[0]>=t0&&x[0]<t1),w=340,hh=170,pd=16;
 const X=t=>w-pd-(t-t0)/864e5*(w-2*pd),Y=v=>pd+(250-Math.min(v,250))/210*(hh-2*pd);
 const meals=ME.log.filter(x=>x.at&&x.at>=t0&&x.at<t1);
 return `<svg class="spark" style="height:180px" viewBox="0 0 ${w} ${hh}"><rect x="${pd}" width="${w-2*pd}" y="${Y(140)}" height="${Y(70)-Y(140)}" fill="var(--ok)" opacity=".12" rx="6"/>
 ${[0,6,12,18].map(hr=>`<text x="${X(t0+hr*36e5)}" y="${hh-2}" font-size="10" fill="var(--tx3)" text-anchor="middle">${hr}:00</text>`).join('')}
 <polyline points="${P.map(x=>`${X(x[0])},${Y(x[1])}`).join(' ')}" fill="none" stroke="var(--pro)" stroke-width="2.5" stroke-linejoin="round"/>
 ${P.filter(x=>x[1]>180||x[1]<70).map(x=>`<circle cx="${X(x[0])}" cy="${Y(x[1])}" r="2.5" fill="${gluCol(x[1])}"/>`).join('')}
 ${meals.map(m=>`<circle cx="${X(m.at)}" cy="${hh-18}" r="5" fill="var(--acc)"><title>${esc(m.name)}</title></circle>`).join('')}</svg>`}
async function cgmFileGo(el){const f=el.files[0];el.value='';if(!f)return;try{const L=parseCgmCsv(await f.text());const n0=ME.cgm.length;addCgm(L);toast(`נוספו ${ME.cgm.length-n0} קריאות`);render()}catch(e){toast('⚠️ '+e.message)}}
function cgmManualSheet(){const n=new Date();n.setMinutes(n.getMinutes()-n.getTimezoneOffset());openSheet(`<h2>✍️ קריאת סוכר</h2><div class="grid2"><label class="f"><span>ערך (mg/dL)</span><input class="in" id="gV" type="number" inputmode="numeric"></label><label class="f"><span>מתי</span><input class="in" id="gT" type="datetime-local" value="${n.toISOString().slice(0,16)}"></label></div>
 <button class="btn pri full" onclick="if(+$('gV').value){addCgm([[new Date($('gT').value).getTime(),+$('gV').value]]);closeSheet();render()}">שמירה</button>`)}
const CGMSCH={type:'object',additionalProperties:false,required:['readings'],properties:{readings:{type:'array',items:{type:'object',additionalProperties:false,required:['time','value'],properties:{time:{type:'string'},value:{type:'number'}}}}}};
function cgmPhotoSheet(){openSheet(`<h2>📷 צילום מסך מהחיישן</h2><p class="muted">מצלמים מסך באפליקציית החיישן (הגרף או רשימת הקריאות). Claude יקרא את הערכים והשעות.</p><div class="grid2"><button class="btn pri" onclick="pickPhoto(cgmPhotoGo,1)">🖼️ מהגלריה</button><button class="btn" onclick="pickPhoto(cgmPhotoGo)">📷 מצלמה</button></div><div id="cgOut"></div>`)}
async function cgmPhotoGo(file){const o=$('cgOut');o.innerHTML='<p><span class="spin"></span> קורא…</p>';
 try{const d=await shrink(file,1800);const res=await claude([img(d),{type:'text',text:`זה צילום מסך מאפליקציה של חיישן סוכר. החזר את הקריאות שאפשר לקרוא בבירור: time בפורמט YYYY-MM-DDTHH:MM (אם אין תאריך, השתמש ב-${TODAY()}), value ב-mg/dL (אם היחידה mmol/L, הכפל ב-18). מגרף: קרא ערך בערך כל 30 דקות, רק אם הקו ברור.`}],CGMSCH,'אתה קורא נתוני סוכר במדויק ולא ממציא ערכים.');
  const L=res.readings.map(x=>[new Date(x.time).getTime(),x.value]).filter(x=>!isNaN(x[0]));addCgm(L);o.innerHTML=`<div class="note">✅ נוספו ${L.length} קריאות.</div>`;render()}catch(e){o.innerHTML=`<div class="note">${errH(e)}</div>`}}

go('today');

// ===== הוספה ידנית עם חיפוש במאגר =====
let MF=null;
function manualSheet(){MF=null;openSheet(`<h2>הוספה ידנית</h2><label class="f"><span>חיפוש במאגר: מוצר או מנה</span><input class="in" id="mQ" placeholder="למשל: קוטג׳, פיתה, שניצל" oninput="manFind()" autocomplete="off"></label><div id="mR"></div><div id="mSel"></div>
 <details class="more" style="margin-top:12px"><summary>✍️ לא מצאתי, להזין מספרים לבד</summary><label class="f"><span>מה אכלת?</span><input class="in" id="mN"></label>
 <div class="grid2"><label class="f"><span>קלוריות</span><input class="in" id="mK" type="number" inputmode="numeric"></label><label class="f"><span>חלבון (ג׳)</span><input class="in" id="mP" type="number" inputmode="numeric"></label></div>
 <button class="btn pri full" onclick="addManual()">הוספה</button></details>`)}
function manFind(){const q=$('mQ').value.trim();if(q.length<2){$('mR').innerHTML='';return}
 const F=Object.entries(FOODS).filter(([k,f])=>f.n.includes(q)).slice(0,8),M=MEALS.filter(m=>m.n.includes(q)).slice(0,5);
 $('mR').innerHTML=F.length||M.length?F.map(([k,f])=>`<button class="chip" onclick="manPick('f','${k}')">${esc(f.n)}</button>`).join('')+M.map(m=>`<button class="chip" onclick="manPick('m','${m.id}')">${m.e} ${esc(m.n)}</button>`).join(''):'<p class="tiny">לא נמצא במאגר. אפשר לצלם את הצלחת או להזין מספרים לבד.</p>'}
function manPick(t,k){if(t==='f'){const f=FOODS[k];MF={t,k,g:f.u||100}}else MF={t,k,g:1};manDraw()}
function manCalc(){if(MF.t==='f'){const f=FOODS[MF.k];return{n:f.n,k:f.v[0]*MF.g/100,p:f.v[1]*MF.g/100}}const m=mealById(MF.k),N=ENG.nut(m.i);return{n:m.n,k:N.k*MF.g,p:N.p*MF.g}}
function manDraw(){const c=manCalc(),f=MF.t==='f'?FOODS[MF.k]:null;
 $('mSel').innerHTML=`<div class="note"><b>${esc(c.n)}</b>${f?`<label class="f"><span>כמה? (גרם${f.u?` · ${f.uName||'יחידה'} אחת = ${f.u} ג׳`:''})</span><input class="in" type="number" inputmode="numeric" value="${MF.g}" oninput="MF.g=+this.value||0;manUp()"></label>`
  :`<div class="seg" style="margin:8px 0">${[[.5,'חצי מנה'],[1,'מנה'],[1.5,'מנה וחצי']].map(([v,l])=>`<button aria-pressed="${MF.g===v}" onclick="MF.g=${v};manDraw()">${l}</button>`).join('')}</div>`}
 <div class="row"><div class="grow tnum" id="mTot"></div><button class="btn pri" onclick="manAdd()">הוספה ליומן</button></div></div>`;manUp()}
function manUp(){const c=manCalc();$('mTot').innerHTML=`<b>${r(c.k)}</b> קל׳ · <b>${r(c.p)}</b> ג׳ חלבון`}
function manAdd(){const c=manCalc();if(!c.k){toast('צריך כמות');return}ME.log.push({id:'l'+Date.now(),date:TODAY(),at:Date.now(),name:c.n,k:r(c.k),p:r(c.p),src:'manual'});save();closeSheet();render()}
function addManual(){const n=$('mN').value.trim(),k=+$('mK').value,p=+$('mP').value;if(!n||!k){toast('צריך שם וקלוריות');return}
 ME.log.push({id:'l'+Date.now(),date:TODAY(),at:Date.now(),name:n,k,p,src:'manual'});save();closeSheet();render()}

// ===== דוח לרופא / לדיאטנית: עמוד אחד להדפסה =====
function reportData(){const p=P(),t=TODAY(),S=ENG.smooth(ME.weights),L=latest(),kg=S?S.now:+p.w,bmi=+p.h?kg/(p.h/100)**2:0;
 const rest=targets(nextRest()),wk=ME.plan.days.map(x=>targets(x.date)).find(x=>x.ex>0);
 const waist=[...ME.weights].filter(x=>+x.waist).sort((a,b)=>a.date<b.date?1:-1)[0];
 const labs=Object.values(L).map(e=>{const d=labDef(e.k),R=rangeOf(e),s=stOf(e),hist=ME.labs.map(x=>({d:x.date,e:x.tests.find(y=>(y.k||y.n)===(e.k||e.n))})).filter(x=>x.e&&x.d<e.date).sort((a,b)=>a.d<b.d?1:-1)[0];
  return{n:d?.n||e.n,v:e.v,u:e.u||d?.u||'',rg:`${R.lo!=null?R.lo:''}${R.lo!=null&&R.hi!=null&&R.hi<1e4?' - ':''}${R.hi!=null&&R.hi<1e4?R.hi:''}`,s,date:e.date,prev:hist?`${hist.e.v} (${fmtD(hist.d)}.${hist.d.slice(2,4)})`:''}}).sort((a,b)=>(a.s==='ok')-(b.s==='ok'));
 const D=[];for(let i=1;i<=14;i++){const d=addDays(t,-i),T=targets(d),E=eatenOn(d);if(T&&E.k>=.6*T.kcal)D.push(E)}
 return{p,t,S,kg,bmi,rest,wk,waist,labs,D,sg:sugarIssue(),lv:levo()}}
function reportHTML(){const X=reportData(),p=X.p,row=(a,b)=>b?`<tr><th style="width:38%">${a}</th><td>${b}</td></tr>`:'';
 const LB={ok:'תקין',hi:'גבוה',lo:'נמוך',bd:'גבולי'},GO={lose:'ירידה במשקל',gain:'עלייה במסת שריר',recomp:'חיטוב',keep:'שמירה על המשקל'};
 const q=[];if(X.lv&&X.labs.some(l=>/TSH/i.test(l.n)&&l.s!=='ok'))q.push('ה-TSH מחוץ לטווח למרות הטיפול. האם צריך להתאים מינון?');
 if(X.sg)q.push('האם יעד הקלוריות והפחמימות מתאים למצב הסוכר שלי, ומתי לחזור על בדיקת HbA1c?');
 q.push('האם יעד הקלוריות והחלבון היומי מתאים לי?');if((p.meds||[]).length)q.push('האם יש בתפריט משהו שמתנגש עם התרופות שלי או עם שעות הנטילה?');q.push('האם קצב הירידה המתוכנן בטוח עבורי?');
 const pr=[];if(X.sg){pr.push('עומס גליקמי מוגבל לכל ארוחה: עד 20 בארוחה עיקרית ועד 12 בארוחת ביניים.','בלי משקאות ממותקים ומיצים. ירקות וחלבון לפני הפחמימה, והליכה של 10 דקות אחרי ארוחה עיקרית.')}
 if(X.lv)pr.push('לבותירוקסין עם הקימה על בטן ריקה. ארוחת בוקר שעה אחרי, בלי מוצרי חלב וסויה. חלב, סידן וברזל רק 4 שעות אחרי הכדור.');
 pr.push(`חלבון: ${X.rest.protein} ג׳ ביום, מחולק בין הארוחות.`,'ארוחה אחרונה כ-3 שעות לפני השינה.','ביום אימון מוחזרים לתפריט 85% מהקלוריות שנשרפו באימון.');
 return `<h1>סיכום תזונה ומדדים${p.name?': '+esc(p.name):''}</h1><div class="g">הופק ב-${fmtD(X.t)}.${X.t.slice(0,4)} מהאפליקציה "דיאטה.סוף". זה סיכום של נתונים שהוזנו על ידי המשתמש ושל חישובי האפליקציה, ולא מסמך רפואי.</div>
 <h2>פרטים</h2><table>${row('גיל / מין',`${p.age||'—'} · ${p.sex==='m'?'גבר':'אישה'}`)}${row('גובה',p.h?p.h+' ס"מ':'')}${row('משקל (מגמה מוחלקת)',`${r(X.kg,1)} ק"ג${X.bmi?` · BMI ${r(X.bmi,1)}`:''}`)}${row('אחוז שומן',+p.fat?p.fat+'%':'')}${row('היקף מותניים',X.waist?`${X.waist.waist} ס"מ (${fmtD(X.waist.date)})`:'')}${row('מטרה',`${GO[p.goal]||''}${+p.goalW?` · יעד ${p.goalW} ק"ג`:''}`)}${row('שינה',+p.sleep?p.sleep+' שעות בלילה':'')}
 ${row('אבחנות',[...(p.diag||[]).map(k=>esc(DIAG[k]?.n||k)),...(p.diagX||[]).map(x=>esc(x)+' (הוזן ידנית, לבדיקה מול רופא)')].join(', '))}${row('תרופות',(p.meds||[]).map(esc).join(', '))}${row('אלרגיות / הימנעות',[...(p.allergy||[]).map(k=>esc(ALLERGY[k]||k)),...(p.allergyX||[]).map(esc)].join(', '))}</table>
 ${X.labs.length?`<h2>בדיקות דם</h2><table><tr><th>בדיקה</th><th>ערך</th><th>טווח</th><th>מצב</th><th>תאריך</th><th>קודם</th></tr>${X.labs.filter(l=>l.s!=='ok').map(l=>`<tr><td>${esc(l.n)}</td><td class="${l.s!=='ok'?'flag':''}">${l.v} ${esc(l.u)}</td><td><bdi dir="ltr">${l.rg}</bdi></td><td class="${l.s!=='ok'?'flag':''}">${LB[l.s]}</td><td>${fmtD(l.date)}.${l.date.slice(2,4)}</td><td>${l.prev}</td></tr>`).join('')}</table>${X.labs.some(l=>l.s==='ok')?`<p style="margin:8px 0 0"><b>בטווח התקין:</b> ${X.labs.filter(l=>l.s==='ok').map(l=>`${esc(l.n)} ${l.v}`).join(' · ')}</p>`:''}`:''}
 ${X.S&&X.S.pts.length>1?`<h2>משקל</h2><table>${row('שקילות',`${X.S.pts.length} שקילות על פני ${Math.round(X.S.span)} ימים`)}${row('התחלה ← עכשיו',`${X.S.pts[0].kg} ← ${r(X.S.now,1)} ק"ג (מגמה)`)}${row('קצב',X.S.perWeek!=null?`<bdi dir="ltr">${X.S.perWeek>0?'+':'−'}${Math.abs(r(X.S.perWeek,2))}</bdi> ק"ג בשבוע`:'אין עדיין מספיק שקילות')}</table>`:''}
 <h2>התוכנית היומית</h2><table>${row(`שריפה במנוחה (${+p.fat>0?'Katch-McArdle':'Mifflin-St Jeor'})`,X.rest.bmr+' קק"ל')}${row('שריפה יומית בלי אימונים',`${X.rest.base} קק"ל${+p.steps?` (לפי ${(+p.steps).toLocaleString('en-US')} צעדים)`:''}`)}${row(X.rest.def>=0?'גירעון מתוכנן':'עודף מתוכנן',Math.abs(X.rest.def)+' קק"ל')}${row('כיוונון מהמעקב השבועי',(ME.adj||0)+' קק"ל')}${row('רצפה בטוחה',X.rest.floor+' קק"ל')}
 ${row('יעד ביום מנוחה',`<b>${X.rest.kcal} קק"ל</b> · חלבון ${X.rest.protein} ג׳ · שומן ${X.rest.fat} ג׳ · פחמימות ${X.rest.carbs} ג׳`)}${X.wk?row('יעד ביום אימון',`<b>${X.wk.kcal} קק"ל</b> · פחמימות ${X.wk.carbs} ג׳`):''}
 ${row('ביצוע ב-14 הימים האחרונים',X.D.length>=3?`${X.D.length} ימים עם יומן מלא · ממוצע ${num(X.D.reduce((a,x)=>a+x.k,0)/X.D.length)} קק"ל ו-${r(X.D.reduce((a,x)=>a+x.p,0)/X.D.length)} ג׳ חלבון`:'אין מספיק ימים עם יומן מלא')}</table>
 ${(p.sched||[]).length?`<h2>פעילות גופנית קבועה</h2><ul>${p.sched.map(s=>`<li>${wName(s)}: ${(s.days||[]).length} פעמים בשבוע${s.km?`, ${s.km} ק"מ`:s.min?`, ${s.min} דק׳`:''}${s.t?`, בשעה ${s.t}`:''}</li>`).join('')}</ul>`:''}
 <h2>עקרונות התפריט</h2><ul>${pr.map(x=>`<li>${x}</li>`).join('')}</ul>
 <h2>שאלות לרופא / לדיאטנית</h2><ul>${q.map(x=>`<li>${x}</li>`).join('')}</ul>
 <h2>הערות איש המקצוע</h2><div style="height:110px;border:1px solid #bbb;border-radius:8px"></div>`}
function reportSheet(){closeRep();const e=document.createElement('div');e.id='rep';e.innerHTML=`<div class="bar2"><button class="btn pri grow" onclick="print()">🖨️ הדפסה / PDF</button><button class="btn" onclick="repShare()">📤 שיתוף</button><button class="btn" onclick="closeRep()" aria-label="סגור">✕</button></div><div class="paper" id="repP">${reportHTML()}</div>`;document.body.appendChild(e);if(sheet.open)closeSheet()}
function closeRep(){const e=$('rep');if(e)e.remove()}
function repShare(){const t=$('repP').innerText;if(navigator.share)navigator.share({title:'סיכום תזונה ומדדים',text:t}).catch(()=>{});else{cartTxt=t;const ok=()=>toast('הדוח הועתק');if(navigator.clipboard)navigator.clipboard.writeText(t).then(ok,()=>fallbackCopy(ok));else fallbackCopy(ok)}}

// ===== מנות שנבנו מהמקרר: נשמרות לכל אדם ונטענות לרשימת המנות =====
// ===== אוהב/ת: כמה מנות מתאימות לכל מילה, ומנות שהמשתמש מוסיף בעצמו =====
const likeHits=w=>MEALS.filter(m=>!/^(frtmp|c\d)/.test(m.id)&&mealOK(m)&&(m.n.includes(w)||m.i.some(([k])=>FOODS[k].n.includes(w)))).length;
function likeList(){const L=P().likes||[];return `<div>${L.map((w,i)=>{const n=likeHits(w);return `<span class="chip" style="${n?'':'border-color:var(--warn)'}">${esc(w)} <small class="tnum" style="color:${n?'var(--ok)':'var(--warn)'}">${n?'✓ '+n+' מנות':'⚠️ אין מנה'}</small> <button class="x" onclick="P().likes.splice(${i},1);save();render()" aria-label="הסר">✕</button></span>${n?'':`<button class="chip" onclick="dishSheet(${jq(w)})">➕ ליצור מנה עם ${esc(w)}</button>`}`}).join('')}</div>
 <div class="row" style="margin-top:6px"><input class="in grow" id="add_likes" placeholder="כל מאכל או מוצר, למשל: סלמון, מוסקה, חלומי" onkeydown="if(event.key==='Enter')addTag('likes')"><button class="btn sm" onclick="addTag('likes')">הוספה</button></div>
 ${L.some(w=>!likeHits(w))?'<p class="tiny" style="margin-top:6px">⚠️ = עוד אין לי מנה עם המילה הזו. לחיצה על "ליצור מנה" מוסיפה אותה, והיא תיכנס לתפריט.</p>':''}`}
function myDishes(){const U=(ME.custom||[]).filter(m=>m.user&&!m.del);return `${U.map(m=>{const N=ENG.nut(m.i),ok=mealOK(m);return `<div class="note small"><div class="row"><span style="font-size:22px">${m.e}</span><div class="grow"><b>${esc(m.n)}</b><div class="tiny">${m.s.map(x=>SLOT[x]).join(', ')} · ${m.i.map(([k])=>esc(FOODS[k].n.replace(/ \(.*\)/,''))).join(', ')}${ok?'':' · ⚠️ לא נכנסת לתפריט בגלל ההגדרות שלך'}</div></div><button class="btn sm" onclick="dishSheet(null,'${m.id}')">עריכה</button><button class="x" onclick="delDish('${m.id}')" aria-label="מחיקה">✕</button></div></div>`}).join('')}<button class="btn full sm" onclick="dishSheet()">➕ הוספת מנה משלי</button>`}
// בונה מנה: שם, לאיזו ארוחה, ורכיבים מהמאגר. הכמויות כאן הן בסיס, והתפריט מתאים אותן ליעד של כל יום
let UMB=null;
function dishSheet(name,id){const o=id&&(ME.custom||[]).find(m=>m.id===id);UMB=o?{id,n:o.n,e:o.e,s:[...o.s],i:o.i.map(x=>[...x])}:{n:name||'',e:'⭐',s:['d'],i:[]};drawDish()}
function drawDish(){const U=UMB,N=ENG.nut(U.i),mx=U.i.some(([k])=>FOODS[k].t.includes('meat'))&&U.i.some(([k])=>FOODS[k].t.includes('dairy'));
 openSheet(`<h2>${U.id?'עריכת מנה':'⭐ מנה משלי'}</h2><label class="f"><span>שם המנה</span><input class="in" id="dN" value="${esc(U.n)}" placeholder="למשל: המוסקה של אמא" oninput="UMB.n=this.value"></label>
 <div class="row" style="flex-wrap:wrap;gap:4px">${['⭐','🍲','🥗','🍝','🍳','🥙','🐟','🍗','🥘','🌯','🍛','🥪'].map(e=>`<button class="chip" aria-pressed="${U.e===e}" onclick="UMB.e='${e}';drawDish()">${e}</button>`).join('')}</div>
 <h3>לאיזו ארוחה היא מתאימה?</h3><div>${['b','l','d','s'].map(x=>`<button class="chip" aria-pressed="${U.s.includes(x)}" onclick="UMB.s.includes('${x}')?UMB.s=UMB.s.filter(y=>y!=='${x}'):UMB.s.push('${x}');drawDish()">${SLOT[x]}</button>`).join('')}</div>
 <h3>רכיבים</h3>${U.i.map(([k,g],j)=>`<div class="row" style="margin:4px 0"><span class="grow small">${esc(FOODS[k].n)}</span><button class="btn sm" onclick="dishAmt(${j},-1)">−</button><b class="tnum small" style="min-width:74px;text-align:center">${amountTxt(k,g)}</b><button class="btn sm" onclick="dishAmt(${j},1)">+</button><button class="x" onclick="UMB.i.splice(${j},1);drawDish()" aria-label="הסר">✕</button></div>`).join('')||'<p class="tiny">עוד אין רכיבים. מחפשים למטה ולוחצים כדי להוסיף.</p>'}
 <label class="f"><span>הוספת רכיב</span><input class="in" id="dQ" placeholder="למשל: חציל, בקר, אורז" oninput="dishFind()" autocomplete="off"></label><div id="dR"></div>
 ${U.i.length?`<div class="note small tnum">כמנה בסיסית: ${r(N.k)} קל׳ · ${r(N.p)} ג׳ חלבון. בתפריט הכמויות יתאימו את עצמן ליעד של היום.</div>`:''}
 ${mx&&KW()?'<div class="note small">⚠️ יש כאן בשר וחלב יחד, אז המנה לא תיכנס לתפריט כשר.</div>':''}
 <button class="btn pri full" style="margin-top:10px" onclick="saveDish()">שמירה והכנסה לתפריט</button>`)}
function dishFind(){const q=$('dQ').value.trim();if(q.length<2){$('dR').innerHTML='';return}
 const F=Object.entries(FOODS).filter(([k,f])=>f.n.includes(q)&&!UMB.i.some(x=>x[0]===k)).slice(0,10);
 $('dR').innerHTML=F.length?F.map(([k,f])=>`<button class="chip" onclick="dishAdd('${k}')">+ ${esc(f.n)}</button>`).join(''):'<p class="tiny">לא נמצא במאגר. נסו מילה אחרת (למשל "בקר" במקום "המבורגר").</p>'}
function dishAdd(k){const f=FOODS[k],t=f.t,g=f.u?f.u:t.includes('meat')||t.includes('fish')||k==='tofu'?150:f.v[0]>500?10:/\(יבש\)/.test(f.n)?50:100;UMB.n=$('dN').value;UMB.i.push([k,g]);drawDish()}
function dishAmt(j,d){const[k,g]=UMB.i[j],st=ENG.stepOf(k),inc=FOODS[k].u?st:g>=100?25:st*2;UMB.n=$('dN').value;UMB.i[j][1]=Math.max(st,g+d*inc);drawDish()}
function saveDish(){const U=UMB;U.n=($('dN').value||'').trim();if(!U.n){toast('צריך לתת שם למנה');return}if(!U.s.length){toast('צריך לבחור לפחות ארוחה אחת');return}if(!U.i.length){toast('צריך להוסיף לפחות רכיב אחד');return}
 const m={id:U.id||'u'+Date.now(),n:U.n,e:U.e,s:[...U.s],i:U.i.map(x=>[...x]),user:1};ME.custom=(ME.custom||[]).filter(x=>x.id!==m.id);ME.custom.push(m);
 const ix=MEALS.findIndex(x=>x.id===m.id);if(ix>=0)MEALS[ix]=m;else MEALS.push(m);
 ALTC={};if(ME.plan){rebuildFrom();refit()}save();closeSheet();render();toast(mealOK(m)?'המנה נשמרה ותופיע בתפריט ובאפשרויות ההחלפה':'המנה נשמרה, אבל לא תיכנס לתפריט בגלל ההגדרות שלך')}
// מנה שנמחקה נשארת מוסתרת, כדי שימים שכבר עברו ימשיכו להציג אותה
function delDish(id){if(!confirm('למחוק את המנה?'))return;(ME.custom||[]).forEach(x=>{if(x.id===id)x.del=1});const M=mealById(id);if(M)M.del=1;ALTC={};if(ME.plan){rebuildFrom();refit()}save();render()}
function syncCustom(){Object.values(DB.people).forEach(x=>(x.custom||[]).forEach(m=>{if(!MEALS.some(y=>y.id===m.id))MEALS.push(m)}))}
// הארוחות של היום שעוד לא סומנו
const openMeals=d=>{const day=ME.plan.days.find(x=>x.date===d);return day?ordered(day).filter(([m,i])=>!ME.log.some(x=>x.pk===d+'#'+i)):[]};
// הארוחה שהכי סביר שמחליפים: הקרובה לשעה הנוכחית
function nearMeal(d,main){const L=openMeals(d).filter(([m])=>!main||ENG.MAIN.has(m.slot)),n=nowM();if(!L.length)return -1;
 let b=L[0],bd=1e9;L.forEach(x=>{const dd=x[2]<n?(n-x[2])*1.5:x[2]-n;if(dd<bd){bd=dd;b=x}});return b[1]}
const mealSel=(d,id,def,extra)=>{const day=ME.plan.days.find(x=>x.date===d);return `<select class="in" id="${id}">${openMeals(d).map(([m,i,t])=>`<option value="${i}"${i===def?' selected':''}>${t<9000?ENG.M2T(t)+' · ':''}${SLOT[m.slot]}: ${esc(mealById(m.id).n)}</option>`).join('')}${extra?`<option value="-1"${def<0?' selected':''}>${extra}</option>`:''}</select>`};
// התאמת מנה לתוך יום: מחזירה את הכמויות כך שהיום כולו נשאר ביעד
function fitInto(d,i,id){const day=ME.plan.days.find(x=>x.date===d),c={date:d,meals:day.meals.map(y=>({id:y.id,slot:y.slot,auto:y.auto,left:y.left}))};c.meals[i].id=id;c.meals[i].left=0;fitDay(c);const f=c.meals.find(y=>y.id===id)||{a:mealById(id).i};return{a:f.a,N:ENG.nut(f.a)}}
const ingTxt=a=>a.map(([k,g])=>`${amountTxt(k,g)} ${esc(FOODS[k].n.replace(/ \(.*\)/,''))}`).join(' · ');
const optCard=(e,n,a,N,sub,btn)=>`<div class="note"><div class="row" style="align-items:flex-start">${typeof e==='object'?phT(e,60):`<span style="font-size:26px">${e}</span>`}<div class="grow"><b>${esc(n)}</b><div class="small muted tnum">${r(N.k)} קל׳ · ${r(N.p)} ג׳ חלבון${sub?' · '+sub:''}</div>${a?`<div class="tiny" style="margin-top:3px">${ingTxt(a)}</div>`:''}</div></div>${btn}</div>`;

// ===== 1. מה יש לי במקרר =====
let FR=new Set();const BASIC=new Set(['oil','lemon']);
function fridgeSheet(){const d=TODAY();let def=nearMeal(d,true);if(def<0)def=nearMeal(d,false);if(def<0){toast('כל הארוחות של היום כבר סומנו');return}
 const G={};Object.keys(FOODS).filter(k=>foodOK(k)&&!BASIC.has(k)&&k!=='whey').forEach(k=>{const g=GROUP(k);(G[g]=G[g]||[]).push(k)});
 openSheet(`<h2>🧊 מה יש לי במקרר</h2><p class="muted small">מסמנים מה יש בבית, ומקבלים ארוחה בכמויות שמשאירות את היום ביעד. שמן זית ולימון נחשבים כאילו יש תמיד.</p>
 <label class="f"><span>במקום איזו ארוחה?</span>${mealSel(d,'frI',def)}</label>
 ${Object.entries(G).map(([g,ks])=>`<h3 style="margin:10px 0 4px;font-size:14px">${g}</h3><div>${ks.map(k=>`<button class="chip" aria-pressed="${FR.has(k)}" onclick="FR.has('${k}')?FR.delete('${k}'):FR.add('${k}');this.setAttribute('aria-pressed',FR.has('${k}'))">${esc(FOODS[k].n.replace(/ \(.*\)/,''))}</button>`).join('')}</div>`).join('')}
 <button class="btn pri full" style="margin-top:14px;position:sticky;bottom:8px" onclick="fridgeGo()">מה אפשר להכין?</button><div id="frOut"></div>`)}
// מנה חופשית מהמוצרים שסומנו: חלבון, פחמימה וירקות
function fridgeCombo(slot,kf=()=>true){const S=[...FR].filter(k=>kf({i:[[k,100]]})),veg=k=>GROUP(k)==='🥦 ירקות',fr=k=>GROUP(k)==='🍎 פירות',sg=sugarIssue();
 const P_=S.filter(k=>ENG.grp(k)==='P'&&!veg(k)).sort((a,b)=>FOODS[b].v[1]/FOODS[b].v[0]-FOODS[a].v[1]/FOODS[a].v[0]).slice(0,2);if(P_.length>1&&KW()&&(FOODS[P_[0]].t.includes('meat')&&FOODS[P_[1]].t.includes('dairy')||FOODS[P_[0]].t.includes('dairy')&&FOODS[P_[1]].t.includes('meat')))P_.pop();if(!P_.length)return null;
 const C=S.filter(k=>ENG.grp(k)==='C'&&!fr(k)&&!veg(k)).sort((a,b)=>sg?ENG.gi(a)-ENG.gi(b):0)[0],V=S.filter(veg).slice(0,3);
 const base=k=>{const f=FOODS[k],t=f.t;if(f.u)return f.u*(k==='egg'?2:1);if(t.includes('dairy'))return k==='feta'||k==='gouda'||k==='mozz'||k==='bulgar'?40:150;if(t.includes('meat')||t.includes('fish')||k==='tofu')return 130;return 100};
 const cbase=k=>FOODS[k].u?FOODS[k].u*2:FOODS[k].v[0]>250?50:200;
 const i=[...P_.map(k=>[k,base(k)]),...(C?[[C,cbase(C)]]:[]),...V.map(k=>[k,120]),['oil',8]];
 const nm=k=>FOODS[k].n.replace(/ \(.*\)/,''),parts=[...P_,...(C?[C]:[]),...V].map(nm);
 return{id:'frtmp',n:'מהמקרר: '+parts.slice(0,-1).join(', ')+(parts.length>1?' ו':'')+parts[parts.length-1],e:'🧊',s:[slot],i}}
function fridgeGo(){const d=TODAY(),i=+$('frI').value,day=ME.plan.days.find(x=>x.date===d),m=day.meals[i],slot=m.slot==='x'?'s':m.slot,o=$('frOut');
 if(!FR.size){o.innerHTML='<p class="muted">צריך לסמן לפחות מוצר אחד.</p>';return}
 const kt=mealTime(day,m).t,kc=kCtx(day,i),kf=x=>m.slot==='x'||m.auto||kOK(x,kt,kc);
 const H=new Set([...FR,...BASIC,...pantry()]),alt=slot==='l'?'d':slot==='d'?'l':slot;
 let pool=MEALS.filter(x=>x.id!=='frtmp'&&!/^c\d/.test(x.id)&&(x.s.includes(slot)||x.s.includes(alt))&&!BUY.has(x.id)&&mealOK(x)&&slotOK(x,slot)&&kf(x));{const e=pool.filter(simpleOK);if(e.length)pool=e}
 if(slot==='b'&&levo()){const e=pool.filter(x=>!x.i.some(([k])=>(k==='tahini'||k==='wtahini'||FOODS[k].t.some(t=>t==='dairy'||t==='soy'))));if(e.length)pool=e}
 const R=pool.map(x=>{const miss=[...new Set(x.i.map(([k])=>k).filter(k=>!H.has(k)))];return{x,miss,mp:H.has(mainP(x))}}).filter(c=>c.mp&&c.miss.length<=2).sort((a,b)=>a.miss.length-b.miss.length||mealScore(b.x)-mealScore(a.x)).slice(0,4);
 const cb=fridgeCombo(slot,kf);MEALS.splice(0,MEALS.length,...MEALS.filter(x=>x.id!=='frtmp'));if(cb)MEALS.push(cb);
 let h='';if(cb){const F=fitInto(d,i,'frtmp');h+=optCard(cb,cb.n,F.a,F.N,'רק ממה שסימנת',`<button class="btn pri full sm" style="margin-top:8px" onclick="fridgePick(${i},'frtmp')">לבחור את זה</button>`)}
 R.forEach(c=>{const F=fitInto(d,i,c.x.id);h+=optCard(c.x,c.x.n,F.a,F.N,c.miss.length?'חסר: '+c.miss.map(k=>FOODS[k].n.replace(/ \(.*\)/,'')).join(', '):'יש הכל ✓',`<button class="btn pri full sm" style="margin-top:8px" onclick="fridgePick(${i},'${c.x.id}')">לבחור את זה</button>`)});
 o.innerHTML=h?`<h3>אפשר להכין</h3>${h}`:'<p class="muted">לא מצאתי ארוחה מהמוצרים האלה. כדאי לסמן גם מקור חלבון: ביצים, טונה, עוף, גבינה או יוגורט.</p>';o.scrollIntoView({behavior:'smooth'})}
function fridgePick(i,id){const d=TODAY();if(id==='frtmp'){const t=mealById('frtmp'),nid='c'+Date.now(),m={...t,id:nid,i:t.i.map(x=>[...x])};(ME.custom=ME.custom||[]).push(m);MEALS.push(m);id=nid}
 pickAlt(d,i,id)}

// ===== 2. בא לי משהו מתוק =====
function sweetSheet(){const d=TODAY(),day=ME.plan.days.find(x=>x.date===d),T=targets(d),sg=sugarIssue();
 const open=inTrip(d)?[]:openMeals(d),sn=open.find(([m])=>m.slot==='s'||m.slot==='x'),inDay=new Set(day.meals.map(x=>x.id));
 const j=k=>(hash(d+k)%100)/100*6;
 const kt=sn?mealTime(day,sn[0]).t:nowM(),kc=kCtx(day,sn?sn[1]:-1),all=MEALS.filter(m=>(SWEET.has(m.id)||TREAT.has(m.id))&&mealOK(m)&&slotOK(m,TREAT.has(m.id)?'t':'s')&&!inDay.has(m.id)&&kOK(m,kt,kc)).map(m=>{const N=ENG.nut(m.i);return{m,s:TREAT.has(m.id)?j(m.id)*10:(sg?-N.gl/N.k*400:0)+mealScore(m)/4+j(m.id)}}).sort((a,b)=>b.s-a.s).map(x=>x.m);
 // אחד מכל סוג: שוקולד, מוצר חלב, פרי
 // קודם פינוקים אמיתיים (עוגה, עוגיות, מאפה, גלידה), ואז שוקולד ועוד אפשרות קלה
 const cat=m=>TREAT.has(m.id)&&!['tdark','thalva'].includes(m.id)?'t':['tdark','thalva','choco'].includes(m.id)?'c':m.i.some(([k])=>k==='darkchoc')?'c':FOODS[m.i[0][0]].t.includes('dairy')?'d':'f',pool=[];
 for(const want of['t','t','c','d','f'])if(pool.length<4){const m=all.find(x=>cat(x)===want&&!pool.includes(x));if(m)pool.push(m)}
 all.forEach(m=>{if(pool.length<4&&!pool.includes(m))pool.push(m)});
 let h=`<h2>🍫 בא לי משהו מתוק</h2><p class="muted small">${sg?'מתוק עם מעט סוכר, ועדיף מיד אחרי ארוחה ולא לבד: ככה הסוכר בדם עולה פחות. ':''}לא צריך להתאפק עד שנשברים. אוכלים בהנאה, בלי רגשות אשמה: הכמות כבר מחושבת בתוך היעד.</p>`;
 if(!pool.length){openSheet(h+'<p class="muted">לא מצאתי מתוק שמתאים לך.</p>');return}
 if(sn){const i=sn[1];h+=`<p class="small"><b>מחליפים את ארוחת הביניים</b> (${esc(mealById(sn[0].id).n)}), והכמויות של שאר היום מתעדכנות כדי להישאר ביעד.</p>`;
  pool.forEach(m=>{const F=fitInto(d,i,m.id);h+=optCard(m,m.n,F.a,F.N,PREP[m.id]?`⏱ ${PREP[m.id]} דק׳`:'',`<button class="btn pri full sm" style="margin-top:8px" onclick="pickAlt('${d}',${i},'${m.id}')">להחליף בזה</button>`)})}
 else{const E=eatenOn(d),plan=open.reduce((a,[m])=>a+ENG.nut(m.a).k,0),left=T.kcal-E.k-plan,K=Math.max(90,Math.min(200,left));
  h+=`<p class="small">${left>=90?`נשארו לך היום כ-${r10(left)} קלוריות פנויות, אז זה נכנס.`:'היום כמעט מלא, אז זו מנה קטנה. 10 דקות הליכה אחריה מאזנות.'}</p>`;
  pool.forEach(m=>{const b=ENG.nut(m.i),f=K/b.k,a=m.i.map(([k,g])=>[k,ENG.roundAmt(k,g*f)]),N=ENG.nut(a);
   h+=optCard(m,m.n,a,N,'',`<button class="btn pri full sm" style="margin-top:8px" onclick="ME.log.push({id:'l'+Date.now(),date:TODAY(),at:Date.now(),name:'${esc(m.n)}',k:${r(N.k)},p:${r(N.p)},src:'sweet'});save();closeSheet();render();toast('נרשם. בתיאבון')">אכלתי את זה</button>`)})}
 h+=`<details class="more" style="margin-top:12px"><summary>✍️ אחר: מתוק שלא ברשימה</summary><label class="f"><span>מה זה?</span><input class="in" id="swN" placeholder="למשל: במבה, סופגניה, קרמבו"></label>
 <div style="display:flex;flex-wrap:wrap">${[['קטן',120],['בינוני',250],['גדול',400]].map(([l,k])=>`<button class="chip" onclick="$('swK').value=${k}">${l} · ${k} קל׳</button>`).join('')}</div>
 <label class="f"><span>קלוריות (אם יודעים, מהאריזה)</span><input class="in" id="swK" type="number" inputmode="numeric"></label>
 <button class="btn pri full" onclick="swOther()">אכלתי את זה</button></details>`;
 openSheet(h)}
function swOther(){const n=$('swN').value.trim()||'מתוק',k=+$('swK').value;if(!k){toast('כמה קלוריות? אפשר לבחור קטן, בינוני או גדול');return}
 ME.log.push({id:'l'+Date.now(),date:TODAY(),at:Date.now(),name:n,k,p:Math.round(k*.05),src:'sweet'});save();closeSheet();render();toast('נרשם. בתיאבון, ושאר היום מתעדכן')}

// ===== 3. אוכל בחוץ =====
let EO=0;
// אוכל בחוץ: לצמחוני ולטבעוני רשימה משלו, ובלי גלוטן מסננים מה שיש בו גלוטן
function outOK(pl){const g=excl().has('gluten'),dt=P().diet;if(vegDiet()&&pl.v){const L=pl.v.filter(x=>!(g&&x[3].includes('g'))&&!(dt==='vegan'&&x[3].includes('a')));if(L.length)return L}return g&&pl.gf?pl.gf:pl.ok}
function outSheet(sel){const d=TODAY(),def=sel!=null?sel:nearMeal(d,true),pl=EATOUT[EO],gf=excl().has('gluten')&&pl.gf,sg=sugarIssue(),hasPlan=!inTrip(d)&&ME.plan.days.some(x=>x.date===d);
 openSheet(`<h2>🍽️ אוכל בחוץ</h2><p class="muted small">מה הכי כדאי להזמין. המספרים הם הערכה למנה רגילה.</p>
 <div style="display:flex;flex-wrap:wrap">${EATOUT.map((x,i)=>`<button class="chip" aria-pressed="${i===EO}" onclick="EO=${i};outSheet(+(($('ooI')||{}).value??-1))">${x.e} ${esc(x.n)}</button>`).join('')}<button class="chip" onclick="$('ooX').open=true;$('ooX').scrollIntoView({behavior:'smooth'})">✍️ מקום אחר</button></div>
 ${hasPlan&&openMeals(d).length?`<label class="f"><span>במקום איזו ארוחה?</span>${mealSel(d,'ooI',def,'בנוסף לתפריט')}</label>`:''}
 <h3>✅ כדאי${vegDiet()?(P().diet==='vegan'?' · טבעוני':' · צמחוני'):''}${gf?' · בלי גלוטן':''}</h3>${outOK(pl).map(([n,k,p],j)=>optCard(pl.e,n,null,{k,p},'',`<button class="btn pri full sm" style="margin-top:8px" onclick="outLog(${j})">אכלתי את זה</button>`)).join('')}
 <h3>✋ פחות כדאי</h3><div class="note small">${pl.no.map(esc).join(' · ')}</div>
 ${gf?`<div class="note small"><b>🌾 בלי גלוטן</b>${esc(pl.gt)}</div>`:''}<div class="note small"><b>💡 טיפ</b>${esc(pl.tip)}${sg?' עם סוכר גבוה: ירקות וחלבון קודם, פחמימה בסוף, ו-10 דקות הליכה אחרי.':''}</div>
 <details class="more" id="ooX" style="margin-top:12px"><summary>✍️ מקום אחר או מנה אחרת</summary><label class="f"><span>איפה / מה אכלת?</span><input class="in" id="ooN" placeholder="למשל: ארוחה אצל אמא, פיצה"></label>
 <div style="display:flex;flex-wrap:wrap">${[['מנה קלה',450,25],['מנה רגילה',700,35],['ארוחה גדולה',1000,45]].map(([l,k,p])=>`<button class="chip" onclick="$('ooK').value=${k};$('ooP').value=${p}">${l} · ${k}</button>`).join('')}</div>
 <div class="grid2"><label class="f"><span>קלוריות</span><input class="in" id="ooK" type="number" inputmode="numeric"></label><label class="f"><span>חלבון (ג׳)</span><input class="in" id="ooP" type="number" inputmode="numeric"></label></div>
 <button class="btn pri full" onclick="outOther()">אכלתי את זה</button></details>`)}
function outOther(){const d=TODAY(),k=+$('ooK').value,s=$('ooI'),i=s?+s.value:-1;if(!k){toast('כמה קלוריות? אפשר לבחור מנה קלה, רגילה או גדולה');return}
 ME.log.push({id:'l'+Date.now(),...(i>=0?{pk:d+'#'+i}:{}),date:d,at:Date.now(),name:$('ooN').value.trim()||'אוכל בחוץ',k,p:+$('ooP').value||Math.round(k*.05),src:'out'});save();closeSheet();render();toast(i>=0?'נרשם במקום הארוחה מהתפריט':'נרשם')}
function outLog(j){const d=TODAY(),it=outOK(EATOUT[EO])[j],s=$('ooI'),i=s?+s.value:-1;
 ME.log.push({id:'l'+Date.now(),...(i>=0?{pk:d+'#'+i}:{}),date:d,at:Date.now(),name:it[0],k:it[1],p:it[2],src:'out'});save();closeSheet();render();toast(i>=0?'נרשם במקום הארוחה מהתפריט':'נרשם')}

// תנאי השימוש: פעם אחת בכל טלפון
setTimeout(termsGate,300);
if(DBBAD)setTimeout(()=>toast('המידע השמור בטלפון לא נקרא. נשמר ממנו עותק, והאפליקציה התחילה מחדש. אפשר לשחזר מגיבוי.'),1500);
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
