import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateCode,importCode,seal} from '../public/keys.js';
import {rememberCode} from '../public/transfer.js';
import {resumeNotebook} from '../public/vault-client.js';

// Cold launch has no per-tab state. Model only the read transaction used by deviceKey.
function database(record){
  return {open(){
    const request={result:{close(){},transaction(){
      const tx={objectStore:()=>({get:id=>({result:record.get(id)})})};
      queueMicrotask(()=>tx.oncomplete());return tx;
    }}};
    queueMicrotask(()=>request.onsuccess());return request;
  }};
}
test('trusted relaunch reads and decrypts a cloud note without an account window',async t=>{
  const code=generateCode(),key=await importCode(code),account='user-a',id=crypto.randomUUID();
  const proof=await seal(key,[account,'vault'],'DuelDoc notebook v1');
  const row={id,rev:2,title:await seal(key,[account,id,2,'title'],'Notebook'),
    body:await seal(key,[account,id,2,'body'],'Cloud content')};
  const record=new Map([[account,await rememberCode(account,code)]]);
  const before=globalThis.indexedDB;
  t.after(()=>{if(before)globalThis.indexedDB=before;else delete globalThis.indexedDB;});
  globalThis.indexedDB=database(record);
  t.mock.method(globalThis,'fetch',async (url,opts)=>{
    if(url==='/api/me')return Response.json({state:'signed-in',account,proof});
    assert.equal(opts.headers['X-Notebook-Account'],account);
    assert.equal(url,'/api/notes/'+id);
    return Response.json(row);
  });
  const client=await resumeNotebook();
  assert.equal(client.state,'ready');
  const note=await client.request('get',{id});
  assert.equal(note.body,'Cloud content');
  assert.equal(note.title,'Notebook');
  record.set(account,await rememberCode(account,generateCode()));
  assert.deepEqual(await resumeNotebook(),{state:'unlock'});
  record.clear();
  assert.deepEqual(await resumeNotebook(),{state:'unlock'});
});
test('signed-out and pending launches never create an unlocked client',async t=>{
  let state='signed-out';
  t.mock.method(globalThis,'fetch',async()=>Response.json({state}));
  assert.deepEqual(await resumeNotebook(),{state});
  state='pending';
  assert.deepEqual(await resumeNotebook(),{state});
});
