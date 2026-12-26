const enc = new TextEncoder(), dec = new TextDecoder('utf-8',{fatal:true});
export function generateCode() {
  const hex = Array.from(crypto.getRandomValues(new Uint8Array(32)), b=>b.toString(16).padStart(2,'0')).join('');
  return hex.match(/.{8}/g).join('-');
}
export async function importCode(value) {
  const hex = value.replace(/[-\s]/g,'');
  if (!/^[a-f\d]{64}$/i.test(hex)) throw new Error('Enter the full 64-character notebook key.');
  const bytes = Uint8Array.from(hex.match(/../g), pair=>parseInt(pair,16));
  return crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt','decrypt']);
}
function pack(bytes) {
  let binary = '';
  for (let i=0;i<bytes.length;i+=8192) binary += String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function unpack(text) {
  return Uint8Array.from(atob(text.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
}
function params(iv, context) {
  return {name:'AES-GCM',iv,additionalData:enc.encode(JSON.stringify(['DuelDoc',1,...context])),tagLength:128};
}
export async function seal(key, context, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(params(iv,context),key,enc.encode(text));
  return pack(iv)+'.'+pack(new Uint8Array(data));
}
export async function open(key, context, payload) {
  const [nonce,cipher] = payload.split('.');
  const plain = await crypto.subtle.decrypt(params(unpack(nonce),context),key,unpack(cipher));
  return dec.decode(plain);
}
export async function deviceKey(account, action, key) {
  const db = await new Promise((resolve,reject)=>{
    const r = indexedDB.open('dueldoc-notebook-device',1);
    r.onupgradeneeded = ()=>r.result.createObjectStore('keys');
    r.onsuccess = ()=>resolve(r.result);
    r.onerror = ()=>reject(r.error);
  });
  try {
    return await new Promise((resolve,reject)=>{
      const tx = db.transaction('keys',action==='get'?'readonly':'readwrite');
      const store=tx.objectStore('keys');
      const r= action==='put'?store.put(key,account):action==='delete'?store.delete(account):store.get(account);
      tx.oncomplete=()=>resolve(r.result);
      tx.onabort=()=>reject(tx.error || new Error('Device key storage is unavailable.'));
    });
  } finally {db.close();}
}
