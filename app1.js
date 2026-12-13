
const $=id=>document.getElementById(id);
const G=["Бриллиант","Тамаша","Үздік","Өте жақсы","Жақсы","Дәлсіздік","Қателік","Олақ қате"],GM=["!!","!","","","","?!","?","??"];
// Ереже, бағалау және іздеу — engine.js ішінде.
const {init,cl,legal,mov,root,think,wp}=TZ;
const tick=()=>new Promise(r=>setTimeout(r,12));

// Қозғалтқыш бөлек Web Worker-де жүреді: браузер қатпайды, сондықтан
// «Толық күш» деңгейі бірнеше секунд терең ойлай алады.
// Өлшеу: бірдей қозғалтқыш 5 есе көп ойласа — өзінің жылдам нұсқасынан
// 8 партияда 6:2 ұтады. Сондықтан деңгейлер нақты тереңдікке жететіндей
// уақыт береді (іздеу бөлек Worker-де, бет қатпайды).
const LV=[{n:'Жылдам',ms:800,d:24},{n:'Шебер',ms:3000,d:40},{n:'Толық күш',ms:12000,d:64}];
let lvl=2,WK=null,wkId=0,wkPend=null;

/* Уақыт бақылауы: бюллет, блиц, рапид, классика. Сағат бірінші жүрістен басталады. */
let CK=null;
function clkFmt(ms){ms=Math.max(0,ms);const s=Math.ceil(ms/1000),h=Math.floor(s/3600),m=Math.floor(s%3600/60),r=s%60;
 return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(r).padStart(2,'0')}
function clkRender(){const el=$('clk');if(!el)return;el.hidden=!CK;if(!CK)return;
 const lab=s=>s===me?'Сіз':on();
 const cell=s=>{const low=CK.t[s]<=10000?'color:#c0392b;':'';const now=s===CK.run?'background:var(--seg,#efeff3);font-weight:600;':'';
  return `<span style="display:inline-flex;gap:8px;align-items:center;padding:6px 10px;border:1px solid var(--bd,#dcdce2);border-radius:10px;font-variant-numeric:tabular-nums;${now}${low}"><b>${esc(lab(s))}</b><span>${clkFmt(CK.t[s])}</span></span>`};
 el.innerHTML=`<div class="row" style="margin:8px 0 4px">${cell(0)}${cell(1)}</div>`}
function clkStop(){if(CK&&CK.tid){clearInterval(CK.tid);CK.tid=0}if(CK)CK.run=-1}
function clkLose(side){if(!CK||g.over)return;clkStop();g.over=true;g.tmo=side;busy=false;src='';show()}
function clkTick(){if(!CK||CK.run<0)return;const n=performance.now();CK.t[CK.run]-=n-CK.last;CK.last=n;
 if(CK.t[CK.run]<=0){CK.t[CK.run]=0;clkRender();clkLose(CK.run);return}clkRender()}
function clkStart(side){if(!CK||g.over)return;CK.run=side;CK.last=performance.now();if(!CK.tid)CK.tid=setInterval(clkTick,200);clkRender()}
function clkAfterMove(side){if(!CK||g.over)return;CK.n++;if(CK.n>1)CK.t[side]+=CK.inc;clkStart(1-side)}
function clkSetup(){clkStop();const v=mode==='play'&&$('tc')?$('tc').value:'';CK=null;
 if(v){const p=v.split('+'),b=Math.max(1,+p[0]||3)*60000,i=Math.max(0,+p[1]||0)*1000;CK={base:b,inc:i,t:[b,b],run:-1,tid:0,n:0}}
 clkRender();
 // Сағат бірінші жүрістен (ақтың кезегінен) басталады: ойын басталысымен жүреді.
 if(CK&&!g.over)clkStart(g.turn);tcNote()}
function worker(){if(WK)return WK;try{
  const url=new URL('engine.js',location.href).href;
  const code='importScripts('+JSON.stringify(url)+');self.onmessage=function(ev){var d=ev.data,r=TZ.think(d.s,d.ms,d.d,function(p){self.postMessage({id:d.id,p:p})},d.ex);self.postMessage({id:d.id,r:{l:r,dp:r.depth,n:r.nodes,t:r.ms}})};';
  WK=new Worker(URL.createObjectURL(new Blob([code],{type:'text/javascript'})));
  WK.onmessage=ev=>{const m=ev.data,w=wkPend;if(!w||w.id!==m.id)return;
   if(m.p){if(w.prog)w.prog(m.p);return}wkPend=null;const r=m.r||{},a=(r.l||[]).slice();a.depth=r.dp;a.nodes=r.n;a.ms=r.t;w.res(a)};
  WK.onerror=()=>{WK=false;const w=wkPend;wkPend=null;if(w)w.res(null)};
 }catch(e){WK=false}
 return WK}
function thinkDeep(s,ms,d,prog,ex){const w=worker();
 // Worker жоқ болса іздеу беттің өзінде жүреді — ұзақ уақыт берілмейді.
 if(!w)return Promise.resolve(think(s,Math.min(ms,1200),d));
 return new Promise(res=>{const id=++wkId;let done=false;
  // Worker жауап бермей қалса бет «ойланып жатыр» күйінде қатпайды:
  // күтуші тоқтатылады, Worker жабылып, келесі жүрісте қайта жасалады.
  const to=setTimeout(()=>{if(done)return;done=true;if(wkPend&&wkPend.id===id)wkPend=null;WK=null;try{w.terminate()}catch(e){}res(null)},Math.max(5000,ms*3+2500));
  wkPend={id,prog,res:r=>{if(done)return;done=true;clearTimeout(to);res(r)}};
  try{w.postMessage({id:id,s:s,ms:ms,d:d,ex:!!ex})}catch(e){done=true;clearTimeout(to);wkPend=null;res(null)}})}

let mode='play',g=init(),hist=[],busy=false,A=null,cur=0,me=0,cp='',src='',lastF=-1,learned=null,P={},FORCE=null,OPENS=[];
try{P=JSON.parse(localStorage.getItem('jq_pl')||'{}')}catch(e){}
// Оқу қорының нұсқасы: ескі (жеңілмеген партиялар да араласқан) қор қайта жиналмайды.
const BKV=2;let BK={g:0,b:{},v:BKV},BKErr='';
try{const x=JSON.parse(localStorage.getItem('jq_bk'));if(x&&x.b&&x.v===BKV)BK=x}catch(e){}
/* Сақтау: браузер жады (localStorage) шектеулі. Көп файл үйретсе, жад толады
   да, қор үнсіз жоғалады. Сондықтан жад толса, ең аз қолданылған
   позициялар қысқартылып, қайта сақталады, ал хабар панельде көрінеді. */
const bsv=()=>{BKErr='';
 try{localStorage.setItem('jq_bk',JSON.stringify(BK));return}catch(e){}
 const ks=Object.keys(BK.b).map(k=>[k,Object.values(BK.b[k]).reduce((a,b)=>a+b,0)]).sort((a,b)=>b[1]-a[1]);
 const keep=Math.max(2000,Math.floor(ks.length*0.6));
 for(const x of ks.slice(keep))delete BK.b[x[0]];
 try{localStorage.setItem('jq_bk',JSON.stringify(BK));BKErr='Жад толды: ең аз қолданылған '+(ks.length-keep)+' позиция қысқартылды.'}
 catch(e){BKErr='Жад толы — үйренген қор сақталмады.'}};
