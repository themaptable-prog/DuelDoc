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
  let url=hosted?new URL(location.origin):null, peer=null, nonce='', owner=null, remote=[], syncing=null;
  window.productRequest=async payload=>{
    if(!hosted||!owner)throw Error('Sign in to Notebook to use background search.');
    const account=owner,version=session;
    const response=await fetch('/api/products',{method:'POST',cache:'no-store',credentials:'same-origin',redirect:'error',referrerPolicy:'no-referrer',
      headers:{'Content-Type':'application/json','X-Notebook-Account':account},body:JSON.stringify(payload)});
    if(version!==session||account!==owner)throw Error('Account changed. Reopen search.');
    const data=await response.json();
    if(!response.ok)throw Object.assign(Error(data.error||'Unable to check search.'),{rejected:true,status:response.status});
    return data;
  };
  let greeting, timeout, retryTimer, expiry, loading=false, ready=false, notice='', reconnect=false;
  let lastAccount=null, session=0, deviceRows=[], configPromise;
  let quick=false,target=null,accountWanted=false;
  const accountSheet=el('accountSheet');
  const shares=window.attachSharing?.({
    call,editor,library,render,synchronize,tell:message=>tell(message),
    owner:()=>owner,rows:()=>entries,
    show,connect:()=>{accountWanted=true;return connect()}
  });
  function hideAccount(){
    accountWanted=false;frame.hidden=true;concealBackup();connection();
  }
  el('backToList').onclick=hideAccount;
  accountSheet.oncancel=hideAccount;
  function pickPanes(){
    const group=el('pickPanes');
    group.hidden=!quick;
    el('notebookTitle').textContent=quick?'Switch documents':'Notebook';
    dialog.dataset.quick=quick?'yes':'no';
    if(!quick)return;
    const slots=editor.panes();
    if(!target)target=slots.find(x=>x.active).id;
    group.replaceChildren();
    for(const slot of slots.filter(x=>x.split||x.active)){
      const tab=button('',()=>{target=slot.id;draw()});
      tab.setAttribute('aria-pressed',String(slot.id===target));
      const label=document.createElement('small');
      label.textContent=slot.split?slot.label+(slot.active?' · Active':''):'Current document';
      const title=document.createElement('strong');title.textContent=slot.name;
      tab.append(label,title);group.append(tab);
    }
    const more=button('Manage',()=>{quick=false;target=null;draw()});group.append(more);
  }
  window.openDocumentPicker=()=>show(true,true).catch(report);
  const requests=new Map();
  const tell=text=>{el('notebookMessage').textContent=text;};
  // This marker only remembers a preference. It never authorises a request.
  const marker='dueldoc:resume:'+location.pathname.replace(/index\.html$/, '');
  let direct=null, restoring=false, unlockNeeded=false, resumeAttempt=0, pendingOpen=null;
  let pagesPrompted=false, backgroundRetry=0;
  const remembered=()=>{
    try{return localStorage.getItem(marker)==='1' || sessionStorage.getItem('dueldoc-connected')==='1';}
    catch{return false;}
  };
  function rememberConnection(on){
    try{
      if(on)localStorage.setItem(marker,'1');
      else localStorage.removeItem(marker);
    }catch{}
    try{sessionStorage.removeItem('dueldoc-connected');}catch{}
  }
  function cancelRestore(){
    resumeAttempt++;restoring=false;
    clearTimeout(backgroundRetry);
  }
  function expire(){
    cancelRestore();pendingOpen=null;rememberConnection(false);
    detach();endSession();reconnect=true;unlockNeeded=false;
    notice='Sign in again to sync. Device notes are available.';
    tell(notice);refreshIndex();render().catch(report);
  }
  let needsEnrollment=false;
  function connected(account,client=null,emailEnabled){
    needsEnrollment=emailEnabled===false;
    cancelRestore();
    endSession();owner=account;lastAccount=account;direct=client;
    window.docDesk?.account(account);
    rememberConnection(true);
    frame.hidden=true;accountWanted=false;unlockNeeded=false;notice='';reconnect=false;tell('');refreshIndex();
    // Opening the selected note should not wait for a full sync of unrelated notes.
    const intended=pendingOpen;
    pendingOpen=null;
    if(intended && dialog.open && intended.account===owner &&
       intended.document===editor.snapshot().doc){
      openNote(null,intended.cloud,intended.beside,intended.chosen).catch(report);
    }
    synchronize().catch(report);
  }
  async function restoreHosted(retry=true){
    if(!hosted || restoring || peer || owner || loading || !navigator.onLine)return;
    clearTimeout(backgroundRetry);
    const attempt=++resumeAttempt;
    restoring=true;connection();
    try {
      const {resumeNotebook}=await import('./vault-client.js');
      if(attempt!==resumeAttempt)return;
      const restored=await resumeNotebook();
      if(attempt!==resumeAttempt)return;
      if(restored.state==='ready'){
        connected(restored.account,restored.request,restored.emailEnabled);
        return;
      }
      if(restored.state==='pending' || restored.state==='email' || restored.state==='pairing'){
        // Reattach the account client while a short-lived request is live.
        await connect(true);
        return;
      }
      const previouslyConnected=remembered();
      forgetList();pendingOpen=null;
      unlockNeeded=restored.state==='unlock';
      reconnect=previouslyConnected && !unlockNeeded;
      if(restored.state==='signed-out')rememberConnection(false);
      notice=unlockNeeded?'Unlock your notebook to open cloud notes. Device copies are available.':
        previouslyConnected?'Sign in to resume syncing. Your device notes are available.':'';
      tell(notice);refreshIndex();
    } catch {
      if(attempt!==resumeAttempt)return;
      reconnect=true;
      notice='Could not restore your notebook. Device notes still open. Choose Reconnect to retry.';
      tell(notice);
      if(retry)backgroundRetry=setTimeout(()=>restoreHosted(false),4000);
    } finally {
      if(attempt===resumeAttempt){restoring=false;connection();}
    }
  }
  function connection(){
    window.docDesk?.update();
    if(hosted){
      if(!frame.hidden && dialog.open && !accountSheet.open)accountSheet.showModal();
      if(frame.hidden && accountSheet.open)accountSheet.close();
    }
    const state=el('connectionState'), online=navigator.onLine;
    state.dataset.state=!online || syncError?'error':loading || restoring || syncing?'busy':owner?'ready':reconnect?'error':'';
    state.textContent=!online?'Offline · device copies available':loading?'Connecting…':restoring?'Restoring notebook…':syncError?'Sync interrupted':
      owner?(syncing?'Syncing…':lastSync?'Last sync '+clock.format(lastSync):'Connected'):
      peer?(hosted?'Not connected':'Account open'):unlockNeeded?'Notebook locked':reconnect?'Sync paused':'On this device';
    if(hosted && online && owner && !syncError && !syncing)state.textContent+=' · In this tab';
    el('hostedChoice').hidden=hosted;
    if(!hosted)el('windowGuide').textContent=owner?
      'Keep the account window open. You can minimise it. Closing it pauses sync.':
      peer?'Finish connecting in the account window. Keep it open to sync.':
      reconnect?'Sync paused. Reconnect and keep the account window open.':
      'This editor uses a separate account window for sync. You can minimise it.';
    el('accountConnect').disabled=loading || (!online && !peer);
    el('syncNow').hidden=!owner;
    el('syncNow').disabled=!!syncing || !online;
    el('syncNow').textContent=syncError?'Retry sync':'Sync now';
    el('accountConnect').textContent=loading?'Connecting…':hosted && !frame.hidden?'Hide account':
      !hosted && peer?'Show account window':owner?(needsEnrollment?'Account & devices · Set up email unlock':'Account & devices'):peer?'Open account':unlockNeeded?'Unlock notebook':reconnect?'Reconnect':hosted?'Connect notebook':'Open sync window';
  }
  function configure(){
    if(url || location.protocol==='file:')return Promise.resolve();
    if(!configPromise)configPromise=(async()=>{
      const response=await fetch('./notebook-url.json',{signal:AbortSignal.timeout(6000)});
      if(!response.ok)throw Error('Missing notebook address.');
      const configured=new URL((await response.json()).url);
      if(configured.protocol==='https:' && !configured.username && !configured.password)url=configured;
    })().catch(()=>{}).finally(()=>{configPromise=null;});
    return configPromise;
  }
  function refreshIndex(){
    const account=owner || lastAccount;
    const visible=deviceRows.filter(row=>!account || !row.account || row.account===account);
    entries=index.merge(visible,remote,account);
    connection();
    if(dialog.open)draw();
  }
  function forgetList(){
    clearTimeout(expiry);
    lastAccount=null;remote=[];lastSync=null;
  }
  function endSession(temporary=false){
    shares?.reset();
    session++;owner=null;direct=null;syncError='';syncing=null;
    window.docDesk?.account(null);
    clearTimeout(editTimer);
    for(const pending of requests.values())pending.reject(Error('Sync paused. Device copies remain available.'));
    requests.clear();
    if(!temporary)forgetList();
    else if(lastAccount){
      // This short-lived snapshot contains titles and revisions only. Never persist it.
      clearTimeout(expiry);
      expiry=setTimeout(()=>{
        if(owner)return;
        forgetList();if(filter==='cloud')filter='all';
        notice='Reconnect to refresh the cloud list. Device notes are available.';
        tell(notice);refreshIndex();
      },5*60*1000);
    }
    if(filter==='cloud')filter='all';
    expanded='';
  }
  function concealBackup(){
    if(hosted && peer && nonce)peer.postMessage({type:'conceal',channelId:nonce},url.origin);
  }
  function detach(){
    clearInterval(greeting);clearTimeout(timeout);clearTimeout(retryTimer);
    nonce='';peer=null;loading=false;ready=false;
    frame.onload=null;frame.hidden=true;frame.removeAttribute('src');
  }
  function pause(message, retry=false){
    if(loading && !hosted && peer && !peer.closed){try{peer.close();}catch{}}
    detach();
    if(direct){
      notice='Account settings are unavailable. Your notebook is still connected.';
      tell(notice);connection();return;
    }
    const lostWindow=!hosted && !!owner;
    endSession(true);
    if(lostWindow && !dialog.open)window.dispatchEvent?.(new Event('dueldoc-sync-paused'));
    reconnect=true;notice=message;tell(notice);
    refreshIndex();render().catch(report);
    if(retry && hosted && navigator.onLine){
      retryTimer=setTimeout(()=>{if(!peer && navigator.onLine)connect(true);},4000);
    }
  }
  function call(operation,values={}) {
    if(direct){
      const ticket=session;
      return direct(operation,values).then(data=>{
        if(ticket!==session)throw Error('Notebook session changed.');
        return data;
      }).catch(error=>{
        if(error.status===401 && ticket===session)expire();
        throw error;
      });
    }
    if(!owner || !peer || peer.closed) return Promise.reject(Error('Reconnect the notebook to sync.'));
    const id=crypto.randomUUID();
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{
        requests.delete(id);
        reject(Error('Sync timed out. Your device copy is safe to retry.'));
        pause('The account stopped responding. Reconnect to resume syncing.',true);
      },20000);
      requests.set(id,{resolve:v=>{clearTimeout(timer);resolve(v);},reject:e=>{clearTimeout(timer);reject(e);}});
      peer.postMessage({type:'request',id,channelId:nonce,account:owner,operation,values},url.origin);
    });
  }
  const closedMessage='Account window closed. Sync paused. Reconnect to sync or open cloud notes. Device copies stay here.';
  const unavailable='Could not reach the notebook. Keep editing device notes and reconnect when the connection returns.';
  async function connect(automatic=false){
    if(loading)return;
    cancelRestore();
    if(peer && !peer.closed){
      if(hosted){if(!frame.hidden)concealBackup();frame.hidden=!frame.hidden;el('indexBody').scrollTop=0;connection();}
      else peer.focus();
      return;
    }
    if(peer)pause(closedMessage);
    if(!navigator.onLine){connection();return;}
    clearTimeout(retryTimer);
    loading=true;ready=false;
    const attempt=nonce=crypto.randomUUID();
    notice='Checking the notebook connection…';tell(notice);connection();
    try {
      if(!hosted){
        // Reserve the window during the click, before awaiting the network.
        peer=window.open('about:blank','_blank','popup,width=540,height=720');
        if(!peer || peer.closed)return pause('Allow pop-ups for this editor, then choose Reconnect. Device notes are available.');
        peer.document.title='DuelDoc Notebook';
        peer.document.body.textContent='Connecting to your DuelDoc notebook…';
        await configure();
        if(nonce!==attempt)return;
        if(!url)return pause('Could not load the notebook address. Reconnect to try again.');
      }
      const target=new URL('/account',url);
      // Only a Pages popup needs a reachability probe. A failed HEAD
      // would otherwise block the hosted, offline-capable account page.
      if(!hosted){
        const probe=await fetch(target,{method:'HEAD',credentials:'omit',mode:'no-cors',
          cache:'no-store',signal:AbortSignal.timeout(6500)});
        if(nonce!==attempt)return;
        if(probe.type!=='opaque' && !probe.ok)throw Error('Account unavailable');
      }
      target.hash=attempt;
      if(hosted){
        frame.hidden=true;frame.src=target.href;peer=frame.contentWindow;
      }else{
        if(peer.closed)return pause(closedMessage);
        peer.location.replace(target.href);
      }
      const ping=()=>{
        if(nonce!==attempt)return;
        if(!peer || peer.closed)return pause(closedMessage);
        if(!ready || (!hosted && !owner))peer.postMessage({type:'hello',channelId:attempt},url.origin);
      };
      greeting=setInterval(ping,700);
      // An account load can finish before the first timer tick in a background tab.
      if(hosted)frame.onload=ping;
      timeout=setTimeout(()=>{
        if(nonce===attempt && !ready)pause(unavailable,!automatic);
      },10000);
    }catch{
      if(nonce===attempt)pause(unavailable,!automatic);
    }
  }
  function acknowledge(){
    if(ready)return;
    ready=true;loading=false;clearTimeout(timeout);
    // A new login may be for a different account. Drop the old preview first.
    if(lastAccount && !owner)forgetList();
    notice=hosted?'':'Finish connecting in the account window. Keep it open while syncing.';
    if(hosted){frame.hidden=!accountWanted;el('indexBody').scrollTop=0;}
    tell(notice);refreshIndex();
  }
  window.addEventListener('message',event=>{
    const msg=event.data;
    if(!peer || !url || event.origin!==url.origin || event.source!==peer || !msg)return;
    if(msg.type==='awake'){
      peer.postMessage({type:'hello',channelId:nonce},url.origin);
      return;
    }
    if(msg.channelId!==nonce)return;
    if(msg.type==='ready'){acknowledge();return;}
    if(msg.type==='leaving'){
      if(hosted){
        // A frame reload retains its WindowProxy. Give it a chance to
        // complete a new handshake before tearing down the connection.
        if(owner && !direct)endSession(true);
        ready=false;loading=true;refreshIndex();clearTimeout(timeout);
        timeout=setTimeout(()=>{if(!ready)pause(unavailable,true);},10000);
        return;
      }
      if(!owner && !lastAccount){detach();notice='';tell('');connection();return;}
      pause(hosted?unavailable:closedMessage,hosted);return;
    }
    if(msg.type==='disconnected'){
      rememberConnection(false);
      if(msg.locked || msg.signedOut)pendingOpen=null;
      const account=owner;
      endSession();reconnect=false;notice='';unlockNeeded=!!msg.locked;refreshIndex();
      if(msg.signedOut && msg.account===account && account && Array.isArray(msg.revisions)){
        tell('Signed out. Checking device copies…');
        cleanCopies(account,msg.revisions).catch(error=>{tell('Signed out. Check remaining copies. '+error.message);render().catch(report);});
      } else {
        tell(msg.signedOut?'Signed out. Device copies remain available.':msg.locked?'Notebook locked. Device copies remain available.':'');
        render().catch(report);
      }
      return;
    }
    if(msg.type==='connected' && msg.account && msg.account!==owner){
      acknowledge();connected(msg.account,null,msg.emailEnabled);
    }
    if(msg.type==='emailEnabled' && msg.account===owner){needsEnrollment=false;connection();}
    if(msg.type==='backupReminder' && owner && hosted){
      tell('Notebook ready. Save a private recovery copy from Account & devices → Show recovery key before clearing this browser.');
    }
    if(msg.type==='response'){
      const waiting=requests.get(msg.id);if(!waiting)return;
      requests.delete(msg.id);
      if(msg.status===401)expire();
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
    const ticket=session, account=owner, full=await call('get',{id:entry.id,shared:!!entry.shared});
    return navigator.locks.request('dueldoc-select-'+account+'-'+entry.id,async()=>{
      if(ticket!==session || !account || owner!==account) throw Error('Reconnect before downloading this note.');
      const existing=(await library.list()).find(n=>n.account===account && n.remoteId===entry.id);
      if(ticket!==session)throw Error('Reconnect before downloading this note.');
      if(existing) return existing;
      const id=crypto.randomUUID();
      return library.change(id,()=>({id,account,remoteId:entry.id,...metadata(full),title:full.title,body:full.body,links:full.links??null,rev:full.rev,dirty:false,updated:entry.updated*1000 || Date.now()}));
    });
  }
  function metadata(row){
    return {shared:!!row.shared,role:row.role||null,badge:row.badge??null,baseCopy:(row.shared||globalThis.DDShop&&row.body?.startsWith(DDShop.prefix))?{title:row.title,body:row.body,links:row.links??null}:null};
  }
  function detached(local,ended=false){
    return {...local,former:ended?{account:local.account,id:local.remoteId}:null,
      account:null,remoteId:null,shared:false,role:null,badge:null,rev:0,dirty:false,issue:null,baseCopy:null};
  }
  async function syncOne(note,account,ticket) {
    // Never hold a device note's write lock while waiting for a network request.
    const current=remote.find(x=>x.id===note.remoteId);
    let latest, saved;
    if(current && (current.rev!==note.rev||current.role!==note.role && (current.shared||note.shared))){
      latest=await call('get',{id:note.remoteId,shared:!!current.shared});
    }else if(note.dirty && (current || !note.rev)){
      if(!note.title.trim() || note.title.length>150 || new TextEncoder().encode(note.body).length>256*1024)
        throw Error('Cloud notes need a title of 1–150 characters and at most 256 KiB of text.');
      if(current?.role==='view')throw Error('View only. Keep your work as a private note.');
      saved=await call('put',{id:note.remoteId,shared:!!current?.shared,title:note.title,body:note.body,links:note.links??null,base:note.rev});
    }
    if(ticket!==session)return;
    return library.change(note.id,local=>{
      if(ticket!==session || !local || local.account!==account || local.remoteId!==note.remoteId || local.rev!==note.rev)return;
      if(!current && local.rev && local.shared)return detached(local,true);
      if(!current && local.rev)return {...local,issue:'Deleted in cloud. Your device copy is retained.'};
      if(latest){
        if(local.dirty && (latest.title!==local.title || latest.body!==local.body || JSON.stringify(latest.links??null)!==JSON.stringify(local.links??null))){
          if(latest.shared && latest.role==='view')return detached(local);
          const merged=(local.rollback?DDRecent.reconcile:index.reconcile)(local.baseCopy,local,latest);
          if(merged && new TextEncoder().encode(merged.body).length<=256*1024){
            clearTimeout(editTimer);editTimer=setTimeout(()=>synchronize().catch(report),1900);
            return {...local,...merged,...metadata(latest),rev:latest.rev,dirty:true,issue:null};
          }
          return {...local,shared:!!latest.shared,role:latest.role||null,issue:'Conflicting edits · Review both copies'};
        }
        return {...local,...metadata(latest),title:latest.title,body:latest.body,links:latest.links??null,rev:latest.rev,updated:current.updated*1000 || Date.now(),rollback:false,dirty:false,issue:null};
      }
      if(saved){
        const edited=local.title!==note.title || local.body!==note.body || JSON.stringify(local.links??null)!==JSON.stringify(note.links??null);
        return {...local,...metadata({...note,shared:!!current?.shared,role:current?.role,badge:current?.badge}),rev:saved.rev,rollback:edited&&local.rollback,dirty:edited,issue:null};
      }
      if(local.issue)return {...local,issue:null};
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
    const account=owner,ticket=session;
    syncing=(async()=>{
      await editor.flush();
      if(ticket!==session)return;
      const first=await call('list');
      if(ticket!==session)return;
      remote=first;
      let changed=false;
      let failures=[];
      for(const local of await library.list()){
        if(ticket!==session)return;
        if(local.account!==account) continue;
        try{const result=await syncOne(local,account,ticket);if(ticket!==session)return;if(result){editor.refresh(result);if(result.rev!==local.rev)changed=true;}}
        catch(e){if(e.status===401)throw e;failures.push(local.title+' — '+e.message);}
      }
      if(ticket!==session)return;
      if(changed || failures.length) {
        const fresh=await call('list');
        if(ticket!==session)return;
        remote=fresh;
      }
      if(!failures.length) lastSync=Date.now();
      if(shares && dialog.open && !quick)shares.count().catch(()=>{});
      if(failures.length || syncError) tell(failures.join(' · '));
      syncError=failures.join(' · ');
      await render();
    })().catch(async error=>{
      if(ticket===session){
        syncError=error.message;
        if(owner)await render();
        tell(notice || error.message);
      }
    }).finally(()=>{if(ticket===session){syncing=null;connection();}});
    connection();
    return syncing;
  }
  function resetFilters(){
    filter='all';el('findNote').value='';expanded='';el('indexBody').scrollTop=0;
  }
  async function openNote(local,cloud,beside=false,chosen=target){
    pendingOpen=null;
    if(!local && !navigator.onLine){
      tell('This note is only in the cloud. Go online to open it.');
      return;
    }
    if(!local && (!owner || (!direct && (!peer || peer.closed)))){
      const account=owner || lastAccount;
      if(!account || !cloud)return;
      pendingOpen={account,cloud,beside,chosen,document:editor.snapshot().doc};
      // Enter the connection flow in the click handler, while Chrome allows a popup.
      if(hosted && !peer && !unlockNeeded){
        await restoreHosted(false);
        if(!pendingOpen || owner || !dialog.open)return;
      }
      accountWanted=true;await connect();
      return;
    }
    const ticket=session, snapshot=editor.snapshot().doc;
    const note=local || await keepRemote(cloud);
    if(!dialog.open || editor.snapshot().doc!==snapshot || (!local && ticket!==session))return;
    if(await editor.open(note,beside,chosen)){
      dialog.close();editor.focus();
    }
    if(!local)await render();
  }
  function draw(){
    const list=el('noteList'), query=el('findNote').value, order=el('orderNotes').value;
    const active=list.contains(document.activeElement)?document.activeElement:null;
    const focusKey=active?.closest('.library-row')?.dataset.key;
    list.replaceChildren();pickPanes();
    for(const tab of tabs){
      const name=tab.dataset.filter;
      tab.setAttribute('aria-pressed',String(name===filter));
      tab.querySelector('span').textContent=index.select(entries,name,'','recent').length;
    }
    const selection=index.select(entries,filter,query,order);
    for(const entry of selection) {
      const {local,remote:cloud,title,state,time}=entry, key=local?.id || cloud.id;
      const line=document.createElement('div');line.className='library-row';line.dataset.key=key;
      if(cloud?.shopping||globalThis.DDShop&&local?.body?.startsWith(DDShop.prefix))line.dataset.kind='shopping';
      const open=beside=>openNote(local,cloud,beside);
      const primary=button('',()=>open(false));primary.className='note-main';
      primary.setAttribute('aria-label',(local?'Open ':'Keep on device and open ')+title);
      const info=document.createElement('span'),name=document.createElement('strong');
      name.textContent=title;name.title=title;
      if(local?.pinned){
        const star=document.createElement('span');star.textContent='★';star.className='pin';star.title='Pinned';name.prepend(star);
      }
      const detail=document.createElement('small'),status=document.createElement('span');
      status.className=entry.attention?'attention':state==='Synced'?'synced':'';
      const paused=!owner || !navigator.onLine || !!syncError;
      status.textContent=!local && paused?'Cloud only · last seen':state==='Synced' && paused?'Offline copy':state;
      if(paused)status.classList.remove('synced');
      if(local?.collection)detail.append(local.collection+' · ');
      if(local?.former)status.textContent='Access ended · Private copy';
      detail.append(status);
      if(window.docDesk && (cloud || local?.account===owner && owner)){
        const activity=document.createElement('span');
        activity.dataset.peerNote=cloud?.id||local.remoteId;
        activity.dataset.shared=String(!!(cloud?.shared||local?.shared));
        detail.append(activity);window.docDesk.badge(activity);
      }
      const role=cloud?.role||local?.role;
      if(role)detail.append(' · Shared · '+({view:'Viewer',shopper:'Shopper',edit:'Editor',owner:'Owner'}[role]));
      if(quick){
        const match=editor.panes().find(x=>local&&x.library===local.id);
        if(match){line.dataset.current=match.id===target?'yes':'other';detail.append(match.id===target?' · Selected':' · Open '+match.label.toLowerCase())}
        if(!local&&!navigator.onLine)primary.disabled=true;
      }
      if(time)detail.append(' · '+(new Date(time).toDateString()===new Date().toDateString()?clock.format(time):dateFormat.format(time)));
      if(local && editor.snapshot().doc.library===local.id)detail.append(' · Active pane');
      info.append(name,detail);primary.append(info);line.append(primary);
      if(quick){
        if(line.dataset.current==='yes'){const mark=document.createElement('span');mark.textContent='✓';line.append(mark)}
        list.append(line);continue;
      }
      if(local?.trashed){
        line.append(button('Restore',async()=>{
          await library.change(local.id,n=>n?{...n,trashed:false}:undefined);await render();
        }));
      } else if(local && !local.account && owner){
        line.append(button('Sync this note',async()=>{
          const account=owner;
          await library.change(local.id,n=>{
            if(!n || n.account || !account || account!==owner) throw Error('Reopen your notebook to refresh this note.');
            return {...n,account,remoteId:crypto.randomUUID(),rev:0,dirty:true,former:null};
          });
          await render();await synchronize();
        }));
      } else if(!local) {
        const download=button(!owner?'Reconnect & open':'Keep & open',()=>open(false));
        download.disabled=!navigator.onLine;
        if(!owner){
          primary.setAttribute('aria-label','Reconnect and open '+title);
        }
        primary.disabled=download.disabled;
        line.append(download);
      } else line.append(button('Open',()=>open(false)));
      const more=button('•••',()=>{
        expanded=expanded===key?'':key;
        draw();
      });
      more.classList.add('more');more.setAttribute('aria-label','More actions for '+title);
      more.setAttribute('aria-expanded',String(expanded===key));
      if(local || owner)line.append(more);
      if(expanded===key && (local || owner)){
        const actions=document.createElement('div');actions.className='note-actions';
        if(local?.id!==editor.snapshot().doc.library || !local || line.dataset.kind==='shopping'){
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
          if(local.former?.account===owner&&owner&&shares)actions.append(button('Request access again',()=>shares.request(local.former.id)));
          if(local.account)actions.append(button('Stop syncing',async()=>{
            if(!await DDControls.confirm('Keep this device copy separately? Future edits will stay on this device.'))return;
            const saved=await library.change(local.id,n=>n?detached(n):undefined);if(saved)editor.refresh(saved);
            await render();
          }));
          if(local.issue && local.account===owner)actions.append(button('Keep edits as new cloud note',async()=>{
            await library.change(local.id,n=>{
              if(!n || !n.issue || n.account!==owner) throw Error('Refresh the notebook and review the latest copy.');
              return {...n,remoteId:crypto.randomUUID(),rev:0,dirty:true,issue:null,shared:false,role:null,badge:null,baseCopy:null,former:null};
            });
            await render();await synchronize();
          }));
          if(!local.trashed){
            actions.append(button('Collection',async()=>{
              const value=await DDControls.prompt('Collection name on this device. Leave blank to remove the label.',local.collection||'');
              if(value===null)return;
              await library.change(local.id,n=>n?{...n,collection:value.trim().slice(0,60)}:undefined);await render();
            }));
            actions.append(button('Move to trash',async()=>{
              if(!await DDControls.confirm('Move this device copy to Trash? It can be restored. Linked notes will continue to sync.'))return;
              await library.change(local.id,n=>n?{...n,trashed:true}:undefined);
              expanded='';await render();
            }));
          }
          const remove=button('Remove from device',async()=>{
            const risk=!local.account?'This is a device-only note.':local.dirty||local.issue?'Any changes only on this device will be lost.':'Your cloud copy is unchanged.';
            if(!await DDControls.confirm('Remove “'+title+'” from this device? '+risk))return;
            await editor.flush();
            await library.change(local.id,n=>{
              if(!editor.canRemove(local.id) || n && (n.title!==title || n.body!==local.body || n.account!==local.account || n.rev!==local.rev))
                throw Error('The note changed. Review the latest copy before removing it.');
              return null;
            });
            closeCopy(local.id);await render();
          });
          remove.classList.add('danger');if(local.trashed)actions.append(remove);
        }
        if(shares&&owner&&cloud){
          actions.append(button(cloud.shared?'Manage sharing':'Share note',()=>shares.manage(entry)));
          if(cloud.shared)actions.append(button('History',()=>shares.history(cloud)));
          if(local?.issue)actions.append(button('Compare copies',()=>shares.compare(entry)));
        }
        if(shares&&local)actions.append(button('Private copy',()=>shares.copy(local)));
        if(cloud && owner && (!cloud.shared||cloud.role==='owner')){
          const del=button('Delete from cloud',async()=>{
            if(!await DDControls.confirm('Delete “'+cloud.title+'” from your cloud notebook? '+(cloud.shared?'All shared access, invitations and history will end. ':'')+'Downloaded device copies will be retained.'))return;
            await call('delete',{id:cloud.id,base:cloud.rev,shared:!!cloud.shared});await synchronize();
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
        filter==='review'?'No pending edits or conflicts.':filter==='trash'?'Trash is empty.':filter==='pinned'?'No pinned notes yet.':
        filter==='shared'?'No shared notes yet. Choose Share note from a synced note’s menu.':filter==='cloud'?(owner?'No cloud notes yet. Choose Sync this note beside a device note.':'Connect your notebook to see cloud notes.'):
        'Keep an active document here to open it offline, or connect your cloud notebook.';
      list.append(empty);
    }
  }
  async function render(){
    const ticket=++renderVersion;
    const locals=await library.list();
    if(ticket!==renderVersion)return;
    deviceRows=locals;
    el('btnNotebook').textContent=syncError || locals.some(n=>n.issue)?'Notebook • Review':
      locals.some(n=>n.account && n.dirty)?'Notebook • Pending':'Notebook';
    const doc=editor.snapshot().doc;
    el('keepActive').hidden=!!doc?.library && !doc.writeError;
    el('exportFile').hidden=!doc?.library;
    refreshIndex();
  }
  for(const tab of tabs) tab.onclick=()=>{filter=tab.dataset.filter;expanded='';draw();};
  el('findNote').oninput=()=>{expanded='';draw();};
  el('orderNotes').onchange=draw;
  dialog.addEventListener('close',()=>{
    concealBackup();
    if(hosted)hideAccount();
    pendingOpen=null;resetFilters();el('noteList').replaceChildren();tell('');});
  async function show(notebook=false,picker=false){
    quick=picker;target=null;
    if(hosted)hideAccount();
    resetFilters();pickPanes();
    if(!dialog.open) dialog.showModal();
    window.docDesk?.refreshPresence();
    if(quick)draw();
    if(peer?.closed)pause(closedMessage);
    if(notice || syncError)tell(notice || syncError);
    // The notebook list must never launch a second window on its own.
    el('hostedChoice').hidden=hosted;
    if(hosted && !owner && !peer && !unlockNeeded && remembered())restoreHosted();
    el('indexBody').scrollTop=0;
    await editor.flush();await render();
    configure();
    if(owner) await synchronize();
  }
  el('btnNotebook').onclick=()=>show(true).catch(report);
  el('btnOpen').onclick=run(show);
  const createDialog=el('newNoteDialog'), titleField=el('newNoteTitle');
  let creationAccount=null;
  el('createNote').onclick=()=>{
    creationAccount=owner;
    window.docDesk?.prepareNew();
    if(el('newNoteKind'))el('newNoteKind').value='text';
    titleField.value='';titleField.setCustomValidity('');createDialog.returnValue='';
    createDialog.showModal();
  };
  titleField.oninput=()=>titleField.setCustomValidity(titleField.value.trim()?'':'Enter a note title.');
  el('cancelCreate').onclick=()=>createDialog.close('cancel');
  createDialog.addEventListener('close',run(async()=>{
    const title=titleField.value.trim();titleField.value='';
    if(createDialog.returnValue!=='create' || !title) return;
    const account=el('newNoteSave')?.value==='sync'?creationAccount:null;
    try{
    if(await editor.create(title,el('newNoteKind')?.value,()=>{
      if(account && owner!==account)throw Error('Account changed. Create this document again.');
      return account;
    })){
      if(dialog.open)dialog.close();
      editor.focus();await render();
      if(account && account===owner)await synchronize();
    }
    }catch(error){await DDControls.alert(error.message)}
  }));
  el('exportFile').onclick=()=>editor.exportFile();
  el('accountConnect').onclick=()=>{
    accountWanted=true;if(!hosted)pagesPrompted=true;
    return connect();
  };
  el('syncNow').onclick=run(synchronize);
  el('keepActive').onclick=run(async()=>{
    if(window.docDesk){
      if(await window.docDesk.keep())tell('Kept on this device. See the note below for sync status.');
      return;
    }
    const snap=editor.snapshot();
    if(snap.doc.library && !snap.doc.writeError){tell('This note is already on this device.');return;}
    const id=crypto.randomUUID();
    const note=await library.change(id,()=>({id,title:snap.title,body:snap.body,links:snap.links??null,account:null,rev:0,dirty:false,updated:Date.now()}));
    editor.attach(snap,note);resetFilters();expanded=id;await render();tell(owner?'Saved on this device. Choose Sync this note for access elsewhere.':'Saved on this device. Connect your notebook to sync.');
  });
  window.addEventListener('notebook-save',run(async()=>{if(owner)await synchronize();}));
  window.addEventListener('notebook-edited',event=>{
    if(event.detail?.linked)el('btnNotebook').textContent='Notebook • Pending';
    clearTimeout(editTimer);editTimer=setTimeout(()=>{(owner?synchronize():render()).catch(report);},1800);
  });
  window.addEventListener('offline',()=>{
    if(filter==='cloud')filter='all';
    cancelRestore();
    if(loading)pause(unavailable);
    refreshIndex();render().catch(report);
  });
  window.addEventListener('online',run(async()=>{
    connection();
    if(hosted && !owner && !peer)restoreHosted();
    if(owner)await synchronize();
  }));
  window.addEventListener('load',()=>{
    render().catch(report);
    restoreHosted();
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)return;
    if(peer?.closed){pause(closedMessage);return;}
    if(owner)synchronize().catch(report);
    else if(hosted && !peer && (reconnect || remembered()))restoreHosted();
  });
  if(hosted){
    try{
      const wake=new BroadcastChannel('dueldoc-session-v1');
      wake.onmessage=()=>{if(!peer && !owner && unlockNeeded)restoreHosted();};
    }catch{}
  }
  window.addEventListener('pageshow',event=>{
    if(!event.persisted)return;
    if(peer?.closed)pause(closedMessage);
    if(owner)synchronize().catch(report);
    else restoreHosted();
  });
  if(window.mountDesk)window.docDesk=window.mountDesk({
    editor,library,render,synchronize,show,read:()=>({owner,session,deviceRows,remote,syncing,syncError,lastSync,loading,restoring})
  });
  setInterval(()=>{if(owner && !document.hidden&&!syncing&&navigator.onLine&&
    ((window.docDesk?.together()&&Date.now()-lastSync>=5000)||remote.some(n=>n.shared&&Date.now()-lastSync>=(n.shopping?4500:14000))||!lastSync||Date.now()-lastSync>=44000))synchronize().catch(report);},5000);
})();
