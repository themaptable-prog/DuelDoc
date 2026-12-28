// All views edit the same two buffers and use the same save, history and notebook paths.
function mountStudio(core){
  const $=id=>document.getElementById(id);
  const {editors,documents,histories}=core;
  const action=(key,root=document)=>root.querySelector('[data-do="'+key+'"]');
  const store='dueldoc:studio:v2';
  let saved={};
  try{saved=JSON.parse(localStorage.getItem(store))||{}}catch{}
  const valid=(v,values,d)=>values.includes(v)?v:d;
  const system=matchMedia('(prefers-color-scheme: dark)');
  let mode=valid(saved.mode,['edge','split','thread'],core.split?'split':'edge');
  let ref=valid(saved.ref,[1,2],core.split?core.first:3-core.active);
  let edgeSide=saved.edgeSide==='left'?'left':'right';
  let flipped=saved.flipped===true;
  let protectedRef=saved.protectedRef===true,ratio=Math.max(15,Math.min(85,Number(saved.ratio)||43));
  let scheme=valid(saved.scheme,['dark','light','auto'],core.dark?'dark':'light');
  let palette=valid(saved.palette,['iris','mint','ember','slate'],'iris');
  let typeface=valid(saved.typeface,['mono','serif','sans'],'sans');
  let zen=false,pad=false,quiet=false,toastTimer,waiting=false;
  const reply=()=>3-ref;
  const name=id=>documents[id].name;
  const active=()=>editors[core.active];
  const text=id=>editors[id].value;
  const modal=id=>{if(!$(id).open)$(id).showModal()};
  const dock=$('dock'), menu=$('actions'), thread=$('thread'), rows=$('points');
  const focus=id=>editors[id].focus({preventScroll:true});
  const toast=msg=>{
    $('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>$('toast').hidden=true,2900);
  };
  function save(){
    try{localStorage.setItem(store,JSON.stringify({mode,edgeSide,ref,flipped,protectedRef,ratio,scheme,palette,typeface}))}catch{}
  }
  function theme(){
    core.dark=scheme==='auto'?system.matches:scheme==='dark';
    document.body.classList.toggle('light-theme',!core.dark);
    document.body.dataset.palette=palette;document.body.dataset.face=typeface;
    $('scheme').value=scheme;$('palette').value=palette;$('typeface').value=typeface;
    $('wrapLines').checked=core.wrap;
    document.querySelector('meta[name="theme-color"]').content=getComputedStyle(document.body).getPropertyValue('--bg-color').trim();
    try{const d=$('accountFrame').contentDocument?.documentElement;if(d){d.dataset.palette=palette;d.dataset.light=String(!core.dark)}}catch{}
    requestAnimationFrame(fitAll);
  }
  function setScheme(value){scheme=value;theme();save()}
  $('accountFrame').addEventListener('load',theme);
  $('scheme').onchange=e=>{setScheme(e.target.value);core.renderView();core.persistView()};
  $('palette').onchange=e=>{palette=e.target.value;theme();save()};
  $('typeface').onchange=e=>{typeface=e.target.value;theme();save()};
  $('wrapLines').onchange=()=>$('btnWrap').click();
  system.addEventListener('change',()=>{if(scheme==='auto'){theme();core.renderView()}});
  function refreshAccess(){
    const split=mode==='split',inThread=mode==='thread';
    const floating=$('showFloat').checked&&!split&&!inThread&&!zen;
    dock.hidden=!floating;$('edgeTab').hidden=mode!=='edge'||zen;
    $('edgeTab').dataset.side=edgeSide;
    $('edgeSide').textContent=edgeSide==='left'?'Move tab to right edge':'Move tab to left edge';
    showSelection();
    $('restoreMenu').hidden=!zen&&(floating||split||inThread);
    $('restoreMenu').setAttribute('aria-label',zen?'Restore controls':'Menu');
    document.body.classList.toggle('zen',zen);
    document.body.classList.toggle('show-pad',pad&&!zen&&!inThread);
    $('divider').hidden=!split;
    thread.hidden=!inThread;
    $('workspace').hidden=inThread;
    window.dispatchEvent(new Event('dueldoc-layout'));
  }
  function splitControls(){
    const first=flipped?reply():ref;
    if(mode==='split'){
      core.panes[first].style.order='0';
      core.panes[3-first].style.order='2';
    }
    const layout=core.side?'Stack vertically':'Place side by side';
    const scroll=core.linked?'Scroll independently':'Scroll together';
    const swap=core.side?'Swap left and right':'Swap top and bottom';
    for(const [command,title,icon] of [
      ['orientation',layout,core.side?'rows-2':'columns-2'],
      ['linked',scroll,core.linked?'link-2':'unlink'],
      ['flip',swap,'arrow-left-right']
    ]){
      for(const b of document.querySelectorAll('[data-do="'+command+'"]')){
        const label=b.querySelector('span');
        if(label)label.textContent=title;
        b.title=title;
        b.setAttribute('aria-label',command==='linked'?'Scroll together':title);
        if(command==='linked')b.setAttribute('aria-pressed',String(core.linked));
        b.querySelector('use').setAttribute('href','#i-'+icon);
      }
    }
  }
  function draw(){
    if(mode==='edge'&&core.split)mode='split';
    if(mode==='split'&&!core.split)mode='edge';
    if(mode==='split')ref=core.first;
    document.body.dataset.view=mode;
    document.body.classList.toggle('side',core.side);
    for(const id of [1,2])editors[id].readOnly=id===ref&&protectedRef;
    $('grip').setAttribute('aria-orientation',core.side?'vertical':'horizontal');
    for(const b of document.querySelectorAll('[data-do="lock"]')){
      b.setAttribute('aria-pressed',protectedRef);
      b.querySelector('use').setAttribute('href',protectedRef?'#i-lock':'#i-lock-open');
      b.title=protectedRef?'Unlock reference':'Lock reference';b.setAttribute('aria-label',b.title);
    }
    splitControls();setRatio(ratio);refreshAccess();theme();
    if(mode==='thread')drawThread();
    for(const id of [1,2])paint(id);
    activeChanged();save();
  }
  function setRatio(v){
    ratio=Math.round(Math.min(85,Math.max(15,v)));
    $('workspace').style.setProperty('--share',String(ratio/100));
    $('grip').setAttribute('aria-valuenow',ratio);
  }
  function activeChanged(){
    showSelection();
    $('btnIndent').disabled=$('btnOutdent').disabled=active().readOnly;
    for(const id of [1,2])$('paneBadge'+id).textContent=editors[id].readOnly?'Protected':id===core.active?'Active':'';
  }
  function change(next,id=core.active){
    if(core.busy)return;
    closePeek();zen=false;pad=false;
    const from=mode;
    if(from==='edge'&&['thread','split'].includes(next)&&!text(ref)&&text(reply())){ref=reply();id=reply()}
    mode=next;
    if(next==='thread'){
      if(!B.marks(links(ref)).length&&B.marks(links(reply())).length){ref=reply();protectedRef=false}
      id=reply();
    }
    const dual=mode==='split';
    core.configure(id,dual?ref:id,dual);
    save();
  }
  function opened(id,beside){
    if(beside){mode='split';ref=core.first;protectedRef=false}
    if(mode==='thread')mode='edge';
    zen=false;
  }
  function replaced(id){
    if(id===ref&&mode!=='thread')protectedRef=false;
    if($('response').open)$('response').close();
    if($('markOptions').open)$('markOptions').close();
    if(mode==='thread')queueMicrotask(()=>{if(mode==='thread')drawThread()});
    draw();
  }
  function showMenu(){
    closePeek();if(core.busy)return;
    $('docName').value=name(core.active);
    const value=text(core.active);
    $('stats').textContent=(value.match(/\S+/g)||[]).length+' words · '+value.length+' characters'+(active().readOnly?' · Protected':'');
    $('saveState').textContent=documents[core.active].writeError||(
      documents[core.active].library?'Device note · Manage syncing in Notebook':'Local draft · Use Notebook to keep a device note');
    action('mark',menu).hidden=mode==='thread';
    $('modeHint').textContent={
      edge:'Tap the edge tab to peek or pull it inward for Split.',
      split:'Drag the grip to resize. Tap it for equal sizes.',
      thread:'Select passages in Edge or Split. Copy reply includes only linked answers.',
    }[mode];
    for(const b of $('modes').children)b.setAttribute('aria-pressed',b.dataset.do===mode);
    for(const id of ['btnUndo','btnRedo'])action(id,menu).disabled=$(id).disabled;
    action('switch',menu).querySelector('span').textContent='Switch to '+name(3-core.active);
    action('pad',menu).setAttribute('aria-pressed',String(pad));
    action('settings',menu).classList.toggle('updated',$('btnOptions').classList.contains('update-ready'));
    modal('actions');menu.querySelector('.menucontent').scrollTop=0;
  }
  $('docName').onchange=()=>{
    const v=$('docName').value.trim();
    if(v&&v!==name(core.active)){$('activeDocTitle').value=v;$('activeDocTitle').dispatchEvent(new Event('input'))}
  };
  $('docName').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
  function pairMenu(){
    $('pairInfo').textContent='Reference · '+name(ref)+'\nReply · '+name(reply());
    action('lock',$('pairOptions')).querySelector('span').textContent=protectedRef?'Unlock reference':'Protect reference';
    splitControls();
    modal('pairOptions');
  }
  function peek(){
    if(!$('peekLayer').hidden)return closePeek();
    const other=3-core.active;
    $('peekText').textContent=text(other)||'The other document is empty. Open the notebook to choose a note.';
    $('markSelection').hidden=true;$('peekLayer').hidden=false;dock.classList.add('peeking');
    $('peekText').scrollTop=editors[other].scrollTop;
    action('peek',$('peekLayer')).querySelector('span').textContent='Back';
  }
  function closePeek(){
    if(!$('peekLayer').hidden)editors[3-core.active].scrollTop=$('peekText').scrollTop;
    $('peekLayer').hidden=true;showSelection();dock.classList.remove('peeking');$('peekText').textContent='';
  }
  const tab=$('edgeTab');
  let dragged=false;
  tab.onpointerdown=e=>{
    if(!e.isPrimary)return;
    dragged=false;tab.setPointerCapture(e.pointerId);
    const distance=f=>(f.clientX-e.clientX)*(edgeSide==='left'?1:-1);
    tab.onpointermove=f=>{tab.style.transform='translateX('+Math.max(0,Math.min(distance(f),54))*(edgeSide==='left'?1:-1)+'px)'};
    tab.onpointerup=tab.onpointercancel=f=>{
      tab.onpointermove=tab.onpointerup=tab.onpointercancel=null;
      tab.style.transform='';
      dragged=f.type==='pointerup'&&distance(f)>35;
      if(dragged)change('split');
    };
  };
  tab.onclick=e=>{if(!dragged||!e.detail)peek()};
  function equalize(){setRatio(50);core.alignScroll(core.active);save()}
  const grip=$('grip');
  grip.onpointerdown=e=>{
    e.preventDefault();grip.setPointerCapture(e.pointerId);
    const r=$('workspace').getBoundingClientRect(),side=core.side;
    const span=side?r.width-grip.parentElement.offsetWidth:r.height-grip.parentElement.offsetHeight;
    const start=side?e.clientX:e.clientY,was=ratio;
    let moved=false;
    grip.onpointermove=f=>{
      const delta=(side?f.clientX:f.clientY)-start;
      if(Math.abs(delta)>4)moved=true;
      if(moved)setRatio(was+delta*100/Math.max(1,span));
    };
    grip.onpointerup=grip.onpointercancel=f=>{
      grip.onpointerup=grip.onpointercancel=grip.onpointermove=null;save();
      if(moved)core.alignScroll(core.active);
      if(!moved&&f.type==='pointerup')equalize();
    };
  };
  grip.onkeydown=e=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();equalize()}
    if(e.key.startsWith('Arrow')){e.preventDefault();setRatio(ratio+(['ArrowDown','ArrowRight'].includes(e.key)?5:-5));core.alignScroll(core.active);save()}
  };
  const B=ReplyBlocks,links=id=>documents[id].links;
  const marks=id=>B.marks(links(id)),answers=id=>B.replies(links(id));
  const section=(id,m)=>text(id).slice(m.start,m.end);
  const answerFor=m=>answers(reply()).find(a=>a.id===m.id);
  const element=(type,label)=>{const e=document.createElement(type);e.textContent=label;return e};
  let writing=false,current=null;
  function commit(id,meta,body=text(id)){
    const h=histories[id];h.beginCommand();
    documents[id].nextLinks=meta;
    if(body!==text(id))editors[id].value=body;
    h.finishCommand();
    delete documents[id].nextLinks;
  }
  function source(id){
    if(ref===id)return;
    ref=id;protectedRef=false;
    if(mode==='split'){flipped=!flipped;core.configure(id,id,true)}
    else core.renderView();
  }
  function options(id,existing){
    const t=editors[id],start=existing?.start??t.selectionStart,end=existing?.end??t.selectionEnd;
    const chosen=existing||marks(id).find(m=>m.start===start&&m.end===end&&!m.missing);
    if(mode==='thread'||start===end||!text(id).slice(start,end).trim()){
      if(mode==='thread')change('split',ref);
      return toast('Select a passage in a note first');
    }
    const doc=documents[id],original=text(id);
    $('selectedText').textContent=original.slice(start,end);
    $('destination').textContent='Replies go into '+name(3-id)+'.';
    $('removeMark').hidden=!chosen;
    function apply(kind,key=chosen?.id||crypto.randomUUID()){
      if(core.busy||doc!==documents[id]||text(id)!==original)return $('markOptions').close();
      try{
        const meta=kind?B.mark(links(id),{id:key,start,end,kind}):B.detach(links(id),key);
        $('markOptions').close();source(id);commit(id,meta);
        t.setSelectionRange(end,end);showSelection();
        toast(kind?'Marked · Tap the passage to reply':'Mark removed · Reply text kept');
      }catch(e){$('destination').textContent=e.message}
    }
    for(const b of $('markOptions').querySelectorAll('[data-kind]')){
      b.setAttribute('aria-pressed',b.dataset.kind===chosen?.kind);
      b.onclick=()=>apply(b.dataset.kind);
    }
    $('removeMark').onclick=()=>apply(null);
    const list=$('relinkList');list.replaceChildren();
    if(!chosen)for(const a of answers(3-id)){
      if(a.missing||marks(id).some(m=>m.id===a.id&&!m.missing))continue;
      const b=element('button','Relink · '+section(3-id,a).slice(0,70));
      b.onclick=()=>apply('Reply',a.id);list.append(b);
    }
    modal('markOptions');
  }
  function showSelection(){
    const t=active();
    $('markSelection').hidden=zen||mode==='thread'||t.selectionStart===t.selectionEnd||!$('peekLayer').hidden;
  }
  $('markSelection').onpointerdown=e=>e.preventDefault();
  $('markSelection').onclick=()=>options(core.active);
  document.addEventListener('selectionchange',showSelection);
  // Mirrors paint only colour. Native text, selection, keyboard and scrolling stay in the textarea.
  const layers={};
  function align(id){
    const t=editors[id],layer=layers[id];
    if(layer.hidden||!t.clientWidth)return;
    const css=getComputedStyle(t);
    for(const prop of ['padding','font','letterSpacing','whiteSpace','overflowWrap','tabSize','lineHeight','textAlign','wordSpacing','direction'])
      layer.style[prop]=css[prop];
    layer.style.width=t.clientWidth+'px';layer.style.height=t.clientHeight+'px';
    layer.scrollTop=t.scrollTop;layer.scrollLeft=t.scrollLeft;
  }
  function decorated(id){
    const list=marks(id).filter(m=>!m.missing);
    if(id===reply())for(const a of answers(id)){
      const m=marks(ref).find(m=>m.id===a.id&&!m.missing);
      if(m&&!a.missing)list.push({...a,kind:m.kind,answer:true});
    }
    return list.sort((a,b)=>a.start-b.start);
  }
  function paint(id){
    const layer=layers[id],value=text(id);
    const visible=decorated(id);
    layer.replaceChildren();layer.hidden=!visible.length;
    if(layer.hidden)return;
    let p=0;
    for(const m of visible){
      const span=element('span',section(id,m));span.dataset.kind=m.kind;
      if(m.changed)span.className='review';
      if(m.answer)span.className='linkedAnswer';
      layer.append(value.slice(p,m.start),span);p=m.end;
    }
    layer.append(value.slice(p)+'\u200b');align(id);
  }
  for(const id of [1,2]){
    const t=editors[id],layer=layers[id]=document.createElement('div');
    layer.className='markLayer';layer.hidden=true;layer.setAttribute('aria-hidden','true');t.after(layer);
    new ResizeObserver(()=>align(id)).observe(t);
    t.addEventListener('scroll',()=>{layer.scrollTop=t.scrollTop;layer.scrollLeft=t.scrollLeft});
    t.addEventListener('select',showSelection);
    t.addEventListener('click',e=>{
      showSelection();
      if(t.selectionStart!==t.selectionEnd||core.busy)return;
      const index=Array.from(layer.children).findIndex(span=>Array.from(span.getClientRects()).some(r=>
        e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom));
      if(index<0)return;
      const m=decorated(id)[index];
      if(!m||m.answer)return;
      source(id);respond(m);
    });
  }
  function writeAnswer(m,field){
    const id=reply();
    writing=true;
    try{
      const v=B.answer(links(ref),links(id),text(id),m.id,field.value);
      commit(id,v.links,v.body);
    }catch(e){field.value=answerFor(m)?section(id,answerFor(m)):'';alert(e.message)}
    finally{writing=false}
  }
  function respond(m){
    if(answerFor(m)?.missing){change('thread');return toast('Review the edited reply in Thread')}
    current=m.id;
    $('responseTitle').textContent=m.kind+' · '+name(reply());
    $('passage').textContent=(m.changed?'Edited · ':'')+section(ref,m);
    const t=$('answerText'),a=answerFor(m);
    t.value=a?section(reply(),a):'';
    t.oninput=()=>writeAnswer(m,t);
    $('editMark').onclick=()=>{$('response').close();options(ref,m)};
    modal('response');t.focus();t.setSelectionRange(t.value.length,t.value.length);
  }
  function nextReply(){
    const all=marks(ref).filter(m=>!m.missing);
    const idx=all.findIndex(m=>m.id===current)+1;
    const m=all.slice(idx).concat(all.slice(0,idx)).find(m=>!answerFor(m)||!section(reply(),answerFor(m)).trim());
    if(!m)return toast(all.length?'All passages answered':'Select text and mark it for reply');
    if(mode!=='thread')return respond(m);
    const t=Array.from(rows.querySelectorAll('textarea')).find(t=>t.dataset.block===m.id);
    if(t){t.focus();t.scrollIntoView({block:'center'})}
  }
  function fit(t){t.style.height='1px';t.style.height=(t.scrollHeight+2)+'px'}
  function fitAll(){
    if(mode==='thread'){for(const t of rows.querySelectorAll('textarea'))fit(t)}
    else for(const id of [1,2])align(id);
  }
  function drawThread(){
    const y=rows.scrollTop;rows.replaceChildren();
    const all=marks(ref);
    if(!all.some(m=>!m.missing)){
      const help=element('p','Select text in either note and choose Mark for reply. Each marked passage gets a space here. Your other writing stays in its note.');
      const go=element('button','Select passages in Split');go.onclick=()=>change('split',ref);
      rows.append(help,go);
    }
    const review=(m,a)=>{
      const group=element('section',''),hint=element('p',a?.missing?'Reply edited outside Thread. Review the plain note.':'Source unavailable. Select a new passage and choose Relink, or open the original note.');
      const detach=element('button','Detach · Keep text');
      detach.onclick=()=>{
        if(a)commit(reply(),B.detach(links(reply()),a.id));
        if(m)commit(ref,B.detach(links(ref),m.id));
      };
      const relink=element('button',a?.missing?'Review reply':'Relink');
      relink.onclick=()=>{change('split',a?.missing?reply():ref);toast(a?.missing?'Review your edited text in the reply note':'Select the new passage, then choose Mark for reply')};
      group.append(hint);
      if(a&&!a.missing)group.append(element('p',section(reply(),a)));
      group.append(relink,detach);rows.append(group);
    };
    for(const m of all){
      const a=answerFor(m);
      if(m.missing||a?.missing){review(m,a);continue}
      const group=element('section',''),label=element('button',m.kind+(m.changed?' · Review edit':''));
      label.onclick=()=>{change('split',ref);options(ref,m)};
      const quote=element('button',section(ref,m));quote.className='excerpt';quote.setAttribute('aria-expanded','true');
      quote.onclick=()=>quote.setAttribute('aria-expanded',String(!quote.classList.toggle('short')));
      const t=document.createElement('textarea');t.rows=1;t.dataset.block=m.id;
      t.value=a?section(reply(),a):'';t.placeholder='Write a reply…';
      t.setAttribute('aria-label','Reply to '+section(ref,m).slice(0,70));
      t.onfocus=()=>current=m.id;
      t.oninput=()=>{writeAnswer(m,t);const top=rows.scrollTop;fit(t);rows.scrollTop=top};
      group.append(label,quote,t);rows.append(group);
    }
    for(const a of answers(reply()))if(!all.some(m=>m.id===a.id))review(null,a);
    fitAll();rows.scrollTop=y;
  }
  function changed(id){
    paint(id);if(id===ref)paint(reply());showSelection();
    if(mode==='thread'&&!writing)drawThread();
  }
  window.addEventListener('resize',fitAll);
  window.visualViewport?.addEventListener('resize',fitAll);
  async function startReply(){
    const original=$('original').value;
    if(!original.trim()){ $('original').focus();return }
    if(waiting||core.busy)return;
    waiting=true;core.setFileBusy(true);
    try{
      const snapshots=[1,2].map(id=>[documents[id],text(id),name(id)]);
      for(const id of [1,2])if(!await core.canReplaceDocument(id,'Open'))return;
      if(snapshots.some(([d,t,n],j)=>documents[j+1]!==d||text(j+1)!==t||name(j+1)!==n))throw Error('A document changed. Check both documents before trying again.');
      if(!$('composer').open||$('original').value!==original)return;
      const now=Date.now(),stamp=new Date(now).toLocaleString();
      const make=async(title,body)=>{
        const id=crypto.randomUUID();
        return deviceNotes.change(id,()=>({id,title:title+' · '+stamp,body,account:null,rev:0,dirty:false,updated:now}));
      };
      const a=await make('Message',original),b=await make('Reply','');
      if(snapshots.some(([d,t,n],j)=>documents[j+1]!==d||text(j+1)!==t||name(j+1)!==n))throw Error('Saved both notes in Notebook. Your open documents changed.');
      if(!$('composer').open||$('original').value!==original)return toast('Message and draft saved in Notebook');
      $('composer').close();$('original').value='';ref=1;mode='edge';
      for(const [i,row] of [a,b].entries())core.useDocument(i+1,row.title,row.body,'\n',null,false,row.id);
      protectedRef=true;quiet=false;rows.classList.remove('quiet');
      core.setFileBusy(false);change($('replyMode').value,2);
      if(mode==='thread')rows.querySelector('textarea')?.focus();else focus(2);
      window.dispatchEvent(new CustomEvent('notebook-edited',{detail:{linked:false}}));
    }catch(e){alert('Could not start the reply. '+e.message)}
    finally{core.setFileBusy(false);waiting=false}
  }
  async function copy(value){
    if(!value)return toast('Nothing to copy yet');
    try{await navigator.clipboard.writeText(value);toast('Copied · '+value.length+' characters')}
    catch{$('toCopy').value=value;modal('manualCopy');$('toCopy').select()}
  }
  $('manualCopy').onclose=()=>{$('toCopy').value=''};
  function reading(){
    const root=$('reader');root.replaceChildren();
    const lines=text(core.active).split('\n');
    for(const line of lines){
      const block=document.createElement(/^## /.test(line)?'h3':/^> /.test(line)?'blockquote':'p');
      const body=line.replace(/^(## |> )/,'').replace(/^- \[ \] /,'☐ ').replace(/^- \[x\] /i,'☑ ');
      for(const token of body.split(/(\*\*[^*]+\*\*|_[^_]+_)/g)){
        const len=token.startsWith('**')&&token.endsWith('**')&&token.length>4?2:token.startsWith('_')&&token.endsWith('_')&&token.length>2?1:0;
        if(!len)block.append(token);else{const e=document.createElement(len===2?'strong':'em');e.textContent=token.slice(len,-len);block.append(e)}
      }
      root.append(block);
    }
    modal('styling');
  }
  function format(key){
    if(active().readOnly)return alert('Unlock the reference before editing.');
    const t=active(),a=t.selectionStart,b=t.selectionEnd;
    const inline={bold:'**',italic:'_'}[key],prefix={quote:'> ',heading:'## ',list:'- [ ] '}[key];
    const from=inline?a:a?t.value.lastIndexOf('\n',a-1)+1:0;
    const part=t.value.slice(from,b);
    const value=inline?inline+(part||'text')+inline:part.split('\n').map(line=>prefix+line).join('\n');
    const h=histories[core.active];h.beginCommand();t.setRangeText(value,from,b,'select');
    if(inline)t.setSelectionRange(from+inline.length,from+value.length-inline.length);
    h.finishCommand();$('styling').close();focus(core.active);
  }
  function doAction(k,button){
    if(k==='begin')return startReply();
    if(['bold','italic','heading','quote','list'].includes(k))return format(k);
    button?.closest('dialog')?.close();
    if(k==='close')return;
    if(k==='menu')return showMenu();
    if(k==='peek')return peek();
    if(k==='side'){edgeSide=edgeSide==='left'?'right':'left';refreshAccess();save();return}
    if(k==='mark')return options(core.active);
    if(k==='next')return nextReply();
    if(core.busy)return;
    if(['edge','split','thread'].includes(k))return change(k);
    if(k==='solo')return change('edge');
    if(k==='switch'){change('edge',3-core.active);return}
    if(k==='copyReply'||k==='copy'){
      if(k==='copyReply'&&B.marks(links(ref)).length)return copy(B.copy(links(ref),links(reply()),text(reply())));
      return copy(text(k==='copy'?core.active:reply()));
    }
    if(k==='lock'){protectedRef=!protectedRef;if(mode==='thread')change('split');else core.renderView();toast(protectedRef?'Reference protected':'Reference editable');return}
    if(k==='quotes'){quiet=!quiet;rows.classList.toggle('quiet',quiet);action('quotes').setAttribute('aria-pressed',quiet);fitAll();return}
    if(k==='flip'){
      flipped=!flipped;
      if(mode==='split'){splitControls();save();core.alignScroll(core.active)}
      else change('split');
      return;
    }
    if(k==='swap'){ref=reply();return change('split',reply())}
    if(k==='pair')return pairMenu();
    if(k==='orientation'||k==='linked'){
      if(mode!=='split')change('split');
      $(k==='orientation'?'btnLayout':'btnSyncScroll').click();
      if(k==='linked')toast(core.linked?'Scrolling together':'Scrolling independently');
      return;
    }
    if(k==='openFirst'||k==='openSecond'){
      change('split',k==='openFirst'?ref:reply());return $('btnOpen').click();
    }
    if(k==='settings')return $('btnOptions').click();
    if(k==='zen'){zen=!zen;refreshAccess();if(zen)toast('Tap the bottom handle to restore controls');return}
    if(k==='pad'){if(mode==='thread')change('edge',reply());pad=!pad;refreshAccess();focus(core.active);return}
    if(k==='respond'){$('replyMode').value=mode;modal('composer');return}
    if(k==='styled'){if(mode==='thread')change('edge',reply());return reading()}
    if(k==='export')return window.editorLibrary.exportFile();
    if(k==='create'){if(mode==='thread')change('edge');$('btnNotebook').click();$('createNote').click();return}
    if(k==='btnNew'&&mode==='thread')change('edge');
    if(k.startsWith('btn'))$(k).click();
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-do]');if(b)doAction(b.dataset.do,b);
  });
  $('restoreMenu').onclick=()=>doAction(zen?'zen':'menu');
  $('showFloat').addEventListener('change',()=>queueMicrotask(refreshAccess));
  window.addEventListener('dueldoc-menu',showMenu);
  window.addEventListener('dueldoc-sync-paused',()=>toast('Sync paused · Reconnect in Notebook'));
  document.addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]'))return;
    if(e.key==='Escape'&&!$('peekLayer').hidden){closePeek();return}
    if(e.key==='Escape'&&zen){doAction('zen');return}
    if(e.key==='Escape'){showMenu();return}
    if(!(e.metaKey||e.ctrlKey)||e.altKey)return;
    const k={k:'btnNotebook',s:'btnSave',o:'btnOpen'}[e.key.toLowerCase()];
    if(k){e.preventDefault();doAction(k)}
  });
  document.addEventListener('pointerdown',e=>{
    if(e.target.closest('#divider,.strip,#dock,#restoreMenu'))e.preventDefault();
  });
  for(const d of document.querySelectorAll('dialog.replace-dialog')){
    let outer=false;
    const outside=e=>{const r=d.getBoundingClientRect();return e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom};
    d.addEventListener('pointerdown',e=>{outer=e.target===d&&outside(e)});
    d.addEventListener('click',e=>{if(e.target===d&&outer&&outside(e))d.close('cancel')});
  }
  theme();
  if(mode==='thread')core.configure(reply(),reply(),false);
  return {draw,opened,replaced,activeChanged,changed,setScheme};
}
