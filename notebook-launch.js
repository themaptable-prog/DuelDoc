(() => {
  const el=id=>document.getElementById(id);
  const dialog=el('notebookDialog'), frame=el('accountFrame');
  const hosted=!!document.querySelector('meta[name="dueldoc-worker"]');
  const library=window.deviceNotes, editor=window.editorLibrary;
  let editTimer,filter='all',expanded='',lastSync=null,syncError='',entries=[],renderVersion=0;
  const index=window.noteIndex;
  let changes;
  try{changes=new BroadcastChannel('dueldoc-library-v1');}catch{}
  const tabs=[...dialog.querySelectorAll('[data-filter]')];
  const dateFormat=new Intl.DateTimeFormat(undefined,{day:'numeric',month:'short',year:'numeric'});
  const clock=new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'});
  function connection(){
    const state=el('connectionState');
    state.dataset.state=!navigator.onLine || syncError?'error':syncing?'busy':owner?'ready':'';
    state.textContent=!navigator.onLine?'Offline · device copies available':syncError?'Sync interrupted':
      !owner?'On this device':syncing?'Syncing…':lastSync?'Last sync '+clock.format(lastSync):'Connected';
    el('accountConnect').disabled=!navigator.onLine && !peer;
    el('syncNow').hidden=!owner;
    el('syncNow').disabled=!!syncing || !navigator.onLine;
    el('accountConnect').textContent=hosted && !frame.hidden?'Hide account':owner?'Account & devices':'Connect notebook';
  }
  let url=hosted?new URL(location.origin):null, peer=null, nonce='', owner=null, remote=[], syncing=null, greeting;
  const requests=new Map();
  const tell=text=>{el('notebookMessage').textContent=text;};
  function disconnect() {
    owner=null;remote=[];syncError='';lastSync=null;entries=[];
    el('noteList').replaceChildren();connection();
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
      if(hosted) {frame.hidden=!frame.hidden;el('indexBody').scrollTop=0;connection();} else peer.focus();
      return;
    }
    disconnect();nonce=crypto.randomUUID();
    const target=new URL('/account.html',url);target.hash=nonce;
    if(hosted){frame.hidden=false;frame.src=target.href;peer=frame.contentWindow;el('indexBody').scrollTop=0;connection();}
    else peer=window.open(target.href,'_blank','popup,width=540,height=720');
    if(!peer){tell('Allow this site to open the notebook account window.');return;}
    const hello=()=>peer?.postMessage({type:'hello',channelId:nonce},url.origin);
    clearInterval(greeting);greeting=setInterval(()=>{
      if(!peer || peer.closed){clearInterval(greeting);peer=null;disconnect();render().catch(report);return;}
      if(!owner) hello();
    },700);
    hello();tell('Unlock your account to sync selected notes.');
    render().catch(report);
  }
  window.addEventListener('message',event=>{
    const msg=event.data;
    if(!url || event.origin!==url.origin || event.source!==peer || msg?.channelId!==nonce) return;
    if(msg.type==='disconnected'){
      try{sessionStorage.removeItem('dueldoc-connected');}catch{}
      const account=owner;
      disconnect();
      if(msg.signedOut && msg.account===account && account && Array.isArray(msg.revisions)){
        tell('Signed out. Checking device copies…');
        cleanCopies(account,msg.revisions).catch(error=>{tell('Signed out. Check remaining copies. '+error.message);render().catch(report);});
      } else {
        tell(msg.signedOut?'Signed out. Device copies remain available.':'Device copies remain available offline.');
        render().catch(report);
      }
    }
    if(msg.type==='connected' && msg.account!==owner){
      disconnect();owner=msg.account;try{sessionStorage.setItem('dueldoc-connected','1');}catch{} frame.hidden=true;connection();tell('');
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
  function closeCopy(id){
    editor.remove(id);
    changes?.postMessage({removed:id});
  }
  if(changes) changes.onmessage=async event=>{
    const id=event.data?.removed;
    if(!id) return;
    try{
      await editor.flush();
      if(!await library.get(id) && editor.canRemove(id)) editor.remove(id);
      await render();
    }catch(e){report(e);}
  };
  async function cleanCopies(account,revisions) {
    const revs=new Map(revisions.map(r=>[r.id,r]));
    let removed=0, kept=0;
    await editor.flush();
    for(const note of await library.list()){
      if(note.account!==account)continue;
      const result=await library.change(note.id,n=>{
        if(n && editor.canRemove(n.id) && index.removable(n,revs.get(n.remoteId),account)) return null;
      });
      if(result){kept++;continue;}
      closeCopy(note.id);removed++;
    }
    await render();
    tell('Signed out. Removed '+removed+' synced device copies. '+(kept?kept+' copies kept for review. ':'')+'Device-only notes and cloud notes are unchanged.');
  }
  async function keepRemote(entry) {
    const account=owner, full=await call('get',{id:entry.id});
    return navigator.locks.request('dueldoc-select-'+account+'-'+entry.id,async()=>{
      if(!account || owner!==account) throw Error('Reconnect before downloading this note.');
      const existing=(await library.list()).find(n=>n.account===account && n.remoteId===entry.id);
      if(existing) return existing;
      const id=crypto.randomUUID();
      return library.change(id,()=>({id,account,remoteId:entry.id,title:full.title,body:full.body,rev:full.rev,dirty:false,updated:entry.updated*1000 || Date.now()}));
    });
  }
  async function syncOne(note,account) {
    return library.change(note.id,async local=>{
      if(!local || !account || owner!==account || local.account!==account) return;
      const current=remote.find(x=>x.id===local.remoteId);
      if(!current && local.rev) return {...local,issue:'Deleted in cloud. Your device copy is retained.'};
      if(current && current.rev!==local.rev){
        const latest=await call('get',{id:local.remoteId});
        if(!local.dirty || (latest.title===local.title && latest.body===local.body))
          return {...local,title:latest.title,body:latest.body,rev:latest.rev,updated:current.updated*1000 || Date.now(),dirty:false,issue:null};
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
    if(syncing) {
      // A change during an in-flight sync may have missed its turn.
      clearTimeout(editTimer);
      editTimer=setTimeout(()=>{if(owner)synchronize().catch(report);},1800);
      return syncing;
    }
    if(!owner) return;
    if(!navigator.onLine){connection();await render();return;}
    const account=owner;
    syncing=(async()=>{
      await editor.flush();
      if(owner!==account)return;
      const first=await call('list');
      if(owner!==account)return;
      remote=first;
      let changed=false;
      let failures=[];
      for(const local of await library.list()){
        if(owner!==account)return;
        if(local.account!==account) continue;
        try{const result=await syncOne(local,account);if(result){editor.refresh(result);if(result.rev!==local.rev)changed=true;}}
        catch(e){failures.push(local.title+' — '+e.message);}
      }
      if(owner!==account)return;
      if(changed || failures.length) {
        const fresh=await call('list');
        if(owner!==account)return;
        remote=fresh;
      }
      if(!failures.length) lastSync=Date.now();
      if(failures.length || syncError) tell(failures.join(' · '));
      syncError=failures.join(' · ');
      await render();
    })().catch(async error=>{
      if(owner===account){
        syncError=error.message;
        if(error.status===401){
          clearInterval(greeting);peer=null;frame.hidden=true;frame.removeAttribute('src');disconnect();
          render().catch(report);
        }
        if(owner)await render();
        report(error);
      }
    }).finally(()=>{syncing=null;connection();});
    connection();
    return syncing;
  }
  function resetFilters(){
    filter='all';el('findNote').value='';expanded='';el('indexBody').scrollTop=0;
  }
  function draw(){
    const list=el('noteList'), query=el('findNote').value, order=el('orderNotes').value;
    const active=list.contains(document.activeElement)?document.activeElement:null;
    const focusKey=active?.closest('.library-row')?.dataset.key;
    list.replaceChildren();
    for(const tab of tabs){
      const name=tab.dataset.filter;
      tab.setAttribute('aria-pressed',String(name===filter));
      tab.querySelector('span').textContent=entries.filter(e=>name==='all'||(name==='review'?e.attention:e[name==='device'?'local':'remote'])).length;
    }
    const selection=index.select(entries,filter,query,order);
    for(const entry of selection) {
      const {local,remote:cloud,title,state,time}=entry, key=local?.id || cloud.id;
      const line=document.createElement('div');line.className='library-row';line.dataset.key=key;
      const open=async beside=>{
        await editor.flush();
        const note=local || await keepRemote(cloud);
        if(await editor.open(note,beside)){dialog.close();editor.focus();}
        if(!local) await render();
      };
      const primary=button('',()=>open(false));primary.className='note-main';
      primary.setAttribute('aria-label',(local?'Open ':'Keep on device and open ')+title);
      const info=document.createElement('span'),name=document.createElement('strong');
      name.textContent=title;name.title=title;
      if(local?.pinned){
        const star=document.createElement('span');star.textContent='★';star.className='pin';star.title='Pinned';name.prepend(star);
      }
      const detail=document.createElement('small'),status=document.createElement('span');
      status.className=entry.attention?'attention':state==='Synced'?'synced':'';
      status.textContent=state==='Synced' && (!navigator.onLine || syncError)?'Offline copy':state;
      detail.append(status);
      if(time)detail.append(' · '+(new Date(time).toDateString()===new Date().toDateString()?clock.format(time):dateFormat.format(time)));
      if(local && editor.snapshot().doc.library===local.id)detail.append(' · Active pane');
      info.append(name,detail);primary.append(info);line.append(primary);
      if(local && !local.account && owner){
        line.append(button('Sync this note',async()=>{
          const account=owner;
          await library.change(local.id,n=>{
            if(!n || n.account || !account || account!==owner) throw Error('Reopen your notebook to refresh this note.');
            return {...n,account,remoteId:crypto.randomUUID(),rev:0,dirty:true};
          });
          await render();await synchronize();
        }));
      } else if(!local) {
        const download=button('Keep & open',()=>open(false));
        download.disabled=!navigator.onLine;primary.disabled=download.disabled;
        line.append(download);
      } else line.append(button('Open',()=>open(false)));
      const more=button('•••',()=>{
        expanded=expanded===key?'':key;
        draw();
      });
      more.classList.add('more');more.setAttribute('aria-label','More actions for '+title);
      more.setAttribute('aria-expanded',String(expanded===key));line.append(more);
      if(expanded===key){
        const actions=document.createElement('div');actions.className='note-actions';
        if(local?.id!==editor.snapshot().doc.library || !local){
          const beside=button(local?'Open beside':'Keep & open beside',()=>open(true));
          beside.disabled=!local && !navigator.onLine;actions.append(beside);
        }
        if(!local){
          const keep=button('Keep on device',async()=>{
            await keepRemote(cloud);await render();tell('Available offline on this device.');
          });
          keep.disabled=!navigator.onLine;actions.append(keep);
        } else {
          actions.append(button(local.pinned?'Unpin':'Pin',async()=>{
            await library.change(local.id,n=>n?{...n,pinned:!n.pinned}:undefined);
            expanded='';await render();
          }));
          if(local.account)actions.append(button('Stop syncing',async()=>{
            if(!confirm('Keep this device copy separately? Future edits will stay on this device.'))return;
            await library.change(local.id,n=>n?{...n,account:null,remoteId:null,rev:0,dirty:false,issue:null}:undefined);
            await render();
          }));
          if(local.issue && local.account===owner)actions.append(button('Keep edits as new cloud note',async()=>{
            await library.change(local.id,n=>{
              if(!n || !n.issue || n.account!==owner) throw Error('Refresh the notebook and review the latest copy.');
              return {...n,remoteId:crypto.randomUUID(),rev:0,dirty:true,issue:null};
            });
            await render();await synchronize();
          }));
          const remove=button('Remove from device',async()=>{
            const risk=!local.account?'This is a device-only note.':local.dirty||local.issue?'Any changes only on this device will be lost.':'Your cloud copy is unchanged.';
            if(!confirm('Remove “'+title+'” from this device? '+risk))return;
            await editor.flush();
            await library.change(local.id,n=>{
              if(!editor.canRemove(local.id) || n && (n.title!==title || n.body!==local.body || n.account!==local.account || n.rev!==local.rev))
                throw Error('The note changed. Review the latest copy before removing it.');
              return null;
            });
            closeCopy(local.id);await render();
          });
          remove.classList.add('danger');actions.append(remove);
        }
        if(cloud){
          const del=button('Delete from cloud',async()=>{
            if(!confirm('Delete “'+cloud.title+'” from your cloud notebook? Downloaded device copies will be retained.'))return;
            await call('delete',{id:cloud.id,base:cloud.rev});await synchronize();
          });
          del.disabled=!navigator.onLine;del.classList.add('danger');actions.append(del);
        }
        line.append(actions);
      }
      list.append(line);
      if(focusKey===key) ([...line.querySelectorAll('button')].find(b=>b.textContent===active.textContent)||more).focus({preventScroll:true});
    }
    if(!selection.length){
      const empty=document.createElement('p');empty.className='empty';
      empty.textContent=query.trim()?'No matching notes. Try another word or filter.':
        filter==='review'?'No pending edits or conflicts.':
        filter==='cloud'?(owner?'No cloud notes yet. Choose Sync this note beside a device note.':'Connect your notebook to see cloud notes.'):
        'Keep an active document here to open it offline, or connect your cloud notebook.';
      list.append(empty);
    }
  }
  async function render(){
    const ticket=++renderVersion;
    const locals=await library.list();
    if(ticket!==renderVersion)return;
    entries=index.merge(locals,remote,owner);
    el('btnNotebook').textContent=syncError || locals.some(n=>n.issue)?'Notebook • Review':
      locals.some(n=>n.account && n.dirty)?'Notebook • Pending':'Notebook';
    const doc=editor.snapshot().doc;
    el('keepActive').hidden=!!doc?.library && !doc.writeError;
    el('exportFile').hidden=!doc?.library;
    connection();
    if(dialog.open) draw();
  }
  for(const tab of tabs) tab.onclick=()=>{filter=tab.dataset.filter;expanded='';draw();};
  el('findNote').oninput=()=>{expanded='';draw();};
  el('orderNotes').onchange=draw;
  dialog.addEventListener('close',()=>{resetFilters();el('noteList').replaceChildren();tell('');});
  async function show(){
    if(!dialog.open) dialog.showModal();
    if(syncError)tell(syncError);
    el('indexBody').scrollTop=0;
    await editor.flush();await render();
    if(!url && location.protocol!=='file:'){
      try{const config=await (await fetch('./notebook-url.json')).json();const configured=new URL(config.url);
        if(configured.protocol==='https:')url=configured;}catch{}
    }
    if(owner) await synchronize();

  }
  el('btnNotebook').onclick=el('btnOpen').onclick=run(show);
  const createDialog=el('newNoteDialog'), titleField=el('newNoteTitle');
  el('createNote').onclick=()=>{
    titleField.value='';titleField.setCustomValidity('');createDialog.returnValue='';
    createDialog.showModal();
  };
  titleField.oninput=()=>titleField.setCustomValidity(titleField.value.trim()?'':'Enter a note title.');
  el('cancelCreate').onclick=()=>createDialog.close('cancel');
  createDialog.addEventListener('close',run(async()=>{
    const title=titleField.value.trim();titleField.value='';
    if(createDialog.returnValue!=='create' || !title) return;
    if(await editor.create(title)){dialog.close();editor.focus();await render();}
  }));
  el('exportFile').onclick=()=>editor.exportFile();
  el('accountConnect').onclick=connect;
  el('syncNow').onclick=run(synchronize);
  el('keepActive').onclick=run(async()=>{
    const snap=editor.snapshot();
    if(snap.doc.library && !snap.doc.writeError){tell('This note is already on this device.');return;}
    const id=crypto.randomUUID();
    const note=await library.change(id,()=>({id,title:snap.title,body:snap.body,account:null,rev:0,dirty:false,updated:Date.now()}));
    editor.attach(snap,note);resetFilters();expanded=id;await render();tell(owner?'Saved on this device. Choose Sync this note for access elsewhere.':'Saved on this device. Connect your notebook to sync.');
  });
  window.addEventListener('notebook-save',run(async()=>{if(owner)await synchronize();}));
  window.addEventListener('notebook-edited',event=>{
    if(event.detail?.linked)el('btnNotebook').textContent='Notebook • Pending';
    clearTimeout(editTimer);editTimer=setTimeout(()=>{(owner?synchronize():render()).catch(report);},1800);
  });
  window.addEventListener('offline',()=>{connection();render().catch(report);});
  window.addEventListener('online',run(async()=>{
    connection();
    if(hosted && !peer && sessionStorage.getItem('dueldoc-connected'))connect();
    if(owner)await synchronize();
  }));
  window.addEventListener('load',()=>{
    render().catch(report);
    if(hosted && navigator.onLine && sessionStorage.getItem('dueldoc-connected') && !peer)connect();
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden && owner)synchronize().catch(report);});
  setInterval(()=>{if(owner && !document.hidden)synchronize().catch(report);},45000);
})();
