// Shared controls for both panes. Only the notebook client writes note contents.
function mountDesk({editor,library,render,synchronize,show,read}){
  const $=id=>document.getElementById(id);
  const attempt=fn=>(...args)=>Promise.resolve().then(()=>fn(...args)).catch(e=>DDControls.alert(e.message).then(()=>false));
  const defaults={sync:true,tabs:false,presence:true,cursors:true};
  const tab=crypto.randomUUID(), storageKey=a=>'dueldoc:desk:'+(a||'guest');
  const load=(store,key)=>{try{return JSON.parse(store.getItem(key))||{}}catch{return {}}};
  const save=(store,key,v)=>{try{store.setItem(key,JSON.stringify(v));return true}catch{return false}};
  let user, prefs, patch, ready, fault, peers=[],lastPulse=0,nextPulse=0,busy=false, announced='',visible=true;
  let editingId,editedAt=0,frame;
  const active=()=>editor.panes().find(p=>p.active);
  const rowFor=id=>read().deviceRows.find(r=>r.id===id);
  const current=r=>r&&user&&r.account===user&&!r.trashed;
  const canSync=()=>!!user&&ready&&prefs.sync;
  const modified=()=>Object.keys(patch).length>0;
  function preferences(){
    $('saveDefault').value=canSync()?'sync':'device';
    $('showTabs').checked=prefs.tabs;
    $('sharePresence').checked=!!user&&prefs.presence;
    $('shareCursors').checked=!!user&&prefs.cursors;
    for(const id of ['saveDefault','sharePresence','shareCursors'])$(id).disabled=!user||!ready;
    $('shareCursors').disabled||=!prefs.presence;
    $('profileHint').textContent=!user?'Sign in to sync new notes and settings. Existing local notes stay private.':
      fault?'Profile offline · changes will retry.':!ready?'Loading profile · saving locally for now.':
      modified()?'Saving profile…':'Saved to your profile. Existing notes keep their own sync settings.';
    $('keepActive').textContent=canSync()?'Keep and sync active document':'Keep active document on device';
    $('keepActive').title=$('keepActive').textContent;
    update();
  }
  function account(a){
    user=a;peers=[];announced='';fault=false;lastPulse=nextPulse=0;editingId=null;
    const cache=load(localStorage,storageKey(a));
    ready=false;
    patch=a?cache.patch||{}:{};
    prefs={...defaults,...cache.prefs,...patch};
    preferences();
    if(a)poll(true);
  }
  function cache(){
    save(localStorage,storageKey(user),{ready,prefs,patch});
    preferences();
  }
  for(const [id,key] of Object.entries({saveDefault:'sync',showTabs:'tabs',sharePresence:'presence',shareCursors:'cursors'})){
    $(id).addEventListener('change',()=>{
      prefs[key]=key==='sync'?$(id).value==='sync':$(id).checked;
      if(user)patch[key]=prefs[key];
      if(!prefs.presence)peers=[];
      cache();poll(true);
    });
  }
  function prepareNew(){
    $('newNoteSave').value=canSync()?'sync':'device';
    $('newNoteSave').options[0].disabled=!user;
    $('newSaveHint').textContent=user?'Change the default in Settings.':'Sign in to sync. This note stays on this device.';
  }
  function newNote(id=active().id){
    editor.activate(id);
    $('createNote').click();
    if(window.shopUI?.has(id))$('newNoteKind').value='shopping';
  }
  async function keep(id=active().id,destination=canSync()?user:null){
    const snap=editor.snapshot(id);
    if(snap.doc.library&&!snap.doc.writeError)return true;
    const ref=crypto.randomUUID();
    const note=await library.change(ref,()=>{
      if(destination&&destination!==read().owner)throw Error('Account changed. Save again.');
      return {id:ref,title:snap.title,body:snap.body,links:snap.links??null,account:destination,
        remoteId:destination?crypto.randomUUID():null,rev:0,dirty:!!destination,updated:Date.now()};
    });
    editor.attach(snap,note);
    await render();
    if(destination&&destination===user)synchronize();
    if(editor.documentAt(id).library!==ref)throw Error('A copy was kept. The draft changed during save. Save again to keep the newer text.');
    return true;
  }
  function willSync(id){
    const doc=editor.documentAt(id);
    return canSync()&&(doc.draftOwner===undefined||doc.draftOwner===user);
  }
  function state(p){
    const doc=editor.documentAt(p.id),r=rowFor(p.library),s=read();
    if(doc.writeError||r?.issue||r?.trashed)return ['review','Review in Notebook'];
    if(!p.library)return ['draft',user?'Draft · keep and sync':'Local draft · sign in'];
    if(doc.pendingWrites||!r)return ['busy','Saving on device'];
    if(!r.account)return ['local',user?'Device only · sync now':'Device only · sign in'];
    if(!navigator.onLine)return ['offline',r.dirty?'Offline · queued':'Offline copy'];
    if(!current(r))return ['offline',s.restoring||s.loading?'Connecting…':'Reconnect notebook'];
    if(s.syncError)return ['error','Interrupted · retry'];
    if(r.dirty)return ['pending','Pending · sync now'];
    if(s.syncing)return ['busy','Syncing…'];
    if(!s.lastSync||!s.remote.some(n=>n.id===r.remoteId&&n.rev===r.rev))return ['pending','Check for updates'];
    return ['synced','Synced · Notebook'];
  }
  async function cloud(force=false){
    const p=active(),owner=user;
    await editor.flush();
    if(p.library!==active().library||owner!==user)return;
    const code=state(p)[0];
    if(!owner||code==='review'||(code==='synced'&&!force))return show(true);
    if(p.library&&!rowFor(p.library))return show(true);
    if(!p.library||!rowFor(p.library)?.account){
      if(!await DDControls.confirm('Keep a copy of “'+p.name+'” on this device and sync it to your signed-in notebook?','Keep and sync'))return;
      if(user!==owner||editor.documentAt(p.id).library!==p.library)return;
      if(!p.library)return keep(p.id,owner);
      await library.change(p.library,r=>{
        if(!r||r.account||r.trashed||owner!==user)throw Error('Reopen this note to check its sync settings.');
        return {...r,account:owner,remoteId:crypto.randomUUID(),rev:0,dirty:true,former:null};
      });
      await render();
    }else if(!current(rowFor(p.library)))return show(true);
    if(!navigator.onLine)return DDControls.alert('Offline. Changes stay on this device and will sync when connected.');
    await read().syncing;
    if(owner===user)await synchronize();
    if(read().syncError)await DDControls.alert('Sync interrupted. Check Notebook for details.');
  }

  // Tabs retain only device references in this browser session. Note data stays in the encrypted library.
  const strips={},orders={},positions=new Map();
  const tabKey=id=>'dueldoc:panes:'+(user||'guest')+':'+id;
  function selectTab(id,row){
    return attempt(async()=>{
      if(!row||row.trashed||row.account&&!current(row))return false;
      const p=editor.panes().find(p=>p.id===id),t=$('editor'+id);
      if(p.library)positions.set(id+p.library,[t.selectionStart,t.selectionEnd,t.scrollTop,t.scrollLeft]);
      editor.activate(id);
      if(p.library!==row.id&&!await editor.open(row,false,id))return false;
      if(active().id!==id){editor.focus();update();return true}
      const saved=positions.get(id+row.id);
      if(saved&&active().id===id){
        t.setSelectionRange(saved[0],saved[1]);t.scrollTop=saved[2];t.scrollLeft=saved[3];
      }
      editor.focus();update();return true;
    })();
  }
  function step(id,dir){
    const items=orders[id],i=items.indexOf(editor.documentAt(id).library);
    if(items.length)return selectTab(id,rowFor(items[(i+dir+items.length)%items.length]));
  }
  async function close(id=active().id){
    const ref=editor.documentAt(id).library,items=orders[id]||[],i=items.indexOf(ref);
    const sibling=editor.documentAt(3-id).library;
    const adjacent=[...items.slice(i+1),...items.slice(0,i).reverse()].find(x=>x!==sibling);
    const next=prefs.tabs&&rowFor(adjacent);
    const removed=next?await selectTab(id,next):await editor.close(id);
    if(!removed)return;
    if(ref)save(sessionStorage,tabKey(id),{ids:items.filter(x=>x!==ref)});
    positions.delete(id+ref);
    await render();editor.focus();
  }
  function control(label,text,fn){
    const b=document.createElement('button');b.type='button';b.title=label;
    b.setAttribute('aria-label',label);b.textContent=text;b.onclick=fn;return b;
  }
  for(const id of [1,2]){
    const strip=strips[id]=document.createElement('nav');
    strip.className='docTabs';strip.hidden=true;strip.setAttribute('aria-label','Document tabs '+id);
    $('pane'+id).prepend(strip);
    const track=document.createElement('div');strip.append(track,control('New document','+',()=>newNote(id)),
      control('Close document','×',()=>attempt(close)(id)));
    let start,cancelUntil=0;
    track.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true});
    track.addEventListener('touchend',e=>{
      if(!start)return;
      const x=e.changedTouches[0].clientX-start.clientX,y=e.changedTouches[0].clientY-start.clientY;
      start=null;
      if(Math.abs(x)>42&&Math.abs(x)>Math.abs(y)*1.5){
        cancelUntil=Date.now()+450;step(id,x<0?1:-1);
      }
    },{passive:true});
    track.addEventListener('click',e=>{if(Date.now()<cancelUntil)e.stopPropagation()},true);
    const t=$('editor'+id);
    t.addEventListener('scroll',()=>paint(id),{passive:true});
    t.addEventListener('input',()=>{editingId=editor.documentAt(id).library;editedAt=Date.now();update()});
  }
  function drawTabs(p){
    const {id,library:ref}=p,strip=strips[id],track=strip.firstChild;
    if(strip.hidden===prefs.tabs)track.signature=null;
    strip.hidden=!prefs.tabs;
    if(!prefs.tabs)return;
    const ids=load(sessionStorage,tabKey(id)).ids||[];
    if(ref&&!ids.includes(ref))ids.push(ref);
    const list=orders[id]=ids.filter(x=>{
      const r=rowFor(x);return r&&!r.trashed&&(!r.account||current(r));
    });
    if(ref&&list.includes(ref))save(sessionStorage,tabKey(id),{ids:list});
    const signature=JSON.stringify([ref,p.name,list.map(x=>[x,rowFor(x).title])]);
    if(track.signature===signature)return;
    track.signature=signature;track.replaceChildren();
    if(!list.includes(ref)){
      const draft=control(p.name,p.name,()=>{editor.activate(id);editor.focus()});
      draft.setAttribute('aria-pressed','true');track.append(draft);
    }
    for(const x of list){
      const r=rowFor(x),b=control(r.title,r.title,()=>selectTab(id,rowFor(x)));
      b.setAttribute('aria-pressed',String(ref===x));track.append(b);
    }
    const chosen=track.querySelector('[aria-pressed=true]');
    if(chosen)track.scrollLeft=chosen.offsetLeft-(track.clientWidth-chosen.offsetWidth)/2;
  }

  function matching(id,shared){
    return peers.filter(p=>p.id===id&&!!p.shared===!!shared&&p.until>Date.now());
  }
  function here(id){
    const r=rowFor(editor.documentAt(id)?.library);
    return current(r)?matching(r.remoteId,r.shared):[];
  }
  function describe(list){
    return [true,false].map(self=>{
      const group=list.filter(p=>!!p.self===self);
      if(!group.length)return '';
      return (self?'You elsewhere':'Collaborator')+(group.length>1?' × '+group.length:'')+
        (group.some(p=>p.editing)?' editing':' active');
    }).filter(Boolean).join(' · ');
  }
  function badge(el){
    const label=describe(matching(el.dataset.peerNote,el.dataset.shared==='true'));
    el.textContent=label?' · '+label:'';
  }
  // A separate, clipped text mirror keeps native selection and undo untouched.
  function paint(id){
    const field=$('editor'+id),layer=$('remote'+id),doc=editor.documentAt(id);
    const r=rowFor(doc?.library);
    const offsets=prefs.cursors&&!doc?.pendingWrites&&!doc?.writeError&&r&&!r.dirty&&!r.issue?
      here(id).filter(p=>p.rev===r.rev&&p.caret!=null&&p.caret<=field.value.length).sort((a,b)=>a.caret-b.caret):[];
    if(!offsets.length||!field.clientWidth||field.value!==r.body){layer?.remove();return}
    const mirror=layer||document.createElement('div');
    if(!layer){
      mirror.className='remoteLayer';mirror.id='remote'+id;mirror.setAttribute('aria-hidden','true');
      field.after(mirror);
    }
    const signature=JSON.stringify([getComputedStyle(field).font,field.offsetTop,r.rev,r.id,offsets.map(p=>[p.caret,p.self,p.editing]),field.clientWidth,field.clientHeight,field.wrap]);
    if(mirror.signature!==signature){
      const css=getComputedStyle(field);
      for(const k of ['font','lineHeight','letterSpacing','whiteSpace','tabSize','overflowWrap','wordSpacing','textAlign','padding','direction'])mirror.style[k]=css[k];
      Object.assign(mirror.style,{width:field.clientWidth+'px',height:field.clientHeight+'px',
        top:field.offsetTop+field.clientTop+'px',left:field.offsetLeft+field.clientLeft+'px'});
      mirror.replaceChildren();let from=0;
      for(const p of offsets){
        const mark=document.createElement('i');mark.className=(p.self?'mine ':'')+(p.editing?'typing':'');
        mirror.append(field.value.slice(from,p.caret),mark);from=p.caret;
      }
      mirror.append(field.value.slice(from)+'\u200b');mirror.signature=signature;
    }
    mirror.scrollTop=field.scrollTop;mirror.scrollLeft=field.scrollLeft;
  }
  function update(){
    if(!frame)frame=requestAnimationFrame(draw);
  }
  function draw(){
    frame=0;
    if(!editor.documentAt(1)||!editor.documentAt(2))return;
    const p=active(),[code,label]=state(p);
    for(const el of document.querySelectorAll('[data-do=syncDoc],#btnToggleMenus')){
      el.dataset.sync=code;
      const title=(el.id?'Menu · ':'')+p.name+' · '+label;
      el.title=title;el.setAttribute('aria-label',title);
    }
    $('docCloud').textContent=label;
    $('saveState').textContent=editor.documentAt(p.id).writeError||label;
    const away=peers.some(v=>v.self&&v.until>Date.now()&&!here(p.id).includes(v));
    const summary=[describe(here(p.id)),away?'Another note active on your account':''].filter(Boolean).join(' · ');
    $('btnToggleMenus').classList.toggle('hasActivity',!!summary);
    $('docPeers').hidden=!summary;$('docPeers').textContent=summary;
    document.querySelectorAll('[data-peer-note]').forEach(badge);
    for(const pane of editor.panes()){
      drawTabs(pane);
      const group=here(pane.id);
      $('pane'+pane.id).dataset.activity=group.some(v=>v.editing)?'editing':group.length?'reading':'';
      paint(pane.id);
    }
  }
  function signal(){
    const p=active(),doc=editor.documentAt(p.id),r=rowFor(p.library);
    if(!current(r)||!r.rev||!r.remoteId||r.issue)return null;
    const t=$('editor'+p.id);
    return {id:r.remoteId,shared:!!r.shared,rev:r.rev,editing:editingId===p.library&&Date.now()-editedAt<12000,
      caret:prefs.cursors&&!r.dirty&&!doc.writeError&&!doc.pendingWrites&&t.clientWidth&&t.value===r.body?t.selectionEnd:null};
  }
  async function api(a,body){
    const response=await fetch('/api/editor',{method:'POST',credentials:'same-origin',cache:'no-store',
      headers:{'Content-Type':'application/json','X-Notebook-Account':a},
      body:JSON.stringify({...body,tab}),keepalive:body.op==='leave',signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw Error('Editor profile unavailable.');
    return response.json();
  }
  function leave(){
    visible=false;peers=[];update();
    if(user&&announced)api(user,{op:'leave'}).catch(()=>{});
    announced='';
  }
  async function poll(force=false){
    if(!user||busy||document.hidden||!visible||!navigator.onLine||!editor.documentAt(1))return;
    const a=user,session=read().session,now=Date.now();
    const activeNote=ready&&prefs.presence?signal():null;
    const sending={...patch},op=modified()?'prefs':!ready||!prefs.presence?'profile':'pulse';
    const changed=(activeNote?.id||'')!==announced;
    if(!force&&now<nextPulse&&(!changed||fault||now-lastPulse<3000))return;
    busy=true;lastPulse=now;
    nextPulse=now+(activeNote?12000:peers.length||$('notebookDialog').open?15000:45000);
    try{
      const res=await api(a,{op,patch:sending,active:activeNote,clear:!!announced&&!activeNote});
      if(session!==read().session||a!==user)return;
      for(const key of Object.keys(sending))if(patch[key]===sending[key])delete patch[key];
      fault=false;ready=true;prefs={...res.prefs,...patch};
      if(op==='pulse'){
        announced=activeNote?.id||'';
        if(!visible){leave();return}
        peers=res.peers.map(v=>({...v,until:now+1000*v.ttl}));
      }
      if(!prefs.presence){peers=[];announced=''}
      if(op!=='pulse'&&prefs.presence||modified())nextPulse=0;
      cache();
    }catch{
      if(session===read().session){fault=true;nextPulse=Date.now()+30000;preferences()}
    }finally{
      busy=false;
      if(user&&(!nextPulse||session!==read().session))setTimeout(()=>poll(),100);
    }
  }
  window.addEventListener('pagehide',leave);
  function wake(){visible=true;nextPulse=0;poll(true)}
  window.addEventListener('pageshow',wake);
  window.addEventListener('online',wake);
  window.addEventListener('offline',()=>{peers=[];update()});
  document.addEventListener('visibilitychange',()=>document.hidden?leave():wake());
  new ResizeObserver(update).observe($('workspace'));
  setInterval(()=>{
    if(peers.some(v=>v.until<=Date.now())){peers=peers.filter(v=>v.until>Date.now());update()}
    poll();
  },2000);
  function edited(row){
    const id=row.id,r=rowFor(id);
    if(r)Object.assign(r,row);
    editingId=id;editedAt=Date.now();update();
  }
  account(read().owner);
  return {account,owner:()=>user,willSync,saveDraft:attempt(id=>keep(id,willSync(id)?user:null)),prepareNew,newNote,cloud:attempt(cloud),close:attempt(close),keep:attempt(keep),update,edited,
    refreshPresence:()=>{if(Date.now()-lastPulse>4000)poll(true)},badge,tabs:()=>prefs.tabs,step,together:()=>editor.panes().some(p=>(p.split||p.active)&&here(p.id).length)};
}
