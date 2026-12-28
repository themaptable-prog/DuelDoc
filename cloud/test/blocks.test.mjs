import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../../blocks.js';
import {readFile} from 'node:fs/promises';
const B=ReplyBlocks;
const source=B.mark(B.mark(null,{id:'a',start:0,end:3,kind:'Question'}),{id:'b',start:4,end:7,kind:'Attention'});
test('identical quotes stay distinct with reverse order, multiline replies and unmarked writing',()=>{
  let {links,body}=B.answer(source,null,'Draft','b','Two');
  ({links,body}=B.answer(source,links,body,'a','One\n\nMore'));
  assert.equal(body,'Draft\n\nOne\n\nMore\n\nTwo');
  assert.equal(B.copy(source,links,body),'One\n\nMore\n\nTwo');
  const changed=B.rebase(source,'why why','why',[0,4]);
  assert.equal(changed.marks[0].missing,true);
  assert.equal(changed.marks[1].start,0);
  const relink=B.mark(changed,{id:'a',start:4,end:7,kind:'Reply'});
  assert.equal(B.copy(relink,links,body),'Two\n\nOne\n\nMore');
  assert.equal(B.copy(relink,B.detach(links,'a'),body),'Two');
  assert.throws(()=>B.mark(source,{id:'c',start:2,end:6}));
});
test('editing before a passage shifts it, interior changes are flagged and deletion preserves the reply',()=>{
  const after=B.rebase(source,'abc def','xyz abc def');
  assert.equal(after.marks[0].start,4);
  assert.equal(B.rebase(source,'abc def','aXXc def').marks[0].changed,true);
  const gone=B.rebase(source,'abc def','abc ');
  assert.equal(gone.marks[1].missing,true);
  assert.equal(source.marks[1].missing,undefined);
  const {body,links}=B.answer(source,null,'','b','keep this');
  assert.equal(B.copy(gone,links,body),'keep this');
  assert.throws(()=>B.answer(gone,links,body,'b','changed'));
});
test('cover, favicons, install icons and maskable icons have correct sizes and offline paths',async()=>{
  const load=name=>readFile(new URL('../../'+name,import.meta.url));
  const shell=String(await load('sw.js'));
  for(const [name,width] of [['DualDoc',400],['apple-touch-icon',180],...[16,32,48,192,512].map(n=>['icon-'+n,n]),['maskable-192',192],['maskable-512',512]]){
    const data=await load(name+'.png');
    assert.equal(data.readUInt32BE(16),width);
    assert.equal(data.readUInt32BE(20),name==='DualDoc'?200:width);
    assert.ok(shell.includes("'"+name+".png'"));
  }
  for(const page of ['index.html','cloud/public/index.html','cloud/public/approve.html','cloud/public/repair.html'])
    assert.match(String(await load(page)),/href=".\/favicon.ico"/);
  assert.equal((await load('favicon.ico')).readUInt16LE(2),1);
});
