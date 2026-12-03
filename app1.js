
const $=id=>document.getElementById(id);
const G=["Бриллиант","Тамаша","Үздік","Өте жақсы","Жақсы","Дәлсіздік","Қателік","Олақ қате"],GM=["!!","!","","","","?!","?","??"];
// Ереже, бағалау және іздеу — engine.js ішінде.
const {init,cl,legal,mov,root,think,wp}=TZ;
const tick=()=>new Promise(r=>setTimeout(r,12));

// Қозғалтқыш бөлек Web Worker-де жүреді: браузер қатпайды, сондықтан
// «Толық күш» деңгейі бірнеше секунд терең ойлай алады.
const LV=[{n:'Жылдам',ms:400,d:16},{n:'Шебер',ms:1500,d:24},{n:'Толық күш',ms:4500,d:40}];
let lvl=2,WK=null,wkId=0,wkPend=null;
function worker(){if(WK!==null)return WK;try{
  const url=new URL('engine.js',location.href).href;
  const code='importScripts('+JSON.stringify(url)+');self.onmessage=function(ev){var d=ev.data,r=TZ.think(d.s,d.ms,d.d,function(p){self.postMessage({id:d.id,p:p})});self.postMessage({id:d.id,r:{l:r,dp:r.depth,n:r.nodes,t:r.ms}})};';
  WK=new Worker(URL.createObjectURL(new Blob([code],{type:'text/javascript'})));
  WK.onmessage=ev=>{const m=ev.data,w=wkPend;if(!w||w.id!==m.id)return;
   if(m.p){if(w.prog)w.prog(m.p);return}wkPend=null;const r=m.r||{},a=(r.l||[]).slice();a.depth=r.dp;a.nodes=r.n;a.ms=r.t;w.res(a)};
  WK.onerror=()=>{WK=false;const w=wkPend;wkPend=null;if(w)w.res(null)};
 }catch(e){WK=false}
 return WK}
function thinkDeep(s,ms,d,prog){const w=worker();
 if(!w)return Promise.resolve(think(s,ms,d));
 return new Promise(res=>{wkPend={id:++wkId,prog,res};try{w.postMessage({id:wkId,s:s,ms:ms,d:d})}catch(e){wkPend=null;res(null)}})}

let mode='play',g=init(),hist=[],busy=false,A=null,cur=0,me=0,cp='',src='',lastF=-1,learned=null,P={};
try{P=JSON.parse(localStorage.getItem('jq_pl')||'{}')}catch(e){}
// Оқу қорының нұсқасы: ескі (жеңілмеген партиялар да араласқан) қор қайта жиналмайды.
const BKV=2;let BK={g:0,b:{},v:BKV};
try{const x=JSON.parse(localStorage.getItem('jq_bk'));if(x&&x.b&&x.v===BKV)BK=x}catch(e){}
const bsv=()=>{try{localStorage.setItem('jq_bk',JSON.stringify(BK))}catch(e){}};
const key=s=>s.p.join()+'|'+s.k+'|'+s.t+'|'+s.turn,esc=s=>s.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';'),on=()=>mode==='on'?(OPP||'Қарсылас'):cp&&P[cp]?cp:'Қозғалтқыш';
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
 const nt=mode==='an'?'Ойыншы 2':mode==='tr'?'ЖИ 2 (қара)':on()+' ('+(me?'ақ':'қара')+')',nb=mode==='an'?'Ойыншы 1':mode==='tr'?'ЖИ 1 (ақ)':'Сіз ('+(me?'қара':'ақ')+')';
 $('bd').innerHTML=`<div class="bo"><div class="pb"><span>${esc(nt)}</span><span>қазан <b>${s.k[1-me]}</b></span></div><div class="gr">${T}</div><div class="gr" style="margin-top:6px">${B}</div><div class="pb" style="padding:8px 6px 2px"><span>${nb}</span><span>қазан <b>${s.k[me]}</b></span></div>${lmText()}</div>`}
