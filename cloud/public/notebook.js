import {provision} from './provision.js';
import {api} from './common.js';
import {notebookRequest,rememberedKey} from './vault-client.js';
import {generateCode,importCode,seal,open,deviceKey} from './keys.js';

import {receiver,fingerprint,receive,envelopeFor,rememberCode} from './transfer.js';
import {saveReceiver,forgetReceiver,restoreReceiver,sessionSignals} from './session.js';
const requestSlot='dueldoc:request:v2';
let browserRequest={};
try{browserRequest=JSON.parse(sessionStorage.getItem(requestSlot))||{}}catch{}
function ownRequest(value){
  browserRequest=value;
  try{sessionStorage.setItem(requestSlot,JSON.stringify(value))}catch{}
}
let replaceRequest=false,errorCategory='none';
function category(e){
  errorCategory=!navigator.onLine?'offline':!e.status?'connection':e.status===403?'request ownership or expiry':e.status>=500?'service':'request';
}
const signal=sessionSignals(()=>resume(true));
let incoming=null, pairTimer, sharedCode=null, checkingPair=false;
async function newReceiver(){
  const pair=await receiver();
  pair.print=await fingerprint(pair.request);
  pair.until=Date.now()+600000;
  pair.remember=el('remember').checked;
  return pair;
}
function discardReceiver(){
  const pair=incoming;
  incoming=null;clearTimeout(pairTimer);
  return forgetReceiver(pair);
}
async function saveChoice(){
  if(!incoming)return;
  incoming.remember=el('remember').checked;
  if(!await saveReceiver(incoming))tell('Keep this tab open. This browser cannot save a pending device request.');
}
const el=id=>document.getElementById(id);
const views=['login','pending','unlock','workspace'];
let account=null, proof=null, key=null, busy=false, timer, view='';
let emailEnabled=false, freshEmail=false;
let skipRemembered=false, editorOrigin=null;
const channelId=location.hash.slice(1) || history.state?.channelId;
history.replaceState({channelId},'',location.pathname);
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
  if(event.origin!==location.origin) return;
  if(msg.type==='hello') {
    peerOrigin=event.origin;
    if(view==='workspace') prepareConnection();
    return;
  }
  if(msg.type==='conceal'){hideBackup();el('legacyEmailKey').value='';return;}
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
  el('connectionHint').textContent='Allow the editor at '+peerOrigin+' to sync notes with this notebook. Keep this account window open for sync. You can minimise it.';
  if(peerOrigin===location.origin || connected) connectEditor();
}
function connectEditor(){
  if(!peerOrigin || !key) return;
  connected=true;
  el('connectEditor').hidden=true;
  el('openEditor').hidden=true;
  el('returnEditor').hidden=peerOrigin===location.origin;
  el('connectionHint').textContent=peerOrigin===location.origin
    ? 'Sync runs in this editor tab. You can hide this panel or tap Done and keep writing.'
    : 'Keep this window open for sync. You can minimise it and return to the editor. Closing it pauses sync.';
  notify('connected',{account,emailEnabled});
}
el('connectEditor').onclick=connectEditor;
el('returnEditor').onclick=()=>{
  if(editor && !editor.closed)editor.focus();
  else tell('The editor was closed. Open Notebook from the editor to reconnect.');
};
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
  key=null;sharedCode=null;freshEmail=false;ownRequest({});discardReceiver();hideBackup();
  el('legacyEmailKey').value='';el('legacyRecovery').value='';el('deviceList').replaceChildren();if(el('approvals').open) el('approvals').close();
  connected=false;notify('disconnected',details);el('connectEditor').hidden=false;
  el('returnEditor').hidden=true;el('openEditor').hidden=false;
  el('generated').value=el('keyInput').value='';
  el('trustLogin').checked=el('backedUp').checked=el('rememberPending').checked=el('remember').checked=false;el('manualSetup').open=false;
}

