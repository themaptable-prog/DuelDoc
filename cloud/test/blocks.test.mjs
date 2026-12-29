import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../../blocks.js';
import {readFile} from 'node:fs/promises';
const B=ReplyBlocks;
const source=B.mark(B.mark(null,{id:'a',start:0,end:3,kind:'Question'}),{id:'b',start:4,end:7,kind:'Attention'});
test('identical quotes stay distinct with reverse order, multiline replies and unmarked writing',()=>{
  let {links,body}=B.answer(source,null,'Draft','b','Two');
  ({links,body}=B.answer(source,links,body,'a','One\n\nMore'));
  assert.equal(body,'One\n\nMore\n\nTwo\n\nDraft');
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
  const shell=String(await load('cloud/editor/sw.js.in'));
  for(const [name,width] of [['DualDoc',400],['apple-touch-icon',180],...[16,32,48,192,512].map(n=>['icon-'+n,n]),['maskable-192',192],['maskable-512',512]]){
    const data=await load(name+'.png');
    assert.equal(data.readUInt32BE(16),width);
    assert.equal(data.readUInt32BE(20),name==='DualDoc'?200:width);
    assert.ok(shell.includes("'"+name+".png'"));
  }
  for(const page of ['index.html','cloud/editor/index.html.in','cloud/public/index.html','cloud/public/approve.html','cloud/public/repair.html'])
    assert.match(String(await load(page)),/href=".\/favicon.ico"/);
  assert.equal((await load('favicon.ico')).readUInt16LE(2),1);
});

test('assigning free text, moving and unlinking retain both notes and all free writing',()=>{
  let data=B.answer(source,null,'Pizza.\n\nClosing','a','Yes');
  const parts=B.split(source,data.links,data.body);
  assert.equal(parts.free,'Pizza.\n\nClosing');
  data=B.assign(source,data.links,data.body,'b',null,0,6);
  assert.equal(data.body,'Yes\n\nPizza.\n\nClosing');
  const moved=B.move(source,'One Two','b',0);
  assert.equal(moved.body,'Two One');
  data=B.join(moved.links,B.split(source,data.links,data.body));
  assert.equal(data.body,'Pizza.\n\nYes\n\nClosing');
  data=B.unpair(moved.links,data.links,data.body,'b');
  assert.equal(data.body,'Yes\n\nClosing\n\nPizza.');
  assert.deepEqual(data.links.replies.map(r=>r.id),['a']);
  assert.equal(B.split(B.detach(moved.links,'b'),data.links,data.body).free,'Closing\n\nPizza.');
});
test('a reassigned answer leaves displaced text below replies and does not copy the message',()=>{
  let d=B.answer(source,null,'Rest','b','Other');
  d=B.answer(source,d.links,d.body,'a','Part\n\nKeep');
  d=B.assign(source,d.links,d.body,'b','a',0,4);
  assert.equal(d.body,'Keep\n\nPart\n\nRest\n\nOther');
  d=B.answer(source,d.links,d.body,'b','');
  assert.equal(d.body,'Keep\n\nRest\n\nOther');
  d=B.freeText(source,d.links,d.body,'Footer');
  assert.equal(d.body,'Keep\n\nFooter');
  assert.ok(!JSON.stringify(d.links).includes('Question'));
});
test('legacy reply offsets and unrelated links remain readable through rearrangement',()=>{
  const old='Draft\n\nFirst\n\nSecond',legacy={marks:[],replies:[
    {id:'a',start:7,end:12,before:2,after:0},{id:'b',start:14,end:20,before:2,after:0}
  ]};
  const edited=B.answer(source,legacy,old,'a','Edited');
  assert.equal(edited.body,'Edited\n\nSecond\n\nDraft');
  const linked=B.mark(null,{start:0,end:5,id:'other',kind:'Reply'});
  const next=B.answer(source,linked,'Draft','b','OK');
  assert.equal(next.body.slice(next.links.marks[0].start,next.links.marks[0].end),'Draft');
  assert.throws(()=>B.assign(source,next.links,next.body,'a',null,0,5));
});
test('uneven passages move without disturbing the text between them',()=>{
  const m=B.mark(B.mark(null,{id:'a',start:0,end:1}),{id:'b',start:7,end:11});
  const result=B.move(m,'A plus Long.','a',1);
  assert.equal(result.body,'Long plus A.');
  assert.deepEqual(result.links.marks.map(r=>[r.id,r.start,r.end]),[['b',0,4],['a',10,11]]);
});
test('inline linking uses the menu and divider with no reply dialogs or colour categories',async()=>{
  const load=name=>readFile(new URL('../../'+name,import.meta.url),'utf8');
  const html=await load('cloud/editor/index.html.in');
  assert.doesNotMatch(html,/id="(markSelection|markOptions|response|answerText)"/);
  assert.match(html,/data-do="mark" id="linkPassage"/);
  assert.match(html,/data-do="mark".*Link reply<\/span><\/button>/);
  assert.doesNotMatch(await load('studio.css'),/data-kind=/);
});
