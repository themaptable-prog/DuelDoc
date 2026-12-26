(() => {
  const el=id=>document.getElementById(id);
  const dialog=el('notebookDialog'), frame=el('accountFrame');
  const hosted=!!document.querySelector('meta[name="dueldoc-worker"]');
  const library=window.deviceNotes, editor=window.editorLibrary;
  let editTimer;
  let url=hosted?new URL(location.origin):null, peer=null, nonce='', owner=null, remote=[], syncing=null, greeting;
  const requests=new Map();
  const tell=text=>{el('notebookMessage').textContent=text;};
  function disconnect() {
    owner=null;remote=[];
    for(const pending of requests.values()) pending.reject(Error('Notebook disconnected. Your device copies are available.'));
    requests.clear();el('syncNow').hidden=true;
  }
  function call(operation,values={}) {
    if(!owner || !peer || peer.closed) return Promise.reject(Error('Reconnect the notebook to sync.'));
    const id=crypto.randomUUID();
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{requests.delete(id);reject(Error('Sync timed out. Your device copy is safe to retry.'));},20000);
      requests.set(id,{resolve:v=>{clearTimeout(timer);resolve(v);},reject:e=>{clearTimeout(timer);reject(e);}});
      peer.postMessage({type:'request',id,channelId:nonce,account:owner,operation,values},url.origin);
    });
  }
  function connect() {
    if(!url){tell('The cloud address is unavailable. Reopen Notebook when online.');return;}
    if(peer && !peer.closed) {
      if(hosted) frame.hidden=!frame.hidden; else peer.focus();
      return;
    }
    disconnect();nonce=crypto.randomUUID();
    const target=new URL('/account.html',url);target.hash=nonce;
    if(hosted){frame.hidden=false;frame.src=target.href;peer=frame.contentWindow;}
    else peer=window.open(target.href,'_blank','popup,width=540,height=720');
    if(!peer){tell('Allow this site to open the notebook account window.');return;}
    const hello=()=>peer?.postMessage({type:'hello',channelId:nonce},url.origin);
    clearInterval(greeting);greeting=setInterval(()=>{
      if(!peer || peer.closed){clearInterval(greeting);peer=null;disconnect();render().catch(report);return;}
      if(!owner) hello();
    },700);
    hello();tell('Unlock your account to sync selected notes.');
  }
  window.addEventListener('message',event=>{
    const msg=event.data;
    if(!url || event.origin!==url.origin || event.source!==peer || msg?.channelId!==nonce) return;
    if(msg.type==='disconnected'){try{sessionStorage.removeItem('dueldoc-connected');}catch{} disconnect();tell('Notebook disconnected. Device copies are available offline.');render().catch(report);}
    if(msg.type==='connected' && msg.account!==owner){
      disconnect();owner=msg.account;try{sessionStorage.setItem('dueldoc-connected','1');}catch{} frame.hidden=true;el('syncNow').hidden=false;
      synchronize().catch(report);
    }
    if(msg.type==='response'){
      const waiting=requests.get(msg.id);if(!waiting)return;
      requests.delete(msg.id);
      if(msg.error)waiting.reject(Object.assign(Error(msg.error),{status:msg.status}));else waiting.resolve(msg.data);
    }
  });
  function report(error){tell(error.message);}
  function run(fn){return ()=>Promise.resolve().then(fn).catch(report);}
  function button(label,fn){
    const b=document.createElement('button');b.type='button';b.className='btn';b.textContent=label;
    b.onclick=run(async()=>{b.disabled=true;try{await fn();}finally{b.disabled=false;}});return b;
  }
  function row(label,state){
    const div=document.createElement('div');div.className='library-row';
    const title=document.createElement('span'),small=document.createElement('small');
    title.textContent=label;small.textContent=state;title.append(small);div.append(title);return div;
  }
  async function keepRemote(entry) {
    const account=owner, full=await call('get',{id:entry.id});
    await navigator.locks.request('dueldoc-select-'+account+'-'+entry.id,async()=>{
      if((await library.list()).some(n=>n.account===account && n.remoteId===entry.id))return;
      const id=crypto.randomUUID();
      await library.change(id,()=>({id,account,remoteId:entry.id,title:full.title,body:full.body,rev:full.rev,dirty:false}));
    });
    await render();tell('Kept on this device. Open the note to edit it.');
  }
  async function syncOne(note,account) {
    return library.change(note.id,async local=>{
      if(!local || !account || owner!==account || local.account!==account) return;
      const current=remote.find(x=>x.id===local.remoteId);
      if(!current && local.rev) return {...local,issue:'Deleted in cloud. Your device copy is retained.'};
      if(current && current.rev!==local.rev){
        const latest=await call('get',{id:local.remoteId});
        if(!local.dirty || (latest.title===local.title && latest.body===local.body))
          return {...local,title:latest.title,body:latest.body,rev:latest.rev,dirty:false,issue:null};
        return {...local,issue:'Edited on both devices'};
      }
      if(!local.dirty) return local.issue?{...local,issue:null}:undefined;
      if(!local.title.trim() || local.title.length>150 || new TextEncoder().encode(local.body).length>256*1024)
        throw Error('Cloud notes need a title of 1–150 characters and at most 256 KiB of text.');
      const saved=await call('put',{id:local.remoteId,title:local.title,body:local.body,base:local.rev});
      return {...local,rev:saved.rev,dirty:false,issue:null};
    });
  }
  async function synchronize() {
    if(syncing) return syncing;
    if(!owner) return;
    if(!navigator.onLine){tell('Offline. Selected notes will sync after reconnecting.');return;}
    const account=owner;
    syncing=(async()=>{
      await editor.flush();
      remote=await call('list');
      let failures=[];
      for(const local of await library.list()){
        if(local.account!==account) continue;
        try{const result=await syncOne(local,account);if(result)editor.refresh(result);}
        catch(e){failures.push(local.title+' — '+e.message);}
      }
      if(owner!==account)return;
      remote=await call('list');
      await render();
      tell(failures.length?failures.join(' · '):'Sync complete. Review any changes shown below.');
    })().finally(()=>{syncing=null;});
    return syncing;
  }
  async function render(){
    const locals=await library.list(), localList=el('localNotes'), cloudList=el('cloudNotes');
    localList.replaceChildren();cloudList.replaceChildren();
    el('btnNotebook').textContent=locals.some(n=>n.issue)?'Notebook • Review':
      locals.some(n=>n.account && n.dirty)?'Notebook • Pending':'Notebook';
    el('accountConnect').textContent=owner?'Account and device approvals':'Connect notebook';
    for(const local of locals){
      const r=row(local.title,local.issue || (local.account?(local.dirty?'Changes to sync':'Kept for sync'):'Device only'));
      r.append(button('Open',async()=>{
        await editor.flush();const latest=await library.get(local.id);
        if(latest && await editor.open(latest))dialog.close();
      }));
      if(!local.account && owner) r.append(button('Sync this note',async()=>{
        await library.change(local.id,n=>({...n,account:owner,remoteId:crypto.randomUUID(),rev:0,dirty:true}));
        await synchronize();
      }));
      if(local.account) r.append(button('Stop syncing',async()=>{
        await library.change(local.id,n=>({...n,account:null,remoteId:null,rev:0,dirty:false,issue:null}));
        await render();
      }));
      if(local.issue && local.account===owner) r.append(button('Keep edits as new cloud note',async()=>{
        await library.change(local.id,n=>({...n,remoteId:crypto.randomUUID(),rev:0,dirty:true,issue:null}));await synchronize();
      }));
      r.append(button('Remove from device',async()=>{
        if(!confirm('Remove “'+local.title+'” from this device? Any device-only edits will be removed.'))return;
        await editor.flush();await library.change(local.id,()=>null);editor.remove(local.id);await render();
      }));
      localList.append(r);
    }
    if(!locals.length)localList.textContent='No notes kept on this device yet.';
    if(!owner){cloudList.textContent='Connect to choose notes for this device.';return;}
    for(const entry of remote){
      const onDevice=locals.some(n=>n.account===owner && n.remoteId===entry.id);
      const r=row(entry.title,onDevice?'On this device':'Cloud only');
      if(!onDevice)r.append(button('Keep on device',()=>keepRemote(entry)));
      r.append(button('Delete from cloud',async()=>{
        if(!confirm('Delete “'+entry.title+'” from your cloud notebook? Downloaded device copies will be retained.'))return;
        await call('delete',{id:entry.id,base:entry.rev});await synchronize();
      }));cloudList.append(r);
    }
    if(!remote.length)cloudList.textContent='No synced notes yet.';
  }
  async function show(){
    if(!dialog.open) dialog.showModal();
    el('exportFile').hidden=!editor.snapshot().doc.library;
    await editor.flush();await render();
    if(!url && location.protocol!=='file:'){
      try{const config=await (await fetch('./notebook-url.json')).json();const configured=new URL(config.url);
        if(configured.protocol==='https:')url=configured;}catch{}
    }
    if(owner) await synchronize();
    else if(hosted && !peer && navigator.onLine)connect();
  }
  el('btnNotebook').onclick=el('btnOpen').onclick=run(show);
  el('exportFile').onclick=()=>editor.exportFile();
  el('accountConnect').onclick=connect;
  el('syncNow').onclick=run(synchronize);
  el('keepActive').onclick=run(async()=>{
    const snap=editor.snapshot();
    if(snap.doc.library && !snap.doc.writeError){tell('This note is already on this device.');return;}
    const id=crypto.randomUUID();
    const note=await library.change(id,()=>({id,title:snap.title,body:snap.body,account:null,rev:0,dirty:false}));
    editor.attach(snap,note);el('exportFile').hidden=!editor.snapshot().doc.library;await render();tell('Saved on this device. Choose Sync this note to share it between devices.');
  });
  window.addEventListener('notebook-save',run(async()=>{if(owner)await synchronize();}));
  window.addEventListener('notebook-edited',()=>{
    clearTimeout(editTimer);editTimer=setTimeout(()=>{(owner?synchronize():render()).catch(report);},1800);
  });
  window.addEventListener('online',run(async()=>{
    if(hosted && !peer && sessionStorage.getItem('dueldoc-connected'))connect();
    if(owner)await synchronize();
  }));
  window.addEventListener('load',()=>{
    if(hosted && navigator.onLine && sessionStorage.getItem('dueldoc-connected') && !peer)connect();
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden && owner)synchronize().catch(report);});
  setInterval(()=>{if(owner && !document.hidden)synchronize().catch(report);},45000);
})();