async function run(fn) {
  if(busy) return;
  busy=true;
  const main=document.querySelector('main');main.inert=true;
  try {await fn();}
  catch(e) {
    category(e);tell(e.message);
    if(e.status===401 && view==='workspace') tell(e.message+' Sign in in another tab, then save again here.');
  } finally {main.inert=false;busy=false;}
}
function action(id,event,fn) {
  el(id).addEventListener(event,e=>{e.preventDefault();run(fn);});
}
function showUnlock() {
  show('unlock');
  el('recoveryOptions').open=false;
  const fresh=!proof;
  el('quickCreate').hidden=true;
  el('emailAgain').hidden=false;
  el('emailAgain').textContent=proof&&!emailEnabled?'Sign in again after setup':'Unlock by email';
  el('unlockInfo').textContent=fresh?'Sign in by email to create your notebook.':
    emailEnabled?'Use a new email link to open your synced notes. Device approval and recovery keys are optional backups.':
    'This older notebook needs one-time setup. On a browser where these notes open, choose Account & devices → Enable email unlock. Or use your recovery key below, then enable email unlock here.';
  el('keyTitle').textContent=fresh?'Create your encrypted notebook':emailEnabled?'Unlock notebook':'Set up email unlock';
  el('manualSetup').open=false;
  el('manualSetup').querySelector('summary').textContent=fresh?'Set up manually with a recovery key':'Use my recovery key';
  el('pairPanel').hidden=fresh;el('waiting').hidden=true;el('startPair').hidden=false;

  el('keyHint').textContent=fresh?'Save this key in your password manager. Keep it for recovery if you lose your trusted devices. Losing every copy means losing access to your notes.':'You can also unlock with your saved recovery key.';
  el('newKey').hidden=!fresh;el('existingKey').hidden=fresh;
  el('generated').value=fresh?generateCode():'';
  el('keyInput').required=!fresh; el('backedUp').required=fresh;
  el('keySubmit').textContent=fresh?'Create notebook':'Unlock';
  tell('');
}
async function automaticSetup(){
  if(proof||!account||view!=='unlock')return;
  try{
    const created=await provision(account);
    if(!created){timer=setTimeout(checkSession,100);return}
    proof=created.proof;sharedCode=created.code;
    await enter(created.key);
    notify('backupReminder');signal();
  }catch(e){
    tell('Automatic setup could not finish. Retry on this device before switching. '+e.message);
    el('retry').hidden=false;
  }
}
action('trustCreate','click',automaticSetup);
async function validKey(candidate) {
  try {return (await open(candidate,[account,'vault'],proof))==='DuelDoc notebook v1';}
  catch {return false;}
}
async function enter(candidate) {
  if(incoming) vaultApi('pair/cancel','POST',{id:incoming.request.id}).catch(()=>{});
  await discardReceiver();
  if(freshEmail){
    tell('Loading your notes…');
    await notebookRequest({operation:'list'},account,candidate);
    try{await vaultApi('email/finish','POST',{client:browserRequest.client})}
    catch(e){
      // A lost acknowledgement need not trigger a second email or key download.
      const state=await api('me');
      if(state.account!==account||state.proof!==proof||state.ticket!==browserRequest.ticket||!state.ready)throw e;
    }
    freshEmail=false;errorCategory='none';ownRequest({});
  }
  skipRemembered=false;
  key=candidate;show('workspace');prepareConnection();tell('Ready · Notebook unlocked.');
  el('backup').hidden=!sharedCode;
  showEmailStatus();

}
function showEmailStatus(){
  el('emailStatus').textContent=emailEnabled?'Email unlock is on. You can sign in on another browser using only email.':'Enable email unlock once for this notebook.';
  el('emailSetup').hidden=emailEnabled;
  el('legacyEmailLabel').hidden=!!sharedCode;
  el('legacyEmailKey').required=!sharedCode;
  el('signOutHint').textContent=emailEnabled?'Signing out forgets the local key. Sign back in using your email.':'Signing out removes your local key. Enable email unlock first or keep a recovery key.';
}
action('enableEmail','submit',async()=>{
  const code=sharedCode||el('legacyEmailKey').value;
  el('legacyEmailKey').value='';
  if(!await validKey(await importCode(code)))throw Error('The recovery key does not match this notebook.');
  await vaultApi('email/enable','POST',{code});
  emailEnabled=true;sharedCode=code;el('backup').hidden=false;
  notify('emailEnabled',{account});showEmailStatus();tell('Email unlock enabled. Sign in on another device using the same email address.');
  signal();
});
action('emailAgain','click',async()=>{
  if(incoming)await vaultApi('pair/cancel','POST',{id:incoming.request.id});
  await discardReceiver();replaceRequest=true;
  show('login');tell('Enter the email address for this notebook.');el('email').focus();
});
const preference='dueldoc:remember-email-login';
function setPreference(){
  el('remember').checked=el('rememberPending').checked;
  try{sessionStorage.setItem(preference,el('remember').checked?'yes':'no')}catch{}
}
el('rememberPending').onchange=()=>{setPreference();saveChoice();};
async function openByEmail(){
  tell('Approved · Opening your encrypted notebook…');
  let code;
  if(!proof){
    code=generateCode();
    const candidate=await importCode(code);
    const sealed=await seal(candidate,[account,'vault'],'DuelDoc notebook v1');
    await vaultApi('email/create','POST',{proof:sealed,code,client:browserRequest.client});
    proof=sealed;emailEnabled=true;
  }else{
    ({code}=await vaultApi('email/unlock','POST',{client:browserRequest.client}));
  }
  const candidate=await importCode(code);
  if(!await validKey(candidate))throw Error('Unable to verify this notebook. Use recovery options.');
  await unlockWithCode(candidate,code);
  try{sessionStorage.removeItem(preference)}catch{}
}

