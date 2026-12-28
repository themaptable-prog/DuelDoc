import {api} from './common.js';
import {deviceKey} from './keys.js';
import {fingerprint,envelopeFor,recalledCode} from './transfer.js';
import {sessionSignals} from './session.js';
const signal=sessionSignals();
const el=id=>document.getElementById(id);
let token='', offer=null, sending=false, requester=false;
let watchTimer, generation=0;
async function watch(ticket,gen,until){
  if(gen!==generation)return;
  if(Date.now()>until){
    el('receipt').textContent='Live status paused. Return to the requesting browser and choose Check approval if it is still waiting.';
    return;
  }
  let stage;
  try{({stage}=await api('progress','POST',{token:ticket}))}catch{}
  if(gen!==generation)return;
  const messages={
    approved:'Email approved. Waiting for the requesting browser to open the notebook.',
    legacy:'Email approved. This older notebook needs one-time setup on a browser with its original key.',
    opening:'The requesting browser is opening the notebook…',
    expired:'Status is no longer available. Check the requesting device.',
    replaced:'A newer sign-in replaced this request. Check the latest matching email.',
    ready:'Notebook ready on the requesting device.'
  };
  if(messages[stage])el('receipt').textContent=messages[stage];
  if(!['ready','replaced','expired'].includes(stage))watchTimer=setTimeout(()=>watch(ticket,gen,until),document.hidden?12000:3000);
}
async function readLink(){
  clearTimeout(watchTimer);generation++;el('receipt').textContent='';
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
    signedIn=true;signal();watch(current,generation,Date.now()+120000);
    if(share){await api('pair/deliver','POST',{...state.pair,box},state.account);signal();}
    if(current===token) el('status').textContent=requester?
      'Sign-in approved. You can close this confirmation page and return to the original tab. If you closed the editor, reopen Dual Doc here.':share?'Approved. Close this confirmation page and return to the requesting device.':'Approved. You can close this confirmation page. Return to the browser that requested sign-in.';
  } catch(e){
    if(!signedIn&&current===token&&(!e.status||e.status===410)){
      // Confirm a successful server-side approval if the first response was interrupted.
      const state=await api('progress','POST',{token:current}).catch(()=>null);
      if(current===token&&['approved','opening','legacy','ready'].includes(state?.stage)){
        signedIn=true;signal();watch(current,generation,Date.now()+120000);
        el('status').textContent='Approved. Return to the browser that requested sign-in.';
        return;
      }
    }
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