const key=s=>s.p.join()+'|'+s.k+'|'+s.t+'|'+s.turn,esc=s=>s.replace(/[&<>\"]/g,c=>'&#'+c.charCodeAt(0)+';'),on=()=>mode==='on'?(OPP||'Қарсылас'):cp&&P[cp]?cp:'Қозғалтқыш';
const sv=()=>{try{localStorage.setItem('jq_pl',JSON.stringify(P))}catch(e){}};
// Ботқа қарсы аяқталған партиялардың есебі: жеңіс үлесі осы браузерде сақталады.
const BSTK='jq_bst';let BS={g:0,w:0,d:0,l:0};
try{const x=JSON.parse(localStorage.getItem(BSTK));if(x&&typeof x.g==='number')BS={g:+x.g||0,w:+x.w||0,d:+x.d||0,l:+x.l||0}}catch(e){}
function recB(r){BS.g++;if(r==='w')BS.w++;else if(r==='l')BS.l++;else BS.d++;try{localStorage.setItem(BSTK,JSON.stringify(BS))}catch(e){}showB()}
function showB(){const el=$('bst');if(!el)return;const g=BS.g,wr=g?Math.round(BS.w/g*100):0,dr=g?Math.round(BS.d/g*100):0;
 el.innerHTML='<div class="stat"><span>Партия</span><b>'+g+'</b></div>'+'<div class="stat"><span>Жеңіс</span><b>'+BS.w+'</b></div>'+'<div class="stat"><span>Тең</span><b>'+BS.d+'</b></div>'+'<div class="stat"><span>Жеңіліс</span><b>'+BS.l+'</b></div>';
 $('bstBar').hidden=!g;$('bstWr').textContent=wr+'%';$('bstWrBar').style.width=wr+'%';
 $('bstNote').textContent=g?'Ботқа қарсы '+g+' партия: жеңіс '+wr+'%, тең '+dr+'%, жеңіліс '+(100-wr-dr)+'%. Пайыз әр аяқталған партиядан кейін жаңарады.':"Ботпен партия аяқталғанда нәтиже осында жиналып, жеңіс үлесі өлшенеді."}
showB();
function fillSel(){$('sel').innerHTML=Object.keys(P).map(n=>`<option>${esc(n)}</option>`).join('')||'<option value="">Ойыншы жоқ</option>'}

let LP=null;
function setLM(s,i){const f=s.turn*9+i,n=s.p[f],pa=[];lastF=f;if(n===1)pa.push((f+1)%18);else for(let k=0;k<n;k++)pa.push((f+k)%18);LP={f,pa,last:pa[pa.length-1]}}
function lmText(){if(lastF<0||!LP)return'';const mine=(LP.last<9)===(me===0);return `<div class="lm">Соңғы жүріс: ${LP.f%9+1}-отау → соңғы құмалақ ${LP.last%9+1}-отауға (${mine?'сіздің':'қарсыластың'}) түсті</div>`}
function dots(n,add=0,red=0){if(!n)return'';const d=11,g=2,OX=[0,3,-3,2,-2,3],OY=[0,4,2,6,3,5];let h='';
 for(let k=0;k<n;k++){const sl=k%10,ly=Math.floor(k/10)%6,x=(sl%2)*(d+g)+OX[ly]+3,y=Math.floor(sl/2)*(d+g)+OY[ly];
  h+=`<i class="${k===n-1&&red?'rd':k>=n-add?'nw':''}" style="left:${x}px;bottom:${y}px"></i>`}
 return `<div class="ds" style="--d:${d}px">${h}</div>`}
function board(s,click){const o=me*9;
 const cell=(i,mine,top)=>{const tz=s.t.indexOf(i)>=0,n=s.p[i],L=lastF>=0&&LP?LP:null,add=L?L.pa.filter(x=>x===i).length:0,red=!!L&&L.last===i&&!tz;
  const pit=`<button class="pit${tz?' tz':''}${i===lastF?' mk':''}${add?' sw':''}${red?' ld':''}" data-i="${i%9}" ${click&&mine&&n>0?'':'disabled'}><small>${i%9+1}</small>${tz?'<u></u>':dots(n,Math.min(add,n),red&&n>0?1:0)}</button>`,num=`<div class="nm">${tz?0:n}</div>`;
  return `<div>${top?num+pit:pit+num}</div>`};
 const T=[8,7,6,5,4,3,2,1,0].map(j=>cell((o+9+j)%18,0,1)).join(''),B=[0,1,2,3,4,5,6,7,8].map(j=>cell(o+j,1,0)).join('');
 const nt=mode==='an'?'Ойыншы 2':on()+' ('+(me?'ақ':'қара')+')',nb=mode==='an'?'Ойыншы 1':'Сіз ('+(me?'қара':'ақ')+')';
 $('bd').innerHTML=`<div class="bo"><div class="pb"><span>${esc(nt)}</span><span>қазан <b>${s.k[1-me]}</b></span></div><div class="gr">${T}</div><div class="gr" style="margin-top:6px">${B}</div><div class="pb" style="padding:8px 6px 2px"><span>${nb}</span><span>қазан <b>${s.k[me]}</b></span></div>${lmText()}</div>`}
function show(){
 if(CK&&(g.over||mode!=='play'))clkStop();
 if(mode!=='an'){if(mode==='play'&&g.over&&learned!==hist){learned=hist;const w=g.k[0]>g.k[1]?0:g.k[1]>g.k[0]?1:-1;if(w>=0&&hist.length&&g.tmo==null){learn(BK,[hist.map(p=>({p}))],w,{q:1});bsv();sbPush(hist.join(''));src=(src?src+' ':'')+'Партия кітапханаға қосылды.'}
  if(hist.length)recB(g.tmo!=null?(g.tmo===me?'l':'w'):(g.k[me]>81?'w':g.k[1-me]>81?'l':'d'))}board(g,!busy&&!g.over&&g.turn===me);
  const endTxt=g.tmo!=null?(g.tmo===me?'Уақыт бітті — '+on()+' жеңді. ':on()+' уақыты бітті — сіз жеңдіңіз. '):(g.k[me]>81?'Жеңдіңіз! ':g.k[1-me]>81?on()+' жеңді. ':'Тең ойын. ');
  $('stt').textContent=g.over?endTxt+`Есеп ${g.k[me]}:${g.k[1-me]}`:busy?on()+' ойланып жатыр…':g.turn===me?'Жүріс сіздікі. Отауды таңдаңыз.':on()+' жүрісін күтіңіз…';
  if(CK)clkRender();
  if(mode==='on'&&seat<0)$('stt').textContent='Көрермен режимі: тек қарап отырсыз.';
  $('inf').innerHTML=mode==='on'?`<div class="note">${esc(onMsg)}</div>`:src?`<div class="note">${src}</div>`:'';$('res').innerHTML=''}
 else if(A){if(cur)setLM(A.st[cur-1],A.pl[cur-1].i-1);else{lastF=-1;LP=null}board(A.st[cur],false);drawA()}
 else{lastF=-1;board(init(),false);$('stt').textContent='Партияны талдаңыз, тақта осында ашылады.';$('inf').innerHTML='';$('res').innerHTML=''}}
$('bd').onclick=async e=>{const b=e.target.closest('.pit');if(!b||mode==='an'||busy||g.over||g.turn!==me||(mode==='on'&&(seat<0||MST!=='playing')))return;
 const i=+b.dataset.i;hist.push(i+1);setLM(g,i);mov(g,i);src='';if(mode==='on'){sendMv();return show()}if(g.over)return show();if(mode==='play')clkAfterMove(me);await bot()};
/* Уақыт бақылауына бейімделу: 0 — классика, 1 — рапид/блиц, 2 — бюллет.
   Жылдам ойында бот дебютті кітаптан бірден алады да, аз ойланады:
   сағатты ұзақ іздеуге жұмсамайды. */
function tcFast(){if(!CK)return 0;const b=CK.base||0;return b<=3*60000?2:b<=10*60000?1:0}
async function bot(){busy=true;if(CK&&!g.over&&CK.run<0)clkStart(g.turn);show();await tick();let pk=null;const fst=mode!=='on'&&!hist.length,TF=tcFast();
 const gg=g,mm=mode;
 if(FORCE&&hist.length<FORCE.length&&g.turn!==me){const p=FORCE[hist.length]-1;if(legal(g).includes(p))pk=p}
 // Кітап бірінші жүрістен бастап қолданылады: үйретілген ойынның бастапқы
 // жүрісі кездейсоқ «4 немесе 7»-ге ауыстырылмайды. Кездейсоқ бастама тек
 // кітапта бұл позиция болмағанда ғана алынады.
 const B=cp?P[cp]&&P[cp].b[key(g)]:BK.b[key(g)]||SH.b[key(g)];
 let fromBook=false,bc=null;
 if(pk==null&&B){const e=Object.entries(B).filter(([i])=>g.p[g.turn*9+ +i-1]>0),t=e.reduce((a,x)=>a+x[1],0);
  if(t){
   // Ойыншының өз үлгісінде (cp) қозғалтқыш тексерілмейді: сол ойыншының
   // үйреншікті жүрістері қайталанады. Кітапты (BK) болса қозғалтқыш тексереді.
   if(cp||(TF&&hist.length<40)){let r=Math.random()*t;for(const x of e){r-=x[1];if(r<=0){pk=+x[0]-1;break}}if(pk==null)pk=+e[0][0]-1;fromBook=true;
    src=cp?`${esc(cp)} бұл позицияда ${t} рет ойнаған (оның ойындарынан).`:`${TF===2?'Бюллет':'Блиц'}: дебют кітаптан бірден ойналды (${hist.length+1}-жүріс).`}
   else bc=e.map(x=>({i:+x[0]-1,w:+x[1]}))}}
 if(pk==null&&!bc&&fst)pk=Math.random()<.5?3:6;
 if(pk==null){const cf=LV[lvl]||LV[2];let dp=cp?18:cf.d,ms=cp?700:cf.ms;
  // Жылдам ойында тереңдік, уақыт және сағат үлесі азаяды: жүріс тез шығады.
  if(TF){dp=Math.min(dp,TF===2?12:16);ms=Math.min(ms,TF===2?200:600)}
  if(CK){const rem=CK.t[1-me];ms=Math.max(60,Math.min(ms,rem*(TF?0.08:0.4)))}
  let sc=await thinkDeep(cl(g),ms,dp,pp=>{if(pp&&pp.d>1&&busy)$('stt').textContent=on()+' ойланып жатыр… тереңдік '+pp.d+' · '+(pp.ms/1000).toFixed(2).replace('.',',')+' с'});
  if(!sc||!sc.length)sc=think(g,Math.min(ms,500),dp);
  // Іздеу нәтижесіз қалса да бот жүріссіз қалмайды (беттің қатып қалуы осыдан болған).
  if(!sc||!sc.length)sc=legal(g).map(i=>({i,v:0}));
  if(g.over||g!==gg||mode!==mm){busy=false;return}
  sc.sort((a,b)=>b.v-a.v);
  let bb=bc?bookBest(sc,bc):null;
  if(bb){pk=bb.i;fromBook=true;src=`Жүріс үйретілген кітаптан: ${bc.length} үйретілген жүрістің ішінен қозғалтқыш ең жақсысын таңдады.`}
  if(pk==null){let c=sc[0];if(cp||lvl===0){const nr=sc.filter(x=>x.v>=sc[0].v-60);c=nr[Math.random()*nr.length|0]}pk=c.i;src=cp&&P[cp]?`Бұл позиция ${esc(cp)} ойындарында жоқ, қозғалтқыш ойнады.`:'';
   if(bc)src=(src?src+' ':'')+'Кітаптағы жүрістер қозғалтқыш таңдауынан әлсіз — қозғалтқыш ойнады.'}
  if(sc.depth)src+=(src?' ':'')+`Тереңдік: ${sc.depth}`+(sc.nodes?` · ${Math.round(sc.nodes/1000)} мың түйін`:'')+'.'}
 if(fst&&!fromBook)src='Жаңа партия 4 немесе 7 отаудан басталады.';
 hist.push(pk+1);setLM(g,pk);mov(g,pk);busy=false;if(mode==='play'&&!g.over)clkAfterMove(1-me);show()}
document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>setMode(b.dataset.m));
function setMode(m){mode=m;['stt','bd','inf','res'].forEach(x=>$(x).hidden=false);document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.m===m));
 $('pan').hidden=m!=='an';$('ppl').hidden=m==='an'||m==='on';$('po').hidden=m!=='on';$('lv').hidden=m==='pl';if($('tc'))$('tc').hidden=m!=='play';$('pp').hidden=m!=='pl';if($('bk'))$('bk').hidden=m!=='play';$('ec').hidden=m!=='play';
 if(m==='pl'){cp=$('sel').value;me=+$('sd').value;$('pm').textContent=cp&&P[cp]?`${cp}: ${P[cp].g} партия негізінде ойнайды.`:'Алдымен «Ойыншы қосу» арқылы ойыншының партияларын енгізіңіз.'}else{cp='';me=m==='play'?+$('ec').value:m==='on'?Math.max(seat,0):0}
 if(m!=='an'&&m!=='on'){g=init();hist=[];busy=false;src='';lastF=-1}
 clkSetup();
 if((m==='play'||m==='pl')&&me===1)bot();else show();if(m==='on')lobbyUI();else stopPoll()}
