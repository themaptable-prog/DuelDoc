import {api} from './common.js';
import {generateCode,importCode,seal,open,deviceKey} from './keys.js';

import {receiver,fingerprint,receive,envelopeFor,rememberCode,recalledCode} from './transfer.js';
let incoming=null, pairTimer, sharedCode=null;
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
  el('devices').hidden=next!=='workspace';
  if(next!=='unlock') clearTimeout(pairTimer);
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
  key=null;sharedCode=null;incoming=null;clearTimeout(pairTimer);
  el('legacyRecovery').value='';el('deviceList').replaceChildren();if(el('approvals').open) el('approvals').close();
  clearEditor(); el('list').replaceChildren();
  el('generated').value=el('keyInput').value='';
  el('backedUp').checked=el('rememberPending').checked=el('remember').checked=false;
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
  el('pairPanel').hidden=fresh;el('waiting').hidden=true;el('startPair').hidden=false;
  el('keyTitle').textContent=fresh?'Create your encrypted notebook':'Unlock notebook';
  el('keyHint').textContent=fresh?'Save this key in your password manager. Keep it for recovery if you lose your trusted devices. Losing every copy means losing access to your notes.':'You can also unlock with your saved recovery key.';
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
  if(incoming) vaultApi('pair/cancel','POST',{id:incoming.request.id}).catch(()=>{});
  incoming=null;key=candidate;show('workspace');clearEditor();
  await listNotes();
  tell('Notebook unlocked.');requestDraft();
}
el('rememberPending').onchange=()=>{el('remember').checked=el('rememberPending').checked;};
function pending(state) {
  show('pending');el('code').textContent=state.code;
  el('pendingPrint').hidden=!incoming;
  if(incoming) el('pendingPrint').textContent='Device code · '+incoming.print;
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
        if(saved?.local) {
          const code=await recalledCode(account,saved);
          const candidate=await importCode(code);
          if(await validKey(candidate)){sharedCode=code;await enter(candidate);}
        } else if(saved && await validKey(saved)) await enter(saved);
      }
      if(view==='unlock' && proof && incoming) {
        showWait();schedulePoll(0);
      }
    } catch(e) {
      tell(e.message);el('retry').hidden=false;
      if(view==='pending') timer=setTimeout(checkSession,15000);
    }
  });
}
action('emailForm','submit',async()=>{
  incoming=await receiver();
  incoming.print=await fingerprint(incoming.request);
  pending(await api('start','POST',{email:el('email').value.trim(),receiver:incoming.request}));
});
action('cancel','click',async()=>{
  await api('logout','POST',{});incoming=null;show('login');tell('Sign-in request cancelled.');
});
action('copyKey','click',async()=>{
  try {await navigator.clipboard.writeText(el('generated').value);tell('Notebook key copied.');}
  catch {el('generated').select();tell('Select and copy the notebook key.');}
});
action('keyForm','submit',async()=>{
  const code=proof?el('keyInput').value:el('generated').value;
  const candidate=await importCode(code);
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
  await unlockWithCode(candidate,code);
});
async function unlockWithCode(candidate,code) {
  const remember=el('remember').checked;
  sharedCode=code;
  el('generated').value=el('keyInput').value='';
  let deviceSaved=true;
  if(remember) {try{await deviceKey(account,'put',await rememberCode(account,code));}catch{deviceSaved=false;}}
  await enter(candidate);
  if(!deviceSaved) tell('Unlocked for this tab. This browser could not remember the key.');
}
function showWait() {
  el('startPair').hidden=true;el('waiting').hidden=false;
  el('pairPrint').textContent=incoming.print;
  el('pairStatus').textContent='Waiting for approval… Keep this page open.';
}
function endWait(message) {
  incoming=null;clearTimeout(pairTimer);el('waiting').hidden=true;el('startPair').hidden=false;tell(message);
}
function schedulePoll(ms=4500) {
  clearTimeout(pairTimer);pairTimer=setTimeout(pollPair,ms);
}
async function pollPair() {
  if(view!=='unlock' || !incoming) return;
  if(busy){schedulePoll();return;}
  const pendingDevice=incoming;
  const active=()=>view==='unlock' && incoming===pendingDevice;
  try {
    const row=await vaultApi('pair/self');
    if(!active()) return;
    if(busy){schedulePoll();return;}
    if(row.id!==pendingDevice.request.id) return endWait('This device request expired or was replaced. Request another approval.');
    if(!row.box){schedulePoll();return;}
    await run(async()=>{
      try {
        const code=await receive(pendingDevice,account,row.box);
        const candidate=await importCode(code);
        if(!await validKey(candidate)) return endWait('Could not verify the notebook key. Request approval again.');
        await unlockWithCode(candidate,code);
      } catch(e){
        if(view==='workspace') throw e;
        endWait('Could not open the device envelope. Request another approval.');
      }
    });
  } catch(e){
    if(!active()) return;
    if(e.status===401) return endWait('Your session expired. Reload and sign in again.');
    el('pairStatus').textContent='Waiting for a connection. Retrying…';schedulePoll(8000);
  }
}
action('startPair','click',async()=>{
  incoming=await receiver();incoming.print=await fingerprint(incoming.request);
  await vaultApi('pair/request','POST',incoming.request);showWait();schedulePoll();
});
action('cancelPair','click',async()=>{
  if(incoming) await vaultApi('pair/cancel','POST',{id:incoming.request.id});
  endWait('Device approval cancelled.');
});
async function listDevices() {
  const list=el('deviceList');list.replaceChildren();
  el('enableShare').hidden=!!sharedCode;
  if(!sharedCode){el('deviceStatus').textContent='';return;}
  const rows=await vaultApi('pair/list');
  el('deviceStatus').textContent=rows.length?'Select the matching code.':'No devices waiting. Start a request on your other device, then refresh.';
  for(const pair of rows) {
    const print=await fingerprint(pair);
    const button=document.createElement('button');button.className='device-code';button.textContent=print;
    button.onclick=()=>run(async()=>{
      if(!confirm('Share this notebook with the device displaying '+print+'?')) return;
      try {
        const box=await envelopeFor(pair,account,sharedCode);
        await vaultApi('pair/deliver','POST',{id:pair.id,pub:pair.pub,box});
        button.remove();el('deviceStatus').textContent='Approved. Your other device can now open the notebook.';
      } catch(e){el('deviceStatus').textContent=e.message;}
    });
    list.append(button);
  }
}
action('devices','click',async()=>{el('approvals').showModal();try{await listDevices();}catch(e){el('deviceStatus').textContent=e.message;}});
action('reloadPairs','click',async()=>{try{await listDevices();}catch(e){el('deviceStatus').textContent=e.message;}});
action('closePairs','click',async()=>el('approvals').close());
el('approvals').addEventListener('close',()=>{el('legacyRecovery').value='';el('deviceList').replaceChildren();});
action('enableShare','submit',async()=>{
  try {
    const code=el('legacyRecovery').value;
    const candidate=await importCode(code);
    if(!await validKey(candidate)) throw Error('This recovery key does not match your notebook.');
    if(el('rememberUpgrade').checked) await deviceKey(account,'put',await rememberCode(account,code));
    sharedCode=code;el('legacyRecovery').value='';await listDevices();
  }catch(e){el('deviceStatus').textContent=e.message;}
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
