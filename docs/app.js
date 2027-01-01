/* הכסף שלנו · בית בובות תלת־ממדי לניהול הכסף המשפחתי */
(()=>{
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>{if(v==null||v==='')return null;const s=String(v).replace(/[₪,\s]/g,'');if(/^-?\d+(\.\d+)?(\+\d+(\.\d+)?)+$/.test(s))return s.split('+').reduce((a,b)=>a+(+b),0);const x=parseFloat(s);return isNaN(x)?null:x};
const fmt=n=>(n<0?'-':'')+'₪'+Math.round(Math.abs(n)).toLocaleString('he-IL');
const short=n=>{const a=Math.abs(n),s=n<0?'-':'';return a>=1e6?s+'₪'+(a/1e6).toFixed(2)+'M':a>=1e4?s+'₪'+Math.round(a/1e3)+'K':s+'₪'+Math.round(a).toLocaleString('he-IL')};
const first=s=>String(s||'').split('\n')[0].trim();
const rest=s=>String(s||'').split('\n').slice(1).map(x=>x.trim()).filter(Boolean).join('\n');
const key=s=>first(s).replace(/["'״׳\s\-–()]/g,'');
const sum=a=>a.reduce((x,y)=>x+(y||0),0);
const $=id=>document.getElementById(id);
/* ---------- live sheet parser ---------- */
function parseSheet(rows){
  const A=i=>String(rows[i]?.[0]??'').trim(),C=(i,c)=>rows[i]?.[c]??'',S=(i,c)=>String(C(i,c)).trim();
  const out={};
  let hi=-1;for(let i=rows.length-1;i>=0;i--)if(A(i)==='הפרש מחודש קודם'){hi=i;break}
  if(hi>=0){const h=[];for(let i=hi+1;i<rows.length;i++){const m=S(i,1),t=num(C(i,2));if(m&&t!=null)h.push({month:m,total:t,liquid:num(C(i,3))??0,note:S(i,4),delta:num(C(i,0))})}if(h.length)out.history=h}
  const starts=[];for(let i=0;i<rows.length-1;i++)if(A(i)==='קטגוריה'&&S(i,1)==='מיקום הכספים'&&A(i+1).startsWith('כספים נזילים'))starts.push(i);
  const block=bi=>{
    const b={month:'',holdings:[],kids:[],buckets:[],maaser:{red:[],green:[],s10:null,s20:null,done:''}};
    for(let i=bi-1;i>=Math.max(0,bi-6);i--)if(A(i)&&!(rows[i]||[]).slice(1).some(x=>String(x).trim())){b.month=A(i);break}
    let cat=null,end=bi;
    for(let i=bi+1;i<rows.length&&i<bi+80;i++){const a=A(i);end=i;
      if(/^סה["״]כ כספים/.test(a)){b.total=num(C(i,4));break}
      if(a.startsWith('האם יש פער')||a==='קטגוריה')continue;
      if(a){cat={cat:a,rows:[]};b.holdings.push(cat)}
      const loc=S(i,1),amt=num(C(i,2));if(cat&&loc&&amt!=null)cat.rows.push({loc,amt});}
    b.holdings=b.holdings.filter(c=>c.rows.length);
    for(let i=end+1;i<rows.length&&i<end+12;i++){const a=A(i);if(a.startsWith('חשבון ')&&num(C(i,4))!=null)b.kids.push({name:a.slice(6).trim(),amt:num(C(i,4))})}
    let ki=-1;for(let i=bi;i<rows.length&&i<bi+40;i++)if(S(i,6).startsWith('קוביות חלוקה')){ki=i;break}
    if(ki>=0){let g='';for(let i=ki+1;i<rows.length&&i<ki+40;i++){const G=S(i,6),L=S(i,7);if(L.startsWith('כמה כסף'))break;if(G)g=G;const v=num(C(i,8));if(L&&v!=null)b.buckets.push({group:g,label:L,amt:v})}}
    let mi=-1;for(let i=bi;i<rows.length&&i<bi+90;i++)if(S(i,6)==='מעשרות'&&!S(i,7)){mi=i;break}
    if(mi>=0)for(let i=mi+1;i<rows.length&&i<mi+40;i++){const G=S(i,6);
      if(/^סה["״]כ להוסיף/.test(G)){const v=rows[i+2]||[];b.maaser.s10=num(v[6]);b.maaser.s20=num(v[7]);b.maaser.done=String(v[8]||'').trim();break}
      if(!G)continue;const it={label:G,amt:num(C(i,7))};(G.startsWith('להוסיף')?b.maaser.green:b.maaser.red).push(it)}
    if(b.total==null)b.total=sum(b.holdings.map(c=>sum(c.rows.map(r=>r.amt))));
    return b;
  };
  if(starts.length){out.cur=block(starts[starts.length-1]);if(starts.length>1)out.prev=block(starts[starts.length-2])}
  return out;
}

/* ---------- derived numbers ---------- */
const isLiq=c=>c.cat.startsWith('כספים נזילים');
function calc(b){
  if(!b)return null;
  const liq=b.holdings.find(isLiq),locked=b.holdings.filter(c=>!isLiq(c));
  const liqTotal=liq?sum(liq.rows.map(r=>r.amt)):0,lockTotal=sum(locked.map(c=>sum(c.rows.map(r=>r.amt))));
  const realB=b.buckets.filter(x=>(/כספים|כסף/.test(x.group)||(PREFS&&PREFS.bare))&&!/^\s*(סכום נוכחי|סכום בחודש הקודם|יחס|סה"?כ|סך הכל)\s*$/.test(first(x.label)));
  const notOurs=realB.filter(x=>x.group.includes('לא')),ours=realB.filter(x=>!x.group.includes('לא'));
  const notOursT=sum(notOurs.map(x=>x.amt)),oursT=sum(ours.map(x=>x.amt));
  const G=sum(b.maaser.green.map(x=>x.amt)),R=sum(b.maaser.red.map(x=>x.amt));
  const mDrawer=(notOurs.find(x=>x.label.includes('מעשר'))||{}).amt||0;
  const adj=2*G-R;const done=b.maaser.done==='כן';
  return {liq,locked,liqTotal,lockTotal,notOurs,ours,notOursT,oursT,inHand:liqTotal-notOursT,gap:notOursT+oursT-liqTotal,G,R,adj,mDrawer,done,mAfter:done?mDrawer:mDrawer+adj,total:liqTotal+lockTotal};
}
const dlt=(a,b)=>a==null||b==null?null:a-b;
function chip(d,label){if(d==null)return '';const c=Math.abs(d)<1?'flat':d>0?'up':'down';return `<span class="delta ${c}">${c==='flat'?'ללא שינוי':(d>0?'▲ ':'▼ ')+`<span class="n">${esc(fmt(Math.abs(d)))}</span>`}${label?' '+esc(label):''}</span>`}
const findCat=(b,cat)=>b&&b.holdings.find(c=>c.cat.slice(0,12)===cat.slice(0,12));
const findRow=(c,loc)=>c&&c.rows.find(r=>key(r.loc)===key(loc));
const catSum=c=>c?sum(c.rows.map(r=>r.amt)):null;

/* ---------- model: months, kids, history ---------- */
const HM=['ינואר','פברואר','מרץ','אפריל','מאי','יוני','יולי','אוגוסט','ספטמבר','אוקטובר','נובמבר','דצמבר'];
const seqOf=l=>{const m=String(l||'').trim().match(/^(\S+)\s+(\d{2}|\d{4})$/);if(!m)return null;const i=HM.indexOf(m[1].replace(/['׳]$/,''));if(i<0)return null;const y=+m[2]<100?2000+ +m[2]:+m[2];return y*12+i};
const labelOf=s=>HM[s%12]+' '+String(Math.floor(s/12)%100).padStart(2,'0');
const nowSeq=()=>{const d=new Date();return d.getFullYear()*12+d.getMonth()};
const clone=o=>JSON.parse(JSON.stringify(o));
const newId=()=>'m'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const isKidFund=c=>c.kidFund!=null?!!c.kidFund:((c.cat.includes('הראל')&&c.cat.includes('ילדים'))||c.cat.startsWith('חיסכון'));
const tok=n=>String(n||'').trim().split(/\s+/)[0]||'';
const kidRows=(b,name)=>{const t=tok(name);if(!t)return [];const out=[];for(const c of b.holdings.filter(x=>!isLiq(x)&&isKidFund(x)))for(const r of c.rows)if(first(r.loc).includes(t))out.push({cat:c,row:r});return out};
const kidAmt=(b,name)=>b?sum(kidRows(b,name).map(x=>x.row.amt)):0;
const kidsTotal=b=>b?sum(b.kids.map(k=>kidAmt(b,k.name))):0;
function normBlock(b){
  b=clone(b);b.id=b.id||newId();b.month=b.month||labelOf(nowSeq());
  b.holdings=(b.holdings||[]).map(c=>({cat:String(c.cat||''),kidFund:c.kidFund??(isKidFund({cat:String(c.cat||'')})&&!String(c.cat||'').startsWith('כספים נזילים')),rows:(c.rows||[]).map(r=>({loc:String(r.loc||''),amt:num(r.amt)??0}))}));
  if(!b.holdings.some(isLiq))b.holdings.unshift({cat:'כספים נזילים - בנקים והשקעות',kidFund:false,rows:[]});
  b.kids=(b.kids||[]).map(k=>({name:String(k.name||'')}));
  b.buckets=(b.buckets||[]).map(x=>({group:String(x.group||''),label:String(x.label||''),amt:num(x.amt)??0}));
  const m=b.maaser||{};b.maaser={red:(m.red||[]).map(x=>({label:String(x.label||''),amt:num(x.amt)})),green:(m.green||[]).map(x=>({label:String(x.label||''),amt:num(x.amt)})),s10:m.s10??null,s20:m.s20??null,done:m.done||''};
  delete b.total;return b;
}
function starterBlock(){if(newBare()){PREFS.bare=true;return normBlock({month:labelOf(nowSeq()),holdings:[],kids:[],buckets:[],maaser:{}})}return normBlock({month:labelOf(nowSeq()),holdings:[{cat:'כספים נזילים - בנקים והשקעות',rows:[{loc:'עו"ש',amt:0}]},{cat:'קופות גמל',rows:[]},{cat:'קופות השתלמות',rows:[]},{cat:'קופות פנסיה',rows:[]}],kids:[],buckets:[{group:'כספים לא שלנו',label:'מעשרות',amt:0},{group:'כספים שלנו',label:'עו"ש',amt:0}],maaser:{red:[],green:[]}})}

/* sample family shown only in demo mode; nothing of it is saved */
function demoState(){
  const kidsN=['יואב','מאיה','אורי'];
  const mkB=(month,f)=>normBlock({month,holdings:[
    {cat:'כספים נזילים - בנקים והשקעות',rows:[{loc:'עו"ש בנק',amt:Math.round(48200*f)},{loc:'חיסכון בבנק',amt:Math.round(30500*f)},{loc:'מזומן',amt:1500},{loc:'תיק השקעות',amt:Math.round(26400*f)},{loc:'ביט',amt:600},{loc:'פייבוקס',amt:400}]},
    {cat:'קופת גמל "הראל" (מקצבת ילדים)',kidFund:true,rows:kidsN.map((k,i)=>({loc:'גמל - '+k,amt:Math.round((14600-i*4100)*f)}))},
    {cat:'חיסכון לכל ילד ביטוח לאומי',kidFund:true,rows:kidsN.map((k,i)=>({loc:'חיסכון לכל ילד - '+k,amt:Math.round((9200-i*2700)*f)}))},
    {cat:'קופות גמל',rows:[{loc:'גמל להשקעה',amt:Math.round(41800*f)}]},
    {cat:'קופות השתלמות',rows:[{loc:'השתלמות - הורה א׳',amt:Math.round(96300*f)},{loc:'השתלמות - הורה ב׳',amt:Math.round(71200*f)}]},
    {cat:'קופות פנסיה',rows:[{loc:'פנסיה - הורה א׳',amt:Math.round(212000*f)},{loc:'פנסיה - הורה ב׳',amt:Math.round(158000*f)}]}],
    kids:kidsN.map(name=>({name})),
    buckets:[{group:'כספים לא שלנו',label:'ועד בית',amt:900},{group:'כספים לא שלנו',label:'מעשרות',amt:2400},{group:'כספים שלנו',label:'קרן חירום',amt:30000},{group:'כספים שלנו',label:'חופשה',amt:8000},{group:'כספים שלנו',label:'רכב',amt:Math.round(25000*f)},{group:'כספים שלנו',label:'עו"ש שוטף',amt:Math.round(48200*f)+Math.round(30500*f)+1500+Math.round(26400*f)+1000-900-2400-30000-8000-Math.round(25000*f)}],
    maaser:{red:[{label:'תרומה חודשית קבועה',amt:300}],green:[{label:'להוסיף מעשר משכורת',amt:1100}],done:''}});
  const prev=mkB('אוקטובר 26',.985),cur=mkB('נובמבר 26',1);
  const s0=seqOf('נובמבר 25');const history=Array.from({length:12},(_,i)=>({month:labelOf(s0+i),total:Math.round(620000+i*9500+Math.sin(i)*6000),liquid:Math.round(88000+i*1700+Math.cos(i)*3000),note:i===4?'מענק שנתי':''}));
  return {months:[prev,cur],history,flow:demoFlow()};
}

let STATE={months:[],history:[]};let viewIdx=-1;
let D={cur:null,prev:null,history:[]};
function sortMonths(){STATE.months.sort((a,b)=>(seqOf(a.month)??9e9)-(seqOf(b.month)??9e9))}
function buildHistory(S=STATE){
  const h=(S.history||[]).map(x=>({month:String(x.month||''),total:num(x.total)??0,liquid:num(x.liquid)??0,note:String(x.note||'')}));
  const have=new Set(h.map(x=>key(x.month)));
  for(const m of S.months)if(!have.has(key(m.month))){const c=calc(m);h.push({month:m.month,total:c.total,liquid:c.oursT,note:'',auto:true})}
  const sq=h.map((x,i)=>[seqOf(x.month),i,x]);sq.sort((a,b)=>(a[0]??a[1]+1e9)-(b[0]??b[1]+1e9)||a[1]-b[1]);
  const out=sq.map(z=>z[2]);out.forEach((x,i)=>x.delta=i?x.total-out[i-1].total:null);return out;
}
let GDEMO=null; // the sample house shown during the tour (never saved)
function derive(){
  if(GDEMO){const m=GDEMO.months;D.cur=m[m.length-1];D.prev=m[m.length-2]||null;D.history=buildHistory(GDEMO);return}
  sortMonths();if(viewIdx<0||viewIdx>=STATE.months.length)viewIdx=STATE.months.length-1;
  D.cur=STATE.months[viewIdx]||null;D.prev=STATE.months[viewIdx-1]||null;D.history=D.cur?buildHistory():[];
}
const COLS=['#3f5d91','#2e8c86','#e3b53a','#d9708e','#8b6cc6','#c74f88','#e8873a','#8ccd78','#f0cd4a'];
const shortName=s=>{let t=first(s).split(' - ')[0].replace(/\s*\(.*$/,'').trim();
  const map=[['קופת גמל "הראל"','גמל הראל · ילדים'],['חיסכון לכל ילד','חיסכון לכל ילד'],['קופות גמל נוספות','גמל נוספות'],['קופות השתלמות','השתלמות'],['קופות פנסיה','פנסיה']];
  for(const [a,b] of map)if(t.startsWith(a))return b;return t.length>18?t.slice(0,17)+'…':t};
// a piece of furniture placed in the old plan, moved by the middle of it to the new one
function obMove(g){const cu=g.u+g.wu/2,cv=g.v+g.wv/2,[nu,nv]=mv0(cu,cv);return {...g,u:g.u+nu-cu,v:g.v+nv-cv}}
function place(sl,w,d,h){return sl.f==='v'?{u:sl.at-w/2,v:sl.wall+28,wu:w,wv:d,h,f:'v'}:{u:sl.wall+28,v:sl.at-w/2,wu:d,wv:w,h,f:'u'}}
function spare(r,i){const cols=3;return {u:r[0]+260+(i%cols)*220,v:r[1]+430+Math.floor(i/cols)*200,f:'v'}}

/* ---------- house plan (plan units: 100 = 1 metre) ---------- */
// the rooms stand in a cross: in the middle row ייעוד | נזילים | מרכז הבית | נעולים | ילדים, the trend room above the hall, and below the hall the expenses and then the income.
// the things of each room are still written in the old plan (OC); MV moves a point of the old plan to its place in the new one, room by room
const OC={liquid:[0,1000,1000,2000],locked:[1000,0,2200,1000],kids:[2200,0,3000,1000],hall:[1000,1000,2000,2000],trend:[2000,1000,3000,2000],garden:[1000,2000,2750,2750]};
const CELLS={liquid:[0,1000,1000,2000],locked:[2000,1000,3200,2000],kids:[3200,1000,4000,2000],hall:[1000,1000,2000,2000],trend:[1000,0,2000,1000],garden:[2500,2000,4250,2750]};
function mv0(u,v){if(v>=2000)return u<1000?[u-1000,v-875]:[u+1500,v];if(v<1000&&u>=1000)return [u+1000,v+1000];if(v>=1000&&u>=2000)return [u-1000,v-1000];return [u,v]}
let MVOFF=false;const MV=(u,v)=>MVOFF?[u,v]:mv0(u,v);
const NAMES={liquid:'היכן נמצאים הכספים הנזילים',locked:'כספים נעולים',hall:'מרכז הבית',kids:'פינת הילדים',trend:'חדר המגמה',garden:'החצר',split:'מה הייעוד של הכספים',all:'כל הבית'};
const SPLITR=[-1000,1125,0,1875],KGATE=[400,620],KG2=[KGATE[0]+1000,KGATE[1]+1000];
/* zones inside the liquid room */
const ZR={bank:[60,1040,480,1380],cash:[510,1040,730,1380],apps:[740,1040,980,1380],inv:[40,1400,440,1980]};
const ZN=[['bank','בנקים','#e3effa','#5b93cc'],['inv','השקעות','#e6f4e0','#5aa86a'],['cash','מזומנים','#fff4d2','#e0b53a'],['apps','אפליקציות תשלומים','#f1e6fa','#9a6fcf']];
const ZC={bank:'#5b93cc',inv:'#5aa86a',cash:'#e0b53a',apps:'#9a6fcf'};
// liquid room: one row along the back wall, then the left wall, then a row at the front
const LSLOT=[{f:'v',at:125,wall:1000},{f:'v',at:330,wall:1000},{f:'v',at:535,wall:1000},{f:'v',at:740,wall:1000},{f:'u',at:1330,wall:0},{f:'u',at:1540,wall:0},{f:'u',at:1750,wall:0}];
function liqGeo(i,dr){const w=dr?190:170,d=dr?110:105,h=150,sl=LSLOT[i];if(sl)return place(sl,w,d,h);
  const k=i-LSLOT.length;return {u:300+(k%3)*210-w/2,v:1790+Math.floor(k/3)*0,wu:w,wv:d,h,f:'v'}}
const LKSLOTS=[{f:'v',at:1230,wall:0},{f:'v',at:1490,wall:0},{f:'v',at:1740,wall:0},{f:'v',at:1990,wall:0},{f:'u',at:420,wall:1000},{f:'u',at:680,wall:1000}];
let LKFREE=[];
function lockSlots(cats){const taken=LKSLOTS.map(()=>false),res=new Array(cats.length);
  cats.forEach((c,i)=>{const p=PREFS.slots&&PREFS.slots[key(c.cat)];if(p!=null&&p<LKSLOTS.length&&!taken[p]){taken[p]=true;res[i]=LKSLOTS[p]}});
  let k=0;cats.forEach((c,i)=>{if(res[i])return;while(k<LKSLOTS.length&&taken[k])k++;if(k<LKSLOTS.length){taken[k]=true;res[i]=LKSLOTS[k]}});
  LKFREE=taken.map((t,i)=>t?null:i).filter(x=>x!=null);return res}
function liqGroup(loc){const t=first(loc);{const z=PREFS.zones&&PREFS.zones[key(loc)];if(z&&ZR[z])return z}
  if(/מזומ/.test(t))return 'cash';
  if(/פייבוקס|ביט\b|^ביט|bit|paybox|pay ?pal|פייפאל|אפליקצי|פיי\b|pepper pay/i.test(t))return 'apps';
  if(/עו"?ש|עו״ש|בנק|לאומי|הפועלים|דיסקונט|מזרחי|טפחות|אוצר החייל|יהב|ירושלים|הבינלאומי|מרכנתיל|וואן זירו|one ?zero|פיקדון|פקדון|מסד|איגוד/i.test(t))return 'bank';
  return 'inv'}
function areaOf(u,v){if(u>=SPLITR[0]&&u<=SPLITR[2]&&v>=SPLITR[1]&&v<=SPLITR[3])return 'split';for(const k in CELLS){const r=CELLS[k];if(u>=r[0]&&u<=r[2]&&v>=r[1]&&v<=r[3])return k}return 'all'}
function mix(h,k){const n=parseInt(String(h).slice(1),16);let r=n>>16,g=n>>8&255,b=n&255;const t=k<0?0:255,a=Math.abs(k);r=Math.round(r+(t-r)*a);g=Math.round(g+(t-g)*a);b=Math.round(b+(t-b)*a);return '#'+((1<<24)+(r<<16)+(g<<8)+b).toString(16).slice(1)}

/* ---------- objects: one per dresser / wardrobe ---------- */
const DH=44; // height of one drawer
function drawersOf(o,c,p){
  const pb=D.prev,prevB=l=>pb?pb.buckets.find(x=>key(x.label)===key(l))?.amt:null;
  if(o.kind==='safe')return [{ref:o.row,label:o.title,amt:o.total,delta:o.delta}];
  if(o.kind==='drawers'||o.kind==='lbox'||o.kind==='lzone')return o.drawers||o.cat.rows.map(r=>({ref:r,label:r.loc,amt:r.amt,delta:o.pc?dlt(r.amt,findRow(o.pc,r.loc)?.amt):null}));
  if(o.kind==='notours')return c.notOurs.map(x=>{const m=x.label.includes('מעשר');return {label:m?'מעשרות · לשלם\nהחישוב המלא של המעשרות נמצא ב"פרטים נוספים"':x.label,amt:m?c.mAfter:x.amt,delta:dlt(m?c.mAfter:x.amt,m?p?.mAfter:prevB(x.label)),ref:m?null:x}});
  if(o.kind==='ours')return (o.grp?(D.cur.buckets||[]).filter(x=>x.group===o.grp):c.ours).map(x=>({ref:x,label:x.label,amt:x.amt,delta:dlt(x.amt,prevB(x.label))}));
  return [];
}
let OBJ=[];
function buildObjects(){layMig();
  const o=[];const b=D.cur;if(!b){OBJ=o;return}
  const c=calc(b),p=calc(D.prev);
  const put=(room,items,slots,dims)=>{let sp=0;items.forEach((it,i)=>{const sl=slots[i];const [w,d,h,type]=typeof dims==='function'?dims(it,i):dims;const g=sl?place(sl,w,d,h):{...spare(OC[room],sp++),wu:w,wv:d,h};o.push({...it,room,...g,type,short:it.short||shortName(it.title)})})};
  {const rows=(c.liq?.rows||[]).map((r,i)=>({id:'liq'+i,kind:'safe',row:r,title:r.loc,total:r.amt,delta:p&&p.liq?dlt(r.amt,findRow(p.liq,r.loc)?.amt):null,color:COLS[i%COLS.length],grp:liqGroup(r.loc)}));
   const boxOf=r=>{const bk=PREFS.lrow[key(r.loc)];return bk&&PREFS.lbox[bk]?bk:null};
   const boxes=Object.entries(PREFS.lbox).map(([bk,bx_])=>{const rs=rows.filter(x=>boxOf(x.row)===bk);
     return {id:'lb'+bk,kind:'lbox',bk,title:bx_.name,short:bx_.name,grp:ZR[bx_.zone]?bx_.zone:'inv',total:sum(rs.map(x=>x.total)),delta:rs.some(x=>x.delta==null)?null:sum(rs.map(x=>x.delta)),
       drawers:rs.map(x=>({ref:x.row,label:x.row.loc,amt:x.total,delta:x.delta}))}}).filter(x=>x.drawers.length);
   const ZD={bank:'בנקים',inv:'השקעות',cash:'מזומן',apps:'פייבוקס / ביט'},solo=x=>!!PREFS.lsolo[key(x.row.loc)];
   let li=0;for(const g of ['inv','bank','cash','apps']){let free=rows.filter(x=>x.grp===g&&!boxOf(x.row));const zd=[];
    // banks and investments: their rows are drawers of one dresser named after the zone (rows added as a separate cabinet stay cabinets)
    if(ZD[g]){const rs=free.filter(x=>!solo(x));free=free.filter(solo);if(rs.length)zd.push({id:'lz'+g,kind:'lzone',title:ZD[g],short:ZD[g],grp:g,total:sum(rs.map(x=>x.total)),delta:rs.some(x=>x.delta==null)?null:sum(rs.map(x=>x.delta)),
      drawers:rs.map(x=>({ref:x.row,label:x.row.loc,amt:x.total,delta:x.delta}))})}
    [...zd,...free,...boxes.filter(x=>x.grp===g)].forEach((it,i)=>{const dr=it.kind==='lbox'||it.kind==='lzone',geo=liqGeo(li++,dr);
     o.push({...it,room:'liquid',...geo,type:dr?'dresser':'cabinet',color:mix(ZC[g],i%2?.12:0),short:it.short||shortName(it.title)})})}}
  // in a house built by the guide every purpose has a dresser of its own
  if(bareHouse()){const gs=[...new Set((b.buckets||[]).map(x=>x.group))];gs.forEach((g,i)=>{const bs=b.buckets.filter(x=>x.group===g),t=sum(bs.map(x=>x.amt)),pt=p?sum(((D.prev&&D.prev.buckets)||[]).filter(x=>x.group===g).map(x=>x.amt)):null;
    o.push({id:'og'+i,room:'split',kind:'ours',grp:g,title:g,short:g,total:t,delta:pt==null?null:dlt(t,pt),color:COLS[i%COLS.length],u:30+(i%4)*250,v:2025-Math.floor(i/4)*260,wu:190,wv:110,h:175,f:'v',type:'dresser'})})}
  else if(!bareHouse()||(b.buckets||[]).length)o.push({id:'no',room:'split',kind:'notours',title:'כספים לא שלנו',short:'כספים לא שלנו',total:c.notOursT,delta:p&&dlt(c.notOursT,p.notOursT),color:'#d9708e',u:30,v:2025,wu:190,wv:110,h:175,f:'v',type:'dresser'});
  if(!bareHouse())o.push({id:'ours',room:'split',kind:'ours',title:'כספים שלנו',short:'כספים שלנו',total:c.oursT,delta:p&&dlt(c.oursT,p.oursT),color:'#f0cd4a',u:780,v:2025,wu:190,wv:110,h:175,f:'v',type:'dresser'});
  const lcol=[['קופת גמל','#d9708e'],['חיסכון','#e8873a'],['קופות גמל','#5fae6b'],['קופות השתלמות','#9b6b45'],['קופות פנסיה','#8a3f2c']];
  const lockObj=(cat,id,color)=>{const pc=findCat(D.prev,cat.cat);const t=catSum(cat);return {id,kind:'drawers',title:cat.cat,total:t,delta:pc?dlt(t,catSum(pc)):null,color:color||(lcol.find(([k])=>cat.cat.startsWith(k))||[0,'#8b6cc6'])[1],cat,pc}};
  const pens=x=>x.cat.startsWith('קופות פנסיה')||x.cat.includes('פנסיה')?1:0;
  const locked=c.locked.filter(x=>!isKidFund(x)).sort((a,b)=>pens(b)-pens(a));
  put('locked',locked.map((cat,i)=>lockObj(cat,'lk'+i)),
    lockSlots(locked),(it,i)=>PREFS.ctype[key(it.cat.cat)]==='cabinet'?[170,105,150,'cabinet']:[180,110,160,'dresser']);
  // the kids' funds stand like gateposts at the entrance of the kids corner
  const GP=[[KGATE[0]-150,'#e98fb0'],[KGATE[1]+30,'#6fb6e0'],[60,'#9fdc9a'],[820,'#f6d55c']];
  // in a house built by the guide the kids' funds are only in the kids' wardrobes
  if(!bareHouse())c.locked.filter(isKidFund).forEach((cat,i)=>{const g=GP[i];const base=lockObj(cat,'kg'+i,g?g[1]:COLS[i%COLS.length]);
    o.push({...base,onote:/הראל/.test(cat.cat)?'תוספת 207 ש"ח לכל אחד בכל חודש מקצבת הילדים':/חיסכון לכל ילד/.test(cat.cat)?'תוספת 116 ש"ח לכל אחד בכל חודש':'',room:'locked',gate:true,...(g?{u:2010,v:g[0]}:spare(OC.locked,i)),wu:170,wv:120,h:175,f:'v',type:'dresser',short:shortName(cat.cat)})});
  // the general (non-kids) money of the Harel kids' fund is shown as a drawer in the provident-funds dresser
  {const kf=c.locked.find(x=>isKidFund(x)&&x.cat.includes('הראל')),gr=kf&&kf.rows.find(r=>/^כללי/.test(first(r.loc)));
   const kgO=kf&&o.find(x=>x.cat===kf),gm=o.find(x=>/^lk/.test(x.id)&&x.cat&&x.cat.cat.includes('גמל')&&!x.cat.cat.includes('פנסיה'));
   if(gr&&kgO&&gm){const pk=findCat(D.prev,kf.cat),pgr=pk&&pk.rows.find(r=>/^כללי/.test(first(r.loc)));
     const rowsD=(cat,pc)=>cat.rows.map(r=>({ref:r,label:r.loc,amt:r.amt,delta:pc?dlt(r.amt,findRow(pc,r.loc)?.amt):null}));
     kgO.drawers=rowsD(kf,pk).filter(d=>d.ref!==gr);kgO.total-=gr.amt;kgO.delta=pk?dlt(kgO.total,catSum(pk)-(pgr?pgr.amt:0)):null;
     gm.drawers=[...rowsD(gm.cat,gm.pc),{ref:gr,label:'"הראל" - אסף',extra:'זו הקופה המשותפת עם כספי הילדים מקצבת הילדים',amt:gr.amt,delta:pgr?dlt(gr.amt,pgr.amt):null}];
     gm.total+=gr.amt;gm.delta=gm.pc?dlt(gm.total,catSum(gm.pc)+(pgr?pgr.amt:0)):null}}
  const kc=['#f3a7bd','#9fd0ec','#f6d55c','#c6a8e8','#9fdc9a','#f6b27a'];
  put('kids',b.kids.filter(k=>k.name.trim()).map((k,i)=>{const t=tok(k.name);const amt=kidAmt(b,k.name);const hadPrev=D.prev&&D.prev.kids.some(x=>tok(x.name)===t);
    return {id:'kid'+i,kind:'drawers',title:k.name,total:amt,delta:hadPrev?dlt(amt,kidAmt(D.prev,k.name)):null,color:kc[i%kc.length],
     drawers:kidRows(b,k.name).map(({cat,row})=>{const pc=findCat(D.prev,cat.cat);const pr=pc&&pc.rows.find(r=>first(r.loc).includes(t));return {ref:row,label:shortName(cat.cat)+(rest(row.loc)?'\n'+rest(row.loc):'')+'\n'+first(row.loc),amt:row.amt,delta:dlt(row.amt,pr?.amt)}})}}),
    [2320,2505,2690,2875].map(x=>({f:'v',at:x,wall:0})),[170,110,210,'wardrobe']);
  const H=D.history,L=H[H.length-1];
  for(const ob of o){ob.dl=drawersOf(ob,c,p);const n=ob.dl.length;if(ob.type==='cabinet'||(!n&&(ob.type==='dresser'||ob.room==='kids')))ob.roof=true;if(!n||ob.type==='cabinet')continue;
    const cols=ob.type==='dresser'&&n>4?2:1,rows=Math.ceil(n/cols),need=rows*DH+16;ob.cols=cols;ob.rows=rows;
    ob.h=ob.type==='dresser'?Math.max(100,need):Math.max(ob.h,need);
    if(ob.type==='dresser'||ob.room==='kids')ob.roof=true;
    if(cols===2){const al=ob.f==='v'?'wu':'wv';const w=Math.max(ob[al],240),dx=(w-ob[al])/2;if(ob.f==='v')ob.u-=dx;else ob.v-=dx;ob[al]=w}}
  for(const ob of o)Object.assign(ob,obMove(ob));
  for(const ob of o){const L=layOf('obj',layKey(ob));if(!L)continue;if(L.f&&L.f!==ob.f){const t=ob.wu;ob.wu=ob.wv;ob.wv=t;ob.f=L.f}ob.u=L.u;ob.v=L.v;ob.rot=L.r||0;ob.sc=L.s||1}
  o.push({id:'tv',room:'trend',kind:'tv',title:'מגמת ההון',short:'מגמת ההון',total:L?L.total:c.total,delta:L?L.delta:null,color:'#7fb4e6'});
  OBJ=o;
}
const objById=id=>OBJ.find(x=>x.id===id)||FOBJ.find(x=>x.id===id);

/* ---------- 3D house (three.js) ---------- */
const K=.01,EXT=320,INT=130;
let R3=null;  // {renderer,scene,camera,controls,root}
const MATS=new Map();
const mat=(col,extra)=>{const k=col+(extra?JSON.stringify(extra):'');if(!MATS.has(k))MATS.set(k,new THREE.MeshLambertMaterial({color:col,...(extra||{})}));return MATS.get(k)};
let EDGE_M=null,PLANK=null;
let CLICK=[],WALLS=[],LABELS=[];
function plankTex(){
  const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,256,256);
  for(let r=0;r<8;r++){g.fillStyle=`rgba(255,255,255,${.0})`;const y=r*32;g.fillStyle=r%2?'rgba(110,70,30,.05)':'rgba(255,240,220,.05)';g.fillRect(0,y,256,32);g.fillStyle='rgba(110,70,30,.28)';g.fillRect(0,y,256,2);const off=(r*97)%256;g.fillRect(off,y,2,32);g.fillRect((off+128)%256,y,2,32)}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;
}
function tag(m,id){m.userData.obj=id;CLICK.push(m);return m}
// box in plan units: corner (u,v), lifted z, sizes wu (x), wv (z), h (y)
function bx(par,u,v,z,wu,wv,h,col,o={}){
  const m=new THREE.Mesh(new THREE.BoxGeometry(wu*K,h*K,wv*K),o.mats||mat(col));
  m.position.set((u+wu/2)*K,(z+h/2)*K,(v+wv/2)*K);m.castShadow=o.cast!==false;m.receiveShadow=true;par.add(m);
  if(o.edges){const e=new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry),EDGE_M);m.add(e)}
  if(o.id)tag(m,o.id);return m;
}
function cyl(par,u,v,z,r,h,col,o={}){const m=new THREE.Mesh(new THREE.CylinderGeometry(o.r2??r*K,r*K,h*K,o.seg||18),mat(col,o.em?{emissive:o.em}:null));m.position.set(u*K,(z+h/2)*K,v*K);m.castShadow=o.cast!==false;m.receiveShadow=true;par.add(m);return m}
function ball(par,u,v,z,r,col){const m=new THREE.Mesh(new THREE.SphereGeometry(r*K,18,14),mat(col));m.position.set(u*K,z*K,v*K);m.castShadow=true;par.add(m);return m}

function floor3(par,r,col,planks=true){
  const top=planks?new THREE.MeshLambertMaterial({color:col,map:(()=>{const t=PLANK.clone();t.needsUpdate=true;t.repeat.set((r[2]-r[0])*K/4.8,(r[3]-r[1])*K/4.8);return t})()}):mat(col);
  const side=mat(mix(col,-.35));
  const m=bx(par,r[0],r[1],-46,r[2]-r[0],r[3]-r[1],46,col,{mats:[side,side,top,side,side,side],cast:false});return m;
}
// a wall along u (constant v=at) or along v (constant u=at); th<0 puts the thickness on the low side
function wall3(par,axis,at,a,b,h,doors=[],col='#f5ede0',th=-20,ext=true){
  let cur=a;const segs=[];for(const [d0,d1] of doors){segs.push([cur,d0]);cur=d1}segs.push([cur,b]);
  const side=mat(col),cap=mat('#fffaf3'),out=[];
  for(const [x0,x1] of segs){if(x1-x0<1)continue;
    const g=new THREE.BoxGeometry(axis==='u'?(x1-x0)*K:Math.abs(th)*K,h*K,axis==='u'?Math.abs(th)*K:(x1-x0)*K);g.translate(0,h*K/2,0);
    const m=new THREE.Mesh(g,[side,side,cap,side,side,side]);m.castShadow=true;m.receiveShadow=true;
    const t0=th<0?at+th:at;
    if(axis==='u')m.position.set((x0+x1)/2*K,0,(t0+Math.abs(th)/2)*K);else m.position.set((t0+Math.abs(th)/2)*K,0,(x0+x1)/2*K);
    par.add(m);const w={m,axis,ext,cx:m.position.x,cz:m.position.z,c:WCTR,s:1,attach:[]};WALLS.push(w);out.push(w);
    // skirting board
    const sk=new THREE.Mesh(new THREE.BoxGeometry(axis==='u'?(x1-x0)*K:Math.abs(th)*K+.03,.14,axis==='u'?Math.abs(th)*K+.03:(x1-x0)*K),mat('#d9c6ad'));sk.position.set(m.position.x,.07,m.position.z);par.add(sk);
  }
  return out;
}
// a rug the person can move, turn and resize (and its text), saved in PREFS.layout.rug[id]
function rugG(par,id,r,c1,c2,text,tb){const L=layOf('rug',id)||{};
  const w0=r[2]-r[0],h0=r[3]-r[1],cx=r[0]+w0/2,cv=r[1]+h0/2,s=L.s||1,ts=L.ts||1,[mu,mw]=MV(cx,cv),u=L.u??mu,v=L.v??mw;
  const g=new THREE.Group();g.position.set(u*K,0,v*K);g.rotation.y=L.r||0;g.userData.lay={t:'rug',id,u,v,text:!!text};par.add(g);
  const w=w0*s,h=h0*s;rug3(g,[-w/2,-h/2,w/2,h/2],c1,c2);
  if(text){const [tu,tv,tw,th]=tb,ox=(tu+tw/2-cx)*s,oy=(tv+th/2-cv)*s,W=tw*s*ts,H=th*s*ts;floorText(g,text[0],ox-W/2,oy-H/2,W,H,text[1])}
  return g}
// any other piece of the house: built at its usual place, then moved and turned as a whole (PREFS.layout.deco[id]={u,v,r})
// a new account (anyone but the admin) gets an empty house: no furniture, no plants, no car; only the rooms and what the person adds
// the mark is saved with the account when its house is started, so an existing house (the admin's) never changes
const bareHouse=()=>{try{return !!(PREFS&&PREFS.bare)}catch(_){return false}};
const newBare=()=>{try{return !!(FB&&MODE==='live'&&user&&!isAdminDev(user.uid))}catch(_){return false}};
const DECOR=/^(arch|bed|bench|bush|cab|car|chair|desk|lamp|p-|sand|sofa|table)/;
function decoG(par,id,cu,cv,fn){if(DECOR.test(id)&&bareHouse())return new THREE.Group();const L=layOf('deco',id)||{},[mu,mw]=MV(cu,cv),u=L.u??mu,v=L.v??mw;
  const g=new THREE.Group();g.position.set(u*K,0,v*K);g.rotation.y=L.r||0;if(L.s)g.scale.setScalar(L.s);g.userData.lay={t:'deco',id,u,v};par.add(g);
  const inner=new THREE.Group();inner.position.set(-cu*K,0,-cv*K);g.add(inner);fn(inner);return g}
const decoAt=(id,cu,cv)=>{const L=layOf('deco',id)||{},[mu,mw]=MV(cu,cv);return [L.u??mu,L.v??mw]};
// the saved places of rugs and furniture were in the old plan: once, they move with their room (the things of the income and expenses go back to their places)
function layMig(){const L=PREFS&&PREFS.layout;if(!L||L.v===2)return;let ch=false;
  for(const t of ['rug','obj','deco']){const m=L[t];if(!m)continue;for(const id of Object.keys(m)){const e=m[id];if(!e||e.u==null||e.v==null)continue;ch=true;
    if((t==='rug'&&/^(inc|exp2)$/.test(id))||(t==='deco'&&/^(f|p-f)/.test(id))||e.v<0){delete m[id];continue}
    const c=t==='obj'?60:0,[nu,nv]=mv0(e.u+c,e.v+c);e.u=nu-c;e.v=nv-c}}
  L.v=2;try{if(ch&&MODE==='live')saveMeta()}catch(_){}}
const layOf=(t,id)=>{const m=PREFS.layout&&PREFS.layout[t];return m&&m[id]};
const layKey=ob=>ob.kind==='safe'&&ob.row?'r:'+key(first(ob.row.loc)):ob.cat&&/^(lk|kg)/.test(ob.id)?'c:'+key(ob.cat.cat):/^kid/.test(ob.id)?'k:'+key(ob.title):ob.id;
function rug3(par,r,col,col2){bx(par,r[0],r[1],0,r[2]-r[0],r[3]-r[1],2,col,{cast:false});bx(par,r[0]+22,r[1]+22,0,r[2]-r[0]-44,r[3]-r[1]-44,3,col2,{cast:false});bx(par,r[0]+32,r[1]+32,0,r[2]-r[0]-64,r[3]-r[1]-64,4,col,{cast:false})}
function plant3(par,u,v,s=1){cyl(par,u,v,0,24*s,55*s,'#c98a5a',{r2:30*s*K});ball(par,u,v,95*s,42*s,'#4f9a4c');ball(par,u-20*s,v+10*s,125*s,28*s,'#6cb862');ball(par,u+18*s,v-12*s,130*s,24*s,'#5aa957')}
function lamp3(par,u,v){cyl(par,u,v,0,26,4,'#6b4a2a');cyl(par,u,v,4,4,240,'#6b4a2a');cyl(par,u,v,226,38,44,'#fff1cc',{r2:20*K,em:0x6b5a2a,cast:false})}
function armchair3(par,u,v,col='#efe4d2'){bx(par,u,v,16,120,120,50,col,{edges:true});bx(par,u,v,16,30,120,120,col,{edges:true});bx(par,u+30,v,16,90,26,85,col,{edges:true});bx(par,u+30,v+94,16,90,26,85,col,{edges:true});bx(par,u+34,v+30,66,80,60,18,'#f2c45a')}
function bush3(par,u,v,r){ball(par,u,v,r*.7,r,'#4f9a4c');ball(par,u-r*.4,v+r*.2,r*1.15,r*.62,'#6cb862')}

function floorText(par,lines,u,v,w,h,col){
  const S=Math.min(4,2048/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.round(w*S);c.height=Math.round(h*S);const g=c.getContext('2d');
  g.direction='rtl';g.textAlign='center';g.textBaseline='middle';g.fillStyle=col;
  // a line is text or [text,relative size]; each line gets height in proportion to its size
  const L=lines.map(t=>Array.isArray(t)?t:[t,1]),tot=L.reduce((a,x)=>a+x[1],0);let fs=c.height/tot*.78;
  g.font=`800 ${fs}px Rubik, Arial`;const mw=Math.max(...L.map(([t,z])=>g.measureText(t).width*z));if(mw>c.width*.94)fs*=c.width*.94/mw;
  let y=0;for(const [t,z] of L){const lh=c.height*z/tot;g.font=`800 ${fs*z}px Rubik, Arial`;g.fillText(t,c.width/2,y+lh/2);y+=lh}
  const tx=new THREE.CanvasTexture(c);tx.anisotropy=4;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w*K,h*K),new THREE.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false}));
  m.rotation.x=-Math.PI/2;m.position.set((u+w/2)*K,6*K,(v+h/2)*K);m.renderOrder=2;par.add(m);return m}
const lum=h=>{const n=parseInt(String(h).slice(1),16);return ((n>>16)*.299+(n>>8&255)*.587+(n&255)*.114)/255};
function faceText(par,text,ca,cz,w,hh,f,faceAt,ink,id){
  const S=7,cw=Math.max(8,Math.round(w*S)),ch=Math.max(8,Math.round(hh*S));const c=document.createElement('canvas');c.width=cw;c.height=ch;const g=c.getContext('2d');
  g.direction='rtl';g.textAlign='center';g.textBaseline='middle';g.fillStyle=ink;
  const F=fs=>`700 ${fs}px Rubik, Arial`;const txt=String(text||'').replace(/\s+/g,' ').trim();const words=txt.split(' ');
  const fit=(L,mx)=>{g.font=F(100);const mw=Math.max(1,...L.map(t=>g.measureText(t).width));return Math.min(mx,100*cw*.92/mw)};
  let best={L:[txt],fs:fit([txt],ch*.62)};
  for(let k=1;k<words.length;k++){const L=[words.slice(0,k).join(' '),words.slice(k).join(' ')];const fs=fit(L,ch*.42);if(fs>best.fs)best={L,fs}}
  g.font=F(best.fs);best.L.forEach((t,i)=>g.fillText(t,cw/2,ch*(i+.5)/best.L.length));
  const tx=new THREE.CanvasTexture(c);tx.minFilter=THREE.LinearFilter;tx.generateMipmaps=false;tx.anisotropy=4;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w*K,hh*K),new THREE.MeshBasicMaterial({map:tx,transparent:true}));
  if(f==='v')m.position.set(ca*K,cz*K,(faceAt+.6)*K);else{m.position.set((faceAt+.6)*K,cz*K,ca*K);m.rotation.y=Math.PI/2}
  par.add(m);if(id)tag(m,id);return m}
let MOVERS=[],OPEN=null,CARD=null,PLACE=null,GHOSTS=[],GHOST_M=null;
const PLACETXT={cab:'בחר/י מקום לארונית החדשה',dresser:'בחר/י מקום לשידה החדשה',drawer:'בחר/י שידה למגירה החדשה'};
const addTargets=()=>OBJ.filter(o=>(/^(lk|kg)/.test(o.id)&&o.type!=='cabinet')||o.kind==='notours'||o.kind==='ours'||o.kind==='lbox'||o.kind==='lzone');
function ghosts3(R){
  GHOSTS=[];if(!PLACE)return;GHOST_M=GHOST_M||new THREE.MeshBasicMaterial({color:0x2e9b4f,transparent:true,opacity:.35,depthWrite:false});
  const gh=(geo,k,txt,z0=16)=>{const m=bx(R,geo.u,geo.v,z0,geo.wu,geo.wv,geo.h,'#2e9b4f',{mats:GHOST_M,edges:true,cast:false});m.userData.ghost=k;GHOSTS.push(m);
    const el=label(txt,'ghostlbl',geo.u+geo.wu/2,geo.v+geo.wv/2,z0+geo.h+30);el.firstChild.dataset.ghost=k;el.firstChild.setAttribute('role','button');el.firstChild.tabIndex=0};
  if(PLACE.kind!=='drawer'){const cab=PLACE.kind==='cab';
    {let n=OBJ.filter(o=>o.room==='liquid').length;for(const [g,t] of ZN)gh(obMove(liqGeo(n++)),'z:'+g,'➕ '+t)}
    const fr=LKFREE.map(i=>[place(LKSLOTS[i],cab?170:180,cab?105:110,cab?150:160),'l:'+i]);if(!fr.length)fr.push([{...spare(OC.locked,0),wu:180,wv:110,h:160},'l:x']);for(const [g,k] of fr)gh(obMove(g),k,'➕ חדר הנעולים')}
  else for(const o of addTargets())gh({u:o.u-10,v:o.v-10,wu:o.wu+20,wv:o.wv+20,h:o.h+24},'drw:'+o.id,'➕ הוספת מגירה',4);
}
function setPlace(kind){
  closeAddMenu();if(OPEN)setOpen(null);if(panelObj)closePanelUI();
  const t=navTop();if(!(t&&t.t==='place'))navPush({t:'place'});
  PLACE={kind};$('placeTxt').textContent=PLACETXT[kind];$('placeBar').hidden=false;build3D();
  if(kind==='drawer')goRoom('all');else{const [t,p]=viewFor([0,1000,3200,2000],.92);flyTo(t,p)}}
function exitPlaceUI(){if(!PLACE)return;PLACE=null;$('placeBar').hidden=true;build3D()}
function cancelPlace(){const t=navTop();if(PLACE&&t&&t.t==='place')history.back();else exitPlaceUI()}
let PLACE_LAST=null;
function chooseGhost(k){const [t,v]=k.split(':');PLACE_LAST=PLACE&&PLACE.kind;exitPlaceUI();const tp=navTop();if(tp&&tp.t==='place')NAV[NAV.length-1]={t:'dlg'};
  const at=PLACE_LAST==='cab'?'liq':'lock';
  if(t==='z')openAdd({fixed:true,at,zone:v});else if(t==='l')openAdd({fixed:true,at,locked:true,slot:v==='x'?null:+v});else openAdd({fixed:true,at:'drawer',obj:v})}
function closeAddMenu(){$('addMenu').hidden=true;$('addBtn').setAttribute('aria-expanded','false')}
function roofName(o){const t=first(o.title);if(/^lk/.test(o.id))return t.replace(/^קופות גמל נוספות$/,'קופות גמל');return o.short||shortName(t)}
function roofText(par,o,f,along,depth,zTop){
  const w=along-10,hh=depth-10,S=6,cw=Math.round(w*S),ch=Math.round(hh*S);const c=document.createElement('canvas');c.width=cw;c.height=ch;const g=c.getContext('2d');
  const rr=ch*.14;g.fillStyle='#fff8ec';g.strokeStyle='#8a5a32';g.lineWidth=ch*.035;g.beginPath();g.moveTo(rr,4);g.arcTo(cw-4,4,cw-4,ch-4,rr);g.arcTo(cw-4,ch-4,4,ch-4,rr);g.arcTo(4,ch-4,4,4,rr);g.arcTo(4,4,cw-4,4,rr);g.closePath();g.fill();g.stroke();
  g.textAlign='center';g.textBaseline='middle';g.direction='rtl';
  const d=o.delta,ds=d==null?'':Math.abs(d)<1?'ללא שינוי':(d>0?'▲ ':'▼ ')+fmt(Math.abs(d)),dc=d==null||Math.abs(d)<1?'#8b7b6b':d>0?'#2e8b57':'#c0392b';
  const line=(t,wt,fs,y,col,dir)=>{g.font=`${wt} ${fs}px Rubik, Arial`;const mw=g.measureText(t).width;if(mw>cw*.88){fs*=cw*.88/mw;g.font=`${wt} ${fs}px Rubik, Arial`}g.direction=dir||'rtl';g.fillStyle=col;g.fillText(t,cw/2,y)};
  const lines=ds?[.27,.56,.82]:[.32,.68];
  line(roofName(o),700,ch*.22,ch*lines[0],'#3a2a1c');line(fmt(o.total),800,ch*.3,ch*lines[1],'#3a2a1c','ltr');if(ds)line(ds,700,ch*.15,ch*lines[2],dc,'ltr');
  const tx=new THREE.CanvasTexture(c);tx.minFilter=THREE.LinearFilter;tx.generateMipmaps=false;tx.anisotropy=4;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w*K,hh*K),new THREE.MeshBasicMaterial({map:tx,transparent:true}));
  m.position.set((o.u+o.wu/2)*K,(zTop+.6)*K,(o.v+o.wv/2)*K);if(f==='v')m.rotation.x=-Math.PI/2;else m.rotation.set(-Math.PI/2,0,Math.PI/2);
  par.add(m);tag(m,o.id);return m}
function dresser3(par,o){
  const {u,v,wu,wv,h,color,type,id}=o;const f=o.f==='v'?'v':'u';const z=16;const g=new THREE.Group();par.add(g);
  for(const [a,b] of [[u+12,v+12],[u+wu-12,v+12],[u+12,v+wv-12],[u+wu-12,v+wv-12]])tag(cyl(g,a,b,0,4,z,'#4a3322'),id);
  const along=f==='v'?wu:wv,depth=f==='v'?wv:wu,a0=f==='v'?u:v,faceAt=f==='v'?v+wv:u+wu;
  const N=f==='v'?new THREE.Vector3(0,0,1):new THREE.Vector3(1,0,0);
  const P=(pr,a,d,zz,la,ld,lz,col,opt={})=>f==='v'?bx(pr,a,faceAt+d,zz,la,ld,lz,col,{id,...opt}):bx(pr,faceAt+d,a,zz,ld,la,lz,col,{id,...opt});
  const C=(pr,a,d,zz,rr,hh,col)=>tag(f==='v'?cyl(pr,a,faceAt+d,zz,rr,hh,col,{cast:false}):cyl(pr,faceAt+d,a,zz,rr,hh,col,{cast:false}),id);
  const pt=(a,d,zz)=>f==='v'?new THREE.Vector3(a*K,zz*K,(faceAt+d)*K):new THREE.Vector3((faceAt+d)*K,zz*K,a*K);
  const knob=(pr,a,d,zz)=>tag(f==='v'?ball(pr,a,faceAt+d,zz,5,'#f3d27a'):ball(pr,faceAt+d,a,zz,5,'#f3d27a'),id);
  const face=mix(color,.2),ink=lum(face)>.6?'#3a2a1c':'#fffaf0',inner=mix(color,.6);const dl=o.dl||[];
  if(type==='cabinet'){
    // hollow cabinet with a single door
    P(g,a0,-depth,z,along,8,h,color,{edges:true});P(g,a0,-depth,z,6,depth,h,color,{edges:true});P(g,a0+along-6,-depth,z,6,depth,h,color,{edges:true});
    P(g,a0,-depth,z,along,depth,6,color,{edges:true});P(g,a0-4,-depth-4,z+h,along+8,depth+8,6,mix(color,-.18),{edges:true});
    P(g,a0+6,-depth+8,z+6,along-12,2,h-6,inner,{cast:false});P(g,a0+6,-depth+8,z+h*.52,along-12,depth-10,4,inner,{cast:false});
    for(const [x,zz,n] of [[.32,6,4],[.62,6,6],[.45,h*.52+4,3]])for(let k=0;k<n;k++)C(g,a0+along*x,-depth*.45,z+zz+k*6,13,6,'#f2c94c');
    const dg=new THREE.Group();g.add(dg);
    P(dg,a0+2,0,z+3,along-4,5,h-6,face,{edges:true});knob(dg,a0+along-22,8,z+h*.45);
    faceText(dg,first(o.title),a0+along/2,z+h*.68,along-26,46,f,faceAt+5,ink,id);
    const hinge=f==='v'?new THREE.Vector3(a0*K,0,(faceAt+5)*K):new THREE.Vector3((faceAt+5)*K,0,a0*K);
    dg.children.forEach(ch=>ch.position.sub(hinge));dg.position.copy(hinge);dg.userData.drw={id,i:0};
    if(o.roof)roofText(g,o,f,along,depth,z+h+6);
    MOVERS.push({g:dg,key:id+':0',door:true,ang:f==='v'?-1.9:1.9,k:0,goal:0,anchor:pt(a0+along/2,depth*.2,z+h+12)});
    return}
  bx(g,u,v,z,wu,wv,h,color,{edges:true,id});bx(g,u-4,v-4,z+h,wu+8,wv+8,6,mix(color,-.18),{id,edges:true});
  const panel=(a0_,a1,b0,b1)=>P(g,a0+a0_*along,0,z+b0*h,(a1-a0_)*along,3,(b1-b0)*h,face,{edges:true,cast:false});
  if(!dl.length){
    if(type==='wardrobe'){panel(.06,.48,.05,.95);panel(.52,.94,.05,.95);knob(g,a0+.44*along,6,z+.5*h);knob(g,a0+.56*along,6,z+.5*h)}
    else for(let r=0;r<3;r++){const b0=.07+r*.31;panel(.07,.93,b0,b0+.26);knob(g,a0+.5*along,6,z+(b0+.13)*h)}
    return}
  if(o.roof)roofText(g,o,f,along,depth,z+h+6);
  const cols=o.cols||1,rows=o.rows||dl.length,m=8,gp=5,cw=(along-2*m-(cols-1)*gp)/cols;
  const top=type==='dresser'?z+h-6:z+6+rows*DH;
  if(type==='wardrobe'&&h-(rows*DH+12)>60){const b0=(top+6-z)/h;panel(.06,.48,b0,.96);panel(.52,.94,b0,.96);knob(g,a0+.44*along,6,(top+z+h)/2);knob(g,a0+.56*along,6,(top+z+h)/2)}
  const td=depth*.78,maxA=Math.max(1,...dl.map(d=>Math.abs(d.amt||0)));
  dl.forEach((d,i)=>{const r=Math.floor(i/cols),ci=i%cols;const a=a0+m+(f==='v'?(cols-1-ci):ci)*(cw+gp);const zb=top-(r+1)*DH+3,fh=DH-6;
    const dg=new THREE.Group();g.add(dg);dg.userData.drw={id,i};
    P(dg,a,0,zb,cw,5,fh,face,{edges:true,cast:false});
    P(dg,a+2,-td,zb+1,cw-4,td,3,inner,{cast:false});P(dg,a+2,-td,zb+1,3,td,fh-10,inner,{cast:false});P(dg,a+cw-5,-td,zb+1,3,td,fh-10,inner,{cast:false});P(dg,a+2,-td,zb+1,cw-4,3,fh-10,inner,{cast:false});
    const nc=(d.amt||0)>0?Math.max(1,Math.min(7,Math.round((d.amt||0)/maxA*7))):0,sp=Math.min(20,(cw-20)/Math.max(1,nc));
    for(let k=0;k<nc;k++)C(dg,a+cw/2+(k-(nc-1)/2)*sp,-td/2,zb+4,8,5+(k%3)*4,'#f2c94c');
    P(dg,a+cw*.38,5,zb+3,cw*.24,3,3,'#e9c46a',{cast:false});
    faceText(dg,first(d.label),a+cw/2,zb+fh/2+3,cw-8,fh-12,f,faceAt+5,ink,id);
    MOVERS.push({g:dg,key:id+':'+i,n:N,dist:td*.88*K,k:0,goal:0,anchor:pt(a+cw/2,td*.88-td/2,zb+fh+6)});
  });
}
function applyMover(M){const k=M.k,e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;if(M.door)M.g.rotation.y=M.ang*e;else M.g.position.copy(M.n).multiplyScalar(M.dist*e)}
const fldOf=ref=>ref&&('loc' in ref?'loc':'label');
const catOf=ref=>{const b=B();return b&&b.holdings.find(h=>h.rows.includes(ref))};
const nameEd=d=>{if(!d.ref||!canEdit())return false;if(fldOf(d.ref)==='label')return true;const c=catOf(d.ref);return !!c&&!(c.kidFund&&!isLiq(c))};
const objEd=o=>canEdit()&&((!!o.cat&&/^(lk|kg)/.test(o.id))||o.kind==='lbox');
const canAdd=o=>canEdit()&&(o.kind==='safe'||o.type==='cabinet'||addTargets().some(t=>t.id===o.id));
function cardHTML(o,i){const d=o.dl[i];if(!d)return '';const ed=d.ref&&canEdit(),ne=nameEd(d),te=!!(d.ref&&canEdit());const notes=d.ref?rest(d.ref[fldOf(d.ref)]):rest(d.label);
  const ttl=o.kind==='safe'?'':`<span class="dk${objEd(o)?' ren':''}"${objEd(o)?' data-dc="renobj" role="button" tabindex="0" title="שינוי שם השידה"':''}>${esc(/^lk/.test(o.id)?roofName(o):first(o.title))}</span>`;
  return `<div class="dcard" style="--c:${esc(mix(o.color,-.15))}"><button class="dx" type="button" data-dc="close" aria-label="סגירה">✕</button>${ttl}<b class="dn${ne?' ren':''}"${ne?' data-dc="ren" role="button" tabindex="0" title="שינוי השם"':''}>${esc(first(d.label))}</b><strong class="n dam${ed?' ed':''}"${ed?' data-dc="edit" role="button" tabindex="0" title="לחיצה לשינוי הסכום"':''}>${esc(fmt(d.amt??0))}</strong>${d.delta!=null?`<div class="dd">${chip(d.delta,'מהחודש הקודם')}</div>`:''}<p class="dnote${te?' ren':''}"${te?' data-dc="note" role="button" tabindex="0" title="שינוי ההערה"':''}>${notes?esc(notes):te?'הוספת הערה':'אין הערות'}</p>${d.extra?`<p class="dextra">${esc(d.extra)}</p>`:''}${o.onote?`<p class="dextra onote">${esc(o.onote)}</p>`:''}${typeof wzEst==='function'&&wzEst(o,d)?'<p class="dextra onote">⚠️ הסכום משוער: הוא מחושב מההפקדות שבתלוש המשכורת ומצטבר מחודש לחודש. הסכום האמיתי תלוי ברווחים או בהפסדים של המסלול שהוגדר לקופה. כדאי לעדכן אותו לפי הדוח של הקופה, ואז החישוב נעצר.</p>':''}<div class="dbtns"><button class="dmore" type="button" data-dc="more">פרטים נוספים</button>${canAdd(o)?`<button class="dmore" type="button" data-dc="add">${o.type==='cabinet'?'➕ ארונית נוספת':'➕ מגירה נוספת'}</button>`:''}</div>${nameEd(d)||delObjOk(o)?`<div class="dbtns">${nameEd(d)?`<button class="dmore ddel" type="button" data-dc="del">${o.type==='cabinet'?'🗑 הסרת הארונית':'🗑 הסרת המגירה'}</button>`:''}${delObjOk(o)&&o.type!=='cabinet'?`<button class="dmore ddel" type="button" data-dc="delobj">🗑 הסרת כל השידה</button>`:''}</div>`:''}</div>`}
const delObjOk=o=>canEdit()&&((/^lk/.test(o.id)&&!!o.cat&&!isLiq(o.cat))||o.kind==='lbox');
function dropChanges(month,pred){CHANGES=CHANGES.filter(c=>!(c.month===month&&pred(c.k)))}
function afterRemove(sm,msg){recordDiff(sm,STATE.months);saveMeta();renderTodo();saveCur();rebuildAll();toast(msg);if(MODE==='demo')setSave('מצב הדגמה · השינויים לא נשמרים','warn')}
function closeCardNow(){const t=navTop();setOpen(null);if(t&&t.t==='drawer')history.back()}
function removeItem(o,i){const d=o.dl[i],ref=d&&d.ref;if(!ref)return;const b=B(),sm=snapMonths();closeCardNow();
  if(o.kind==='lbox'&&o.drawers.length<=1)delete PREFS.lbox[o.bk];
  if(fldOf(ref)==='loc'){const c=catOf(ref);if(!c)return;const fk='h|'+key(c.cat)+'|'+key(ref.loc);dropChanges(b.month,k=>k==='T|'+fk||k==='NR|'+fk.slice(2));
    c.rows.splice(c.rows.indexOf(ref),1);delete PREFS.zones[key(ref.loc)];delete PREFS.lrow[key(ref.loc)];delete PREFS.lsolo[key(ref.loc)];
    if(!c.rows.length&&!isLiq(c)){b.holdings.splice(b.holdings.indexOf(c),1);delete PREFS.slots[key(c.cat)];delete PREFS.ctype[key(c.cat)]}}
  else{const fk='b|'+key(ref.group)+'|'+key(ref.label);dropChanges(b.month,k=>k==='T|'+fk||k==='NB|'+fk.slice(2));b.buckets.splice(b.buckets.indexOf(ref),1)}
  afterRemove(sm,o.type==='cabinet'?'הארונית הוסרה':'המגירה הוסרה')}
function removeObj(o){const b=B();if(!b)return;
  if(o.kind==='lbox'){const sm=snapMonths();closeCardNow();const h=b.holdings.find(isLiq);for(const d of o.drawers){h.rows.splice(h.rows.indexOf(d.ref),1);delete PREFS.lrow[key(d.ref.loc)]}delete PREFS.lbox[o.bk];afterRemove(sm,'השידה הוסרה');return}
  const c=o.cat;if(!c)return;const sm=snapMonths();closeCardNow();const kc=key(c.cat);
  dropChanges(b.month,k=>k==='NC|'+kc||k.startsWith('NR|'+kc+'|')||k.startsWith('T|h|'+kc+'|'));
  b.holdings.splice(b.holdings.indexOf(c),1);delete PREFS.slots[kc];delete PREFS.ctype[kc];afterRemove(sm,'השידה הוסרה')}
function textEdit(el,val,multi,save){
  if(el.querySelector('input,textarea'))return;el.classList.add('editing');
  el.innerHTML=multi?'<textarea class="edin edt" rows="3" aria-label="הערה"></textarea>':'<input class="edin edt" type="text" aria-label="שם חדש">';
  const inp=el.firstChild;inp.value=val;inp.focus();inp.select();let done=false;
  const fin=ok=>{if(done)return;done=true;const v=inp.value.replace(/\r/g,'').trim();if(ok&&v!==String(val).trim()&&(multi||v))save(v);else if(OPEN)setOpen(OPEN.id,OPEN.i,true)};
  inp.addEventListener('keydown',ev=>{ev.stopPropagation();if(ev.key==='Enter'&&!(multi&&ev.shiftKey)){ev.preventDefault();fin(true)}else if(ev.key==='Escape'){ev.preventDefault();fin(false)}});
  inp.addEventListener('blur',()=>fin(true));
  ['pointerdown','pointerup','click'].forEach(t=>inp.addEventListener(t,ev=>ev.stopPropagation()));
}
function addRename(pre,month,where,from,to){
  const e=CHANGES.find(x=>x.month===month&&x.k.startsWith(pre)&&x.to===from);
  if(e){e.to=to;e.k=pre+key(to);e.id=month+'¦'+e.k;if(key(e.from)===key(to))CHANGES.splice(CHANGES.indexOf(e),1)}
  else CHANGES.push({id:month+'¦'+pre+key(to),k:pre+key(to),month,where,from,to,at:Date.now()});
  saveMeta();renderTodo()}
function afterTextEdit(){saveCur();rebuildAll();const n=CARD&&CARD.el.querySelector('.dcard');if(n){n.classList.add('saved');setTimeout(()=>n.classList.remove('saved'),1300)}if(MODE==='demo')setSave('מצב הדגמה · השינויים לא נשמרים','warn')}
function renameItem(o,i,v){const d=o.dl[i],ref=d&&d.ref;if(!ref)return;const f=fldOf(ref),old=first(ref[f]),nt=rest(ref[f]);if(!v||v===old)return;
  const b=B();let pre,ctx;if(f==='loc'){const c=catOf(ref);pre='NR|'+key(c.cat)+'|';ctx=isLiq(c)?'כספים נזילים':shortName(c.cat)}else{pre='NB|'+key(ref.group)+'|';ctx=ref.group}
  for(const m of [PREFS.zones,PREFS.lrow,PREFS.lsolo])if(m[key(old)]){m[key(v)]=m[key(old)];delete m[key(old)]}
  ref[f]=v+(nt?'\n'+nt:'');addRename(pre,b.month,'שינוי שם · '+ctx,old,v);afterTextEdit()}
function noteItem(o,i,v){const d=o.dl[i],ref=d&&d.ref;if(!ref)return;const f=fldOf(ref),old=rest(ref[f]);if(v===old)return;
  const b=B();ref[f]=first(ref[f])+(v?'\n'+v:'');
  const fk=f==='loc'?'h|'+key(catOf(ref).cat)+'|'+key(ref.loc):'b|'+key(ref.group)+'|'+key(ref.label);
  addChange('T|'+fk,b.month,'הערה · '+first(ref[f]),old||null,v||null);saveMeta();renderTodo();afterTextEdit()}
function renameObj(o,v){if(o.kind==='lbox'){if(v&&PREFS.lbox[o.bk]){PREFS.lbox[o.bk].name=v;saveMeta();afterTextEdit()}return}if(!o.cat||!v||v===o.cat.cat)return;const old=o.cat.cat;for(const m of [PREFS.slots,PREFS.ctype])if(m[key(old)]!=null){m[key(v)]=m[key(old)];delete m[key(old)]}o.cat.cat=v;addRename('NC|',B().month,'שינוי שם שידה',old,v);afterTextEdit()}
/* ---------- adding a cabinet, a dresser or a drawer ---------- */
function closeAddUI(){const el=$('addDlg');if(el){const up=!!el.querySelector('.updlg');if(up&&typeof upClear==='function'){UP=null;upClear()}el.remove();if(up&&WZ&&WZ.s==='up')setTimeout(()=>{if(WZ&&WZ.s==='up'&&!$('addDlg'))wzGo('upd')},300)}}
function closeAdd(){const t=navTop();if($('addDlg')&&t&&t.t==='dlg')history.back();else closeAddUI()}
function openAdd(pre={}){
  if(!canEdit()){toast('אי אפשר לערוך כרגע');return}
  closeAddUI();const targets=OBJ.filter(o=>(/^(lk|kg)/.test(o.id)&&o.type!=='cabinet')||o.kind==='notours'||o.kind==='ours'||o.kind==='lbox'||o.kind==='lzone');
  const nm=o=>o.kind==='ours'||o.kind==='notours'?o.title:/^lk/.test(o.id)?roofName(o):first(o.title);
  const el=document.createElement('div');el.id='addDlg';el.className='addwrap';
  const zt=pre.zone?(ZN.find(z=>z[0]===pre.zone)||[])[1]:'',po=pre.obj&&objById(pre.obj);
  const where=pre.zone?' · '+zt+' (כספים נזילים)':pre.locked?' · חדר הכספים הנעולים':'';
  const head=!pre.fixed?'הוספה':pre.at==='liq'?'ארונית חדשה'+where:pre.at==='lock'?'שידה חדשה'+where:'מגירה חדשה'+(po?' · '+nm(po):'');
  el.innerHTML=`<form class="adlg${pre.fixed?' fixed':''}" role="dialog" aria-modal="true" aria-label="${esc(head)}" novalidate><h3>${esc(head)}</h3>
   <div class="aopts">${[['liq','ארונית חדשה','בחדר הכספים הנזילים'],['lock','שידה חדשה','בחדר הכספים הנעולים'],['drawer','מגירה חדשה','בשידה קיימת']].filter(x=>x[0]!=='drawer'||targets.length).map(([v,t,sm])=>`<label><input type="radio" name="at" value="${v}"${(pre.at||'liq')===v?' checked':''}><b>${t}</b><small>${sm}</small></label>`).join('')}</div>
   <label class="af" data-f="obj"><span>באיזו שידה</span><select name="obj">${targets.map(o=>`<option value="${esc(o.id)}"${o.id===pre.obj?' selected':''}>${esc(nm(o))}</option>`).join('')}</select></label>
   <label class="af" data-f="name"><span>שם</span><input name="name" type="text" autocomplete="off"></label>
   <label class="af" data-f="drawer"><span>שם המגירה הראשונה בשידה</span><input name="drawer" type="text" autocomplete="off"></label>
   <label class="af" data-f="amt"><span>סכום</span><input name="amt" type="text" inputmode="decimal" dir="ltr" autocomplete="off" placeholder="0"></label>
   <label class="af" data-f="note"><span>הערה (לא חובה)</span><textarea name="note" rows="2"></textarea></label>
   <p class="aerr" hidden></p>
   <div class="abtn"><button type="submit" class="main">הוספה</button><button type="button" data-a="cancel">ביטול</button></div></form>`;
  document.body.appendChild(el);const f=el.querySelector('form');
  const sync=()=>{const at=f.elements.at.value;el.querySelector('[data-f=obj]').hidden=at!=='drawer';el.querySelector('[data-f=drawer]').hidden=at!=='lock';el.querySelector('[data-f=name] span').textContent=at==='liq'?'שם הארונית':at==='lock'?'שם השידה':'שם המגירה'};
  f.addEventListener('change',sync);sync();
  const t=navTop();if(!(t&&t.t==='dlg'))navPush({t:'dlg'});
  el.addEventListener('click',e=>{if(e.target===el||e.target.closest('[data-a=cancel]'))closeAdd()});
  f.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeAdd()}});
  f.addEventListener('submit',e=>{e.preventDefault();const at=f.elements.at.value,name=f.elements.name.value.trim(),drawer=f.elements.drawer.value.trim(),note=f.elements.note.value.replace(/\r/g,'').trim();
    const amt=f.elements.amt.value.trim()===''?0:num(f.elements.amt.value);const err=m=>{const p=el.querySelector('.aerr');p.textContent=m;p.hidden=false};
    if(!name)return err(at==='liq'?'צריך לכתוב שם לארונית':at==='lock'?'צריך לכתוב שם לשידה':'צריך לכתוב שם למגירה');
    if(at==='lock'&&!drawer)return err('צריך לכתוב שם למגירה הראשונה');
    if(amt==null)return err('הסכום צריך להיות מספר');
    closeAddUI();const tp=navTop();if(tp&&tp.t==='dlg')NAV[NAV.length-1]={t:'room',pose:camPose()};
    doAdd({at,obj:f.elements.obj.value,name,drawer,amt,note,zone:pre.zone,locked:!!pre.locked,slot:pre.slot})});
  setTimeout(()=>f.elements.name.focus(),50);
}
function doAdd({at,obj,name,drawer,amt,note,zone,locked,slot}){
  const b=B();if(!b)return;const sm=snapMonths(),loc=n=>n+(note?'\n'+note:''),liqH=b.holdings.find(isLiq);let ref;
  if(locked){ref={loc:loc(at==='liq'?name:drawer),amt};b.holdings.push({cat:name,kidFund:false,rows:[ref]});if(at==='liq')PREFS.ctype[key(name)]='cabinet';if(slot!=null)PREFS.slots[key(name)]=slot;saveMeta()}
  else if(at==='liq'){ref={loc:loc(name),amt};liqH.rows.push(ref);if(zone){PREFS.zones[key(name)]=zone;PREFS.lsolo[key(name)]=1;saveMeta()}}
  else if(at==='lock'){const bk=Date.now().toString(36);PREFS.lbox[bk]={name,zone:zone||'inv'};ref={loc:loc(drawer),amt};liqH.rows.push(ref);PREFS.lrow[key(drawer)]=bk;saveMeta()}
  else{const o=objById(obj);if(!o)return;if(o.kind==='lbox'){ref={loc:loc(name),amt};liqH.rows.push(ref);PREFS.lrow[key(name)]=o.bk;saveMeta()}else if(o.kind==='lzone'){ref={loc:loc(name),amt};liqH.rows.push(ref);PREFS.zones[key(name)]=o.grp;saveMeta()}
    else if(o.cat){ref={loc:loc(name),amt};o.cat.rows.push(ref)}
    else{const c=calc(b),nb=o.kind==='notours';const g=o.grp||((nb?c.notOurs:c.ours)[0]||{}).group||(nb?'כספים לא שלנו':'כספים שלנו');ref={group:g,label:loc(name),amt};let ix=-1;b.buckets.forEach((x,j)=>{if(x.group===g)ix=j});b.buckets.splice(ix<0?b.buckets.length:ix+1,0,ref)}}
  recordDiff(sm,STATE.months);saveCur();rebuildAll();
  const no=OBJ.find(o=>o.dl&&o.dl.some(d=>d.ref===ref));
  if(no){const i=no.dl.findIndex(d=>d.ref===ref);focusObj(no,true);openDrawer(no.id,i)}
  toast(at==='liq'?'הארונית נוספה':at==='lock'?'השידה נוספה':'המגירה נוספה');if(MODE==='demo')setSave('מצב הדגמה · השינויים לא נשמרים','warn')}
function setOpen(id,i,instant){
  const k=id==null?null:id+':'+i;
  for(const M of MOVERS){M.goal=M.key===k?1:0;if(instant){M.k=M.goal;applyMover(M)}}
  OPEN=k?{id,i}:null;if(CARD){CARD.el.remove();CARD=null}
  if(k){const M=MOVERS.find(x=>x.key===k),o=objById(id);if(M&&o){const el=document.createElement('div');el.className='lbl dlbl';el.innerHTML=cardHTML(o,i);$('labels').appendChild(el);CARD={el,p:M.anchor,id,i}}}
  dirty=true}
function objFront0(ob){const f=ob.f==='v';return {c:f?new THREE.Vector3((ob.u+ob.wu/2)*K,.5,(ob.v+ob.wv)*K):new THREE.Vector3((ob.u+ob.wu)*K,.5,(ob.v+ob.wv/2)*K),N:f?new THREE.Vector3(0,0,1):new THREE.Vector3(1,0,0)}}
function objFront(ob){const r=objFront0(ob);if(!ob.rot)return r;const Y=new THREE.Vector3(0,1,0),cc=new THREE.Vector3((ob.u+ob.wu/2)*K,.5,(ob.v+ob.wv/2)*K);r.c.sub(cc).applyAxisAngle(Y,ob.rot).add(cc);r.N.applyAxisAngle(Y,ob.rot);return r}
function focusObj(ob,noPush){const {c,N}=objFront(ob);
  // aim through the middle of the furniture; the orbit target stays on the floor plane (y=.5), a bit behind it
  const mid=c.clone();mid.y=(16+ob.h*.55)*K;
  let d=2.6+Math.max(ob.h*1.25,ob.f==='v'?ob.wu:ob.wv)*K*1.45;if(R3.camera.aspect<.8)d*=1.55;
  const dir=N.clone().add(new THREE.Vector3(0,ob.roof?.85:.6,0)).normalize();
  const back=(mid.y-.5)/dir.y,t=mid.clone().addScaledVector(dir,-back);t.y=.5;
  const pos=mid.clone().addScaledVector(dir,d);if(pos.distanceTo(t)<R3.controls.minDistance+.2)pos.copy(t).addScaledVector(dir,R3.controls.minDistance+.2);
  const t0=navTop();if(!noPush&&!(t0&&t0.t==='drawer'))navPush({t:'room',pose:camPose()});flyTo(t,pos,750)}
function openDrawer(id,i){const t=navTop();if(!(OPEN&&t&&t.t==='drawer'))navPush({t:'drawer'});setOpen(id,i)}
function closeDrawer(){const t=navTop();if(OPEN&&t&&t.t==='drawer')history.back();else setOpen(null)}
function activate(ob,drw){
  if(!ob.dl||!ob.dl.length){openPanel(ob);return}
  if(panelObj)closePanelUI();
  if(!drw&&ob.dl.length===1)drw={id:ob.id,i:0};
  const far=R3.camera.position.distanceTo(objFront(ob).c)>(R3.camera.aspect<.8?13:10);
  if(far||!drw)focusObj(ob);
  if(drw){if(OPEN&&OPEN.id===drw.id&&OPEN.i===drw.i&&!far)closeDrawer();else openDrawer(drw.id,drw.i)}
}
function cardEdit(st){
  if(!CARD||st.querySelector('input'))return;const o=objById(CARD.id),d=o&&o.dl[CARD.i];if(!d||!d.ref)return;
  const ref=d.ref,old=ref.amt;st.classList.add('editing');st.innerHTML=`<input class="edin" type="text" inputmode="decimal" dir="ltr" value="${old==null?'':esc(String(Math.round(old*100)/100))}" aria-label="סכום חדש">`;
  const inp=st.querySelector('input');inp.focus();inp.select();let done=false;
  const finish=save=>{if(done)return;done=true;const v=num(inp.value);
    if(save&&v!=null&&v!==old){if(ref.flow){ref.amt=v;saveFlow()}else{const sm=snapMonths();ref.amt=v;recordDiff(sm,STATE.months);saveCur()}rebuildAll();const n=CARD&&CARD.el.querySelector('.dcard');if(n){n.classList.add('saved');setTimeout(()=>n.classList.remove('saved'),1300)}if(MODE==='demo')setSave('מצב הדגמה · השינויים לא נשמרים','warn')}
    else{st.classList.remove('editing');st.textContent=fmt(old??0)}};
  inp.addEventListener('keydown',ev=>{ev.stopPropagation();if(ev.key==='Enter'){ev.preventDefault();finish(true)}else if(ev.key==='Escape'){ev.preventDefault();finish(false)}});
  inp.addEventListener('blur',()=>finish(true));
  ['pointerdown','pointerup','click'].forEach(t=>inp.addEventListener(t,ev=>ev.stopPropagation()));
}
function tvTexture(){
  const W=1280,Hh=720,c=document.createElement('canvas');c.width=W;c.height=Hh;const g=c.getContext('2d');
  g.fillStyle='#102033';g.fillRect(0,0,W,Hh);g.fillStyle='#ffffff';g.font='700 52px Rubik, Arial';g.textAlign='center';g.direction='rtl';g.fillText('הסכום במרכז הבית בכל חודש',W/2,78);
  const H=D.history.slice(-12);const n=H.length;
  if(!n){g.fillStyle='#9fb6cc';g.font='500 40px Rubik, Arial';g.fillText('כאן יופיע הגרף אחרי החודש הראשון',W/2,Hh/2);return new THREE.CanvasTexture(c)}
  const vals=H.map(x=>x.total),max=Math.max(1,...vals)*1.18,min=Math.min(0,...vals);
  const L=90,R=W-90,T=140,B=Hh-110,X=i=>n<2?(L+R)/2:R-(R-L)*i/(n-1),Y=v=>B-(B-T)*((v-min)/(max-min||1));
  g.strokeStyle='rgba(255,255,255,.14)';g.lineWidth=2;for(let k=0;k<=4;k++){const y=B-(B-T)*k/4;g.beginPath();g.moveTo(L-30,y);g.lineTo(R+30,y);g.stroke()}
  if(n>1){g.beginPath();H.forEach((x,i)=>{const px=X(i),py=Y(x.total);i?g.lineTo(px,py):g.moveTo(px,py)});g.lineTo(X(n-1),B);g.lineTo(X(0),B);g.closePath();g.fillStyle='rgba(227,169,42,.22)';g.fill();
    g.strokeStyle='#f2b630';g.lineWidth=10;g.lineJoin='round';g.beginPath();H.forEach((x,i)=>{const px=X(i),py=Y(x.total);i?g.lineTo(px,py):g.moveTo(px,py)});g.stroke()}
  const every=Math.max(1,Math.ceil(n/6));
  H.forEach((x,i)=>{const px=X(i),py=Y(x.total);g.fillStyle='#f2b630';g.beginPath();g.arc(px,py,n<2?20:13,0,7);g.fill();g.strokeStyle='#102033';g.lineWidth=4;g.stroke();
    if(i%every===0||i===n-1){g.fillStyle='#ffffff';g.font=`700 ${n<2?54:34}px Rubik, Arial`;g.fillText(fmt(x.total),px,py-(n<2?40:26));g.fillStyle='#9fb6cc';g.font='500 30px Rubik, Arial';g.fillText(String(x.month||''),px,B+52)}});
  return new THREE.CanvasTexture(c);
}

function init3D(){
  if(!window.THREE||!THREE.OrbitControls){$('stage').insertAdjacentHTML('afterbegin','<div class="fallback">לא הצלחנו לטעון את מנוע התלת־ממד. בדקו את החיבור לאינטרנט ונסו לפתוח שוב את הדף.</div>');return false}
  let renderer;try{renderer=new THREE.WebGLRenderer({antialias:true})}catch(e){$('stage').insertAdjacentHTML('afterbegin','<div class="fallback">הדפדפן הזה לא תומך בתלת־ממד (WebGL). נסו דפדפן אחר או מכשיר אחר.</div>');return false}
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  $('stage').prepend(renderer.domElement);renderer.domElement.setAttribute('aria-label','הבית בתלת־ממד');renderer.domElement.tabIndex=0;
  const scene=new THREE.Scene();scene.background=new THREE.Color('#f3ece1');
  const camera=new THREE.PerspectiveCamera(38,1,.3,500);
  scene.add(new THREE.HemisphereLight(0xfff8ee,0xb08a60,.82));
  const sun=new THREE.DirectionalLight(0xffffff,.5);sun.position.set(27,40,14);sun.target.position.set(16,0,22);scene.add(sun.target);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-42,right:42,top:42,bottom:-42,near:1,far:140});sun.shadow.bias=-.0006;scene.add(sun);
  const ground=new THREE.Mesh(new THREE.CircleGeometry(80,48),mat('#e9dfcf'));ground.rotation.x=-Math.PI/2;ground.position.set(16,-.47,22);ground.receiveShadow=true;scene.add(ground);
  EDGE_M=new THREE.LineBasicMaterial({color:0x5a3d26,transparent:true,opacity:.35});PLANK=plankTex();
  const controls=new THREE.OrbitControls(camera,renderer.domElement);
  Object.assign(controls,{enableDamping:true,dampingFactor:.09,screenSpacePanning:false,minDistance:4,maxDistance:170,maxPolarAngle:1.38,minPolarAngle:.12,rotateSpeed:.75,zoomSpeed:.9,panSpeed:.9});
  controls.touches={ONE:THREE.TOUCH.PAN,TWO:THREE.TOUCH.DOLLY_PAN};controls.mouseButtons={LEFT:THREE.MOUSE.PAN,MIDDLE:THREE.MOUSE.DOLLY,RIGHT:THREE.MOUSE.ROTATE};
  controls.target.set(15,.5,21);
  const root=new THREE.Group();scene.add(root);
  R3={renderer,scene,camera,controls,root};
  const rs=()=>{const w=$('stage').clientWidth,h=$('stage').clientHeight;renderer.setSize(w,h,false);camera.aspect=w/Math.max(1,h);camera.updateProjectionMatrix();controls.maxDistance=allDist()*1.2;dirty=true};
  new ResizeObserver(rs).observe($('stage'));rs();
  camera.position.copy(controls.target).add(new THREE.Vector3().setFromSphericalCoords(allDist(),.95,.5));controls.update();
  bindInput();requestAnimationFrame(loop);
  return true;
}
const allDist=()=>houseDist()*(R3&&R3.camera.aspect<.8?2.05:1.6);
const houseDist=()=>{const a=R3?R3.camera.aspect:1.6;return 46/Math.min(1.05,Math.max(.52,a*.82))};

function clearRoot(){
  const root=R3.root;root.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material&&!Array.isArray(o.material)&&o.material.map){o.material.map.dispose();o.material.dispose()}else if(Array.isArray(o.material))o.material.forEach(m=>{if(m.map){m.map.dispose();m.dispose()}})});
  root.clear();CLICK=[];WALLS=[];LABELS=[];MOVERS=[];GHOSTS=[];CARD=null;$('labels').innerHTML='';if(typeof WZARRP!=='undefined'&&WZARRP)setTimeout(()=>{if(WZARRP&&!WZARR.some(e=>e.isConnected))wzArrows(WZARRP)},0);
}
function label(html,cls,u,v,z,objId){const el=document.createElement('div');el.className='lbl';el.innerHTML=`<div class="${cls}"${objId?` data-obj="${esc(objId)}" role="button" tabindex="0"`:''}>${html}</div>`;$('labels').appendChild(el);LABELS.push({el,p:new THREE.Vector3(u*K,z*K,v*K),plate:(!!objId&&!/\bfsign\b/.test(cls))||/\bzone\b/.test(cls),wide:/\bfx\b/.test(cls),fs:/\bfsign\b/.test(cls)&&!/ריק/.test(cls),below:/\bfsm\b/.test(cls),arr:/\bwzarrow\b/.test(cls),obj:objId||null,on:null});return el}
function plateHTML(o){const d=o.delta,dc=d==null?'':Math.abs(d)<1?'#8b7b6b':d>0?'var(--up)':'var(--down)',ds=d==null?'':Math.abs(d)<1?'ללא שינוי':(d>0?'▲ ':'▼ ')+fmt(Math.abs(d));return `<b>${esc(o.short)}</b><strong>${esc(fmt(o.total))}</strong>${ds?`<i style="color:${dc}">${esc(ds)}</i>`:''}`}

function build3D(){
  if(!R3)return;clearRoot();const R=R3.root;if(!D.cur){FOBJ=[];FV=null;dirty=true;return}
  const c=calc(D.cur);const kidsT=kidsTotal(D.cur);
  // floors
  layMig();
  floor3(R,CELLS.liquid,'#d9a670');floor3(R,[2000,1000,4000,2000],'#d39c63');bx(R,3200,1000,0,800,1000,1,'#e7b98c',{cast:false});
  floor3(R,CELLS.hall,'#dcaa74');floor3(R,CELLS.trend,'#d9a670');floor3(R,SPLITR,'#e2b47e');
  const gm=bx(R,2500,2000,-56,1750,750,46,'#78c25f',{cast:false});gm.material=[mat('#5e9a48'),mat('#5e9a48'),mat('#78c25f'),mat('#5e9a48'),mat('#5e9a48'),mat('#5e9a48')];
  // outer walls (cut down when they stand between the camera and their room)
  const RW=(r,f)=>{WCTR=[(r[0]+r[2])/2*K,(r[1]+r[3])/2*K];const x=f();WCTR=[15,13.75];return x};
  RW(SPLITR,()=>{wall3(R,'u',1125,-1000,0,EXT,[],'#fbe6ec');wall3(R,'u',1875,-1000,0,EXT,[],'#fbe6ec',20);wall3(R,'v',-1000,1125,1875,EXT,[],'#fbe6ec')});
  const wPic=RW(CELLS.liquid,()=>{wall3(R,'v',0,1000,1125,EXT);wall3(R,'v',0,1875,2000,EXT);wall3(R,'u',2000,0,500,EXT,[],'#f5ede0',20);return wall3(R,'u',1000,0,1000,EXT)});
  const wWin=RW(CELLS.trend,()=>{wall3(R,'u',0,1000,2000,EXT);wall3(R,'v',2000,0,1000,EXT,[],'#f5ede0',20);return wall3(R,'v',1000,0,1000,EXT)});
  RW(CELLS.locked,()=>{wall3(R,'u',1000,2000,3200,EXT);wall3(R,'u',2000,2500,3200,EXT,[],'#f5ede0',20)});
  RW(CELLS.kids,()=>{wall3(R,'u',1000,3200,4000,EXT,[],'#fbe6ec');wall3(R,'v',4000,1000,2000,EXT,[],'#fbe6ec',20);wall3(R,'u',2000,3200,4000,EXT,[],'#fbe6ec',20)});
  // inner walls stay low
  wall3(R,'v',0,1125,1875,INT,[[1380,1620]],'#efe5d6',-20,false);wall3(R,'v',1000,1000,2000,INT,[[1380,1620]],'#efe5d6',-20,false);
  wall3(R,'u',1000,1000,2000,INT,[[1380,1620]],'#efe5d6',-20,false);wall3(R,'v',2000,1000,2000,INT,[[1100,1300]],'#efe5d6',20,false);
  wall3(R,'v',3200,1000,2000,110,[KG2],'#f6d6e0',-20,false);
  wall3(R,'u',2000,500,2500,INT,[[1380,1620]],'#efe5d6',20,false);
  // wall decor that hides with its wall
  if(!bareHouse()){const f=bx(R,40,1000,250,100,4,100,'#b98d5f');const p=bx(R,48,1004,258,84,2,84,'#e7c9a9');wPic[0].attach.push(f,p)}
  {const w=wWin[0];const a=bx(R,1000,90,190,4,210,160,'#b98d5f'),b=bx(R,1004,100,200,2,190,140,'#cfe8f3');w.attach.push(a,b)}
  // liquid room + split corner
  rugG(R,'liquid',[270,1270,730,1730],'#fff6dc','#c9a27a',[[['היכן נמצאים',.75],['הכספים הנזילים שלי',.75],[fmt(c.liqTotal),1.3]],'#6b4426'],[305,1315,390,370]);decoG(R,'p-liq',960,1960,g=>plant3(g,960,1960,.8));
  rugG(R,'split',[220,2200,780,2690],'#fde3ec','#d9708e',[[['חדר ייעוד הכספים',.85],['לאן הכספים מנותבים',.7],[fmt(c.notOursT+c.oursT),1.3]],'#b0456c'],[265,2250,470,390]);decoG(R,'p-s1',60,2700,g=>plant3(g,60,2700,.8));decoG(R,'p-s2',940,2700,g=>plant3(g,940,2700,.8));
  // locked room
  rugG(R,'locked',[1230,230,1960,800],'#efe2cf','#c9a27a',[[['חדר הכספים הנעולים',1],[fmt(c.lockTotal),1.5]],'#6b4426'],[1275,280,640,470]);decoG(R,'chair',1950,880,g=>armchair3(g,1890,820));decoG(R,'lamp-l',2140,120,g=>lamp3(g,2140,120));decoG(R,'cab-l',1060,920,g=>bx(g,1030,860,0,60,120,200,'#9b6b45',{edges:true}));
  rugG(R,'gate',[1960,KGATE[0]+10,2440,KGATE[1]-10],'#fde3ec','#e98fb0');
  rugG(R,'kids',[2420,250,2810,650],'#fde3ec','#e98fb0',[['פינת הילדים'],'#b0456c'],[2460,390,310,120]);
  decoG(R,'arch',2187,(KGATE[0]+KGATE[1])/2,g=>{bx(g,2174,KGATE[0]-30,0,26,30,360,'#e98fb0',{edges:true});bx(g,2174,KGATE[1],0,26,30,360,'#6fb6e0',{edges:true});bx(g,2166,KGATE[0]-40,360,42,KGATE[1]-KGATE[0]+80,26,'#f6d55c',{edges:true})});
  decoG(R,'bed',2915,470,g=>{bx(g,2840,330,0,150,280,60,'#f3a7bd',{edges:true});bx(g,2850,340,60,130,260,20,'#fffaf3');bx(g,2855,350,80,120,60,18,'#ffffff');bx(g,2850,470,80,130,130,10,'#7fb4e6')});decoG(R,'p-k',2950,840,g=>plant3(g,2950,840,.8));
  // hall
  rugG(R,'hall',[1250,1250,1750,1750],'#e9d8bf','#b98d5f',[[['מרכז הבית',1],[fmt(c.total),1.25],['סך הכל בבית',.6]],'#6b4426'],[1295,1320,410,360]);decoG(R,'bench-h',1080,1810,g=>bx(g,1040,1700,0,80,220,90,'#9b6b45',{edges:true}));decoG(R,'p-h1',1080,1660,g=>plant3(g,1080,1660,.8));decoG(R,'p-h2',1880,1080,g=>plant3(g,1880,1080,.8));
  // trend room
  {const tv=objById('tv'),d=tv&&tv.delta;rugG(R,'trend',[2420,1350,2900,1760],'#efe2cf','#c9a27a',[[['חדר המגמה',.9],['מגמת ההון',.65],[fmt(tv?tv.total:c.total),1.2],...(d!=null&&Math.round(d)?[[(d>0?'▲ ':'▼ ')+fmt(Math.abs(d))+' מהחודש הקודם',.55]]:[])],'#6b4426'],[2455,1385,410,340])}
  decoG(R,'table-t',2952,1540,g=>bx(g,2912,1450,0,80,180,45,'#9b6b45',{edges:true}));
  decoG(R,'sofa',2660,1850,g=>{bx(g,2460,1790,16,400,120,55,'#e9e2d6',{edges:true});bx(g,2460,1880,16,400,30,120,'#e9e2d6',{edges:true});bx(g,2460,1790,16,40,120,95,'#e9e2d6',{edges:true});bx(g,2820,1790,16,40,120,95,'#e9e2d6',{edges:true});bx(g,2540,1820,71,90,50,30,'#f2c45a')});
  decoG(R,'p-t',2940,1090,g=>plant3(g,2940,1090,.9));decoG(R,'lamp-t',2070,1090,g=>lamp3(g,2070,1090));decoG(R,'desk',2105,1390,g=>{bx(g,2060,1300,0,90,180,110,'#9b6b45',{edges:true});bx(g,2075,1360,110,40,60,50,'#2a2a2e')});
  decoG(R,'tv',2710,1055,g=>{bx(g,2530,1020,0,360,70,60,'#9b6b45',{edges:true,id:'tv'});bx(g,2700,1050,60,20,20,30,'#2a2a2e',{id:'tv'});
   const fr=bx(g,2420,1040,70,580,10,330,'#1b1b1f',{id:'tv'});const scr=new THREE.Mesh(new THREE.PlaneGeometry(5.5,3.09),new THREE.MeshBasicMaterial({map:tvTexture()}));scr.position.set(27.1,2.35,10.51);g.add(scr);tag(scr,'tv');void fr});
  // garden
  bx(R,3190,2120,-10,120,630,2,'#d7cfc2',{cast:false});bx(R,3150,2005,-10,200,110,20,'#bfb6a8',{edges:true});bx(R,3180,2005,10,140,55,20,'#cfc7ba',{edges:true});
  decoG(R,'sand',1320,2310,g=>{bx(g,1180,2200,-10,280,220,30,'#c98a5a',{edges:true});bx(g,1200,2220,-10,240,180,32,'#f1d79a',{cast:false});bx(g,1260,2270,22,40,40,40,'#e8607a',{edges:true});bx(g,1360,2320,22,36,36,36,'#5f9be0',{edges:true})});
  [[2250,2080,46],[2600,2090,52],[2690,2420,44],[2080,2620,40],[1100,2620,48],[1520,2660,40],[1580,2090,34]].forEach(([u,v,r],i)=>decoG(R,'bush'+i,u,v,g=>bush3(g,u,v,r)));
  decoG(R,'car',2450,2455,g=>{bx(g,2300,2380,26,300,150,78,'#d9433b',{edges:true});bx(g,2370,2392,104,160,126,56,'#a9d6ec',{edges:true});bx(g,2366,2388,160,168,134,12,'#c83a33',{edges:true});
   for(const [u,v] of [[2350,2372],[2550,2372],[2350,2538],[2550,2538]]){const w=cyl(g,u,v,0,30,16,'#2a2a2e',{seg:20});w.rotation.x=Math.PI/2;w.position.y=.3}});
  // furniture
  for(const o of OBJ)if(o.kind!=='tv'){const cu=o.u+o.wu/2,cv=o.v+o.wv/2,n0=MOVERS.length;
    const g=new THREE.Group();g.position.set(cu*K,0,cv*K);g.rotation.y=o.rot||0;if(o.sc&&o.sc!==1)g.scale.setScalar(o.sc);g.userData.lay={t:'obj',id:o.id};R.add(g);
    const inner=new THREE.Group();inner.position.set(-cu*K,0,-cv*K);g.add(inner);dresser3(inner,o);
    if(o.rot||(o.sc&&o.sc!==1)){g.updateMatrixWorld(true);for(const M of MOVERS.slice(n0))M.anchor.applyMatrix4(inner.matrixWorld)}}
  if(OPEN){const k=OPEN.id+':'+OPEN.i;if(MOVERS.some(m=>m.key===k))setOpen(OPEN.id,OPEN.i,true);else OPEN=null}
  ghosts3(R);
  if(LAY){LAYHL=null;layHilite()}
  // signs and plates
  {const L=c.liqTotal,S=c.notOursT+c.oursT,ok=Math.abs(L-S)<1;
   if(!(bareHouse()&&!L&&!S))label(`${ok?'✓ יש הלימה בין החדרים':'✗ אין הלימה בין החדרים'}<small>נזילים <span class="n">${esc(fmt(L))}</span> · ייעוד <span class="n">${esc(fmt(S))}</span>${ok?'':` · פער <span class="n">${esc(fmt(Math.abs(L-S)))}</span>`}</small>`,'sign match '+(ok?'good':'bad'),0,1250,160)}

  for(const o of OBJ)if(o.kind!=='tv'&&!o.roof)label(plateHTML(o),o.kind==='safe'?'plate safe':'plate',o.u+o.wu/2,o.v+o.wv/2,16+o.h*(o.sc||1)+26,o.id);
  buildFlow3D(R);
  dirty=true;
}

/* ---------- the income & expenses complex, behind the house: money comes in, the payments leave, the rest goes to the liquid and locked rooms ---------- */
const FX={inc:[1000,3350,2000,4700],exp:[500,2000,2500,3350],all:[500,2000,2500,4700]};
CELLS.income=FX.inc;CELLS.expense=FX.exp;Object.assign(NAMES,{income:'חצר מקורות ההכנסה',expense:'חדר פירוט ההוצאות',flow:'הכנסות והוצאות'});
let BAKDOC=null,FLOWDOC=null,SFDOC=null,FOBJ=[],FV=null,WCTR=[15,13.75];
const LOCKRX=/גמל|השתלמות|פנסי|השקע|חיסכון|חסכון/;
const HMS=['ינו','פבר','מר','אפר','מאי','יונ','יול','אוג','ספט','אוק','נוב','דצ'];
function seqLoose(s){const m=String(s||'').trim().match(/^([\u05d0-\u05ea]+)['׳]?[\s\-–]*(\d{2}|\d{4})$/);if(!m)return null;const i=HMS.findIndex(p=>m[1].startsWith(p));if(i<0)return null;let y=+m[2];if(y<100)y+=2000;return y*12+i}
// a cell of the expenses tab: one or more lines, each with an amount (the last number on the line); dates and remarks in brackets are skipped
function cellAmt(s){let t=0,any=false;for(let l of String(s??'').split('\n')){l=l.replace(/\([^)]*\)/g,' ').replace(/(\d),(\d{3})/g,'$1$2');if(/\d\s*\/\s*\d|\d+\.\d+\.\d+/.test(l))continue;const ns=l.match(/\d+(?:\.\d+)?/g);if(!ns)continue;t+=+ns[ns.length-1];any=true}return any?Math.round(t*100)/100:null}
function parseExpTab(rows){
  if(!rows||!rows.length)return [];const H=rows[0]||[];const mcols=[];H.forEach((h,i)=>{const s=seqLoose(h);if(s!=null)mcols.push([i,s])});
  const cc=H.findIndex(h=>String(h).trim()==='קטגוריה');if(cc<0||!mcols.length)return [];
  const ac=H.findIndex((h,i)=>i>cc&&/ממוצע/.test(h));const sc=ac>cc?ac+1:cc+1;
  const cats=[];let cur=null;const newCat=n=>{cur={name:n,subs:[]};cats.push(cur)};
  for(let r=1;r<rows.length;r++){const row=rows[r]||[];const cu=String(row[cc]||'').replace(/\s+/g,' ').trim(),cw=String(row[sc]||'').trim();let sub=null;
    if(cw&&cu){if(/^תשלומים על/.test(first(cw))){newCat(first(cw));sub=cu}else{newCat(cu);sub=cw}}else sub=cw||cu||null;
    if(!sub)continue;if(!cur)newCat('הוצאות');
    const m={},x={};for(const [i,s] of mcols){const a=cellAmt(row[i]);if(a){m[s]=a;const t=String(row[i]).trim();if(/\n|\(/.test(t))x[s]=t}}
    cur.subs.push({name:first(sub),note:rest(sub),m,...(Object.keys(x).length?{x}:{})})}
  return cats.filter(c=>c.subs.length)}
function parseBalTab(rows){const inc=[],exp=[];if(!rows)return {inc,exp};const hr=rows.findIndex(r=>r&&String(r[0]||'').trim()==='מהות');if(hr<0)return {inc,exp};
  for(let r=hr+1;r<rows.length;r++){const row=rows[r]||[];const a=String(row[0]||'').trim(),d=String(row[3]||'').trim();
    if(a&&!/סה.?כ/.test(a)){const v=num(row[1]);if(v!=null)inc.push({name:a,exp:v,m:{}})}
    if(/מאזן/.test(d))break;if(d&&!/סה.?כ/.test(d)){const v=num(row[4]);if(v!=null)exp.push({name:d,avg:v})}}
  return {inc,exp}}
function flowFromSheet(expRows,balRows){const cats=parseExpTab(expRows),{inc,exp}=parseBalTab(balRows);if(!cats.length&&!inc.length)return null;
  const ck=s=>key(s).replace(/^הוצאות/,'');
  // the expense lines of "מאזן כספים" are not taken: the expenses come only from "פירוט הוצאות"
  void exp;void ck;
  return {type:'flow',v:1,income:inc,cats,balTab:!!(balRows&&balRows.length)}}
function normFlow(F){if(!F)return null;F.income=Array.isArray(F.income)?F.income:[];F.cats=Array.isArray(F.cats)?F.cats:[];const U=r=>{if(r.u&&typeof r.u==='object')for(const k in r.u)if(r.u[k]!=null&&r.u[k]!=='')r.m[k]=r.u[k]};for(const i of F.income){if(!i.m||typeof i.m!=='object')i.m={};U(i)}F.cats=F.cats.filter(c=>!(!c.man&&Array.isArray(c.subs)&&c.subs.length===1&&key(c.subs[0].name)===key(c.name)&&c.subs[0].avg!=null&&!Object.keys(c.subs[0].m||{}).length&&!Object.keys(c.subs[0].u||{}).length));for(const c of F.cats){c.subs=Array.isArray(c.subs)?c.subs:[];for(const s of c.subs){if(!s.m||typeof s.m!=='object')s.m={};U(s)}}return F}
// a new copy from the sheet keeps what was set here: the 🔒 marks, actual incomes, and rows that were added by hand
function mergeFlow(nf,old){if(!old)return nf;const ok=x=>key(x.name);
  for(const c of nf.cats){const oc=old.cats.find(x=>ok(x)===ok(c));if(!oc)continue;for(const s of c.subs){const os=oc.subs.find(x=>ok(x)===ok(s));if(os&&os.lock!=null)s.lock=os.lock;if(os&&os.u)s.u={...os.u}}for(const os of oc.subs)if(os.man&&!c.subs.some(x=>ok(x)===ok(os)))c.subs.push(os)}
  for(const oc of old.cats)if(oc.man&&!nf.cats.some(x=>ok(x)===ok(oc)))nf.cats.push(oc);
  for(const i of nf.income){const oi=old.income.find(x=>ok(x)===ok(i));if(oi&&oi.m)i.m={...oi.m};if(oi&&oi.u)i.u={...oi.u}}
  if(old.learn)nf.learn=old.learn;if(old.upl)nf.upl=old.upl;if(old.rules)nf.rules=old.rules;if(old.props)nf.props=old.props;for(const k of ['pen','chk','pinv','mok','sheetUrl','utx','invk','wz','src','cmpOk','billp','mlink'])if(old[k])nf[k]=old[k];
  // the sheet no longer has the "מאזן כספים" tab: the incomes stay as they are here, and are kept and edited here from now on
  if(!nf.balTab&&!nf.income.length){nf.income=old.income.map(i=>({...i,man:true}));return nf}
  for(const oi of old.income)if(oi.man&&!nf.income.some(x=>ok(x)===ok(oi)))nf.income.push(oi);
  return nf}
function applyFlowRows(expRows,balRows,at){const nf=flowFromSheet(expRows,balRows);if(!nf)return null;normFlow(nf);mergeFlow(nf,FLOWDOC);nf.sheetAt=at;FLOWDOC=nf;saveFlow();return nf}
const flowData=()=>GDEMO?GDEMO.flow||null:MODE==='demo'?STATE.flow||null:FLOWDOC;
const saveFlow=()=>{const F=flowData();if(!F||GDEMO||MODE==='demo')return;F.at=Date.now();queueSave('flow',clone(F))};
const fmodeGet=()=>{let v=null;try{v=localStorage.getItem('mh.fmode')}catch(_){}return v&&v!=='avg'?+v:'avg'};
const fmodeSet=v=>{try{localStorage.setItem('mh.fmode',String(v))}catch(_){}};
const subLock=(c,s)=>s.lock!=null?!!s.lock:LOCKRX.test(s.name)||LOCKRX.test(c.name);
// an income from the creation guide that has taxes or deposits is kept gross: they go out as expenses in the expense room
const wzGross=x=>!!(x&&x.wz&&((+x.wz.tax||0)+(+x.wz.ni||0)+(+x.wz.pen||0)+(+x.wz.hish||0))>0);
const AVGN=36;// the monthly average is over the last 36 months
function computeFlow(){
  const F=flowData();if(!F)return null;normFlow(F);
  const set=new Set();for(const c of F.cats)for(const s of c.subs)for(const k in s.m)if(s.m[k])set.add(+k);for(const i of F.income)for(const k in i.m)if(i.m[k]!=null&&i.m[k]!=='')set.add(+k);
  const ms=[...set].sort((a,b)=>a-b);
  // the last full month: a month at the end with less than half the usual payments has not ended yet
  const tot=s=>sum(F.cats.flatMap(c=>c.subs.map(x=>+x.m[s]||0)));let L=ms.length?ms[ms.length-1]:null;
  for(let i=ms.length-1;i>=0;i--){const pv=ms.slice(Math.max(0,i-12),i).map(tot).sort((a,b)=>a-b);const med=pv.length?pv[pv.length>>1]:0;if(tot(ms[i])>=med*.5){L=ms[i];break}}
  let mode=fmodeGet();if(mode!=='avg'&&!ms.includes(mode))mode='avg';
  const nW=L==null?1:Math.max(1,Math.min(AVGN,L-ms[0]+1)),auto=s=>L==null?0:Math.round(sum(Array.from({length:nW},(_,i)=>+s.m[L-i]||0))/nW);
  const cats=F.cats.map((c,ci)=>{const subs=c.subs.map((s,si)=>{const a=auto(s),man=s.avg!=null&&s.avg!=='';return {s,ci,si,name:s.name,auto:a,v:/להתעלם/.test(c.name+' '+s.name)?0:mode==='avg'?(man?+s.avg:a):(+s.m[mode]||0),lock:subLock(c,s)}});
    const t=sum(subs.map(x=>x.v));return {c,ci,name:c.name,subs,t,lockT:sum(subs.filter(x=>x.lock).map(x=>x.v))}});
  const inc=F.income.map((x,i)=>{const has=mode!=='avg'&&x.m[mode]!=null&&x.m[mode]!=='';
    // the average of an income: all the months in which an amount was entered (up to 36 months back); with no month, the expected amount
    const q=new Date().getFullYear()*12+new Date().getMonth(),got=Object.keys(x.m||{}).map(Number).filter(k=>k<=q&&k>q-AVGN&&x.m[k]!=null&&x.m[k]!==''),av=got.length?Math.round(sum(got.map(k=>+x.m[k]))/got.length):(+x.exp||0);
    return {x,i,name:x.name,v:has?+x.m[mode]:mode==='avg'?av:(+x.exp||0),est:mode!=='avg'&&!has,nAvg:got.length}});
  const penOf=x=>Math.max(0,+((F.pen||{})[key(x.name)])||0),penT=sum(F.income.map(penOf));
  const incT=sum(inc.map(x=>x.v)),expT=sum(cats.map(c=>c.t)),depT=sum(cats.map(c=>c.lockT)),spent=expT-depT,left=incT-spent;
  // what really happened in the house that month
  const S=GDEMO||STATE,hs=mode==='avg'?(D.cur?seqOf(D.cur.month):null):mode,hb=s=>S.months.find(b=>seqOf(b.month)===s);
  const b1=hs!=null?hb(hs):null,b0=hs!=null?hb(hs-1):null;let act=null;
  if(b1&&b0){const c1=calc(b1),c0=calc(b0);act={month:b1.month,liq:c1.liqTotal-c0.liqTotal,lock:c1.lockTotal-c0.lockTotal}}
  return {F,ms,L,mode,cats,inc,incT,expT,depT,penT,penOf,gross:F.income.some(wzGross),spent,left,act,label:mode==='avg'?'ממוצע חודשי':labelOf(mode)}}
const sgn=n=>(n>0?'+':n<0?'−':'')+fmt(Math.abs(n));
const FICON=[[/הלווא/,'gov','🏦'],[/גמל|השתלמות|פנסי|השקע|חיסכון|חסכון/,'piggy','🐷'],[/מעשר|תרומ|צדק/,'charity','💝'],[/תשלומים על|דירה|נכס|משכנת/,'house','🏠'],[/רכב|דלק|מוסך|תחבור/,'car','🚗'],[/תקשורת|סלול|אינטרנט|טלפון/,'phone','📱'],[/קבוע|ארנונה|חשמל|מים|גז/,'bulb','💡'],[/קניות|סופר|מזון|מכולת/,'cart','🛒'],[/בריאות|רפוא|ביטוח/,'aid','🩺'],[/הוואי|פנאי|חופש|בילוי|מסעד/,'beach','🏖️'],[/עוסק|עסק|מס|רואה חשבון/,'case','💼'],[/ילד|גן|חינוך|חוג/,'toys','🧸']];
const FMODELS=[['cart','🛒','עגלת קניות'],['house','🏠','בית'],['bulb','💡','נורה'],['phone','📱','טלפון'],['car','🚗','מכונית'],['aid','🩺','עזרה ראשונה'],['toys','🧸','צעצועים'],['beach','🏖️','שמשייה'],['charity','💝','קופת צדקה'],['piggy','🐷','קופת חיסכון'],['case','💼','תיק עבודה'],['gov','🏛️','מבנה ממשלתי'],['shield','🛡️','מטרייה'],['gift','🎁','מתנה']];
const ficonOf=n=>{const k=PREFS&&PREFS.ficon&&PREFS.ficon[key(n)],m=k&&FMODELS.find(x=>x[0]===k);return m?[m[0],m[1]]:ficon(n)};
const fcatOf=id=>{const F=flowData();return F&&F.cats.find(c=>'fc2:'+key(c.name)===id)||null};
const ficon=n=>{for(const [rx,m,e] of FICON)if(rx.test(n))return [m,e];return ['gift','🎁']};
function giftBox(g,w,h,col,rc){bx(g,-w/2,-w/2,0,w,w,h-18,col,{edges:true});bx(g,-w/2-6,-w/2-6,h-22,w+12,w+12,22,mix(col,.12),{edges:true});
  bx(g,-w/2-7,-w*.07,0,w+14,w*.14,h+2,rc);bx(g,-w*.07,-w/2-7,0,w*.14,w+14,h+2,rc);ball(g,-w*.13,0,h+w*.07,w*.11,rc);ball(g,w*.13,0,h+w*.07,w*.11,rc)}
// an open box full of coins: the lid stands open at the back, so the money inside is seen from the front
function coinBox(g,w,h,col,rc,seed=1){const t=9,dk=mix(col,-.18),R=k=>{const x=Math.sin(seed*91.7+k*37.3)*43758.5;return x-Math.floor(x)};
  bx(g,-w/2,-w/2,0,w,w,t,dk);bx(g,-w/2,w/2-t,0,w,t,h,col,{edges:true});bx(g,-w/2,-w/2,0,w,t,h,col,{edges:true});bx(g,-w/2,-w/2+t,0,t,w-2*t,h,col,{edges:true});bx(g,w/2-t,-w/2+t,0,t,w-2*t,h,col,{edges:true});
  bx(g,-w*.08,w/2-1,0,w*.16,3,h,rc);bx(g,-w/2-1,-w*.08,0,3,w*.16,h,rc);bx(g,w/2-2,-w*.08,0,3,w*.16,h,rc);
  const lv=h*.82;bx(g,-w/2+t,-w/2+t,0,w-2*t,w-2*t,lv,'#d9a72c',{cast:false});
  const cr=Math.max(13,w*.085),n=Math.round(w*w/(cr*cr*4.2));
  for(let i=0;i<n;i++){const x=(R(i)-.5)*(w-2*t-2*cr),y=(R(i+50)-.5)*(w-2*t-2*cr);const c=cyl(g,x,y,lv+R(i+99)*14,cr,5,R(i+7)<.5?'#f6d55c':'#efc23f',{seg:18});c.rotation.set((R(i+3)-.5)*.5,0,(R(i+5)-.5)*.5)}
  for(let i=0;i<3;i++){const c=cyl(g,(R(i+200)-.5)*w*.5,(R(i+300)-.3)*w*.35,0,cr,5,'#f6d55c',{seg:18});c.rotation.x=Math.PI/2-.25;c.position.y=(lv+cr*.7)*K}
  const lid=new THREE.Group();lid.position.set(0,h*K,-w/2*K);g.add(lid);bx(lid,-w/2-5,0,0,w+10,w+6,16,mix(col,.12),{edges:true});bx(lid,-w*.08,-1,-1,w*.16,w+8,18,rc);lid.rotation.x=-1.95;
  for(let i=0;i<4;i++){const c=cyl(g,w/2+cr*1.6,(i-1.5)*cr*.4,i*6,cr,5,'#f6d55c',{seg:18});void c}}
// the income pool: sunk in the floor, a low stone rim, golden water and coins on its bottom
function coinPool(g,r,seed=1){const R=k=>{const x=Math.sin(seed*91.7+k*37.3)*43758.5;return x-Math.floor(x)};
  cyl(g,0,0,0,r+16,9,'#e9dcc4',{seg:40});cyl(g,0,0,0,r+4,10,'#cdb894',{seg:40});
  cyl(g,0,0,0,r,10.5,'#7a5a1e',{seg:40});cyl(g,0,0,0,r-10,11,'#a37a24',{seg:40});
  const cr=Math.max(11,r*.09),n=Math.round(r*r/(cr*cr*1.6));
  for(let i=0;i<n;i++){const a=R(i)*Math.PI*2,d=Math.sqrt(R(i+50))*(r-14-cr),c=cyl(g,Math.cos(a)*d,Math.sin(a)*d,11.2+R(i+99)*1.5,cr,2,R(i+7)<.5?'#f6d55c':'#e8b93a',{seg:16});c.rotation.set((R(i+3)-.5)*.2,0,(R(i+5)-.5)*.2)}
  const w=cyl(g,0,0,0,r-2,14,'#f3d36a',{seg:40});if(w.material){w.material=w.material.clone();w.material.transparent=true;w.material.opacity=.38}}
// the scales of the month: on one pan all the payments (savings and pension too), on the other what is left free. The beam leans to the heavier side
const SCB=185,SCH=300;let SCPOS=[2250,2250];
function scaleTilt(E,Lq){const l=Math.max(0,Lq),t=E+l;if(!(t>0))return 0;const r=(E-l)/t;return Math.abs(r)<.02?0:Math.sign(r)*(.12+.22*Math.abs(r))}
function balanceScale(g,E,Lq){const th=scaleTilt(E,Lq),wood='#8a5a32',gold='#d9a72c';
  cyl(g,0,0,0,80,14,mix(wood,-.15));cyl(g,0,0,14,62,10,wood);cyl(g,0,0,24,11,SCH-24,gold,{seg:14});ball(g,0,0,SCH+22,14,gold);
  const beam=new THREE.Group();beam.position.set(0,SCH*K,0);beam.rotation.z=th;g.add(beam);
  bx(beam,-SCB-10,-7,-7,2*SCB+20,14,14,gold,{edges:true});cyl(beam,0,0,-18,20,36,mix(gold,-.12)).rotation.x=Math.PI/2;
  const pan=(side,amt,col)=>{const p=new THREE.Group();p.position.set(side*SCB*K,0,0);p.rotation.z=-th;beam.add(p);
    for(const a of [0,2.09,4.19]){const c=cyl(p,Math.cos(a)*38,Math.sin(a)*38,-96,1.6,96,'#6b5a3a',{seg:6,cast:false});c.rotation.z=Math.cos(a)*.38;c.rotation.x=-Math.sin(a)*.38}
    cyl(p,0,0,-104,88,9,col);cyl(p,0,0,-97,76,3,mix(col,.25),{cast:false});
    const n=amt>0?Math.max(1,Math.min(9,Math.round(9*amt/Math.max(E,Lq,1)))):0;
    for(let i=0;i<n;i++){const c=cyl(p,(i%3-1)*30,(Math.floor(i/3)-1)*22,-94+Math.floor(i/3)*7,17,6+((i*7)%5)*4,i%2?'#f6d55c':'#efc23f',{seg:18});void c}};
  pan(-1,E,'#c85a4a');pan(1,Math.max(0,Lq),'#4f86bd');
  return th}
function wheel(g,u,v,r,col='#2a2a2e'){const w=cyl(g,u,v,0,r,14,col,{seg:16});w.rotation.x=Math.PI/2;w.position.y=r*K;return w}
function fmodel(g,kind,col){
  if(kind==='car'){bx(g,-115,-60,22,230,120,60,'#d9433b',{edges:true});bx(g,-65,-52,82,115,104,46,'#a9d6ec',{edges:true});bx(g,-69,-56,126,123,112,10,'#c83a33');for(const [a,b] of [[-72,-62],[72,-62],[-72,62],[72,62]])wheel(g,a,b,24);return 140}
  if(kind==='phone'){bx(g,-55,-14,0,110,28,210,'#2a2a2e',{edges:true});bx(g,-46,14,16,92,2,178,'#7fd0f0');bx(g,70,-30,0,90,60,30,'#f2f2f2',{edges:true});cyl(g,82,-12,30,4,60,'#555');cyl(g,148,-12,30,4,60,'#555');return 212}
  if(kind==='bulb'){cyl(g,0,0,0,26,45,'#9aa0a6');ball(g,0,0,100,58,'#ffe27a');cyl(g,95,25,0,26,70,'#ff8a3d',{r2:0});cyl(g,-95,25,0,24,34,'#5fb0e8');cyl(g,-95,25,34,24,40,'#5fb0e8',{r2:0});return 160}
  if(kind==='cart'){bx(g,-90,-55,45,180,110,80,'#c9d3dc',{edges:true});bx(g,-72,-36,125,50,40,40,'#e8607a');bx(g,-12,-30,125,45,45,55,'#f2c45a');ball(g,52,0,148,26,'#6cb862');bx(g,90,-55,95,12,110,70,'#6b6b6b');for(const [a,b] of [[-70,-50],[70,-50],[-70,50],[70,50]])wheel(g,a,b,16,'#444');return 185}
  if(kind==='aid'){bx(g,-85,-60,0,170,120,120,'#ffffff',{edges:true});bx(g,-15,-45,120,30,90,3,'#e23b3b');bx(g,-45,-15,120,90,30,3,'#e23b3b');bx(g,-13,60,26,26,2,70,'#e23b3b');bx(g,-35,60,48,70,2,26,'#e23b3b');bx(g,-30,-8,120,60,16,20,'#888');return 142}
  if(kind==='beach'){cyl(g,0,0,0,5,200,'#8a6a4a');cyl(g,0,0,165,120,55,'#ff7b6b',{r2:0,seg:8});bx(g,25,25,0,130,60,26,'#4fb3d9',{edges:true});bx(g,25,25,26,20,60,60,'#4fb3d9');ball(g,-70,40,22,22,'#f2c45a');return 222}
  if(kind==='case'){bx(g,-95,-32,0,190,64,135,'#7a4a2a',{edges:true});bx(g,-30,-10,135,60,20,26,'#4a2a16');bx(g,-62,32,0,12,2,135,'#c9a27a');bx(g,50,32,0,12,2,135,'#c9a27a');return 162}
  if(kind==='charity'){bx(g,-58,-45,0,116,90,145,'#3f6fb5',{edges:true});bx(g,-32,-6,145,64,12,2,'#1b2d4a');const c=cyl(g,0,0,152,22,5,'#f2c45a',{seg:20});c.rotation.x=Math.PI/2;c.position.y=1.72;return 175}
  if(kind==='piggy'){ball(g,0,0,72,72,'#f4a6b8');const n=cyl(g,0,70,0,24,22,'#ef8fa6');n.rotation.x=Math.PI/2;n.position.set(0,.74,.72);ball(g,-34,40,135,16,'#ef8fa6');ball(g,34,40,135,16,'#ef8fa6');for(const [a,b] of [[-35,-30],[35,-30],[-35,30],[35,30]])cyl(g,a,b,0,13,30,'#ef8fa6');bx(g,-22,-4,142,44,8,4,'#8a4256');const c=cyl(g,0,0,160,20,5,'#f2c45a',{seg:20});c.rotation.x=Math.PI/2;c.position.y=1.85;return 185}
  if(kind==='house'){bx(g,-80,-70,0,160,140,110,'#f3e3c7',{edges:true});const r=cyl(g,0,0,110,128,80,'#c0583b',{r2:0,seg:4});r.rotation.y=Math.PI/4;bx(g,-18,70,0,36,2,62,'#8a5a32');bx(g,30,70,50,30,2,30,'#cfe8f3');return 190}
  if(kind==='toys'){bx(g,-90,-40,0,80,80,80,'#e8607a',{edges:true});bx(g,5,-40,0,80,80,80,'#5f9be0',{edges:true});bx(g,-45,-40,80,80,80,80,'#f2c45a',{edges:true});ball(g,85,40,25,25,'#6cb862');return 160}
  if(kind==='gov'){bx(g,-100,-62,0,200,124,16,'#e9e2d3',{edges:true});for(const a of [-72,-24,24,72])cyl(g,a,0,16,12,100,'#f7f2e8',{seg:12});bx(g,-106,-68,116,212,136,18,'#e9e2d3',{edges:true});const r=cyl(g,0,0,134,128,46,'#d6c7a8',{r2:0,seg:4});r.rotation.y=Math.PI/4;bx(g,-36,62,30,72,4,46,'#3f6fb5');bx(g,-28,64,44,56,2,18,'#ffffff');return 180}
  if(kind==='shield'){cyl(g,0,0,0,5,200,'#6b6b6b');cyl(g,0,0,160,120,52,'#3f6fb5',{r2:0,seg:12});ball(g,-42,10,34,24,'#f2c45a');bx(g,-60,-8,0,36,36,30,'#5f9be0');ball(g,38,-6,28,19,'#f4a6b8');bx(g,24,-20,0,28,28,24,'#e8607a');ball(g,4,36,20,14,'#6cb862');return 212}
  giftBox(g,150,120,col,'#fff6dc');return 140}
function farrow(R,pts,col,w=56,head=true){for(let i=0;i<pts.length-1;i++){const [u0,v0]=pts[i],[u1,v1]=pts[i+1];bx(R,Math.min(u0,u1)-w/2,Math.min(v0,v1)-w/2,1,Math.abs(u1-u0)+w,Math.abs(v1-v0)+w,3,col,{cast:false})}
  if(!head)return;const [ua,va]=pts[pts.length-2],[ub,vb]=pts[pts.length-1];const h=new THREE.Mesh(new THREE.CylinderGeometry(w*1.45*K,w*1.45*K,4*K,3),mat(col));
  h.position.set(ub*K,3*K,vb*K);h.rotation.y=Math.atan2(ub-ua,vb-va);R.add(h)}
// an element of the complex: clickable, and movable and turnable in "arranging the house" (kept in PREFS.layout.deco)
function fplace(R,lid,cu,cv,id,build){decoG(R,lid,cu,cv,inner=>{const g=new THREE.Group();g.position.set(cu*K,0,cv*K);g.userData.obj=id;inner.add(g);build(g)});return decoAt(lid,cu,cv)}
// an amount of the complex that can be changed in place: the monthly average, or the amount of the month shown
const fref=(obj,field)=>{const V=FV,avg=!V||V.mode==='avg',md=V&&V.mode;return {flow:true,get amt(){const x=avg?obj[field]:obj.m[md];return x==null||x===''?null:+x},set amt(v){if(avg)obj[field]=v;else{obj.m[md]=v;if(obj.u)delete obj.u[md]}}}};
const fobj=(id,kind,title,total,color,x)=>{const o={id,kind,title,total,color,delta:null,...x};FOBJ.push(o);return o};
// a tree with coins on it: a trunk, a round crown that sways a little (returned as f), and coins on the crown, facing out
function coinTree(g,s,seed,col){const R=k=>{const x=Math.sin(seed*71.3+k*29.1)*43758.5;return x-Math.floor(x)};
  cyl(g,0,0,0,62*s,6,col,{cast:false});cyl(g,0,0,0,52*s,9,'#fff8ec',{cast:false});
  const th=150*s;cyl(g,0,0,0,20*s,th,'#8a5a32',{seg:10});cyl(g,0,0,0,28*s,18*s,'#7a4e2a',{r2:20*s*K,seg:10});
  const f=new THREE.Group();f.position.y=th*K;g.add(f);const r=85*s;
  for(const [u,v,z,k,c] of [[0,0,.85,1,'#4f9d4a'],[-.7,.2,.55,.7,'#5cae56'],[.7,-.2,.6,.72,'#4a944a'],[0,.6,1.25,.62,'#62b65c'],[.1,-.6,1.3,.58,'#57a852']])ball(f,u*r,v*r,z*r,k*r,c);
  const cn=5+Math.round(7*s),cr=12*s+5;
  for(let i=0;i<cn;i++){const a=(i+R(i)*.6)/cn*2*Math.PI,z=r*(.45+R(i+40)*1.05),rr=Math.sqrt(Math.max(.15,1-Math.pow((z-r*.85)/(r*1.1),2)))*r*1.02;
    const p=new THREE.Group();p.position.set(Math.cos(a)*rr*K,z*K,Math.sin(a)*rr*K);p.rotation.y=Math.PI/2-a;f.add(p);
    const c=new THREE.Mesh(new THREE.CylinderGeometry(cr*K,cr*K,4*K,18),mat(R(i+9)<.5?'#f6d55c':'#efc23f',{emissive:'#4a3600'}));c.rotation.x=Math.PI/2;c.castShadow=true;p.add(c)}
  return {f,top:th+r*1.95}}
// the trees sway and the coins fall: only while the income room is on the screen, about 30 times a second
let FANIM=null;const FRM=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function fanimStep(now,camera){const A=FANIM;if(!A||FRM)return false;if(now-(A.last||0)<33)return false;
  const see=(u,v)=>{const c=A.root.localToWorld(new THREE.Vector3(u*K,1,v*K));if(camera.position.distanceTo(c)>160)return false;c.project(camera);return c.z<1&&Math.abs(c.x)<1.6&&Math.abs(c.y)<1.6};
  if(!see(A.box[0],A.box[1])&&!see(1500,2700)&&!see(1500,3300)&&!(A.routes&&(see(2150,1200)||see(850,1500)||see(1500,1850)||see(1500,2250))))return false;A.last=now;if(A.flow)flowCoins(A.flow,now/1000);if(A.routes)routeCoins(A.routes,now/1000);
  const t=now/1000;for(const T of A.trees){T.f.rotation.z=.04*Math.sin(t*1.6+T.ph);T.f.rotation.x=.03*Math.sin(t*1.15+T.ph*1.7)}
  const P=2.4,[bu,bv]=A.box,BH=16;
  for(const d of A.drops){const tt=t+d.ph,cy=Math.floor(tt/P),k=tt-cy*P,rn=q=>{const x=Math.sin(cy*12.9+d.ph*78.2+q*4.1)*43758.5;return x-Math.floor(x)};
    const to=Math.atan2(bv-d.v,bu-d.u)+(rn(1)-.5)*1.4,r=85*d.s*.95,su=d.u+Math.cos(to)*r,sv=d.v+Math.sin(to)*r,sz=150*d.s+85*d.s*(.4+rn(2)*.5);
    const gu=su+Math.cos(to)*30,gv=sv+Math.sin(to)*30,m=d.m;
    if(k<.6){const e=k/.6;m.visible=true;m.position.set((su+(gu-su)*e)*K,(sz*(1-e*e)+2)*K,(sv+(gv-sv)*e)*K);m.rotation.set(k*14,0,k*6)}
    else if(k<.8){const e=(k-.6)/.2;m.position.set(gu*K,(2+Math.sin(e*Math.PI)*14*(1-e))*K,gv*K);m.rotation.set(0,0,0)}
    else if(k<1.5){const e=(k-.8)/.7,ee=e*e*(3-2*e),tu=bu+(rn(3)-.5)*70,tv=bv+(rn(4)-.5)*70,top=BH*.95;m.position.set((gu+(tu-gu)*ee)*K,(2+(top-2)*e+260*e*(1-e))*K,(gv+(tv-gv)*ee)*K);m.rotation.set(e*9,0,0);if(e>.97)m.visible=false}
    else m.visible=false}
  return true}
// the track the money runs on (u,v of the complex)
// the scale stands fixed in the middle, under the house; the track ends at its pan, and from it two tracks go on into the house
const SCC=[1500,2250];
// a straight track from the income box to the scale; from the scale one track goes into the hall, and there it splits: through the door of the liquid room, and through the door of the locked room
const FPATH=[[1500,3620],[1500,2340]];
// the split is right inside the hall door; both tracks go round the rug in the middle (1250-1750)
const HSPLIT=[1500,1850],FOUT={liq:[[1500,2160],HSPLIT,[1180,1850],[1180,1500],[880,1500]],lock:[[1500,2160],HSPLIT,[1820,1850],[1820,1200],[2120,1200]]};
const FPLEN=()=>{let L=0;for(let i=0;i<FPATH.length-1;i++)L+=Math.abs(FPATH[i+1][0]-FPATH[i][0])+Math.abs(FPATH[i+1][1]-FPATH[i][1]);return L};
function pathAt(d){for(let i=0;i<FPATH.length-1;i++){const [u0,v0]=FPATH[i],[u1,v1]=FPATH[i+1],l=Math.abs(u1-u0)+Math.abs(v1-v0);if(d<=l||i===FPATH.length-2){const e=Math.min(1,d/l);return [u0+(u1-u0)*e,v0+(v1-v0)*e]}d-=l}return FPATH[FPATH.length-1]}
function pathNear(u,v){let best=0,bd=1e9,acc=0;for(let i=0;i<FPATH.length-1;i++){const [u0,v0]=FPATH[i],[u1,v1]=FPATH[i+1],l=Math.abs(u1-u0)+Math.abs(v1-v0);
  const e=Math.max(0,Math.min(1,((u-u0)*(u1-u0)+(v-v0)*(v1-v0))/(l*l))),pu=u0+(u1-u0)*e,pv=v0+(v1-v0)*e,d=Math.hypot(u-pu,v-pv);if(d<bd){bd=d;best=acc+e*l}acc+=l}return best}
// one coin every 0.28 s leaves the income box; it goes to an expense with the chance of that expense's share, or on to the box of what is left
function flowCoins(F,t){const DT=.28,SP=430,JMP=.65,N=F.coins.length,hs=q=>{const x=Math.sin(q*12.9898+78.233)*43758.5453;return x-Math.floor(x)};
  for(const m of F.coins)m.visible=false;const k1=Math.floor(t/DT);
  for(let k=k1;k>k1-N;k--){const m=F.coins[((k%N)+N)%N],age=t-k*DT;if(age<0)continue;
    let r=hs(k),dst=null;for(const d of F.dests){if(r<d.p){dst=d;break}r-=d.p}
    const stop=dst?dst.at:F.len,tr=stop/SP,tb=tr+(dst&&dst.br?dst.bl/SP:0);if(age>tb+JMP)continue;m.visible=true;
    if(age<=tr){const [u,v]=pathAt(age*SP);m.position.set(u*K,(14+15)*K,v*K);const [u2,v2]=pathAt(Math.min(F.len,age*SP+5));m.rotation.set(0,Math.atan2(u2-u,v2-v),Math.PI/2)}
    else if(age<=tb){const d=(age-tr)*SP,[u,v]=polyAt(dst.br,d),[u2,v2]=polyAt(dst.br,d+5);m.position.set(u*K,(14+15)*K,v*K);m.rotation.set(0,Math.atan2(u2-u,v2-v),Math.PI/2)}
    else{const e=(age-tb)/JMP,[u0,v0]=dst&&dst.br?dst.br[dst.br.length-1]:pathAt(stop),[u1,v1]=dst?[dst.u,dst.v]:F.lbox,z1=dst?dst.top*.8:(F.lz||110),z0=29;
      m.position.set((u0+(u1-u0)*e)*K,(z0+(z1-z0)*e+220*e*(1-e))*K,(v0+(v1-v0)*e)*K);m.rotation.set(e*8,0,0);if(e>.95)m.visible=false}}}
// coins on the way from the box of what is left into the house; each way gets coins by its share
function polyAt(P,d){for(let i=0;i<P.length-1;i++){const [u0,v0]=P[i],[u1,v1]=P[i+1],l=Math.hypot(u1-u0,v1-v0);if(d<=l||i===P.length-2){const e=l?Math.min(1,d/l):1;return [u0+(u1-u0)*e,v0+(v1-v0)*e]}d-=l}return P[P.length-1]}
function routeCoins(Q,t){const DT=.34,SP=520,JMP=.75,N=Q.coins.length,hs=q=>{const x=Math.sin(q*12.9898+11.7)*43758.5453;return x-Math.floor(x)};
  for(const m of Q.coins)m.visible=false;const k1=Math.floor(t/DT);
  for(let k=k1;k>k1-N;k--){const m=Q.coins[((k%N)+N)%N],age=t-k*DT;if(age<0)continue;let r=hs(k)*Q.W,rt=Q.rts[Q.rts.length-1];for(const x of Q.rts){if(r<x.w){rt=x;break}r-=x.w}
    const tr=rt.len/SP;if(age>tr+JMP)continue;m.visible=true;
    if(age<=tr){const [u,v]=polyAt(rt.pts,age*SP);m.position.set(u*K,22*K,v*K);m.rotation.set(0,0,Math.PI/2)}
    else{const e=(age-tr)/JMP,[u0,v0]=rt.pts[rt.pts.length-1],[u1,v1,z1]=rt.to;m.position.set((u0+(u1-u0)*e)*K,(22+(z1-22)*e+1000*e*(1-e))*K,(v0+(v1-v0)*e)*K);m.rotation.set(e*8,0,0);if(e>.95)m.visible=false}}}
// the yard of the income sources: grass, a white picket fence, flower beds and bushes
function yard3(R){const [u0,v0,u1,v1]=FX.inc,W='#ffffff';
  const fence=(axis,at,a,b,gaps=[])=>{const P=(p,z,h,len)=>axis==='v'?bx(R,at-7,p,z,14,len,h,W,{cast:false}):bx(R,p,at-7,z,len,14,h,W,{cast:false});
    for(let p=a;p<=b;p+=50){if(gaps.some(([g0,g1])=>p>g0&&p<g1))continue;P(p-7,0,95,14)}
    let s=a;for(const [g0,g1] of [...gaps,[b,b]]){if(g0>s){P(s,35,12,g0-s);P(s,70,12,g0-s)}s=g1}};
  fence('v',u0,v0+20,v1,[[3580,3820]]);fence('v',u1,v0+20,v1);fence('u',v1,u0,u1);
  const FL=['#ff7aa8','#ffd23f','#ff8c42','#c77dff','#ffffff','#ff5d5d'];let k=0;
  const bed=(u,v,w,d)=>{bx(R,u,v,0,w,d,22,'#8a5a3a',{cast:false});bx(R,u-6,v-6,0,w+12,d+12,14,'#c9b89a',{cast:false});
    for(let x=u+18;x<u+w-6;x+=30)for(let y=v+18;y<v+d-6;y+=30){ball(R,x,y,34,9,'#4f9a4c');ball(R,x,y,48,11,FL[(k++)%FL.length])}};
  bed(u0+30,3880,80,300);bed(u1-110,3420,80,300);bed(u1-110,3880,80,300);bed(u0+30,4440,110,220);bed(u1-140,4440,110,220);
  for(const [u,v] of [[u0+70,3420],[u0+70,3500],[u1-70,4290],[u0+70,4290]]){ball(R,u,v,40,42,'#5aa957');ball(R,u+22,v+14,58,26,'#6cb862')}
}
function buildFlow3D(R){MVOFF=true;try{buildFlow3D0(R)}finally{MVOFF=false}}
// below the hall: the expense room, and below it the income room. All in the new plan
function buildFlow3D0(R){
  FOBJ=[];const V=FV=computeFlow();
  floor3(R,FX.inc,'#9fd67a',false);floor3(R,FX.exp,'#dfc6a2');
  WCTR=[15,26.75];wall3(R,'v',500,2000,3350,EXT,[],'#f1f6ea');wall3(R,'v',2500,2000,3350,EXT,[],'#f1f6ea',20);wall3(R,'u',3350,500,1000,EXT,[],'#f1f6ea',20);wall3(R,'u',3350,2000,2500,EXT,[],'#f1f6ea',20);
  WCTR=[15,40.25];yard3(R);
  wall3(R,'u',3350,1000,2000,INT,[[1380,1620]],'#efe5d6',20,false);
  WCTR=[15,13.75];
  const empty=!V||(!V.inc.length&&!V.cats.length),bare=bareHouse(),hasInc=!!(V&&V.inc.length),hasAmt=!!(V&&V.incT>0),WZF=(V&&V.F.wz)||{};
  rugG(R,'inc',[1150,4380,1850,4650],'#fff6dc','#e0b53a',[[['חצר מקורות ההכנסה',.9],[(V?V.label:'נכנס כל חודש')+(V&&V.gross?' · ברוטו':' · נטו'),.6],[V?fmt(V.incT):'—',1.3]],'#6b4426'],[1190,4400,620,230]);
  decoG(R,'p-f1',1070,4630,g=>plant3(g,1070,4630,.8));decoG(R,'p-f2',2430,3280,g=>plant3(g,2430,3280,.8));
  // arrows: in from outside, on to the payments, and what is left on to the two rooms of the house
  // the money track: from the income box, through the expense room, to the box of what is left
  const trk=(P,w=96)=>{for(let i=0;i<P.length-1;i++){const [u0,v0]=P[i],[u1,v1]=P[i+1],lu=Math.min(u0,u1)-w/2,lv=Math.min(v0,v1)-w/2,du=Math.abs(u1-u0)+w,dv=Math.abs(v1-v0)+w;
    bx(R,lu,lv,0,du,dv,6,'#f3e3b8',{cast:false});if(u0===u1){bx(R,lu,lv,0,10,dv,14,'#c99a3a',{cast:false});bx(R,lu+du-10,lv,0,10,dv,14,'#c99a3a',{cast:false})}else{bx(R,lu,lv,0,du,10,14,'#c99a3a',{cast:false});bx(R,lu,lv+dv-10,0,du,10,14,'#c99a3a',{cast:false})}}};
  if(!bare||hasAmt)for(let i=0;i<FPATH.length-1;i++){const [u0,v0]=FPATH[i],[u1,v1]=FPATH[i+1],w=96,lu=Math.min(u0,u1)-w/2,lv=Math.min(v0,v1)-w/2,du=Math.abs(u1-u0)+w,dv=Math.abs(v1-v0)+w;
    bx(R,lu,lv,0,du,dv,6,'#f3e3b8',{cast:false});if(u0===u1){bx(R,lu,lv,0,10,dv,14,'#c99a3a',{cast:false});bx(R,lu+du-10,lv,0,10,dv,14,'#c99a3a',{cast:false})}else{bx(R,lu,lv,0,du,10,14,'#c99a3a',{cast:false});bx(R,lu,lv+dv-10,0,du,10,14,'#c99a3a',{cast:false})}}
  const lockIn=!!(V&&V.cats.some(c=>c.c.wz==='lock'&&c.t>0))||(WZF.split&&WZF.split.inv>0),liqIn=!!(WZF.split&&WZF.split.liq>0);
  if(!bare||lockIn)trk(FOUT.lock);if(!bare||liqIn)trk(FOUT.liq);
  FANIM=null;
  if(V&&(!bare||hasInc)){const ins=V.inc,mx=Math.max(1,...ins.map(x=>x.v)),n=ins.length;
    // every source of income is a tree that grows coins; its size follows the amount. The coins fall one by one into the box in the middle
    const [bu,bv]=fplace(R,'fi-box',1500,3700,'ff',g=>coinPool(g,115,7));
    if(n)label(`<b>💰 כל ההכנסות</b><strong>${esc(fmt(V.incT))}</strong><i>${V.gross?'ברוטו: כולל מסים והפקדות':'נטו, מה שנכנס לבנק'}</i>`,'plate fx fin',bu,bv,70,'ff');
    const A={root:R,box:[bu,bv],trees:[],drops:[]};
    ins.forEach((x,i)=>{const a=Math.PI/2+(i+(n%2?0:.5))*2*Math.PI/Math.max(1,n),cu=1500+(n===1?0:330*Math.cos(a)),cv=3780+(n===1?400:330*Math.sin(a)),col=COLS[(i+2)%COLS.length];
      const sc=.4+.75*Math.sqrt(Math.max(0,x.v)/mx),id='fi:'+i;let T=null;
      const [pu,pv]=fplace(R,'fi:'+key(x.name),cu,cv,id,g=>{T=coinTree(g,sc,i+1,col)});
      A.trees.push({f:T.f,ph:i*1.7});A.drops.push({u:pu,v:pv,s:sc,ph:i*.9,m:null});
      fobj(id,'finc',x.name,x.v,col,{i,fref:fref(x.x,'exp')});label(`<b>💰 ${esc(x.name)}</b><strong>${esc(fmt(x.v))}</strong>${x.est?'<i>צפי (אין סכום בפועל)</i>':''}`,'plate fx fin',pu,pv,T.top+30,id)});
    if(n){for(const d of A.drops){const m=new THREE.Mesh(new THREE.CylinderGeometry((12*d.s+5)*K,(12*d.s+5)*K,4*K,18),mat('#f6d55c',{emissive:'#5a4200'}));m.visible=false;m.castShadow=true;R.add(m);d.m=m}FANIM=A}
    // the expenses stand on both sides of the track; the coins leave the track to them, and what is left goes on to the box before the house
    const cs=bare&&!hasAmt?[]:V.cats.filter(c=>c.c.wz!=='lock'&&!/להתעלם/.test(c.name)&&(c.t>0||(c.c.man&&c.c.subs.every(x=>!Object.keys(x.m||{}).length)))),cm=Math.max(1,...cs.map(c=>c.t)),N=cs.length,nA=Math.floor(N/2),nB=N-nA,dests=[];
    // two rows: the far one under the path, the near one between the path and the box of what is left (the rug takes its left end)
    // the expenses stand on both sides of the room: the right side and the left side of the track, in rows from the scale down to the income door
    // one row along each wall: the side wall from the scale down, then the wall of the income door, on each side of the door
    const sideAt=(n,k,left)=>{const w=n<=4?n:Math.ceil(n*.6),b=n-w,sg=left?-1:1;
      if(k<w){const sp=Math.min(260,(2960-2330)/Math.max(1,w));return {sp,u:1500+sg*800,v:2330+(k+.5)*sp,wall:true}}
      const sp=Math.min(280,620/Math.max(1,b)),q=k-w;return {sp,u:1500+sg*(870-(q+.5)*sp),v:3190,wall:false}};
    cs.forEach((c,i)=>{const left=i%2===1,k=Math.floor(i/2),P=sideAt(left?nA:nB,k,left),sp=P.sp,cu=P.u,cv=P.v,col=COLS[i%COLS.length],[kind,emo]=PREFS.ficon&&PREFS.ficon[key(c.name)]?ficonOf(c.name):c.c.wz==='tax'?['gov','🏛️']:c.c.wz==='ni'?['shield','🛡️']:ficon(c.name);
      const s=Math.min(1.05,(Math.min(sp*(N>2?1.3:1),560)-40)/270,.5+.55*Math.sqrt(Math.max(0,c.t)/cm));const id='fc:'+c.ci;
      let top=0;const [pu,pv]=fplace(R,'fc4:'+key(c.name),cu,cv,id,g=>{cyl(g,0,0,0,125*s,5,col,{cast:false});cyl(g,0,0,0,110*s,8,'#fff8ec',{cast:false});
      const inner=new THREE.Group();inner.scale.setScalar(s);inner.position.y=8*K;g.add(inner);top=fmodel(inner,kind,col)*s+8});
      // a small track from the middle track to this expense
      const r0=125*s+10,bot=pv>3050&&Math.abs(pu-1500)<900,jv=bot?3040:Math.max(2400,Math.min(3500,pv)),eu=bot?pu:pu+(pu<1500?r0:-r0),ev=bot?pv-r0:pv;
      const br=[[1500,jv],[eu,jv],[eu,ev]].filter((q,j,a)=>!j||q[0]!==a[j-1][0]||q[1]!==a[j-1][1]);
      if(!bare||hasAmt)trk(br,52);let bl=0;for(let j=0;j<br.length-1;j++)bl+=Math.abs(br[j+1][0]-br[j][0])+Math.abs(br[j+1][1]-br[j][1]);
      dests.push({u:pu,v:pv,top,t:Math.max(0,c.t),at:FPATH[0][1]-jv,br,bl});
      const pct=V.expT?Math.round(c.t/V.expT*100):0;const lk=c.lockT>0;
      fobj(id,'fcat',emo+' '+c.name,c.t,col,{ci:c.ci,kind3:kind});label(`<b>${emo} ${esc(c.name)}</b><strong>${esc(fmt(c.t))}</strong><i>${pct}% מההוצאות${lk?' · 🔒 חיסכון':''}</i>`,'plate fx'+(lk?' lockp':''),pu,pv,top+30,id)});
    const SE=V.expT,SL=V.incT-V.expT,sth=scaleTilt(SE,SL);
    const [lu,lv]=SCC;if(!bare||hasAmt){const g=new THREE.Group();g.position.set(lu*K,0,lv*K);g.userData.obj='ff';R.add(g);balanceScale(g,SE,SL)}SCPOS=[lu,lv];
    if(V.incT>0){const tot=Math.max(V.incT,V.expT),L=FPLEN(),coins=[];
      for(let i=0;i<44;i++){const m=new THREE.Mesh(new THREE.CylinderGeometry(15*K,15*K,5*K,18),mat('#f6d55c',{emissive:'#5a4200'}));m.visible=false;m.castShadow=true;R.add(m);coins.push(m)}
      FANIM=FANIM||{root:R,box:[bu,bv],trees:[],drops:[]};FANIM.flow={coins,dests:dests.map(d=>({...d,p:d.t/tot})),lbox:[lu+SCB*Math.cos(sth),lv],lz:SCH+SCB*Math.sin(sth)-90,len:L}}
    // made by the creation guide: from the box of what is left, coins go on into the house: to the dressers of the funds in the locked room, and to a box in the locked room and a box in the liquid room
    const gr=FOUT.lock,bl=FOUT.liq;
    // from the scale the coins go on: to the liquid room what is left, to the locked room the deposits
    if(!bare&&V.incT>0){const rts=[],dep=Math.max(0,V.depT||0)+V.penT,liq=Math.max(0,V.incT-V.expT);
      if(dep>0)rts.push({pts:gr,to:[2300,1200,20],w:dep});if(liq>0)rts.push({pts:bl,to:[700,1500,20],w:liq});
      if(rts.length){const coins=[];for(let i=0;i<30;i++){const m=new THREE.Mesh(new THREE.CylinderGeometry(15*K,15*K,5*K,18),mat('#f6d55c',{emissive:'#5a4200'}));m.visible=false;R.add(m);coins.push(m)}
        for(const r of rts){let L=0;for(let i=0;i<r.pts.length-1;i++)L+=Math.hypot(r.pts[i+1][0]-r.pts[i][0],r.pts[i+1][1]-r.pts[i][1]);r.len=L}
        FANIM=FANIM||{root:R,box:[bu,bv],trees:[],drops:[]};FANIM.routes={coins,rts,W:sum(rts.map(r=>r.w))}}}
    if(bare&&V.incT>0){const rts=[];
      for(const c of V.cats)if(c.c.wz==='lock')for(const x of c.subs){if(!(x.v>0))continue;const hk=/השתלמות/.test(x.name)?'השתלמות':'פנסי',o=OBJ.find(o=>o.cat&&!isLiq(o.cat)&&o.cat.cat.includes(hk));if(o)rts.push({pts:gr,to:[o.u+o.wu/2,o.v+o.wv/2,(o.h||120)+10],w:x.v})}
      const sp=WZF.split||{};
      // money for long-term investment goes straight to a dresser of the locked room, without a box of its own
      if(sp.inv>0){const o=OBJ.find(o=>o.room==='locked'&&o.cat&&!isLiq(o.cat)&&!o.cat.kidFund&&!/פנסי|השתלמות/.test(o.cat.cat))||OBJ.find(o=>o.room==='locked'&&o.cat&&!isLiq(o.cat)&&!o.cat.kidFund);if(o)rts.push({pts:gr,to:[o.u+o.wu/2,o.v+o.wv/2,(o.h||120)+10],w:sp.inv})}
      if(sp.liq>0){const [a,b]=fplace(R,'fx-liqbox2',700,1500,'ff',g=>coinBox(g,130,90,'#5b93cc','#fff6dc',19));label(`<b>💧 לשימוש מיידי</b><strong>${esc(fmt(sp.liq))}</strong>`,'plate fx',a,b,140,'ff');rts.push({pts:bl,to:[a,b,90],w:sp.liq})}
      if(rts.length){const coins=[];for(let i=0;i<30;i++){const m=new THREE.Mesh(new THREE.CylinderGeometry(15*K,15*K,5*K,18),mat('#f6d55c',{emissive:'#5a4200'}));m.visible=false;R.add(m);coins.push(m)}
        for(const r of rts){let L=0;for(let i=0;i<r.pts.length-1;i++)L+=Math.hypot(r.pts[i+1][0]-r.pts[i][0],r.pts[i+1][1]-r.pts[i][1]);r.len=L}
        FANIM.routes={coins,rts,W:sum(rts.map(r=>r.w))}}}}
  fobj('ff','fflow','לאן הולך הכסף שלנו',V?V.left:0,'#e0b53a',{});
  // the signs along the way
  if(bare&&!hasAmt){}
  else if(empty)label(SHEETAT?'💸 צריך לעדכן את קוד הסנכרון<small>לחיצה כאן להסבר</small>':'💸 עוד אין כאן הכנסות והוצאות<small>לחיצה כאן להסבר ולהוספה</small>','sign fsign',1500,2750,330,'ff');
  else{const a=V.act;
    {const SL=V.incT-V.expT,th=scaleTilt(V.expT,SL),[su,sv]=SCPOS;
      
      label(`🧾 כל ההוצאות<strong>${esc(fmt(V.expT))}</strong>${V.depT?`<i>כולל ${esc(fmt(V.depT))} חיסכון ופנסיה</i>`:''}`,'plate fx scl ex',su-SCB*Math.cos(th),sv,SCH-SCB*Math.sin(th)-20,'ff');
      label(`💧 נטו לבנק<strong>${esc(sgn(SL))}</strong>`,'plate fx scl '+(SL>=0?'ok':'bad'),su+SCB*Math.cos(th),sv,SCH+SCB*Math.sin(th)-20,'ff')}

    if(!bare||liqIn)label(`💧 לחדר הנזיל${a?`<small>בפועל ב${esc(a.month)}: <span class="n">${esc(sgn(a.liq))}</span></small>`:`<small>צפוי <span class="n">${esc(fmt(V.left-V.depT))}</span></small>`}`,'sign flw liq',800,1640,120);
    label(fsignHTML(V),'sign fsign fsm',SCPOS[0],SCPOS[1]+110,0,'ff')}
}
// payments are named taxes when all the payments of the house are taxes (a house from the creation guide, with a gross salary and no other expenses yet)
const payLab=V=>{const P=V.cats.flatMap(c=>c.subs.filter(x=>!x.lock&&x.v)),T=x=>/מס|ביטוח לאומי/.test(x.name);return P.length&&P.every(T)?'תשלומי מיסים':'תשלומים'};
function fsignHTML(V){const a=V.act,gap=a?V.left-(a.liq+a.lock):null;
  return `<span class="fm"><button type="button" data-fm="old" aria-label="חודש קודם">›</button><em>${esc(V.label)}</em><button type="button" data-fm="new" aria-label="חודש הבא">‹</button></span>
  <div class="fr"><span>💰 נכנס</span><b class="n">${esc(fmt(V.incT))}</b></div><div class="fr"><span>🧾 ${payLab(V)}</span><b class="n">${esc(sgn(-V.spent))}</b></div>${V.depT?`<div class="fr"><span>🔒 הפקדות לחיסכון</span><b class="n">${esc(sgn(-V.depT))}</b></div>`:''}<div class="fr tot"><span>💧 נטו לבנק</span><b class="n">${esc(sgn(V.left-V.depT))}</b></div>${V.penT?`<div class="fr"><span>🔒 ועוד מהמשכורות לפנסיה (לפני הנטו)</span><b class="n">${esc(fmt(V.penT))}</b></div>`:''}
  ${a?`<div class="fa">בפועל ב${esc(a.month)}: 💧 <span class="n">${esc(sgn(a.liq))}</span> · 🔒 <span class="n">${esc(sgn(a.lock))}</span>${Math.abs(gap)>=1?`<br>פער מהחישוב: <span class="n">${esc(sgn(-gap))}</span>`:''}</div>`:''}`}
function ensureFlow(){let F=flowData();if(!F){F={type:'flow',v:1,income:[],cats:[]};if(MODE==='demo')STATE.flow=F;else FLOWDOC=F}return normFlow(F)}
function fDlg(title,fields,onOk){closeAddUI();const el=document.createElement('div');el.id='addDlg';el.className='addwrap';
  el.innerHTML=`<form class="adlg fixed" role="dialog" aria-modal="true" aria-label="${esc(title)}" novalidate><h3>${esc(title)}</h3>${fields.map(f=>f.t==='sel'?`<label class="af"><span>${esc(f.label)}</span><select name="${f.n}">${f.opts.map(([v,t])=>`<option value="${esc(v)}"${String(v)===String(f.val)?' selected':''}>${esc(t)}</option>`).join('')}</select></label>`:f.t==='chk'?`<label class="chk"><input type="checkbox" name="${f.n}"${f.val?' checked':''}> ${esc(f.label)}</label>`:`<label class="af"><span>${esc(f.label)}</span><input name="${f.n}" type="text"${f.t==='n'?' inputmode="decimal" dir="ltr" placeholder="0"':''} autocomplete="off" value="${esc(f.val??'')}"></label>`).join('')}<p class="aerr" hidden></p><div class="abtn"><button type="submit" class="main">אישור</button><button type="button" data-a="cancel">ביטול</button></div></form>`;
  document.body.appendChild(el);const f=el.querySelector('form');const t=navTop();if(!(t&&t.t==='dlg'))navPush({t:'dlg'});
  el.addEventListener('click',e=>{if(e.target===el||e.target.closest('[data-a=cancel]'))closeAdd()});f.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeAdd()}});
  f.addEventListener('submit',e=>{e.preventDefault();const v={};for(const fd of fields){const x=f.elements[fd.n];v[fd.n]=fd.t==='chk'?x.checked:fd.t==='n'?(x.value.trim()===''?null:num(x.value)):fd.t==='sel'?x.value:x.value.trim()}
    for(const fd of fields)if(fd.t==='n'&&f.elements[fd.n].value.trim()!==''&&v[fd.n]==null){const p=el.querySelector('.aerr');p.textContent='הסכום צריך להיות מספר';p.hidden=false;return}
    const er=onOk(v);if(er){const p=el.querySelector('.aerr');p.textContent=er;p.hidden=false;return}closeAdd();saveFlow();rebuildAll()});
  setTimeout(()=>{const i=f.querySelector('input[type=text]');i&&i.focus()},50)}
const MOFS=()=>FV&&FV.mode!=='avg'?'סכום ב'+FV.label:'סכום חודשי ממוצע';
function flowAdd(k,ci){if(!canEdit()){toast('אי אפשר לערוך כרגע');return}const F=ensureFlow(),avg=!FV||FV.mode==='avg',md=FV&&FV.mode;
  const amtTo=(o,f,v)=>{if(v==null)return;if(avg)o[f]=v;else o.m[md]=v};
  if(k==='finc')fDlg('מקור הכנסה חדש',[{n:'name',label:'שם (למשל: משכורת, דירה מושכרת)'},{n:'amt',label:'צפי חודשי נטו (נטו: מה שנכנס בפועל לחשבון הבנק, אחרי מס, ביטוח לאומי, פנסיה וקרן השתלמות. לא ברוטו)',t:'n'}],v=>{if(!v.name)return 'צריך לכתוב שם';F.income.push({name:v.name,exp:v.amt||0,m:{},man:true});setTimeout(()=>goRoom('income'),50)});
  else if(k==='fcat')fDlg('קטגוריית הוצאה חדשה',[{n:'name',label:'שם הקטגוריה (למשל: רכב, ילדים)'},{n:'sub',label:'השורה הראשונה בקטגוריה (למשל: דלק)'},{n:'amt',label:MOFS(),t:'n'},{n:'lock',label:'🔒 זו הפקדה לחיסכון (עוברת לחדר הנעול)',t:'chk'}],v=>{if(!v.name)return 'צריך לכתוב שם לקטגוריה';const s={name:v.sub||v.name,man:true,lock:v.lock,m:{}};amtTo(s,'avg',v.amt);F.cats.push({name:v.name,man:true,subs:[s]});setTimeout(()=>goRoom('expense'),50)});
  else{if(!F.cats.length){flowAdd('fcat');return}fDlg('שורת הוצאה חדשה',[{n:'cat',label:'באיזו קטגוריה',t:'sel',opts:F.cats.map((c,i)=>[i,c.name]),val:ci??0},{n:'name',label:'שם השורה'},{n:'amt',label:MOFS(),t:'n'},{n:'lock',label:'🔒 זו הפקדה לחיסכון (עוברת לחדר הנעול)',t:'chk'}],v=>{if(!v.name)return 'צריך לכתוב שם לשורה';const s={name:v.name,man:true,lock:v.lock,m:{}};amtTo(s,'avg',v.amt);F.cats[+v.cat].subs.push(s)})}}
function flowAct(btn){if(!canEdit())return;const F=ensureFlow(),[a,w,x,y]=btn.dataset.fx.split(':'),after=()=>{saveFlow();rebuildAll()};
  if(a==='ico'){const c=F.cats[+w];if(!c)return;PREFS.ficon=PREFS.ficon||{};PREFS.ficon[key(c.name)]=x;saveMeta();rebuildAll();return}
  if(a==='lock'){const c=F.cats[+w],s=c&&c.subs[+x];if(!s)return;s.lock=!subLock(c,s);after();return}
  if(a==='add'){flowAdd('fsub',+x);return}
  const tgt=w==='inc'?F.income[+x]:w==='cat'?F.cats[+x]:F.cats[+x]&&F.cats[+x].subs[+y];if(!tgt)return;
  if(a==='pen'){F.pen=F.pen||{};const k=key(tgt.name);fDlg('מופרש לפנסיה ולהשתלמות',[{n:'amt',label:'כמה מופרש מ'+tgt.name+' כל חודש לפנסיה ולקרן השתלמות (העובד והמעסיק יחד, לפי התלוש)',t:'n',val:F.pen[k]??''}],v=>{if(v.amt==null||!(v.amt>0))delete F.pen[k];else F.pen[k]=v.amt});return}
  if(a==='ren'){fDlg('שינוי שם',[{n:'name',label:'השם החדש',val:tgt.name}],v=>{if(!v.name)return 'צריך לכתוב שם';tgt.name=v.name});return}
  if(a==='del'){if(!btn.dataset.arm){btn.dataset.arm='1';const old=btn.textContent;btn.textContent='לחיצה נוספת מוחקת';btn.classList.add('armed');setTimeout(()=>{if(btn.isConnected){delete btn.dataset.arm;btn.textContent=old;btn.classList.remove('armed')}},4000);return}
    if(w==='inc')F.income.splice(+x,1);else if(w==='cat')F.cats.splice(+x,1);else F.cats[+x].subs.splice(+y,1);if(w!=='sub')closePanel();after()}}
function flowStep(dir){const V=FV;if(!V)return;const list=['avg',...V.ms.filter(s=>V.L==null||s<=V.L+1).reverse()];let i=list.indexOf(V.mode);i=dir==='old'?Math.min(list.length-1,i+1):Math.max(0,i-1);fmodeSet(list[i]);
  build3D();renderDock();if(panelObj&&/^f/.test(panelObj.kind||'')){const o=objById(panelObj.id);if(o)openPanel(o,false)}if(edOpen)renderEditor()}
function fbars(vals,col){const mx=Math.max(1,...vals.map(x=>x[1]||0));return `<div class="fbars" style="--c:${col}">${vals.map(([s,a])=>`<div title="${esc(labelOf(s)+': '+fmt(a||0))}"><small class="n">${a?esc(short(a)):''}</small><i style="height:${Math.round((a||0)/mx*90)}px"></i><span>${esc(HM[s%12].slice(0,3)+' '+String(Math.floor(s/12)%100).padStart(2,'0'))}</span></div>`).join('')}</div>`}
const fwin=V=>{const e=V.mode==='avg'?V.L:V.mode;return e==null?[]:Array.from({length:AVGN},(_,i)=>e-AVGN+1+i)};
function flowPanel(o){const V=FV;
  if(!V||(!V.inc.length&&!V.cats.length))return (SHEETAT?`<div class="box"><b>הסנכרון מהגיליון פעיל, אבל הקוד שלו ישן ולא שולח את ההכנסות וההוצאות.</b>\nכדי לעדכן:\n1. לוחצים כאן על "העתקת הקוד".\n2. פותחים את Apps Script, מוחקים את הקוד הישן ומדביקים את החדש.\n3. שומרים, בוחרים למעלה את הפונקציה setup ולוחצים "הפעלה".\nתוך דקה הקופסאות והחפצים יופיעו במתחם.</div><div class="mbar"><button class="sbtn" type="button" data-copy="script">העתקת הקוד</button></div><div class="msg" id="copyMsg"></div>`:'')+`<div class="box">כאן רואים איך הכסף זורם בכל חודש: כמה <b>נכנס</b> (חצר מקורות ההכנסה), כמה <b>יוצא לתשלומים</b> (חדר פירוט ההוצאות), ומה <b>נשאר</b> ועובר לחדר הנזיל ולחדר הנעול.\n\nאפשר להזין את ההכנסות וההוצאות בעריכה, או לסנכרן אותן מהגיליון: הלשוניות "פירוט הוצאות" ו"מאזן כספים".</div>${canEdit()?'<div class="fxb main"><button type="button" data-upl="1">📄 העלאת קבצים: אשראי, בנק, תלושים, פנסיה</button></div>':''}${canEdit()?'<button class="tbtn main" type="button" data-fe="1">הוספת הכנסות והוצאות</button>':''}${canEdit()?flowImportForm():''}`;
  const W=fwin(V),mlab=V.mode==='avg'?'בממוצע חודשי (36 החודשים האחרונים)':'ב'+V.label;
  if(o.kind==='finc'){const x=V.inc[o.i];if(!x)return '';const ms=Object.keys(x.x.m).filter(k=>x.x.m[k]!=null&&x.x.m[k]!=='').map(Number).sort((a,b)=>b-a);
    const q=CURM(),qv=x.x.m[q],has=qv!=null&&qv!=='';
    return `<div class="box"><div class="coins">${'<i></i>'.repeat(10)}</div>${canEdit()?`<div class="minc">💵 כמה נכנס <b>החודש (${esc(labelOf(q))})</b> ${wzGross(x.x)?'ברוטו':'נטו לבנק'}:<br><b class="n ed big"${edAttr(fmref(x.x.m?x.x:(x.x.m={},x.x),q))}>${has?esc(fmt(+qv)):'לחצו להזנה ✎'}</b><br><small>הממוצע מחושב אוטומטית יחד עם החודשים הקודמים. את הפירוט שלו רואים בחדר המגמה 📈</small></div>
`:''}${wzGross(x.x)?`<small>💡 הסכום כאן הוא ברוטו. המס, הביטוח הלאומי וההפקדות לפנסיה ולהשתלמות יוצאים ממנו בחדר ההוצאות, ומה שנשאר הוא הנטו שנכנס לבנק.</small>`:''}</div><div class="box">🔒 מהברוטו מופרשים כל חודש לפנסיה ולקרן השתלמות: <b class="n">${esc(fmt(V.penOf(x.x)))}</b>\n<small>${wzGross(x.x)?'הסכום הזה הוא חלק מהברוטו, והוא לא מגיע לבנק.':'הסכום הזה הוא בנוסף לנטו: הוא יוצא מהברוטו עוד לפני שהמשכורת נכנסת לבנק.'} המטבעות שלו זורמות מהמאזניים לחדר הכספים הנעולים.</small>${canEdit()?`<div class="fxb"><button type="button" data-fx="pen:inc:${o.i}">✏️ לשנות את הסכום</button></div>`:''}</div>${canEdit()?`<div class="fxb main"><button type="button" data-fx="ren:inc:${o.i}">✏️ שינוי שם</button><button type="button" class="dang" data-fx="del:inc:${o.i}">🗑 מחיקת מקור ההכנסה</button></div>`:''}`}
  if(o.kind==='fcat'){const c=V.cats[o.ci];if(!c)return '';const tot=W.map(s=>[s,sum(c.subs.map(x=>+x.s.m[s]||0))]);
    return `<div class="box">${mlab}: <b class="n">${esc(fmt(c.t))}</b> · <span class="n">${V.expT?Math.round(c.t/V.expT*100):0}%</span> מכל ההוצאות${c.lockT?`\n🔒 מזה <span class="n">${esc(fmt(c.lockT))}</span> הפקדות לחיסכון: הכסף לא נעלם, הוא עובר לחדר הנעול.`:''}</div>${W.length?`<div class="box"><b>36 החודשים האחרונים</b>${fbars(tot,o.color)}</div>`:''}${canEdit()?`<div class="box fico"><b>🎨 סוג האלמנט בחדר ההוצאות</b><div>${FMODELS.map(([k,e,n])=>`<button type="button" data-fx="ico:${o.ci}:${k}" class="${k===o.kind3?'on':''}" title="${n}" aria-label="${n}">${e}</button>`).join('')}</div></div>`:''}<p class="edtip">לחיצה על שורה מראה את הפירוט שלה</p>`+
      c.subs.map((x,si)=>drawerHTML('fs:'+o.ci+':'+si,{label:x.name+(x.lock?' 🔒':''),amt:x.v,delta:null,ref:fref(x.s,'avg'),tray:`${canEdit()?`<div class="fxb"><button type="button" data-fx="ren:sub:${o.ci}:${si}">✏️ שינוי שם</button><button type="button" data-fx="lock:${o.ci}:${si}">${x.lock?'🔓 זו הוצאה רגילה':'🔒 זו הפקדה לחיסכון'}</button><button type="button" class="dang" data-fx="del:sub:${o.ci}:${si}">🗑 מחיקה</button></div>`:''}${W.length?fbars(W.map(s=>[s,+x.s.m[s]||0]),o.color):''}<div>ממוצע 36 חודשים: <span class="n">${esc(fmt(x.auto))}</span>${x.s.avg!=null&&x.s.avg!==''?` · ממוצע שנקבע ידנית: <span class="n">${esc(fmt(+x.s.avg))}</span>`:''}</div>${x.s.note?`<div>${esc(x.s.note)}</div>`:''}${x.lock?'<div>🔒 הפקדה לחיסכון: נספרת בחדר הנעול ולא כהוצאה</div>':''}`},c.t)).join('')+(canEdit()?`<div class="fxb main"><button type="button" data-fx="add:sub:${o.ci}">➕ שורה חדשה</button><button type="button" data-fx="ren:cat:${o.ci}">✏️ שינוי שם הקטגוריה</button><button type="button" class="dang" data-fx="del:cat:${o.ci}">🗑 מחיקת הקטגוריה</button></div>`:'')}
  const a=V.act,gap=a?V.left-(a.liq+a.lock):null;
  return `<div class="box">${mlab}</div><div class="calc"><div class="row"><span>💰 נכנס</span><span class="n up">${esc(sgn(V.incT))}</span></div><div class="row"><span>🧾 יוצא ל${payLab(V)}</span><span class="n down">${esc(sgn(-V.spent))}</span></div><div class="row tot"><span>סה״כ נכנס לבית</span><span class="n">${esc(fmt(V.left))}</span></div><div class="row"><span>🔒 כספים שעוברים לחדר הכספים הנעולים</span><span class="n">${esc(fmt(V.depT))}</span></div><div class="row"><span>💧 כספים שעוברים לחדר הכספים הנזילים</span><span class="n">${esc(V.left-V.depT<0?sgn(V.left-V.depT):fmt(V.left-V.depT))}</span></div></div>
  ${a?`<div class="calc"><div class="row"><span><b>מה קרה בפועל בבית ב${esc(a.month)}</b></span><span></span></div><div class="row"><span>💧 החדר הנזיל</span><span class="n">${esc(sgn(a.liq))}</span></div><div class="row"><span>🔒 החדר הנעול</span><span class="n">${esc(sgn(a.lock))}</span></div><div class="row tot"><span>סה״כ השינוי בבית</span><span class="n">${esc(sgn(a.liq+a.lock))}</span></div><div class="row"><span>פער בין החישוב למה שקרה בפועל</span><span class="n">${esc(sgn(-gap))}</span></div></div><div class="box">${Math.abs(gap)<1?'החישוב תואם בדיוק את השינוי בבית ✓':'הפער נוצר בדרך כלל מ: עליות וירידות בקופות ובהשקעות, הוצאות שלא נרשמו, הכנסות נוספות (למשל מענק או החזר), או הפקדות של המעסיק לפנסיה ולהשתלמות שלא עוברות דרך המשכורת.'}</div>`:`<div class="box">כדי לראות כמה באמת עבר לכל חדר, צריך בבית את החודש הזה ואת החודש שלפניו.</div>`}
  <div class="split2"><div class="comp green"><h4>הכנסות</h4>${V.inc.map(x=>`<div><span>${esc(x.name)}</span><span>${esc(fmt(x.v))}</span></div>`).join('')}<div><span>סה״כ</span><span>${esc(fmt(V.incT))}</span></div></div><div class="comp red"><h4>הוצאות</h4>${V.cats.map(c=>c.lockT&&c.lockT>=c.t-.5?c.subs.filter(x=>x.v).map(x=>`<div><span>🔒 ${esc(x.name)}</span><span>${esc(fmt(x.v))}</span></div>`).join(''):`<div><span>${esc(c.name)}${c.lockT?' 🔒':''}</span><span>${esc(fmt(c.t))}</span></div>`).join('')}<div><span>סה״כ</span><span>${esc(fmt(V.expT))}</span></div></div></div>${canEdit()?misCard(V):''}`}
// export: the "פירוט הוצאות" tab, in the same columns as the sheet, with what was uploaded here
async function exportExp(btn){const F=flowData();if(!F||!F.cats.length){toast('אין עדיין הוצאות לייצוא',3000);return}
  if(btn){btn.disabled=true}try{const X=await loadXLSX();normFlow(F);
  const set=new Set();for(const c of F.cats)for(const s of c.subs)for(const k in s.m)if(s.m[k]!=null&&s.m[k]!=='')set.add(+k);if(!set.size){toast('אין עדיין סכומים לייצוא',3000);return}
  const lo=Math.min(...set)-Math.min(...set)%12,hi=Math.max(...set)-Math.max(...set)%12+11,M=Array.from({length:hi-lo+1},(_,i)=>lo+i),CU=2+M.length,CV=CU+1,CW=CU+2;
  const H=Array(CW+1).fill('');H[1]='סוג תשלום';M.forEach((q,i)=>H[2+i]=labelOf(q));H[CU]='קטגוריה';H[CV]='ממוצע חודשי';
  const rows=[H],up=[],V=FV;
  F.cats.forEach((c,ci)=>{const pay=/^תשלומים על/.test(c.name);let firstRow=true;
    c.subs.forEach((s,si)=>{const any=Object.keys(s.m).some(k=>s.m[k]!=null&&s.m[k]!=='');if(!any&&c.subs.length===1&&key(s.name)===key(c.name)&&!c.man)return;
      const r=Array(CW+1).fill(''),nm=s.name+(s.note?'\n'+s.note:'');
      M.forEach((q,i)=>{const v=s.m[q];if(v!=null&&v!==''&&+v!==0){r[2+i]=Math.round(+v*100)/100;if(s.u&&s.u[q]!=null&&s.u[q]!=='')up.push([rows.length,2+i])}});
      if(pay){if(firstRow){r[CW]=c.name;r[CU]=nm}else r[CU]=nm}else{if(firstRow)r[CU]=c.name;r[CW]=nm}
      const vv=V&&V.cats[ci]&&V.cats[ci].subs[si],av=s.avg!=null&&s.avg!==''?+s.avg:vv?vv.auto:'';if(av)r[CV]=av;
      firstRow=false;rows.push(r)})});
  const ws=X.utils.aoa_to_sheet(rows);for(const [r,c] of up){const a=X.utils.encode_cell({r,c});if(ws[a]){ws[a].c=[{a:'הכסף שלנו',t:'הסכום הזה הגיע מקבצים שהועלו לאתר'}];ws[a].c.hidden=true}}
  ws['!cols']=H.map((h,i)=>({wch:i===CW||i===CU?26:i<2?4:11}));
  const wb=X.utils.book_new();X.utils.book_append_sheet(wb,ws,'פירוט הוצאות');wb.Workbook={Views:[{RTL:true}]};
  const d=new Date(),ds=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const bl=new Blob([X.write(wb,{type:'array',bookType:'xlsx',compression:true})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),ln=document.createElement('a');ln.href=URL.createObjectURL(bl);ln.download='expenses-'+ds+'.xlsx';document.body.appendChild(ln);ln.click();setTimeout(()=>{URL.revokeObjectURL(ln.href);ln.remove()},4000);toast(`✓ הקובץ ירד${up.length?` · ${up.length} סכומים מהקבצים שהועלו מסומנים בהערה`:''}`,5000)}
  catch(e){toast('הייצוא לא הצליח. כדאי לנסות שוב',4000)}finally{if(btn)btn.disabled=false}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-xexp]');if(b)exportExp(b)});
// write back: amounts that came from uploaded files go into the "פירוט הוצאות" tab of the original sheet, after the user approves each cell
const SPTAB='פירוט הוצאות',SPSCOPE='https://www.googleapis.com/auth/spreadsheets';let SP=null;
const colA=i=>{let t='';i++;while(i>0){const m=(i-1)%26;t=String.fromCharCode(65+m)+t;i=Math.floor((i-1)/26)}return t};
const sheetIdOf=u=>{const m=String(u||'').match(/\/d\/([a-zA-Z0-9_-]{20,})/)||String(u||'').trim().match(/^([a-zA-Z0-9_-]{30,})$/);return m?m[1]:''};
function expRowMap(rows){const H=rows[0]||[],mc={};H.forEach((h,i)=>{const q=seqLoose(h);if(q!=null&&mc[q]==null)mc[q]=i});
  const cc=H.findIndex(h=>String(h).trim()==='קטגוריה');if(cc<0)return null;const ac=H.findIndex((h,i)=>i>cc&&/ממוצע/.test(h)),sc=ac>cc?ac+1:cc+1;
  const L=[];let cat='הוצאות';for(let r=1;r<rows.length;r++){const row=rows[r]||[],cu=String(row[cc]||'').replace(/\s+/g,' ').trim(),cw=String(row[sc]||'').trim();let sub=null;
    if(cw&&cu){if(/^תשלומים על/.test(first(cw))){cat=first(cw);sub=cu}else{cat=cu;sub=cw}}else sub=cw||cu||null;if(sub)L.push({cat,sub:first(sub),r})}
  return {mc,L}}
function spClose(){const el=$('spDlg');if(el)el.remove();SP=null}
function openSheetPush(){if(!canEdit())return;spClose();const F=flowData();if(!F)return;
  const url=F.sheetUrl||localStorage.getItem('money-house:sheet')||'';SP={st:sheetIdOf(url)?'load':'url',url,cells:[],miss:[],err:''};
  const el=document.createElement('div');el.id='spDlg';el.className='addwrap';el.innerHTML=`<div class="adlg fixed" role="dialog" aria-modal="true" aria-label="עדכון הגיליון המקורי"><h3>📤 עדכון הגיליון המקורי</h3><div id="spBody"></div></div>`;document.body.appendChild(el);
  el.addEventListener('click',spClick);el.addEventListener('change',e=>{if(!SP)return;const i=e.target.dataset.spc,m=e.target.dataset.spm;if(i!=null){SP.cells[+i].on=e.target.checked;spRender()}else if(m!=null){SP.cells[+m].mode=e.target.value;SP.cells[+m].on=true;spRender()}});spRender();if(SP.st==='load')spLoad(false)}
// in the sheet screens amounts are shown in full, with agorot, and the year in full, so "נובמבר 26" is not read as part of the amount
const fmtA=n=>(n<0?'-':'')+'₪'+Math.abs(+n||0).toLocaleString('he-IL',{minimumFractionDigits:Number.isInteger(Math.round(Math.abs(+n||0)*100)/100)?0:2,maximumFractionDigits:2});
const labelL=s=>HM[s%12]+' '+Math.floor(s/12);
function spModes(c,i){const ad=c.ad;return `<span class="spmode">`+(ad?`<label><input type="radio" name="spm${i}" data-spm="${i}" value="add"${c.mode==='add'?' checked':''}> להוסיף מתחת למה שכבר רשום${ad.ok?'':' <small>(לא ידוע מאילו תשלומים ההפרש מורכב)</small>'}:<br><small class="n">${ad.lines.map(esc).join('<br>')}</small></label>`:'')
  +`<label><input type="radio" name="spm${i}" data-spm="${i}" value="set"${c.mode==='set'?' checked':''}> להחליף את כל מה שבתא בסכום אחד: <span class="n">${esc(String(c.v))}</span> <small>(הפירוט שבתא יימחק)</small></label></span>`}
function spRender(){const b=$('spBody');if(!b||!SP)return;let h='';
  if(SP.st==='url')h=`<p class="muted">מדביקים פעם אחת את הקישור לגיליון המקורי. הוא נשמר בחשבון שלך באתר.</p><label class="f">קישור לגיליון<input type="url" id="spUrl" dir="ltr" placeholder="https://docs.google.com/spreadsheets/d/..." value="${esc(SP.url)}"></label><div class="fxb main"><button type="button" data-sp="go">המשך</button><button type="button" data-sp="x">ביטול</button></div>`;
  else if(SP.st==='load')h='<p>קורא את הלשונית "פירוט הוצאות"… <small>(בפעם הראשונה Google יבקש אישור לעדכן את הגיליונות שלך)</small></p>';
  else if(SP.st==='busy')h='<p>כותב לגיליון…</p>';
  else if(SP.st==='err')h=`<div class="upconf">${SP.err}</div><div class="fxb main"><button type="button" data-sp="retry">לנסות שוב</button><button type="button" data-sp="url">לשנות קישור</button><button type="button" data-sp="x">סגירה</button></div>`;
  else{const on=SP.cells.filter(c=>c.on).length,nw=SP.cells.filter(c=>!c.old),ch=SP.cells.filter(c=>c.old);
    const row=c=>{const i=SP.cells.indexOf(c);return `<div class="sprow"><label><input type="checkbox" data-spc="${i}"${c.on?' checked':''}><span><b>${esc(c.sub)}</b> <small>(${esc(c.cat)})</small> · ${esc(labelL(c.q))}<br><small>${c.old?`בגיליון עכשיו: <span class="n">${esc(c.old.replace(/\n/g,' · '))}</span><br>`:''}${c.old?'':`ייכתב: <span class="n">${esc(String(spText(c))).replace(/\n/g,'<br>')}</span>`}</small></span></label>${c.old?spModes(c,i):''}</div>`};
    h=`<p class="muted">אלה הסכומים שהגיעו מהקבצים שהעלית ועדיין לא מופיעים בגיליון. רק התאים המסומנים ייכתבו ללשונית "פירוט הוצאות". שום דבר אחר בגיליון לא משתנה.</p>`;
    if(!SP.cells.length)h+='<div class="box">הגיליון כבר מעודכן ✓ אין סכומים חדשים לכתוב.</div>';
    if(nw.length)h+=`<h4 class="uph">תאים ריקים בגיליון (${nw.length})</h4>`+nw.map(row).join('');
    if(ch.length)h+=`<h4 class="uph">תאים שכבר רשום בהם משהו (${ch.length}) <small>בוחרים לכל תא אם להוסיף את התשלומים החסרים מתחת למה שרשום, או להחליף. רק תא מסומן ייכתב.</small></h4>`+ch.map(row).join('');
    if(SP.miss.length)h+=`<h4 class="uph">לא נכתב (${SP.miss.length}) <small>אין בגיליון שורה או עמודת חודש מתאימה</small></h4><small>${SP.miss.map(esc).join('<br>')}</small>`;
    h+=`<div class="fxb main">${on?`<button type="button" data-sp="write">✓ לכתוב ${on} תאים לגיליון</button>`:''}<button type="button" data-sp="x">סגירה</button></div>`}
  b.innerHTML=h}
async function spFetch(path,opt,force){const t=await gToken(SPSCOPE,force);return fetch('https://sheets.googleapis.com/v4/spreadsheets/'+path,{...(opt||{}),headers:{...((opt||{}).headers||{}),Authorization:'Bearer '+t}})}
async function spCall(path,opt){let r=await spFetch(path,opt,false);if(r.status===401)r=await spFetch(path,opt,true);return r}
async function spErr(r){let msg='';try{msg=(await r.json()).error.message||''}catch(_){}const pid=(window.FIREBASE_CONFIG||{}).projectId||'';
  return r.status===404?'הגיליון לא נמצא. כדאי לבדוק את הקישור.':r.status===400?'לא נמצאה בגיליון לשונית בשם "פירוט הוצאות".':r.status===403&&/has not been used|disabled/i.test(msg)?`צריך להפעיל את Google Sheets API בפרויקט. <a href="https://console.cloud.google.com/apis/library/sheets.googleapis.com?project=${encodeURIComponent(pid)}" target="_blank" rel="noopener">להפעלה</a> (לוחצים Enable), מחכים דקה ומנסים שוב.`:r.status===403?'לחשבון הזה אין הרשאת עריכה לגיליון.':'שגיאה בגיליון ('+r.status+').'}
const spAuthErr=e=>{const c=e&&e.code;return c==='auth/popup-blocked'?'הדפדפן חסם את חלון האישור של Google. צריך לאפשר חלונות קופצים לאתר ולנסות שוב.':c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request'?'חלון האישור נסגר לפני שאושר. אפשר לנסות שוב.':c==='auth/user-mismatch'?'צריך לבחור באותו חשבון Google שאיתו נכנסת לאתר.':'לא התקבל אישור מ-Google ('+esc(c||'שגיאה')+').'};
async function spLoad(){if(!SP)return;SP.st='load';spRender();const id=sheetIdOf(SP.url);
  try{const r=await spCall(id+'/values/'+encodeURIComponent("'"+SPTAB+"'!A1:ZZ3000"));if(!SP)return;if(!r.ok){SP.err=await spErr(r);SP.st='err';spRender();return}
    const rows=(await r.json()).values||[],mp=expRowMap(rows);if(!mp){SP.err='בלשונית "פירוט הוצאות" לא נמצאה עמודה בשם "קטגוריה".';SP.st='err';spRender();return}
    const F=flowData();if(F.sheetUrl!==SP.url){F.sheetUrl=SP.url;saveFlow()}SP.cells=[];SP.miss=[];
    for(const c of F.cats)for(const s of c.subs){if(!s.u||/להתעלם/.test(c.name+' '+s.name))continue;const qs=Object.keys(s.u).filter(q=>s.u[q]!=null&&s.u[q]!=='').map(Number).sort((a,b)=>a-b);if(!qs.length)continue;
      const hit=mp.L.find(x=>key(x.cat)===key(c.name)&&key(x.sub)===key(s.name));
      for(const q of qs){const v=Math.round(+s.u[q]*100)/100,col=mp.mc[q];
        if(!hit||col==null){SP.miss.push(c.name+' › '+s.name+' · '+labelL(q)+(hit?' (אין עמודה לחודש)':' (אין שורה כזו)'));continue}
        const old=String((rows[hit.r]||[])[col]??'').trim(),oa=cellAmt(old);if(oa!=null&&Math.abs(oa-v)<.011)continue;if(!old&&!v)continue;
        const a1=colA(col)+(hit.r+1);if(SP.cells.some(x=>x.a1===a1))continue;const ad=old?spAdds(F,c,s,q,old,v):spPer(F,c,s,q,v);SP.cells.push({sub:s.name,cat:c.name,q,v,old,on:!old||!!(ad&&ad.ok),a1,ad,mode:ad&&ad.ok?'add':'set'})}}
    SP.st='list';spRender()}
  catch(e){if(!SP)return;SP.err=spAuthErr(e);SP.st='err';spRender()}}
// a cell that already has payments in it: the payments the app knows of and the cell does not are added as lines under it
const lnAmt=l=>{const m=String(l).replace(/,/g,'').match(/-?\d+(?:\.\d+)?/);return m?+m[0]:null};
function spAdds(F,c,s,q,old,v){const oa=cellAmt(old)||0,diff=Math.round((v-oa)*100)/100;if(diff<=0)return null;
  const have=old.split(/\n/).map(lnAmt).filter(x=>x!=null),ch=cmpCh(F,c,s,q)||[],add=[];
  for(const x of ch){const k=have.findIndex(a=>Math.abs(a-x.a)<.011);if(k>=0)have.splice(k,1);else add.push(x)}
  const t=Math.round(add.reduce((a,x)=>a+x.a,0)*100)/100;
  if(add.length&&Math.abs(t-diff)<.011)return {ok:true,lines:add.map(x=>x.a+(cmpClean(x.l)?' ('+cmpClean(x.l)+')':''))};
  return {ok:false,lines:[diff+' (תוספת מהאפליקציה)']}}
const spText=c=>c.mode==='add'&&c.ad?(c.old?c.old+'\n':'')+c.ad.lines.join('\n'):c.v;
// payments into an empty cell: when one of them has a billing period, each is written on its own line with its name and period
function spPer(F,c,s,q,v){const ch=cmpCh(F,c,s,q);if(!ch||!ch.some(x=>/תקופה/.test(x.l)))return null;const t=Math.round(ch.reduce((a,x)=>a+x.a,0)*100)/100;if(Math.abs(t-v)>.011)return null;return {ok:true,lines:ch.map(x=>x.a+' ('+x.l+')')}}
async function spWrite(){const cs=SP.cells.filter(c=>c.on);if(!cs.length)return;SP.st='busy';spRender();
  try{const r=await spCall(sheetIdOf(SP.url)+'/values:batchUpdate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({valueInputOption:'USER_ENTERED',data:cs.map(c=>({range:"'"+SPTAB+"'!"+c.a1,values:[[spText(c)]]}))})});
    if(!SP)return;if(!r.ok){SP.err=await spErr(r);SP.st='err';spRender();return}spClose();toast(`✓ נכתבו ${cs.length} תאים ללשונית "פירוט הוצאות"`,5000)}
  catch(e){if(!SP)return;SP.err=spAuthErr(e);SP.st='err';spRender()}}
function spClick(e){const b=e.target.closest('[data-sp]');if(!b||!SP)return;const a=b.dataset.sp;
  if(a==='x')spClose();else if(a==='url'){SP.st='url';spRender()}else if(a==='retry')spLoad();else if(a==='write')spWrite();
  else if(a==='go'){const u=($('spUrl')||{}).value||'';if(!sheetIdOf(u)){toast('צריך להדביק את הקישור המלא לגיליון',3000);return}SP.url=u.trim();spLoad()}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-spush]');if(b)openSheetPush()});
// comparing with the source file: rows that are only here, and amounts that are not the same as in "פירוט הוצאות". Nothing changes before the user chooses and approves
let CMP=null;
function cmpClose(){const el=$('cmpDlg');if(el)el.remove();CMP=null}
function openCompare(){if(!canEdit())return;cmpClose();spClose();const F=flowData();if(!F){toast('עוד אין כאן הוצאות להשוות',3000);return}
  const url=F.sheetUrl||localStorage.getItem('money-house:sheet')||'';CMP={st:sheetIdOf(url)?'load':'url',url,only:[],diffs:[],cells:[],err:''};
  const el=document.createElement('div');el.id='cmpDlg';el.className='addwrap';el.innerHTML=`<div class="adlg fixed" role="dialog" aria-modal="true" aria-label="השוואה לקובץ המקור"><h3>🔍 השוואה לקובץ המקור</h3><div id="cmpBody"></div></div>`;document.body.appendChild(el);
  el.addEventListener('click',cmpClick);el.addEventListener('change',cmpChange);el.addEventListener('input',cmpInput);cmpRender();if(CMP.st==='load')cmpLoad()}
const cmpV=x=>x==null||x===''||isNaN(+x)?null:Math.round(+x*100)/100;
const cmpF=v=>v==null?'ריק':fmtA(v);
async function cmpLoad(){if(!CMP)return;CMP.st='load';cmpRender();const id=sheetIdOf(CMP.url);
  try{const r=await spCall(id+'/values/'+encodeURIComponent("'"+SPTAB+"'!A1:ZZ3000"));if(!CMP)return;if(!r.ok){CMP.err=await spErr(r);CMP.st='err';cmpRender();return}
    const rows=(await r.json()).values||[],mp=expRowMap(rows);if(!mp){CMP.err='בלשונית "פירוט הוצאות" לא נמצאה עמודה בשם "קטגוריה".';CMP.st='err';cmpRender();return}
    const F=flowData();if(F.sheetUrl!==CMP.url){F.sheetUrl=CMP.url;saveFlow()}normFlow(F);
    CMP.rows=rows;CMP.mp=mp;CMP.only=[];CMP.diffs=[];CMP.newr=mp.L.filter(x=>!F.cats.some(c=>key(c.name)===key(x.cat)&&c.subs.some(sb=>key(sb.name)===key(x.sub))));const qs=Object.keys(mp.mc).map(Number).sort((a,b)=>a-b);
    for(const c of F.cats){if(c.wz||/להתעלם/.test(c.name))continue;for(const sb of c.subs){if(/להתעלם/.test(sb.name))continue;
      const hit=mp.L.find(x=>key(x.cat)===key(c.name)&&key(x.sub)===key(sb.name));
      const ms=Object.keys(sb.m||{}).map(Number).filter(q=>cmpV(sb.m[q])).sort((a,b)=>a-b);
      if(!hit){CMP.only.push({c,s:sb,ms,act:'keep'});continue}
      for(const q of qs){const av=cmpV(sb.m[q]),cell=String((rows[hit.r]||[])[mp.mc[q]]??'').trim(),sv=cellAmt(cell);
        if(!av&&!sv)continue;if(av!=null&&sv!=null&&Math.abs(av-sv)<.011)continue;
        CMP.diffs.push({c,s:sb,q,av,sv,cell,act:'keep'})}}}
    // a cell that holds one sum of several charges can be written as one line per charge
    CMP.spl=[];for(const c of F.cats)for(const sb of c.subs){const hit=mp.L.find(x=>key(x.cat)===key(c.name)&&key(x.sub)===key(sb.name));if(!hit)continue;
      for(const q of qs){const ch=cmpCh(F,c,sb,q);if(!ch||ch.length<2)continue;const cell=String((rows[hit.r]||[])[mp.mc[q]]??'').trim();if(/\n/.test(cell))continue;const sv=cellAmt(cell),t=Math.round(ch.reduce((a,x)=>a+x.a,0)*100)/100;
        if(sv!=null&&Math.abs(sv-t)<.011)CMP.spl.push({c,s:sb,q,L:hit,ch,cell,act:'keep'})}}
    const ok=F.cmpOk||{};CMP.hid=0;const hk=t=>{let h=5381;for(const ch of t)h=(h*33+ch.codePointAt(0))>>>0;return 'k'+h.toString(36)+t.length.toString(36)},keep=(l,f)=>l.filter(x=>{x.k=hk(f(x));if(ok[x.k]){CMP.hid++;return false}return true});
    CMP.spl=keep(CMP.spl,o=>'s|'+enc(o.c.name,o.s.name)+'|'+o.q+'|'+o.cell+'|'+o.ch.map(x=>x.a).join(','));
    CMP.only=keep(CMP.only,o=>'o|'+enc(o.c.name,o.s.name)+'|'+o.ms.map(q=>q+':'+o.s.m[q]).join(','));
    CMP.diffs=keep(CMP.diffs,d=>'d|'+enc(d.c.name,d.s.name)+'|'+d.q+'|'+d.av+'|'+d.cell);
    CMP.st='list';cmpRender();
    if(CMP.auto){CMP.auto=false;try{applyFlowRows(CMP.rows,[],Date.now());rebuildAll();cmpClose();toast('✓ האפליקציה עודכנה מהגיליון',3500)}catch(_){toast('העדכון נכשל',3000)}}}
  catch(e){if(!CMP)return;CMP.err=spAuthErr(e);CMP.st='err';cmpRender()}}
function cmpRowOpts(o){const L=CMP.mp.L;let h='',cat=null;
  L.forEach((x,i)=>{if(x.cat!==cat){if(cat!=null)h+='</optgroup>';cat=x.cat;h+=`<optgroup label="${esc(cat)}">`}h+=`<option value="mv:${i}"${o.act==='mv:'+i?' selected':''}>➡️ להעביר אל: ${esc(x.sub)}</option>`});
  const S=cmpSel(o),many=Object.values(S).reduce((t,l)=>t+l.filter(x=>!x.all).length,0)>1;
  return `<option value="keep"${o.act==='keep'?' selected':''}>בחר/י מה לעשות…</option><option value="ok">להשאיר כמו שזה (ולא להציג שוב)</option>${many?`<option value="each"${o.act==='each'?' selected':''}>✂️ לבחור לכל חיוב בנפרד</option>`:''}<option value="del"${o.act==='del'?' selected':''}>🗑️ למחוק מהאפליקציה</option>`+h+(cat!=null?'</optgroup>':'')}
// one choice for each charge of the row: where it goes, or to leave or delete it
function cmpEachOpts(v){const L=CMP.mp.L;let h='',cat=null;L.forEach((x,i)=>{if(x.cat!==cat){if(cat!=null)h+='</optgroup>';cat=x.cat;h+=`<optgroup label="${esc(cat)}">`}h+=`<option value="mv:${i}"${v==='mv:'+i?' selected':''}>➡️ ${esc(x.sub)}</option>`});
  return `<option value="keep"${v==='keep'?' selected':''}>להשאיר כאן</option><option value="del"${v==='del'?' selected':''}>🗑️ למחוק</option>`+h+(cat!=null?'</optgroup>':'')}
// an itemize item seen as a row's charges in one month, so it can use the same choices
function splO(o){if(!o.sel)o.sel={[o.q]:o.ch.map(x=>({...x,on:false}))};o.ms=[o.q];return o}
function cmpEach(o,i,da){da=da||'cmpe';const S=cmpSel(o);return '<div class="cmpmode"><b>לאן כל חיוב?</b>'+o.ms.map(q=>S[q].map((x,j)=>`<div class="cmpeach"><span>${esc(labelL(q))}: ${esc(x.l)} <span class="n">${esc(fmtA(x.a))}</span></span><select data-${da}="${i}|${q}|${j}">${cmpEachOpts(x.to||'keep')}</select></div>`).join('')).join('')+'</div>'}
function cmpRender(){const b=$('cmpBody');if(!b||!CMP)return;let h='';
  if(CMP.st==='url')h=`<p class="muted">מדביקים פעם אחת את הקישור לגיליון המקורי. הוא נשמר בחשבון שלך באתר.</p><label class="f">קישור לגיליון<input type="url" id="cmpUrl" dir="ltr" placeholder="https://docs.google.com/spreadsheets/d/..." value="${esc(CMP.url)}"></label><div class="fxb main"><button type="button" data-cmp="go">המשך</button><button type="button" data-cmp="x">ביטול</button></div>`;
  else if(CMP.st==='load')h='<p>קורא את הלשונית "פירוט הוצאות" ומשווה… <small>(אם Google מבקש אישור, מאשרים)</small></p>';
  else if(CMP.st==='busy')h='<p>מעדכן…</p>';
  else if(CMP.st==='err')h=`<div class="upconf">${CMP.err}</div><div class="fxb main"><button type="button" data-cmp="retry">לנסות שוב</button><button type="button" data-cmp="url">לשנות קישור</button><button type="button" data-cmp="x">סגירה</button></div>`;
  else if(CMP.st==='list'){
    h=`<p class="muted">כאן רואים מה שונה בין האפליקציה לבין הלשונית "פירוט הוצאות". שום דבר לא משתנה עד שבוחרים, ובסוף מאשרים כל תא שנכתב לגיליון.</p>`;
    if(CMP.newr&&CMP.newr.length)h+=`<div class="upconf"><b>בגיליון יש ${CMP.newr.length===1?'שורה חדשה שעוד לא הגיעה':CMP.newr.length+' שורות חדשות שעוד לא הגיעו'} לאפליקציה:</b> ${CMP.newr.map(x=>esc(x.sub)+' <small>('+esc(x.cat)+')</small>').join(', ')}<br><button type="button" class="sbtn" data-cmp="pull">🔄 לעדכן את האפליקציה מהגיליון</button><br><small>מעתיק לאפליקציה את השורות והסכומים של הלשונית "פירוט הוצאות". שורות שקיימות רק באפליקציה, וסכומים מקבצים שהועלו, נשארים.</small></div>`;
    else h+=`<p><button type="button" class="sbtn" data-cmp="pull">🔄 לעדכן את האפליקציה מהגיליון</button></p>`;
    if(!CMP.only.length&&!CMP.diffs.length&&!(CMP.spl||[]).length)h+=`<div class="box">✓ ${CMP.hid?'אין סעיפים חדשים לבדיקה.':'אין הבדלים. האפליקציה והגיליון זהים.'}</div>`;
    if(CMP.spl&&CMP.spl.length)h+=`<h4 class="uph">אפשר לפרט לפי תשלומים (${CMP.spl.length}) <small>בתא רשום סכום אחד, וידוע מאילו תשלומים הוא מורכב</small></h4>`+CMP.spl.map((o,i)=>`<div class="cmprow"><b>${esc(o.s.name)}</b> <small>(${esc(o.c.name)})</small> · ${esc(labelL(o.q))}<br><small>בגיליון: <span class="n">${esc(o.cell)}</span></small><div class="cmpsrc">${o.ch.map(x=>'<span class="n">'+esc(fmtA(x.a))+'</span> ('+esc(x.l)+')').join('<br>')}</div><select data-cmps="${i}"><option value="keep"${o.act==='keep'?' selected':''}>בחר/י מה לעשות…</option><option value="ok">להשאיר סכום אחד (ולא להציג שוב)</option><option value="split"${o.act==='split'?' selected':''}>📋 לרשום בתא כל תשלום בשורה משלו</option><option value="each"${o.act==='each'?' selected':''}>✂️ לבחור לכל חיוב בנפרד (להעביר או למחוק)</option></select>${o.act==='each'?cmpEach(splO(o),i,'cmpse'):''}<button type="button" class="sbtn cmpok" data-cmp="ok" data-k="spl|${i}">✓ בדקתי, לא להציג שוב</button></div>`).join('');
    if(CMP.only.length)h+=`<h4 class="uph">שורות שקיימות רק באפליקציה (${CMP.only.length}) <small>אפשר להעביר את הסכומים לשורה שקיימת בגיליון, או למחוק. שורה חדשה בגיליון מוסיפים בגיליון עצמו, והיא תתחבר לבד.</small></h4>`+CMP.only.map((o,i)=>`<div class="cmprow"><b>${esc(o.s.name)}</b> <small>(${esc(o.c.name)})</small><br><small>${o.ms.length?o.ms.map(q=>esc(labelL(q))+': <span class="n">'+esc(fmtA(+o.s.m[q]))+'</span>').join(' · '):(o.s.avg!=null&&o.s.avg!==''?'ממוצע שהוזן ידנית: <span class="n">'+esc(fmtA(+o.s.avg))+'</span>':'בלי סכומים')}</small><div class="cmpsrc">${cmpSrc(flowData(),o.c,o.s,o.ms)}</div><select data-cmpo="${i}">${cmpRowOpts(o)}</select>${o.act.startsWith('mv:')?cmpPick(o,i):o.act==='each'?cmpEach(o,i):''}<button type="button" class="sbtn cmpok" data-cmp="ok" data-k="only|${i}">✓ בדקתי, לא להציג שוב</button></div>`).join('');
    if(CMP.diffs.length)h+=`<h4 class="uph">סכומים שונים (${CMP.diffs.length})</h4>`+CMP.diffs.map((d,i)=>`<div class="cmprow"><b>${esc(d.s.name)}</b> <small>(${esc(d.c.name)})</small> · ${esc(labelL(d.q))}<div class="cmpsrc">${cmpSrc(flowData(),d.c,d.s,[d.q])}</div><small>באפליקציה: <span class="n">${esc(cmpF(d.av))}</span> · בגיליון: <span class="n">${esc(d.cell?d.cell.replace(/\n/g,' · '):'ריק')}</span></small>
      <select data-cmpd="${i}"><option value="keep"${d.act==='keep'?' selected':''}>בחר/י מה לעשות…</option><option value="ok">להשאיר כמו שזה (ולא להציג שוב)</option><option value="take"${d.act==='take'?' selected':''}>⬇️ לקחת את הסכום מהגיליון (${esc(cmpF(d.sv))})</option>${d.av!=null?`<option value="put"${d.act==='put'?' selected':''}>⬆️ לכתוב לגיליון את הסכום מהאפליקציה (${esc(cmpF(d.av))})</option>`:''}</select><button type="button" class="sbtn cmpok" data-cmp="ok" data-k="diffs|${i}">✓ בדקתי, לא להציג שוב</button></div>`).join('');
    if(CMP.hid)h+=`<p class="muted"><small>${CMP.hid} סעיפים שסימנת "בדקתי" מוסתרים. אם משהו בהם ישתנה, הם יופיעו שוב.</small> <button type="button" class="sbtn" data-cmp="unok">להציג אותם שוב</button></p>`;
    const n=CMP.only.filter(o=>o.act!=='keep').length+CMP.diffs.filter(d=>d.act!=='keep').length+(CMP.spl||[]).filter(o=>o.act!=='keep').length;
    h+=`<div class="fxb main">${n?`<button type="button" data-cmp="next">המשך (${n} שינויים)</button>`:''}<button type="button" data-cmp="x">סגירה</button></div>`}
  else if(CMP.st==='ok'){const P=CMP.plan;
    h=`<p class="muted">זה מה שיקרה. רק התאים המסומנים ייכתבו לגיליון.</p>`;
    if(P.app.length)h+=`<h4 class="uph">באפליקציה</h4><ul class="cmpl">${P.app.map(t=>'<li>'+t+'</li>').join('')}</ul>`;
    if(CMP.cells.length)h+=`<h4 class="uph">בגיליון (${CMP.cells.length} תאים)</h4>`+CMP.cells.map((c,i)=>`<label class="sprow"><input type="checkbox" data-cmpc="${i}"${c.on?' checked':''}><span><b>${esc(c.sub)}</b> <small>(${esc(c.cat)})</small> · ${esc(labelL(c.q))}<br><small>בגיליון עכשיו: <span class="n">${esc(c.old?c.old.replace(/\n/g,' · '):'ריק')}</span></small></span></label>`+(c.split?`<div class="cmpmode">${c.adds.map((x,j)=>`<label class="f">תיאור לתשלום של ${esc(fmtA(x.a))}<input type="text" data-cmpl="${i}:${j}" value="${esc(x.l)}"></label>`).join('')}</div>`:(c.old&&c.adds.length)||c.adds.length>1?`<div class="cmpmode"><label><input type="radio" name="cm${i}" data-cmpm="${i}" value="sum"${c.mode!=='lines'?' checked':''}> לחבר לסכום אחד בתא: <span class="n">${esc(fmtA(c.v))}</span></label><label><input type="radio" name="cm${i}" data-cmpm="${i}" value="lines"${c.mode==='lines'?' checked':''}> ${c.old?'לרשום בשורה נוספת באותו תא, מתחת לסכום הקיים, עם תיאור לכל סכום':'לרשום בתא כל תשלום בשורה משלו, עם תיאור'}</label>
      ${c.mode==='lines'?`${!c.old||/\(/.test(c.old)?'':`<label class="f">מה הסכום הקיים (${esc(c.old.replace(/\n/g,' · '))})? <small>לא חובה</small><input type="text" data-cmpl0="${i}" value="${esc(c.l0)}" placeholder="למשל: ביטוח מקיף"></label>`}${c.adds.map((x,j)=>`<label class="f">מה הסכום החדש (${esc(fmtA(x.a))})?<input type="text" data-cmpl="${i}:${j}" value="${esc(x.l)}"></label>`).join('')}`:''}</div>`:'')+`<div class="cmpout">ייכתב לתא: <span class="n" id="cmpo${i}">${esc(String(cmpText(c))).replace(/\n/g,'<br>')}</span></div>`).join('');
    if(P.miss.length)h+=`<h4 class="uph">לא ייכתב לגיליון <small>אין בגיליון עמודה לחודש הזה</small></h4><small>${P.miss.map(esc).join('<br>')}</small>`;
    h+=`<div class="fxb main"><button type="button" data-cmp="apply">✓ לאשר</button><button type="button" data-cmp="back">חזרה</button></div>`}
  b.innerHTML=h}
// which payments of the row move: each one can be left out. Only what is marked moves, and the row stays with the rest
function cmpSel(o){const F=flowData();if(!o.sel){o.sel={};for(const q of o.ms){const ch=cmpCh(F,o.c,o.s,q),ok=ch&&Math.abs(ch.reduce((t,x)=>t+x.a,0)-(+o.s.m[q]||0))<.011;o.sel[q]=ok?ch.map(x=>({...x,on:true})):[{a:Math.round((+o.s.m[q]||0)*100)/100,l:cmpLbl(F,o.c,o.s,q),on:true,all:true}]}}return o.sel}
function cmpPick(o,i){const S=cmpSel(o);return `<div class="cmpmode"><b>מה להעביר?</b> <small>רק מה שמסומן יעבור. השורה <b>${esc(o.s.name)}</b> נשארת עם השאר.</small>`+o.ms.map(q=>S[q].map((x,j)=>`<label class="chk"><input type="checkbox" data-cmpx="${i}|${q}|${j}"${x.on?' checked':''}> ${esc(labelL(q))}: ${esc(x.l)} <span class="n">${esc(fmtA(x.a))}</span></label>`).join('')).join('')+'</div>'}
function cmpOkItem(l,i){const o=CMP[l][i];if(!o)return;const F=flowData();F.cmpOk=F.cmpOk||{};F.cmpOk[o.k]=Date.now();saveFlow();CMP[l].splice(i,1);CMP.hid=(CMP.hid||0)+1;cmpRender();toast('✓ נשאר כמו שזה, ולא יוצג שוב',2500)}
function cmpChange(e){if(!CMP)return;const t=e.target;
  if(t.value==='ok'){const l=t.dataset.cmpo!=null?'only':t.dataset.cmpd!=null?'diffs':t.dataset.cmps!=null?'spl':'';if(l){cmpOkItem(l,+(t.dataset.cmpo??t.dataset.cmpd??t.dataset.cmps));return}}
  if(t.dataset.cmpse!=null){const [i,q,j]=t.dataset.cmpse.split('|');splO(CMP.spl[+i]).sel[q][+j].to=t.value;return}
  if(t.dataset.cmpe!=null){const [i,q,j]=t.dataset.cmpe.split('|');CMP.only[+i].sel[q][+j].to=t.value;return}
  if(t.dataset.cmpx!=null){const [i,q,j]=t.dataset.cmpx.split('|');CMP.only[+i].sel[q][+j].on=t.checked;return}
  if(t.dataset.cmpo!=null){CMP.only[+t.dataset.cmpo].act=t.value;cmpRender()}
  else if(t.dataset.cmpd!=null){CMP.diffs[+t.dataset.cmpd].act=t.value;cmpRender()}
  else if(t.dataset.cmps!=null){CMP.spl[+t.dataset.cmps].act=t.value;cmpRender()}
  else if(t.dataset.cmpc!=null)CMP.cells[+t.dataset.cmpc].on=t.checked
  else if(t.dataset.cmpm!=null){CMP.cells[+t.dataset.cmpm].mode=t.value;cmpRender()}}
// typing a name changes only the line that shows what will be written
function cmpInput(e){if(!CMP)return;const t=e.target;let i=null;
  if(t.dataset.cmpl0!=null){i=+t.dataset.cmpl0;CMP.cells[i].l0=t.value}else if(t.dataset.cmpl!=null){const [a,b]=t.dataset.cmpl.split(':').map(Number);i=a;CMP.cells[a].adds[b].l=t.value}
  if(i!=null){const o=$('cmpo'+i);if(o)o.innerHTML=esc(String(cmpText(CMP.cells[i]))).replace(/\n/g,'<br>')}}
// what the choices do: the plan is shown first, and only "לאשר" changes anything
function cmpPlan(){const F=flowData(),mp=CMP.mp,rows=CMP.rows,app=[],miss=[],cells=[],ops=[],sums={};CMP.mk={};
  const addCell=(L,q,v,cat,sub,ad)=>{const col=mp.mc[q];if(col==null){miss.push(cat+' › '+sub+' · '+labelL(q));return}const a1=colA(col)+(L.r+1),old=String((rows[L.r]||[])[col]??'').trim();
    let ex=cells.find(x=>x.a1===a1);if(ex)ex.v=v;else{ex={a1,q,v,old,cat,sub,on:true,adds:[],mode:'sum',l0:''};cells.push(ex)}if(ad)for(const x of [].concat(ad))ex.adds.push(x)};
  const only=[],rest=[];for(const o of (CMP.spl||[]).filter(o=>o.act==='each')){splO(o);const S=o.sel[o.q],ds=new Set(S.map(x=>x.to).filter(d=>d&&d!=='keep'));
    if(!ds.size){app.push(`⚠️ <b>${esc(o.s.name)}</b>: לא נבחר לאן להעביר אף חיוב`);continue}
    for(const d of ds)only.push({...o,act:d,sel:{[o.q]:S.map(x=>({...x,on:x.to===d}))},each:true,spl:true});
    rest.push({o,keep:S.filter(x=>!x.to||x.to==='keep')})}
  for(const o of CMP.only){if(o.act!=='each'){only.push(o);continue}const S=cmpSel(o),ds=new Set();for(const q in S)for(const x of S[q])if(x.to&&x.to!=='keep')ds.add(x.to);
    if(!ds.size)app.push(`⚠️ <b>${esc(o.s.name)}</b>: לא נבחר לאן להעביר אף חיוב`);
    for(const d of ds){const sel={};for(const q in S)sel[q]=S[q].map(x=>({...x,on:x.to===d}));only.push({...o,act:d,sel,each:true})}}
  for(const o of only){if(o.act==='keep')continue;
    if(o.each&&o.act==='del'){const S=o.sel,mv={},take={};for(const q in S){const on=S[q].filter(x=>x.on);if(on.length){mv[q]=on;take[q]=Math.round(on.reduce((t,x)=>t+x.a,0)*100)/100}}
      app.push(`🗑️ ${Object.values(mv).flat().map(x=>esc(x.l)+' <span class="n">'+esc(fmtA(x.a))+'</span>').join(', ')} יימחקו מהשורה <b>${esc(o.s.name)}</b>`);ops.push({t:'dl',o,take,mv});continue}
    if(o.act==='del'){app.push(`🗑️ השורה <b>${esc(o.s.name)}</b> (${esc(o.c.name)}) תימחק מהאפליקציה`);ops.push({t:'del',o});continue}
    const L=mp.L[+o.act.slice(3)];let tc=F.cats.find(c=>key(c.name)===key(L.cat)),ts=tc&&tc.subs.find(x=>key(x.name)===key(L.sub)),mk=null;
    // a row that was added to the sheet and has not reached the app yet is made in the app too
    if(!ts){const k2=key(L.cat)+'|'+key(L.sub);mk=CMP.mk=CMP.mk||{};if(!mk[k2])mk[k2]={tc:tc||{name:L.cat,subs:[]},ts:{name:L.sub,m:{},u:{}},newc:!tc};tc=mk[k2].tc;ts=mk[k2].ts;mk=mk[k2];
      app.push(`➕ השורה <b>${esc(L.sub)}</b> (${esc(L.cat)}) קיימת בגיליון ותיווצר עכשיו גם באפליקציה`)}
    const S=cmpSel(o),mv={};for(const q of o.ms){const on=S[q].filter(x=>x.on);if(on.length)mv[q]=on}
    const whole=!o.each&&o.ms.every(q=>mv[q]&&mv[q].length===S[q].length)&&!(o.s.avg!=null&&o.s.avg!=='');
    if(!Object.keys(mv).length){app.push(`⚠️ <b>${esc(o.s.name)}</b>: לא סומן אף תשלום להעברה`);continue}
    app.push(whole?`➡️ ${Object.keys(mv).map(q=>esc(labelL(+q))+': '+mv[q].map(x=>esc(x.l)+' <span class="n">'+esc(fmtA(x.a))+'</span>').join(', ')).join(' · ')} יעברו לשורה <b>${esc(L.sub)}</b> (${esc(L.cat)}). אלה כל הסכומים שיש בשורה <b>${esc(o.s.name)}</b> (${esc(o.c.name)}), ולכן היא תימחק מהאפליקציה`
      :`➡️ ${Object.values(mv).flat().map(x=>esc(x.l)+' <span class="n">'+esc(fmtA(x.a))+'</span>').join(', ')} יעברו לשורה <b>${esc(L.sub)}</b> (${esc(L.cat)}). השורה <b>${esc(o.s.name)}</b> נשארת עם שאר הסכומים, והכללים שלה לא משתנים`);
    const vals={},take={};for(const q of Object.keys(mv).map(Number)){const am=Math.round(mv[q].reduce((t,x)=>t+x.a,0)*100)/100;take[q]=am;const k=ts.name+'|'+q,sc=mp.mc[q]!=null?cellAmt((rows[L.r]||[])[mp.mc[q]]):null,base=sums[k]!=null?sums[k]:sc!=null?sc:cmpV(ts.m[q])||0,nv=Math.round((base+am)*100)/100;sums[k]=nv;vals[q]=nv;addCell(L,q,nv,L.cat,L.sub,mv[q].map(x=>({a:x.a,l:x.l})))}
    ops.push({t:'mv',o,ts,tc,vals,mk,whole,take,mv})}
  for(const {o,keep} of rest){const col=mp.mc[o.q];if(col==null)continue;const a1=colA(col)+(o.L.r+1),t=Math.round(keep.reduce((a,x)=>a+x.a,0)*100)/100;
    cells.push({a1,q:o.q,v:keep.length?t:'',old:o.cell,cat:o.L.cat,sub:o.L.sub,on:true,adds:keep.map(x=>({a:x.a,l:x.l})),mode:'lines',l0:'',split:true})}
  for(const d of CMP.diffs){if(d.act==='keep')continue;
    if(d.act==='take'){app.push(`⬇️ <b>${esc(d.s.name)}</b> · ${esc(labelL(d.q))}: באפליקציה יהיה ${esc(cmpF(d.sv))}, כמו בגיליון`);ops.push({t:'take',d});continue}
    const L=mp.L.find(x=>key(x.cat)===key(d.c.name)&&key(x.sub)===key(d.s.name));if(L)addCell(L,d.q,d.av,d.c.name,d.s.name)}
  for(const o of CMP.spl||[]){if(o.act!=='split')continue;const col=mp.mc[o.q];if(col==null)continue;const a1=colA(col)+(o.L.r+1);if(cells.some(x=>x.a1===a1))continue;
    cells.push({a1,q:o.q,v:cellAmt(o.cell),old:o.cell,cat:o.L.cat,sub:o.L.sub,on:true,adds:o.ch.map(x=>({...x})),mode:'lines',l0:'',split:true})}
  CMP.plan={app,miss,ops};CMP.cells=cells;CMP.st='ok';cmpRender()}
const cmpClean=t=>String(t||'').replace(/[()\n\r]/g,' ').replace(/\s+/g,' ').trim();
// a name for an amount that moves: the businesses behind it if they are known, or else the name of its row
// one kept charge: {t: business, a: amount, d: date}. The database cannot hold a list inside a list, so they are kept as objects
const SE=x=>Array.isArray(x)?{t:x[0],a:x[1],d:x[2]}:x||{};
const shortD=d=>{d=String(d||'');let m=d.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);if(m)return +m[3]+'.'+(+m[2]);m=d.match(/^(\d{1,2})[\/.](\d{1,2})/);return m?+m[1]+'.'+(+m[2]):''};
function cmpLbl(F,c,s,q){const l=F.src&&F.src[enc(c.name,s.name)]&&F.src[enc(c.name,s.name)][q];const n=l&&l.length?[...new Set(l.map(x=>cmpClean(SE(x).t)).filter(Boolean))].join(' + '):'';return n||cmpClean(s.name)}
const chLbl=x=>cmpClean(x.t)+(x.p?', תקופה '+cmpClean(x.p):'')+(shortD(x.d)?' '+shortD(x.d):'');
function cmpCh(F,c,s,q){const l=F.src&&F.src[enc(c.name,s.name)]&&F.src[enc(c.name,s.name)][q];return l&&l.length?l.map(SE).map(x=>({a:x.a,l:chLbl(x)})):null}
// charges taken out of a row: its amount is lowered, and the kept charges go to the new row, or away when deleted
function cmpTake(F,o,take,mv,to){const fr=enc(o.c.name,o.s.name);o.s.u=o.s.u||{};
  for(const q in take){const left=Math.round(((+o.s.m[q]||0)-take[q])*100)/100;if(Math.abs(left)<.011){delete o.s.m[q];delete o.s.u[q]}else{o.s.m[q]=left;o.s.u[q]=left}
    const l=F.src&&F.src[fr]&&F.src[fr][q];if(l&&!mv[q].some(x=>x.all)){const gone=mv[q].map(x=>x.l),keep=[],went=[];for(const e of l){const x=SE(e),k=gone.indexOf(chLbl(x));if(k>=0){gone.splice(k,1);went.push(x)}else keep.push(x)}
      F.src[fr][q]=keep;if(!keep.length)delete F.src[fr][q];if(to){const b=F.src[to]=F.src[to]||{};b[q]=(b[q]||[]).concat(went)}}}}
function cmpText(c){if(c.mode!=='lines'||!c.adds.length||(!c.old&&c.adds.length<2&&!c.split))return c.v;
  const first=c.split||!c.old?null:c.l0&&!/\(/.test(c.old)?c.old+' ('+cmpClean(c.l0)+')':c.old;
  return [first,...c.adds.map(x=>x.a+(cmpClean(x.l)?' ('+cmpClean(x.l)+')':''))].filter(x=>x!=null).join('\n')}
// the answers that sent a business to the old row now send it to the new one
// where the amounts of a row came from: the charges kept since v96, or else the businesses that were sent to it
function cmpSrc(F,c,s,ms){const d=enc(c.name,s.name),sr=F.src&&F.src[d],out=[];
  // the charges kept may be only part of the amount: what came before they were kept, from another file or by hand is shown as the rest
  if(sr)for(const q of ms){const l=sr[q];if(!l||!l.length)continue;const t=Math.round(l.reduce((x,e)=>x+(+SE(e).a||0),0)*100)/100,tot=cmpV(s.m[q]),rest=tot!=null?Math.round((tot-t)*100)/100:0;
    out.push(esc(labelL(q))+': '+l.map(SE).map(({t,a,d:dt,w})=>esc(t)+' <span class="n">'+esc(fmtA(a))+'</span>'+(dt?' <small>('+esc(dt)+')</small>':'')+(w?'<br><small class="why">↳ למה כאן: '+esc(w)+'</small><br>':'')).join(' · ')
      +(Math.abs(rest)>=.011?`<br><b>סך התשלומים האלה: <span class="n">${esc(fmtA(t))}</span>. עוד <span class="n">${esc(fmtA(rest))}</span> הגיעו ממקור שהפרטים שלו לא נשמרו</b> <small>(קובץ שהועלה לפני שהתחלנו לשמור פרטים, למשל דף בנק, או סכום שהוזן ידנית)</small>`:''))}
  if(out.length)return '🧾 מאיפה זה הגיע: '+out.join('<br>');
  const bz=Object.keys(F.learn||{}).filter(k=>F.learn[k]===d&&k&&k[0]!=='#'),rl=F.rules&&F.rules.list?Object.keys(F.rules.list).filter(k=>F.rules.list[k]&&F.rules.list[k].d===d):[],ch=(F.chk||[]).filter(x=>x.row===d);
  const t=[...bz,...rl].slice(0,8).map(esc);
  if(ch.length)return '🧾 מאיפה זה הגיע: '+ch.slice(-6).map(x=>esc(x.label)+' · '+esc(labelL(x.seq))+' <span class="n">'+esc(fmtA(x.amt))+'</span>').join('<br>');
  if(t.length)return '🧾 בתי עסק שנשלחו לשורה הזאת מקבצים שהועלו: '+t.join(', ');
  if(s.avg!=null&&s.avg!=='')return '✍️ הסכום הוזן ידנית';
  return '❔ אין פרטים על המקור. כנראה הוזן ידנית או הגיע מקובץ שהועלה לפני ששמרנו את הפרטים'}
function redest(F,from,to){if(F.src&&F.src[from]){const a=F.src[from],b=F.src[to]=F.src[to]||{};for(const q in a)b[q]=(b[q]||[]).concat(a[q]);delete F.src[from]}const walk=o=>{if(!o||typeof o!=='object')return;for(const k of Object.keys(o)){if(o[k]===from)o[k]=to;else if(typeof o[k]==='object')walk(o[k])}};if(F.learn)walk(F.learn);if(F.rules)walk(F.rules)}
async function cmpApply(){const F=flowData(),P=CMP.plan,cs=CMP.cells.filter(c=>c.on);
  const rm=(c,s)=>{const i=c.subs.indexOf(s);if(i>=0)c.subs.splice(i,1);if(!c.subs.length&&c.man){const j=F.cats.indexOf(c);if(j>=0)F.cats.splice(j,1)}};
  for(const op of P.ops){
    if(op.t==='del')rm(op.o.c,op.o.s);
    else if(op.t==='mv'){const {o,ts,tc,vals,mk,whole,take,mv}=op;if(mk){if(mk.newc&&!F.cats.includes(tc))F.cats.push(tc);if(!tc.subs.includes(ts))tc.subs.push(ts)}ts.u=ts.u||{};for(const q in vals){const nv=vals[q];ts.m[q]=nv;ts.u[q]=nv}
      {const to=enc(tc.name,ts.name),fr=enc(o.c.name,o.s.name),l0=F.src&&F.src[fr];const why='הועבר ידנית במסך ההשוואה מהשורה "'+o.s.name+'"';
        if(l0)for(const q in vals)if(l0[q]){const go=whole?null:mv[q].map(x=>x.l);l0[q]=l0[q].map(SE).map(x=>{if(go){const k=go.indexOf(chLbl(x));if(k<0)return x;go.splice(k,1)}return x.w&&!/^(נבחר|הועבר) ידנית/.test(x.w)?x:{...x,w:why}})}}
      if(whole){redest(F,enc(o.c.name,o.s.name),enc(tc.name,ts.name));rm(o.c,o.s)}
      else cmpTake(F,o,take,mv,enc(tc.name,ts.name))}
    else if(op.t==='dl')cmpTake(F,op.o,op.take,op.mv,null);
    else if(op.t==='take'){const {d}=op;if(d.s.u)delete d.s.u[d.q];if(d.sv==null)delete d.s.m[d.q];else d.s.m[d.q]=d.sv}}
  for(const op of P.ops){const o=op.o;if(o&&o.each&&!o.spl&&!Object.keys(o.s.m||{}).some(q=>cmpV(o.s.m[q]))&&!(o.s.avg!=null&&o.s.avg!=='')){if(F.src)delete F.src[enc(o.c.name,o.s.name)];rm(o.c,o.s)}}
  saveFlow();rebuildAll();
  if(!cs.length){cmpClose();toast('✓ האפליקציה עודכנה',4000);return}
  CMP.st='busy';cmpRender();
  try{const r=await spCall(sheetIdOf(CMP.url)+'/values:batchUpdate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({valueInputOption:'USER_ENTERED',data:cs.map(c=>({range:"'"+SPTAB+"'!"+c.a1,values:[[cmpText(c)]]}))})});
    if(!CMP)return;if(!r.ok){CMP.err='האפליקציה עודכנה, אבל הכתיבה לגיליון נכשלה: '+(await spErr(r));CMP.st='err';cmpRender();return}
    cmpClose();toast(`✓ האפליקציה עודכנה ונכתבו ${cs.length} תאים לגיליון`,5000)}
  catch(e){if(!CMP)return;CMP.err='האפליקציה עודכנה, אבל הכתיבה לגיליון נכשלה: '+spAuthErr(e);CMP.st='err';cmpRender()}}
function cmpClick(e){if(!CMP)return;if(e.target.id==='cmpDlg'){cmpClose();return}const b=e.target.closest('[data-cmp]');if(!b)return;const a=b.dataset.cmp;
  if(a==='ok'){const [l,i]=b.dataset.k.split('|');cmpOkItem(l,+i);return}
  if(a==='unok'){const F=flowData();delete F.cmpOk;saveFlow();cmpLoad();return}
  if(a==='x')cmpClose();else if(a==='url'){CMP.st='url';cmpRender()}else if(a==='retry')cmpLoad();else if(a==='next')cmpPlan();else if(a==='pull'){try{applyFlowRows(CMP.rows,[],Date.now());rebuildAll();toast('✓ האפליקציה עודכנה מהגיליון',3500)}catch(_){toast('העדכון נכשל',3000)}cmpLoad()}else if(a==='back'){CMP.st='list';cmpRender()}else if(a==='apply')cmpApply();
  else if(a==='go'){const u=($('cmpUrl')||{}).value||'';if(!sheetIdOf(u)){toast('צריך להדביק את הקישור המלא לגיליון',3000);return}CMP.url=u.trim();cmpLoad()}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-cmpopen]');if(b)openCompare()});
document.addEventListener('click',e=>{if(!e.target.closest('[data-mpull]'))return;openCompare();if(CMP){CMP.auto=true;if(CMP.st==='list'&&CMP.rows){CMP.auto=false;try{applyFlowRows(CMP.rows,[],Date.now());rebuildAll();cmpClose();toast('✓ האפליקציה עודכנה מהגיליון',3500)}catch(_){toast('העדכון נכשל',3000)}}}});
// "more actions" in the top bar
// reset the house and plan it again; the state before is kept so it can come back
function houseBackup(){return {type:'backup',v:1,at:Date.now(),months:STATE.months.map(m=>monthDoc(m)),flow:FLOWDOC?clone(FLOWDOC):null,meta:{history:clone(STATE.history||[]),changes:clone(CHANGES),prefs:clone(PREFS)}}}
function houseReset(){if(!canEdit()||MODE!=='live')return;if(!confirm('לאפס את הבית ולהתחיל את התכנון מחדש?\nכל ההכנסות, ההוצאות, המגירות והסכומים יימחקו.\nהמצב הנוכחי יישמר, ואפשר יהיה לשחזר אותו מ"עוד פעולות".'))return;
  BAKDOC=houseBackup();queueSave('backup',BAKDOC);WZ=null;PREFS.noWz=0;wzAct('reset');renderMore();toast('הבית אופס. אפשר לשחזר את המצב הקודם מ"עוד פעולות"',4000)}
function houseRestore(){const k=BAKDOC;if(!k||!canEdit())return;if(!confirm('לשחזר את הבית למצב שהיה לפני האיפוס?\nמה שנבנה מאז האיפוס יימחק.'))return;
  if(WZ)wzPause();if(typeof closeEditor==='function')closeEditor();for(const m of STATE.months)queueSave(m.id,null);
  const ms=(k.months||[]).map(d=>normBlock(clone(d)));STATE={months:ms,history:clone(k.meta&&k.meta.history||[])};CHANGES=clone(k.meta&&k.meta.changes||[]);PREFS=Object.assign({},clone(k.meta&&k.meta.prefs||{}));viewIdx=0;
  for(const m of STATE.months)queueSave(m.id,monthDoc(m));FLOWDOC=k.flow?normFlow(clone(k.flow)):null;queueSave('flow',FLOWDOC?clone(FLOWDOC):null);saveMeta();
  queueSave('backup',null);BAKDOC=null;try{localStorage.removeItem(WZK)}catch(_){}renderTodo();rebuildAll();toast('✓ הבית שוחזר למצב שלפני האיפוס',3500)}
// plan the current month: what came in and what was paid this month. It is added to the months before
function monthPlan(){if(!canEdit()||MODE!=='live')return;if(LAY)exitLay();closeCardNow();if(panelObj)closePanelUI();closeAddUI();WZ={s:'mhi',ix:-1,ci:0,mon:true};wzBtnUpd();wzGo('mhi')}
document.addEventListener('click',e=>{const t=e.target.closest('#mReset,#mRestore,#mPlan');if(!t)return;if(t.id==='mReset')houseReset();else if(t.id==='mRestore')houseRestore();else monthPlan()});
function renderMore(){const b=$('moreBtn');if(b)b.hidden=!canEdit();const live=MODE==='live'&&!!user;
  const rs=$('mReset'),rb=$('mRestore'),mp=$('mPlan');if(rs)rs.hidden=!live;if(rb)rb.hidden=!(live&&BAKDOC&&BAKDOC.at);if(rb&&BAKDOC&&BAKDOC.at)rb.textContent='↩️ שחזור המצב האחרון (מלפני האיפוס, '+new Date(BAKDOC.at).toLocaleDateString('he-IL')+')';
  if(mp){mp.hidden=!live;const q=CURM();mp.textContent='🗓️ התחלת תכנון חודש '+HM[q%12]+' '+Math.floor(q/12)}const a=$('aiBtn');if(a)a.hidden=!(MODE==='live'&&user&&isAdminDev(user.uid))}
$('moreBtn').addEventListener('click',()=>{const m=$('moreMenu'),b=$('moreBtn');if(!canEdit()){m.hidden=true;return}m.hidden=!m.hidden;b.setAttribute('aria-expanded',!m.hidden);if(!m.hidden)m.style.top=(document.querySelector('.hud').offsetHeight+8)+'px'});
document.addEventListener('click',e=>{const m=$('moreMenu');if(!m||m.hidden)return;if(e.target.closest('#moreBtn'))return;if(e.target.closest('#moreMenu button')||!e.target.closest('#moreMenu')){m.hidden=true;$('moreBtn').setAttribute('aria-expanded','false')}},true);

// "what is missing this month": rows to check, bills that usually come and did not, bills with no charge
function misRows(F,t){const L=[];if(t==null)return L;const ok=new Set(F.mok||[]);
  for(const c of F.cats)for(const s of c.subs){const d=enc(c.name,s.name);if(ok.has(t+'|'+d)||/להתעלם/.test(d))continue;const has=q=>s.m[q]!=null&&s.m[q]!==''&&+s.m[q]!==0;if(has(t))continue;
    const p6=Array.from({length:6},(_,i)=>t-6+i).filter(has);if(p6.length<3)continue;
    const p12=Array.from({length:12},(_,i)=>t-12+i).filter(has),gs=p12.slice(1).map((q,i)=>q-p12[i]).sort((a,b)=>a-b),gap=gs.length?Math.max(1,gs[gs.length>>1]):1,last=p12[p12.length-1];
    if(t-last<gap)continue;L.push({d,name:c.name+' › '+s.name,exp:Math.round(sum(p6.map(q=>+s.m[q]))/p6.length),gap})}
  return L.sort((a,b)=>b.exp-a.exp)}
function misOpts(F,cur){const o=(v,t)=>`<option value="${esc(v)}"${v===cur?' selected':''}>${esc(t)}</option>`;
  return F.income.map(i=>o('i:'+i.name,'💰 '+i.name)).join('')+F.cats.map(c=>c.subs.map(s=>o(enc(c.name,s.name),'🧾 '+c.name+' › '+s.name)).join('')).join('')}
function fuForm(x){const f=x.fu||{};return `<div class="fuf" data-fuf="${esc(x.id)}" hidden><label class="f">מה צריך לעשות?<input type="text" data-fun="${esc(x.id)}" value="${esc(f.note||'')}" placeholder="למשל: להתקשר לחברה ולברר על החיוב"></label><label class="f">עד מתי? (לא חובה)<input type="date" data-fud="${esc(x.id)}" value="${esc(f.due||'')}"></label><div class="fxb"><button type="button" data-mis="fus:${esc(x.id)}">💾 שמירה</button>${x.fu?`<button type="button" data-mis="fux:${esc(x.id)}">↩️ להחזיר ל"לבדוק"</button>`:''}</div></div>`}
function misCard(V){const F=flowData();if(!F)return '';const t=V.mode==='avg'?V.L:V.mode,chk=(F.chk||[]).slice().sort((a,b)=>b.seq-a.seq),pin=F.pinv||[],mr=misRows(F,t);
  const n=chk.length+pin.length+mr.length;
  let h=`<div class="box mis" style="white-space:normal"><b>📋 מה חסר${t!=null?' ב'+esc(labelOf(t)):''}</b>`;
  if(!n)return h+'<div class="muted">הכול מסודר ✓ אין מה לבדוק.</div></div>';
  const fu=chk.filter(x=>x.fu),ch=chk.filter(x=>!x.fu),today=new Date().toISOString().slice(0,10);
  if(fu.length)h+=`<h4>🔁 בטיפול <small>(דברים שצריך לעשות לגביהם משהו)</small></h4>`+fu.sort((a,b)=>(a.fu.due||'9')<(b.fu.due||'9')?-1:1).map(x=>{const late=x.fu.due&&x.fu.due<=today;return `<div class="mrow${late?' late':''}"><div><b>${esc(x.label)}</b> <span class="n">${esc(fmt(x.amt))}</span><br><small>${esc(labelOf(x.seq))} · נכנס ל: ${esc(destLabel(x.row))}</small><div class="fun">📝 ${esc(x.fu.note||'בלי הערה')}${x.fu.due?`<br>${late?'⏰ הגיע הזמן לטפל':'📅 לטפל עד'} ${esc(x.fu.due.split('-').reverse().join('.'))}`:''}</div></div><div class="fxb"><button type="button" data-mis="ok:${esc(x.id)}">✓ טופל</button><button type="button" data-mis="fu:${esc(x.id)}">✏️ עריכה</button><select data-misd="${esc(x.id)}" aria-label="להעביר לשורה אחרת"><option value="">להעביר לשורה אחרת…</option>${misOpts(F,'')}</select></div>${fuForm(x)}</div>`}).join('');
  if(ch.length)h+=`<h4>⚠️ לבדוק <small>(נכנסו לפי ניחוש או לבירור)</small></h4>`+ch.map(x=>`<div class="mrow"><div><b>${esc(x.label)}</b> <span class="n">${esc(fmt(x.amt))}</span><br><small>${esc(labelOf(x.seq))} · נכנס ל: ${esc(destLabel(x.row))}${x.note?' · '+esc(x.note):''}</small></div><div class="fxb"><button type="button" data-mis="ok:${esc(x.id)}">בדקתי ✓</button><button type="button" data-mis="fu:${esc(x.id)}">🔁 לטיפול המשך</button><select data-misd="${esc(x.id)}" aria-label="להעביר לשורה אחרת"><option value="">להעביר לשורה אחרת…</option>${misOpts(F,'')}</select></div>${fuForm(x)}</div>`).join('');
  if(mr.length)h+=`<h4>⏳ לא הגיע עדיין <small>(בדרך כלל יש כאן סכום)</small></h4>`+mr.map(x=>`<div class="mrow"><div><b>${esc(x.name)}</b> <small>בדרך כלל כ-<span class="n">${esc(fmt(x.exp))}</span>${x.gap>1?' · מגיע כל '+x.gap+' חודשים':''}</small></div><div class="fxb"><button type="button" data-mis="nok:${t}|${esc(x.d)}">לא צריך החודש</button></div></div>`).join('');
  if(pin.length)h+=`<h4>🧾 חשבוניות בלי חיוב <small>(לא נמצא להן חיוב באשראי או בבנק)</small></h4>`+pin.map(x=>`<div class="mrow"><div><b>${esc(x.sup||'חשבונית')}</b> <span class="n">${esc(fmt(x.amt))}</span><br><small>${x.no?'מספר צרכן '+esc(x.no):''}${x.period?' · '+esc(x.period):x.date?' · '+esc(x.date):''}</small></div><div class="fxb"><select data-mispr="${esc(x.id)}" aria-label="לאיזו שורה"><option value="">לבחור שורה…</option>${misOpts(F,x.row||'')}</select><button type="button" data-mis="pin:${esc(x.id)}">להכניס בכל זאת</button><button type="button" data-mis="pdel:${esc(x.id)}">🗑</button></div></div>`).join('');
  return h+'</div>'}
function misAfter(){saveFlow();rebuildAll()}
const misVal=r=>q=>r.u&&r.u[q]!=null&&r.u[q]!==''?+r.u[q]:+r.m[q]||0;
function misAddTo(F,d,q,a){const r=upRow(F,d,true);if(!r)return;r.u=r.u&&typeof r.u==='object'?r.u:{};r.u[q]=Math.round((misVal(r)(q)+a)*100)/100;r.m[q]=r.u[q]}
document.addEventListener('click',e=>{const b=e.target.closest('[data-mis]');if(!b||!canEdit())return;const F=ensureFlow(),[a,...rest]=b.dataset.mis.split(':'),id=rest.join(':');
  if(a==='fu'){const f=document.querySelector(`[data-fuf="${CSS.escape(id)}"]`);if(f){f.hidden=!f.hidden;if(!f.hidden){const i=f.querySelector('input');i&&i.focus()}}return}
  if(a==='fus'||a==='fux'){const x=(F.chk||[]).find(y=>y.id===id);if(!x)return;
    if(a==='fux')delete x.fu;else{const n=document.querySelector(`[data-fun="${CSS.escape(id)}"]`),d=document.querySelector(`[data-fud="${CSS.escape(id)}"]`);x.fu={note:(n&&n.value||'').trim().slice(0,300),due:d&&/^\d{4}-\d\d-\d\d$/.test(d.value)?d.value:'',at:Date.now()};toast('✓ נשמר ברשימת "בטיפול"',2500)}}
  else if(a==='ok')F.chk=(F.chk||[]).filter(x=>x.id!==id);
  else if(a==='nok'){F.mok=(F.mok||[]).concat(id).slice(-200)}
  else if(a==='pdel')F.pinv=(F.pinv||[]).filter(x=>x.id!==id);
  else if(a==='pin'){const x=(F.pinv||[]).find(y=>y.id===id);if(!x)return;const sel=document.querySelector(`[data-mispr="${CSS.escape(id)}"]`),d=sel&&sel.value||x.row;if(!d){toast('צריך לבחור לאיזו שורה להכניס',3000);return}
    const q=upSeq(upDate(x.date));if(q==null){toast('אין בחשבונית תאריך שאפשר להבין',3000);return}misAddTo(F,d,q,x.amt);
    if(x.no&&d.startsWith('e:')){F.props=(F.props||[]).filter(p=>!(p.fam===x.fam&&p.no===x.no));F.props.push({fam:x.fam,no:x.no,sup:x.sup,addr:x.addr,row:d})}
    F.pinv=F.pinv.filter(y=>y.id!==id);normFlow(F);toast('✓ נכנס ל'+labelOf(q),3000)}
  else return;misAfter()});
document.addEventListener('change',e=>{const el=e.target;if(!el.dataset||!el.dataset.misd||!canEdit())return;const F=ensureFlow(),x=(F.chk||[]).find(y=>y.id===el.dataset.misd);let d=el.value;if(!x||!d||d===x.row)return;
  const r=upRow(F,x.row,false);if(r){r.u=r.u&&typeof r.u==='object'?r.u:{};r.u[x.seq]=Math.round((misVal(r)(x.seq)-x.amt)*100)/100;r.m[x.seq]=r.u[x.seq]}
  const inc=d.startsWith('i:')!==x.row.startsWith('i:');misAddTo(F,d,x.seq,inc?-x.amt:x.amt);
  F.chk=F.chk.filter(y=>y!==x);normFlow(F);toast('✓ הועבר ל'+destLabel(d),3000);misAfter()});
// the editor section
function flowImportForm(){return FB&&MODE==='live'?`<div class="opt"><h3>מהגיליון</h3><p class="muted">הסנכרון האוטומטי שולח עכשיו גם את הלשוניות "פירוט הוצאות" ו"מאזן כספים". אם הסנכרון הוגדר לפני העדכון הזה, מעתיקים שוב את הקוד (בחלק "ייבוא, גיבוי ופרטיות") ומדביקים אותו ב-Apps Script במקום הקוד הישן. אפשר גם לייבא פעם אחת עכשיו:</p><label class="f">קישור לגיליון<input type="url" id="flowUrl" dir="ltr" placeholder="https://docs.google.com/spreadsheets/d/..." value="${esc(localStorage.getItem('money-house:sheet')||'')}"></label><button class="tbtn main" type="button" data-act="importFlow">ייבוא ההכנסות וההוצאות מהגיליון</button><div class="msg" id="flowMsg"></div></div>`:''}
function flowSec(){const F=flowData(),V=FV;
  if(!F)return `<p class="muted">כאן מזינים את ההכנסות וההוצאות החודשיות, והן מופיעות במתחם שמתחת למרכז הבית.</p>${canEdit()?'<div class="fxb main"><button type="button" data-upl="1">📄 העלאת קבצים: אשראי, בנק, תלושים, פנסיה</button></div>':''}<button class="sbtn" type="button" data-act="flowstart">להתחיל עם קטגוריות בסיסיות</button>`+flowImportForm();
  const mode=V?V.mode:'avg',ms=V?V.ms:[],avg=mode==='avg';
  let h=`<p class="muted">${F.sheetAt?'הנתונים מגיעים מהגיליון (עדכון אחרון: '+esc(new Date(F.sheetAt).toLocaleString('he-IL'))+'). סכום שמשנים כאן יוחלף בסנכרון הבא. סימוני 🔒 ושורות שנוספו כאן נשמרים.':'הנתונים נשמרים כאן באפליקציה.'}</p>
  <label class="f">הסכומים שמוצגים ונערכים<select id="fmode">${['avg',...ms.slice().reverse()].map(s=>`<option value="${s}"${s===mode?' selected':''}>${s==='avg'?'ממוצע חודשי (36 החודשים האחרונים)':esc(labelOf(s))}</option>`).join('')}</select></label>
  ${avg?'<p class="muted">בממוצע: שדה ריק = חישוב אוטומטי מהחודשים (המספר האפור). מספר שרושמים קובע את הממוצע ידנית.</p>':''}<b>💰 מקורות הכנסה</b><p class="muted">רושמים סכום נטו: מה שנכנס בפועל לחשבון הבנק, אחרי מס, ביטוח לאומי, פנסיה וקרן השתלמות. לא ברוטו.</p>`;
  h+=F.income.map((x,i)=>`<div class="erow">${inp(`F:income.${i}.name`,x.name,{ph:'שם',al:'מקור הכנסה'})}${inp(avg?`F:income.${i}.exp`:`F:income.${i}.m.${mode}`,avg?x.exp:x.m[mode],{t:'n',cls:'amt',ph:avg?'סכום נטו':String(x.exp||0),al:avg?'צפי חודשי נטו':'בפועל נטו'})}${delB(`F:income.${i}`,'מחיקת '+x.name)}</div>`).join('')+addB('F:income',{name:'',exp:0,m:{},man:true},'מקור הכנסה');
  h+='<b>🧾 הוצאות</b>'+F.cats.map((c,ci)=>`<div class="cat"><input class="cname" data-k="F:cats.${ci}.name" value="${esc(c.name)}" aria-label="שם הקטגוריה">${c.subs.map((s,si)=>{const k=`F:cats.${ci}.subs.${si}`,vv=V&&V.cats[ci]&&V.cats[ci].subs[si];
    return `<div class="erow">${inp(k+'.name',s.name,{ph:'שם',al:'שם'})}${inp(avg?k+'.avg':k+'.m.'+mode,avg?s.avg:s.m[mode],{t:'n',cls:'amt',ph:avg&&vv?String(vv.auto):'0',al:'סכום'})}${delB(k,'מחיקת '+s.name)}<label class="chk fl"><input type="checkbox" data-k="${k}.lock" data-t="b"${vv&&vv.lock?' checked':''}> 🔒 הפקדה לחיסכון (עוברת לחדר הנעול)</label></div>`}).join('')}${addB(`F:cats.${ci}.subs`,{name:'',man:true,lock:false,m:{}},'שורה')}<button class="sbtn danger" type="button" data-act="del" data-k="F:cats.${ci}">מחיקת הקטגוריה</button></div>`).join('')+addB('F:cats',{name:'קטגוריה חדשה',man:true,subs:[]},'קטגוריה');
  return h+flowImportForm()}
function starterFlow(){const C=(name,subs)=>({name,man:true,subs:subs.map(n=>({name:n,man:true,m:{}}))});
  return {type:'flow',v:1,income:[{name:'משכורת',exp:0,m:{},man:true}],cats:[C('רכב',['דלק','ביטוח רכב','טיפולים']),C('תקשורת',['סלולר','אינטרנט']),C('הוצאות קבועות',['שכר דירה / משכנתא','ארנונה','חשמל','מים']),C('קניות',['סופר','ביגוד']),C('בריאות',['ביטוחי בריאות']),C('פנאי וחופשות',['אוכל בחוץ','חופשות']),C('חיסכון',['הפקדה לקופת גמל'])]}}
async function importFlow(url,msgEl){const say=(t,ok)=>{msgEl.textContent=t;msgEl.style.background=ok?'#e2f6e7':''};
  const m=String(url||'').match(/\/d\/([a-zA-Z0-9_-]{20,})/);if(!m){say('הדביקו את הקישור המלא לגיליון.');return}say('מתחבר לגיליון…');
  const rg=["'פירוט הוצאות'!A1:GZ600"].map(x=>'ranges='+encodeURIComponent(x)).join('&');
  const go=async force=>{const t=await sheetToken(force);return fetch(`https://sheets.googleapis.com/v4/spreadsheets/${m[1]}/values:batchGet?${rg}`,{headers:{Authorization:'Bearer '+t}})};
  let r;try{r=await go(false);if(r.status===401)r=await go(true)}catch(e){say('לא הצלחנו לקבל אישור מ-Google ('+(e&&e.code||'שגיאה')+').');return}
  if(!r.ok){let msg='';try{msg=(await r.json()).error.message||''}catch(_){}say(r.status===400?'לא מצאנו בגיליון את הלשונית "פירוט הוצאות".':r.status===403&&/has not been used|disabled/i.test(msg)?'צריך להפעיל בפרויקט את הרשות לקריאת גיליונות (Google Sheets API).':'שגיאה בקריאת הגיליון ('+r.status+').');return}
  const j=await r.json(),vr=j.valueRanges||[];const nf=applyFlowRows((vr[0]||{}).values||[],(vr[1]||{}).values||[],Date.now());
  if(!nf){say('לא מצאנו בלשוניות את המבנה המוכר (עמודה "קטגוריה" וחודשים בשורה הראשונה).');return}
  localStorage.setItem('money-house:sheet',url.trim());rebuildAll();renderEditor();say(`יובאו ${nf.income.length} מקורות הכנסה ו-${nf.cats.length} קטגוריות הוצאה.`,true)}
document.addEventListener('click',e=>{if(e.target.closest('[data-upl]'))openUpload()});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-act=importFlow]');if(!b)return;b.disabled=true;try{await importFlow($('flowUrl').value,$('flowMsg'))}finally{b.disabled=false}});
/* ---------- uploading files: credit card and bank statements, payslips, pension reports. Excel and CSV are read here in the browser; PDF and pictures go to the AI server the admin set up. Nothing enters the house before the user approves ---------- */
const UPMAX=15e6;let XLSXP=null,AICFG=null,UP=null;
const loadXLSX=()=>XLSXP||(XLSXP=new Promise((ok,no)=>{if(window.XLSX)return ok(window.XLSX);const s=document.createElement('script');s.src='vendor/xlsx.full.min.js';s.onload=()=>ok(window.XLSX);s.onerror=()=>{XLSXP=null;no(new Error('xlsx'))};document.head.appendChild(s)}));
function upDate(v){if(v==null||v==='')return null;
  if(typeof v==='number'){if(v>20000&&v<80000){const d=new Date(Math.round((v-25569)*864e5));return {y:d.getUTCFullYear(),m:d.getUTCMonth()+1,d:d.getUTCDate()}}return null}
  const s=String(v).trim();let m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);if(m)return {y:+m[1],m:+m[2],d:+m[3]};
  m=s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2}|\d{4})\b/);if(m){let y=+m[3];if(y<100)y+=2000;return {y,m:+m[2],d:+m[1]}}
  m=s.match(/^(\d{1,2})[\/.\-](\d{4})$/);if(m)return {y:+m[2],m:+m[1],d:1};return null}
const upSeq=d=>d&&d.m>=1&&d.m<=12&&d.y>1990&&d.y<2100?d.y*12+d.m-1:null;
function upNum(v){if(v==null||v==='')return null;if(typeof v==='number')return isFinite(v)?v:null;let s=String(v).replace(/[₪$€,\s\u200e\u200f\u202a-\u202e]/g,'');let neg=false;
  if(/^\(.*\)$/.test(s)){neg=true;s=s.slice(1,-1)}if(/-$/.test(s)){neg=true;s=s.slice(0,-1)}if(!/^-?\d+(\.\d+)?$/.test(s))return null;const x=+s;return neg?-x:x}
const mkOf=d=>String(d||'').toLowerCase().replace(/\d+/g,' ').replace(/[^\u05d0-\u05eaa-z&' ]/g,' ').replace(/\s+/g,' ').trim().split(' ').slice(0,3).join(' ')||String(d||'').trim();
const CARDRX=/ויזה|visa|ישראכרט|isracard|מסטרקרד|מאסטרקארד|mastercard|(^|\s)כאל(\s|$)|\bcal\b|מקס איט|max\b|לאומי קארד|אמריקן אקספרס|amex|דיינרס|diners|כרטיס(י)? אשראי|חיוב כרטיס|חיוב לכרטיס/i;
const XFERRX=/העברה בין חשבונות|העברה לחשבון שלי|פיקדון|פקדון|הפקדה לחיסכון|תכנית חיסכון|העברה מחשבון/;
// a sheet: find the header row (a date, a description and an amount), then read the rows under it. A new header row further down starts another table
function upSheet(rows,fname){const out=[];let C=null,card=false;
  const hdr=r=>{const H=(r||[]).map(x=>String(x??'').replace(/\s+/g,' ').trim());const f=(rx,no)=>H.findIndex((h,i)=>h&&h.length<40&&rx.test(h)&&!(no&&no.includes(i)));
    const ds=f(/שם בית ה?עסק|בית ה?עסק|שם ה?עסק|תיאור|תאור|פירוט|הפעולה|סוג פעולה|פרטים|description/i);const dc=f(/תאריך ה?חיוב|מועד ה?חיוב/),dx=f(/תאריך ה?עסקה|תאריך ה?רכישה|תאריך ביצוע/),dg=f(/תאריך|date/i,[dc]),dt=dx>=0?dx:dg>=0?dg:dc;
    const chg=f(/סכום ה?חיוב|לחיוב|חיוב בש|סכום בש"?ח/),db=f(/^חובה|חובה$|^בחובה/),cr=f(/זכות/),am=chg>=0?chg:f(/סכום|amount/i,[db,cr]);
    if(ds<0||dt<0||(am<0&&db<0&&cr<0))return null;return {ds,dt,dc:dc!==dt?dc:-1,am,db,cr,cat:f(/ענף|קטגוריה|category/i),card:chg>=0||/בית ה?עסק/.test(H[ds])}};
  for(const r of rows){const h=hdr(r);if(h){C=h;card=h.card;continue}if(!C||!r)continue;
    const d=upDate(r[C.dt]),dC=C.dc>=0?upDate(r[C.dc]):null,desc=String(r[C.ds]??'').replace(/\s+/g,' ').trim(),seq=upSeq(d);if(seq==null||!desc||/סה"?כ|סך הכל|total/i.test(desc))continue;
    let amt=null,dir='out';if(C.db>=0||C.cr>=0){const a=upNum(r[C.db]),b=upNum(r[C.cr]);if(a)amt=Math.abs(a);else if(b){amt=Math.abs(b);dir='in'}}
    if(amt==null&&C.am>=0){const a=upNum(r[C.am]);if(a==null||!a)continue;if(card)amt=a;else{amt=Math.abs(a);dir=a<0?'out':'in'}}
    if(!amt)continue;out.push({seq,seqT:seq,seqC:dC?upSeq(dC):null,date:`${d.d}/${d.m}/${d.y}`,desc,amt:Math.round(amt*100)/100,dir,hint:C.cat>=0?String(r[C.cat]??'').trim():'',card})}
  const isCard=out.length&&out.filter(x=>x.card).length>out.length/2;
  return {kind:isCard?'credit':'bank',items:out.map(({card,...x})=>({...x,type:isCard?(x.amt<0?'refund':'expense'):null})),balances:[]}}
async function upLocal(file){const XL=await loadXLSX();const buf=new Uint8Array(await file.arrayBuffer());let wb;
  if(/\.(csv|txt)$/i.test(file.name)){let t;try{t=new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch(_){t=new TextDecoder('windows-1255').decode(buf)}wb=XL.read(t.replace(/^\ufeff/,''),{type:'string',raw:true})}
  else wb=XL.read(buf,{type:'array',cellDates:false});
  const all={kind:'bank',items:[],balances:[]};let nc=0;
  for(const n of wb.SheetNames){const rows=XL.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:true,defval:''});const r=upSheet(rows,file.name);if(r.kind==='credit')nc+=r.items.length;all.items.push(...r.items)}
  if(nc>all.items.length/2){all.kind='credit';for(const x of all.items)x.type=x.dir==='in'||x.amt<0?'refund':'expense'}
  return all}
// AI for PDF and pictures: the admin's server holds the key; the app only knows its address
let AICERR='';
async function aiCfg(){if(AICFG)return AICFG;if(!(FB&&MODE==='live'&&user))return null;AICERR='';
  for(const src of ['server','default']){try{const d=await INFO().doc('ai').get(src==='server'?{source:'server'}:undefined);const x=d&&d.exists&&d.data();if(x&&x.url){AICFG=x;break}if(d&&!d.exists){AICERR='none';break}}catch(e){AICERR=(e&&e.code)||'error'}}return AICFG}
function fileB64(file){return new Promise((ok,no)=>{const fr=new FileReader();fr.onload=()=>ok(String(fr.result).split(',')[1]||'');fr.onerror=()=>no(fr.error);fr.readAsDataURL(file)})}
async function imgB64(file){const url=URL.createObjectURL(file);try{const im=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=url});
  const s=Math.min(1,2000/Math.max(im.naturalWidth,im.naturalHeight));const c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*s);c.height=Math.round(im.naturalHeight*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.86).split(',')[1]}finally{URL.revokeObjectURL(url)}}
const AIERR={auth:'לא הצלחנו לאמת את החשבון שלך. נסו להתנתק ולהתחבר שוב.',blocked:'החשבון חסום.',limit:'הגעת למספר הקבצים המקסימלי החודש. אפשר להמשיך בחודש הבא.',glimit:'הגענו למכסה החודשית של כל המשתמשים. פנו למנהל האפליקציה.',nokey:'מנהל האפליקציה עוד לא סיים להגדיר את הבינה המלאכותית.',big:'הקובץ גדול מדי.',long:'הקובץ ארוך מדי לקריאה אחת. נסו לפצל אותו לכמה קבצים קטנים.',refused:'הבינה המלאכותית לא הסכימה לקרוא את הקובץ.',read:'לא הצלחנו לקרוא את הקובץ. אם הוא מוגן בסיסמה, פתחו אותו ושמרו עותק בלי סיסמה.',api:'שירות הבינה המלאכותית לא ענה כרגע. נסו שוב בעוד כמה דקות.'};
const aiOff=()=>FB&&MODE==='live'?(AICERR&&AICERR!=='none'?'לא הצלחנו לקרוא את הגדרות הבינה המלאכותית (קוד: '+AICERR+'). כדאי לרענן את הדף ולנסות שוב.':(user&&isAdminDev(user.uid)?'הבינה המלאכותית עוד לא מוגדרת באתר. לוחצים על העיגול עם האות שלך למעלה ← "🤖 בינה מלאכותית לקריאת קבצים" ← "שמירה ובדיקה". ':'')+'קריאת PDF ותמונות עוד לא הופעלה על ידי מנהל האפליקציה. בינתיים אפשר להעלות קובצי אקסל או CSV (מורידים אותם מאתר הבנק או חברת האשראי).'):'קריאת PDF ותמונות עובדת רק כשמחוברים עם חשבון Google.';
async function upAI(file){const isImg=/^image\//.test(file.type);if(!await aiCfg())throw new Error(aiOff());return aiSend({name:file.name,mime:isImg?'image/jpeg':'application/pdf',data:isImg?await imgB64(file):await fileB64(file)})}
// one document to the AI server: a PDF, a picture, or the text of an email
async function aiSend(req){const cfg=await aiCfg();if(!cfg)throw new Error(aiOff());const F=flowData()||{income:[],cats:[]};
  const body=JSON.stringify({t:await firebase.auth().currentUser.getIdToken(),...req,cats:F.cats.map(c=>({n:c.name,s:c.subs.map(s=>s.name)})),inc:F.income.map(i=>i.name)});
  // the server answers with JSON; a web page instead means Google stopped the script before it ran, so say which case it is
  let j,txt='',st=0;for(let k=0;k<2&&!j;k++){try{const r=await fetch(cfg.url,{method:'POST',body});st=r.status;txt=await r.text();try{j=JSON.parse(txt)}catch(_){}}catch(_){txt='';st=0}if(!j&&k===0)await new Promise(ok=>setTimeout(ok,2500))}
  if(!j){const ad=user&&isAdminDev(user.uid),t=txt.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
    if(!st)throw new Error('אין חיבור לשרת הבינה המלאכותית. בדקו את החיבור לאינטרנט ונסו שוב.');
    if(/authoriz|הרשא|permission/i.test(t))throw new Error(ad?'Google צריך שתאשר/י מחדש את קוד השרת. ב-Apps Script: בוחרים למעלה את הפונקציה doGet, לוחצים Run (פירוש: "הפעלה") ומאשרים את ההרשאות. אחר כך מעלים שוב את הקובץ.':'שרת הבינה המלאכותית מחכה לאישור של מנהל האפליקציה. נסו שוב מאוחר יותר.');
    if(/too many times|quota|limit/i.test(t))throw new Error('Google הגביל זמנית את שרת הבינה המלאכותית (יותר מדי בקשות). נסו שוב בעוד כמה דקות, וקובץ אחד בכל פעם.');
    throw new Error('שרת הבינה המלאכותית החזיר תשובה לא תקינה (קוד '+st+')'+(ad&&t?': '+t.slice(0,160):'')+'. נסו שוב, וקובץ אחד בכל פעם.')}
  if(!j||!j.ok)throw new Error(AIERR[j&&j.err]||'קריאת הקובץ נכשלה.');UP&&(UP.quota={used:j.used,limit:j.limit});
  const d=j.data||{};const items=(d.items||[]).map(x=>{const dd=upDate(x.date),dc=x.cdate?upDate(x.cdate):null,sT=upSeq(dd),sC=dc?upSeq(dc):null;return {seq:sT??sC,seqT:sT,seqC:sC,date:dd?`${dd.d}/${dd.m}/${dd.y}`:String(x.date||''),desc:String(x.desc||'').trim(),amt:Math.round((+x.amount||0)*100)/100,dir:x.dir==='in'?'in':'out',type:x.type||null,aiCat:x.cat||'',aiSub:x.sub||''}}).filter(x=>x.seq!=null&&x.amt&&x.desc);
  if(d.kind==='payslip'){const pen=items.filter(x=>x.type==='pension'),sal=items.find(x=>x.type==='salary');const t=sum(pen.map(x=>x.amt));
    if(sal&&t)items.push({seq:sal.seq,seqT:sal.seqT,seqC:sal.seqC,date:sal.date,desc:'הפרשות לפנסיה ולגמל מהמשכורת',amt:t,dir:'in',type:'salgross'})}
  const iv=d.invoice,inv=d.kind==='invoice'&&iv&&+iv.amount>0?{sup:String(iv.supplier||'').trim(),no:String(iv.consumer||'').replace(/[^\dA-Za-z-]/g,''),addr:String(iv.address||'').trim(),amt:Math.round(+iv.amount*100)/100,date:String(iv.date||''),period:String(iv.period||'').trim()}:null;
  return {raw:d,kind:d.kind||'other',items:inv?[]:items,invoice:inv,balances:(d.balances||[]).filter(b=>+b.amount>0).map(b=>({name:String(b.name||'').trim(),company:String(b.company||'').trim(),product:b.product||'other',amt:Math.round(+b.amount),date:b.date||''}))}}
// classification: what the user approved before comes first, then the kind of row, then the names of businesses
const UPG=[
  [/חברת החשמל|הוט אנרג|אנרג'י|electra power|סלקום אנרג|פרטנר אנרג|(^|\s)חשמל(\s|$)|electric/i,/קבוע|חשמל|דיור|בית/,'הוצאות קבועות','חשמל',/חשמל/],
  [/סלקום|פרטנר|partner|הוט מובייל|hot mobile|(^|\s)הוט(\s|$)|\bhot\b|בזק|\byes\b|גולן טלקום|רמי לוי תקשורת|פלאפון|pelephone|אקספון|xfone|019|012 |013 |וואלה מובייל|we4g|cellcom/i,/תקשורת|סלול|אינטרנט|טלפון/,'תקשורת','סלולר ואינטרנט',/סלול|אינטרנט|טלפון|תקשורת/],
  [/netflix|נטפליקס|spotify|ספוטיפיי|youtube|יוטיוב|apple\.com|icloud|google|disney|דיסני|amazon prime|chatgpt|openai|anthropic|claude/i,/תקשורת|מנוי/,'תקשורת','מנויים',/מנוי|סטרימ/],
  [/מכבי|כללית|מאוחדת|לאומית|סופר.?פארם|super.?pharm|\bbe\b|גוד פארם|בית מרקחת|רופא|מרפא|קופת חולים|אופטי|שיניים|דנטל|פיזיותרפ/i,/בריאות|רפוא/,'בריאות','רפואה ותרופות',/רפוא|תרופ|פארם/],
  [/ביטוח רכב|ביטוח חובה|רכב חובה|רכב מקיף|מקיף רכב/,/רכב|תחבור/,'רכב','ביטוח רכב',/ביטוח/],
  [/ביטוח|הראל|מגדל|הפניקס|כלל ביטוח|מנורה|איילון|aig|שירביט|wesure|ליברה|libra/i,/ביטוח|בריאות/,'ביטוחים','ביטוחים',/^ביטוח/],
  [/סופרגז|אמישראגז|פזגז|פז גז|דור גז|גז /,/קבוע|גז|דיור|בית/,'הוצאות קבועות','גז',/גז/],
  [/(^|\s)פז(\s|$)|דלק|סונול|דור אלון|\bten\b|טן |yellow|ילו |סדש|תדלוק|דלקן/i,/רכב|תחבור/,'רכב','דלק',/דלק/],
  [/פנגו|pango|סלופארק|cellopark|חני|כביש 6|כביש חוצה|דרך ארץ|מנהרות הכרמל|נתיבי איילון/i,/רכב|תחבור/,'רכב','חניה וכבישי אגרה',/חני|כביש|אגרה/],
  [/מוסך|צמיג|רישוי|טסט|מכון רישוי|חלפים|ליסינג/,/רכב|תחבור/,'רכב','טיפולים ורישוי',/טיפול|מוסך|רישוי/],
  [/רב.?קו|rav.?kav|רכבת ישראל|אגד|מטרופולין|אפיקים|קווים|gett|גט טקסי|יאנגו|yango|uber|מונית|מוניות|בירד|bird|lime/i,/רכב|תחבור/,'רכב','תחבורה ציבורית ומוניות',/תחבור|ציבור|מונית/],
  [/איקאה|ikea|\bace\b|אייס|הום סנטר|home center|ביתילי|נעמן|מקס סטוק|max stock|ksp|\bbug\b|באג|ebay|איביי|aliexpress|עלי אקספרס|amazon|אמזון|temu|טמו|שקם אלקטריק|מחסני חשמל|אלקטרה|טמבור|ריהוט/i,/צרכנות|קניות|בית/,'קניות','לבית וקניות אונליין',/בית|אונליין|כלי/],
  [/תאגיד|מי אביבים|מי שבע|הגיחון|מי כרמל|מי רעננה|מים /,/קבוע|מים|דיור|בית/,'הוצאות קבועות','מים',/מים/],
  [/ארנונה|עיריי|עיריית|מועצה/,/קבוע|ארנונה|דיור|בית/,'הוצאות קבועות','ארנונה',/ארנונה/],
  [/ועד בית|ועד הבית/,/קבוע|דיור|בית/,'הוצאות קבועות','ועד בית',/ועד/],
  [/שכר דירה|שכירות|משכנתא|משכנתה/,/תשלומים על|דירה|דיור|משכנת|נכס|קבוע/,'הוצאות קבועות','שכר דירה / משכנתא',/דירה|משכנת|שכירות/],
  [/גן ילדים|גני ילדים|גנון|מעון|מעונות|צהרון|בית ספר|בי"ס|ביה"ס|חוג|קייטנ|שמרטף|משרד החינוך|אגרת|תלבושת|טויס|toys|בייבי|baby|שילב|ספרים|סטימצקי|צומת ספרים/i,/ילד|גן|חינוך|חוג/,'ילדים וחינוך','גן, בית ספר וחוגים',/גן|חוג|חינוך|ספר/],
  [/זארה|zara|קסטרו|castro|פוקס|fox|h&m|רנואר|גולף|תמנון|אמריקן איגל|נעלי|shein|שיין|terminal x|טרמינל|nike|נייקי|adidas|אדידס|הודיס|מנגו|mango|ביגוד|אופנה|next/i,/ביגוד|צרכנות|קניות/,'קניות','ביגוד והנעלה',/ביגוד|בגד|נעל/],
  [/מלון|hotel|booking|בוקינג|airbnb|אל על|el al|ישראייר|ארקיע|wizz|ryanair|טיסה|טיסות|נופש|צימר|איסתא|issta|expedia/i,/הוואי|פנאי|חופש|נופש/,'פנאי וחופשות','חופשות',/חופש|נופש|טיס/],
  [/מסעד|קפה|cafe|coffee|ארומה|aroma|גרג|מקדונלד|mcdonald|בורגר|burger|פיצ|pizza|דומינו|wolt|וולט|תן ביס|10bis|סושי|שווארמ|פלאפל|גלידה|יס פלאנט|סינמה|cinema|הופעה|כרטיסים|eventim|פאב/i,/הוואי|פנאי|חופש|בילוי|מסעד/,'פנאי וחופשות','אוכל בחוץ ובילויים',/אוכל|מסעד|בחוץ|בילוי/],
  [/שופרסל|רמי לוי|יוחננוף|ויקטורי|מגה |אושר עד|טיב טעם|יינות ביתן|חצי חינם|סופר|מכולת|מרכול|קרפור|carrefour|am:pm|ampm|פרש מרקט|זול ובגדול|קשת טעמים|ירקות|פירות|מאפי|קצבי|נתיב החסד|סטופ מרקט|מעדני|מינימרקט|מרקט|(^|\s)שוק|מחסני השוק|מאפה|מאפיית|סיטונאות מזון|הירק|פירות וירקות/i,/צרכנות|קניות|סופר|מזון|מכולת/,'קניות','סופר ומזון',/סופר|מזון|מכולת/],
  [/תרומ|צדקה|מעשר|עמותה|ע"ר|הצלה|יד לאחים|יד עזרא|חסד|גמ"ח|ישיבה|תורה|ישיבת|בית כנסת|כולל |קופת העיר|נדרים פלוס/,/מעשר|תרומ|צדק/,'מעשרות ותרומות','תרומות',/תרומ|מעשר|צדק/],
  [/עמלה|עמלת|דמי ניהול חשבון|ריבית חובה|דמי כרטיס/,/בנק|עמל/,'בנק ועמלות','עמלות וריביות',/עמל|ריבית/],
  [/^\b$/,/רכב|תחבור/,'רכב','רכב - שונות',/שונות|כללי/],
  [/^\b$/,/הוואי|פנאי|בילוי/,'פנאי וחופשות','פנאי ובידור',/פנאי|בידור|בילוי/],
  [/משיכת מזומן|כספומט|\batm\b|משיכה מבנקט/i,/מזומן/,'מזומן','משיכות מזומן',/מזומן/]];
// the card company's own category for a row (Max, Isracard, Cal), when the business name says nothing
const HINTS=[[/מזון|צריכה|סופרמרקט/,'סופר ומזון'],[/מסעדות|קפה|ברים|מזון מהיר/,'אוכל בחוץ ובילויים'],[/אופנה|הלבשה|הנעלה/,'ביגוד והנעלה'],[/רפואה|מרקחת|פארם/,'רפואה ותרופות'],[/^ביטוח/,'ביטוחים'],[/תקשורת/,'סלולר ואינטרנט'],[/מחשבים|אלקטרוניקה|ריהוט|לבית|כלי בית/,'לבית וקניות אונליין'],[/תחבורה|רכב/,'רכב - שונות'],[/דלק/,'דלק'],[/פנאי|בידור|ספורט/,'פנאי ובידור'],[/תיירות|טיסות|מלונ/,'חופשות'],[/עמלות|מוצרי m_a_x|דמי כרטיס/,'עמלות וריביות'],[/תרומ|צדקה|עמות/,'תרומות'],[/חינוך|ילדים|צעצוע/,'גן, בית ספר וחוגים']];
const TAXRX=/מס הכנסה|רשות המסים|ביטוח לאומי|מע"?מ|מס רכישה|מס שבח|מקדמות מס/,SALRX=/משכורת|שכר עבודה|^שכר|salary|משכ'/i,PENRX=/פנסי|גמל|השתלמות|מקפת|אלטשולר|מיטב|מור גמל|אנליסט|ילין|פסגות|הלמן|אינפיניטי|מנורה.*פנסי|הראל.*פנסי|מגדל.*(פנסי|גמל)|כלל.*(פנסי|גמל)|הפניקס.*(פנסי|גמל)/;
const fcFind=(F,rx)=>F.cats.find(c=>rx.test(c.name));
const enc=(c,s)=>'e:'+c+'|'+s;
function expDest(F,catRx,nc,ns,srx,desc){const c=fcFind(F,catRx);if(!c)return enc(nc,ns);const w=mkOf(desc||'').split(' ')[0];const s=(w&&w.length>2&&c.subs.find(x=>x.name.includes(w)))||c.subs.find(x=>srx.test(x.name));return enc(c.name,s?s.name:ns)}
function upBase(it,F,kind){const k=mkOf(it.desc);if(F.learn&&F.learn[k])return {d:F.learn[k],how:'learn'};
  const t=it.type,d=it.desc,h=it.hint||'';
  if(t==='card_bill'||(kind==='bank'&&it.dir==='out'&&CARDRX.test(d)))return {d:'s',how:'card'};
  if(t==='transfer'||XFERRX.test(d))return {d:'s',how:'xfer'};
  if(t==='salgross'||t==='salary'||(it.dir==='in'&&SALRX.test(d))){const i=F.income.find(x=>/משכורת|שכר/.test(x.name));return {d:'i:'+(i?i.name:'משכורת'),how:'rule'}}
  if(t==='tax'||TAXRX.test(d)){if(it.dir==='in'&&!t)return {d:'i:'+((F.income.find(x=>/קצב|ביטוח לאומי/.test(x.name))||{}).name||'קצבאות והחזרים'),how:'rule'};const c=fcFind(F,/מיסים|(^|\s)מס(\s|$)/)||F.cats.find(x=>/^תשלומים\s*$/.test(x.name));return {d:c?enc(c.name,(c.subs.find(x=>/מיס|מס/.test(x.name))||{name:'מיסים'}).name):enc('תשלומים','מיסים'),how:'rule'}}
  if(t==='pension'||t==='saving'||(it.dir==='out'&&PENRX.test(d))){const co=mkOf(d).split(' ')[0],L=F.cats.filter(c=>LOCKRX.test(c.name)||c.subs.some(s=>subLock(c,s)));const c=L.find(c=>co&&(c.name.includes(co)||c.subs.some(s=>s.name.includes(co))))||L.find(c=>/^(חיסכון|חסכון|פנסי|הפקדות)/.test(c.name));const nm=(d.match(PENRX)||[''])[0]?d.replace(/\d+/g,'').trim().slice(0,30):'הפקדות';
    if(c){const s=c.subs.find(x=>key(x.name)===key(nm))||c.subs.find(x=>subLock(c,x)&&mkOf(x.name).split(' ')[0]===mkOf(nm).split(' ')[0]);return {d:enc(c.name,s?s.name:nm),how:'rule',lock:true}}return {d:enc('חיסכון ופנסיה',nm),how:'rule',lock:true}}
  if(it.dir==='in'&&kind!=='credit'&&t!=='refund'){if(/קצבת ילדים|קצבת ילד|גמלת ילד/.test(d))return {d:'i:'+((F.income.find(x=>/קצב/.test(x.name))||{}).name||'קצבת ילדים'),how:'rule'};
    return {d:'i:'+((F.income.find(x=>/אחר/.test(x.name))||{}).name||'הכנסות אחרות'),how:'guess'}}
  for(const [rx,crx,nc,ns,srx] of UPG)if(rx.test(d))return {d:expDest(F,crx,nc,ns,srx,d),how:'rule'};
  if(it.aiCat){const c=F.cats.find(x=>key(x.name)===key(it.aiCat));const s=c&&c.subs.find(x=>key(x.name)===key(it.aiSub));return {d:enc(c?c.name:it.aiCat,s?s.name:(it.aiSub||it.aiCat)),how:'ai'}}
  if(h)for(const [hr,nm] of HINTS)if(hr.test(h)){const g=UPG.find(x=>x[3]===nm);if(g)return {d:expDest(F,g[1],g[2],g[3],g[4],d),how:'hint'}}
  if(h){const c=F.cats.find(x=>key(x.name)&&(key(h).includes(key(x.name))||key(x.name).includes(key(h))));if(c)return {d:enc(c.name,c.subs[0]?c.subs[0].name:h),how:'guess'}}
  return {d:enc((fcFind(F,/שונות|כללי/)||{}).name||'שונות',h||'שונות'),how:'guess'}}
// the user's own rules (pasted text): business name -> row, and rules by amount. Kept only in the user's private data
const rnorm=s=>String(s||'').toLowerCase().replace(/[^\u05d0-\u05eaa-z0-9]/g,'');
function parseRules(txt){const L=String(txt||'').replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,'').split(/\r?\n/).map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean);
  const cond=[],list={};let cur=null,nl=0,skip=false;const num=x=>+String(x).replace(/,/g,'');
  const addL=(n,t)=>{const k=rnorm(n);if(k.length>=2&&!list[k]){list[k]={t};nl++}};
  for(const l of L){if(/^כללים מותנים|^רשימת הברזל/.test(l)){cur=null;skip=false;continue}if(/^כללים מבניים|^עיבוד קבצים/.test(l)){cur=null;skip=true;continue}if(skip||/^\(?הערה/.test(l))continue;
    const ar=l.split(/\s*(?:⬅️|⬅|←|<-)\s*/);
    if(ar.length>1){const lhs=ar[0].trim(),t=ar.slice(1).join(' ').trim();if(!t)continue;
      if(/:\s*$/.test(lhs)||!cur){addL(lhs.replace(/:\s*$/,''),t);continue}
      const dv=/דרייב|drive/i.test(lhs)&&lhs.match(/["״“”'׳]([^"״“”'׳]+)["״“”'׳]/);if(dv){cur.drive={folder:dv[1].trim(),t};if(/חצי|מחצית/.test(lhs))cur.drive.half=1;continue}
      // by date: "מנובמבר 26 ⬅️ X" is for charges of that month and on; "לפני כן ⬅️ Y" for the ones before
      {const fm=lhs.match(/^(?:החל\s*)?מ-?\s*([\u05d0-\u05ea]+['׳]?\s*\d{2,4})(?:\s*(?:והלאה|ואילך))?$/),fq=fm&&seqLoose(fm[1]);if(fq!=null){cur.from={seq:fq,t};continue}if(/^לפני כן|^לפני זה|^קודם לכן/.test(lhs)){cur.before={t};continue}}
      const lt=lhs.match(/מתחת ל-?\s*(\d[\d,]*(?:\.\d+)?)/),ge=lhs.match(/(\d[\d,]*(?:\.\d+)?)\s*₪?\s*ומעלה|מעל\s*(\d[\d,]*(?:\.\d+)?)/);
      if(lt)cur.lt={v:num(lt[1]),t};else if(ge)cur.ge={v:num(ge[1]||ge[2]),t};else if(/סכום אחר|כל סכום/.test(lhs))cur.other={t};
      else{const v=(lhs.replace(/\([^)]*\)/g,' ').match(/\d[\d,]*(?:\.\d+)?/g)||[]).map(num).filter(x=>x>0);const v2=(lhs.match(/\(([^)]*)\)/)||['',''])[1].match(/\d[\d,]*\.\d+/g)||[];v.push(...v2.map(num));if(v.length)cur.amts.push({v,t})}
      continue}
    const m=l.match(/^(.+?):\s*(.*)$/);if(!m)continue;
    if(!m[2]){const names=m[1].replace(/\([^)]*\)/g,' ').split(/\s+\/\s+/).map(x=>x.trim()).filter(x=>rnorm(x).length>=2);if(names.length){cur={names,amts:[]};cond.push(cur)}continue}
    cur=null;const t=m[1].trim();for(const n of m[2].split(/\s*;\s*/))addL(n.replace(/\s*\((מופיע|כפי)[^)]*\)\s*$/,''),t)}
  const C=cond.filter(c=>c.amts.length||c.lt||c.ge||c.other||c.drive||c.from);
  return {cond:C,list,n:nl+C.length,nl,nc:C.length}}
// a rule can ask: is there a bill with exactly this amount in a Drive folder? Drive already keeps the text of PDFs, so it is searched there
const DRV_SCOPE='https://www.googleapis.com/auth/drive.readonly',dKey=(f,a,h)=>(h?'½':'')+f+'|'+(Math.round(a*100)/100).toFixed(2);
const dAmts=(a,h)=>{const c=Math.round(a*100);return (h?[2*c,2*c-1,2*c+1]:[c]).map(x=>x/100)};
function drvTodo(F){const R=F&&F.rules,out=[];if(!R||!UP)return out;UP.dhit=UP.dhit||{};
  for(const {r} of UP.raw)for(const it of r.items){if(it.dir==='in')continue;const d=rnorm(it.desc);if(d.length<2)continue;
    for(const c of R.cond||[]){if(!c.drive)continue;if(!c.names.some(n=>{const x=rnorm(n);return x&&(d===x||(x.length>=4&&d.startsWith(x)))}))continue;
      const k=dKey(c.drive.folder,Math.abs(it.amt),c.drive.half);if(!(k in UP.dhit)&&!out.some(o=>o.k===k))out.push({k,folder:c.drive.folder,a:Math.abs(it.amt),h:c.drive.half})}}
  return out}
async function drvGet(path,force){const t=await gToken(DRV_SCOPE,force);return fetch('https://www.googleapis.com/drive/v3/'+path,{headers:{Authorization:'Bearer '+t}})}
async function drvJ(path){let r=await drvGet(path,false);if(r.status===401)r=await drvGet(path,true);if(!r.ok)throw {code:'drive-'+r.status};return r.json()}
async function drvCheck(){const F=flowData();const todo=drvTodo(F);if(!todo.length)return;UP.dbusy=true;UP.dmsg='בודק בדרייב…';upRender();
  const fid={},par={},q=x=>"'"+String(x).replace(/\\/g,'\\\\').replace(/'/g,"\\'")+"'";
  const under=async(id,roots,depth)=>{if(roots.includes(id))return true;if(depth>8)return false;if(!(id in par)){const j=await drvJ('files/'+id+'?fields=parents&supportsAllDrives=true');par[id]=j.parents||[]}
    for(const p of par[id])if(await under(p,roots,depth+1))return true;return false};
  try{let nh=0;for(const o of todo){
      if(!fid[o.folder]){const j=await drvJ('files?pageSize=20&fields=files(id)&q='+encodeURIComponent("mimeType='application/vnd.google-apps.folder' and trashed=false and name="+q(o.folder)));fid[o.folder]=(j.files||[]).map(x=>x.id)}
      let hit=null;if(fid[o.folder].length){const ts=[];for(const a of dAmts(o.a,o.h)){ts.push(a.toFixed(2));if(a>=1000)ts.push(a.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}))}
        const qq="trashed=false and ("+ts.map(t=>"fullText contains "+q('"'+t+'"')).join(' or ')+")";
        const j=await drvJ('files?pageSize=30&fields=files(id,name,parents,mimeType)&q='+encodeURIComponent(qq));
        for(const f of j.files||[]){par[f.id]=f.parents||[];if(await under(f.id,fid[o.folder],0)){hit=f;break}}}
      UP.dhit[o.k]={hit:!!hit,file:hit?hit.name:'',id:hit?hit.id:'',mime:hit?hit.mimeType:''};if(hit)nh++}
    // the billing period is read from each bill found, once: it is written to the sheet with the amount
    const F2=flowData();F2.billp=F2.billp||{};let np=0;
    for(const k in UP.dhit){const h=UP.dhit[k];if(!h.hit||!h.id)continue;if(F2.billp[h.id]!=null){h.per=F2.billp[h.id];continue}
      if(!/pdf|image\//.test(h.mime||'')||!await aiCfg().catch(()=>null))continue;
      try{UP.dmsg='קורא את תקופת החיוב מהחשבון "'+h.file+'"…';upRender();
        let r=await drvGet('files/'+h.id+'?alt=media&supportsAllDrives=true',false);if(r.status===401)r=await drvGet('files/'+h.id+'?alt=media&supportsAllDrives=true',true);if(!r.ok)continue;
        const bl=await r.blob(),img=/^image\//.test(h.mime);const a=await aiSend({name:h.file,mime:img?'image/jpeg':'application/pdf',data:img?await imgB64(bl):await fileB64(bl)});
        const per=a&&a.invoice&&a.invoice.period?String(a.invoice.period).replace(/\s+/g,' ').trim().slice(0,60):'';F2.billp[h.id]=per;h.per=per;if(per)np++}
      catch(_){}}
    UP.dmsg=fid&&Object.values(fid).some(x=>!x.length)?'⚠️ לא נמצאה בדרייב תיקייה בשם '+Object.keys(fid).filter(k=>!fid[k].length).map(k=>'"'+k+'"').join(', ')+'.':`✓ נבדקו ${todo.length} סכומים בדרייב. נמצאו ${nh} חשבונות תואמים.`+(np?` נקראה תקופת החיוב מ-${np} חשבונות.`:'')}
  catch(e){UP.dmsg='לא הצלחנו לחפש בדרייב ('+((e&&e.code)||'שגיאה')+'). אפשר לנסות שוב.'}
  UP.dbusy=false;upRegroup();upRender()}
function ruleHit(F,it){const R=F.rules;if(!R)return null;const d=rnorm(it.desc);if(d.length<2)return null;
  const len=x=>{if(!x)return 0;if(d===x)return 1e3;if(x.length>=4&&d.startsWith(x))return x.length;if(d.length>=12&&x.startsWith(d))return d.length;return 0};
  let cb=null,cl=0;for(const c of R.cond||[])for(const n of c.names){const l=len(rnorm(n));if(l>cl){cl=l;cb=c}}
  if(cb&&cb.from&&it.seq!=null){if(it.seq>=cb.from.seq)return {t:cb.from.t,d:cb.from.d,slot:cb.from,cond:true,why:'לפי כלל לפי תאריך: מ'+labelL(cb.from.seq)+' והלאה'};if(cb.before)return {t:cb.before.t,d:cb.before.d,slot:cb.before,cond:true,why:'לפי כלל לפי תאריך: לפני '+labelL(cb.from.seq)}}
  if(cb&&cb.drive){const a=Math.abs(it.amt),r=UP&&UP.dhit&&UP.dhit[dKey(cb.drive.folder,a,cb.drive.half)];if(r&&r.hit)return {t:cb.drive.t,d:cb.drive.d,slot:cb.drive,cond:true,dfile:r.file,per:r.per||'',why:'הצלבה עם הדרייב: בתיקייה "'+cb.drive.folder+'" נמצא החשבון "'+r.file+'" '+(cb.drive.half?'על סכום כפול בדיוק (החיוב הוא חצי מהחשבון)':'על אותו סכום בדיוק')}}
  if(cb){const a=Math.abs(it.amt);let x=(cb.amts||[]).find(x=>x.v.some(v=>Math.abs(v-a)<.006))||null;
    let w='';if(x)w='לפי כלל לפי סכום: '+a;if(!x&&cb.lt&&a<cb.lt.v){x=cb.lt;w='לפי כלל: סכום מתחת ל-'+cb.lt.v}if(!x&&cb.ge&&a>=cb.ge.v){x=cb.ge;w='לפי כלל: סכום של '+cb.ge.v+' ומעלה'}
    if(!x&&cb.other){x=typeof cb.other==='string'?{t:cb.other}:cb.other;w='לפי כלל: "סכום אחר"'+(cb.drive?' (לא נמצא בדרייב חשבון על הסכום הזה)':'')}if(x)return {t:x.t,d:x.d,slot:x,cond:true,why:w}}
  const L=R.list||{};let bk='',bl=0;for(const k in L){const l=len(k);if(l>bl){bl=l;bk=k}}return bk?{...L[bk],rk:bk,why:'לפי רשימת הכללים: "'+bk+'"'}:null}
const rStrip=t=>String(t).replace(/\s*\([^)]*\)\s*$/,'').trim()||String(t).trim();
// a rule's target is the name of a row. The names often differ a little from the rows in the house ("דלק" and "דלק + שמן"),
// so the row whose words fit best is chosen; a name that fits nothing becomes a new row, in the category that fits it
const RSTOP=new Set(['הוצאות','קבועות','תשלומים','על','של','את','עם','רחוב','בע','בעמ','נוספים','שונות','ltd','inc','us','il','com','www']);
const rtok=s=>String(s||'').toLowerCase().replace(/[^\u05d0-\u05eaa-z0-9]+/g,' ').split(' ').filter(w=>(w.length>=2||/^\d+$/.test(w))&&!RSTOP.has(w));
const teq=(a,b)=>a===b||(a.length>3&&/^[הובלמש]/.test(a)&&a.slice(1)===b)||(b.length>3&&/^[הובלמש]/.test(b)&&b.slice(1)===a)||(a.length>=4&&b.length>=4&&(a.startsWith(b)||b.startsWith(a)));
const nNum=(L,hit)=>L.filter((w,i)=>!hit.has(i)&&!/^\d+$/.test(w)).length;
function rowGuess(F,t,desc){const T=rtok(t),D=rtok(desc).slice(0,4),cp=T.filter(w=>!/^\d+$/.test(w)).length>1?1.5:.5;let best=null,bs=.99;
  for(const c of F.cats){const CT=rtok(c.name);for(const s of c.subs){const ST=rtok(s.name);let pos=0,um=0;const hitS=new Set(),hitC=new Set();
    for(const w of T){const i=ST.findIndex(x=>teq(w,x));if(i>=0){pos+=2;hitS.add(i);continue}const j=CT.findIndex(x=>teq(w,x));if(j>=0){pos+=1;hitC.add(j);continue}if(!/^\d+$/.test(w))um++}
    if(pos<2)continue;
    for(const w of D){const i=ST.findIndex(x=>teq(w,x));if(i>=0&&!hitS.has(i)){pos+=1.5;hitS.add(i)}const j=CT.findIndex(x=>teq(w,x));if(j>=0)hitC.add(j)}
    const sc=pos-cp*nNum(CT,hitC)-.5*nNum(ST,hitS)-.5*um;if(sc>bs){bs=sc;best=enc(c.name,s.name)}}}
  return best}
function rowDest(F,t,desc){const t2=rStrip(t);
  // "קטגוריה › שורה", or "שורה (קטגוריה)": the row in that category, when two categories have a row with the same name
  {const m=t.split(/\s*[›>]\s*/),p=t.match(/^(.+?)\s*\(([^)]+)\)\s*$/),cs=m.length===2?[[m[0],m[1]]]:p?[[p[2],p[1]]]:[];
    for(const [cn,sn] of cs){const c=F.cats.find(x=>key(x.name)===key(cn));if(c){const s=c.subs.find(x=>key(x.name)===key(sn));if(s)return enc(c.name,s.name)}}}
  for(const n of [t,t2]){const k=key(n);for(const c of F.cats){const s=c.subs.find(x=>key(x.name)===k);if(s)return enc(c.name,s.name)}}
  for(const n of [t,t2]){const c=F.cats.find(x=>key(x.name)===key(n));if(c){const s=c.subs.find(x=>key(x.name)===key(n))||(c.subs.length===1?c.subs[0]:null);return enc(c.name,s?s.name:t2)}}
  const g=rowGuess(F,t2,desc);if(g)return g;
  for(const z of [t2,desc||''])for(const [rx,crx,nc] of UPG)if(rx.test(z)){const c=fcFind(F,crx);return enc(c?c.name:nc,t2)}
  return enc((fcFind(F,/שונות|כללי/)||{}).name||'שונות',t2)}
function rulesMissing(F){const R=F.rules;if(!R)return [];const T=new Set();for(const c of R.cond||[]){for(const a of c.amts)T.add(a.t);c.lt&&T.add(c.lt.t);c.ge&&T.add(c.ge.t);c.other&&T.add(c.other.t||c.other);c.drive&&T.add(c.drive.t);c.from&&T.add(c.from.t);c.before&&T.add(c.before.t)}for(const k in R.list||{})R.list[k].t&&T.add(R.list[k].t);
  return [...T].filter(t=>!/^(להתעלם|לבירור)/.test(t)&&!upExists(F,rowDest(F,t,''))).map(rStrip)}
const WHYHOW={learn:'כמו שבחרת בפעם קודמת לעסק הזה',guess:'ניחוש לפי שם העסק',check:'לבירור'};
function upSuggest(it,F,kind){const r=upSuggest0(it,F,kind);return r.d&&r.d!=='s'&&/להתעלם/.test(r.d)?{...r,d:'s',how:'ignore'}:r}
function upSuggest0(it,F,kind){const rh=it.type==='salgross'?null:ruleHit(F,it);
  if(rh){if(rh.d)return {d:rh.d,how:'rules',rk:rh.rk,slot:rh.slot,split:true,note:rh.dfile?'נמצא בדרייב: '+rh.dfile+(rh.per?' · תקופה: '+rh.per:''):'',why:rh.why,per:rh.per||''};const t=rh.t;
    if(/^להתעלם/.test(t))return {d:'s',how:'ignore',rk:rh.rk,slot:rh.slot,split:true};
    if(/^לבירור/.test(t)){const b=upBase(it,F,kind);return {...b,how:'check',note:t,rk:rh.rk,slot:rh.slot,split:true}}
    return {d:rowDest(F,t,it.desc),how:'rules',rk:rh.rk,slot:rh.slot,split:true,note:rh.dfile?'נמצא בדרייב: '+rh.dfile+(rh.per?' · תקופה: '+rh.per:''):'',why:rh.why,per:rh.per||''}}
  return upBase(it,F,kind)}
// bills (electricity, gas, water, city tax): the consumer number on the bill says which property it is for
const FAMS=[['elec',/חשמל|electric|אנרג/i],['gas',/גז(?![א-ת])|gas/i],['water',/(^|\s)מי(\s|-)|מים|תאגיד|water/i],['city',/עירי|ארנונה|מועצה|municipal/i]];
const famOf=s=>{for(const [f,rx] of FAMS)if(rx.test(s||''))return f;return ''};
const dayOf=s=>{const d=upDate(s);return d?Date.UTC(+d.y,+d.m-1,+d.d)/864e5:null};
const invSave=(v,F)=>{const m=invMap(v,F);if(m)return m;return v.hit&&/^(rules|learn)$/.test(v.hit.how)&&v.hit.sd.startsWith('e:')?v.hit.sd:''};
const FAMSUB={elec:/חשמל/,gas:/גז/,water:/מים/,city:/ארנונה|עירי/};
// a bill whose address names a property that has its own category ("תשלומים על דירה מינץ") goes to that property's row of the same kind
function addrRow(v,F){const rx=FAMSUB[v.fam];if(!rx||!v.addr)return '';const ws=String(v.addr).split(/[\s,.\-\/]+/).filter(w=>w.length>=3&&!/\d/.test(w)&&!/^(רחוב|רח|שדרות|דירה|בית|כניסה|קומה)$/.test(w));
  for(const c of F.cats||[])if(ws.some(w=>c.name.includes(w))){const sb=c.subs.find(x=>rx.test(x.name));if(sb)return enc(c.name,sb.name)}return ''}
function invMap(v,F){if(v.map)return v.map;const p=v.no&&(F.props||[]).find(x=>x.fam===v.fam&&x.no===v.no);return p?p.row:v.row||addrRow(v,F)}
function invHit(it){if(!UP||it.dir!=='out')return null;const f=famOf(it.desc);if(!f)return null;const a=Math.abs(it.amt),di=dayOf(it.date);
  const ok=v=>v.fam===f&&Math.abs(v.amt-a)<.011&&(di==null||v.day==null||Math.abs(di-v.day)<=50);
  const v=UP.invs.find(ok);if(v)return v;const F=flowData()||{},o=(F.invk||[]).find(ok);return o?{...o,old:true}:null}
const gsum=g=>Math.round(sum(g.items.map(x=>x.v))*(g.dest.startsWith('i:')?-100:100))/100;
const destLabel=d=>d==='s'?'🚫 לא להכניס':d.startsWith('i:')?'💰 '+d.slice(2):'🧾 '+d.slice(2).replace('|',' › ');
// pension report balances go to the locked room of the month that is open in the house
const PRODN={pension:'קרן פנסיה',gemel:'קופת גמל',hishtalmut:'קרן השתלמות',investment_gemel:'קופת גמל להשקעה',insurance_savings:'ביטוח מנהלים',other:'חיסכון'};
const PRODRX={pension:/פנסי/,gemel:/גמל/,hishtalmut:/השתלמות/,investment_gemel:/גמל.*השקע|השקע/,insurance_savings:/מנהלים|ביטוח/,other:/חיסכון|חסכון/};
function balSuggest(b){const m=B();if(!m)return 's';const prx=PRODRX[b.product]||PRODRX.other,co=mkOf(b.company||b.name).split(' ')[0];let best=null,bs=0;
  m.holdings.forEach((c,ci)=>{if(isLiq(c))return;c.rows.forEach((r,ri)=>{const t=c.cat+' '+r.loc;let s=0;if(co&&t.includes(co))s+=2;if(prx.test(t))s+=1;if(s>bs){bs=s;best='h:'+ci+':'+ri}})});
  if(bs>=2)return best;const ci=m.holdings.findIndex(c=>!isLiq(c)&&prx.test(c.cat));return ci>=0?'n:'+ci:'nc'}
function balName(b){return [PRODN[b.product]||'',b.company].filter(Boolean).join(' ')||b.name||'חיסכון'}
// the dialog
const UPMON='upload.month';const upMode=()=>{try{return localStorage.getItem(UPMON)==='chg'?'chg':'tx'}catch(_){return 'tx'}};
// the month of a card purchase: the day of the purchase. Installments and purchases charged much later go by the charge date
function pickSeq(it){const t=it.seqT,c=it.seqC;if(c==null||t==null)return t??c??it.seq;if(upMode()==='chg')return c;return c-t>1?c:t}
function openUpload(){if(!canEdit()){toast(B()?'אי אפשר לערוך כרגע':'צריך קודם נתונים בבית');return}closeAddUI();
  UP={files:[],raw:[],invs:[],over:{},groups:[],bals:[],busy:0,hashes:[],re:{},quota:null,mode:'rep',view:'main',mail:null,nid:0};const el=document.createElement('div');el.id='addDlg';el.className='addwrap';
  el.innerHTML=`<div class="adlg fixed updlg" role="dialog" aria-modal="true" aria-label="העלאת קבצים"><h3>📄 העלאת קבצים</h3><div id="upBody"></div></div>`;document.body.appendChild(el);
  const t=navTop();if(!(t&&t.t==='dlg'))navPush({t:'dlg'});el.addEventListener('click',upClick);el.addEventListener('change',upChange);upRender()}
// an upload in progress survives switching apps: the phone may reload the page, so it is kept on this device until it is approved or cancelled
const UPKEY='money-house:upload',upWho=()=>user&&user.uid||'demo';
function upSave(){try{if(!UP)return;const files=UP.files.filter(f=>f.st!=='wait');if(!files.length&&!UP.raw.length){localStorage.removeItem(UPKEY);return}
  localStorage.setItem(UPKEY,JSON.stringify({at:Date.now(),who:upWho(),files,raw:UP.raw,invs:UP.invs,over:UP.over,bals:UP.bals,hashes:UP.hashes,re:UP.re,mode:UP.mode,nid:UP.nid}))}catch(_){}}
function upClear(){try{localStorage.removeItem(UPKEY)}catch(_){}}
function upResume(){let d;try{d=JSON.parse(localStorage.getItem(UPKEY)||'null')}catch(_){}if(!d)return false;
  if(d.who!==upWho()||Date.now()-d.at>3*864e5){upClear();return false}if(UP||!canEdit()||!flowData())return false;
  openUpload();Object.assign(UP,{files:d.files||[],raw:d.raw||[],invs:d.invs||[],over:d.over||{},bals:d.bals||[],hashes:d.hashes||[],re:d.re||{},mode:d.mode||'rep',nid:d.nid||0});
  if(UP.raw.length||UP.invs.length)upRegroup();upRender();toast('ממשיכים את העלאת הקבצים מאיפה שהפסקת',4000);return true}
{let n=0;const t=setInterval(()=>{n++;try{if(upResume()||n>60||!localStorage.getItem(UPKEY))clearInterval(t)}catch(_){clearInterval(t)}},1000)}
window.__hold=()=>!!(UP&&$('addDlg')||document.getElementById('spDlg'));
function upRender(){const b=$('upBody');if(!b||!UP)return;upSave();const F=flowData()||{income:[],cats:[]};
  if(UP.view==='rules'){b.innerHTML=rulesView(F);return}if(UP.view==='mail'){b.innerHTML=mailView(F);return}
  const dn=UP.dupN||{},files=UP.files.map(f=>`<li class="${f.st}">${f.st==='wait'?'⏳':f.st==='ok'?'✅':'⚠️'} <b>${esc(f.name)}</b>${f.msg?`<small>${esc(f.msg)}</small>`:''}${dn[f.name]?`<small>🔁 ${dn[f.name]} שורות כבר הופיעו בקובץ אחר או בהעלאה קודמת, ולכן לא נספרו פעמיים</small>`:''}</li>`).join('');
  const R=F.rules,nR=R?Object.keys(R.list||{}).length+(R.cond||[]).length:0;
  let h=`<p class="muted">מעלים פירוט חיובי אשראי, דף חשבון בנק, תלוש משכורת, דוח פנסיה, גמל או השתלמות, או חשבונית (חשמל, גז, מים, ארנונה). האפליקציה מסדרת כל שורה במקום המתאים בבית, ואת/ה מאשר/ת לפני שמשהו נשמר.</p>
  <div class="uptools"><label class="tbtn main upick">➕ בחירת קבצים<input type="file" id="upFile" multiple accept=".xlsx,.xls,.csv,.txt,.pdf,image/*" hidden></label><button type="button" class="sbtn" data-up="mail">📧 קריאת חשבונות מהמייל</button><button type="button" class="sbtn" data-up="rules">📋 הכללים שלי${nR?` (${nR})`:''}</button></div>
  <p class="muted" style="font-size:12.5px">📊 אקסל ו-CSV נקראים כאן במכשיר, בחינם. 📄 PDF, תמונות ומיילים נשלחים לקריאה לבינה מלאכותית (Anthropic), והאפליקציה לא שומרת את הקובץ עצמו${UP.quota?` (השתמשת ב-${UP.quota.used} מתוך ${UP.quota.limit} קבצים החודש)`:''}.</p>${files?`<ul class="uplist">${files}</ul>`:''}`;
  if(!UP.busy&&UP.raw.length&&!UP.groups.length&&!UP.bals.length&&!UP.invs.length&&Object.keys(UP.dupN||{}).length)h+=`<div class="upsum">✓ כל השורות בקבצים האלה כבר נספרו קודם, ולכן אין מה להוסיף. אפשר לסגור.</div><div class="abtn"><button type="button" data-up="cancel">סגירה</button></div>`;
  if(UP.groups.length||UP.bals.length||UP.invs.length){const opts=upOpts(F);const n=sum(UP.groups.map(g=>g.items.length)),ms=[...new Set(UP.groups.flatMap(g=>g.items.map(x=>x.seq)))].sort((a,b)=>a-b);
    const tot=d=>sum(UP.groups.filter(g=>g.dest===d||(d==='in'?g.dest.startsWith('i:'):d==='out'?g.dest.startsWith('e:'):false)).map(gsum));
    if(UP.groups.length)h+=`<div class="upsum">נמצאו <b>${n}</b> שורות${ms.length?` · ${esc(ms.map(labelOf).join(', '))}`:''}<br>💰 הכנסות: <b class="n">${esc(fmt(tot('in')))}</b> · 🧾 הוצאות: <b class="n">${esc(fmt(tot('out')))}</b></div>`;
    if(UP.raw.some(x=>x.r.items.some(i=>i.seqC!=null&&i.seqT!=null&&i.seqC!==i.seqT))){const m=upMode();h+=`<div class="upconf"><b>לאיזה חודש נכנסת כל עסקה באשראי?</b><label class="chk"><input type="radio" name="upmon" value="tx"${m==='tx'?' checked':''}> לפי תאריך העסקה (מומלץ: כך רואים מתי הכסף הוצא)</label><label class="chk"><input type="radio" name="upmon" value="chg"${m==='chg'?' checked':''}> לפי תאריך החיוב בכרטיס</label><small>עסקאות בתשלומים נכנסות תמיד לחודש החיוב.</small></div>`}
    {const dt=drvTodo(F);if(dt.length||UP.dmsg)h+=`<div class="upconf">${dt.length?`<b>🔎 ${dt.length} חיובים מחכים לבדיקה מול חשבונות בדרייב</b> <small>(לפי הכללים שלך)</small><br><button type="button" class="sbtn" data-up="drv"${UP.dbusy?' disabled':''}>🔎 לבדוק בדרייב</button><br><small>מחפשים בתיקייה חשבון עם אותו סכום בדיוק. בפעם הראשונה Google יבקש אישור לקרוא קבצים בדרייב.</small>`:''}${UP.dmsg?`<div>${esc(UP.dmsg)}</div>`:''}</div>`}
    if(UP.groups.length)h+=`<p class="muted" style="font-size:12.5px">לכל שורה כבר נבחר המקום שאליו היא נכנסת. אפשר לשנות בכל רשימה. ⚠️ מסמן שורה שכדאי לבדוק. מה שתאשר/י ייזכר, ובפעם הבאה העסק הזה ייכנס לאותו מקום.</p>`;
    const why={dup:'המשכורת הזאת כבר מופיעה בדף הבנק, אז היא לא נספרת פעמיים',card:'תשלום של כרטיס אשראי: כדי לא לספור פעמיים, את הפירוט מעלים מקובץ האשראי',xfer:'העברה בין החשבונות שלך: הכסף נשאר בבית',learn:'כמו שאישרת בפעם הקודמת',guess:'ניחוש, כדאי לבדוק',rules:'לפי הכללים שלך',ignore:'לפי הכללים שלך: לא להכניס',inv:'✓ לפי חשבונית'};
    const wy=g=>g.how==='check'?'לבדוק: '+(g.note.replace(/^לבירור\s*/,'')||'לפי הכללים שלך'):why[g.how]&&(!/^(card|xfer|dup)$/.test(g.how)||g.dest==='s')?why[g.how]:'';
    const warn=g=>g.how==='guess'||g.how==='check';
    h+=`<div class="upgroups">${UP.groups.map((g,i)=>`<div class="upg${warn(g)?' guess':''}${g.dest==='s'?' skip':''}"><div class="ugh"><b>${warn(g)?'⚠️ ':''}${esc(g.label)}</b><span class="n">${esc(fmt(gsum(g)))}</span></div><small>${g.items.length>1?g.items.length+' פעמים · ':''}${esc([...new Set(g.items.map(x=>labelOf(x.seq)))].join(', '))}${g.hint?' · '+esc(g.hint):''}${wy(g)?' · '+esc(wy(g)):''}</small><select data-ug="${i}" aria-label="לאן נכנס ${esc(g.label)}">${opts.replace(`value="${esc(g.dest)}"`,`value="${esc(g.dest)}" selected`)}</select></div>`).join('')}</div>`;
    if(UP.invs.length){const eo=expOpts(F);h+=`<h4 class="uph">🧾 חשבוניות <small>(מספר הצרכן אומר לאיזה נכס החשבון שייך)</small></h4>`+UP.invs.map((v,i)=>{const sv=invSave(v,F),cur=sv||(v.hit&&v.hit.sd&&v.hit.sd.startsWith('e:')?v.hit.sd:'');const sq=upSeq(upDate(v.date));
      return `<div class="upg${sv?'':' guess'}"><div class="ugh"><b>${esc(v.sup||'חשבונית')}</b><span class="n">${esc(fmt(v.amt))}</span></div><small>${v.no?'מספר צרכן '+esc(v.no):'אין בחשבונית מספר צרכן'}${v.addr?' · '+esc(v.addr):''}${v.period?' · '+esc(v.period):v.date?' · '+esc(v.date):''}</small><small>${!sv&&cur?'⚠️ כדאי לבחור לאיזו שורה היא שייכת. ':''}${v.hit?'✓ נמצא החיוב שלה: '+esc(v.hit.desc)+', '+esc(v.hit.date):'לא נמצא חיוב באותו סכום בקבצים שהועלו'}</small>
      <select data-ui="${i}" aria-label="לאיזו שורה שייכת החשבונית">${('<option value="">לבחור לאיזו שורה היא שייכת…</option>'+eo).replace(`value="${esc(cur)}"`,`value="${esc(cur)}" selected`)}</select>${!v.hit&&sq!=null?`<label class="chk"><input type="checkbox" data-uia="${i}"${v.add?' checked':''}> להכניס את הסכום הזה ל${esc(labelOf(sq))}</label>`:''}${v.no&&sv?'<small>השיוך יישמר: בפעם הבאה חשבון עם מספר הצרכן הזה ייכנס לאותה שורה.</small>':''}</div>`}).join('')}
    if(UP.bals.length){const m=B();h+=`<h4 class="uph">🔒 יתרות לחדר הכספים הנעולים <small>(יעודכן בחודש ${esc(m?m.month:'')})</small></h4>`+UP.bals.map((b,i)=>`<div class="upg"><div class="ugh"><b>${esc(balName(b))}</b><span class="n">${esc(fmt(b.amt))}</span></div>${b.date?`<small>נכון ל-${esc(b.date)}</small>`:''}<select data-ub="${i}">${balOpts(b).replace(`value="${esc(b.dest)}"`,`value="${esc(b.dest)}" selected`)}</select></div>`).join('')}
    const conf=upConflicts();if(conf)h+=`<div class="upconf"><b>בחלק מהחודשים כבר יש סכומים באותן שורות</b> (${esc(conf)}).<label class="chk"><input type="radio" name="upmode" value="rep"${UP.mode==='rep'?' checked':''}> להחליף אותם בסכומים מהקבצים (מומלץ אם אלה אותן הוצאות)</label><label class="chk"><input type="radio" name="upmode" value="add"${UP.mode==='add'?' checked':''}> להוסיף לסכומים הקיימים (אם אלה הוצאות אחרות)</label></div>`;
    h+=`<div class="abtn"><button type="button" class="main" data-up="ok"${UP.busy?' disabled':''}>✓ אישור והכנסה לבית</button><button type="button" data-up="cancel">ביטול</button></div>`}
  else h+=`<div class="abtn"><button type="button" data-up="cancel">סגירה</button></div>`;
  b.innerHTML=h}
function upOpts(F){const L=[],seen=new Set(),add=(v,t)=>{if(seen.has(v))return;seen.add(v);L.push(`<option value="${esc(v)}">${esc(t)}</option>`)};
  let h='<optgroup label="הכנסות">';F.income.forEach(i=>add('i:'+i.name,'💰 '+i.name));for(const g of UP.groups)if(g.dest.startsWith('i:'))add(g.dest,destLabel(g.dest)+(F.income.some(i=>'i:'+i.name===g.dest)?'':' (חדש)'));add('newi','➕ מקור הכנסה חדש…');h+=L.splice(0).join('')+'</optgroup><optgroup label="הוצאות">';
  F.cats.forEach(c=>c.subs.forEach(s=>add(enc(c.name,s.name),'🧾 '+c.name+' › '+s.name+(subLock(c,s)?' 🔒':''))));for(const g of UP.groups)if(g.dest.startsWith('e:'))add(g.dest,destLabel(g.dest)+(upExists(F,g.dest)?'':' (חדש)'));add('newe','➕ שורת הוצאה חדשה…');
  return h+L.join('')+'</optgroup><option value="s">🚫 לא להכניס</option>'}
function expOpts(F){const L=[],seen=new Set(),add=(v,t)=>{if(seen.has(v))return;seen.add(v);L.push(`<option value="${esc(v)}">${esc(t)}</option>`)};
  F.cats.forEach(c=>c.subs.forEach(s=>add(enc(c.name,s.name),c.name+' › '+s.name)));for(const g of UP.groups)if(g.dest.startsWith('e:'))add(g.dest,g.dest.slice(2).replace('|',' › ')+(upExists(F,g.dest)?'':' (חדש)'));for(const v of UP.invs)if(v.map)add(v.map,v.map.slice(2).replace('|',' › ')+(upExists(F,v.map)?'':' (חדש)'));
  return L.join('')+'<option value="newe">➕ שורה חדשה…</option>'}
const upExists=(F,d)=>{const [c,s]=d.slice(2).split('|');const cc=F.cats.find(x=>x.name===c);return !!(cc&&cc.subs.some(x=>x.name===s))};
function balOpts(b){const m=B();if(!m)return '<option value="s">🚫 לא להכניס</option>';let h='';
  m.holdings.forEach((c,ci)=>{if(isLiq(c))return;h+=`<optgroup label="${esc(c.cat)}">`+c.rows.map((r,ri)=>`<option value="h:${ci}:${ri}">עדכון: ${esc(first(r.loc))} (${esc(fmt(r.amt))})</option>`).join('')+`<option value="n:${ci}">➕ מגירה חדשה ב${esc(c.cat)}</option></optgroup>`});
  return h+`<option value="nc">➕ שידה חדשה: ${esc(PRODN[b.product]||'חיסכון')}</option><option value="s">🚫 לא להכניס</option>`}
function upConflicts(){const F=flowData();if(!F)return '';const L=new Set();
  for(const g of UP.groups){if(g.dest==='s')continue;const r=upRow(F,g.dest,false);if(!r)continue;for(const it of g.items)if(r.m[it.seq]!=null&&r.m[it.seq]!==''&&!(r.u&&r.u[it.seq]!=null))L.add(labelOf(it.seq))}return [...L].join(', ')}
function upRow(F,d,make,lock){if(d.startsWith('i:')){const n=d.slice(2);let r=F.income.find(x=>x.name===n);if(!r&&make){r={name:n,exp:0,m:{},man:true,newr:true};F.income.push(r)}return r}
  const [cn,sn]=d.slice(2).split('|');let c=F.cats.find(x=>x.name===cn);if(!c){if(!make)return null;c={name:cn,man:true,subs:[]};F.cats.push(c)}
  let s=c.subs.find(x=>x.name===sn);if(!s&&make){s={name:sn,man:true,m:{}};if(lock)s.lock=true;c.subs.push(s)}return s}
function newExpDest(def){const F=flowData()||{cats:[]};const c=(prompt('באיזו קטגוריה? (שם קיים או חדש)'+(F.cats.length?'\nקיימות: '+F.cats.map(x=>x.name).join(', '):''),'')||'').trim();if(!c)return '';const s=(prompt('שם השורה בקטגוריה '+c,def||'')||'').trim();return s?enc(c,s):''}
async function upClick(e){const el=$('addDlg');if(e.target===el||e.target.closest('[data-up=cancel]')){UP=null;upClear();closeAdd();return}
  const a=e.target.closest('[data-up]');if(!a)return;const k=a.dataset.up;
  if(k==='ok')upApply();else if(k==='rules'||k==='back'){UP.view=k==='rules'?'rules':'main';upRender()}
  else if(k==='rimp')rulesImport();else if(k==='rapp')rulesImport(true);else if(k==='drv')drvCheck();else if(k==='rclr')rulesClear();
  else if(k==='mail'){UP.view='mail';if(!UP.mail||UP.mail.st==='err')mailSearch();else upRender()}
  else if(k==='msearch')mailSearch();else if(k==='mread')mailRead()}
function upChange(e){const t=e.target;
  if(t.id==='upFile'){const fs=[...t.files];t.value='';upFiles(fs);return}
  if(t.name==='upmode'){UP.mode=t.value;return}
  if(t.name==='upmon'){try{localStorage.setItem(UPMON,t.value)}catch(_){}upRegroup();upRender();return}
  if(t.dataset.um!=null){const m=UP.mail&&UP.mail.list[+t.dataset.um];if(m)m.sel=t.checked;return}
  if(t.dataset.ub!=null){UP.bals[+t.dataset.ub].dest=t.value;return}
  if(t.dataset.uia!=null){UP.invs[+t.dataset.uia].add=t.checked;upRegroup();upRender();return}
  if(t.dataset.ui!=null){const v=UP.invs[+t.dataset.ui];let d=t.value;if(d==='newe'){d=newExpDest(v.sup);if(!d){upRender();return}}v.map=d;upRegroup();upRender();return}
  if(t.dataset.ug!=null){const g=UP.groups[+t.dataset.ug];let v=t.value;
    if(v==='newi'){const n=(prompt('שם מקור ההכנסה החדש','')||'').trim();if(!n){upRender();return}v='i:'+n}
    else if(v==='newe'){v=newExpDest(g.label);if(!v){upRender();return}}
    UP.over[g.k]=v;upRegroup();upRender()}}
async function fhash(file){try{const b=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());return [...new Uint8Array(b)].slice(0,12).map(x=>x.toString(16).padStart(2,'0')).join('')}catch(_){return file.name+':'+file.size}}
const KINDN={credit:'פירוט אשראי',bank:'דף חשבון בנק',payslip:'תלוש משכורת',pension:'דוח חיסכון',invoice:'חשבונית',other:'מסמך'};
const upSay=r=>`${KINDN[r.kind]||'מסמך'}${r.invoice?' · '+fmt(r.invoice.amt):r.items.length?' · '+r.items.length+' שורות':''}${r.balances.length?' · '+r.balances.length+' יתרות':''}`;
async function upFiles(fs){if(!UP)return;const F0=flowData()||{};
  for(const file of fs){const f={name:file.name,st:'wait',msg:''};UP.files.push(f);UP.busy++;upRender();
    try{if(file.size>UPMAX)throw new Error('הקובץ גדול מדי (עד 15MB).');const hsh=await fhash(file);
      if(UP.hashes.includes(hsh))throw new Error('הקובץ הזה כבר נבחר כאן.');const again=(F0.upl||[]).some(x=>x.h===hsh);
      const ext=(file.name.match(/\.([a-z0-9]+)$/i)||['',''])[1].toLowerCase();let r;
      if(/^(xlsx|xls|csv|txt|xlsm|ods)$/.test(ext)){f.msg='קורא את הקובץ…';upRender();r=await upLocal(file)}
      else if(ext==='pdf'||/^image\//.test(file.type)){f.msg='הבינה המלאכותית קוראת את הקובץ (עד דקה)…';upRender();r=await upAI(file)}
      else throw new Error('סוג קובץ לא מוכר. אפשר להעלות: אקסל, CSV, PDF או תמונה.');
      if(!r.items.length&&!r.balances.length&&!r.invoice)throw new Error(ext==='pdf'||/^image/.test(file.type)?'לא נמצאו בקובץ סכומים.':'לא נמצאה בקובץ טבלה עם תאריך, תיאור וסכום.');
      if(again){if(!r.items.length)throw new Error('הקובץ הזה כבר הועלה, ולכן הוא לא נקרא שוב, כדי לא לספור פעמיים.');r.balances=[];r.invoice=null;UP.re[file.name]=1}
      UP.hashes.push(hsh);upAdd(r,file.name);f.st='ok';f.msg=(again?'כבר הועלה בעבר: נקרא רק כדי למלא את רשימת "לבדוק". הסכומים לא ייכנסו שוב · ':'')+upSay(r)}
    catch(err){f.st='err';f.msg=err&&err.message||'שגיאה בקריאת הקובץ'}
    UP.busy--;upRender()}}
function upAdd(r,fname){if(!UP)return;UP.raw.push({r,fname});for(const b of r.balances){b.dest=balSuggest(b);UP.bals.push(b)}
  if(r.invoice){const v=r.invoice;UP.invs.push({...v,id:++UP.nid,fam:famOf(v.sup)||famOf(fname),day:dayOf(v.date),file:fname,map:'',add:false,hit:null})}
  upRegroup()}
// all the rows of all the files, grouped by business. Runs again after every change, so rules, bills and choices stay in step
// the same purchase in two files (the card's Excel and its PDF, or a statement downloaded twice) is counted once; so is one already approved before
const txKey=it=>{const d=String(it.desc||'').toLowerCase().replace(/[^a-z\u05d0-\u05ea]/g,'').slice(0,3),t=String(it.date||'')+'|'+(+it.amt||0).toFixed(2)+'|'+it.dir+'|'+d;let h=5381;for(let i=0;i<t.length;i++)h=(h*33^t.charCodeAt(i))>>>0;return h.toString(36)};
function upDedup(F){const per=UP.raw.map(({r})=>{const c={};for(const it of r.items)if(it.type!=='salgross'){const k=txKey(it);c[k]=(c[k]||0)+1}return c}),mx={},rc={};
  UP.raw.forEach((x,i)=>{for(const k in per[i]){mx[k]=Math.max(mx[k]||0,per[i][k]);if(UP.re[x.fname])rc[k]=Math.max(rc[k]||0,per[i][k])}});
  const ap=F.utx||{},left={};for(const k in mx)left[k]=Math.max(0,mx[k]-Math.max(ap[k]||0,rc[k]||0));UP.mx=mx;
  const drop=new Set();UP.dupN={};for(const {r,fname} of UP.raw){if(UP.re[fname])continue;for(const it of r.items){if(it.type==='salgross')continue;const k=txKey(it);if(left[k]>0)left[k]--;else{drop.add(it);UP.dupN[fname]=(UP.dupN[fname]||0)+1}}}
  return drop}
function upRegroup(){const F=flowData()||{income:[],cats:[]};const G=[];for(const v of UP.invs)v.hit=null;const drop=upDedup(F);
  for(const {r,fname} of UP.raw)for(const it0 of r.items){if(drop.has(it0))continue;const it={...it0,seq:pickSeq(it0)};if(it.seq==null)continue;
    let s=upSuggest(it,F,r.kind);const v=invHit(it);if(v){if(!v.hit)v.hit={desc:it.desc,date:it.date,sd:s.d,how:s.how};const m=invMap(v,F);if(m)s={d:m,how:'inv',split:true,no:v.no,why:'הצלבה עם חשבונית שהועלתה'+(v.sup?' של '+v.sup:'')+(v.no?' (מספר '+v.no+')':'')+(v.addr?', כתובת: '+v.addr:'')+', על אותו סכום'}}it.why=s.why||WHYHOW[s.how]||'';it.per=s.per||(v&&v.period)||'';
    const mk=it.type==='salgross'?'#salgross':mkOf(it.desc),k=s.split?mk+'#'+s.d+'#'+(s.how==='check'?'c':''):mk;let g=G.find(x=>x.k===k);
    if(!g){g={k,mk,label:it.desc,items:[],dest:s.d,how:s.how,note:s.note||'',rk:s.rk||'',slot:s.slot||null,nol:!!s.split,lock:!!s.lock,hint:it.hint||'',src:r.kind,sal:it.type==='salary'};G.push(g)}
    g.items.push({...it,v:it.dir==='in'?-it.amt:it.amt,file:fname})}
  for(const v of UP.invs){const m=invMap(v,F),sq=upSeq(upDate(v.date));if(v.add&&!v.hit&&m&&sq!=null)G.push({k:'#inv'+v.id,mk:'',label:v.sup+(v.no?' · '+v.no:''),items:[{seq:sq,date:v.date,desc:v.sup,amt:v.amt,dir:'out',v:v.amt,file:v.file}],dest:m,how:'inv',note:'',rk:'',nol:true,lock:false,hint:'',src:'invoice'})}
  for(const g of G){const o=UP.over[g.k];if(o){g.dest=o;g.how='user'}}
  for(const g of G)if(g.src==='payslip'&&g.sal&&g.how!=='user'&&g.dest!=='s'&&G.some(o=>o!==g&&o.src==='bank'&&o.dest===g.dest&&o.items.some(x=>g.items.some(y=>y.seq===x.seq)))){g.dest='s';g.how='dup'}
  const w=g=>g.how==='guess'||g.how==='check';
  G.sort((a,b)=>(a.dest==='s')-(b.dest==='s')||w(b)-w(a)||Math.abs(gsum(b))-Math.abs(gsum(a)));UP.groups=G}
function upApply(){if(!UP||UP.busy)return;const F=ensureFlow();F.learn=F.learn||{};const add=UP.mode==='add';let nr=0,nb=0;
  for(const g of UP.groups){
    if(g.how==='user'&&g.slot&&F.rules){if(!/^לבירור/.test(g.slot.t||''))g.slot.d=g.dest}
    else if(g.how==='user'&&g.rk&&F.rules&&F.rules.list&&F.rules.list[g.rk])F.rules.list[g.rk]={...F.rules.list[g.rk],d:g.dest};
    else if(!g.nol&&!g.rk&&!g.slot&&g.mk&&g.k!=='#salgross')F.learn[g.mk]=g.dest;
    if(g.dest==='s')continue;const inc=g.dest.startsWith('i:');
    const per={},pc={};for(const it of g.items){const v=inc?-it.v:it.v;pc[it.seq]=(pc[it.seq]||0)+v;if(!UP.re[it.file])per[it.seq]=(per[it.seq]||0)+v}
    const r=Object.keys(per).length?upRow(F,g.dest,true,g.lock||PENRX.test(g.dest)||LOCKRX.test(g.dest)):upRow(F,g.dest,false)||{u:{},m:{}};if(!r)continue;r.u=r.u&&typeof r.u==='object'?r.u:{};
    // where each amount came from: the charges behind it, kept to show later (F.src[row][month])
    {const sr=((F.src=F.src||{})[g.dest]=F.src[g.dest]||{});for(const q in per)if(r.u[q]==null&&!add)sr[q]=[];
     for(const it of g.items){const l=sr[it.seq]=(sr[it.seq]||[]).map(SE);const e0={t:String(it.desc||'').slice(0,50),a:Math.round((inc?-it.v:it.v)*100)/100,d:String(it.date||'').slice(0,10)};{const w=g.how==='user'?'נבחר ידנית במסך ההעלאה':g.how==='inv'&&!it.why?'הצלבה עם חשבונית שהועלתה':it.why||'';if(w)e0.w=w.slice(0,200);if(it.per)e0.p=String(it.per).slice(0,60)}if(l.some(x=>x.t===e0.t&&x.a===e0.a&&x.d===e0.d))continue;l.push(e0);if(l.length>40)l.shift()}}
    for(const s in per){const v=Math.round(per[s]*100)/100;const base=r.u[s]!=null?+r.u[s]:add?(+r.m[s]||0):0;r.u[s]=Math.round((base+v)*100)/100;nr++}
    if(g.how==='guess'||g.how==='check')for(const q in pc)F.chk=(F.chk||[]).filter(x=>!(x.seq===+q&&x.row===g.dest&&x.label===g.label)).concat({id:Math.random().toString(36).slice(2,9),seq:+q,row:g.dest,label:g.label,amt:Math.round(pc[q]*100)/100,note:g.how==='check'?(g.note||'לבירור'):'',at:Date.now()}).slice(-150);
    if(r.newr){delete r.newr;const vs=Object.values(r.u).map(Number);r.exp=Math.round(sum(vs)/vs.length)}}
  for(const k in F.learn)if(!k)delete F.learn[k];
  for(const v of UP.invs){const row=invSave(v,F);if(!v.no||!row||!row.startsWith('e:'))continue;
    F.props=(F.props||[]).filter(p=>!(p.fam===v.fam&&p.no===v.no));F.props.push({fam:v.fam,no:v.no,sup:v.sup,addr:v.addr,row});upRow(F,row,true)}
  // bills that came with no charge wait in the "what is missing" card; a charge that arrives later clears them
  if(F.pinv&&F.pinv.length){const its=UP.raw.flatMap(x=>x.r.items).filter(it=>it.dir==='out');F.pinv=F.pinv.filter(p=>{const pd=dayOf(p.date);return !its.some(it=>famOf(it.desc)===p.fam&&Math.abs(Math.abs(it.amt)-p.amt)<.011&&(pd==null||dayOf(it.date)==null||Math.abs(dayOf(it.date)-pd)<=50))})}
  for(const v of UP.invs){if(v.hit||(v.add&&invMap(v,F)))continue;F.pinv=(F.pinv||[]).filter(p=>!(p.fam===v.fam&&p.no===v.no&&p.amt===v.amt&&p.date===v.date));F.pinv.push({id:Math.random().toString(36).slice(2,9),sup:v.sup||'',no:v.no||'',addr:v.addr||'',amt:v.amt,date:v.date||'',period:v.period||'',fam:v.fam||'',row:invSave(v,F)||''});F.pinv=F.pinv.slice(-60)}
  if(UP.mx){const u=F.utx=F.utx||{};for(const k in UP.mx)u[k]=Math.max(u[k]||0,UP.mx[k]);const ks=Object.keys(u);if(ks.length>6000)for(const k of ks.slice(0,ks.length-6000))delete u[k]}
  if(UP.invs.length){const now=Date.now()/864e5;F.invk=(F.invk||[]).filter(o=>!UP.invs.some(v=>v.fam===o.fam&&v.amt===o.amt&&v.day===o.day)).concat(UP.invs.map(v=>({fam:v.fam||'',amt:v.amt,day:v.day??null,date:v.date||'',addr:v.addr||'',no:v.no||'',sup:v.sup||'',gm:v.gm||'',row:invMap(v,F)||''}))).filter(o=>o.day==null||now-o.day<240).slice(-80)}
  F.upl=(F.upl||[]).concat(UP.hashes.map(h=>({h,at:Date.now()}))).slice(-300);normFlow(F);saveFlow();
  const m=B();if(m&&UP.bals.some(b=>b.dest!=='s')){for(const b of UP.bals){if(b.dest==='s')continue;const [t,a,c]=b.dest.split(':');
      if(t==='h'){const row=m.holdings[+a]&&m.holdings[+a].rows[+c];if(row){row.amt=b.amt;nb++}}
      else if(t==='n'){const cat=m.holdings[+a];if(cat){cat.rows.push({loc:balName(b),amt:b.amt});nb++}}
      else{const nm=PRODN[b.product]||'חיסכון';let cat=m.holdings.find(x=>!isLiq(x)&&x.cat===nm);if(!cat){cat={cat:nm,kidFund:false,rows:[]};m.holdings.push(cat)}cat.rows.push({loc:balName(b),amt:b.amt});nb++}}
    saveCur()}
  UP=null;upClear();closeAdd();rebuildAll();if(edOpen)renderEditor();toast(nr||nb?`✓ נכנסו ${nr} סכומים${nb?` ו-${nb} יתרות לחדר הנעול`:''}`:'✓ נשמר',5000);if(nr||nb)setTimeout(()=>goRoom(nb&&!nr?'locked':'expense'),80)}
// the rules screen
function rulesView(F){const R=F.rules,nc=R?(R.cond||[]).length:0,nl=R?Object.keys(R.list||{}).length:0,miss=R?rulesMissing(F):[];
  return `<h4 class="uph">📋 הכללים שלי</h4><p class="muted">כאן מדביקים רשימת כללים: איזה עסק נכנס לאיזו שורה בבית, וגם כללים לפי סכום (למשל חשבון חשמל של כל דירה). הכללים נשמרים רק בחשבון שלך, וקודמים לכל ניחוש.</p>
  ${R?`<div class="upsum">✓ פעילים <b>${nl}</b> עסקים ו-<b>${nc}</b> כללים לפי סכום${R.at?' · יובאו ב-'+esc(new Date(R.at).toLocaleDateString('he-IL')):''}</div>`:''}
  ${miss.length?`<p class="muted" style="font-size:13px">שורות מהכללים שעוד אין בבית. הן ייווצרו כשיגיע חיוב שלהן: ${esc(miss.join(' · '))}</p>`:''}
  <textarea id="rulesTxt" rows="7" style="width:100%;font:inherit;font-size:14px;border:2px solid #d9c6ad;border-radius:10px;padding:6px" placeholder="מדביקים כאן את הכללים…"></textarea>
  <p class="muted" style="font-size:12.5px">צורת הכתיבה: בכל שורה שם השורה בבית, נקודתיים, ואחריהם העסקים מופרדים בנקודה-פסיק (;). כלל לפי סכום: שם העסק ונקודתיים, ומתחתיו שורות כמו "148.46 ⬅️ גז דירה", "מתחת ל-100 ⬅️ אוכל בחוץ", "סכום אחר ⬅️ לבירור". "להתעלם" = לא להכניס. "לבירור" = לסמן לבדיקה. בדיקה מול חשבונות בדרייב (כשהחיוב הוא חצי מהחשבון, מוסיפים לשורה את המילה "חצי"): מתחת לשם העסק כותבים שורה כמו 'נמצא בדרייב בתיקייה "דירה להשכרה" ⬅️ ארנונה (דירה להשכרה)'. "הוספה" שומרת את הכללים הקיימים, "החלפה" מוחקת אותם.</p>
  <div class="msg" id="rulesMsg">${esc(UP.rmsg||'')}</div>
  <div class="abtn">${R?'<button type="button" class="main" data-up="rapp">➕ הוספה לכללים הקיימים</button>':''}<button type="button"${R?'':' class="main"'} data-up="rimp">${R?'החלפת כל הכללים':'ייבוא הכללים'}</button>${R?'<button type="button" data-up="rclr">מחיקת הכללים</button>':''}<button type="button" data-up="back">חזרה</button></div>`}
function rulesImport(add){const t=($('rulesTxt')||{}).value||'';const P=parseRules(t);
  if(!P.n){const m=$('rulesMsg');if(m)m.textContent='לא נמצאו כללים בטקסט. כל שורה צריכה להיות: שם השורה בבית, נקודתיים, ואחריהם שמות העסקים.';return}
  const F=ensureFlow(),O=add&&F.rules?F.rules:null;
  // adding keeps the rules that are there: a business written again gets the new row, a rule by amount for the same business is replaced
  const same=(a,b)=>a.names.some(n=>b.names.some(m=>rnorm(n)===rnorm(m)));
  F.rules=O?{cond:(O.cond||[]).filter(c=>!P.cond.some(x=>same(c,x))).concat(P.cond),list:{...(O.list||{}),...P.list},at:Date.now()}:{cond:P.cond,list:P.list,at:Date.now()};
  saveFlow();upRegroup();UP.rmsg=add?`✓ נוספו ${P.nl} עסקים ו-${P.nc} כללים לפי סכום. הכללים הקודמים נשארו.`:`✓ יובאו ${P.nl} עסקים ו-${P.nc} כללים לפי סכום.`;upRender();UP.rmsg=''}
function rulesClear(){if(!confirm('למחוק את כל הכללים?'))return;const F=ensureFlow();delete F.rules;saveFlow();upRegroup();upRender()}
// bills straight from Gmail: search, choose, and the AI reads each one (its PDF, or the text of the email)
const GMAIL='https://gmail.googleapis.com/gmail/v1/users/me/',mailToken=force=>gToken('https://www.googleapis.com/auth/gmail.readonly',force);
const canMail=()=>!!(FB&&MODE==='live'&&user);
async function gmail(path,tok){const r=await fetch(GMAIL+path,{headers:{Authorization:'Bearer '+tok}});if(r.ok)return r.json();let t='';try{t=await r.text()}catch(_){}
  const e=new Error('gmail');e.status=r.status;e.off=/SERVICE_DISABLED|has not been used|is disabled|accessNotConfigured/i.test(t);throw e}
async function gmailT(path){let tok=await mailToken();try{return await gmail(path,tok)}catch(e){if(e.status!==401)throw e;tok=await mailToken(true);return gmail(path,tok)}}
function mailQuery(F){const ms=UP.raw.flatMap(x=>x.r.items.map(pickSeq)).filter(x=>x!=null);let a,b;
  if(ms.length){a=Math.min(...ms)-1;b=Math.max(...ms)+2}else{const n=new Date();b=n.getFullYear()*12+n.getMonth()+1;a=b-3}
  const ds=s=>`${Math.floor(s/12)}/${String(s%12+1).padStart(2,'0')}/01`;
  const W=new Set(['חשבונית','"חשבון חשמל"','"חברת החשמל"','פזגז','"פז גז"','סופרגז','אמישראגז','"מי שבע"','"חשבון מים"','ארנונה','עיריית','"חשבון תקופתי"','invoice']);
  for(const w of catNames(F).slice(0,30))W.add('"'+w+'"');
  for(const c of (F.rules&&F.rules.cond)||[])for(const n of c.names){const x=n.replace(/["'״׳*]/g,'').trim().split(' ').slice(0,3).join(' ');if(x.length>2&&famOf(x))W.add('"'+x+'"')}
  return `after:${ds(a)} before:${ds(b)} (${[...W].join(' OR ')})`}
const mailErr=e=>e&&e.off?'off':e&&(e.code==='auth/popup-closed-by-user'||e.code==='auth/cancelled-popup-request')?'cancel':e&&e.code==='auth/popup-blocked'?'popup':'fail';
async function mailSearch(){if(!UP)return;UP.view='mail';if(!canMail()){UP.mail={st:'err',err:'nouser',list:[]};upRender();return}
  const cfg=await aiCfg();if(!cfg){UP.mail={st:'err',err:'noai',list:[]};upRender();return}if((+cfg.v||1)<2){UP.mail={st:'err',err:'oldai',list:[]};upRender();return}
  UP.mail={st:'load',list:[]};upRender();const F=flowData()||{};
  try{const j=await gmailT('messages?maxResults=60&q='+encodeURIComponent(mailQuery(F)));const ids=(j.messages||[]).map(x=>x.id);const L=[];
    for(let i=0;i<ids.length;i+=8)L.push(...await Promise.all(ids.slice(i,i+8).map(id=>gmailT(`messages/${id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`).catch(()=>null))));
    const hd=(m,n)=>((m.payload&&m.payload.headers)||[]).find(x=>x.name.toLowerCase()===n.toLowerCase())?.value||'';
    UP.mail={st:'list',list:L.filter(Boolean).map(m=>{const subj=hd(m,'Subject')||'(בלי נושא)',from=hd(m,'From').replace(/<[^>]*>/,'').replace(/"/g,'').trim(),done=(F.upl||[]).some(x=>x.h==='gm:'+m.id)||UP.hashes.includes('gm:'+m.id);
      const dt=new Date(+m.internalDate||Date.parse(hd(m,'Date')));return {id:m.id,subj,from,date:isNaN(dt)?'':dt.toLocaleDateString('he-IL'),snip:String(m.snippet||'').slice(0,110),done,sel:false}})};
    mailPick(F)}
  catch(e){UP.mail={st:'err',err:mailErr(e),list:[]}}
  if(UP.mail.st==='list'&&UP.mail.list.some(m=>m.sel)){UP.mail.auto=true;return mailRead()}
  upRender()}
// which mails to read: bills of the same kind as the charges in the uploaded files (water, gas, electricity, city tax), or from a business that appears in them.
// Ads are skipped, and so is a mail whose bill is already kept
// the business names in the expense categories: "סלקום אינטרנט" gives "סלקום"; plain words like "קניות" or "ביטוח" are left out
const CATSTOP=/^(הוצאות|קבועות|תשלומים|תשלום|דירה|נוספים|נוספות|ביטוח|ביטוחים|ביטוחי|קניות|שוטף|חוג|בית|ספר|טיפולים|טיפולי|אוכל|בחוץ|חופשים|חופשה|ציוד|לבית|רואה|חשבון|דמי|כרטיס|אשראי|מנוי|הוראת|קבע|שכר|תיקונים|ביגוד|צעצועים|וספרים|חיים|בריאות|מכשיר|סלולר|אינטרנט|שירותי|שרותי|קרן|קופת|מעשרות|תרומות|חיסכון|חסכון|ועד|וועד|להתעלם|רכב|דלק|שמן|חניונים|דוחות|טסט|אגרות|שנתי|תנועת|נוער|קורס|מצלמת|ונוספים|הכנסה|לרכב|דרך|ארץ|כביש|תקשורת|הבית|באר|שבע|ובריאות|הוואי|תיק|עוסק|מורשה|לאומי|תחב|יישומון|שיניים|תלמוד|תורה|לקורקינט|לקלוד|קוד|מובייל|מוסך|מבטחים|gps|google|שירות|כללי|פרטי|עיריית|ארנונה|חשמל|מים|גז)$/i;
function catNames(F){const S=new Set();for(const c of F.cats||[])for(const x of [c.name,...c.subs.map(y=>y.name)])for(const w of String(x).replace(/\([^)]*\)/g,' ').replace(/["'״׳\-–\/+*.,]/g,' ').split(/\s+/).slice(0,3))if(w.length>=3&&!/\d/.test(w)&&!CATSTOP.test(w))S.add(w);return [...S]}
function catFams(F){const S=new Set();for(const c of F.cats||[])for(const x of c.subs){const f=famOf(c.name+' '+x.name);if(f)S.add(f)}return S}
function mailPick(F){const its=UP.raw.flatMap(x=>x.r.items).filter(it=>it.dir==='out'),fams=new Set([...its.map(it=>famOf(it.desc)).filter(Boolean),...catFams(F)]),
    names=new Set([...its.map(it=>mkOf(it.desc).split(' ')[0]).filter(w=>w&&w.length>=3),...catNames(F)]),kept=new Set((F.invk||[]).map(o=>o.gm).filter(Boolean));
  const BILL=/חשבון|חשבונית|קבלה|שובר|תשלום|invoice|receipt|bill|statement/i,AD=/מבצע|הנחה|פרסומת|הטבה|newsletter|ניוזלטר|הגרלה|מתנה|הזמנה ל|סיכום חדשות|webinar/i;
  const nm=[...names].filter(w=>w.length>=4||catNames(F).includes(w));
  for(const m of UP.mail.list){m.sel=false;if(UP.hashes.includes('gm:'+m.id)||kept.has(m.id))continue;
    // a bill has a bill word in its subject, is not a reply in a conversation and not an ad
    if(!BILL.test(m.subj)||AD.test(m.subj)||/^\s*(re|השב|תשובה)\s*:/i.test(m.subj))continue;
    const f=famOf(m.from)||famOf(m.subj),byKind=f&&fams.has(f),byName=nm.some(w=>m.from.includes(w)||m.subj.includes(w));m.sel=!!(byKind||byName)}}
function mailView(F){const M=UP.mail||{st:'load',list:[]};const pid=(window.FIREBASE_CONFIG||{}).projectId||'';
  let h=`<h4 class="uph">📧 חשבוניות מהמייל</h4><p class="muted">האפליקציה מחפשת ב-Gmail שלך חשבונות מהחודשים של הקבצים שהועלו, ומצליבה אותם עם החיובים שבקבצים ועם כל קטגוריות ההוצאות: חשבונות מאותו סוג (חשמל, גז, מים, ארנונה) או מבית עסק שמופיע בהם נקראים לבד. ${UP.mail&&UP.mail.st==='list'?'לא נמצאו מיילים חדשים שקשורים לחיובים. אפשר לסמן כאן מייל ולקרוא אותו בכל זאת.':''}</p>`;
  const E={nouser:'חיפוש במייל עובד רק כשמחוברים עם חשבון Google.',noai:'קריאת מיילים עוד לא הופעלה על ידי מנהל האפליקציה.',oldai:'מנהל האפליקציה צריך לעדכן את קוד השרת של הבינה המלאכותית (בתפריט החשבון: הגדרת בינה מלאכותית).',
    off:'הגישה ל-Gmail עוד לא הופעלה בפרויקט של האפליקציה. מנהל האפליקציה צריך להפעיל אותה פעם אחת:',cancel:'החיבור ל-Gmail בוטל. אפשר לנסות שוב.',popup:'הדפדפן חסם את חלון ההתחברות. צריך לאפשר חלונות קופצים ולנסות שוב.',fail:'החיפוש במייל נכשל. נסו שוב בעוד רגע.'};
  if(M.st==='load')h+=`<p>⏳ מחפש במייל…</p>`;
  else if(M.st==='err')h+=`<div class="upconf">${esc(E[M.err]||E.fail)}${M.err==='off'&&pid?` <a href="https://console.cloud.google.com/apis/library/gmail.googleapis.com?project=${encodeURIComponent(pid)}" target="_blank" rel="noopener">להפעלת Gmail API</a> (בעמוד שנפתח לוחצים <b>Enable</b> (פירוש: "הפעלה"), ואחרי דקה מנסים שוב)`:''}</div>`;
  else if(!M.list.length)h+=`<p class="muted">לא נמצאו מיילים עם חשבונות בחודשים האלה.</p>`;
  else h+=`<div class="upgroups mailist">${M.list.map((m,i)=>`<label class="upg chk${m.done?' skip':''}"><input type="checkbox" data-um="${i}"${m.sel?' checked':''}${UP.hashes.includes('gm:'+m.id)?' disabled':''}><span><b>${esc(m.subj)}</b><small style="display:block">${esc(m.from)}${m.date?' · '+esc(m.date):''}${m.done?' · נקרא כבר (אפשר לסמן ולקרוא שוב)':''}</small><small style="display:block">${esc(m.snip)}</small></span></label>`).join('')}</div>`;
  return h+`<div class="abtn">${M.list.length?'<button type="button" class="main" data-up="mread">קריאת המיילים שסומנו</button>':''}${M.st!=='load'?'<button type="button" data-up="msearch">חיפוש מחדש</button>':''}<button type="button" data-up="back">חזרה</button></div>`}
const b64u=s=>{s=String(s||'').replace(/-/g,'+').replace(/_/g,'/');return s+'='.repeat((4-s.length%4)%4)};
const u8txt=s=>{try{const b=atob(b64u(s));return new TextDecoder('utf-8').decode(Uint8Array.from(b,c=>c.charCodeAt(0)))}catch(_){return ''}};
const htmlTxt=h=>{try{const d=new DOMParser().parseFromString(String(h).replace(/<(br|\/p|\/div|\/tr|\/td|\/li|\/h\d)\b[^>]*>/gi,'$&\n'),'text/html');d.querySelectorAll('script,style').forEach(x=>x.remove());return (d.body&&d.body.textContent||'').replace(/[ \t\u00a0]+/g,' ').replace(/\n\s*\n+/g,'\n').trim()}catch(_){return ''}};
async function mailRead(){if(!UP||!UP.mail)return;const sel=UP.mail.list.filter(m=>m.sel&&!UP.hashes.includes('gm:'+m.id));if(!sel.length){toast('לא סומן אף מייל');return}UP.view='main';
  for(const m of sel){const f={name:'📧 '+m.subj,st:'wait',msg:'הבינה המלאכותית קוראת את המייל…'};UP.files.push(f);UP.busy++;upRender();
    try{const full=await gmailT(`messages/${m.id}?format=full`);const P=[];const walk=p=>{if(!p)return;P.push(p);(p.parts||[]).forEach(walk)};walk(full.payload);
      const pdf=P.find(p=>(/pdf/i.test(p.mimeType||'')||/\.pdf$/i.test(p.filename||''))&&p.body&&(p.body.attachmentId||p.body.data));let req;
      if(pdf){if((pdf.body.size||0)>UPMAX)throw new Error('הקובץ שבמייל גדול מדי.');const d=pdf.body.data||(await gmailT(`messages/${m.id}/attachments/${pdf.body.attachmentId}`)).data;req={name:pdf.filename||'invoice.pdf',mime:'application/pdf',data:b64u(d)}}
      else{const tp=P.find(p=>p.mimeType==='text/plain'&&p.body&&p.body.data),hp=P.find(p=>p.mimeType==='text/html'&&p.body&&p.body.data);const t=tp?u8txt(tp.body.data):hp?htmlTxt(u8txt(hp.body.data)):full.snippet||'';
        req={name:m.subj,mime:'text/plain',data:('נושא: '+m.subj+'\nמאת: '+m.from+'\nתאריך: '+m.date+'\n\n'+t).slice(0,30000)}}
      const r=await aiSend(req);m.done=true;
      if(!r.items.length&&!r.balances.length&&!r.invoice)throw new Error('לא נמצאה במייל חשבונית או סכומים.');
      UP.hashes.push('gm:'+m.id);upAdd(r,f.name);if(r.invoice&&UP.invs.length)UP.invs[UP.invs.length-1].gm=m.id;f.st='ok';f.msg=upSay(r)}
    catch(err){f.st='err';f.msg=err&&err.status?'לא הצלחנו לקרוא את המייל מ-Gmail.':err&&err.message||'שגיאה בקריאת המייל'}
    UP.busy--;upRender()}}
// admin: the AI server is a small Google Apps Script web app that holds the key. The app keeps only its address (appinfo/ai)
function aiServerScript(){const c=window.FIREBASE_CONFIG||{};return `// "הכסף שלנו" - שרת הבינה המלאכותית לקריאת קבצים (PDF ותמונות)
// המפתח של Anthropic נשמר רק כאן, ב-Script Properties, בשם ANTHROPIC_KEY. הוא אף פעם לא נשלח לאפליקציה.
var FIREBASE_API_KEY = '${c.apiKey||''}';
var FIREBASE_PROJECT = '${c.projectId||''}';
var MODEL = 'claude-haiku-5-5';
var PER_USER_MONTH = 30;   // כמה קבצים כל משתמש יכול לקרוא בחודש
var ALL_USERS_MONTH = 2000; // תקרה חודשית לכל המשתמשים יחד
var BIG_USERS = { '${user&&user.uid||''}': 300 }; // מנהל האפליקציה: מכסה גדולה יותר
function lim_(uid) { return BIG_USERS[uid] || PER_USER_MONTH; }

function doGet() {
  var key = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_KEY');
  return out_({ ok: true, server: 'money-house-ai', v: 4, key: !!key });
}

function doPost(e) {
  try {
    var req = JSON.parse(e.postData.contents);
    var key = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_KEY');
    if (!key) return out_({ ok: false, err: 'nokey' });
    var who = verify_(req.t);
    if (!who) return out_({ ok: false, err: 'auth' });
    if (blocked_(who.uid, req.t)) return out_({ ok: false, err: 'blocked' });
    if (!req.data || req.data.length > 20000000) return out_({ ok: false, err: 'big' });
    var q = take_(who.uid);
    if (q.err) return out_({ ok: false, err: q.err });
    var res = ask_(key, req);
    if (res.err) { give_(who.uid); return out_({ ok: false, err: res.err }); }
    return out_({ ok: true, v: 4, data: res.data, used: q.used, limit: lim_(who.uid) });
  } catch (err) {
    return out_({ ok: false, err: 'read', msg: String(err).slice(0, 200) });
  }
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// בדיקה שהבקשה הגיעה ממשתמש מחובר של האפליקציה
function verify_(idToken) {
  if (!idToken) return null;
  var r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + FIREBASE_API_KEY, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken: idToken }), muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) return null;
  var u = (JSON.parse(r.getContentText()).users || [])[0];
  return u && u.localId ? { uid: u.localId, email: u.email || '' } : null;
}
function blocked_(uid, idToken) {
  var r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + FIREBASE_PROJECT + '/databases/(default)/documents/blocked/' + uid, {
    headers: { Authorization: 'Bearer ' + idToken }, muteHttpExceptions: true });
  return r.getResponseCode() === 200;
}

// מכסות: לכל משתמש ולכולם יחד, לפי חודש
function take_(uid) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var p = PropertiesService.getScriptProperties(), m = Utilities.formatDate(new Date(), 'Asia/Jerusalem', 'yyyyMM');
    var ku = 'u_' + m + '_' + uid, ka = 'all_' + m;
    var nu = Number(p.getProperty(ku) || 0), na = Number(p.getProperty(ka) || 0);
    if (nu >= lim_(uid)) return { err: 'limit' };
    if (na >= ALL_USERS_MONTH) return { err: 'glimit' };
    p.setProperty(ku, String(nu + 1)); p.setProperty(ka, String(na + 1));
    return { used: nu + 1 };
  } finally { lock.releaseLock(); }
}
function give_(uid) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var p = PropertiesService.getScriptProperties(), m = Utilities.formatDate(new Date(), 'Asia/Jerusalem', 'yyyyMM');
    ['u_' + m + '_' + uid, 'all_' + m].forEach(function (k) { var n = Number(p.getProperty(k) || 0); if (n > 0) p.setProperty(k, String(n - 1)); });
  } finally { lock.releaseLock(); }
}

var SCHEMA = { type: 'object', additionalProperties: false, required: ['kind', 'items', 'balances', 'invoice'], properties: {
  kind: { type: 'string', enum: ['credit', 'bank', 'payslip', 'pension', 'invoice', 'other'] },
  items: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['date', 'cdate', 'desc', 'amount', 'dir', 'type', 'cat', 'sub'], properties: {
    date: { type: 'string' }, cdate: { type: 'string' }, desc: { type: 'string' }, amount: { type: 'number' },
    dir: { type: 'string', enum: ['in', 'out'] },
    type: { type: 'string', enum: ['salary', 'income', 'tax', 'pension', 'saving', 'expense', 'refund', 'card_bill', 'transfer'] },
    cat: { type: 'string' }, sub: { type: 'string' } } } },
  balances: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['name', 'company', 'product', 'amount', 'date'], properties: {
    name: { type: 'string' }, company: { type: 'string' },
    product: { type: 'string', enum: ['pension', 'gemel', 'hishtalmut', 'investment_gemel', 'insurance_savings', 'other'] },
    amount: { type: 'number' }, date: { type: 'string' } } } },
  invoice: { type: 'object', additionalProperties: false, required: ['supplier', 'consumer', 'address', 'amount', 'date', 'period'], properties: {
    supplier: { type: 'string' }, consumer: { type: 'string' }, address: { type: 'string' }, amount: { type: 'number' }, date: { type: 'string' }, period: { type: 'string' } } } } };

function ask_(key, req) {
  var cats = (req.cats || []).map(function (c) { return '- ' + c.n + ': ' + (c.s || []).join(', '); }).join('\\n') || '(none yet)';
  var inc = (req.inc || []).join(', ') || '(none yet)';
  var prompt = 'Read this Israeli household financial document and return its data as JSON.\\n' +
    'kind: credit = credit card statement, bank = bank account statement, payslip = salary slip, pension = pension/gemel/hishtalmut report, invoice = a utility or municipal bill (electricity, gas, water, arnona and similar).\\n' +
    'The document may be the text of an email. If it is an advertisement or has no financial data, return kind other with no items.\\n' +
    'items: every money movement. date as YYYY-MM-DD: the purchase or transaction date. cdate: for credit cards the charge date as YYYY-MM-DD when it is shown separately, else an empty string. desc = the business or action name exactly as written (Hebrew). amount = positive number in shekels (for installments use the amount charged this month). dir = out (money leaves) or in (money arrives).\\n' +
    'type: salary (net pay), income (other income), tax (income tax, national insurance, VAT, municipal tax), pension (deposit to pension/gemel/hishtalmut), saving (deposit to savings), expense, refund (money returned for a purchase), card_bill (a bank line paying a credit card bill), transfer (between the family\\'s own accounts).\\n' +
    (req.full ? 'For a payslip return only: the net pay as one salary item, one pension item per fund for the employee plus employer deposits to pension, gemel and hishtalmut (dir out), and one tax item for each deduction of income tax, national insurance and health tax (dir out, desc as written).\\n' : 'For a payslip return only: the net pay as one salary item, and one pension item per fund for the employee plus employer deposits to pension, gemel and hishtalmut (dir out). Do not return taxes deducted from the salary.\\n') +
    'For an invoice return items as an empty list and fill invoice: supplier = the company name in Hebrew, consumer = the consumer, customer, contract or account number exactly as written, address = the address of the property served, amount = the total to pay in shekels, date = the issue or payment date as YYYY-MM-DD, period = the billing period as written. For any other kind return invoice with empty strings and amount 0.\\n' +
    'For a pension/gemel/hishtalmut report return the current balance of each fund in balances (company = the fund company in Hebrew, date = the balance date), and items only for deposits shown.\\n' +
    'cat and sub: for expenses choose the best existing category and row from this list, or suggest a short new Hebrew name if nothing fits. Leave empty for income.\\n' + cats + '\\n' +
    'Existing income sources: ' + inc + '\\n' +
    'Do not invent data. Skip totals and summary lines.';
  var block = /^image\\//.test(req.mime)
    ? { type: 'image', source: { type: 'base64', media_type: req.mime, data: req.data } }
    : req.mime === 'text/plain'
      ? { type: 'document', source: { type: 'text', media_type: 'text/plain', data: String(req.data).slice(0, 60000) } }
      : { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: req.data } };
  var body = { model: MODEL, max_tokens: 16000, output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    messages: [{ role: 'user', content: [block, { type: 'text', text: prompt }] }] };
  var r = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', { method: 'post', contentType: 'application/json',
    headers: { 'x-api-key': key, 'anthropic-version': '2026-10-21' }, payload: JSON.stringify(body), muteHttpExceptions: true });
  var code = r.getResponseCode(), j = {};
  try { j = JSON.parse(r.getContentText()); } catch (e) {}
  if (code === 400 && /pdf|document|image|password|encrypt/i.test(r.getContentText())) return { err: 'read' };
  if (code !== 200) return { err: 'api' };
  if (j.stop_reason === 'refusal') return { err: 'refused' };
  if (j.stop_reason === 'max_tokens') return { err: 'long' };
  var t = (j.content || []).filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('');
  try { return { data: JSON.parse(t) }; } catch (e) { return { err: 'read' }; }
}
`}
function openAiSetup(){closeAddUI();const el=document.createElement('div');el.id='addDlg';el.className='addwrap';
  el.innerHTML=`<div class="adlg fixed updlg" role="dialog" aria-modal="true" aria-label="הגדרת הבינה המלאכותית"><h3>🤖 קריאת PDF ותמונות בעזרת בינה מלאכותית</h3><div id="aiBody"><p>טוען…</p></div></div>`;document.body.appendChild(el);
  const t=navTop();if(!(t&&t.t==='dlg'))navPush({t:'dlg'});
  el.addEventListener('click',async e=>{if(e.target===el||e.target.closest('[data-ai=close]')){closeAdd();return}
    const c=e.target.closest('[data-ai=copy]');if(c){try{await navigator.clipboard.writeText(aiServerScript());c.textContent='הקוד הועתק ✓'}catch(_){const ta=$('aiCode');ta.hidden=false;ta.select()}return}
    const s=e.target.closest('[data-ai=save]');if(s){const u=$('aiUrl').value.trim(),msg=$('aiMsg');if(!/^https:\/\/script\.google(usercontent)?\.com\/.+/.test(u)){msg.textContent='הכתובת צריכה להתחיל ב-https://script.google.com/';return}
      s.disabled=true;msg.textContent='בודק את השרת…';try{const r=await fetch(u);const j=await r.json();if(!j||j.server!=='money-house-ai')throw 0;
        await INFO().doc('ai').set({url:u,v:+j.v||1,at:Date.now()});AICFG={url:u,v:+j.v||1};msg.textContent=(+j.v||1)<2?'השרת עובד, אבל זה הקוד הישן: הוא לא יודע לקרוא מיילים וחשבוניות. צריך להעתיק שוב את הקוד, להדביק במקום הקוד הקודם, ולפרסם גרסה חדשה (ראו למעלה).':j.key?'✓ מעולה! השרת עובד והמפתח מוגדר. מעכשיו כל המשתמשים יכולים להעלות PDF, תמונות וחשבוניות מהמייל.':'השרת נשמר ועובד, אבל עוד חסר בו המפתח (צעד 3).'}
      catch(err){msg.textContent=err&&err.code==='permission-denied'?'אין הרשאה לשמור. צריך לעדכן את כללי האבטחה מתוך מאגר הנרשמים.':'לא הצלחנו להתחבר לשרת. בדקו שבחרתם "Anyone" (פירוש: "כל אחד") בצעד 5, ושהעתקתם את כל הכתובת.'}s.disabled=false}});
  let cur='',cv=0;Promise.resolve().then(()=>INFO().doc('ai').get()).then(d=>{const x=d&&d.exists&&d.data()||{};cur=x.url||'';cv=+x.v||1}).catch(()=>{}).then(()=>{const b=$('aiBody');if(!b)return;
    b.innerHTML=`${cur&&cv<4?`<div class="upconf"><b>יש קוד שרת חדש</b> (קריאת מס הכנסה וביטוח לאומי מתלוש המשכורת בהדרכת "יצירת בית הכספים", ומכסה של 300 קבצים בחודש לחשבון שלך). פעם אחת: לוחצים כאן למטה "העתקת קוד השרת", נכנסים לפרויקט ב-script.google.com, מוחקים את הקוד הישן ומדביקים את החדש, שומרים. אחר כך <b>Deploy</b> (פירוש: "פרסום") ← <b>Manage deployments</b> (פירוש: "ניהול פרסומים") ← סמל העיפרון ← ב-<b>Version</b> (פירוש: "גרסה") בוחרים <b>New version</b> (פירוש: "גרסה חדשה") ← <b>Deploy</b>. הכתובת נשארת אותה כתובת. בסוף לוחצים כאן "שמירה ובדיקה".</div>`:''}<p class="muted">${cur?'✓ השרת כבר מוגדר. אפשר להחליף אותו כאן.':'פעם אחת בלבד: מקימים שרת קטן וחינמי ב-Google Apps Script. הוא שומר את המפתח בצורה פרטית, וכך כל המשתמשים יכולים לקרוא קבצים בלי שהמפתח ייחשף.'}</p>
    <ol class="aisteps"><li><b>מפתח מ-Anthropic:</b> נכנסים ל-console.anthropic.com ונרשמים. ב-<b>Billing</b> (פירוש: "חיוב") טוענים סכום קטן, למשל 5 דולר. ב-<b>Limits</b> (פירוש: "מגבלות") אפשר לקבוע תקרת הוצאה חודשית. ב-<b>API Keys</b> (פירוש: "מפתחות") לוחצים <b>Create Key</b> (פירוש: "יצירת מפתח") ומעתיקים אותו.</li>
    <li><b>פרויקט חדש:</b> נכנסים ל-script.google.com, לוחצים <b>New project</b> (פירוש: "פרויקט חדש"), מוחקים את מה שכתוב שם ומדביקים את הקוד:<br><button type="button" class="sbtn" data-ai="copy">העתקת קוד השרת</button><textarea id="aiCode" hidden rows="5" dir="ltr">${esc(aiServerScript())}</textarea> ואז שומרים (סמל הדיסקט).</li>
    <li><b>שמירת המפתח:</b> בתפריט הצד לוחצים על גלגל השיניים <b>Project Settings</b> (פירוש: "הגדרות הפרויקט"). למטה, ב-<b>Script Properties</b> (פירוש: "מאפייני הסקריפט"), לוחצים <b>Add script property</b> (פירוש: "הוספת מאפיין"). בשם כותבים <b dir="ltr">ANTHROPIC_KEY</b>, בערך מדביקים את המפתח, ולוחצים <b>Save</b> (פירוש: "שמירה").</li>
    <li><b>פרסום:</b> למעלה לוחצים <b>Deploy</b> (פירוש: "פרסום") ואז <b>New deployment</b> (פירוש: "פרסום חדש"). ליד <b>Select type</b> (פירוש: "בחירת סוג") לוחצים על גלגל השיניים ובוחרים <b>Web app</b> (פירוש: "אפליקציית רשת").</li>
    <li>ב-<b>Execute as</b> (פירוש: "להריץ בשם") בוחרים <b>Me</b> (פירוש: "אני"). ב-<b>Who has access</b> (פירוש: "למי יש גישה") בוחרים <b>Anyone</b> (פירוש: "כל אחד"). זה בטוח: השרת עונה רק למשתמשים מחוברים של האפליקציה, ויש מכסה לכל משתמש. לוחצים <b>Deploy</b> ומאשרים את ההרשאות (אם מופיע "Google hasn't verified this app", לוחצים <b>Advanced</b> ואז <b>Go to…</b>).</li>
    <li>מעתיקים את ה-<b>Web app URL</b> (פירוש: "כתובת האפליקציה") ומדביקים כאן:</li></ol>
    <label class="af"><span>כתובת השרת</span><input id="aiUrl" type="url" dir="ltr" placeholder="https://script.google.com/macros/s/.../exec" value="${esc(cur)}"></label>
    <div class="abtn"><button type="button" class="main" data-ai="save">שמירה ובדיקה</button><button type="button" data-ai="close">סגירה</button></div><div class="msg" id="aiMsg"></div>
    <p class="muted" style="font-size:12.5px">📧 לקריאת חשבוניות ישר מהמייל צריך גם להפעיל פעם אחת את הגישה ל-Gmail: <a href="https://console.cloud.google.com/apis/library/gmail.googleapis.com?project=${encodeURIComponent((window.FIREBASE_CONFIG||{}).projectId||'')}" target="_blank" rel="noopener">להפעלת Gmail API</a>, ובעמוד שנפתח לוחצים <b>Enable</b> (פירוש: "הפעלה").</p>
    <p class="muted" style="font-size:12.5px">עלות משוערת עם Haiku: אגורה עד שתיים לכל קובץ. כל משתמש מוגבל ל-30 קבצים בחודש (החשבון שלך: 300), וכל המשתמשים יחד ל-2,000 (אפשר לשנות בראש הקוד).</p>`})}
function demoFlow(){const s1=seqOf('נובמבר 26');const M=(base,vary,ph=0)=>{const m={};for(let k=0;k<12;k++){const v=Math.round(base*(1+vary*Math.sin(k*1.7+ph)));if(v>0)m[s1-11+k]=v}return m};const S=(name,m,x)=>({name,m,...x});
  return {type:'flow',v:1,income:[{name:'משכורת הורה א׳',exp:14500,m:{}},{name:'משכורת הורה ב׳',exp:11800,m:{}},{name:'שכירות מדירה מושכרת',exp:3400,m:{}}],
    cats:[{name:'רכב',subs:[S('דלק',M(850,.2,1)),S('ביטוח רכב',M(380,0)),S('טיפולים ותיקונים',M(250,.9,2))]},{name:'תקשורת',subs:[S('סלולר',M(120,0)),S('אינטרנט',M(95,0))]},
      {name:'הוצאות קבועות',subs:[S('שכר דירה',M(4800,0)),S('ארנונה',M(520,.1,3)),S('חשמל',M(430,.25,1)),S('מים',M(160,.3,2)),S('גנים וצהרונים',M(2600,.05,1))]},
      {name:'קניות',subs:[S('סופר',M(2900,.12,2)),S('ביגוד',M(450,.6,4))]},{name:'בריאות',subs:[S('ביטוחי בריאות',M(420,0)),S('קופת חולים',M(190,0))]},
      {name:'פנאי וחופשות',subs:[S('אוכל בחוץ',M(480,.3,5)),S('חופשות',M(700,.9,1))]},{name:'חיסכון',subs:[S('הפקדה לקופת גמל להשקעה',M(1000,0),{lock:true}),S('הפקדה לחיסכון לכל ילד',M(150,0),{lock:true})]}]}}

/* ---------- camera, input, render loop ---------- */
let dirty=true,fly=null;
function flyTo(t,pos,dur=900){const {camera,controls}=R3;fly={t0:performance.now(),dur,ft:controls.target.clone(),fp:camera.position.clone(),tt:t,tp:pos}}
function viewFor(rect,distMul=1){
  const {camera,controls}=R3;const t=new THREE.Vector3((rect[0]+rect[2])/2*K,.5,(rect[1]+rect[3])/2*K);
  const sz=Math.max(rect[2]-rect[0],rect[3]-rect[1])*K;let d=(sz*1.25+4)*distMul;if(camera.aspect<.8)d*=Math.max(1.55,.9/camera.aspect);
  const s=new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));s.radius=d;s.phi=Math.min(1.05,Math.max(.62,s.phi));
  return [t,t.clone().add(new THREE.Vector3().setFromSpherical(s))];
}
function goRoom(k){if(!R3)return;
  if(k==='all'||k==='hall'){const {camera,controls}=R3;const t=new THREE.Vector3(15,.5,21);const s=new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));s.radius=allDist();s.phi=.95;flyTo(t,t.clone().add(new THREE.Vector3().setFromSpherical(s)));return}
  const r=k==='flow'?FX.all:k==='split'?[SPLITR[0]-40,SPLITR[1]-40,SPLITR[2]+160,SPLITR[3]+40]:k==='kids'?[2960,1000,4000,2000]:CELLS[k];if(!r)return;
  const [t,p]=viewFor(r);if(false){const tt=t.clone(),off=p.clone().sub(t),sp=new THREE.Spherical().setFromVector3(off);if(k==='flow'){tt.z=-12;sp.radius*=R3.camera.aspect<.8?1.4:.85}else if(k==='expense'&&R3.camera.aspect<.8)sp.radius*=1.2;sp.theta=.25;sp.phi=.72;flyTo(tt,tt.clone().add(new THREE.Vector3().setFromSpherical(sp)));return}flyTo(t,p);
}
function orbitBy(dTheta,dMul=1){const {camera,controls}=R3;const s=new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));s.theta+=dTheta;s.radius=Math.max(controls.minDistance,Math.min(controls.maxDistance,s.radius*dMul));flyTo(controls.target.clone(),controls.target.clone().add(new THREE.Vector3().setFromSpherical(s)),600)}
const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
function pick(e){const r=R3.renderer.domElement.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);ray.setFromCamera(ndc,R3.camera);return ray.intersectObjects(R3.root.children,true).filter(h=>!h.object.isLine)}
// ---- arranging the house: move, turn and resize rugs; move and turn furniture ----
let LAY=null,LAYHL=null;
function layGroup(sel){let g=null;if(sel&&R3)R3.root.traverse(o=>{const l=o.userData.lay;if(l&&l.t===sel.t&&l.id===sel.id)g=o});return g}
function layHilite(){if(LAYHL){LAYHL.parent&&LAYHL.parent.remove(LAYHL);LAYHL=null}const g=LAY&&LAY.sel&&layGroup(LAY.sel);if(g){const bb=new THREE.Box3().setFromObject(g),sz=bb.getSize(new THREE.Vector3()),c=bb.getCenter(new THREE.Vector3());sz.y=Math.max(sz.y,.15);
    const geo=new THREE.BoxGeometry(sz.x+.12,sz.y+.08,sz.z+.12);LAYHL=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:0x22c55e,transparent:true,opacity:.28,depthWrite:false}));
    LAYHL.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo),new THREE.LineBasicMaterial({color:0x15803d})));LAYHL.position.copy(c);LAYHL.userData.c0=c.clone();LAYHL.renderOrder=9;R3.root.add(LAYHL)}dirty=true}
function layBar(){const s=LAY&&LAY.sel;let t,btn='';
  if(!s)t='מצב סידור · לחץ/י על שטיח או רהיט כדי לבחור אותו';
  else if(s.t==='rug'){const g=layGroup(s);t='גרירה מזיזה את השטיח';btn=`<button data-ly="rl">↺ סיבוב</button><button data-ly="rr">↻ סיבוב</button><button data-ly="s-">שטיח −</button><button data-ly="s+">שטיח +</button>${g&&g.userData.lay.text?'<button data-ly="t-">כיתוב −</button><button data-ly="t+">כיתוב +</button>':''}<button data-ly="reset">איפוס</button>`}
  else{const o=s.t==='obj'&&objById(s.id);t=(o?first(o.title)+' · ':'')+(s.t==='obj'?'גרירה מזיזה את הרהיט':'גרירה מזיזה את הפריט');btn='<button data-ly="r90l">↺ 90°</button><button data-ly="r90r">↻ 90°</button><button data-ly="rl">↺ 15°</button><button data-ly="rr">↻ 15°</button><button data-ly="z-">גודל −</button><button data-ly="z+">גודל +</button><button data-ly="reset">איפוס</button>';
    const fc=s.t==='deco'&&s.id.startsWith('fc2:')&&fcatOf(s.id);if(fc){const cur=ficonOf(fc.name)[0];btn+='<div class="lico"><span>סוג האלמנט:</span>'+FMODELS.map(([k,e,n])=>`<button data-ly="ico:${k}" class="${k===cur?'on':''}" title="${n}" aria-label="${n}">${e}</button>`).join('')+'</div>'}}
  $('layTxt').textContent=t;$('layBtns').innerHTML=btn+(s?'<button data-ly="desel" class="ldesel">✓ בטל סימון</button>':'')+'<button data-ly="done" class="ldone">יציאה מסידור</button>'}
function enterLay(){if(!canEdit()){toast('אי אפשר לערוך כרגע');return}if(LAY)return;closeCardNow();LAY={sel:null};navPush({t:'lay'});$('layBar').hidden=false;$('addFab').classList.add('lay');layBar();$('hint').style.opacity=0;if(typeof wzBtnUpd==='function')wzBtnUpd()}
function exitLayUI(){LAY=null;layHilite();$('layBar').hidden=true;$('addFab').classList.remove('lay');if(typeof wzBtnUpd==='function')wzBtnUpd()}
function exitLay(){const t=navTop();if(t&&t.t==='lay')history.back();else exitLayUI()}
function laySave(rebuildObjs){saveMeta();if(rebuildObjs)rebuildAll();else build3D();layHilite();layBar()}
function layAct(a){if(!LAY)return;if(a==='done'){exitLay();return}if(a==='desel'){LAY.sel=null;layHilite();layBar();return}const s=LAY.sel;if(!s)return;const P=PREFS.layout||(PREFS.layout={rug:{},obj:{}});P.rug=P.rug||{};P.obj=P.obj||{};
  if(s.t==='rug'){const g=layGroup(s);if(!g)return;const L=P.rug[s.id]||(P.rug[s.id]={});const st=Math.PI/12;
    if(a==='reset')delete P.rug[s.id];else if(a==='rl')L.r=(L.r||0)+st;else if(a==='rr')L.r=(L.r||0)-st;
    else if(a==='s+'||a==='s-')L.s=Math.min(3,Math.max(.4,(L.s||1)*(a==='s+'?1.1:1/1.1)));else if(a==='t+'||a==='t-')L.ts=Math.min(2.5,Math.max(.3,(L.ts||1)*(a==='t+'?1.12:1/1.12)));
    laySave(false)}
  else{const st={rl:Math.PI/12,rr:-Math.PI/12,r90l:Math.PI/2,r90r:-Math.PI/2}[a];
    if(a.startsWith('ico:')&&s.t==='deco'){const c=fcatOf(s.id);if(c){PREFS.ficon=PREFS.ficon||{};PREFS.ficon[key(c.name)]=a.slice(4);laySave(false)}return}
    const zf=a==='z+'?1.12:a==='z-'?1/1.12:0;
    if(s.t==='deco'&&zf){const g=layGroup(s);if(!g)return;P.deco=P.deco||{};const L=P.deco[s.id]||(P.deco[s.id]={u:g.userData.lay.u,v:g.userData.lay.v});L.s=Math.min(3,Math.max(.35,(L.s||1)*zf));laySave(false);return}
    if(s.t==='obj'&&zf){const ob=objById(s.id);if(!ob)return;const k=layKey(ob),L=P.obj[k]||(P.obj[k]={u:ob.u,v:ob.v,f:ob.f,r:ob.rot||0});L.s=Math.min(2.5,Math.max(.4,(L.s||1)*zf));laySave(true);return}
    if(s.t==='deco'){P.deco=P.deco||{};if(a==='reset')delete P.deco[s.id];else if(st){const g=layGroup(s);if(!g)return;const L=P.deco[s.id]||(P.deco[s.id]={u:g.userData.lay.u,v:g.userData.lay.v});L.r=((L.r||0)+st)%(2*Math.PI)}laySave(false);return}
    const ob=objById(s.id);if(!ob)return;const k=layKey(ob);
    if(a==='reset')delete P.obj[k];else if(st){const L=P.obj[k]||(P.obj[k]={u:ob.u,v:ob.v,f:ob.f});L.r=((L.r||0)+st)%(2*Math.PI)}
    laySave(true)}}
function layHit(e){const r=R3.renderer.domElement.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);ray.setFromCamera(ndc,R3.camera);
  for(const h of ray.intersectObjects(R3.root.children,true)){if(h.object.isLine)continue;if(LAYHL&&(h.object===LAYHL||h.object.parent===LAYHL))continue;let o=h.object;while(o&&!o.userData.lay)o=o.parent;if(o)return o}return null}
const FLOOR=new THREE.Plane(new THREE.Vector3(0,1,0),0);
function floorAt(e){const r=R3.renderer.domElement.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);ray.setFromCamera(ndc,R3.camera);const p=new THREE.Vector3();return ray.ray.intersectPlane(FLOOR,p)?p:null}
function bindLay(el){let drag=null;
  el.parentElement.addEventListener('pointerdown',e=>{if(!LAY||e.target!==el||!e.isPrimary)return;const g=layHit(e);if(!g)return;const l=g.userData.lay;
    // only the selected item can be dragged; any other touch moves the view (a tap selects, see the tap handler)
    if(!LAY.sel||LAY.sel.t!==l.t||LAY.sel.id!==l.id)return;
    e.stopPropagation();e.preventDefault();
    const p=floorAt(e);if(!p)return;drag={g,p0:p,g0:g.position.clone(),id:e.pointerId,moved:false,x:e.clientX,y:e.clientY};R3.controls.enabled=false},true);
  // a long press outside "arranging the house": selects the item under the finger, and the same finger can go on and drag it
  el.__layGrab=e=>{const g=layHit(e);if(!g||!canEdit()||PLACE||GDEMO)return false;const l=g.userData.lay;enterLay();if(!LAY)return false;LAY.sel={t:l.t,id:l.id};layHilite();layBar();
    try{navigator.vibrate&&navigator.vibrate(30)}catch(_){}const p=floorAt(e);if(p){drag={g,p0:p,g0:g.position.clone(),id:e.pointerId,moved:false,x:e.clientX,y:e.clientY};R3.controls.enabled=false}
    toast('✋ האלמנט סומן: גוררים אותו באצבע. כשמסיימים לוחצים "יציאה מסידור" למעלה',3500);return true};
  addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return;drag.moved=true;const p=floorAt(e);if(!p)return;
    drag.g.position.set(drag.g0.x+p.x-drag.p0.x,drag.g0.y,drag.g0.z+p.z-drag.p0.z);if(LAYHL)LAYHL.position.set(LAYHL.userData.c0.x+p.x-drag.p0.x,LAYHL.userData.c0.y,LAYHL.userData.c0.z+p.z-drag.p0.z);dirty=true});
  const end=e=>{if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;R3.controls.enabled=true;if(!d.moved)return;
    const du=Math.round((d.g.position.x-d.g0.x)/K),dv=Math.round((d.g.position.z-d.g0.z)/K);const l=d.g.userData.lay,P=PREFS.layout;P.rug=P.rug||{};P.obj=P.obj||{};
    if(l.t==='rug'){const L=P.rug[l.id]||(P.rug[l.id]={});L.u=l.u+du;L.v=l.v+dv;laySave(false)}
    else if(l.t==='deco'){P.deco=P.deco||{};const L=P.deco[l.id]||(P.deco[l.id]={});L.u=l.u+du;L.v=l.v+dv;laySave(false)}
    else{const ob=objById(l.id);if(!ob)return;const L=P.obj[layKey(ob)]||{};P.obj[layKey(ob)]={...L,u:ob.u+du,v:ob.v+dv,f:ob.f,r:ob.rot||0};laySave(true)}};
  addEventListener('pointerup',end);addEventListener('pointercancel',end)}
function bindInput(){
  const el=R3.renderer.domElement,{controls}=R3;let down=null;bindLay(el);
  controls.addEventListener('start',()=>{fly=null;$('hint').style.opacity=0});controls.addEventListener('change',()=>dirty=true);
  // two-finger twist turns the house around its centre (pinch zoom and two-finger move stay with OrbitControls)
  const tp=new Map();let twA=null,twAcc=0,twOn=false;const Y=new THREE.Vector3(0,1,0);
  const ang=()=>{const [a,b]=[...tp.values()];return Math.atan2(b[1]-a[1],b[0]-a[0])};
  const twistStart=()=>{twA=tp.size===2?ang():null;twAcc=0;twOn=false};
  el.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')return;tp.set(e.pointerId,[e.clientX,e.clientY]);twistStart()});
  el.addEventListener('pointermove',e=>{if(e.pointerType!=='touch'||!tp.has(e.pointerId))return;tp.set(e.pointerId,[e.clientX,e.clientY]);
    if(tp.size!==2||twA==null)return;const a=ang();let d=a-twA;twA=a;if(d>Math.PI)d-=2*Math.PI;if(d<-Math.PI)d+=2*Math.PI;
    if(!twOn){twAcc+=d;if(Math.abs(twAcc)<.07)return;twOn=true;d=twAcc}
    const {camera}=R3;const off=camera.position.clone().sub(controls.target).applyAxisAngle(Y,d);camera.position.copy(controls.target).add(off);fly=null;dirty=true});
  const tEnd=e=>{if(!tp.has(e.pointerId))return;tp.delete(e.pointerId);twistStart()};
  el.addEventListener('pointerup',tEnd);el.addEventListener('pointercancel',tEnd);
  el.addEventListener('contextmenu',e=>e.preventDefault());
  if(matchMedia('(pointer:coarse)').matches)$('hint').textContent='אצבע אחת מזיזה · צביטה לזום · סיבוב בשתי אצבעות מסובב את הבית · לחיצה על מגירה פותחת אותה';
  else $('hint').textContent='גרירה מזיזה · גרירה בכפתור ימני מסובבת · גלגלת לזום · לחיצה על מגירה פותחת אותה';
  let lp=null;const lpOff=()=>{if(lp){clearTimeout(lp.t);lp=null}};
  el.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY,t:performance.now(),n:(down&&down.n)||0};lpOff();
    if(LAY||!e.isPrimary||e.button>0||!canEdit())return;const ev={clientX:e.clientX,clientY:e.clientY,pointerId:e.pointerId};lp={x:e.clientX,y:e.clientY,t:setTimeout(()=>{lp=null;if(el.__layGrab(ev))down=null},550)}});
  el.addEventListener('pointermove',e=>{if(lp&&(!e.isPrimary||Math.hypot(e.clientX-lp.x,e.clientY-lp.y)>8))lpOff()});
  el.addEventListener('pointerup',lpOff);el.addEventListener('pointercancel',lpOff);el.addEventListener('pointerdown',e=>{if(!e.isPrimary)lpOff()});
  el.addEventListener('pointerup',e=>{if(!down)return;const mv=Math.hypot(e.clientX-down.x,e.clientY-down.y),dt=performance.now()-down.t;down=null;if(LAY){if(mv<=7&&dt<=600){const g=layHit(e),l=g&&g.userData.lay;LAY.sel=l?{t:l.t,id:l.id}:null;layHilite();layBar()}return}if(mv>7||dt>600)return;
    const hits=pick(e);
    if(PLACE){const g=hits.find(x=>x.object.userData.ghost);if(g){chooseGhost(g.object.userData.ghost);return}
      if(PLACE.kind==='drawer'){const hh=hits.find(x=>{let o=x.object;while(o&&!o.userData.obj)o=o.parent;return !!o});if(hh){let o=hh.object;while(!o.userData.obj)o=o.parent;if(addTargets().some(t=>t.id===o.userData.obj)){chooseGhost('drw:'+o.userData.obj);return}}}
      return}
    const h=hits.find(x=>{let o=x.object;while(o&&!o.userData.obj)o=o.parent;return !!o});
    if(h){let o=h.object,drw=null;for(let q=o;q;q=q.parent)if(q.userData.drw){drw=q.userData.drw;break}
      while(!o.userData.obj)o=o.parent;const ob=objById(o.userData.obj);if(ob){activate(ob,drw);return}}
    if(OPEN){closeDrawer();return}
    if(panelObj)closePanel();
  });
  el.addEventListener('dblclick',e=>{const h=pick(e)[0];if(!h)return;const {camera,controls}=R3;const t=h.point.clone();t.y=.5;const off=camera.position.clone().sub(controls.target).multiplyScalar(.55);if(off.length()<controls.minDistance)off.setLength(controls.minDistance);flyTo(t,t.clone().add(off),600)});
  $('labels').addEventListener('click',e=>{if(e.target.closest('.edin'))return;
    {const fm=e.target.closest('[data-fm]');if(fm){flowStep(fm.dataset.fm);return}}
    {const g=e.target.closest('[data-ghost]');if(g){chooseGhost(g.dataset.ghost);return}}
    if(PLACE)return;
    {const dc=e.target.closest('[data-dc]');if(dc){const a=dc.dataset.dc;if(a==='close')closeDrawer();else if(a==='edit')cardEdit(dc);
      else if(CARD&&(a==='ren'||a==='note'||a==='renobj')){const o=objById(CARD.id),i=CARD.i,d=o&&o.dl[i];if(!d)return;
        if(a==='ren')textEdit(dc,first(d.label),false,v=>renameItem(o,i,v));else if(a==='note')textEdit(dc,rest(d.ref[fldOf(d.ref)]),true,v=>noteItem(o,i,v));else textEdit(dc,o.kind==='lbox'?o.title:o.cat.cat,false,v=>renameObj(o,v))}
      else if((a==='del'||a==='delobj')&&CARD){if(!dc.dataset.arm){dc.dataset.arm='1';dc.dataset.txt=dc.textContent;dc.classList.add('armed');dc.textContent='לחצו שוב לאישור ההסרה';setTimeout(()=>{if(dc.isConnected){delete dc.dataset.arm;dc.classList.remove('armed');dc.textContent=dc.dataset.txt}},4000);return}
        const o=objById(CARD.id);if(!o)return;if(a==='del')removeItem(o,CARD.i);else removeObj(o)}
      else if(a==='add'&&CARD){const o=objById(CARD.id);if(o&&o.type==='cabinet'){const t=navTop();setOpen(null);if(t&&t.t==='drawer')NAV[NAV.length-1]={t:'place'};setPlace('cab')}else openAdd({fixed:true,at:'drawer',obj:CARD.id})}else if(a==='more'&&CARD){const o=objById(CARD.id);const t=navTop();setOpen(null);if(t&&t.t==='drawer')NAV[NAV.length-1]={t:'panel'};else navPush({t:'panel'});if(o)openPanel(o,false)}return}}{const st=e.target.closest('.plate.safe strong,.plate.fin strong');if(st&&EDITMODE&&canEdit()){plateEdit(st);return}}const p=e.target.closest('[data-obj]');if(p){const o=objById(p.dataset.obj);if(o)activate(o,null)}});
  $('labels').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){{const g=e.target.closest('[data-ghost]');if(g){e.preventDefault();chooseGhost(g.dataset.ghost);return}}const p=e.target.closest('[data-obj]');if(p){e.preventDefault();const o=objById(p.dataset.obj);if(o)activate(o,null)}else{const dc=e.target.closest('[data-dc]');if(dc&&!e.target.closest('input,textarea')){e.preventDefault();dc.click()}}}});
  $('cam').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(!b)return;const z=b.dataset.c;if(z==='in')orbitBy(0,.7);else if(z==='out')orbitBy(0,1/.7);else if(z==='left')orbitBy(-Math.PI/4);else if(z==='right')orbitBy(Math.PI/4);else goRoom('all')});
  addEventListener('keydown',e=>{if(e.key==='Escape'){if(PLACE){cancelPlace();return}if(edOpen)closeEditor();else if(panelObj)closePanel();else if(OPEN)closeDrawer();return}
    if(panelObj||edOpen||e.target.closest('input,select,textarea,button,[data-obj]'))return;
    if(e.key==='ArrowLeft')orbitBy(-Math.PI/8);else if(e.key==='ArrowRight')orbitBy(Math.PI/8);else if(e.key==='+'||e.key==='=')orbitBy(0,.8);else if(e.key==='-')orbitBy(0,1.25);else return;e.preventDefault()});
}
let lastWhere='';
function loop(now){
  requestAnimationFrame(loop);if(!R3)return;const {renderer,scene,camera,controls}=R3;
  if(fly){const k=Math.min(1,(now-fly.t0)/fly.dur),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;controls.target.lerpVectors(fly.ft,fly.tt,e);camera.position.lerpVectors(fly.fp,fly.tp,e);if(k>=1)fly=null;dirty=true}
  if(controls.update())dirty=true;
  controls.target.x=Math.max(-12,Math.min(44,controls.target.x));controls.target.z=Math.max(-2,Math.min(48,controls.target.z));controls.target.y=.5;
  // walls between the camera and the house drop to a low rim
  const cx=camera.position.x,cz=camera.position.z;
  for(const w of WALLS){let goal=1;if(w.ext){const side=w.axis==='u'?Math.sign(cz-w.cz):Math.sign(cx-w.cx);const d=w.axis==='u'?(w.cz-w.c[1])*side:(w.cx-w.c[0])*side;goal=d< -1?1:.15}
    if(Math.abs(w.s-goal)>.002){w.s+=(goal-w.s)*.16;w.m.scale.y=w.s;dirty=true;const vis=w.s>.85;for(const a of w.attach)a.visible=vis}}
  if(GHOSTS.length&&GHOST_M){GHOST_M.opacity=.25+.17*Math.sin(now/260);dirty=true}
  {const dt=Math.min(.05,(now-(loop.last||now))/1000);loop.last=now;walkStep(dt,now)}
  if(FANIM&&fanimStep(now,camera))dirty=true;
  for(const M of MOVERS)if(M.k!==M.goal){M.k+=Math.sign(M.goal-M.k)*Math.min(Math.abs(M.goal-M.k),.075);applyMover(M);dirty=true}
  if(!dirty)return;dirty=false;renderer.render(scene,camera);
  // labels
  const W=renderer.domElement.clientWidth,H=renderer.domElement.clientHeight;const far=camera.position.distanceTo(controls.target);const v=new THREE.Vector3();
  for(const L of LABELS){v.copy(L.p);const dist=camera.position.distanceTo(L.p);v.project(camera);
    // a balloon shrinks with the house as the camera goes away, and from a certain distance it is not shown at all
    const s=L.arr?1:L.below?Math.min(.95,30/dist):L.wide?Math.min(.95,24/dist):Math.min(L.plate?.95:.9,(L.plate?15:26)/dist);
    const show=v.z<1&&v.x>-1.2&&v.x<1.2&&v.y>-1.3&&v.y<1.3&&(!L.plate||dist<(L.wide?(R3.camera.aspect<.8?150:90):R3.camera.aspect<.8?46:34)||far<30)&&(L.arr||s>=(L.below?.3:L.plate||L.wide?.42:.5))&&!(CARD&&L.obj===CARD.id);
    if(show!==L.on){L.on=show;L.el.style.display=show?'':'none'}
    if(!show)continue;
    L.el.style.transform=`translate(${((v.x+1)/2*W).toFixed(1)}px,${((1-v.y)/2*H).toFixed(1)}px) translate(-50%,${L.below?'0':'-100%'}) scale(${s.toFixed(3)})`;L.el.style.transformOrigin=L.below?'50% 0':'';L.el.style.zIndex=String(Math.round(10000-dist*50))}
  if(CARD){v.copy(CARD.p);v.project(camera);const on=v.z<1;CARD.el.style.display=on?'':'none';if(on)CARD.el.style.transform=`translate(${((v.x+1)/2*W).toFixed(1)}px,${((1-v.y)/2*H).toFixed(1)}px) translate(-50%,-100%)`}
  const t=controls.target;const ar=far>allDist()*.7?'all':areaOf(t.x/K,t.z/K);
  if(ar!==lastWhere){lastWhere=ar;$('where').textContent=NAMES[ar]||NAMES.all;document.querySelectorAll('.chipb').forEach(b=>b.classList.toggle('here',b.dataset.go===ar))}
}
/* ---------- panel ---------- */
let panelObj=null;const outDrawers=new Set();
const EDR=new Map();
// the amount of one month of a row of the flow (the current month unless another is given)
const fmref=(obj,q)=>({flow:true,get amt(){const x=obj.m[q];return x==null||x===''?null:+x},set amt(v){if(v==null||v==='')delete obj.m[q];else obj.m[q]=v;if(obj.u)delete obj.u[q]}});
const edAttr=ref=>{if(!ref||!canEdit())return '';const k='e'+EDR.size;EDR.set(k,ref);return ` data-ed="${k}" title="לחיצה לעריכת הסכום"`};
const canEdit=()=>!!B()&&!readOnly&&!GDEMO;
function drawerHTML(id,d,total){const o=outDrawers.has(id);const ea=edAttr(d.ref);return `<div class="drawer${o?' out':''}" role="button" tabindex="0" data-drawer="${esc(id)}" aria-expanded="${o}"><span class="lb">${esc(first(d.label))}</span><b class="am n${ea?' ed':''}"${ea}>${esc(fmt(d.amt??0))}</b>${chip(d.delta)}</div>${o?`<div class="tray">${d.tray||`<div class="coins">${'<i></i>'.repeat(Math.max(1,Math.min(14,Math.round((d.amt||0)/Math.max(1,total)*14))))}</div>${esc(rest(d.label)||'אין הערות נוספות לשורה הזו')}`}</div>`:''}`}
function gapBox(c){const g=Math.round(c.gap);return `<div class="box ${Math.abs(g)<1?'good':'bad'}"><b>${Math.abs(g)<1?'המגירות מסונכרנות עם חדר הכספים הנזילים':g>0?`יש יותר כסף במגירות: ${esc(fmt(g))} מעל מה שיש בחדר הנזילים`:`יש יותר כסף בחדר הנזילים: ${esc(fmt(-g))} שלא שובצו במגירות`}</b>\nחדר הנזילים <span class="n">${esc(fmt(c.liqTotal))}</span> · כל המגירות <span class="n">${esc(fmt(c.notOursT+c.oursT))}</span></div>`}
// maaser: what was really charged this month against the list "already paid every month"
const MSTOP=new Set('פעמי נוסף להוריד להוסיף מעשר מעשרות מעשרי על עד מחודש לשנה חודשים חודש עמותת ארגון שח ירוש ישראל הוק ינואר פברואר מרץ אפריל מאי יוני יולי אוגוסט ספטמבר אוקטובר נובמבר דצמבר ינו פבר אפר יונ יול אוג ספט אוק נוב דצמ'.split(' '));
const mTok=t=>String(t||'').replace(/["'׳״]/g,'').replace(/[^\u0590-\u05FFA-Za-z]+/g,' ').split(' ').filter(w=>w.length>=3&&!MSTOP.has(w));
const mName=t=>mTok(t).join(' ');
// a charge date as "2.11", from 2026-11-02 or 2/11/2026
const mDay=d=>{d=String(d||'');let m=d.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);if(m)return (+m[3])+'.'+(+m[2]);m=d.match(/^(\d{1,2})[\/.](\d{1,2})/);return m?(+m[1])+'.'+(+m[2]):''};
// both sources are read: the lines of the sheet cell and the charges of the credit detail. A charge in both is counted once, and each one says where it was found
const mDayOf=t=>{const m=String(t||'').match(/(?:^|[^\d.])(\d{1,2})\.(\d{1,2})(?![\d.])/);return m?(+m[1])+'.'+(+m[2]):''};
function mCharges(seq){const F=flowData();if(!F||seq==null)return null;const out=[];let any=false;
  const mine=new Set();
  for(const c of F.cats||[])for(const sb of c.subs||[]){if(!/מעשר/.test(sb.name)||sb.lock)continue;const k=enc(c.name,sb.name);mine.add(k);
    const S=[];const x=sb.x&&sb.x[seq];
    if(x){for(const l of String(x).split('\n')){const a=cellAmt(l);if(a==null)continue;S.push({t:l.replace(/^\s*[\d.,]+\s*(ש["״']?ח)?\s*-?\s*/,'').replace(/^\((.*)\)$/,'$1').trim(),a,d:'',day:mDayOf(l)})}}
    else if(sb.m&&sb.m[seq])S.push({t:sb.name,a:+sb.m[seq],d:'',whole:true});
    const L=((F.src&&F.src[k]&&F.src[k][seq])||[]).map(SE).map(e=>({t:String(e.t||''),a:+e.a||0,d:e.d||''}));
    if(S.length||L.length)any=true;
    // a cell with only one total and no lines: it agrees with the credit detail when the sums are equal
    if(S.length===1&&S[0].whole&&L.length){const t=Math.round(L.reduce((q,e)=>q+e.a,0)*100)/100;
      if(Math.abs(t-S[0].a)<.011){for(const e of L)out.push({...e,src:'both'});continue}}
    const used=new Set();
    for(const e of L){const dd=mDay(e.d);let bi=-1,bs=-1;S.forEach((l,i)=>{if(used.has(i)||l.whole||Math.abs(l.a-e.a)>.011)return;const sc=(l.day&&dd&&l.day===dd?2:0)+mTok(l.t).filter(w=>mTok(e.t).includes(w)).length*.1;if(sc>bs){bs=sc;bi=i}});
      if(bi>=0){used.add(bi);out.push({t:S[bi].t,a:e.a,d:e.d||S[bi].day,src:'both',ct:e.t})}else out.push({...e,src:'card'})}
    S.forEach((l,i)=>{if(!used.has(i))out.push({...l,d:l.day,src:'sheet',mk:k})})}
  if(!any)return null;
  // a line that is only in the sheet: maybe the credit detail put that charge in another row
  const oth=[];for(const k in F.src||{}){if(mine.has(k))continue;const L=F.src[k]&&F.src[k][seq];if(L)for(const e of L)oth.push({k,e:SE(e),used:false})}
  for(const o of out){if(o.src!=='sheet'||o.whole)continue;const h=oth.find(z=>!z.used&&Math.abs((+z.e.a||0)-o.a)<.011&&(!o.d||!mDay(z.e.d)||mDay(z.e.d)===o.d));
    if(h){h.used=true;const [c,sb]=h.k.slice(2).split('|');o.src='elsewhere';o.where=sb===c?sb:c+' › '+sb;o.ct=h.e.t;o.fk=h.k;o.fe=h.e;o.d=o.d||h.e.d}}
  return out}
let MCHK=null;
// a charge the credit detail put in another row: move it to the maaser row, and add a rule so the next charges of that business go there too
function mMove(j){const F=ensureFlow(),x=MCHK&&MCHK.ch[j],q=MCHK&&MCHK.seq;if(!x||x.src!=='elsewhere'||!x.fk||!x.mk)return;
  const L=F.src&&F.src[x.fk]&&F.src[x.fk][q];if(!L)return;const i=L.findIndex(e=>{const y=SE(e);return y.t===x.fe.t&&Math.abs((+y.a||0)-(+x.fe.a||0))<.011&&String(y.d||'')===String(x.fe.d||'')});if(i<0)return;
  const [fc,fs]=x.fk.slice(2).split('|'),[mc,ms]=x.mk.slice(2).split('|'),C=F.cats.find(c=>c.name===fc),Sb=C&&C.subs.find(z=>z.name===fs);
  const e={...SE(L[i]),w:`הועבר ידנית בבדיקת המעשרות מהשורה "${fs===fc?fs:fc+' › '+fs}"`};L.splice(i,1);if(!L.length)delete F.src[x.fk][q];
  F.src[x.mk]=F.src[x.mk]||{};F.src[x.mk][q]=(F.src[x.mk][q]||[]).concat([e]);
  if(Sb){Sb.u=Sb.u||{};const left=Math.round(((+Sb.m[q]||0)-(+e.a||0))*100)/100;if(Math.abs(left)<.011){delete Sb.m[q];delete Sb.u[q]}else{Sb.m[q]=left;Sb.u[q]=left}}
  const nm=String(e.t||'').trim(),t=mc+' › '+ms;let rl='';
  if(nm){const P=parseRules(`כללים מותנים\n${nm}:\nמ${labelOf(q)} ⬅️ ${t}`);const R=F.rules=F.rules||{cond:[],list:{}};R.cond=R.cond||[];
    const ex=R.cond.find(c=>c.names.some(n=>rnorm(n)===rnorm(nm)));
    if(ex){if(!ex.from){ex.from={seq:q,t};rl='added'}else rl='had'}else if(P.cond[0]){R.cond.push(P.cond[0]);rl='added'}R.at=Date.now()}
  normFlow(F);saveFlow();
  toast(`✓ ${fmtA(e.a)} של "${nm}" הועבר למעשרות`+(rl==='added'?`. גם החיובים הבאים שלו מ${labelL(q)} ייכנסו למעשרות`:rl==='had'?'. כבר יש לו כלל לפי חודש, והוא לא שונה':''),5000);
  if(panelObj)openPanel(panelObj,false);if(typeof rebuildAll==='function')rebuildAll()}
document.addEventListener('click',e=>{const b=e.target.closest('[data-mmv]');if(!b||!canEdit())return;e.stopPropagation();mMove(+b.dataset.mmv)},true);
function maaserCheck(b){try{return maaserCheck0(b)}catch(e){console.error(e);return `<div class="mchk"><h4>🔎 השוואה למה שירד בפועל</h4><p class="muted">משהו השתבש בבדיקה: ${esc(String(e&&e.message||e))}</p></div>`}}
function maaserCheck0(b){const s0=seqOf(b.month)??nowSeq();let seq=s0,ch=mCharges(seq);
  // the balance month may still have no credit detail: show the latest month that has maaser charges
  for(let k=1;!ch&&k<=12;k++){ch=mCharges(s0-k);if(ch)seq=s0-k}
  MCHK=ch?{seq,ch,blk:b}:null;
  b={...b,month:labelL(seq)};
  if(!ch)return `<div class="mchk"><h4>🔎 השוואה למה שירד בפועל</h4><p class="muted">אין עדיין חיובים של מעשרות לחודש ${esc(b.month)} בהוצאות. אחרי שמעלים את פירוט האשראי של החודש (או מעדכנים מהגיליון) תופיע כאן ההשוואה.</p></div>`;
  const F=flowData(),LK=(F&&F.mlink)||{},R=b.maaser.red,rk=R.map(x=>key(x.label)),rt=R.map(x=>new Set(mTok(x.label)));
  const at=ch.map(c=>{const nm=mName(c.t),man=LK[nm];if(man==='-')return -2;if(man!=null){const i=rk.indexOf(man);if(i>=0)return i}
    const ct=mTok(c.t),cd=mDayOf(c.t)||mDay(c.d);let bi=-1,bs=0;rt.forEach((T,i)=>{let sc=ct.filter(w=>T.has(w)).length;if(sc&&Math.abs((R[i].amt||0)-c.a)<.5)sc+=.5;const ld=(R[i].label.match(/\((\d{1,2}\.\d{1,2})\)/)||[])[1];if(sc&&ld)sc+=ld===cd?2:-5;if(sc>bs){bs=sc;bi=i}});return bi});
  const opt=(c,j)=>{const v=at[j];return `<select data-mlk="${esc(mName(c.t)||c.t)}" aria-label="שיוך החיוב"><option value=""${v===-1?' selected':''}>לא משויך</option>${R.map((x,i)=>`<option value="${esc(rk[i])}"${v===i?' selected':''}>${esc(x.label.replace(/^להוריד (מעשר )?/,''))}</option>`).join('')}<option value="-"${v===-2?' selected':''}>להתעלם (לא הוראת קבע)</option></select>`};
  const SRC={both:'📄💳 בגיליון ובאשראי',sheet:'📄 רק בגיליון, לא נמצא באשראי',card:'💳 רק באשראי, לא רשום בגיליון',elsewhere:'📄 בגיליון · 💳 באשראי בשורה אחרת'};
  const lbl=c=>`${esc(fmtA(c.a))} ${esc(c.t)}${mDay(c.d)&&mDayOf(c.t)!==mDay(c.d)?' ('+esc(mDay(c.d))+')':''}${c.src?` <small class="msrc ${c.src}">${esc(SRC[c.src]+(c.src==='elsewhere'?': "'+c.where+'"':''))}</small>`:''}${c.src==='elsewhere'&&c.fk&&canEdit()?`<br><button type="button" class="mmv" data-mmv="${ch.indexOf(c)}">➡️ להעביר למעשרות, וגם את החיובים הבאים של "${esc(c.ct||'')}"</button>`:''}`;
  let h='',tD=0,tA=0,bad=0;
  const ML=mLess(R);R.forEach((x,i)=>{if(ML.skip[i]){tD+=+x.amt||0;return}const ex=(+x.amt||0)+ML.adj[i],mine=ch.filter((c,j)=>at[j]===i),a=Math.round(mine.reduce((t,c)=>t+c.a,0)*100)/100,d=Math.round((a-ex)*100)/100;tD+=x.amt||0;tA+=a;
    const ok=Math.abs(d)<1;if(!ok)bad++;
    h+=`<div class="mrow ${ok?'ok':'no'}"><div class="mh"><span>${ok?'✅':'⚠️'} ${esc(x.label.replace(/^להוריד (מעשר )?/,''))}</span></div><div class="mn">במגירה: <b class="n">${esc(fmtA(ex))}</b>${ML.adj[i]?` <small>(${esc(fmtA(x.amt||0))}, והחודש ${esc(fmtA(ML.adj[i]))})</small>`:''} · ירד בפועל: <b class="n">${esc(fmtA(a))}</b>${ok?'':` · הפרש: <b class="n">${esc((d>0?'+':'')+fmtA(d))}</b>`}</div>${mine.length?`<div class="mc">${mine.map(lbl).join('<br>')}</div>`:''}${!mine.length?'<div class="mc">לא נמצא חיוב החודש</div>':mine.length>1&&ok?'':mine.length>1?`<div class="mc">ירד ${mine.length} פעמים החודש</div>`:''}</div>`});
  const un=ch.map((c,j)=>[c,j]).filter(([,j])=>at[j]===-1),ig=ch.map((c,j)=>[c,j]).filter(([,j])=>at[j]===-2);
  if(un.length)h+=`<div class="mrow no"><div class="mh"><span>❓ ירד בפועל ולא רשום במגירה</span></div>${un.map(([c,j])=>`<div class="mc">${lbl(c)}<br>${canEdit()?opt(c,j):''}</div>`).join('')}</div>`;
  if(ig.length)h+=`<div class="mrow"><div class="mh"><span>⏸️ לא נספרים בהשוואה</span></div>${ig.map(([c,j])=>`<div class="mc">${lbl(c)}<br>${canEdit()?opt(c,j):''}</div>`).join('')}</div>`;
  const sA=Math.round(ch.reduce((t,c,j)=>t+(at[j]===-2?0:c.a),0)*100)/100,dd=Math.round((sA-tD)*100)/100;
  MCHK.at=at;const sync=canEdit()?mSyncBox():'';
  const chg=canEdit()?`<details class="mfix"><summary>לשנות לאיזה סעיף שייך כל חיוב</summary>${ch.map((c,j)=>`<div class="mc">${lbl(c)}<br>${opt(c,j)}</div>`).join('')}</details>`:'';
  const nS=k=>ch.filter(c=>c.src===k).length,srcBox=`<div class="mrow ${nS('sheet')+nS('card')+nS('elsewhere')?'no':'ok'}"><div class="mh"><span>📄💳 הגיליון מול פירוט האשראי</span></div><div class="mn">${nS('both')} חיובים מופיעים בשניהם${nS('sheet')?` · <b>${nS('sheet')} רק בגיליון</b>`:''}${nS('card')?` · <b>${nS('card')} רק באשראי</b>`:''}${nS('elsewhere')?` · <b>${nS('elsewhere')} באשראי בשורה אחרת</b>`:''}</div>${nS('sheet')+nS('card')+nS('elsewhere')?`<div class="mc">${ch.filter(c=>c.src!=='both').map(lbl).join('<br>')}</div>`:''}</div>`;
  return `<div class="mchk"><h4>🔎 השוואה למה שירד בפועל · ${esc(b.month)}</h4><p class="muted">החיובים נלקחים גם מתא המעשרות בגיליון וגם מפירוט האשראי. חיוב שמופיע בשניהם נספר פעם אחת. כל חיוב משויך לסעיף ברשימה "כבר משולם כל חודש" לפי השם שלו.${seq!==s0?` (לחודש ${esc(labelL(s0))} עוד אין חיובים, לכן מוצג ${esc(labelL(seq))}.)`:''}</p>${srcBox}${h}<div class="calc"><div class="row"><span>במגירה (אדום)</span><span class="n">${esc(fmtA(Math.round(tD*100)/100))}</span></div><div class="row"><span>ירד בפועל${ig.length?' (בלי מה שלא נספר)':''}</span><span class="n">${esc(fmtA(sA))}</span></div><div class="row tot"><span>${Math.abs(dd)<1?'✅ יש הלימה':dd>0?'⚠️ ירד יותר ממה שרשום':'⚠️ ירד פחות ממה שרשום'}</span><span class="n ${dd>0?'down':'up'}">${Math.abs(dd)<1?'':esc(fmtA(Math.abs(dd)))}</span></div></div>${Math.abs(dd)<1?'':`<div class="mrow no"><div class="mn">${dd>0?`ירדו בפועל <b class="n">${esc(fmtA(dd))}</b> יותר ממה שחושב. לכן צריך <b>להוריד ${esc(fmtA(dd))}</b> מהמעשרות שעוד צריך לתת.`:`ירדו בפועל <b class="n">${esc(fmtA(-dd))}</b> פחות ממה שחושב. לכן צריך <b>להוסיף ${esc(fmtA(-dd))}</b> למעשרות שעוד צריך לתת.`}</div></div>`}${bad||un.length?`<p class="muted">${bad?`${bad} סעיפים לא תואמים`:''}${bad&&un.length?' · ':''}${un.length?`${un.length} חיובים בלי סעיף`:''}</p>`:''}${sync}${chg}</div>`}
// what to change so the list "already paid every month" matches what was charged: one row per charge that was not in it, a new amount where the fixed sum changed
// a "charged less this month" row belongs to the listed item it names: it lowers what that item should be this month
const MLESS='חד פעמי · ירד פחות החודש: ';
function mLess(R){const nm=x=>x.label.replace(/^להוריד (מעשר )?/,''),adj=R.map(()=>0),skip=R.map(()=>false);
  R.forEach((x,i)=>{if(!x.label.startsWith(MLESS))return;const k=R.findIndex(y=>!y.label.startsWith(MLESS)&&nm(y)===x.label.slice(MLESS.length));if(k>=0){adj[k]+=+x.amt||0;skip[i]=true}});return {adj,skip}}
function mPlan(){const M=MCHK;if(!M||!M.at)return null;const b=M.blk,R=b.maaser.red,ops=[],short=[];const day=c=>mDayOf(c.t)||mDay(c.d);
  const row=c=>`חד פעמי · ${String(c.t).replace(/\s*\d{1,2}\.\d{1,2}\s*$/,'').trim()}${day(c)?' ('+day(c)+')':''}`;
  const ML=mLess(R);R.forEach((x,i)=>{if(ML.skip[i])return;const mine=M.ch.filter((c,j)=>M.at[j]===i),A=(+x.amt||0)+ML.adj[i],a=Math.round(mine.reduce((t,c)=>t+c.a,0)*100)/100;
    if(a<A-.5){ops.push({k:'add',label:`חד פעמי · ירד פחות החודש: ${x.label.replace(/^להוריד (מעשר )?/,'')}`,amt:-Math.round((A-a)*100)/100,why:a?`ירד ${fmtA(a)} מתוך ${fmtA(A)}`:'לא ירד החודש'});return}if(a-A<.5)return;
    // the charges that make up the fixed sum stay with it, the rest are extra charges
    let keep=null;const n=mine.length;if(n<=14)for(let m=1;m<(1<<n)&&!keep;m++){let t=0;for(let k=0;k<n;k++)if(m&(1<<k))t+=mine[k].a;if(Math.abs(t-A)<.5){keep=new Set();for(let k=0;k<n;k++)if(m&(1<<k))keep.add(k)}}
    if(keep&&A>0)mine.forEach((c,k)=>{if(!keep.has(k))ops.push({k:'add',label:row(c),amt:c.a,why:`חיוב נוסף של "${x.label.replace(/^להוריד (מעשר )?/,'')}"`})});
    else ops.push({k:'upd',i,label:x.label,from:A,amt:a,why:'הסכום הקבוע השתנה'})});
  M.ch.forEach((c,j)=>{if(M.at[j]===-1)ops.push({k:'add',label:row(c),amt:c.a,why:'לא היה ברשימה'})});
  return {ops,short}}
function mSyncBox(){const P=mPlan();if(!P)return '';const b=MCHK.blk,c=calc(b);
  if(!P.ops.length)return `<div class="mrow ok"><div class="mh"><span>✅ הרשימה "כבר משולם כל חודש" מסונכרנת עם החיובים</span></div></div>`;
  const ours=c.ours,mb=c.notOurs.find(x=>x.label.includes('מעשר'));
  const lines=P.ops.map((o,i)=>`<label class="mop"><input type="checkbox" data-mpo="${i}" checked> ${o.k==='add'?`➕ שורה חדשה: <b>${esc(o.label)}</b> · <span class="n">${esc(fmtA(o.amt))}</span>`:`✏️ <b>${esc(o.label.replace(/^להוריד (מעשר )?/,''))}</b>: <span class="n">${esc(fmtA(o.from))}</span> ← <span class="n">${esc(fmtA(o.amt))}</span>`} <small>(${esc(o.why)})</small></label>`).join('');
  const tot=Math.round(P.ops.reduce((t,o)=>t+(o.k==='add'?o.amt:o.amt-o.from),0)*100)/100;
  const off=c.done?(mb?`<p>המגירה כבר עודכנה החודש, ולכן הקיזוז נעשה עכשיו: ${tot>=0?`מהמגירה <b>${esc(mb.label)}</b> יורד <b class="n" id="mOffT">${esc(fmtA(tot))}</b>, והוא עובר למגירה:`:`למגירה <b>${esc(mb.label)}</b> נוסף <b class="n" id="mOffT">${esc(fmtA(-tot))}</b>, והוא יורד מהמגירה:`}</p><select id="mOffTo" aria-label="לאיזו מגירה עובר הכסף">${ours.map((x,i)=>`<option value="${i}"${/עו"?ש/.test(x.label)?' selected':''}>${esc(x.label)}</option>`).join('')}</select>`:'<p class="muted">לא נמצאה מגירת מעשרות בשידה "כספים לא שלנו", ולכן אין ממה לקזז.</p>'):`<p>המגירה עוד לא עודכנה החודש, ולכן זה נעשה בחישוב: התוספת למגירה החודש ${tot>=0?'תקטן':'תגדל'} ב-<b class="n" id="mOffT">${esc(fmtA(Math.abs(tot)))}</b>.</p>`;
  return `<div class="msync"><h4>🔄 לסנכרן עם החיובים ולקזז את הפער</h4><p class="muted">שורות "חד פעמי" נשארות רק בחודש הזה ולא עוברות לחודש הבא. שינוי של סכום קבוע עובר גם לחודשים הבאים.</p>${lines}<p><b>${tot>=0?'סך הכל ירד מעבר לרשום':'סך הכל ירד פחות מהרשום'}: <span class="n">${esc(fmtA(Math.abs(tot)))}</span></b></p>${off}<button type="button" class="mmv main" data-msync="1">✓ לעדכן את הרשימה ולקזז</button></div>`}
function mSyncApply(){const P=mPlan();if(!P)return;const b=MCHK.blk,box=document.querySelector('.msync');const on=i=>{const e=box&&box.querySelector(`[data-mpo="${i}"]`);return !e||e.checked};
  const ops=P.ops.filter((o,i)=>on(i));if(!ops.length){toast('לא נבחר שום שינוי',2500);return}
  const c0=calc(b),tot=Math.round(ops.reduce((t,o)=>t+(o.k==='add'?o.amt:o.amt-o.from),0)*100)/100,toI=+((box&&box.querySelector('#mOffTo')||{}).value||0);
  const sm=snapMonths();
  for(const o of ops){if(o.k==='add')b.maaser.red.push({label:o.label,amt:o.amt});else b.maaser.red[o.i].amt=o.amt}
  let msg=`✓ הרשימה עודכנה (${ops.length} שינויים)`;
  if(c0.done&&Math.abs(tot)>.005){const mb=c0.notOurs.find(x=>x.label.includes('מעשר')),to=c0.ours[toI];if(mb&&to){mb.amt=Math.round(((+mb.amt||0)-tot)*100)/100;to.amt=Math.round(((+to.amt||0)+tot)*100)/100;msg+=tot>0?`, ו-${fmtA(tot)} עברו מהמעשרות ל"${to.label}"`:`, ו-${fmtA(-tot)} עברו מ"${to.label}" למעשרות`}}
  else if(Math.abs(tot)>.005)msg+=`, והתוספת למעשרות החודש ${tot>0?'קטנה':'גדלה'} ב-${fmtA(Math.abs(tot))}`;
  recordDiff(sm,STATE.months);saveCur();rebuildAll();if(panelObj)openPanel(panelObj,false);toast(msg,6000)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-msync]');if(!b||!canEdit())return;e.stopPropagation();mSyncApply()},true);
document.addEventListener('change',e=>{const t=e.target;if(!t.dataset||t.dataset.mpo==null)return;const P=mPlan(),box=t.closest('.msync');if(!P||!box)return;
  const tot=P.ops.reduce((s,o,i)=>{const x=box.querySelector(`[data-mpo="${i}"]`);return s+(x&&x.checked?(o.k==='add'?o.amt:o.amt-o.from):0)},0);const el=box.querySelector('#mOffT');if(el)el.textContent=fmtA(Math.abs(Math.round(tot*100)/100))});
document.addEventListener('change',e=>{const el=e.target;if(!el.dataset||el.dataset.mlk==null||!canEdit())return;const F=ensureFlow();F.mlink=F.mlink||{};
  if(el.value)F.mlink[el.dataset.mlk]=el.value;else delete F.mlink[el.dataset.mlk];saveFlow();if(panelObj)openPanel(panelObj,false)});
function panelBody(o){
  EDR.clear();
  const c=calc(D.cur),p=calc(D.prev),b=D.cur;
  if(o.kind==='safe')return `<div class="box"><div class="coins">${'<i></i>'.repeat(12)}</div><b class="n big${canEdit()?' ed':''}" style="font-size:28px"${edAttr(o.row)}>${esc(fmt(o.total))}</b>\n${chip(o.delta,'מהחודש הקודם')}${rest(o.title)?'\n\n'+esc(rest(o.title)):''}</div>`;
  if(o.kind==='drawers'){const dr=o.drawers||o.cat.rows.map(r=>({ref:r,label:r.loc,amt:r.amt,delta:o.pc?dlt(r.amt,findRow(o.pc,r.loc)?.amt):null}));
    const note=o.cat&&o.cat.cat.includes('הראל')&&o.cat.cat.includes('ילדים')?`<div class="box">קצבת הילדים נכנסת לעו"ש, ומשם יוצאת הוראת קבע של 400 ש"ח בחודש לקופה. ה-400 מתחלקים בין המגירות של הילדים לפי הקצבה של כל אחד. מה שנשאר (הפרש בין ההפקדה לקצבאות, ורווחים והפסדים של הקופה) נמצא בשידת קופות הגמל, במגירה "הראל" - אסף.</div>`:'';
    return dr.map((d,i)=>drawerHTML(o.id+':'+i,d,o.total)).join('')+note}
  const pb=D.prev;const prevB=l=>pb?pb.buckets.find(x=>key(x.label)===key(l))?.amt:null;
  if(o.kind==='notours'){
    const mList=(a,cls,t)=>`<div class="comp ${cls}"><h4>${t}</h4>${a.map(x=>`<div><span>${esc(x.label.replace(/^להוריד (מעשר )?/,'').replace(/^להוסיף (מעשר )?/,''))}</span><span>${x.amt==null?'לא הוזן':esc(fmt(x.amt))}</span></div>`).join('')}<div><span>סה״כ</span><span>${esc(fmt(sum(a.map(x=>x.amt))))}</span></div></div>`;
    const tray=`<div class="split2">${mList(b.maaser.red,'red','כבר משולם כל חודש')}${mList(b.maaser.green,'green','מעשר להוסיף החודש (10%)')}</div><div class="calc"><div class="row"><span>ירוק × 2 (מפרישים 20%)</span><span class="n">${esc(fmt(2*c.G))}</span></div><div class="row"><span>פחות האדום</span><span class="n">${esc(fmt(-c.R))}</span></div><div class="row tot"><span>תוספת למגירה החודש</span><span class="n ${c.adj<0?'down':'up'}">${esc(fmt(c.adj))}</span></div><div class="row" style="margin-top:6px"><span>במגירה כרגע</span><span class="n">${esc(fmt(c.mDrawer))}</span></div><div class="row tot"><span>${c.done?'כבר עודכן במגירה':'אחרי שתעדכנו את המגירה'}</span><span class="n">${esc(fmt(c.mAfter))}</span></div></div>${maaserCheck(b)}`;
    return gapBox(c)+c.notOurs.map((x,i)=>{const m=x.label.includes('מעשר');return drawerHTML('no:'+i,{label:m?'מעשרות · לשלם':x.label,amt:m?c.mAfter:x.amt,delta:dlt(m?c.mAfter:x.amt,m?p?.mAfter:prevB(x.label)),tray:m?tray:null,ref:m?null:x},o.total)}).join('')}
  if(o.kind==='ours')return gapBox(c)+`<div class="box">כסף ביד = ${esc(fmt(c.total))} סה״כ − ${esc(fmt(c.lockTotal))} נעולים − ${esc(fmt(c.notOursT))} לא שלנו = <b class="n">${esc(fmt(c.inHand))}</b>\nסכום המגירות כאן: <span class="n">${esc(fmt(c.oursT))}</span></div>`+c.ours.map((x,i)=>drawerHTML('ours:'+i,{ref:x,label:x.label,amt:x.amt,delta:dlt(x.amt,prevB(x.label))},c.oursT)).join('');
  if(o.kind==='tv'){const H=D.history,L=H[H.length-1],F=H[0];
    return `<div class="screen"><div class="legend"><span><i class="sw" style="background:#ffd84d"></i>כל ההון כולל נעולים</span><span><i class="sw" style="background:#3ec9a7"></i>נזיל ששייך לנו</span></div><div class="fig" id="fig"><svg id="chart"></svg><div class="tip" id="tip"></div></div></div>
    <div class="box">מ${esc(F.month)} ההון גדל פי <b class="n">${F.total?(L.total/F.total).toFixed(2):'—'}</b> (<span class="n">${esc(fmt(L.total-F.total))}</span>), והנזיל שלנו פי <b class="n">${F.liquid?(L.liquid/F.liquid).toFixed(2):'—'}</b>.</div>
    ${incAvgHTML()}<div class="box" style="white-space:normal;overflow-x:auto"><table><tr><th>חודש</th><th class="r">כל ההון</th><th class="r">שינוי</th><th class="r">נזיל שלנו</th></tr>${H.slice().reverse().map(x=>`<tr><td>${esc(x.month)}${x.note?`<br><small>${esc(x.note)}</small>`:''}</td><td class="r"><span class="n">${esc(fmt(x.total))}</span></td><td class="r ${x.delta>=0?'up':'down'}"><span class="n">${x.delta==null?'':esc((x.delta>0?'+':'')+fmt(x.delta))}</span></td><td class="r"><span class="n">${esc(fmt(x.liquid))}</span></td></tr>`).join('')}</table></div>`}
  if(/^f(inc|cat|flow)$/.test(o.kind))return flowPanel(o);
  return '';
}
// the trend room: how the average of every source of income is made
function incAvgHTML(){const V=FV;if(!V||!V.inc.length)return '';
  return `<div class="box" style="white-space:normal"><b>💰 ממוצע ההכנסות</b>${V.inc.map(x=>{const ms=Object.keys(x.x.m||{}).filter(k=>x.x.m[k]!=null&&x.x.m[k]!=='').map(Number).sort((a,b)=>b-a);
    const q=CURM(),win=ms.filter(k=>k<=q&&k>q-AVGN),av=win.length?Math.round(sum(win.map(k=>+x.x.m[k]))/win.length):null;
    return `<div class="incavg"><b>${esc(x.name)}</b><br>ממוצע חודשי: <b class="n">${av==null?'עוד לא הוזן אף חודש':esc(fmt(av))}</b>${x.nAvg?` <small>(${x.nAvg===1?'חודש אחד שהוזן':x.nAvg+' חודשים שהוזנו'})</small>`:''}<br>צפי חודשי: <b class="n${canEdit()?' ed':''}"${edAttr({flow:true,get amt(){return +x.x.exp||0},set amt(v){x.x.exp=v}})}>${esc(fmt(+x.x.exp||0))}</b> · <span class="n">${V.incT?Math.round(x.v/V.incT*100):0}%</span> מכל ההכנסות${ms.length?`<table><tr><th>חודש</th><th class="r">בפועל</th></tr>${ms.map(s=>`<tr><td>${esc(labelOf(s))}</td><td class="r"><span class="n">${esc(fmt(+x.x.m[s]))}</span></td></tr>`).join('')}</table>`:''}</div>`}).join('')}</div>`}
function openPanel(o,anim=true){
  if(anim){const t=navTop();if(!(t&&t.t==='panel'&&panelObj))navPush({t:'panel'})}
  panelObj=o;const pn=$('panel');pn.style.setProperty('--c',o.color);
  $('ph').innerHTML=`<div><h2>${esc(o.kind==='tv'?'חדר המגמה':first(o.title))}</h2><span class="tot n">${esc(fmt(o.total))}</span> ${chip(o.delta,'מהחודש הקודם')}</div><button class="x" type="button" id="closeP" aria-label="סגירה">✕</button>`;
  const body=panelBody(o)+(o.kind==='fcat'&&/מעשר/.test(first(o.title||''))&&D.cur&&D.cur.maaser?maaserCheck(D.cur):'');$('pb').innerHTML=(anim&&o.kind!=='tv'?'<div class="lid"><i></i><i></i></div>':'')+(EDR.size?'<p class="edtip">לחיצה על סכום עם ✎ משנה אותו במקום</p>':'')+body+(canEdit()?`<button class="advlink" type="button" id="editP">${/^f/.test(o.kind)?'עריכת ההכנסות וההוצאות':'עריכה מתקדמת: הוספה, מחיקה ושינוי שמות'}</button>`:'');
  if(anim){pn.classList.remove('on');void pn.offsetWidth}
  pn.classList.add('on');pn.setAttribute('aria-hidden','false');
  if(o.kind==='tv')requestAnimationFrame(drawChart);
  if(anim)setTimeout(()=>$('closeP')?.focus({preventScroll:true}),350);
}
const NAV=[];const navTop=()=>NAV[NAV.length-1];
function navPush(e){NAV.push(e);try{history.pushState({n:NAV.length},'')}catch(_){}}
function camPose(){if(!R3)return null;return {t:R3.controls.target.clone(),p:R3.camera.position.clone()}}
function navUndo(e){if(e.t==='lay')exitLayUI();else if(e.t==='place')exitPlaceUI();else if(e.t==='dlg')closeAddUI();else if(e.t==='drawer')setOpen(null);else if(e.t==='panel')closePanelUI();else if(e.t==='editor')closeEditorUI();else if(e.t==='room'&&e.pose)flyTo(e.pose.t,e.pose.p)}
addEventListener('popstate',ev=>{const n=(ev.state&&ev.state.n)||0;while(NAV.length>n)navUndo(NAV.pop())});
function closePanel(){const t=navTop();if(t&&t.t==='panel'&&panelObj)history.back();else closePanelUI()}
function closeEditor(){const t=navTop();if(t&&t.t==='editor'&&edOpen)history.back();else closeEditorUI()}
function closePanelUI(){panelObj=null;outDrawers.clear();$('panel').classList.remove('on');$('panel').setAttribute('aria-hidden','true');R3&&R3.renderer.domElement.focus({preventScroll:true})}
let EDITMODE=false;
function setEditMode(on){EDITMODE=!!on;document.body.classList.toggle('editmode',EDITMODE);$('editBar').hidden=!EDITMODE;if(EDITMODE)$('hint').style.opacity=0;$('editBtn').setAttribute('aria-pressed',EDITMODE)}
$('editBar').addEventListener('click',e=>{const b=e.target.closest('[data-eb]');if(!b)return;if(b.dataset.eb==='adv'){setEditMode(false);openEditor(panelObj?secFor(panelObj):null)}else setEditMode(false)});
function plateEdit(st){
  const plate=st.closest('[data-obj]');const o=objById(plate.dataset.obj);if(!o||!(o.row||o.fref)||st.querySelector('input'))return;
  const ref=o.row||o.fref,old=ref.amt??0;st.classList.add('editing');st.innerHTML=`<input class="edin" type="text" inputmode="decimal" dir="ltr" value="${esc(String(Math.round(old*100)/100))}" aria-label="סכום חדש">`;
  const inp=st.querySelector('input');inp.focus();inp.select();let done=false;
  const finish=save=>{if(done)return;done=true;const v=num(inp.value);
    if(save&&v!=null&&v!==old){if(ref.flow){ref.amt=v;saveFlow()}else{const sm=snapMonths();ref.amt=v;recordDiff(sm,STATE.months);saveCur()}rebuildAll();const n=document.querySelector(`#labels [data-obj="${o.id}"]`);if(n){n.classList.add('saved');setTimeout(()=>n.classList.remove('saved'),1300)}}
    else st.innerHTML=esc(fmt(old)),st.classList.remove('editing')};
  inp.addEventListener('keydown',ev=>{ev.stopPropagation();if(ev.key==='Enter'){ev.preventDefault();finish(true)}else if(ev.key==='Escape'){ev.preventDefault();finish(false)}});
  inp.addEventListener('blur',()=>finish(true));
  ['pointerdown','pointerup','click'].forEach(t=>inp.addEventListener(t,ev=>ev.stopPropagation()));
}
function startInline(el){
  const ref=EDR.get(el.dataset.ed);if(!ref||el.querySelector('input'))return;
  const old=ref.amt;el.classList.add('editing');el.innerHTML=`<input class="edin" type="text" inputmode="decimal" dir="ltr" value="${old==null?'':esc(String(Math.round(old*100)/100))}" aria-label="סכום חדש">`;
  const inp=el.querySelector('input');inp.focus();inp.select();let done=false;
  const finish=save=>{if(done)return;done=true;const v=num(inp.value);
    if(save&&v!=null&&v!==old){if(ref.flow){ref.amt=v;saveFlow()}else{const sm=snapMonths();ref.amt=v;recordDiff(sm,STATE.months);saveCur()}const sc=$('pb').scrollTop;rebuildAll();$('pb').scrollTop=sc;const n=$('pb').querySelector(`[data-ed="${el.dataset.ed}"]`)||$('pb').querySelector('.ed');if(n){n.classList.add('saved');setTimeout(()=>n.classList.remove('saved'),1200)}if(MODE==='demo')setSave('מצב הדגמה · השינויים לא נשמרים','warn')}
    else{const sc=$('pb').scrollTop;openPanel(panelObj,false);$('pb').scrollTop=sc}};
  inp.addEventListener('keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();finish(true)}else if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();finish(false)}});
  inp.addEventListener('blur',()=>finish(true));
}
$('pb').addEventListener('keydown',e=>{if(e.target.closest('input'))return;const d=e.target.closest('[data-drawer]');if(d&&(e.key==='Enter'||e.key===' ')){e.preventDefault();const ed=e.target.closest('[data-ed]');ed?startInline(ed):d.click()}});
$('panel').addEventListener('click',e=>{if(e.target.closest('.edin'))return;{const ed=e.target.closest('[data-ed]');if(ed){startInline(ed);return}}if(e.target.closest('#closeP')){closePanel();return}{const fx=e.target.closest('[data-fx]');if(fx){flowAct(fx);return}}if(e.target.closest('#editP,[data-fe]')){const o=panelObj;closePanelUI();const t=navTop();if(t&&t.t==='panel')NAV[NAV.length-1]={t:'editor'};openEditor(secFor(o));return}const d=e.target.closest('[data-drawer]');if(d){const k=d.dataset.drawer;outDrawers.has(k)?outDrawers.delete(k):outDrawers.add(k);const sc=$('pb').scrollTop;openPanel(panelObj,false);$('pb').scrollTop=sc}});
function drawChart(){
  const s=$('chart'),tip=$('tip');if(!s)return;const W=s.clientWidth,Hh=s.clientHeight;if(!W||!Hh)return;
  const h=D.history,n=h.length,m={l:8,r:56,t:12,b:26};const max=Math.max(...h.map(x=>x.total));const step=max>1.2e6?250000:200000;const top=Math.ceil(max/step)*step;
  const X=i=>m.l+(W-m.l-m.r)*i/Math.max(1,n-1),Y=v=>m.t+(Hh-m.t-m.b)*(1-v/top);
  const line=k=>h.map((x,i)=>`${i?'L':'M'}${X(i).toFixed(1)},${Y(x[k]).toFixed(1)}`).join(' ');
  let g='';for(let v=0;v<=top;v+=step)g+=`<line x1="${m.l}" x2="${W-m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#3b3566" stroke-dasharray="4 6"/><text x="${W-m.r+6}" y="${Y(v)+4}">${esc(short(v))}</text>`;
  const ev=W<420?12:6;h.forEach((x,i)=>{if((n-1-i)%ev===0)g+=`<text x="${X(i)}" y="${Hh-6}" text-anchor="middle">${esc(x.month.replace(/^(\S{3})\S*/,'$1׳'))}</text>`});
  s.innerHTML=g+`<path d="${line('total')}" fill="none" stroke="#ffd84d" stroke-width="4" stroke-linejoin="round"/><path d="${line('liquid')}" fill="none" stroke="#3ec9a7" stroke-width="4" stroke-linejoin="round"/>${h.map((x,i)=>x.note?`<circle cx="${X(i)}" cy="${Y(x.total)}" r="5" fill="#fff" stroke="#2a2346" stroke-width="2.5"/>`:'').join('')}<rect id="hit" x="${m.l}" y="0" width="${W-m.l-m.r}" height="${Hh}" fill="transparent"/>`;
  const mv=e=>{const r=s.getBoundingClientRect();const px=(e.touches?e.touches[0].clientX:e.clientX)-r.left;const i=Math.max(0,Math.min(n-1,Math.round((px-m.l)/((W-m.l-m.r)/Math.max(1,n-1)))));const x=h[i];tip.innerHTML=`<b>${esc(x.month)}</b><br>כל ההון <span class="n">${esc(fmt(x.total))}</span><br>נזיל שלנו <span class="n">${esc(fmt(x.liquid))}</span>${x.note?'<br>'+esc(x.note):''}`;tip.style.opacity=1;tip.style.left=Math.max(0,Math.min(W-215,X(i)-105))+'px';tip.style.top='2px'};
  const hit=s.querySelector('#hit');hit.addEventListener('mousemove',mv);hit.addEventListener('touchstart',mv,{passive:true});hit.addEventListener('mouseleave',()=>tip.style.opacity=0);
}

/* ---------- storage: each person's own private subtree ---------- */
let MODE='loading',COL=null,readOnly=false;
const pending=new Map();let saving=false,saveT=null;
const setSave=(t,c)=>{$('savetxt').textContent=t;$('savedot').className='dot '+(c||'')};
const status=(t,c)=>{$('synctxt').textContent=t;$('syncdot').className='dot '+(c||'')};
function monthDoc(b){return {type:'month',...clone(b)}}
function queueSave(id,data){
  if(MODE==='demo'||!COL){setSave(MODE==='demo'?'מצב הדגמה · השינויים לא נשמרים':'אין חיבור לשמירה','warn');return}
  if(readOnly){setSave('צפייה בלבד · אין הרשאה לשמור','warn');return}
  pending.set(id,data);setSave('שומר…');clearTimeout(saveT);saveT=setTimeout(flush,650);
}
const saveCur=()=>{const b=STATE.months[viewIdx];if(b)queueSave(b.id,monthDoc(b))};
let CHANGES=[],SHEETAT=0,SHEETDOC=null;
let PREFS={zones:{},slots:{},lbox:{},lrow:{},ctype:{},lsolo:{},layout:{rug:{},obj:{},deco:{}}};
const saveMeta=()=>queueSave('meta',{type:'meta',v:1,history:clone(STATE.history||[]),changes:clone(CHANGES),sheetAt:SHEETAT,prefs:clone(PREFS)});
/* called by the updater in index.html before reloading into a new version: commit whatever is being typed and wait for saves */
window.__beforeUpdate=async()=>{
  try{const a=document.activeElement;if(a&&a!==document.body&&a.blur)a.blur()}catch(_){}
  await new Promise(r=>setTimeout(r,80));
  clearTimeout(saveT);if(pending.size&&!saving)flush();
  const t0=Date.now();while((pending.size||saving)&&Date.now()-t0<5000)await new Promise(r=>setTimeout(r,100));
};
async function flush(){
  if(saving)return;saving=true;
  while(pending.size){const [id,data]=pending.entries().next().value;pending.delete(id);
    try{if(data===null)await COL.doc(id).delete();else await COL.doc(id).set(data)}
    catch(e){const code=e&&e.code;
      if(code==='unavailable'||code==='deadline-exceeded'){await new Promise(r=>setTimeout(r,800+Math.random()*800));try{data===null?await COL.doc(id).delete():await COL.doc(id).set(data);continue}catch(e2){}}
      if(code==='permission-denied'){setSave('אין הרשאה לשמור · נסו להתנתק ולהתחבר שוב','warn')}
      else if(code==='quota_exceeded'||code==='resource-exhausted')setSave('נגמר המקום לשמירה','warn');
      else setSave('השמירה נכשלה · נסו שוב בעוד רגע','warn');
      pending.clear();saving=false;return}}
  saving=false;setSave('נשמר ✓','ok');
  setTimeout(retrySkipped,300);
}
function applySnapshot(qs){
  const months=[],hist=[];let meta=null;
  SHEETDOC=null;
  FLOWDOC=null;SFDOC=null;BAKDOC=null;
  for(const d of qs.docs){const x=d.data()||{};if(x.type==='flow')FLOWDOC=normFlow(clone(x));else if(x.type==='sheetflow')SFDOC=x;else if(x.type==='backup')BAKDOC=x;else if(x.type==='meta')meta=x;else if(x.type==='month')months.push(normBlock({...x,id:d.id}));else if(x.type==='sheet')SHEETDOC=x}
  STATE={months,history:meta&&Array.isArray(meta.history)?clone(meta.history):[]};
  CHANGES=meta&&Array.isArray(meta.changes)?clone(meta.changes):[];SHEETAT=meta&&+meta.sheetAt||0;
  PREFS={zones:{},slots:{},lbox:{},lrow:{},ctype:{},lsolo:{},layout:{rug:{},obj:{},deco:{}},...(meta&&meta.prefs?clone(meta.prefs):{})};
}

/* ---------- editor ---------- */
let edOpen=false,edSnap=null;const openSecs=new Set(['liq']);
const B=()=>STATE.months[viewIdx];
function secFor(o){if(!o)return 'liq';if(/^f(inc|cat|flow)$/.test(o.kind))return 'flow';if(o.kind==='safe')return 'liq';if(o.kind==='notours'||o.kind==='ours')return 'split';if(o.kind==='tv')return 'hist';if(o.id&&o.id.startsWith('kid'))return 'kids';if(o.cat)return 'lock';return 'liq'}
function getPath(k){const [pre,path]=k.split(':');let o=pre==='H'?STATE.history:pre==='F'?flowData():B();if(!path)return o;for(const p of path.split('.'))o=o==null?o:o[p];return o}
function setPath(k,val){const [pre,path]=k.split(':');if(pre==='F'){const mm=path.match(/^(.*)\.m\.(\d+)$/);if(mm){const row=getPath('F:'+mm[1]);if(row&&row.u)delete row.u[mm[2]]}}const ps=path.split('.');const last=ps.pop();let o=pre==='H'?STATE.history:pre==='F'?flowData():B();for(const p of ps)o=o[p];o[last]=val}
const inp=(k,v,o={})=>`<input data-k="${esc(k)}"${o.t?` data-t="${o.t}"`:''}${o.part?` data-part="${o.part}"`:''} class="${o.cls||''}" value="${esc(v??'')}"${o.ph?` placeholder="${esc(o.ph)}"`:''}${o.t==='n'?' inputmode="decimal"':''} aria-label="${esc(o.al||o.ph||'')}">`;
const delB=(k,al)=>`<button class="del" type="button" data-act="del" data-k="${esc(k)}" aria-label="${esc(al||'מחיקה')}">✕</button>`;
const addB=(k,tpl,t)=>`<button class="add" type="button" data-act="add" data-k="${esc(k)}" data-tpl="${esc(JSON.stringify(tpl))}">+ ${esc(t)}</button>`;
function rowsEd(pre,path,rows,lk,ak,tpl,addT,notes=true){
  return rows.map((r,i)=>{const k=`${pre}:${path}.${i}`;return `<div class="erow">${inp(k+'.'+lk,first(r[lk]),{part:notes?'name':'',ph:'שם',al:'שם'})}${inp(k+'.'+ak,r[ak],{t:'n',cls:'amt',ph:'סכום',al:'סכום'})}${delB(k,'מחיקת '+first(r[lk]))}${notes?inp(k+'.'+lk,rest(r[lk]),{part:'notes',cls:'note',ph:'הערה (לא חובה)',al:'הערה'}):''}</div>`}).join('')+addB(`${pre}:${path}`,tpl,addT);
}
function sumText(id,b,c){return id==='liq'?`<span class="n">${esc(fmt(c.liqTotal))}</span>`:id==='lock'?`<span class="n">${esc(fmt(c.lockTotal))}</span>`:id==='kids'?`<span class="n">${esc(fmt(kidsTotal(b)))}</span>`:id==='split'?`<span class="n">${esc(fmt(c.inHand))}</span> ביד`:id==='maaser'?`תוספת <span class="n">${esc(fmt(c.adj))}</span>`:id==='hist'?`${D.history.length} חודשים`:id==='flow'?(FV&&(FV.inc.length||FV.cats.length)?`נשאר <span class="n">${esc(fmt(FV.left))}</span>`:''):''}
function updateSums(){const b=B();if(!b)return;const c=calc(b);$('eb').querySelectorAll('[data-sum]').forEach(s=>s.innerHTML=sumText(s.dataset.sum,b,c))}
function sec(id,title,sub,body){return `<details class="sec" data-sec="${id}"${openSecs.has(id)?' open':''}><summary>${esc(title)}<span data-sum="${id}">${sumText(id,B(),calc(B()))}</span></summary><div class="sbody">${body}</div></details>`}
function renderEditor(){
  const b=B();const eb=$('eb');const sc=eb.scrollTop;
  if(!b){eb.innerHTML='<p class="muted">אין עדיין נתונים.</p>';return}
  const c=calc(b);const li=b.holdings.findIndex(isLiq);
  let h=`<div class="mbar"><select id="emonth" aria-label="בחירת חודש">${STATE.months.map((m,i)=>`<option value="${i}"${i===viewIdx?' selected':''}>${esc(m.month)}</option>`).join('')}</select><button class="sbtn" type="button" data-act="newmonth">+ חודש חדש</button><button class="sbtn danger" type="button" data-act="delmonth">מחיקת החודש</button></div>
  <label class="f">שם החודש${inp('B:month',b.month,{ph:'למשל: דצמבר 26',al:'שם החודש'})}</label>`;
  h+=sec('liq','כספים נזילים',`<span class="n">${esc(fmt(c.liqTotal))}</span>`,`<p class="muted">כל שורה היא שידה בחדר הכספים הנזילים.</p>`+rowsEd('B',`holdings.${li}.rows`,b.holdings[li].rows,'loc','amt',{loc:'',amt:0},'חשבון'));
  h+=sec('lock','כספים נעולים',`<span class="n">${esc(fmt(c.lockTotal))}</span>`,b.holdings.map((cat,ci)=>isLiq(cat)?'':`<div class="cat"><input class="cname" data-k="B:holdings.${ci}.cat" value="${esc(cat.cat)}" aria-label="שם הקטגוריה"><label class="chk"><input type="checkbox" data-k="B:holdings.${ci}.kidFund" data-t="b"${isKidFund(cat)?' checked':''}> קופה של הילדים (עומדת בכניסה לפינת הילדים)</label>${rowsEd('B',`holdings.${ci}.rows`,cat.rows,'loc','amt',{loc:'',amt:0},'שורה')}<button class="sbtn danger" type="button" data-act="del" data-k="B:holdings.${ci}">מחיקת הקטגוריה</button></div>`).join('')+addB('B:holdings',{cat:'קטגוריה חדשה',kidFund:false,rows:[]},'קטגוריה נעולה'));
  h+=sec('kids','ילדים',`<span class="n">${esc(fmt(kidsTotal(b)))}</span>`,`<p class="muted">הסכום של כל ילד מחושב לבד: כל השורות בקופות הילדים שהשם שלו מופיע בהן.</p>`+b.kids.map((k,i)=>`<div class="erow">${inp(`B:kids.${i}.name`,k.name,{ph:'שם',al:'שם הילד/ה'})}<span class="n" style="align-self:center">${esc(fmt(kidAmt(b,k.name)))}</span>${delB(`B:kids.${i}`)}</div>`).join('')+addB('B:kids',{name:''},'ילד/ה'));
  const grp=(no)=>b.buckets.map((x,i)=>[x,i]).filter(([x])=>x.group.includes('לא')===no).map(([x,i])=>`<div class="erow">${inp(`B:buckets.${i}.label`,x.label,{ph:'שם המגירה',al:'שם המגירה'})}${inp(`B:buckets.${i}.amt`,x.amt,{t:'n',cls:'amt',al:'סכום'})}${delB(`B:buckets.${i}`)}</div>`).join('');
  h+=sec('split','מה הייעוד של הכספים',`<span class="n">${esc(fmt(c.inHand))}</span> ביד`,`<b>כספים לא שלנו</b>${grp(true)}${addB('B:buckets',{group:'כספים לא שלנו',label:'',amt:0},'מגירה')}<b>כספים שלנו</b>${grp(false)}${addB('B:buckets',{group:'כספים שלנו',label:'',amt:0},'מגירה')}<p class="muted">${Math.abs(c.gap)<1?'המגירות מסונכרנות עם החדר הנזיל.':c.gap>0?`יש במגירות ${esc(fmt(c.gap))} יותר ממה שבחדר הנזיל.`:`בחדר הנזיל יש ${esc(fmt(-c.gap))} שלא שובצו במגירות.`}</p>`);
  h+=sec('maaser','מעשרות',`תוספת <span class="n">${esc(fmt(c.adj))}</span>`,`<b>כבר משולם כל חודש (אדום)</b><p class="muted" style="font-size:12.5px;margin:2px 0 6px">מעשרות שכבר משולמים כל חודש, כפי שהם רשומים בגיליון המקורי. הם מקטינים את מה שצריך להפריש, והם לא כסף שנמצא במגירה.</p>${rowsEd('B','maaser.red',b.maaser.red,'label','amt',{label:'',amt:null},'תשלום קבוע',false)}<b>להוסיף החודש · 10% (ירוק)</b>${rowsEd('B','maaser.green',b.maaser.green,'label','amt',{label:'להוסיף ',amt:null},'הכנסה למעשר',false)}<label class="chk"><input type="checkbox" data-k="B:maaser.done" data-t="yn"${b.maaser.done==='כן'?' checked':''}> כבר עדכנתי את מגירת המעשרות החודש</label><p class="muted">ירוק × 2 פחות אדום = <span class="n">${esc(fmt(c.adj))}</span> · במגירה אחרי העדכון: <span class="n">${esc(fmt(c.mAfter))}</span></p>`);
  h+=sec('hist','היסטוריה (חדר המגמה)',`${D.history.length} חודשים`,`<p class="muted">חודשים שמנוהלים כאן נכנסים לגרף לבד. כאן אפשר להוסיף חודשים קודמים או לתקן אותם.</p><div class="erow h4"><b>חודש</b><b>כל ההון</b><b class="liqh">נזיל שלנו</b><span></span></div>`+(STATE.history||[]).map((x,i)=>`<div class="erow h4">${inp(`H:${i}.month`,x.month,{ph:'חודש',al:'חודש'})}${inp(`H:${i}.total`,x.total,{t:'n',cls:'amt',al:'כל ההון'})}${inp(`H:${i}.liquid`,x.liquid,{t:'n',cls:'amt',al:'נזיל שלנו'})}${delB(`H:${i}`)}${inp(`H:${i}.note`,x.note,{cls:'note',ph:'הערה (לא חובה)',al:'הערה'})}</div>`).join('')+addB('H:',{month:'',total:0,liquid:0,note:''},'חודש להיסטוריה'));
  h+=sec('flow','הכנסות והוצאות (המתחם שמתחת למרכז הבית)','',flowSec());
  h+=sec('data','ייבוא, גיבוי ופרטיות','',`<p class="muted">${privacyText()}</p>${importForm()}${bakForm()}${backupForm()}<button class="sbtn danger" type="button" data-act="wipe">מחיקת כל הנתונים שלי</button>`);
  eb.innerHTML=h;eb.scrollTop=sc;
}
const privacyText=()=>MODE==='live'?'הנתונים נשמרים בחשבון שלך באזור פרטי: כללי האבטחה של מסד הנתונים מאפשרים רק לך לקרוא ולכתוב אותם. השם והמייל שלך נשמרים ברשימת הנרשמים, שרק מנהל האפליקציה רואה.':MODE==='local'?'מצב מקומי: הנתונים נשמרים רק בדפדפן הזה, במכשיר הזה. כדאי לשמור גיבוי מדי פעם.':'זה מצב הדגמה: השינויים לא נשמרים.';
function syncScript(){
  const link=localStorage.getItem('money-house:sheet')||'';const m=link.match(/\/d\/([a-zA-Z0-9_-]{20,})/);
  return `// סנכרון אוטומטי: הגיליון → האתר "הכסף שלנו". אין לשנות את שלוש השורות הבאות.
const SHEET_ID='${m?m[1]:'הדביקו-כאן-את-מזהה-הגיליון'}';
const UID='${user?user.uid:''}';
const PROJECT='${(window.FIREBASE_CONFIG||{}).projectId||''}';
const TAB='חלוקה לקטגוריות';

function setup(){
  ScriptApp.getProjectTriggers().forEach(t=>ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sync').forSpreadsheet(SHEET_ID).onChange().create();
  ScriptApp.newTrigger('sync').timeBased().everyMinutes(15).create();
  sync(true);
}

function sync(force){
  const ss=SpreadsheetApp.openById(SHEET_ID);
  syncFlow(ss,force);
  const sh=ss.getSheetByName(TAB);
  const last=Math.min(Math.max(sh.getLastRow(),1),8000);
  const vals=sh.getRange(1,1,last,12).getDisplayValues();
  while(vals.length&&vals[vals.length-1].every(v=>v===''))vals.pop();
  const json=JSON.stringify(vals);
  const hash=Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5,json,Utilities.Charset.UTF_8));
  const props=PropertiesService.getScriptProperties();
  if(force!==true&&props.getProperty('hash')===hash)return;
  const url='https://firestore.googleapis.com/v1/projects/'+PROJECT+'/databases/(default)/documents/users/'+UID+'/docs/sheet';
  const body={fields:{type:{stringValue:'sheet'},at:{integerValue:String(Date.now())},values:{stringValue:json}}};
  const r=UrlFetchApp.fetch(url,{method:'patch',contentType:'application/json',payload:JSON.stringify(body),headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken()},muteHttpExceptions:true});
  if(r.getResponseCode()!==200)throw new Error('Firestore '+r.getResponseCode()+': '+r.getContentText().slice(0,300));
  props.setProperty('hash',hash);
}

// הלשוניות של ההכנסות וההוצאות, למתחם שמתחת למרכז הבית
function tabVals(ss,name){
  const s=ss.getSheetByName(name);if(!s)return [];
  const r=Math.min(Math.max(s.getLastRow(),1),600),c=Math.min(Math.max(s.getLastColumn(),1),200);
  const v=s.getRange(1,1,r,c).getDisplayValues().map(row=>{let i=row.length;while(i&&row[i-1]==='')i--;return row.slice(0,i)});
  while(v.length&&!v[v.length-1].length)v.pop();return v;
}
function syncFlow(ss,force){
  const exp=JSON.stringify(tabVals(ss,'פירוט הוצאות')),bal=JSON.stringify(tabVals(ss,'מאזן כספים'));
  const hash=Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5,exp+bal,Utilities.Charset.UTF_8));
  const props=PropertiesService.getScriptProperties();
  if(force!==true&&props.getProperty('hash2')===hash)return;
  const url='https://firestore.googleapis.com/v1/projects/'+PROJECT+'/databases/(default)/documents/users/'+UID+'/docs/sheetflow';
  const body={fields:{type:{stringValue:'sheetflow'},at:{integerValue:String(Date.now())},exp:{stringValue:exp},bal:{stringValue:bal}}};
  const r=UrlFetchApp.fetch(url,{method:'patch',contentType:'application/json',payload:JSON.stringify(body),headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken()},muteHttpExceptions:true});
  if(r.getResponseCode()!==200)throw new Error('Firestore '+r.getResponseCode()+': '+r.getContentText().slice(0,300));
  props.setProperty('hash2',hash);
}
`}
const MANIFEST=`{
  "timeZone": "Asia/Jerusalem",
  "runtimeVersion": "V8",
  "exceptionLogging": "STACKDRIVER",
  "oauthScopes": [
    "https://www.googleapis.com/auth/spreadsheets",
    "https://www.googleapis.com/auth/script.external_request",
    "https://www.googleapis.com/auth/script.scriptapp",
    "https://www.googleapis.com/auth/datastore"
  ]
}`;
function syncForm(){if(!(FB&&MODE==='live'))return '';const on=!!SHEETAT;
  return `<div class="opt"><h3>סנכרון אוטומטי מהגיליון ${on?'<span class="okb">פעיל ✓</span>':''}</h3><p class="muted">${on?'הגיליון מעדכן את האתר לבד. עדכון אחרון: '+esc(new Date(SHEETAT).toLocaleString('he-IL')):'כשמפעילים, כל שינוי בגיליון מגיע לאתר לבד תוך דקה בערך. ההגדרה נעשית פעם אחת, לפי ההסבר שקיבלתם.'}</p>
  <div class="mbar"><button class="sbtn" type="button" data-copy="script">העתקת הקוד</button><button class="sbtn" type="button" data-copy="manifest">העתקת ההגדרות (appsscript.json)</button></div><div class="msg" id="copyMsg"></div></div>`}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-copy]');if(!b)return;const txt=b.dataset.copy==='script'?syncScript():MANIFEST;const m=$('copyMsg');
  try{await navigator.clipboard.writeText(txt);m.textContent='הועתק ✓ עכשיו מדביקים בעורך של Apps Script.';m.style.background='#e2f6e7'}
  catch(_){m.textContent='ההעתקה נחסמה. סמנו את הטקסט ידנית:';m.style.background='';const ta=document.createElement('textarea');ta.value=txt;ta.rows=8;ta.style.width='100%';ta.dir='ltr';m.appendChild(ta);ta.select()}});
function importForm(){return syncForm()+(FB&&MODE==='live'?`<div class="opt"><h3>ייבוא ישיר מהגיליון</h3><p class="muted">מדביקים את הקישור לגיליון Google שלך. בפעם הראשונה Google יבקש אישור לקרוא את הגיליונות שלך. רק את/ה מאשר/ת, והגיליון נשאר פרטי. נקראת הלשונית "חלוקה לקטגוריות". הייבוא מחליף את הנתונים הקיימים.</p><label class="f">קישור לגיליון<input type="url" id="sheetUrl" dir="ltr" placeholder="https://docs.google.com/spreadsheets/d/..." value="${esc(localStorage.getItem('money-house:sheet')||'')}"></label><button class="tbtn main" type="button" data-act="importSheet">ייבוא מהגיליון</button><div class="msg" id="sheetMsg"></div></div>`:'')+`<div class="opt"><h3>ייבוא מהגיליון (קובץ CSV)</h3><p class="muted">בגיליון Google פותחים את הלשונית "חלוקה לקטגוריות", ואז קובץ ← הורדה ← ערכים מופרדים בפסיקים (CSV). את הקובץ שירד בוחרים כאן. נקראים החודש האחרון, החודש שלפניו וטבלת ההיסטוריה. הייבוא מחליף את הנתונים הקיימים.</p><label class="f">קובץ CSV<input type="file" id="csvFile" accept=".csv,text/csv"></label><button class="tbtn main" type="button" data-act="import">ייבוא</button><div class="msg" id="impMsg"></div></div>`}
function backupForm(){return `<div class="opt"><h3>גיבוי</h3><p class="muted">שמירת כל הנתונים לקובץ במחשב, ושחזור מקובץ כזה.</p><div class="mbar"><button class="sbtn" type="button" data-act="export">הורדת גיבוי</button><label class="sbtn" style="display:inline-flex;align-items:center;cursor:pointer">שחזור מגיבוי<input type="file" id="jsonFile" accept=".json,application/json" hidden></label></div><div class="msg" id="bakMsg"></div></div>`}
function openEditor(s){if(!B())return;{const t=navTop();if(!(t&&t.t==='editor'))navPush({t:'editor'})}if(s)openSecs.add(s);edSnap=JSON.stringify({months:STATE.months,history:STATE.history});edOpen=true;renderEditor();const e=$('editor');e.classList.add('on');e.setAttribute('aria-hidden','false');setSave(MODE==='live'?'שינויים נשמרים אוטומטית':MODE==='local'?'נשמר אוטומטית בדפדפן הזה':'מצב הדגמה · השינויים לא נשמרים',MODE==='demo'?'warn':'');
  if(s){const d=$('eb').querySelector(`[data-sec="${s}"]`);if(d)setTimeout(()=>d.scrollIntoView({block:'start',behavior:'smooth'}),60)}setTimeout(()=>$('closeE').focus({preventScroll:true}),300)}
function closeEditorUI(){if(edOpen&&edSnap){try{recordDiff(JSON.parse(edSnap).months.map(normBlock),STATE.months)}catch(_){}}edOpen=false;$('editor').classList.remove('on');$('editor').setAttribute('aria-hidden','true');flush()}
let rbT=null;function scheduleRebuild(now){clearTimeout(rbT);rbT=setTimeout(rebuildAll,now?0:350)}
function rebuildAll(){if(typeof renderMore==='function')try{renderMore()}catch(_){}if(typeof wzDrawers==='function')wzDrawers();derive();buildObjects();build3D();renderDock();if(panelObj){const o=objById(panelObj.id);if(o)openPanel(o,false);else closePanel()}}
let armed=null;
function arm(btn,txt){if(armed===btn){armed=null;return true}armed=btn;const old=btn.textContent;btn.textContent=txt;btn.classList.add('armed');setTimeout(()=>{if(armed===btn){armed=null;btn.textContent=old;btn.classList.remove('armed')}},4000);return false}
$('eb').addEventListener('input',e=>{const el=e.target,k=el.dataset.k;if(!k)return;let v;
  if(el.dataset.t==='n')v=num(el.value);else if(el.dataset.t==='b')v=el.checked;else if(el.dataset.t==='yn')v=el.checked?'כן':'';
  else if(el.dataset.part){const row=el.closest('.erow');const nm=row.querySelector('[data-part=name]').value.trim(),nt=row.querySelector('[data-part=notes]')?.value.trim();v=nm+(nt?'\n'+nt:'')}else v=el.value;
  if(el.dataset.t==='n'&&v==null&&el.value.trim()!=='')return;
  setPath(k,v);if(k.startsWith('H:'))saveMeta();else if(k.startsWith('F:'))saveFlow();else saveCur();scheduleRebuild();updateSums();
  if(el.type==='checkbox')renderEditor();
});
$('eb').addEventListener('change',e=>{if(e.target.id==='fmode'){fmodeSet(e.target.value);rebuildAll();renderEditor()}else if(e.target.id==='emonth'){viewIdx=+e.target.value;rebuildAll();renderEditor()}else if(e.target.dataset.t==='n'||e.target.dataset.k)setTimeout(()=>{if(!$('eb').contains(document.activeElement)||document.activeElement.tagName!=='INPUT')renderEditor()},0)});
$('eb').addEventListener('toggle',e=>{const d=e.target;if(d.dataset&&d.dataset.sec){d.open?openSecs.add(d.dataset.sec):openSecs.delete(d.dataset.sec)}},true);
$('eb').addEventListener('click',async e=>{const btn=e.target.closest('[data-act]');if(!btn)return;const a=btn.dataset.act,k=btn.dataset.k;
  if(a==='add'){const arr=getPath(k);arr.push(JSON.parse(btn.dataset.tpl));k.startsWith('H:')?saveMeta():k.startsWith('F:')?saveFlow():saveCur();scheduleRebuild(true);renderEditor();const ins=$('eb').querySelectorAll(`[data-k^="${CSS.escape(k.endsWith(':')?k:k+'.')}"]`);const last=ins[ins.length-1];if(last&&last.tagName==='INPUT'){const row=last.closest('.erow,.cat');(row?row.querySelector('input'):last).focus()}}
  else if(a==='del'){const [pre,path]=k.split(':');const ps=path.split('.');const i=+ps.pop();const arr=getPath(pre+':'+ps.join('.'));if(btn.classList.contains('sbtn')&&!arm(btn,'בטוח? לחיצה נוספת מוחקת'))return;arr.splice(i,1);pre==='H'?saveMeta():pre==='F'?saveFlow():saveCur();scheduleRebuild(true);renderEditor()}
  else if(a==='newmonth'){const last=STATE.months[STATE.months.length-1];let s=seqOf(last.month);let label=s!=null?labelOf(s+1):'חודש חדש';const used=new Set(STATE.months.map(m=>key(m.month)));if(s!=null)while(used.has(key(label)))label=labelOf(++s+1);
    const nb=normBlock({...clone(last),id:newId(),month:label});nb.maaser.green=nb.maaser.green.map(x=>({...x,amt:null}));nb.maaser.red=nb.maaser.red.filter(x=>!/^חד פעמי/.test(x.label));nb.maaser.done='';STATE.months.push(nb);derive();viewIdx=STATE.months.indexOf(nb);saveCur();rebuildAll();renderEditor();setSave('נפתח חודש חדש · עדכנו את הסכומים','ok')}
  else if(a==='delmonth'){if(STATE.months.length<2){setSave('אי אפשר למחוק את החודש היחיד','warn');return}if(!arm(btn,'בטוח? לחיצה נוספת מוחקת'))return;const b=B();STATE.months.splice(viewIdx,1);queueSave(b.id,null);viewIdx=Math.min(viewIdx,STATE.months.length-1);rebuildAll();renderEditor()}
  else if(a==='import'){await doImport($('csvFile').files[0],$('impMsg'));}
  else if(a==='export'){exportBackup()}
  else if(a==='flowstart'){if(MODE==='demo')STATE.flow=starterFlow();else FLOWDOC=starterFlow();saveFlow();rebuildAll();renderEditor()}
  else if(a==='wipe'){if(!arm(btn,'למחוק הכל? לחיצה נוספת מוחקת'))return;for(const m of STATE.months)queueSave(m.id,null);queueSave('meta',null);if(FLOWDOC)queueSave('flow',null);FLOWDOC=null;STATE={months:[],history:[]};CHANGES=[];renderTodo();closeEditor();rebuildAll();showWelcome(MODE==='demo'?(COL?'empty':'signin'):'empty')}
});
$('closeE').addEventListener('click',closeEditor);
$('undoE').addEventListener('click',()=>{if(!edSnap)return;const s=JSON.parse(edSnap);const curIds=new Set(STATE.months.map(m=>m.id));STATE.months=s.months.map(normBlock);STATE.history=s.history||[];
  for(const id of curIds)if(!STATE.months.some(m=>m.id===id))queueSave(id,null);for(const m of STATE.months)queueSave(m.id,monthDoc(m));saveMeta();viewIdx=Math.min(viewIdx,STATE.months.length-1);rebuildAll();renderEditor();setSave('השינויים בוטלו','ok')});
$('editBtn').addEventListener('click',()=>{if(!B()){showWelcome(COL?'empty':'signin');return}if(edOpen){closeEditor();return}setEditMode(!EDITMODE)});

/* ---------- import from a CSV export of the sheet, backup to / from a JSON file ---------- */
function parseCSV(t){const rows=[];let row=[],cur='',q=false;t=t.replace(/^﻿/,'');
  for(let i=0;i<t.length;i++){const ch=t[i];
    if(q){if(ch==='"'){if(t[i+1]==='"'){cur+='"';i++}else q=false}else cur+=ch}
    else if(ch==='"')q=true;else if(ch===','){row.push(cur);cur=''}else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&t[i+1]==='\n')i++;row.push(cur);rows.push(row);row=[];cur=''}else cur+=ch}
  if(cur!==''||row.length){row.push(cur);rows.push(row)}return rows}
function replaceAll(months,history){
  for(const m of STATE.months)queueSave(m.id,null);
  STATE={months,history};derive();viewIdx=STATE.months.length-1;
  for(const m of STATE.months)queueSave(m.id,monthDoc(m));saveMeta();rebuildAll();if(edOpen)renderEditor();hideWelcome();
}
async function doImport(file,msgEl){
  const say=(t,ok)=>{msgEl.textContent=t;msgEl.style.background=ok?'#e2f6e7':''};
  if(!file){say('בחרו קודם קובץ CSV.');return false}
  return applyRows(parseCSV(await file.text()),say);
}
/* ---------- changes to copy back into the source sheet ---------- */
function flatMonth(b){const m=new Map();if(!b)return m;
  for(const c of b.holdings)for(const r of c.rows)m.set('h|'+key(c.cat)+'|'+key(r.loc),{where:shortName(c.cat)+' › '+first(r.loc),amt:r.amt,note:rest(r.loc)});
  for(const x of b.buckets)m.set('b|'+key(x.group)+'|'+key(x.label),{where:x.group+' › '+first(x.label),amt:x.amt,note:rest(x.label)});
  for(const [g,t] of [['red','מעשרות שכבר משולמים'],['green','מעשר להוסיף']])for(const x of b.maaser[g])m.set('m|'+g+'|'+key(x.label),{where:t+' › '+x.label,amt:x.amt});
  return m}
function recordDiff(oldMonths,newMonths){
  const byId=new Map(oldMonths.map(m=>[m.id,m]));let n=0;
  for(const nb of newMonths){const ob=byId.get(nb.id);byId.delete(nb.id);
    if(!ob){addChange('M|'+key(nb.month),nb.month,'חודש חדש באפליקציה',null,'נוסף');n++;continue}
    const a=flatMonth(ob),b=flatMonth(nb);
    for(const [k,v] of b){const o=a.get(k);a.delete(k);if(!o||o.amt!==v.amt){addChange(k,nb.month,v.where,o?o.amt:null,v.amt);n++}}
    for(const [k,o] of a){addChange(k,nb.month,o.where,o.amt,null);n++}}
  for(const ob of byId.values()){addChange('M|'+key(ob.month),ob.month,'חודש שנמחק באפליקציה','קיים','נמחק');n++}
  if(n){saveMeta();renderTodo()}}
function addChange(k,month,where,from,to){
  const id=month+'¦'+k;const e=CHANGES.find(x=>x.id===id);
  if(e){e.to=to;if(e.from===e.to)CHANGES.splice(CHANGES.indexOf(e),1)}
  else CHANGES.push({id,k,month,where,from,to,at:Date.now()})}
const snapMonths=()=>clone(STATE.months);
function autoDone(months){
  const before=CHANGES.length;
  CHANGES=CHANGES.filter(c=>{const b=months.find(m=>key(m.month)===key(c.month));
    if(c.k.startsWith('M|'))return !(c.to==='נוסף'?!!b:!b);
    if(!b)return true;
    if(c.k.startsWith('NC|'))return !b.holdings.some(h=>key(h.cat)===c.k.slice(3));
    if(c.k.startsWith('NR|'))return !flatMonth(b).has('h|'+c.k.slice(3));
    if(c.k.startsWith('NB|'))return !flatMonth(b).has('b|'+c.k.slice(3));
    if(c.k.startsWith('T|')){const w=flatMonth(b).get(c.k.slice(2));const nz=x=>String(x||'').replace(/\s+/g,' ').trim();return !(w&&nz(w.note)===nz(c.to))}
    const v=flatMonth(b).get(c.k);
    if(c.to==null)return !!v;return !(v&&Math.abs((v.amt||0)-c.to)<0.005)});
  return before-CHANGES.length}
function applySheetDoc(doc){
  let rows;try{rows=JSON.parse(doc.values)}catch(e){return false}
  SHEETAT=+doc.at;const ok=applyRows(rows,()=>{});
  if(!ok){saveMeta();return false}
  renderTodo();toast('עודכן אוטומטית מהגיליון');return true}
function toast(t,ms,onTap){let el=$('toast');if(!el){el=document.createElement('div');el.id='toast';document.body.appendChild(el);el.addEventListener('click',()=>{if(el._tap){const f=el._tap;el._tap=null;el.classList.remove('on','click');f()}})}
  const h=document.querySelector('.hud');document.documentElement.style.setProperty('--toastTop',((h&&h.offsetHeight)||70)+10+'px');
  el.textContent=t;el._tap=onTap||null;el.classList.toggle('click',!!onTap);el.classList.add('on');clearTimeout(el._t);el._t=setTimeout(()=>{el.classList.remove('on');el._tap=null},ms||2600)}
const fmtV=v=>v==null?'—':typeof v==='number'?fmt(v):String(v);
let todoOpen=false;
document.addEventListener('click',e=>{const b=e.target.closest('#todo [data-t]');if(!b)return;const t=b.dataset.t;
  if(t==='open')todoOpen=true;else if(t==='close')todoOpen=false;
  else if(t==='done'){CHANGES.splice(+b.dataset.i,1);saveMeta();if(!CHANGES.length)todoOpen=false}
  else if(t==='bak'){runBackup(true,null).then(ok=>{if(!ok&&bakErr)toast('☁️ '+bakErr)});return}
  else if(t==='bakno'){PREFS.bakNo=true;saveMeta()}
  renderTodo()});
function renderTodo(){
  const el=$('todo');if(!el)return;const n=CHANGES.length;
  const bk=MODE==='demo'?'':bakBusy?`<button type="button" class="tpill bk" disabled>☁️ מגבה לגוגל שיטס…</button>`:bakDue()&&!bakTokOk()?`<button type="button" class="tpill bk" data-t="bak">☁️ הגיע זמן הגיבוי לשיטס · לחיצה לגיבוי</button>`:bakOffer()&&!PREFS.bakNo?`<span class="bkw"><button type="button" class="tpill bk" data-t="bak">☁️ להפעיל גיבוי אוטומטי לגוגל שיטס?</button><button type="button" class="bkx" data-t="bakno" aria-label="לא עכשיו">✕</button></span>`:'';
  if((!n&&!bk)||MODE==='demo'){el.hidden=true;todoOpen=false;return}el.hidden=false;el.style.bottom=(($('dock').offsetHeight||70)+14+($('addFab').hidden?0:52))+'px';
  if(!n){el.innerHTML=bk;return}
  el.innerHTML=bk+(todoOpen?`<div class="tcard"><div class="th"><button type="button" class="tmin" data-t="close" aria-label="מזעור החלון">▾ מזער</button><b>יש לעדכן את הנתונים הבאים בגיליון המקור</b></div>
    <ul>${CHANGES.map((c,i)=>`<li><div><span class="tw">${esc(c.where)}</span><span class="tm">${esc(c.month)}</span><span class="tv">${c.from==null&&!c.k.startsWith('T|')?'<b>חדש:</b> ':`<s class="n">${esc(fmtV(c.from))}</s> ← `}${c.to==null&&!c.k.startsWith('T|')?'<b>להסיר מהגיליון</b>':`<b class="n">${esc(fmtV(c.to))}</b>`}</span></div><button type="button" data-t="done" data-i="${i}">בוצע ✓</button></li>`).join('')}</ul>
    <p class="muted">אחרי שהגיליון יתעדכן, שינוי שכבר מופיע בו יוסר מכאן לבד.</p></div>`
   :`<button type="button" class="tpill" data-t="open">📝 ${n} ${n===1?'שינוי':'שינויים'} לעדכן בגיליון</button>`)}
function applyRows(rows,say){
  let o=null;try{o=parseSheet(rows)}catch(e){}
  if(!o||!o.cur||!o.cur.holdings.length){say('לא מצאנו בקובץ חודש במבנה המוכר (טבלה עם "קטגוריה" ו"מיקום הכספים"). ודאו שהורדתם את הלשונית "חלוקה לקטגוריות".');return false}
  const months=[o.prev,o.cur].filter(Boolean).map(b=>normBlock({...b,id:'s'+(seqOf(b.month)??key(b.month)),kids:b.kids.map(k=>({name:k.name}))}));
  autoDone(months);
  replaceAll(months,(o.history||[]).map(x=>({month:x.month,total:x.total,liquid:x.liquid,note:x.note||''})));
  say(`יובאו ${months.length} חודשים ו-${STATE.history.length} שורות היסטוריה.`,true);return true;
}
const sheetToken=force=>gToken('https://www.googleapis.com/auth/spreadsheets.readonly',force);
async function importFromSheet(url,msgEl){
  const say=(t,ok)=>{msgEl.textContent=t;msgEl.style.background=ok?'#e2f6e7':''};
  const m=String(url||'').match(/\/d\/([a-zA-Z0-9_-]{20,})/)||String(url||'').trim().match(/^([a-zA-Z0-9_-]{30,})$/);
  if(!m){say('הדביקו את הקישור המלא לגיליון (מתחיל ב-https://docs.google.com/spreadsheets/d/).');return false}
  say('מתחבר לגיליון…');
  const go=async force=>{const t=await sheetToken(force);return fetch(`https://sheets.googleapis.com/v4/spreadsheets/${m[1]}/values/${encodeURIComponent("'חלוקה לקטגוריות'!A1:L8000")}`,{headers:{Authorization:'Bearer '+t}})};
  let r;try{r=await go(false);if(r.status===401)r=await go(true)}
  catch(e){const c=e&&e.code;say(c==='auth/popup-blocked'?'הדפדפן חסם את חלון האישור של Google. אפשרו חלונות קופצים לאתר ונסו שוב.':c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request'?'חלון האישור נסגר לפני שאושר. נסו שוב.':c==='auth/user-mismatch'?'בחרו באותו חשבון Google שאיתו נכנסתם לאתר.':'לא הצלחנו לקבל אישור מ-Google ('+(c||'שגיאה')+').');return false}
  if(!r.ok){let msg='';try{msg=(await r.json()).error.message||''}catch(_){}
    say(r.status===404?'הגיליון לא נמצא. בדקו את הקישור.':r.status===400?'לא מצאנו בגיליון לשונית בשם "חלוקה לקטגוריות".':r.status===403&&/has not been used|disabled/i.test(msg)?'צריך להפעיל את הרשות לקריאת גיליונות בפרויקט (שלב 5 בהגדרה).':r.status===403?'לחשבון הזה אין גישה לגיליון.':'שגיאה בקריאת הגיליון ('+r.status+').');return false}
  const j=await r.json();localStorage.setItem('money-house:sheet',url.trim());
  return applyRows(j.values||[],say);
}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-act=importSheet]');if(!b)return;b.disabled=true;try{await importFromSheet($('sheetUrl').value,$('sheetMsg'))}finally{b.disabled=false}});
function exportBackup(){
  const blob=new Blob([JSON.stringify({app:'money-house',v:1,savedAt:new Date().toISOString(),months:STATE.months,history:STATE.history,flow:FLOWDOC},null,1)],{type:'application/json'});
  const a=document.createElement('a');const d=new Date();a.href=URL.createObjectURL(blob);a.download=`money-house-backup-${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}.json`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
document.addEventListener('change',async e=>{if(e.target.id!=='jsonFile')return;const f=e.target.files[0];const msg=$('bakMsg');if(!f)return;
  try{const j=JSON.parse(await f.text());if(j.app!=='money-house'||!Array.isArray(j.months))throw 0;replaceAll(j.months.map(normBlock),Array.isArray(j.history)?j.history:[]);if(j.flow&&typeof j.flow==='object'){FLOWDOC=normFlow(j.flow);saveFlow();rebuildAll()}msg.textContent=`שוחזרו ${j.months.length} חודשים.`;msg.style.background='#e2f6e7'}
  catch(err){msg.textContent='הקובץ הזה לא נראה כמו גיבוי של האפליקציה.';msg.style.background=''}e.target.value=''});

/* ---------- automatic backup into a Google Sheets file that the app creates in the user's own Drive ---------- */
const BAK_EVERY={day:864e5,week:7*864e5,month:30*864e5},BAK_NAMES={day:'כל יום',week:'כל שבוע',month:'כל חודש'};
const BAK_TAB='חלוקה לקטגוריות',BAK_JTAB='נתוני גיבוי (לא לערוך)',BAK_TITLE='הכסף שלנו – גיבוי';
let bakBusy=false,bakErr='',bakHash=null,bakChangedAt=0;
const bakP=()=>PREFS.bak||null;
const bakOn=()=>!!(bakP()&&bakP().on&&MODE==='live'&&FB&&STATE.months.length&&!GDEMO);
const bakDue=()=>bakOn()&&Date.now()-(+bakP().at||0)>=(BAK_EVERY[bakP().every]||BAK_EVERY.week);
const bakOffer=()=>MODE==='live'&&FB&&!bakP()&&!SHEETAT&&!localStorage.getItem('money-house:sheet')&&STATE.months.length>0&&!GDEMO;
const dataHash=()=>JSON.stringify([STATE.months,STATE.history]);
const TOKS={};
async function gToken(scope,force){
  const c=TOKS[scope];if(c&&!force&&Date.now()<c.exp)return c.t;
  const p=new firebase.auth.GoogleAuthProvider();p.addScope(scope);
  const u=firebase.auth().currentUser;if(!u)throw {code:'no-user'};
  const res=await u.reauthenticateWithPopup(p);const t=res&&res.credential&&res.credential.accessToken;if(!t)throw {code:'no-token'};
  TOKS[scope]={t,exp:Date.now()+50*60*1000};return t;
}
const BAK_SCOPE='https://www.googleapis.com/auth/drive.file';
const bakTokOk=()=>{const c=TOKS[BAK_SCOPE];return !!(c&&Date.now()<c.exp)};
/* the backup tab uses the same layout as the family's source sheet, so "ייבוא ישיר מהגיליון" can read it back */
function sheetRows(S){
  const R=[];const put=(r,c,v)=>{while(R.length<=r)R.push(Array(12).fill(''));R[r][c]=v==null?'':v};
  put(0,0,'גיבוי אוטומטי מהאפליקציה "הכסף שלנו" · עודכן '+new Date().toLocaleString('he-IL'));
  for(const b0 of S.months){const b=normBlock(b0),c=calc(b);let r=R.length+1;
    put(r,0,b.month);r++;const bi=r;put(bi,0,'קטגוריה');put(bi,1,'מיקום הכספים');put(bi,2,'סכום');
    let i=bi+1;
    for(const cat of [...b.holdings.filter(isLiq),...b.holdings.filter(x=>!isLiq(x))]){
      if(!cat.rows.length){put(i++,0,cat.cat);continue}
      cat.rows.forEach((x,j)=>{if(!j)put(i,0,cat.cat);put(i,1,x.loc);put(i,2,x.amt);i++})}
    put(i,0,'סה"כ כספים');put(i,4,c.total);i++;
    for(const k of b.kids){put(i,0,'חשבון '+k.name);put(i,4,kidAmt(b,k.name));i++}
    let g=bi;put(g,6,'קוביות חלוקה לפי ייעוד');let last='';
    for(const x of b.buckets){g++;if(x.group!==last){put(g,6,x.group);last=x.group}put(g,7,x.label);put(g,8,x.amt)}
    g++;put(g,7,'כמה כסף יש בפועל');put(g,8,c.liqTotal);
    g+=2;put(g,6,'מעשרות');
    for(const x of b.maaser.red){g++;put(g,6,x.label);put(g,7,x.amt)}
    for(const x of b.maaser.green){g++;put(g,6,/^להוסיף/.test(x.label.trim())?x.label:'להוסיף '+x.label);put(g,7,x.amt)}
    g++;put(g,6,'סה"כ להוסיף');put(g+2,6,b.maaser.s10);put(g+2,7,b.maaser.s20);put(g+2,8,b.maaser.done||'');
  }
  let r=R.length+1;put(r,0,'הפרש מחודש קודם');put(r,1,'חודש');put(r,2,'סך כל ההון');put(r,3,'נזיל שלנו');put(r,4,'הערה');
  for(const h of buildHistory(S)){r++;put(r,0,h.delta==null?'':h.delta);put(r,1,h.month);put(r,2,h.total);put(r,3,h.liquid);put(r,4,h.note||'')}
  return R;
}
async function gfetch(t,method,url,body){
  const r=await fetch(url,{method,headers:{Authorization:'Bearer '+t,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
  if(!r.ok){let m='';try{m=(await r.json()).error.message||''}catch(_){}throw {status:r.status,msg:m}}return r.json()}
const SAPI='https://sheets.googleapis.com/v4/spreadsheets';
function bakErrText(e){const c=e&&e.code,s=e&&e.status;
  return c==='auth/popup-blocked'?'הדפדפן חסם את חלון האישור של Google. אפשרו חלונות קופצים לאתר ונסו שוב.':c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request'?'חלון האישור נסגר לפני שאושר. נסו שוב.':c==='auth/user-mismatch'?'בחרו באותו חשבון Google שאיתו נכנסתם לאתר.':c?'לא הצלחנו לקבל אישור מ-Google ('+c+').'
   :s===403&&/has not been used|disabled/i.test(e.msg||'')?'צריך להפעיל פעם אחת את Google Sheets API בפרויקט של האתר.':s===403?'אין הרשאה לכתוב לקובץ הגיבוי.':s===429?'Google עמוס כרגע. ננסה שוב מאוחר יותר.':'הגיבוי נכשל'+(s?' ('+s+')':'')+'.'}
async function runBackup(interactive,msgEl){
  if(bakBusy||MODE!=='live'||!FB||GDEMO||!STATE.months.length)return false;
  if(!interactive&&!bakTokOk())return false;
  bakBusy=true;const say=(t,ok)=>{const m=msgEl&&(msgEl.isConnected?msgEl:$('bakSMsg'));if(m){m.textContent=t;m.style.background=ok?'#e2f6e7':''}};say('מגבה לגוגל שיטס…');renderTodo();
  try{
    const t=await gToken(BAK_SCOPE,false);const b=bakP()||{every:'week'};let id=b.id;
    const rows=sheetRows(STATE);const json=JSON.stringify({app:'money-house',v:1,savedAt:new Date().toISOString(),months:STATE.months,history:STATE.history});
    const chunks=[];for(let i=0;i<json.length;i+=45000)chunks.push([json.slice(i,i+45000)]);
    if(id){try{await gfetch(t,'GET',`${SAPI}/${id}?fields=spreadsheetId`)}catch(e){if(e.status===404||e.status===403)id=null;else throw e}}
    let url=b.url;
    if(!id){const s=await gfetch(t,'POST',SAPI,{properties:{title:BAK_TITLE,locale:'iw_IL',timeZone:'Asia/Jerusalem'},sheets:[{properties:{sheetId:0,title:BAK_TAB,rightToLeft:true}},{properties:{sheetId:1,title:BAK_JTAB,hidden:true}}]});
      id=s.spreadsheetId;url=s.spreadsheetUrl;
      await gfetch(t,'POST',`${SAPI}/${id}:batchUpdate`,{requests:[[0,230],[1,280],[2,110],[4,110],[6,190],[7,260],[8,110]].map(([c,px])=>({updateDimensionProperties:{range:{sheetId:0,dimension:'COLUMNS',startIndex:c,endIndex:c+1},properties:{pixelSize:px},fields:'pixelSize'}}))
        .concat([2,3,4,8].map(c=>({repeatCell:{range:{sheetId:0,startColumnIndex:c,endColumnIndex:c+1},cell:{userEnteredFormat:{numberFormat:{type:'NUMBER',pattern:'#,##0'}}},fields:'userEnteredFormat.numberFormat'}})))})}
    await gfetch(t,'POST',`${SAPI}/${id}:batchUpdate`,{requests:[
      {updateSheetProperties:{properties:{sheetId:0,gridProperties:{rowCount:rows.length+30,columnCount:12}},fields:'gridProperties.rowCount,gridProperties.columnCount'}},
      {updateSheetProperties:{properties:{sheetId:1,gridProperties:{rowCount:chunks.length+5,columnCount:2}},fields:'gridProperties.rowCount,gridProperties.columnCount'}}]});
    await gfetch(t,'POST',`${SAPI}/${id}/values:batchClear`,{ranges:[`'${BAK_TAB}'`,`'${BAK_JTAB}'`]});
    await gfetch(t,'POST',`${SAPI}/${id}/values:batchUpdate`,{valueInputOption:'RAW',data:[{range:`'${BAK_TAB}'!A1`,values:rows},{range:`'${BAK_JTAB}'!A1`,values:chunks}]});
    PREFS.bak={on:true,every:b.every||'week',id,url:url||`https://docs.google.com/spreadsheets/d/${id}/edit`,at:Date.now()};
    bakHash=dataHash();bakErr='';saveMeta();say('הגיבוי נשמר ✓',true);if(!msgEl)toast('☁️ הגיבוי לגוגל שיטס עודכן');return true;
  }catch(e){bakErr=bakErrText(e);say(bakErr);if(!interactive)toast('☁️ '+bakErr);return false}
  finally{bakBusy=false;renderTodo();refreshBakForm()}
}
async function restoreFromBak(msgEl){
  const say=(t,ok)=>{const m=msgEl.isConnected?msgEl:$('bakSMsg');if(m){m.textContent=t;m.style.background=ok?'#e2f6e7':''}};const b=bakP();if(!b||!b.id){say('עדיין אין קובץ גיבוי.');return}
  say('קורא את קובץ הגיבוי…');
  try{const t=await gToken(BAK_SCOPE,false);const j=await gfetch(t,'GET',`${SAPI}/${b.id}/values/${encodeURIComponent(`'${BAK_JTAB}'!A1:A2000`)}`);
    const o=JSON.parse((j.values||[]).map(r=>r[0]||'').join(''));if(o.app!=='money-house'||!Array.isArray(o.months))throw {status:0};
    replaceAll(o.months.map(normBlock),Array.isArray(o.history)?o.history:[]);bakHash=dataHash();say(`שוחזרו ${o.months.length} חודשים מהגיבוי (${new Date(o.savedAt).toLocaleString('he-IL')}).`,true)}
  catch(e){say(e instanceof SyntaxError||e.status===0?'קובץ הגיבוי פגום או ריק.':bakErrText(e))}
}
function bakForm(){if(!(FB&&MODE==='live'))return '';const b=bakP(),on=!!(b&&b.on);
  return `<div class="opt" id="bakSheet"><h3>גיבוי אוטומטי לגוגל שיטס ${on?'<span class="okb">פעיל ✓</span>':''}</h3>
  <p class="muted">האפליקציה שומרת עותק של כל הנתונים בקובץ Google Sheets בחשבון ה-Google שלך, בשם "${BAK_TITLE}". הקובץ בנוי כמו הגיליון המקורי, כך שאפשר לקרוא אותו בנוחות, ואפשר גם לשחזר ממנו.<br>הגיבוי נעשה כשהאפליקציה פתוחה: כשמגיע מועד הגיבוי מופיע למטה כפתור ☁️, ולחיצה אחת עליו (ואישור קצר של Google) מגבה הכל. אחרי האישור, כל שינוי שעושים באותה כניסה מתעדכן בגיבוי לבד.</p>
  ${on?`<p class="muted">גיבוי אחרון: <b>${esc(b.at?new Date(b.at).toLocaleString('he-IL'):'עדיין לא')}</b>${b.url?` · <a href="${esc(b.url)}" target="_blank" rel="noopener">פתיחת קובץ הגיבוי</a>`:''}</p>`:''}
  <label class="f">תדירות הגיבוי<select id="bakEvery">${Object.keys(BAK_NAMES).map(k=>`<option value="${k}"${(b&&b.every||'week')===k?' selected':''}>${BAK_NAMES[k]}</option>`).join('')}</select></label>
  <div class="mbar"><button class="sbtn" type="button" data-bak="now">${on?'☁️ גיבוי עכשיו':'☁️ הפעלה וגיבוי ראשון'}</button>${on&&b.id?'<button class="sbtn" type="button" data-bak="restore">שחזור מהגיבוי</button><button class="sbtn danger" type="button" data-bak="off">השבתה</button>':''}</div>
  <div class="msg" id="bakSMsg">${esc(bakErr)}</div></div>`}
function refreshBakForm(){const el=$('bakSheet');if(el){const m=$('bakSMsg'),keep=m&&m.textContent,bg=m&&m.style.background;el.outerHTML=bakForm();const n=$('bakSMsg');if(n&&keep){n.textContent=keep;n.style.background=bg}}}
document.addEventListener('change',e=>{if(e.target.id!=='bakEvery')return;PREFS.bak={...(bakP()||{on:false}),every:e.target.value};saveMeta()});
document.addEventListener('click',async e=>{const btn=e.target.closest('[data-bak]');if(!btn)return;const a=btn.dataset.bak,m=$('bakSMsg');
  if(a==='now'){btn.disabled=true;const sel=$('bakEvery');if(sel&&!(bakP()&&bakP().on))PREFS.bak={...(bakP()||{}),every:sel.value};await runBackup(true,m)}
  else if(a==='restore'){if(!arm(btn,'השחזור מחליף את הנתונים. לחיצה נוספת משחזרת'))return;await restoreFromBak(m)}
  else if(a==='off'){if(!arm(btn,'בטוח? לחיצה נוספת משביתה'))return;PREFS.bak={...bakP(),on:false};saveMeta();refreshBakForm();renderTodo()}});
// while Google's approval from this visit is still valid, keep the backup file up to date by itself
let bakPillK='';setInterval(()=>{const pk=String(bakDue()&&!bakTokOk());if(pk!==bakPillK){bakPillK=pk;if(!todoOpen)renderTodo()}},30000);
setInterval(()=>{if(!bakOn()||bakBusy||!bakTokOk()||pending.size||saving||edOpen)return;const h=dataHash();
  if(h!==bakHash){if(!bakChangedAt){bakChangedAt=Date.now();return}if(Date.now()-bakChangedAt<20000)return}
  else if(!bakDue())return;
  bakChangedAt=0;runBackup(false)},10000);
/* ---------- dock, welcome, account ---------- */
// ---- the guide: a character that walks a new user through the house, room by room ----
const GUIDE=[
 {go:'all',at:[1500,1880],t:'שלום! 👋 אני המדריך של <b>"הכסף שלנו"</b>, ואני אעשה לך סיור בבית.<br>באפליקציה הזו <b>כל הכסף של המשפחה</b> מוצג כבית בתלת־ממד שאפשר להסתובב בו. במקום טבלה מלאה מספרים, כל סוג של כסף "גר" בחדר משלו, וכל קופה, חשבון או חיסכון הוא <b>רהיט</b> או <b>מגירה</b>.<br>ומתחת למרכז הבית יש מתחם שמראה <b>מאיפה הכסף מגיע ולאן הוא הולך</b> בכל חודש.'},
 {go:'all',at:[1500,1880],t:'🎯 <b>המטרה</b>: שבמבט אחד יהיה ברור<br>• כמה כסף יש לנו בסך הכל<br>• איפה הוא נמצא<br>• למה הוא מיועד<br>• איך הוא משתנה מחודש לחודש<br>• כמה נכנס, כמה יוצא ומה נשאר בכל חודש'},
 {go:'all',at:[1500,1880],t:'🏡 <b>למה דווקא בית?</b><br>את הבית שלנו אנחנו מכירים בעל פה: מה יש בכל חדר ומה שמור בכל מגירה. כשהכסף מסודר כמו בית, קל לזכור איפה כל דבר נמצא, קל לשים לב כשמשהו לא במקום, וכל בני הבית מבינים את התמונה, גם בלי ידע בכלכלה.'},
 {go:'all',at:[1500,1880],t:'🗺️ <b>שני מתחמים</b><br>• <b>למעלה: הבית</b>. כאן רואים <b>כמה כסף יש לנו</b>, איפה הוא נמצא ולמה הוא מיועד.<br>• <b>למטה, מתחת למרכז הבית: מתחם ההכנסות וההוצאות</b>. כאן רואים <b>מה קורה לכסף בכל חודש</b>: כמה נכנס, כמה יצא לתשלומים, ומה נשאר ונכנס לבית.<br>החצים הצבעוניים מחברים בין שני המתחמים. נתחיל מהבית.'},
 {go:'all',cam:[1150,1150,1950,1950],at:[1780,1500],t:'🏠 <b>מרכז הבית</b><br>על השטיח שלידי רשום <b>כל הכסף של המשפחה, מכל החדרים יחד</b>. זה המספר הכי חשוב בבית. בוא/י נראה ממה הוא מורכב, חדר אחרי חדר.'},
 {go:'liquid',at:[780,1500],t:'💧 <b>חדר הכספים הנזילים</b>: "היכן נמצאים הכספים הנזילים שלי"<br><b>כסף נזיל</b> הוא כסף שאפשר להשתמש בו כמעט מיד. החדר הזה עונה על השאלה <b>איפה</b> הכסף נמצא פיזית.'},
 {go:'liquid',cam:[0,1000,1000,1600],at:[560,1240],t:'🗃️ יש כאן שידה לכל סוג:<br>• <b>בנקים</b>: חשבונות העו"ש<br>• <b>השקעות</b>: חשבונות מסחר והשקעות שאפשר למשוך<br>• <b>מזומן</b>: כסף שנמצא בבית<br>• <b>פייבוקס / ביט</b>: כסף שיושב באפליקציות תשלום<br>כל מגירה היא חשבון אחד, ובתוכה רשום הסכום שלו. על השטיח רשום כמה כסף נזיל יש בסך הכל.'},
 {go:'liquid',at:[560,1240],t:'✍️ <b>צעד 1 בבניית הבית</b><br>עוברים על כל החשבונות שאפשר למשוך מהם מיד. לכל אחד פותחים מגירה ורושמים את הסכום שיש בו היום. איך מוסיפים? ע"י לחיצה על <b>➕ הוספת אלמנטים</b> בכפתור הירוק במסך הבית.'},
 {go:'split',at:[-500,1255],t:'🎯 <b>חדר ייעוד הכספים</b>: "לאן הכספים מנותבים"<br>זה <b>אותו כסף נזיל</b>, אבל מסודר לפי השאלה <b>לאן הוא מיועד</b>. סוג של <b>שיטת המעטפות</b>. יש כאן שתי שידות, משני צדי הכניסה.'},
 {go:'split',cam:[-1000,1105,0,1625],at:[-740,1325],t:'🩷 <b>כספים לא שלנו</b><br>כסף שנמצא אצלנו אבל <b>לא שייך לנו</b>: למשל מעשרות, או כסף שצריך להחזיר למישהו (כמו כסף של ועד הבית).'},
 {go:'split',cam:[-1000,1105,0,1625],at:[-260,1325],t:'💛 <b>כספים שלנו</b><br>כסף שלנו, וכל מגירה היא <b>מטרה</b>: רכב, טיולים, קרן השתלמות עתידית, כרית ביטחון ועוד.<br>✍️ <b>צעד 2</b>: מחלקים את כל הכסף הנזיל למגירות, עד שכל שקל קיבל תפקיד.'},
 {go:'split',cam:[-450,900,450,1600],at:[-170,1250],t:'✅ <b>שלט ההלימה</b><br>השלט שבין חדר הנזילים לחדר הייעוד בודק ששני החדרים מסכמים <b>לאותו סכום</b>.<br>• <b style="color:#2e7d43">ירוק</b> "יש הלימה": כל שקל נזיל קיבל ייעוד.<br>• <b style="color:#b3261e">אדום</b> "אין הלימה": יש פער. או שיש כסף בלי ייעוד, או שייעדנו כסף שלא באמת קיים. השלט מראה גם את גובה הפער.'},
 {go:'locked',at:[2600,1880],t:'🔒 <b>חדר הכספים הנעולים</b><br>כסף שקיים, אבל אי אפשר (או לא כדאי) לגעת בו עכשיו, כי הוא נעול לטווח ארוך:<br>• <b>קופות פנסיה</b>: כסף לגיל הפרישה<br>• <b>קופות גמל</b>: חיסכון ארוך טווח<br>• <b>קופות השתלמות</b>: חיסכון שנפתח אחרי כמה שנים'},
 {go:'locked',at:[2350,1330],t:'✍️ <b>צעד 3</b><br>לכל קופה יש מגירה בשידה המתאימה. רושמים בה את הסכום העדכני מהדוח השנתי או מאתר הקופה. על השטיח רשום כמה כסף נעול יש בסך הכל.'},
 {go:'kids',at:[3600,1620],t:'🧸 <b>פינת הילדים</b><br>פינה צבעונית עם כניסה בצורת קשת. בדוגמה יש 3 ילדים:<br>• <b>בתוך הפינה</b>: ארונית לכל ילד, עם מגירה לכל מקור של כסף (כאן 2 מגירות: גמל וחיסכון לכל ילד).<br>• <b>בכניסה</b>: 2 שידות של קופות הילדים, ובכל אחת מגירה לכל ילד.'},
 {go:'kids',cam:[2900,1150,3500,1850],at:[3320,1330],t:'💡 <b>הרעיון שמאחורי פינת הילדים</b><br>• <b>2 השידות בכניסה</b> מראות <b>איפה הכסף של הילדים נמצא בפועל</b>: באיזו קופה הוא יושב.<br>• <b>הארוניות בפנים</b> מראות <b>כמה הצטבר עבור כל ילד</b> בנפרד.<br>זה אותו כסף בשתי תצוגות, ולכן הן תמיד מסונכרנות: סך הארוניות של הילדים שווה תמיד לסך שתי השידות בכניסה.<br>✍️ <b>צעד 4</b>: רושמים את הסכום של כל ילד בכל קופה.'},
 {go:'trend',at:[1330,560],t:'📈 <b>חדר המגמה</b><br>בטלוויזיה יש גרף של <b>ההון של המשפחה לאורך זמן</b>: רואים אם אנחנו מתקדמים ומה קרה בכל חודש. על השטיח רשום ההון הנוכחי וכמה הוא השתנה מהחודש הקודם. לחיצה על הטלוויזיה פותחת את הגרף המלא.'},
 {go:'trend',at:[1330,560],t:'✍️ <b>צעד 5</b><br>פעם בחודש מעדכנים את הסכומים בכל החדרים. כל עדכון מוסיף נקודה לגרף, וכך רואים את ההתקדמות לאורך זמן.'},
 {go:'flow',at:[1700,2110],t:'💸 <b>מתחם ההכנסות וההוצאות</b><br>עד עכשיו ראינו <b>כמה כסף יש</b>. המתחם שמתחת למרכז הבית מראה <b>את הדרך שהכסף עושה בכל חודש</b>:<br>1️⃣ הכסף <b>נכנס</b> לחצר מקורות ההכנסה<br>2️⃣ ממנו <b>יוצאים התשלומים</b> בחדר פירוט ההוצאות<br>3️⃣ מה שנשאר <b>ממשיך לבית</b>: לחדר הנזיל ולחדר הנעול'},
 {go:'income',at:[1220,4300],t:'💰 <b>חצר מקורות ההכנסה</b><br>כל מקור הכנסה הוא <b>עץ שמצמיח מטבעות</b>: משכורת, דירה מושכרת וכל מקור אחר. ככל שהמקור מכניס יותר (נטו), העץ גדול יותר.<br>המטבעות נופלות מהעצים לבריכת <b>כל ההכנסות</b>, וממנה יוצאות במסלול ישר לחדר ההוצאות. על השטיח רשום כמה נכנס בסך הכל. לחיצה על עץ מראה את הפרטים שלו.'},
 {go:'expense',at:[1300,2120],t:'🧾 <b>חדר פירוט ההוצאות</b><br>כל קטגוריה של הוצאות היא <b>חפץ שממחיש אותה</b>: מכונית לרכב, נורה להוצאות הקבועות, עגלה לקניות, ערכת עזרה ראשונה לבריאות, שמשייה לפנאי.<br>מעל כל חפץ רשום כמה הוא עולה בחודש, ואיזה חלק הוא מכל ההוצאות.'},
 {go:'expense',at:[1300,2120],t:'🔍 <b>לחיצה על חפץ</b> פותחת את הפירוט שלו:<br>• <b>תתי הקטגוריות</b>, למשל ברכב: דלק, ביטוח, מוסך<br>• לחיצה על שורה מראה <b>גרף של 36 החודשים האחרונים</b>, כדי לראות אם ההוצאה עולה, יורדת או קבועה'},
 {go:'flow',at:[1700,2110],t:'➡️ <b>החצים: לאן הולך מה שנשאר</b><br>• <b style="color:#2e7d43">החץ הירוק</b> נכנס לחדר הנעול<br>• <b style="color:#3f6fb5">החץ הכחול</b> נכנס לחדר הנזיל<br>על כל חץ רשום כמה החדר <b>השתנה בפועל</b> החודש.<br>🐷 <b>הפקדות לקופות</b> (גמל, השתלמות, פנסיה) מסומנות ב-🔒: זה לא כסף ש"נעלם" בתשלומים, הוא עובר לחדר הנעול.'},
 {go:'flow',at:[1700,2110],t:'🪧 <b>שלט "לאן הולך הכסף"</b><br>מסכם את כל הדרך: <b>נכנס</b>, <b>יצא לתשלומים</b>, <b>נשאר לנו</b>, ומה קרה בפועל בבית.<br>בחצים שבראש השלט עוברים בין <b>ממוצע חודשי</b> (36 החודשים האחרונים) ל<b>חודש מסוים</b>.<br>אם יש פער בין החישוב למה שקרה בבית, השלט מראה אותו. בדרך כלל הוא נובע מתשואות בקופות או מהוצאה שלא נרשמה.'},
 {go:'flow',at:[1700,2110],t:'✍️ <b>צעד 6</b><br>ממלאים את ההכנסות וההוצאות: מסנכרנים מהגיליון (הלשוניות <b>"פירוט הוצאות"</b> ו<b>"מאזן כספים"</b>), או מזינים ישירות באפליקציה ב<b>✎ עריכה ← עריכה מתקדמת ← הכנסות והוצאות</b>.'},
 {go:'locked',at:[2600,1880],t:'🗃️ <b>רהיטים ומגירות</b><br>• <b>שידה</b>: קבוצה של חשבונות מאותו סוג. על הגג שלה: השם, הסכום הכולל, וכמה עלה (▲ ירוק) או ירד (▼ אדום) מהחודש הקודם.<br>• <b>מגירה</b>: חשבון אחד. לחיצה פותחת אותה: סכום, שינוי והערות.<br>• <b>ארונית</b>: רהיט עם דלת, לחשבון בודד או לילד. לחיצה פותחת את הדלת.'},
 {go:'all',at:[1500,1880],t:'🧭 <b>איך מסתובבים בבית</b><br>• גרירה באצבע מזיזה את המבט<br>• צביטה מקרבת ומרחיקה<br>• סיבוב בשתי אצבעות מסובב את כל הבית<br>• הכפתורים בתחתית המסך קופצים ישר לכל חדר<br>• כפתור "חזור" של הטלפון חוזר צעד אחורה'},
 {go:'all',at:[1500,1880],t:'📄 <b>מאיפה מגיעים הנתונים?</b><br>יש שתי דרכים, ובוחרים אחת:<br>1️⃣ <b>להטמיע קובץ נתונים קיים</b>: גיליון Google שכבר יש לכם. הוא יכול לכלול גם את ההכנסות וההוצאות.<br>2️⃣ <b>לבנות את הנתונים כאן, בתוך האפליקציה</b>.'},
 {go:'all',at:[1500,1880],t:'🏗️ <b>דרך 2: בונים את הנתונים כאן</b><br>מזינים הכל ישירות בבית: מגירות, שידות וסכומים.<br>כדי שלא ילך לאיבוד, <b>מדי פרק זמן נשמר קובץ Google Sheets</b> עם כל הנתונים שהוזנו, לצורך גיבוי.<br>מפעילים את זה ב<b>➕ הוספת אלמנטים ← ☁️ גיבוי לגוגל שיטס</b>, ובוחרים כל כמה זמן: כל יום, כל שבוע או כל חודש.'},
 {go:'all',at:[1500,1880],t:'📥 <b>דרך 1: מטמיעים קובץ קיים</b><br>הקובץ שלכם הוא <b>מקור האמת</b>.<br>כל שינוי שעושים <b>בקובץ המקור</b> מופיע <b>מיד</b> בתוך האפליקציה, בלי לעשות כלום.'},
 {go:'all',at:[1500,1880],t:'🔁 <b>ומה קורה כשמשנים משהו באפליקציה?</b><br>כשעובדים עם קובץ קיים, השינויים באפליקציה <b>לא נשמרים לקובץ אוטומטית</b>.<br>במקום זה מופיעה הערה: "יש לעדכן את הנתונים הבאים בגיליון המקור", עם מה בדיוק צריך לשנות בקובץ כדי שהכל יהיה מסונכרן. כשהקובץ מתעדכן, ההערה נמחקת לבד.'},
 {go:'all',at:[1500,1880],t:'🛠️ <b>מה אפשר לעשות בעצמך</b><br>• <b>✎ עריכה</b>: לשנות סכומים, שמות והערות ישירות מהמגירות.<br>• <b>➕ הוספת אלמנטים</b>: ארונית, שידה או מגירה, ולבחור בבית איפה למקם.<br>• <b>🗑 הסרה</b>: מגירה או שידה שכבר לא בשימוש.<br>• <b>🛋️ סידור הבית</b>: להזיז ולסובב רהיטים ושטיחים ולשנות את הגודל שלהם.'},
 {go:'all',at:[1500,1880],t:'🎉 <b>במשפט אחד</b>: "הכסף שלנו" הופכת את המצב הכספי של המשפחה לבית שאפשר להסתובב בו. רואים כמה נכנס וכמה יוצא בכל חודש, איפה הכסף נמצא, למה הוא מיועד, מה נעול לעתיד, מה שייך לילדים ואיך הכל מתקדם.<br>אפשר לחזור לסיור בכל זמן: <b>➕ הוספת אלמנטים ← 🎓 הדרכה</b>.',cheer:true}];
// the guide also walks through the house: rooms, the doors between them, and a sprite that follows them
const GROOMS={hall:CELLS.hall,liquid:CELLS.liquid,split:SPLITR,locked:CELLS.locked,kids:CELLS.kids,trend:CELLS.trend,expense:FX.exp,income:FX.inc};
const GDOORS=[['hall','liquid',[1000,1500]],['liquid','split',[0,1500]],['hall','trend',[1500,1000]],['hall','locked',[2000,1200]],['locked','kids',[3200,1510]],['hall','expense',[1500,2000]],['expense','income',[1500,3350]]];
const groomOf=(u,v)=>Object.keys(GROOMS).find(k=>{const r=GROOMS[k];return u>=r[0]&&u<=r[2]&&v>=r[1]&&v<=r[3]})||'hall';
function gpath(a,b){const ra=groomOf(a[0],a[1]),rb=groomOf(b[0],b[1]);if(ra===rb)return [b];
  const prev={[ra]:null},q=[ra];while(q.length){const r=q.shift();if(r===rb)break;for(const [x,y,d] of GDOORS){const n=x===r?y:y===r?x:null;if(n&&!(n in prev)){prev[n]=[r,d];q.push(n)}}}
  const pts=[b];let r=rb;while(prev[r]){const [pr,d]=prev[r];const ax=d[0]===1000||d[0]===2000||d[0]===2200;pts.unshift(ax?[d[0],d[1]]:[d[0],d[1]]);r=pr}return pts}
let WALK=null;const GH=210;
function walkerMake(){if(WALK||!R3)return WALK;const tx=new THREE.TextureLoader().load('guide-body.webp',()=>dirty=true);tx.minFilter=THREE.LinearFilter;
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tx,transparent:true,alphaTest:.15}));const W=GH*339/560;sp.scale.set(W*K,GH*K,1);sp.center.set(.5,0);
  const sh=new THREE.Mesh(new THREE.CircleGeometry(W*.42*K,24),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.18,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.scale.y=.55;sh.position.y=.04;
  const g=new THREE.Group();g.add(sh,sp);R3.scene.add(g);WALK={g,sp,W,u:1500,v:1880,path:[],t:0,cheer:false};return WALK}
function walkTo(at,cheer){const w=walkerMake();if(!w)return;w.g.visible=true;w.cheer=!!cheer;w.path=gpath([w.u,w.v],at);dirty=true}
function walkerHide(){if(WALK){WALK.g.visible=false;WALK.path=[];dirty=true}}
function walkStep(dt,now){const w=WALK;if(!w||!w.g.visible)return;let moving=false;
  if(w.path.length){const [tu,tv]=w.path[0],du=tu-w.u,dv=tv-w.v,d=Math.hypot(du,dv),st=650*dt;moving=true;
    if(d<=st){w.u=tu;w.v=tv;w.path.shift()}else{w.u+=du/d*st;w.v+=dv/d*st}
    // face the way he walks on screen
    const a=new THREE.Vector3(w.u*K,0,w.v*K).project(R3.camera),b=new THREE.Vector3(tu*K,0,tv*K).project(R3.camera);if(Math.abs(b.x-a.x)>.002)w.sp.scale.x=Math.abs(w.sp.scale.x)*(b.x<a.x?-1:1)}
  const hop=moving?Math.abs(Math.sin(now/110))*14:w.cheer?Math.abs(Math.sin(now/180))*22:Math.sin(now/500)*3+3;
  w.g.position.set(w.u*K,0,w.v*K);w.sp.position.y=hop*K;w.sp.material.rotation=moving?Math.sin(now/110)*.06:0;dirty=true}
let GIDX=-1;
function guideShow(i){GIDX=i;const st=GUIDE[i];const el=$('guide');el.hidden=false;document.body.classList.add('guiding');
  el.innerHTML=`<img class="gface${st.cheer?' cheer':''}" src="guide-face.jpg" alt=""><div class="gbub" role="dialog" aria-live="polite"><div class="gtx">${st.t}</div><div class="gnav"><span class="gcnt">${i+1}/${GUIDE.length}</span>${i>0?'<button type="button" class="sec" data-g="prev">הקודם</button>':''}<button type="button" data-g="next">${i===GUIDE.length-1?'סיום':i===0?'בואו נתחיל':'הבא'}</button>${i<GUIDE.length-1?'<button type="button" class="sec" data-g="skip">דילוג</button>':''}</div></div>`;
  el.style.bottom=(($('dock').offsetHeight||70)+10)+'px';
  if(st.go){closeCardNow();if(panelObj)closePanelUI();if(st.cam){const [t,p]=viewFor(st.cam);flyTo(t,p)}else goRoom(st.go)}if(st.at)walkTo(st.at,st.cheer)}
function guideEnd(){GIDX=-1;walkerHide();if(GDEMO){GDEMO=null;closeCardNow();rebuildAll();goRoom('all')}$('guide').hidden=true;document.body.classList.remove('guiding');try{localStorage.setItem('guide.v1','1')}catch(e){}}
function startGuide(){if(!R3)return;if(WZ)wzPause();if(LAY)exitLay();if(!GDEMO){closeCardNow();if(panelObj)closePanelUI();GDEMO=demoState();rebuildAll()}guideShow(0)}
$('guide').addEventListener('click',e=>{const b=e.target.closest('[data-g]');if(!b)return;const a=b.dataset.g;if(a==='skip')guideEnd();else if(a==='prev')guideShow(Math.max(0,GIDX-1));else if(GIDX>=GUIDE.length-1)guideEnd();else guideShow(GIDX+1)});
/* ---------- "יצירת בית הכספים": a guide that builds an empty house with the user, step by step. Only in an empty house of a new user ---------- */
let WZ=null;const WZK='mh.wz';
// the kinds of expenses the guide shows as elements to choose; f = the rows asked (y = a yearly amount, divided by 12)
const WZG=[{n:'תשלומים על הדירה',e:'🏠',f:[['שכר דירה'],['ארנונה','ששולם החודש (אם החשבון דו־חודשי ולא שולם החודש, משאירים ריק)'],['חשמל','ששולם החודש'],['מים','ששולם החודש'],['גז','ששולם החודש'],['ועד בית']]},
  {n:'רכב ותחבורה',e:'🚗',sp:'car'},{n:'תקשורת',e:'📱',sp:'tel'},
  {n:'צרכנות',e:'🛒',f:[['סופר ומכולת'],['פארם'],['ציוד לבית'],['ביגוד והנעלה']]},{n:'בריאות',e:'🩺',f:[['קופת חולים'],['תרופות'],['רופאים וטיפולים']]},
  {n:'ביטוחים',e:'☂️',f:[['ביטוח חיים'],['ביטוח בריאות'],['ביטוח דירה ומבנה']]},{n:'משכנתא והלוואות',e:'🏦',f:[['משכנתא','ההחזר ששולם החודש'],['הלוואה מהבנק','ההחזר ששולם החודש'],['הלוואה אחרת','למשל מקרן, מהעבודה או ממשפחה']]},{n:'ילדים וחינוך',e:'🧸',f:[['גן או מעון'],['צהרון'],['חוגים'],['בית ספר']]},
  {n:'פנאי ובילויים',e:'🏖️',f:[['מסעדות ובילויים'],['טיולים וחופשות','ששולם החודש']]},
  {n:'מעשרות ותרומות',e:'💝',f:[['מעשרות ותרומות']]},{n:'חיות מחמד',e:'🐶',f:[['אוכל וטיפולים']]}];
const WZCAR=[['ביטוחים','עלות ביטוחים לכל השנה',1],['טסט ואגרה','עלות טסט לרכב + האגרה (לשנה)',1],['דלק','הוצאות דלק החודש'],['מוסך','הוצאות על טיפולים במוסך החודש'],['חניונים','הוצאות על חניונים בתשלום החודש'],['כביש 6','הוצאות על כביש 6 החודש']];
const wzStore=()=>{let o=null;try{o=JSON.parse(localStorage.getItem(WZK)||'null');if(!(o&&user&&o.who===user.uid))o=null}catch(_){o=null}
  const c=PREFS.wzAt;if(c&&c.s&&(!o||(c.at||0)>(o.at||0)))o=c;
  {const F=flowData();if(o&&/^(hi|inc)$/.test(o.s)&&F&&F.income.some(i=>i.wz))o=null}
  // a house that the guide already filled on another device, before the place was kept: go on after what is there
  if(!o){const F=flowData();if(F&&F.income.some(i=>i.wz)){const ix=F.income.length-1;o={s:F.cats.some(c=>c.wz||c.man)?'cats':'inq',ix,ci:0}}}
  return o};
const wzSave=()=>{try{if(WZ&&!WZ.mon&&user&&!/^(busy|reset)$/.test(WZ.s)){const o={who:user.uid,s:WZ.s,ix:WZ.ix,ci:WZ.ci,at:Date.now()};localStorage.setItem(WZK,JSON.stringify(o));
  const c=PREFS.wzAt;if(!c||c.s!==o.s||c.ix!==o.ix){PREFS.wzAt={s:o.s,ix:o.ix,ci:o.ci,at:o.at};saveMeta()}}}catch(_){}};
const wzOn=()=>MODE==='live'&&!!user&&(bareHouse()||(newBare()&&!PREFS.noWz))&&!PREFS.wizDone&&!!D.cur&&canEdit();
function wzBtnUpd(){const b=$('wzBtn');if(!b)return;const on=wzOn()&&!WZ&&GIDX<0&&!LAY;b.hidden=!on;if(on)b.innerHTML=wzStore()?'🏗️ המשך יצירת בית הכספים':'🏗️ יצירת בית הכספים'}
const wzN=v=>{const n=num(String(v||'').replace(/[₪,\s]/g,''));return n==null||n<0?0:Math.round(n)};
// the income sources of the guide make three rows of payments: income tax, national insurance, and the deposits for the long term (these go on to the locked room)
function wzSync(F){const src=F.income.filter(x=>x.wz),nm=(x,t,f)=>src.filter(i=>i.wz[f]>0).length>1?t+' - '+x.name:t;
  const put=(tag,name,rows)=>{let c=F.cats.find(c=>c.wz===tag);if(!c){c={name,man:true,wz:tag,subs:[]};F.cats.unshift(c)}const r=rows.filter(x=>x[1]>0);c.subs=(r.length?r:[[name,0]]).map(([n,v])=>({name:n,avg:v,m:{},man:true}))};
  put('lock','הפקדות לחיסכון ארוך טווח',src.flatMap(x=>[[nm(x,'הפקדה לפנסיה','pen'),x.wz.pen||0],[nm(x,'הפקדה לקרן השתלמות','hish'),x.wz.hish||0]]));
  put('ni','ביטוח לאומי',src.map(x=>[nm(x,'ביטוח לאומי ומס בריאות','ni'),x.wz.ni||0]));
  put('tax','מיסים למדינה',src.map(x=>[nm(x,'מס הכנסה','tax'),x.wz.tax||0]))}
function wzCat(F,n){return F.cats.find(c=>key(c.name)===key(n))}
// the shopping and the clothing of the guide are now one category: consumption
function wzMerge(F){let rn=false;{const o=wzCat(F,'הלוואות');if(o&&!wzCat(F,'משכנתא והלוואות')){o.name='משכנתא והלוואות';rn=true}}const t=['קניות','ביגוד והנעלה'].map(n=>wzCat(F,n)).filter(Boolean);if(!t.length)return rn;let c=wzCat(F,'צרכנות');if(!c){c={name:'צרכנות',man:true,subs:[]};F.cats.splice(F.cats.indexOf(t[0]),0,c)}
  for(const o of t){for(const x of o.subs){const y=c.subs.find(y=>key(y.name)===key(x.name));if(y){y.m=Object.assign({},x.m||{},y.m||{});if(y.avg==null&&x.avg!=null)y.avg=x.avg}else c.subs.push(x)}F.cats.splice(F.cats.indexOf(o),1)}
  const f=['סופר ומכולת','פארם','ציוד לבית','ביגוד והנעלה'];c.subs.sort((a,b)=>(f.indexOf(a.name)+1||99)-(f.indexOf(b.name)+1||99));return true}
// what was paid this month is kept for this month; the house shows the average of the months. A yearly cost (asAvg) is kept as a monthly average
const CURM=()=>{const d=new Date();return d.getFullYear()*12+d.getMonth()};
function wzPut(F,n,pairs){let c=wzCat(F,n);if(!c){c={name:n,man:true,subs:[]};F.cats.push(c)}const q=CURM();
  for(const [sn,v,asAvg] of pairs){const i=c.subs.findIndex(x=>key(x.name)===key(sn));let x=i>=0?c.subs[i]:null;
    if(v>0){if(!x){x={name:sn,m:{},man:true};c.subs.push(x)}x.m=x.m||{};if(asAvg){x.avg=v}else{x.m[q]=v;delete x.avg;if(x.u)delete x.u[q]}}
    else if(x){if(x.m)delete x.m[q];if(asAvg)delete x.avg;if(!Object.keys(x.m||{}).length&&(x.avg==null||x.avg===''))c.subs.splice(i,1)}}
  if(!c.subs.length)F.cats.splice(F.cats.indexOf(c),1)}
const wzSv=(F,n,sn)=>{const c=wzCat(F,n),x=c&&c.subs.find(x=>key(x.name)===key(sn));if(!x)return 0;const q=CURM();return x.m&&x.m[q]!=null&&x.m[q]!==''?+x.m[q]:WZ&&WZ.mon?0:x.avg!=null&&x.avg!==''?+x.avg:0};
// the drawers of the funds in a house made by the guide: one drawer per job, named alike with the name of the job when there are more than one.
// Each month the deposits of the payslip are added to the drawer: an estimate, until the user writes the real balance
const WZF2=[['pen','קופות פנסיה','פנסיה'],['hish','קופות השתלמות','קרן השתלמות']];
function wzDrawers(){const F=flowData();if(GDEMO||MODE!=='live'||!F||!bareHouse()||!STATE.months.length)return;const E=PREFS.est=Array.isArray(PREFS.est)?PREFS.est:[];let meta=false;const ch=new Set();
  const cur=D&&D.cur?seqOf(D.cur.month):null,tail=l=>{const i=String(l).indexOf('\n');return i<0?'':String(l).slice(i)};
  const rowOf=(b,cat,loc)=>{const h=b.holdings.find(h=>h.cat===cat);return h&&h.rows.find(r=>first(r.loc)===loc)};
  // each job has a fixed id, so a drawer follows its job also when the job is renamed
  let fl=false;for(const x of F.income)if(x.wz&&!x.wz.id){x.wz.id=Math.random().toString(36).slice(2,9);fl=true}if(fl)saveFlow();
  for(const e of E)if(!e.id){const x=F.income.find(x=>x.wz&&x.name===e.inc);if(x){e.id=x.wz.id;meta=true}}
  // a drawer whose job was renamed before the ids: it goes back to its job, and a drawer made by mistake for the new name is removed
  for(const e of E.filter(e=>!e.id)){const ix=x=>{const o=E.find(o=>o!==e&&o.f===e.f&&o.id===x.wz.id);return o?E.indexOf(o):1e9};const x=F.income.filter(x=>x.wz&&x.wz[e.f]>0&&ix(x)>E.indexOf(e)).sort((a,b)=>ix(b)-ix(a))[0];if(!x)continue;
    const dup=E.find(o=>o!==e&&o.f===e.f&&o.id===x.wz.id);if(dup){for(const b of STATE.months){const h=b.holdings.find(h=>h.cat===dup.cat);const i=h?h.rows.findIndex(r=>first(r.loc)===dup.loc):-1;if(i>=0){h.rows.splice(i,1);ch.add(b)}}E.splice(E.indexOf(dup),1)}
    e.id=x.wz.id;meta=true}
  for(const [f,cat,lb] of WZF2){const src=F.income.filter(x=>x.wz&&x.wz[f]>0),many=src.length>1;
    for(const x of src){const want=lb+' - '+x.name;void many;let e=E.find(e=>e.f===f&&e.id===x.wz.id);if(e&&e.inc!==x.name){e.inc=x.name;meta=true}
      if(!e){const B0=STATE.months[viewIdx]||STATE.months[STATE.months.length-1],old=[want,lb,lb+' - '+x.name].find(l=>rowOf(B0,cat,l)&&!E.some(o=>o.cat===cat&&o.loc===l));
        e={f,id:x.wz.id,inc:x.name,cat,loc:old||want,s:seqOf(B0.month)??cur,w:{}};E.push(e);meta=true}
      if(e.loc!==want){for(const b of STATE.months){const r=rowOf(b,cat,e.loc);if(r){r.loc=want+tail(r.loc);ch.add(b)}}e.loc=want;meta=true}
      const dep=+x.wz[f]||0;
      for(const b of STATE.months){const sq=seqOf(b.month);if(sq==null||sq<e.s||e.man)continue;const val=dep*(sq-e.s+1);let r=rowOf(b,cat,e.loc);
        if(!r){let h=b.holdings.find(h=>h.cat===cat);if(!h){h={cat,kidFund:false,rows:[]};b.holdings.push(h)}r={loc:e.loc,amt:val};h.rows.push(r);ch.add(b)}
        else{const prev=e.w[b.id];if((prev!=null&&r.amt!==prev)||(prev==null&&r.amt&&r.amt!==val&&!Object.values(e.w).includes(r.amt))){e.man=1;meta=true;break}if(r.amt!==val){r.amt=val;ch.add(b)}}
        if(e.w[b.id]!==val){e.w[b.id]=val;meta=true}}}}
  for(const b of ch)queueSave(b.id,monthDoc(b));if(meta)saveMeta()}
const wzEst=(o,d)=>{const E=PREFS&&Array.isArray(PREFS.est)?PREFS.est:[];return !!(o&&o.cat&&d&&d.ref&&E.some(e=>!e.man&&e.cat===o.cat.cat&&e.loc===first(d.ref.loc)))};
function wzHold(name,loc){const b=B();if(!b)return;let c=b.holdings.find(h=>!isLiq(h)&&h.cat===name);if(!c){c={cat:name,kidFund:false,rows:[]};b.holdings.push(c)}if(!c.rows.some(r=>r.loc===loc))c.rows.push({loc,amt:0})}
// the step before each step, when the guide was opened again in the middle and has no steps of its own yet
const WZSKIP=s=>/^(hi|inc|name|how|amt|inq|more\w*)$/.test(s)?'a1':/^(a1|a1b|a1c|a2|upq|upy|upd)$/.test(s)?'cats':/^(cats|cf|carN|car|tel1|tel2|tel|catx)$/.test(s)?'left':/^(left|lk\w*|kd\w*|lq\w*|sm\d+)$/.test(s)?'end':s==='mhi'?'minc':s==='minc'?'cats':null;
const WZPREV={lk1:'left',lk2:'lk1',lk3:'lk2',lkg:'lk3',lkh:'lkg',lko:'lkh',lked:'lkg',kd1:'lko',kd2:'kd1',kdq:'kd2',kdn:'kdq',kdc:'kdn',kdx:'kdc',lq1:'kdq',lq2:'lq1',lq3:'lq2',lq4:'lq3',lq5:'lq4',lqb:'lq5',lqb2:'lqb',lqo:'lqb',lqp:'lqo',lqp2:'lqp',lqe:'lqb',lqpe:'lqp',sm1:'lqp',sm2:'sm1',sm3:'sm2',sm4:'sm3',sm5:'sm4',sm6:'sm5',sm7:'sm6',sm8:'sm7',sm9:'sm8',sm10:'sm9',end:'sm10',inc:'hi',name:'inc',how:'name',amt:'how',inq:'amt',more:'inq',more2:'more',more3:'more2',more3b:'more3',more3c:'more3b',more3s1:'more3c',more3s2:'more3s1',more4:'more3s2',a1:'more4',a1b:'a1',a1c:'a1b',a2:'a1c',upq:'a2',upy:'upq',upd:'a2',cats:'a2',cf:'cats',carN:'cats',car:'carN',tel1:'cats',tel2:'tel1',tel:'tel1',catx:'cats',left:'cats',minc:'mhi',mend:'cats'};
// big arrows of the guide that point at rooms of the house
let WZARR=[],WZARRP=null;function wzArrows(P){for(const el of WZARR){const i=LABELS.findIndex(L=>L.el===el);if(i>=0)LABELS.splice(i,1);el.remove()}WZARRP=P||null;WZARR=(P||[]).map(([u,v])=>label('<svg width="64" height="86" viewBox="0 0 64 86" aria-hidden="true"><path d="M20 2h24v44h18L32 84 2 46h18z" fill="#f08a24" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg>','wzarrow',u,v,260))}
function wzBub(html,cheer){const el=$('guide');el.hidden=false;document.body.classList.add('guiding');
  el.innerHTML=`<img class="gface${cheer?' cheer':''}" src="guide-face.jpg" alt=""><div class="gbub wzb" role="dialog" aria-live="polite"><button type="button" class="wzx" data-wz="pause" aria-label="הפסקה">✕</button><div class="wzbf">${WZ&&((WZ.h&&WZ.h.length)||WZPREV[WZ.s])?'<button type="button" class="wzback" data-wz="back">→ חזרה שלב אחד</button>':''}${WZ&&WZ.f&&WZ.f.length?'<button type="button" class="wzback" data-wz="fwd">המשך שלב ←</button>':WZ&&WZSKIP(WZ.s)?'<button type="button" class="wzback" data-wz="skip">דלג ←</button>':''}</div><div class="gtx">${html}</div></div>`;
  el.style.bottom=(($('dock').offsetHeight||70)+10)+'px';const i=el.querySelector('input:not([type=file])');if(i)setTimeout(()=>i.focus(),60)}
const wzErr=t=>{const p=$('guide').querySelector('.wzerr');if(p){p.textContent=t;p.hidden=false}};
function wzStart(){if(!wzOn())return;if(LAY)exitLay();closeCardNow();if(panelObj)closePanelUI();closeAddUI();
  // a house of a user that was made before the guide existed: the guide starts from an empty house, only if the user agrees
  if(!bareHouse()){WZ={s:'reset',ix:-1,ci:0};wzBtnUpd();goRoom('all');walkTo([1500,1880]);wzBub('🏗️ כדי לבנות את בית הכספים צעד אחר צעד, מתחילים <b>מבית ריק</b>.<br>⚠️ כל הרהיטים, המגירות, הסכומים, ההכנסות וההוצאות שכבר יש בבית הזה <b>יימחקו</b>.<br>להמשיך?<div class="wzb2"><button type="button" data-wz="reset">כן, להתחיל מבית ריק</button><button type="button" class="sec" data-wz="keep">לא, להשאיר את הבית</button></div>');return}const o=wzStore();WZ={s:'hi',ix:-1,ci:0};
  if(o){WZ.ix=o.ix??-1;WZ.ci=o.ci||0;WZ.s=o.s==='up'?'upd':o.s==='amt'?'how':o.s==='lked'?'lkg':/^kd[ncx]$/.test(o.s)?'kdq':o.s==='lqe'?'lqb':o.s==='lqpe'?'lqp':/^(cat|catx|cf|car|carN|tel\d?)$/.test(o.s)?'cats':o.s||'hi';const F=flowData();if(/^(name|how)$/.test(WZ.s)&&!(F&&F.income[WZ.ix]))WZ.s='inc'}
  wzBtnUpd();wzGo(WZ.s)}
function wzPause(){wzArrows(null);WZ=null;$('guide').hidden=true;document.body.classList.remove('guiding');walkerHide();wzBtnUpd()}
const wzHint=()=>WZ&&WZ.gross?'המיסים, הפנסיה וקרן ההשתלמות יורדים מסכום הברוטו, ומה שנשאר הוא מה שנכנס לבנק.':'המיסים, הפנסיה וקרן ההשתלמות הם בנוסף לסכום שנכנס לבנק.';
function wzRow(lbl,name,v,hint){return `<label class="wzr"><span>${lbl}${hint?`<small>${hint}</small>`:''}</span><input class="wzin" name="${name}" inputmode="decimal" value="${v?esc(String(v)):''}" placeholder="0"></label>`}
function wzGo(s,extra){if(!WZ)return;wzArrows(null);
  // the steps on the way, for the button that goes one step back
  WZ.h=WZ.h||[];WZ.f=WZ.f||[];if(!WZ.back&&!WZ.fwd)WZ.f=[];WZ.fwd=false;if(!WZ.back&&WZ.s&&WZ.s!==s&&!/^(busy|reset|done)$/.test(WZ.s)){WZ.h.push(WZ.s);if(WZ.h.length>40)WZ.h.shift()}WZ.back=false;WZ.s=s;wzSave();const F=ensureFlow(),x=F.income[WZ.ix],n=F.income.filter(i=>i.wz).length,B2='<p class="wzerr" hidden></p>';
  const go=(r,at,ch)=>{goRoom(r);if(at)walkTo(at,ch)};
  if(WZ.mon){const q=CURM(),ML=HM[q%12]+' '+Math.floor(q/12);
    if(s==='mhi'){go('all',[1500,1880],true);wzBub(`🗓️ <b>תכנון חודש ${ML}</b><br>נעבור על מה שנכנס ומה ששולם בפועל החודש. הסכומים יתווספו לחודשים הקודמים, והבית יציג את הממוצע של כולם.<div class="wzb2"><button type="button" data-wz="go:minc">💰 קודם ההכנסות</button><button type="button" class="sec" data-wz="go:cats">🧾 ישר להוצאות</button></div>`,true);return}
    if(s==='minc'){go('income',[1220,4300]);if(!F.income.length){wzGo('cats');return}
      wzBub(`💰 <b>כמה נכנס בפועל ב${ML}?</b> (נטו, מה שנכנס לבנק. שדה ריק = לא נכנס)<div class="wzf">${F.income.map((x,i)=>wzRow(esc(x.name),'i'+i,x.m&&x.m[q]!=null&&x.m[q]!==''?+x.m[q]:'',x.exp?'בדרך כלל '+fmt(+x.exp):'')).join('')}</div>${B2}<div class="wzb2"><button type="button" data-wz="minc">שמירה והמשך להוצאות</button><button type="button" class="sec" data-wz="go:mhi">חזרה</button></div>`);return}
    if(s.startsWith('mcat:')){const c=F.cats[+s.slice(5)];if(!c){wzGo('cats');return}go('expense',[1300,2120]);
      wzBub(`🧾 <b>${esc(c.name)}</b>: כמה שולם בפועל ב${ML}? (שדה ריק = לא היה תשלום)<div class="wzf">${c.subs.map((x,k)=>wzRow(esc(x.name),'r'+k,wzSv(F,c.name,x.name)||'','')).join('')}</div>${B2}<div class="wzb2"><button type="button" data-wz="mcf:${s.slice(5)}">שמירה</button><button type="button" class="sec" data-wz="go:cats">חזרה</button></div>`);return}
    if(s==='mend'){go('flow',[1700,2110],true);wzBub(`✅ <b>התכנון של ${ML} נשמר.</b><br>הסכומים נוספו לחודשים הקודמים. אפשר לחזור לתכנון בכל רגע מ"עוד פעולות".<div class="wzb2"><button type="button" data-wz="mclose">סגירה</button></div>`,true);return}}
  if(s==='hi'){go('all',[1500,1880],true);wzBub('<b>ברוכים הבאים לבית החדש שלכם!</b> 🏡<br>בואו נתחיל לעשות סדר צעד אחר צעד.<div class="wzb2"><button type="button" data-wz="go:inc">בואו נתחיל</button></div>',true);return}
  if(s==='inc'){go('income',[1220,4300]);wzBub(`💰 זוהי <b>חצר מקורות ההכנסה</b>.<br>כל מקור הכנסה יהיה כאן <b>עץ מטבעות</b>.<br>מקור הכנסה הוא <b>הכנסה חודשית קבועה</b> ולא חד פעמית.<br>זה יכול להיות הכנסה מעבודה, השכרת דירה, הכנסה מקורסים וירטואליים ועוד.<br>בואו נגדיר את כלל מקורות ההכנסה.<button type="button" class="wzbig" data-wz="newinc">🌳 ${n?'צור מקור הכנסה נוסף':'צור מקור הכנסה ראשון'}</button>`);return}
  if(s==='name'){go('income',[1220,4300]);wzBub(`🌱 נוצר עץ כספים חדש!<br>איך נקרא למקור ההכנסה הזה?<input class="wzin" id="wzName" maxlength="40" placeholder="הזנת שם מקור ההכנסה (למשל: משכורת, דירה מושכרת)" value="${x&&!/^מקור הכנסה \d+$/.test(x.name)?esc(x.name):''}">${B2}<div class="wzb2"><button type="button" data-wz="name">אישור</button></div>`);return}
  if(s==='how'){go('income',[1220,4300]);wzBub(`💵 <b>${esc(x?x.name:'')}</b>: איך נזין את גובה ההכנסה?<div class="wzch"><button type="button" class="wzbig" data-wz="go:amt">✍️ הזנה ידנית של הסכום</button><label class="wzbig alt"><input type="file" accept="image/*,application/pdf" data-wzf hidden>📄 ייבוא תלוש משכורת<small>קובץ, מסמך או תמונה. הבינה המלאכותית תקרא אותו ותציב את הנתונים</small></label></div>${B2}`);return}
  if(s==='busy'){wzBub('⏳ קורא את התלוש… זה לוקח כמה שניות.');return}
  if(s==='amt'){const p=extra||(x&&x.wz&&x.wz.net?{net:WZ.gross&&x.wz.gross?x.wz.gross:x.wz.net,tax:x.wz.tax,ni:x.wz.ni,pen:x.wz.pen,hish:x.wz.hish}:{});go('income',[1220,4300]);
    wzBub(`${p.from?'✓ קראתי את התלוש. כדאי לבדוק שהסכומים נכונים:':`✍️ <b>${esc(x?x.name:'')}</b>: כמה נכנס כל חודש?`}${p.from&&!p.tax&&!p.ni?'<br><small class="muted">מס הכנסה וביטוח לאומי לא נקראו מהתלוש. אפשר להשלים אותם כאן.</small>':''}
      ${p.from?'':`<div class="wzseg" role="radiogroup"><label><input type="radio" name="kind" value="net"${WZ.gross?'':' checked'}>נטו לבנק</label><label><input type="radio" name="kind" value="gross"${WZ.gross?' checked':''}>ברוטו</label></div><p class="wzhint muted">${wzHint()}</p>`}<div class="wzf">${wzRow(WZ.gross&&!p.from?'💵 סכום ברוטו':'💵 נכנס לחשבון (נטו)','net',p.net,WZ.gross&&!p.from?'לפני כל הניכויים':'הסכום שמגיע לבנק')}${wzRow('🏛️ מס הכנסה','tax',p.tax,'לא חובה')}${wzRow('🛡️ ביטוח לאומי ומס בריאות','ni',p.ni,'לא חובה')}${wzRow('🐷 הפקדה לפנסיה','pen',p.pen,'עובד ומעסיק יחד, לא חובה')}${wzRow('📚 הפקדה לקרן השתלמות','hish',p.hish,'לא חובה')}</div>${B2}
      <div class="wzb2"><button type="button" data-wz="amt">שמירה</button><button type="button" class="sec" data-wz="go:how">חזרה</button></div>`);return}
  if(s==='more'){go('income',[1220,4300],true);wzBub(`🎉 <b>חצר מקורות ההכנסה מוכנה!</b><br>אז מה יש לנו כאן?<br><b>עצי מקורות הכנסה</b> מהם נופלות המטבעות ישר ל<b>"בריכת ההכנסות"</b> המרכזית.<div class="wzb2"><button type="button" data-wz="go:more2">הבא</button></div>`,true);return}
  if(s==='more2'){go('flow',[1700,2110]);wzBub(`מבריכת ההכנסות, המטבעות עוברות במסלול ישר ל<b>מאזניים</b> הממוקמים בקצה השני של <b>חדר ההוצאות</b>. החדר בו <b>"נעלם"</b> לנו הכסף עבור כלל התשלומים השוטפים (צרכנות, משכנתא, חשמל, מים, חינוך ועוד).<div class="wzb2"><button type="button" data-wz="go:more3">הבא</button></div>`);return}
  if(s==='more3'){go('expense',[1300,2120]);const pen=F.income.some(i=>i.wz&&(i.wz.pen||i.wz.hish));wzBub(`ניתן לראות כבר עכשיו כי חלק מהמטבעות הולכות עבור תשלומי <b>מיסים</b> ו<b>ביטוח לאומי</b> בחדר ההוצאות, ${pen?'חלק מהמטבעות הולכות ל<b>חדר הכספים הנעולים</b>, ':''}וחלק מהמטבעות נשארות ב<b>מאזניים</b>.<div class="wzb2"><button type="button" data-wz="go:more3b">הבא</button></div>`);return}
  if(s==='more3s1'){go('flow',[1700,2110]);wzBub(`⚖️ בקצה חדר ההוצאות עומדים <b>המאזניים</b>. הם משווים בין מה שנכנס לבין מה שיוצא:<br>• בכף האדומה: <b>כל ההוצאות</b> של החודש.<br>• בכף הכחולה: <b>מה שנשאר</b> אחרי ההוצאות.<br>• הכף הכבדה יותר יורדת: אם ההוצאות גדולות ממה שנשאר, המאזניים נוטים לצד ההוצאות.<div class="wzb2"><button type="button" data-wz="go:more3s2">הבא</button></div>`);return}
  if(s==='more3s2'){go('flow',[1700,2110],true);wzBub(`😌 <b>אבל אל דאגה..</b><br>• אם נשארו בכף הכחולה מטבעות, אפילו מעט, זה נקרא <b>"מאזן חיובי"</b> והכל בסדר.<br>• רק אם לא נשארו בכף הכחולה מטבעות כלל, זה אומר שסך ההוצאות גדול מסך ההכנסות, ונקרא <b>"מאזן שלילי"</b>. במצב כזה צריך לעשות <b>חישוב מסלול מחדש</b>.<br>• מתחת למאזניים יש <b>שלט</b> עם החשבון המלא: נכנס, תשלומים, הפקדות ומה נשאר.<div class="wzb2"><button type="button" data-wz="go:more4">הבא</button></div>`,true);return}
  if(s==='more3b'){go('flow',[1700,2110]);wzBub(`🤔 <b>מה הרעיון שעומד מאחורי החלוקה הזו?</b><br>למה חלק מההפחתות בתלוש המשכורת <b>"נעלם"</b> בחדר ההוצאות, וחלק מההפחתות בתלוש הולכות ל<b>חדר הכספים הנעולים</b>?<div class="wzb2"><button type="button" data-wz="go:more3c">הבא</button></div>`);return}
  if(s==='more3c'){go('flow',[1700,2110],true);wzBub(`💡 <b>ההסתכלות היא פשוטה:</b><br>🧾 <b>מיסים וביטוח לאומי</b> הם תשלומים כמו כל תשלום אחר.<br>🔒 <b>פנסיה, השתלמות וגמל</b> הם כספי חסכונות עבורנו, שישמשו אותנו בהמשך החיים. לכן הם "נעולים" כרגע משימוש.<br>💧 <b>כל שאר הכספים</b> הם כספים שיושבים לנו בעו"ש ומוגדרים כספים נזילים לשימוש מיידי.<div class="wzb2"><button type="button" data-wz="go:more3s1">הבא</button></div>`,true);return}
  if(s==='inq'){go('income',[1220,4300],true);wzBub(`🎉 העץ של <b>${esc(x?x.name:'')}</b> מוכן!<br><br><b>האם יש מקור הכנסה נוסף?</b><div class="wzb2"><button type="button" data-wz="go:inc">כן</button><button type="button" class="sec" data-wz="go:more">לא</button></div>`,true);return}
  if(s==='more4'){go('flow',[1700,2110],true);wzBub(`מהמאזניים המטבעות ממשיכות לחדרים בהתאם לבחירה שלנו:<br>ניתן לווסת את הכספים ל<b>חדר הכספים הנזילים</b> לשימוש מיידי, וניתן לווסת אותם ל<b>חדר הכספים הנעולים</b> להשקעה ארוכת טווח.<div class="wzb2"><button type="button" data-wz="go:a1">הבא</button></div>`,true);return}
  if(s==='a1'){go('flow',[1700,2110],true);wzBub('✅ <b>שלב א\' בוצע בהצלחה.</b> עכשיו אנחנו יודעים כמה כסף נכנס לקופה.<br>אבל האם אנחנו יודעים כמה כסף <b>"נעלם"</b> לנו בדרך...?<div class="wzb2"><button type="button" data-wz="go:a1b">הבא</button></div>',true);return}
  if(s==='a1b'){go('expense',[1300,2120]);wzBub('🤯 כמה הוצאות שוטפות היו לכם על הדירה (חשמל, מים, ארנונה וכד\')..?<br>כמה הוצאתם החודש על הרכב?<br>כמה הוצאות היו לכם על קניות בסופר? על חבילות הסלולר? מעונות וחוגים לילדים? ביטוחי חיים? ועוד ועוד ועוד....<br><br>הלכתם לאיבוד אה..? אז <b>בואו נעשה סדר בדברים</b> 💪<div class="wzb2"><button type="button" data-wz="go:a1c">הבא</button></div>');return}
  if(s==='a1c'){go('expense',[1300,2120],true);wzBub('🧾 <b>חדר ההוצאות מובנה באופן הבא:</b><br>יש מספר <b>קטגוריות</b> של סוגי הוצאות שונות.<br>עבור כל סוג הוצאה יש <b>פריט</b> הממוקם בחדר ההוצאות.<br>כאשר פותחים את הפריט (כלומר את הקטגוריה של הוצאה מסוימת), נוכל לראות את <b>פירוט ההוצאות</b> תחת אותה קטגוריה.<br><br>למשל:<br>🚗 קטגוריה: <b>רכב</b><br>📋 פירוט הוצאות: דלק, ביטוחים, חניונים, קנסות<div class="wzb2"><button type="button" data-wz="go:a2">הבא</button></div>',true);return}
  if(s==='a2'){go('expense',[1300,2120]);wzBub('🧾 בואו נתחיל להגדיר את <b>ההוצאות</b>.<div class="wzb2"><button type="button" data-wz="go:upq">הבא</button></div>');return}
  if(s==='upq'){go('expense',[1300,2120]);wzBub('💳 האם אתם מעוניינים להעלות לי לפה את <b>פירוט הוצאות האשראי</b> שלכם? אל דאגה, אני כבר אסתדר איתו...<div class="wzb2"><button type="button" data-wz="go:upy">כן</button><button type="button" class="sec" data-wz="cat0">לא</button></div>');return}
  if(s==='upy'){go('expense',[1300,2120]);wzBub('📤 מעולה! אפשר להעלות קובץ אקסל או CSV מאתר חברת האשראי או הבנק, או PDF ותמונה. אפשר גם כמה קבצים יחד.<button type="button" class="wzbig" data-wz="up">📤 ייבוא קובץ</button><div class="wzb2"><button type="button" class="sec" data-wz="cat0">בעצם לא, נגדיר ידנית</button></div>');return}
  if(s==='upd'){go('expense',[1300,2120]);wzBub('👍 ההוצאות מהקובץ נכנסו לחדר ההוצאות. רוצים להוסיף עוד קטגוריות ידנית?<div class="wzb2"><button type="button" data-wz="go:left">לא, להמשיך</button><button type="button" class="sec" data-wz="cat0">כן, להוסיף ידנית</button><button type="button" class="sec" data-wz="up">להעלות עוד קובץ</button></div>');return}
  if(s==='cats'){if(!WZ.mon&&wzMerge(F)){saveFlow();rebuildAll()}go('expense',[1300,2120]);const tot=n=>{const c=wzCat(F,n);return c?sum(c.subs.map(x=>wzSv(F,n,x.name))):0};
    wzBub(`${extra==='first'?'בסדר גמור, אז בואו נתחיל להגדיר את קטגוריות ההוצאות. ':''}🧾 בחרו סוג הוצאה כדי להזין אותו. אפשר לחזור לכל אחד ולשנות:<div class="wzgrid">${(WZ.mon&&!bareHouse()?[]:WZG).map((g,i)=>{const t=tot(g.n);return `<button type="button" class="wzg${t?' on':''}" data-wz="pick:${i}"><i>${g.e}</i><b>${esc(g.n)}</b>${t?`<small>✓ ${esc(fmt(t))}</small>`:''}</button>`}).join('')}${WZ.mon?F.cats.map((c,ci)=>[c,ci]).filter(([c])=>!WZG.some(g=>key(g.n)===key(c.name))&&!c.wz&&!/להתעלם/.test(c.name)&&c.subs.length).map(([c,ci])=>{const t=tot(c.name),[,e]=ficon(c.name);return `<button type="button" class="wzg${t?' on':''}" data-wz="go:mcat:${ci}"><i>${e}</i><b>${esc(c.name)}</b>${t?`<small>✓ ${esc(fmt(t))}</small>`:''}</button>`}).join(''):''}<button type="button" class="wzg" data-wz="go:catx"><i>➕</i><b>הוצאה אחרת</b></button></div><div class="wzb2"><button type="button" data-wz="${WZ.mon?'go:mend':'go:left'}">סיימנו עם ההוצאות</button></div>`);return}
  if(s==='cf'){const g=WZG[WZ.gi];go('expense',[1300,2120]);
    wzBub(`${g.e} <b>${esc(g.n)}</b>: כמה שילמתם בפועל החודש? (שדה ריק = לא היה תשלום כזה)<br><small class="muted">הבית יציג את הממוצע של כל החודשים שנרשמו</small><div class="wzf">${g.f.map(([sn,h],k)=>wzRow(esc(sn),'r'+k,wzSv(F,g.n,sn),h||'ששולם החודש')).join('')}</div>${B2}<div class="wzb2"><button type="button" data-wz="cf">שמירה</button><button type="button" class="sec" data-wz="go:cats">חזרה</button></div>`);return}
  if(s==='carN'){go('expense',[1300,2120]);wzBub(`🚗 <b>רכב ותחבורה</b><br>כמה רכבים בבעלותכם?<div class="wzb2">${[1,2,3,4].map(k=>`<button type="button" class="${k===1?'':'sec'}" data-wz="cars:${k}">${k}</button>`).join('')}<button type="button" class="sec" data-wz="cars:0">אין לנו רכב</button></div><div class="wzb2"><button type="button" class="sec" data-wz="go:cats">חזרה</button></div>`);return}
  if(s==='car'){const k=WZ.car,sx=WZ.cars>1?' - רכב '+(k+1):'',N='רכב ותחבורה',rep0=wzSv(F,N,'דוחות'+sx);go('expense',[1300,2120]);
    wzBub(`🚗 <b>${WZ.cars>1?'רכב '+(k+1)+' מתוך '+WZ.cars:'הרכב שלכם'}</b><div class="wzf">${WZCAR.map(([sn,lb,y],q)=>wzRow(lb,'c'+q,y?wzSv(F,N,sn+sx)*12:wzSv(F,N,sn+sx),y?'הסכום השנתי, יחולק ל־12 חודשים':'')).join('')}</div>
      <div class="wzr"><span>👮 האם קיבלתי דו"ח החודש?</span></div><div class="wzseg"><label><input type="radio" name="rep" value="0"${rep0?'':' checked'}>לא</label><label><input type="radio" name="rep" value="1"${rep0?' checked':''}>כן</label></div><div class="wzrep"${rep0?'':' hidden'}>${wzRow('סכום הדו"ח','rp',rep0,'')}</div>${B2}
      <div class="wzb2"><button type="button" data-wz="car">${k+1<WZ.cars?'לרכב הבא':'שמירה'}</button><button type="button" class="sec" data-wz="go:carN">חזרה</button></div>`);return}
  if(s==='tel1'){go('expense',[1300,2120]);wzBub('📱 <b>תקשורת</b><br>האם רכשתם בשנה האחרונה מכשירי סלולר?<div class="wzb2"><button type="button" data-wz="go:tel2">כן</button><button type="button" class="sec" data-wz="tel0">לא</button><button type="button" class="sec" data-wz="go:cats">חזרה</button></div>');return}
  if(s==='tel2'){go('expense',[1300,2120]);wzBub(`📱 כמה עלו כל המכשירים יחד?<div class="wzf">${wzRow('מכשירי סלולר','dev',wzSv(F,'תקשורת','מכשירי סלולר (ממוצע חודשי)')*12,'הסכום יחולק ל־12 ויתווסף לממוצע החודשי')}</div>${B2}<div class="wzb2"><button type="button" data-wz="dev">הבא</button><button type="button" class="sec" data-wz="go:tel1">חזרה</button></div>`);return}
  if(s==='tel'){go('expense',[1300,2120]);const T=[['סלולר','עלות חודשית עבור חבילת הסלולר'],['אינטרנט','עלות חודשית עבור חבילת האינטרנט'],['טלוויזיה','עלות חודשית עבור חבילת טלוויזיה']];
    wzBub(`📱 <b>תקשורת</b><div class="wzf">${T.map(([sn,lb],q)=>wzRow(lb,'t'+q,wzSv(F,'תקשורת',sn),'')).join('')}</div>${B2}<div class="wzb2"><button type="button" data-wz="tel">שמירה</button><button type="button" class="sec" data-wz="go:tel1">חזרה</button></div>`);return}
  if(s==='catx'){go('expense',[1300,2120]);wzBub(`➕ איזו הוצאה עוד לא הזכרנו?<input class="wzin" id="wzCn" maxlength="40" placeholder="שם ההוצאה"><input class="wzin" id="wzAmt" inputmode="decimal" placeholder="סכום בחודש">${B2}<div class="wzb2"><button type="button" data-wz="catx">הוספה</button><button type="button" class="sec" data-wz="go:cats">חזרה</button></div>`);return}
  if(s==='left'){go('flow',[1700,2110]);const V=computeFlow(),free=V?Math.round(V.left-V.depT):0;WZ.free=free;
    if(free<=0){wzBub(`🤔 לפי מה שהזנו, אחרי כל ההוצאות <b>לא נשאר כסף</b> בסוף החודש (${esc(sgn(free))}). כדאי לבדוק את ההוצאות הגדולות. אפשר לשנות כל סכום בלחיצה על החפץ שלו.<div class="wzb2"><button type="button" data-wz="go:lk2">הבא</button></div>`);return}
    const sp=V.F.wz&&V.F.wz.split||{};
    wzBub(`🪙 אחרי כל ההוצאות נשארים כל חודש בערך <b class="n">${esc(fmt(free))}</b>. מהמאזניים הכסף ממשיך במסלולים לחדרים של הבית.<br><b>מה ברצונכם לעשות עם הכסף?</b><div class="wzb2"><button type="button" data-wz="lkgo">הבא</button></div>`);return}
  if(s==='lk1'){go('flow',[1700,2110],true);wzBub(`🔀 ישנם <b>2 אפשרויות</b> לוויסות הכסף שנשאר לאחר ההוצאות:<br><b>אופציה א:</b> לנעול את הכסף באפיק השקעה לשנים קדימה. זה יכול להיות קופת גמל, קרן השתלמות או סוגים שונים של השקעות.<br><b>אופציה ב:</b> לשים את הכסף בעו"ש בבנק לטובת שימוש מיידי.<div class="wzb2"><button type="button" data-wz="go:lk2">הבא</button></div>`);return}
  if(s==='lk2'){go('locked',[2350,1330]);wzBub(`🗄️ בחדר הכספים הנעולים מוצבות <b>שידות</b>.<br>כל שידה מבטאת קטגוריה מסוימת. שידה עבור פנסיה, שידה עבור גמל ושידה עבור קרן השתלמות.<div class="wzb2"><button type="button" data-wz="go:lk3">הבא</button></div>`);return}
  if(s==='lk3'){go('locked',[2350,1330]);wzBub(`🗃️ בכל שידה יש מספר <b>מגירות</b>, כאשר כל מגירה מבטאת קופה ספציפית.<br>לדוגמה:<br><b>שידת קופות גמל</b><br>- מגירה קופת גמל הראל<br>- מגירה קופת גמל הפניקס<br>- מגירה קופת גמל מנורה<div class="wzb2"><button type="button" data-wz="go:lkg">הבא</button></div>`);return}
  if(s==='lkg'){go('locked',[2350,1330]);wzBub(`📈 <b>האם יש לכם קופת גמל להשקעה?</b><div class="wzb2"><button type="button" data-wz="lk:g">כן</button><button type="button" class="sec" data-wz="go:lkh">לא</button></div>`);return}
  if(s==='lkh'){go('locked',[2350,1330]);wzBub(`📚 <b>האם יש לכם קרן השתלמות עצמאית?</b><div class="wzb2"><button type="button" data-wz="lk:h">כן</button><button type="button" class="sec" data-wz="go:lko">לא</button></div>`);return}
  if(s==='lko'){go('locked',[2350,1330]);wzBub(`💼 <b>האם יש אפיק השקעה נוסף עבורו תרצו לנעול כספים לטווח ארוך?</b><div class="wzb2"><button type="button" data-wz="lk:o">כן</button><button type="button" class="sec" data-wz="go:kd1">לא</button></div>`);return}
  if(s==='lked'){const k=WZ.lk;if(!k){wzGo('lkg');return}go('locked',[2350,1330]);
    wzBub(`🗄️ <b>${esc(k.title)}</b>${k.ro.length?`<br><small class="muted">כבר בשידה: ${k.ro.map(esc).join(', ')}</small>`:''}${k.askName?`<label class="wzr"><span>שם השידה</span><input class="wzin" id="wzLkN" type="text" value="${esc(k.cat||'')}" placeholder="למשל: תיק השקעות"></label>`:''}<div class="wzf">${k.rows.map((v,i)=>`<label class="wzr"><span>מגירה ${i+1}</span><span style="display:flex;gap:6px;align-items:center"><input class="wzin" name="lk${i}" type="text" value="${esc(v)}" placeholder="${esc(k.ph)}"><input class="wzin" name="la${i}" inputmode="decimal" value="${(k.amts||[])[i]!=null&&(k.amts||[])[i]!==''?esc(String((k.amts||[])[i])):''}" placeholder="₪ סכום" style="max-width:96px"><button type="button" class="wzback" data-wz="lkdel:${i}" aria-label="הסרת המגירה">🗑</button></span></label>`).join('')}</div><button type="button" class="wzback" data-wz="lkadd">➕ הוספת מגירה</button>${B2}<div class="wzb2"><button type="button" data-wz="lksave">שמירה</button><button type="button" class="sec" data-wz="go:${k.back}">חזרה</button></div>`);return}
  if(s==='kd1'){go('kids');wzBub(`🧸 <b>נעבור לחדר הילדים.</b><br>הרעיון הוא שיקוף תמונת מצב הקופות של <b>"חיסכון לכל ילד"</b>.<br>כמו בחדר הקודם, גם פה נציב <b>שידה עבור כל ילד</b> בנפרד. ובכל שידה יש <b>מגירה</b> עם שם הקופה המנהלת את החיסכון.<div class="wzb2"><button type="button" data-wz="go:kd2">הבא</button></div>`);return}
  if(s==='kd2'){go('kids');wzBub(`🎁 במידה ויש <b>קופת גמל ייעודית</b> עבור חיסכון לילדים, ניתן להוסיף מגירה בשידה של כל ילד עם שם קופת החיסכון הנוספת.<div class="wzb2"><button type="button" data-wz="go:kdq">הבא</button></div>`);return}
  if(s==='kdq'){go('kids');wzBub(`👶 <b>האם יש לילדכם כספי "חיסכון לכל ילד"?</b><div class="wzb2"><button type="button" data-wz="go:kdn">כן</button><button type="button" class="sec" data-wz="go:lq1">לא</button></div>`);return}
  if(s==='kdn'){go('kids');const b=B(),n=b?b.kids.filter(k=>k.name.trim()).length:0;wzBub(`👨‍👩‍👧 <b>כמה ילדים יש?</b><div class="wzf">${wzRow('מספר הילדים','kn',WZ.kn||n||'','')}</div>${B2}<div class="wzb2"><button type="button" data-wz="kdn">הבא</button><button type="button" class="sec" data-wz="go:kdq">חזרה</button></div>`);return}
  if(s==='kdc'){go('kids');const K=WZ.kc||[];wzBub(`🧸 <b>שמות הילדים</b>, ובאיזו קופה מנוהל ה"חיסכון לכל ילד" של כל אחד (לא חובה):<div class="wzf">${K.map((k,i)=>`<label class="wzr"><span>ילד/ה ${i+1}</span><span style="display:flex;flex-direction:column;gap:4px"><input class="wzin" name="kn${i}" type="text" value="${esc(k.n||'')}" placeholder="שם"><input class="wzin" name="kf${i}" type="text" value="${esc(k.f||'')}" placeholder="הקופה, למשל: אלטשולר"><input class="wzin" name="ka${i}" inputmode="decimal" value="${k.a?esc(String(k.a)):''}" placeholder="₪ כמה יש בחיסכון"></span></label>`).join('')}</div>${B2}<div class="wzb2"><button type="button" data-wz="kdc">שמירה</button><button type="button" class="sec" data-wz="go:kdn">חזרה</button></div>`);return}
  if(s==='kdx'){go('kids');const X=WZ.kx||[];wzBub(`➕ <b>מגירות נוספות</b> בשידה של כל ילד, למשל קופת גמל לילדים (לא חובה):<div class="wzf">${X.map((k,i)=>`<div class="wzr" style="display:block"><b>${esc(k.n)}</b>${k.r.map((v,j)=>`<span style="display:flex;gap:6px;align-items:center;margin-top:4px"><input class="wzin" name="kx${i}_${j}" type="text" value="${esc(v)}" placeholder="שם הקופה"><input class="wzin" name="kxa${i}_${j}" inputmode="decimal" value="${(k.a||[])[j]!=null&&(k.a||[])[j]!==''?esc(String((k.a||[])[j])):''}" placeholder="₪ סכום" style="max-width:96px"><button type="button" class="wzback" data-wz="kxdel:${i}:${j}" aria-label="הסרת המגירה">🗑</button></span>`).join('')}<button type="button" class="wzback" data-wz="kxadd:${i}">➕ הוספת מגירה ל${esc(k.n)}</button></div>`).join('')}</div>${B2}<div class="wzb2"><button type="button" data-wz="kdx">שמירה והמשך</button></div>`);return}
  if(s==='lq1'){go('liquid');wzBub(`💧 <b>בואו נעבור לחדרים בצד השני של הבית:</b> חדר הכספים הנזילים וחדר ייעוד הכספים.<br>הרעיון של החדרים הוא כך:<br>• <b>חדר הכספים הנזילים</b> משקף לנו איפה הכסף שלנו נמצא פיזית.<br>• <b>חדר ייעוד הכספים</b> מייעד כל שקל עבור מטרה מסוימת. סוג של <b>"שיטת המעטפות"</b>.<div class="wzb2"><button type="button" data-wz="go:lq2">הבא</button></div>`);return}
  if(s==='lq2'){go('split');wzBub(`💡 <b>לדוגמה:</b> יש לנו 1,000 ₪ נזילים.<br>בחדר הכספים הנזילים, ה-1,000 ₪ האלה ישוקפו ככסף הנמצא פיזית ב<b>בנק לאומי</b>.<br>ובחדר ייעוד הכספים, אותם 1,000 ₪ ישוקפו בחלוקה עבור מטרות שונות:<br>• 200 ₪ להוצאות רכב<br>• 500 ₪ עבור טיולים<br>• 300 ₪ עבור לימודים <div class="wzb2"><button type="button" data-wz="go:lq3">הבא</button></div>`);return}
  if(s==='lq3'){go('split');wzBub(`⚠️ <b>חשוב לזכור:</b> הכסף המשוקף בחדר הכספים הנזילים הוא <b>אותו כסף בדיוק</b> המשוקף בחדר ייעוד הכספים.<br>חייבת להיות <b>הלימה מוחלטת</b> בין הסכום הכולל של חדר הכספים הנזילים לבין הסכום הכולל של חדר ייעוד הכספים.<div class="wzb2"><button type="button" data-wz="go:lq4">הבא</button></div>`);return}
  if(s==='lq4'){go('split');wzBub(`⚖️ במידה ויש <b>יותר כסף בחדר הנזיל</b>, המשמעות היא שיש כסף בבנק שלא הקצאתי לו ייעוד.<br>במידה ויש <b>יותר כסף בחדר ייעוד הכספים</b>, המשמעות היא שהקצאתי עבור מטרה מסוימת כסף שאין לי אותו בכלל.<div class="wzb2"><button type="button" data-wz="go:lq5">הבא</button></div>`);return}
  if(s==='lq5'){go('liquid');wzBub(`🗄️ בחדר הכספים הנזילים נגדיר <b>שידה עבור כל מקום</b> בו נמצא הכסף:<br>• שידה של כסף שנמצא בבנק לאומי<br>• שידה של כסף שנמצא בבנק מזרחי<br>• שידה של כסף מזומן<br>• שידה של כסף שנמצא בחשבון הפייבוקס <div class="wzb2"><button type="button" data-wz="go:lqb">הבא</button></div>`);return}
  if(s==='lqb'){go('liquid');wzBub(`🏦 <b>האם יש חשבון בנק?</b><div class="wzb2"><button type="button" data-wz="lqn:bank:lqb2">כן</button><button type="button" class="sec" data-wz="go:lqo">לא</button></div>`);return}
  if(s==='lqb2'){go('liquid');wzBub(`🏦 <b>האם יש חשבון בנק נוסף?</b><div class="wzb2"><button type="button" data-wz="lqn:bank:lqb2">כן</button><button type="button" class="sec" data-wz="go:lqo">לא</button></div>`);return}
  if(s==='lqo'){go('liquid');wzBub(`💵 <b>האם יש מקומות נוספים בהם יושב הכסף?</b><br><small class="muted">למשל: מזומן, פייבוקס, ביט, תיק השקעות</small><div class="wzb2"><button type="button" data-wz="lqn:o:lqo">כן</button><button type="button" class="sec" data-wz="go:lqp">לא</button></div>`);return}
  if(s==='lqp'){go('split');wzBub(`🎯 <b>האם אתם מעוניינים להגדיר ייעוד עבור הכספים?</b><div class="wzb2"><button type="button" data-wz="lpn:lqp2">כן</button><button type="button" class="sec" data-wz="go:sm1">לא</button></div>`);return}
  if(s==='lqp2'){go('split');wzBub(`🎯 <b>האם יש ייעוד נוסף עבור הכסף?</b><div class="wzb2"><button type="button" data-wz="lpn:lqp2">כן</button><button type="button" class="sec" data-wz="go:sm1">לא</button></div>`);return}
  if(s==='lqe'){const k=WZ.lq;if(!k){wzGo('lqb');return}go('liquid');
    wzBub(`🗄️ <b>${k.t==='bank'?'שידה לחשבון בנק':'שידה למקום נוסף בו יושב הכסף'}</b><label class="wzr"><span>${k.t==='bank'?'שם הבנק':'שם המקום'}</span><input class="wzin" id="wzLqN" type="text" value="${esc(k.name||'')}" placeholder="${k.t==='bank'?'למשל: בנק לאומי':'למשל: מזומן'}"></label>${k.t==='bank'?'':`<label class="wzr"><span>סוג</span><select class="wzin" id="wzLqZ">${ZN.filter(z=>z[0]!=='bank').map(z=>`<option value="${z[0]}"${k.zone===z[0]?' selected':''}>${z[1]}</option>`).join('')}</select></label>`}<div class="wzf">${k.rows.map((v,i)=>`<label class="wzr"><span>מגירה ${i+1}</span><span style="display:flex;gap:6px;align-items:center"><input class="wzin" name="lq${i}" type="text" value="${esc(v)}" placeholder="${k.t==='bank'?'למשל: עו&quot;ש':'שם המגירה'}"><input class="wzin" name="qa${i}" inputmode="decimal" value="${(k.amts||[])[i]!=null&&(k.amts||[])[i]!==''?esc(String((k.amts||[])[i])):''}" placeholder="₪ סכום" style="max-width:96px"><button type="button" class="wzback" data-wz="lqdel:${i}" aria-label="הסרת המגירה">🗑</button></span></label>`).join('')}</div><button type="button" class="wzback" data-wz="lqadd">➕ הוספת מגירה</button>${B2}<div class="wzb2"><button type="button" data-wz="lqsave">שמירה</button><button type="button" class="sec" data-wz="go:${k.back}">חזרה</button></div>`);return}
  if(s==='lqpe'){go('split');const k=WZ.lp||{};wzBub(`🎯 <b>ייעוד חדש לכסף</b><label class="wzr"><span>מה הייעוד?</span><input class="wzin" id="wzLpN" type="text" value="${esc(k.name||'')}" placeholder="למשל: טיולים"></label>${wzRow('כמה כסף מיועד לזה?','lpa',k.amt||'','לא חובה, אפשר לעדכן אחר כך')}${B2}<div class="wzb2"><button type="button" data-wz="lpsave">שמירה</button><button type="button" class="sec" data-wz="go:${k.back||'lqp'}">חזרה</button></div>`);return}
  if(s==='sm1'){goRoom('all');walkerHide();wzBub('📍 <b>אז בואו נסכם עד עכשיו:</b><br>התחנה הראשונה מתחילה עם <b>עצי מקורות ההכנסה</b>: כמה כסף נכנס לנו כל חודש.<div class="wzb2"><button type="button" data-wz="go:sm2">הבא</button></div>',true);wzArrows([[1500,4025]]);return}
  if(s==='sm2'){goRoom('all');walkerHide();wzBub('🧾 הכסף עובר דרך <b>חדר ההוצאות</b>, בו אנחנו רואים על מה יורדים לנו תשלומים כל חודש.<div class="wzb2"><button type="button" data-wz="go:sm3">הבא</button></div>',false);wzArrows([[1500,2700]]);return}
  if(s==='sm3'){goRoom('all');walkerHide();wzBub('⚖️ לאחר ההורדות ניתן לראות ב<b>מאזניים</b> האם נשאר לנו כסף או לא. האם המאזן החודשי שלנו הוא <b>"מאזן חיובי"</b> או <b>"מאזן שלילי"</b>.<br>זה לא חשוב לאן נוטות המאזניים, אבל כן חשוב האם נשארו מטבעות על <b>הכף הכחולה</b>.<div class="wzb2"><button type="button" data-wz="go:sm4">הבא</button></div>',false);wzArrows([[1500,2250]]);return}
  if(s==='sm4'){goRoom('all');walkerHide();wzBub('🔀 מהמאזניים הכסף מתחלק ל<b>חדר הכספים הנעולים</b> ול<b>חדר הכספים הנזילים</b>.<div class="wzb2"><button type="button" data-wz="go:sm5">הבא</button></div>',false);wzArrows([[2600,1500],[500,1500]]);return}
  if(s==='sm5'){goRoom('all');walkerHide();wzBub('🔒 <b>חדר הכספים הנעולים</b> משקף לנו כמה כסף יושב בקופות הפנסיה, גמל והשתלמות.<br>כמובן הכספים שנכנסים לחדר מצטרפים לכספים שהיו כבר בחדר מחודשים קודמים.<div class="wzb2"><button type="button" data-wz="go:sm6">הבא</button></div>',false);wzArrows([[2600,1500]]);return}
  if(s==='sm6'){goRoom('all');walkerHide();wzBub('🧸 מתוך חדר הכספים הנעולים עוברים ל<b>חדר הילדים</b>, המשקף לנו כמה כסף יש לכל ילד מתוכנית "חיסכון לכל ילד".<br>יש לציין כי כספים אלו לא משוקפים במסלול ההכנסות, אלא מגיעים ישר מכספי המדינה.<div class="wzb2"><button type="button" data-wz="go:sm7">הבא</button></div>',false);wzArrows([[3600,1500]]);return}
  if(s==='sm7'){goRoom('all');walkerHide();wzBub('💧 <b>חדר הכספים הנזילים</b> משקף לנו כמה כסף נזיל יושב פיזית בכל מקום: בבנק, מזומן, פייבוקס וכד\'.<br>כמובן הכספים שנכנסים לחדר מצטרפים לכספים שהיו כבר בחדר מחודשים קודמים.<div class="wzb2"><button type="button" data-wz="go:sm8">הבא</button></div>',false);wzArrows([[500,1500]]);return}
  if(s==='sm8'){goRoom('all');walkerHide();wzBub('🎯 <b>חדר ייעוד הכספים</b> עושה לנו סדר בראש: האם יש לנו מספיק תקציב עבור מטרות שונות שהגדרנו.<br>צריך לזכור שהוא משקף את <b>אותם כספים נזילים</b> בחדר הקודם.<div class="wzb2"><button type="button" data-wz="go:sm9">הבא</button></div>',false);wzArrows([[-500,1500]]);return}
  if(s==='sm9'){goRoom('all');walkerHide();wzBub('🏠 סך הכספים הנמצאים ב<b>חדר הכספים הנעולים</b> וב<b>חדר הכספים הנזילים</b> משוקף לנו ב<b>מרכז הבית</b>.<div class="wzb2"><button type="button" data-wz="go:sm10">הבא</button></div>');wzArrows([[1500,1500]]);return}
  if(s==='sm10'){walkerHide();goRoom('trend');setTimeout(()=>{if(WZ&&WZ.s==='sm10'){const asp=R3.camera.aspect,d=asp<.8?19:12;flyTo(new THREE.Vector3(17.1,.6,4.2),new THREE.Vector3(17.1,.6+d*.42,4.2+d))}},950);wzBub('📈 <b>ועכשיו לחדר המגמה.</b> חדר המשקף לנו את <b>מגמת הכספים</b> לאורך כל החודשים.<br>בטלוויזיה הגדולה יש גרף של הסכום שבמרכז הבית בכל חודש.<div class="wzb2"><button type="button" data-wz="go:end">הבא</button></div>',true);return}
  if(s==='end'){go('all',[1500,1880],true);wzBub('🎉 <b>בית הכספים שלכם מוכן!</b><br>עכשיו רואים מאיפה הכסף מגיע, לאן הוא הולך, ומה נשאר לנו בכל חודש.<br>מכאן אפשר להוסיף מגירות וסכומים בכל חדר ב<b>➕ הוספת אלמנטים</b>, ולשנות כל סכום בלחיצה עליו.<div class="wzb2"><button type="button" data-wz="done">סיום</button></div>',true);return}}
async function wzSlip(file){wzGo('busy');try{if(!await aiCfg())throw new Error(aiOff());const isImg=/^image\//.test(file.type);
    const r=await aiSend({name:file.name,mime:isImg?'image/jpeg':'application/pdf',data:isImg?await imgB64(file):await fileB64(file),full:1});
    const its=(r.raw&&r.raw.items)||[],A=t=>Math.round(sum(its.filter(t).map(x=>Math.abs(+x.amount||0))));
    if(r.kind!=='payslip'||!its.length)throw new Error('זה לא נראה כמו תלוש משכורת. אפשר לנסות קובץ אחר, או להזין ידנית.');
    const p={from:1,net:A(x=>x.type==='salary'),tax:A(x=>x.type==='tax'&&!/לאומי|בריאות/.test(x.desc||'')),ni:A(x=>x.type==='tax'&&/לאומי|בריאות/.test(x.desc||'')),pen:A(x=>x.type==='pension'&&!/השתלמות/.test(x.desc||'')),hish:A(x=>x.type==='pension'&&/השתלמות/.test(x.desc||''))};
    if(WZ)wzGo('amt',p)}
  catch(e){if(!WZ)return;wzGo('how');wzErr(e&&e.message||'קריאת התלוש נכשלה.')}}
function wzAct(a){const F=ensureFlow(),el=$('guide'),val=n=>{const i=el.querySelector(`[name=${n}]`);return i?i.value:''};
  if(a==='pause'){wzPause();return}
  if(a==='keep'){PREFS.noWz=1;saveMeta();wzPause();return}
  if(a==='reset'){if(typeof closeEditor==='function')closeEditor();for(const m of STATE.months)queueSave(m.id,null);if(FLOWDOC)queueSave('flow',null);FLOWDOC=null;CHANGES=[];PREFS.bare=true;PREFS.wizDone=0;
    STATE={months:[starterBlock()],history:[]};viewIdx=0;for(const m of STATE.months)queueSave(m.id,monthDoc(m));delete PREFS.wzAt;saveMeta();try{localStorage.removeItem(WZK)}catch(_){}renderTodo();rebuildAll();WZ=null;wzStart();return}
  if(a==='fwd'){const n=WZ.f&&WZ.f.pop();if(n){WZ.h=WZ.h||[];WZ.h.push(WZ.s);WZ.back=true;WZ.fwd=true;wzGo(n)}return}
  if(a==='skip'){const n=WZSKIP(WZ.s);if(n){if(n==='a1'&&WZ.ix<0&&F.income.length)WZ.ix=F.income.length-1;wzGo(n)}return}
  if(a==='back'){const p=(WZ.h&&WZ.h.pop())||WZPREV[WZ.s];if(p){WZ.f=WZ.f||[];WZ.f.push(WZ.s);WZ.fwd=true}if(WZ.ix<0&&F.income.length)WZ.ix=F.income.length-1;if(p){WZ.back=true;wzGo(p)}return}
  if(a.startsWith('go:')){wzGo(a.slice(3));return}
  if(a==='minc'){const q=CURM();F.income.forEach((x,i)=>{const v=val('i'+i);x.m=x.m||{};if(String(v).trim()==='')delete x.m[q];else x.m[q]=wzN(v)});saveFlow();rebuildAll();wzGo('cats');return}
  if(a.startsWith('mcf:')){const c=F.cats[+a.slice(4)];if(c){const q=CURM();c.subs.forEach((x,k)=>{const v=val('r'+k);x.m=x.m||{};if(String(v).trim()===''||!wzN(v))delete x.m[q];else{x.m[q]=wzN(v);delete x.avg;if(x.u)delete x.u[q]}})}saveFlow();rebuildAll();toast('✓ נשמר',2000);wzGo('cats');return}
  if(a==='mclose'){wzPause();rebuildAll();return}
  if(a==='newinc'){const k=F.income.length+1;F.income.push({name:'מקור הכנסה '+k,exp:0,m:{},man:true,wz:{net:0}});WZ.ix=F.income.length-1;wzSync(F);saveFlow();rebuildAll();wzGo('name');return}
  if(a==='name'){const v=($('wzName').value||'').trim();if(!v)return wzErr('צריך לכתוב שם');if(F.income.some((x,i)=>i!==WZ.ix&&key(x.name)===key(v)))return wzErr('כבר יש מקור הכנסה בשם הזה');F.income[WZ.ix].name=v;wzSync(F);saveFlow();rebuildAll();wzGo('how');return}
  if(a==='amt'){const x=F.income[WZ.ix];if(!x)return;const w={net:wzN(val('net')),tax:wzN(val('tax')),ni:wzN(val('ni')),pen:wzN(val('pen')),hish:wzN(val('hish'))};if(!w.net)return wzErr(WZ.gross?'צריך לכתוב את סכום הברוטו':'צריך לכתוב כמה נכנס לחשבון');
    if(WZ.gross&&el.querySelector('[name=kind]')){const g=w.net,n=g-w.tax-w.ni-w.pen-w.hish;if(n<=0)return wzErr('הניכויים גדולים מסכום הברוטו. כדאי לבדוק את הסכומים');w.net=n;w.gross=g}
    x.wz=w;x.exp=w.net+w.tax+w.ni+w.pen+w.hish;wzSync(F);const one=f=>F.income.filter(i=>i.wz&&i.wz[f]>0).length>1?' - '+x.name:'',bb=B(),hasP=bb&&bb.holdings.some(h=>h.cat==='קופות פנסיה');
    if(!w.pen&&!hasP)wzHold('קופות פנסיה','פנסיה');saveCur();saveFlow();rebuildAll();wzGo('inq');return}
  if(a==='up'){WZ.s='up';wzSave();$('guide').hidden=true;openUpload();return}
  if(a==='cat0'){wzGo('cats','first');return}
  const done=n=>{saveFlow();rebuildAll();toast('✓ '+n+' נשמר בחדר ההוצאות',2500);wzGo('cats')};
  if(a.startsWith('pick:')){WZ.gi=+a.slice(5);const g=WZG[WZ.gi];wzGo(g.sp==='car'?'carN':g.sp==='tel'?'tel1':'cf');return}
  if(a==='cf'){const g=WZG[WZ.gi];wzPut(F,g.n,g.f.map(([sn],k)=>[sn,wzN(val('r'+k))]));done(g.n);return}
  if(a.startsWith('cars:')){WZ.cars=+a.slice(5);WZ.car=0;if(!WZ.cars){done('רכב ותחבורה');return}wzGo('car');return}
  if(a==='car'){const sx=WZ.cars>1?' - רכב '+(WZ.car+1):'',rp=(el.querySelector('[name=rep]:checked')||{}).value==='1'?wzN(val('rp')):0;
    wzPut(F,'רכב ותחבורה',[...WZCAR.map(([sn,,y],q)=>[sn+sx,y?Math.round(wzN(val('c'+q))/12):wzN(val('c'+q)),!!y]),['דוחות'+sx,rp]]);saveFlow();
    if(++WZ.car<WZ.cars){rebuildAll();wzGo('car')}else done('רכב ותחבורה');return}
  if(a==='tel0'){wzPut(F,'תקשורת',[['מכשירי סלולר (ממוצע חודשי)',0]]);wzGo('tel');return}
  if(a==='dev'){const d=wzN(val('dev'));if(!d)return wzErr('צריך לכתוב כמה עלו המכשירים');wzPut(F,'תקשורת',[['מכשירי סלולר (ממוצע חודשי)',Math.round(d/12),true]]);wzGo('tel');return}
  if(a==='tel'){wzPut(F,'תקשורת',[['סלולר',wzN(val('t0'))],['אינטרנט',wzN(val('t1'))],['טלוויזיה',wzN(val('t2'))]]);done('תקשורת');return}
  if(a==='catx'){const amt=wzN($('wzAmt').value),nm=($('wzCn').value||'').trim();if(!nm)return wzErr('צריך לכתוב שם להוצאה');if(!amt)return wzErr('צריך לכתוב סכום');
    if(wzCat(F,nm))return wzErr('כבר יש הוצאה בשם הזה');wzPut(F,nm,[[nm,amt]]);done(nm);return}
  if(a==='lkgo'){const sp=(F.wz&&F.wz.split)||{};F.wz={...(F.wz||{}),split:{inv:sp.inv||0,liq:Math.max(0,(WZ.free||0)-(sp.inv||0))}};saveFlow();rebuildAll();wzGo('lk1');return}
  if(a.startsWith('lk:')){const t=a.slice(3),b=B();if(!b)return;const D0={g:['קופות גמל','שמות קופות הגמל להשקעה','למשל: גמל הראל','lkh','lkg'],h:['קופות השתלמות','שמות קרנות ההשתלמות העצמאיות','למשל: השתלמות מנורה','lko','lkh'],o:['','אפיק השקעה נוסף','למשל: מניות','lko','lko']}[t];
    const est=new Set((Array.isArray(PREFS.est)?PREFS.est:[]).map(e=>e.cat+'|'+e.loc)),h=D0[0]&&b.holdings.find(x=>!isLiq(x)&&x.cat===D0[0]),rw=h?h.rows:[];
    const ro=rw.filter(r=>est.has(D0[0]+'|'+first(r.loc))).map(r=>first(r.loc)),ed=rw.filter(r=>!est.has(D0[0]+'|'+first(r.loc))).map(r=>first(r.loc));
    WZ.lk={t,cat:D0[0],title:D0[1]+(ro.length?': נוסיף מגירה לשידה הקיימת':''),ph:D0[2],next:D0[3],back:D0[4],askName:t==='o',ro,orig:ed.slice(),rows:ed.length?ed:[t==='h'?'קרן השתלמות עצמאית':''],amts:ed.length?rw.filter(r=>!est.has(D0[0]+'|'+first(r.loc))).map(r=>r.amt||''):['']};wzGo('lked');return}
  if(a==='lkadd'||a.startsWith('lkdel:')){const k=WZ.lk;if(!k)return;k.amts=k.rows.map((v,i)=>val('la'+i));k.rows=k.rows.map((v,i)=>val('lk'+i));if(k.askName)k.cat=($('wzLkN')||{}).value||k.cat;if(a==='lkadd'){k.rows.push('');k.amts.push('')}else{k.rows.splice(+a.slice(6),1);k.amts.splice(+a.slice(6),1)}wzGo('lked');return}
  if(a==='lksave'){const k=WZ.lk,b=B();if(!k||!b)return;const AM=k.rows.map((v,i)=>[String(val('lk'+i)||'').trim(),String(val('la'+i)||'').trim()]).filter(x=>x[0]),names=AM.map(x=>x[0]),amOf=i=>AM[i][1]===''?null:wzN(AM[i][1]),cat=k.askName?String(($('wzLkN')||{}).value||'').trim():k.cat;
    if(k.askName&&!cat)return wzErr('צריך לכתוב שם לשידה');if(!names.length&&!k.ro.length&&!k.orig.length)return wzErr('צריך לכתוב שם למגירה אחת לפחות');
    if(new Set(names.map(key)).size<names.length)return wzErr('יש שתי מגירות באותו שם');
    let h=b.holdings.find(x=>!isLiq(x)&&x.cat===cat);if(!h&&names.length){h={cat,kidFund:false,rows:[]};b.holdings.push(h)}
    if(h){const keep=new Set([...k.ro]),old=h.rows.filter(r=>!keep.has(first(r.loc)));
      old.forEach((r,i)=>{if(i<names.length){const tl=String(r.loc).indexOf('\n');r.loc=names[i]+(tl<0?'':String(r.loc).slice(tl));if(amOf(i)!=null)r.amt=amOf(i)}});
      for(const r of old.slice(names.length))h.rows.splice(h.rows.indexOf(r),1);
      names.slice(old.length).forEach((n,q)=>h.rows.push({loc:n,amt:amOf(old.length+q)||0}));
      if(!h.rows.length)b.holdings.splice(b.holdings.indexOf(h),1)}
    saveCur();rebuildAll();toast('✓ השידה נשמרה בחדר הכספים הנעולים',2500);const nx=k.next;WZ.lk=null;wzGo(nx);return}
  if(a==='kdn'){const n=Math.min(12,wzN(val('kn')));if(!n)return wzErr('צריך לכתוב כמה ילדים');WZ.kn=n;const b=B(),ex=b?b.kids.filter(k=>k.name.trim()).map(k=>({n:k.name,f:''})):[];const K=(WZ.kc||ex).slice(0,n);while(K.length<n)K.push({n:'',f:''});WZ.kc=K;wzGo('kdc');return}
  if(a==='kdc'){const b=B();if(!b)return;const K=(WZ.kc||[]).map((k,i)=>({n:String(val('kn'+i)||'').trim(),f:String(val('kf'+i)||'').trim(),a:wzN(val('ka'+i))}));WZ.kc=K;if(K.some(k=>!k.n))return wzErr('צריך לכתוב שם לכל ילד');if(new Set(K.map(k=>tok(k.n))).size<K.length)return wzErr('לשני ילדים יש אותו שם פרטי. כדאי להוסיף משהו לשם');
    const CN='חיסכון לכל ילד ביטוח לאומי';let h=b.holdings.find(x=>!isLiq(x)&&x.cat===CN);if(!h){h={cat:CN,kidFund:true,rows:[]};b.holdings.push(h)}
    for(const k of K){if(!b.kids.some(x=>tok(x.name)===tok(k.n)))b.kids.push({name:k.n});let r=h.rows.find(r=>first(r.loc).includes(tok(k.n)));const loc='חיסכון לכל ילד - '+k.n+(k.f?'\n'+k.f:'');if(!r)h.rows.push({loc,amt:k.a||0});else{if(k.a)r.amt=k.a}if(r&&k.f){const i=String(r.loc).indexOf('\n');r.loc=(i<0?r.loc:r.loc.slice(0,i))+'\n'+k.f}}
    saveCur();rebuildAll();WZ.kx=K.map(k=>({n:k.n,r:['']}));wzGo('kdx');return}
  if(a.startsWith('kxadd:')||a.startsWith('kxdel:')){const X=WZ.kx||[];X.forEach((k,i)=>{k.a=k.r.map((v,j)=>val('kxa'+i+'_'+j));k.r=k.r.map((v,j)=>val('kx'+i+'_'+j))});const [,i,j]=a.split(':');if(a.startsWith('kxadd:')){X[+i].r.push('');X[+i].a.push('')}else{X[+i].r.splice(+j,1);X[+i].a.splice(+j,1)}wzGo('kdx');return}
  if(a==='kdx'){const b=B();if(!b)return;const X=WZ.kx||[];for(const [i,k] of X.entries())for(const [j] of k.r.entries()){const f=String(val('kx'+i+'_'+j)||'').trim();if(!f)continue;let h=b.holdings.find(x=>!isLiq(x)&&x.cat===f);if(!h){h={cat:f,kidFund:true,rows:[]};b.holdings.push(h)}h.kidFund=true;const loc=f+' - '+k.n,am=wzN(val('kxa'+i+'_'+j));const r0=h.rows.find(r=>first(r.loc)===loc);if(!r0)h.rows.push({loc,amt:am});else if(am)r0.amt=am}
    saveCur();rebuildAll();toast('✓ השידות נשמרו בחדר הילדים',2500);WZ.kx=null;wzGo('lq1');return}
  if(a.startsWith('lqn:')){const [,t,nx]=a.split(':');WZ.lq={t,next:nx,back:WZ.s,name:'',zone:'cash',rows:[t==='bank'?'עו"ש':''],amts:['']};wzGo('lqe');return}
  if(a==='lqadd'||a.startsWith('lqdel:')){const k=WZ.lq;if(!k)return;k.amts=k.rows.map((v,i)=>val('qa'+i));k.rows=k.rows.map((v,i)=>val('lq'+i));k.name=($('wzLqN')||{}).value||'';if($('wzLqZ'))k.zone=$('wzLqZ').value;if(a==='lqadd'){k.rows.push('');k.amts.push('')}else{k.rows.splice(+a.slice(6),1);k.amts.splice(+a.slice(6),1)}wzGo('lqe');return}
  if(a==='lqsave'){const k=WZ.lq,b=B();if(!k||!b)return;const name=String(($('wzLqN')||{}).value||'').trim(),zone=k.t==='bank'?'bank':(($('wzLqZ')||{}).value||'cash');
    let RA=k.rows.map((v,i)=>[String(val('lq'+i)||'').trim(),wzN(val('qa'+i))]).filter(x=>x[0]),rows=RA.map(x=>x[0]);if(!name)return wzErr(k.t==='bank'?'צריך לכתוב את שם הבנק':'צריך לכתוב את שם המקום');if(!rows.length){rows=[name];RA=[[name,0]]}
    const liqH=b.holdings.find(isLiq),used=new Set(liqH.rows.map(r=>key(first(r.loc))));rows=rows.map(r=>used.has(key(r))?r+' - '+name:r);if(new Set(rows.map(key)).size<rows.length)return wzErr('יש שתי מגירות באותו שם');
    const bk=Date.now().toString(36)+Math.random().toString(36).slice(2,5);PREFS.lbox[bk]={name,zone};rows.forEach((r,q)=>{liqH.rows.push({loc:r,amt:RA[q][1]||0});PREFS.lrow[key(r)]=bk})
    saveMeta();saveCur();rebuildAll();toast('✓ השידה נשמרה בחדר הכספים הנזילים',2500);const nx=k.next;WZ.lq=null;wzGo(nx);return}
  if(a.startsWith('lpn:')){WZ.lp={next:a.slice(4),back:WZ.s};wzGo('lqpe');return}
  if(a==='lpsave'){const k=WZ.lp||{},b=B();if(!b)return;const name=String(($('wzLpN')||{}).value||'').trim(),amt=wzN(val('lpa')),w=(el.querySelector('[name=lpw]:checked')||{}).value;if(!name)return wzErr('צריך לכתוב מה הייעוד');
    void w;const g=name;if(b.buckets.some(x=>key(x.group)===key(g)))return wzErr('כבר יש ייעוד בשם הזה');
    let ix=-1;b.buckets.forEach((x,j)=>{if(x.group===g)ix=j});b.buckets.splice(ix<0?b.buckets.length:ix+1,0,{group:g,label:name,amt});
    saveCur();rebuildAll();toast('✓ שידת הייעוד נשמרה בחדר ייעוד הכספים',2500);const nx=k.next||'lqp2';WZ.lp=null;wzGo(nx);return}
  if(a==='split'){const inv=wzN(val('inv')),liq=wzN(val('liq'));if(inv+liq>WZ.free+1)return wzErr(`יחד זה יותר ממה שנשאר (${fmt(WZ.free)})`);F.wz={...(F.wz||{}),split:{inv,liq}};saveFlow();rebuildAll();wzGo('end');return}
  if(a==='done'){PREFS.wizDone=1;delete PREFS.wzAt;saveMeta();try{localStorage.removeItem(WZK)}catch(_){}wzPause();rebuildAll();return}}
$('guide').addEventListener('click',e=>{const b=e.target.closest('[data-wz]');if(b&&WZ)wzAct(b.dataset.wz)});
$('guide').addEventListener('change',e=>{const f=e.target.closest('[data-wzf]');if(f&&f.files&&f.files[0]&&WZ)wzSlip(f.files[0])});
$('guide').addEventListener('change',e=>{const r=e.target;if(WZ&&r.name==='rep'){const d=$('guide').querySelector('.wzrep');if(d)d.hidden=r.value!=='1';return}if(!WZ||r.name!=='kind')return;WZ.gross=r.value==='gross';const row=r.closest('.gtx').querySelector('[name=net]').closest('.wzr').querySelector('span');row.innerHTML=WZ.gross?'💵 סכום ברוטו<small>לפני כל הניכויים</small>':'💵 נכנס לחשבון (נטו)<small>הסכום שמגיע לבנק</small>';const h=$('guide').querySelector('.wzhint');if(h)h.textContent=wzHint()});
$('guide').addEventListener('input',e=>{const i=e.target;if(!WZ||WZ.s!=='left'||!/^(inv|liq)$/.test(i.name))return;const o=$('guide').querySelector(`[name=${i.name==='inv'?'liq':'inv'}]`);if(o)o.value=Math.max(0,WZ.free-wzN(i.value))});
$('guide').addEventListener('keydown',e=>{if(e.key!=='Enter'||!WZ||!e.target.matches('input'))return;e.preventDefault();const b=$('guide').querySelector('.wzb2 button:not(.sec)');if(b)b.click()});
// the orange button can be dragged anywhere on the screen; a short tap opens the guide. Its place is kept on this device
{const b=$('wzBtn'),K2='mh.wzpos',fit=(x,y)=>[Math.max(4,Math.min(innerWidth-b.offsetWidth-4,x)),Math.max(4,Math.min(innerHeight-b.offsetHeight-4,y))];
  const put=(x,y)=>{[x,y]=fit(x,y);b.style.left=x+'px';b.style.top=y+'px';b.classList.add('moved')};
  const load=()=>{try{const o=JSON.parse(localStorage.getItem(K2)||'null');if(o&&!b.hidden)put(o.x*innerWidth,o.y*innerHeight)}catch(_){}};
  new MutationObserver(load).observe(b,{attributes:true,attributeFilter:['hidden']});addEventListener('resize',load);
  let D0=null,moved=false;
  b.addEventListener('pointerdown',e=>{const r=b.getBoundingClientRect();D0={x:e.clientX,y:e.clientY,dx:e.clientX-r.left,dy:e.clientY-r.top};moved=false;b.setPointerCapture(e.pointerId)});
  b.addEventListener('pointermove',e=>{if(!D0)return;if(!moved&&Math.hypot(e.clientX-D0.x,e.clientY-D0.y)<8)return;moved=true;b.classList.add('drag');put(e.clientX-D0.dx,e.clientY-D0.dy)});
  const up=()=>{if(!D0)return;D0=null;b.classList.remove('drag');if(moved){const r=b.getBoundingClientRect();try{localStorage.setItem(K2,JSON.stringify({x:r.left/innerWidth,y:r.top/innerHeight}))}catch(_){}}};
  b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up);
  b.addEventListener('click',e=>{if(moved){e.preventDefault();moved=false;return}wzStart()})}
function renderDock(){
  {const fb=$('addFab');fb.hidden=!(D.cur&&canEdit());fb.style.bottom=(($('dock').offsetHeight||70)+14)+'px'}
  if(!D.cur){$('dock').innerHTML='';return}
  wzBtnUpd();
  if(GIDX<0&&!renderDock.tried&&!bareHouse()){renderDock.tried=true;let seen=null;try{seen=localStorage.getItem('guide.v1')}catch(e){}if(!seen)setTimeout(()=>{if(GIDX<0&&$('welcome').hidden!==false)startGuide()},1200)}
  const c=calc(D.cur),L=D.history[D.history.length-1];
  $('dock').innerHTML=[['all','מרכז הבית',c.total],...(FV&&(FV.inc.length||FV.cats.length)?[['income','הכנסות',FV.incT],['expense','הוצאות',FV.expT]]:[]),['liquid','נזילים',c.liqTotal],['split','ייעוד הכספים',c.notOursT+c.oursT],['locked','נעולים',c.lockTotal],['kids','פינת ילדים',kidsTotal(D.cur)],['trend','מגמה',L?L.liquid:c.oursT]].map(([k,l,v])=>`<button class="chipb${k===lastWhere?' here':''}" type="button" data-go="${k}"><b>${esc(l)}</b><span class="n">${esc(short(v))}</span></button>`).join('');
  if(GDEMO)status('הדגמה · בית לדוגמה בזמן ההדרכה','warn');else status(MODE==='live'?'הנתונים שלך · '+D.cur.month:MODE==='local'?'מקומי · '+D.cur.month:'הדגמה · נתונים לדוגמה',MODE==='demo'?'warn':'ok');
}
$('addBtn').addEventListener('click',()=>{const m=$('addMenu');m.hidden=!m.hidden;$('addBtn').setAttribute('aria-expanded',String(!m.hidden))});
$('addMenu').addEventListener('click',e=>{const b=e.target.closest('[data-add]');if(!b)return;if(/^f(inc|cat|sub)$/.test(b.dataset.add)){closeAddMenu();flowAdd(b.dataset.add);return}if(b.dataset.add==='fup'){closeAddMenu();openUpload();return}if(b.dataset.add==='video'){closeAddMenu();openVideo();return}if(b.dataset.add==='guide'){closeAddMenu();startGuide();return}if(b.dataset.add==='backup'){closeAddMenu();if(!B()){showWelcome(COL?'empty':'signin');return}openEditor('data');setTimeout(()=>{const d=$('bakSheet');if(d)d.scrollIntoView({block:'center',behavior:'smooth'})},500);return}if(b.dataset.add==='layout'){closeAddMenu();enterLay()}else setPlace(b.dataset.add)});
$('layBar').addEventListener('click',e=>{const b=e.target.closest('[data-ly]');if(b)layAct(b.dataset.ly)});
$('placeBar').addEventListener('click',e=>{if(e.target.closest('[data-pb=cancel]'))cancelPlace()});
document.addEventListener('pointerdown',e=>{if(!$('addMenu').hidden&&!e.target.closest('#addFab'))closeAddMenu()});
$('dock').addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b){const pose=camPose();const t=navTop();if(t&&t.t==='panel'&&panelObj){closePanelUI();NAV[NAV.length-1]={t:'room',pose}}else navPush({t:'room',pose});goRoom(b.dataset.go)}});
const FB=!!(window.FIREBASE_CONFIG&&window.firebase);
function showWelcome(kind,extra){
  const w=$('welcome'),c=$('wcard');w.hidden=false;
  const demoBtn='<button class="tbtn" type="button" data-w="demo">לראות הדגמה עם נתונים לדוגמה</button>';
  const intro='<p>כאן כל הכסף של המשפחה מסודר כמו בית בובות: חדר לכספים הנזילים, חדר לכספים הנעולים, פינת ילדים וחדר מגמה. ומתחת למרכז הבית: מתחם ההכנסות וההוצאות, שמראה מה קורה לכסף בכל חודש.</p><button class="tbtn" type="button" data-w="video" style="align-self:flex-start">🎬 צפייה בסרטון הסבר (2 דקות)</button>';
  if(kind==='loading')c.innerHTML='<h1>הכסף שלנו</h1><p>טוען את הבית שלך…</p>';
  else if(kind==='signin')c.innerHTML=`<h1>הכסף שלנו</h1>${intro}<p>מתחברים עם חשבון Google, וכל אחד רואה רק את הנתונים של עצמו.</p>
    <button class="tbtn main" type="button" data-w="google" style="align-self:flex-start"><svg viewBox="0 0 24 24"><path fill="#fff" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z"/><path fill="#fff" opacity=".85" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z"/><path fill="#fff" opacity=".7" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2z"/><path fill="#fff" opacity=".55" d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10c.8-2.4 3-4.1 5.6-4.1z"/></svg>התחברות עם Google</button>
    <div class="msg" id="authMsg">${extra?esc(extra):''}</div>${demoBtn}`;
  else if(kind==='empty')c.innerHTML=`<h1>ברוכים הבאים לבית שלכם</h1>${intro}<p class="muted">${esc(privacyText())}</p>
    ${importForm()}
    <div class="opt"><h3>להתחיל מבית ריק</h3><p class="muted">${newBare()?'מתחילים מבית ריק ובונים אותו יחד עם המדריך, צעד אחר צעד.':'מתחילים עם כמה ארונות בסיסיים וממלאים בעריכה.'}</p><button class="tbtn main" type="button" data-w="start">בית ריק</button></div>
    <div class="opt"><h3>שחזור מגיבוי</h3><label class="sbtn" style="display:inline-flex;align-items:center;cursor:pointer;align-self:flex-start">בחירת קובץ גיבוי<input type="file" id="jsonFile" accept=".json,application/json" hidden></label><div class="msg" id="bakMsg"></div></div>${demoBtn}`;
  else if(kind==='blocked')c.innerHTML=blockedCard();
  else if(kind==='error')c.innerHTML=`<h1>הכסף שלנו</h1><p>${esc(extra||'משהו השתבש.')}</p>${demoBtn}`;
  if(user&&(kind==='error'||kind==='empty'))c.insertAdjacentHTML('beforeend',`<button class="tbtn" type="button" data-w="signout" style="align-self:flex-start">התנתקות (${esc(user.email||'')})</button>`);
}
function hideWelcome(){$('welcome').hidden=true}
// the explainer video, played in a full-screen layer
function openVideo(){let el=$('vidLayer');
  if(!el){el=document.createElement('div');el.id='vidLayer';el.innerHTML='<div class="vbox"><button type="button" class="vx" aria-label="סגירת הסרטון">✕</button><video controls playsinline preload="metadata" poster="tour-poster.jpg" src="tour.mp4"></video></div>';document.body.appendChild(el);
    el.addEventListener('click',e=>{if(e.target===el||e.target.closest('.vx'))closeVideo()})}
  el.hidden=false;const v=el.querySelector('video');try{v.currentTime=0;const p=v.play();if(p&&p.catch)p.catch(()=>{})}catch(_){}}
function closeVideo(){const el=$('vidLayer');if(!el)return;const v=el.querySelector('video');try{v.pause()}catch(_){}el.hidden=true}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('vidLayer')&&!$('vidLayer').hidden)closeVideo()});
$('welcome').addEventListener('click',async e=>{const b=e.target.closest('[data-w],[data-act]');if(!b)return;
  if(b.dataset.w==='video'){openVideo();return}
  if(b.dataset.w==='demo'){MODE='demo';STATE=demoState();viewIdx=-1;hideWelcome();rebuildAll();goRoom('all');renderAcct()}
  else if(b.dataset.w==='start'){STATE={months:[starterBlock()],history:[]};viewIdx=0;for(const m of STATE.months)queueSave(m.id,monthDoc(m));saveMeta();hideWelcome();rebuildAll();if(bareHouse())goRoom('all');else openEditor('liq')}
  else if(b.dataset.w==='google')signIn();
  else if(b.dataset.w==='signout'){firebase.auth().signOut()}
  else if(b.dataset.w==='sendmsg'){const t=$('blkTxt').value.trim(),m=$('blkMsg');if(!t){m.textContent='כתבו קודם הודעה.';return}b.disabled=true;m.textContent='שולח…';
    try{await MSGS().doc(user.uid+'_'+Date.now()).set({uid:user.uid,email:user.email||'',name:user.displayName||'',text:t.slice(0,2000),at:Date.now(),read:false});$('blkTxt').value='';m.textContent='ההודעה נשלחה ✓';m.style.background='#e2f6e7'}
    catch(err){m.textContent='השליחה נכשלה ('+(err&&err.code||'שגיאה')+'). נסו שוב מאוחר יותר.';m.style.background=''}finally{b.disabled=false}}
  else if(b.dataset.act==='import'){await doImport($('csvFile').files[0],$('impMsg'))}
});
let hudH=64,dockH=80;
const syncHud=()=>{hudH=document.querySelector('.hud').offsetHeight;dockH=$('dock').offsetHeight;$('toprow').style.top=(hudH+10)+'px';$('cam').style.bottom=(dockH+14)+'px';$('hint').style.top=(hudH+62)+'px';$('editBar').style.top=(hudH+62)+'px';$('todo').style.bottom=(dockH+14)+'px';$('acctMenu').style.top=(hudH+6)+'px'};
addEventListener('resize',syncHud);

/* ---------- storage backends: Firebase (per-user) or this browser only ---------- */
function localCol(){
  const KEY='money-house:v1';const ls=[];let mem={};
  const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){return mem}};
  const write=o=>{mem=o;try{localStorage.setItem(KEY,JSON.stringify(o))}catch(e){}};
  const emit=()=>{const o=read();const docs=Object.keys(o).map(id=>({id,data:()=>o[id]}));ls.forEach(f=>f({docs,empty:!docs.length,metadata:{fromCache:false}}))};
  return {doc:id=>({set:async d=>{const o=read();o[id]=d;write(o);setTimeout(emit,0)},delete:async()=>{const o=read();delete o[id];write(o);setTimeout(emit,0)}}),
    onSnapshot:next=>{ls.push(next);setTimeout(emit,0);return()=>{ls.splice(ls.indexOf(next),1)}}};
}
let unsub=null,user=null;
let onQs=null,LASTQS=null,SKIPPED=false;
const inlineOpen=()=>!!document.querySelector('.edin');
function retrySkipped(){if(SKIPPED&&LASTQS&&onQs&&!pending.size&&!saving&&!edOpen&&!inlineOpen())onQs(LASTQS)}
function listen(col){
  COL=col;let first=true;STATE={months:[],history:[]};
  const slow=setTimeout(()=>{if(first)showWelcome('error','לא מצליחים להגיע כרגע לנתונים שלך. ממשיכים לנסות ברקע, והבית יופיע ברגע שהם יגיעו.')},10000);
  onQs=qs=>{
    if(IS_BLOCKED)return;
    if(qs.metadata.fromCache&&qs.empty)return;
    LASTQS=qs;
    if(!first&&(pending.size||saving||edOpen||inlineOpen())){SKIPPED=true;return}
    SKIPPED=false;
    if(MODE==='demo')return;
    const wasFirst=first;first=false;clearTimeout(slow);
    applySnapshot(qs);
    if(SFDOC&&+SFDOC.at>(FLOWDOC&&+FLOWDOC.sheetAt||0)){try{applyFlowRows(JSON.parse(SFDOC.exp||'[]'),JSON.parse(SFDOC.bal||'[]'),+SFDOC.at)}catch(_){}}
    if(SHEETDOC&&+SHEETDOC.at>SHEETAT&&applySheetDoc(SHEETDOC))return;
    if(!STATE.months.length){rebuildAll();showWelcome('empty');return}
    hideWelcome();rebuildAll();renderTodo();if(wasFirst)goRoom('all');
  };
  unsub=col.onSnapshot(qs=>onQs(qs),err=>{clearTimeout(slow);if(IS_BLOCKED)return;showWelcome('error','אין גישה לנתונים ('+(err&&err.code||'שגיאה')+'). נסו להתנתק ולהתחבר שוב.');if(user&&err&&err.code==='permission-denied')checkBlocked(user)});
}
function stopListening(){if(unsub)unsub();unsub=null;COL=null;FLOWDOC=null;SFDOC=null;pending.clear();CHANGES=[];SHEETAT=0;PREFS={zones:{},slots:{},lbox:{},lrow:{},ctype:{},lsolo:{},layout:{rug:{},obj:{},deco:{}}};todoOpen=false;renderTodo();STATE={months:[],history:[]};viewIdx=-1;closePanelUI();if(edOpen)closeEditorUI();NAV.length=0;rebuildAll()}
async function signIn(){
  const p=new firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});
  try{await firebase.auth().signInWithPopup(p)}
  catch(e){const c=e&&e.code;
    if(c==='auth/popup-blocked'||c==='auth/operation-not-supported-in-this-environment')return firebase.auth().signInWithRedirect(p);
    if(c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request')return;
    const m=$('authMsg');if(m)m.textContent=c==='auth/unauthorized-domain'?'הכתובת של האתר עדיין לא מאושרת ב-Firebase (Authentication ← Settings ← Authorized domains).':'ההתחברות נכשלה: '+(c||'שגיאה')}
}
function renderAcct(){try{renderMore()}catch(_){}
  const b=$('acctBtn');
  if(MODE==='live'&&user){const n=user.displayName||user.email||'';b.innerHTML=user.photoURL?`<img src="${esc(user.photoURL)}" alt="" referrerpolicy="no-referrer">`:`<span>${esc((n.trim()[0]||'?').toUpperCase())}</span>`;b.setAttribute('aria-label','החשבון של '+n);b.hidden=false}
  else if(FB&&MODE==='demo'&&!user){b.innerHTML='<span class="t2">התחברות</span>';b.setAttribute('aria-label','התחברות');b.hidden=false}
  else if(MODE==='local'){b.innerHTML='<span class="t2">מקומי</span>';b.setAttribute('aria-label','מצב מקומי');b.hidden=false}
  else b.hidden=true;
}

/* ---------- registry of the people who signed up: each user writes only their own entry, and only the app's admin can read the list ---------- */
const REG=()=>firebase.firestore().collection('registry');
// a device the admin never used: only the admin may read the registry, so a read that works marks this device as the admin's
function adminProbe(u){if(isAdminDev(u.uid))return;try{Promise.resolve(REG().limit(1).get()).then(()=>{if(!user||user.uid!==u.uid)return;try{localStorage.setItem('mh.admin','1');localStorage.setItem('mh.adminUid',u.uid)}catch(_){}renderAcct();try{wzBtnUpd()}catch(_){}}).catch(()=>{})}catch(_){}}
const BLK=()=>firebase.firestore().collection('blocked');
let IS_BLOCKED=false;
const MSGS=()=>firebase.firestore().collection('messages');
let ADM_UNREAD=0;
function adminInbox(u){if(!isAdminDev(u.uid))return;try{Promise.resolve(MSGS().get()).then(q=>{ADM_UNREAD=q.docs.filter(d=>!(d.data()||{}).read).length;if(ADM_UNREAD&&user&&user.uid===u.uid)toast(`✉️ ${ADM_UNREAD===1?'התקבלה הודעה חדשה':'התקבלו '+ADM_UNREAD+' הודעות חדשות'} · לחיצה לקריאה`,9000,openRegistry)}).catch(()=>{})}catch(_){}}
const INFO=()=>firebase.firestore().collection('appinfo');
function checkBlocked(u){try{Promise.resolve(BLK().doc(u.uid).get()).then(d=>{if(d&&d.exists&&user&&user.uid===u.uid){IS_BLOCKED=true;stopListening();MODE='live';showWelcome('blocked');status('החשבון חסום','warn')}}).catch(()=>{})}catch(_){}}
function blockedCard(){
  setTimeout(()=>{try{Promise.resolve(INFO().doc('contact').get()).then(d=>{const x=d&&d.exists&&d.data();const el=$('blkMail');if(x&&x.email&&el){el.innerHTML=`ליצירת קשר עם המנהל: <a dir="ltr" href="mailto:${esc(x.email)}">${esc(x.email)}</a>`;el.hidden=false}}).catch(()=>{})}catch(_){}},0);
  return `<h1>הכסף שלנו</h1><p>🚫 החשבון הזה (<b dir="ltr">${esc(user&&user.email||'')}</b>) נחסם על ידי מנהל האפליקציה, ולכן אין אליו גישה.</p>
  <p id="blkMail" hidden></p>
  <div class="opt"><h3>שליחת הודעה למנהל</h3><p class="muted">אפשר לכתוב כאן, וההודעה תגיע ישירות למנהל האפליקציה.</p><textarea id="blkTxt" rows="4" maxlength="2000" placeholder="מה תרצה/י לכתוב?" style="width:100%;font:inherit;padding:8px;border-radius:10px;border:2px solid #c9b49c"></textarea><button class="tbtn main" type="button" data-w="sendmsg" style="align-self:flex-start">שליחה</button><div class="msg" id="blkMsg"></div></div>
  <button class="tbtn" type="button" data-w="signout" style="align-self:flex-start">התנתקות וכניסה עם חשבון אחר</button>`}
const isAdminDev=uid=>{try{const a=localStorage.getItem('mh.adminUid');if(a)return a===uid;return localStorage.getItem('mh.admin')==='1'}catch(_){return false}};
try{if(/[?&]admin\b/.test(location.search))localStorage.setItem('mh.admin','1')}catch(_){}
function regTouch(u){try{const k='mh.reg.'+u.uid,last=+localStorage.getItem(k)||0;if(Date.now()-last<6*3600e3)return;const m=u.metadata||{};
  Promise.resolve(REG().doc(u.uid).set({uid:u.uid,email:u.email||'',name:u.displayName||'',created:Date.parse(m.creationTime)||null,lastSeen:Date.now()},{merge:true})).then(()=>localStorage.setItem(k,String(Date.now()))).catch(()=>{})}catch(_){}}
function regRules(uid){return `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isAdmin() { return request.auth != null && request.auth.uid == '${uid}'; }
    function notBlocked(uid) { return !exists(/databases/$(database)/documents/blocked/$(uid)); }
    // כל משתמש קורא וכותב רק את המסמכים שלו: users/<המזהה שלו>/docs/... (ומשתמש חסום לא יכול בכלל)
    match /users/{uid}/docs/{docId} {
      allow read, write: if request.auth != null && request.auth.uid == uid && notBlocked(uid);
    }
    // מאגר הנרשמים: כל משתמש כותב רק את השורה שלו, ורק המנהל קורא את המאגר
    match /registry/{uid} {
      allow create, update: if request.auth != null && request.auth.uid == uid
        && request.resource.data.keys().hasOnly(['uid','email','name','created','lastSeen']);
      allow read, delete: if isAdmin();
    }
    // משתמשים חסומים: רק המנהל חוסם ומבטל חסימה; משתמש יכול לבדוק רק אם הוא עצמו חסום
    match /blocked/{uid} {
      allow read: if isAdmin() || (request.auth != null && request.auth.uid == uid);
      allow write: if isAdmin();
    }
    // הודעות למנהל: כל משתמש מחובר (גם חסום) יכול לשלוח, ורק המנהל קורא
    match /messages/{id} {
      allow create: if request.auth != null && request.resource.data.uid == request.auth.uid
        && request.resource.data.email == request.auth.token.email
        && request.resource.data.keys().hasOnly(['uid','email','name','text','at','read'])
        && request.resource.data.text is string && request.resource.data.text.size() > 0 && request.resource.data.text.size() <= 2000;
      allow read, update, delete: if isAdmin();
    }
    // פרטי קשר של המנהל: כל משתמש מחובר קורא, רק המנהל כותב
    match /appinfo/{doc} {
      allow read: if request.auth != null;
      allow write: if isAdmin();
    }
    // כל השאר חסום לכולם
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
`}
const fdt=t=>t?new Date(t).toLocaleString('he-IL',{day:'numeric',month:'numeric',year:'2-digit',hour:'2-digit',minute:'2-digit'}):'—';
async function openRegistry(){
  let el=$('regLayer');if(!el){el=document.createElement('div');el.id='regLayer';document.body.appendChild(el);
    el.addEventListener('click',async e=>{if(e.target===el||e.target.closest('[data-r=close]')){el.hidden=true;return}
      const k=e.target.closest('[data-r=block],[data-r=unblock]');
      const dm=e.target.closest('[data-r=delmsg]');if(dm){if(!arm(dm,'למחוק? לחיצה נוספת מוחקת'))return;try{await MSGS().doc(dm.dataset.id).delete();toast('ההודעה נמחקה');openRegistry()}catch(err){toast('המחיקה נכשלה')}return}
      if(k){if(k.dataset.r==='block'&&!arm(k,'לחסום? לחיצה נוספת חוסמת'))return;k.disabled=true;
        try{if(k.dataset.r==='block')await BLK().doc(k.dataset.uid).set({uid:k.dataset.uid,email:k.dataset.mail,at:Date.now()});else await BLK().doc(k.dataset.uid).delete();
          toast(k.dataset.r==='block'?'המשתמש נחסם':'החסימה בוטלה');openRegistry()}
        catch(err){k.disabled=false;toast('הפעולה נכשלה ('+(err&&err.code||'שגיאה')+')')}return}
      const c=e.target.closest('[data-r=copy]');if(!c)return;const txt=c.dataset.what==='rules'?regRules(user.uid):el._csv||'';
      try{await navigator.clipboard.writeText(txt);c.textContent='הועתק ✓'}catch(_){const ta=el.querySelector('textarea');if(ta){ta.hidden=false;ta.select()}}})}
  el.hidden=false;el.innerHTML='<div class="rcard"><p>טוען את מאגר הנרשמים…</p></div>';
  const head='<div class="rh"><h2>🛡️ מאגר הנרשמים</h2><button type="button" class="vx" data-r="close" aria-label="סגירה">✕</button></div>';
  try{const qs=await REG().get();const L=qs.docs.map(d=>d.data()||{}).sort((a,b)=>(b.created||0)-(a.created||0));
    try{localStorage.setItem('mh.admin','1');localStorage.setItem('mh.adminUid',user.uid)}catch(_){}
    let BL=null;try{const bq=await BLK().get();BL=new Set(bq.docs.map(d=>d.id))}catch(_){BL=null}
    let MS=null;try{const mq=await MSGS().get();MS=mq.docs.map(d=>({id:d.id,...(d.data()||{})})).sort((a,b)=>(b.at||0)-(a.at||0))}catch(_){MS=null}
    if(MS){try{Promise.resolve(INFO().doc('contact').set({email:user.email||''})).catch(()=>{})}catch(_){}for(const m of MS)if(!m.read){try{Promise.resolve(MSGS().doc(m.id).update({read:true})).catch(()=>{})}catch(_){}}ADM_UNREAD=0}
    const newRules=!BL||!MS;
    el._csv=['שם,מייל,נרשם,כניסה אחרונה,חסום'].concat(L.map(x=>[x.name,x.email,fdt(x.created),fdt(x.lastSeen),BL&&BL.has(x.uid)?'כן':''].map(v=>'"'+String(v||'').replace(/"/g,'""')+'"').join(','))).join('\n');
    const nb=BL?L.filter(x=>BL.has(x.uid)).length:0;
    el.innerHTML=`<div class="rcard">${head}<p class="muted">${L.length} ${L.length===1?'משתמש רשום':'משתמשים רשומים'}${nb?` · ${nb===1?'משתמש חסום אחד':nb+' חסומים'}`:''}. משתמש נכנס לרשימה בפעם הבאה שהוא פותח את האפליקציה.</p>
      ${MS&&MS.length?`<h3 class="rsub">✉️ הודעות (${MS.length})</h3><ul class="rlist rmsg">${MS.map(m=>`<li class="${m.read?'':'unread'}"><b>${esc(m.name||'')} <span dir="ltr" style="font-weight:400">${esc(m.email||'')}</span>${m.read?'':' <span class="rtag new">חדשה</span>'}</b><small>${esc(fdt(m.at))}</small><p>${esc(m.text||'')}</p><button type="button" class="sbtn danger" data-r="delmsg" data-id="${esc(m.id)}">מחיקת ההודעה</button></li>`).join('')}</ul><h3 class="rsub">👥 משתמשים</h3>`:''}
      ${!newRules?'':`<div class="rwarn"><b>כדי לחסום משתמשים ולקבל הודעות צריך לעדכן שוב את כללי האבטחה ב-Firebase</b> (פעם אחת, כמו בפעם הקודמת: Firestore Database ← Rules ← מחיקה, הדבקה ו-Publish).<button type="button" class="tbtn main" data-r="copy" data-what="rules">העתקת הכללים החדשים</button><textarea hidden rows="8" dir="ltr">${esc(regRules(user.uid))}</textarea></div>`}
      <ul class="rlist">${L.map(x=>{const bl=BL&&BL.has(x.uid),me=x.uid===user.uid;return `<li class="${bl?'blk':''}"><b>${esc(x.name||'(בלי שם)')}${me?' (את/ה)':''}${bl?' <span class="rtag">🚫 חסום</span>':''}</b><span dir="ltr">${esc(x.email||'')}</span><small>נרשם: ${esc(fdt(x.created))} · כניסה אחרונה: ${esc(fdt(x.lastSeen))}</small>${BL&&!me?`<button type="button" class="sbtn ${bl?'':'danger'}" data-r="${bl?'unblock':'block'}" data-uid="${esc(x.uid)}" data-mail="${esc(x.email||'')}">${bl?'✓ ביטול החסימה':'🚫 חסימה'}</button>`:''}</li>`}).join('')}</ul>
      <button type="button" class="sbtn" data-r="copy" data-what="csv">העתקת הרשימה</button><textarea hidden rows="5" dir="ltr">${esc(el._csv)}</textarea></div>`}
  catch(e){const den=e&&(e.code==='permission-denied'||/permission/i.test(e.message||''));
    let other=null;try{other=localStorage.getItem('mh.adminUid')}catch(_){}
    if(den&&other&&other!==user.uid){el.innerHTML=`<div class="rcard">${head}<p>החשבון שמחובר עכשיו (<b dir="ltr">${esc(user.email||'')}</b>) הוא לא חשבון המנהל, ולכן אין לו גישה למאגר הנרשמים.</p><p class="muted">כדי לראות את המאגר, מתנתקים ונכנסים עם חשבון המנהל.</p></div>`;return}
    el.innerHTML=`<div class="rcard">${head}${den?`<p class="rwarn">⚠️ הכללים יגדירו את החשבון שמחובר עכשיו כמנהל: <b dir="ltr">${esc(user.email||'')}</b>. אם זה לא החשבון הנכון, אל תעתיק/י את הכללים: התנתק/י והיכנס/י עם החשבון הנכון.</p><p><b>עוד צעד אחד, פעם אחת בלבד:</b> כדי שהמאגר יישמר ושרק את/ה תוכל/י לראות אותו, צריך לעדכן את כללי האבטחה ב-Firebase.</p>
      <ol><li>לוחצים כאן על <b>העתקת הכללים</b>. הכללים כבר כוללים את המזהה של החשבון שלך כמנהל.</li><li>נכנסים ל-console.firebase.google.com ובוחרים בפרויקט.</li><li>בתפריט: <b>Firestore Database</b> (פירוש: "מסד הנתונים"), ואז הלשונית <b>Rules</b> (פירוש: "כללים").</li><li>מוחקים את כל מה שכתוב שם, מדביקים, ולוחצים <b>Publish</b> (פירוש: "פרסום").</li><li>חוזרים לכאן ופותחים שוב את מאגר הנרשמים.</li></ol>
      <button type="button" class="tbtn main" data-r="copy" data-what="rules">העתקת הכללים</button><textarea hidden rows="8" dir="ltr">${esc(regRules(user.uid))}</textarea>
      <p class="muted">אם את/ה לא מנהל/ת האפליקציה, אין צורך לעשות כלום: רק המנהל יכול לראות את המאגר.</p>`:`<p>לא הצלחנו לטעון את המאגר (${esc(e&&e.code||'שגיאה')}). נסו שוב בעוד רגע.</p>`}</div>`}
}
$('acctBtn').addEventListener('click',()=>{
  if(FB&&!user){showWelcome('signin');return}
  const m=$('acctMenu');if(!m.hidden){m.hidden=true;return}
  m.innerHTML=MODE==='live'?`<b>${esc(user.displayName||'')}</b><span>${esc(user.email||'')}</span><p class="muted">הנתונים שלך פרטיים: רק את/ה יכול/ה לקרוא ולכתוב אותם. השם והמייל שלך נשמרים ברשימת הנרשמים, שרק מנהל האפליקציה רואה.</p>${isAdminDev(user.uid)?'<button class="sbtn" type="button" id="regBtn">🛡️ מאגר הנרשמים'+(ADM_UNREAD?' · ✉️ '+ADM_UNREAD:'')+'</button>':''}<button class="sbtn" type="button" id="signOut">התנתקות</button>`
    :`<b>מצב מקומי</b><p class="muted">הנתונים נשמרים רק בדפדפן הזה. כדי להתחבר עם Google ולסנכרן בין מכשירים צריך להגדיר את Firebase (ראו את קובץ ההוראות).</p>`;
  m.insertAdjacentHTML('beforeend',`<p class="muted" style="font-size:12px;opacity:.6;margin-top:8px">גרסה ${esc(String(window.APP_V||''))}</p>`);
  m.hidden=false;
});
// the admin: while the server runs an old code (or "#server" is in the address), its setup window opens by itself, once a visit
{let aiPop=false;const t=setInterval(async()=>{if(aiPop)return;try{if(!(FB&&MODE==='live'&&user&&isAdminDev(user.uid))||$('addDlg')||document.body.classList.contains('guiding'))return;
  aiPop=true;const force=/server/.test(location.hash);let old=force;if(!old){if(sessionStorage.getItem('mh.aipop'))return;const d=await INFO().doc('ai').get();const x=d&&d.exists&&d.data()||{};old=!x.url||(+x.v||1)<4}
  if(old){sessionStorage.setItem('mh.aipop','1');openAiSetup()}clearInterval(t)}catch(_){aiPop=false}},2500)}
document.addEventListener('click',e=>{const m=$('acctMenu');if(!m.hidden&&!e.target.closest('#acctMenu,#acctBtn'))m.hidden=true;if(e.target.id==='signOut'){m.hidden=true;firebase.auth().signOut()}if(e.target.id==='regBtn'){m.hidden=true;openRegistry()}if(e.target.id==='aiBtn'){m.hidden=true;openAiSetup()}});

/* ---------- start ---------- */
(()=>{
  derive();init3D();syncHud();
  setTimeout(()=>{$('hint').style.opacity=0},9000);
  showWelcome('loading');status('טוען…');renderAcct();
  if(window.FIREBASE_CONFIG&&!window.firebase){MODE='error';showWelcome('error','לא הצלחנו לטעון את רכיבי ההתחברות. בדקו את החיבור לאינטרנט ונסו שוב.');return}
  if(!FB){MODE='local';renderAcct();listen(localCol());return}
  firebase.initializeApp(window.FIREBASE_CONFIG);
  firebase.auth().getRedirectResult().catch(e=>{const m=$('authMsg');if(m&&e&&e.code)m.textContent='ההתחברות נכשלה: '+e.code});
  firebase.auth().onAuthStateChanged(u=>{
    if(u&&user&&u.uid===user.uid)return;
    stopListening();IS_BLOCKED=false;user=u||null;
    if(!u){MODE='signed-out';renderAcct();showWelcome('signin');status('לא מחובר','warn');return}
    MODE='live';renderAcct();showWelcome('loading');regTouch(u);checkBlocked(u);adminInbox(u);adminProbe(u);
    listen(firebase.firestore().collection('users').doc(u.uid).collection('docs'));
  });
})();
})();