$('nw').onclick=()=>{FORCE=null;g=init();hist=[];busy=false;src='';lastF=-1;if(mode==='play')clkSetup();if(me===1)bot();else show()};
if($('tc'))$('tc').onchange=()=>$('nw').onclick();
$('lv').onclick=()=>{lvl=(lvl+1)%LV.length;$('lv').textContent='Деңгей: '+LV[lvl].n;$('nw').onclick()};
// Уақыт таңдалғанда бот сол режимге бейімделеді (блицте дебютті тез ойнайды).
function tcNote(){const el=$('tcn');if(!el)return;const TF=tcFast();
 el.textContent=TF?(TF===2?'Бюллет':TF===1?'Блиц/рапид':'Классика')+': бот дебютті кітаптан тез ойнайды, әр жүріске аз уақыт жұмсайды.':''}
$('toan').onclick=()=>{$('rec').value=hist.join(' ');setMode('an');run()};
$('ex').onclick=()=>{let s=init(),m=[];for(let k=0;k<36&&!s.over;k++){const l=legal(s),i=l[Math.random()*l.length|0];m.push(i+1);mov(s,i)}$('rec').value=m.join(' ');run()};
$('go').onclick=run;
$('fl').onchange=e=>{const f=e.target.files[0];if(f)f.text().then(t=>{$('rec').value=t;run()})};

// Оқу қорын басқару: тазалау, .txt файлдан үйрету, book.json қосу.
function bookNote(){const el=$('bkn');if(!el)return;
 el.textContent='Оқу қоры: '+Object.keys(BK.b).length+' позиция, '+BK.g+' партия. Бот осы қорды «Ботқа қарсы» ойында қолданады.'+(BKErr?' ⚠ '+BKErr:'')}
