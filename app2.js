let LMA='',LSIG='',lastSend=0,TID=0,TD=null,tk=0,seat=-1,MID=0,MST='',FIN=0,OPP='',onMsg='',REP=0,AU=null,PR=null,pollT=0,pBusy=false;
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
$('lo').onclick=()=>{AU=null;ASV();MID=0;MST='';seat=-1;g=init();hist=[];lastF=-1;lobbyUI()};
async function loadPr(){try{const a=await api('/rest/v1/profiles?id=eq.'+AU.uid+'&select=nick,elo,games,wins,losses,draws,is_admin');PR=a[0]||null}catch(e){PR=null}}
function showBoard(v){['stt','bd','inf'].forEach(x=>$(x).hidden=!v)}
function stopPoll(){clearInterval(pollT);pollT=0}
function startPoll(){if(!pollT)pollT=setInterval(ptick,1500)}
async function ptick(){if(pBusy||mode!=='on'||!AU)return;pBusy=true;try{if(MID)await syncMatch();else{await listOpen();if(TID&&++tk%4===0)await listStand()}}catch(e){}pBusy=false}
async function lobbyUI(){const lg=!!AU;$('au').hidden=lg;$('lb').hidden=!lg;
 if(!lg){stopPoll();showBoard(false);return}
 await loadPr();$('me1').textContent=PR?`${PR.nick} · Эло ${PR.elo} · ${PR.games} ойын (${PR.wins}Ж ${PR.draws}Т ${PR.losses}Л)`:'Профиль табылмады (SQL орындалды ма?)';if(PR)$('nk').value=PR.nick;
 $('tv').hidden=!(TID&&!MID);
 if(MID){$('lob').hidden=true;$('gm').hidden=false;showBoard(true);show()}
 else if(TID){$('lob').hidden=true;$('gm').hidden=true;showBoard(false);tourUI()}
 else{$('lob').hidden=false;$('gm').hidden=true;showBoard(false);listOpen().catch(()=>{});listTop().catch(()=>{});listTour().catch(()=>{});$('adm').hidden=!(PR&&PR.is_admin)}
 startPoll()}
async function listOpen(){const a=await api('/rest/v1/matches?status=eq.open&'+(TID?'tid=eq.'+TID:'tid=is.null')+'&created_at=gte.'+encodeURIComponent(new Date(Date.now()-3600000).toISOString())+'&select=id,white,black&order=id.desc&limit=15');
 const mp=await api('/rest/v1/matches?status=eq.playing&or=(white.eq.'+AU.uid+',black.eq.'+AU.uid+')&select=id');
 const ids=[...new Set(a.map(m=>m.white||m.black))],pf={};
 if(ids.length){(await api('/rest/v1/profiles?id=in.('+ids.join(',')+')&select=id,nick,elo')).forEach(x=>pf[x.id]=x)}
 const box=$(TID?'ol2':'ol');box.innerHTML='';
 for(const m of mp){const d=document.createElement('div');d.className='mv';d.innerHTML='<span>#'+m.id+'</span><span>Жалғасып жатқан ойын</span>';const b=document.createElement('button');b.className='btn g';b.textContent='Жалғастыру';b.onclick=()=>openMatch(m.id);d.append(b);box.append(d)}
 if(!a.length&&!mp.length)box.innerHTML='<div class="note">Ашық ойын жоқ. Өзіңіз құрыңыз.</div>';
 for(const m of a){const o=m.white||m.black,mine=o===AU.uid,q=pf[o]||{nick:'?',elo:'?'},d=document.createElement('div');d.className='mv';
  d.innerHTML='<span>#'+m.id+'</span><span></span><span>'+(m.white?'ақ':'қара')+'</span>';d.children[1].textContent=q.nick+' ('+q.elo+')';
  const b=document.createElement('button');b.className='btn g';b.textContent=mine?'Менің ойыным':'Қосылу';b.onclick=()=>mine?openMatch(m.id):joinM(m.id);d.append(b);box.append(d)}}
async function listTop(){const a=await api('/rest/v1/profiles?select=nick,elo,games&order=elo.desc&limit=10');const box=$('tp');box.innerHTML='';
 a.forEach((p,i)=>{const d=document.createElement('div');d.className='mv';d.innerHTML='<span>'+(i+1)+'</span><span></span><small></small>';d.children[1].textContent=p.nick;d.children[2].textContent=p.elo;box.append(d)})}
