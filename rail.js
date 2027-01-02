// Keep the last lines readable when a pane shrinks. A separate threshold
// for reopening avoids toggling back and forth at the end of a gesture.
function dividerLimits(axis,side,size){
  const span=Math.max(1,axis-45);
  const floor=Math.min(span*.49,side?Math.max(140,size*8.25):Math.max(100,size*5.3));
  const snap=Math.min(span*.21,side?Math.max(64,size*3.6):Math.max(56,size*3));
  const restore=Math.min(span*.34,snap+24);
  const minimum=100*Math.min(floor*.8,span*.36)/span;
  return {span,floor,snap,restore,minimum};
}
// A single divider with two parked positions. Only deliberate gestures collapse it.
function attachDivider(core,ui){
  const el=id=>document.getElementById(id),box=el('workspace'),bar=el('divider'),tab=el('edgeTab');
  const grip=el('grip'),menu=el('actions'),viewport=window.visualViewport;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const commands=['quick','btnNew','syncDoc','solo','fullscreen','closeDoc','orientation','mark','replies','flip','linked','lock','copyReply','btnUndo','btnRedo','zen'];
  const first=()=>ui.first();
  const direction=()=>core.side?(core.active===first()?'right':'left'):(core.active===first()?'bottom':'top');
  let drag=null;
  function metrics(){
    const r=box.getBoundingClientRect();
    return dividerLimits(core.side?r.width:r.height,core.side,parseFloat(getComputedStyle(core.editors[1]).fontSize)||16);
  }
  function layout(){
    if(drag)return;
    const {floor,minimum}=metrics();
    box.style.setProperty('--floor',floor+'px');
    const p=clamp(ui.ratio(),minimum,100-minimum);
    box.style.setProperty('--share',p/100);
    grip.setAttribute('aria-valuenow',Math.round(p));
    grip.setAttribute('aria-orientation',core.side?'vertical':'horizontal');
    tab.dataset.side=direction();
    const capacity=Math.max(1,Math.floor(((core.side?box.clientHeight:box.clientWidth)-89)/41));
    for(const button of bar.querySelectorAll('[data-do]')){
      const k=button.dataset.do;
      button.hidden=commands.indexOf(k)>=capacity;
    }
    for(const b of document.querySelectorAll('[data-do=solo]')){
      b.dataset.side=direction();
      const label=core.split?'Full document':'Restore both documents';
      b.title=label;b.setAttribute('aria-label',label);
      if(b.querySelector('span'))b.querySelector('span').textContent=label;
      b.classList.toggle('restore',!core.split);
    }
    for(const b of bar.querySelectorAll('[data-do=btnUndo],[data-do=btnRedo]'))b.disabled=el(b.dataset.do).disabled;
    if(menu.open)position();
  }
  function position(){
    const line=bar.getBoundingClientRect();
    const left=viewport?.offsetLeft||0,top=viewport?.offsetTop||0;
    const width=viewport?.width||innerWidth,height=viewport?.height||innerHeight;
    const end=left+width,bottom=top+height;
    const anchored=core.split&&!bar.hidden;
    let x,y,w=Math.min(372,width-12),h=Math.min(580,height-14),edge='';
    if(anchored&&core.side){
      const after=end-line.right>=line.left-left;
      const available=(after?end-line.right:line.left-left)-5;
      w=Math.min(w,Math.max(Math.min(width-12,128),available));
      x=after?line.right-1:line.left-w+1;
      y=clamp(line.bottom-h-5,top+6,bottom-h-5);edge=after?'left':'right';
    }else if(anchored){
      const after=bottom-line.bottom>=line.top-top;
      const available=(after?bottom-line.bottom:line.top-top)-5;
      h=Math.min(h,Math.max(Math.min(height-14,130),available));
      x=line.right-w-6;
      y=after?line.bottom-1:line.top-h+1;edge=after?'top':'bottom';
    }else{
      const anchor=(el('dock').hidden?el('restoreMenu'):el('dock')).getBoundingClientRect();
      x=anchor.right-w;y=anchor.top-h-4;
      if(y<top&&bottom-anchor.bottom>anchor.top-top)y=anchor.bottom+4;
    }
    menu.dataset.attach=edge;
    menu.classList.toggle('compact',h<225);
    Object.assign(menu.style,{width:w+'px',height:h+'px',left:clamp(x,left+5,end-w-5)+'px',top:clamp(y,top+5,bottom-h-5)+'px'});
  }
  function begin(e,edge){
    if(drag||core.busy||!e.isPrimary||e.button!==0)return;
    e.preventDefault();menu.close();
    const node=e.currentTarget,side=core.side;
    node.setPointerCapture(e.pointerId);
    const {span,snap,restore,minimum}=metrics();
    const at=f=>side?f.clientX:f.clientY,start=at(e),active=core.active;
    const initial=edge?(active===first()?span:0):span*clamp(ui.ratio(),minimum,100-minimum)/100;
    let moved=false,pixels=initial;
    drag={cancel:()=>end({type:'pointercancel'})};
    function preview(f){
      const delta=at(f)-start;
      if(!moved&&Math.abs(delta)<5)return;
      if(!moved){
        moved=true;box.classList.add('resizing');
        document.body.dataset.view='split';
        if(edge){
          for(const id of [1,2])core.panes[id].classList.remove('hidden');
          bar.hidden=false;tab.classList.add('pulling');
        }
      }
      pixels=clamp(initial+delta,0,span);
      box.style.setProperty('--share',pixels/span);
      grip.setAttribute('aria-valuenow',Math.round(100*pixels/span));
      const winner=pixels<snap?3-first():span-pixels<snap?first():active;
      if(core.active!==winner)core.setActivePane(winner);
      box.classList.toggle('snapping',Math.min(pixels,span-pixels)<snap);
    }
    function end(f){
      if(!drag)return;
      node.onpointermove=node.onpointerup=node.onpointercancel=node.onlostpointercapture=null;
      drag=null;box.classList.remove('resizing','snapping');tab.classList.remove('pulling');
      const cancel=f.type!=='pointerup';
      if(cancel)return ui.configure(!edge,active);
      if(!moved)return edge?ui.configure(true,active):ui.resize(50);
      const nearest=Math.min(pixels,span-pixels);
      const collapsed=nearest<snap||(edge&&Math.abs(initial-pixels)<restore);
      if(collapsed)return ui.configure(false,pixels<span/2?3-first():first());
      ui.configure(true,active,clamp(100*pixels/span,minimum,100-minimum));
    }
    node.onpointermove=preview;node.onpointerup=node.onpointercancel=node.onlostpointercapture=end;
  }
  tab.onpointerdown=e=>begin(e,true);grip.onpointerdown=e=>begin(e,false);
  tab.onclick=e=>{if(!e.detail)ui.configure(true,core.active)};
  grip.onclick=e=>{if(!e.detail)ui.resize(50)};
  grip.onkeydown=e=>{
    if(e.key===' '||e.key==='Enter'){e.preventDefault();ui.resize(50);return}
    if(e.key==='Home'||e.key==='End'){e.preventDefault();ui.configure(false,e.key==='Home'?3-first():first());return}
    if(!e.key.startsWith('Arrow'))return;
    e.preventDefault();
    const {minimum}=metrics();
    const p=clamp(ui.ratio(),minimum,100-minimum)+(['ArrowLeft','ArrowUp'].includes(e.key)?-5:5);
    if(Math.min(p,100-p)<minimum)ui.configure(false,p<50?3-first():first());
    else ui.resize(p);
  };
  function syncFull(){
    const on=!!document.fullscreenElement;
    for(const b of document.querySelectorAll('[data-do=fullscreen]')){
      b.title=on?'Exit full screen':'Full screen';b.setAttribute('aria-label',b.title);
      b.setAttribute('aria-pressed',String(on));b.querySelector('use').setAttribute('href',on?'#i-minimize':'#i-maximize');
      if(b.querySelector('span'))b.querySelector('span').textContent=on?'Exit full screen':'Full screen';
    }
    layout();
  }
  async function fullscreen(){
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen({navigationUI:'hide'});
    }catch{ui.toast('Full screen unavailable here. Use Hide controls for more space.')}
    syncFull();
  }
  new ResizeObserver(layout).observe(box);
  const observer=new MutationObserver(layout);
  for(const b of [el('btnUndo'),el('btnRedo')])observer.observe(b,{attributes:true,attributeFilter:['disabled']});
  document.addEventListener('fullscreenchange',syncFull);
  viewport?.addEventListener('resize',layout);viewport?.addEventListener('scroll',layout);
  window.addEventListener('blur',()=>drag?.cancel());
  syncFull();
  return {layout,position,fullscreen,dragging:()=>!!drag};
}
