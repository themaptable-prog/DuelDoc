import assert from 'node:assert/strict';
import {test} from 'node:test';
import '../public/shopping.js';
import '../../note-index.js';
const S=globalThis.DDShop;
const day=86400000,t=Date.UTC(2026,11,1,10);
const list=()=>{const o=S.fresh(t);o.items=[S.item(o,'Milk 3L'),S.item(o,'Bread')];return o};
test('per-list corrections and intentional category removals outrank bundled suggestions',()=>{
 const o=list(),i=o.items[0];
 assert.equal(o.cats.find(c=>c.id===i.cat).name,'Dairy & eggs');
 const old=i.cat;i.cat=S.group(o,'My aisle');S.learn(o,i);assert.equal(S.suggest(o,'milk 3L'),i.cat);
 o.cats=o.cats.filter(c=>c.id!==old);o.removed.push(old);S.defaults(o);assert.equal(S.suggest(o,'Yoghurt'),'');
 assert.equal(S.suggest(list(),'Milk 3L'),old);
});
test('quantities are whole packs, sizes stay in labels, text is readable',()=>{
 const o=S.parse('## Pantry\n20 pack of cans x2 #Local\nMilk 3L\n[x] Apples 5/5');
 assert.equal(o.items[0].name,'20 pack of cans');assert.equal(o.items[0].want,2);
 assert.equal(o.items[1].name,'Milk 3L');assert.equal(o.items[1].want,1);
 assert.equal(S.plain(S.parse(S.plain(o))),S.plain(o));
 o.items[1].want=1.25;assert.throws(()=>S.encode(o));
});
test('zero starts target adjustment and direction can reverse below the initial requirement',()=>{
 const g={step:1,want:6,got:0};
 assert.equal(S.drag(g,0,26),8);assert.equal(S.drag(g,0,-26),4);
 assert.equal(g.target,'want');assert.equal(S.drag(g,0,-300),1);
 const j={step:1,want:10,got:5};assert.equal(S.drag(j,0,100),0);assert.equal(j.target,'got');
 assert.equal(S.drag({step:1,want:1,got:0},0,26,true),2);
});
test('sliding left changes only subsequent drag increments',()=>{
 const g={step:1,want:1,got:1};assert.equal(S.drag(g,0,-13),2);
 assert.equal(S.drag(g,-50,-26),12);assert.equal(S.drag(g,-98,-39),112);assert.equal(S.drag(g,-150,-52),1112);
});
test('store overrides, snooze, one-offs, history cap and clearing',()=>{
 const o=list(),[a,b]=o.items;
 a.tags=[S.group(o,'Main',true)];a.temp=[S.group(o,'Backup',true)];b.skip=true;b.schedule={kind:'trip',qty:3,every:5,start:'2026-12-01',first:1};
 S.change(a,1,'u','2026-12-01');o.keep=1;
 o.items.push({...S.item(o,'Once'),once:true,skip:true});
 assert.deepEqual(S.totals(o.items),{categories:0,pending:0,complete:1});
 S.next(o,t+day);assert.equal(o.items.length,3);assert.ok(S.active(o.items[2]));assert.equal(b.due,true);assert.equal(b.want,3);
 assert.deepEqual(a.last,[o.stores[1].id]);assert.deepEqual(S.tags(a),a.tags);assert.equal(a.got,0);
 S.next(o,t+2*day);assert.equal(o.past.length,1);assert.equal(o.items.length,2);assert.equal(b.due,false);
 o.keep=0;S.next(o,t+3*day);assert.deepEqual(o.past,[]);
});
test('calendar vs actual purchase and scheduled quantity',()=>{
 const o=list(),[a,b]=o.items;
 for(const [i,kind] of [[a,'calendar'],[b,'purchase']])i.schedule={kind,start:'2026-12-01',qty:4,every:7};
 S.change(b,1,'u','2026-12-03');
 S.next(o,t+3*day);assert.equal(a.due,false);assert.equal(b.due,false);
 S.next(o,t+7*day);assert.equal(a.due,true);assert.equal(b.due,false);
 S.next(o,t+9*day);assert.equal(a.due,false);assert.equal(b.due,true);assert.equal(b.want,4);
});
const note=o=>({body:S.encode(o),title:'Shared'});
test('independent updates merge, old trips do not contaminate a reset and same-item collisions require review',()=>{
 const b=list(),l=structuredClone(b),r=structuredClone(b);
 S.change(l.items[0],1,'a');S.change(r.items[1],1,'b');
 const merge=()=>noteIndex.reconcile(note(b),note(l),note(r));
 const both=S.read(merge().body);
 assert.equal(S.totals(both.items).complete,2);
 assert.equal(S.permitted(r,both,'a'),true);
 S.change(r.items[0],1,'b');assert.equal(S.read(merge().body).items[0].review,true);
 S.next(r);assert.equal(merge(),null);
});
test('a separate trip copy omits prior trips, excluded items, learned names and unused shops',()=>{
 const o=list();o.items[0].skip=true;
 o.items[1].schedule={kind:'trip',first:1,every:2,qty:2,start:'2026-12-01'};
 S.learn(o,o.items[0]);S.group(o,'Secret store',true);o.items[1].tags=[S.group(o,'My store',true)];
 const copy=S.tripCopy(o),text=S.encode(copy);
 assert.ok(!text.includes('Milk 3L')&&!text.includes('Secret store'));
 assert.equal(copy.items[0].name,'Bread');assert.equal(copy.items[0].schedule,null);
 assert.equal(copy.keep,0);assert.equal(copy.learn.length,0);assert.equal(copy.stores.length,1);
});
