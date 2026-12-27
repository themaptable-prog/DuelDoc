import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import '../prepare-editor.mjs';

const deployments = [
  {file:'../../manifest.webmanifest',page:'https://themaptable-prog.github.io/DuelDoc/'},
  {file:'../.site/manifest.webmanifest',page:'https://notebook.themaptable.com/'}
];

for (const {file,page} of deployments) {
  test('Chrome install identity, launch and scope for '+page, async () => {
    const manifest=JSON.parse(await readFile(new URL(file,import.meta.url),'utf8'));
    const manifestURL=new URL('manifest.webmanifest',page);
    const launch=new URL(manifest.start_url,manifestURL);
    // Chrome resolves id against the launch origin; scope resolves against the manifest.
    const id=new URL(manifest.id,launch.origin).href;
    assert.equal(id,page);
    assert.equal(launch.href,page);
    assert.equal(new URL(manifest.scope,manifestURL).href,page);
    const [self]=manifest.related_applications;
    assert.equal(self.platform,'webapp');
    assert.equal(self.id,id);
    assert.equal(new URL(self.url,manifestURL).href,manifestURL.href);
  });
}

import {Script} from 'node:vm';
for(const dir of ['../../','../.site/']) {
  test('all editor scripts parse and are available offline in '+dir,async()=>{
    const base=new URL(dir,import.meta.url);
    const source=path=>readFile(new URL(path,base),'utf8');
    const html=await source('index.html');
    const sw=await source('sw.js');
    const shell=sw.match(/const shell = \[([^\]]+)\]/)[1];
    assert.ok(html.includes('v'+sw.match(/const release = '([^']+)'/)[1]));
    new Script(sw,{filename:'sw.js'});
    for(const match of html.matchAll(/<script(?: src="\.\/([^"]+)")?>([\s\S]*?)<\/script>/g)){
      const [,file,inline]=match;
      if(file)assert.ok(shell.includes("'"+file+"'"),file+' missing from offline shell');
      new Script(file?await source(file):inline,{filename:file||'index.html'});
    }
    assert.ok(html.includes('./note-index.js'));
    for(const [,file] of shell.matchAll(/'([^']+)'/g)){
      assert.ok((await readFile(new URL(file,base))).length>0,file);
    }
  });
}

test('offline sign-in uses canonical static pages and never intercepts API or repair requests',async()=>{
  const source=await readFile(new URL('../.site/sw.js',import.meta.url),'utf8');
  const events={},scope=deployments[1].page;
  let requests;
  const cache={addAll:async list=>{requests=list;},match:async key=>key};
  new Script(source).runInNewContext({URL,Request,self:{
    registration:{scope},addEventListener:(type,fn)=>events[type]=fn
  },caches:{open:async()=>cache}});
  let installing;
  events.install({waitUntil:task=>installing=task});
  await installing;
  const paths=requests.map(r=>new URL(r.url).pathname);
  for(const file of ['/','/account','/approve','/notebook.js','/session.js','/approve.js','/notebook.css']){
    assert.ok(paths.includes(file),file);
  }
  assert.ok(requests.every(r=>r.credentials==='omit' && r.redirect==='error' && r.cache==='reload'));
  const serve=async path=>{
    let response;
    events.fetch({request:{url:scope+path,method:'GET',mode:'navigate'},respondWith:r=>response=r});
    return response;
  };
  assert.equal(await serve('index.html'),scope);
  assert.equal(await serve('approve.html#token'),scope+'approve');
  assert.equal(await serve('account#channel'),scope+'account');
  for(const path of ['repair','repair.js','api/me','api/pair/self','api/notes','api/approval']){
    assert.equal(await serve(path),undefined);
  }
});

