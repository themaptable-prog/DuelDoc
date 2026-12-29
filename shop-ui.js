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
 const slots={},undoLog=new Map(),today=()=>S.stamp(Date.now()-new Date().getTimezoneOffset()*60000);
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
 sheet.append(row(shTitle,btn('Done',close,'shPrimary')),panel,msg);document.body.append(sheet);
 function show(title,...a){
   shTitle.textContent=title;panel.replaceChildren(...a.filter(Boolean));msg.textContent='';
   if(!sheet.open)sheet.showModal();panel.scrollTop=0;
 }
 sheet.onclose=()=>{if(!sheet.open)panel.replaceChildren()};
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
     slots[id]={key,id,root,head,list,foot,v:opts,q:'',paint:'',draft:''};
     list.onscroll=()=>{if(core.linked)core.alignScroll(id)};
   }
   return slots[id];
 }
 const isShopper=p=>doc(p.id).role==='shopper',mine=p=>doc(p.id).badge||'local';
 const locked=(id=core.active)=>has(id)&&(doc(id).role==='view'||view(id).v.mode==='lock');
 const edit=p=>p.v.mode==='edit'&&!locked(p.id)&&!isShopper(p);
 function saveView(p){set(p.key+'-'+p.id,p.v)}
 function redraw(p){saveView(p);p.signature=null;render()}
 function history(p){
   if(!undoLog.has(p.key))undoLog.set(p.key,{undo:[],redo:[]});
   const log=undoLog.get(p.key);
   if(log.last!==doc(p.id).text){log.undo=[];log.redo=[];log.last=doc(p.id).text}
   return log;
 }
 function buttons(){
   const id=core.active;if(!has(id))return;
   const log=history(view(id));
   $('btnUndo').disabled=locked()||!log.undo.length;$('btnRedo').disabled=locked()||!log.redo.length;
   for(const k of ['btnUndo','btnRedo'])for(const b of document.querySelectorAll('[data-do='+k+']'))b.disabled=$(k).disabled;
 }
 function write(p,raw){
   const d=doc(p.id);if(p.key!==d.library)throw Error('Reopen this list.');
   for(const id of [1,2])if(doc(id)?.library===p.key){
     doc(id).text=core.editors[id].value=raw;doc(id).links=null;
     if(id!==p.id)core.documents[id]=d;
   }
   core.persistDocument(p.id);render();
 }
 function undo(redo){
   if(locked())return;
   const p=view(core.active),log=history(p),source=redo?log.redo:log.undo;
   if(!source.length)return;
   (redo?log.undo:log.redo).push(doc(p.id).text);
   log.last=source.pop();write(p,log.last);
 }
 function commit(p,o,fn){
   if(locked(p.id)||p.key!==doc(p.id).library)throw Error('This list is locked.');
   if(p.model!==o||doc(p.id).text!==p.source)throw Error('List updated. Reopen these controls.');
   const next=structuredClone(o);fn(next);
   const raw=S.encode(next);
   if(isShopper(p)&&!S.permitted(read(p.id),next,mine(p)))throw Error('Only editors can change the reusable list.');
   const log=history(p);log.undo.push(doc(p.id).text);if(log.undo.length>35)log.undo.shift();log.redo=[];log.last=raw;
   write(p,raw);
 }
 function mutate(p,o,i,fn){commit(p,o,n=>fn(n.items.find(x=>x.id===i.id),n))}
 function collect(p,o,i,value){mutate(p,o,i,x=>S.change(x,value,mine(p),today()))}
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
 function tagged(i,t){return !t||(t==='-'?!S.tags(i).length:S.tags(i).includes(t))}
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
     const shown=items.filter(i=>state==='all'||(state==='done'?S.done(i):!S.done(i)||pendingAck(p,i)));
     return {...g,k,items,shown,state,...stats};
   }).filter(g=>g.items.length&&(!v.hide||g.pending||g.items.some(i=>pendingAck(p,i)||!S.active(i))));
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
     const p=view(id),v=p.v;for(const k of ["big","left","dense"])p.root.classList.toggle(k,!!settings[k]);
     if(v.store)v.store=v.store.split(',').filter(t=>t==='-'||o.stores.some(s=>s.id===t)).join(',');
     if(p.paint&&!o.stores.some(t=>t.id===p.paint))p.paint='';

     p.signature=sig;p.source=d.text;
     p.model=isShopper(p)?o:S.defaults(o);
     if(isShopper(p)&&v.mode==='edit')v.mode='use';
     if(d.role==='view'||v.mode==='lock')p.paint='';
     paint(p);checkReset(p);
   }
   document.body.classList.toggle('listActive',has(core.active));
   document.body.classList.toggle('listOpen',any);
   buttons();updateBadge();keepAwake();
   window.dispatchEvent(new Event("dueldoc-layout"));
 }
 function paint(p){
   const {v,model:o,head,foot}=p,focus=foot.contains(document.activeElement);
   const mode=locked(p.id)?'lock':v.mode,modeName={lock:'Locked',use:'Use',edit:'Edit & prepare'}[mode];
   const cycle=ib({lock:'lock',use:'check',edit:'pencil'}[mode],modeName+' · Switch mode',()=>{
     v.mode=mode==='lock'?'use':mode==='use'&&!isShopper(p)?'edit':'lock';
     v.schedule=v.mode==='edit'?'any':'';v.filter='all';v.each={};p.paint='';redraw(p);
     toast(v.mode==='edit'?'Prepare · All scheduled and unscheduled items':v.mode==='lock'?'Locked · Browse only':'Shopping · Tap quantity to collect one');
   },'shMode '+mode);
   cycle.disabled=doc(p.id).role==='view';
   const group=btn(v.group==='cat'?'Categories':'Tags',()=>{v.group=v.group==='cat'?'tag':'cat';redraw(p)},'shGroup','Group by '+(v.group==='cat'?'tags':'categories'));
   const count=btn('',()=>filterSheet(p),'shCount','Filters and stores');p.count=count;
   head.replaceChildren(cycle,group,count,ib('settings','Shopping options',()=>options(p)));
   const chips=node('div','shChips');
   if(edit(p))chips.append(btn('Prep · '+schedules.find(([k])=>k===v.schedule)[1],()=>filterSheet(p)));
   if(v.store)chips.append(btn(tagsFor(o).filter(t=>v.store.split(',').includes(t.id)).map(t=>t.name).join(' + ')+' ×',()=>{v.store='';redraw(p)}));
   if(v.filter!=='all')chips.append(btn(filters.find(([k])=>k===v.filter)[1]+' ×',()=>{v.filter='all';redraw(p)}));
   if(v.schedule&&!edit(p))chips.append(btn(schedules.find(([k])=>k===v.schedule)[1]+' ×',()=>{v.schedule='';redraw(p)}));
   if(p.paint)chips.append(btn('Apply '+o.stores.find(t=>t.id===p.paint).name+' · Done',()=>{p.paint='';v.schedule=edit(p)?'any':'';redraw(p)},'shPrimary'));
   if(p.q)chips.append(btn('Find “'+p.q+'” ×',()=>{p.q='';redraw(p)}));
   if(chips.childElementCount)head.append(chips);
   renderItems(p);foot.replaceChildren();
   if(!locked(p.id)){
     const add=input(p.draft);add.placeholder=isShopper(p)?'Add once…':'Add item…';add.setAttribute('aria-label','Add item');add.enterKeyHint='next';
     const suggestions=node('div','shChips');
     const submit=()=>addItems(p,add.value,p.cat);
     add.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();safe(submit)()}};
     add.onpaste=e=>{const t=e.clipboardData.getData('text');if(t.includes('\n')){e.preventDefault();safe(()=>addItems(p,t))()}};
     add.oninput=()=>{
       p.draft=add.value;p.cat=undefined;suggestions.replaceChildren();
       const k=S.key(add.value);if(!k)return;
       const found=S.suggest(o,k);
       function choose(c){p.cat=c.id;for(const b of suggestions.children)b.classList.toggle('shPrimary',b.dataset.id===c.id);add.focus()}
       const options=catFor(o).sort((a,b)=>Number(b.id===found)-Number(a.id===found));
       for(const c of options){
         const b=btn(c.name,()=>choose(c),c.id===found?'shPrimary':'');b.dataset.id=c.id;suggestions.append(b);
       }
       for(const a of [...o.learn].reverse().filter(a=>S.key(a.name).startsWith(k)&&S.key(a.name)!==k).slice(0,2)){
         suggestions.prepend(btn(a.name,()=>{add.value=a.name;add.oninput();add.focus()}));
       }
     };
     foot.append(suggestions,row(add,ib('plus','Add to list',submit,'shPlus')));
     if(p.draft)add.oninput();if(focus)add.focus({preventScroll:true});
   }
 }
 function addItems(p,text,cat){
   const lines=text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
   if(!lines.length)return;
   const o=p.model;
   if(lines.some(n=>o.items.some(i=>S.key(i.name)===S.key(n)))&&!confirm('Already on this list. Add another entry?'))return;
   const draft=p.draft;p.draft='';p.cat=undefined;
   try{
     commit(p,o,n=>{
       for(const name of lines){
         const i=S.item(n,name,cat);
         if(isShopper(p)){i.once=true;i.by=mine(p)}
         if(p.v.store)i.temp=p.v.store.split(',').filter(t=>t!=='-');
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
   p.count.textContent=a.pending+' left · '+a.complete+' done';
   const blocks=groups(p,o);
   for(const g of blocks){
     const section=node('section','shSection'),head=node('div','shCategory');section.dataset.id=g.id;
     const toggle=btn('',()=>{v.fold[g.k]=!v.fold[g.k];redraw(p)},'shToggle',g.name+' · '+(v.fold[g.k]?'Expand':'Collapse'));
     toggle.setAttribute('aria-expanded',String(!v.fold[g.k]));
     toggle.append(node('span','shArrow',v.fold[g.k]?'›':'⌄'),node('strong','',g.name),node('small','',g.pending+' left · '+g.complete+' done'));
     if(edit(p)&&g.id&&g.id!=='-'&&v.sort==='custom')head.append(handle(p,o,g));
     head.append(toggle,btn('•••',()=>groupOptions(p,g),'shMore','Options for '+g.name));
     section.append(head);
     if(!v.fold[g.k])for(const i of g.shown)section.append(itemRow(p,o,i));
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
 function itemRow(p,o,i){
   const item=node('div','shItem'),ack=pendingAck(p,i),complete=S.done(i),off=!S.active(i),lock=locked(p.id);
   item.classList.toggle('shDone',complete);item.classList.toggle('shAck',ack);item.classList.toggle('shOff',off);
   const circle=btn('',()=>{
     if(ack)return remember(p,i);
     if(off)return mutate(p,o,i,x=>{x.skip=false;x.due=true;x.by=mine(p)});
     if(i.review)return exact(p,o,i);
     collect(p,o,i,complete?0:i.want);
   },'shCircle',ack?'Acknowledge '+i.name:off?'Include '+i.name:complete?'Restore '+i.name:'Collect '+i.name);
   circle.setAttribute('role','checkbox');circle.setAttribute('aria-checked',complete?'true':i.got?'mixed':'false');
   circle.disabled=lock||(!i.due&&(!edit(p)||isShopper(p)));
   const description=btn('',()=>{if(p.paint)return tagItem(p,o,i);if(!lock)itemOptions(p,o,i)},'shName');
   description.append(node('span','',i.name));
   const details=[i.review?'Check quantity':i.skip?'Snoozed':!i.due?'Unscheduled':ack?'Collected by '+i.by.slice(0,6).toUpperCase()+' · Tap circle to acknowledge':edit(p)&&i.schedule?'Scheduled':'',
     i.once?'Once':'',p.v.group==='cat'?o.stores.filter(t=>S.tags(i).includes(t.id)).map(t=>t.name).join(', '):o.cats.find(c=>c.id===i.cat)?.name];
   if(details.some(Boolean))description.append(node('small','',details.filter(Boolean).join(' · ')));
   if(!lock&&!isShopper(p)&&!p.paint)holdName(p,o,i,description);
   const qty=btn(i.got+' / '+i.want,()=>{},'shQty','Quantity for '+i.name);
   qty.disabled=lock||off;
   if(!qty.disabled)gesture(p,o,i,qty);
   item.append(circle,description,qty);
   if(p.paint){circle.disabled=true;qty.disabled=true;item.classList.add('shPainting');item.classList.toggle('shTagged',tagged(i,p.paint));item.onclick=safe(e=>{if(!e.target.closest('.shName'))tagItem(p,o,i)})}
   return item;
 }
 function tagItem(p,o,i){
   mutate(p,o,i,(x,n)=>{
     const a=new Set(S.tags(x));a.has(p.paint)?a.delete(p.paint):a.add(p.paint);
     if(p.permanent){x.tags=[...a];x.temp=null;S.learn(n,x)}
     else x.temp=[...a];
   });
 }
 function holdName(p,o,i,b){
   let timer;
   const cancel=()=>clearTimeout(timer);
   b.onpointerdown=()=>{timer=setTimeout(()=>{
     const field=input(i.name);field.className='shRename';b.replaceWith(field);field.focus();field.select();
     field.onblur=safe(()=>{if(!field.isConnected)return;const name=field.value.trim();
       if(name&&name!==i.name)mutate(p,o,i,(x,n)=>{x.name=name;S.learn(n,x)});else renderItems(p)});
     field.onkeydown=e=>{if(e.key==='Escape'){field.value=i.name;e.stopPropagation();field.blur()}if(e.key==='Enter')field.blur()};
   },520)};
   b.onpointerup=b.onpointercancel=b.onpointerleave=cancel;b.oncontextmenu=e=>e.preventDefault();
 }
 const track=node('div','shTrack'),bubble=node('output','shBubble');track.hidden=true;track.append(bubble);document.body.append(track);
 function gesture(p,o,i,b){
   let g,hold;
   const stop=()=>{clearTimeout(hold);track.hidden=true;g=null};
   b.oncontextmenu=e=>e.preventDefault();
   b.onclick=safe(e=>{if(e.detail===0)collect(p,o,i,i.got+1)});
   b.onkeydown=e=>{if(e.key==='F2'){e.preventDefault();exact(p,o,i)}};
   b.onpointerdown=e=>{
     if(!e.isPrimary||e.button!==0)return;
     e.preventDefault();b.setPointerCapture(e.pointerId);
     g={x:e.clientX,y:e.clientY,want:i.want,got:i.got,step:i.step||o.step};
     hold=setTimeout(()=>{stop();exact(p,o,i)},480);
   };
   b.onpointermove=e=>{
     if(!g)return;
     const dx=e.clientX-g.x,dy=e.clientY-g.y;
     if(Math.hypot(dx,dy)>6)clearTimeout(hold);
     const v=S.drag(g,dx,dy,settings.reverse);
     if(v===undefined)return;
     if(g.target==='want'&&isShopper(p))return;
     track.hidden=false;
     track.style.left=Math.max(10,Math.min(innerWidth-15,g.x))+'px';
     track.style.top=Math.max(8,Math.min(innerHeight-190,g.y-92))+'px';
     bubble.style.top=Math.max(0,Math.min(150,e.clientY-track.offsetTop-16))+'px';
     bubble.style.transform=g.x>172?'translateX(-105%)':'translateX(8px)';
     bubble.textContent=(g.target==='got'?'Collected ':'Need ')+v+(!settings.noFactor&&g.factor>1?' ×'+g.factor:'');
   };
   b.onpointercancel=b.onlostpointercapture=stop;
   b.onpointerup=safe(e=>{
     if(!g)return;
     const a=g;stop();
     if(!a.target){
       if(Math.hypot(e.clientX-a.x,e.clientY-a.y)<8)collect(p,o,i,i.got+1);
     }else if(a.target==='got')collect(p,o,i,a.value);
     else if(!isShopper(p))mutate(p,o,i,x=>x.want=a.value);
     else toast('Only editors can change the target');
   });
 }
 function exact(p,o,i){
   if(locked(p.id))return;
   let target='got';
   const field=input(i.got,'number'),amount=label('Collected',field);
   const swap=btn('Edit quantity needed',()=>{
     target=target==='got'?'want':'got';amount.firstChild.nodeValue=target==='got'?'Collected':'Quantity needed';
     swap.textContent=target==='got'?'Edit quantity needed':'Edit collected';field.value=i[target];field.focus();field.select();
   });
   const apply=btn('Save quantity',()=>{
     if(target==='got')collect(p,o,i,number(field));else mutate(p,o,i,x=>x.want=number(field,1));
     close();
   },'shPrimary');
   show(i.name,i.review&&hint('Two people changed this quantity. Confirm the total collected.'),amount,row(!isShopper(p)&&swap,apply));
   field.onkeydown=e=>{if(e.key==='Enter')apply.click()};field.focus();field.select();
 }
 function itemOptions(p,o,i){
   const shopper=isShopper(p),prep=edit(p);
   const name=input(i.name),cat=select(catFor(o).map(c=>[c.id,c.name]),i.cat);
   const want=input(i.want,'number'),step=input(i.step,'number'),once=check('This trip only',i.once);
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
   const use=a=>{for(const [id,l] of stores)l.controlInput.checked=a.includes(id)};
   permanent.controlInput.onchange=()=>use(permanent.controlInput.checked?i.tags:S.tags(i));
   const storeName=input('','text',80);storeName.placeholder='New store';
   storeBox.append(heading('Stores'),hint('This trip overrides the usual stores. Leave empty for Untagged.'),permanent,...stores.map(a=>a[1]),storeName,
     row(btn('Clear',()=>use([])),btn('Last used',()=>use(i.last)),btn('Usual',()=>use(i.tags))));
   const save=btn('Save item',()=>{
     if(!name.value.trim())throw Error('Add an item name.');
     mutate(p,o,i,(x,n)=>{
       x.name=name.value.trim();x.cat=S.group(n,newCat.value)||cat.value;x.want=number(want,1);x.once=once.controlInput.checked;
       const a=stores.filter(([,l])=>l.controlInput.checked).map(([id])=>id);
       if(storeName.value.trim())a.push(S.group(n,storeName.value,true));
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
       S.learn(n,x);
     });close();
   },'shPrimary');
   const snooze=btn(i.skip?'Restore for this trip':'Snooze until next trip',()=>{
     mutate(p,o,i,x=>{x.skip=!x.skip;x.by=mine(p)});close();
   });
   show(i.name,row(S.active(i)&&btn('Quantity',()=>exact(p,o,i)),i.due&&snooze),
     !shopper&&label('Name',name),!shopper&&row(label('Category',cat),label('Needed',want)),!shopper&&newCat,
     !shopper&&storeBox,!shopper&&once,prep&&label('Drag step · 0 uses list setting',step),prep&&schedule,prep&&included,
     !shopper&&row(save,prep&&btn('Remove',()=>{if(confirm('Remove this item from the reusable list?')){commit(p,o,n=>n.items=n.items.filter(a=>a.id!==i.id));close()}},'shDanger')));
 }
 function reset(p){
   Object.assign(p.v,{filter:'all',store:'',schedule:edit(p)?'any':'',each:{},fold:{},hide:false});p.q='';p.paint='';redraw(p);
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
 function handle(p,o,g){
   const h=btn('⠿',()=>groupOptions(p,g),'shHandle','Reorder '+g.name);
   let dest;
   h.onpointerdown=e=>{dest=null;h.setPointerCapture(e.pointerId)};
   h.onpointermove=e=>{
     if(!h.hasPointerCapture(e.pointerId))return;
     if(e.clientY<p.list.getBoundingClientRect().top+32)p.list.scrollTop-=16;
     if(e.clientY>p.list.getBoundingClientRect().bottom-32)p.list.scrollTop+=16;
     const el=document.elementFromPoint(e.clientX,e.clientY)?.closest('.shSection');
     if(!el||!p.list.contains(el))return;
     dest?.classList.remove('shDrop');dest=el;dest.classList.add('shDrop');
   };
   h.onpointercancel=()=>{dest?.classList.remove('shDrop');dest=null};
   h.onpointerup=safe(()=>{
     dest?.classList.remove('shDrop');
     if(dest?.dataset.id&&dest.dataset.id!==g.id&&dest.dataset.id!=='-'){
       move(p,o,g,dest.dataset.id);dest=null;
     }
   });
   return h;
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
     },'shPrimary'),btn('Remove group',()=>{
       if(!confirm('Remove this group and keep its items?'))return;
       commit(p,o,n=>{
         if(byCat){
           n.removed.push(g.id);n.cats=n.cats.filter(c=>c.id!==g.id);
           for(const i of [...n.items,...n.learn])if(i.cat===g.id)i.cat='';
           for(const t of n.stores)if(t.order)t.order=t.order.filter(k=>k!==g.id);
         }else{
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
   function apply(t){
     p.paint=t.id;p.permanent=perm.controlInput.checked;v.store='';v.group='cat';v.schedule='any';v.filter='all';v.each={};v.fold={};v.hide=false;p.q='';redraw(p);close();
   }
   const rows=(store?o.stores:o.cats).map(g=>{
     const options=()=>{v.group=store?'tag':'cat';redraw(p);groupOptions(p,{...g,k:v.group+':'+g.id,items:o.items.filter(i=>store?tagged(i,g.id):i.cat===g.id)})};
     return row(btn(store?storeStats(o,g):g.name,store?()=>apply(g):options,'shWide'),edit(p)&&btn('•••',options,'','Edit '+g.name));
   });
   function clear(all){
     if(!confirm(all?'Clear permanent, previous and temporary store assignments?':'Restore usual stores for every item?'))return;
     commit(p,o,n=>{
       for(const x of n.items){x.temp=null;if(all){x.tags=[];x.last=[]}}
       if(all)for(const x of [...n.cats,...n.learn])x.tags=[];
     });close();
   }
   show(store?'Store tags':'Categories',row(name,add),store&&hint('Select a store and tap names to apply or remove it. Untagged always means no current store.'),store&&perm,...rows,
     store&&row(btn('Clear trip tags',()=>clear(false)),edit(p)&&btn('Clear all tags',()=>clear(true),'shDanger')));
 }
 function startTrip(p,auto=false){
   const o=p.model;
   if(!auto&&!confirm('Start the next trip? Collected quantities reset, temporary stores clear and one-off items leave the list.'))return;
   commit(p,o,n=>{
     S.next(n,Date.now(),today());
     while(n.past.length&&new TextEncoder().encode(JSON.stringify(n)).length>250000)n.past.pop();
   });
   reset(p);close();toast('Trip '+p.model.num+' ready');
 }
 function checkReset(p){
   const o=p.model;
   if(!o.reset||p.source!==doc(p.id).text||isShopper(p)||locked(p.id)||Date.now()<o.start+o.reset*3600000)return;
   if(core.panes[p.id].classList.contains('hidden')||document.hidden)return;
   if(p.head.querySelector('.shDue')||sheet.open)return;
   const due=btn('Next trip due · Review',()=>{p.v.mode='edit';reset(p);tripSettings(p)},'shDue');p.head.append(due);
   if(!o.items.some(i=>i.got||i.skip)||o.items.filter(S.active).every(S.done)||get('auto:'+p.key,false)){
     setTimeout(safe(()=>{if(p.model===o&&p.source===doc(p.id).text&&!sheet.open&&!locked(p.id))startTrip(p,true)}),50);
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
     label('Default drag step',step),btn('Save trip settings',()=>{
       const k=number(keep,0,50);
       if(k<o.past.length&&!confirm('Discard older trip records beyond this limit?'))return;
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
         const text=node('pre','shSummary',t.items.map(i=>(i.skip?'Skipped':!i.due?'Not due':i.got+'/'+i.want)+'   '+i.name).join('\n'));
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
     if(!confirm('Replace this document and keep a separate device backup? Synced changes affect everyone with access.'))return;
     const ref=S.uid();
     await deviceNotes.change(ref,()=>({id:ref,title:d.name.slice(0,130)+' · Backup',body:d.text,links:d.links,account:null,rev:0,dirty:false,updated:Date.now()}));
     const target=d.library||S.uid();
     const row=await deviceNotes.change(target,n=>{
       if(d!==doc(id)||d.library&&(!n||n.body!==d.text||n.title!==d.name||n.role==='view'||n.role==='shopper'))throw Error('Document changed. Check the latest copy.');
       return {...(n||{id:target,account:null,rev:0}),title:d.name,body:updated,links:null,dirty:!!n?.account,updated:Date.now()};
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
   show('Shopping preferences',toggle('Reverse vertical quantity drag','reverse'),toggle('Hide multiplier indicator','noFactor'),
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
   const o=p.model;
   show('Shopping · Trip '+o.num,hint(doc(p.id).name),
     row(btn('Filters & stores',()=>filterSheet(p)),btn('Preferences',()=>preferences(p))),
     !locked(p.id)&&!isShopper(p)&&row(btn('Store tags',()=>manage(p,true)),edit(p)&&btn('Categories',()=>manage(p,false))),
     row(btn('Open same list beside',async()=>{close();await core.duplicate(p.id)}),btn('Previous trips',()=>past(p))),
     edit(p)&&btn('Trip settings & reset',()=>tripSettings(p),'shPrimary'),
     !edit(p)&&!isShopper(p)&&doc(p.id).role!=='view'&&btn('Prepare list',()=>{p.v.mode='edit';reset(p);close()},'shPrimary'),
     btn('Copy current trip only',()=>{
       const clean=S.tripCopy(o);
       return copyOpen(p,S.encode(clean),' · Current trip');
     }),hint('A trip copy leaves out old trips, hidden items, saved suggestions and schedules. Sync this copy to share it separately.'),
     heading('Using the list'),hint('Tap a circle to collect all. Tap the number for one. Hold it for exact entry. Drag up to collect and down to reduce. From zero, drag down to set the target. Slide left for ×10, ×100 or ×1000.'),
     hint('Cycle the mode icon through Use, Edit and Lock. In Edit, open an item to schedule it. Hold a name to rename. Tap the group label to switch between categories and store tags.'),
     btn('View as text or convert',()=>convert(p.id)));
 }
 function menu(){
   const id=core.active,area=$('listCommands'),m=$('actions');
   area.replaceChildren();
   function command(t,fn){return btn(t,()=>{m.close();return fn()})}
   if(!has(id)){area.append(command('Convert to shopping list',()=>convert(id)));return}
   const p=view(id),a=S.totals(p.model.items);
   $('stats').textContent='Shopping · '+a.pending+' remaining · '+a.complete+' collected';
   $('modeHint').textContent='Tap the circle for all or the quantity for one. Hold a number for exact entry.';
   area.append(command('Shopping options',()=>options(p)),command('Filters & stores',()=>filterSheet(p)),
     command('Same list beside',()=>core.duplicate(id)),command('View as text',()=>convert(id)));
 }
 return {render,menu,has,locked,buttons,undo,scroller:id=>slots[id]?.list,
   exportText:id=>core.downloadDocument(S.plain(read(id)),doc(id).name.replace(/\.txt$/i,'')+'.txt')};
}
