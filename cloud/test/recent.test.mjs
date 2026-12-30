import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import '../public/shopping.js';
import '../../recent.js';
const S=globalThis.DDShop,R=globalThis.DDRecent;
const note=o=>({title:'Weekly',body:S.encode(o)});
const make=()=>{
 const o=S.fresh();o.items=['Milk','Bread','Carrots'].map(name=>S.item(o,name));return o;
};
const changed=(o,k,n,who='A')=>{const x=structuredClone(o);S.change(x.items[k],n,who);return x};
test('preview is read-only, one reverse entry redoes the full selected window',()=>{
 const a=make(),b=changed(a,0,1),c=changed(b,2,3),d=changed(c,1,2);
 const entries=[R.diff(a,b),R.diff(b,c),R.diff(c,d)];
 const preview=R.plan(d,entries,2);
 assert.equal(preview.n,2);assert.deepEqual(preview.current,b);
 assert.equal(d.items[2].got,3);assert.equal(R.plan(d,entries,0).n,0);
 const group=R.diff(preview.current,d);
 assert.equal(group.lines.length,2);
 assert.deepEqual(R.plan(b,[group],1,true).current,d);
});
test('a change to another item survives undo and redo, including after JSON storage',()=>{
 const a=make(),b=changed(a,0,1),remote=changed(b,1,1,'B');
 const entry=JSON.parse(JSON.stringify(R.diff(a,b)));
 const result=R.revert(remote,entry);
 assert.deepEqual(result,changed(a,1,1,'B'));
 assert.deepEqual(R.revert(result,entry,true),remote);
});
test('same-item conflicts, role restrictions and trip boundaries stop a rollback',()=>{
 const a=make(),b=changed(a,0,1),remote=changed(b,0,2,'B');
 const e=R.diff(a,b);
 assert.match(R.plan(remote,[e],1).error,/Milk/);
 assert.equal(R.plan(b,[e],1,false,()=>false).n,0);
 const trip=structuredClone(b);S.next(trip);
 assert.throws(()=>R.revert(trip,e),/trip/);
 assert.deepEqual(R.revert(trip,R.diff(b,trip)),b);
 assert.throws(()=>R.revert(changed(trip,2,1,'B'),R.diff(b,trip)),/Trip/);
});
test('concurrent edits during offline rollback preserve unrelated items and refuse overlap',()=>{
 const a=make(),b=changed(a,0,1),c=changed(b,1,3,'B');
 assert.deepEqual(S.read(R.reconcile(note(b),note(a),note(c)).body),changed(a,1,3,'B'));
 assert.equal(R.reconcile(note(b),note(a),note(changed(b,0,2,'B'))),null);
 assert.equal(R.reconcile(null,note(a),note(c)),null);
});
test('one bulk action reverses all assignments and learned defaults',()=>{
 const a=make(),b=structuredClone(a),store=S.group(b,'Market',true);
 for(const x of b.items){x.cat='base4';x.tags=[store];S.learn(b,x)}
 const e=R.diff(a,b);
 assert.match(e.lines.join(' '),/Market/);
 assert.deepEqual(R.revert(b,e),a);
 const live=structuredClone(b);live.items.push({...S.item(b,'Bananas'),temp:[store]});
 assert.throws(()=>R.revert(live,e),/group/);
});
test('deleting and restoring interleaved rows preserves order, including after serialisation',()=>{
 const a=make(),b=structuredClone(a);b.items=[b.items[1],S.item(b,'Peas')];
 const entry=JSON.parse(JSON.stringify(R.diff(a,b)));
 assert.deepEqual(R.revert(b,entry),a);assert.deepEqual(R.revert(a,entry,true),b);
 assert.equal(R.diff(a,a),null);
});
test('history limits discard older steps and bound bytes, without using note storage',()=>{
 const now=Date.now(),a=make(),b=changed(a,0,1);
 const entry=R.diff(a,b,now);
 const log=R.trim({undo:[{...entry,time:now-86400001},entry],redo:[]},200,now);
 assert.equal(log.undo.length,1);assert.equal(log.partial,true);
 assert.equal(R.trim({undo:[entry,entry],redo:[entry]},1,now).redo.length,0);
 assert.equal(R.trim({undo:[{...entry,lines:['x'.repeat(1048576)]}],redo:[]},200,now).undo.length,0);
 assert.equal('recent' in S.read(S.encode(b)),false);
});
test('a 10-step phone drag has no hold acceleration or jumps across multiplier bands',()=>{
 const g={pixels:80,band:60,step:1,got:0,want:3};
 assert.equal(S.drag(g,0,-75),0);assert.equal(S.drag(g,0,-80),1);
 assert.equal(S.drag(g,-65,-80),1);assert.equal(S.drag(g,-65,-160),11);
 assert.equal(S.drag(g,0,-160),11);assert.equal(S.drag(g,0,-240),12);
 for(let i=0;i<100;i++)assert.equal(S.drag(g,0,-240),12);
 const target={pixels:80,step:1,got:0,want:3};
 assert.equal(S.drag(target,0,160),5);assert.equal(S.drag(target,0,-80),2);
 assert.equal(S.drag({pixels:80,step:1,got:0,want:1},0,-800),10);
});
test('offline shell includes recent actions and themed controls, sync sends only document fields',async()=>{
 const file=f=>readFile(new URL(f,import.meta.url),'utf8');
 const sw=await file('../editor/sw.js.in'),html=await file('../editor/index.html.in');
 for(const f of ['controls.js','controls.css','recent.js']){
   assert.ok(sw.includes("'"+f+"'"));assert.ok(html.includes('./'+f));
 }
 const push=(await file('../../notebook-launch.js')).split('\n').find(l=>l.includes("saved=await call('put'"));
 assert.ok(push);assert.doesNotMatch(push,/recent|\.\.\.note/);
});
