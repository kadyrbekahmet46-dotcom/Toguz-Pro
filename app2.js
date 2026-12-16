let LMA='',LSIG='',lastSend=0,TID=0,TD=null,tk=0,seat=-1,MID=0,MST='',FIN=0,OPP='',onMsg='',REP=0,AU=null,PR=null,pollT=0,pBusy=false;

/* Онлайн сағат: сервердегі wms/bms мен clk негізінде есептеледі.
   Уақытты сервер play_move/claim_timeout ішінде тексереді, клиент тек көрсетеді. */
let OC=null,ocT=0;
function ocStop(){if(ocT){clearInterval(ocT);ocT=0}OC=null;const el=$('clk');if(el)el.hidden=true}
function ocTimes(){if(!OC)return [0,0];let w=+OC.wms||0,b=+OC.bms||0;
 if(OC.status==='playing'&&OC.clk){const e=Math.max(0,Date.now()-Date.parse(OC.clk));if(OC.turn===0)w-=e;else b-=e}
 return [Math.max(0,Math.round(w)),Math.max(0,Math.round(b))]}
function ocRender(){const el=$('clk');if(!el)return;
 if(!OC||!OC.tc){el.hidden=true;return}
 const t=ocTimes();el.hidden=false;
 const cell=s=>{const low=t[s]<=10000?'color:#c0392b;':'';const now=OC.status==='playing'&&OC.turn===s?'background:var(--seg,#efeff3);font-weight:600;':'';
  return `<span style="display:inline-flex;gap:8px;align-items:center;padding:6px 10px;border:1px solid var(--bd,#dcdce2);border-radius:10px;font-variant-numeric:tabular-nums;${now}${low}"><b>${esc(s===me?'Сіз':OPP||'Қарсылас')}</b><span>${clkFmt(t[s])}</span></span>`};
 el.innerHTML=`<div class="row" style="margin:8px 0 4px">${cell(0)}${cell(1)}</div>`}
try{AU=JSON.parse(localStorage.getItem('tz_au'))}catch(e){}
const ASV=()=>{try{AU?localStorage.setItem('tz_au',JSON.stringify(AU)):localStorage.removeItem('tz_au')}catch(e){}};
function setAu(d){AU={at:d.access_token,rt:d.refresh_token,exp:Math.floor(Date.now()/1000)+(d.expires_in||3600),uid:(d.user&&d.user.id)||(AU&&AU.uid)};ASV()}
async function refreshAu(){if(!AU||AU.exp-Date.now()/1000>60)return;
 try{const r=await fetch(SB.u+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{apikey:SB.k,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:AU.rt})}),d=await r.json();if(d.access_token)setAu(d);else{AU=null;ASV()}}catch(e){}}
async function api(path,o={}){await refreshAu();const h={apikey:SB.k,'Content-Type':'application/json'};if(AU)h.Authorization='Bearer '+AU.at;
 const r=await fetch(SB.u+path,{...o,headers:{...h,...(o.headers||{})}}),tx=await r.text();let j=null;try{j=tx?JSON.parse(tx):null}catch(e){}
 if(!r.ok)throw new Error((j&&(j.message||j.msg||j.error_description))||('HTTP '+r.status));return j}
