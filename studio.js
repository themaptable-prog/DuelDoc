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
    renderLinks();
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
    current=null;reconnectId=null;cut=null;
    draw();
  }
  function showMenu(){
    closePeek();if(core.busy)return;
    $('docName').value=name(core.active);
    const value=text(core.active);
    $('stats').textContent=(value.match(/\S+/g)||[]).length+' words · '+value.length+' characters'+(active().readOnly?' · Protected':'');
    $('saveState').textContent=documents[core.active].writeError||(
      documents[core.active].library?'Device note · Manage syncing in Notebook':'Local draft · Use Notebook to keep a device note');
    const index=all().findIndex(m=>m.id===current);
    $('movePassage').hidden=index<0||all().length<2||protectedRef;
    action('earlier',menu).disabled=index<1;
    action('later',menu).disabled=index<0||index===all().length-1;
    $('modeHint').textContent={
      edge:'Tap the edge tab to peek or pull it inward for Split.',
      split:all().length?'Tap a passage to reply, drag its dots to move it or tap the chain beside an answer to unlink.':'Select text and choose Link reply. Drag the grip to resize or tap it for equal sizes.',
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
    $('peekLayer').hidden=false;dock.classList.add('peeking');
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
  // Split and Thread present the same plain reply document as editable sections.
  // Only the normal editor buffers ever reach the history and storage layers.
  const B=ReplyBlocks,links=id=>documents[id].links;
  const marks=id=>B.live(links(id)),answers=id=>B.replies(links(id));
  const section=(id,m)=>text(id).slice(m.start,m.end);
  const all=()=>marks(ref),src=()=>links(ref),dest=()=>links(reply()),body=()=>text(reply());
  const item=key=>all().find(m=>m.id===key);
  const element=(tag,label='')=>{const e=document.createElement(tag);e.textContent=label;return e};
  let current=null,writing=false,cut=null,lastArea=null,reconnectId=null;
  const layers={},handles={},sheets={};
  const container=()=>mode==='thread'?rows:sheets[reply()];
  const visibleSheet=id=>id===reply()&&all().length>0&&mode!=='thread'&&!pad;
  const scroller=id=>visibleSheet(id)?sheets[id]:editors[id];
  const fields=()=>Array.from(container().querySelectorAll('textarea'));
  const getField=id=>fields().find(t=>t.dataset.block===id);
  const linkIcon=()=>{
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),use=document.createElementNS(svg.namespaceURI,'use');
    svg.classList.add('ico');svg.setAttribute('aria-hidden','true');use.setAttribute('href','#i-link-2');svg.append(use);return svg;
  };
  function commit(id,meta,body=text(id),group){
    const h=histories[id];h.beginCommand();
    documents[id].nextLinks=meta;
    if(body!==text(id))editors[id].value=body;
    h.finishCommand(group);
    delete documents[id].nextLinks;
  }
  // A move or unlink can modify two notes. Undo both halves as one command.
  function apply(sourceNote,replyNote){
    const changed=(v,id)=>v&&(v.body!==text(id)||JSON.stringify(v.links)!==JSON.stringify(links(id)));
    const a=changed(sourceNote,ref),b=changed(replyNote,reply());
    const group=a&&b?[histories[ref],histories[reply()]]:null;
    writing=true;
    try{
      if(a)commit(ref,sourceNote.links,sourceNote.body,group);
      if(b)commit(reply(),replyNote.links,replyNote.body,group);
    }finally{writing=false}
    renderLinks();core.setActivePane(core.active);
  }
  window.addEventListener('dueldoc-undo-order',()=>toast('Undo the newer edit in the other note first.'));
  function source(id){
    if(ref===id)return;
    ref=id;protectedRef=false;
    if(mode==='split'){flipped=!flipped;core.configure(id,id,true)}
    else{flipped=false;core.renderView()}
  }
  function setCurrent(key){
    current=key;
    for(const root of [layers[ref],handles[ref],container()]){
      for(const tag of root.querySelectorAll('[data-pair]'))tag.classList.toggle('chosen',tag.dataset.pair===key);
    }
  }
  function bring(area,t){
    const r=t.getBoundingClientRect(),box=area.getBoundingClientRect();
    if(r.top<box.top+6||r.bottom>box.bottom-6)area.scrollTop+=r.top-box.top-18;
  }
  function reveal(m){
    const n=all().indexOf(m),layer=layers[ref],t=editors[ref];
    if(n<0||!t.clientWidth||!layer.children[n])return;
    bring(t,layer.children[n]);align(ref);
  }
  function respond(m){
    if(!m||core.busy)return;
    if(mode==='edge'||pad)change('split',reply());
    setCurrent(m.id);
    const t=getField(m.id);if(!t)return;
    core.setActivePane(reply());t.focus({preventScroll:true});
    t.setSelectionRange(t.value.length,t.value.length);
    bring(container(),t);showSelection();
  }
  function nextReply(){
    const list=all(),n=list.findIndex(m=>m.id===current)+1;
    const m=list.slice(n).concat(list.slice(0,n)).find(m=>!getField(m.id)?.value.trim());
    if(m)respond(m);else toast(list.length?'All passages answered':'Select text in a note and choose Link reply');
  }
  function linkSelection(){
    if(core.busy)return;
    const field=lastArea?.isConnected&&container().contains(lastArea)&&core.active===reply()?lastArea:active();
    let a=field.selectionStart,b=field.selectionEnd;
    while(a<b&&/\s/.test(field.value[a]))a++;
    while(b>a&&/\s/.test(field.value[b-1]))b--;
    if(a===b)return toast('Highlight text first, then choose Link reply');
    try{
      if(field!==active()){
        if(!item(current))return toast('Tap a marked passage to choose its reply first');
        const next=B.assign(src(),dest(),body(),current,field.dataset.block||null,a,b);
        apply(null,next);reveal(item(current));respond(item(current));return;
      }
      if(mode==='thread'||visibleSheet(core.active))return toast('Select text inside a reply section first');
      const id=core.active;
      const overlap=marks(id).filter(m=>m.start<b&&m.end>a);
      if(overlap.length>1)return toast('Select one passage at a time');
      const key=reconnectId||overlap[0]?.id||crypto.randomUUID();
      const meta=B.mark(links(id),{id:key,start:a,end:b,kind:'Reply'});
      source(id);current=key;reconnectId=null;field.setSelectionRange(b,b);
      apply({body:text(ref),links:meta},null);
      respond(item(key));
    }catch(e){toast(e.message)}
  }
  function unlink(m){
    if(core.busy)return;
    const next=B.unpair(src(),dest(),body(),m.id);
    const left={body:text(ref),links:B.detach(src(),m.id)};
    current=null;reconnectId=null;
    apply(left,next);core.setActivePane(reply());
    toast('Unlinked · Reply kept as free text');
  }
  function movePair(m,to){
    if(!m||core.busy)return;
    if(protectedRef)return toast('Unlock the reference to move a passage');
    const left=B.move(src(),text(ref),m.id,to);
    if(left.links===src())return;
    const right=B.join(left.links,B.split(src(),dest(),body()));
    current=m.id;apply(left,right);reveal(item(m.id));
    const t=getField(m.id);if(t)bring(container(),t);
  }
  function setupDrag(h,id,m){
    h.onclick=e=>{if(!e.detail){source(id);respond(m)}};
    h.onkeydown=e=>{
      if(!['ArrowDown','ArrowUp'].includes(e.key))return;
      e.preventDefault();source(id);
      movePair(m,all().indexOf(m)+(e.key==='ArrowDown'?1:-1));
      handles[id].children[all().findIndex(x=>x.id===m.id)]?.focus();
    };
    h.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0||core.busy)return;
      e.preventDefault();h.setPointerCapture(e.pointerId);
      const list=marks(id),pos=list.indexOf(m),t=editors[id];
      let moved=false,target=pos;
      const drop=$('dropLine'),ghost=$('dragLabel');
      ghost.textContent=section(id,m).slice(0,80);
      h.onpointermove=f=>{
        if(!moved&&Math.hypot(f.clientX-e.clientX,f.clientY-e.clientY)<6)return;
        moved=true;
        const box=t.getBoundingClientRect();
        if(f.clientY<box.top+26)t.scrollTop-=10;
        if(f.clientY>box.bottom-26)t.scrollTop+=10;
        align(id);
        const rects=Array.from(layers[id].children,x=>x.getBoundingClientRect());
        target=rects.filter((r,i)=>i!==pos&&f.clientY>r.top+r.height/2).length;
        const r=rects[target];if(!r)return;
        ghost.hidden=false;
        ghost.style.left=Math.max(6,Math.min(innerWidth-ghost.offsetWidth-8,f.clientX+10))+'px';
        ghost.style.top=Math.min(innerHeight-48,Math.max(0,f.clientY+15))+'px';
        drop.hidden=target===pos;drop.style.left=box.left+20+'px';drop.style.width=Math.max(0,box.width-38)+'px';
        drop.style.top=Math.max(box.top,Math.min(box.bottom,(target<pos?r.top-4:r.bottom+4)))+'px';
      };
      h.onpointerup=h.onpointercancel=h.onlostpointercapture=f=>{
        h.onpointerup=h.onpointercancel=h.onpointermove=h.onlostpointercapture=null;
        drop.hidden=ghost.hidden=true;ghost.textContent='';
        if(f.type!=='pointerup'||!marks(id).includes(m))return;
        source(id);if(!moved)respond(m);else movePair(m,target);
      };
    };
  }
  function align(id){
    const t=editors[id],layer=layers[id];
    if(layer.hidden||!t.clientWidth)return;
    const css=getComputedStyle(t);
    for(const prop of ['padding','font','letterSpacing','whiteSpace','overflowWrap','tabSize','lineHeight','textAlign','wordSpacing','direction'])
      layer.style[prop]=css[prop];
    layer.style.width=t.clientWidth+'px';layer.style.height=t.clientHeight+'px';
    layer.scrollTop=t.scrollTop;layer.scrollLeft=t.scrollLeft;
    const box=t.getBoundingClientRect();let last=-45;
    for(const [i,span] of Array.from(layer.children).entries()){
      const h=handles[id].children[i],r=span.getClientRects()[0];if(!h||!r)continue;
      const top=r.top-box.top+r.height/2-16;
      h.style.top=top+'px';h.hidden=top<last+23;if(!h.hidden)last=top;
    }
  }
  function paint(id){
    const t=editors[id],layer=layers[id],rail=handles[id],value=text(id),list=marks(id);
    layer.replaceChildren();rail.replaceChildren();
    const show=list.length>0&&!visibleSheet(id);
    t.classList.toggle('markedNote',show);
    rail.hidden=layer.hidden=!show;
    if(!show)return;
    let p=0;
    for(const m of list){
      const span=element('span',section(id,m));span.dataset.pair=m.id;
      if(m.changed)span.className='review';
      layer.append(value.slice(p,m.start),span);p=m.end;
      const h=element('button');h.type='button';h.className='passageGrip';h.dataset.pair=m.id;
      h.title='Drag to reorder · Tap to reply';
      h.setAttribute('aria-label','Move or reply to '+section(id,m).slice(0,65));setupDrag(h,id,m);rail.append(h);
    }
    layer.append(value.slice(p)+'\u200b');align(id);
  }
  function fit(t){
    t.style.height='1px';t.style.height=(t.scrollHeight+2)+'px';
  }
  function fitAll(){
    if(mode!=='thread')for(const id of [1,2])align(id);
    if(mode!=='thread'&&!visibleSheet(reply()))return;
    const area=container(),top=area.scrollTop;
    for(const t of fields())fit(t);
    area.scrollTop=top;
  }
  function writeField(t,m){
    const id=reply(),box=container(),top=box.scrollTop;
    writing=true;
    try{
      const next=m?B.answer(src(),dest(),body(),m.id,t.value):B.freeText(src(),dest(),body(),t.value,t.beforeRange);
      if(m)setCurrent(m.id);
      commit(id,next.links,next.body);
    }catch(e){
      const parts=B.split(src(),dest(),body());
      t.value=m?parts.values.get(m.id)||'':parts.free;toast(e.message);
    }finally{writing=false}
    fit(t);box.scrollTop=top;
    if(t.selectionEnd===t.value.length){
      const offset=t.getBoundingClientRect().bottom-box.getBoundingClientRect().bottom;
      if(offset>0)box.scrollTop+=offset+6;
    }
  }
  function fieldFor(m,value){
    const t=element('textarea');t.rows=1;t.value=value||'';t.autocapitalize='sentences';
    t.wrap=core.wrap?'soft':'off';
    if(m)t.dataset.block=m.id;
    t.placeholder=m?'Write a reply…':'Free text…';
    t.setAttribute('aria-label',m?'Reply to '+section(ref,m).slice(0,75):'Free text');
    t.onfocus=()=>{lastArea=t;core.setActivePane(reply())};
    t.onselect=()=>{lastArea=t;showSelection()};
    t.onselectionchange=showSelection;
    t.onclick=()=>{
      if(m&&t.selectionStart===t.selectionEnd){setCurrent(m.id);reveal(m)}
    };
    t.onbeforeinput=e=>{
      if(e.cancelable&&/^history(Undo|Redo)$/.test(e.inputType)){
        e.preventDefault();histories[reply()].travel(e.inputType==='historyRedo');return;
      }
      t.beforeRange=[t.selectionStart,t.selectionEnd,t.selectionDirection,e.inputType];
    };
    t.oninput=()=>writeField(t,m);
    return t;
  }
  function renderLinks(){
    if(writing)return;
    const old=lastArea,focused=old&&document.activeElement===old;
    const anchor=focused?[old.dataset.block,old.selectionStart,old.selectionEnd]:null;
    lastArea=null;
    const areas=[rows,sheets[1],sheets[2]],box=container(),scroll=box.scrollTop;
    for(const id of [1,2]){
      const show=visibleSheet(id);
      sheets[id].hidden=!show;editors[id].hidden=show;
      paint(id);
    }
    for(const root of areas)root.replaceChildren();
    const list=all();
    if(!item(current))current=list[0]?.id||null;
    if(mode!=='thread'&&!visibleSheet(reply())){setCurrent(current);return}
    if(!list.length){
      const help=element('button','Select a passage in Split and choose Link reply');
      help.onclick=()=>change('split',ref);box.append(help);
    }
    const parts=B.split(src(),dest(),body());
    for(const m of list){
      const group=element('section');group.className='replyPart';group.dataset.pair=m.id;
      if(mode==='thread'){
        const quote=element('button',section(ref,m));quote.className='excerpt';quote.setAttribute('aria-expanded','true');
        quote.onclick=()=>quote.setAttribute('aria-expanded',String(!quote.classList.toggle('short')));
        group.append(quote);
      }
      const link=element('button');link.className='breakLink';link.title='Unlink and keep text';
      link.setAttribute('aria-label','Unlink reply to '+section(ref,m).slice(0,60));link.append(linkIcon());
      link.onclick=()=>unlink(m);
      group.append(link,fieldFor(m,parts.values.get(m.id)));box.append(group);
    }
    const free=element('section');free.className='freePart';free.append(fieldFor(null,parts.free));box.append(free);
    if(mode==='thread')for(const missing of B.marks(src()).filter(m=>m.missing)){
      const pending=answers(reply()).find(r=>r.id===missing.id&&!r.missing);
      const group=element('section'),relink=element('button','Relink'),remove=element('button','Detach');
      relink.onclick=()=>{change('split',ref);reconnectId=missing.id;toast('Select a replacement passage and choose Link reply')};
      remove.onclick=()=>apply({body:text(ref),links:B.detach(src(),missing.id)},{body:body(),links:B.detach(dest(),missing.id)});
      group.append(element('p',pending?'Source removed · '+section(reply(),pending).slice(0,80):'Passage removed'),relink,remove);box.append(group);
    }
    setCurrent(current);fitAll();box.scrollTop=scroll;
    if(anchor){
      const t=fields().find(f=>f.dataset.block===anchor[0]);
      if(t){t.focus({preventScroll:true});t.setSelectionRange(anchor[1],anchor[2])}
    }
  }
  function showSelection(){
    const t=lastArea?.isConnected&&core.active===reply()?lastArea:active();
    const has=!t.hidden&&t.selectionStart!==t.selectionEnd;
    $('linkPassage').classList.toggle('hasSelection',has);
  }
  for(const id of [1,2]){
    const t=editors[id],layer=layers[id]=element('div'),rail=handles[id]=element('div'),sheet=sheets[id]=element('div');
    sheet.className='replySheet';sheet.hidden=true;rail.className='passageHandles';
    layer.className='markLayer';layer.hidden=true;layer.setAttribute('aria-hidden','true');t.after(layer,rail,sheet);
    new ResizeObserver(()=>align(id)).observe(t);
    new ResizeObserver(()=>{if(!sheet.hidden)fitAll()}).observe(sheet);
    t.addEventListener('scroll',()=>align(id));
    t.addEventListener('focus',()=>lastArea=null);
    t.addEventListener('click',e=>{
      if(t.selectionStart!==t.selectionEnd||core.busy)return;
      const index=Array.from(layer.children).findIndex(span=>Array.from(span.getClientRects()).some(r=>
        e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom));
      if(index<0)return;
      const m=marks(id)[index];source(id);respond(m);
    });
    t.addEventListener('cut',()=>{
      const m=marks(id).find(m=>m.start===t.selectionStart&&m.end===t.selectionEnd);
      cut=m?{doc:documents[id],m,value:section(id,m)}:null;
    });
    t.addEventListener('beforeinput',e=>{
      if(!e.cancelable||e.inputType!=='insertFromPaste'||cut?.doc!==documents[id]||e.data!==cut.value||
        t.selectionStart!==t.selectionEnd||!B.marks(links(id)).some(m=>m.id===cut.m.id&&m.missing))return;
      const a=t.selectionStart,b=a+cut.value.length,value=text(id).slice(0,a)+cut.value+text(id).slice(a);
      try{
        const meta=B.mark(B.rebase(links(id),text(id),value,[a,a]),{...cut.m,start:a,end:b});
        const right=B.join(meta,B.split(meta,links(3-id),text(3-id)));
        e.preventDefault();source(id);current=cut.m.id;apply({body:value,links:meta},right);t.setSelectionRange(b,b);cut=null;
      }catch{ /* Ordinary paste remains available when ranges overlap. */ }
    });
  }
  document.addEventListener('selectionchange',showSelection);
  window.addEventListener('resize',fitAll);
  window.visualViewport?.addEventListener('resize',fitAll);
  function changed(id,restored){
    if(writing)return;
    if(!restored&&id===ref&&mode!=='thread'&&visibleSheet(reply())&&!sheets[reply()].hidden){
      const inputs=Array.from(sheets[reply()].querySelectorAll('textarea[data-block]')),list=all();
      if(inputs.length===list.length&&inputs.every((t,i)=>t.dataset.block===list[i].id)){
        paint(id);setCurrent(current);showSelection();return;
      }
    }
    renderLinks();
    if(restored)core.setActivePane(id);
  }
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
    if(active().hidden){pad=true;refreshAccess();renderLinks()}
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
    if(k==='mark')return linkSelection();
    if(k==='earlier'||k==='later')return movePair(item(current),all().indexOf(item(current))+(k==='earlier'?-1:1));
    if(k==='next')return nextReply();
    if(core.busy)return;
    if(['edge','split','thread'].includes(k))return change(k);
    if(k==='solo')return change('edge');
    if(k==='switch'){change('edge',3-core.active);return}
    if(k==='copyReply'||k==='copy'){
      if(k==='copyReply'&&all().length){
        if(mode==='thread')return copy(B.copy(src(),dest(),body()));
        return copy(B.join(src(),B.split(src(),dest(),body())).body);
      }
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
    if(k==='pad'){if(mode==='thread')change('edge',reply());pad=!pad;refreshAccess();renderLinks();if(!active().hidden)focus(core.active);return}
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
    if(e.key==='Enter'){e.preventDefault();linkSelection();return}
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
  return {draw,opened,replaced,activeChanged,changed,setScheme,scroller};
}