function show(){if(mode==='tr')return showTr();if(mode!=='an'){if(mode==='play'&&g.over&&learned!==hist){learned=hist;const w=g.k[0]>g.k[1]?0:g.k[1]>g.k[0]?1:-1;if(w>=0&&hist.length){learn(BK,[hist.map(p=>({p}))],w);bsv();sbPush(hist.join(''));src=(src?src+' ':'')+'Партия кітапханаға қосылды.'}
  if(hist.length)recB(g.k[me]>81?'w':g.k[1-me]>81?'l':'d')}board(g,!busy&&!g.over&&g.turn===me);
  $('stt').textContent=g.over?(g.k[me]>81?'Жеңдіңіз! ':g.k[1-me]>81?on()+' жеңді. ':'Тең ойын. ')+`Есеп ${g.k[me]}:${g.k[1-me]}`:busy?on()+' ойланып жатыр…':g.turn===me?'Жүріс сіздікі. Отауды таңдаңыз.':on()+' жүрісін күтіңіз…';
  if(mode==='on'&&seat<0)$('stt').textContent='Көрермен режимі: тек қарап отырсыз.';
  $('inf').innerHTML=mode==='on'?`<div class="note">${esc(onMsg)}</div>`:src?`<div class="note">${src}</div>`:'';$('res').innerHTML=''}
 else if(A){if(cur)setLM(A.st[cur-1],A.pl[cur-1].i-1);else{lastF=-1;LP=null}board(A.st[cur],false);drawA()}
 else{lastF=-1;board(init(),false);$('stt').textContent='Партияны талдаңыз, тақта осында ашылады.';$('inf').innerHTML='';$('res').innerHTML=''}}
$('bd').onclick=async e=>{const b=e.target.closest('.pit');if(!b||mode==='an'||busy||g.over||g.turn!==me||(mode==='on'&&(seat<0||MST!=='playing')))return;
 const i=+b.dataset.i;hist.push(i+1);setLM(g,i);mov(g,i);src='';if(mode==='on'){sendMv();return show()}if(g.over)return show();await bot()};
async function bot(){busy=true;show();await tick();let pk=null;const fst=mode!=='on'&&!hist.length;if(fst)pk=Math.random()<.5?3:6;
 const gg=g,mm=mode;
 const B=cp?P[cp]&&P[cp].b[key(g)]:BK.b[key(g)]||SH.b[key(g)];
 if(pk==null&&B){const e=Object.entries(B).filter(([i])=>g.p[g.turn*9+ +i-1]>0),t=e.reduce((a,x)=>a+x[1],0);
  if(t){let r=Math.random()*t;for(const x of e){r-=x[1];if(r<=0){pk=+x[0]-1;break}}if(pk==null)pk=+e[0][0]-1;src=cp?`${esc(cp)} бұл позицияда ${t} рет ойнаған (оның ойындарынан).`:'Жүріс дебют кітапханасынан алынды.'}}
 if(pk==null){const cf=LV[lvl]||LV[2],ms=cp?700:cf.ms,dp=cp?18:cf.d;
  let sc=await thinkDeep(cl(g),ms,dp,pp=>{if(pp&&pp.d>1&&busy)$('stt').textContent=on()+' ойланып жатыр… тереңдік '+pp.d});
  if(!sc||!sc.length)sc=think(g,ms,dp);
  if(g!==gg||mode!==mm){busy=false;return}
  sc.sort((a,b)=>b.v-a.v);let c=sc[0];if(cp||lvl===0){const nr=sc.filter(x=>x.v>=sc[0].v-60);c=nr[Math.random()*nr.length|0]}pk=c.i;src=cp&&P[cp]?`Бұл позиция ${esc(cp)} ойындарында жоқ, қозғалтқыш ойнады.`:'';
  if(sc.depth)src+=(src?' ':'')+`Тереңдік: ${sc.depth}`+(sc.nodes?` · ${Math.round(sc.nodes/1000)} мың түйін`:'')+'.'}
 if(fst)src='Жаңа партия 4 немесе 7 отаудан басталады.';
 hist.push(pk+1);setLM(g,pk);mov(g,pk);busy=false;show()}
document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>setMode(b.dataset.m));
function setMode(m){mode=m;['stt','bd','inf','res'].forEach(x=>$(x).hidden=false);document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.m===m));
 if(m!=='tr')TR.run=false;$('trp').hidden=m!=='tr';
 $('pan').hidden=m!=='an';$('ppl').hidden=m==='an'||m==='on'||m==='tr';$('po').hidden=m!=='on';$('lv').hidden=m==='pl';$('pp').hidden=m!=='pl';$('bk').hidden=m!=='play';$('ec').hidden=m!=='play';
 if(m==='pl'){cp=$('sel').value;me=+$('sd').value;$('pm').textContent=cp&&P[cp]?`${cp}: ${P[cp].g} партия негізінде ойнайды.`:'Алдымен «Ойыншы қосу» арқылы ойыншының партияларын енгізіңіз.'}else{cp='';me=m==='play'?+$('ec').value:m==='on'?Math.max(seat,0):0}
 if(m!=='an'&&m!=='on'){g=init();hist=[];busy=false;src='';lastF=-1}
 if((m==='play'||m==='pl')&&me===1)bot();else show();if(m==='on')lobbyUI();else stopPoll()}
