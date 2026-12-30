// Shopping-specific panels. Keep all accepted choices in the normal versioned document.
function mountSourcing(ui){
 const {S,doc,node,btn,ib,row,label,input,number,select,check,hint,heading,show,sheet,close,safe,
   commit,mutate,locked,isShopper,mine,today,settings,pref,toast,redraw,slots,get,set,saveWith,
   suppress,scope,startBulk,groupOptions,itemOptions,filterSheet,remember,pendingAck}=ui;
 const M=S.market,can=p=>!locked(p.id)&&!isShopper(p),editable=p=>!locked(p.id);
 const display=t=>t.name+(t.branch?' · '+t.branch:'');
 const storeName=(o,id)=>o.stores.find(t=>t.id===id)?.name||'Other';
 const format=v=>v==null?'—':v.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:4,useGrouping:false});
 const when=t=>new Date(t).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
 const stock=[['','Unknown'],['here','Available'],['low','Low stock'],['missing','Unavailable here']];
 const stockName=s=>s==='never'?'Not stocked':stock.find(x=>x[0]===s)?.[1]||'Unknown';
 const box=(...a)=>{const n=node('div','mkBox');n.append(...a.filter(Boolean));return n};
 const amount=v=>{const a=input(v??'','text',15);a.inputMode='decimal';a.placeholder='—';return a};
 const note=(name,run,sub='',tag='')=>{
   const b=btn('',run,'mkLine');b.append(node('strong','',name));
   if(tag)b.append(node('b','',tag));
   if(sub)b.append(node('small','',sub));return b;
 };
 function checkedURL(value){
   if(!value.trim())return '';
   const clean=M.url(value.trim());if(!clean)throw Error('Enter a complete https:// link without credentials.');
   return clean;
 }
 function link(title,value){
   const href=M.url(value);if(!href)return null;
   const a=node('a','mkLink',title);a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';return a;
 }
 const domains={coles:'coles.com.au',woolworths:'woolworths.com.au',aldi:'aldi.com.au',iga:'igashop.com.au'};
 function manual(t,q){
   const host=domains[M.chain(t)]||(t.home&&new URL(t.home).hostname);
   if(!host)return null;
   return link('Search website ↗','https://duckduckgo.com/?q='+encodeURIComponent('site:'+host+' '+q));
 }
 const plans=(i,id)=>M.by(M.route(i).result,id)?.n||0;
 function here(p,i,t){
   const a=t||p.v.store||'';
   if(a&&a!=='-'&&!a.includes(','))return a;
   const ids=S.tags(i);
   return ids.length===1&&!i.alloc?.length?ids[0]:'';
 }
 function localCount(i,id){
   const got=M.pick(i,id).got,plan=plans(i,id);
   return {got,want:got+(i.alloc?.length?plan:M.left(i)),plan};
 }
 function stores(p,t){
   const o=p.model;
   const name=input(t?.name||'','text',80),branch=input(t?.branch||'','text',80),home=input(t?.home||'','url',1000);
   const retailer=select([['','Other'],...Object.entries(M.chains)],t?M.chain(t):'');
   const favorite=check('Prefer this store',t?.preferred);
   function save(){
     if(!can(p))throw Error('Editor access required.');
     const text=name.value.trim();
     if(!text||o.stores.some(s=>s.id!==t?.id&&S.key(s.name)===S.key(text)))throw Error('Give this store a unique name.');
     const url=checkedURL(home.value);
     commit(p,o,n=>{
       const dest=t?M.by(n.stores,t.id):{id:S.uid()};
       Object.assign(dest,{name:text,branch:branch.value.trim(),chain:retailer.value,preferred:favorite.controlInput.checked});
       if(url)dest.home=url;else delete dest.home;
       if(!t)n.stores.push(dest);
     });close();
   }
   retailer.onchange=()=>{
     if(!retailer.value)return;
     if(!name.value||Object.values(M.chains).includes(name.value))name.value=M.chains[retailer.value];
     home.value='https://www.'+domains[retailer.value]+'/';
   };
   show(t?'Store details':'New store',label('Retailer',retailer),label('List name',name),label('Branch · optional',branch),
     label('Store website',home),favorite,hint('Branch stays in the list. For two branches use different list names.'),btn('Cancel',close));
   saveWith(save);
 }
 function setup(p){
   const o=p.model,missing=Object.keys(M.chains).filter(k=>!o.stores.some(t=>M.chain(t)===k));
   show('Store details',hint('Choose a retailer for product searches. Websites and branches are optional.'),
     can(p)&&missing.length&&btn('Add '+missing.map(k=>M.chains[k]).join(', '),()=>{
       commit(p,o,n=>{for(const k of missing){
         const id=S.group(n,M.chains[k],true);
         Object.assign(M.by(n.stores,id),{chain:k,home:'https://www.'+domains[k]+'/'});
       }});close();
     },'shPrimary'),can(p)&&btn('New store',()=>stores(p)),...o.stores.map(t=>note(display(t),()=>can(p)?stores(p,t):finish(p,t.id),M.chains[M.chain(t)]||'Manual',t.preferred?'Preferred':'')));
 }
 function compare(p,i){
   const o=p.model,route=M.route(i),active=S.active(i);
   const cost=id=>M.offer(i,id).price??Infinity;
   const choices=[...o.stores].sort((a,b)=>Number(M.unavailable(i,a.id))-Number(M.unavailable(i,b.id))||cost(a.id)-cost(b.id));
   show('Prices & stores',heading(i.name),hint(i.got+' of '+i.want+' collected'+(M.unassigned(i)?' · '+M.unassigned(i)+' without a store':'')+(i.alloc?.length?' · '+route.need+' unassigned':'')),
     !choices.length&&hint('Add a store to record prices, links and availability.'),
     row(can(p)&&btn('Stores',()=>setup(p)),can(p)&&active&&choices.length&&btn('Split quantity',()=>allocate(p,i),'shPrimary'),can(p)&&btn('Find products',()=>search(p,[i]))),
     ...choices.map(t=>{
       const a=M.offer(i,t.id),b=M.pick(i,t.id),n=plans(i,t.id);
       return note(display(t),()=>product(p,i,t),[a.name,stockName(M.status(i,t.id)),b.got?b.got+' collected':'',n?'Get '+n:'',b.limit!=null?'Stock '+b.limit:''].filter(Boolean).join(' · '),format(a.price));
     }));
 }
 function allocate(p,i){
   const o=p.model,existing=M.route(i).result,fields=[],total=heading('');
   function update(){
     const n=fields.reduce((s,x)=>s+(+x.q.value||0),0);
     total.textContent=n+' of '+M.left(i)+' allocated'+(n>M.left(i)?' · Over target':'');
   }
   for(const t of o.stores){
     const q=input(M.by(existing,t.id)?.n||0,'number');q.oninput=update;
     const capacity=M.capacity(i,t.id);
     fields.push({t,q,capacity,view:label(display(t)+' · '+M.pick(i,t.id).got+' collected · up to '+capacity+' more',q)});
   }
   update();
   show('Split quantity',heading(i.name),hint('Enter the amounts still to collect. The total updates across all stores.'),total,
     row(btn('Cheapest first',()=>{
       const plan=M.plan(o,[i]).rows[0]?.result||[];
       for(const f of fields)f.q.value=M.by(plan,f.t.id)?.n||0;
       update();
     }),btn('Clear',()=>{for(const f of fields)f.q.value=0;update()})),...fields.map(f=>f.view),btn('Cancel',close));
   saveWith(()=>{
     const result=fields.map(f=>({id:f.t.id,n:number(f.q,0,f.capacity)})).filter(a=>a.n);
     if(result.reduce((s,a)=>s+a.n,0)>M.left(i))throw Error('The split exceeds the remaining quantity.');
     mutate(p,o,i,x=>{if(result.length)M.allocate(x,result);else{delete x.alloc;x.temp=null}});close();
   });
 }
 function product(p,i,t,candidate=null,focusPaid=false){
   const o=p.model,id=t.id,a=M.offer(i,id),b=M.pick(i,id),editor=can(p),allowed=editable(p)&&S.active(i);
   const name=input(candidate?.name??a.name??''),url=input(candidate?.url??a.url??'','url',1000);
   const price=amount(a.price),paid=amount(b.paid),got=input(b.got,'number'),limit=input(b.limit??'','number');
   const code=input(candidate?.code??a.code??'','text',18);code.inputMode='numeric';
   const state=select(stock,b.state||''),excluded=check('This store does not carry it',a.excluded);
   const links=(a.alt||[]).map(s=>input(s,'url',1000)),alt=node('div','mkStack');
   function refresh(){
     alt.replaceChildren(...links.map((f,j)=>row(f,link('Open ↗',f.value),btn('Remove',()=>{links.splice(j,1);refresh()}))));
   }
   refresh();
   const rec=(a.history||[]).filter(x=>x.time>=M.cutoff());
   const extras=node('details','mkDetails');extras.append(node('summary','','Previous prices · '+rec.length),
     hint('Up to three earlier prices in the last six months.'),...rec.map(x=>hint(format(x.value)+' · '+when(x.time))));
   const details=node('details','mkDetails');
   details.append(node('summary','','Alternative product links'),alt,btn('Add alternative',()=>{if(links.length>=6)throw Error('Six links already saved.');links.push(input('','url',1000));refresh()}));
   const current=link('Product ↗',url.value);
   const query=input(i.name.slice(0,100),'text',100);const manualArea=node('details','mkDetails');
   const openSearch=node('div','shRow');
   query.oninput=()=>openSearch.replaceChildren(...[manual(t,query.value),link('Store ↗',t.home)].filter(Boolean));query.oninput();
   manualArea.append(node('summary','','Manual website search'),hint('External links open in your normal browser. Its cookies may apply. Copy the link into a private window if preferred.'),query,openSearch);
   const paidArea=node('details','mkDetails');paidArea.open=focusPaid||!!settings.paid;
   paidArea.append(node('summary','','Purchase price'),label('Paid per pack · this trip',paid));
   const stamp=hint([a.checked?'Match reviewed '+when(a.checked):'',a.priceAt?'Price saved '+when(a.priceAt):'',b.time?'Store updated '+when(b.time):''].filter(Boolean).join(' · '));
   const priceGuess=candidate?.hint!=null&&btn('Use suggested '+format(candidate.hint),()=>{price.value=candidate.hint;price.dispatchEvent(new Event('input',{bubbles:true}))});
   show(display(t),heading(i.name),candidate&&hint('Check the pack and product. Search prices are unverified. Existing prices stay until you change them.'),
     editor?row(label('Price per pack',price),priceGuess):hint('Price '+format(a.price)),stamp,extras,
     allowed?box(heading('This trip'),label('Availability',state),row(label('Collected here',got),label('Stock including collected',limit)),paidArea):hint(stockName(M.status(i,id))+' · '+b.got+' collected here'),
     editor&&excluded,editor?label('Product name',name):hint(a.name||''),editor&&label('Product URL',url),current,
     editor&&row(label('Barcode',code),ib('scan','Scan barcode',()=>scan(raw=>{code.value=raw;code.dispatchEvent(new Event('input',{bubbles:true}))}))),
     editor&&details,!editor&&row(...(a.alt||[]).map((s,j)=>link('Alternative '+(j+1),s))),
     manualArea,editor&&btn('Search this retailer',()=>search(p,[i],[t])),btn('Cancel',close));
   if(!editor&&!allowed)return;
   saveWith(()=>{
     const newGot=allowed?number(got):b.got,cap=limit.value===''?undefined:number(limit);
     const bought=M.decimal(paid.value);
     if(allowed&&cap!=null&&cap<newGot)throw Error('Stock cannot be below the amount already collected here.');
     if(allowed&&excluded.controlInput.checked&&['here','low'].includes(state.value))throw Error('Change availability or clear “does not carry it”.');
     mutate(p,o,i,x=>{
       if(editor){
         const entry={...a};
         for(const [k,v] of [['name',name.value.trim()],['url',checkedURL(url.value)],['code',M.barcode(code.value)]]){
           if(v)entry[k]=v;else delete entry[k];
         }
         if(code.value.trim()&&!entry.code)throw Error('Check the barcode digits.');
         if(excluded.controlInput.checked)entry.excluded=true;else delete entry.excluded;
         const choices=links.map(l=>checkedURL(l.value)).filter(Boolean);
         if(choices.length)entry.alt=[...new Set(choices)];else delete entry.alt;
         M.setPrice(entry,M.decimal(price.value));
         if(candidate?.url)entry.checked=Date.now();
         if(Object.keys(entry).length>1||x.offers)M.replace(x,'offers',entry);
       }
       if(allowed&&(state.value!==(b.state||'')||b.got!==newGot||cap!==b.limit||bought!==(b.paid??null))){
         const pick={id,got:newGot,state:state.value,time:Date.now()};
         if(cap!=null)pick.limit=cap;if(bought!=null)pick.paid=bought;
         M.setPick(x,pick,mine(p),today());
       }
     });close();toast('Saved · '+t.name);
   });
 }
 function chooseStore(p,i,title,fn,id=''){
   const o=p.model;
   const t=M.by(o.stores,id);if(t)return fn(t);
   show(title,heading(i.name),!o.stores.length&&btn('Add stores',()=>setup(p)),...o.stores.map(t=>note(display(t),()=>fn(t),stockName(M.status(i,t.id)),format(M.offer(i,t.id).price))));
 }
 function markMissing(p,i,id){
   const o=p.model;
   chooseStore(p,i,'Unavailable here',t=>{
     mutate(p,o,i,x=>M.setPick(x,{...M.pick(x,t.id),state:'missing',time:Date.now()},mine(p),today()));
     close();toast('Unavailable at '+t.name+' · Still on the list');
   },id);
 }
 function alerts(p){
   return p.model.items.filter(i=>S.active(i)&&!S.done(i)&&(
     i.picks?.some(a=>a.state==='missing'||!i.alloc?.length&&a.limit!=null&&a.limit<=a.got)||M.route(i).fallback));
 }
 function handoff(p){
   show('Check another store',hint('These items are still needed. A store is short or unavailable.'),
     ...alerts(p).map(i=>note(i.name,()=>compare(p,i),[
       ...(i.picks||[]).filter(a=>a.state==='missing'||a.limit!=null&&a.limit<=a.got).map(a=>storeName(p.model,a.id)+' short'),
       ...M.route(i).result.map(a=>storeName(p.model,a.id)+' ×'+a.n)
     ].join(' · '),M.left(i)+' left')));
 }
 function finish(p,id){
   const o=p.model,t=M.by(o.stores,id);
   if(!t)return show('Finish store',hint('Choose the store you are leaving.'),!o.stores.length&&btn('Stores',()=>setup(p)),...o.stores.map(t=>btn(display(t),()=>finish(p,t.id))));
   const active=o.items.filter(i=>S.active(i)&&M.left(i)&&!M.unavailable(i,id));
   const available=active.filter(i=>M.capacity(i,id)>0&&(S.tags(i).includes(id)||M.by(i.offers,id)||M.by(i.picks,id)));
   const paid=o.items.reduce((n,i)=>n+(M.pick(i,id).paid||0)*M.pick(i,id).got,0);
   show('Leaving '+t.name,hint(available.length+' outstanding at this store'+(paid?' · Recorded purchases '+format(paid):'')),
     ...available.map(i=>{
       const elsewhere=o.stores.filter(s=>s.id!==id&&S.tags(i).includes(s.id));
       const detail=elsewhere.map(s=>s.name+' · '+stockName(M.status(i,s.id))).join(' / ');
       return note(i.name,()=>product(p,i,t),detail||'No other store assigned',M.left(i)+' left');
     }),btn('Review shortages',()=>handoff(p)),btn('Choose next store',()=>filterSheet(p)));
 }
 function plan(p,items=p.model.items,mode='cheap'){
   const o=p.model,choices=items.filter(i=>S.active(i)&&!S.done(i));
   const algorithm=select([['cheap','Lowest known price'],['stock','Reported available'],['preferred','Prefer favourite stores'],['few','Fewer stops · estimate']],mode);
   const tolerance=amount(settings.margin??0),wrap=label('Allow extra per pack at preferred stores',tolerance);
   const results=node('div','mkStack');
   function draw(){
     wrap.hidden=algorithm.value!=='preferred';
     const margin=M.decimal(tolerance.value)||0;
     const {rows,total,unknown}=M.plan(o,choices,algorithm.value,margin);
     const used=new Map();let unsure=0;
     for(const r of rows)for(const a of r.result){
       used.set(a.id,(used.get(a.id)||0)+a.n*M.offer(r.i,a.id).price);
       if(!M.status(r.i,a.id))unsure+=a.n;
     }
     const complete=rows.filter(x=>x.result.length&&!x.need);
     const apply=btn('Apply to '+complete.length+(complete.length===1?' item':' items'),()=>{
       commit(p,o,n=>{
         for(const r of complete)M.allocate(M.by(n.items,r.i.id),r.result);
       });close();toast('Store assignments updated for this trip');
     },'shPrimary');
     results.replaceChildren(box(heading(format(total)+' estimated · '+used.size+' stores'),
       ...[...used].map(([id,n])=>hint(storeName(o,id)+' · '+format(n))),
       hint(unknown+' unpriced or unfilled · '+unsure+' with unknown stock'+(choices.length>rows.length?' · '+(choices.length-rows.length)+' awaiting quantity review':''))),
       ...rows.map(({i,result,need,cost})=>note(i.name,()=>compare(p,i),[...result.map(a=>storeName(o,a.id)+' ×'+a.n),need?need+' unresolved':''].filter(Boolean).join(' · '),result.length?format(cost):'—')),
       hint('Only fully planned items change. Applying replaces their current trip assignments. Compare like packs and matching currencies before applying.'));
     if(complete.length&&can(p))results.append(apply);
   }
   algorithm.onchange=safe(draw);tolerance.onchange=safe(()=>{pref('margin',M.decimal(tolerance.value)||0);draw()});draw();
   show('Shopping plan',label('Compare remaining quantities',algorithm),wrap,results,btn('Compare all items',()=>prices(p,items)));
 }
 function prices(p,items=p.model.items){
   show('Compare prices',hint('Choose an item for store prices, quantities and product links.'),
     row(btn('Shopping plan',()=>plan(p,items)),can(p)&&btn('Store details',()=>setup(p))),
     ...items.map(i=>{
       const best=bestFor(p.model,i);
       return note(i.name,()=>compare(p,i),best?display(best):'Set a price',best?format(M.offer(i,best.id).price):'—');
     }));
 }
 function bestFor(o,i){
   return o.stores.filter(t=>M.money(M.offer(i,t.id).price)&&!M.unavailable(i,t.id)).sort((a,b)=>M.offer(i,a.id).price-M.offer(i,b.id).price)[0];
 }
 function extra(p,i,id){
   const mode=settings.prices||'compact',t=M.by(p.model.stores,id)||bestFor(p.model,i);
   const a=M.offer(i,t?.id),b=M.pick(i,id);
   const details=[];
   if(mode!=='hidden'&&a.price!=null)details.push(format(a.price)+(mode==='detail'?' · '+t.name:''));
   if(b.state==='missing')details.push('Unavailable here');
   else if(mode==='detail'&&t)details.push(stockName(M.status(i,t.id)));
   if(id&&i.alloc?.length)details.push(b.got+' here · '+plans(i,id)+' more');
   return details.join(' · ');
 }
 function routeTag(i,t){return !!t&&t!=='-'&&M.route(i).fallback&&plans(i,t)>0}
 function scan(onCode){
   const d=node('dialog','shopSheet mkScan'),video=node('video'),status=hint('Keep the bars upright and centred.'),field=input('','text',18);
   video.autoplay=true;video.playsInline=true;video.muted=true;field.inputMode='numeric';
   let stream,timer,ending=false;
   const stop=()=>{ending=true;clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());video.srcObject=null};
   const visibility=()=>{if(document.hidden)stop()};
   document.addEventListener('visibilitychange',visibility);
   function accept(raw){
     const code=M.barcode(raw);
     if(!code){status.textContent='Check the barcode number and check digit.';return}
     stop();d.close();onCode(code);
   }
   const use=btn('Use code',()=>accept(field.value),'shPrimary');
   d.onclose=()=>{stop();document.removeEventListener('visibilitychange',visibility);d.remove()};
   d.append(row(heading('Scan barcode'),btn('Close',()=>d.close())),video,status,label('Or type the number',field),use);
   document.body.append(d);d.showModal();
   const canvas=node('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
   function frame(){
     if(ending||!d.open)return;
     try{
       if(video.readyState>=2){
         const w=video.videoWidth,h=video.videoHeight;
         canvas.width=Math.min(w,1080);canvas.height=Math.min(h,240);
         ctx.drawImage(video,0,(h-canvas.height)/2,w,canvas.height,0,0,canvas.width,canvas.height);
         const found=readGroceryCode(ctx.getImageData(0,0,canvas.width,canvas.height));
         if(found&&M.barcode(found)){stop();field.value=found;status.textContent='Code found. Check the digits and tap Use code.';return}
       }
     }catch{status.textContent='Try entering the digits below.'}
     timer=setTimeout(frame,240);
   }
   (async()=>{
     try{
       stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1440}}});
       if(ending||!d.open)return stop();
       video.srcObject=stream;await video.play();frame();
     }catch{stop();video.hidden=true;status.textContent='Camera unavailable. Type the barcode number below.'}
   })();
 }
 function lookup(p){
   scan(code=>{
     const match=p.model.items.find(i=>i.offers?.some(a=>a.code?.padStart(14,'0')===code.padStart(14,'0')));
     if(match)return compare(p,match);
     const q=input();q.placeholder='Find an item or type a new name';
     const out=node('div','mkStack');
     q.oninput=()=>out.replaceChildren(...p.model.items.filter(i=>S.key(i.name).includes(S.key(q.value))).map(i=>btn(i.name,()=>chooseStore(p,i,'Save barcode',t=>product(p,i,t,{code})))));
     q.oninput();
     show('Barcode '+code,hint('No local match. Choose a list item and store to save this code.'),q,out,
        btn('Add as new item',()=>{
          const o=p.model,name=q.value.trim();
          if(!name)throw Error('Type the product name first.');
          const i=S.item(o,name);
          chooseStore(p,i,'Save new item',t=>{
             i.tags=[t.id];M.replace(i,'offers',{id:t.id,code});
             commit(p,o,n=>{n.items.push(i);S.learn(n,i)});close();
          });
        }),btn('Search by barcode',()=>search(p,p.model.items,undefined,code)));
   });
 }
 // Only the random task reference and coarse progress are in preferences.
 // The product-to-item mapping stays inside the encrypted device row.
 const key=p=>'productJob:'+p.key;
 const current=p=>get(key(p),null);
 const call=(op,id,tasks)=>window.productRequest({op,id,tasks});
 function jobLabel(j){
   if(!j)return 'Search activity';
   const name=({queued:'Searching',cancelled:'Stopped',complete:'Results',paused:'Provider paused',limit:'Monthly limit',failed:'Failed',expired:'Expired or signed out',pending:'Starting'})[j.phase]||'Review search';
   return name+' · '+j.position+'/'+j.total;
 }
 function paintJob(p){
   if(!p.root.isConnected||p.bulk)return;
   const j=current(p);let bar=p.head.querySelector('.mkActivity');
   if(!j||j.hidden){bar?.remove();return}
   if(!bar){bar=node('div','shChips mkActivity');p.head.append(bar)}
   bar.replaceChildren(btn(jobLabel(j),()=>activity(p)));
   if(['queued','pending'].includes(j.phase))bar.append(btn('Cancel search',()=>cancel(p,j),'shDanger'));
   else bar.append(btn('Hide',()=>updateJob(p,{...j,hidden:true})));
 }
 function updateJob(p,j){
   set(key(p),j);
   for(const pane of Object.values(slots))if(pane.key===p.key)paintJob(pane);
 }
 async function cancel(p,j){
   const data=await call('cancel',j.id);
   if(current(p)?.id===j.id)updateJob(p,{...j,...data});
   toast('Stopped · Completed results kept');
   if(sheet.open)await activity(p);
 }
 async function clear(p,j){
   if(!await DDControls.confirm('Remove this search and its pending results? Saved products stay in the list.','Clear search'))return;
   try{await call('clear',j.id)}catch(e){
     if(!await DDControls.confirm('Could not contact the search service. Forget this device reference? The task could still run until expiry.','Forget here'))return;
   }
   if(current(p)?.id===j.id)updateJob(p,null);
   await deviceNotes.change(p.key,r=>r?.research?.id===j.id?{...r,research:null}:undefined);close();
 }
 async function search(p,items=p.model.items,shops=p.model.stores,code=''){
   if(!can(p))throw Error('Only editors can send a search.');
   if(current(p))return activity(p);
   const o=p.model;
   if(!shops.length)return setup(p);
   const entries=items.map(i=>{
     const mark=check(i.name,code?false:items.length===1||S.active(i)&&!S.done(i));
     const query=input(code||i.name.slice(0,100),'text',100);query.setAttribute('aria-label','Search terms for '+i.name);
     const line=box(mark,query);query.hidden=!mark.controlInput.checked;
     mark.controlInput.onchange=()=>{query.hidden=!mark.controlInput.checked;preview()};
     return {i,mark,query,line};
   });
   const stores=shops.map(t=>{
     const retailer=M.chain(t);
     const mark=check(display(t)+(retailer?'':' · manual'),!!retailer,()=>preview());
     mark.controlInput.disabled=!retailer;
     return {t,mark};
   });
   const mode=select([['all','All selected pairs'],['missing','Only missing links'],['assigned','Only assigned stores'],['refresh','Only linked products']], 'all',()=>preview());
   const choose=fn=>{for(const e of entries){e.mark.controlInput.checked=fn(e.i);e.query.hidden=!e.mark.controlInput.checked}preview()};
   const byCat=select([['*','Choose category'],...o.cats.map(c=>[c.id,c.name]),['','Uncategorised']],'*',v=>{if(v!=='*')choose(i=>i.cat===v)});
   const list=node('div','mkStack'),status=hint('Checking service…'),counter=heading(''),pairs=node('div','mkStack');
   let ready=false,maximum=100;
   const start=btn('Review search',async()=>{
     const jobs=preview();
     if(!ready||!jobs.length||jobs.length>maximum||!can(p)||current(p)||p.model!==o)throw Error('Check your selections and reopen this list if it changed.');
     if(jobs.some(j=>!j.q||/[@\n\r]|https?:\/\//i.test(j.q)))throw Error('Use only product terms or a barcode.');
     const summary=jobs.map(j=>j.q+' · '+domains[j.chain]).join('\n');
     if(!await DDControls.confirm('Send these product searches to Tavily via Cloudflare? Remove personal details before continuing.\n\n'+summary,'Start search'))return;
     if(current(p)||!can(p)||p.model!==o)throw Error('List changed. Review your search again.');
     const id=S.uid(),job={id,total:jobs.length,position:0,phase:'pending'};
     const map=jobs.map(j=>j.targets);
     await deviceNotes.change(p.key,r=>{
       if(!r||r.body!==p.source)throw Error('Save or reopen this list first.');
       return {...r,research:{id,map}};
     });
     updateJob(p,job);
     try{
       const data=await call('start',id,jobs.map(({chain,q})=>({chain,q})));
       if(current(p)?.id===id&&current(p).phase==='pending')updateJob(p,{...job,...data});
       close();toast('Search started · You can close Dual Doc');
     }catch(e){if(e.rejected&&current(p)?.id===id)updateJob(p,null);throw e}
   },'shPrimary');
   function preview(){
     const jobs=new Map();
     for(const {i,mark,query} of entries){
       if(!mark.controlInput.checked)continue;
       for(const s of stores){
         if(!s.mark.controlInput.checked)continue;
         const t=s.t,a=M.offer(i,t.id);
         if(a.excluded||mode.value==='missing'&&a.url||mode.value==='assigned'&&!S.tags(i).includes(t.id)||mode.value==='refresh'&&!a.url)continue;
         const chain=M.chain(t),q=query.value.trim(),k=chain+' '+S.key(q);
         if(!jobs.has(k))jobs.set(k,{chain,q,targets:[]});
         jobs.get(k).targets.push({item:i.id,store:t.id,name:i.name});
       }
     }
     counter.textContent=jobs.size+(jobs.size===1?' search':' searches')+(jobs.size>maximum?' · select up to '+maximum:'');
     start.disabled=!ready||!jobs.size||jobs.size>maximum;
     pairs.replaceChildren(...[...jobs.values()].map(j=>hint(j.q+' · '+domains[j.chain])));
     return [...jobs.values()];
   }
   const review=node('details','mkDetails');review.append(node('summary','','Exact searches'),pairs);
   for(const e of entries)e.query.oninput=preview;
   list.append(...entries.map(e=>e.line));preview();
   show('Find products',status,hint('Only checked terms and retailer domains go to Tavily through the Worker. Edit private terms below. No automatic repeats. Results expire after 24 hours.'),
     row(btn('All stores',()=>{for(const s of stores)s.mark.controlInput.checked=!s.mark.controlInput.disabled;preview()}),btn('No stores',()=>{for(const s of stores)s.mark.controlInput.checked=false;preview()})),
     ...stores.map(s=>s.mark),label('Scope',mode),counter,review,start,
     row(btn('Remaining',()=>choose(i=>S.active(i)&&!S.done(i))),btn('All',()=>choose(()=>true)),btn('None',()=>choose(()=>false)),btn('In view',()=>choose(i=>scope(p,i)))),
     byCat,list,btn('Enter links manually',()=>prices(p,items)));
   try{
     const info=await call('info');ready=info.configured;maximum=info.light?12:100;
     status.textContent=ready?(info.light?'Light trial · up to 12 searches. ':'')+'About one request per minute across the service.':'Automatic search needs a Tavily API key on your Worker. Manual URLs and prices still work.';
   }catch(e){status.textContent=e.message}
   preview();
 }
 async function activity(p){
   const j=current(p);if(!j)return search(p);
   const panel=node('div','mkStack'),message=hint('Checking results…'),title=heading(jobLabel(j));
   const stop=btn('Cancel search',()=>cancel(p,j),'shDanger');stop.hidden=!['queued','pending'].includes(j.phase);
   show('Search activity',title,row(stop,
     btn('Refresh',()=>activity(p)),btn('Clear',()=>clear(p,j))),message,panel);
   const [data,rowLocal]=await Promise.all([call('results',j.id),deviceNotes.get(p.key)]);
   if(!panel.isConnected||current(p)?.id!==j.id)return;
   const {records,...status}=data;
   title.textContent=jobLabel(status);stop.hidden=status.phase!=='queued';
   updateJob(p,{id:j.id,...status,hidden:stop.hidden});
   if(rowLocal?.research?.id!==j.id)throw Error('The local search mapping is missing. Clear this search to continue.');
   const blocks=[];
   for(const [k,result] of records.entries()){
     for(const target of rowLocal.research.map[k]||[]){
       const i=M.by(p.model.items,target.item),t=M.by(p.model.stores,target.store);
       if(!i||!t||i.name!==target.name||M.chain(t)!==result.chain||!can(p)){blocks.push(hint('Skipped a changed item or store.'));continue}
       const a=M.offer(i,t.id),matched=result.matches?.some(r=>r.url===a.url);
       blocks.push(box(heading(i.name+' · '+t.name),hint(result.failed?'Search failed':!result.matches?.length?'No product match':matched?'Saved match':'Choose a product to review'),
         ...(result.matches||[]).map(r=>note(r.name,()=>product(p,i,t,r),new URL(r.url).hostname+(r.stockHint?' · '+r.stockHint+' online, unverified':''),r.url===a.url?'Saved':r.hint==null?'':format(r.hint)+' ?')),
         row(btn('Manual',()=>product(p,i,t)),btn(a.excluded?'Stocked again':'Not stocked',()=>{
           mutate(p,p.model,i,x=>M.replace(x,'offers',{...M.offer(x,t.id),excluded:!M.offer(x,t.id).excluded}));return activity(p);
         }))));
     }
   }
   message.textContent=({paused:'The provider declined or limited this search. ',limit:'Monthly search limit reached. ',cancelled:'Remaining searches stopped. ',failed:'The search could not finish. '}[data.phase]||'')+'Check pack sizes and prices. Stock hints do not confirm branch availability. Clear to start a new search.';
   panel.append(...blocks);
 }
 async function poll(){
   if(document.hidden||!navigator.onLine)return;
   const seen=new Set();
   for(const p of Object.values(slots)){
     const j=current(p);
     if(!j||seen.has(j.id)||!['queued','pending'].includes(j.phase))continue;
     seen.add(j.id);
     try{
       const r=await call('status',j.id);
       if(current(p)?.id===j.id&&['queued','pending'].includes(current(p).phase)){
         updateJob(p,{...j,...r});if(r.phase!=='queued')toast(jobLabel(r));
       }
     }catch(e){
       if(e.status===404&&current(p)?.id===j.id)updateJob(p,{...j,phase:'expired'});
     }
   }
 }
 setInterval(poll,30000);document.addEventListener('visibilitychange',poll);
 const actions={prices:'Compare prices',snooze:'Snooze / restore',collect:'Collect / undo',change:'Store details',missing:'Unavailable here',paid:'Purchase price',assign:'Assign items',collapse:'Fold / unfold',plan:'Shopping plan',finish:'Finish store',search:'Find products',none:'Disabled'};
 const swipes={
   item:['Item','snooze','prices',['prices','snooze','collect','change','missing','paid','search','none']],
   category:['Category','assign','plan',['assign','plan','prices','collapse','search','none']],
   store:['Store','search','finish',['finish','search','prices','assign','collapse','plan','none']]
 };
 const actionFor=(kind,side)=>settings[kind+side]||swipes[kind][side==='Left'?1:2];
 function preferences(){
   show('Prices & swipes',label('Prices in list',select([['hidden','Hidden'],['compact','Compact'],['detail','Detailed']],settings.prices||'compact',v=>{
     pref('prices',v);for(const p of Object.values(slots))redraw(p);
   })),check('Expand purchase price in store details',settings.paid,x=>pref('paid',x)),
     hint('Swipe a name or heading. Release after the action appears. Swipe back to cancel. Quantities and split controls keep their gestures.'),
     ...Object.entries(swipes).flatMap(([kind,[title,,,values]])=>[heading(title),...['Left','Right'].map(side=>label('Swipe '+side.toLowerCase(),select(values.map(k=>[k,actions[k]]),actionFor(kind,side),v=>pref(kind+side,v))))]));
 }
 function swipe(b,p,kind,target,id,circle){
   let x,y,horizontal=false,active=false,action;
   const reset=()=>{active=false;horizontal=false;b.classList.remove('mkSwipe','mkReady');delete b.dataset.swipe;b.style.removeProperty('--dx')};
   b.classList.add('mkGesture');
   b.addEventListener('pointerdown',e=>{
     if(!e.isPrimary||e.button!==0||locked(p.id)||p.bulk)return;
     x=e.clientX;y=e.clientY;active=true;horizontal=false;
   });
   b.addEventListener('pointermove',e=>{
     if(!active)return;
     const dx=e.clientX-x,dy=e.clientY-y;
     if(!horizontal){
       if(b.classList.contains('shHeld')||Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx))return reset();
       if(Math.abs(dx)<12||Math.abs(dx)<Math.abs(dy)*1.5)return;
       horizontal=true;b.setPointerCapture(e.pointerId);
       b.dispatchEvent(new Event('swipecancelhold'));
     }
     const value=actionFor(kind,dx<0?'Left':'Right');
     if(value==='none'){action=null;b.classList.remove('mkSwipe');return}
     const distance=Math.abs(dx),ready=distance>=Math.min(72,Math.max(40,b.clientWidth*.32));
     action=ready?value:null;
     b.classList.add('mkSwipe');b.classList.toggle('mkReady',ready);
     b.style.setProperty('--dx',Math.max(-15,Math.min(15,dx/5))+'px');b.dataset.swipe=actions[value];
   });
   b.addEventListener('pointercancel',reset);
   b.addEventListener('lostpointercapture',reset);
   b.addEventListener('pointerleave',()=>{if(!horizontal)reset()});
   b.addEventListener('pointerup',safe(async()=>{
     if(!active||!horizontal){reset();return}
     suppress();reset();
     if(!action||locked(p.id)||p.bulk||!b.isConnected)return;
     const i=target,o=p.model,items=kind==='item'?[i]:i.items;
     if(['assign','search'].includes(action)&&!can(p))return toast('Editor access required');
     switch(action){
       case 'prices':return kind==='item'?compare(p,i):prices(p,items);
       case 'change':case 'paid':return chooseStore(p,i,actions[action],t=>product(p,i,t,null,action==='paid'),id);
       case 'snooze':return mutate(p,o,i,a=>{a.skip=!a.skip;a.by=mine(p)});
       case 'collect':return circle.click();
       case 'missing':return markMissing(p,i,id);
       case 'assign':startBulk(p,null,'tag');if(p.bulk){p.bulk.selected=new Set(items.map(x=>x.id));redraw(p)}return;
       case 'collapse':p.v.fold[i.k]=!p.v.fold[i.k];return redraw(p);
       case 'finish':return finish(p,id);
       case 'plan':return plan(p,items);
       case 'search':return search(p,items,kind==='store'&&id?[M.by(o.stores,id)]:o.stores);
     }
   }));
 }
 function header(p,chips){
   const count=alerts(p).length;
   if(count)chips.append(btn('Short at a store · '+count,()=>handoff(p),'mkShort'));
   paintJob(p);
 }
 function menu(p,area,command){
   area.append(command('cart','Compare prices',()=>prices(p)),command('list-checks','Shopping plan',()=>plan(p)),
     command('shop','Finish store',()=>finish(p,p.v.store)));
   if(can(p))area.append(command('scan','Scan barcode',()=>lookup(p)),
     command('find',current(p)?'Search activity':'Find products',()=>current(p)?activity(p):search(p)));
 }
 return {header,menu,compare,setup,product,markMissing,here,localCount,preferences,extra,routeTag,swipe,plan,finish,stores};
}
