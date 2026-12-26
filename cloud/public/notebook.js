import {api} from './common.js';
import {generateCode,importCode,seal,open,deviceKey} from './keys.js';

const el=id=>document.getElementById(id);
const views=['login','pending','unlock','workspace'];
let account=null, proof=null, key=null, note=null, dirty=false, busy=false, timer, view='';
let skipRemembered=false, editorOrigin=null, pendingSave=null;
const importNonce=new URLSearchParams(location.hash.slice(1)).get('import');
if(importNonce) history.replaceState(null,'',location.pathname);
let awaitingDraft=!!(importNonce && window.opener);
function requestDraft() {
  if(!awaitingDraft || !editorOrigin || !window.opener) return;
  window.opener.postMessage({type:'dueldoc-request-draft',nonce:importNonce},editorOrigin);
  tell('Waiting for the active document from the editor tab…');
}
window.addEventListener('message',event=>{
  if(!awaitingDraft || !key || event.origin!==editorOrigin || event.source!==window.opener ||
     event.data?.type!=='dueldoc-draft' || event.data.nonce!==importNonce ||
     typeof event.data.title!=='string' || typeof event.data.body!=='string') return;
  awaitingDraft=false;
  if(dirty && !confirm('Replace unsaved edits with the document from the editor?')) return;
  clearEditor();el('title').value=event.data.title.slice(0,150);el('body').value=event.data.body;
  dirty=true;tell('Document copied into the notebook editor. Choose Save note to encrypt and store it.');
});
const tell=message=>{el('status').textContent=message;};
const vaultApi=(path,method,value)=>api(path,method,value,account);
function show(next) {
  clearTimeout(timer);
  view=next;
  for (const id of views) el(id).hidden=id!==next;
  el('lock').hidden=next!=='workspace';
  el('logout').hidden=!['unlock','workspace'].includes(next);
  el('retry').hidden=true;
}
function clearEditor() {
  note=null; pendingSave=null; dirty=false;
  el('title').value=''; el('body').value='';
  el('remove').hidden=el('saveCopy').hidden=true;
  for(const item of el('list').children) item.removeAttribute('aria-current');
}
function clearSecrets() {
  key=null; clearEditor(); el('list').replaceChildren();
  el('generated').value=el('keyInput').value='';
  el('backedUp').checked=el('remember').checked=false;
}
function canLeave() {return !dirty || confirm('Discard unsaved edits to this note?');}
async function run(fn) {
  if(busy) return;
  busy=true;
  const main=document.querySelector('main');main.inert=true;
  try {await fn();}
  catch(e) {
    tell(e.message);
    if(e.status===401 && view==='workspace') tell(e.message+' Sign in in another tab, then save again here.');
  } finally {main.inert=false;busy=false;}
}
function action(id,event,fn) {
  el(id).addEventListener(event,e=>{e.preventDefault();run(fn);});
}
function showUnlock() {
  show('unlock');
  const fresh=!proof;
  el('keyTitle').textContent=fresh?'Create your encrypted notebook':'Unlock notebook';
  el('keyHint').textContent=fresh?'Save this key in your password manager. You need it on new devices. Losing every copy means losing access to your notes.':'Enter the notebook key you saved when you created this account’s notebook.';
  el('newKey').hidden=!fresh;el('existingKey').hidden=fresh;
  el('generated').value=fresh?generateCode():'';
  el('keyInput').required=!fresh; el('backedUp').required=fresh;
  el('keySubmit').textContent=fresh?'Create notebook':'Unlock';
  tell('');
}
async function validKey(candidate) {
  try {return (await open(candidate,[account,'vault'],proof))==='DuelDoc notebook v1';}
  catch {return false;}
}
async function enter(candidate) {
  key=candidate;show('workspace');clearEditor();
  await listNotes();
  tell('Notebook unlocked.');requestDraft();
}
function pending(state) {
  show('pending');el('code').textContent=state.code;
  tell('');
  timer=setTimeout(checkSession,document.hidden?18000:6000);
}
async function checkSession() {
  if(busy) {timer=setTimeout(checkSession,1200);return;}
  await run(async()=>{
    try {
      const state=await api('me');
      if(state.state==='pending') return pending(state);
      if(state.state==='signed-out') {
        const expired=view==='pending';clearSecrets();account=null;proof=null;
        show('login');tell(expired?'The request expired or was cancelled. You can request another link.':'');return;
      }
      account=state.account;proof=state.proof;editorOrigin=state.editorOrigin;
      showUnlock();
      if(proof && !skipRemembered) {
        const saved=await deviceKey(account,'get').catch(()=>null);
        if(saved && await validKey(saved)) await enter(saved);
      }
    } catch(e) {
      tell(e.message);el('retry').hidden=false;
      if(view==='pending') timer=setTimeout(checkSession,15000);
    }
  });
}
action('emailForm','submit',async()=>pending(await api('start','POST',{email:el('email').value.trim()})));
action('cancel','click',async()=>{
  await api('logout','POST',{});show('login');tell('Sign-in request cancelled.');
});
action('copyKey','click',async()=>{
  try {await navigator.clipboard.writeText(el('generated').value);tell('Notebook key copied.');}
  catch {el('generated').select();tell('Select and copy the notebook key.');}
});
action('keyForm','submit',async()=>{
  const candidate=await importCode(proof?el('keyInput').value:el('generated').value);
  if(proof) {
    if(!await validKey(candidate)) throw new Error('This key does not unlock this notebook.');
  } else {
    const sealed=await seal(candidate,[account,'vault'],'DuelDoc notebook v1');
    try {await vaultApi('vault','POST',{proof:sealed});}
    catch(e) {
      if(e.status===409){proof=(await api('me')).proof;showUnlock();}
      throw e;
    }
    proof=sealed;
  }
  const remember=el('remember').checked;
  el('generated').value=el('keyInput').value='';
  let deviceSaved=true;
  if(remember) {try{await deviceKey(account,'put',candidate);}catch{deviceSaved=false;}}
  await enter(candidate);
  if(!deviceSaved) tell('Unlocked for this tab. This browser could not remember the key.');
});
async function forget() {
  skipRemembered=true;
  try {await deviceKey(account,'delete');return true;}
  catch {return false;}
}
action('lock','click',async()=>{
  if(!canLeave()) return;
  const forgotten=await forget();clearSecrets();showUnlock();
  tell(forgotten?'Notebook locked.':'Locked here. Browser storage could not confirm removal of the remembered key.');
});
action('logout','click',async()=>{
  if(!canLeave()) return;
  const forgotten=await forget();
  clearSecrets();showUnlock();
  await api('logout','POST',{});
  account=proof=null;el('email').value='';show('login');
  tell(forgotten?'Signed out.':'Signed out. Browser storage could not confirm removal of the remembered key.');
});
async function listNotes() {
  const rows=await vaultApi('notes');
  const buttons=await Promise.all(rows.map(async row=>{
    const label=await open(key,[account,row.id,row.rev,'title'],row.title);
    const button=document.createElement('button');
    button.textContent=label;button.dataset.id=row.id;
    if(note?.id===row.id) button.setAttribute('aria-current','true');
    button.onclick=()=>run(async()=>{
      if(!canLeave()) return;
      const full=await vaultApi('notes/'+row.id);
      const [title,body]=await Promise.all(['title','body'].map(field=>open(key,[account,full.id,full.rev,field],full[field])));
      clearEditor();note={id:full.id,rev:full.rev};
      el('title').value=title;el('body').value=body;
      el('remove').hidden=false;button.setAttribute('aria-current','true');tell('');
    });
    return button;
  }));
  el('list').replaceChildren(...buttons);
  if(!rows.length) el('list').textContent='No saved notes yet.';
}
action('refresh','click',async()=>{await listNotes();tell(dirty?'List refreshed. Your edits are still here.':'List refreshed.');});
action('newNote','click',async()=>{if(canLeave()){clearEditor();tell('New note.');setTimeout(()=>el('title').focus(),0);}});
for(const id of ['title','body']) el(id).oninput=()=>{dirty=true;tell('Unsaved edits');};
async function save(asCopy) {
  const title=el('title').value.trim(), body=el('body').value;
  if(!title) throw new Error('Enter a title.');
  if(new TextEncoder().encode(body).length>256*1024) throw new Error('Keep this note under 256 KiB.');
  const base=asCopy?0:(note?.rev || 0);
  // Keep the same encrypted request for a retry if its acknowledgement is lost.
  const previous=pendingSave?.asCopy===asCopy ? pendingSave : null;
  const id=previous?.id || (!asCopy && note?.id) || crypto.randomUUID();
  if(!previous || previous.title!==title || previous.body!==body || previous.payload.base!==base) {
    const boxes=await Promise.all([['title',title],['body',body]].map(([field,value])=>seal(key,[account,id,base+1,field],value)));
    pendingSave={id,asCopy,title,body,payload:{base,title:boxes[0],body:boxes[1]}};
  }
  try {await vaultApi('notes/'+id,'PUT',pendingSave.payload);}
  catch(e) {if(e.status===409) el('saveCopy').hidden=false;throw e;}
  note={id,rev:base+1};dirty=false;pendingSave=null;
  el('remove').hidden=false;el('saveCopy').hidden=true;
  tell(asCopy?'Copy saved.':'Saved.');
  await listNotes();
}
action('noteForm','submit',()=>save(false));
action('saveCopy','click',()=>save(true));
action('remove','click',async()=>{
  if(!note || !confirm('Delete this note from your account?')) return;
  await vaultApi('notes/'+note.id,'DELETE',{base:note.rev});
  clearEditor();await listNotes();tell('Note deleted.');
});
el('retry').onclick=checkSession;
window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
window.addEventListener('pageshow',event=>{if(event.persisted) location.reload();});
function resume() {
  if(view==='pending' && !document.hidden){clearTimeout(timer);checkSession();}
}
window.addEventListener('online',resume);
document.addEventListener('visibilitychange',resume);
checkSession();