const rpc=(n,a)=>api('/rest/v1/rpc/'+n,{method:'POST',body:JSON.stringify(a)});
async function auth(kind){const lg=$('em').value.trim().toLowerCase(),password=$('pw').value;
 if(!/^[a-z0-9_]{3,20}$/.test(lg)){$('am').textContent='Логин: 3-20 таңба, тек латын әріптері, сандар және _.';return}
 if(password.length<6){$('am').textContent='Пароль кемінде 6 таңба болсын.';return}
 const email=lg+'@tz-login.com';
 $('am').textContent='…';
 try{if(kind==='su'){const r0=await fetch(SB.u+'/functions/v1/signup',{method:'POST',headers:{apikey:SB.k,'Content-Type':'application/json'},body:JSON.stringify({login:lg,password})}),d0=await r0.json().catch(()=>({}));if(!r0.ok)throw new Error(d0.error==='exists'?'already registered':(d0.error||('HTTP '+r0.status)))}
  const r=await fetch(SB.u+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:SB.k,'Content-Type':'application/json'},body:JSON.stringify({email,password})}),d=await r.json();
  if(!r.ok)throw new Error(d.msg||d.message||d.error_description||('HTTP '+r.status));
  if(d.access_token){setAu(d);try{localStorage.setItem('tz_lg',lg)}catch(e){}if(kind==='su')await rpc('set_nick',{n:lg}).catch(()=>{});$('pw').value='';$('am').textContent='';lobbyUI()}else $('am').textContent='Кіру сәтсіз аяқталды.'}
 catch(e){const m=e.message||'';$('am').textContent=/already|registered/i.test(m)?'Бұл логин бос емес.':/invalid login|credentials/i.test(m)?'Логин немесе пароль қате.':'Қате: '+m}}
$('li').onclick=()=>auth('li');$('su').onclick=()=>auth('su');
$('lo').onclick=()=>{AU=null;ASV();ocStop();MID=0;MST='';seat=-1;g=init();hist=[];lastF=-1;lobbyUI()};
async function loadPr(){try{const a=await api('/rest/v1/profiles?id=eq.'+AU.uid+'&select=nick,elo,games,wins,losses,draws,is_admin');PR=a[0]||null}catch(e){PR=null}}
function showBoard(v){['stt','bd','inf'].forEach(x=>$(x).hidden=!v)}
function stopPoll(){clearInterval(pollT);pollT=0}
function startPoll(){if(!pollT)pollT=setInterval(ptick,1500)}
async function ptick(){if(pBusy||mode!=='on'||!AU)return;pBusy=true;try{if(MID)await syncMatch();else{await listOpen();if(TID&&++tk%4===0)await listStand()}}catch(e){}pBusy=false}
async function lobbyUI(){const lg=!!AU;$('au').hidden=lg;$('lb').hidden=!lg;
 if(!lg){stopPoll();showBoard(false);return}
 await loadPr();meBlock();if(PR)$('nk').value=PR.nick;
 $('tv').hidden=!(TID&&!MID);
 if(MID){$('lob').hidden=true;$('gm').hidden=false;showBoard(true);show()}
 else if(TID){$('lob').hidden=true;$('gm').hidden=true;showBoard(false);tourUI()}
 else{$('lob').hidden=false;$('gm').hidden=true;showBoard(false);listOpen().catch(()=>{});listTop().catch(()=>{});listTour().catch(()=>{});$('adm').hidden=!(PR&&PR.is_admin)}
 startPoll()}
