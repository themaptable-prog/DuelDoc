import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Script} from 'node:vm';
import '../../note-index.js';
import {provision} from '../public/provision.js';
import {rememberedKey} from '../public/vault-client.js';
const source=file=>readFile(new URL("../../"+file,import.meta.url),"utf8");

test('search includes local collections, restore preserves pinned notes and hides trashed entries',()=>{
  const records=[{title:'Plans',body:'Visit',collection:'Mountain',pinned:true,trashed:true}];
  const filter=f=>noteIndex.select(noteIndex.merge(records,[],null),f,'mountain','recent');
  assert.equal(filter('device').length,0);
  assert.equal(filter('trash').length,1);
  records[0].trashed=false;
  assert.equal(filter('pinned').length,1);
  assert.equal(filter('trash').length,0);
});
test('trusted setup saves a wrapped key before sending proof and never replaces a vault',async t=>{
  const records=new Map(),account='alex';
  const old=globalThis.indexedDB,locks=navigator.locks;
  t.after(()=>{
    if(old)globalThis.indexedDB=old;else delete globalThis.indexedDB;
    if(locks)Object.defineProperty(navigator,'locks',{value:locks,configurable:true});else delete navigator.locks;
  });
  Object.defineProperty(navigator,'locks',{value:{request:(_,f)=>f()},configurable:true});
  let block=true,proof=null,writes=0;
  globalThis.indexedDB={open(){
    const request={result:{close(){},transaction(){
      const tx={objectStore:()=>({get:k=>({result:structuredClone(records.get(k))}),put:(v,k)=>{if(!block)records.set(k,structuredClone(v));return {}}})};
      queueMicrotask(()=>tx.oncomplete());return tx;
    }}};
    queueMicrotask(()=>request.onsuccess());return request;
  }};
  t.mock.method(globalThis,'fetch',async (url,opts)=>{
    if(url==='/api/me')return Response.json({state:'signed-in',account,proof});
    assert.equal(url,'/api/vault');
    assert.equal(records.get(account).local.extractable,false);
    assert.deepEqual(Object.keys(JSON.parse(opts.body)),['proof']);
    proof=JSON.parse(opts.body).proof;writes++;
    return Response.json({});
  });
  assert.equal(await provision('another-account'),null);
  await assert.rejects(provision(account));
  assert.equal(writes,0);block=false;
  const first=await provision(account);
  assert.equal((await rememberedKey(account,proof)).code,first.code);
  assert.equal(await provision(account),null);assert.equal(writes,1);
  assert.ok(!JSON.stringify(records.get(account)).includes(first.code));
});
test('phone controls, shell and local modules are packaged together',async()=>{
  const html=await source('cloud/editor/index.html.in'),js=await source('studio.js');
  new Script(js);
  const ids=Array.from(html.matchAll(/\bid="([^"]+)"/g),m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);
  for(const [,id] of js.matchAll(/\$\('([a-zA-Z0-9]+)'\)/g))assert.ok(ids.includes(id),id);
  for(const view of ['edge','split','thread','equal'])assert.ok(!html.includes('data-do="'+view+'"'));
  new Script(await source('rail.js'));
  for(const view of ['solo','fullscreen','replies','mark'])assert.ok(html.includes('data-do="'+view+'"'));
  assert.equal((html.match(/<textarea class="editor"/g)||[]).length,2);
  assert.doesNotMatch(js,/innerHTML|window\.open\(/);
  assert.match(await source('cloud/editor/sw.js.in'),/studio\.css/);
});

test('the split bar and Compare notes share controls with text alternatives',async()=>{
  const html=await readFile(new URL('../../cloud/editor/index.html.in',import.meta.url),'utf8');
  const bar=html.split('id="divider"')[1].split('</div>')[0];
  const options=html.split('id="pairOptions"')[1].split('</dialog>')[0];
  for(const command of ['flip','orientation','linked','lock','solo']){
    for(const section of [bar,options]){
      const button=section.split('<button ').find(b=>b.startsWith('type="button" data-do="'+command+'"'));
      assert.ok(button,command);
      assert.match(button.split('>')[0],/aria-label="[^"]+"/);
    }
  }
  assert.doesNotMatch(html,/data-do="(work|equal)"/);
  assert.match(bar,/id="grip"/);
  assert.match(bar,/data-do="menu"/);
});

test('divider adapts to text size, keyboard height and narrow displays without overlapping snap regions',async()=>{
  const context={};
  new Script(await source('rail.js')).runInNewContext(context);
  const limits=context.dividerLimits;
  for(const size of [10,17,36])for(const side of [true,false])for(const axis of [144,240,320,390,840,1280]){
    const {span,snap,restore,floor,minimum}=limits(axis,side,size);
    assert.equal(span,axis-45);
    assert.ok(0<snap&&snap<restore&&restore<=span/2);
    assert.ok(floor<span/2&&floor>=minimum*span/100);
    assert.ok(minimum<50&&minimum*span/100>snap);
  }
  assert.ok(limits(840,true,36).floor>limits(840,true,17).floor);
  assert.ok(limits(840,false,17).floor<limits(840,true,17).floor);
});

test('all divider actions have a menu equivalent in both layouts and the module ships offline',async()=>{
  const html=await source('cloud/editor/index.html.in');
  const bar=html.split('id="divider"')[1].split('</div>')[0];
  const menu=html.split('id="actions"')[1].split('</dialog>')[0];
  for(const [,k] of bar.matchAll(/data-do="([^"]+)"/g)){
    if(k!=='menu')assert.ok(menu.includes('data-do="'+k+'"'),k);
  }
  assert.equal((html.match(/class="replyBanner"/g)||[]).length,2);
  assert.doesNotMatch(html,/id="(?:points|thread|peekLayer)"/);
  assert.match(html,/src="\.\/rail\.js"/);
  assert.match(await source('cloud/editor/sw.js.in'),/'rail\.js'/);
  assert.match(await source('cloud/prepare-editor.mjs'),/'rail\.js'/);
});
