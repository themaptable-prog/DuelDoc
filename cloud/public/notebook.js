import {api} from './common.js';
import {generateCode,importCode,seal,open,deviceKey} from './keys.js';

import {receiver,fingerprint,receive,envelopeFor,rememberCode,recalledCode} from './transfer.js';
let incoming=null, pairTimer, sharedCode=null;
const el=id=>document.getElementById(id);
const views=['login','pending','unlock','workspace'];
let account=null, proof=null, key=null, busy=false, timer, view='';
let skipRemembered=false, editorOrigin=null;
const channelId=location.hash.slice(1);
history.replaceState(null,'',location.pathname);
const editor=window.opener || (window.parent!==window ? window.parent : null);
let peerOrigin=null, connected=false;
// Wake a throttled editor without ever sending account data to an unknown origin.
if(editor && channelId)editor.postMessage({type:'awake'},'*');
function notify(type, values={}) {
  if(editor && peerOrigin) editor.postMessage({channelId,type,...values},peerOrigin);
}
window.addEventListener('message',async event=>{
  const msg=event.data;
  if(!editor || event.source!==editor || !channelId || msg?.channelId!==channelId) return;
  // Acknowledge loading even before sign-in. No identity or note data in this reply.
  if(msg.type==='hello')editor.postMessage({channelId,type:'ready'},event.origin);
  if(event.origin!==location.origin && event.origin!==editorOrigin) return;
  if(msg.type==='hello') {
    peerOrigin=event.origin;
    if(view==='workspace') prepareConnection();
    return;
  }
  if(!connected || !key || event.origin!==peerOrigin || msg.type!=='request' || msg.account!==account) return;
  const owner=account, sessionKey=key;
  try {
    const data=await notebookRequest(msg,owner,sessionKey);
    if(key===sessionKey && connected) notify('response',{id:msg.id,data});
  } catch(error){notify('response',{id:msg.id,error:error.message,status:error.status});}
});
function prepareConnection(){
  if(!peerOrigin) return;
  el('connectEditor').disabled=false;
  el('connectionHint').textContent='Allow the editor at '+peerOrigin+' to sync notes with this notebook.';
  if(peerOrigin===location.origin || connected) connectEditor();
}
function connectEditor(){
  if(!peerOrigin || !key) return;
  connected=true;
  el('connectEditor').hidden=true;
  el('openEditor').hidden=true;
  el('returnEditor').hidden=peerOrigin===location.origin;
  el('connectionHint').textContent=peerOrigin===location.origin
    ? 'Connected to this editor. Signing out leaves device copies available unless you choose to remove them.'
    : 'Connected. Return to the editor to choose notes. Keep this account window open while syncing.';
  notify('connected',{account});
}
el('connectEditor').onclick=connectEditor;
el('returnEditor').onclick=()=>{
  if(editor && !editor.closed)editor.focus();
  else tell('The editor was closed. Open Notebook from the editor to reconnect.');
};
async function notebookRequest(msg,owner,k) {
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
    return {id:row.id,rev:row.rev,title,body};
  }
  if(operation==='put') {
    const [title,body]=await Promise.all(['title','body'].map(field=>seal(k,[owner,v.id,v.base+1,field],v[field])));
    return call(path,'PUT',{title,body,base:v.base});
  }
  if(operation==='delete') return call(path,'DELETE',{base:v.base});
  throw Error('Unknown notebook action.');
}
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
function clearSecrets(details={}) {
  key=null;sharedCode=null;incoming=null;clearTimeout(pairTimer);
  el('legacyRecovery').value='';el('deviceList').replaceChildren();if(el('approvals').open) el('approvals').close();
  connected=false;notify('disconnected',details);el('connectEditor').hidden=false;
  el('returnEditor').hidden=true;el('openEditor').hidden=false;
  el('generated').value=el('keyInput').value='';
  el('backedUp').checked=el('rememberPending').checked=el('remember').checked=false;
}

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
  incoming=null;key=candidate;show('workspace');prepareConnection();tell('Notebook unlocked.');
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
  const forgotten=await forget();clearSecrets({locked:true});showUnlock();
  tell(forgotten?'Notebook locked.':'Locked here. Browser storage could not confirm removal of the remembered key.');
});
action('logout','click',async()=>{
  const dlg=el('signOutOptions');
  el('removeChoice').hidden=!connected;
  el('removeSynced').checked=false;
  dlg.returnValue='cancel';
  dlg.showModal();
  await new Promise(resolve=>dlg.addEventListener('close',resolve,{once:true}));
  if(dlg.returnValue!=='signout') return;
  // A fresh, authenticated revision list is required for local removal.
  const revisions=connected && el('removeSynced').checked
    ? (await vaultApi('notes')).map(({id,rev})=>({id,rev})) : null;
  await api('logout','POST',{});
  const forgotten=await forget();
  clearSecrets({signedOut:true,account,revisions});
  account=proof=null;el('email').value='';show('login');
  tell((forgotten?'Signed out.':'Signed out. Browser storage could not confirm removal of the remembered key.')+
    (revisions?' Check the editor for the device removal summary.':''));
});
el('retry').onclick=checkSession;
window.addEventListener('pagehide',()=>notify('leaving'));
window.addEventListener('pageshow',event=>{if(event.persisted) location.reload();});
function resume() {
  if((view==='pending' || !el('retry').hidden) && !document.hidden){clearTimeout(timer);checkSession();}
}
window.addEventListener('online',resume);
document.addEventListener('visibilitychange',resume);
checkSession();
