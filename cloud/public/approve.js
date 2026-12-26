import {api} from './common.js';
import {deviceKey} from './keys.js';
import {fingerprint,envelopeFor,recalledCode} from './transfer.js';
const el=id=>document.getElementById(id);
let token='', offer=null, sending=false;
async function readLink(){
  const current=location.hash.slice(1);
  token=current;offer=null;
  history.replaceState(null,'',location.pathname);
  el('code').textContent='';
  for(const id of ['approve','share','back','devicePrint']) el(id).hidden=true;
  el('status').textContent='Checking sign-in link…';
  try {
    const state=await api('approval','POST',{token:current});
    if(current!==token) return;
    el('code').textContent=state.code;el('approve').hidden=false;
    el('status').textContent='Compare the sign-in code with the requesting device. Approve only your own request.';
    if(!state.pair) return;
    const saved=await deviceKey(state.account,'get').catch(()=>null);
    if(!saved?.local || current!==token) return;
    const print=await fingerprint(state.pair);
    if(current!==token) return;
    offer=state;
    el('devicePrint').textContent='Device code · '+print;el('devicePrint').hidden=false;
    el('status').textContent='Compare both codes on the requesting device. Sign in and unlock shares your notebook key with that device.';
    el('share').hidden=false;
  }catch(e){if(current===token) el('status').textContent=e.message;}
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
    signedIn=true;
    if(share) await api('pair/deliver','POST',{...state.pair,box},state.account);
    if(current===token) el('status').textContent=share?'Approved. Return to the requesting device to open your notes.':'Sign-in approved. To share a key, open your unlocked notebook and choose Approve device.';
  } catch(e){
    if(current===token) el('status').textContent=signedIn?'Signed in. Open your trusted notebook and choose Approve device to finish unlocking.':e.message;
  } finally {
    sending=false;el('approve').disabled=el('share').disabled=false;
    if(signedIn && current===token){
      for(const id of ['approve','share','devicePrint']) el(id).hidden=true;
      el('code').textContent='';el('back').hidden=false;offer=null;
    }
  }
}
el('approve').onclick=()=>approve(false);
el('share').onclick=()=>approve(true);
window.addEventListener('hashchange',readLink);
readLink();