test('the Pages worker isolates messages, navigation and caches from sibling apps',async()=>{
  const scope=deployments[0].page;
  const other=new URL('/Queuevid/',scope).href;
  const source=await readFile(new URL('../../sw.js',import.meta.url),'utf8');
  const events={},removed=[];
  let skipped=0,reply,task;
  new Script(source).runInNewContext({URL,Request,self:{
    registration:{scope},addEventListener:(type,fn)=>events[type]=fn,
    skipWaiting:()=>{skipped++;},clients:{claim(){}}
  },caches:{
    keys:async()=>['dual-doc:/DuelDoc/:old','dual-doc:/:legacy','queuevid:'+other+':old'],
    delete:async name=>removed.push(name)
  }});
  const send=(url,data)=>events.message({source:{url},data,ports:[{postMessage:v=>reply=v}],waitUntil(){}});
  send(other,'DUELDOC_IDENTITY');
  assert.equal(reply,undefined);
  send(scope,'DUELDOC_IDENTITY');
  assert.equal(reply.appId,scope);
  assert.equal(reply.scope,scope);
  const update={type:'DUELDOC_APPLY',appId:scope,release:reply.release};
  send(other,'APPLY_UPDATE');
  send(other,update);
  send(scope,{...update,appId:other});
  send(scope,{...update,release:'stale'});
  assert.equal(skipped,0);
  send(scope+'index.html',update);
  assert.equal(skipped,1);
  send(scope,'APPLY_UPDATE'); // upgrade from the previous Dual Doc release
  assert.equal(skipped,2);
  events.activate({waitUntil:value=>task=value});
  await task;
  assert.deepEqual(removed,['dual-doc:/DuelDoc/:old']);
  for(const path of ['','index.html','app.webmanifest','sw.js']){
    events.fetch({request:{url:other+path,method:'GET',mode:'navigate'},respondWith:()=>assert.fail('Queuevid intercepted')});
  }
});

test('Dual Doc verifies both the installed app and the waiting worker before offering a restart',async()=>{
  const scope=deployments[0].page;
  const origin=new URL(scope).origin;
  const sibling=origin+'/Queuevid/';
  const manifestURL=scope+'manifest.webmanifest';
  const source=await readFile(new URL('../../offline.js',import.meta.url),'utf8');
  const manifest=JSON.parse(await readFile(new URL(deployments[0].file,import.meta.url),'utf8'));
  const identity={app:'dueldoc',scope,appId:scope,release:'2026.12.28.3'};
  const wait=()=>new Promise(r=>setImmediate(r));
  async function harness({id=scope,url=manifestURL,info=identity,worker=scope,actual=manifest}={}){
    const controls={},sent=[];
    const el=k=>controls[k]??={hidden:k==='applyUpdate',classList:{add(){},remove(){}}};
    const reg={scope,active:{scriptURL:scope+'sw.js'},addEventListener(){},
      waiting:{scriptURL:worker+'sw.js',postMessage(msg,ports){
        sent.push(msg);
        if(msg==='DUELDOC_IDENTITY')ports[0].postMessage(info);
      }}};
    class Channel {
      port1={close(){}};
      port2={postMessage:data=>this.port1.onmessage({data})};
    }
    let registered=0;
    new Script(source).runInNewContext({URL,MessageChannel:Channel,setTimeout,clearTimeout,setInterval(){},Event,
      window:{isSecureContext:true,addEventListener(){},dispatchEvent:()=>true},
      location:new URL(scope),document:{baseURI:scope,getElementById:el,addEventListener(){},
        querySelector:q=>q.startsWith('link')?{href:manifestURL}:null},
      fetch:async()=>({ok:true,json:async()=>actual}),
      navigator:{onLine:true,getInstalledRelatedApps:async()=>[{platform:'webapp',url,id}],
        serviceWorker:{getRegistration:async()=>reg,register:async()=>{registered++;return reg;},addEventListener(){}}}
    });
    await wait();
    return {el,reg,sent,registered};
  }
  for(const config of [{id:null},{id:'./'},{id:origin+'/'},{id:sibling},{url:sibling+'app.webmanifest'}]){
    const h=await harness(config);
    assert.equal(h.el('installApp').disabled,false);
  }
  for(const config of [{worker:sibling},{actual:{...manifest,id:'./'}}]){
    const h=await harness(config);
    assert.equal(h.registered,0);
    assert.deepEqual(h.sent,[]);
    assert.equal(h.el('applyUpdate').hidden,true);
  }
  const bad=await harness({info:{...identity,appId:sibling}});
  assert.equal(bad.el('applyUpdate').hidden,true);
  const good=await harness();
  assert.equal(good.el('installApp').disabled,true);
  assert.equal(good.el('applyUpdate').hidden,false);
  good.reg.waiting={scriptURL:sibling+'sw.js',postMessage:()=>assert.fail('foreign update')};
  good.el('applyUpdate').onclick();
  assert.equal(good.el('applyUpdate').hidden,true);
  const verified=await harness();
  verified.el('applyUpdate').onclick();
  assert.equal(verified.sent.at(-1).type,'DUELDOC_APPLY');
  assert.equal(verified.sent.at(-1).appId,scope);
});