/* .txt файлдан үйрету: PlayOK сияқты партия жазбаларын оқиды.
   Әр жүріс «43(10)», «44X» түрінде келеді: бірінші цифр — отау нөмірі,
   жақшадағы уақыт пен «X» белгісі оқуға керек емес.
   Партиялар бос жолмен не тақырып жолдарымен ([Event ...]) бөлінеді. */
function txtGames(text){const out=[];let block=[];
 const flush=()=>{if(block.length>=4)out.push(block.slice(0,400));block=[]};
 for(const raw of String(text||'').split(/\r?\n/)){
  const line=raw.replace(/\(\s*\d+\s*\)/g,' ').replace(/\[[^\]]*\]/g,' ').replace(/\{[^}]*\}/g,' ').trim();
  if(!line){flush();continue}
  for(let t of line.split(/\s+/)){
   if(/^\d+[.\-]+$/.test(t))continue;              // «1.» — жүріс нөмірі
   if(/^\d+[-/]\d+/.test(t)){if(block.length)flush();continue} // «1-0» — нәтиже
   t=t.replace(/^\d+[.)]+/,'');
   if(!/^[1-9]\d{0,2}[xX×]?$/.test(t))continue;
   block.push(+t[0])}
 }
 flush();return out}
/* Дебюттерді Supabase-қа сақтау. Үйретілген партия жолы `games` кестесіне
   цифрлар қатарымен («434467…») жазылады. Сайт ашылғанда сол жолдардың
   басы (дебют бөлігі) қайта оқылып, оқу қорына қосылады — бот оларды
   «Жаңа дебюттер» тізімінде ұсынып, дебют ретінде ойнай алады. */
const SBU='https://iygzrmtafvkggtcnkybo.supabase.co',SBK='sb_publishable_93C21ltcbaPoWGcTKM02cg_Fy9hm0qG';
const sbdh=()=>({apikey:SBK,'Content-Type':'application/json'});
let DBS=[];
async function sbSaveDebut(lines){if(!SBU||!lines||!lines.length)return {ok:0,msg:''};
 let ok=0,err='';
 for(const l of lines.slice(0,10)){if(!l||l.length<4)continue;
  try{const r=await fetch(SBU+'/rest/v1/debuts',{method:'POST',headers:{...sbdh(),Prefer:'return=minimal'},body:JSON.stringify({moves:l.join('')})});
   if(r.ok)ok++;else{err=r.status+' '+(await r.text()).slice(0,80);break}
  }catch(e){err='желі: '+e.message;break}}
 return {ok,msg:ok?ok+' дебют Supabase-қа сақталды (келесі ашқанда дебют тізімінде тұрады)':'Supabase-қа сақталмады'+(err?' ('+err+')':'')}}
/* Сақталған дебюттерді қайта оқу: тек алғашқы DB_MOVE жүрісі кітапқа
   қосылады (қозғалтқыш бағасыз, салмағы 1) — бет тез ашылады. */
async function sbLoadDebut(){if(!SBU)return 0;const DB_MOVE=36,PAGE=500,MAX=5000;
 let last=0;try{last=+localStorage.getItem('jq_sbn')||0}catch(e){}
 try{
  // Барлық дебют оқылады: бұрын бір сұраныс 40 жазбамен шектеліп,
  // тізімде тек солар тұратын. Енді бет-бетімен (500) соңына дейін алынады.
  const all=[];
  for(let off=0;off<MAX;off+=PAGE){
   const r=await fetch(SBU+'/rest/v1/debuts?select=id,moves&id=gt.'+last+'&order=id.asc&limit='+PAGE+'&offset='+off,{headers:sbdh()});
   const a=await r.json();if(!Array.isArray(a)||!a.length)break;
   all.push(...a);if(a.length<PAGE)break}
  if(!all.length)return 0;
  let n=0,top=last;
  for(const x of all){if(x.id>top)top=x.id;
   const mv=String(x.moves||'').split('').map(Number).filter(p=>p>=1&&p<=9);
   if(mv.length<4)continue;
   DBS.push(mv);
   const s=init(),seq=[];
   for(const p of mv.slice(0,DB_MOVE)){if(s.over)break;if(s.p[s.turn*9+p-1]<=0)break;seq.push([key(s),p]);mov(s,p-1)}
   if(seq.length<4)continue;
   for(const[k,p]of seq){const o=BK.b[k]||(BK.b[k]={});o[p]=(o[p]||0)+1;n++}
   BK.g++}
  try{localStorage.setItem('jq_sbn',String(top))}catch(e){}
  openList();if(n){bsv();bookNote()}
  return n}catch(e){return 0}}
function learnTxt(text){const gs=txtGames(text);let mv=0,sw=0,sb=0,sc=0,skip=0;const lines=[];
 for(const gm of gs){const rr=igLearn(gm);mv+=rr.mv;sw+=rr.w||0;sb+=rr.b||0;sc+=rr.cut||0;if(!rr.mv)skip++;else lines.push(gm)}
 bsv();openList();bookNote();
 return{games:gs.length,mv,sw,sb,sc,skip,lines}}
$('tcl').onclick=()=>{BK={g:0,b:{},v:BKV};bsv();openList();bookNote();const el=$('txst');if(el)el.textContent='Оқу қоры тазаланды.'};
const TXF=$('txf');
if(TXF)TXF.onchange=e=>{const fs=Array.from(e.target.files||[]);if(!fs.length)return;
 $('txq').textContent=fs.length+' файл таңдалды';$('txst').textContent='Оқылуда…';
 (async()=>{let games=0,mv=0,sw=0,sb=0,sc=0,skip=0;const fail=[],lines=[];
  for(const f of fs){try{const r=learnTxt(await f.text());games+=r.games;mv+=r.mv;sw+=r.sw;sb+=r.sb;sc+=r.sc;skip+=r.skip;lines.push(...r.lines)}catch(err){fail.push(f.name)}}
  $('txst').textContent=(games?`Үйренді: ${fs.length-fail.length} файл, ${games} партия, ${mv} жүріс (ақ ${sw}, қара ${sb})`:'Партия табылмады — файлды тексеріңіз.')
   +(sc?' · жазбадағы ережеге сай емес '+sc+' жүріс өткізілді':'')
   +(skip?' · '+skip+' партия қабылданбады':'')+(games?' · дебют тізімі жаңарды («Жаңа дебюттер»)':'')+(fail.length?' · ашылмаған файл: '+fail.join(', '):'');
  if(lines.length){$('txst').textContent+=' · сақталуда…';
   const r=await sbSaveDebut(lines);$('txst').textContent+=' · '+r.msg}
  TXF.value=''})()};

function parse(t){const out=[];for(const ln of t.split(/\n/)){if(/[^\d\s.,;)xX×-]/.test(ln))continue;let tk=ln.replace(/[,;]/g,' ').trim().split(/\s+/).filter(Boolean);
 if(tk.length>=3&&/^\d+[.)]?$/.test(tk[0])&&parseInt(tk[0])===Math.floor(out.length/2)+1)tk.shift();
 for(let x of tk){x=x.replace(/^\d+[.)]+/,'');const m=x.match(/^([1-9])([1-9])?([xX×])?$/);if(m)out.push({p:+m[1],d:m[2]?+m[2]:0,x:!!m[3]})}}return out}
