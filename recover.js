// Optional recovery on the old origin. No account, network or storage writes.
'use strict';
const check=document.getElementById('check'),statusLine=document.getElementById('status');
const list=document.getElementById('notes');
if(window.top!==window.self)check.disabled=true;

function offer(title,body,kind){
  const row=document.createElement('li'),label=document.createElement('div');
  const caption=document.createElement('small'),save=document.createElement('button');
  label.textContent=title || 'Untitled';
  const filename=label.textContent.replace(/[^\p{L}\p{N} ._()-]/gu,'_').slice(0,100).replace(/\.txt$/i,'')+'.txt';
  caption.textContent=kind;
  label.append(caption);
  save.textContent='Save .txt';
  save.addEventListener('click',()=>{
    const url=URL.createObjectURL(new Blob([body],{type:'text/plain;charset=utf-8'}));
    const link=document.createElement('a');
    link.href=url;link.download=filename;link.click();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  });
  row.append(label,save);list.append(row);
}

function existingDatabase(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('dueldoc-local-library');
    request.onupgradeneeded=()=>{request.transaction.abort();resolve(null)};
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>resolve(request.result);
  });
}
function read(db,store,key){
  return new Promise((resolve,reject)=>{
    const data=db.transaction(store,'readonly').objectStore(store);
    const request=key===undefined?data.getAllKeys():data.get(key);
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>resolve(request.result);
  });
}
check.onclick=async()=>{
  if(window.top!==window.self)return;
  check.disabled=true;list.replaceChildren();statusLine.textContent='Checking this browser…';
  let unavailable=0;
  for(const id of [1,2]){
    try{
      const draft=JSON.parse(localStorage.getItem('dual_doc_draft_'+id));
      if(draft?.library)continue;
      const text=draft?.text??localStorage.getItem('mobile_editor_doc'+id);
      if(text)offer(draft?.name||localStorage.getItem('mobile_editor_fn'+id)||'Draft '+id,text,'Draft');
    }catch{unavailable++}
  }
  let db;
  try{
    db=await existingDatabase();
    if(db){
      const key=await read(db,'keys','device');
      for(const id of await read(db,'notes')){
        try{
          const {iv,ciphertext}=await read(db,'notes',id);
          const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(id)},key,ciphertext);
          const note=JSON.parse(new TextDecoder().decode(bytes));
          if(note.account&&!note.dirty&&!note.issue&&note.rev>0)continue;
          offer(note.title,note.body,note.trashed?'Trash':note.account?'Check against cloud copy':'Device only');
        }catch{unavailable++}
      }
    }
  }catch{unavailable++}
  finally{db?.close();check.disabled=false}
  const n=list.childElementCount;
  statusLine.textContent=(n?n+' local '+(n===1?'note':'notes')+' available.':'No local drafts or unsynced notes found.')+
    (unavailable?' Some data could not be read. Keep this browser’s site data intact.':'');
};