async function joinM(id){try{await rpc('join_match',{mid:id});openMatch(id)}catch(e){$('lm').textContent='Қосыла алмады: '+e.message}}
document.querySelectorAll('[data-cm]').forEach(b=>b.onclick=async()=>{try{openMatch(await rpc('create_match',{side:b.dataset.cm}))}catch(e){$('lm').textContent='Қате: '+e.message}});
async function openMatch(id){MID=id;LSIG='';MST='';REP=0;FIN=0;OPP='';seat=-1;g=init();hist=[];lastF=-1;onMsg='';$('lm').textContent='';await lobbyUI();syncMatch().catch(()=>{})}
function rebuild(mv){let s=init();lastF=-1;LP=null;const nh=[];for(const ch of mv){const i=+ch-1;if(s.over||s.p[s.turn*9+i]<=0)break;setLM(s,i);mov(s,i);nh.push(+ch)}g=s;hist=nh}
async function syncMatch(){const a=await api('/rest/v1/matches?id=eq.'+MID+'&select=*'),m=a[0];if(!m)return;
 const ns=m.white===AU.uid?0:m.black===AU.uid?1:-1;if(ns!==seat){seat=ns;me=seat<0?0:seat}
 const oid=seat===0?m.black:seat===1?m.white:null;
 if(oid&&!OPP){try{const p=await api('/rest/v1/profiles?id=eq.'+oid+'&select=nick,elo');if(p[0])OPP=p[0].nick+' ('+p[0].elo+')'}catch(e){}}
 const mv=m.moves||'',hs=hist.join('');if(mv!==hs&&!(mv.length<hs.length&&hs.startsWith(mv)&&Date.now()-lastSend<6000))rebuild(mv);LMA=m.last_move_at;
 MST=m.status;const col=seat<0?'көрермен':seat?'қара':'ақ';
 if(m.status==='open')onMsg=`Ойын #${m.id}: қарсылас күтілуде (сіз ${col} түстесіз).`;
 else if(m.status==='playing')onMsg=`Ойын #${m.id}: сіз ${col} түспен ойнайсыз. Қарсылас: ${OPP||'?'}.`;
 else if(m.status==='finished'){onMsg=`Ойын аяқталды: ${m.result==='d'?'тең':m.result==='w'?'ақ жеңді':'қара жеңді'}. Эло жаңартылды.`;if(FIN!==MID){FIN=MID;loadPr().then(()=>{if(PR)$('me1').textContent=`${PR.nick} · Эло ${PR.elo} · ${PR.games} ойын`})}}
 else onMsg='Нәтиже келіспеді: ойын даулы, эло өзгермейді.';
 if(g.over&&m.status==='playing'&&!REP&&seat>=0){REP=1;rpc('report_result',{mid:MID,res:g.k[0]>g.k[1]?'w':g.k[1]>g.k[0]?'b':'d'}).catch(()=>{REP=0})}
 const ctv=seat>=0&&MST==='playing'&&g.turn!==me&&(Date.now()-Date.parse(LMA))>180000;$('ct').hidden=!ctv;
 const sig=MST+'|'+mv+'|'+onMsg+'|'+me+'|'+ctv;if(sig!==LSIG){LSIG=sig;show()}}