async function run(){const mv=parse($('rec').value);if(!mv.length){$('msg').textContent='Жүрістер табылмады. Отау нөмірлерін (1–9) жазыңыз.';return}
 $('go').disabled=true;let s=init();const st=[s],pl=[];let err='';
 // Барлық позицияға бірдей уақыт: бағалар өзара салыстырмалы болуы үшін.
 const budget=Math.max(180,Math.min(700,Math.round(4200/Math.max(6,mv.length))));
 for(let k=0;k<mv.length;k++){const i=mv[k].p-1;
  if(s.over||s.p[s.turn*9+i]<=0){err=`${k+1}-жүріс (отау ${mv[k].p}) ережеге сай емес: отау бос немесе партия аяқталған. Талдау осы жерде тоқтады.`;break}
  $('msg').textContent=`Талдауда: ${k+1} / ${mv.length}`;await tick();
  const pos=cl(s);
  let sc=await thinkDeep(pos,budget,24,null,true);
  if(!sc||!sc.length)sc=think(pos,budget,24,null,true);
  if(!sc||!sc.length){err='Қозғалтқыш бұл позицияны бағалай алмады.';break}
  sc.sort((a,b)=>b.v-a.v);
  // sc — жүріс жасайтын жақтың көзімен. Барлық бағаны ақ (1-ші) көзқарасына аударамыз.
  const flip=s.turn===1,val=x=>flip?-x.v:x.v;
  const best=sc[0],bw=val(best),wb=wp(bw),pv=sc.find(x=>x.i===i)||best,pw=val(pv),w2=wp(pw);
  const loss=Math.max(0,wb-w2),dcp=Math.max(0,bw-pw),isBest=i===best.i||loss<0.2;
  const gap=sc[1]?Math.max(0,wb-wp(val(sc[1]))):0;
  // Баға айырмасы пайызбен ЖӘНЕ сантиқазанмен тексеріледі: ұсақ тербеліс
  // «қате» деп белгіленбейді, сондықтан дұрыс жүріс қате болып көрінбейді.
  let q;
  if(isBest)q=gap>=15&&wb>=42?0:2;
  else if(loss<1.5&&dcp<120)q=1;
  else if(loss<3.5&&dcp<180)q=2;
  else if(loss<6)q=3;
  else if(loss<10)q=4;
  else if(loss<17)q=5;
  else if(loss<27)q=6;
  else q=7;
  const f=s.turn*9+i,nn=s.p[f],ld=(nn===1?f+1:f+nn-1)%18,wt=s.t[s.turn],s2=mov(cl(s),i),bad=(mv[k].d&&mv[k].d!==ld%9+1)||(mv[k].x&&s2.t[s.turn]===wt);
  pl.push({i:mv[k].p,b:best.i+1,q,w:w2,wb,who:s.turn,bad,loss,depth:sc.depth||0});s=s2;st.push(s)}
 A={st,pl,err,ms:budget};cur=st.length-1;$('go').disabled=false;
 const nb=pl.filter(x=>x.bad).length;$('msg').textContent=err||`Дайын: ${pl.length} жүріс талданды (әр позицияға ${budget} мс). Барлық жүріс бір тереңдікте, бір бағалаумен салыстырылды.`+(nb?` ⚠ ${nb} жүріс жазбамен сәйкес келмейді (соңғы отау немесе тұздық).`:'');show()}
function drawA(){const{st,pl}=A,n=pl.length;
 // wb — ақтың жеңіс мүмкіндігі (ақ көзқарасында сақталады).
 const w1=cur>0&&pl[cur-1]?pl[cur-1].wb:n&&pl[n-1]?pl[n-1].wb:50;
 $('stt').textContent=cur===0?'Бастапқы позиция':`${cur}-жүрістен кейінгі позиция`;
 let h=`<div class="bar"><div style="width:${w1.toFixed(0)}%"></div></div><div class="note">Бірінші ойыншының жеңіс мүмкіндігі: ${w1.toFixed(0)}%</div>
 <div class="row"><button class="btn g" onclick="mvTo(cur-1)">◀</button><button class="btn g" onclick="mvTo(cur+1)">▶</button>`;
 if(cur<n)h+=`<span class="note">Келесі: отау ${pl[cur].i}${pl[cur].b!==pl[cur].i?`, қозғалтқыш ұсынады: отау ${pl[cur].b}`:' — қозғалтқыш та осыны таңдайды'} · жоғалтқан үлесі ${pl[cur].loss.toFixed(1)}%</span>`;
 $('inf').innerHTML=h+'</div>';
 const cnt=Array(8).fill(0);pl.forEach(x=>cnt[x.q]++);
 const last=st[st.length-1],k0=last.k[0],k1=last.k[1],win=k0>k1?0:k1>k0?1:-1;
 const bads=pl.filter(x=>x.q>=7).length,mis=pl.filter(x=>x.q===6).length;
 const cntSide=w=>pl.filter(x=>x.who===w&&x.q>=6).length;
 const gate=win>=0&&!bads&&mis<=2;A.gate=gate;
 const gateMsg=win<0?'Тең ойын: оқу қорына тек жеңген жақтың жүрістері жазылады.':gate?'Партия сапасы жақсы: «Дебют ретінде үйрету» дұрыс жүрістерді ғана қорға қосады.':`Партияда ${bads} өрескел қате, ${mis} қателік бар — дебют ретінде үйретілмейді.`;
 $('res').innerHTML=`<div class="chips">${cnt.map((c,q)=>c?`<span><b>${c}</b> ${G[q]}</span>`:'').join('')}</div>`
 +`<div class="note">1-ші ойыншы: ${cntSide(0)} қате/олақ · 2-ші ойыншы: ${cntSide(1)} қате/олақ · ең үлкен жоғалту ${Math.max(0,...pl.map(x=>x.loss)).toFixed(1)}%</div>`
 +`<div class="list">`+pl.map((x,k)=>`<div class="mv${cur===k+1?' on':''}" onclick="mvTo(${k+1})"><span>${Math.floor(k/2)+1}.${k%2?'..':''}</span><span>отау ${x.i}${x.bad?' ⚠':''}</span><span class="bd g${x.q}">${GM[x.q]} ${G[x.q]}</span><small>${x.w.toFixed(0)}%</small></div>`).join('')+'</div>'
 +`<div class="row"><button class="btn g" onclick="learnA()">Дебют ретінде үйрету</button></div><div class="note" id="lan">${gateMsg}</div>`+(A.err?`<p class="note">${A.err}</p>`:'')}
function mvTo(k){if(!A)return;cur=Math.max(0,Math.min(A.st.length-1,k));show()}
$('sel').onchange=$('sd').onchange=()=>setMode('pl');
$('ec').onchange=()=>setMode('play');
$('pa').onclick=()=>{const n=$('pn').value.trim().slice(0,30),sd=+$('ps').value,gs=$('pg').value.split(/\n\s*\n/).map(parse).filter(a=>a.length);
 if(!n||!gs.length){$('pm').textContent='Атын және кемінде бір партияны жазыңыз.';return}
 const pl=P[n]||(P[n]={g:0,b:{}});const{mv,cut}=learn(pl,gs,sd);
 sv();fillSel();$('sel').value=n;setMode('pl');$('pm').textContent=`${n}: ${gs.length} партия, ${mv} жүріс қосылды.`+(cut?` ${cut} партия ереже қатесінен ерте тоқтады.`:'')+' Енді ойнаңыз.';
 $('pn').value=$('pg').value=''};
