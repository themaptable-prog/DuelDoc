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
 const validItem=i=>i&&string(i.id,64)&&!!i.id&&string(i.name)&&i.name.trim()&&string(i.cat,64)&&int(i.want,1)&&int(i.got)&&
    ids(i.tags)&&ids(i.last)&&(i.temp===null||ids(i.temp))&&typeof i.skip==='boolean'&&typeof i.due==='boolean'&&
    (!i.picked||string(i.picked,10))&&(!i.bought||string(i.bought,10))&&(!i.cycle||string(i.cycle,10))&&
    typeof i.once==='boolean'&&string(i.by,64)&&typeof i.review==='boolean'&&int(i.step)&&
    (i.schedule===null||i.schedule&&['calendar','purchase','trip'].includes(i.schedule.kind)&&int(i.schedule.every,1,9999)&&int(i.schedule.qty,1)&&string(i.schedule.start,10));
 const valid=o=>o&&string(o.trip,64)&&int(o.num,1)&&Number.isSafeInteger(o.start)&&int(o.keep,0,50)&&
    Array.isArray(o.items)&&o.items.every(validItem)&&ids(o.items.map(i=>i.id))&&
    [o.cats,o.stores].every(a=>Array.isArray(a)&&a.every(c=>c&&string(c.id,64)&&string(c.name,80)&&ids(c.order||[])&&ids(c.tags||[]))&&ids(a.map(c=>c.id)))&&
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
     i.skip=false;i.got=0;i.temp=null;i.by='';i.review=false;delete i.picked;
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
     const omit=({got,skip,by,picked,review,...rest})=>rest;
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
       else if(y.got!==x.got&&z.got!==x.got&&!eq(y,z)){
         i=fields(x,y,z,['got','by','review','picked']);
         i.got=Math.max(0,Math.min(99999999,y.got+z.got-x.got));i.by=y.by;i.review=true;
       }else i=fields(x,y,z);
       if(i)o.items.push(i);
     }
     return {body:encode(o),title:three(base.title,local.title,other.title)};
   }catch{return null}
 }
 return {prefix,titleMark,read,encode,defaults,fresh,key,uid,group,item,tags,done,active,totals,suggest,learn,change,next,due,drag,tripCopy,plain,parse,permitted,merge,stamp};
})();
