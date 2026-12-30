// All access decisions are enforced again by the Worker. Never put note text,
// account identifiers, mail addresses or encryption keys in an invitation URL.
window.attachSharing=function attachSharing(api){
  const el=id=>document.getElementById(id),sheet=el('shares'),body=el('shareBody');
  const button=el('requestsButton'),status=el('shareStatus');
  const share=(action,args={})=>api.call('sharing',{action,...args});
  const roleName={view:'View only',edit:'Can edit',shopper:'Shopper',owner:'Owner'};
  const roleChoices=[['view','View only'],['edit','Can edit']];
  const choices=n=>n?.shopping?[...roleChoices,['shopper','Shopper · Collect, skip and add once']]:roleChoices;
  const label=m=>(m.name||'Member')+(m.badge?' · '+m.badge.slice(0,6).toUpperCase():'');
  const time=seconds=>new Date(seconds*1000).toLocaleString();
  const node=(tag,text,cls)=>{
    const n=document.createElement(tag);
    if(text!=null)n.textContent=text;
    if(cls)n.className=cls;
    return n;
  };
  const text=t=>node('p',t);
  const heading=t=>node('h3',t);
  const group=(...items)=>{const g=node('div',null,'shareGroup');g.append(...items);return g};
  const row=(...items)=>{const g=node('div',null,'shareRow');g.append(...items);return g};
  const say=msg=>{status.hidden=!msg;status.textContent=msg||''};
  const close=()=>{if(sheet.open)sheet.close()};
  let incoming='',receive='',pendingCount=0;
  async function run(fn,b){
    if(b?.disabled)return;
    if(b)b.disabled=true;
    try{say('');await fn()}
    catch(error){
      if(sheet.open)say(error.message);else api.tell(error.message);
    }finally{if(b)b.disabled=false}
  }
  function action(label,fn,style=''){
    const b=node('button',label,style);b.type='button';b.onclick=()=>run(fn,b);return b;
  }
  function field(caption,n){const l=node('label',caption);l.append(n);return l}
  function input(value='',max=32){
    const i=node('input');i.value=value;i.maxLength=max;i.autocomplete='off';i.spellcheck=false;return i;
  }
  function select(list,value){
    const s=node('select');
    for(const [k,label] of list)s.add(new Option(label,k));
    if(value)s.value=value;return s;
  }
  function start(title){
    el('shareTitle').textContent=title;body.replaceChildren();body.scrollTop=0;say('');
    if(!sheet.open)sheet.showModal();
  }
  function online(){
    if(api.owner()&&navigator.onLine)return true;
    start('Sharing');
    body.append(text('Connect your notebook to use sharing. Your device copies remain available.'));
    if(navigator.onLine)body.append(action('Connect notebook',()=>{close();return api.connect()},'primary'));
    return false;
  }
  function tokenCard(value,url){
    const i=input(value,200);i.readOnly=true;i.setAttribute('aria-label','Copy code or link');i.onfocus=()=>i.select();
    const area=group(i,action('Copy',async()=>{
      try{await navigator.clipboard.writeText(value);say('Copied')}catch{i.focus();i.select();say('Select Copy to continue.')}
    }));
    if(url){
      const qr=qrcode(0,'M');qr.addData(url);qr.make();
      const canvas=node('canvas'),size=qr.getModuleCount();
      canvas.width=canvas.height=(size+8)*6;canvas.setAttribute('aria-label','Scan to open on another device');
      const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#000';
      for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(qr.isDark(y,x))ctx.fillRect((x+4)*6,(y+4)*6,6,6);
      area.append(canvas);
    }
    return area;
  }
  async function profile(){
    if(!online())return;
    start('Sharing & privacy');
    const p=await share('profile');
    const name=input(p.name),policy=select([['known','Codes and existing collaborators'],['codes','Temporary codes only'],['any','Anyone with my ID'],['off','Nobody']],p.policy);
    const requests=select([['yes','Allow requests'],['no','Disable requests']],p.requests?'yes':'no');
    async function save(reset){
      if(reset&&!await DDControls.confirm('Replace your sharing ID? The old ID and current receive code will stop working.'))return;
      await share('settings',{name:name.value,policy:policy.value,requests:requests.value==='yes',reset});
      await profile();say('Saved. Previous receive codes are invalid.');
    }
    body.append(heading('Receive a share'),text('Generate a single-use code for someone you trust. It lasts 15 minutes.'),
      action('Generate receive code',async()=>{
        const {code,expires}=await share('receive');
        start('Receive a share');body.append(text('One invitation, valid until '+time(expires)+'. Scan this QR with the sender’s camera or give them the code.'),tokenCard(code,location.origin+'/#receive='+code),action('Back',profile));
      },'primary'),heading('Your sharing ID'),tokenCard(p.handle),field('Display name · Optional',name),field('Who can invite you',policy),field('Former collaborators',requests),
      text('No public search. Your name is visible to collaborators and invitation recipients. You can also set a name for each note.'),
      row(action('Save preferences',()=>save(false),'primary'),action('Replace ID',()=>save(true))));
  }
  async function count(){
    if(!api.owner()||!navigator.onLine)return;
    const r=await share('inbox');
    pendingCount=r.incoming.length;
    button.textContent='Requests'+(pendingCount||incoming?' · '+(pendingCount+Number(!!incoming)):'');
    button.classList.toggle('hasRequests',!!pendingCount||!!incoming);
  }
  function reset(){
    close();body.replaceChildren();button.textContent='Requests';button.classList.remove('hasRequests');
  }
  async function inbox(){
    if(!online())return;
    start('Requests');
    const r=await share('inbox');
    if(incoming){
      try{r.incoming.unshift({...await share('preview',{secret:incoming}),secret:incoming})}
      catch(e){say(e.message);incoming=''}
    }
    if(!r.incoming.length)body.append(text('No new requests.'));
    body.append(text('Only accept from people you recognise. Display names are chosen by users. Accepting reveals your sharing identity to everyone with access. Shared notes use email unlock. The service can recover keys. No read or decline receipts are sent.'));
    for(const entry of r.incoming){
      const {kind,room}=entry;
      const args=entry.secret?{secret:entry.secret}:{id:entry.id};
      const name=api.rows().find(e=>e.remote?.id===room)?.title;
      const request=kind==='request',transfer=kind==='transfer';
      const role=select(choices(api.rows().find(e=>e.remote?.id===room)?.remote),'view');
      const card=group(heading(label(entry)),text(request?'Requests access again to '+(name||'a previous note'):transfer?
        'Offers ownership of '+(name||'a shared note')+'. All outstanding invitations end. '+(entry.retain?'The previous owner keeps edit access. All others lose access.':'All other users lose access, including the previous owner.'):'Invites you to a note · '+roleName[entry.role]),
        text('Expires '+time(entry.expires)));
      if(request)card.append(field('Allow',role));
      const decide=async what=>{
        if(what==='accept'&&transfer&&!await DDControls.confirm('Accept ownership and reset the access list as shown?'))return;
        if(what==='report'&&!await DDControls.confirm('Block this person and record an abuse report for the operator? No note text is included.'))return;
        await share(what,{...args,...(request&&what==='accept'?{role:role.value}:{})});
        if(entry.secret)incoming='';
        if(what==='accept'){close();await api.synchronize();api.tell('Access updated. Open Shared to find your notes.')}
        else{await inbox();await count()}
      };
      card.append(row(action(transfer?'Accept ownership':request?'Grant access':'Accept',()=>decide('accept'),'primary'),
        action('Dismiss',()=>decide('dismiss')),action('Block',()=>decide('block')),action('Report & block',()=>decide('report'),'danger')));
      body.append(card);
    }
    if(r.former.length){
      body.append(heading('Previous access'),text('Only names already saved here are shown. You can ask once per week. Only approval is visible to you.'));
      for(const id of r.former){
        const local=api.rows().find(e=>e.local?.former?.id===id);
        body.append(group(text(local?.title||'Former note · '+id.slice(0,6)),action('Request access',()=>request(id))));
      }
    }
  }
  async function request(id){
    if(!await DDControls.confirm('Ask the current owner to restore access? They will see your sharing identity.'))return;
    await share('request',{id});(sheet.open?say:api.tell)('Request recorded. Only approval will be shown.');
  }
  async function copy(note){
    const id=crypto.randomUUID();
    await api.library.change(id,()=>({id,title:(note.title.slice(0,138)+' · Copy'),body:note.body,links:null,rev:0,dirty:false,account:null,updated:Date.now()}));
    await api.render();api.tell('Saved a private copy on this device.');close();
  }
  async function compare(entry){
    const n=await api.call('get',{id:entry.remote.id,shared:entry.remote.shared});
    const id=crypto.randomUUID();
    const snapshot=await api.library.change(id,()=>({id,title:n.title.slice(0,135)+' · Cloud copy',body:n.body,links:null,rev:0,dirty:false,account:null,updated:Date.now()}));
    await api.render();
    if(await api.editor.open(entry.local)&&await api.editor.open(snapshot,true))el('notebookDialog').close();
  }
  async function history(note){
    if(!online())return;
    start('Recent versions');
    const {items}=await share('history',{id:note.id});
    body.append(text('Up to eight earlier versions from your time on this access list. Restore as a private copy to leave the original unchanged.'));
    if(!items.length)body.append(text('No previous versions are available.'));
    for(const item of items)body.append(group(heading('Revision '+item.rev),text(time(item.updated)),
      action('Recover as private copy',async()=>copy(await share('revision',{id:note.id,rev:item.rev})))));
  }
  function linkedTo(entry){
    const ids=new Set(['marks','replies'].flatMap(k=>entry.local?.links?.[k]||[]).map(m=>m.id));
    return api.rows().find(e=>e.remote&&e!==entry&&e.remote.id!==entry.remote.id&&!e.local?.dirty&&
      (!e.remote.shared||e.remote.role==='owner')&&['marks','replies'].some(k=>e.local?.links?.[k]?.some(m=>ids.has(m.id))));
  }
  async function promote(note){
    if(!note.shared)await share('promote',{id:note.id,base:note.rev});
  }
  function invite(note,pair){
    const id=note.id;
    start('Invite to '+note.title);
    if(note.shopping)body.append(text('All members can read saved trips, hidden items and list suggestions. Shoppers can collect, snooze and add one-off items.'));
    const address=input(receive,24);address.placeholder='Receive code or sharing ID';
    const role=select(choices(note),'view'),both=node('input');both.type='checkbox';
    body.append(text('Invitations expire in seven days. The recipient sees your identity and permission before accepting. No title, contents or activity are shown.'),field('Access',role));
    if(pair)body.append(field('Also invite to “'+pair.remote.title+'” as a separate note',both));
    body.append(field('Send privately',address),action('Create invitation',async()=>{
      const to=address.value.toUpperCase().replace(/[ -]/g,'');
      if(!/^[A-F0-9]{20}$/.test(to))throw Error('Enter the full 20-character sharing ID or receive code.');
      if(both.checked)await promote(pair.remote);
      await share('invite',{id,role:role.value,mode:'direct',to,...(both.checked?{pair:pair.remote.id}:{})});
      receive='';await api.synchronize();await manage({remote:note});
      say('Invitation created. Only acceptance is visible.');
    },'primary'),heading('Single-use link'),text('Anyone signed in with this link can accept first. Share privately. A link covers only this note.'),
    action('Create link & QR',async()=>{
      if(!await DDControls.confirm('Anyone with this link could be the first to accept '+roleName[role.value]+' access. Continue?'))return;
      const result=await share('invite',{id,mode:'link',role:role.value});
      const url=location.origin+'/#invite='+result.secret;
      start('Single-use invitation');body.append(text('Expires '+time(result.expires)+'. Copy now. This link is shown only once.'),tokenCard(url,url),action('Manage access',()=>manage({remote:note})));
    }),action('Back',()=>manage({remote:note})));
  }
  async function manage(entry){
    if(!online())return;
    const note=entry.remote,id=note.id;
    if(!note.shared){
      if(entry.local?.dirty||entry.local?.issue)throw Error('Sync this note and resolve any conflicts before enabling sharing.');
      start('Share note');
      if(note.shopping)body.append(text('Sharing covers this entire list, including saved trips, hidden items, schedules and learned suggestions. To leave those out, open Shopping options and choose Copy current trip only.'));
      body.append(heading(note.title),text('Enable sharing to give this note its own key. Invited people gain access only after accepting. Your other notes stay private. Sharing requires email unlock. The service can recover keys and briefly read content to validate saves and change access.'),
        action('Enable sharing',async()=>{
          await promote(note);await api.synchronize();
          const shared=api.rows().find(e=>e.remote?.id===id);
          if(!shared?.remote.shared)throw Error('Refresh Notebook to check this note.');
          await manage(shared);
        },'primary'));return;
    }
    start('Manage sharing');
    const result=await share('manage',{id}),owner=result.role==='owner';
    body.append(heading(note.title),text(result.members.length+' of 10 people · '+roleName[result.role]));
    const fresh=()=>api.rows().find(e=>e.remote?.id===id)||entry;
    if(owner)body.append(row(action('Invite someone',()=>invite(note,linkedTo(fresh())),'primary'),action('Refresh access',()=>manage(fresh()))));
    const modify=async(type,args={},exit=false)=>{
      await share(type,{id,...args});await api.synchronize();
      if(exit)close();else await manage(fresh());
    };
    for(const m of result.members){
      const card=group(heading(label(m)+(m.self?' · You':'')),text(roleName[m.role]));
      if(m.self){
        card.append(action('Name on this note',()=>{
          const fieldInput=input(m.name);card.append(field('Optional display name',fieldInput),action('Save name',()=>modify('alias',{name:fieldInput.value})));
        }));
      }else if(owner){
        const badge=m.badge;
        if(note.shopping&&m.role!=='shopper')card.append(action('Make shopper',()=>modify('role',{badge,role:'shopper'})));
        if(m.role==='shopper')card.append(action('Make viewer',()=>modify('role',{badge,role:'view'})));
        card.append(row(action(m.role!=='edit'?'Allow edits':'Make viewer',()=>modify('role',{badge,role:m.role!=='edit'?'edit':'view'})),
          action('Remove',async()=>await DDControls.confirm('End access for '+label(m)+'? Their offline copy can remain. Earlier shared versions expire when the key changes.')&&modify('remove',{badge}),'danger'),
          action('Offer ownership',()=>{
            start('Transfer ownership');const retain=node('input');retain.type='checkbox';
            body.append(heading(label(m)),text('On acceptance, this person will own the note. All other access, previous versions and invitations will end. Offline copies can remain. Verify your email within five minutes before making this offer.'),
              field('Keep me as an editor',retain),action('Offer ownership for 24 hours',async()=>{
                if(!await DDControls.confirm('Send this ownership offer to '+label(m)+'?'))return;
                await modify('transfer',{badge,retain:retain.checked});say('Offer created. You remain owner until acceptance.');
              },'primary'),action('Back',()=>manage(fresh())));
          })));
      }
      body.append(card);
    }
    if(!owner)body.append(action('Leave shared note',async()=>await DDControls.confirm('Stop receiving updates? A downloaded copy will become private. Shared history will reset for the new access list.')&&modify('leave',{},true),'danger'));
    if(result.offers.length)body.append(heading('Invitations you created'),text('Listed until acceptance, cancellation or expiry. No delivery or dismissal details are provided.'));
    for(const o of result.offers)body.append(group(text((o.kind==='transfer'?'Ownership':o.kind==='link'?'Link':'Invitation')+' · '+roleName[o.role]+' · '+o.id.slice(0,6)),text('Expires '+time(o.expires)),action('Cancel invitation',async()=>{
      await share('cancel',{id:o.id});await manage(fresh());
    })));
  }
  el('shareClose').onclick=close;
  sheet.onclose=()=>{if(!sheet.open){body.replaceChildren();say('')}};
  el('shareProfile').onclick=()=>run(profile);
  button.onclick=()=>run(inbox);
  function acceptFragment(){
    const match=location.hash.match(/^#(invite|receive)=([A-Za-z0-9_-]+)$/);
    if(!match)return;
    window.history.replaceState(null,'',location.pathname);
    if(match[1]==='invite'&&match[2].length===43)incoming=match[2];
    else if(match[1]==='receive'&&match[2].length===20)receive=match[2];
    else return;
    run(async()=>{
      await api.show();
      if(incoming&&api.owner())return inbox();
      api.tell(incoming?'Sign in, then open Requests to review the invitation.':'Receive code ready. Choose a synced note, then Share note or Manage sharing.');
    });
  }
  window.addEventListener('load',acceptFragment);
  window.addEventListener('hashchange',acceptFragment);
  return {manage,count,reset,request,history,copy,compare};
};