async function listOpen(){
 const a=await api('/rest/v1/matches?status=eq.open&'+(TID?'tid=eq.'+TID:'tid=is.null')+'&created_at=gte.'+encodeURIComponent(new Date(Date.now()-3600000).toISOString())+'&select=id,white,black,tc&order=id.desc&limit=15');
 const mp=await api('/rest/v1/matches?status=eq.playing&or=(white.eq.'+AU.uid+',black.eq.'+AU.uid+')&select=id');
 const ids=[...new Set(a.map(m=>m.white||m.black))],pf={};
 if(ids.length){(await api('/rest/v1/profiles?id=in.('+ids.join(',')+')&select=id,nick,elo')).forEach(x=>pf[x.id]=x)}
 const box=$(TID?'ol2':'ol');box.innerHTML='';
 for(const m of mp){
  const d=document.createElement('div');d.className='lbRow';
  const av=document.createElement('span');av.className='lbAv';av.textContent='\u25B6';
  const info=document.createElement('div');info.className='lbInfo';
  const t1=document.createElement('b');t1.textContent='\u041E\u0439\u044B\u043D #'+m.id;
  const t2=document.createElement('span');t2.textContent='\u0416\u0430\u043B\u0493\u0430\u0441\u044B\u043F \u0436\u0430\u0442\u049B\u0430\u043D \u043F\u0430\u0440\u0442\u0438\u044F';
  info.append(t1,t2);
  const b=document.createElement('button');b.className='btn g sm';b.textContent='\u0416\u0430\u043B\u0493\u0430\u0441\u0442\u044B\u0440\u0443';b.onclick=()=>openMatch(m.id);
  d.append(av,info,b);box.append(d)}
 if(!a.length&&!mp.length)box.innerHTML='<div class="empty">\u0410\u0448\u044B\u049B \u043E\u0439\u044B\u043D \u0436\u043E\u049B.<span>\u0416\u043E\u0493\u0430\u0440\u044B\u0434\u0430\u0493\u044B \u0431\u0430\u0442\u044B\u0440\u043C\u0430\u043C\u0435\u043D \u04E9\u0437\u0456\u04A3\u0456\u0437 \u049B\u04B1\u0440\u044B\u04A3\u044B\u0437.</span></div>';
 for(const m of a){
  const o=m.white||m.black,mine=o===AU.uid,q=pf[o]||{nick:'?',elo:'?'};
  const d=document.createElement('div');d.className='lbRow';
  const av=document.createElement('span');av.className='lbAv';av.textContent=String(q.nick||'?').slice(0,1).toUpperCase();
  const info=document.createElement('div');info.className='lbInfo';
  const t1=document.createElement('b');t1.textContent=q.nick;
  const t2=document.createElement('span');t2.textContent='\u042D\u043B\u043E '+q.elo+' \u00B7 '+(m.white?'\u0430\u049B':'\u049B\u0430\u0440\u0430')+' \u0442\u04AF\u0441'+(m.tc?' \u00B7 '+m.tc:'')+' \u00B7 #'+m.id;
  info.append(t1,t2);
  const b=document.createElement('button');b.className='btn g sm';b.textContent=mine?'\u041C\u0435\u043D\u0456\u04A3 \u043E\u0439\u044B\u043D\u044B\u043C':'\u049A\u043E\u0441\u044B\u043B\u0443';b.onclick=()=>mine?openMatch(m.id):joinM(m.id);
  d.append(av,info,b);box.append(d)}
}
async function listTop(){
 const a=await api('/rest/v1/profiles?select=nick,elo,games&order=elo.desc&limit=10');const box=$('tp');box.innerHTML='';
 if(!a.length){box.innerHTML='<div class="empty">\u0420\u0435\u0439\u0442\u0438\u043D\u0433 \u04D9\u0437\u0456\u0440\u0433\u0435 \u0431\u043E\u0441.</div>';return}
 a.forEach((p,i)=>{
  const d=document.createElement('div');d.className='lbRow';
  const r=document.createElement('span');r.className='lbRank'+(i<3?' t':'');r.textContent=i+1;
  const av=document.createElement('span');av.className='lbAv';av.textContent=String(p.nick||'?').slice(0,1).toUpperCase();
  const info=document.createElement('div');info.className='lbInfo';
  const b=document.createElement('b');b.textContent=p.nick;
  const sp=document.createElement('span');sp.textContent=p.games+' \u043E\u0439\u044B\u043D';
  info.append(b,sp);
  const e=document.createElement('span');e.className='lbElo';e.textContent=p.elo;
  d.append(r,av,info,e);box.append(d)})
}
async function joinM(id){try{await rpc('join_match',{mid:id});openMatch(id)}catch(e){$('lm').textContent='Қосыла алмады: '+e.message}}

