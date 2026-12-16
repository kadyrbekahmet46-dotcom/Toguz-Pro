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
