// בדיקת מנוע החישוב: מריצים עם  node tests/engine.test.js
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console,module:{}};vm.createContext(ctx);
for(const f of['data.js','engine.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8').replace(/^const (FOODS|MEALS|WORKOUTS|GI|COOK|YIELD|STEP|ENG|LABS|DIAG|MEDS|ALLERGY|INTENS)=/gm,'var $1='),ctx);
const{ENG,MEALS,FOODS}=ctx;let fail=0;const ok=(c,m)=>{if(!c){fail++;console.log('✗',m)}};
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646};
const pick=(s,sugar)=>{const p=MEALS.filter(m=>m.s.includes(s)&&!(sugar&&ENG.fastSugar(m.id)));return p[Math.floor(rnd()*p.length)]};
const SL=[['b','l','s','d'],['b','l','post','d'],['b','l','pre','post','d']];
const stat={n:0,ek:0,ep:0,mk:0,mp:0,gl:0,fat:[],fib:[],short:0};
for(const[K,Pr]of[[1280,105],[1430,105],[1470,105],[1700,120],[1860,145],[2400,150],[2900,170]])for(const sugar of[true,false])for(let i=0;i<150;i++){
 const ms0=SL[i%3].map(s=>({id:pick(s,sugar).id,slot:s}));
 const F=ENG.fit(ms0,K,Pr,sugar,id=>!(sugar&&ENG.fastSugar(id)),cur=>{const p=MEALS.filter(m=>m.s.includes('s')&&!(sugar&&ENG.fastSugar(m.id))&&!cur.some(x=>x.id===m.id));if(!p.length)return null;if(sugar)p.sort((a,b)=>{const x=ENG.nut(a.i),y=ENG.nut(b.i);return x.gl/x.k-y.gl/y.k});return(sugar?p[0]:p[Math.floor(rnd()*p.length)]).id});
 const R=F,ms=F.ms,t=R.tot;
 stat.n++;const dk=Math.abs(t.k-K),dp=Math.abs(t.p-Pr);stat.ek+=dk;stat.ep+=dp;stat.mk=Math.max(stat.mk,dk);stat.mp=Math.max(stat.mp,dp);if(t.p<Pr-6){stat.short++;if(stat.short<4)console.log('חלבון',K,Pr,sugar,t.p.toFixed(0),ms.map(m=>m.id).join(','))}
 stat.fat.push(t.f*9/t.k);(stat.sat=stat.sat||[]).push(t.sat*9/t.k);(stat.pm=stat.pm||[]).push(...R.meals.map((a,j)=>ENG.MAIN.has(ms[j].slot)?ENG.nut(a).p:99));stat.fib.push(t.fib/t.k*1000);
 R.meals.forEach((a,j)=>{const n=ENG.nut(a);if(sugar&&n.gl>R.caps[j]+.01){stat.gl++;if(stat.gl<40)console.log('GL',ms[j].id,ms[j].slot,n.gl.toFixed(1),'cap',R.caps[j],'K',K,JSON.stringify(a))}
  a.forEach(([k,g])=>{ok(g>0&&Number.isFinite(g),'כמות לא תקינה '+k+' '+g);ok(Math.abs(g/ENG.stepOf(k)-Math.round(g/ENG.stepOf(k)))<1e-9,'לא מעוגל '+k+' '+g)})});
 ok(dk<=Math.max(25,K*(K>2600&&sugar?.03:.015)),`קלוריות רחוקות מהיעד: ${t.k.toFixed(0)} מול ${K} (${ms.map(m=>m.id)})`)}
