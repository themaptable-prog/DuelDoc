// The Worker relays public keys and sealed envelopes. Only the requesting browser holds the RSA private key.
import {seal,open} from './keys.js';
const algorithm={name:'RSA-OAEP',hash:'SHA-256'};
const encode=new TextEncoder();
function pack(value) {
  return btoa(String.fromCharCode(...new Uint8Array(value))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function unpack(value) {
  return Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
}
export async function receiver() {
  const keys=await crypto.subtle.generateKey({...algorithm,modulusLength:3072,publicExponent:new Uint8Array([1,0,1])},false,['encrypt','decrypt']);
  const pub=pack(await crypto.subtle.exportKey('spki',keys.publicKey));
  return {request:{id:crypto.randomUUID(),pub},privateKey:keys.privateKey};
}
export async function fingerprint(pair) {
  const hash=await crypto.subtle.digest('SHA-256',encode.encode(JSON.stringify(['DuelDoc pairing v1',pair.id,pair.pub])));
  return Array.from(new Uint8Array(hash).slice(0,10),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase().match(/.{4}/g).join(' ');
}
function options(account,id) {return {name:'RSA-OAEP',label:encode.encode(JSON.stringify(['DuelDoc transfer v1',account,id]))};}
export async function envelopeFor(pair,account,code) {
  const publicKey=await crypto.subtle.importKey('spki',unpack(pair.pub),algorithm,false,['encrypt']);
  if(publicKey.algorithm.modulusLength!==3072) throw Error('Unsupported receiving device.');
  return pack(await crypto.subtle.encrypt(options(account,pair.id),publicKey,encode.encode(code)));
}
export async function receive(pair,account,box) {
  return new TextDecoder().decode(await crypto.subtle.decrypt(options(account,pair.request.id),pair.privateKey,unpack(box)));
}
export async function rememberCode(account,code) {
  const local=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  return {local,box:await seal(local,[account,'device-backup'],code)};
}
export function recalledCode(account,record) {
  return open(record.local,[account,'device-backup'],record.box);
}