$('nw').onclick=()=>{g=init();hist=[];busy=false;src='';lastF=-1;if(me===1)bot();else show()};
$('lv').onclick=()=>{lvl=(lvl+1)%LV.length;$('lv').textContent='Деңгей: '+LV[lvl].n;$('nw').onclick()};
$('toan').onclick=()=>{$('rec').value=hist.join(' ');setMode('an');run()};
$('ex').onclick=()=>{let s=init(),m=[];for(let k=0;k<36&&!s.over;k++){const l=legal(s),i=l[Math.random()*l.length|0];m.push(i+1);mov(s,i)}$('rec').value=m.join(' ');run()};
$('go').onclick=run;
$('fl').onchange=e=>{const f=e.target.files[0];if(f)f.text().then(t=>{$('rec').value=t;run()})};

let TR={run:false,games:30,ms:120,done:0,w:0,b:0,dr:0,pos:0,sent:0,err:'',fast:false,seen:new Set()};
function showTr(){const t=TR;if(t.fast){$('bd').hidden=true;$('bd').innerHTML=''}else{$('bd').hidden=false;board(g,false)}
 $('stt').textContent=t.run?`Жаттығу жүріп жатыр: ${t.done}/${t.games} партия · ақ ${t.w} : ${t.b} қара · тең ${t.dr}`
  :t.done?`Жаттығу аяқталды: ${t.done} партия · ақ ${t.w} : ${t.b} қара · тең ${t.dr}. Оқу қорына ${t.pos} жүріс қосылды.`
  :'«Бастау» түймесін басыңыз: екі қозғалтқыш бір-бірімен ойнайды.';
 $('inf').innerHTML=`<div class="note">Оқу қоры: ${Object.keys(BK.b).length} позиция, ${BK.g} партия. Бот осы қорды «Қозғалтқыш» режимінде де қолданады.</div>`+(t.sent?`<div class="note">Supabase-ке жіберілді: ${t.sent} партия (мақұлдауды күтеді).</div>`:'')+(t.err?`<div class="note">Supabase қатесі: ${esc(String(t.err)).slice(0,120)}</div>`:'');
 $('res').innerHTML='';$('tbar').style.width=(t.games?Math.min(100,t.done/t.games*100):0)+'%'}
function trMove(s,ms){const sc=think(s,ms,8).sort((a,b)=>b.v-a.v),top=sc.filter(x=>x.v>=sc[0].v-25);return top[Math.random()*top.length|0].i}
async function trainRun(){if(TR.run)return;
 TR.run=true;TR.done=TR.w=TR.b=TR.dr=TR.pos=TR.sent=0;TR.err='';TR.games=+$('tgm').value||30;TR.ms=+$('tsp').value||400;TR.fast=!!$('tfb').checked;
 $('tb3').disabled=true;$('tm').textContent='';showTr();
 let lastS=null,lastM=[];
 while(TR.run&&TR.done<TR.games){
  const s=init(),mvs=[];let n=0;TR.line=OPEN.length?OPEN[Math.random()*OPEN.length|0]:null;
  while(TR.run&&!s.over&&n<400){let pk=null;const line=OPEN.length&&TR.line&&n<TR.line.length?TR.line:null;
   if(line&&legal(s).includes(line[n]-1))pk=line[n]-1;
   const kk=key(s),op=n<12,d=SH.b[kk],b=(op&&d?d:null)||BK.b[kk]||(op?d:null);
   if(pk==null&&b&&Math.random()<(op?.85:.5)){const e=Object.entries(b).filter(([i])=>s.p[s.turn*9+ +i-1]>0),tot=e.reduce((a,x)=>a+x[1],0);
    if(tot){let r=Math.random()*tot;for(const x of e){r-=x[1];if(r<=0){pk=+x[0]-1;break}}}}
   if(pk==null)pk=trMove(s,TR.ms);
   mvs.push(pk+1);n++;
   if(TR.fast){mov(s,pk);if(n%60===0){g=cl(s);lastS=s;lastM=mvs.slice();showTr();await new Promise(r=>setTimeout(r,0))}}
   else{setLM(s,pk);mov(s,pk);g=cl(s);hist=mvs.slice();showTr();await tick()}}
  if(!TR.run)break;
  lastS=s;lastM=mvs.slice();
  const r=s.k[0]>s.k[1]?'w':s.k[1]>s.k[0]?'b':'d';
  if(r==='w')TR.w++;else if(r==='b')TR.b++;else TR.dr++;
  const str=mvs.join(''),dup=TR.seen.has(str);TR.seen.add(str);
  if(!dup&&Object.keys(BK.b).length<30000)TR.pos+=learn(BK,[mvs.map(p=>({p}))],2).mv;
  TR.done++;bsv();
  if(!dup&&$('tup').checked&&TR.sent<50){const rr=await sbPush(str);if(rr==='ok')TR.sent++;else TR.err=rr}
  showTr()}
 TR.run=false;$('tb3').disabled=false;
 if(lastS){g=cl(lastS);hist=lastM.slice()}TR.fast=false;showTr()}