const avg=a=>a.reduce((x,y)=>x+y,0)/a.length,q=(a,p)=>[...a].sort((x,y)=>x-y)[Math.floor(a.length*p)];
console.log(`ימים שנבדקו: ${stat.n}`);
console.log(`קלוריות: סטייה ממוצעת ${(stat.ek/stat.n).toFixed(1)}, מקסימלית ${stat.mk.toFixed(0)}`);
console.log(`חלבון: סטייה ממוצעת ${(stat.ep/stat.n).toFixed(1)} ג׳, מקסימלית ${stat.mp.toFixed(0)} ג׳, ימים עם חוסר של יותר מ-6 ג׳: ${stat.short}`);
console.log(`חריגות מתקרת העומס הגליקמי: ${stat.gl}`);ok(stat.gl===0,'יש ארוחות מעל תקרת העומס הגליקמי: '+stat.gl);
console.log(`שומן מהקלוריות: חציון ${(q(stat.fat,.5)*100).toFixed(0)}%, טווח ${(q(stat.fat,.05)*100).toFixed(0)}%-${(q(stat.fat,.95)*100).toFixed(0)}%`);
console.log(`שומן רווי מהקלוריות: חציון ${(q(stat.sat,.5)*100).toFixed(0)}%, אחוזון 95: ${(q(stat.sat,.95)*100).toFixed(0)}%`);
console.log(`חלבון בארוחה עיקרית: אחוזון 5: ${q(stat.pm.filter(x=>x<99),.05).toFixed(0)} ג׳, חציון ${q(stat.pm.filter(x=>x<99),.5).toFixed(0)} ג׳`);
console.log(`סיבים ל-1,000 קק"ל: חציון ${q(stat.fib,.5).toFixed(0)} ג׳`);
// אנרגיה
const ref={sex:'f',age:40,h:157,w:66};ok(Math.abs(ENG.bmr(ref)-1280.25)<.01,'Mifflin');
ok(Math.abs(ENG.bmr({...ref,fat:36})-(370+21.6*66*.64))<.01,'Katch');
ok(ENG.burn({type:'run',km:3.46,int:0,kcal:187,total:223},66).net===187,'שעון');
const cal=ENG.calib([{type:'run',km:3.46,min:26.2,kcal:187}]);ok(ENG.burn({type:'run',km:3.5,int:0},66,cal).net===189,'כיול: '+ENG.burn({type:'run',km:3.5,int:0},66,cal).net);
ok(ENG.burn({type:'run',km:3.5,int:0},66).net===Math.round(.95*66*3.5),'מרחק');
// מגמה: ירידה של 0.35 ק"ג בשבוע עם רעש
const W=[];for(let d=0;d<=28;d+=2){const dt=new Date(Date.UTC(2026,11,18-28+d,12));W.push({date:dt.toISOString().slice(0,10),kg:66-0.05*d+(d%4?0.3:-0.3)})}
const tr=ENG.trend(W,'2026-12-18');ok(tr&&Math.abs(tr.perWeek+.35)<.06,'מגמה '+(tr&&tr.perWeek));
const ms2=ENG.measured(tr,Array.from({length:21},()=>({kcal:1400,target:1430})));ok(ms2&&Math.abs(ms2.tdee-(1400+.35/7*7700))<70,'שריפה אמיתית '+(ms2&&ms2.tdee));
ok(ENG.measured(tr,Array.from({length:21},(_, i)=>({kcal:i%2?1400:300,target:1430})))===null,'יומן חלקי לא נספר');
const sm=ENG.smooth(W);ok(sm&&Math.abs(sm.perWeek+.35)<.12,'מגמה מוחלקת '+(sm&&sm.perWeek));ok(sm.now<W[W.length-1].kg+.6&&sm.now>W[W.length-1].kg-.6,'מגמה קרובה לשקילה');
const sm1=ENG.smooth([...W,{date:'2026-12-19',kg:W[W.length-1].kg+1.5}]);ok(sm1.now-sm.now<.3,'שקילה חריגה אחת לא מקפיצה את המגמה: '+(sm1.now-sm.now));ok(ENG.smooth([])===null&&ENG.smooth([{date:'2026-12-01',kg:66}]).perWeek===null,'מגמה בלי נתונים');
console.log(fail?`נכשלו ${fail} בדיקות`:'כל הבדיקות עברו');process.exit(fail?1:0);
