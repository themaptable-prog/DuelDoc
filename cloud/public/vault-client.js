// Only the notebook origin can use its session cookie and device-bound key.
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
  if(operation==='list') {
    const rows=await call('notes');
    return Promise.all(rows.map(async row=>({id:row.id,rev:row.rev,updated:row.updated,title:await open(k,[owner,row.id,row.rev,'title'],row.title)})));
  }
  if(!/^[a-f0-9-]{36}$/i.test(v?.id)) throw Error('Invalid note.');
  const path='notes/'+v.id;
  if(operation==='get') {
    const row=await call(path);
    const [title,body]=await Promise.all(['title','body'].map(field=>open(k,[owner,row.id,row.rev,field],row[field])));
    const note={id:row.id,rev:row.rev,title,body};
    if(row.links)note.links=JSON.parse(await open(k,[owner,row.id,row.rev,'links'],row.links));
    return note;
  }
  if(operation==='put') {
    const [title,body]=await Promise.all(['title','body'].map(field=>seal(k,[owner,v.id,v.base+1,field],v[field])));
    const links=v.links?await seal(k,[owner,v.id,v.base+1,'links'],JSON.stringify(v.links)):null;
    return call(path,'PUT',{title,body,links,base:v.base});
  }
  if(operation==='delete') return call(path,'DELETE',{base:v.base});
  throw Error('Unknown notebook action.');
}
