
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
function clkSetup(){clkStop();const v=(mode==='play'||mode==='pl')&&$('tc')?$('tc').value:'';CK=null;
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
 const i=+b.dataset.i;hist.push(i+1);setLM(g,i);mov(g,i);src=''; if(mode==='on'){sendMv();return show()}if(g.over)return show();if(mode==='play'||mode==='pl')clkAfterMove(me);await bot()};
/* Уақыт бақылауына бейімделу: 0 — классика, 1 — рапид/блиц, 2 — бюллет.
   Жылдам ойында бот дебютті 100% кітаптан ойнайды да, аз ойланады:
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
   // Бот кітапта жүріс болса, ӘРҚАШАН кітаптан ойнайды: қозғалтқышқа
   // жүгірмейді, дебют бірінші ходтан бастап соңына дейін жалғасады.
   // (Бұрын классикалық режимде кітап жүрісі болса да ұзақ ойланып,
   //  бастапқыда дебютті ойнамай қоятын.)
   let r=Math.random()*t;for(const x of e){r-=x[1];if(r<=0){pk=+x[0]-1;break}}if(pk==null)pk=+e[0][0]-1;fromBook=true;
   src=cp?`${esc(cp)} бұл позицияда ${t} рет ойнаған (оның ойындарынан).`:`${TF===2?'Бюллет':TF===1?'Блиц/рапид':'Дебют'}: дебют 100% кітаптан ойналды (${hist.length+1}-жүріс).`
  }
 }
 if(pk==null&&fst)pk=Math.random()<.5?3:6;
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
 hist.push(pk+1);setLM(g,pk);mov(g,pk);busy=false;if((mode==='play'||mode==='pl')&&!g.over)clkAfterMove(1-me);show()}
document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>setMode(b.dataset.m,false));
function setMode(m,reset=true){mode=m;['stt','bd','inf','res'].forEach(x=>$(x).hidden=false);document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.m===m));
 $('pan').hidden=m!=='an';$('ppl').hidden=m==='an'||m==='on';$('po').hidden=m!=='on';$('lv').hidden=m==='pl';if($('tc'))$('tc').hidden=m!=='play'&&m!=='pl';$('pp').hidden=m!=='pl';if($('bk'))$('bk').hidden=m!=='play';$('ec').hidden=m!=='play';
 if(m==='pl'){cp=$('sel').value;me=+$('sd').value;$('pm').textContent=cp&&P[cp]?`${cp}: ${P[cp].g} партия негізінде ойнайды.`:'Алдымен «Ойыншы қосу» арқылы ойыншының партияларын енгізіңіз.'}else{cp='';me=m==='play'?+$('ec').value:m==='on'?Math.max(seat,0):0}
 if(reset&&m!=='an'&&m!=='on'){g=init();hist=[];busy=false;src='';lastF=-1}
 if(reset)clkSetup();else{clkRender();tcNote()}
 const startBot=(m==='play'||m==='pl')&&me===1&&(reset||(g.turn!==me&&!busy&&!g.over));
 if(startBot)bot();else show();if(m==='on')lobbyUI();else stopPoll()}
$('nw').onclick=()=>{FORCE=null;g=init();hist=[];busy=false;src='';lastF=-1;if(mode==='play'||mode==='pl')clkSetup();if(me===1)bot();else show()};
if($('tc'))$('tc').onchange=()=>$('nw').onclick();
$('lv').onclick=()=>{lvl=(lvl+1)%LV.length;$('lv').textContent='Деңгей: '+LV[lvl].n;$('nw').onclick()};
// Уақыт таңдалғанда бот сол режимге бейімделеді (блицте дебютті тез ойнайды).
function tcNote(){const el=$('tcn');if(!el)return;const TF=tcFast();
 el.textContent=TF?(TF===2?'Бюллет':TF===1?'Блиц/рапид':'Классика')+': бот дебютті 100% кітаптан ойнайды (кітап таусылса ғана өзі ойлайды), әр жүріске аз уақыт жұмсайды.':''}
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
       бот оларды дебют ретінде ойнай алады. */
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
   +(skip?' · '+skip+' партия қабылданбады':'')+(games?' · дебют қоры жаңарды':'')+(fail.length?' · ашылмаған файл: '+fail.join(', '):'');
  if(lines.length){$('txst').textContent+=' · сақталуда…';
   const r=await sbSaveDebut(lines);$('txst').textContent+=' · '+r.msg}
  TXF.value=''})()};
