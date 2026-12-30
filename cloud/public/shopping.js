// Shared model for offline editing, peer reconciliation and Worker role checks.
globalThis.DDShop=(()=>{
 const prefix='\u001eDualDoc/shop1\n', titleMark='\u001eS1',uid=()=>crypto.randomUUID(); 
 function eq(a,b){
   if(a===b)return true;
   if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
   const keys=Object.keys(a).filter(k=>a[k]!==undefined);
   return keys.length===Object.keys(b).filter(k=>b[k]!==undefined).length&&keys.every(k=>Object.hasOwn(b,k)&&eq(a[k],b[k]));
 }
 const words={
  'Fruit & vegetables':'apple banana pear potato onion garlic tomato lettuce carrot avocado orange lemon cucumber spinach capsicum broccoli mushroom grape ginger berries strawberry strawberries salad pumpkin lime herbs mango potatoes tomatoes',
  Bakery:'bread roll baguette muffin wrap bun croissant bagel loaf sourdough pita cake',
  'Meat & seafood':'chicken steak beef fish pork lamb prawn salmon mince bacon sausage turkey ham tuna',
  'Dairy & eggs':'milk yoghurt yogurt cheese butter cream egg cheddar feta',
  Frozen:'frozen icecream ice-cream popsicle',
  Pantry:'pasta rice flour sauce oil cereal sugar salt pepper oats noodles beans lentils spices vinegar soup jam honey peanut',
  Snacks:'chocolate biscuit chip cracker popcorn nut snack',
  Drinks:'coffee tea juice coke water soda cordial beer wine lemonade cola',
  Household:'foil paper toilet tissues rubbish bin towel battery batteries lightbulb',
  Cleaning:'soap sponge bleach detergent laundry dishwasher disinfectant cleaner',
  'Personal care':'toothpaste shampoo conditioner toothbrush deodorant razor sunscreen',
  Pets:'cat dog pet litter kibble',Baby:'nappy nappies wipes formula',Pharmacy:'vitamin medicine paracetamol ibuprofen bandage',
  Hardware:'screw nail tape paint glue bolts tool',Garden:'fertiliser seed soil mulch',Office:'pencil pen notebook stationery'
 };
 const key=s=>s.trim().toLowerCase().replace(/\s+/g,' ');
 const int=(v,min=0,max=99999999)=>Number.isInteger(v)&&v>=min&&v<=max;
 const string=(v,n=160)=>typeof v==='string'&&v.length<=n;
 const ids=a=>Array.isArray(a)&&a.every(id=>string(id,64))&&new Set(a).size===a.length;
 const validItem=i=>i&&validMarket(i)&&string(i.id,64)&&!!i.id&&string(i.name)&&i.name.trim()&&string(i.cat,64)&&int(i.want,1)&&int(i.got)&&
    ids(i.tags)&&ids(i.last)&&(i.temp===null||ids(i.temp))&&typeof i.skip==='boolean'&&typeof i.due==='boolean'&&
    (!i.picked||string(i.picked,10))&&(!i.bought||string(i.bought,10))&&(!i.cycle||string(i.cycle,10))&&
    typeof i.once==='boolean'&&string(i.by,64)&&typeof i.review==='boolean'&&int(i.step)&&
    (i.schedule===null||i.schedule&&['calendar','purchase','trip'].includes(i.schedule.kind)&&int(i.schedule.every,1,9999)&&int(i.schedule.qty,1)&&string(i.schedule.start,10));
 const valid=o=>o&&string(o.trip,64)&&int(o.num,1)&&Number.isSafeInteger(o.start)&&int(o.keep,0,50)&&
    Array.isArray(o.items)&&o.items.every(validItem)&&ids(o.items.map(i=>i.id))&&
    [o.cats,o.stores].every(a=>Array.isArray(a)&&a.every(c=>c&&validStore(c)&&string(c.id,64)&&string(c.name,80)&&ids(c.order||[])&&ids(c.tags||[]))&&ids(a.map(c=>c.id)))&&
    ids(o.removed)&&Array.isArray(o.past)&&o.past.length<=o.keep&&o.past.every(s=>s&&Array.isArray(s.items)&&s.items.every(validItem))&&
    int(o.reset,0,87600)&&int(o.step,1)&&typeof o.carry==='boolean'&&Array.isArray(o.learn)&&o.learn.every(a=>a&&string(a.name)&&string(a.cat,64)&&int(a.want,1)&&ids(a.tags));
 function read(body){
   if(typeof body!=='string'||!body.startsWith(prefix))return null;
   try{const o=JSON.parse(body.slice(prefix.length));return valid(o)?o:null}catch{return null}
 }
 function encode(o){
   if(!valid(o))throw Error('Check item names, quantities and schedule.');
   const raw=prefix+JSON.stringify(o);
   if(new TextEncoder().encode(raw).length>256*1024)throw Error('List too large. Reduce saved trips or split this list.');
   return raw;
 }
 function defaults(o){
   // Built-in IDs stay stable across vocabulary updates. User edits win.
   Object.keys(words).forEach((name,n)=>{
     const id='base'+n;
     if(!o.removed.includes(id)&&!o.cats.some(c=>c.id===id||key(c.name)===key(name)))o.cats.push({id,name});
   });
   return o;
 }
 function fresh(now=Date.now()){
   return defaults({trip:uid(),num:1,start:now,items:[],cats:[],stores:[],removed:[],learn:[],past:[],keep:5,reset:0,step:1,carry:false});
 }
 const tags=i=>i.temp??i.tags;
 const done=i=>i.got>=i.want&&!i.review, active=i=>i.due&&!i.skip;
 const totals=items=>{
   const a=items.filter(active),complete=a.filter(done).length,pending=a.filter(i=>!done(i));
   return {complete,pending:pending.length,categories:new Set(pending.map(i=>i.cat)).size};
 };
 function suggest(o,s){
   const line=key(s);
   if(!line)return '';
   const memorised=[...o.learn].reverse().find(i=>key(i.name)===line);
   if(memorised)return memorised.cat;
   const parts=line.split(/[^\p{L}\p{N}-]+/u);
   const scores=Object.values(words).map((v,n)=>{
     const matches=v.split(' ').some(w=>parts.some(t=>t===w||t===w+'s'||(t.length>=3&&w.startsWith(t))));
     return matches&&o.cats.some(c=>c.id==='base'+n)?'base'+n:'';
   });
   return scores.find(Boolean)||'';
 }
 function learn(o,i){
   o.learn=o.learn.filter(a=>key(a.name)!==key(i.name)).slice(-119);
   o.learn.push({name:i.name,cat:i.cat,tags:i.tags, want:i.want});
 }
 function group(o,name,store=false){
   const array=store?o.stores:o.cats;
   name=name.trim().slice(0,80);
   if(!name)return '';
   let g=array.find(g=>key(g.name)===key(name));
   if(!g){g={id:uid(),name};array.push(g)}
   return g.id;
 }
 function item(o,name,cat){
   name=name.trim();
   const hint=o.learn.find(a=>key(a.name)===key(name));
   cat=cat??suggest(o,name);
   const base=hint?.tags??o.cats.find(c=>c.id===cat)?.tags??[];
   return {id:uid(),name,cat,tags:[...base],temp:null,last:[],want:hint?.want||1,got:0,step:0,due:true,skip:false,review:false,once:false,by:'',schedule:null};
 }
 const day=s=>Math.floor(Date.parse(s+'T00:00:00Z')/86400000);
 const stamp=(time=Date.now())=>new Date(time).toISOString().slice(0,10);
 function due(i,num,date){
   const s=i.schedule;
   if(!s)return true;
   if(s.kind==='trip')return (num-(s.first||1))%s.every===0;
   if(day(date)<day(s.start))return false;
   if(s.kind==='purchase')return !i.bought||day(date)-day(i.bought)>=s.every;
   return !i.cycle||Math.floor((day(date)-day(s.start))/s.every)>Math.floor((day(i.cycle)-day(s.start))/s.every);
 }
 function next(o,now=Date.now(),date=stamp(now)){
   const record={num:o.num,start:o.start,end:now,items:structuredClone(o.items)};
   for(const i of record.items)delete i.offers;
   o.past=[record,...o.past].slice(0,o.keep);
   o.trip=uid();o.start=now;o.num++;
   o.items=o.items.filter(i=>!i.once||i.skip||(o.carry&&active(i)&&!done(i)));
   for(const i of o.items){
     const back=i.skip||(o.carry&&active(i)&&!done(i));
     if(active(i)&&done(i))i.bought=i.picked||date;
     if(i.schedule?.kind==='calendar'&&active(i))i.cycle=i.picked||stamp(record.start);
     i.due=back||due(i,o.num,date);
     if(i.schedule)i.want=i.schedule.qty;
     if(tags(i).length)i.last=[...tags(i)];
     delete i.alloc;delete i.picks;i.skip=false;i.got=0;i.temp=null;i.by='';i.review=false;delete i.picked;
   }
 }
 function change(i,got,by,date=stamp()){
   i.got=Math.max(0,Math.min(got,99999999));i.by=by;i.review=false;
   if(done(i))i.picked=date;else delete i.picked;
 }
 // Keep the initial gesture's target for its entire duration.
 function drag(g,dx,dy,reverse=false){
   const axis=reverse?dy:-dy;
   if(!g.target&&Math.abs(axis)>=7){g.target=!g.got&&axis<0?'want':'got';g.anchor=0;g.value=g[g.target];g.factor=1}
   if(!g.target)return;
   const pixels=g.pixels||13;
   const factor=10**Math.min(3,Math.max(0,Math.floor(-dx/(g.band||48))));
   if(factor!==g.factor){g.anchor=g.previous??0;g.factor=factor}
   const n=Math.trunc((axis-g.anchor)/pixels);
   g.value=Math.max(g.target==='want'?1:0,Math.min(99999999,g.value+n*g.step*factor*(g.target==='want'?-1:1)));
   g.anchor+=n*pixels;g.previous=axis;
   return g.value;
 }
 function tripCopy(o){
   const copy=fresh();copy.keep=0;
   for(const source of o.items.filter(active)){
     const cat=group(copy,o.cats.find(c=>c.id===source.cat)?.name||'');
     const i=item(copy,source.name,cat);
     i.want=source.want;i.got=source.got;i.review=source.review;
     i.tags=tags(source).map(t=>group(copy,o.stores.find(c=>c.id===t)?.name||'',true)).filter(Boolean);
     copy.items.push(i);
   }
   return copy;
 }
 function plain(o){
   const lines=[];
   for(const c of [...o.cats,{id:'',name:'Uncategorised'}]){
     const items=o.items.filter(i=>i.cat===c.id);if(!items.length)continue;
     lines.push('## '+c.name,...items.map(i=>'['+(done(i)?'x':' ')+'] '+i.name+' '+i.got+'/'+i.want+
       tags(i).map(id=>' #'+(o.stores.find(t=>t.id===id)?.name||'').replaceAll(' ','_')).join('')),'');
   }
   return lines.join('\n');
 }
 function parse(text){
   const o=fresh();let cat;
   const lines=text.split(/\r?\n/);
   for(const [idx,raw] of lines.entries()){
     let line=raw.trim();if(!line)continue;
     if(/^#{1,3}\s/.test(line)||line.endsWith(':')||(!/^[-*\[]/.test(line)&&/^\s*[-*]\s+/.test(lines[idx+1]||'')&&(!idx||!lines[idx-1].trim()))){
       const label=line.replace(/^#+\s*/,'').replace(/:$/,'');cat=label==='Uncategorised'?'':group(o,label);continue;
     }
     const collected=/^[-* ]*\[x\]/i.test(line);
     line=line.replace(/^[-* ]*(\[[ xX]\]\s*)?/,'');
     const stores=[];
     line=line.replace(/\s+#([^#\s]+)/g,(_,n)=>{stores.push(group(o,n.replaceAll('_',' '),true));return ''}).trim();
     const m=line.match(/\s+(?:(\d+)\/|[x×])(\d+)$/i);
     if(m)line=line.slice(0,m.index);
     if(!line)continue;
     const i=item(o,line,cat);
     if(m)i.want=+m[2];
     i.got=collected?Math.max(i.want,Number(m?.[1]||0)):Number(m?.[1]||0);
     i.tags=[...new Set(stores)];o.items.push(i);
   }
   return o;
 }
 // A restricted shopper may collect, skip and add one-off purchases only.
 function permitted(before,after,actor){
   if(!before||!after||!eq({...before,items:[]},{...after,items:[]})||after.items.length<before.items.length)return false;
   return after.items.every((v,n)=>{
     const old=before.items[n];
     if(!old)return v.once&&!v.schedule&&v.due&&v.by===actor&&
       Object.keys(v).every(k=>['name','cat','id','tags','last','temp','want','got','step','due','skip','once','by','review','schedule','picked'].includes(k));
     if(v.picks&&(!validMarket(v)||v.picks.some(p=>!before.stores.some(t=>t.id===p.id))))return false;
     const omit=({got,skip,by,picked,review,picks,...rest})=>rest;
     return eq(omit(old),omit(v))&&(eq(old,v)||v.by===actor&&(!v.picked||/^\d{4}-\d\d-\d\d$/.test(v.picked)));
   });
 }
 function merge(base,local,other){
   const [b,l,r]=[base,local,other].map(n=>read(n.body));
   if(!b||!l||!r||l.trip!==b.trip||r.trip!==b.trip)return null;
   const conflict=Symbol();
   function three(x,y,z){
     if(eq(x,y))return z;
     if(eq(x,z)||eq(y,z))return y;
     throw conflict;
   }
   function fields(x,y,z,skip=[]){
     const out={};
     for(const k of new Set([...Object.keys(x),...Object.keys(y),...Object.keys(z)])){
       if(!skip.includes(k))out[k]=three(x[k],y[k],z[k]);
     }
     return out;
   }
   try{
     const o=fields(b,l,r,['items','learn']);
     o.learn=[...r.learn];
     for(const a of l.learn)if(!b.learn.some(h=>eq(a,h))&&!o.learn.some(h=>eq(a,h)))o.learn.push(a);
     o.learn=o.learn.slice(-120);
     const maps=[b,l,r].map(x=>new Map(x.items.map(i=>[i.id,i])));
     o.items=[];
     for(const id of new Set([...maps[2].keys(),...maps[1].keys(),...maps[0].keys()])){
       const [x,y,z]=maps.map(m=>m.get(id));
       let i;
       if(!x||!y||!z)i=three(x,y,z);
       else if([x,y,z].some(i=>i.picks||i.offers))i=mergeStores(x,y,z,three,fields);
       else if(y.got!==x.got&&z.got!==x.got&&!eq(y,z)){
         i=fields(x,y,z,['got','by','review','picked']);
         i.got=Math.max(0,Math.min(99999999,y.got+z.got-x.got));i.by=y.by;i.review=true;
       }else i=fields(x,y,z);
       if(i)o.items.push(i);
     }
     return {body:encode(o),title:three(base.title,local.title,other.title)};
   }catch{return null}
 }
 // Product data belongs to the reusable list. Picks and plans belong to one trip.
 const codes=['coles','woolworths','aldi','iga'];
 const chains={coles:'Coles',woolworths:'Woolworths',aldi:'ALDI',iga:'IGA'};
 const chain=t=>t.chain??codes.find(k=>key(t.name).split(/\W/)[0]===k)??(/^woolies\b/i.test(t.name)?'woolworths':'');
 const by=(a,id)=>a?.find(x=>x.id===id);
 const offer=(i,id)=>by(i.offers,id)||{id}, pick=(i,id)=>by(i.picks,id)||{id,got:0};
 const sum=(xs,fn)=>xs?.reduce((n,x)=>n+fn(x),0)||0;
 const unassigned=i=>i.got-sum(i.picks,p=>p.got);
 const left=i=>Math.max(0,i.want-i.got);
 const status=(i,id)=>pick(i,id).state||(offer(i,id).excluded?'never':'');
 const unavailable=(i,id)=>['missing','never'].includes(status(i,id));
 const money=v=>Number.isFinite(v)&&v>=0&&v<=99999999;
 const decimal=v=>{
   const raw=String(v).trim().replace(',','.');
   if(!raw)return null;
   if(!/^(?:\d{1,8}(?:\.\d{1,4})?|\.\d{1,4})$/.test(raw)||!money(+raw))throw Error('Use a positive number or zero, with up to four decimal places.');
   return +raw;
 };
 const url=value=>{
   if(!value||typeof value!=='string')return '';
   try{
     const u=new URL(value);
     if(u.protocol!=='https:'||u.username||u.password||u.port||u.href.length>1000)return '';
     u.hash='';
     for(const k of [...u.searchParams.keys()])if(/^(utm_|fbclid|gclid|session|token|email|ref$|auth|key$|account)/i.test(k))u.searchParams.delete(k);
     return u.href;
   }catch{return ''}
 };
 function barcode(raw){
   const s=String(raw).replace(/[ -]/g,'');
   if(!/^(?:\d{8}|\d{12,14})$/.test(s)||/^0+$/.test(s))return '';
   const total=[...s].reverse().reduce((n,d,j)=>n+Number(d)*(j%2?3:1),0);
   return total%10?'':s;
 }
 function cutoff(now=Date.now()){
   const d=new Date(now),day=d.getUTCDate();
   d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-6);
   const last=new Date(d);last.setUTCMonth(last.getUTCMonth()+1,0);
   d.setUTCDate(Math.min(day,last.getUTCDate()));return +d;
 }
 function setPrice(a,v,now=Date.now()){
   if(v===a.price)return;
   if(a.price!=null){
     a.history=[{value:a.price,time:a.priceAt},...(a.history||[])]
       .slice(0,3);
   }
   if(v==null){delete a.price;delete a.priceAt;return}
   if(!money(v))throw Error('Invalid price.');
   a.price=v;a.priceAt=now;
 }
 function replace(i,k,v){i[k]=[...(i[k]||[]).filter(x=>x.id!==v.id),v]}
 const optional=(x,fn)=>x===undefined||fn(x);
 const tm=x=>Number.isSafeInteger(x)&&x>=0&&x<=8640000000000000;
 const array=(a,fn)=>optional(a,v=>Array.isArray(v)&&v.every(x=>x&&string(x.id,64)&&x.id&&fn(x))&&ids(v.map(x=>x.id)));
 const link=s=>string(s,1000)&&!!url(s);
 const stock=['','here','low','missing'];
 function validMarket(i){
   return array(i.offers,a=>
     optional(a.price,money)&&optional(a.priceAt,tm)&&optional(a.checked,tm)&&optional(a.url,link)&&
     optional(a.name,s=>string(s,160))&&optional(a.code,s=>!!barcode(s))&&optional(a.excluded,x=>typeof x==='boolean')&&
     optional(a.alt,x=>Array.isArray(x)&&x.length<=6&&x.every(link))&&
     optional(a.history,x=>Array.isArray(x)&&x.length<=3&&x.every(h=>h&&money(h.value)&&tm(h.time))))&&
     array(i.alloc,a=>int(a.n,1))&&array(i.picks,a=>Object.keys(a).every(k=>['id','got','state','time','paid','limit'].includes(k))&&
       int(a.got)&&optional(a.limit,int)&&optional(a.paid,money)&&optional(a.state,x=>stock.includes(x))&&optional(a.time,tm))&&unassigned(i)>=0;
 }
 function validStore(t){
   return optional(t.home,link)&&optional(t.chain,s=>s===''||codes.includes(s))&&optional(t.branch,s=>string(s,80))&&optional(t.preferred,v=>typeof v==='boolean');
 }
 function setPick(i,a,actor,date){
   const total=i.got-pick(i,a.id).got+a.got;
   if(!int(total))throw Error('Check collected amounts.');
   const amountChanged=i.got!==total;
   replace(i,'picks',a);
   if(amountChanged)change(i,total,actor,date);
   else i.by=actor;
 }
 function adjust(i,total,id,actor,date){
   const diff=total-i.got;
   if(id){
     const a={...pick(i,id)};a.got+=diff;
     if(a.got<0)throw Error('Edit the quantities at each store under Prices & stores.');
     setPick(i,a,actor,date);
   }else{
     if(total<sum(i.picks,a=>a.got))throw Error('Reduce the collected quantity at its store first.');
     change(i,total,actor,date);
   }
 }
 function capacity(i,id){
   if(unavailable(i,id))return 0;
   const a=pick(i,id);return a.limit==null?left(i):Math.max(0,a.limit-a.got);
 }
 // A short store can hand its unfilled allocation to another store. Never count it twice.
 function distribute(i,order,existing=true){
   let need=left(i);const result=[];
   const take=(id,n)=>{
     const row=by(result,id),qty=Math.min(need,n,capacity(i,id)-(row?.n||0));
     if(qty<=0)return;
     if(row)row.n+=qty;else result.push({id,n:qty});
     need-=qty;
   };
   if(existing)for(const a of i.alloc||[])take(a.id,Math.max(0,a.n-pick(i,a.id).got));
   for(const id of order)take(id,need);
   return {result,need};
 }
 function route(i){
   const plan=i.alloc||[],assigned=tags(i);
   const fallback=assigned.some(id=>unavailable(i,id))||plan.some(a=>capacity(i,a.id)<Math.min(left(i),a.n-pick(i,a.id).got));
   const order=[...new Set([...plan.map(a=>a.id),...assigned,...(i.offers||[]).map(a=>a.id)])];
   return {...distribute(i,fallback?order:[]),fallback};
 }
 function plan(o,items,mode='cheap',tolerance=0){
   const choices=new Map(),selected=new Set(),rows=[];
   for(const i of items.filter(i=>active(i)&&left(i)&&!i.review)){
     const opts=o.stores.filter(t=>money(offer(i,t.id).price)&&capacity(i,t.id)>0&&
       (mode!=='stock'||['here','low'].includes(status(i,t.id)))).map(t=>{
         const price=offer(i,t.id).price;
         return {id:t.id,price,score:price-(mode==='preferred'&&t.preferred?tolerance:0)};
       }).sort((a,b)=>a.score-b.score||a.price-b.price);
     choices.set(i,opts);
   }
   if(mode==='few'){
     // Greedy coverage, with price breaking equal coverage ties.
     for(let k=0;k<o.stores.length;k++){
       const candidates=new Map();
       for(const [i,opts] of choices){
         const {need}=distribute(i,opts.filter(t=>selected.has(t.id)).map(t=>t.id),false);
         if(!need)continue;
         for(const t of opts)if(!selected.has(t.id)){
           const c=candidates.get(t.id)||{id:t.id,n:0,cost:0},n=Math.min(need,capacity(i,t.id));
           c.n+=n;c.cost+=n*t.price;candidates.set(t.id,c);
         }
       }
       const best=[...candidates.values()].sort((a,b)=>b.n-a.n||a.cost-b.cost)[0];if(!best)break;
       selected.add(best.id);
     }
   }
   let total=0,unknown=0;
   for(const [i,opts] of choices){
     const {result,need}=distribute(i,opts.filter(t=>mode!=='few'||selected.has(t.id)).map(t=>t.id),false);
     const cost=sum(result,a=>offer(i,a.id).price*a.n);
     rows.push({i,result,need,cost});total+=cost;unknown+=need;
   }
   return {rows,total,unknown};
 }
 function allocate(i,result){
   i.alloc=result.map(a=>({id:a.id,n:a.n+pick(i,a.id).got}));
   i.temp=[...new Set([...result.map(a=>a.id),...(i.picks||[]).filter(a=>a.got).map(a=>a.id)])];
 }
 function mergeStores(x,y,z,three,fields){
   const next=fields(x,y,z,['offers','picks','got','by','picked','review']);
   for(const k of ['offers','picks']){
     const all=new Set([x,y,z].flatMap(a=>a[k]?.map(s=>s.id)||[]));
     if(all.size)next[k]=[...all].map(id=>three(...[x,y,z].map(a=>by(a[k],id)))).filter(Boolean);
   }
   const [a,b,c]=[x,y,z].map(unassigned);
   const double=b!==a&&c!==a;
   next.got=sum(next.picks,t=>t.got)+(double?Math.max(0,b+c-a):three(a,b,c));
   const sameStore=(x.picks||[]).concat(y.picks||[]).some(t=>pick(y,t.id).got!==pick(x,t.id).got&&pick(z,t.id).got!==pick(x,t.id).got&&y.by!==z.by);
   next.review=double||sameStore||three(x.review,y.review,z.review)||next.got>next.want&&y.got!==x.got&&z.got!==x.got;
   next.by=y.by!==x.by||y.got!==x.got?y.by:z.by;
   if(done(next))next.picked=y.picked||z.picked||stamp();
   return next;
 }
 const market={chains,chain,by,offer,pick,unassigned,left,status,unavailable,money,decimal,url,barcode,cutoff,setPrice,replace,setPick,adjust,capacity,route,plan,allocate};
 return {market,prefix,titleMark,read,encode,defaults,fresh,key,uid,group,item,tags,done,active,totals,suggest,learn,change,next,due,drag,tripCopy,plain,parse,permitted,merge,stamp};
})();