function learn(st,gs,sd,opt){let mv=0,cut=0,sk=0;const book=st===BK||st===SH,qf=!!(book&&opt&&opt.q),
 // all — суреттен үйрету: нақты адам ойнаған жазба
 // толық оқылады (екі жақ та, партия аяқталмаса да), ал дана жүрістер өткізіледі.
 all=!!(book&&opt&&opt.all);
 for(const a of gs){let s=init(),e=[];
  for(const m of a){if(s.over||s.p[s.turn*9+m.p-1]<=0){if(all&&!s.over){sk++;continue}cut++;break}
   if(book||sd===2||s.turn===sd)e.push([key(s),m.p,s.turn,m.ok!==false,all||qf?cl(s):null]);mov(s,m.p-1)}
 const w=s.over?(s.k[0]>s.k[1]?0:s.k[1]>s.k[0]?1:-1):-2;
 // Оқу қорына, әдетте, тек жеңіспен аяқталған партияның жеңген жағының жүрістері жазылады.
 // Ал «бәрін оқу» режимінде (all) екі жақ та жазылады: бот қарсылас болып та сол
 // жазбаны ойнауы керек, ал жазба ортасында бір цифр қате болса — тоқтамай, қалғаны оқылады.
 if(book&&!all&&w<0)continue;
 st.g++;
 for(const[k,p,t,ok,pos]of e){if(book&&!all&&t!==w)continue;if(book&&!all&&!ok)continue;
  const good=all?(!pos||goodMove(pos,p-1)):true;
  if(!all&&qf&&pos&&!goodMove(pos,p-1))continue;const o=st.b[k]||(st.b[k]={});
  o[p]=(o[p]||0)+(all?(good?3:1)+(w===t?1:0):(book?3:1));mv++}}return{mv,cut,sk}}
// Жүріс статикалық баға бойынша үздік бағадан 160 сантиқазаннан артық жоғалтпаса — «дұрыс».
// root() бағасы жүріс жасайтын жақтың көзімен келеді, сондықтан айналдыру қажет емес.
function goodMove(s,i){const sc=root(s,1);if(!sc.length)return true;const p=sc.find(x=>x.i===i);return !p||sc[0].v-p.v<=160}
/* Үйретілген жүрістер ішінен қозғалтқыш бағасы бойынша ең жақсысын таңдайды.
   Бұрын жүріс салмақ бойынша кездейсоқ алынатын: үйретілген партиядағы қате
   жүріс те ойналып, кітап ойынды нашарлататын. Енді кездейсоқтық жоқ:
   үйретілген жүрістер қозғалтқышпен салыстырылады. Шектеу жоқ: кітапта
   жүріс болса, кітап әрқашан қолданылады (ең жақсы бағалысы алынады). */
function bookBest(sc,bc){if(!sc||!sc.length)return null;let bb=null;
 for(const x of bc){const y=sc.find(z=>z.i===x.i);if(!y)continue;
  if(!bb||y.v>bb.v||(y.v===bb.v&&x.w>bb.w))bb={i:x.i,w:x.w,v:y.v}}
 return bb}

// Талдау нәтижесін дебют қорына қосу: тек жеңген жақтың дұрыс жүрістері.
function learnA(){if(!A||!A.pl.length)return;const pl=A.pl,l=$('lan');
 if(!A.gate){if(l)l.textContent='Партияда өрескел қателер бар — алдымен дұрыс ойнаңыз, сонда үйретемін.';return}
 const last=A.st[A.st.length-1],w=last.k[0]>last.k[1]?0:1,good=new Set();
 pl.forEach((x,k)=>{if(x.who===w&&x.q<=4&&!x.bad)good.add(k)});
 if(!good.size){if(l)l.textContent='Дұрыс жүрістер табылмады.';return}
 const r=learn(BK,[pl.map((x,k)=>({p:x.i,ok:good.has(k)}))],w,{q:1});
 bsv();openList();if(l)l.textContent=r.mv+' дұрыс жүріс дебют қорына қосылды. Бот енді осы дебютті ойнайды.';
 sbSaveDebut([pl.map(x=>x.i)]).then(s=>{if(l&&s.ok)l.textContent+=' '+s.msg})}

// Оқу қорынан дебют жолдарын іздеу: кітаптағы жолдар ойынның соңына дейін.
// Жол кітап бітетін жерде (не ойын аяқталғанда) тоқтайды, сондықтан
// «Ойнау» басқанда бот үйретілген партияны соңына дейін ойнайды.
function openList(){bookNote();if(!$('opn'))return;const found=[];let budget=20000;
 // Барлық кітап жүрісі тармақталады: бір позицияда 3+ үйретілген жүріс болса да
 // әр партия өз жолымен тізімге түседі (бұрын тек 2 тармақ ашылған).
 function dfs(s,line,sc,d){if(budget--<0||found.length>=300||d>400)return;
  const b=BK.b[key(s)];
  const e=b?Object.entries(b).filter(x=>s.p[s.turn*9+ +x[0]-1]>0).sort((a,c)=>c[1]-a[1]).slice(0,9):[];
  if(!e.length){if(line.length>=2)found.push({line,sc});return}
  for(const x of e){const pit=+x[0]-1,q=Math.min(sc,x[1]),c=cl(s);mov(c,pit);dfs(c,line.concat(pit+1),q,d+1)}}
 dfs(init(),[],1e9,0);
 // Салмақ бойынша: сенімді әрі ұзын жолдар алда. Салмағы 1 жүріс те
 // көрсетіледі — .txt файлдан үйренген партия тізімге толық түседі.
 // Толық жолдар алда тұрады: .txt-тен үйретілген партия тізімде соңына
 // дейінгі жүрісімен көрінеді. Supabase-тағы сақталған дебюттер де қосылады.
 found.sort((a,b)=>b.line.length-a.line.length||b.sc-a.sc);
 const seen=new Set(),list=[];
 for(const x of found){const k=x.line.join(' ');
  if(DBS.some(d=>d.join(' ').startsWith(k)))continue;   // сақталған дебюттің қысқа үзіндісі
  if(seen.has(k))continue;seen.add(k);list.push(x)}
 for(const d of DBS){const k=d.join(' ');if(seen.has(k))continue;seen.add(k);list.push({line:d,sc:1,db:1})}
 list.sort((a,b)=>b.line.length-a.line.length||b.sc-a.sc);
 OPENS=list.slice(0,300);
 $('opn').innerHTML=OPENS.length?(list.length>OPENS.length?'<div class="note">Барлығы '+list.length+' дебют, алғашқы '+OPENS.length+' көрсетілді.</div>':'')+OPENS.map((x,k)=>{const sh=x.line.slice(0,12).join(' ')+(x.line.length>12?' …':'');
  return '<div class="mv"><span>'+(k+1)+'.</span><span>'+sh+'</span><small>'+x.line.length+' жүріс · '+(x.db?'Supabase':x.sc+' рет')+'</small><button class="btn g" style="padding:4px 10px" onclick="playLine('+k+')">Ойнау</button></div>'}).join(''):'<div class="note">Әзірге дебют жоқ. Талдаудан «Дебют ретінде үйрету» бассаңыз немесе .txt файл/суреттен үйретсеңіз, осында пайда болады.</div>'}
