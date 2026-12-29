import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../../note-index.js';
const {merge,select,removable}=globalThis.noteIndex;
const owner='first';
const local={id:'device',remoteId:'abc',account:owner,title:'Journal',body:'A blue wren',rev:2,dirty:false};
const cloud={id:'abc',title:'Journal',rev:2,updated:123};

test('index combines copies only for a linked note on the connected account',()=>{
  const entries=merge([local],[cloud],owner);
  assert.equal(entries.length,1);
  assert.equal(entries[0].state,'Synced');
  assert.equal(entries[0].time,123000);
  for(const name of ['device','cloud','all']) assert.deepEqual(select(entries,name,'','name'),entries);
  const other=merge([local],[cloud],'other');
  assert.equal(other.length,2);
  assert.equal(other[0].state,'Other account');
  assert.equal(other[1].state,'Cloud only');
  assert.equal(merge([local],[cloud],null)[0].state,'Offline copy');
  assert.deepEqual(merge([],[cloud],null),[]);
});
test('search checks local text and cloud titles, including multi-word matches',()=>{
  const entries=merge([local],[cloud,{id:'b',title:'Wren sketch'}],owner);
  assert.equal(select(entries,'all',' WREN ','name').length,2);
  assert.equal(select(entries,'all','wREn JOURNAL','name')[0].local,local);
  assert.equal(select(entries,'cloud','sketch','name')[0].title,'Wren sketch');
  assert.deepEqual(select(entries,'device','sketch','name'),[]);
});
test('pins stay on top and review contains conflicts and pending uploads',()=>{
  const rows=merge([{...local,updated:88,dirty:true},{title:'Zulu',pinned:true},
    {title:'Alpha',issue:'Conflict',updated:3},{title:'Bravo',dirty:true}],[],owner);
  assert.deepEqual(select(rows,'all','','recent').map(r=>r.title),['Zulu','Journal','Alpha','Bravo']);
  assert.deepEqual(select(rows,'all','','name').map(r=>r.title),['Zulu','Alpha','Bravo','Journal']);
  assert.deepEqual(select(rows,'review','','name').map(r=>r.title),['Alpha','Journal']);
});
test('sign-out removal requires the same account, note and confirmed clean cloud revision',()=>{
  assert.equal(removable(local,cloud,owner),true);
  for(const diff of [{issue:'Conflict'},{dirty:true},{dirty:undefined},{rev:1},{remoteId:'z'},{account:'other'},{account:null}]){
    assert.equal(removable({...local,...diff},cloud,owner),false);
  }
  assert.equal(removable(local,undefined,owner),false);
  assert.equal(removable(null,cloud,owner),false);
  assert.equal(removable({...local,rev:0},{...cloud,rev:0},owner),false);
});
test('merge separated edits and flag competing edits or reply changes for review',()=>{
 const {reconcile}=globalThis.noteIndex;
 const base={body:'Alpha, Beta, Gamma',title:'Plan'};
 const left={...base,body:'1, Beta, Gamma'},right={...base,body:'Alpha, Beta, 3'};
 assert.deepEqual(reconcile(base,right,left),{title:'Plan',body:'1, Beta, 3'});
 assert.equal(reconcile(base,left,{...base,body:'2, Beta, Gamma'}),null);
 assert.equal(reconcile(base,{...left,links:{marks:[],replies:[]}},right),null);
 assert.equal(reconcile(base,{...left,title:'New'},{...right,title:'Other'}),null);
});
