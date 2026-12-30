// One document may have two independent views. Only the encrypted model is shared.
function mountShopping(core,toast){
 const S=DDShop,$=id=>document.getElementById(id),doc=id=>core.documents[id],read=id=>S.read(doc(id)?.text);
 const cache=new WeakMap();
 function has(id){
   const d=doc(id);if(!d?.text?.startsWith(S.prefix))return false;
   let entry=cache.get(d);
   if(entry?.source!==d.text){entry={source:d.text,list:!!read(id)};cache.set(d,entry)}
   return entry.list;
 }
 const slots={},today=()=>S.stamp(Date.now()-new Date().getTimezoneOffset()*60000);
 function node(tag,cls='',text){
   const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;
 }
 function icon(id){const s=node('span');s.innerHTML='<svg class="ico" aria-hidden="true"><use href="#i-'+id+'"/></svg>';return s}
 function safe(fn){return async e=>{try{await fn(e)}catch(err){if(sheet.open)msg.textContent=err.message;else toast(err.message)}}}
 function btn(text,fn,cls='',label=''){
   const b=node('button',cls,text);b.type='button';b.onclick=safe(fn);
   if(label){b.title=label;b.setAttribute('aria-label',label)}return b;
 }
 function ib(id,label,fn,cls=''){const b=btn('',fn,cls,label);b.append(icon(id));return b}
 function row(...args){const n=node('div','shRow');n.append(...args.filter(Boolean));return n}
 function label(name,input){const n=node('label','shField',name);n.append(input);return n}
 function input(value='',type='text',max=160){
   const n=node('input');n.type=type;n.value=value;n.maxLength=max;n.autocomplete='off';
   if(type==='number'){n.min=0;n.max=99999999;n.step=1;n.inputMode='numeric'}return n;
 }
 function number(n,min=0,max=99999999){
   const v=Number(n.value);if(!n.value||!Number.isInteger(v)||v<min||v>max)throw Error('Enter a whole number from '+min+' to '+max+'.');return v
 }
 function select(opts,v,fn){
   const n=node('select');for(const [k,t] of opts)n.add(new Option(t,k));n.value=v;
   if(fn)n.onchange=safe(()=>fn(n.value));return n;
 }
 function check(name,v,fn){
   const n=input('','checkbox');n.checked=v;if(fn)n.onchange=safe(()=>fn(n.checked));const l=label(name,n);l.classList.add('shCheck');l.controlInput=n;return l;
 }
 const heading=t=>node('h3','',t),hint=t=>node('p','shHint',t);
 const sheet=node('dialog','shopSheet');sheet.id='shopSheet';sheet.setAttribute('aria-labelledby','shopHeading');
 const shTitle=node('h2');shTitle.id='shopHeading';
 const close=()=>sheet.close(),msg=node('div','shWarn'),panel=node('div','shPanel');
 const doneButton=btn('Done',close,'shPrimary'),back=btn('Back',()=>dismiss()),parents=[];
 let dirty=false;
 function goBack(){
   const parent=parents.pop();if(!parent)return close();
   shTitle.textContent=parent.title;panel.replaceChildren(...parent.children);panel.scrollTop=parent.top;
   doneButton.onclick=parent.done;back.hidden=!parents.length;dirty=false;msg.textContent='';
 }
 sheet.append(row(back,shTitle,doneButton),panel,msg);document.body.append(sheet);
 function show(title,...a){
   if(!sheet.open)parents.length=0;
   else if(title!==shTitle.textContent)parents.push({title:shTitle.textContent,children:[...panel.children],top:panel.scrollTop,done:doneButton.onclick});
   back.hidden=!parents.length;dirty=false;doneButton.onclick=close;
   shTitle.textContent=title;panel.replaceChildren(...a.filter(Boolean));msg.textContent='';
   if(!sheet.open)sheet.showModal();panel.scrollTop=0;
 }
 panel.addEventListener('input',()=>{if(doneButton.onclick!==close)dirty=true});
 async function dismiss(){if(!dirty||await DDControls.confirm('Discard unsaved changes?','Discard'))goBack()}
 sheet.oncancel=e=>{e.preventDefault();dismiss()};
 sheet.onclick=e=>{if(e.target===sheet){const r=sheet.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss()}};
 sheet.onclose=()=>{if(!sheet.open){parents.length=0;panel.replaceChildren()}};
 const get=(key,d)=>{try{return JSON.parse(localStorage.getItem('dd6:'+key))??d}catch{return d}};
 const set=(key,v)=>{try{localStorage.setItem('dd6:'+key,JSON.stringify(v))}catch{}};
 const settings=get('prefs',{}),pref=(name,v)=>{settings[name]=v;set('prefs',settings)};
 function view(id){
   const d=doc(id),key=d.library||'draft'+id;
   if(slots[id]?.key!==key){
     const root=node('section','shopping'),head=node('div','shHead'),list=node('div','shList'),foot=node('div','shFoot');
     root.append(head,list,foot);core.editors[id].parentElement.append(root);
     const opts={mode:'use',group:'cat',filter:'all',store:'',schedule:'',fold:{},each:{},sort:'custom',...get(key+'-'+id,{})};
     slots[id]?.root.remove();
     slots[id]={key,id,root,head,list,foot,v:opts,q:'',draft:''};
     list.onscroll=()=>{if(core.linked)core.alignScroll(id)};
   }
   return slots[id];
 }
 const isShopper=p=>doc(p.id).role==='shopper',mine=p=>doc(p.id).badge||'local';
 const locked=(id=core.active)=>has(id)&&(doc(id).role==='view'||view(id).v.mode==='lock');
 const edit=p=>p.v.mode==='edit'&&!locked(p.id)&&!isShopper(p);
 function saveView(p){if(p.bulk)return;set(p.key+'-'+p.id,p.v)}
 function redraw(p){saveView(p);p.signature=null;render()}
 const R=DDRecent,M=S.market;
 const sourcing=mountSourcing({S,doc,node,btn,ib,row,label,input,number,select,check,hint,heading,show,sheet,close,safe,
   commit,mutate,locked,isShopper,mine,today,settings,pref,toast,redraw,slots,get,set,
   saveWith:fn=>doneButton.onclick=safe(fn),suppress:()=>{consumeRelease=true},scope,startBulk,groupOptions,itemOptions,filterSheet,remember,pendingAck});
 function history(p){
   const d=doc(p.id);
   if(!d.recent)d.recent={undo:[],redo:[]};
   return d.recent;
 }
 function retain(log){
   return R.trim(log,settings.capacity??200);
 }
 function buttons(){
   const id=core.active;
   for(const p of Object.values(slots)){
     if(!has(p.id))continue;
     const log=retain(history(p));
     for(const [action,k] of [['btnUndo','undo'],['btnRedo','redo']]){
       const off=locked(p.id)||!!p.bulk||!log[k].length;
       const button=p.head.querySelector('.'+k);if(button)button.disabled=off;
       if(p.id===id){
         $(action).disabled=off;
         for(const b of document.querySelectorAll('[data-do='+action+']'))b.disabled=off;
       }
     }
   }
 }
 function write(p,raw,log,rollback=false){
   const d=doc(p.id);if(p.key!==d.library)throw Error('Reopen this list.');
   d.recent=retain(log);d.rolling=rollback;
   for(const id of [1,2])if(doc(id)?.library===p.key){
     doc(id).text=core.editors[id].value=raw;doc(id).links=null;
     if(id!==p.id)core.documents[id]=d;
   }
   core.persistDocument(p.id);render();
 }
 function allowed(p,o,next){return !isShopper(p)||S.permitted(o,next,mine(p))}
 function makePlan(p,redo,count){
   const o=read(p.id),log=retain(history(p));
   if(count>(redo?log.redo:log.undo).length)return {error:'History expired. Reopen recent changes.',n:0};
   const stamp=n=>!isShopper(p)?n:{...n,items:n.items.map((i,k)=>R.same(i,o.items[k])?i:{...i,by:mine(p)})};
   const result=R.plan(o,redo?log.redo:log.undo,count,redo,n=>allowed(p,o,stamp(n)));
   if(result.n)result.current=stamp(result.current);
   return result;
 }
 function travel(p,redo,count){
   if(locked(p.id)||p.bulk||!count)return;
   const prior=history(p),pick=makePlan(p,redo,count);
   if(pick.n!==count)throw Error(pick.error||'Review the current list first.');
   const o=read(p.id),raw=S.encode(pick.current);
   const log={...prior,undo:[...prior.undo],redo:[...prior.redo]};
   const stack=redo?log.redo:log.undo,other=redo?log.undo:log.redo;
   const steps=stack.splice(-count);
   const entry=redo?R.diff(o,pick.current):R.diff(pick.current,o);
   if(!entry)return toast('These changes already cancel each other out');
   if(steps.length>1)entry.lines.unshift('Rolled back '+steps.length+' actions together');
   other.push(entry);
   if(pick.current.trip!==o.trip)set('defer:'+p.key,pick.current.trip);
   write(p,raw,log,true);
   if(count>1)toast('Undid '+count+' actions · Redo restores them together');
 }
 function undo(redo,id=core.active){
   try{travel(view(id),redo,1)}catch(e){toast(e.message)}
 }
 function commit(p,o,fn){
   if(p.bulk||locked(p.id)||p.key!==doc(p.id).library)throw Error('This list is locked.');
   if(p.model!==o||doc(p.id).text!==p.source)throw Error('List updated. Reopen these controls.');
   const next=structuredClone(o);fn(next);
   const raw=S.encode(next),before=read(p.id);
   if(!allowed(p,before,next))throw Error('Only editors can change the reusable list.');
   const change=R.diff(before,next);if(!change)return;
   const log=history(p);
   write(p,raw,{...log,undo:[...log.undo,change],redo:[]});
 }
 function reviewTime(id=core.active){
   const d=doc(id),shopping=has(id),p=shopping&&view(id),h=core.histories[id];
   if(shopping?(locked(id)||p.bulk):core.editors[id].readOnly)return;
   const log=shopping?retain(history(p)):null;
   const list=(shopping?log.undo:h.recent()).slice().reverse();
   if(!list.length)return toast('No recent changes to undo');
   const now=Date.now(),seconds=e=>Math.max(0,Math.ceil((now-e.time)/1000));
   const labelTime=s=>[s>=3600&&Math.floor(s/3600)+' hr',Math.floor(s%3600/60)>0&&Math.floor(s%3600/60)+' min',(!s||s%60>0)&&s%60+' sec'].filter(Boolean).join(' ');
   const num=s=>list.filter(e=>seconds(e)<=s).length;
   const quick=row(),timeline=node('div','ddTimeline'),items=node('div','ddSteps'),report=node('div','ddReport');
   const slide=input(0,'range');slide.min=0;slide.max=360;slide.step=1;slide.className='ddScale';slide.setAttribute('aria-label','How far back to undo');
   const toSeconds=x=>x<=60?x:x<=120?60+(x-60)*4:x<=180?300+(x-120)*10:x<=270?900+(x-180)*30:3600+(x-270)*920;
   const position=s=>{let n=0;while(n<360&&toSeconds(n)<s)n++;return n};
   const stale=()=>doc(id)!==d||(shopping?d.recent!==log||locked(id):h.recent()[0]===undefined||h.recent().at(-1)!==list[0]);
   const reviewSource=shopping?read(id):null;
   const candidates=new Map();
   report.setAttribute('aria-live','polite');
   let count=0;
   const run=btn('Undo',async()=>{
     const requested=count;
     if(!requested||stale())throw Error('This document changed. Open recent changes again.');
     if(!await DDControls.confirm('Undo '+requested+' '+(requested===1?'action':'actions')+' in “'+d.name+'”? Redo will restore this selection in one step.','Undo changes'))return;
     if(stale())throw Error('The document changed during review. No changes were undone.');
     if(shopping)travel(p,false,requested);
     else h.rewind(requested);
     close();
   },'shPrimary ddRollback');
   function choose(s,n=num(s)){
     slide.value=position(s);slide.setAttribute('aria-valuetext',labelTime(s));
     if(stale()){run.disabled=true;report.replaceChildren(hint('Document updated. Reopen recent changes.'));return}
     if(!candidates.has(n)){
       const preview=shopping?makePlan(p,false,n):{n:list.slice(0,n).findIndex(e=>e.group),error:'Linked reply · Undo this paired action separately.'};
       candidates.set(n,{n:preview.n,error:preview.error,unchanged:shopping&&n&&!preview.error&&R.same(preview.current,reviewSource)});
     }
     const plan=candidates.get(n),unchanged=plan.unchanged;
     const blocked=shopping?!!plan.error||unchanged:plan.n>=0;
     count=blocked?0:n;
     report.replaceChildren(heading(labelTime(s)+' · '+n+' '+(n===1?'action':'actions')));
     if(blocked)report.append(hint(unchanged?'These actions cancel each other out.':plan.error+' Choose a shorter window.'));
     run.disabled=!count;run.textContent='Undo '+n+' '+(n===1?'action':'actions');
     Array.from(items.children).forEach((b,k)=>{if(b.getAttribute('aria-pressed')!==String(k<n))b.setAttribute('aria-pressed',String(k<n))});
   }
   for(const s of [10,60,300,3600])quick.append(btn(labelTime(s)+' · '+num(s),()=>choose(s)));
   slide.oninput=()=>choose(toSeconds(+slide.value));
   list.forEach((e,k)=>{
     const b=btn('',()=>choose(seconds(e),k+1),'ddStep');
     b.append(node('small','',new Date(e.time).toLocaleTimeString()+' · '+labelTime(seconds(e))+' ago'));
     for(const line of e.lines)b.append(node('span','',line));
     items.append(b);
   });
   timeline.append(slide,items);
   show('Recent changes',hint(d.name+' · '+(shopping?'On this device · last 24 hours':'Current editing session')+(log?.partial?' · Older changes discarded':'')),
     quick,report,hint('Drag down for more time or tap a change to include it and everything newer.'),timeline,run);
   choose(60);
 }
 // A touch release can generate a click at the same coordinates on a newly opened sheet.
 let consumeRelease=false;
 document.addEventListener('pointerdown',()=>consumeRelease=false,true);
 document.addEventListener('click',e=>{
   if(consumeRelease&&e.detail){consumeRelease=false;e.preventDefault();e.stopImmediatePropagation()}
 },true);
 function bindHold(b,getId){
   let timer,x,y,fired=false;
   const clear=()=>clearTimeout(timer);
   b.addEventListener('pointerdown',e=>{
     if(!e.isPrimary||e.button!==0)return;
     fired=false;x=e.clientX;y=e.clientY;
     timer=setTimeout(()=>{consumeRelease=true;fired=true;$('actions').close();reviewTime(getId())},500);
   });
   b.addEventListener('pointermove',e=>{if(Math.hypot(e.clientX-x,e.clientY-y)>9)clear()});
   for(const k of ['pointerup','pointercancel','pointerleave'])b.addEventListener(k,clear);
   b.addEventListener('click',e=>{if(fired){fired=false;e.preventDefault();e.stopImmediatePropagation()}},true);
   b.addEventListener('contextmenu',e=>e.preventDefault());
   b.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.shiftKey){e.preventDefault();$('actions').close();reviewTime(getId())}});
 }
 for(const b of document.querySelectorAll('[data-do=btnUndo]'))bindHold(b,()=>core.active);
 function mutate(p,o,i,fn){commit(p,o,n=>fn(n.items.find(x=>x.id===i.id),n))}
 function collect(p,o,i,value,id=''){
   if(id&&value>i.got&&(M.unavailable(i,id)||M.pick(i,id).limit!=null&&M.pick(i,id).got+value-i.got>M.pick(i,id).limit))throw Error('Check availability or change stock in Prices & stores.');
   if(value>=i.want&&!S.done(i)&&settings.delay!==0){
     p.grace??=new Map();
     const token=setTimeout(()=>{
       if(p.grace.get(i.id)!==token)return;
       p.grace.delete(i.id);
       if(p.root.isConnected&&!p.bulk&&!abandon&&!p.list.querySelector('.shRename'))renderItems(p);
     },settings.delay??1200);
     p.grace.set(i.id,token);
   }
   mutate(p,o,i,x=>M.adjust(x,value,id,mine(p),today()));
 }
 function remember(p,i){
   const k='seen:'+p.key+':'+mine(p),seen=get(k,{});
   if(seen.trip!==p.model.trip){seen.trip=p.model.trip;seen.ids={}}
   seen.ids[i.id]=i.by+':'+i.got;set(k,seen);redraw(p);
 }
 function pendingAck(p,i){
   if(!get('ack:'+mine(p),false)||!S.done(i)||!i.by||i.by==='local'||i.by===mine(p))return false;
   const s=get('seen:'+p.key+':'+mine(p),{});
   return s.trip!==p.model.trip||s.ids?.[i.id]!==i.by+':'+i.got;
 }
 const filters=[['all','All'],['left','Remaining'],['done','Complete']];
 const schedules=[['','This trip'],['any','Everything'],['due','Scheduled'],['later','Unscheduled'],['skip','Snoozed'],['always','Every trip']];
 const orders=[['custom','Custom order'],['az','A–Z'],['za','Z–A'],['left','Remaining first']];
 const tagsFor=o=>[{id:'-',name:'Untagged'},...o.stores],catFor=o=>[...o.cats,{id:'',name:'Uncategorised'}];
 function tagged(i,t){return !t||(t==='-'?!S.tags(i).length:S.tags(i).includes(t)||sourcing.routeTag(i,t))}
 function scope(p,i){
   const v=p.v;
   const s=({any:true,due:i.due&&!i.skip,later:!i.due,skip:i.skip,always:!i.schedule})[v.schedule]??S.active(i);
   return s&&(v.store.split(',').some(t=>tagged(i,t))||(v.unassigned&&v.store!=='-'&&!S.tags(i).length))&&(!p.q||S.key(i.name).includes(S.key(p.q)));
 }
 function groups(p,o){
   const v=p.v,byCat=v.group==='cat',list=byCat?catFor(o):tagsFor(o);
   const custom=byCat?o.stores.find(t=>t.id===v.store)?.order:null;
   const filtered=o.items.filter(i=>scope(p,i));
   const arr=list.filter(g=>byCat||!v.store||v.store.split(',').includes(g.id)||v.unassigned&&g.id==='-').map(g=>{
     const items=filtered.filter(i=>byCat?i.cat===g.id:tagged(i,g.id)),k=v.group+':'+g.id;
     const state=v.each[k]||v.filter,stats=S.totals(items);
     const shown=items.filter(i=>state==='all'||(state==='done'?S.done(i):!S.done(i)||pendingAck(p,i)||p.grace?.has(i.id)));
     return {...g,k,items,shown,state,...stats};
   }).filter(g=>g.items.length&&(!v.hide||g.pending||g.items.some(i=>pendingAck(p,i)||p.grace?.has(i.id)||!S.active(i))));
   const pos=id=>custom?.includes(id)?custom.indexOf(id):9999;
   return arr.sort((a,b)=>v.sort==='left'?b.pending-a.pending:v.sort==='custom'?pos(a.id)-pos(b.id):a.name.localeCompare(b.name)*(v.sort==='az'?1:-1));
 }
 function render(){
   let any=false;
   for(const id of [1,2]){
     const d=doc(id),pane=core.panes[id],sig=d.text+'|'+d.role+'|'+d.badge;
     if(slots[id]?.signature===sig&&slots[id].key===d.library){any=true;continue}
     const o=read(id);
     pane.classList.toggle('isShopping',!!o);
     if(!o){slots[id]?.root.remove();delete slots[id];continue}
     any=true;
     const p=view(id);
     if(p.bulk&&(p.bulk.source!==d.text||d.role==='view'||isShopper(p))){endBulk(p);toast('List changed · Staged assignments cancelled')}
     const v=p.v;for(const k of ["big","left","dense"])p.root.classList.toggle(k,!!settings[k]);
     if(v.store)v.store=v.store.split(',').filter(t=>t==='-'||o.stores.some(s=>s.id===t)).join(',');
     if(p.pinCat&&!o.cats.some(t=>t.id===p.pinCat))delete p.pinCat;
     if(p.pinStore&&p.pinStore!=='-'&&!o.stores.some(t=>t.id===p.pinStore))delete p.pinStore;

     p.signature=sig;p.source=d.text;
     p.model=isShopper(p)?o:S.defaults(o);
     if(isShopper(p)&&v.mode==='edit')v.mode='use';

     paint(p);checkReset(p);
   }
   document.body.classList.toggle('listActive',has(core.active));
   document.body.classList.toggle('listOpen',any);
   buttons();updateBadge();keepAwake();
   window.dispatchEvent(new Event("dueldoc-layout"));
 }
 function paint(p){
   if(p.bulk)return bulkHeader(p);
   const {v,model:o,head,foot}=p,focus=foot.contains(document.activeElement);
   const mode=locked(p.id)?'lock':v.mode,modeName={lock:'Locked',use:'Use',edit:'Edit & prepare'}[mode];
   const cycle=ib({lock:'lock',use:'check',edit:'pencil'}[mode],modeName+' · Switch mode',()=>{
     v.mode=mode==='lock'?'use':mode==='use'&&!isShopper(p)?'edit':'lock';
     v.schedule=v.mode==='edit'?'any':'';v.filter='all';v.each={};redraw(p);
     toast(v.mode==='edit'?'Prepare · All scheduled and unscheduled items':v.mode==='lock'?'Locked · Browse only':'Shopping · Tap quantity to collect one');
   },'shMode '+mode);
   cycle.disabled=doc(p.id).role==='view';
   const group=btn('',()=>{v.group=v.group==='cat'?'tag':'cat';redraw(p)},'shGroup','Group by '+(v.group==='cat'?'tags':'categories'));
   group.textContent=v.group==='cat'?'Categories':'Tags';
   const count=btn('',()=>filterSheet(p),'shCount','Filters and stores');p.count=count;
   const undoKey=ib('undo-2','Undo · Hold for recent changes',()=>undo(false,p.id),'undo');
   bindHold(undoKey,()=>p.id);
   head.replaceChildren(cycle,group,count,undoKey,ib('redo-2','Redo',()=>undo(true,p.id),'redo'));
   const chips=node('div','shChips');
   if(edit(p))chips.append(btn('Prep · '+schedules.find(([k])=>k===v.schedule)[1],()=>filterSheet(p)));
   if(v.store)chips.append(btn(tagsFor(o).filter(t=>v.store.split(',').includes(t.id)).map(t=>t.name).join(' + ')+' ×',()=>{v.store='';redraw(p)}));
   if(v.filter!=='all')chips.append(btn(filters.find(([k])=>k===v.filter)[1]+' ×',()=>{v.filter='all';redraw(p)}));
   if(v.schedule&&!edit(p))chips.append(btn(schedules.find(([k])=>k===v.schedule)[1]+' ×',()=>{v.schedule='';redraw(p)}));
   for(const [k,a] of [['pinCat',catFor(o)],['pinStore',tagsFor(o)]]){
     if(p[k]!==undefined)chips.append(btn('Pinned · '+a.find(t=>t.id===p[k])?.name+' ×',()=>{delete p[k];redraw(p)}));
   }
   if(p.q)chips.append(btn('Find “'+p.q+'” ×',()=>{p.q='';redraw(p)}));
   sourcing.header(p,chips);
   if(chips.childElementCount)head.append(chips);
   abandon?.();renderItems(p);foot.replaceChildren();
   if(!locked(p.id)){
     const add=input(p.draft);add.placeholder=isShopper(p)?'Add once…':'Add item…';add.setAttribute('aria-label','Add item');add.enterKeyHint='next';
     const suggestions=node('div','shSuggestions');
     suggestions.onmousedown=e=>e.preventDefault();
     const submit=()=>addItems(p,add.value,p.cat);
     add.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();safe(submit)()}};
     add.onpaste=e=>{const t=e.clipboardData.getData('text');if(t.includes('\n')){e.preventDefault();safe(()=>addItems(p,t))()}};
     add.oninput=()=>{
       p.draft=add.value;p.cat=undefined;suggestions.replaceChildren();
       const k=S.key(add.value);if(!k)return;
       const found=p.pinCat??S.suggest(o,k);suggestions.scrollTop=0;
       function choose(c){p.cat=c.id;for(const b of suggestions.querySelectorAll('[data-id]'))b.classList.toggle('shPrimary',b.dataset.id===c.id);add.focus({preventScroll:true})}
       const options=catFor(o).sort((a,b)=>Number(b.id===found)-Number(a.id===found));
       for(const c of options){
         const b=btn(c.name,()=>choose(c),c.id===found?'shPrimary':'');b.dataset.id=c.id;
         suggestions.append(row(ib('pin','Pin '+c.name+' for new items',()=>{p.pinCat=c.id;redraw(p);p.foot.querySelector('input').focus()}),b));
       }
       for(const a of [...o.learn].reverse().filter(a=>S.key(a.name).startsWith(k)&&S.key(a.name)!==k).slice(0,2)){
         suggestions.prepend(btn(a.name,()=>{add.value=a.name;add.oninput();add.focus()}));
       }
     };
     foot.append(suggestions,row(add,ib('plus','Add to list',submit,'shPlus')));
     if(p.draft)add.oninput();if(focus)add.focus({preventScroll:true});
   }
 }
 async function addItems(p,text,cat){
   const lines=text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
   if(!lines.length)return;
   const o=p.model;
   if(lines.some(n=>o.items.some(i=>S.key(i.name)===S.key(n)))&&!await DDControls.confirm('Already on this list. Add another entry?'))return;
   const draft=p.draft;p.draft='';p.cat=undefined;
   try{
     commit(p,o,n=>{
       for(const name of lines){
         const i=S.item(n,name,cat??p.pinCat);
         if(isShopper(p)){i.once=true;i.by=mine(p)}
         if(p.pinStore!==undefined)i.temp=p.pinStore==='-'?[]:[p.pinStore];else if(p.v.store)i.temp=p.v.store.split(',').filter(t=>t!=='-');
         n.items.push(i);if(!isShopper(p))S.learn(n,i);
       }
     });
     if(!p.list.querySelector('.shItem')||p.v.filter==='done')toast('Added · Check filters');
   }catch(e){p.draft=draft;throw e}
 }
 function renderItems(p){
   const {list,v,model:o}=p,old=list.scrollTop;
   list.replaceChildren();
   const a=S.totals(o.items.filter(i=>scope(p,i)));
   if(!p.bulk){
     const total=S.totals(o.items);
     const left=a.pending+(a.pending!==total.pending?' of '+total.pending:'')+' left · '+a.complete+' done';
     p.count.replaceChildren(node('span','',left),icon('filter'));p.count.setAttribute('aria-label',left+' · Filter list');
   }
   const blocks=groups(p,o);
   for(const g of blocks){
     const section=node('section','shSection'),head=node('div','shCategory');section.dataset.id=g.id;
     const toggle=btn('',()=>{if(p.bulk)return selectBatch(p,g.shown,'toggle');v.fold[g.k]=!v.fold[g.k];redraw(p)},'shToggle',g.name+' · '+(p.bulk?'Select group':v.fold[g.k]?'Expand':'Collapse'));
     toggle.setAttribute('aria-expanded',String(!v.fold[g.k]));
     toggle.append(node('strong','',g.name),node('small','',g.pending+' left · '+g.complete+' done'));
     head.append(toggle);
     if(!p.bulk){bindHeading(toggle,p,o,g);sourcing.swipe(toggle,p,v.group==='cat'?'category':'store',g,v.group==='tag'&&g.id!=='-'?g.id:'');head.append(btn('•••',()=>groupOptions(p,g),'shMore','Options for '+g.name))}
     section.append(head);
     if(!v.fold[g.k]||p.bulk)for(const i of g.shown)section.append(p.bulk?bulkRow(p,i):itemRow(p,o,i,v.group==='tag'?g.id:''));
     list.append(section);
   }
   if(!blocks.length||!blocks.some(g=>g.shown.length)){
     const empty=node('div','shEmpty');
     empty.append(heading(o.items.length?'No matching items':'Your shopping list'),hint(o.items.length?'Change filters to see other items.':locked(p.id)?'Switch to Use to add items.':'Type an item below or paste several lines. Keep pack sizes in the name.'));
     if(o.items.length)empty.append(btn('Reset filters',()=>reset(p),'shPrimary'));
     list.append(empty);
   }
   list.scrollTop=old;
 }
 function itemRow(p,o,i,group){
   const id=sourcing.here(p,i,group),local=id&&sourcing.localCount(i,id);
   const item=node('div','shItem'),ack=pendingAck(p,i),complete=S.done(i),off=!S.active(i),lock=locked(p.id);
   item.classList.toggle('shDone',complete);item.classList.toggle('shAck',ack);item.classList.toggle('shOff',off);
   const circle=btn('',()=>{
     if(ack)return remember(p,i);
     if(off)return mutate(p,o,i,x=>{x.skip=false;x.due=true;x.by=mine(p)});
     if(i.review)return exact(p,o,i,id);
     if(id&&(i.alloc?.length||i.picks?.length||M.unavailable(i,id))){
       const units=Math.min(local.plan||(!i.alloc?.length?M.left(i):0),M.capacity(i,id));
       if(!units&&!local.got)return sourcing.product(p,i,M.by(o.stores,id));
       return collect(p,o,i,units?i.got+units:i.got-local.got,id);
     }
     if(!id&&i.alloc?.length)return sourcing.compare(p,i);
     collect(p,o,i,complete?0:i.want,id);
   },'shCircle',ack?'Acknowledge '+i.name:off?'Include '+i.name:complete?'Restore '+i.name:'Collect '+i.name);
   circle.setAttribute('role','checkbox');circle.setAttribute('aria-checked',complete?'true':i.got?'mixed':'false');
   circle.disabled=lock||(!i.due&&(!edit(p)||isShopper(p)));
   const description=btn('',()=>{if(lock)return sourcing.compare(p,i);itemOptions(p,o,i,id)},'shName');
   description.append(node('span','',i.name));
   const details=[sourcing.extra(p,i,id),i.review?'Check quantity':i.skip?'Snoozed':!i.due?'Unscheduled':ack?'Collected by '+i.by.slice(0,6).toUpperCase()+' · Tap circle to acknowledge':edit(p)&&i.schedule?'Scheduled':'',
     i.once?'Once':'',p.v.group==='cat'?id?'':o.stores.filter(t=>S.tags(i).includes(t.id)).map(t=>t.name).join(', '):o.cats.find(c=>c.id===i.cat)?.name];
   if(details.some(Boolean))description.append(node('small','',details.filter(Boolean).join(' · ')));
   if(!lock&&!isShopper(p))holdName(p,o,i,description);
   sourcing.swipe(description,p,'item',i,id,circle);
   const qty=btn(i.got+' / '+i.want,()=>{},'shQty','Quantity for '+i.name);
   qty.disabled=lock||off;
   if(!qty.disabled)gesture(p,o,i,qty,id);
   item.append(circle,description,qty);
   return item;
 }
 function startBulk(p,g=null,type=p.v.group,perm=false){
   if(locked(p.id)||isShopper(p)||p.bulk)return;
   close();
   p.bulk={source:p.source,type,target:g?.id??null,op:'add',perm,selected:new Set(),prev:p.v,query:p.q};
   p.v={...p.v,schedule:'any',filter:'all',hide:false,store:'',fold:{},each:{}};p.q='';
   redraw(p);
 }
 function endBulk(p){
   const b=p.bulk;if(!b)return;
   p.v=b.prev;p.q=b.query;p.bulk=null;
 }
 const destinations=(o,type)=>type==='cat'?catFor(o):tagsFor(o);
 function chooseBulk(p){
   const b=p.bulk,o=p.model;
   const type=select([['cat','Category'],['tag','Store tag']],b.type);
   const picker=node('div','shBox'),perm=check('Change usual stores',b.perm);
   const op=select([['add','Add tag'],['remove','Remove tag'],['replace','Replace all tags']],b.op);
   let target;
   function fields(){
     const a=destinations(o,type.value);
     target=select(a.map(t=>[t.id,t.name]),b.type===type.value&&b.target!==null?b.target:a[0].id);
     picker.replaceChildren(label('Destination',target));
     if(type.value==='tag'){
       picker.append(label('Action',op),perm,hint('Untagged clears the selected items’ store tags. Other changes apply to this trip unless you change usual stores.'));
       target.onchange=()=>op.parentElement.hidden=target.value==='-';target.onchange();
     }
   }
   type.onchange=fields;fields();
   show('Assign items',label('Assign by',type),picker,btn('Use destination',()=>{
     if(p.bulk!==b)throw Error('This list changed.');
     Object.assign(b,{type:type.value,target:target.value,perm:perm.controlInput.checked,op:op.value});
     close();redraw(p);
   },'shPrimary'));
 }
 function already(b,i){
   if(b.target===null)return false;
   if(b.type==='cat')return i.cat===b.target;
   const a=b.perm?i.tags:S.tags(i);
   return b.target==='-'?!a.length:a.includes(b.target);
 }
 function applyBulk(p){
   const b=p.bulk,o=p.model;
   if(b.target===null)return chooseBulk(p);
   if(!b.selected.size||b.source!==p.source||isShopper(p)||locked(p.id))return;
   const before=p.source,working=p.v,q=p.q;
   endBulk(p);
   try{
     commit(p,o,n=>{
       for(const i of n.items){
         if(!b.selected.has(i.id))continue;
         if(b.type==='cat'){
           if(i.cat===b.target)continue;
           i.cat=b.target;S.learn(n,i);
         }else{
           const base=b.perm?i.tags:S.tags(i),a=new Set(base);
           if(b.target==='-')a.clear();
           else if(b.op==='remove')a.delete(b.target);
           else{if(b.op==='replace')a.clear();a.add(b.target)}
           delete i.alloc;
           if(b.perm){i.tags=[...a];i.temp=null;S.learn(n,i)}
           else if(!R.same(base,[...a]))i.temp=[...a];
         }
       }
     });
   }catch(e){p.bulk=b;p.v=working;p.q=q;throw e}
   redraw(p);toast(p.source===before?'Already assigned':'Updated selection · Undo reverses the batch');
 }
 function selectBatch(p,items,mode){
   const s=p.bulk.selected,ids=new Set(items.map(i=>i.id));
   const remove=mode==='toggle'&&[...ids].every(id=>s.has(id));
   for(const id of ids){
     if(remove||mode==='invert'&&s.has(id))s.delete(id);else s.add(id);
   }
   redraw(p);
 }
 function bulkHeader(p){
   const b=p.bulk,o=p.model,s=b.selected;
   const name=destinations(o,b.type).find(t=>t.id===b.target)?.name;
   const verb=b.type==='cat'?'Set':b.target==='-'?'Clear':({add:'Add',remove:'Remove',replace:'Replace with'})[b.op];
   const target=btn(name?verb+' · '+name+(b.type==='tag'?(b.perm?' · Usual':' · Trip'):''):'Choose destination',()=>chooseBulk(p),'shDestination');
   const apply=btn('Apply ('+s.size+')',()=>applyBulk(p),'shPrimary');apply.disabled=!s.size;
   const tools=node('div','shChips'),visible=()=>groups(p,o).flatMap(g=>g.shown);
   tools.append(btn('Find',()=>filterSheet(p)),btn('Select visible',()=>selectBatch(p,visible(),'all')),
     btn('Invert',()=>selectBatch(p,visible(),'invert')),btn('Clear',()=>{s.clear();redraw(p)}));
   p.head.replaceChildren(target,btn('Cancel',()=>{endBulk(p);redraw(p)}),apply,tools);
   p.foot.replaceChildren(hint('› Already assigned · Tap rows or a heading to select'));
   renderItems(p);
 }
 function bulkRow(p,i){
   const b=p.bulk,selected=b.selected.has(i.id),member=already(b,i);
   const r=btn('',()=>selectBatch(p,[i],'toggle'),'shItem shBatch');
   r.setAttribute('aria-pressed',String(selected));r.setAttribute('aria-label',i.name+(member?' · Already assigned':''));
   r.append(node('strong','',member?'›':''),node('span','',i.name));
   if(selected)r.append(icon('check'));
   return r;
 }
 function holdName(p,o,i,b){
   let timer;
   const cancel=()=>clearTimeout(timer);
   b.addEventListener('swipecancelhold',cancel);
   b.onpointerdown=()=>{timer=setTimeout(()=>{
     consumeRelease=true;const field=input(i.name);field.className='shRename';b.replaceWith(field);field.focus();field.select();
     field.onblur=safe(()=>{if(!field.isConnected)return;const name=field.value.trim();
       if(name&&name!==i.name)mutate(p,o,i,(x,n)=>{x.name=name;S.learn(n,x)});else renderItems(p)});
     field.onkeydown=e=>{if(e.key==='Escape'){field.value=i.name;e.stopPropagation();field.blur()}if(e.key==='Enter')field.blur()};
   },520)};
   b.onpointerup=b.onpointercancel=b.onpointerleave=cancel;b.oncontextmenu=e=>e.preventDefault();
 }
 const track=node('div','shTrack'),bubble=node('output','shBubble');
 track.hidden=bubble.hidden=true;document.body.append(track,bubble);
 function pulse(){if(settings.haptic)navigator.vibrate?.(10)}
 let abandon;
 function gesture(p,o,i,b,id){
   let g,hold;
   const stop=()=>{clearTimeout(hold);if(abandon===stop){track.hidden=bubble.hidden=true;abandon=null}g=null};
   b.oncontextmenu=e=>e.preventDefault();
   b.onclick=safe(e=>{if(e.detail===0)collect(p,o,i,i.got+1,id)});
   b.onkeydown=e=>{if(e.key==='F2'){e.preventDefault();exact(p,o,i,id)}};
   b.onpointerdown=e=>{
     if(!e.isPrimary||e.button!==0)return;
     abandon?.();abandon=stop;e.preventDefault();b.setPointerCapture(e.pointerId);
     const height=window.visualViewport?.height||innerHeight;
     g={x:e.clientX,y:e.clientY,want:i.want,got:i.got,step:i.step||o.step,height,
       pixels:Math.max(12,Math.min(height,1000)/(settings.steps||10)),band:Math.min(64,innerWidth/5)};
     hold=setTimeout(()=>{consumeRelease=true;stop();if(b.isConnected)exact(p,o,i,id)},480);
   };
   b.onpointermove=e=>{
     if(!g)return;
     const dx=e.clientX-g.x,dy=Math.max(0,Math.min(g.height,e.clientY))-g.y;
     if(Math.hypot(dx,dy)>6){clearTimeout(hold);g.moved=true}
     const last=g.value,v=S.drag(g,settings.left?-dx:dx,dy,settings.reverse);
     if(v===undefined||g.target==='want'&&isShopper(p))return;
     if(last!==undefined&&v!==last)pulse();
     track.hidden=bubble.hidden=false;
     track.style.left=Math.max(5,Math.min(innerWidth-8,g.x))+'px';
     track.style.height=g.height+'px';
     track.style.setProperty('--touch',Math.max(0,Math.min(g.height,e.clientY))+'px');
     const factor=g.step*g.factor;
     bubble.replaceChildren(node('span','',(g.target==='got'?'Collected':'Needed')+(!settings.noFactor&&factor>1?'  ×'+factor:'')),node('strong','',v));
   };
   b.onpointercancel=b.onlostpointercapture=stop;
   b.onpointerup=safe(e=>{
     if(!g)return;
     consumeRelease=true;const a=g;stop();
     if(!a.target){
       if(!a.moved&&Math.hypot(e.clientX-a.x,e.clientY-a.y)<8)collect(p,o,i,i.got+1,id);
     }else if(a.value===a[a.target])return;
     else if(a.target==='got')collect(p,o,i,a.value,id);
     else if(!isShopper(p))mutate(p,o,i,x=>x.want=a.value);
     else toast('Only editors can change the target');
   });
 }
 window.addEventListener('blur',()=>abandon?.());
 function exact(p,o,i,id){
   if(locked(p.id))return;
   let target='got';
   const field=input(i.got,'number'),amount=label('Collected',field);
   const swap=btn('Edit quantity needed',()=>{
     target=target==='got'?'want':'got';amount.firstChild.nodeValue=target==='got'?'Collected':'Quantity needed';
     swap.textContent=target==='got'?'Edit quantity needed':'Edit collected';field.value=i[target];field.focus();field.select();
   });
   const apply=btn('Done',()=>{
     if(target==='got')collect(p,o,i,number(field),id);else mutate(p,o,i,x=>x.want=number(field,1));
     close();
   },'shPrimary');
   show(i.name,i.review&&hint('Two people changed this quantity. Confirm the total collected.'),amount,row(!isShopper(p)&&swap,btn('Cancel',close)));doneButton.onclick=apply.onclick;
   field.onkeydown=e=>{if(e.key==='Enter')apply.click()};field.focus();field.select();
 }
 function itemOptions(p,o,i,id=''){
   const shopper=isShopper(p),prep=edit(p);
   const name=input(i.name),cat=select(catFor(o).map(c=>[c.id,c.name]),i.cat);
   const got=input(i.got,'number'),want=input(i.want,'number'),step=input(i.step,'number'),once=check('This trip only',i.once);
   const newCat=input('','text',80);newCat.placeholder='New category';
   const rules=select([['','Every trip'],['trip','Every N trips'],['calendar','Calendar · every N days'],['purchase','N days after purchase']],i.schedule?.kind||'');
   const interval=input(i.schedule?.every||1,'number'),date=input(i.schedule?.start||today(),'date'),amount=input(i.schedule?.qty||i.want,'number');
   const schedule=node('div','shBox');
   const fields=row(label('Interval',interval),label('Usual quantity',amount)),start=label('First date',date);
   const ruleChange=()=>{fields.hidden=!rules.value;start.hidden=!rules.value||rules.value==='trip'};
   rules.onchange=ruleChange;ruleChange();schedule.append(label('Schedule',rules),fields,start);
   const included=check('Include on this trip',i.due&&!i.skip);
   const permanent=check('Change permanent stores',false),storeBox=node('div','shBox');
   const stores=o.stores.map(t=>[t.id,check(t.name,S.tags(i).includes(t.id))]);
   const use=a=>{dirty=true;for(const [id,l] of stores)l.controlInput.checked=a.includes(id)};
   permanent.controlInput.onchange=()=>use(permanent.controlInput.checked?i.tags:S.tags(i));
   const storeName=input('','text',80);storeName.placeholder='New store';
   storeBox.append(heading('Stores'),hint('This trip overrides the usual stores. Leave empty for Untagged.'),permanent,...stores.map(a=>a[1]),storeName,
     row(btn('Clear',()=>use([])),btn('Last used',()=>use(i.last)),btn('Usual',()=>use(i.tags))));
   const save=btn('Done',()=>{
     if(!dirty&&!i.review)return close();
     if(shopper){if(S.active(i))collect(p,o,i,number(got),id);close();return}
     if(!name.value.trim())throw Error('Add an item name.');
     mutate(p,o,i,(x,n)=>{
       x.name=name.value.trim();x.cat=S.group(n,newCat.value)||cat.value;x.want=number(want,1);x.once=once.controlInput.checked;
       const a=stores.filter(([,l])=>l.controlInput.checked).map(([id])=>id);
       if(storeName.value.trim())a.push(S.group(n,storeName.value,true));
       if(permanent.controlInput.checked||JSON.stringify(a)!==JSON.stringify(S.tags(i)))delete x.alloc;
       if(permanent.controlInput.checked){x.tags=[...new Set(a)];x.temp=null}
       else if(JSON.stringify(a)!==JSON.stringify(S.tags(i)))x.temp=[...new Set(a)];
       if(prep){
         x.step=number(step);
         if(rules.value&&!date.value)throw Error('Choose a start date.');
         const s=rules.value?{kind:rules.value,every:number(interval,1,9999),qty:number(amount,1),start:date.value,first:i.schedule?.first||o.num}:null;
         if(JSON.stringify(x.schedule)!==JSON.stringify(s)){
           x.schedule=s;delete x.cycle;x.due=S.due(x,o.num,today());x.skip=false;if(s&&x.due&&x.want===i.want)x.want=s.qty;
         }
         if(included.controlInput.checked!==S.active(i)){x.due=included.controlInput.checked;x.skip=false}
       }
       if(S.active(x)&&(i.got!==number(got)||i.review||i.want!==x.want))M.adjust(x,number(got),id,mine(p),today());
       S.learn(n,x);
     });close();
   },'shPrimary');
   const snooze=btn(i.skip?'Restore for this trip':'Snooze until next trip',async()=>{
     if(dirty&&!await DDControls.confirm('Discard form changes and update trip availability?'))return;
     mutate(p,o,i,x=>{x.skip=!x.skip;x.by=mine(p)});close();
   });
   show(i.name,row(btn('Prices & stores',async()=>{
       if(!dirty||await DDControls.confirm('Discard unsaved item edits and open prices?','Discard')){close();sourcing.compare(p,i)}
     }),id&&btn('Unavailable here',async()=>{
       if(!dirty||await DDControls.confirm('Discard item edits and mark unavailable?'))sourcing.markMissing(p,i,id);
     })),i.review&&hint('Check the collected amount before saving.'),row(S.active(i)&&label('Collected',got),i.due&&snooze),
     !shopper&&label('Name',name),!shopper&&row(label('Category',cat),label('Needed',want)),!shopper&&newCat,
     !shopper&&storeBox,!shopper&&once,prep&&label('Drag step · 0 uses list setting',step),prep&&schedule,prep&&included,
     row(btn('Cancel',close),prep&&btn('Remove',async()=>{if(await DDControls.confirm('Remove this item from the reusable list?')){commit(p,o,n=>n.items=n.items.filter(a=>a.id!==i.id));close()}},'shDanger')));
   doneButton.onclick=save.onclick;
 }
 function reset(p){
   Object.assign(p.v,{filter:'all',store:'',schedule:edit(p)?'any':'',each:{},fold:{},hide:false});p.q='';redraw(p);
 }
 function storeStats(o,t){
   const s=S.totals(o.items.filter(i=>tagged(i,t.id)));
   return t.name+' · '+s.categories+' categories · '+s.pending+' left · '+s.complete+' done';
 }
 function filterSheet(p){
   const {v,model:o}=p,q=input(p.q);q.placeholder='Find items';
   const apply=()=>{p.q=q.value.trim();redraw(p);close()};
   q.onkeydown=e=>{if(e.key==='Enter')apply()};
   const change=(k,x)=>{v[k]=x;if(k==='filter')v.each={};apply()};
   const fold=val=>{v.fold={};if(val)for(const g of groups(p,o))v.fold[g.k]=true;apply()};
   show('View list',row(q,btn('Find',apply)),row(...filters.map(([k,t])=>btn(t,()=>change('filter',k),v.filter===k?'shPrimary':''))),
    label('Group by',select([['cat','Categories'],['tag','Store tags']],v.group,x=>change('group',x))),
    label('Trip filter',select(schedules,v.schedule,x=>change('schedule',x))),
    label('Order',select(orders,v.sort,x=>change('sort',x))),
    check('Hide completed groups',v.hide,x=>change('hide',x)),
    check('Include untagged items at every store',v.unassigned,x=>change('unassigned',x)),
    row(btn('Expand all',()=>fold(false)),btn('Collapse all',()=>fold(true)),btn('Reset filters',()=>{reset(p);close()})),
    heading('Choose a store'),o.stores.length>1&&btn('Choose several stores',()=>{
      const boxes=tagsFor(o).map(t=>[t.id,check(t.name,v.store.split(',').includes(t.id))]);
      show('Choose stores',...boxes.map(x=>x[1]),btn('Apply stores',()=>change('store',boxes.filter(x=>x[1].controlInput.checked).map(x=>x[0]).join(',')),'shPrimary'));
    }),hint('The same item can appear at several stores. The list counts it once.'),
    ...[{id:'',name:'All stores'},...tagsFor(o)].map(t=>btn(storeStats(o,t),()=>change('store',t.id),v.store===t.id?'shPrimary shWide':'shWide')));
 }
 function bindHeading(h,p,o,g){
   if(isShopper(p)||locked(p.id))return;
   let dest,timer,held=false,suppress=false,x,y;
   const reorder=edit(p)&&g.id&&g.id!=='-'&&p.v.sort==='custom';
   if(reorder)h.classList.add('shReorder');
   h.oncontextmenu=e=>e.preventDefault();
   h.onpointerdown=e=>{
     if(!e.isPrimary||e.button!==0)return;
     x=e.clientX;y=e.clientY;held=suppress=false;h.setPointerCapture(e.pointerId);
     timer=setTimeout(()=>{
       if(!h.isConnected)return;
       consumeRelease=true;held=true;h.classList.add('shHeld');pulse();
       if(!reorder){suppress=true;startBulk(p,g)}
     },460);
   };
   h.onpointermove=e=>{
     if(!h.hasPointerCapture(e.pointerId)||Math.hypot(e.clientX-x,e.clientY-y)<9)return;
     if(!held){clearTimeout(timer);suppress=true;return}
     if(!reorder)return;
     if(e.clientY<p.list.getBoundingClientRect().top+32)p.list.scrollTop-=16;
     if(e.clientY>p.list.getBoundingClientRect().bottom-32)p.list.scrollTop+=16;
     const el=document.elementFromPoint(e.clientX,e.clientY)?.closest('.shSection');
     if(!el||!p.list.contains(el))return;
     dest?.classList.remove('shDrop');dest=el;dest.classList.add('shDrop');
   };
   const cancel=()=>{clearTimeout(timer);h.classList.remove('shHeld');dest?.classList.remove('shDrop');dest=null;held=false};
   h.onpointercancel=cancel;
   h.onpointerup=safe(()=>{
     const was=held,target=dest?.dataset.id;cancel();
     if(!was||!h.isConnected)return;
     suppress=true;
     if(target&&target!==g.id&&target!=='-')move(p,o,g,target);
     else if(target===undefined)startBulk(p,g);
   });
   h.addEventListener('click',e=>{if(suppress){suppress=false;e.stopImmediatePropagation();e.preventDefault()}},true);
 }
 function move(p,o,g,target){
   commit(p,o,n=>{
     const cat=p.v.group==='cat',a=cat?n.cats:n.stores,store=cat&&n.stores.find(t=>t.id===p.v.store);
     const order=[...new Set([...(store?.order||[]),...a.map(x=>x.id)])];
     const at=order.indexOf(target);if(at<0)return;
     order.splice(order.indexOf(g.id),1);order.splice(at,0,g.id);
     if(store)store.order=order;else a.sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));
   });
 }
 function groupOptions(p,g){
   const {model:o,v}=p,byCat=v.group==='cat',mutable=g.id&&g.id!=='-'&&edit(p);
   const name=input(g.name,'text',80);
   const store=select([['','None'],...o.stores.map(t=>[t.id,t.name])],g.tags?.[0]||'');
   const each=select([['','Use list setting'],...filters],v.each[g.k]||'',val=>{v.each[g.k]=val;redraw(p);close()});
   const list=groups(p,o).filter(h=>h.id&&h.id!=='-'),pos=list.findIndex(h=>h.id===g.id);
   const shift=d=>{v.sort='custom';move(p,o,g,list[pos+d].id);close()};
   show(g.name,label('Show in this group',each),
     byCat?btn('Compare category',()=>sourcing.plan(p,g.items)):g.id!=='-'&&row(btn('Finish store',()=>sourcing.finish(p,g.id)),mutable&&btn('Website & branch',()=>sourcing.stores(p,g))),
     !locked(p.id)&&!isShopper(p)&&row(btn('Assign items',()=>startBulk(p,g)),btn('Pin for new items',()=>{p[byCat?'pinCat':'pinStore']=g.id;redraw(p);close()})),
     !locked(p.id)&&btn('Snooze this group',()=>{
       commit(p,o,n=>{for(const i of n.items)if(g.items.some(x=>x.id===i.id)&&S.active(i)&&!S.done(i)){i.skip=true;i.by=mine(p)}});close();
     }),mutable&&label('Name',name),mutable&&byCat&&label('Default store for new items',store),
     mutable&&row(pos>0&&btn('Earlier',()=>shift(-1)),pos>=0&&pos<list.length-1&&btn('Later',()=>shift(1))),
     mutable&&row(btn('Save group',()=>{
       commit(p,o,n=>{
         const a=byCat?n.cats:n.stores,x=a.find(c=>c.id===g.id);
         if(!name.value.trim()||a.some(c=>x!==c&&S.key(c.name)===S.key(name.value)))throw Error('Choose a unique name.');
         x.name=name.value.trim();if(byCat)x.tags=store.value?[store.value]:[];
       });close();
     },'shPrimary'),btn('Remove group',async()=>{
       if(!await DDControls.confirm('Remove this group and keep its items?'))return;
       commit(p,o,n=>{
         if(byCat){
           n.removed.push(g.id);n.cats=n.cats.filter(c=>c.id!==g.id);
           for(const i of [...n.items,...n.learn])if(i.cat===g.id)i.cat='';
           for(const t of n.stores)if(t.order)t.order=t.order.filter(k=>k!==g.id);
         }else{
           for(const i of n.items)for(const k of ['offers','alloc','picks'])if(i[k])i[k]=i[k].filter(a=>a.id!==g.id);
           n.stores=n.stores.filter(t=>t.id!==g.id);
           for(const i of [...n.items,...n.learn,...n.cats])for(const k of ['tags','last','temp'])if(i[k])i[k]=i[k].filter(t=>t!==g.id);
         }
       });close();
     },'shDanger')));
 }
 function manage(p,store){
   const {model:o,v}=p;
   const name=input('','text',80);name.placeholder=store?'Store name':'Category name';
   const add=btn('Add',()=>{if(!name.value.trim())return;commit(p,o,n=>S.group(n,name.value,store));manage(p,store)},'shPrimary');
   const perm=check('Permanent assignments',false);
   const apply=t=>startBulk(p,t,store?'tag':'cat',store&&perm.controlInput.checked);
   const rows=(store?o.stores:o.cats).map(g=>{
     const options=()=>{v.group=store?'tag':'cat';redraw(p);groupOptions(p,{...g,k:v.group+':'+g.id,items:o.items.filter(i=>store?tagged(i,g.id):i.cat===g.id)})};
     return row(btn(store?storeStats(o,g):g.name,()=>apply(g),'shWide'),edit(p)&&btn('•••',options,'','Edit '+g.name));
   });
   async function clear(all){
     if(!await DDControls.confirm(all?'Clear permanent, previous and temporary store assignments?':'Restore usual stores for every item?'))return;
     commit(p,o,n=>{
       for(const x of n.items){x.temp=null;delete x.alloc;if(all){x.tags=[];x.last=[]}}
       if(all)for(const x of [...n.cats,...n.learn])x.tags=[];
     });close();
   }
   show(store?'Store tags':'Categories',store&&btn('Store details & retailers',()=>sourcing.setup(p),'shPrimary'),row(name,add),hint('Choose a destination, select items and tap Apply. Use Edit mode for group settings.'),store&&perm,...rows,
     store&&row(btn('Clear trip tags',()=>clear(false)),edit(p)&&btn('Clear all tags',()=>clear(true),'shDanger')));
 }
 async function startTrip(p,auto=false){
   const o=p.model;
   if(!auto&&!await DDControls.confirm('Start the next trip? Collected quantities reset, temporary stores clear and one-off items leave the list.'))return;
   commit(p,o,n=>{
     S.next(n,Date.now(),today());
     while(n.past.length&&new TextEncoder().encode(JSON.stringify(n)).length>250000)n.past.pop();
   });
   reset(p);close();toast('Trip '+p.model.num+' ready');
 }
 function checkReset(p){
   const o=p.model;
   if(p.bulk||!o.reset||p.source!==doc(p.id).text||isShopper(p)||locked(p.id)||Date.now()<o.start+o.reset*3600000)return;
   if(core.panes[p.id].classList.contains('hidden')||document.hidden)return;
   if(p.head.querySelector('.shDue')||sheet.open)return;
   const due=btn('Next trip due · Review',()=>{p.v.mode='edit';reset(p);tripSettings(p)},'shDue');p.head.append(due);
   if(get('defer:'+p.key,null)!==o.trip&&(!o.items.some(i=>i.got||i.skip)||o.items.filter(S.active).every(S.done)||get('auto:'+p.key,false))){
     setTimeout(safe(()=>{if(p.model===o&&p.source===doc(p.id).text&&!sheet.open&&!p.bulk&&!locked(p.id))return startTrip(p,true)}),50);
   }
 }
 setInterval(()=>{for(const p of Object.values(slots))checkReset(p)},60000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)for(const p of Object.values(slots))checkReset(p)});
 function tripSettings(p){
   const o=p.model,resetHours=input(o.reset,'number'),keep=input(o.keep,'number'),step=input(o.step,'number');
   const carry=check('Keep outstanding items due next trip',o.carry);
   const force=check('Reset unfinished trips automatically on this device',get('auto:'+p.key,false));
   show('Trip '+o.num,btn('Start next trip',()=>startTrip(p),'shPrimary'),heading('Automatic restoration'),
     label('Hours between trips · 0 for manual',resetHours),
     row(...[24,168,336].map((v,i)=>btn(['Daily','Weekly','Fortnightly'][i],()=>resetHours.value=v))),
     hint('Checked when this list opens or resumes. Unfinished trips wait for review unless enabled below.'),force,carry,
     label('Saved trips · 0 disables history, up to 50',keep),hint('Oldest trips also expire as the document approaches its size limit. Shared revision history is separate.'),
     label('Default drag step',step),btn('Save trip settings',async()=>{
       const k=number(keep,0,50);
       if(k<o.past.length&&!await DDControls.confirm('Discard older trip records beyond this limit?'))return;
       commit(p,o,n=>{n.keep=k;n.past=n.past.slice(0,k);n.reset=number(resetHours,0,87600);n.step=number(step,1);n.carry=carry.controlInput.checked});
       set('auto:'+p.key,force.controlInput.checked);close();p.head.querySelector('.shDue')?.remove();checkReset(p);
     },'shPrimary'));
 }
 function past(p){
   const o=p.model;
   show('Previous trips',!o.past.length&&hint(o.keep?'Completed trips appear here.':'History is off.'),
     ...o.past.map(t=>{
       const a=S.totals(t.items);
       return btn('Trip '+t.num+' · '+new Date(t.end).toLocaleDateString()+' · '+a.complete+' collected',()=>{
         const text=node('pre','shSummary',t.items.map(i=>(i.skip?'Skipped':!i.due?'Not due':i.got+'/'+i.want)+'   '+i.name+(i.picks||[]).map(a=>'  '+(M.by(o.stores,a.id)?.name||'Store')+' ×'+a.got+(a.paid!=null?' @ '+a.paid:'')).join('')).join('\n'));
         show('Trip '+t.num,hint(new Date(t.start).toLocaleString()+' – '+new Date(t.end).toLocaleString()),text,
           btn('Restore as new device list',()=>copyOpen(p,S.encode({...o,items:t.items,trip:S.uid(),past:[],num:1,start:Date.now()}),' · Trip '+t.num)));
       },'shWide')
     }));
 }
 async function copyOpen(p,body,suffix,links=null){
   const id=p.id,d=doc(id);
   const ref=S.uid(),row=await deviceNotes.change(ref,()=>({id:ref,title:d.name.slice(0,125)+suffix,body,links,account:null,rev:0,dirty:false,updated:Date.now()}));
   close();
   if(doc(id)===d)await editorLibrary.open(row);
 }
 function convert(id){
   const d=doc(id),o=read(id),model=o||S.parse(d.text),text=o?S.plain(o):S.plain(model);
   const preview=node('textarea','shPreview');preview.value=text;preview.readOnly=true;
   const output=()=>o?text:S.encode(model),suffix=o?' · Text':' · Shopping';
   const copy=btn('Create device copy',()=>copyOpen({id},output(),suffix),'shPrimary');
   const convert=btn('Convert & save backup',async()=>{
     if(d!==doc(id))throw Error('Reopen conversion for the current version.');
     const updated=output();await d.writing;if(d.writeError)throw Error(d.writeError);
     if(!await DDControls.confirm('Replace this document and keep a separate device backup? Synced changes affect everyone with access.'))return;
     const ref=S.uid();
     await deviceNotes.change(ref,()=>({id:ref,title:d.name.slice(0,130)+' · Backup',body:d.text,links:d.links,account:null,rev:0,dirty:false,updated:Date.now()}));
     const target=d.library||S.uid();
     const row=await deviceNotes.change(target,n=>{
       if(d!==doc(id)||d.library&&(!n||n.body!==d.text||n.title!==d.name||n.role==='view'||n.role==='shopper'))throw Error('Document changed. Check the latest copy.');
       return {...(n||{id:target,account:null,rev:0}),title:d.name,body:updated,links:null,recent:null,rollback:false,dirty:!!n?.account,updated:Date.now()};
     });
     close();
     if(doc(3-id)?.library===target)core.loadLibrary(3-id,await deviceNotes.get(ref));
     core.loadLibrary(id,row);core.renderView();core.setActivePane(id);
     if(row.account)window.dispatchEvent(new CustomEvent('notebook-edited',{detail:{linked:true}}));
     toast('Converted · Backup in Notebook');
   });
   show(o?'Plain text':'Shopping list preview',
     hint(o?'Text includes quantities and store labels. Schedules, history and permanent settings stay with the shopping list.':'Use one item per line, ## headings, #Store, and a final x2 for two. Sizes such as 3L stay in the name. Linked passages stay with the original.'),
     preview,row(copy,!d.links&&!d.handle&&!d.copyOnly&&!['shopper','view'].includes(d.role)&&!locked(id)&&convert));
 }
 let wake;
 async function keepAwake(){
   if(!settings.awake||document.hidden||!Object.values(slots).some(p=>!core.panes[p.id].classList.contains('hidden'))){
     await wake?.release();wake=null;return;
   }
   if(navigator.wakeLock&&(!wake||wake.released))try{wake=await navigator.wakeLock.request('screen')}catch{toast('Screen wake lock unavailable')}
 }
 document.addEventListener('visibilitychange',keepAwake);
 function updateBadge(){
   const p=Object.values(slots).find(p=>p.key===settings.preferred);
   if(!p||!settings.badge||!navigator.setAppBadge)return;
   const n=S.totals(p.model.items).pending;
   (n?navigator.setAppBadge(n):navigator.clearAppBadge()).catch(()=>{});
 }
 function preferences(p){
   const toggle=(title,k)=>check(title,settings[k],v=>{pref(k,v);for(const x of Object.values(slots)){x.signature=null}render()});
   const custom=input(settings.steps||10,'number');custom.min=2;custom.max=40;
   const precise=label('Steps per screen · 2 to 40',custom);
   precise.hidden=[6,10,20].includes(settings.steps??10);
   custom.onchange=safe(()=>pref('steps',number(custom,2,40)));
   const speed=select([[6,'Fine · 6'],[10,'Standard · 10'],[20,'Fast · 20'],['custom','Custom']],precise.hidden?settings.steps??10:'custom',v=>{
     precise.hidden=v!=='custom';if(precise.hidden)pref('steps',Number(v));else custom.focus();
   });
   show('Controls & display',label('Quantity steps per screen',speed),precise,
      label('Hide completed after',select([[0,'Immediately'],[1200,'1.2 seconds'],[3000,'3 seconds']],settings.delay??1200,v=>pref('delay',+v))),
      label('Recent actions per list · up to 24 hours',select([[50,'50'],[100,'100'],[200,'200'],[500,'500']],settings.capacity??200,v=>{pref('capacity',+v);buttons()})),
      navigator.vibrate&&toggle('Vibrate on quantity changes','haptic'),toggle('Reverse vertical quantity drag','reverse'),toggle('Hide multiplier indicator','noFactor'),
      check('Show purchases by others until I acknowledge them',get('ack:'+mine(p),false),x=>{set('ack:'+mine(p),x);for(const b of Object.values(slots))b.signature=null;render()}),toggle('Larger circles','big'),
      toggle('Quantity on the left','left'),toggle('Compact rows','dense'),
      navigator.wakeLock&&check('Keep screen awake with a list open',settings.awake,v=>{pref('awake',v);keepAwake()}),
      check('Open this device list on launch',settings.preferred===p.key,v=>{pref('preferred',v?p.key:null);if(!v)navigator.clearAppBadge?.().catch(()=>{})}),
      navigator.setAppBadge&&check('Badge preferred list with remaining count',settings.badge,async v=>{
        pref('badge',v);if(!v)await navigator.clearAppBadge();
        else{pref('preferred',p.key);if(window.Notification?.permission==='default')await Notification.requestPermission();updateBadge()}
      }),hint('Layout and visibility are private to this browser. A badge updates while the preferred list is open on supported devices.'));
 }
 function options(p){
   show('Shopping options',hint(doc(p.id).name+' · Trip '+p.model.num),
     btn('Controls & display',()=>preferences(p)),btn('Prices & swipes',()=>sourcing.preferences()),
     !locked(p.id)&&!isShopper(p)&&btn('Trip settings & reset',()=>tripSettings(p)),
     btn('Copy current trip only',()=>copyOpen(p,S.encode(S.tripCopy(p.model)),' · Current trip')),
     hint('A trip copy leaves out old trips, hidden items, saved suggestions and schedules. Sync this copy to share it separately.'),
     heading('Using the list'),hint('Tap a circle for all, tap quantity for one or hold for exact entry. Drag up to collect and down to reduce. From zero, drag down to set the target. Slide '+(settings.left?'right':'left')+' for ×10, ×100 or ×1000.'),
     hint('Tap Categories or Tags to switch groups. Tap totals to filter. Hold a heading to assign items. In Edit with custom ordering, hold and move a heading to reorder it.'),
     hint('Hold Undo to review recent changes. Use Lock before handing over your phone.'),
     btn('View as text or convert',()=>convert(p.id)));
 }
 function menu(){
   const id=core.active,area=$('listCommands'),m=$('actions');
   area.replaceChildren();area.classList.toggle('shopTiles',has(id));
   function command(iconName,t,fn){
     const button=ib(iconName,t,()=>{m.close();return fn()});
     button.append(node('span','',t));return button;
   }
   if(!has(id)){
     area.append(command('list-checks','Convert to shopping list',()=>convert(id)));
     if(core.histories[id].canUndo()&&!core.editors[id].readOnly)area.append(command('time','Recent changes',()=>reviewTime(id)));
     return;
   }
   const p=view(id),a=S.totals(p.model.items);
   $('stats').textContent='Shopping · '+a.pending+' remaining · '+a.complete+' collected';
   $('modeHint').textContent='Tap totals to filter. Hold Undo to review recent changes.';
   if(p.bulk){area.append(command('tag','Choose destination',()=>chooseBulk(p)),command('x','Cancel assignments',()=>{endBulk(p);redraw(p)}));return}
   if(!locked(id)&&!isShopper(p)){
     area.append(command('tag','Store tags',()=>manage(p,true)),command('layers','Categories',()=>manage(p,false)),
       command('check-check','Assign items',()=>startBulk(p)),command('pencil',edit(p)?'Use list':'Prepare list',()=>{
         p.v.mode=edit(p)?'use':'edit';reset(p);
       }));
   }
   sourcing.menu(p,area,command);
   area.append(command('columns-2','Same list beside',()=>core.duplicate(id)),command('book-open','Previous trips',()=>past(p)));
   if(!locked(id)&&!isShopper(p))area.append(command('plus','Start next trip',()=>startTrip(p)));
   if(!locked(id)&&history(p).undo.length)area.append(command('time','Recent changes',()=>reviewTime(id)));
   area.append(command('sliders','Shopping options',()=>options(p)),command('file-text','View as text',()=>convert(id)));
 }
 return {render,menu,has,locked,buttons,undo,scroller:id=>slots[id]?.list,
   exportText:id=>core.downloadDocument(S.plain(read(id)),doc(id).name.replace(/\.txt$/i,'')+'.txt')};
}