$('tb3').onclick=trainRun;
$('ts3').onclick=()=>{TR.run=false;$('tm').textContent='Тоқтатылды.'};
$('tcl').onclick=()=>{BK={g:0,b:{},v:BKV};bsv();TR.done=TR.w=TR.b=TR.dr=TR.pos=0;showTr();$('tm').textContent='Оқу қоры тазаланды.'};

function parse(t){const out=[];for(const ln of t.split(/\n/)){if(/[^\d\s.,;)xX×-]/.test(ln))continue;let tk=ln.replace(/[,;]/g,' ').trim().split(/\s+/).filter(Boolean);
 if(tk.length>=3&&/^\d+[.)]?$/.test(tk[0])&&parseInt(tk[0])===Math.floor(out.length/2)+1)tk.shift();
 for(let x of tk){x=x.replace(/^\d+[.)]+/,'');const m=x.match(/^([1-9])([1-9])?([xX×])?$/);if(m)out.push({p:+m[1],d:m[2]?+m[2]:0,x:!!m[3]})}}return out}
async function run(){const mv=parse($('rec').value);if(!mv.length){$('msg').textContent='Жүрістер табылмады. Отау нөмірлерін (1–9) жазыңыз.';return}
 $('go').disabled=true;let s=init();const st=[s],pl=[];let err='';
 for(let k=0;k<mv.length;k++){const i=mv[k].p-1;
  if(s.over||s.p[s.turn*9+i]<=0){err=`${k+1}-жүріс (отау ${mv[k].p}) ережеге сай емес: отау бос немесе партия аяқталған. Талдау осы жерде тоқтады.`;break}
  $('msg').textContent=`Талдауда: ${k+1} / ${mv.length}`;await tick();
  const sc=root(s,5).sort((a,b)=>b.v-a.v),pv=sc.find(x=>x.i===i),wb=wp(sc[0].v),L=wb-wp(pv.v);let q;
  if(pv.v>=sc[0].v-1e-9){const gap=sc[1]?wb-wp(sc[1].v):0;q=gap>=18&&wb>=45?0:gap>=7?1:2}else q=L<3?3:L<7?4:L<14?5:L<25?6:7;
  const f=s.turn*9+i,nn=s.p[f],ld=(nn===1?f+1:f+nn-1)%18,wt=s.t[s.turn],s2=mov(cl(s),i),bad=(mv[k].d&&mv[k].d!==ld%9+1)||(mv[k].x&&s2.t[s.turn]===wt);
  pl.push({i:mv[k].p,b:sc[0].i+1,q,w:wp(pv.v),wb,who:s.turn,bad});s=s2;st.push(s)}
 A={st,pl,err};cur=st.length-1;$('go').disabled=false;
 const nb=pl.filter(x=>x.bad).length;$('msg').textContent=err||`Дайын: ${pl.length} жүріс талданды.`+(nb?` ⚠ ${nb} жүріс жазбамен сәйкес келмейді (соңғы отау немесе тұздық).`:'');show()}