function sendMv(){if(!MID)return;lastSend=Date.now();LSIG='';rpc('play_move',{mid:MID,pit:hist[hist.length-1]}).catch(()=>{lastSend=0;syncMatch().catch(()=>{})})}
$('rs').onclick=async()=>{if(!MID||MST!=='playing')return;try{await rpc('resign',{mid:MID})}catch(e){$('lm').textContent=e.message}syncMatch().catch(()=>{})};
$('ct').onclick=async()=>{try{await rpc('claim_timeout',{mid:MID});$('lm').textContent=''}catch(e){$('lm').textContent=/too early/.test(e.message)?'Әлі ерте: 3 минут күту керек.':e.message}syncMatch().catch(()=>{})};
$('bk2').onclick=()=>{LSIG='';MID=0;MST='';seat=-1;g=init();hist=[];lastF=-1;onMsg='';lobbyUI()};
$('nks').onclick=async()=>{try{await rpc('set_nick',{n:$('nk').value});$('lm').textContent='Ат сақталды.';await lobbyUI()}catch(e){$('lm').textContent='Қате: '+(/unique|duplicate/i.test(e.message)?'бұл ат бос емес':e.message)}};
const tst=x=>{const n=Date.now(),s=Date.parse(x.starts_at),e=Date.parse(x.ends_at);return n<s?'күтуде':n<e?'жүріп жатыр':'аяқталды'};
const tfmt=x=>new Date(x.starts_at).toLocaleString('kk-KZ',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+' — '+new Date(x.ends_at).toLocaleTimeString('kk-KZ',{hour:'2-digit',minute:'2-digit'});
async function listTour(){const a=await api('/rest/v1/tournaments?select=*&order=starts_at.desc&limit=10'),box=$('tl');box.innerHTML='';
 if(!a.length){box.innerHTML='<div class="note">Турнир жоқ.</div>';return}
 for(const x of a){const d=document.createElement('div');d.className='mv';d.innerHTML='<span>#'+x.id+'</span><span></span><small style="min-width:80px"></small>';d.children[1].textContent=x.name;d.children[2].textContent=tst(x);
  const b=document.createElement('button');b.className='btn g';b.textContent='Ашу';b.onclick=()=>{TID=x.id;TD=x;lobbyUI()};d.append(b);box.append(d)}}
function tourUI(){$('tt').textContent=TD.name;$('tu').textContent=tfmt(TD)+' · '+tst(TD);listOpen().catch(()=>{});listStand().catch(()=>{})}
async function listStand(){const a=await rpc('tournament_standings',{t:TID}),box=$('ts2');box.innerHTML='';
 const joined=!!(PR&&a.some(r=>r.nick===PR.nick)),act=tst(TD)==='жүріп жатыр';
 $('tj').hidden=joined||tst(TD)==='аяқталды';document.querySelectorAll('[data-tm]').forEach(b=>b.hidden=!(joined&&act));
 if(!a.length)box.innerHTML='<div class="note">Қатысушы жоқ.</div>';
 a.forEach((r,i)=>{const d=document.createElement('div');d.className='mv';d.innerHTML='<span>'+(i+1)+'</span><span></span><small></small><small></small>';d.children[1].textContent=r.nick+' ('+r.elo+')';d.children[2].textContent=r.games+' ойын';d.children[3].textContent=r.points+' ұп.';box.append(d)})}
$('tb').onclick=()=>{TID=0;TD=null;lobbyUI()};
$('tj').onclick=async()=>{try{await rpc('join_tournament',{t:TID});$('lm').textContent=''}catch(e){$('lm').textContent='Қате: '+e.message}listStand().catch(()=>{})};
document.querySelectorAll('[data-tm]').forEach(b=>b.onclick=async()=>{try{openMatch(await rpc('create_match',{side:b.dataset.tm,t:TID}))}catch(e){$('lm').textContent='Қате: '+e.message}});
$('tc').onclick=async()=>{const n=$('tn').value.trim(),st=Date.now()+Math.max(0,+$('ts').value||0)*60000,en=st+Math.max(5,+$('td').value||60)*60000;
 try{await rpc('create_tournament',{n,st:new Date(st).toISOString(),en:new Date(en).toISOString()});$('tn').value='';listTour()}catch(e){$('lm').textContent='Қате: '+e.message}};
try{$('em').value=localStorage.getItem('tz_lg')||''}catch(e){}
let SH={g:0,b:{}},OPEN=[];const SB={u:'https://iygzrmtafvkggtcnkybo.supabase.co',k:'sb_publishable_93C21ltcbaPoWGcTKM02cg_Fy9hm0qG'};
const sbh=()=>({apikey:SB.k,...(SB.k.startsWith('eyJ')?{Authorization:'Bearer '+SB.k}:{}),'Content-Type':'application/json'});
async function sbPush(h){if(!SB.u||!h)return 'config';try{const r=await fetch(SB.u+'/rest/v1/games',{method:'POST',headers:{...sbh(),Prefer:'return=minimal'},body:JSON.stringify({moves:h})});return r.ok?'ok':r.status+' '+(await r.text()).slice(0,140)}catch(e){return 'network: '+e.message}}
async function sbPull(){if(!SB.u)return;try{const r=await fetch(SB.u+'/rest/v1/games?select=moves&approved=eq.true&order=id.asc&limit=2000',{headers:sbh()}),a=await r.json();if(!Array.isArray(a))return;SH={g:0,b:{}};learn(SH,a.map(x=>[...x.moves].map(p=>({p:+p}))),2);OPEN=a.slice(0,50).filter(x=>x.moves&&(x.moves[0]==='4'||x.moves[0]==='7')).map(x=>[...x.moves].slice(0,12).map(Number)).filter(l=>l.length>1)}catch(e){}}
sbPull();
function go(m){$('home').hidden=true;$('app').hidden=false;setMode(m)}
$('pl0').onclick=()=>go('play');document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));
document.querySelector('h1').onclick=()=>{$('home').hidden=false;$('app').hidden=true};
if(AU)loadPr().then(()=>{if(PR)$('hu').textContent='Сіз кірдіңіз: '+PR.nick+' · Эло '+PR.elo}).catch(()=>{});
fillSel();setMode('play');
