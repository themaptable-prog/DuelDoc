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
  let mode=core.split?'split':'edge';
  let ref=valid(saved.ref,[1,2],core.first);
  let flipped=saved.flipped===true;
  if(saved.mode==='edge'&&saved.edgeSide&&!core.split){
    if(!saved.protectedRef&&!documents[ref].links?.marks?.length)ref=core.active;
    const preferred=saved.edgeSide==='left'?3-core.active:core.active;
    flipped=preferred!==ref;
  }
  const normal=v=>Number.isFinite(v)&&v>0&&v<100?v:50;
  const ratios=[normal(saved.ratios?.[0]??saved.ratio),normal(saved.ratios?.[1]??saved.ratio)];
  let enabled=saved.enabled??(saved.mode==='thread'||!!documents[ref].links?.marks?.length);
  let protectedRef=saved.protectedRef??enabled,followLinks=!!saved.followLinks;
  let dismissed=saved.dismissed||{};
  let scheme=valid(saved.scheme,['dark','light','auto'],core.dark?'dark':'light');
  let palette=valid(saved.palette,['iris','mint','ember','slate'],'iris');
  let typeface=valid(saved.typeface,['mono','serif','sans'],'sans');
  let zen=false,pad=false,toastTimer,waiting=false;
  const reply=()=>3-ref;
  const name=id=>documents[id].name;
  const active=()=>editors[core.active];
  const text=id=>editors[id].value;
  const modal=id=>{if(!$(id).open)$(id).showModal()};
  const dock=$('dock'), menu=$('actions');
  const focus=id=>editors[id].focus({preventScroll:true});
  const toast=msg=>{
    $('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>$('toast').hidden=true,2900);
  };
  function save(){
    try{localStorage.setItem(store,JSON.stringify({ref,flipped,protectedRef,ratios,enabled,followLinks,dismissed,scheme,palette,typeface}))}catch{}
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
  const first=()=>flipped?reply():ref;
  const sideIndex=()=>core.side?0:1;
  function configure(split,id=core.active,ratio){
    if(Number.isFinite(ratio))ratios[sideIndex()]=ratio;
    mode=split?'split':'edge';zen=false;
    core.configure(id,split?ref:id,split);
    core.alignScroll(id);save();
  }
  function setRatio(v){
    ratios[sideIndex()]=Math.min(99,Math.max(1,v));
    rail.layout();core.alignScroll(core.active);save();
  }
  function refreshAccess(){
    dock.hidden=!$('showFloat').checked||core.split||zen;
    $('edgeTab').hidden=core.split||zen;
    $('restoreMenu').hidden=!zen&&(!dock.hidden||core.split);
    $('restoreMenu').setAttribute('aria-label',zen?'Restore controls':'Menu');
    document.body.classList.toggle('zen',zen);
    document.body.classList.toggle('show-pad',pad&&!zen);
    document.body.classList.toggle('replyOn',enabled);
    $('divider').hidden=!core.split;
    $('edgeSide').hidden=core.split;
    $('edgeSide').querySelector('span').textContent=core.side?'Move tab to other side':'Move tab to other end';
    for(const k of ['next','syncPoints'])action(k,menu).hidden=!enabled;
    for(const id of [1,2]){
      const banner=core.panes[id].querySelector('.replyBanner');
      banner.hidden=!enabled||zen||dismissed[id];
      banner.querySelector('span').textContent=id===ref?
        (protectedRef?'Read only · ':'Message · ')+'Select text, then Link reply':
        'Select a reply or type in its box';
    }
    for(const [k,on] of [['replies',enabled],['syncPoints',followLinks],['lock',protectedRef]]){
      for(const b of document.querySelectorAll('[data-do="'+k+'"]'))b.setAttribute('aria-pressed',String(on));
    }
    rail.layout();showSelection();
    window.dispatchEvent(new Event('dueldoc-layout'));
  }
  function splitControls(){
    const order=first();
    core.panes[order].style.order='0';core.panes[3-order].style.order='2';
    const layout=core.side?'Stack notes':'Side by side';
    for(const [k,title,icon] of [
      ['orientation',layout,core.side?'rows-2':'columns-2'],
      ['linked',core.linked?'Scroll separately':'Scroll together',core.linked?'link-2':'unlink'],
      ['flip',core.side?'Swap sides':'Swap positions','arrow-left-right'],
      ['lock',protectedRef?'Unlock reference':'Lock reference',protectedRef?'lock':'lock-open']
    ]){
      for(const b of document.querySelectorAll('[data-do="'+k+'"]')){
        const label=b.querySelector('span');if(label)label.textContent=title;
        b.title=title;b.setAttribute('aria-label',title);
        if(k==='linked')b.setAttribute('aria-pressed',String(core.linked));
        b.querySelector('use').setAttribute('href','#i-'+icon);
      }
    }
  }
  const shopping=window.shopUI=mountShopping(core,toast);
  function draw(){
    if(shopping.has(1)||shopping.has(2)){enabled=protectedRef=false;pad=false}
    mode=core.split?'split':'edge';
    document.body.dataset.view=mode;
    document.body.classList.toggle('side',core.side);
    for(const id of [1,2])editors[id].readOnly=shopping.has(id)||documents[id].role==='view'||id===ref&&protectedRef;
    splitControls();refreshAccess();theme();renderLinks();activeChanged();save();
    requestAnimationFrame(restoreRanges);
  }
  function activeChanged(){
    window.docDesk?.update();
    shopping.render();
    rail.layout();showSelection();
    $('btnIndent').disabled=$('btnOutdent').disabled=active().readOnly;
    for(const id of [1,2])$('paneBadge'+id).textContent=editors[id].readOnly?'Protected':id===core.active?'Active':'';
  }
  function change(next,id=core.active){
    if(core.busy)return;
    pad=false;
    configure(next==='split',id);
  }
  function fresh(id){
    enabled=protectedRef=false;ref=id;flipped=false;pad=false;dismissed={};configure(false,id);
  }
  function opened(id,beside){
    if(beside){
      const primary=3-id;
      ref=marks(id).length&&!marks(primary).length?id:primary;
      flipped=primary!==ref;protectedRef=false;
      if(marks(ref).some(m=>answers(3-ref).some(a=>a.id===m.id))){
        enabled=true;protectedRef=true;
      }
    }
    zen=false;
  }
  function replaced(id,refreshing){
    if(refreshing){
      forget(id);draw();return;
    }
    if(id===ref)protectedRef=false;
    current=null;reconnectId=null;cut=null;forget(id);
    if(all().some(m=>answers(reply()).some(a=>a.id===m.id))){
      enabled=true;protectedRef=true;
    }
    draw();
  }
  function toggleReplies(){
    if(shopping.has(1)||shopping.has(2))return toast('Replies need two text documents');
    if(enabled){
      enabled=false;protectedRef=false;followLinks=false;reconnectId=null;
      core.renderView();core.setActivePane(core.active);return;
    }
    const choose=marks(ref).length?ref:marks(reply()).length?reply():!text(ref)&&text(reply())?reply():ref;
    if(choose!==ref){ref=choose;flipped=!flipped}
    enabled=true;protectedRef=true;dismissed={};pad=false;
    configure(true,core.active);
  }
  function showMenu(){
    if(menu.open){menu.close();return}
    if(core.busy)return;
    rememberActive();
    $('docName').value=name(core.active);$('docName').readOnly=['shopper','view'].includes(documents[core.active].role)||shopping.locked();
    const value=text(core.active);
    $('stats').textContent=(value.match(/\S+/g)||[]).length+' words · '+value.length+' characters'+(active().readOnly?' · Read only':'');
    $('saveState').textContent=documents[core.active].writeError||(
      documents[core.active].library?'Device note · Manage sync in Notebook':'Local draft · Keep a copy in Notebook');
    const index=all().findIndex(m=>m.id===current);
    $('movePassage').hidden=!enabled||index<0||all().length<2||protectedRef;
    action('earlier',menu).disabled=index<1;
    action('later',menu).disabled=index<0||index===all().length-1;
    $('modeHint').textContent=enabled?'Select one or both passages and choose Link reply. Tap a chain to unlink.':
      core.split?'Tap the grip for equal sizes. Drag to either edge for one document.':'Tap or pull the edge tab to reveal the other document.';
    for(const id of ['btnUndo','btnRedo'])action(id,menu).disabled=$(id).disabled;
    action('switch',menu).querySelector('span').textContent='Switch to '+name(3-core.active);
    action('pad',menu).setAttribute('aria-pressed',String(pad));
    action('settings',menu).classList.toggle('updated',$('btnOptions').classList.contains('update-ready'));
    selectionTools();shopping.menu();window.docDesk?.update();menu.show();rail.position();menu.querySelector('.menucontent').scrollTop=0;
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
  // Reply tools present the same plain reply document as editable sections.
  // Only the normal editor buffers ever reach the history and storage layers.
  const B=ReplyBlocks,links=id=>documents[id].links;
  const marks=id=>B.live(links(id)),answers=id=>B.replies(links(id));
  const section=(id,m)=>text(id).slice(m.start,m.end);
  const all=()=>marks(ref),src=()=>links(ref),dest=()=>links(reply()),body=()=>text(reply());
  const item=key=>all().find(m=>m.id===key);
  const element=(tag,label='')=>{const e=document.createElement(tag);e.textContent=label;return e};
  let current=null,writing=false,cut=null,lastArea=null,reconnectId=null;
  const layers={},handles={},sheets={};
  const container=()=>sheets[reply()];
  const visibleSheet=id=>id===reply()&&enabled&&(all().length>0||B.marks(src()).some(m=>m.missing))&&!pad;
  const scroller=id=>shopping.scroller(id)||(visibleSheet(id)?sheets[id]:editors[id]);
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
    if(a&&documents[ref].role==='view'||b&&documents[reply()].role==='view')return toast('View only · Make a private copy to edit links');
    const group=a&&b?[histories[ref],histories[reply()]]:null;
    writing=true;
    try{
      if(a)commit(ref,sourceNote.links,sourceNote.body,group);
      if(b)commit(reply(),replyNote.links,replyNote.body,group);
    }finally{writing=false}
    renderLinks();core.setActivePane(core.active);restoreRanges();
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
  // Retain separate ranges even though only one textarea can own native selection.
  const selected={},mirrors=new WeakMap(),caret={};
  function target(id,key){
    if(!visibleSheet(id))return editors[id];
    return getField(key)||fields().find(t=>!t.dataset.block);
  }
  function validRange(id){
    const r=selected[id];if(!r)return null;
    const t=target(id,r.key);
    return t&&t.value.slice(r.a,r.b)===r.value?{...r,t}:null;
  }
  function forget(id){
    const old=selected[id];
    if(old?.node)mirrors.get(old.node)?.remove();
    delete selected[id];delete caret[id];
  }
  function paintRange(id){
    const r=validRange(id);if(!r)return;
    const {t}=r;
    if(selected[id].node!==t){
      if(selected[id].node)mirrors.get(selected[id].node)?.remove();
      selected[id].node=t;
    }
    let layer=mirrors.get(t);
    if(!layer){
      layer=element('div');layer.className='heldRange';layer.setAttribute('aria-hidden','true');mirrors.set(t,layer);
    }
    if(!layer.isConnected)t.after(layer);
    layer.hidden=document.activeElement===t&&t.selectionStart!==t.selectionEnd;
    if(layer.hidden||!t.clientWidth)return;
    const css=getComputedStyle(t);
    for(const prop of ['font','padding','letterSpacing','whiteSpace','overflowWrap','tabSize','lineHeight','textAlign','wordSpacing','direction'])layer.style[prop]=css[prop];
    Object.assign(layer.style,{width:t.clientWidth+'px',height:t.clientHeight+'px',top:t.offsetTop+t.clientTop+'px',left:t.offsetLeft+t.clientLeft+'px'});
    if(layer.range!==selected[id]){
      layer.replaceChildren(t.value.slice(0,r.a),element('span',r.value),t.value.slice(r.b)+'\u200b');
      layer.range=selected[id];
    }
    layer.scrollTop=t.scrollTop;layer.scrollLeft=t.scrollLeft;
  }
  function restoreRanges(){
    for(const id of [1,2]){
      if(selected[id]&&!validRange(id))forget(id);
      paintRange(id);
    }
    showSelection();
  }
  function remember(t,id,blur=false){
    if(!t?.isConnected||(!blur&&document.activeElement!==t)||t.hidden)return;
    const a=t.selectionStart,b=t.selectionEnd,key=t.dataset.block;
    if(a!==b){
      if(selected[id]?.node!==t)forget(id);
      selected[id]={a,b,key,value:t.value.slice(a,b),node:t};
    }else if(selected[id]?.node===t)forget(id);
    caret[id]={key,at:b};paintRange(id);showSelection();
  }
  function rememberActive(){
    const t=document.activeElement;
    if(t===editors[core.active]||container().contains(t)&&t.tagName==='TEXTAREA')remember(t,core.active);
  }
  function watchRange(t,id){
    t.addEventListener('select',()=>remember(t,id));
    t.addEventListener('selectionchange',()=>remember(t,id));
    t.addEventListener('blur',()=>{
      if(t.selectionStart!==t.selectionEnd)remember(t,id,true);
      queueMicrotask(()=>paintRange(id));
    });
    t.addEventListener('pointerup',()=>requestAnimationFrame(()=>remember(t,id)));
    t.addEventListener('keyup',()=>remember(t,id));
    t.addEventListener('input',()=>{forget(id);remember(t,id)});
    t.addEventListener('scroll',()=>paintRange(id),{passive:true});
  }
  function showSelection(){
    $('linkPassage').classList.toggle('hasSelection',!!(selected[1]||selected[2]));
  }
  function clearRanges(){
    for(const id of [1,2]){
      const r=validRange(id);forget(id);
      if(r)r.t.setSelectionRange(r.b,r.b);
    }
    showSelection();
  }
  function selectionTools(){
    const firstRange=validRange(first()),secondRange=validRange(3-first());
    $('selectionTools').hidden=!firstRange&&!secondRange;
    for(const [k,r,id] of [['copyFirst',firstRange,first()],['copySecond',secondRange,3-first()]]){
      const b=action(k,menu);b.hidden=!r;b.textContent='Copy '+name(id);
    }
    action('copyBoth',menu).hidden=!firstRange||!secondRange;
    const blocked=!validRange(3-core.active)||active().readOnly;
    action('insert',menu).disabled=blocked;
    action('replace',menu).disabled=blocked||!validRange(core.active);
  }
  function selectionCommand(k){
    if(k==='clear')return clearRanges();
    if(['copyFirst','copySecond','copyBoth'].includes(k)){
      const a=validRange(first())?.value,b=validRange(3-first())?.value;
      return copy(k==='copyBoth'?[a,b].filter(Boolean).join('\n\n'):k==='copyFirst'?a:b);
    }
    const id=core.active,from=validRange(3-id),to=validRange(id);
    if(!from||active().readOnly||k==='replace'&&!to)return;
    const t=to?.t||target(id,caret[id]?.key);
    const end=to?.b??caret[id]?.at??t.selectionEnd,start=k==='insert'?end:to.a;
    const h=histories[id];forget(id);t.focus({preventScroll:true});
    if(t===active())h.beginCommand();
    t.setRangeText(from.value,start,end,'end');
    if(t===active())h.finishCommand();else writeField(t,item(t.dataset.block));
    remember(t,id);
  }
  function linkSelection(){
    if(shopping.has(1)||shopping.has(2))return toast('Replies need two text documents');
    if(core.busy)return;
    rememberActive();
    const one=validRange(1),two=validRange(2);
    if((one||two)&&[1,2].some(id=>documents[id].role==='view'))return toast('Make a private copy of the view-only note before linking.');
    if(!one&&!two){
      if(!enabled)return toggleReplies();
      return toast('Select a passage in the message first');
    }
    const sourceId=enabled?ref:one&&two?(marks(ref).length?ref:first()):one?1:2;
    const a=validRange(sourceId),b=validRange(3-sourceId);
    if(!a&&(!enabled||!item(current)))return toast('Select a passage in the message first');
    try{
      let meta=links(sourceId),key=current;
      if(a){
        let start=a.a,end=a.b;
        while(start<end&&/\s/.test(a.t.value[start]))start++;
        while(end>start&&/\s/.test(a.t.value[end-1]))end--;
        if(start===end)return toast('Select some message text');
        const overlap=marks(sourceId).filter(m=>m.start<end&&m.end>start);
        if(overlap.length>1)return toast('Select one passage at a time');
        key=reconnectId||overlap[0]?.id||crypto.randomUUID();
        meta=B.mark(meta,{id:key,start,end,kind:'Reply'});
      }
      let right=null;
      if(b){
        let start=b.a,end=b.b,from=b.key;
        const id=3-sourceId;
        if(b.t===editors[id]){
          // Translate raw positions to their reply or free-text positions.
          const parts=B.split(meta,links(id),text(id));
          const span=answers(id).find(r=>!r.missing&&r.start<=start&&r.end>=end&&parts.values.has(r.id));
          if(span){from=span.id;start-=span.start;end-=span.start}
          else{
            for(const r of answers(id).filter(r=>parts.values.has(r.id)).reverse()){
              if(r.end<=b.a){
                const skip=r.end-r.start+(r.before||0)+(r.after||0);
                start-=skip;end-=skip;
              }
            }
            if(start<0||parts.free.slice(start,end)!==b.value)throw Error('Choose text within one reply or the free text below it.');
          }
        }
        right=B.assign(meta,links(id),text(id),key,from,start,end);
      }
      clearRanges();
      if(sourceId!==ref){ref=sourceId;flipped=!flipped}
      if(!enabled){enabled=true;protectedRef=true;dismissed={}}
      current=key;reconnectId=null;pad=false;
      apply({body:text(ref),links:meta},right);
      configure(true,3-ref);reveal(item(key));respond(item(key));
    }catch(e){toast(e.message)}
  }
  function unlink(m){
    if(core.busy)return;
    if([1,2].some(id=>documents[id].role==='view'))return toast('View only');
    const next=B.unpair(src(),dest(),body(),m.id);
    const left={body:text(ref),links:B.detach(src(),m.id)};
    current=null;reconnectId=null;
    apply(left,next);core.setActivePane(reply());
    toast('Unlinked · Reply kept as free text');
  }
  function movePair(m,to){
    if(!m||core.busy)return;
    if([1,2].some(id=>documents[id].role==='view'))return toast('View only');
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
    const show=enabled&&id===ref&&list.length>0&&!visibleSheet(id);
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
    if(visibleSheet(reply())&&container().clientWidth){
      const area=container(),top=area.scrollTop;
      for(const t of fields())fit(t);
      area.scrollTop=top;
    }
    for(const id of [1,2]){align(id);paintRange(id)}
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
    watchRange(t,reply());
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
    t.readOnly=documents[reply()].role==='view';
    t.oninput=()=>writeField(t,m);
    return t;
  }
  function renderLinks(){
    if(writing)return;
    const old=lastArea,focused=old&&document.activeElement===old;
    const anchor=focused?[old.dataset.block,old.selectionStart,old.selectionEnd]:null;
    lastArea=null;
    const areas=[sheets[1],sheets[2]],box=container(),scroll=box.scrollTop;
    for(const id of [1,2]){
      const show=visibleSheet(id);
      sheets[id].hidden=!show;editors[id].hidden=show;
      paint(id);
    }
    for(const root of areas)root.replaceChildren();
    const list=all();
    if(!item(current))current=list[0]?.id||null;
    if(!visibleSheet(reply())){setCurrent(current);return}
    const parts=B.split(src(),dest(),body());
    for(const m of list){
      const group=element('section');group.className='replyPart';group.dataset.pair=m.id;
      const link=element('button');link.className='breakLink';link.title='Unlink and keep text';
      link.setAttribute('aria-label','Unlink reply to '+section(ref,m).slice(0,60));link.append(linkIcon());
      link.onclick=()=>unlink(m);
      group.append(link,fieldFor(m,parts.values.get(m.id)));box.append(group);
    }
    const free=element('section');free.className='freePart';free.append(fieldFor(null,parts.free));box.append(free);
    for(const missing of B.marks(src()).filter(m=>m.missing)){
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
  for(const id of [1,2]){
    const t=editors[id],layer=layers[id]=element('div'),rail=handles[id]=element('div'),sheet=sheets[id]=element('div');
    sheet.className='replySheet';sheet.hidden=true;rail.className='passageHandles';
    layer.className='markLayer';layer.hidden=true;layer.setAttribute('aria-hidden','true');t.after(layer,rail,sheet);
    watchRange(t,id);
    core.panes[id].querySelector('.replyBanner button').onclick=()=>{dismissed[id]=true;refreshAccess();save()};
    new ResizeObserver(()=>{align(id);paintRange(id)}).observe(t);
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
    if(!restored&&id===ref&&visibleSheet(reply())&&!sheets[reply()].hidden){
      const inputs=Array.from(sheets[reply()].querySelectorAll('textarea[data-block]')),list=all();
      if(inputs.length===list.length&&inputs.every((t,i)=>t.dataset.block===list[i].id)){
        paint(id);setCurrent(current);showSelection();return;
      }
    }
    renderLinks();
    if(restored){forget(id);core.setActivePane(id)}restoreRanges();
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
      flipped=false;enabled=true;protectedRef=true;dismissed={};
      core.setFileBusy(false);change('split',1);focus(1);
      window.dispatchEvent(new CustomEvent('notebook-edited',{detail:{linked:false}}));
    }catch(e){DDControls.alert('Could not start the reply. '+e.message)}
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
    if(active().readOnly)return DDControls.alert('Unlock the reference before editing.');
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
    if(k==='quick')return window.openDocumentPicker();
    if(k==='copy'&&shopping.has(core.active))return copy(DDShop.plain(DDShop.read(text(core.active))));
    if(k==='btnNew')return window.docDesk.newNote();
    if(k==='syncDoc')return window.docDesk.cloud();
    if(k==='closeDoc')return window.docDesk.close();
    if(k==='fullscreen')return rail.fullscreen();
    if(k==='replies')return toggleReplies();
    if(['copyFirst','copySecond','copyBoth','insert','replace','clear'].includes(k))return selectionCommand(k);
    if(k==='syncPoints'){followLinks=!followLinks;if(followLinks&&!core.linked)$('btnSyncScroll').click();refreshAccess();save();core.alignScroll(core.active);return}
    if(k==='side'){flipped=!flipped;splitControls();refreshAccess();save();return}
    if(k==='mark')return linkSelection();
    if(k==='earlier'||k==='later')return movePair(item(current),all().indexOf(item(current))+(k==='earlier'?-1:1));
    if(k==='next')return nextReply();
    if(core.busy)return;
    if(k==='solo')return configure(!core.split);
    if(k==='switch'){
      const id=3-core.active;configure(core.split,id);
      if(!editors[id].hidden)focus(id);
      else (getField(current)||fields()[0])?.focus({preventScroll:true});
      return;
    }
    if(k==='copyReply'||k==='copy'){
      if(k==='copyReply'&&all().length){

        return copy(B.join(src(),B.split(src(),dest(),body())).body);
      }
      return copy(text(k==='copy'?core.active:reply()));
    }
    if(k==='lock'){protectedRef=!protectedRef;core.renderView();core.setActivePane(core.active);toast(protectedRef?'Reference protected':'Reference editable');return}
    if(k==='flip'){
      flipped=!flipped;
      if(mode==='split'){splitControls();rail.layout();save();core.alignScroll(core.active)}
      else change('split');
      return;
    }
    if(k==='swap'){ref=reply();flipped=!flipped;clearRanges();return change('split',reply())}
    if(k==='pair')return pairMenu();
    if(k==='orientation'||k==='linked'){
      $(k==='orientation'?'btnLayout':'btnSyncScroll').click();
      if(k==='linked'){if(!core.linked)followLinks=false;refreshAccess();save();toast(core.linked?'Scrolling together':'Scrolling independently')}
      return;
    }
    if(k==='openFirst'||k==='openSecond'){
      change('split',k==='openFirst'?ref:reply());return $('btnOpen').click();
    }
    if(k==='settings')return $('btnOptions').click();
    if(k==='zen'){zen=!zen;refreshAccess();if(zen)toast('Tap the bottom handle to restore controls');return}
    if(k==='pad'){pad=!pad;refreshAccess();renderLinks();if(!active().hidden)focus(core.active);return}
    if(k==='respond'){modal('composer');return}
    if(k==='styled'){return reading()}
    if(k==='export')return window.editorLibrary.exportFile();
    if(k==='create')return $('btnNew').click();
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
    if(e.key==='Escape'&&menu.open){e.preventDefault();menu.close();return}
    if(document.querySelector('dialog[open]'))return;
    if(e.key==='Escape'&&zen){doAction('zen');return}
    if(e.key==='Escape'){showMenu();return}
    if(!(e.metaKey||e.ctrlKey)||e.isComposing||e.defaultPrevented||e.shiftKey||e.getModifierState('AltGraph'))return;
    if(e.target.matches?.('input,select,[contenteditable=true],textarea:not(.editor)'))return;
    const key=e.key.toLowerCase();
    if(key==='n'||key==='w'){
      e.preventDefault();if(!e.repeat)doAction(key==='n'?'btnNew':'closeDoc');return;
    }
    if(e.altKey){
      if(key==='s'){e.preventDefault();window.docDesk.cloud(true)}
      if(['arrowleft','arrowright'].includes(key)&&window.docDesk.tabs()){
        e.preventDefault();window.docDesk.step(core.active,key==='arrowleft'?-1:1);
      }
      return;
    }
    if(key==='a'&&!active().hidden&&active().getClientRects().length){
      e.preventDefault();active().focus();active().select();return;
    }
    if(e.key==='Enter'){e.preventDefault();linkSelection();return}
    const k={k:'btnNotebook',s:'btnSave',o:'btnOpen'}[e.key.toLowerCase()];
    if(k){e.preventDefault();doAction(k)}
  });
  document.addEventListener('pointerdown',e=>{
    if(menu.open&&!e.target.closest('#actions,#dock,#restoreMenu,[data-do=menu]')){
      if(document.activeElement===$('docName'))$('docName').blur();
      menu.close();
    }
    if(e.target.closest('#divider,.strip,#dock,#restoreMenu,#actions button')){
      if(document.activeElement===$('docName'))$('docName').blur();
      rememberActive();e.preventDefault();
    }
  },true);
  for(const d of document.querySelectorAll('dialog.replace-dialog')){
    let outer=false;
    const outside=e=>{const r=d.getBoundingClientRect();return e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom};
    d.addEventListener('pointerdown',e=>{outer=e.target===d&&outside(e)});
    d.addEventListener('click',e=>{if(e.target===d&&outer&&outside(e))d.close('cancel')});
  }
  // Match scroll positions at linked passages and interpolate in the gaps.
  function follow(id,from,to,mirrored){
    if(rail.dragging())return true;
    if(!enabled||!followLinks||!visibleSheet(reply()))return false;
    const span=from.scrollHeight-from.clientHeight,other=to.scrollHeight-to.clientHeight;
    if(span<=0||other<=0)return false;
    const points=[[0,0]];
    const message=editors[ref],sheet=container(),origin=message.getBoundingClientRect().top,offset=sheet.getBoundingClientRect().top;
    const line=layers[ref].children;
    for(const [i,m] of all().entries()){
      const field=getField(m.id);if(!line[i]||!field)continue;
      const a=line[i].getBoundingClientRect().top-origin+message.scrollTop-8;
      const b=field.getBoundingClientRect().top-offset+sheet.scrollTop-10;
      const x=id===ref?a:b,y=id===ref?b:a;
      if(x>points.at(-1)[0]&&y>points.at(-1)[1]&&x<span&&y<other)points.push([x,y]);
    }
    points.push([span,other]);
    const pos=Math.max(0,Math.min(span,from.scrollTop));
    const j=points.findIndex(([x],i)=>i&&x>=pos);
    if(j<1)return false;
    const [x,y]=points[j-1],[u,v]=points[j];
    const target=y+(pos-x)*(v-y)/(u-x);
    if(Math.abs(target-to.scrollTop)>.5){to.scrollTop=target;mirrored.set(to,to.scrollTop)}
    return true;
  }
  const rail=attachDivider(core,{first,configure,resize:setRatio,ratio:()=>ratios[sideIndex()],toast});
  const scrollKey='dueldoc:positions:v3';
  function storePositions(){
    try{localStorage.setItem(scrollKey,JSON.stringify([1,2].map(id=>({
      note:documents[id].library||null,length:text(id).length,top:scroller(id).scrollTop,left:scroller(id).scrollLeft
    }))))}catch{}
  }
  window.addEventListener('pagehide',storePositions);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)storePositions()});
  requestAnimationFrame(()=>{
    try{
      const data=JSON.parse(localStorage.getItem(scrollKey));
      for(const id of [1,2]){
        const saved=data?.[id-1];
        if(saved&&saved.note===(documents[id].library||null)&&saved.length===text(id).length){
          scroller(id).scrollTop=saved.top;scroller(id).scrollLeft=saved.left;
        }
      }
    }catch{}
  });
  theme();
  if(saved.mode==='thread')core.configure(reply(),ref,true);
  return {draw,opened,replaced,activeChanged,changed,setScheme,scroller,fresh,follow,exchange(){flipped=!flipped}};
}