/* Уақыт түрін таңдау: ойын құру батырмасы басылғанда ашылады. */
const TCG=[['Бюллет',[['1+0','1 мин']]],['Блиц',[['3+0','3 мин'],['3+2','3 мин + 2 сек'],['5+0','5 мин']]],['Рапид',[['10+0','10 мин'],['10+5','10 мин + 5 сек'],['15+10','15 мин + 10 сек']]],['Классика',[['30+0','30 мин'],['30+20','30 мин + 20 сек']]],['',[['','Уақытсыз']]]];
let TCS='5+0',TCP=null;
function tcRender(){const box=$('tcg');if(!box)return;box.innerHTML='';
 for(const[g,list]of TCG){
  if(g){const h=document.createElement('div');h.className='secTitle';h.style.margin='10px 0 4px';h.textContent=g;box.append(h)}
  const row=document.createElement('div');row.className='row';row.style.flexWrap='wrap';
  for(const[v,lab]of list){const b=document.createElement('button');b.className='btn'+(v===TCS?'':' g');b.style.padding='6px 12px';b.textContent=lab;b.onclick=()=>{TCS=v;tcRender()};row.append(b)}
  box.append(row)}
 const n=document.createElement('div');n.className='note';n.style.marginTop='10px';
 n.textContent='Таңдалды: '+(TCS?TCS.split('+')[0]+' мин'+(+TCS.split('+')[1]?' + '+TCS.split('+')[1]+' сек':''):'Уақытсыз');
 box.append(n)}
function tcOpen(side,tid){TCP={side,tid:tid||null};tcRender();$('tcm').style.display='flex'}
function tcClose(){$('tcm').style.display='none';TCP=null}
if($('tcx'))$('tcx').onclick=tcClose;
if($('tcm'))$('tcm').onclick=e=>{if(e.target===$('tcm'))tcClose()};
if($('tcc'))$('tcc').onclick=async()=>{if(!TCP)return;const p=TCP;tcClose();
 try{const a={side:p.side,tc:TCS};if(p.tid)a.t=p.tid;openMatch(await rpc('create_match',a))}
 catch(e){$('lm').textContent='Қате: '+e.message}};
document.querySelectorAll('[data-cm]').forEach(b=>b.onclick=()=>tcOpen(b.dataset.cm));
async function openMatch(id){MID=id;LSIG='';MST='';REP=0;FIN=0;OPP='';seat=-1;g=init();hist=[];lastF=-1;onMsg='';OC=null;$('lm').textContent='';await lobbyUI();syncMatch().catch(()=>{})}
function rebuild(mv){let s=init();lastF=-1;LP=null;const nh=[];for(const ch of mv){const i=+ch-1;if(s.over||s.p[s.turn*9+i]<=0)break;setLM(s,i);mov(s,i);nh.push(+ch)}g=s;hist=nh}
async function syncMatch(){const a=await api('/rest/v1/matches?id=eq.'+MID+'&select=*'),m=a[0];if(!m)return;
 const ns=m.white===AU.uid?0:m.black===AU.uid?1:-1;if(ns!==seat){seat=ns;me=seat<0?0:seat}
 const oid=seat===0?m.black:seat===1?m.white:null;
 if(oid&&!OPP){try{const p=await api('/rest/v1/profiles?id=eq.'+oid+'&select=nick,elo');if(p[0])OPP=p[0].nick+' ('+p[0].elo+')'}catch(e){}}
 const mv=m.moves||'',hs=hist.join('');if(mv!==hs&&!(mv.length<hs.length&&hs.startsWith(mv)&&Date.now()-lastSend<6000))rebuild(mv);LMA=m.last_move_at;
 MST=m.status;const col=seat<0?'көрермен':seat?'қара':'ақ';
 if(m.status==='open')onMsg=`Ойын #${m.id}: қарсылас күтілуде (сіз ${col} түстесіз).`+(m.tc?` Уақыт: ${m.tc}.`:'');
 else if(m.status==='playing')onMsg=`Ойын #${m.id}: сіз ${col} түспен ойнайсыз. Қарсылас: ${OPP||'?'}.`+(m.tc?` Уақыт: ${m.tc}.`:'');
 else if(m.status==='finished'){onMsg=`Ойын аяқталды: ${m.result==='d'?'тең':m.result==='w'?'ақ жеңді':'қара жеңді'}. Эло жаңартылды.`;if(FIN!==MID){FIN=MID;loadPr().then(meBlock)}}
 else onMsg='Нәтиже келіспеді: ойын даулы, эло өзгермейді.';
 if(g.over&&m.status==='playing'&&!REP&&seat>=0){REP=1;rpc('report_result',{mid:MID,res:g.k[0]>g.k[1]?'w':g.k[1]>g.k[0]?'b':'d'}).catch(()=>{REP=0})}
 OC={tc:m.tc||'',wms:m.wms,bms:m.bms,clk:m.clk,status:m.status,turn:(mv.length%2===0?0:1)};
 if(OC.tc&&MST==='playing'){if(!ocT)ocT=setInterval(ocRender,200)}else if(ocT){clearInterval(ocT);ocT=0}
 ocRender();
 const clkT=!!(OC&&OC.tc)&&MST==='playing'&&ocTimes()[1-me]<=0;
 const ctv=seat>=0&&MST==='playing'&&g.turn!==me&&(clkT||(Date.now()-Date.parse(LMA))>180000);$('ct').hidden=!ctv;
 const sig=MST+'|'+mv+'|'+onMsg+'|'+me+'|'+ctv;if(sig!==LSIG){LSIG=sig;show()}}