function drawA(){const{st,pl}=A,n=pl.length;
 const w1=cur<n?(pl[cur].who===0?pl[cur].wb:100-pl[cur].wb):(n?(pl[n-1].who===0?pl[n-1].w:100-pl[n-1].w):50);
 $('stt').textContent=cur===0?'Бастапқы позиция':`${cur}-жүрістен кейінгі позиция`;
 let h=`<div class="bar"><div style="width:${w1.toFixed(0)}%"></div></div><div class="note">Бірінші ойыншының жеңіс мүмкіндігі: ${w1.toFixed(0)}%</div>
 <div class="row"><button class="btn g" onclick="mvTo(cur-1)">◀</button><button class="btn g" onclick="mvTo(cur+1)">▶</button>`;
 if(cur<n)h+=`<span class="note">Келесі: отау ${pl[cur].i}${pl[cur].b!==pl[cur].i?`, қозғалтқыш ұсынады: отау ${pl[cur].b}`:' — қозғалтқыш та осыны таңдайды'}</span>`;
 $('inf').innerHTML=h+'</div>';
 const cnt=Array(8).fill(0);pl.forEach(x=>cnt[x.q]++);
 $('res').innerHTML=`<div class="chips">${cnt.map((c,q)=>c?`<span><b>${c}</b> ${G[q]}</span>`:'').join('')}</div><div class="list">`+pl.map((x,k)=>`<div class="mv${cur===k+1?' on':''}" onclick="mvTo(${k+1})"><span>${Math.floor(k/2)+1}.${k%2?'..':''}</span><span>отау ${x.i}${x.bad?' ⚠':''}</span><span class="bd g${x.q}">${GM[x.q]} ${G[x.q]}</span><small>${x.w.toFixed(0)}%</small></div>`).join('')+'</div>'+(A.err?`<p class="note">${A.err}</p>`:'')}
function mvTo(k){if(!A)return;cur=Math.max(0,Math.min(A.st.length-1,k));show()}
$('sel').onchange=$('sd').onchange=()=>setMode('pl');
$('ec').onchange=()=>setMode('play');
$('pa').onclick=()=>{const n=$('pn').value.trim().slice(0,30),sd=+$('ps').value,gs=$('pg').value.split(/\n\s*\n/).map(parse).filter(a=>a.length);
 if(!n||!gs.length){$('pm').textContent='Атын және кемінде бір партияны жазыңыз.';return}
 const pl=P[n]||(P[n]={g:0,b:{}});const{mv,cut}=learn(pl,gs,sd);
 sv();fillSel();$('sel').value=n;setMode('pl');$('pm').textContent=`${n}: ${gs.length} партия, ${mv} жүріс қосылды.`+(cut?` ${cut} партия ереже қатесінен ерте тоқтады.`:'')+' Енді ойнаңыз.';
 $('pn').value=$('pg').value=''};
function learn(st,gs,sd){let mv=0,cut=0;const book=st===BK||st===SH;
 for(const a of gs){let s=init(),e=[];for(const m of a){if(s.over||s.p[s.turn*9+m.p-1]<=0){cut++;break}if(book||sd===2||s.turn===sd)e.push([key(s),m.p,s.turn]);mov(s,m.p-1)}
 const w=s.over?(s.k[0]>s.k[1]?0:s.k[1]>s.k[0]?1:-1):-2;
 // Оқу қорына тек жеңіспен аяқталған партияның жеңген жағының жүрістері жазылады.
 // Ақ жеңсе — сол жүрістер ақ болып, қара жеңсе — қара болып ойналады (key ішінде кезек бар).
 if(book&&w<0)continue;
 st.g++;
 for(const[k,p,t]of e){if(book&&t!==w)continue;const o=st.b[k]||(st.b[k]={});o[p]=(o[p]||0)+(book?3:1);mv++}}return{mv,cut}}
$('ba').onclick=()=>{const gs=$('bg').value.split(/\n\s*\n/).map(parse).filter(a=>a.length);if(!gs.length){$('bm').textContent='Партия жазыңыз.';return}
 const r=learn(BK,gs,2);bsv();Promise.all(gs.map(a=>sbPush(a.map(m=>m.p).join('')))).then(rs=>{$('bm').textContent+=' Дерекқор: '+(rs.every(x=>x==='ok')?'жіберілді (мақұлдауды күтеді).':rs.find(x=>x!=='ok'))});$('bm').textContent=`${gs.length} партия, ${r.mv} жүріс үйренді.`+(r.cut?` ${r.cut} партия ереже қатесінен ерте тоқтады.`:'');$('bg').value=''};
(function(){const s=$('tsp');if(s&&s.options){const mp={'40':'150','120':'400','300':'1000'};Array.from(s.options).forEach(o=>{if(mp[o.value])o.value=mp[o.value]});s.value='400'}})();
