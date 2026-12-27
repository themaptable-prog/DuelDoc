import {deviceKey} from './keys.js';

// One active session cookie per browser. Keep only the receiving half of
// its short-lived transfer, never an email token or plaintext notebook key.
const slot='pending:transfer';
export async function saveReceiver(pair) {
  try {
    await deviceKey(slot,'put',pair);
    return true;
  } catch {return false;}
}
export async function forgetReceiver(pair) {
  if(!pair)return;
  try{
    const stored=await deviceKey(slot,'get');
    if(stored?.request.id===pair.request.id)await deviceKey(slot,'delete');
  }catch{}
}
export async function restoreReceiver(id) {
  const pair=await deviceKey(slot,'get').catch(()=>null);
  if(!pair)return null;
  if(pair.until<=Date.now()){
    await forgetReceiver(pair);
    return null;
  }
  if(!id || pair.request.id!==id || pair.privateKey?.extractable!==false)return null;
  return pair;
}

// A message is only a wake-up hint. Each listener checks the session cookie
// with the Worker and verifies the key against the account's proof.
export function sessionSignals(onchange) {
  const name='dueldoc-session-v1';
  try {
    const channel=new BroadcastChannel(name);
    if(onchange)channel.onmessage=onchange;
    return ()=>channel.postMessage('check');
  } catch {
    if(onchange)window.addEventListener('storage',event=>{if(event.key===name)onchange();});
    return ()=>{try{localStorage.setItem(name,crypto.randomUUID());}catch{}};
  }
}