function sendMv(){if(!MID)return;lastSend=Date.now();LSIG='';rpc('play_move',{mid:MID,pit:hist[hist.length-1]}).catch(()=>{lastSend=0;syncMatch().catch(()=>{})})}
$('rs').onclick=async()=>{if(!MID||MST!=='playing')return;try{await rpc('resign',{mid:MID})}catch(e){$('lm').textContent=e.message}syncMatch().catch(()=>{})};
$('ct').onclick=async()=>{try{await rpc('claim_timeout',{mid:MID});$('lm').textContent=''}catch(e){$('lm').textContent=/too early/.test(e.message)?'Әлі ерте: қарсыластың уақыты әлі бітпеді.':e.message}syncMatch().catch(()=>{})};
$('bk2').onclick=()=>{ocStop();LSIG='';MID=0;MST='';seat=-1;g=init();hist=[];lastF=-1;onMsg='';lobbyUI()};
$('nks').onclick=async()=>{try{await rpc('set_nick',{n:$('nk').value});$('lm').textContent='Ат сақталды.';await lobbyUI()}catch(e){$('lm').textContent='Қате: '+(/unique|duplicate/i.test(e.message)?'бұл ат бос емес':e.message)}};
const tst=x=>{const n=Date.now(),s=Date.parse(x.starts_at),e=Date.parse(x.ends_at);return n<s?'күтуде':n<e?'жүріп жатыр':'аяқталды'};
const tfmt=x=>new Date(x.starts_at).toLocaleString('kk-KZ',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+' — '+new Date(x.ends_at).toLocaleTimeString('kk-KZ',{hour:'2-digit',minute:'2-digit'});
async function listTour(){
 const a=await api('/rest/v1/tournaments?select=*&order=starts_at.desc&limit=10'),box=$('tl');box.innerHTML='';
 if(!a.length){box.innerHTML='<div class="empty">\u0422\u0443\u0440\u043D\u0438\u0440 \u0436\u043E\u049B.<span>\u04D8\u043A\u0456\u043C\u0448\u0456 \u0436\u0430\u04A3\u0430 \u0442\u0443\u0440\u043D\u0438\u0440 \u049B\u04B1\u0440\u0430 \u0430\u043B\u0430\u0434\u044B.</span></div>';return}
 for(const x of a){
  const st=tst(x),d=document.createElement('div');d.className='tourCard';
  const top=document.createElement('div');top.className='tcTop';
  const nm=document.createElement('b');nm.textContent=x.name;
  const pill=document.createElement('span');pill.className='pill '+(st==='\u043A\u04AF\u0442\u0443\u0434\u0435'?'wait':st==='\u0436\u04AF\u0440\u0456\u043F \u0436\u0430\u0442\u044B\u0440'?'live':'end');pill.textContent=st;
  top.append(nm,pill);
  const meta=document.createElement('div');meta.className='tcMeta';meta.textContent='#'+x.id+' \u00B7 '+tfmt(x);
  const row=document.createElement('div');row.className='row';row.style.margin='10px 0 0';
  const b=document.createElement('button');b.className='btn g sm';b.textContent='\u0410\u0448\u0443';b.onclick=()=>{TID=x.id;TD=x;lobbyUI()};
  row.append(b);
  d.append(top,meta,row);box.append(d)
 }
}
function tourUI(){$('tt').textContent=TD.name;$('tu').textContent=tfmt(TD)+' · '+tst(TD);listOpen().catch(()=>{});listStand().catch(()=>{})}
async function listStand(){
 const a=await rpc('tournament_standings',{t:TID}),box=$('ts2');box.innerHTML='';
 const joined=!!(PR&&a.some(r=>r.nick===PR.nick)),act=tst(TD)==='\u0436\u04AF\u0440\u0456\u043F \u0436\u0430\u0442\u044B\u0440';
 $('tj').hidden=joined||tst(TD)==='\u0430\u044F\u049B\u0442\u0430\u043B\u0434\u044B';document.querySelectorAll('[data-tm]').forEach(b=>b.hidden=!(joined&&act));
 if(!a.length){box.innerHTML='<div class="empty">\u049A\u0430\u0442\u044B\u0441\u0443\u0448\u044B \u0436\u043E\u049B.</div>';return}
 a.forEach((r,i)=>{
  const d=document.createElement('div');d.className='lbRow';
  const rk=document.createElement('span');rk.className='lbRank'+(i<3?' t':'');rk.textContent=i+1;
  const av=document.createElement('span');av.className='lbAv';av.textContent=String(r.nick||'?').slice(0,1).toUpperCase();
  const info=document.createElement('div');info.className='lbInfo';
  const b=document.createElement('b');b.textContent=r.nick;
  const sp=document.createElement('span');sp.textContent='\u042D\u043B\u043E '+r.elo+' \u00B7 '+r.games+' \u043E\u0439\u044B\u043D';
  info.append(b,sp);
  const pt=document.createElement('span');pt.className='lbElo';pt.textContent=r.points+' \u04B1\u043F.';
  d.append(rk,av,info,pt);box.append(d)})
}
$('tb').onclick=()=>{TID=0;TD=null;lobbyUI()};
$('tj').onclick=async()=>{try{await rpc('join_tournament',{t:TID});$('lm').textContent=''}catch(e){$('lm').textContent='Қате: '+e.message}listStand().catch(()=>{})};
document.querySelectorAll('[data-tm]').forEach(b=>b.onclick=()=>tcOpen(b.dataset.tm,TID));
$('tc').onclick=async()=>{const n=$('tn').value.trim(),st=Date.now()+Math.max(0,+$('ts').value||0)*60000,en=st+Math.max(5,+$('td').value||60)*60000;
 try{await rpc('create_tournament',{n,st:new Date(st).toISOString(),en:new Date(en).toISOString()});$('tn').value='';listTour()}catch(e){$('lm').textContent='Қате: '+e.message}};
try{$('em').value=localStorage.getItem('tz_lg')||''}catch(e){}
let SH={g:0,b:{}},OPEN=[];const SB={u:'https://iygzrmtafvkggtcnkybo.supabase.co',k:'sb_publishable_93C21ltcbaPoWGcTKM02cg_Fy9hm0qG'};
const sbh=()=>({apikey:SB.k,...(SB.k.startsWith('eyJ')?{Authorization:'Bearer '+SB.k}:{}),'Content-Type':'application/json'});
async function sbPush(h){if(!SB.u||!h)return 'config';try{const r=await fetch(SB.u+'/rest/v1/games',{method:'POST',headers:{...sbh(),Prefer:'return=minimal'},body:JSON.stringify({moves:h})});return r.ok?'ok':r.status+' '+(await r.text()).slice(0,140)}catch(e){return 'network: '+e.message}}
async function sbPull(){if(!SB.u)return;try{const r=await fetch(SB.u+'/rest/v1/games?select=moves&approved=eq.true&order=id.asc&limit=2000',{headers:sbh()}),a=await r.json();if(!Array.isArray(a))return;SH={g:0,b:{}};learn(SH,a.map(x=>[...x.moves].map(p=>({p:+p}))),2);OPEN=a.slice(0,50).filter(x=>x.moves&&(x.moves[0]==='4'||x.moves[0]==='7')).map(x=>[...x.moves].slice(0,12).map(Number)).filter(l=>l.length>1)}catch(e){}}
sbPull();
function go(m){$('home').hidden=true;$('prof').hidden=true;$('app').hidden=false;setMode(m,false)}
$('pl0').onclick=()=>go('play');document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));
document.querySelector('h1').onclick=()=>{$('home').hidden=false;$('app').hidden=true;$('prof').hidden=true};
document.querySelectorAll('[data-home]').forEach(b=>b.onclick=()=>{$('home').hidden=false;$('app').hidden=true;$('prof').hidden=true});
if(AU)loadPr().then(()=>{if(PR)$('hu').textContent='Сіз кірдіңіз: '+PR.nick+' · Эло '+PR.elo}).catch(()=>{});
fillSel();setMode('play');