// «Ойнау»: бот үйретілген жолды ойынның соңына дейін ұстайды (FORCE — бүкіл жол).
function playLine(k){const x=OPENS[k];if(!x)return;FORCE=x.line.slice();setMode('play');me=+$('ec').value;src='Дебют: '+x.line.length+' жүріс — бот кітапты соңына дейін ойнайды.';if(!busy)show()}
// book.json (10 агент жинаған қор) қосу
const BKJ=$('bkj');
if(BKJ)BKJ.onchange=e=>{const f=e.target.files[0];if(!f)return;
 f.text().then(t=>{try{
  const x=JSON.parse(t);
  if(!x||!x.b)throw new Error('book.json форматы дұрыс емес');
  let n=0;
  for(const k in x.b){const o=BK.b[k]||(BK.b[k]={});for(const q in x.b[k]){o[q]=(o[q]||0)+(x.b[k][q]||0);n++}}
  if(x.g)BK.g+=x.g;
  bsv();openList();
  $('bkm').textContent=n+' жүріс қосылды ('+Object.keys(x.b).length+' позиция).';
 }catch(err){$('bkm').textContent='Қате: '+err.message}})};

openList();
sbLoadDebut();

/* ---------------- Суреттен үйрету (сурет санына шектеу жоқ) ----------------
   Суреттер браузерде OCR-мен (tesseract.js) оқылады, жазба жүрістерге айналып,
   сайттың оқу қорына қосылады. Серверге ештеңе жіберілмейді. */
function igClean(t){return String(t==null?'':t).replace(/[×хХ]/g,'x').replace(/[ОоOөӨ]/g,'0').replace(/[\u00a0\u2000-\u200b]/g,' ')}
function igMoves(block){const out=[];
 for(let line of igClean(block).split(/\r?\n/)){line=line.replace(/[:;,.]/g,' ').trim();if(!line)continue;
  let ts=line.split(/\s+/).filter(Boolean);
  if(ts.length>2&&/^\d+$/.test(ts[0])&&+ts[0]===Math.floor(out.length/2)+1)ts=ts.slice(1);
  for(let t of ts){t=t.replace(/^\d+[)]+/,'').replace(/[^0-9xX]/g,'');if(!t)continue;if(!/^[1-9]/.test(t))continue;
   if(t.length<=3)out.push(+t[0]);
   else for(let i=0;i<t.length;i+=2){const c=t[i];if(c>='1'&&c<='9')out.push(+c)}}}
 return out}
/* Жазба кесте түрінде де келуі мүмкін: бір жолда бірнеше баған —
   «1. 76 98  21. 89 91  41.». Сондықтан әр «N.» тобын өз нөміріне жинап,
   партияны нөмір ретімен (1,2,3…) құрамыз. Бұл бағандарды дұрыс ретке салады. */
/* Нүктесіз кесте жолы: әр топ — «нөмір, жүріс, жүріс». Нөмірлер өсуі керек. */
function igNoDot(line){const ts=line.trim().split(/\s+/);
 if(ts.length<4)return null;
 const out={};let i=0,prev=0;
 while(i<ts.length){
  const n=+ts[i];
  if(!/^\d{1,3}$/.test(ts[i])||!n||n>200||(prev&&n<=prev))return null;
  prev=n;
  const mv=[];
  for(let k=1;k<=2&&i+k<ts.length;k++){const t=ts[i+k];if(!/^[1-9][1-9]?[xX]?$/.test(t))break;mv.push(+t[0])}
  if(!mv.length){if(i===ts.length-1)break;return null}
  out[n]=(out[n]||[]).concat(mv);i+=1+mv.length
 }
 return out}
function igGames(text){const out=[];let map={};
 const flush=()=>{const ks=Object.keys(map).map(Number).sort((a,b)=>a-b);let seq=[];
  for(const k of ks)seq=seq.concat(map[k]);
  if(seq.length>=4)out.push(seq.slice(0,400));map={}};
 for(const line of igClean(text).split(/\r?\n/)){
  if(!line.trim())continue;
  if(/Партия|Game|№/i.test(line)){flush();continue}
  const ms=[...line.matchAll(/(\d{1,3})\s*[.)]\s*/g)];
  if(!ms.length){
   // OCR нүктені жоғалтса: «1 76 98 21 89 91» — топтап оқимыз.
   const nd=igNoDot(line);
   if(nd){for(const k in nd){const no=+k;if(no===1&&map[1])flush();map[no]=(map[no]||[]).concat(nd[k])}}
   else{const mv=igMoves(line).slice(0,2),ks=Object.keys(map).map(Number);
    if(mv.length&&ks.length){const k=Math.max(...ks);map[k]=map[k].concat(mv)}}
   continue}
  for(let i=0;i<ms.length;i++){
   const no=+ms[i][1];if(no<1||no>200)continue;
   const seg=line.slice(ms[i].index+ms[i][0].length,i+1<ms.length?ms[i+1].index:line.length);
   const mv=igMoves(seg).slice(0,2);if(!mv.length)continue;
   if(no===1&&map[1])flush();
   map[no]=(map[no]||[]).concat(mv)
  }
 }
 flush();return out}
const IGM=$('igm');let IGRun=false;
/* Суреттегі жазба толық болмауы мүмкін (кесте жалғасады). Сондықтан
   ережеге сай ойналған жазбадан алда тұрған жақтың дұрыс жүрістерін аламыз. */
function igLearn(mv){const s=init(),seq=[];let cut=0;
 for(const p of mv){if(s.over)break;
  // Жазба ортасында қате цифр кездессе, бүкіл жазбаны тастамаймыз: сол жүрісті
  // өткізіп, жазба жазылған жерге дейін оқимыз (cut — өткізілген жүріс саны).
  if(s.p[s.turn*9+p-1]<=0){cut++;continue}
  seq.push({k:key(s),p,t:s.turn,pos:cl(s)});mov(s,p-1)}
 if(!seq.length)return{mv:0,cut:1,w:0,b:0};
 const end=s.k[0]>s.k[1]?0:s.k[1]>s.k[0]?1:-1;
 // Нақты адам ойнаған жазба: екі жақтың да жүрістері үйретіледі, себебі бот
 // қарсылас болып та сол ойынды қайталауы керек (бұрын тек жеңген жақ
 // жазылып, бот екінші жақта ештеңе білмей «өз ойынын» ойнап жіберетін).
 // Қозғалтқыш «дұрыс» деген жүріске салмақ 3, қалғанына 1; жеңген жаққа +1.
 let w=0,b=0;
 for(const x of seq){const o=BK.b[x.k]||(BK.b[x.k]={});
  o[x.p]=(o[x.p]||0)+(goodMove(x.pos,x.p-1)?3:1)+(end===x.t?1:0);
  x.t?b++:w++}
 BK.g++;return{mv:w+b,cut,w,b}}
/* Суреттерді OCR-ға дайындау: HEIC/HEIF-ті JPEG-ке айналдырып,
   өте үлкен фотоларды кішірейтеміз және EXIF бұрылысын түзетеміз.
   Сол себепті «File could not be read» қатесі шықпайды. */
function igHeicLib(){return new Promise((res,rej)=>{
 if(window.heic2any)return res(window.heic2any);
 const s=document.createElement('script');
 s.src='https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js';
 s.onload=()=>window.heic2any?res(window.heic2any):rej(new Error('HEIC кітапханасы жүктелмеді'));
 s.onerror=()=>rej(new Error('HEIC кітапханасын жүктеу мүмкін болмады'));
 document.head.appendChild(s)})}
/* Қолжазба режимі: сұрға айналдыру, Otsu бойынша ақ-қара, ұзын кесте
   сызықтарын өшіру. Содан кейін tesseract цифрларды анығырақ көреді. */
