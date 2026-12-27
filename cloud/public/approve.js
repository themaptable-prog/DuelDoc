import {api} from './common.js';
import {deviceKey} from './keys.js';
import {fingerprint,envelopeFor,recalledCode} from './transfer.js';
import {sessionSignals} from './session.js';
const signal=sessionSignals();
const el=id=>document.getElementById(id);
let token='', offer=null, sending=false, requester=false;
async function readLink(){
  const current=location.hash.slice(1) || token;
  el('retry').hidden=true;
  if(!current){
    el('status').textContent='Reopen the original email link to check this request. If you already approved it, return to the requesting device.';
    return;
  }
  token=current;offer=null;requester=false;
  history.replaceState(null,'',location.pathname);
  el('code').textContent='';
  for(const id of ['approve','share','back','devicePrint']) el(id).hidden=true;
  el('status').textContent='Checking sign-in link…';
  try {
    const state=await api('approval','POST',{token:current});
    if(current!==token) return;
    requester=state.requester===true;
    el('code').textContent=state.code;el('approve').hidden=false;
    el('status').textContent='Only approve if you requested this sign-in and the code matches. Approval can give that browser access to your notes.';
    if(!state.pair) return;
    const saved=await deviceKey(state.account,'get').catch(()=>null);
    if(!saved?.local || current!==token) return;
    const print=await fingerprint(state.pair);
    if(current!==token) return;
    offer=state;
    el('devicePrint').textContent='Device code · '+print;el('devicePrint').hidden=false;
    el('status').textContent='Compare both codes on the requesting device. Sign in and unlock shares your notebook key with that device.';
    el('share').hidden=false;el('approve').classList.remove('primary');
  }catch(e){
    if(current!==token)return;
    el('status').textContent=e.message;
    el('retry').hidden=!!e.status && e.status<500;
  }
}
async function approve(share){
  if(sending) return;
  const current=token,state=offer;
  let signedIn=false;
  sending=true;el('approve').disabled=el('share').disabled=true;
  try {
    let box;
    if(share){
      const record=await deviceKey(state.account,'get');
      if(!record?.local) throw Error('This device is locked. Choose Approve sign-in, then open your trusted notebook.');
      const code=await recalledCode(state.account,record);
      box=await envelopeFor(state.pair,state.account,code);
    }
    if(current!==token) return;
    await api('approve','POST',{token:current});
    signedIn=true;signal();
    if(share){await api('pair/deliver','POST',{...state.pair,box},state.account);signal();}
    if(current===token) el('status').textContent=requester?
      'Sign-in approved. You can close this confirmation page and return to the original tab. If you closed the editor, reopen Dual Doc here.':share?'Approved. Close this confirmation page and return to the requesting device.':'Approved. You can close this confirmation page. Return to the browser that requested sign-in to open your notes.';
  } catch(e){
    if(current===token) el('status').textContent=signedIn?'Signed in. Open your trusted notebook and choose Approve device to finish unlocking.':e.message;
  } finally {
    sending=false;el('approve').disabled=el('share').disabled=false;
    if(signedIn && current===token){
      for(const id of ['approve','share','devicePrint']) el(id).hidden=true;
      el('code').textContent='';el('back').hidden=!requester;offer=null;token='';
    }
  }
}
el('approve').onclick=()=>approve(false);
el('share').onclick=()=>approve(true);
el('retry').onclick=readLink;
function retryLink(){if(!el('retry').hidden && token && !sending)readLink();}
window.addEventListener('online',retryLink);
window.addEventListener('focus',retryLink);
window.addEventListener('hashchange',readLink);
readLink();