/* ---------------- профиль және партия тарихы ---------------- */
let HIST=[],HF='all';
function meBlock(){const el=$('me1');if(!PR){el.textContent='Профиль табылмады';return}
 el.innerHTML='<span class="whoName"></span><span class="whoMeta"></span>';
 el.firstChild.textContent=PR.nick;
 el.lastChild.textContent='Эло '+PR.elo+' · '+PR.games+' ойын · '+PR.wins+'Ж '+PR.draws+'Т '+PR.losses+'Л'}
function pfGo(){document.querySelectorAll('[data-hf]').forEach(b=>b.classList.toggle('on',b.dataset.hf===HF))}
document.querySelectorAll('[data-hf]').forEach(b=>b.onclick=()=>{HF=b.dataset.hf;pfGo();drawHist()});
document.querySelectorAll('[data-prof]').forEach(b=>b.onclick=showProfile);
$('pfOut').onclick=()=>{$('lo').onclick();showProfile()};
async function showProfile(){stopPoll();
 $('home').hidden=true;$('app').hidden=true;$('prof').hidden=false;window.scrollTo(0,0);
 const av=$('pfAv'),nm=$('pfName'),sub=$('pfSub'),st=$('pfStats'),bar=$('pfBar');
 $('pfNote').textContent='';HIST=[];HF='all';pfGo();
 if(!AU){av.textContent='?';nm.textContent='Қонақ';sub.textContent='Профиль мен партия тарихын көру үшін аккаунтқа кіріңіз.';
  st.innerHTML='';bar.hidden=true;$('pfOut').hidden=true;
  $('pfHist').innerHTML='<div class="empty">Аккаунтқа кіріңіз.<span>Онлайн бөлімінде кіру немесе тіркелу батырмалары бар.</span></div>';return}
 nm.textContent='Жүктелуде…';sub.textContent='';st.innerHTML='';bar.hidden=true;$('pfOut').hidden=false;
 await loadPr();
 if(!PR){av.textContent='?';nm.textContent='Профиль табылмады';sub.textContent='Аккаунт деректері жүктелмеді. Онлайн бөлімінде қайта көріңіз.';
  $('pfHist').innerHTML='<div class="empty">Тарих жүктелмеді.</div>';return}
 const g=+(PR.games||0),w=+(PR.wins||0),dr=+(PR.draws||0),ls=+(PR.losses||0);
 av.textContent=String(PR.nick||'?').slice(0,1).toUpperCase();nm.textContent=PR.nick;
 sub.textContent='Эло '+PR.elo+' · '+g+' ойын';
 st.innerHTML='<div class="stat"><span>Ойындар</span><b>'+g+'</b></div>'+
  '<div class="stat"><span>Жеңістер</span><b>'+w+'</b></div>'+
  '<div class="stat"><span>Тең</span><b>'+dr+'</b></div>'+
  '<div class="stat"><span>Жеңілістер</span><b>'+ls+'</b></div>';
 const wr=g?Math.round(w/g*100):0;bar.hidden=false;$('pfWr').textContent=wr+'%';$('pfWrBar').style.width=wr+'%';
 $('pfHist').innerHTML='<div class="empty">Тарих жүктелуде…</div>';
 try{await loadHistory()}catch(e){$('pfHist').innerHTML='<div class="empty">Тарихты жүктеу мүмкін болмады.<span></span></div>';
  $('pfHist').querySelector('span').textContent=String(e.message||e)}}