el('remember').onchange=saveChoice;
function pending(state) {
  show('pending');
  const other=state.ticket && state.ticket!==browserRequest.ticket;
  el('code').hidden=!!other;
  el('otherTab').hidden=!other;
  el('pendingHint').hidden=!!other;
  el('checkNow').hidden=!!other;
  el('rememberPending').parentElement.hidden=!!other;
  el('cancel').textContent=other?'Cancel the other request and start here':'Cancel request';
  el('code').textContent=state.code;
  el('pendingPrint').hidden=!incoming;
  if(incoming) el('pendingPrint').textContent='Device code · '+incoming.print;
  tell(other?'':'Email sent · Waiting for the matching email link.');
  timer=setTimeout(checkSession,document.hidden?12000:2200);
}
async function checkSession() {
  clearTimeout(timer);
  if(view==='workspace')return;
  if(busy || checkingPair) {timer=setTimeout(checkSession,500);return;}
  await run(async()=>{
    try {
      const state=await api('me');
      if(state.state==='signed-out') {
        if(view==='login' && el('retry').hidden)return;
        const expired=view==='pending';clearSecrets();account=null;proof=null;
        show('login');tell(expired?'The request expired or was cancelled. You can request another link.':'');return;
      }
      if(incoming?.request.id!==state.transfer){
        if(incoming)await discardReceiver();
        incoming=await restoreReceiver(state.transfer);
        el('rememberPending').checked=el('remember').checked=!!incoming?.remember;
      }
      if(!incoming && (state.state==='pending'||state.freshEmail)){
        try{el('rememberPending').checked=el('remember').checked=sessionStorage.getItem(preference)==='yes'}catch{}
      }
      if(state.state==='pending')return pending(state);
      const otherTab=state.freshEmail && state.ticket && browserRequest.ticket!==state.ticket;
      const previousAccount=account;
      const same=view==='unlock' && account===state.account && proof===state.proof && emailEnabled===!!state.emailUnlock;
      emailEnabled=!!state.emailUnlock;freshEmail=!!state.freshEmail && !otherTab;
      account=state.account;proof=state.proof;editorOrigin=state.editorOrigin;
      if(!same){
        if(account!==previousAccount && view==='unlock'){
          el('keyInput').value='';el('backedUp').checked=false;
        }
        showUnlock();
        if(!proof && !otherTab && !freshEmail && incoming?.remember && !skipRemembered)return automaticSetup();
      }
      else if(!el('retry').hidden){el('retry').hidden=true;tell('');}
      if(otherTab){
        tell('Approved in another tab. Return to the tab that requested the link, or sign in here again.');
        el('emailAgain').hidden=false;el('manualSetup').hidden=true;
        timer=setTimeout(checkSession,5000);return;
      }
      el('manualSetup').hidden=false;
      if(proof && !skipRemembered) {
        const saved=await rememberedKey(account,proof);
        if(saved){sharedCode=saved.code;await enter(saved.key);}
      }
      if(view==='unlock' && freshEmail && !skipRemembered && (emailEnabled||!proof)){
        try{await openByEmail()}
        catch(e){
          category(e);tell(e.message+' Retry or choose a backup option.');
          el('retry').hidden=false;
          if(!e.status||e.status===409||e.status>=500)timer=setTimeout(checkSession,e.status===409?350:3500);
          else if(e.status===403){el('emailAgain').hidden=false;el('retry').hidden=true}
        }
        return;
      }
      if(view==='unlock' && proof){
        if(incoming){showWait();schedulePoll(0);}
        else if(!el('waiting').hidden)endWait('Device request ended. Request another approval.');
      }
    } catch(e) {
      category(e);tell(e.message);el('retry').hidden=false;
      timer=setTimeout(checkSession,document.hidden?15000:5000);
    }
  });
}
action('emailForm','submit',async()=>{
  el('rememberPending').checked=el('remember').checked=el('trustLogin').checked;
  skipRemembered=false;
  const client=crypto.randomUUID();
  const begin=async()=>{
    const state=await api('start','POST',{email:el('email').value.trim(),emailUnlock:true,client,replace:replaceRequest});
    ownRequest({client,ticket:state.ticket});replaceRequest=false;
    return state;
  };
  const state=await (navigator.locks?navigator.locks.request('dueldoc-start',begin):begin()).catch(e=>{
    if(e.status===409){timer=setTimeout(checkSession,250);return null}
    throw e;
  });
  if(!state)return;
  setPreference();
  incoming=null;
  pending(state);
  await saveChoice();
});
el('checkNow').onclick=()=>checkSession();
action('cancel','click',async()=>{
  const latest=await api('me');
  if(latest.state!=='pending'){timer=setTimeout(checkSession,100);return;}
  ownRequest({});
  await api('logout','POST',{});await discardReceiver();clearSecrets();show('login');tell('Sign-in request cancelled.');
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
  if(remember && deviceSaved) signal();
  if(!deviceSaved) tell('Unlocked for this tab. This browser could not remember the key.');
}
function showWait() {
  el('recoveryOptions').open=true;el('startPair').hidden=true;el('waiting').hidden=false;
  el('pairPrint').textContent=incoming.print;
  el('pairStatus').textContent='Waiting for a backup key transfer. Approve this device in an unlocked notebook.';
}
function endWait(message) {
  discardReceiver();el('waiting').hidden=true;el('startPair').hidden=false;tell(message);
}
function schedulePoll(ms=document.hidden?12000:2500) {
  clearTimeout(pairTimer);pairTimer=setTimeout(pollPair,ms);
}
async function pollPair() {
  if(view!=='unlock' || !incoming || checkingPair) return;
  if(busy){schedulePoll();return;}
  checkingPair=true;
  const pendingDevice=incoming;
  const active=()=>view==='unlock' && incoming===pendingDevice;
  try {
    const row=await vaultApi('pair/self');
    if(!active()) return;
    if(busy){schedulePoll();return;}
    if(row.id!==pendingDevice.request.id) return endWait('This device request expired or was replaced. Request another approval.');
    if(!row.box){el('pairStatus').textContent='Waiting for a backup key transfer…';schedulePoll();return;}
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
    if(e.status===401){timer=setTimeout(checkSession,0);return;}
    el('pairStatus').textContent='Waiting for a connection. Retrying…';schedulePoll(5000);
  } finally {checkingPair=false;}
}
action('startPair','click',async()=>{
  const pair=await newReceiver();
  await vaultApi('pair/request','POST',pair.request);
  incoming=pair;showWait();await saveChoice();schedulePoll();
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
      if(!await DDControls.confirm('Share this notebook with the device displaying '+print+'?')) return;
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
    sharedCode=code;el('backup').hidden=false;el('legacyRecovery').value='';await listDevices();
  }catch(e){el('deviceStatus').textContent=e.message;}
});
async function forget() {
  skipRemembered=true;
  try {await deviceKey(account,'delete');return true;}
  catch {return false;}
}
action('lock','click',async()=>{
  if(!await DDControls.confirm(emailEnabled?'Lock this notebook and forget the saved key? You can sign in again by email.':'Locking removes the key from this browser. Continue only if you have another trusted device or your recovery key.'))return;
  await vaultApi('email/lock','POST',{});
  freshEmail=false;
  const forgotten=await forget();clearSecrets({locked:true});showUnlock();
  tell(forgotten?'Notebook locked.':'Locked here. Browser storage could not confirm removal of the remembered key.');
});
action('logout','click',async()=>{
  const dlg=el('signOutOptions');
  el('signOutHint').textContent=emailEnabled?'Signing out forgets the saved key. You can sign in again by email.':'Signing out forgets the saved key. Keep a recovery key or enable email unlock before signing out.';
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
let backupTimer;
function hideBackup(){
  clearTimeout(backupTimer);
  el('backupKey').value='';
  if(el('backupDialog').open)el('backupDialog').close();
}
el('backup').onclick=()=>{
  if(view!=='workspace' || !sharedCode)return;
  el('backupKey').value=sharedCode;
  el('backupDialog').showModal();
  backupTimer=setTimeout(hideBackup,60000);
};
el('backupDialog').addEventListener('close',hideBackup);
el('retry').onclick=checkSession;
el('support').onclick=()=>{
  const text=['Dual Doc 2027.01.02.1',window.parent!==window?'Editor panel':'Account window',navigator.onLine?'Online':'Offline',
    location.origin,'Screen '+(view==='workspace'?'account':view),'Last issue '+errorCategory,'Email unlock '+(account?(emailEnabled?'on':'off'):'unknown'),
    'Approval '+(freshEmail?'received':view==='pending'?'pending':incoming?'backup pairing':'idle'),
    'Key '+(key?'unlocked':'locked')].join(' · ');
  el('report').textContent=text;el('report').hidden=false;
  navigator.clipboard?.writeText(text).catch(()=>{});
};
window.addEventListener('pagehide',event=>{hideBackup();if(!event.persisted)notify('leaving');});
function resume(force=false) {
  if(document.hidden){hideBackup();return;}
  if(view==='workspace')return;
  if(force || freshEmail || view==='pending' || !el('retry').hidden || !view)checkSession();
  else if(view==='unlock' && incoming)schedulePoll(0);
}
window.addEventListener('pageshow',event=>{if(event.persisted)resume(true);});
window.addEventListener('online',()=>resume(true));
window.addEventListener('focus',()=>resume());
document.addEventListener('visibilitychange',()=>resume(true));
checkSession();
