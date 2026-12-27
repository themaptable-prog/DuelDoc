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
  let mode=valid(saved.mode,['edge','work','split','thread'],core.split?'split':'edge');
  let ref=valid(saved.ref,[1,2],core.split?core.first:3-core.active);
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
    try{localStorage.setItem(store,JSON.stringify({mode,ref,flipped,protectedRef,ratio,scheme,palette,typeface}))}catch{}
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
    const split=mode==='split',inThread=mode==='thread',work=mode==='work';
    const floating=$('showFloat').checked&&!split&&!inThread&&!zen;
    dock.hidden=!floating;action('peek',dock).hidden=work;
    $('restoreMenu').hidden=!zen&&(floating||split||inThread||work);
    $('restoreMenu').setAttribute('aria-label',zen?'Restore controls':'Menu');
    document.body.classList.toggle('zen',zen);
    document.body.classList.toggle('show-pad',pad&&!zen&&!inThread);
    document.body.classList.toggle('work-dual',work&&core.split);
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
    activeChanged();save();
  }
  function setRatio(v){
    ratio=Math.round(Math.min(85,Math.max(15,v)));
    $('workspace').style.setProperty('--share',String(ratio/100));
    $('grip').setAttribute('aria-valuenow',ratio);
  }
  function activeChanged(){
    $('btnIndent').disabled=$('btnOutdent').disabled=active().readOnly;
    for(const id of [1,2])$('paneBadge'+id).textContent=editors[id].readOnly?'Protected':id===core.active?'Active':'';
  }
  function change(next,id=core.active){
    if(core.busy)return;
    closePeek();zen=false;pad=false;
    const from=mode;
    if(from==='edge'&&['thread','split'].includes(next)&&!text(ref)&&text(reply())){ref=reply();id=reply()}
    if(next==='edge'&&from==='work'&&core.split)ref=core.first;
    mode=next;
    if(next==='thread'){id=reply();protectedRef=true}
    const dual=mode==='split'||(mode==='work'&&core.split);
    core.configure(id,dual?ref:id,dual);
    if(mode==='thread')drawThread();
    save();
  }
  function opened(id,beside){
    if(beside&&mode!=='work'){mode='split';ref=core.first;protectedRef=false}
    if(mode==='thread')mode='edge';
    zen=false;
  }
  function replaced(id){
    if(id===ref&&mode!=='thread')protectedRef=false;
    threadData=null;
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
    $('modeHint').textContent={
      edge:'Hold the eye to peek. Tap to compare. Drag the menu to move it.',
      split:'Drag the centre to resize or tap for the reply. Arrows swap positions. The chain links scrolling.',
      thread:'Reply under each paragraph. Copy reply leaves out the original.',
      work:'Use the notebook, file controls and cursor tools together.'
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
    $('peekLayer').hidden=false;dock.classList.add('peeking');
    $('peekText').scrollTop=editors[other].scrollTop;
    action('peek',$('peekLayer')).querySelector('span').textContent='Back';
  }
  function closePeek(){
    if(!$('peekLayer').hidden)editors[3-core.active].scrollTop=$('peekText').scrollTop;
    $('peekLayer').hidden=true;dock.classList.remove('peeking');$('peekText').textContent='';
  }
  const eye=action('peek',dock);
  let holdTimer,held=false;
  eye.onpointerdown=e=>{
    e.preventDefault();held=false;eye.setPointerCapture(e.pointerId);
    holdTimer=setTimeout(()=>{held=true;peek()},260);
  };
  eye.onpointercancel=eye.onpointerup=()=>{clearTimeout(holdTimer);if(held)closePeek()};
  eye.oncontextmenu=e=>e.preventDefault();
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
      if(!moved&&f.type==='pointerup')change('edge',reply());
    };
  };
  grip.onkeydown=e=>{
    if(e.key==='Enter'||e.key===' ')change('edge',reply());
    if(e.key.startsWith('Arrow')){e.preventDefault();setRatio(ratio+(['ArrowDown','ArrowRight'].includes(e.key)?5:-5));core.alignScroll(core.active);save()}
  };
  // Keep the actual reply in the normal editor. Empty sections never become sent text.
  let threadData=null,writingThread=false;
  const pieces=t=>t.split(/\n(?:[ \t]*\n)*/).filter(x=>x.trim());
  function fit(t){t.style.height='1px';t.style.height=(t.scrollHeight+2)+'px'}
  function fitAll(){if(mode==='thread')for(const t of rows.querySelectorAll('textarea'))fit(t)}
  function drawThread(){
    if(threadData&&threadData.source===text(ref)&&threadData.reply===text(reply())&&threadData.id===reply())return fitAll();
    const quotes=pieces(text(ref)),values=text(reply()).split('\n\n');
    if(quotes.length>500||values.length>500){change('split');toast('More than 500 paragraphs. Using Split for this document.');return}
    const state=threadData={source:text(ref),reply:text(reply()),id:reply(),values};
    const y=rows.scrollTop;rows.replaceChildren();
    for(let i=0;i<Math.max(1,quotes.length,values.length);i++){
      const group=document.createElement('section');
      if(quotes[i]){
        const quote=document.createElement('button');quote.className='excerpt';quote.textContent=quotes[i];quote.setAttribute('aria-expanded','true');
        quote.onclick=()=>quote.setAttribute('aria-expanded',String(!quote.classList.toggle('short')));
        group.append(quote);
      }
      const t=document.createElement('textarea');t.rows=1;t.value=values[i]||'';t.placeholder='Write a reply…';
      t.setAttribute('aria-label','Reply section '+(i+1));t.autocapitalize='sentences';
      t.oninput=()=>{
        if(state!==threadData)return;
        values[i]=t.value;state.reply=values.join('\n\n');
        const id=state.id;writingThread=true;
        try{histories[id].beginCommand();editors[id].value=state.reply;histories[id].finishCommand()}finally{writingThread=false}
        const top=rows.scrollTop;fit(t);rows.scrollTop=top;
      };
      group.append(t);rows.append(group);
    }
    fitAll();rows.scrollTop=y;
  }
  function changed(id,restored){
    if(mode==='thread'&&!writingThread)drawThread();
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
      protectedRef=true;quiet=false;rows.classList.remove('quiet');threadData=null;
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
    if(k==='peek'){if(held&&button===eye){held=false;return}held=false;return peek()}
    if(core.busy)return;
    if(['edge','work','split','thread'].includes(k))return change(k);
    if(k==='solo')return change('edge');
    if(k==='switch'){change('edge',3-core.active);return}
    if(k==='copyReply'||k==='copy'){
      if(mode==='thread'&&threadData)return copy(threadData.values.filter(v=>v?.trim()).join('\n\n'));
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
    if(k==='equal'){
      setRatio(50);
      if(mode!=='split')change('split');
      core.alignScroll(core.active);save();return;
    }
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
    if(k==='respond'){$('replyMode').value=mode==='work'?'split':mode;modal('composer');return}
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