async function loadHistory(){
 const a=await api('/rest/v1/matches?status=eq.finished&or=(white.eq.'+AU.uid+',black.eq.'+AU.uid+')&select=*&order=id.desc&limit=40');
 const ids=[...new Set(a.map(m=>m.white===AU.uid?m.black:m.white).filter(Boolean))],pf={};
 if(ids.length){(await api('/rest/v1/profiles?id=in.('+ids.join(',')+')&select=id,nick,elo')).forEach(x=>pf[x.id]=x)}
 HIST=a.map(m=>{const white=m.white===AU.uid,opp=white?m.black:m.white,o=pf[opp]||{};
  const res=m.result==='d'?'d':m.result===undefined||m.result===null?'d':((m.result==='w')===white?'w':'l');
  return{id:m.id,opp:o.nick||'?',oe:o.elo,moves:m.moves||'',res,side:white?'ақ':'қара',at:m.last_move_at||m.created_at}});
 $('pfNote').textContent=HIST.length?'Соңғы 40 аяқталған онлайн партия. «Талдау» батырмасы жазбаны талдау бөліміне жібереді.':'';
 drawHist()}
function fmtWhen(v){if(!v)return'';const d=new Date(v);if(isNaN(d))return'';
 return d.toLocaleDateString('kk-KZ',{day:'numeric',month:'short'})+' '+d.toLocaleTimeString('kk-KZ',{hour:'2-digit',minute:'2-digit'})}
