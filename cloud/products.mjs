import {seal,open,importCode} from './public/keys.js';
const stores={
 coles:['coles.com.au',/^\/product\//],
 woolworths:['woolworths.com.au',/^\/shop\/productdetails\//],
 aldi:['aldi.com.au',/^\/product\//],
 iga:['igashop.com.au',/^\/product\//]
};
const configured=env=>(!!env.TAVILY_API_KEY||env.PRODUCT_SEARCH_MODE==='light')&&/^[0-9a-f]{64}$/i.test(env.NOTEBOOK_WRAP_KEY||'');
const query=(env,sql,...args)=>env.DB.prepare(sql).bind(...args);
const context=(owner,id)=>['shopping-search-v1',owner,id];
const keyFor=env=>importCode(env.NOTEBOOK_WRAP_KEY);
export async function products(input,{env,account,now,fail,uuid,digest}){
 const {op,id,tasks}=input;
 if(op==='info')return {configured:configured(env),light:!env.TAVILY_API_KEY};
 if(!uuid.test(id||''))fail(400,'Invalid search identifier.');
 const owner=await digest('product-search:'+account);
 const run=(sql,...args)=>query(env,sql,...args).run();
 if(op==='clear'){
   await run('DELETE FROM product_jobs WHERE id=? AND owner=?',id,owner);return {cleared:true};
 }
 if(op==='start'){
   if(!configured(env))fail(503,'Online product search is disabled.');
   if(!env.TAVILY_API_KEY&&tasks?.length>12)fail(400,'Light search allows up to 12 combinations per batch.');
   if(!Array.isArray(tasks)||!tasks.length||tasks.length>100)fail(400,'Select 1–100 item and retailer combinations.');
   const clean=tasks.map(t=>{
     if(!t||typeof t.chain!=='string'||!Object.hasOwn(stores,t.chain)||typeof t.q!=='string'||!t.q.trim()||t.q.length>100||/[@\r\n]|https?:\/\//i.test(t.q))fail(400,'Use product names only. Remove email addresses, URLs and line breaks.');
     return {chain:t.chain,q:t.q.trim()};
   });
   const payload=await seal(await keyFor(env),context(owner,id),JSON.stringify(clean));
   const inserted=await run(`INSERT OR IGNORE INTO product_jobs(id,owner,payload,total,ready,expires)
     SELECT ?,?,?,?,?,? WHERE (SELECT count(*) FROM product_jobs WHERE owner=? AND expires>?)<8
     AND NOT EXISTS (SELECT 1 FROM product_jobs WHERE owner=? AND phase='queued' AND expires>?)`,id,owner,payload,clean.length,now,now+86400,owner,now,owner,now);
   if(!inserted.meta.changes)fail(409,'An active search exists or too many results are saved. Finish or clear a search first.');
   return {phase:'queued',position:0,total:clean.length};
 }
 if(op==='cancel')await run("UPDATE product_jobs SET phase='cancelled',lease=NULL WHERE id=? AND owner=? AND phase='queued'",id,owner);
 const row=await query(env,'SELECT * FROM product_jobs WHERE id=? AND owner=? AND expires>?',id,owner,now).first();
 if(!row)fail(404,'This search has expired or belongs to a different account.');
 const {phase,position,total,expires}=row;
 if(op==='status'||op==='cancel')return {phase,position,total,expires};
 if(op!=='results')fail(400,'Unknown action.');
 const records=JSON.parse(await open(await keyFor(env),context(owner,id),row.payload));
 return {phase,position,total,expires,records:records.slice(0,position)};
}
export function matches(chain,data){
 const [host,path]=stores[chain],links=new Set(),out=[];
 for(const result of Array.isArray(data.results)?data.results:[]){
   try{
     const u=new URL(result.url);
     if(u.protocol!=='https:'||u.port||u.username||u.password||![host,'www.'+host].includes(u.hostname)||!path.test(u.pathname)||u.pathname.length>420)continue;
     const url=u.origin+u.pathname;if(links.has(url)||typeof result.title!=='string')continue;
     const name=result.title.replace(/\s+/g,' ').trim().slice(0,160);if(!name)continue;
     links.add(url);
     const prices=[...new Set([...String(result.content||'').matchAll(/\$\s?(\d{1,6}\.\d{2})(?!\d)/g)].map(m=>m[1]))];
     const content=String(result.content||'');
     const sold=/\b(?:out of stock|sold out|currently unavailable)\b/i.test(content);
     const stockHint=sold?'Listed as unavailable':/\bin stock\b/i.test(content)?'Listed as in stock':'';
     out.push({name,url,stockHint,...(prices.length===1?{hint:Number(prices[0])}:{})});
     if(out.length===4)break;
   }catch{}
 }
 return out;
}
export async function productTick(env,now,send=fetch){
 if(!configured(env))return;
 const lease=crypto.randomUUID();
 const sql=(s,...v)=>query(env,s,...v);
 const row=await sql(`UPDATE product_jobs SET ready=?,lease=? WHERE id=(
 SELECT id FROM product_jobs WHERE phase='queued' AND ready<=? AND expires>? ORDER BY ready,id LIMIT 1) RETURNING *`,now+120,lease,now,now).first();
 if(!row)return;
 const {id,owner,position}=row,ctx=context(owner,id);
 const pause=phase=>sql("UPDATE product_jobs SET phase=?,lease=NULL WHERE id=? AND lease=?",phase,id,lease).run();
 let records,key;
 try{
   key=await keyFor(env);records=JSON.parse(await open(key,ctx,row.payload));
 }catch{return pause('failed')}
 const t=records[position],host=stores[t.chain][0];
 const date=new Date(now*1000),month=date.toISOString().slice(0,7),end=Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,1)/1000;
 // Bound attempts even if the provider fails. Billing caps are also configurable at the provider.
 for(const [bucket,limit] of [['all',env.TAVILY_API_KEY?900:100],[owner,env.TAVILY_API_KEY?250:40]]){
   const usage=await sql('INSERT INTO limits(bucket,count,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 WHERE count<? RETURNING count','products:'+month+':'+bucket,end,limit).first();
   if(!usage)return pause('limit');
 }
 if(!await sql("SELECT 1 FROM product_jobs WHERE id=? AND lease=? AND phase='queued'",id,lease).first())return;
 try{
   const res=await send('https://api.tavily.com/search',{
     method:'POST',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000),
     headers:{'Content-Type':'application/json',...(env.TAVILY_API_KEY?{'Authorization':'Bearer '+env.TAVILY_API_KEY}:{'X-Tavily-Access-Mode':'keyless'})},
     body:JSON.stringify({query:t.q,include_domains:[host],search_depth:'basic',max_results:6,include_raw_content:false,include_answer:false})
   });
   if([401,402,403,429,432,433].includes(res.status))return pause('paused');
   if(!res.ok)throw Error();
   t.matches=matches(t.chain,await res.json());
 }catch{t.failed=true}
 t.time=now*1000;
 const updated=await seal(key,ctx,JSON.stringify(records));
 await sql(`UPDATE product_jobs SET payload=?,position=position+1,phase=?,ready=?,lease=NULL
   WHERE id=? AND lease=? AND phase='queued'`,updated,position+1===row.total?'complete':'queued',now+55,id,lease).run();
}
