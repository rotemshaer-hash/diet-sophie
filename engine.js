'use strict';
// מנוע החישוב. אין כאן מסך ואין שמירה: רק מספרים, כדי שאפשר לבדוק אותו לבד (ראה tests/engine.test.js).
// נשען על FOODS, MEALS, WORKOUTS, GI, STEP מתוך data.js.
const ENG=(()=>{
const cl=(x,a,b)=>Math.min(b,Math.max(a,x));
// קבוצות: C = מקורות פחמימה, P = מקורות חלבון (30% ומעלה מהקלוריות), O = ירקות, פירות ושומנים
const CARB=new Set(['oats','rice','quinoa','bulgur','buckwheat','pasta','bread','pita','tortilla','ricecake','sweetp','potato','lentil','chickpea','banana','dates','honey']);
const grp=k=>{const v=FOODS[k].v;return CARB.has(k)?'C':v[1]*4/Math.max(v[0],1)>=.3?'P':'O'};
const gi=k=>GI[k]??35;

// ערכים תזונתיים של רשימת [מזון, גרם]. gl = עומס גליקמי: פחמימה זמינה (בלי סיבים) כפול GI
function nut(a){const t={k:0,p:0,c:0,f:0,fib:0,sug:0,na:0,sat:0,gl:0};
 for(const[id,g]of a){const v=FOODS[id].v,x=g/100;t.k+=v[0]*x;t.p+=v[1]*x;t.c+=v[2]*x;t.f+=v[3]*x;t.fib+=v[4]*x;t.sug+=v[5]*x;t.na+=v[6]*x;t.sat+=v[7]*x;t.gl+=Math.max(0,v[2]-v[4])*x*gi(id)/100}
 return t}
const add=(a,b)=>{for(const k in b)a[k]=(a[k]||0)+b[k];return a};
const total=meals=>meals.reduce((a,m)=>add(a,nut(m)),{k:0,p:0,c:0,f:0,fib:0,sug:0,na:0,sat:0,gl:0});

// עיגול לכמות שאפשר באמת למדוד: יחידות שלמות (או חצאים), ו-5 גרם בכל השאר
function stepOf(k){const f=FOODS[k];return f.u?(STEP[k]||1)*f.u:5}
function roundAmt(k,g){const st=stepOf(k);return Math.max(st,Math.round(g/st)*st)}

// חלק הקלוריות של כל ארוחה ביום
const SHARE={b:.27,l:.35,s:.12,d:.26,pre:.08,post:.15,x:.09};
// עם בעיית סוכר: יותר אוכל בחצי הראשון של היום, ארוחת ערב קלה יותר
const SHARE_Q={b:.2,l:.36,s:.11,d:.33,pre:.08,post:.14,x:.09};// בוקר קטן ומהיר, ערב עיקרי בבית
const SHARE_S={b:.29,l:.37,s:.11,d:.23,pre:.08,post:.14,x:.09};
const MAIN=new Set(['b','l','d']);
const glCap=(slot,sugar)=>sugar?(MAIN.has(slot)?20:slot==='t'?15:12):1e9;// t = פינוק מתוכנן// עומס גליקמי לארוחה: עד 10 נמוך, 11-19 בינוני, 20 ומעלה גבוה

// בונה כמויות ליום שלם: פוגע ביעד הקלוריות והחלבון, ושומר על תקרת עומס גליקמי לארוחה כשצריך.
// ms: [{id, slot}], K: קלוריות, Pr: חלבון. מחזיר {meals: [[[מזון, גרם]...]...], tot, caps}
function solve(ms,K,Pr,sugar,SHo){
 const SH=SHo||(sugar?SHARE_S:SHARE),sh=ms.reduce((a,m)=>a+(SH[m.slot]||.1),0);
 const M=ms.map(m=>{const T=MEALS.find(x=>x.id===m.id),base=nut(T.i),cap=glCap(m.slot,sugar);
  const fix=m.slot==='t'||(typeof BUY!=='undefined'&&BUY.has(m.id)&&base.k<=K*.45),s=fix?1:cl((SH[m.slot]||.1)/sh*K/base.k,.5,2.2);// פינוק: מנה קבועה ואמיתית, ושאר היום מתאים את עצמו
  const gC=nut(T.i.filter(([k])=>grp(k)==='C')).gl,gR=base.gl-gC;let c=s;
  if(gC>0&&gR*s+gC*c>cap)c=Math.max(.15*s,(cap-gR*s)/gC);// מקטינים רק את הפחמימה, לא את כל הארוחה
  return{T,s,c,cap,fix}});
 // מכפיל אחד למקורות החלבון ואחד לשאר: שתי משוואות (קלוריות, חלבון), שני נעלמים
 const FX=M.filter(x=>x.fix).reduce((a,x)=>{const n=nut(x.T.i.map(([k,g])=>[k,g*(grp(k)==='C'?x.c:1)]));a.k+=n.k;a.p+=n.p;return a},{k:0,p:0});K-=FX.k;Pr-=FX.p;
 const agg=g=>M.reduce((a,x)=>{if(x.fix)return a;const n=nut(x.T.i.filter(([k])=>grp(k)===g)),f=g==='C'?x.c:x.s;a.k+=n.k*f;a.p+=n.p*f;return a},{k:0,p:0});
 const C=agg('C'),Pg=agg('P'),O=agg('O');let aP=1,aO=1;
 const det=Pg.k*O.p-O.k*Pg.p;
 if(Math.abs(det)>1e-6){aP=((K-C.k)*O.p-O.k*(Pr-C.p))/det;aO=(Pg.k*(Pr-C.p)-(K-C.k)*Pg.p)/det}
 aP=cl(aP,.7,2);aO=O.k?cl((K-C.k-Pg.k*aP)/O.k,.6,2):1;if(Pg.k)aP=cl((K-C.k-O.k*aO)/Pg.k,.7,2);
 const raw=M.map(x=>x.T.i.map(([k,g])=>[k,g*(grp(k)==='C'?x.c:x.fix?1:grp(k)==='P'?x.s*aP:x.s*aO)]));K+=FX.k;Pr+=FX.p;
 const meals=raw.map(a=>a.map(([k,g])=>[k,roundAmt(k,g)]));
 // תיקון עומס גליקמי אחרי העיגול: מורידים צעד מהרכיב שתורם הכי הרבה, עד שהארוחה מתחת לתקרה
 if(sugar)meals.forEach((a,i)=>{for(let n=0;n<400&&nut(a).gl>M[i].cap;n++){let b=-1,bg=0;a.forEach(([k,g],j)=>{const st=stepOf(k),x=nut([[k,g]]).gl;if(g>st&&x>bg){bg=x;b=j}});if(b<0)break;a[b][1]-=stepOf(a[b][0])}});
 // כיוונון עדין: מזיזים בכל פעם רכיב אחד בצעד אחד (או ארבעה), כל עוד זה מקרב ליעד הקלוריות והחלבון
 const cost=t=>((K-t.k)/12)**2+((Pr-t.p)/2.5)**2;let tot=total(meals),best=cost(tot);
 for(let it=0;it<400;it++){let mv=null;
  for(let i=0;i<meals.length;i++)if(!M[i].fix)for(let j=0;j<meals[i].length;j++){const[k,g]=meals[i][j],st=stepOf(k),v=FOODS[k].v,r0=raw[i][j][1];
   for(const d of[st,-st,4*st,-4*st]){const ng=g+d;if(ng<st||ng>Math.max(r0*2.2,r0+2*st)||ng<Math.min(r0*.45,r0-2*st))continue;
    if(v[0]>500&&ng>Math.max(r0*1.6,r0+10))continue;// שמן, טחינה ואגוזים: ממלאים איתם רק במידה
    if(d>0&&sugar&&gi(k)*Math.max(0,v[2]-v[4])>0){const a2=meals[i].map((x,jj)=>jj===j?[k,ng]:x);if(nut(a2).gl>M[i].cap)continue}
    const x=d/100,c=cost({k:tot.k+v[0]*x,p:tot.p+v[1]*x});if(c<best-1e-9&&(!mv||c<mv.c))mv={i,j,ng,c}}}
  if(!mv)break;meals[mv.i][mv.j][1]=mv.ng;tot=total(meals);best=mv.c}
 return{meals,tot,caps:M.map(x=>x.cap)}}

// ===== אנרגיה =====
// שריפה במנוחה. עם אחוז שומן: Katch-McArdle (לפי מסת גוף רזה). בלי: Mifflin-St Jeor.
function bmr(p){const w=+p.w,h=+p.h,a=+p.age;if(!w||!h||!a||!p.sex)return 0;
 if(+p.fat>0)return 370+21.6*w*(1-p.fat/100);return 10*w+6.25*h-5*a+(p.sex==='m'?5:-161)}
// שריפה יומית בלי אימונים. עם מספר צעדים: מנוחה + עיכול ותנועה קלה (15%) + עלות ההליכה (0.5 קק"ל לק"ג לק"מ, 0.7 מ׳ לצעד)
function baseBurn(p){const B=bmr(p);if(!B)return 0;return +p.steps>0?B*1.15+.00035*(+p.w)*(+p.steps):B*(+p.act||1.3)}
const PACE={run:[7.5,6.3,5.3],walk:[13,11,9.5],hike:[16,14,12],bike:[3.6,2.7,2.1]};// דקות לק"מ לפי עוצמה
const PERKM={run:.95,walk:.5,hike:.7};// קק"ל לק"ג לק"מ, מעבר למנוחה
const wMin=w=>+w.min||(w.km&&PACE[w.type]?Math.round(w.km*PACE[w.type][+w.int||0]):0);
// כיול אישי: כמה שרפת בפועל לפי השעון, לכל סוג אימון
function calib(workouts){const c={};for(const w of workouts){if(!(+w.kcal>0))continue;const x=c[w.type]=c[w.type]||{kcal:0,km:0,min:0,kmK:0};
  x.kcal+=+w.kcal;x.min+=wMin(w);if(+w.km>0){x.km+=+w.km;x.kmK+=+w.kcal}}
 for(const t in c){const x=c[t];x.perKm=x.km>0?x.kmK/x.km:0;x.perMin=x.min>0?x.kcal/x.min:0}return c}
// שריפה באימון. net = מעבר למנוחה (זה מה שמוסיפים ליעד). סדר עדיפות: שעון, כיול אישי, מרחק, MET.
function burn(w,kg,cal){const W=WORKOUTS[w.type];if(!W)return{gross:0,net:0,min:0,src:''};const m=wMin(w),rest=3.5*kg/200*m;let net,src;
 const c=cal&&cal[w.type];
 if(+w.kcal>0){net=+w.kcal;src='watch'}
 else if(c&&+w.km>0&&c.perKm){net=c.perKm*w.km;src='calib'}
 else if(c&&!(+w.km>0)&&c.perMin){net=c.perMin*m;src='calib'}
 else if(+w.km>0&&PERKM[w.type]){net=PERKM[w.type]*kg*w.km;src='dist'}
 else{net=(W[2+(+w.int||0)]-1)*rest;src='met'}
 return{net:Math.round(net),gross:Math.round(+w.total||net+rest),min:m,src}}

// ===== מגמת משקל ושריפה אמיתית =====
// קו מגמה (רגרסיה ליניארית) על השקילות האחרונות: מסנן תנודות של מים ומלח
function trend(W,now,days=28){const t1=new Date(now+'T12:00').getTime(),pts=W.map(x=>({x:(new Date(x.date+'T12:00').getTime()-t1)/864e5,y:+x.kg})).filter(p=>p.x<=0&&p.x>=-days&&p.y>0);
 if(pts.length<3)return null;const span=Math.max(...pts.map(p=>p.x))-Math.min(...pts.map(p=>p.x));if(span<10)return null;
 const n=pts.length,mx=pts.reduce((a,p)=>a+p.x,0)/n,my=pts.reduce((a,p)=>a+p.y,0)/n;
 const sxx=pts.reduce((a,p)=>a+(p.x-mx)**2,0),sxy=pts.reduce((a,p)=>a+(p.x-mx)*(p.y-my),0);const slope=sxy/sxx;
 return{perWeek:slope*7,now:my-slope*mx,n,span}}
// מגמת משקל מוחלקת: ממוצע נע מעריכי שמתחשב במרווח בין שקילות (חצי-חיים כשבוע). מנקה תנודות מים ומלח.
function smooth(W,tau=7){const S=(W||[]).filter(x=>+x.kg>0).map(x=>({date:x.date,t:new Date(x.date+'T12:00').getTime()/864e5,kg:+x.kg})).sort((a,b)=>a.t-b.t);
 if(!S.length)return null;let m=S[0].kg,pt=S[0].t;const pts=S.map((s,i)=>{if(i){m+=(1-Math.exp(-(s.t-pt)/tau))*(s.kg-m);pt=s.t}return{date:s.date,t:s.t,kg:s.kg,tr:m}});
 const res=pts.slice(1).map(p=>p.kg-p.tr),sd=res.length?Math.sqrt(res.reduce((a,x)=>a+x*x,0)/res.length):0;
 const span=pts[pts.length-1].t-pts[0].t;let perWeek=null;
 if(pts.length>=3&&span>=7){const from=pts[pts.length-1].t-28,q=pts.filter(p=>p.t>=from),n=q.length;if(n>=3&&q[n-1].t-q[0].t>=7){const mx=q.reduce((a,p)=>a+p.t,0)/n,my=q.reduce((a,p)=>a+p.kg,0)/n;
  perWeek=q.reduce((a,p)=>a+(p.t-mx)*(p.kg-my),0)/q.reduce((a,p)=>a+(p.t-mx)**2,0)*7}}
 return{pts,now:m,band:cl(sd*1.5||.5,.4,1.5),span,perWeek}}
// שריפה אמיתית = מה שנאכל פחות השינוי במאגרי הגוף (7,700 קק"ל לק"ג). דורש יומן מלא ברוב הימים.
// days: [{kcal שנאכל, target}] לכל יום בחלון. מחזיר null כשאין מספיק נתונים.
function measured(tr,days){if(!tr||tr.span<14)return null;const full=days.filter(d=>d.kcal>=.75*d.target);
 if(days.length<14||full.length/days.length<.7)return null;
 const intake=full.reduce((a,d)=>a+d.kcal,0)/full.length;return{tdee:intake-tr.perWeek/7*7700,intake,cover:full.length/days.length,conf:cl(tr.span/35,0,1)*.6}}

// יום שלם: אם חסר חלבון מוסיפים מנת חלבון קטנה, ואם חסרות קלוריות מוסיפים ארוחת ביניים. ok(id) אומר אם הארוחה מותרת לאדם.
// pickX(רשימה): בוחר תוספת חלבון מתוך המועמדות (כדי לגוון בין הימים). בלי pickX: הכי הרבה חלבון לקלוריה
function fit(ms,K,Pr,sugar,ok=()=>true,pickSnack,SHo,pickX){ms=ms.filter(m=>m.slot!=='x'&&!m.auto);let R=solve(ms,K,Pr,sugar,SHo);
 if(R.tot.p<Pr-6){const L=(typeof PROTX!=='undefined'?PROTX:['ppud','yogfruit','cottuna','edam','eggs2']).filter(id=>MEALS.some(m=>m.id===id)&&ok(id)&&!ms.some(m=>m.id===id))
   .sort((a,b)=>{const x=nut(MEALS.find(m=>m.id===a).i),y=nut(MEALS.find(m=>m.id===b).i);return y.p/y.k-x.p/x.k}),c=pickX?pickX(L):L[0];
  if(c){ms=[...ms,{id:c,slot:'x'}];R=solve(ms,K,Pr,sugar,SHo)}}
 for(let n=0;n<3&&K-R.tot.k>Math.max(25,K*.015)&&pickSnack;n++){const id=pickSnack(ms);if(!id)break;ms=[...ms,{id,slot:'s',auto:1}];R=solve(ms,K,Pr,sugar,SHo)}
 return{ms,...R}}
// ===== סדר יום: שעות הארוחות לפי קימה, שינה, תרופה ואימון (הכל בדקות מחצות) =====
const T2M=s=>{const m=/^(\d{1,2}):(\d\d)$/.exec(s||'');return m?+m[1]*60+ +m[2]:null};
const M2T=x=>{x=((Math.round(x)%1440)+1440)%1440;return Math.floor(x/60)+':'+String(x%60).padStart(2,'0')};
const q15=x=>Math.round(x/15)*15;
// o:{wake,bed,levo,sugar,W:[{s,dur,net}]} -> {slots:[{slot,t,post}],wake,bed,coffee,dairy,lastEat}
function dayPlan(o){const wk=o.wake??390;let bd=o.bed??1350;if(bd<=wk)bd+=1440;
 let b=wk+(o.levo?60:45),d=q15(o.back!=null?Math.max(Math.min(o.back+120,bd-210),o.back+45):bd-210),postB=0,postL=0,postD=0;const extra=[];
 const W=(o.W||[]).slice().sort((x,y)=>(x.s??9e9)-(y.s??9e9));
 // אימון בוקר לפני האוכל: ארוחת הבוקר זזה לאחרי האימון והיא ארוחת ההתאוששות
 for(const w of W)if(w.s!=null&&w.s<b+90){b=Math.max(b,w.s+w.dur+20);postB=1;w.ok=1}
 if(o.din!=null)d=q15(Math.min(o.din,bd-60));b=q15(b);let l=q15(Math.max((b+d)/2,b+240));if(d<l+240)d=Math.min(l+240,q15(bd-150));
 for(const w of W){if(w.ok)continue;const needPre=!(o.sugar&&w.net<250);
  if(w.s==null){extra.push({slot:'post',t:null});if(needPre)extra.push({slot:'pre',t:null});continue}
  const e=w.s+w.dur;
  if(w.s>l-45&&w.s<l+90){l=q15(e+20);postL=1}
  else if(w.s>d-45&&w.s<d+90){if(e+20<=bd-120){d=q15(e+20);postD=1}else{d=q15(w.s-120);extra.push({slot:'post',t:q15(e+15)})}}
  else if(l>=e&&l<=e+90){postL=1}else if(d>=e&&d<=e+90){postD=1}
  else if(e>d){extra.push({slot:'post',t:q15(e+15)})}
  else extra.push({slot:'post',t:q15(e+30)});
  const last=[b,l,d].filter(x=>x<=w.s-60).pop();
  if(needPre&&(last==null||w.s-last>180))extra.push({slot:'pre',t:q15(w.s-75)})}
 const slots=[{slot:'b',t:b,post:postB},{slot:'l',t:l,post:postL},{slot:'d',t:d,post:postD},...extra];
 // ארוחת ביניים: כשאין ארוחה נפרדת אחרי אימון
 const sn=o.back!=null&&o.back+15>=l+150&&o.back+15<=d-90?o.back+15:(l+d)/2;if(!extra.some(x=>x.slot==='post'))slots.push({slot:'s',t:q15(sn)});
 else{const u=extra.find(x=>x.slot==='post'&&x.t==null);if(u)u.t=q15(sn)}
 for(const x of extra)if(x.slot==='pre'&&x.t==null)x.t=q15((l+d)/2-90);
 slots.sort((x,y)=>x.t-y.t);
 return{slots,wake:wk,bed:bd,coffee:o.levo?wk+60:null,dairy:o.levo?wk+240:null,lastEat:o.din!=null?Math.max(bd-180,d+60):bd-180,mid:q15(Math.max((b+l)/2,o.levo?wk+240:0))}}
const fastSugar=id=>MEALS.find(x=>x.id===id).i.some(([k])=>FOODS[k].t.includes('gi'));
return{fastSugar,fit,nut,total,solve,grp,gi,stepOf,roundAmt,glCap,bmr,baseBurn,burn,calib,wMin,trend,smooth,measured,PACE,MAIN,SHARE,SHARE_Q,dayPlan,T2M,M2T}})();
if(typeof module!=='undefined')module.exports=ENG;