function drawHist(){const box=$('pfHist');box.innerHTML='';
 if(!AU){return}
 if(!HIST.length){box.innerHTML='<div class="empty">Әзірге аяқталған онлайн партия жоқ.<span>Онлайн бөлімінде ойнап көріңіз.</span></div>';return}
 const list=HIST.filter(x=>HF==='all'||x.res===HF);
 if(!list.length){box.innerHTML='<div class="empty">Бұл сүзгіге сай партия табылмады.</div>';return}
 for(const x of list){
  const d=document.createElement('div');d.className='hRow';
  const tag=document.createElement('span');tag.className='res '+x.res;
  tag.textContent=x.res==='w'?'Жеңіс':x.res==='l'?'Жеңіліс':'Тең';
  const info=document.createElement('div');info.className='hInfo';
  const b=document.createElement('b');b.textContent=x.opp+(x.oe?' ('+x.oe+')':'');
  const sp=document.createElement('span');
  sp.textContent='#'+x.id+' · '+x.side+' түс · '+x.moves.length+' жүріс'+(x.at?' · '+fmtWhen(x.at):'');
  info.append(b,sp);
  const btn=document.createElement('button');btn.className='btn g sm';btn.textContent='Талдау';
  btn.disabled=!x.moves;btn.onclick=()=>openAnalysis(x.moves);
  d.append(tag,info,btn);box.append(d)}}
function openAnalysis(mv){if(!mv)return;
 $('prof').hidden=true;$('home').hidden=true;$('app').hidden=false;
 $('rec').value=[...mv].join(' ');setMode('an');run()}
