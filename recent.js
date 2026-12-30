// Local reversible changes. Entries never enter the encrypted cloud document.
globalThis.DDRecent=(()=>{
 const same=(a,b)=>a===b||!!a&&!!b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)&&
   Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));
 const byId=items=>new Map(items.map(i=>[i.id,i]));
 const limit=24*3600000;
 function describe(a,b,x,y){
   if(!a)return 'Added '+b.name;
   if(!b)return 'Removed '+a.name;
   const fields=[],add=(k,label)=>{if(!same(a[k],b[k]))fields.push(label)};
   add('offers','prices or product links updated');add('alloc','store allocation changed');add('picks','store quantities or availability updated');
   add('name','renamed to '+b.name);
   if(a.got!==b.got||a.want!==b.want)fields.push(a.got+'/'+a.want+' → '+b.got+'/'+b.want);
   const category=(o,i)=>o.cats.find(c=>c.id===i.cat)?.name||'Uncategorised';
   add('cat',category(x,a)+' → '+category(y,b));
   const stores=(o,i)=>(i.temp??i.tags).map(id=>o.stores.find(t=>t.id===id)?.name).filter(Boolean).join(', ')||'Untagged';
   if(!same(a.tags,b.tags)||!same(a.temp,b.temp))fields.push(stores(x,a)+' → '+stores(y,b)+(b.temp===null?' (usual)':' (trip)'));
   add('skip',b.skip?'snoozed':'restored');add('due',b.due?'included':'excluded');
   add('schedule','schedule changed');add('once',b.once?'one-off':'recurring');add('review','review status changed');add('step','step '+b.step);
   return a.name+' · '+(fields.join(', ')||'updated');
 }
 function diff(before,after,time=Date.now()){
   const changes=[],lines=[],a=byId(before.items),b=byId(after.items);
   for(const id of new Set([...a.keys(),...b.keys()])){
     const from=a.get(id),to=b.get(id);
     if(!same(from,to)){
       changes.push({id,from,to,at:before.items.indexOf(from),next:after.items.indexOf(to)});
       lines.push(describe(from,to,before,after));
     }
   }
   const meta=[];
   for(const key of Object.keys(after)){
     if(key==='items'||same(before[key],after[key]))continue;
     meta.push({key,from:before[key],to:after[key]});
     const names={trip:'Started trip '+after.num,keep:'History limit set to '+after.keep,reset:'Reset interval changed',step:'Drag step set to '+after.step,carry:'Carry-over changed'};
     if(names[key])lines.unshift(names[key]);
     if(['stores','cats'].includes(key)){
       const old=byId(before[key]),next=byId(after[key]),label=key==='cats'?'Categories':'Stores';
       const details=[...after[key].filter(c=>!same(c,old.get(c.id))).map(c=>c.name),...before[key].filter(c=>!next.has(c.id)).map(c=>'removed '+c.name)];
       lines.push(label+' · '+(details.join(', ')||'custom order changed'));
     }
   }
   if(!changes.length&&!meta.length)return null;
   return {time,stable:before.trip!==after.trip?before.items.filter(i=>same(i,b.get(i.id))):null,trip:before.trip,end:after.trip,changes,meta,lines:lines.length?lines:['List settings changed']};
 }
 // A concurrent edit must still match the original value for every field this rollback touches.
 function reconcile(base,local,remote){
   if(!base||base.links||local.links||remote.links)return null;
   const [a,b,c]=[base,local,remote].map(d=>DDShop.read(d.body));
   if(!a||!b||!c||a.trip!==b.trip||b.trip!==c.trip)return null;
   if(local.title!==base.title&&remote.title!==base.title&&local.title!==remote.title)return null;
   try{
     const e=diff(b,a);
     const body=DDShop.encode(e?revert(c,e):c);
     return {title:local.title===base.title?remote.title:local.title,body};
   }catch{return null}
 }
 const sizes=new WeakMap();
 function trim(log,cap=200,now=Date.now()){
   let left=1024*1024,count=0;

   for(const k of ['undo','redo']){
     let list=log[k],n=list.length;
     while(n>0&&count<cap){
       const v=list[n-1];
       if(now-v.time>limit||v.time>now+60000)break;
       if(!sizes.has(v))sizes.set(v,new TextEncoder().encode(JSON.stringify(v)).length);
       const size=sizes.get(v);
       if(size>left)break;
       left-=size;n--;count++;
     }
     if(n){list.splice(0,n);log.partial=true}
   }
   return log;
 }
 function revert(o,e,redo=false){
   // Validate the entire operation before applying it, including deletion and restoration.
   if(o.trip!==(redo?e.trip:e.end))throw Error('Another trip has started.');
   const from=redo?'from':'to',to=redo?'to':'from',map=byId(o.items);
   for(const c of e.changes)if(!same(map.get(c.id),c[from]))throw Error((c.from||c.to).name+' has changed since this action.');
   for(const c of e.meta)if(!same(o[c.key],c[from]))throw Error('List settings or groups have changed.');
   if(e.trip!==e.end&&!same(o.items.filter(i=>!e.changes.some(c=>c.id===i.id)),e.stable))throw Error('Trip contents have changed.');
   const out={...o},insert=[];
   for(const c of e.changes){
     if(!c[to])map.delete(c.id);
     else if(!c[from])insert.push(c);
     else map.set(c.id,c[to]);
   }
   out.items=[...map.values()];
   const pos=c=>redo?c.next:c.at;
   for(const c of insert.sort((a,b)=>pos(a)-pos(b)))out.items.splice(Math.max(0,pos(c)),0,c[to]);
   for(const c of e.meta)out[c.key]=c[to];
   const cats=byId(out.cats),stores=byId(out.stores);
   if(out.items.some(i=>[...(i.picks||[]),...(i.offers||[]),...(i.alloc||[])].some(a=>!stores.has(a.id)))||[...out.items,...out.learn].some(i=>i.cat&&!cats.has(i.cat)||[...i.tags,...(i.temp||[]),...(i.last||[])].some(k=>!stores.has(k)))||
      out.cats.some(c=>c.tags?.some(k=>!stores.has(k)))||out.stores.some(t=>t.order?.some(k=>!cats.has(k))))throw Error('Another item now uses this group.');
   return out;
 }
 function plan(model,entries,count,redo=false,check=()=>true){
   let current=model,n=0,error='';
   for(const e of entries.slice(-count).reverse()){
     if(n>=count)break;
     try{
       const next=revert(current,e,redo);
       if(!check(next))throw Error('Your current access does not allow this change.');
       current=next;n++;
     }catch(ex){error=ex.message;break}
   }
   return {current,n,error};
 }
 return {same,diff,trim,plan,revert,reconcile};
})();
