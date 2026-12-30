import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './fixture.mjs';
import {handle} from '../worker.mjs';
import {matches,productTick} from '../products.mjs';
import '../public/shopping.js';
import '../../recent.js';
import '../public/barcode.js';
const S=globalThis.DDShop,M=S.market;
const origin='https://example.test',now=Math.floor(Date.now()/1000);
function setup(){
 const f=fixture(),id=S.uid(),a=S.uid(),b=S.uid();
 const sessions=new Map();
 for(const name of [a,b]){
   const key=Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
   sessions.set(name,key);
 }
 async function api(op,tasks,account=a,from=origin){
   const cookie=sessions.get(account),device=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(cookie))).toString('base64url');
   f.sqlite.prepare('INSERT OR REPLACE INTO sessions VALUES (?,?,?)').run(device,account,now+500);
   const req=new Request(origin+'/api/products',{method:'POST',headers:{Origin:from,'Content-Type':'application/json',Cookie:'__Host-dueldoc='+cookie,'X-Notebook-Account':account},body:JSON.stringify({id,op,tasks})});
   return handle(req,f.env);
 }
 f.env.PRODUCT_SEARCH_MODE='light';
 return {...f,api,b,id};
}
const jobs=[{chain:'coles',q:'Milk 3L',item:'never-send-this',email:'private@example.test'},{chain:'aldi',q:'Bread'}];
const fake=()=>Response.json({results:[{title:'Milk',url:'https://www.coles.com.au/product/fresh?tracking=123',content:'$4.95 in stock'}]});
test('one-off search strips all identifiers, isolates accounts and seals payloads',async()=>{
 const {api,b,env,sqlite}=setup();
 assert.equal((await api('start',jobs)).status,200);
 assert.equal((await api('results',null,b)).status,404);
 assert.equal((await api('cancel',null,b)).status,404);
 assert.equal((await api('cancel',null,undefined,'https://another.test')).status,403);
 let calls=0;
 await productTick(env,now+2,async(url,options)=>{
   calls++;
   assert.equal(url,'https://api.tavily.com/search');
   assert.deepEqual(options.headers,{'Content-Type':'application/json','X-Tavily-Access-Mode':'keyless'});
   const body=JSON.parse(options.body);
   assert.equal(body.query,'Milk 3L');assert.deepEqual(body.include_domains,['coles.com.au']);
   assert.doesNotMatch(options.body,/private|never-send|email|account|Cookie|Bread/i);
   assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');
   return fake();
 });
 assert.equal(calls,1);
 assert.doesNotMatch(JSON.stringify(sqlite.prepare('SELECT * FROM product_jobs').all()),/Milk|Bread|coles|private|never-send|tracking/);
 const res=await (await api('results')).json();
 assert.equal(res.position,1);assert.equal(res.records[0].matches[0].hint,4.95);
 assert.equal(res.records[0].matches[0].stockHint,'Listed as in stock');
 assert.equal(res.records[0].matches[0].url,'https://www.coles.com.au/product/fresh');
 assert.equal((await api('cancel')).status,200);
 await productTick(env,now+100,()=>{calls++;return fake()});assert.equal(calls,1);
 assert.equal((await (await api('results')).json()).phase,'cancelled');
 await api('clear');assert.equal(sqlite.prepare('SELECT count(*) n FROM product_jobs').get().n,0);
});
test('no tasks run until explicitly requested, invalid input and disabled configuration are rejected',async()=>{
 const {env,api}=setup();let n=0;
 await productTick(env,now,()=>{n++});assert.equal(n,0);
 for(const t of [[],[{chain:'unknown',q:'milk'}],[{chain:'coles',q:'mail@example.com'}],Array(13).fill(jobs[0])])assert.equal((await api('start',t)).status,400);
 env.PRODUCT_SEARCH_MODE='off';assert.equal((await api('start',jobs)).status,503);
});
test('cancelling during a request discards the late result and stops future requests',async()=>{
 const {api,env}=setup();await api('start',jobs);
 await productTick(env,now+2,async()=>{await api('cancel');return fake()});
 const result=await (await api('results')).json();assert.equal(result.phase,'cancelled');assert.equal(result.records.length,0);
});
test('a busy provider stops the queue without retrying another way',async()=>{
 const {api,env}=setup();env.TAVILY_API_KEY='fake';await api('start',jobs);
 let attempts=0;
 const run=(url,o)=>{attempts++;assert.equal(o.headers.Authorization,'Bearer fake');return new Response('',{status:429})};
 await productTick(env,now+2,run);await productTick(env,now+300,run);
 assert.equal(attempts,1);assert.equal((await (await api('status')).json()).phase,'paused');
});
test('single-provider failures do not prevent completing other searches, no later repeats',async()=>{
 const {api,env}=setup();await api('start',jobs);
 await productTick(env,now+3,()=>{throw Error('offline')});
 await productTick(env,now+90,()=>Response.json({results:[]}));
 const r=await (await api('results')).json();assert.equal(r.phase,'complete');assert.equal(r.records[0].failed,true);assert.deepEqual(r.records[1].matches,[]);
 let n=0;await productTick(env,now+300,()=>n++);assert.equal(n,0);
});
test('only relevant Australian retailer product URLs survive with no currency assumptions',()=>{
 for(const [site,path] of [['aldi','aldi.com.au/product/a'],['coles','coles.com.au/product/a'],['woolworths','woolworths.com.au/shop/productdetails/52'],['iga','igashop.com.au/product/b']]){
   const results=['https://'+path,'http://'+path,'https://invalid.test/product/12','javascript:1','https://coles.com.au/recipes/1'].map(url=>({url,title:'Item',content:'$1.00 or $2.00'}));
   const m=matches(site,{results});assert.equal(m.length,1);assert.equal(m[0].hint,undefined);
 }
 assert.equal(M.url('javascript:alert(1)'),'');assert.equal(M.url('https://user:pass@shop.example/'),'');
});
function list(){
 const o=S.fresh(),i=S.item(o,'Milk');i.want=8;o.items.push(i);
 for(const [name,price] of [['Coles',4.65],['Woolworths',4.8]]){
   const id=S.group(o,name,true);M.replace(i,'offers',{id,price,priceAt:Date.now()});M.replace(i,'picks',{id,got:0,limit:5});
 }
 const plan=M.plan(o,[i]);M.allocate(i,plan.rows[0].result);
 return {o,i,plan,a:o.stores[0].id,b:o.stores[1].id};
}
test('eight items split into five plus three, three found at first store shifts two to second',()=>{
 const {o,i,plan,a,b}=list();
 assert.deepEqual(i.alloc,[{id:a,n:5},{id:b,n:3}]);assert.equal(plan.total,37.65);
 M.setPick(i,{id:a,got:3,state:'missing'},'shopper1');assert.deepEqual(M.route(i).result,[{id:b,n:5}]);
 M.adjust(i,8,b,'shopper2');assert.equal(M.pick(i,b).got,5);assert.ok(S.done(i));
 S.next(o);assert.equal(i.picks,undefined);assert.equal(i.alloc,undefined);assert.equal(i.got,0);assert.equal(i.offers.length,2);
 assert.equal(o.past[0].items[0].offers,undefined);
});
test('two shoppers on the same item at different stores merge without overwriting each other',()=>{
 const {o,a,b}=list(),x=structuredClone(o),y=structuredClone(o);
 M.setPick(x.items[0],{id:a,got:5,state:'here'},'A');M.setPick(y.items[0],{id:b,got:3,paid:4.5},'B');
 const note=data=>({title:'test',body:S.encode(data)});
 const merged=S.read(S.merge(note(o),note(x),note(y)).body);
 assert.equal(merged.items[0].got,8);assert.equal(M.pick(merged.items[0],a).got,5);assert.equal(M.pick(merged.items[0],b).got,3);
 assert.equal(merged.items[0].review,false);assert.ok(S.permitted(y,merged,'A'));
 const undo=DDRecent.revert(merged,DDRecent.diff(y,merged));assert.deepEqual(undo,y);
});
test('restricted shopper can report a shortage, but cannot change product prices, links, allocations or store metadata',()=>{
 const {o,a}=list(),n=structuredClone(o);
 M.setPick(n.items[0],{id:a,got:1,state:'missing',paid:3.5},'A');
 assert.ok(S.permitted(o,n,'A'));assert.ok(!S.permitted(o,n,'B'));
 for(const fn of [x=>x.items[0].offers[0].price=1,x=>x.items[0].offers[0].url='https://example.test',x=>x.items[0].alloc[0].n=9,x=>x.stores[0].home='https://example.test',x=>x.items[0].picks[1].url='https://example.test']){
   const m=structuredClone(n);fn(m);assert.ok(!S.permitted(o,m,'A'));
 }
});
test('last three different prices, six-month display cutoff, unchanged amounts and stale last price',()=>{
 const a={};for(let n=1;n<=6;n++)M.setPrice(a,n,Date.UTC(2026,n,10));
 M.setPrice(a,6);assert.deepEqual(a.history.map(x=>x.value),[5,4,3]);
 assert.equal(M.cutoff(Date.UTC(2026,7,31)),Date.UTC(2026,1,28));assert.equal(a.price,6);
 assert.equal(M.decimal('1,23'),1.23);assert.equal(M.decimal(''),null);assert.throws(()=>M.decimal('-5'));
});
test('incomplete prices do not count as zero-cost purchases and reported stock is optional',()=>{
 const {o,i}=list();assert.equal(M.plan(o,[i],'stock').unknown,8);
 delete i.offers[0].price;assert.equal(M.plan(o,[i]).unknown,3);
 i.offers[1].excluded=true;assert.equal(M.plan(o,[i]).unknown,8);
});
test('local barcode reader decodes EAN-13 pixels and validates check digits',()=>{
const digits='4006381333931';
const L=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
const R=L.map(x=>[...x].map(c=>1-c).join('')),G=R.map(x=>[...x].reverse().join(''));
const bars='000000000000101'+[L,G,L,L,G,G].map((p,i)=>p[digits[i+1]]).join('')+'01010'+[...digits.slice(7)].map(d=>R[d]).join('')+'101000000000000';
const width=bars.length*4,height=120,data=new Uint8ClampedArray(width*height*4)
for(let i=0;i<data.length;i+=4){const c=bars[Math.floor((i/4%width)/4)]==='1'?0:255;data.set([c,c,c,255],i)}
assert.equal(readGroceryCode({data,width,height}),digits);assert.equal(M.barcode(digits),digits);assert.equal(M.barcode('4006381333932'),'');
});
