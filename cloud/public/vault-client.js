// Only the notebook origin can use its session cookie and device-bound key.
import './shopping.js';
const shop=globalThis.DDShop;
const titleInfo=t=>t.startsWith(shop.titleMark)?{title:t.slice(3),shopping:true}:{title:t};
const asTitle=v=>v.body.startsWith(shop.prefix)?shop.titleMark+v.title:v.title;
import {api} from './common.js';
import {deviceKey,importCode,open,seal} from './keys.js';
import {recalledCode} from './transfer.js';

export async function rememberedKey(account,proof) {
  if(!proof || !account)return null;
  try {
    const saved=await deviceKey(account,'get');
    if(!saved)return null;
    const code=saved.local?await recalledCode(account,saved):null;
    const key=code?await importCode(code):saved;
    if(await open(key,[account,'vault'],proof)==='DuelDoc notebook v1')return {key,code};
  } catch {
    // A stale or unreadable key must fall back to the normal unlock screen.
  }
  return null;
}

export async function resumeNotebook() {
  const state=await api('me');
  if(state.state!=='signed-in')return {state:state.state};
  const {account,proof}=state;
  const saved=await rememberedKey(account,proof);
  if(state.freshEmail && (state.emailUnlock||!proof))return {state:'email'};
  if(!saved)return state.transfer && proof ? {state:'pairing'} : {state:'unlock'};
  const key=saved.key;
  return {state:'ready',account,emailEnabled:state.emailUnlock,request:(operation,values)=>notebookRequest({operation,values},account,key)};
}

export async function notebookRequest(msg,owner,k) {
  const {operation,values:v}=msg;
  const call=(path,method,value)=>api(path,method,value,owner);
  async function share(action,values){
    const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(values))));
    const proof=btoa(String.fromCharCode(...hash)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
    const signature=await seal(k,[owner,'share-action',action],proof);
    return call('share/'+action,'POST',{...values,signature});
  }
  const keyFor=async r=>importCode(await open(k,[owner,'grant',r.id,r.epoch],r.box));
  const part=(r,field)=>['shared',r.id,r.epoch,r.rev,field];
  async function decrypt(r){
    const key=await keyFor(r);
    const read=f=>open(key,part(r,f),r[f]);
    return {id:r.id,rev:r.rev,role:r.role,shared:true,updated:r.updated,badge:r.badge,...titleInfo(await read('title')),body:await read('body'),
      links:r.links?JSON.parse(await read('links')):null};
  }
  if(operation==='sharing'){
    const {action,...payload}=v;
    const result=await share(action,payload);
    if(action==='revision')return decrypt(result);
    return result;
  }
  if(operation==='list') {
    const rows=await call('notes?shared=1');
    return Promise.all(rows.map(async row=>{
      const title=row.shared?await open(await keyFor(row),part(row,'title'),row.title):await open(k,[owner,row.id,row.rev,'title'],row.title);
      return {id:row.id,rev:row.rev,updated:row.updated,...titleInfo(title),...(row.shared?{shared:true,role:row.role,badge:row.badge}:{})};
    }));
  }
  if(v?.shared){
    if(operation==='get')return decrypt(await share('read',{id:v.id}));
    if(operation==='delete')return share('delete',{id:v.id,base:v.base});
    if(operation!=='put')throw Error('Unknown share action.');
    const row=await share('read',{id:v.id});
    if(row.rev!==v.base)throw Error('The note changed. Sync again to review both copies.');
    const key=await keyFor(row);row.rev++;
    const write=(f,value)=>seal(key,part(row,f),value);
    return share('save',{id:v.id,base:v.base,epoch:row.epoch,title:await write('title',asTitle(v)),
      body:await write('body',v.body),links:v.links?await write('links',JSON.stringify(v.links)):null});
  }
  if(!/^[a-f0-9-]{36}$/i.test(v?.id)) throw Error('Invalid note.');
  const path='notes/'+v.id;
  if(operation==='get') {
    const row=await call(path);
    const [title,body]=await Promise.all(['title','body'].map(field=>open(k,[owner,row.id,row.rev,field],row[field])));
    const note={id:row.id,rev:row.rev,...titleInfo(title),body};
    if(row.links)note.links=JSON.parse(await open(k,[owner,row.id,row.rev,'links'],row.links));
    return note;
  }
  if(operation==='put') {
    const [title,body]=await Promise.all(['title','body'].map(field=>seal(k,[owner,v.id,v.base+1,field],field==='title'?asTitle(v):v[field])));
    const links=v.links?await seal(k,[owner,v.id,v.base+1,'links'],JSON.stringify(v.links)):null;
    return call(path,'PUT',{title,body,links,base:v.base});
  }
  if(operation==='delete') return call(path,'DELETE',{base:v.base});
  throw Error('Unknown notebook action.');
}
