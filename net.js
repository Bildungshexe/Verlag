/* Verbindung Leitstand <-> Gruppen. PeerJS (Netzwerk) oder BroadcastChannel (nur dieselbe Browser-Sitzung, zum Testen: ?lokal=1) */
window.Net=(function(){
 /* Ein-Geräte-Modus: Leitstand und Gruppen laufen als Rahmen in Verlagsduell_Lehrkraft_EinRechner.html, ganz ohne Internet */
 const frame=/[?&]frame=1/.test(location.search)&&window.parent!==window;
 if(frame){const P=window.parent,solo=/[?&]solo=1/.test(location.search);
  return{frame:true,solo,turn:!solo,lokal:false,
   host(code,h){window.addEventListener('message',e=>{const d=e.data;if(d&&d.vdf&&d.to==='host')h.onMsg(d.msg,x=>P.postMessage({vdf:1,to:d.msg.tok,msg:x},'*'))});
    setTimeout(()=>{P.postMessage({vdf:1,t:'room',code},'*');h.onReady&&h.onReady()},0);return{frame:true}},
   join(code,tok,h){window.addEventListener('message',e=>{const d=e.data;if(d&&d.vdf&&d.to===tok)h.onMsg(d.msg)});
    setTimeout(()=>h.onOpen&&h.onOpen(),0);
    return{send:m=>P.postMessage({vdf:1,to:'host',msg:Object.assign({tok},m)},'*'),isOpen:()=>true,frame:true}}}}
 /* Schulnetz-Modus: Der Lehrerrechner ist selbst Server (Spielserver_starten.cmd). Alles bleibt im Schulnetz, kein Internet nötig. */
 const lan=/[?&]lan=1/.test(location.search)&&/^https?:/.test(location.protocol);
 if(lan){
  const chain={};
  const post=(to,m)=>{chain[to]=(chain[to]||Promise.resolve()).then(()=>fetch('/lan/send?to='+encodeURIComponent(to),{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(m)})).catch(()=>{})};
  const poll=(me,cb,ms,up,down)=>{let fails=0,ok=false;
   const loop=()=>fetch('/lan/poll?me='+encodeURIComponent(me)+'&_='+Date.now(),{cache:'no-store'}).then(r=>{if(!r.ok)throw 0;return r.json()})
    .then(a=>{fails=0;if(!ok){ok=true;up&&up()}a.forEach(m=>{try{cb(m)}catch(e){console.error(e)}})})
    .catch(()=>{fails++;if(fails===3&&ok){ok=false;down&&down()}if(fails===3&&!ok&&!loop.warned){loop.warned=true;down&&down()}})
    .finally(()=>setTimeout(loop,ms));
   loop()};
  return{lan:true,lokal:false,
   host(code,h){poll('h-'+code,m=>h.onMsg(m,x=>post('g-'+code+'-'+m.tok,x)),300,()=>h.onReady&&h.onReady(),()=>h.onError&&h.onError({type:'lan'}));return{lan:true}},
   join(code,tok,h){let open=false;
    poll('g-'+code+'-'+tok,m=>h.onMsg(m),450,()=>{open=true;h.onOpen&&h.onOpen()},()=>{open=false;h.onClose&&h.onClose()});
    return{send:m=>post('h-'+code,Object.assign({tok},m)),isOpen:()=>open}}}}
 const lokal=/[?&]lokal=1/.test(location.search)||typeof Peer==='undefined';
 const pid=c=>'vdduell-'+String(c).toLowerCase();
 function host(code,h){
  if(lokal){const ch=new BroadcastChannel('vd-'+code);
   ch.onmessage=e=>{const m=e.data;if(m&&m.to==='host')h.onMsg(m.msg,x=>ch.postMessage({to:m.msg.tok,msg:x}))};
   setTimeout(()=>h.onReady&&h.onReady(),0);return{lokal:true}}
  const p=new Peer(pid(code));
  p.on('open',()=>h.onReady&&h.onReady());
  p.on('error',e=>h.onError&&h.onError(e));
  p.on('connection',c=>{c.on('data',d=>h.onMsg(d,x=>{try{c.send(x)}catch(_){}}));});
  return{peer:p}}
 function join(code,tok,h){
  if(lokal){const ch=new BroadcastChannel('vd-'+code);
   ch.onmessage=e=>{if(e.data&&e.data.to===tok)h.onMsg(e.data.msg)};
   setTimeout(()=>h.onOpen&&h.onOpen(),0);
   return{send:m=>ch.postMessage({to:'host',msg:Object.assign({tok},m)}),lokal:true}}
  let p=new Peer(),c=null,open=false,dead=false;
  const connect=()=>{if(dead)return;c=p.connect(pid(code),{reliable:true});
   c.on('open',()=>{open=true;h.onOpen&&h.onOpen()});
   c.on('data',d=>h.onMsg(d));
   c.on('close',()=>{open=false;h.onClose&&h.onClose();setTimeout(connect,2000)});
   c.on('error',()=>{});};
  p.on('open',connect);
  p.on('error',e=>{h.onError&&h.onError(e);if(e.type==='peer-unavailable'){setTimeout(connect,2500)}});
  return{send:m=>{if(open)c.send(Object.assign({tok},m))},isOpen:()=>open}}
 return{host,join,lokal};
})();