function igHand(cv){
 const cx=cv.getContext('2d'),W=cv.width,H=cv.height,d=cx.getImageData(0,0,W,H),a=d.data;
 const g=new Uint8Array(W*H);
 for(let i=0,p=0;i<a.length;i+=4,p++)g[p]=(a[i]*299+a[i+1]*587+a[i+2]*114)/1000|0;
 const hist=new Uint32Array(256);for(let i=0;i<g.length;i++)hist[g[i]]++;
 const tot=g.length;let sum=0;for(let i=0;i<256;i++)sum+=i*hist[i];
 let sb=0,wb=0,best=-1,t=150;
 for(let i=0;i<256;i++){wb+=hist[i];if(!wb)continue;const wf=tot-wb;if(!wf)break;sb+=i*hist[i];
  const m=sb/wb-(sum-sb)/wf,v=wb*wf*m*m;if(v>best){best=v;t=i}}
 const ink=new Uint8Array(W*H);
 for(let i=0,p=0;i<a.length;i+=4,p++){const k=g[p]<t?0:255;ink[p]=k?0:1;a[i]=a[i+1]=a[i+2]=k;a[i+3]=255}
 for(let y=0;y<H;y++){let c=0;for(let x=0;x<W;x++)c+=ink[y*W+x];
  if(c>W*.72)for(let x=0;x<W;x++){const p=(y*W+x)*4;a[p]=a[p+1]=a[p+2]=255}}
 for(let x=0;x<W;x++){let c=0;for(let y=0;y<H;y++)c+=ink[y*W+x];
  if(c>H*.72)for(let y=0;y<H;y++){const p=(y*W+x)*4;a[p]=a[p+1]=a[p+2]=255}}
 cx.putImageData(d,0,0)}
async function igToPng(file,hand){
 const max=2600;let src=file;
 const heic=/heic|heif/i.test(file.type||'')||/\.(heic|heif)$/i.test(file.name||'');
 if(heic){try{const H=await igHeicLib();const out=await H({blob:file,toType:'image/jpeg',quality:.92});src=Array.isArray(out)?out[0]:out}catch(e){}}
 let bm=null;
 try{bm=await createImageBitmap(src,{imageOrientation:'from-image'})}catch(e){}
 if(!bm){bm=await new Promise((res,rej)=>{const im=new Image(),u=URL.createObjectURL(src);
  im.onload=()=>{URL.revokeObjectURL(u);res(im)};
  im.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('сурет ашылмады (формат қолдауылмайды)'))};
  im.src=u})}
 const w=bm.width||bm.naturalWidth,h=bm.height||bm.naturalHeight;
 if(!w||!h)throw new Error('сурет өлшемі белгісіз');
 const k=Math.min(1,max/Math.max(w,h)),cw=Math.max(1,Math.round(w*k)),ch=Math.max(1,Math.round(h*k));
 const cv=document.createElement('canvas');cv.width=cw;cv.height=ch;
 const cx=cv.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,cw,ch);cx.drawImage(bm,0,0,cw,ch);
 if(bm.close)try{bm.close()}catch(e){}
 if(hand)try{igHand(cv)}catch(e){}
 const b=await new Promise(res=>cv.toBlob(res,'image/png'));
 if(!b)throw new Error('сурет өңделмеді');
 return b}
function igScript(){return new Promise((res,rej)=>{
 if(window.Tesseract)return res(window.Tesseract);
 const s=document.createElement('script');
 s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
 s.onload=()=>window.Tesseract?res(window.Tesseract):rej(new Error('OCR кітапханасы жүктелмеді'));
 s.onerror=()=>rej(new Error('OCR кітапханасын жүктеу мүмкін болмады — интернет қажет'));
 document.head.appendChild(s)})}
if(IGM){
 IGM.onchange=()=>{const n=(IGM.files||[]).length;
  $('igq').textContent=n?n+' сурет таңдалды':'Сурет таңдалмады'};
 $('igs').onclick=()=>{IGRun=false;$('igst').textContent='Тоқтатылуда…'};
 $('igb').onclick=async()=>{if(IGRun)return;
  const files=Array.from(IGM.files||[]);
  if(!files.length){$('igst').textContent='Алдымен галереядан сурет таңдаңыз.';return}
  IGRun=true;$('igb').disabled=true;
  const hand=!!($('igh')&&$('igh').checked),texts=[];
  let read=0,games=0,mv=0,skip=0,err='',fail=0,badf=[];
  const set=(i,t)=>{$('igbar').style.width=(files.length?i/files.length*100:0)+'%';$('igst').textContent=t};
  set(0,'OCR кітапханасы жүктелуде…');
  try{
   const T=await igScript();
   const w=await T.createWorker('eng',1,{logger:m=>{if(m&&m.status==='recognizing text')set(read,'Оқылуда: '+(read+1)+'/'+files.length)}});
   await w.setParameters({tessedit_char_whitelist:'0123456789xX.,:;№ '});
   if(hand)await w.setParameters({tessedit_pageseg_mode:'6'});
   for(let i=0;i<files.length&&IGRun;i++){
    set(i,'Оқылуда: '+(i+1)+'/'+files.length+' — '+files[i].name);
    try{
     set(i,'Дайындалуда: '+(i+1)+'/'+files.length+' — '+files[i].name);
     const blob=await igToPng(files[i],hand);
     const r=await w.recognize(blob);read++;
     const txt=(r&&r.data&&r.data.text)||'';
     if(hand){texts.push(txt)}
     else{const gs=igGames(txt);
      for(const gm of gs){games++;const rr=igLearn(gm);mv+=rr.mv;if(!rr.mv)skip++}}
    }catch(e){fail++;if(badf.length<3)badf.push(files[i].name+': '+String(e.message||e))}
    set(i+1,'Оқылды: '+read+' сурет · '+games+' партия · қорға '+mv+' жүріс қосылды'+(fail?' · ашылмаған: '+fail:''))}
   try{await w.terminate()}catch(e){}
  }catch(e){err=String(e.message||e)}
  IGRun=false;$('igb').disabled=false;bsv();openList();
  if(hand&&texts.length){
   $('igc').style.display='block';$('igt').value=texts.join('\n');
  }
  $('igst').textContent=(hand?'Қолжазба мәтіні төменде — тексеріп, «Осы жазбадан үйрету» басыңыз. ':'')+(err?'Қате: '+err+' · ':'')+'Дайын: '+read+'/'+files.length+' сурет, '+games+' партия табылды, '+mv+' жүріс үйренді.'
   +(skip?' ('+skip+' партия ережеге сай емес негізде қабылданбады.)':'')
   +(fail?' Ашылмаған сурет: '+fail+' ('+badf.join('; ')+')':'');};
 $('iglb').onclick=()=>{
  let n=0;const t=String($('igt').value||'').split(/\r?\n/).map(l=>{const s=l.trim();
   if(/^\d{1,2}\s+\d{1,2}$/.test(s)){n++;return n+'. '+s}return l}).join('\n');
  const gs=igGames(t);let games=0,mv=0,skip=0,sw=0,sb=0,sc=0;
  for(const gm of gs){games++;const rr=igLearn(gm);mv+=rr.mv;sw+=rr.w||0;sb+=rr.b||0;sc+=rr.cut||0;if(!rr.mv)skip++}
  bsv();openList();
  $('igcs').textContent=games?('Үйренді: '+games+' партия, '+mv+' жүріс (ақ '+sw+', қара '+sb+')'+(sc?' · жазбадағы ережеге сай емес '+sc+' жүріс өткізілді':'')+(skip?' · '+skip+' партия қабылданбады':'')):'Партия табылмады — жазбаны тексеріңіз.'};
 $('igcb').onclick=()=>{$('igc').style.display='none';$('igt').value='';$('igcs').textContent=''};
}
